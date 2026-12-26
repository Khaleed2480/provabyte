import {
  Account, Asset, BASE_FEE, Contract, Horizon, Keypair, Networks, NotFoundError, Operation, StrKey, TransactionBuilder, nativeToScVal,
  rpc, scValToNative, type xdr,
} from "@stellar/stellar-sdk";
import type { Config } from "../config.ts";
import { upstream } from "../errors.ts";
import { withLock } from "../mutex.ts";
import { formatAmount } from "./amounts.ts";
import { deployPasskeyWallet, passkeyWalletAddress } from "./passkey-wallet.ts";
import type { SponsorPool } from "./sponsor.ts";

export interface Balances {
  xlm: string;
  usdc: string;
}
export interface AccountState {
  exists: boolean;
  hasTrustline: boolean;
  balances: Balances;
}

// Classic Stellar operations: accounts, trustlines and test USDC payments.
export interface Stellar {
  account(address: string): Promise<AccountState>;
  createAccount(address: string): Promise<void>;
  addTrustline(secret: string): Promise<void>;
  sendTestUsdc(to: string, amount: number): Promise<string>;
  passkeyAddress(credentialId: string): string;
  deployPasskeyWallet(credentialId: string, publicKey: string): Promise<void>;
}

const ZERO = "0.0000000";

export function stellarClient(config: Config, server: rpc.Server, sponsor: SponsorPool): Stellar {
  const horizon = new Horizon.Server(config.STELLAR_HORIZON_URL);
  const usdc = new Asset("USDC", config.TESTNET_USDC_ISSUER);
  const treasury = Keypair.fromSecret(config.TESTNET_TREASURY_SECRET);

  async function send(signer: Keypair, op: xdr.Operation): Promise<string> {
    // One at a time per account, or two sends would reuse a sequence number.
    return withLock(`account:${signer.publicKey()}`, async () => {
      try {
        const source = await horizon.loadAccount(signer.publicKey());
        const tx = new TransactionBuilder(source, { fee: "10000", networkPassphrase: Networks.TESTNET })
          .addOperation(op)
          .setTimeout(60)
          .build();
        tx.sign(signer);
        return (await horizon.submitTransaction(tx)).hash;
      } catch {
        throw upstream("The Stellar test network did not accept the request. Try again in a moment.");
      }
    });
  }

  const token = new Contract(config.TESTNET_USDC_CONTRACT_ID);

  // Passkey wallets are contracts, so Horizon does not know them. The token contract does.
  async function contractAccount(address: string): Promise<AccountState> {
    try {
      const call = new TransactionBuilder(new Account(treasury.publicKey(), "0"), { fee: BASE_FEE, networkPassphrase: Networks.TESTNET })
        .addOperation(token.call("balance", nativeToScVal(address, { type: "address" })))
        .setTimeout(60)
        .build();
      const [found, sim] = await Promise.all([
        server.getLedgerEntries(new Contract(address).getFootprint()),
        server.simulateTransaction(call),
      ]);
      if (rpc.Api.isSimulationError(sim)) throw new Error("balance read failed");
      const exists = found.entries.length > 0;
      return { exists, hasTrustline: exists, balances: { xlm: ZERO, usdc: formatAmount(scValToNative(sim.result!.retval)) } };
    } catch {
      throw upstream("Could not read balances from the Stellar test network.");
    }
  }

  async function payContract(to: string, amount: number): Promise<string> {
    return withLock(`account:${treasury.publicKey()}`, async () => {
      try {
        const units = BigInt(amount) * 10_000_000n;
        const draft = new TransactionBuilder(await server.getAccount(treasury.publicKey()), { fee: BASE_FEE, networkPassphrase: Networks.TESTNET })
          .addOperation(
            token.call(
              "transfer",
              nativeToScVal(treasury.publicKey(), { type: "address" }),
              nativeToScVal(to, { type: "address" }),
              nativeToScVal(units, { type: "i128" }),
            ),
          )
          .setTimeout(60)
          .build();
        const tx = await server.prepareTransaction(draft);
        tx.sign(treasury);
        const sent = await server.sendTransaction(tx);
        const done = await server.pollTransaction(sent.hash, { attempts: 40, sleepStrategy: () => 1000 });
        if (done.status !== "SUCCESS") throw new Error(done.status);
        return sent.hash;
      } catch {
        throw upstream("The Stellar test network did not accept the request. Try again in a moment.");
      }
    });
  }

  return {
    async account(address) {
      if (StrKey.isValidContract(address)) return contractAccount(address);
      try {
        const account = await horizon.loadAccount(address);
        const xlm = account.balances.find((b) => b.asset_type === "native")?.balance ?? ZERO;
        const line = account.balances.find(
          (b) => "asset_code" in b && b.asset_code === usdc.code && b.asset_issuer === usdc.issuer,
        );
        return { exists: true, hasTrustline: Boolean(line), balances: { xlm, usdc: line?.balance ?? ZERO } };
      } catch (e) {
        if (e instanceof NotFoundError) {
          return { exists: false, hasTrustline: false, balances: { xlm: ZERO, usdc: ZERO } };
        }
        throw upstream("Could not read balances from the Stellar test network.");
      }
    },
    async createAccount(address) {
      const res = await fetch(`https://friendbot.stellar.org?addr=${encodeURIComponent(address)}`).catch(() => null);
      if (!res?.ok) throw upstream("Friendbot could not fund the new wallet.", "FriendbotUnavailable");
    },
    async addTrustline(secret) {
      await send(Keypair.fromSecret(secret), Operation.changeTrust({ asset: usdc }));
    },
    passkeyAddress: (credentialId) =>
      passkeyWalletAddress(credentialId, sponsor.deployerFor(Buffer.from(credentialId, "base64url")).address),
    async deployPasskeyWallet(credentialId, publicKey) {
      const { index, address } = sponsor.deployerFor(Buffer.from(credentialId, "base64url"));
      const { status } = await sponsor.submit(deployPasskeyWallet(credentialId, publicKey, address), {
        index,
        explain: () => upstream("The new wallet could not be set up yet. Try again in a moment."),
      });
      if (status !== "SUCCESS") throw upstream("The new wallet could not be set up yet. Try again in a moment.");
    },
    sendTestUsdc: (to, amount) =>
      StrKey.isValidContract(to) ? payContract(to, amount) : send(treasury, Operation.payment({ destination: to, asset: usdc, amount: String(amount) })),
  };
}
