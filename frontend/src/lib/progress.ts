import { formatAmount, parseAmount } from "@/lib/escrow";
import type { Agreement } from "@/types";

export type PartKey = "paid" | "review" | "waiting" | "disputed" | "returned";
export type Part = { key: PartKey; label: string; amount: string; weight: number };

const LABELS: [PartKey, string][] = [
  ["paid", "Paid to freelancer"],
  ["review", "In review"],
  ["waiting", "Waiting for delivery"],
  ["disputed", "Frozen by a dispute"],
  ["returned", "Returned to client"],
];
const units = (text: string) => parseAmount(text) ?? BigInt(0);

// Where every funded unit is right now, added up across the given agreements.
export function moneyParts(agreements: Agreement[]): Part[] {
  const sum: Record<PartKey, bigint> = { paid: BigInt(0), review: BigInt(0), waiting: BigInt(0), disputed: BigInt(0), returned: BigInt(0) };
  for (const a of agreements) {
    if (a.status !== "Funded") continue;
    for (const m of a.milestones) {
      const amount = units(m.amount);
      if (m.status === "Pending") sum.waiting += amount;
      else if (m.status === "Submitted") sum.review += amount;
      else if (m.status === "Disputed") sum.disputed += amount;
      else {
        sum.paid += units(m.paid);
        sum.returned += amount - units(m.paid);
      }
    }
  }
  return LABELS.filter(([key]) => sum[key] > BigInt(0)).map(([key, label]) => ({
    key,
    label,
    amount: formatAmount(sum[key]),
    weight: Number(sum[key]),
  }));
}

export type Move = { text: string; mine: boolean; at: number | null };

// The one thing this wallet should know next. Its own moves come before waiting.
export function nextMove(a: Agreement, wallet: string | null, now: number): Move | null {
  const isClient = wallet === a.client;
  const isFreelancer = wallet === a.freelancer;
  if (a.status === "Draft") {
    return isClient ? { text: "Accept and fund", mine: true, at: null } : { text: "Waiting for the client to fund", mine: false, at: null };
  }
  if (a.status !== "Funded") return null;

  const moves = a.milestones.flatMap((m): Move[] => {
    const n = `milestone ${m.index + 1}`;
    const pick = (mine: boolean, yours: string, theirs: string, at: number | null = null) => [{ text: mine ? yours : theirs, mine, at }];
    if (m.status === "Pending") {
      return now < m.deliveryDeadline
        ? pick(isFreelancer, `Deliver ${n}`, `Waiting for ${n}`, m.deliveryDeadline)
        : pick(isClient, `Refund ${n}`, `Deadline missed on ${n}`);
    }
    if (m.status === "Submitted") {
      const ends = (m.submittedAt ?? 0) + m.reviewWindow;
      return now < ends ? pick(isClient, `Review ${n}`, `The client is reviewing ${n}`, ends) : pick(isFreelancer, `Claim ${n}`, `Review closed on ${n}`);
    }
    if (m.status === "Disputed") {
      const ends = (m.disputedAt ?? 0) + a.arbiterWindow;
      const party = isClient || isFreelancer;
      if (now >= ends) return pick(party, `Split ${n} evenly`, `The arbiter was silent on ${n}`);
      if (party && m.splitOffer && m.splitOffer.by !== wallet) return pick(true, `Answer the split on ${n}`, "", ends);
      return pick(wallet === a.arbiter, `Decide ${n}`, `The arbiter is deciding ${n}`, ends);
    }
    return [];
  });
  return moves.find((m) => m.mine) ?? moves[0] ?? null;
}
