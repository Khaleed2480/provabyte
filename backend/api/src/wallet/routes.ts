import { Keypair, StrKey } from "@stellar/stellar-sdk";
import type { FastifyInstance } from "fastify";
import { z } from "zod";
import { decryptSecret } from "../auth/secrets.ts";
import { requireUser } from "../auth/sessions.ts";
import type { Ctx } from "../context.ts";
import { badRequest, forbidden, tooMany } from "../errors.ts";
import { withLock } from "../mutex.ts";
import { formatAmount } from "../stellar/amounts.ts";
import { assertSignable } from "../stellar/guard.ts";
import { activeAddress, ensureWallet, type Wallet } from "./provision.ts";

const FAUCET_AMOUNT = 100;
const FAUCET_DAILY = 1000;
const FAUCET_COOLDOWN_SECONDS = 20;

const modeBody = z.discriminatedUnion("mode", [
  z.object({ mode: z.literal("managed") }),
  z.object({
    mode: z.literal("varial"),
    varialPublicKey: z.string().refine(StrKey.isValidEd25519PublicKey, "That is not a valid Stellar address."),
  }),
]);

export function walletRoutes(app: FastifyInstance, ctx: Ctx) {
  async function describe(wallet: Wallet) {
    const address = activeAddress(wallet);
    const [state, owed] = await Promise.all([ctx.stellar.account(address), ctx.escrow.owed(address)]);
    return {
      activeMode: wallet.active_mode,
      managedPublicKey: wallet.public_key,
      varialPublicKey: wallet.varial_public_key,
      usdcTrustlineReady: state.hasTrustline,
      balances: state.balances,
      owed: formatAmount(owed),
    };
  }

  app.post("/api/wallet/provision", async (req) => describe(await ensureWallet(ctx, (await requireUser(ctx, req)).id)));

  app.get("/api/wallet/me", async (req) => describe(await ensureWallet(ctx, (await requireUser(ctx, req)).id)));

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
    await ensureWallet(ctx, user.id);
    const [wallet] = await ctx.db.query<Wallet>(
      `UPDATE wallets SET active_mode = $2, varial_public_key = COALESCE($3, varial_public_key)
       WHERE user_id = $1 RETURNING *`,
      [user.id, body.mode, body.mode === "varial" ? body.varialPublicKey : null],
    );
    return describe(wallet!);
  });

  app.post(
    "/api/wallet/sign",
    { config: { rateLimit: { max: 30, timeWindow: "1 minute" } } },
    async (req) => {
      const user = await requireUser(ctx, req);
      const { xdr } = z.object({ xdr: z.string().min(1).max(100_000) }).parse(req.body);
      const [wallet] = await ctx.db.query<Wallet>("SELECT * FROM wallets WHERE user_id = $1", [user.id]);
      if (!wallet || wallet.active_mode !== "managed") throw forbidden("Your built-in wallet is not the active one.");

      const tx = assertSignable(xdr, {
        publicKey: wallet.public_key,
        escrow: ctx.config.PROVABYTE_ESCROW_CONTRACT_ID,
        usdc: ctx.config.TESTNET_USDC_CONTRACT_ID,
      });
      // Second, independent check: only transactions this API built for this wallet.
      const [known] = await ctx.db.query(
        "SELECT 1 FROM transactions WHERE hash = $1 AND address = $2 AND status = 'prepared'",
        [Buffer.from(tx.hash()).toString("hex"), wallet.public_key],
      );
      if (!known) throw badRequest("Refused to sign: Provabyte did not prepare this transaction.", "SigningRefused");

      tx.sign(Keypair.fromSecret(decryptSecret(wallet.encrypted_secret, user.id, ctx.config.WALLET_ENCRYPTION_KEY)));
      return { signedXdr: tx.toXDR() };
    },
  );
}
