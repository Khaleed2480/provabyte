import {
  Account, Asset, BASE_FEE, Contract, Keypair, Operation, SorobanDataBuilder, TransactionBuilder, hash, nativeToScVal, rpc, scValToNative, xdr,
} from "@stellar/stellar-sdk";
import { NETWORK_PASSPHRASE, SOROBAN_RPC_URL } from "@/config";
import deployment from "@/data/deployment.json";
import vault from "@/data/vault.json";

export type Attempt = { refused: boolean; reason: string; txHash: string | null };
export type Attack = {
  id: string;
  who: "stranger" | "freelancer" | "client" | "arbiter";
  title: string;
  plan: string;
  lesson: string;
};

// The first two are really sent to the network. The rest ask the live contract as the named person would.
export const ATTACKS: Attack[] = [
  { id: "drain", who: "stranger", title: "Send the money to myself", plan: "Tell the USDC contract to move all 100 from the escrow to your wallet.", lesson: "Only the escrow contract can move this money, and it has no function that sends it to a stranger." },
  { id: "forge", who: "stranger", title: "Forge the client's approval", plan: "Approve the delivered work in the client's name, signed with your own key.", lesson: "Your signature is not the client's. Pretending to be someone needs their key." },
  { id: "claim", who: "freelancer", title: "Claim the pay early", plan: "You delivered, but the client still has time to review. Take the 50 now.", lesson: "The freelancer is paid for silence only after the review clock runs out." },
  { id: "refund", who: "client", title: "Take the money back", plan: "The money is locked but the second part is not delivered. Refund yourself today.", lesson: "The client gets a refund only after the delivery deadline is missed." },
  { id: "resolve", who: "arbiter", title: "Hand it to a friend", plan: "You settle disputes. Give the full 50 to the freelancer right now.", lesson: "With no open dispute, the arbiter has no power at all." },
];

const server = new rpc.Server(SOROBAN_RPC_URL);
const address = (a: string) => nativeToScVal(a, { type: "address" });
const u32 = (n: number) => nativeToScVal(n, { type: "u32" });
const i128 = (n: bigint) => nativeToScVal(n, { type: "i128" });
const first = [u32(vault.agreementId), u32(0)];
const second = [u32(vault.agreementId), u32(1)];
const HALF = BigInt(500_000_000);

const REFUSALS: Record<string, string> = {
  "11": "Nothing here is open to that action.",
  "12": "The clock has not run out yet.",
};

const build = (source: Account, target: string, fn: string, args: xdr.ScVal[]) =>
  new TransactionBuilder(source, { fee: BASE_FEE, networkPassphrase: NETWORK_PASSPHRASE })
    .addOperation(new Contract(target).call(fn, ...args))
    .setTimeout(120)
    .build();

/** What the contract holds for this agreement right now, read straight from Stellar. */
export async function readVault(): Promise<number> {
  const sim = await server.simulateTransaction(build(new Account(vault.client, "0"), vault.escrow, "get", [u32(vault.agreementId)]));
  if (rpc.Api.isSimulationError(sim) || !sim.result) throw new Error("Stellar did not answer. Try again in a moment.");
  const agreement = scValToNative(sim.result.retval) as { milestones: { amount: bigint; status: number }[] };
  // 0 Pending, 1 Submitted and 2 Disputed are still locked.
  const held = agreement.milestones.filter((m) => m.status < 3).reduce((sum, m) => sum + m.amount, BigInt(0));
  return Number(held) / 1e7;
}

