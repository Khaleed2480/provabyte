import { Keypair, Networks, StrKey, TransactionBuilder } from "@stellar/stellar-sdk";
import type { FastifyInstance, FastifyRequest } from "fastify";
import { z } from "zod";
import { balanceOf } from "../bytes/ledger.ts";
import { decryptSecret } from "../auth/secrets.ts";
import { requireUser, sessionCredential } from "../auth/sessions.ts";
import type { Ctx } from "../context.ts";
import { badRequest, conflict, forbidden, tooMany } from "../errors.ts";
import { withLock } from "../mutex.ts";
import { formatAmount, parseAmount } from "../stellar/amounts.ts";
import { assertSignable } from "../stellar/guard.ts";
import { activeAddress, builtInMode, ensureWallet, type Wallet } from "./provision.ts";
import { prepareTx } from "../agreements/transactions.ts";

const FAUCET_AMOUNT = 100;
const FAUCET_DAILY = 1000;
const FAUCET_COOLDOWN_SECONDS = 20;

const modeBody = z.discriminatedUnion("mode", [
  z.object({ mode: z.literal("managed") }),
  z.object({ mode: z.literal("passkey") }),
  z.object({
    mode: z.literal("varial"),
    varialPublicKey: z.string().refine(StrKey.isValidEd25519PublicKey, "That is not a valid Stellar address."),
  }),
]);

const sendBody = z.object({
  to: z
    .string()
    .trim()
    .refine((v) => StrKey.isValidEd25519PublicKey(v) || StrKey.isValidContract(v), "That is not a valid Stellar address."),
  amount: z.string(),
});

function hashOfTx(xdr: string): string | null {
  try {
    return Buffer.from(TransactionBuilder.fromXDR(xdr, Networks.TESTNET).hash()).toString("hex");
  } catch {
    return null;
  }
}

