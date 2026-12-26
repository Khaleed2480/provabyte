import { randomUUID } from "node:crypto";
import type { Queryable } from "../db/index.ts";
import { conflict } from "../errors.ts";

export const MONTHLY_FREE = 10;
export const POST_COST = 5;
export const PACKS = [10, 20, 40, 80] as const;
const UNIT_PRICE = 1_500_000n; // 0.15 USDC, in base units

// Bigger budgets draw more spam, so they cost more to apply for.
export const APPLY_PRICES = [
  { upTo: 100, bytes: 2 },
  { upTo: 500, bytes: 4 },
  { upTo: 2000, bytes: 6 },
  { upTo: null, bytes: 8 },
] as const;

export const applyCost = (budgetUsdc: number) => APPLY_PRICES.find((p) => p.upTo === null || budgetUsdc <= p.upTo)!.bytes;
export const priceOf = (bytes: number) => BigInt(bytes) * UNIT_PRICE;

/** Hands out this month's free Bytes on the first look of the month, then adds everything up. */
export async function balanceOf(q: Queryable, userId: string): Promise<number> {
  await q.query(
    `INSERT INTO byte_entries (user_id, amount, kind, ref)
     VALUES ($1::uuid, $2, 'monthly', 'monthly:' || $1::uuid || ':' || to_char(now() AT TIME ZONE 'UTC', 'YYYY-MM')) ON CONFLICT (ref) DO NOTHING`,
    [userId, MONTHLY_FREE],
  );
  const [row] = await q.query("SELECT COALESCE(sum(amount), 0)::int AS balance FROM byte_entries WHERE user_id = $1", [userId]);
  return row!.balance;
}

/** Call inside a transaction. The user row is locked, so two clicks can never spend the same Bytes. */
export async function spend(
  q: Queryable,
  userId: string,
  what: { kind: "apply" | "post"; bytes: number; jobId: string; title: string },
) {
  await q.query("SELECT 1 FROM users WHERE id = $1 FOR NO KEY UPDATE", [userId]);
  const balance = await balanceOf(q, userId);
  if (balance < what.bytes) {
    throw conflict(`This takes ${what.bytes} Bytes and you have ${balance}. Get more on the Bytes page.`, "NotEnoughBytes");
  }
  await q.query(
    "INSERT INTO byte_entries (user_id, amount, kind, ref, job_id, job_title) VALUES ($1, $2, $3, $4, $5, $6)",
    [userId, -what.bytes, what.kind, `${what.kind}:${randomUUID()}`, what.jobId, what.title],
  );
}

/** Gives back what was spent on a job. Safe to repeat: each line is returned once at most. */
export async function giveBack(q: Queryable, jobId: string, kind: "apply" | "post") {
  await q.query(
    `INSERT INTO byte_entries (user_id, amount, kind, ref, job_id, job_title)
     SELECT user_id, -amount, 'returned', 'return:' || id, job_id, job_title FROM byte_entries
     WHERE job_id = $1 AND kind = $2 ON CONFLICT (ref) DO NOTHING`,
    [jobId, kind],
  );
}

export async function credit(q: Queryable, userId: string, bytes: number, txHash: string) {
  await q.query(
    `INSERT INTO byte_entries (user_id, amount, kind, ref, tx_hash) VALUES ($1, $2, 'bought', $3, $4) ON CONFLICT (ref) DO NOTHING`,
    [userId, bytes, `tx:${txHash}`, txHash],
  );
}