// Asks the live contract what would happen. As the source account, the person's own signature is taken as given.
async function dryRun(who: string, fn: string, args: xdr.ScVal[]): Promise<Attempt> {
  const sim = await server.simulateTransaction(build(new Account(who, "0"), vault.escrow, fn, args));
  if (!rpc.Api.isSimulationError(sim)) return { refused: false, reason: "The contract would have allowed it.", txHash: null };
  const code = /Error\(Contract, #(\d+)\)/.exec(sim.error)?.[1] ?? "";
  if (!REFUSALS[code]) throw new Error("Stellar gave an unexpected answer. Try again in a moment.");
  return { refused: true, reason: `Contract error ${code}: ${REFUSALS[code]}`, txHash: null };
}

let thief: Keypair | null = null;
async function thiefWallet(): Promise<Keypair> {
  if (thief) return thief;
  const key = Keypair.random();
  const res = await fetch(`https://friendbot.stellar.org?addr=${key.publicKey()}`).catch(() => null);
  if (!res?.ok) throw new Error("The test network could not make a thief wallet. Try again in a moment.");
  // Ready to receive the loot, so a refusal can only be about permission.
  const tx = new TransactionBuilder(await server.getAccount(key.publicKey()), { fee: "10000", networkPassphrase: NETWORK_PASSPHRASE })
    .addOperation(Operation.changeTrust({ asset: new Asset("USDC", deployment.usdc.issuer) }))
    .setTimeout(60)
    .build();
  tx.sign(key);
  const { hash: id } = await server.sendTransaction(tx);
  const done = await server.pollTransaction(id, { attempts: 30, sleepStrategy: () => 1000 });
  if (done.status !== "SUCCESS") throw new Error("The test network could not make a thief wallet. Try again in a moment.");
  return (thief = key);
}

function forgeSignature(entry: xdr.SorobanAuthorizationEntry, key: Keypair, expires: number): xdr.SorobanAuthorizationEntry {
  const c = entry.credentials;
  const victim = c.type === "sorobanCredentialsAddress" ? c.address : c.type === "sorobanCredentialsAddressV2" ? c.addressV2 : null;
  if (!victim) throw new Error("Stellar gave an unexpected answer. Try again in a moment.");
  const payload = hash(
    xdr.HashIdPreimage.envelopeTypeSorobanAuthorization(
      new xdr.HashIdPreimageSorobanAuthorization({
        networkId: hash(new TextEncoder().encode(NETWORK_PASSPHRASE)),
        nonce: victim.nonce,
        signatureExpirationLedger: expires,
        invocation: entry.rootInvocation,
      }),
    ).toXdr(),
  );
  const field = (name: string, bytes: Uint8Array) => new xdr.ScMapEntry({ key: xdr.ScVal.scvSymbol(name), val: xdr.ScVal.scvBytes(bytes) });
  const signature = xdr.ScVal.scvVec([xdr.ScVal.scvMap([field("public_key", key.rawPublicKey()), field("signature", key.sign(payload))])]);
  return new xdr.SorobanAuthorizationEntry({
    credentials: xdr.SorobanCredentials.sorobanCredentialsAddress(
      new xdr.SorobanAddressCredentials({ address: victim.address, nonce: victim.nonce, signatureExpirationLedger: expires, signature }),
    ),
    rootInvocation: entry.rootInvocation,
  });
}

// A real transaction from a throwaway wallet. The network includes it, runs it, and fails it in public.
async function realAttempt(target: string, fn: string, args: (thief: string) => xdr.ScVal[], victim: string, why: string): Promise<Attempt> {
  const key = await thiefWallet();
  const source = await server.getAccount(key.publicKey());
  const draft = build(source, target, fn, args(key.publicKey()));
  const plan = await server.simulateTransaction(draft);
  if (rpc.Api.isSimulationError(plan) || !plan.result) throw new Error("Stellar gave an unexpected answer. Try again in a moment.");

  const forged = plan.result.auth.map((entry) => forgeSignature(entry, key, plan.latestLedger + 100));
  const [op] = draft.operations;
  if (op.type !== "invokeHostFunction") throw new Error("not a contract call");
  const victimKey = victim.startsWith("G")
    ? xdr.LedgerKey.account(new xdr.LedgerKeyAccount({ accountId: Keypair.fromPublicKey(victim).xdrAccountId() }))
    : new Contract(victim).getFootprint();
  const tx = new TransactionBuilder(new Account(key.publicKey(), (BigInt(source.sequenceNumber()) - BigInt(1)).toString()), {
    fee: (BigInt(plan.minResourceFee) + BigInt(2_000_000)).toString(),
    networkPassphrase: NETWORK_PASSPHRASE,
  })
    .addOperation(Operation.invokeHostFunction({ func: op.func, auth: forged }))
    // The network must be able to look up the real owner in order to say no.
    .setSorobanData(addKey(plan.transactionData, victimKey).build())
    .setTimeout(120)
    .build();
  tx.sign(key);
  const sent = await server.sendTransaction(tx);
  if (sent.status === "ERROR") throw new Error("Stellar would not even accept the attempt. Try again in a moment.");
  const done = await server.pollTransaction(sent.hash, { attempts: 30, sleepStrategy: () => 1000 });
  if (done.status === "NOT_FOUND") throw new Error("Stellar is slow to answer. Try again in a moment.");
  return done.status === "FAILED"
    ? { refused: true, reason: `The network ran your transaction and refused it. ${why}`, txHash: sent.hash }
    : { refused: false, reason: "The transaction went through.", txHash: sent.hash };
}

function addKey(data: SorobanDataBuilder, key: xdr.LedgerKey) {
  const [reads, writes] = [data.getReadOnly(), data.getReadWrite()];
  const known = [...reads, ...writes].some((k) => k.equals(key));
  return known ? data : data.setFootprint([...reads, key], writes);
}

export function attempt(id: string): Promise<Attempt> {
  switch (id) {
    case "drain":
      return realAttempt(vault.usdc, "transfer", (me) => [address(vault.escrow), address(me), i128(BigInt(1_000_000_000))], vault.escrow, "The escrow never agreed to this payment.");
    case "forge":
      return realAttempt(vault.escrow, "approve", () => first, vault.client, "The signature is not the client's.");
    case "claim":
      return dryRun(vault.freelancer, "claim_on_silence", first);
    case "refund":
      return dryRun(vault.client, "refund", second);
    default:
      return dryRun(vault.arbiter, "resolve", [...first, i128(HALF)]);
  }
}
