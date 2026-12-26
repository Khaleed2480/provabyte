import { rpc } from "@stellar/stellar-sdk";
import { sweepTxs } from "./agreements/transactions.ts";
import { buildApp } from "./app.ts";
import { ensureArbiter } from "./auth/arbiter.ts";
import { loadConfig } from "./config.ts";
import type { Ctx } from "./context.ts";
import { openDb } from "./db/index.ts";
import { closeSilentJobs } from "./jobs/routes.ts";
import { ensureSampleJobs } from "./jobs/samples.ts";
import { stellarClient } from "./stellar/client.ts";
import { escrowClient } from "./stellar/escrow.ts";
import { sponsorPool } from "./stellar/sponsor.ts";

const config = loadConfig();
const soroban = new rpc.Server(config.STELLAR_SOROBAN_RPC_URL);
const sponsor = sponsorPool(soroban, config.TESTNET_TREASURY_SECRET);
const ctx: Ctx = {
  config,
  db: await openDb(config.DATABASE_URL),
  stellar: stellarClient(config, soroban, sponsor),
  escrow: escrowClient(config, soroban, sponsor),
};
await ensureSampleJobs(ctx);
const app = await buildApp(ctx, { logger: true });
await app.listen({ port: config.PORT, host: "0.0.0.0" });

// Testnet hiccups here must not stop the API from serving.
ensureArbiter(ctx).catch((e) => app.log.error({ message: e.message }, "arbiter account is not ready"));
const sweeper = setInterval(() => {
  sweepTxs(ctx).catch(() => {});
  closeSilentJobs(ctx).catch((e) => app.log.error({ message: e.message }, "silent jobs were not closed"));
}, 30_000);

for (const signal of ["SIGINT", "SIGTERM"] as const) {
  process.once(signal, async () => {
    clearInterval(sweeper);
    await app.close();
    await ctx.db.close();
    process.exit(0);
  });
}
