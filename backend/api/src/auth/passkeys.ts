import { randomUUID } from "node:crypto";
import { verifyAuthenticationResponse, verifyRegistrationResponse } from "@simplewebauthn/server";
import { cose, decodeCredentialPublicKey, isoCBOR } from "@simplewebauthn/server/helpers";
import type { FastifyInstance } from "fastify";
import { z } from "zod";
import type { Ctx } from "../context.ts";
import { ApiError, badRequest } from "../errors.ts";
import { ensureWallet } from "../wallet/provision.ts";
import { newToken, sha256 } from "./secrets.ts";
import { startSession, toUser } from "./sessions.ts";

type Kind = "register" | "login";
const RP_NAME = "Provabyte";
const limited = { config: { rateLimit: { max: 10, timeWindow: "1 minute" } } };

const text = z.string().max(4000);
const extras = z.record(z.string(), z.unknown()).default({});
const base = { id: z.string().min(16).max(1400), rawId: text, type: z.literal("public-key"), clientExtensionResults: extras };
const registerBody = z.object({
  nonce: z.string().max(100),
  displayName: z.string().trim().min(1, "Enter your name.").max(60),
  role: z.enum(["client", "freelancer"]),
  response: z.object({ ...base, response: z.object({ clientDataJSON: text, attestationObject: text }) }),
});
const loginBody = z.object({
  nonce: z.string().max(100),
  response: z.object({
    ...base,
    response: z.object({ clientDataJSON: text, authenticatorData: text, signature: text, userHandle: text.nullish() }),
  }),
});

/**
 * The browser signs this hash, never the bare number we sent. The same passkey also approves
 * payments, so a server must not be able to pass a payment off as a sign-in.
 */
export const challengeFor = (nonce: string) =>
  Buffer.from(sha256(`Provabyte sign in:${nonce}`), "hex").toString("base64url");

// Wallet contracts store the plain 65 byte point; the sign-in check wants the same key as COSE.
function toPoint(coseKey: Uint8Array<ArrayBuffer>): string {
  const key = decodeCredentialPublicKey(coseKey);
  if (!cose.isCOSEPublicKeyEC2(key)) throw badRequest("This passkey type is not supported.", "PasskeyRefused");
  const [x, y] = [key.get(cose.COSEKEYS.x), key.get(cose.COSEKEYS.y)];
  if (x?.length !== 32 || y?.length !== 32) throw badRequest("This passkey type is not supported.", "PasskeyRefused");
  return Buffer.concat([Buffer.from([4]), x, y]).toString("base64url");
}
function toCose(point: string) {
  const bytes = new Uint8Array(Buffer.from(point, "base64url"));
  return isoCBOR.encode(new Map<number, any>([[1, 2], [3, -7], [-1, 1], [-2, bytes.slice(1, 33)], [-3, bytes.slice(33)]]) as any);
}

// The device signs this report, so the browser cannot make it up.
const backupOf = (info: { credentialDeviceType: string; credentialBackedUp: boolean }) =>
  info.credentialBackedUp ? "synced" : info.credentialDeviceType === "multiDevice" ? "not_synced" : "device_only";

export function passkeyRoutes(app: FastifyInstance, ctx: Ctx) {
  const origin = new URL(ctx.config.FRONTEND_URL);
  const expected = { expectedOrigin: origin.origin, expectedRPID: origin.hostname, requireUserVerification: true };

  async function useNonce(nonce: string, kind: Kind) {
    const [row] = await ctx.db.query(
      "DELETE FROM passkey_nonces WHERE nonce = $1 AND kind = $2 RETURNING expires_at > now() AS fresh",
      [nonce, kind],
    );
    if (!row?.fresh) throw badRequest("That took too long. Try again.", "PasskeyExpired");
    return challengeFor(nonce);
  }

  app.post("/api/auth/passkey/options", { config: { rateLimit: { max: 30, timeWindow: "1 minute" } } }, async (req) => {
    const { kind } = z.object({ kind: z.enum(["register", "login"]) }).parse(req.body);
    const nonce = newToken();
    await ctx.db.query("DELETE FROM passkey_nonces WHERE expires_at < now()");
    await ctx.db.query(
      "INSERT INTO passkey_nonces (nonce, kind, expires_at) VALUES ($1, $2, now() + interval '5 minutes')",
      [nonce, kind],
    );
    return { nonce, rpId: origin.hostname, rpName: RP_NAME };
  });

  app.post("/api/auth/passkey/register", limited, async (req, reply) => {
    const b = registerBody.parse(req.body);
    const expectedChallenge = await useNonce(b.nonce, "register");
    const result = await verifyRegistrationResponse({
      ...expected, expectedChallenge, response: b.response as any, supportedAlgorithmIDs: [-7],
    }).catch(() => null);
    if (!result?.verified) throw badRequest("The passkey could not be checked. Try again.", "PasskeyRefused");
    const { credential } = result.registrationInfo;
    const publicKey = toPoint(credential.publicKey);
    const address = ctx.stellar.passkeyAddress(credential.id);

    const id = randomUUID();
    const user = await ctx.db.tx(async (q) => {
      const [row] = await q.query(
        "INSERT INTO users (id, display_name, role, auth_provider) VALUES ($1, $2, $3, 'passkey') RETURNING *",
        [id, b.displayName, b.role],
      );
      const added = await q.query(
        `INSERT INTO passkeys (credential_id, user_id, public_key, counter, backup) VALUES ($1, $2, $3, $4, $5)
         ON CONFLICT (credential_id) DO NOTHING RETURNING credential_id`,
        [credential.id, id, publicKey, credential.counter, backupOf(result.registrationInfo)],
      );
      if (added.length === 0) throw badRequest("This passkey already has an account. Sign in instead.", "PasskeyTaken");
      await q.query("INSERT INTO wallets (user_id, public_key, active_mode) VALUES ($1, $2, 'passkey')", [id, address]);
      return row;
    });
    // A slow testnet must not lose the signup: /api/wallet/me finishes the setup later.
    await ensureWallet(ctx, id).catch((e) => req.log.warn({ code: e.code }, "wallet setup will be retried"));
    await startSession(ctx, reply, id);
    return reply.status(201).send({ user: toUser(user) });
  });

  app.post("/api/auth/passkey/login", limited, async (req, reply) => {
    const b = loginBody.parse(req.body);
    const expectedChallenge = await useNonce(b.nonce, "login");
    const unknown = new ApiError(401, "BadCredentials", "This passkey has no Provabyte account yet. Create one first.");
    const [row] = await ctx.db.query(
      "SELECT p.credential_id, p.public_key, p.counter, u.* FROM passkeys p JOIN users u ON u.id = p.user_id WHERE p.credential_id = $1",
      [b.response.id],
    );
    if (!row) throw unknown;
    const result = await verifyAuthenticationResponse({
      ...expected,
      expectedChallenge,
      response: b.response as any,
      credential: { id: row.credential_id, publicKey: toCose(row.public_key), counter: Number(row.counter) },
    }).catch(() => null);
    if (!result?.verified) throw new ApiError(401, "BadCredentials", "The passkey was not accepted. Try again.");
    await ctx.db.query("UPDATE passkeys SET counter = $2, backup = $3 WHERE credential_id = $1", [
      row.credential_id, result.authenticationInfo.newCounter, backupOf(result.authenticationInfo),
    ]);
    await startSession(ctx, reply, row.id);
    return { user: toUser(row) };
  });
}
