import type { FastifyInstance } from "fastify";
import { z } from "zod";
import { applyCost, giveBack, POST_COST, spend } from "../bytes/ledger.ts";
import { currentUser, requireUser, type User } from "../auth/sessions.ts";
import type { Ctx } from "../context.ts";
import type { Queryable } from "../db/index.ts";
import { badRequest, conflict, forbidden, notFound } from "../errors.ts";
import { toSearch } from "../marketplace/routes.ts";
import { parseAmount } from "../stellar/amounts.ts";
import { activeAddress, type Wallet } from "../wallet/provision.ts";
import { assertSafe } from "./safety.ts";

const OPEN_DAYS = 14;

const money = z.number().positive("The amount must be above zero.").max(1_000_000).multipleOf(0.01, "Use at most 2 decimals.");
const days = z.number().int().min(1, "Allow at least 1 day.").max(365);
const newJob = z.object({
  title: z.string().trim().min(1, "Add a title.").max(120),
  category: z.string().trim().min(1, "Pick a category.").max(40),
  description: z.string().trim().min(1, "Describe the work.").max(5000),
  budgetUsdc: money,
  deliveryDays: days,
});
const newProposal = z.object({
  message: z.string().trim().min(1, "Say why you are a good fit.").max(3000),
  priceUsdc: money,
  deliveryDays: days,
});
const idParam = z.object({ id: z.uuid("Not found.") });
const browse = z.object({
  q: z.string().max(200).optional(),
  category: z.string().max(40).optional(),
  sort: z.enum(["newest", "budget"]).catch("newest"),
});

const SELECT = `SELECT j.*, u.display_name,
    (SELECT count(*)::int FROM proposals p WHERE p.job_id = j.id AND p.status <> 'withdrawn') AS proposal_count
  FROM jobs j JOIN users u ON u.id = j.client_id`;

const toJob = (r: any) => ({
  id: r.id,
  client: { id: r.client_id, displayName: r.display_name },
  title: r.title,
  category: r.category,
  description: r.description,
  budgetUsdc: Number(r.budget_usdc),
  deliveryDays: r.delivery_days,
  status: r.status,
  proposalCount: r.proposal_count,
  sample: r.sample_key !== null,
  applyCost: applyCost(Number(r.budget_usdc)),
  // When the job closes by itself. Examples stay open.
  closesAt: r.sample_key === null && r.status === "open" ? new Date(r.expires_at).toISOString() : null,
  createdAt: new Date(r.created_at).toISOString(),
});
const toProposal = (r: any) => ({
  id: r.id,
  jobId: r.job_id,
  freelancer: { id: r.freelancer_id, displayName: r.display_name, headline: r.headline ?? "" },
  message: r.message,
  priceUsdc: Number(r.price_usdc),
  deliveryDays: r.delivery_days,
  status: r.status,
  createdAt: new Date(r.created_at).toISOString(),
});
const PROPOSALS = `SELECT p.*, u.display_name, f.headline FROM proposals p JOIN users u ON u.id = p.freelancer_id
  LEFT JOIN freelancer_profiles f ON f.user_id = p.freelancer_id`;

/** A client who never answers must not keep anyone waiting: the job closes and applicants get their Bytes back. */
export async function closeSilentJobs(ctx: Ctx) {
  const late = await ctx.db.query("SELECT id FROM jobs WHERE status = 'open' AND expires_at < now() LIMIT 100");
  for (const { id } of late) {
    await ctx.db.tx(async (q) => {
      const closed = await q.query("UPDATE jobs SET status = 'closed' WHERE id = $1 AND status = 'open' AND expires_at < now() RETURNING id", [id]);
      if (closed.length > 0) await giveBack(q, id, "apply");
    });
  }
}

