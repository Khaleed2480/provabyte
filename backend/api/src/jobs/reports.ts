import type { FastifyInstance, FastifyRequest } from "fastify";
import { z } from "zod";
import { requireUser } from "../auth/sessions.ts";
import { giveBack } from "../bytes/ledger.ts";
import type { Ctx } from "../context.ts";
import { badRequest, conflict, forbidden, notFound } from "../errors.ts";

const idParam = z.object({ id: z.uuid("Not found.") });
const reportBody = z.object({
  reason: z.enum(["fee", "contact", "free_work", "fake", "other"], "Pick a reason."),
  note: z.string().trim().max(500).default(""),
});

export function reportRoutes(app: FastifyInstance, ctx: Ctx) {
  app.post("/api/jobs/:id/report", { config: { rateLimit: { max: 10, timeWindow: "1 hour" } } }, async (req) => {
    const user = await requireUser(ctx, req);
    const { id } = idParam.parse(req.params);
    const b = reportBody.parse(req.body);
    const [job] = await ctx.db.query("SELECT client_id, sample_key, status FROM jobs WHERE id = $1", [id]);
    if (!job) throw notFound("That job does not exist.");
    if (job.client_id === user.id) throw badRequest("This is your own job.");
    if (job.sample_key !== null) throw badRequest("This is one of our own examples.");
    if (job.status === "removed") throw conflict("This job is already removed.");
    const made = await ctx.db.query(
      "INSERT INTO job_reports (job_id, reporter_id, reason, note) VALUES ($1, $2, $3, $4) ON CONFLICT DO NOTHING RETURNING job_id",
      [id, user.id, b.reason, b.note],
    );
    if (made.length === 0) throw conflict("You have already reported this job.");
    return { ok: true };
  });

  async function requireArbiter(req: FastifyRequest) {
    if ((await requireUser(ctx, req)).role !== "arbiter") throw forbidden("Only the Provabyte team can do that.");
  }

  // A person decides, never a count: otherwise a few fake accounts could take down honest jobs.
  app.get("/api/reports", async (req) => {
    await requireArbiter(req);
    const rows = await ctx.db.query(
      `SELECT j.id, j.title, j.description, j.budget_usdc, u.display_name,
         json_agg(json_build_object('reason', r.reason, 'note', r.note) ORDER BY r.created_at) AS reports
       FROM job_reports r JOIN jobs j ON j.id = r.job_id JOIN users u ON u.id = j.client_id
       WHERE r.status = 'open' AND j.status <> 'removed' GROUP BY j.id, u.display_name ORDER BY min(r.created_at) LIMIT 100`,
    );
    return {
      jobs: rows.map((r) => ({
        id: r.id, title: r.title, description: r.description, budgetUsdc: Number(r.budget_usdc), client: r.display_name, reports: r.reports,
      })),
    };
  });

  app.post("/api/reports/:id", async (req) => {
    await requireArbiter(req);
    const { id } = idParam.parse(req.params);
    const { verdict } = z.object({ verdict: z.enum(["remove", "keep"]) }).parse(req.body);
    await ctx.db.tx(async (q) => {
      if (verdict === "remove") {
        const gone = await q.query("UPDATE jobs SET status = 'removed' WHERE id = $1 AND status IN ('open', 'closed') RETURNING id", [id]);
        if (gone.length === 0) throw conflict("Someone is already hired for this job, or it is already removed.");
        // Applicants are made whole. The poster's Bytes stay spent.
        await giveBack(q, id, "apply");
      }
      await q.query("UPDATE job_reports SET status = $2 WHERE job_id = $1 AND status = 'open'", [id, verdict === "remove" ? "upheld" : "dismissed"]);
    });
    return { ok: true };
  });
}
