import type { User } from "../auth/sessions.ts";
import type { Ctx } from "../context.ts";
import { formatAmount } from "../stellar/amounts.ts";
import type { ChainAgreement } from "../stellar/escrow.ts";

let arbiterWindow: number | undefined;

/** Off-chain text is private to the conversation; agreements made without a chat are readable by link. */
async function canReadText(ctx: Ctx, conversationId: string | null, user: User | null, a: ChainAgreement) {
  if (!conversationId) return true;
  if (!user) return false;
  const [seat] = await ctx.db.query("SELECT client_id, freelancer_id FROM conversations WHERE id = $1", [conversationId]);
  if (seat && (seat.client_id === user.id || seat.freelancer_id === user.id)) return true;
  return user.role === "arbiter" && a.milestones.some((m) => m.disputedAt !== null);
}

export async function describeAgreement(ctx: Ctx, a: ChainAgreement, user: User | null) {
  arbiterWindow ??= await ctx.escrow.arbiterWindow();
  const [[terms], briefs, deliveries, txs] = await Promise.all([
    ctx.db.query("SELECT conversation_id FROM agreement_terms WHERE agreement_id = $1", [a.id]),
    ctx.db.query("SELECT hash, title, description, salt FROM briefs WHERE hash = ANY($1::text[])", [a.milestones.map((m) => m.brief)]),
    ctx.db.query("SELECT * FROM deliveries WHERE agreement_id = $1", [a.id]),
    ctx.db.query(
      `SELECT hash, action, milestone_index, created_at FROM transactions
       WHERE agreement_id = $1 AND status = 'success' ORDER BY created_at`,
      [a.id],
    ),
  ]);
  const conversationId: string | null = terms?.conversation_id ?? null;
  const readable = await canReadText(ctx, conversationId, user, a);

  return {
    id: a.id,
    freelancer: a.freelancer,
    client: a.client,
    arbiter: a.arbiter,
    status: a.status,
    total: formatAmount(a.total),
    termsHash: a.termsHash,
    arbiterWindow,
    conversationId: readable ? conversationId : null,
    milestones: a.milestones.map((m, index) => {
      const brief = readable ? briefs.find((b) => b.hash === m.brief) : undefined;
      const delivery = readable ? deliveries.find((d) => d.milestone_index === index) : undefined;
      return {
        index,
        title: brief?.title ?? `Milestone ${index + 1}`,
        description: brief?.description ?? "",
        brief: { hash: m.brief, salt: brief?.salt ?? null },
        amount: formatAmount(m.amount),
        deliveryDeadline: m.deadline,
        reviewWindow: m.reviewWindow,
        status: m.status,
        submittedAt: m.submittedAt,
        disputedAt: m.disputedAt,
        closedAt: m.closedAt,
        paid: formatAmount(m.paid),
        deliverableHash: m.deliverable,
        delivery: delivery ? { note: delivery.note, link: delivery.link } : null,
        splitOffer: m.splitBy ? { by: m.splitBy, toFreelancer: formatAmount(m.splitAmount) } : null,
      };
    }),
    transactions: txs.map((t) => ({
      hash: t.hash,
      action: t.action,
      milestoneIndex: t.milestone_index,
      at: Math.floor(new Date(t.created_at).getTime() / 1000),
    })),
  };
}

// Newest first. The contract is the source of truth for who is part of what.
export async function agreementsWhere(ctx: Ctx, keep: (a: ChainAgreement) => boolean) {
  const count = await ctx.escrow.count();
  const ids = Array.from({ length: count }, (_, i) => count - i);
  return (await ctx.escrow.get(ids)).filter(keep);
}