export function walletRoutes(app: FastifyInstance, ctx: Ctx) {
  async function describe(wallet: Wallet, req: FastifyRequest) {
    const address = activeAddress(wallet);
    const current = await sessionCredential(ctx, req);
    const [state, owed, [passkey], bytes] = await Promise.all([
      ctx.stellar.account(address),
      ctx.escrow.owed(address),
      ctx.db.query(
        `SELECT credential_id, public_key, backup, rule_id, count(*) OVER ()::int AS devices FROM passkeys
         WHERE user_id = $1 ORDER BY (credential_id = $2) DESC NULLS LAST, created_at LIMIT 1`,
        [wallet.user_id, current],
      ),
      balanceOf(ctx.db, wallet.user_id),
    ]);
    return {
      activeMode: wallet.active_mode,
      builtInMode: builtInMode(wallet),
      // Public halves only. The browser needs them to ask the device for a signature.
      passkey: passkey
        ? {
            credentialId: passkey.credential_id, publicKey: passkey.public_key, backup: passkey.backup,
            ruleId: passkey.rule_id, devices: passkey.devices,
          }
        : null,
      managedPublicKey: wallet.public_key,
      varialPublicKey: wallet.varial_public_key,
      usdcTrustlineReady: state.hasTrustline,
      balances: state.balances,
      owed: formatAmount(owed),
      bytes,
    };
  }

  app.post("/api/wallet/provision", async (req) => describe(await ensureWallet(ctx, (await requireUser(ctx, req)).id), req));

  app.get("/api/wallet/me", async (req) => describe(await ensureWallet(ctx, (await requireUser(ctx, req)).id), req));

  app.post("/api/wallet/faucet", async (req) => {
    const user = await requireUser(ctx, req);
    const wallet = await ensureWallet(ctx, user.id);
    const address = activeAddress(wallet);
    return withLock(`faucet:${user.id}`, async () => {
      const [used] = await ctx.db.query(
        `SELECT COALESCE(sum(amount), 0)::int AS today,
                COALESCE(bool_or(created_at > now() - interval '${FAUCET_COOLDOWN_SECONDS} seconds'), false) AS recent
         FROM faucet_claims WHERE user_id = $1 AND created_at > now() - interval '1 day'`,
        [user.id],
      );
      if (used!.recent) throw tooMany(`Wait ${FAUCET_COOLDOWN_SECONDS} seconds between top-ups.`);
      if (used!.today + FAUCET_AMOUNT > FAUCET_DAILY) throw tooMany(`You can add up to ${FAUCET_DAILY} test USDC a day.`);
      if (!(await ctx.stellar.account(address)).hasTrustline) {
        throw badRequest("This wallet cannot hold our test USDC yet. Add its trustline first, or use the built-in wallet.");
      }

      // Counted before sending, so a crash can never hand out more than the limit.
      const [claim] = await ctx.db.query(
        "INSERT INTO faucet_claims (user_id, amount) VALUES ($1, $2) RETURNING id",
        [user.id, FAUCET_AMOUNT],
      );
      const txHash = await ctx.stellar.sendTestUsdc(address, FAUCET_AMOUNT);
      await ctx.db.query("UPDATE faucet_claims SET tx_hash = $2 WHERE id = $1", [claim!.id, txHash]);
      return { txHash, balances: (await ctx.stellar.account(address)).balances };
    });
  });

  app.post("/api/wallet/mode", async (req) => {
    const user = await requireUser(ctx, req);
    const body = modeBody.parse(req.body);
    const mine = await ensureWallet(ctx, user.id);
    // "Built-in" means the passkey wallet for passkey accounts, and the managed one for everyone else.
    const mode = body.mode === "varial" ? "varial" : builtInMode(mine);
    const [wallet] = await ctx.db.query<Wallet>(
      `UPDATE wallets SET active_mode = $2, varial_public_key = COALESCE($3, varial_public_key)
       WHERE user_id = $1 RETURNING *`,
      [user.id, mode, body.mode === "varial" ? body.varialPublicKey : null],
    );
    return describe(wallet!, req);
  });

  app.post("/api/wallet/send/prepare", { config: { rateLimit: { max: 20, timeWindow: "1 minute" } } }, async (req) => {
    const user = await requireUser(ctx, req);
    const b = sendBody.parse(req.body);
    const amount = parseAmount(b.amount);
    if (!amount) throw badRequest("Enter an amount above zero, with up to 7 decimals.");
    const from = activeAddress(await ensureWallet(ctx, user.id));
    if (b.to === from) throw badRequest("That is your own address.");
    // Money sent straight to these contracts could never be taken out again.
    if ([ctx.config.PROVABYTE_ESCROW_CONTRACT_ID, ctx.config.TESTNET_USDC_CONTRACT_ID].includes(b.to)) {
      throw badRequest("That address is a contract, not a wallet. To pay into escrow, accept an offer.");
    }
    const [mine, theirs] = await Promise.all([ctx.stellar.account(from), ctx.stellar.account(b.to)]);
    if ((parseAmount(mine.balances.usdc) ?? 0n) < amount) {
      throw conflict("You do not have that much test USDC.", "InsufficientBalance");
    }
    if (!theirs.hasTrustline) throw badRequest("That address cannot receive our test USDC yet.", "NoTrustline");
    return prepareTx(ctx, { source: from, action: "send", call: { fn: "transfer", from, to: b.to, amount } });
  });

  app.post(
    "/api/wallet/sign",
    { config: { rateLimit: { max: 30, timeWindow: "1 minute" } } },
    async (req) => {
      const user = await requireUser(ctx, req);
      const { xdr } = z.object({ xdr: z.string().min(1).max(100_000) }).parse(req.body);
      const [wallet] = await ctx.db.query<Wallet>("SELECT * FROM wallets WHERE user_id = $1", [user.id]);
      if (!wallet || wallet.active_mode !== "managed" || !wallet.encrypted_secret) throw forbidden("Your built-in wallet is not the active one.");

      const hash = hashOfTx(xdr);
      const [known] = await ctx.db.query(
        "SELECT action FROM transactions WHERE hash = $1 AND address = $2 AND status = 'prepared'",
        [hash, wallet.public_key],
      );
      const tx = assertSignable(xdr, {
        payment: known?.action === "send" || known?.action === "buy-bytes",
        publicKey: wallet.public_key,
        escrow: ctx.config.PROVABYTE_ESCROW_CONTRACT_ID,
        usdc: ctx.config.TESTNET_USDC_CONTRACT_ID,
      });
      // Second, independent check: only transactions this API built for this wallet.
      if (!known) throw badRequest("Refused to sign: Provabyte did not prepare this transaction.", "SigningRefused");

      tx.sign(Keypair.fromSecret(decryptSecret(wallet.encrypted_secret, user.id, ctx.config.WALLET_ENCRYPTION_KEY)));
      return { signedXdr: tx.toXDR() };
    },
  );
}
