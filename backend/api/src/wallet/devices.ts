import type { FastifyInstance } from "fastify";
import { z } from "zod";
import { prepareTx } from "../agreements/transactions.ts";
import { deviceLabel, registerResponse, verifyNewPasskey } from "../auth/passkeys.ts";
import { newToken, sha256 } from "../auth/secrets.ts";
import { requireUser, sessionCredential } from "../auth/sessions.ts";
import type { Ctx } from "../context.ts";
import { badRequest, conflict, notFound } from "../errors.ts";
import { builtInMode, ensureWallet } from "./provision.ts";

const MAX_DEVICES = 5;
const LINK_MINUTES = 15;
const limited = { config: { rateLimit: { max: 20, timeWindow: "1 minute" } } };
const token = z.string().min(20).max(100);

/**
 * A new device only ever asks. It gets in when a device that already controls the wallet approves
 * it on chain, so neither a stolen link nor this server can add one.
 */
export function deviceRoutes(app: FastifyInstance, ctx: Ctx) {
  async function passkeyWallet(userId: string) {
    const wallet = await ensureWallet(ctx, userId);
    if (builtInMode(wallet) !== "passkey") throw badRequest("Only passkey accounts have devices. Sign in with your email anywhere.");
    return wallet;
  }
  const devicesOf = (userId: string) =>
    ctx.db.query("SELECT credential_id, label, backup, rule_id, created_at FROM passkeys WHERE user_id = $1 ORDER BY created_at", [userId]);

  async function assertRoom(userId: string) {
    if ((await devicesOf(userId)).length >= MAX_DEVICES) {
      throw conflict(`You can have up to ${MAX_DEVICES} devices. Remove one first.`, "TooManyDevices");
    }
  }
  async function openLink(raw: string) {
    const [link] = await ctx.db.query(
      `SELECT l.*, u.display_name, p.credential_id IS NOT NULL AS added
       FROM device_links l JOIN users u ON u.id = l.user_id
       LEFT JOIN passkeys p ON p.credential_id = l.credential_id AND p.user_id = l.user_id
       WHERE l.token_hash = $1 AND l.expires_at > now()`,
      [sha256(raw)],
    );
    if (!link) throw notFound("This link has expired. Make a new one on your other device.");
    return link;
  }

  app.get("/api/wallet/devices", async (req) => {
    const user = await requireUser(ctx, req);
    const [current, devices, [asking]] = await Promise.all([
      sessionCredential(ctx, req),
      devicesOf(user.id),
      ctx.db.query(
        `SELECT credential_id, public_key, label FROM device_links WHERE user_id = $1 AND expires_at > now()
         AND credential_id IS NOT NULL AND credential_id NOT IN (SELECT credential_id FROM passkeys)`,
        [user.id],
      ),
    ]);
    return {
      devices: devices.map((d) => ({
        credentialId: d.credential_id, label: d.label, backup: d.backup, ruleId: d.rule_id,
        addedAt: d.created_at, current: d.credential_id === current,
      })),
      asking: asking ? { credentialId: asking.credential_id, publicKey: asking.public_key, label: asking.label } : null,
    };
  });

  app.post("/api/wallet/devices/link", limited, async (req) => {
    const user = await requireUser(ctx, req);
    await passkeyWallet(user.id);
    await assertRoom(user.id);
    const raw = newToken();
    // A newer link replaces the old one, together with whoever was asking through it.
    await ctx.db.query(
      `INSERT INTO device_links (token_hash, user_id, expires_at) VALUES ($1, $2, now() + interval '${LINK_MINUTES} minutes')
       ON CONFLICT (user_id) DO UPDATE SET token_hash = excluded.token_hash, expires_at = excluded.expires_at,
         credential_id = NULL, public_key = NULL, backup = NULL, label = NULL`,
      [sha256(raw), user.id],
    );
    return { token: raw, minutes: LINK_MINUTES };
  });

  app.delete("/api/wallet/devices/link", async (req) => {
    await ctx.db.query("DELETE FROM device_links WHERE user_id = $1", [(await requireUser(ctx, req)).id]);
    return { ok: true };
  });

  // The next two are called by the new device, which has no session yet. POST keeps the token out of logs.
  app.post("/api/device-link/open", { config: { rateLimit: { max: 60, timeWindow: "1 minute" } } }, async (req) => {
    const link = await openLink(z.object({ token }).parse(req.body).token);
    const known = await devicesOf(link.user_id);
    return {
      displayName: link.display_name,
      state: link.added ? "added" : link.credential_id ? "asking" : "open",
      existing: known.map((d) => d.credential_id),
    };
  });

  app.post("/api/device-link/ask", limited, async (req) => {
    const b = z.object({ token, nonce: z.string().max(100), label: deviceLabel, response: registerResponse }).parse(req.body);
    await openLink(b.token);
    const key = await verifyNewPasskey(ctx, b.nonce, b.response);
    const [taken] = await ctx.db.query("SELECT 1 FROM passkeys WHERE credential_id = $1", [key.credentialId]);
    if (taken) throw badRequest("This passkey already has an account. Sign in instead.", "PasskeyTaken");
    // First answer wins, so nobody can swap the device after its code was read out.
    const [asked] = await ctx.db.query(
      `UPDATE device_links SET credential_id = $2, public_key = $3, backup = $4, label = $5
       WHERE token_hash = $1 AND credential_id IS NULL AND expires_at > now() RETURNING user_id`,
      [sha256(b.token), key.credentialId, key.publicKey, key.backup, b.label],
    );
    if (!asked) throw conflict("Another device already used this link. Make a new one.", "LinkUsed");
    return { ok: true };
  });

  app.post("/api/wallet/devices/approve/prepare", limited, async (req) => {
    const user = await requireUser(ctx, req);
    const { credentialId } = z.object({ credentialId: z.string().max(1400) }).parse(req.body);
    const wallet = await passkeyWallet(user.id);
    await assertRoom(user.id);
    const [link] = await ctx.db.query(
      "SELECT * FROM device_links WHERE user_id = $1 AND credential_id = $2 AND expires_at > now()",
      [user.id, credentialId],
    );
    if (!link) throw notFound("That device is no longer asking. Make a new link.");
    return prepareTx(ctx, {
      source: wallet.public_key,
      action: "add_device",
      call: { fn: "add_context_rule", wallet: wallet.public_key, credentialId, publicKey: link.public_key },
      context: { addDevice: { userId: user.id, credentialId, publicKey: link.public_key, backup: link.backup, label: link.label } },
    });
  });

  app.post("/api/wallet/devices/remove/prepare", limited, async (req) => {
    const user = await requireUser(ctx, req);
    const { credentialId } = z.object({ credentialId: z.string().max(1400) }).parse(req.body);
    const wallet = await passkeyWallet(user.id);
    const target = (await devicesOf(user.id)).find((d) => d.credential_id === credentialId);
    if (!target) throw notFound("That device is not on your account.");
    if (credentialId === (await sessionCredential(ctx, req))) {
      throw badRequest("You are using this device now. Remove it from another one.", "CurrentDevice");
    }
    return prepareTx(ctx, {
      source: wallet.public_key,
      action: "remove_device",
      call: { fn: "remove_context_rule", wallet: wallet.public_key, ruleId: target.rule_id },
      context: { removeDevice: { userId: user.id, credentialId } },
    });
  });
}
