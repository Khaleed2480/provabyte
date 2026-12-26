import { Account, Address, Asset, Contract, Keypair, Networks, Operation, TransactionBuilder, nativeToScVal, xdr } from "@stellar/stellar-sdk";
import { describe, expect, test } from "vitest";
import { assertSignable } from "../src/stellar/guard.ts";
import { ESCROW, USDC } from "./helpers.ts";

const me = Keypair.random();
const thief = Keypair.random().publicKey();
const rules = { publicKey: me.publicKey(), escrow: ESCROW, usdc: USDC };

const invocation = (contract: string, fn: string, args: xdr.ScVal[], sub: xdr.SorobanAuthorizedInvocation[] = []) =>
  new xdr.SorobanAuthorizedInvocation({
    function: xdr.SorobanAuthorizedFunction.sorobanAuthorizedFunctionTypeContractFn(
      new xdr.InvokeContractArgs({ contractAddress: new Address(contract).toScAddress(), functionName: fn, args }),
    ),
    subInvocations: sub,
  });
const auth = (root: xdr.SorobanAuthorizedInvocation) =>
  new xdr.SorobanAuthorizationEntry({
    credentials: xdr.SorobanCredentials.sorobanCredentialsSourceAccount(),
    rootInvocation: root,
  });

const id = [nativeToScVal(1, { type: "u32" })];
const transfer = (from: string, to: string) => [
  new Address(from).toScVal(),
  new Address(to).toScVal(),
  nativeToScVal(5n, { type: "i128" }),
];

function tx(ops: xdr.Operation[], o: { source?: string; fee?: string; timeout?: number } = {}) {
  const b = new TransactionBuilder(new Account(o.source ?? me.publicKey(), "1"), {
    fee: o.fee ?? "100",
    networkPassphrase: Networks.TESTNET,
  });
  ops.forEach((op) => b.addOperation(op));
  return b.setTimeout(o.timeout ?? 300).build();
}
const invoke = (contract: string, fn: string, args: xdr.ScVal[], entries: xdr.SorobanAuthorizationEntry[] = [], source?: string) =>
  Operation.invokeContractFunction({ contract, function: fn, args, auth: entries, ...(source ? { source } : {}) });
const deposit = (from: string, to: string, token = USDC, fn = "transfer") =>
  auth(invocation(ESCROW, "fund", id, [invocation(token, fn, transfer(from, to))]));

const check = (t: { toXDR(): string }) => () => assertSignable(t.toXDR(), rules);

describe("signs", () => {
  test("a funding call with its exact deposit", () => {
    expect(check(tx([invoke(ESCROW, "fund", id, [deposit(me.publicKey(), ESCROW)])]))).not.toThrow();
  });
  test("a plain escrow action", () => {
    expect(check(tx([invoke(ESCROW, "approve", id, [auth(invocation(ESCROW, "approve", id))])]))).not.toThrow();
  });
});

describe("refuses", () => {
  const good = () => invoke(ESCROW, "fund", id, [deposit(me.publicKey(), ESCROW)]);
  const cases: Record<string, () => { toXDR(): string }> = {
    "a direct USDC transfer": () => tx([invoke(USDC, "transfer", transfer(me.publicKey(), thief))]),
    "a classic payment": () => tx([Operation.payment({ destination: thief, asset: Asset.native(), amount: "1" })]),
    "adding a signer": () => tx([Operation.setOptions({ signer: { ed25519PublicKey: thief, weight: 1 } })]),
    "an account merge": () => tx([Operation.accountMerge({ destination: thief })]),
    "a second operation": () => tx([good(), Operation.payment({ destination: thief, asset: Asset.native(), amount: "1" })]),
    "another source account": () => tx([good()], { source: thief }),
    "an operation for another account": () => tx([invoke(ESCROW, "fund", id, [], thief)]),
    "an unknown escrow function": () => tx([invoke(ESCROW, "upgrade", id)]),
    "a deposit to someone else": () => tx([invoke(ESCROW, "fund", id, [deposit(me.publicKey(), thief)])]),
    "a deposit in another token": () => tx([invoke(ESCROW, "fund", id, [deposit(me.publicKey(), ESCROW, ESCROW)])]),
    "an approval instead of a deposit": () => tx([invoke(ESCROW, "fund", id, [deposit(me.publicKey(), ESCROW, USDC, "approve")])]),
    "a deposit hidden in another action": () =>
      tx([invoke(ESCROW, "approve", id, [auth(invocation(ESCROW, "approve", id, [invocation(USDC, "transfer", transfer(me.publicKey(), ESCROW))]))])]),
    "a permission for a different call": () => tx([invoke(ESCROW, "approve", id, [auth(invocation(USDC, "transfer", transfer(me.publicKey(), thief)))])]),
    "a permission with other arguments": () =>
      tx([invoke(ESCROW, "approve", id, [auth(invocation(ESCROW, "approve", [nativeToScVal(2, { type: "u32" })]))])]),
    "a huge fee": () => tx([good()], { fee: "300000000" }),
    "a far expiry": () => tx([good()], { timeout: 86_400 }),
    "no expiry": () => tx([good()], { timeout: 0 }),
    "an already signed transaction": () => {
      const t = tx([good()]);
      t.sign(Keypair.random());
      return t;
    },
    "a fee bump": () => {
      const inner = tx([good()]);
      inner.sign(me);
      return TransactionBuilder.buildFeeBumpTransaction(me, "1000", inner, Networks.TESTNET);
    },
    garbage: () => ({ toXDR: () => "AAAA" }),
  };
  for (const [name, make] of Object.entries(cases)) test(name, () => expect(check(make())).toThrow(/Refused to sign/));

  test("money leaves only from this wallet, and only when its owner asked to send", () => {
    const pay = (from: string) => tx([invoke(USDC, "transfer", transfer(from, thief))]).toXDR();
    expect(() => assertSignable(pay(me.publicKey()), { ...rules, payment: true })).not.toThrow();
    expect(() => assertSignable(pay(thief), { ...rules, payment: true })).toThrow(/not from this wallet/);
    const approval = tx([invoke(USDC, "approve", transfer(me.publicKey(), thief))]).toXDR();
    expect(() => assertSignable(approval, { ...rules, payment: true })).toThrow(/only plain payments/);
  });

  test("a transaction for another network", () => {
    const t = new TransactionBuilder(new Account(me.publicKey(), "1"), { fee: "100", networkPassphrase: Networks.PUBLIC })
      .addOperation(new Contract(ESCROW).call("fund", ...id))
      .setTimeout(300)
      .build();
    // XDR carries no network name, so the testnet hash simply never matches a mainnet one.
    const seen = assertSignable(t.toXDR(), rules);
    expect(Buffer.from(seen.hash())).not.toEqual(Buffer.from(t.hash()));
  });
});
