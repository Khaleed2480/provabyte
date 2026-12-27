import type { FastifyInstance } from "fastify";
import { z } from "zod";
import type { Ctx } from "../context.ts";
import { ApiError, conflict, tooMany } from "../errors.ts";
import { ensureWallet } from "../wallet/provision.ts";
import { googleRoutes } from "./google.ts";
import { passkeyRoutes } from "./passkeys.ts";
import { checkPassword, hashPassword } from "./secrets.ts";
import { endSession, requireUser, startSession, toUser } from "./sessions.ts";

const email = z.email("Enter a valid email address.").max(254).transform((v) => v.toLowerCase());
const password = z.string().min(8, "Use at least 8 characters.").max(200);
const displayName = z.string().trim().min(1, "Enter a display name.").max(60);
const role = z.enum(["client", "freelancer"]);

const emailBody = z.discriminatedUnion("mode", [
  z.object({ mode: z.literal("register"), email, password, displayName, role }),
  z.object({ mode: z.literal("login"), email, password: z.string().max(200) }),
]);

export function authRoutes(app: FastifyInstance, ctx: Ctx) {
  googleRoutes(app, ctx);
  passkeyRoutes(app, ctx);
  // Password guessing is stopped per account, whatever address it comes from.
  const loginTries = app.createRateLimit({
    max: 10,
    timeWindow: "1 minute",
    keyGenerator: (req) => `login:${emailBody.parse(req.body).email}`,
  });

  app.post(
    "/api/auth/email",
    { config: { rateLimit: { max: 60, timeWindow: "1 minute" } } },
    async (req, reply) => {
      const body = emailBody.parse(req.body);
      if (body.mode === "login") {
        const tries = await loginTries(req);
        if (!tries.isAllowed && tries.isExceeded) throw tooMany("Too many tries for this account. Wait a minute.");
        const [row] = await ctx.db.query("SELECT * FROM users WHERE email = $1", [body.email]);
        if (!(await checkPassword(row?.password_hash, body.password))) {
          throw new ApiError(401, "BadCredentials", "Email or password is wrong.");
        }
        await startSession(ctx, reply, row!.id);
        return { user: toUser(row) };
      }

      const [row] = await ctx.db.query(
        `INSERT INTO users (email, display_name, role, password_hash, auth_provider)
         VALUES ($1, $2, $3, $4, 'email') ON CONFLICT (email) DO NOTHING RETURNING *`,
        [body.email, body.displayName, body.role, await hashPassword(body.password)],
      );
      if (!row) throw conflict("An account with this email already exists. Sign in instead.", "EmailTaken");
      // A slow testnet must not lose the signup: /api/wallet/me finishes the setup later.
      await ensureWallet(ctx, row.id).catch((e) => req.log.warn({ code: e.code }, "wallet setup will be retried"));
      await startSession(ctx, reply, row.id);
      return reply.status(201).send({ user: toUser(row) });
    },
  );

  app.get("/api/auth/me", async (req) => ({ user: await requireUser(ctx, req) }));

  app.patch("/api/auth/me", async (req) => {
    const user = await requireUser(ctx, req);
    const body = z.object({ displayName: displayName.optional(), role: role.optional() }).parse(req.body);
    const [row] = await ctx.db.query(
      `UPDATE users SET display_name = COALESCE($2, display_name),
         role = CASE WHEN role = 'arbiter' THEN role ELSE COALESCE($3, role) END
       WHERE id = $1 RETURNING *`,
      [user.id, body.displayName ?? null, body.role ?? null],
    );
    return { user: toUser(row) };
  });

  app.post("/api/auth/logout", async (req, reply) => {
    await endSession(ctx, req, reply);
    return { ok: true };
  });
}
