import type { Ctx } from "../context.ts";
import { ensureWallet } from "../wallet/provision.ts";
import { hashPassword } from "./secrets.ts";

// The Provabyte team settles disputes at first, through one account set in the environment.
export async function ensureArbiter(ctx: Ctx) {
  const { ARBITER_EMAIL: email, ARBITER_PASSWORD: password } = ctx.config;
  if (!email || !password) return;
  await ctx.db.query(
    `INSERT INTO users (email, display_name, role, password_hash, auth_provider)
     VALUES ($1, 'Provabyte Arbiter', 'arbiter', $2, 'email') ON CONFLICT (email) DO NOTHING`,
    [email.toLowerCase(), await hashPassword(password)],
  );
  const [row] = await ctx.db.query("SELECT id FROM users WHERE email = $1 AND role = 'arbiter'", [email.toLowerCase()]);
  if (!row) throw new Error("ARBITER_EMAIL belongs to an account that is not an arbiter.");
  await ensureWallet(ctx, row.id);
}
