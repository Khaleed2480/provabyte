import {
  Account, Address, BASE_FEE, Contract, Keypair, Networks, Operation, TransactionBuilder, nativeToScVal, rpc, scValToNative, xdr,
  hash as hashOf,
} from "@stellar/stellar-sdk";
import type { Config } from "../config.ts";
import { ApiError, badRequest, conflict, upstream } from "../errors.ts";
import { newDeviceRule } from "./passkey-wallet.ts";
import { credentialsOf, isSmartWallet } from "./smart-auth.ts";
import type { SponsorPool } from "./sponsor.ts";

export type AgreementStatus = "Draft" | "Funded" | "Cancelled";
export type MilestoneStatus = "Pending" | "Submitted" | "Disputed" | "Released" | "Refunded";

export interface ChainMilestone {
  brief: string;
  amount: bigint;
  deadline: number;
  reviewWindow: number;
  status: MilestoneStatus;
  submittedAt: number | null;
  disputedAt: number | null;
  closedAt: number | null;
  paid: bigint;
  deliverable: string | null;
  splitBy: string | null;
  splitAmount: bigint;
}
export interface ChainAgreement {
  id: number;
  freelancer: string;
  client: string;
  arbiter: string;
  status: AgreementStatus;
  total: bigint;
  termsHash: string;
  milestones: ChainMilestone[];
}

export interface MilestoneTerms {
  brief: string;
  amount: bigint;
  deadline: number;
  reviewWindow: number;
}

export type EscrowCall =
  | { fn: "create"; freelancer: string; client: string; arbiter: string; milestones: MilestoneTerms[] }
  | { fn: "fund"; id: number }
  | { fn: "cancel"; caller: string; id: number }
  | { fn: "submit"; id: number; index: number; deliverable: string }
  | { fn: "approve" | "refund" | "claim_on_silence"; id: number; index: number }
  | { fn: "dispute" | "expire_dispute"; caller: string; id: number; index: number }
  | { fn: "agree_split"; caller: string; id: number; index: number; toFreelancer: bigint }
  | { fn: "resolve"; id: number; index: number; toFreelancer: bigint }
  | { fn: "withdraw"; who: string }
  // Not on the escrow: a plain payment on the test USDC contract.
  | { fn: "transfer"; from: string; to: string; amount: bigint }
  // Not on the escrow either: a passkey wallet changing which devices control it.
  | { fn: "add_context_rule"; wallet: string; credentialId: string; publicKey: string }
  | { fn: "remove_context_rule"; wallet: string; ruleId: number };

/** What a passkey wallet has to approve: one call, and the permission that covers it. */
export interface PasskeyRequest {
  id: string;
  invocation: string;
  auth: string;
  latestLedger: number;
}

export type TxOutcome =
  | { status: "pending" }
  | { status: "failed" }
  | { status: "success"; closedAt: number; value: unknown };

export interface EscrowApi {
  prepare(source: string, call: EscrowCall): Promise<{ xdr: string; hash: string }>;
  preparePasskey(source: string, call: EscrowCall): Promise<PasskeyRequest>;
  sendPasskey(invocation: string, signedAuth: string, beforeSend: (hash: string) => Promise<void>): Promise<void>;
  send(signedXdr: string): Promise<void>;
  outcome(hash: string, attempts?: number): Promise<TxOutcome>;
  count(): Promise<number>;
  get(ids: number[]): Promise<ChainAgreement[]>;
  owed(address: string): Promise<bigint>;
  arbiterWindow(): Promise<number>;
}

const AGREEMENT = ["Draft", "Funded", "Cancelled"] as const;
const MILESTONE = ["Pending", "Submitted", "Disputed", "Released", "Refunded"] as const;

// Same numbers as the contract's Error enum.
const REASONS: Record<number, string> = {
  1: "That agreement does not exist.",
  2: "That milestone does not exist.",
  3: "Freelancer, client and arbiter must be three different addresses.",
  4: "Use between 1 and 20 milestones.",
  5: "A milestone amount is out of range.",
  6: "A delivery deadline must be in the future and within two years.",
  7: "A review window must be between 1 minute and 90 days.",
  9: "This agreement is no longer an open offer.",
  10: "This agreement is not funded yet.",
  11: "This milestone has already moved on. Refresh the page.",
  12: "The clock has not run out yet.",
  13: "The time for this action has passed.",
  14: "The split must be between zero and the milestone amount.",
  15: "Only the two parties can do that.",
  16: "There is nothing to withdraw.",
};

