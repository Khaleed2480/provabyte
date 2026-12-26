import { createHash } from "node:crypto";
import type { FastifyInstance } from "fastify";
import { z } from "zod";
import type { Ctx } from "../context.ts";
import { ApiError, badRequest } from "../errors.ts";
import { ensureWallet } from "../wallet/provision.ts";
import { newToken } from "./secrets.ts";
import { startSession } from "./sessions.ts";

const FLOW = "provabyte_oauth";
const identitySchema = z.object({
  sub: z.string().min(1),
  email: z.email(),
  email_verified: z.literal(true),
  name: z.string().optional(),
});

export async function findOrCreateGoogleUser(ctx: Ctx, identity: z.infer<typeof identitySchema>, role: string) {
  const email = identity.email.toLowerCase();
  return ctx.db.tx(async (q) => {
    const [known] = await q.query("SELECT id FROM users WHERE google_id = $1", [identity.sub]);
    if (known) return known.id as string;
    const [sameEmail] = await q.query("SELECT id FROM users WHERE email = $1 FOR UPDATE", [email]);
    if (sameEmail) {
      // Password signups never proved the email, so Google's proof takes the account over.
      await q.query("UPDATE users SET google_id = $2, auth_provider = 'google', password_hash = NULL WHERE id = $1", [
        sameEmail.id,
        identity.sub,
      ]);
      await q.query("DELETE FROM sessions WHERE user_id = $1", [sameEmail.id]);
      return sameEmail.id as string;
    }
    const [made] = await q.query(
      `INSERT INTO users (email, display_name, role, google_id, auth_provider)
       VALUES ($1, $2, $3, $4, 'google') RETURNING id`,
      [email, (identity.name ?? email.split("@")[0]!).slice(0, 60), role, identity.sub],
    );
    return made!.id as string;
  });
}

export function googleRoutes(app: FastifyInstance, ctx: Ctx) {
  const settings = () => {
    const { GOOGLE_CLIENT_ID: id, GOOGLE_CLIENT_SECRET: secret, GOOGLE_CALLBACK_URL: callback } = ctx.config;
    if (!id || !secret || !callback) return null;
    return { id, secret, callback };
  };
  const cookie = {
    httpOnly: true,
    path: "/api/auth/google",
    sameSite: "lax" as const,
    secure: ctx.config.FRONTEND_URL.startsWith("https:"),
    maxAge: 600,
  };

  app.get("/api/auth/google", async (req, reply) => {
    const google = settings();
    if (!google) return reply.redirect(`${ctx.config.FRONTEND_URL}/auth?error=google_not_configured`);
    const { role } = z.object({ role: z.enum(["client", "freelancer"]).catch("client") }).parse(req.query);
    const state = newToken();
    const verifier = newToken();
    reply.setCookie(FLOW, `${state}.${verifier}.${role}`, cookie);
    const url = new URL("https://accounts.google.com/o/oauth2/v2/auth");
    url.search = new URLSearchParams({
      client_id: google.id,
      redirect_uri: google.callback,
      response_type: "code",
      scope: "openid email profile",
      state,
      code_challenge: createHash("sha256").update(verifier).digest("base64url"),
      code_challenge_method: "S256",
    }).toString();
    return reply.redirect(url.toString());
  });

  app.get("/api/auth/google/callback", async (req, reply) => {
    const google = settings();
    if (!google) throw new ApiError(503, "GoogleNotConfigured", "Google sign-in is not set up.");
    const { code, state } = z.object({ code: z.string().optional(), state: z.string().optional() }).parse(req.query);
    const [savedState, verifier, role] = (req.cookies[FLOW] ?? "").split(".");
    reply.clearCookie(FLOW, cookie);
    if (!code) return reply.redirect(`${ctx.config.FRONTEND_URL}/auth?error=google_cancelled`);
    if (!savedState || state !== savedState || !verifier) throw badRequest("Sign-in expired. Try again.");

    const tokenRes = await fetch("https://oauth2.googleapis.com/token", {
      method: "POST",
      body: new URLSearchParams({
        code,
        client_id: google.id,
        client_secret: google.secret,
        redirect_uri: google.callback,
        grant_type: "authorization_code",
        code_verifier: verifier,
      }),
    });
    if (!tokenRes.ok) throw badRequest("Google refused the sign-in. Try again.");
    const { access_token } = z.object({ access_token: z.string() }).parse(await tokenRes.json());
    // Asking Google directly over TLS, so no token signature needs checking here.
    const infoRes = await fetch("https://openidconnect.googleapis.com/v1/userinfo", {
      headers: { authorization: `Bearer ${access_token}` },
    });
    const identity = identitySchema.safeParse(await infoRes.json());
    if (!infoRes.ok || !identity.success) throw badRequest("Google did not confirm a verified email.");

    const userId = await findOrCreateGoogleUser(ctx, identity.data, role === "freelancer" ? "freelancer" : "client");
    await ensureWallet(ctx, userId).catch((e) => req.log.warn({ code: e.code }, "wallet setup will be retried"));
    await startSession(ctx, reply, userId);
    return reply.redirect(`${ctx.config.FRONTEND_URL}/wallet`);
  });
}
