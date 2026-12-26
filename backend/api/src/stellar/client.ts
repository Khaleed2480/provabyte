import { Asset, Horizon, Keypair, Networks, NotFoundError, Operation, TransactionBuilder, type xdr } from "@stellar/stellar-sdk";
import type { Config } from "../config.ts";
import { upstream } from "../errors.ts";
import { withLock } from "../mutex.ts";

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
}

const ZERO = "0.0000000";

export function stellarClient(config: Config): Stellar {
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

  return {
    async account(address) {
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
    sendTestUsdc: (to, amount) =>
      send(treasury, Operation.payment({ destination: to, asset: usdc, amount: String(amount) })),
  };
}