export function explainFailure(text: string): ApiError {
  const code = Number(/Error\(Contract, #(\d+)\)/.exec(text)?.[1]);
  if (REASONS[code]) return conflict(REASONS[code], `Contract${code}`);
  if (/resulting balance is not within the allowed range|balance is not sufficient/i.test(text)) {
    return conflict("There is not enough test USDC in this wallet.", "InsufficientBalance");
  }
  if (/trustline entry is missing/i.test(text)) return badRequest("That address cannot receive our test USDC yet.", "NoTrustline");
  if (/Auth/.test(text)) return badRequest("This wallet is not allowed to do that.", "NotAllowed");
  return badRequest("The contract refused this action.", "ContractRefused");
}

const addr = (a: string) => new Address(a).toScVal();
const u32 = (n: number) => nativeToScVal(n, { type: "u32" });
const i128 = (n: bigint) => nativeToScVal(n, { type: "i128" });
const bytes = (hex: string) => nativeToScVal(Buffer.from(hex, "hex"));

function argsOf(call: EscrowCall): xdr.ScVal[] {
  switch (call.fn) {
    case "create": {
      const milestones = call.milestones.map((m) =>
        nativeToScVal(
          {
            amount: m.amount,
            brief: Buffer.from(m.brief, "hex"),
            deadline: BigInt(m.deadline),
            review_window: BigInt(m.reviewWindow),
          },
          {
            type: {
              amount: ["symbol", "i128"],
              brief: ["symbol", "bytes"],
              deadline: ["symbol", "u64"],
              review_window: ["symbol", "u64"],
            },
          },
        ),
      );
      return [addr(call.freelancer), addr(call.client), addr(call.arbiter), nativeToScVal(milestones)];
    }
    case "fund":
      return [u32(call.id)];
    case "cancel":
      return [addr(call.caller), u32(call.id)];
    case "submit":
      return [u32(call.id), u32(call.index), bytes(call.deliverable)];
    case "approve":
    case "refund":
    case "claim_on_silence":
      return [u32(call.id), u32(call.index)];
    case "dispute":
    case "expire_dispute":
      return [addr(call.caller), u32(call.id), u32(call.index)];
    case "agree_split":
      return [addr(call.caller), u32(call.id), u32(call.index), i128(call.toFreelancer)];
    case "resolve":
      return [u32(call.id), u32(call.index), i128(call.toFreelancer)];
    case "withdraw":
      return [addr(call.who)];
    case "transfer":
      return [addr(call.from), addr(call.to), i128(call.amount)];
    case "add_context_rule":
      return newDeviceRule(call.credentialId, call.publicKey);
    case "remove_context_rule":
      return [u32(call.ruleId)];
  }
}

const hex = (v: Uint8Array) => Buffer.from(v).toString("hex");
const time = (v: bigint) => (v === 0n ? null : Number(v));

function toAgreement(value: xdr.ScVal): ChainAgreement {
  const a = scValToNative(value);
  return {
    id: a.id,
    freelancer: a.freelancer,
    client: a.client,
    arbiter: a.arbiter,
    status: AGREEMENT[a.status as number]!,
    total: a.total,
    termsHash: hex(a.terms_hash),
    milestones: a.milestones.map((m: any) => ({
      brief: hex(m.brief),
      amount: m.amount,
      deadline: Number(m.deadline),
      reviewWindow: Number(m.review_window),
      status: MILESTONE[m.status as number]!,
      submittedAt: time(m.submitted_at),
      disputedAt: time(m.disputed_at),
      closedAt: time(m.closed_at),
      paid: m.paid,
      deliverable: m.deliverable ? hex(m.deliverable) : null,
      splitBy: m.split_by ?? null,
      splitAmount: m.split_amount,
    })),
  };
}

const isFinal = (a: ChainAgreement) =>
  a.status === "Cancelled" ||
  (a.status === "Funded" && a.milestones.every((m) => m.status === "Released" || m.status === "Refunded"));

export function escrowClient(config: Config, server: rpc.Server, sponsor: SponsorPool): EscrowApi {
  const contract = new Contract(config.PROVABYTE_ESCROW_CONTRACT_ID);
  const reader = Keypair.fromSecret(config.TESTNET_TREASURY_SECRET).publicKey();
  const finished = new Map<number, ChainAgreement>();

  const usdc = new Contract(config.TESTNET_USDC_CONTRACT_ID);
  const targetOf = (call: EscrowCall) => ("wallet" in call ? new Contract(call.wallet) : call.fn === "transfer" ? usdc : contract);

  const build = (source: Account, fn: string, args: xdr.ScVal[], target = contract) =>
    new TransactionBuilder(source, { fee: BASE_FEE, networkPassphrase: Networks.TESTNET })
      .addOperation(target.call(fn, ...args))
      .setTimeout(300)
      .build();

  async function guard<T>(job: () => Promise<T>): Promise<T> {
    try {
      return await job();
    } catch (e) {
      if (e instanceof ApiError) throw e;
      throw upstream("The Stellar test network did not respond. Try again in a moment.");
    }
  }

  const read = (fn: string, ...args: xdr.ScVal[]) =>
    guard(async () => {
      const sim = await server.simulateTransaction(build(new Account(reader, "0"), fn, args));
      if (rpc.Api.isSimulationError(sim)) throw explainFailure(sim.error);
      return scValToNative(sim.result!.retval);
    });

  const keyOf = (id: number) =>
    xdr.LedgerKey.contractData(
      new xdr.LedgerKeyContractData({
        contract: contract.address().toScAddress(),
        key: nativeToScVal([nativeToScVal("Agreement", { type: "symbol" }), u32(id)]),
        durability: xdr.ContractDataDurability.persistent,
      }),
    );

  return {
    prepare: (source, call) =>
      guard(async () => {
        const account = await server.getAccount(source).catch(() => {
          throw badRequest("This wallet does not exist on testnet yet. Fund it with test XLM first.", "NoAccount");
        });
        const tx = build(account, call.fn, argsOf(call), targetOf(call));
        const sim = await server.simulateTransaction(tx);
        if (rpc.Api.isSimulationError(sim)) throw explainFailure(sim.error);
        const ready = rpc.assembleTransaction(tx, sim).build();
        return { xdr: ready.toXDR(), hash: Buffer.from(ready.hash()).toString("hex") };
      }),

    preparePasskey: (source, call) =>
      guard(async () => {
        // The reader is never charged: this transaction is only simulated.
        const tx = build(new Account(reader, "0"), call.fn, argsOf(call), targetOf(call));
        const sim = await server.simulateTransaction(tx);
        if (rpc.Api.isSimulationError(sim)) throw explainFailure(sim.error);
        const [auth, ...more] = sim.result?.auth ?? [];
        const signer = auth && isSmartWallet(auth) ? Address.fromScAddress(credentialsOf(auth).address).toString() : null;
        if (!auth || more.length > 0 || signer !== source) throw badRequest("This wallet is not allowed to do that.", "NotAllowed");
        const [op] = tx.operations;
        if (op?.type !== "invokeHostFunction") throw new Error("not a contract call");
        return {
          // Each permission carries its own random nonce, so the id never repeats.
          id: Buffer.from(hashOf(auth.toXdr())).toString("hex"),
          invocation: op.func.toXdr("base64"),
          auth: auth.toXdr("base64"),
          latestLedger: sim.latestLedger,
        };
      }),

    sendPasskey: (invocation, signedAuth, beforeSend) =>
      guard(async () => {
        const operation = Operation.invokeHostFunction({
          func: xdr.HostFunction.fromXdr(invocation, "base64"),
          auth: [xdr.SorobanAuthorizationEntry.fromXdr(signedAuth, "base64")],
        });
        await sponsor.submit(operation, { explain: explainFailure, beforeSend });
      }),

    send: (signedXdr) =>
      guard(async () => {
        const res = await server.sendTransaction(TransactionBuilder.fromXDR(signedXdr, Networks.TESTNET));
        if (res.status === "ERROR") throw badRequest("The network rejected this transaction. Try again.", "TxRejected");
        if (res.status === "TRY_AGAIN_LATER") throw upstream("The network is busy. Try again in a moment.");
      }),

    outcome: (hash, attempts = 1) =>
      guard(async () => {
        const res = await server.pollTransaction(hash, { attempts, sleepStrategy: () => 1000 });
        if (res.status === "NOT_FOUND") return { status: "pending" };
        if (res.status === "FAILED") return { status: "failed" };
        return {
          status: "success",
          closedAt: Number(res.createdAt),
          value: res.returnValue ? scValToNative(res.returnValue) : null,
        };
      }),

    count: async () => Number(await read("count")),
    owed: async (address) => BigInt(await read("owed", addr(address))),
    arbiterWindow: async () => Number(await read("arbiter_window")),

    get: (ids) =>
      guard(async () => {
        const fresh = new Map<number, ChainAgreement>();
        const wanted = ids.filter((id) => !finished.has(id));
        for (let i = 0; i < wanted.length; i += 100) {
          const { entries } = await server.getLedgerEntries(...wanted.slice(i, i + 100).map(keyOf));
          for (const entry of entries) {
            if (entry.val.type !== "contractData") continue;
            const a = toAgreement(entry.val.contractData.val);
            fresh.set(a.id, a);
            if (isFinal(a)) finished.set(a.id, a);
          }
        }
        return ids.flatMap((id) => fresh.get(id) ?? finished.get(id) ?? []);
      }),
  };
}
