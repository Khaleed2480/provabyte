import { Keypair } from "@stellar/stellar-sdk";
import { expect, test } from "vitest";
import { findOrCreateGoogleUser } from "../src/auth/google.ts";
import { decryptSecret, encryptSecret } from "../src/auth/secrets.ts";
import { ensureWallet } from "../src/wallet/provision.ts";
import { config, harness, signUp } from "./helpers.ts";

test("secrets are bound to their owner and tamper proof", () => {
  const key = config.WALLET_ENCRYPTION_KEY;
  const a = encryptSecret("SECRET", "user-1", key);
  expect(decryptSecret(a, "user-1", key)).toBe("SECRET");
  expect(encryptSecret("SECRET", "user-1", key)).not.toBe(a);
  expect(() => decryptSecret(a, "user-2", key)).toThrow();
  expect(() => decryptSecret(a.slice(0, -4) + "AAA=", "user-1", key)).toThrow();
});

test("sign up, session, logout, sign in", async () => {
  const { app, ctx } = await harness();
  const u = await signUp(app, "freelancer", "Ada@Example.com");
  expect(u.user).toMatchObject({ email: "ada@example.com", role: "freelancer" });
  const cookie = u.raw.cookies[0]!;
  expect(cookie).toMatchObject({ httpOnly: true, sameSite: "Lax" });
  expect((await u.call("GET", "/api/auth/me")).body.user.id).toBe(u.user.id);

  const [row] = await ctx.db.query("SELECT password_hash FROM users");
  expect(row!.password_hash).toMatch(/^\$argon2id\$/);
  const [session] = await ctx.db.query("SELECT token_hash FROM sessions");
  expect(session!.token_hash).not.toBe(cookie.value);

  await u.call("POST", "/api/auth/logout");
  expect((await u.call("GET", "/api/auth/me")).status).toBe(401);

  const login = (password: string, email = "ada@example.com") =>
    app.inject({ method: "POST", url: "/api/auth/email", payload: { mode: "login", email, password } });
  expect((await login("correct horse")).statusCode).toBe(200);
  const wrong = await login("nope");
  const unknown = await login("nope", "ghost@example.com");
  expect([wrong.statusCode, unknown.statusCode]).toEqual([401, 401]);
  expect(wrong.body).toBe(unknown.body);
});

test("bad signups are refused", async () => {
  const { app } = await harness();
  await signUp(app, "client", "taken@example.com");
  const post = (extra: object) =>
    app.inject({
      method: "POST",
      url: "/api/auth/email",
      payload: { mode: "register", email: "x@example.com", password: "long enough", displayName: "X", role: "client", ...extra },
    });
  expect((await post({ email: "TAKEN@example.com" })).statusCode).toBe(409);
  expect((await post({ role: "arbiter" })).statusCode).toBe(400);
  expect((await post({ password: "short" })).statusCode).toBe(400);
  expect((await post({ email: "not-an-email" })).statusCode).toBe(400);
});

test("protected routes need a session, and other sites cannot post", async () => {
  const { app } = await harness();
  for (const url of ["/api/auth/me", "/api/wallet/me", "/api/listings/mine", "/api/conversations", "/api/notifications", "/api/disputes"]) {
    expect((await app.inject({ url })).statusCode, url).toBe(401);
  }
  const u = await signUp(app, "client");
  const evil = await app.inject({
    method: "POST",
    url: "/api/wallet/faucet",
    headers: { cookie: u.cookie, origin: "https://evil.example" },
  });
  expect(evil.statusCode).toBe(403);
});

test("a network outage at signup is repaired later without a second wallet", async () => {
  const { app, ctx, stellar } = await harness();
  stellar.down = true;
  const u = await signUp(app, "client");
  const [before] = await ctx.db.query("SELECT * FROM wallets");
  expect(before!.usdc_trustline_ready).toBe(false);
  stellar.down = false;
  const me = await u.call("GET", "/api/wallet/me");
  expect(me.body).toMatchObject({ managedPublicKey: before!.public_key, usdcTrustlineReady: true });
  expect(stellar.calls.filter((c) => c === "create")).toHaveLength(1);
});

test("parallel provisioning makes one wallet, and secrets never leave", async () => {
  const { app, ctx } = await harness();
  const u = await signUp(app, "client");
  await ctx.db.query("DELETE FROM wallets");
  const all = await Promise.all(Array.from({ length: 5 }, () => ensureWallet(ctx, u.user.id)));
  expect(new Set(all.map((w) => w.public_key)).size).toBe(1);
  const me = await u.call("GET", "/api/wallet/me");
  expect(me.raw).not.toMatch(/secret|"S[A-Z2-7]{55}"/i);
});

test("faucet pays once per cooldown and stops at the daily limit", async () => {
  const { app, ctx, stellar } = await harness();
  const u = await signUp(app, "client");
  const burst = await Promise.all(Array.from({ length: 4 }, () => u.call("POST", "/api/wallet/faucet")));
  expect(burst.map((r) => r.status).sort()).toEqual([200, 429, 429, 429]);
  expect(burst.find((r) => r.status === 200)!.body.balances.usdc).toBe("100.0000000");
  for (let i = 0; i < 12; i++) {
    await ctx.db.query("UPDATE faucet_claims SET created_at = now() - interval '1 hour'");
    await u.call("POST", "/api/wallet/faucet");
  }
  expect(stellar.calls.filter((c) => c === "send")).toHaveLength(10);
});

test("switching to Varial keeps the managed wallet", async () => {
  const { app } = await harness();
  const u = await signUp(app, "client");
  const mine = (await u.call("GET", "/api/wallet/me")).body.managedPublicKey;
  const external = Keypair.random().publicKey();
  expect((await u.call("POST", "/api/wallet/mode", { mode: "varial", varialPublicKey: "GBAD" })).status).toBe(400);
  const on = await u.call("POST", "/api/wallet/mode", { mode: "varial", varialPublicKey: external });
  expect(on.body).toMatchObject({ activeMode: "varial", varialPublicKey: external, managedPublicKey: mine });
  expect((await u.call("POST", "/api/wallet/sign", { xdr: "AAAA" })).status).toBe(403);
  const off = await u.call("POST", "/api/wallet/mode", { mode: "managed" });
  expect(off.body).toMatchObject({ activeMode: "managed", varialPublicKey: external, managedPublicKey: mine });
});

test("Google sign-in takes over an unproven password account", async () => {
  const { app, ctx } = await harness();
  const squatter = await signUp(app, "client", "victim@example.com");
  const identity = { sub: "g-1", email: "Victim@example.com", email_verified: true as const, name: "V" };
  expect(await findOrCreateGoogleUser(ctx, identity, "client")).toBe(squatter.user.id);
  expect((await squatter.call("GET", "/api/auth/me")).status).toBe(401);
  const login = await app.inject({
    method: "POST",
    url: "/api/auth/email",
    payload: { mode: "login", email: "victim@example.com", password: "correct horse" },
  });
  expect(login.statusCode).toBe(401);
});
