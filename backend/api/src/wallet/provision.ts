import { Keypair } from "@stellar/stellar-sdk";
import { decryptSecret, encryptSecret } from "../auth/secrets.ts";
import type { Ctx } from "../context.ts";
import { withLock } from "../mutex.ts";

export interface Wallet {
  user_id: string;
  public_key: string;
  // Null for passkey wallets: their key never leaves the user's device.
  encrypted_secret: string | null;
  active_mode: "managed" | "varial" | "passkey";
  varial_public_key: string | null;
  usdc_trustline_ready: boolean;
}

export const activeAddress = (w: Wallet) =>
  w.active_mode === "varial" && w.varial_public_key ? w.varial_public_key : w.public_key;

export const builtInMode = (w: Wallet) => (w.encrypted_secret === null ? ("passkey" as const) : ("managed" as const));

async function deployForPasskey(ctx: Ctx, wallet: Wallet): Promise<Wallet> {
  const [key] = await ctx.db.query("SELECT credential_id, public_key FROM passkeys WHERE user_id = $1 ORDER BY created_at LIMIT 1", [wallet.user_id]);
  if (!key) throw new Error("passkey wallet without a passkey");
  if (!(await ctx.stellar.account(wallet.public_key)).exists) {
    await ctx.stellar.deployPasskeyWallet(key.credential_id, key.public_key);
  }
  await ctx.db.query("UPDATE wallets SET usdc_trustline_ready = true WHERE user_id = $1", [wallet.user_id]);
  return { ...wallet, usdc_trustline_ready: true };
}

/**
 * Safe to call any number of times. The key is stored before anything touches the network,
 * so a failed step is simply picked up again on the next call.
 */
export function ensureWallet(ctx: Ctx, userId: string): Promise<Wallet> {
  return withLock(`wallet:${userId}`, async () => {
    const find = async () => (await ctx.db.query<Wallet>("SELECT * FROM wallets WHERE user_id = $1", [userId]))[0];
    let wallet = await find();
    if (!wallet) {
      const pair = Keypair.random();
      await ctx.db.query(
        "INSERT INTO wallets (user_id, public_key, encrypted_secret) VALUES ($1, $2, $3) ON CONFLICT (user_id) DO NOTHING",
        [userId, pair.publicKey(), encryptSecret(pair.secret(), userId, ctx.config.WALLET_ENCRYPTION_KEY)],
      );
      wallet = (await find())!;
    }
    if (wallet.usdc_trustline_ready) return wallet;
    if (wallet.encrypted_secret === null) return deployForPasskey(ctx, wallet);

    const state = await ctx.stellar.account(wallet.public_key);
    if (!state.exists) await ctx.stellar.createAccount(wallet.public_key);
    if (!state.hasTrustline) {
      await ctx.stellar.addTrustline(decryptSecret(wallet.encrypted_secret, userId, ctx.config.WALLET_ENCRYPTION_KEY));
    }
    await ctx.db.query("UPDATE wallets SET usdc_trustline_ready = true WHERE user_id = $1", [userId]);
    return { ...wallet, usdc_trustline_ready: true };
  });
}
