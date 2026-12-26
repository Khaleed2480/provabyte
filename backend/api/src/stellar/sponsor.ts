import { Keypair, Networks, TransactionBuilder, hash, rpc, type xdr } from "@stellar/stellar-sdk";
import { badRequest, upstream } from "../errors.ts";

const CHANNELS = 4;
const MAX_FEE = 50_000_000n; // 5 test XLM, in stroops

/**
 * Pays network fees for passkey wallets, which hold no XLM. It can only pay:
 * these accounts are not signers on any wallet and hold no USDC.
 */
export function sponsorPool(server: rpc.Server, seed: string) {
  const channels = Array.from({ length: CHANNELS }, (_, i) =>
    Keypair.fromRawEd25519Seed(hash(Buffer.from(`${seed}:provabyte-sponsor:${i}`))),
  );
  // One transaction at a time per account, or two would claim the same sequence number.
  const tails: Promise<unknown>[] = channels.map(() => Promise.resolve());
  const waiting = channels.map(() => 0);

  async function onChannel<T>(index: number, job: (key: Keypair) => Promise<T>): Promise<T> {
    waiting[index]!++;
    const turn = tails[index]!.then(() => job(channels[index]!));
    tails[index] = turn.catch(() => {});
    return turn.finally(() => waiting[index]!--);
  }

  async function accountOf(key: Keypair) {
    try {
      return await server.getAccount(key.publicKey());
    } catch {
      const res = await fetch(`https://friendbot.stellar.org?addr=${key.publicKey()}`).catch(() => null);
      if (!res?.ok) throw upstream("The fee account could not be set up. Try again in a moment.", "SponsorUnavailable");
      return server.getAccount(key.publicKey());
    }
  }

  return {
    /** Always the same account for the same bytes, so a wallet address never depends on load. */
    deployerFor(bytes: Uint8Array) {
      const index = hash(bytes)[0]! % CHANNELS;
      return { index, address: channels[index]!.publicKey() };
    },

    /** Builds, checks, signs and sends one operation, then waits for the network's answer. */
    submit(
      operation: xdr.Operation,
      options: { index?: number; explain: (error: string) => Error; beforeSend?: (hash: string) => Promise<void> },
    ) {
      const index = options.index ?? waiting.indexOf(Math.min(...waiting));
      return onChannel(index, async (key) => {
        const draft = new TransactionBuilder(await accountOf(key), { fee: "1000", networkPassphrase: Networks.TESTNET })
          .addOperation(operation)
          .setTimeout(120)
          .build();
        const sim = await server.simulateTransaction(draft);
        if (rpc.Api.isSimulationError(sim)) throw options.explain(sim.error);
        const tx = rpc.assembleTransaction(draft, sim).build();
        if (BigInt(tx.fee) > MAX_FEE) throw badRequest("The network fee is unusually high. Try again later.", "FeeTooHigh");
        tx.sign(key);
        const id = Buffer.from(tx.hash()).toString("hex");
        await options.beforeSend?.(id);
        const sent = await server.sendTransaction(tx);
        if (sent.status === "ERROR") throw badRequest("The network rejected this transaction. Try again.", "TxRejected");
        if (sent.status === "TRY_AGAIN_LATER") throw upstream("The network is busy. Try again in a moment.");
        const done = await server.pollTransaction(id, { attempts: 40, sleepStrategy: () => 1000 });
        return { hash: id, status: done.status };
      });
    },
  };
}

export type SponsorPool = ReturnType<typeof sponsorPool>;
