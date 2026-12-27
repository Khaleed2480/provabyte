import cookie from "@fastify/cookie";
import cors from "@fastify/cors";
import rateLimit from "@fastify/rate-limit";
import Fastify from "fastify";
import { ZodError } from "zod";
import { agreementRoutes } from "./agreements/routes.ts";
import { authRoutes } from "./auth/routes.ts";
import { currentUser } from "./auth/sessions.ts";
import { byteRoutes } from "./bytes/routes.ts";
import { chatRoutes } from "./chat/routes.ts";
import type { Ctx } from "./context.ts";
import { ApiError, forbidden } from "./errors.ts";
import { jobRoutes } from "./jobs/routes.ts";
import { reportRoutes } from "./jobs/reports.ts";
import { marketplaceRoutes } from "./marketplace/routes.ts";
import { deviceRoutes } from "./wallet/devices.ts";
import { walletRoutes } from "./wallet/routes.ts";

export async function buildApp(ctx: Ctx, options: { logger?: boolean; rateLimits?: boolean } = {}) {
  const app = Fastify({
    bodyLimit: 200_000,
    // Trust only the nearest proxy, so callers cannot invent an address.
    trustProxy: (_address: string, hop: number) => hop === 0,
    // Method, path and status only: bodies and cookies never reach the logs.
    logger: options.logger ? { redact: ["req.headers.cookie", "req.headers.authorization"] } : false,
  });
  const origin = new URL(ctx.config.FRONTEND_URL).origin;

  app.setErrorHandler((error: any, req, reply) => {
    if (error instanceof ZodError) {
      const message = error.issues[0]?.message ?? "Check the form and try again.";
      return reply.status(400).send({ code: "InvalidInput", message });
    }
    if (error instanceof ApiError) return reply.status(error.status).send({ code: error.code, message: error.message });
    if (error.statusCode === 429) {
      return reply.status(429).send({ code: "RateLimited", message: "Too many requests. Wait a moment." });
    }
    if (error.statusCode >= 400 && error.statusCode < 500) {
      return reply.status(error.statusCode).send({ code: "BadRequest", message: "The request was not understood." });
    }
    req.log.error({ name: error.name, message: error.message, stack: error.stack }, "unexpected error");
    return reply.status(500).send({ code: "Internal", message: "Something went wrong on our side." });
  });
  app.setNotFoundHandler((_req, reply) => reply.status(404).send({ code: "NotFound", message: "Not found." }));

  await app.register(cors, { origin, credentials: true, methods: ["GET", "POST", "PATCH", "DELETE"] });
  await app.register(cookie);
  // Behind the website's proxy many visitors share one address, so signed in people count one by one.
  await app.register(rateLimit, {
    global: true,
    timeWindow: "1 minute",
    keyGenerator: async (req) => {
      const user = await currentUser(ctx, req);
      return user ? `user:${user.id}` : req.ip;
    },
    max: (_req, key) => (options.rateLimits === false ? 100_000 : key.startsWith("user:") ? 300 : 3_000),
  });

  // CSRF: browsers always send Origin on cross-site writes, so a foreign one is refused.
  app.addHook("onRequest", async (req) => {
    if (["GET", "HEAD", "OPTIONS"].includes(req.method)) return;
    if (req.headers.origin && req.headers.origin !== origin) throw forbidden("Request came from another site.");
  });

  app.get("/api/health", async () => ({ ok: true }));
  authRoutes(app, ctx);
  walletRoutes(app, ctx);
  deviceRoutes(app, ctx);
  marketplaceRoutes(app, ctx);
  jobRoutes(app, ctx);
  reportRoutes(app, ctx);
  byteRoutes(app, ctx);
  agreementRoutes(app, ctx);
  chatRoutes(app, ctx);
  return app;
}
