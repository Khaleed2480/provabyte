import { Keypair } from "@stellar/stellar-sdk";
import type { FastifyInstance } from "fastify";
import { z } from "zod";
import { prepareTx } from "../agreements/transactions.ts";
import { requireUser } from "../auth/sessions.ts";
import type { Ctx } from "../context.ts";
import { conflict } from "../errors.ts";
import { formatAmount, parseAmount } from "../stellar/amounts.ts";
import { activeAddress, ensureWallet } from "../wallet/provision.ts";
import { APPLY_PRICES, balanceOf, MONTHLY_FREE, PACKS, POST_COST, priceOf } from "./ledger.ts";

export function byteRoutes(app: FastifyInstance, ctx: Ctx) {
  const treasury = Keypair.fromSecret(ctx.config.TESTNET_TREASURY_SECRET).publicKey();

  app.get("/api/bytes", async (req) => {
    const user = await requireUser(ctx, req);
    const balance = await balanceOf(ctx.db, user.id);
    const rows = await ctx.db.query("SELECT * FROM byte_entries WHERE user_id = $1 ORDER BY id DESC LIMIT 100", [user.id]);
    return {
      balance,
      monthlyFree: MONTHLY_FREE,
      postCost: POST_COST,
      applyPrices: APPLY_PRICES,
      packs: PACKS.map((bytes) => ({ bytes, priceUsdc: formatAmount(priceOf(bytes)) })),
      history: rows.map((r) => ({
        id: String(r.id),
        amount: r.amount,
        kind: r.kind,
        jobId: r.job_id,
        jobTitle: r.job_title,
        txHash: r.tx_hash,
        createdAt: new Date(r.created_at).toISOString(),
      })),
    };
  });

  // The Bytes arrive only once the network confirms the payment.
  app.post("/api/bytes/buy/prepare", { config: { rateLimit: { max: 20, timeWindow: "1 minute" } } }, async (req) => {
    const user = await requireUser(ctx, req);
    const { bytes } = z.object({ bytes: z.literal(PACKS, "Pick one of the packs.") }).parse(req.body);
    const amount = priceOf(bytes);
    const from = activeAddress(await ensureWallet(ctx, user.id));
    if ((parseAmount((await ctx.stellar.account(from)).balances.usdc) ?? 0n) < amount) {
      throw conflict(`You need ${formatAmount(amount)} test USDC for this. Add some on the wallet page.`, "InsufficientBalance");
    }
    return prepareTx(ctx, {
      source: from,
      action: "buy-bytes",
      call: { fn: "transfer", from, to: treasury, amount },
      context: { buyBytes: { userId: user.id, bytes } },
    });
  });
}
