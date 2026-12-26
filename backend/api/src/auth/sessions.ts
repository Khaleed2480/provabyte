import type { FastifyReply, FastifyRequest } from "fastify";
import type { Ctx } from "../context.ts";
import { unauthorized } from "../errors.ts";
import { newToken, sha256 } from "./secrets.ts";

export type Role = "client" | "freelancer" | "arbiter";
export interface User {
  id: string;
  email: string | null;
  displayName: string;
  role: Role;
}

const COOKIE = "provabyte_session";
const DAYS = 7;

export const toUser = (r: any): User => ({ id: r.id, email: r.email, displayName: r.display_name, role: r.role });

// Lax when both sites share an origin or run on localhost; None needs HTTPS.
const cookieOptions = (ctx: Ctx) => {
  const secure = ctx.config.FRONTEND_URL.startsWith("https:");
  return { httpOnly: true, path: "/", secure, sameSite: secure ? ("none" as const) : ("lax" as const) };
};

export async function startSession(ctx: Ctx, reply: FastifyReply, userId: string, credentialId: string | null = null) {
  const token = newToken();
  await ctx.db.query("DELETE FROM sessions WHERE expires_at < now()");
  await ctx.db.query(
    `INSERT INTO sessions (token_hash, user_id, credential_id, expires_at) VALUES ($1, $2, $3, now() + interval '${DAYS} days')`,
    [sha256(token), userId, credentialId],
  );
  reply.setCookie(COOKIE, token, { ...cookieOptions(ctx), maxAge: DAYS * 86_400 });
}

export async function endSession(ctx: Ctx, req: FastifyRequest, reply: FastifyReply) {
  const token = req.cookies[COOKIE];
  if (token) await ctx.db.query("DELETE FROM sessions WHERE token_hash = $1", [sha256(token)]);
  reply.clearCookie(COOKIE, cookieOptions(ctx));
}

export async function currentUser(ctx: Ctx, req: FastifyRequest): Promise<User | null> {
  const token = req.cookies[COOKIE];
  if (!token) return null;
  const [row] = await ctx.db.query(
    `SELECT u.* FROM sessions s JOIN users u ON u.id = s.user_id
     WHERE s.token_hash = $1 AND s.expires_at > now()`,
    [sha256(token)],
  );
  return row ? toUser(row) : null;
}

/** The passkey this browser signed in with, or null for email accounts. */
export async function sessionCredential(ctx: Ctx, req: FastifyRequest): Promise<string | null> {
  const token = req.cookies[COOKIE];
  if (!token) return null;
  const [row] = await ctx.db.query("SELECT credential_id FROM sessions WHERE token_hash = $1 AND expires_at > now()", [sha256(token)]);
  return row?.credential_id ?? null;
}

export async function requireUser(ctx: Ctx, req: FastifyRequest): Promise<User> {
  const user = await currentUser(ctx, req);
  if (!user) throw unauthorized();
  return user;
}
