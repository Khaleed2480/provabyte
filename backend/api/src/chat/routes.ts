import type { FastifyInstance, FastifyRequest } from "fastify";
import { z } from "zod";
import { milestoneList, platformArbiter, saveBriefs } from "../agreements/routes.ts";
import { prepareTx } from "../agreements/transactions.ts";
import { agreementsWhere } from "../agreements/views.ts";
import { requireUser, type User } from "../auth/sessions.ts";
import type { Ctx } from "../context.ts";
import { badRequest, conflict, forbidden, notFound } from "../errors.ts";
import { activeAddress, ensureWallet } from "../wallet/provision.ts";

const PAGE = 200;
const DAY = 86_400;

const toMessage = (m: any) => ({
  seq: Number(m.seq),
  senderId: m.sender_id,
  kind: m.kind,
  body: m.body,
  event: m.event,
  agreementId: m.agreement_id,
  milestoneIndex: m.milestone_index,
  txHash: m.tx_hash,
  createdAt: new Date(m.created_at).toISOString(),
});

export function chatRoutes(app: FastifyInstance, ctx: Ctx) {
  // Loads a conversation the user may see. Everyone else gets the same 404.
  async function open(req: FastifyRequest): Promise<{ user: User; chat: any; seat: "client" | "freelancer" | "arbiter" }> {
    const user = await requireUser(ctx, req);
    const { id } = z.object({ id: z.uuid("Not found.") }).parse(req.params);
    const [chat] = await ctx.db.query(
      `SELECT c.*, cu.display_name AS client_name, fu.display_name AS freelancer_name, l.title AS listing_title, j.title AS job_title,
              h.price_usdc AS hired_price, h.delivery_days AS hired_days,
              EXISTS (SELECT 1 FROM messages m WHERE m.conversation_id = c.id AND m.event = 'dispute') AS disputed
       FROM conversations c JOIN users cu ON cu.id = c.client_id JOIN users fu ON fu.id = c.freelancer_id
       LEFT JOIN listings l ON l.id = c.listing_id LEFT JOIN jobs j ON j.id = c.job_id
       LEFT JOIN proposals h ON h.job_id = c.job_id AND h.freelancer_id = c.freelancer_id AND h.status = 'hired'
       WHERE c.id = $1`,
      [id],
    );
    const seat =
      chat?.client_id === user.id ? "client"
      : chat?.freelancer_id === user.id ? "freelancer"
      : user.role === "arbiter" && chat?.disputed ? "arbiter"
      : null;
    if (!chat || !seat) throw notFound("That conversation does not exist.");
    return { user, chat, seat };
  }

  app.post("/api/conversations", async (req) => {
    const user = await requireUser(ctx, req);
    const { listingId } = z.object({ listingId: z.uuid() }).parse(req.body);
    const [listing] = await ctx.db.query("SELECT * FROM listings WHERE id = $1 AND status = 'active'", [listingId]);
    if (!listing) throw notFound("That listing is not available.");
    if (listing.freelancer_id === user.id) throw badRequest("This is your own listing.");
    const [chat] = await ctx.db.query(
      `INSERT INTO conversations (client_id, freelancer_id, listing_id) VALUES ($1, $2, $3)
       ON CONFLICT (client_id, freelancer_id) DO UPDATE SET listing_id = $3, job_id = NULL RETURNING id`,
      [user.id, listing.freelancer_id, listingId],
    );
    return { conversationId: chat!.id };
  });

  app.get("/api/conversations", async (req) => {
    const user = await requireUser(ctx, req);
    const rows = await ctx.db.query(
      `SELECT c.id, c.client_id, cu.display_name AS client_name, fu.display_name AS freelancer_name,
              COALESCE(j.title, l.title) AS listing_title, m.body, m.created_at AS last_at, c.created_at,
              (SELECT count(*)::int FROM messages n WHERE n.conversation_id = c.id AND n.sender_id IS DISTINCT FROM $1
                 AND n.seq > CASE WHEN c.client_id = $1 THEN c.client_read_seq ELSE c.freelancer_read_seq END) AS unread
       FROM conversations c JOIN users cu ON cu.id = c.client_id JOIN users fu ON fu.id = c.freelancer_id
       LEFT JOIN listings l ON l.id = c.listing_id LEFT JOIN jobs j ON j.id = c.job_id
       LEFT JOIN LATERAL (SELECT body, created_at FROM messages WHERE conversation_id = c.id ORDER BY seq DESC LIMIT 1) m ON true
       WHERE c.client_id = $1 OR c.freelancer_id = $1
       ORDER BY COALESCE(m.created_at, c.created_at) DESC`,
      [user.id],
    );
    return {
      conversations: rows.map((r) => ({
        id: r.id,
        with: r.client_id === user.id ? r.freelancer_name : r.client_name,
        myRole: r.client_id === user.id ? "client" : "freelancer",
        listingTitle: r.listing_title,
        lastMessage: r.body,
        lastAt: new Date(r.last_at ?? r.created_at).toISOString(),
        unread: r.unread,
      })),
    };
  });

  app.get("/api/conversations/:id", async (req) => {
    const { chat, seat } = await open(req);
    return {
      conversation: {
        id: chat.id,
        client: { id: chat.client_id, displayName: chat.client_name },
        freelancer: { id: chat.freelancer_id, displayName: chat.freelancer_name },
        listing: chat.listing_id ? { id: chat.listing_id, title: chat.listing_title } : null,
        job: chat.job_id ? { id: chat.job_id, title: chat.job_title } : null,
        // What they agreed when hiring, so the freelancer's offer starts filled in.
        hired: chat.hired_price ? { priceUsdc: Number(chat.hired_price), deliveryDays: chat.hired_days } : null,
        myRole: seat,
      },
    };
  });

  app.get("/api/conversations/:id/messages", async (req) => {
    const { chat, seat } = await open(req);
    const { after } = z.object({ after: z.coerce.number().int().min(0).default(0) }).parse(req.query);
    // First load gives the latest page; polling then asks only for what is newer.
    const rows = await ctx.db.query(
      after > 0
        ? `SELECT * FROM messages WHERE conversation_id = $1 AND seq > $2 ORDER BY seq LIMIT ${PAGE}`
        : `SELECT * FROM (SELECT * FROM messages WHERE conversation_id = $1 AND seq > $2 ORDER BY seq DESC LIMIT ${PAGE}) t ORDER BY seq`,
      [chat.id, after],
    );
    const last = rows.at(-1)?.seq;
    if (last && seat !== "arbiter") {
      await ctx.db.query(
        `UPDATE conversations SET ${seat}_read_seq = GREATEST(${seat}_read_seq, $2) WHERE id = $1`,
        [chat.id, last],
      );
    }
    return { messages: rows.map(toMessage) };
  });

  app.post(
    "/api/conversations/:id/messages",
    { config: { rateLimit: { max: 30, timeWindow: "1 minute" } } },
    async (req, reply) => {
      const { user, chat } = await open(req);
      const { body } = z.object({ body: z.string().trim().min(1, "Write a message.").max(4000) }).parse(req.body);
      const [row] = await ctx.db.query(
        "INSERT INTO messages (conversation_id, sender_id, kind, body) VALUES ($1, $2, 'text', $3) RETURNING *",
        [chat.id, user.id, body],
      );
      return reply.status(201).send({ message: toMessage(row) });
    },
  );

  // The offer is the on-chain draft itself, so accepting it is a single signature: fund.
  app.post("/api/conversations/:id/offers/prepare", async (req) => {
    const { chat, seat } = await open(req);
    if (seat !== "freelancer") throw forbidden("Only the freelancer sends offers.");
    const { milestones } = z.object({ milestones: milestoneList }).parse(req.body);
    const arbiter = await platformArbiter(ctx);
    if (!arbiter) throw conflict("No arbiter is set up yet.", "NoArbiter");
    const [freelancerWallet, clientWallet] = await Promise.all([
      ensureWallet(ctx, chat.freelancer_id),
      ensureWallet(ctx, chat.client_id),
    ]);
    const freelancer = activeAddress(freelancerWallet);
    const terms = await saveBriefs(ctx, milestones);
    return prepareTx(ctx, {
      source: freelancer,
      action: "create",
      call: { fn: "create", freelancer, client: activeAddress(clientWallet), arbiter, milestones: terms },
      context: {
        conversationId: chat.id,
        milestones: milestones.map(({ title, description }) => ({ title, description })),
      },
    });
  });

  app.get("/api/notifications", async (req) => {
    const user = await requireUser(ctx, req);
    const [row] = await ctx.db.query(
      `SELECT count(*)::int AS unread FROM messages m JOIN conversations c ON c.id = m.conversation_id
       WHERE $1 IN (c.client_id, c.freelancer_id) AND m.sender_id IS DISTINCT FROM $1
         AND m.seq > CASE WHEN c.client_id = $1 THEN c.client_read_seq ELSE c.freelancer_read_seq END`,
      [user.id],
    );
    const [waiting] = await ctx.db.query(
      `SELECT count(*)::int AS n FROM proposals p JOIN jobs j ON j.id = p.job_id
       WHERE j.client_id = $1 AND j.status = 'open' AND p.status = 'sent'`,
      [user.id],
    );
    const me = activeAddress(await ensureWallet(ctx, user.id));
    const now = Math.floor(Date.now() / 1000);
    const mine = await agreementsWhere(ctx, (a) => a.status === "Funded" && [a.client, a.freelancer].includes(me));
    // Clocks that run out within a day, or already have and are waiting for this user.
    const clocks = mine.flatMap((a) =>
      a.milestones.flatMap((m, milestoneIndex) => {
        const at =
          m.status === "Pending" ? m.deadline
          : m.status === "Submitted" ? m.submittedAt! + m.reviewWindow
          : null;
        if (at === null || at > now + DAY) return [];
        const kind = m.status === "Pending" ? "delivery" : "review";
        return [{ agreementId: a.id, milestoneIndex, kind, at }];
      }),
    );
    return { unreadMessages: row!.unread, waitingProposals: waiting!.n, clocks };
  });
}
