import { Address, Networks, Transaction, TransactionBuilder, scValToNative, type xdr } from "@stellar/stellar-sdk";
import { badRequest } from "../errors.ts";

export const ALLOWED = new Set([
  "create", "fund", "cancel", "submit", "approve", "refund", "claim_on_silence", "dispute", "expire_dispute",
  "agree_split", "resolve", "withdraw",
]);
const MAX_FEE = 200_000_000n; // 20 test XLM, in stroops
const MAX_LIFETIME = 600; // seconds

const refuse = (why: string) => badRequest(`Refused to sign: ${why}.`, "SigningRefused");

function contractCall(args: xdr.InvokeContractArgs) {
  return {
    contract: Address.fromScAddress(args.contractAddress).toString(),
    fn: args.functionName.toString(),
    args: args.args,
  };
}

/**
 * Structural check before a managed key signs. One plain call to our escrow gets through, or,
 * when the owner asked to send money, one test USDC payment from this same wallet. The only nested permission allowed is the deposit made by `fund`.
 */
export function assertSignable(
  signedOrNot: string,
  rules: { publicKey: string; escrow: string; usdc: string; now?: number; payment?: boolean },
): Transaction {
  let tx: Transaction;
  try {
    const parsed = TransactionBuilder.fromXDR(signedOrNot, Networks.TESTNET);
    if (!(parsed instanceof Transaction)) throw new Error("fee bump");
    tx = parsed;
  } catch {
    throw refuse("not a plain testnet transaction");
  }

  const now = rules.now ?? Math.floor(Date.now() / 1000);
  if (tx.source !== rules.publicKey) throw refuse("it belongs to another account");
  if (BigInt(tx.fee) > MAX_FEE) throw refuse("the fee is too high");
  const expires = Number(tx.timeBounds?.maxTime ?? 0);
  if (expires <= now || expires > now + MAX_LIFETIME) throw refuse("it has no safe expiry");
  if (tx.signatures.length > 0) throw refuse("it is already signed");

  const [op, ...extra] = tx.operations;
  if (!op || extra.length > 0 || op.type !== "invokeHostFunction") throw refuse("only escrow actions are allowed");
  if (op.source && op.source !== rules.publicKey) throw refuse("it acts for another account");
  if (op.func.type !== "hostFunctionTypeInvokeContract") throw refuse("only escrow actions are allowed");

  const call = contractCall(op.func.invokeContract);
  if (rules.payment && call.contract === rules.usdc) {
    if (call.fn !== "transfer") throw refuse("only plain payments are allowed on the test USDC contract");
    if (scValToNative(call.args[0]!) !== rules.publicKey) throw refuse("the payment is not from this wallet");
  } else {
    if (call.contract !== rules.escrow) throw refuse("it calls an unknown contract");
    if (!ALLOWED.has(call.fn)) throw refuse("that escrow action is not allowed");
  }

  for (const entry of op.auth ?? []) {
    if (entry.credentials.type !== "sorobanCredentialsSourceAccount") throw refuse("it carries foreign permissions");
    const root = entry.rootInvocation;
    if (root.function.type !== "sorobanAuthorizedFunctionTypeContractFn") throw refuse("unexpected permission");
    if (!root.function.contractFn.equals(op.func.invokeContract)) throw refuse("the permission does not match the call");
    assertNested(call.fn, root.subInvocations, rules);
  }
  return tx;
}

function assertNested(
  fn: string,
  nested: readonly xdr.SorobanAuthorizedInvocation[],
  rules: { publicKey: string; escrow: string; usdc: string },
) {
  if (nested.length === 0) return;
  const [only, ...more] = nested;
  if (fn !== "fund" || more.length > 0 || only!.subInvocations.length > 0) throw refuse("unexpected nested permission");
  if (only!.function.type !== "sorobanAuthorizedFunctionTypeContractFn") throw refuse("unexpected nested permission");
  const deposit = contractCall(only!.function.contractFn);
  const [from, to] = deposit.args.map(scValToNative);
  if (deposit.contract !== rules.usdc || deposit.fn !== "transfer" || from !== rules.publicKey || to !== rules.escrow) {
    throw refuse("the deposit does not go to the escrow");
  }
}