export function jobRoutes(app: FastifyInstance, ctx: Ctx) {
  async function jobById(id: string) {
    const [row] = await ctx.db.query(`${SELECT} WHERE j.id = $1`, [id]);
    if (!row) throw notFound("That job does not exist.");
    return row;
  }

  /** The proposal, only if it was sent to one of this user's own jobs. */
  async function received(id: string, user: User) {
    const [row] = await ctx.db.query(
      `SELECT p.*, j.client_id, j.title FROM proposals p JOIN jobs j ON j.id = p.job_id WHERE p.id = $1`,
      [id],
    );
    if (!row || row.client_id !== user.id) throw notFound("That application does not exist.");
    if (row.status === "withdrawn") throw conflict("This application was withdrawn.");
    return row;
  }

  const openChat = async (q: Queryable, p: any): Promise<string> => {
    const [chat] = await q.query(
      `INSERT INTO conversations (client_id, freelancer_id, job_id) VALUES ($1, $2, $3)
       ON CONFLICT (client_id, freelancer_id) DO UPDATE SET job_id = $3, listing_id = NULL RETURNING id`,
      [p.client_id, p.freelancer_id, p.job_id],
    );
    return chat!.id;
  };

  app.get("/api/jobs", async (req) => {
    const f = browse.parse(req.query);
    const params: unknown[] = [];
    const where = ["j.status = 'open'"];
    const search = f.q ? toSearch(f.q) : null;
    if (search) where.push(`j.search @@ to_tsquery('english', $${params.push(search)})`);
    if (f.category) where.push(`j.category = $${params.push(f.category)}`);
    // Real jobs always come before our examples.
    const order = `(j.sample_key IS NOT NULL), ${f.sort === "budget" ? "j.budget_usdc DESC, " : ""}j.created_at DESC, j.sample_key`;
    const rows = await ctx.db.query(`${SELECT} WHERE ${where.join(" AND ")} ORDER BY ${order} LIMIT 100`, params);
    return { jobs: rows.map(toJob) };
  });

  app.get("/api/jobs/mine", async (req) => {
    const user = await requireUser(ctx, req);
    const [posted, sent] = await Promise.all([
      ctx.db.query(`${SELECT} WHERE j.client_id = $1 ORDER BY j.created_at DESC`, [user.id]),
      ctx.db.query(`${PROPOSALS} WHERE p.freelancer_id = $1 AND p.status <> 'withdrawn' ORDER BY p.created_at DESC`, [user.id]),
    ]);
    const jobs = await ctx.db.query(`${SELECT} WHERE j.id = ANY($1::uuid[])`, [sent.map((p) => p.job_id)]);
    return {
      posted: posted.map(toJob),
      applied: sent.map((p) => ({ proposal: toProposal(p), job: toJob(jobs.find((j) => j.id === p.job_id)) })),
    };
  });

  // Applications are private: the client sees them all, a freelancer sees only their own.
  app.get("/api/jobs/:id", async (req) => {
    const { id } = idParam.parse(req.params);
    const user = await currentUser(ctx, req);
    const job = await jobById(id);
    const owner = user?.id === job.client_id;
    const rows = user
      ? await ctx.db.query(
          `${PROPOSALS} WHERE p.job_id = $1 AND p.status <> 'withdrawn' AND ($2::boolean OR p.freelancer_id = $3)
           ORDER BY (p.status = 'hired') DESC, p.created_at`,
          [id, owner, user.id],
        )
      : [];
    const [record] = await ctx.db.query(
      `SELECT count(*)::int AS posted, count(*) FILTER (WHERE status = 'filled')::int AS hired,
         (SELECT created_at FROM users WHERE id = $1) AS joined FROM jobs WHERE client_id = $1`,
      [job.client_id],
    );
    return {
      job: toJob(job),
      client: { jobsPosted: record!.posted, hires: record!.hired, joinedAt: new Date(record!.joined).toISOString() },
      proposals: owner ? rows.map(toProposal) : [],
      myProposal: !owner && rows[0] ? toProposal(rows[0]) : null,
    };
  });

  // Read live from Stellar, so a client cannot simply claim to have the money.
  app.get("/api/jobs/:id/funds", { config: { rateLimit: { max: 60, timeWindow: "1 minute" } } }, async (req) => {
    const job = await jobById(idParam.parse(req.params).id);
    const [wallet] = await ctx.db.query<Wallet>("SELECT * FROM wallets WHERE user_id = $1", [job.client_id]);
    if (!wallet) return { ready: false };
    const { balances } = await ctx.stellar.account(activeAddress(wallet));
    return { ready: (parseAmount(balances.usdc) ?? 0n) >= parseAmount(String(job.budget_usdc))! };
  });

  app.post("/api/jobs", { config: { rateLimit: { max: 10, timeWindow: "1 hour" } } }, async (req, reply) => {
    const user = await requireUser(ctx, req);
    if (user.role === "arbiter") throw forbidden("Arbiters stay neutral and cannot hire.");
    const b = newJob.parse(req.body);
    assertSafe(b.title, b.description);
    const id = await ctx.db.tx(async (q) => {
      const [made] = await q.query(
        `INSERT INTO jobs (client_id, title, category, description, budget_usdc, delivery_days, expires_at)
         VALUES ($1, $2, $3, $4, $5, $6, now() + interval '${OPEN_DAYS} days') RETURNING id`,
        [user.id, b.title, b.category, b.description, b.budgetUsdc, b.deliveryDays],
      );
      await spend(q, user.id, { kind: "post", bytes: POST_COST, jobId: made!.id, title: b.title });
      return made!.id as string;
    });
    return reply.status(201).send({ job: toJob(await jobById(id)) });
  });

  app.patch("/api/jobs/:id", async (req) => {
    const user = await requireUser(ctx, req);
    const { id } = idParam.parse(req.params);
    const { status } = z.object({ status: z.enum(["open", "closed"]) }).parse(req.body);
    const job = await jobById(id);
    if (job.client_id !== user.id) throw forbidden("This is not your job.");
    await ctx.db.tx(async (q) => {
      const [before] = await q.query("SELECT status FROM jobs WHERE id = $1 FOR UPDATE", [id]);
      const done = await q.query(
        `UPDATE jobs SET status = $2, expires_at = CASE WHEN $2 = 'open' AND status = 'closed' THEN now() + interval '${OPEN_DAYS} days' ELSE expires_at END
         WHERE id = $1 AND status IN ('open', 'closed') RETURNING id`,
        [id, status],
      );
      if (done.length === 0) throw conflict("This job is filled or was removed, so it cannot change.");
      if (status === "closed") await giveBack(q, id, "apply");
      // Opening a closed job again is a new posting, or one payment could keep a fake job up forever.
      if (status === "open" && before!.status === "closed") await spend(q, user.id, { kind: "post", bytes: POST_COST, jobId: id, title: job.title });
    });
    return { job: toJob(await jobById(id)) };
  });

  app.post("/api/jobs/:id/proposals", { config: { rateLimit: { max: 30, timeWindow: "1 hour" } } }, async (req, reply) => {
    const user = await requireUser(ctx, req);
    const { id } = idParam.parse(req.params);
    const b = newProposal.parse(req.body);
    const job = await jobById(id);
    if (user.role === "arbiter") throw forbidden("Arbiters stay neutral and cannot apply.");
    if (job.client_id === user.id) throw badRequest("This is your own job.");
    if (job.status !== "open") throw conflict("This job is no longer open.");
    assertSafe(b.message);
    const row = await ctx.db.tx(async (q) => {
      // Holds the job open until the Bytes are booked, so closing it always finds them.
      const [still] = await q.query("SELECT status FROM jobs WHERE id = $1 FOR SHARE", [id]);
      if (still?.status !== "open") throw conflict("This job is no longer open.");
      const [made] = await q.query(
        `INSERT INTO proposals (job_id, freelancer_id, message, price_usdc, delivery_days) VALUES ($1, $2, $3, $4, $5)
         ON CONFLICT (job_id, freelancer_id) DO UPDATE
           SET message = $3, price_usdc = $4, delivery_days = $5, status = 'sent', created_at = now()
           WHERE proposals.status = 'withdrawn' RETURNING id`,
        [id, user.id, b.message, b.priceUsdc, b.deliveryDays],
      );
      if (!made) throw conflict("You have already applied to this job.");
      await spend(q, user.id, { kind: "apply", bytes: applyCost(Number(job.budget_usdc)), jobId: id, title: job.title });
      // Nobody will ever answer an example, so it must not cost anything.
      if (job.sample_key !== null) await giveBack(q, id, "apply");
      return made;
    });
    const [proposal] = await ctx.db.query(`${PROPOSALS} WHERE p.id = $1`, [row.id]);
    return reply.status(201).send({ proposal: toProposal(proposal) });
  });

  app.delete("/api/jobs/:id/proposals/mine", async (req) => {
    const user = await requireUser(ctx, req);
    const { id } = idParam.parse(req.params);
    const done = await ctx.db.query(
      "UPDATE proposals SET status = 'withdrawn' WHERE job_id = $1 AND freelancer_id = $2 AND status = 'sent' RETURNING id",
      [id, user.id],
    );
    if (done.length === 0) throw conflict("There is no open application to withdraw.");
    return { ok: true };
  });

  app.post("/api/proposals/:id/chat", async (req) => {
    const user = await requireUser(ctx, req);
    const proposal = await received(idParam.parse(req.params).id, user);
    return { conversationId: await openChat(ctx.db, proposal) };
  });

  app.post("/api/proposals/:id/hire", async (req) => {
    const user = await requireUser(ctx, req);
    const proposal = await received(idParam.parse(req.params).id, user);
    const conversationId = await ctx.db.tx(async (q) => {
      // Whoever flips the job first wins, so two people can never both be hired.
      const won = await q.query("UPDATE jobs SET status = 'filled' WHERE id = $1 AND status = 'open' RETURNING id", [proposal.job_id]);
      if (won.length === 0) throw conflict("This job is no longer open.");
      const hired = await q.query("UPDATE proposals SET status = 'hired' WHERE id = $1 AND status = 'sent' RETURNING id", [proposal.id]);
      if (hired.length === 0) throw conflict("This application was withdrawn.");
      await giveBack(q, proposal.job_id, "post");
      const chat = await openChat(q, proposal);
      await q.query("INSERT INTO messages (conversation_id, sender_id, kind, body, event) VALUES ($1, $2, 'event', $3, 'hired')", [
        chat, user.id, `Hired for "${proposal.title}": ${Number(proposal.price_usdc)} USDC, ${proposal.delivery_days} days`,
      ]);
      return chat;
    });
    return { conversationId };
  });
}
