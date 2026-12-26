import { afterAll, beforeAll, expect, test } from "vitest";
import { challengeFor } from "../src/auth/passkeys.ts";
import { softPasskey } from "./authenticator.ts";
import { ESCROW, harness, ORIGIN, signUp } from "./helpers.ts";

let h: Awaited<ReturnType<typeof harness>>;
beforeAll(async () => void (h = await harness()));
afterAll(() => h.app.close());

const post = async (url: string, payload: object, cookie = "") => {
  const r = await h.app.inject({ method: "POST", url, payload, headers: { cookie } });
  return { status: r.statusCode, body: r.json(), cookie: r.cookies[0] ? `${r.cookies[0].name}=${r.cookies[0].value}` : "" };
};
const nonceFor = async (kind: "register" | "login") => (await post("/api/auth/passkey/options", { kind })).body.nonce as string;
async function join(key = softPasskey(ORIGIN)) {
  const nonce = await nonceFor("register");
  const res = await post("/api/auth/passkey/register", {
    nonce, displayName: "Ada", role: "client", response: key.create(challengeFor(nonce)),
  });
  return { key, ...res };
}

test("a passkey alone makes an account with its own contract wallet", async () => {
  const me = await join();
  expect(me.status).toBe(201);
  expect(me.body.user).toMatchObject({ displayName: "Ada", role: "client", email: null });
  const wallet = (await h.app.inject({ url: "/api/wallet/me", headers: { cookie: me.cookie } })).json();
  expect(wallet.managedPublicKey).toMatch(/^C[A-Z2-7]{55}$/);
  expect(wallet).toMatchObject({ activeMode: "passkey", builtInMode: "passkey", passkey: { publicKey: me.key.publicKey } });
  const [row] = await h.ctx.db.query("SELECT encrypted_secret FROM wallets WHERE public_key = $1", [wallet.managedPublicKey]);
  expect(row!.encrypted_secret).toBeNull();
});

test("the same passkey signs back in, another one does not", async () => {
  const me = await join();
  const nonce = await nonceFor("login");
  const back = await post("/api/auth/passkey/login", { nonce, response: me.key.get(challengeFor(nonce)) });
  expect(back.body.user?.id).toBe(me.body.user.id);

  const other = await nonceFor("login");
  const stranger = softPasskey(ORIGIN).get(challengeFor(other));
  expect((await post("/api/auth/passkey/login", { nonce: other, response: stranger })).status).toBe(401);
  const third = await nonceFor("login");
  const forged = { ...softPasskey(ORIGIN).get(challengeFor(third)), id: me.key.credentialId, rawId: me.key.credentialId };
  expect((await post("/api/auth/passkey/login", { nonce: third, response: forged })).status).toBe(401);
});

test("the account knows whether its passkey is backed up, and checks again at each sign-in", async () => {
  const backupOf = async (cookie: string) =>
    (await h.app.inject({ url: "/api/wallet/me", headers: { cookie } })).json().passkey.backup;
  expect(await backupOf((await join()).cookie)).toBe("device_only");

  const key = softPasskey(ORIGIN);
  key.setBackup("not_synced");
  expect(await backupOf((await join(key)).cookie)).toBe("not_synced");
  key.setBackup("synced");
  const nonce = await nonceFor("login");
  const back = await post("/api/auth/passkey/login", { nonce, response: key.get(challengeFor(nonce)) });
  expect(await backupOf(back.cookie)).toBe("synced");
});

test("a sign-in cannot be replayed, or signed over the bare number", async () => {
  const me = await join();
  const nonce = await nonceFor("login");
  const body = { nonce, response: me.key.get(challengeFor(nonce)) };
  expect((await post("/api/auth/passkey/login", body)).status).toBe(200);
  expect((await post("/api/auth/passkey/login", body)).body.code).toBe("PasskeyExpired");
  const next = await nonceFor("login");
  expect((await post("/api/auth/passkey/login", { nonce: next, response: me.key.get(next) })).status).toBe(401);
});

test("a passkey made for another site is refused", async () => {
  const nonce = await nonceFor("register");
  const res = await post("/api/auth/passkey/register", {
    nonce, displayName: "Eve", role: "client", response: softPasskey("https://evil.example").create(challengeFor(nonce)),
  });
  expect(res.body.code).toBe("PasskeyRefused");
});

test("one passkey, one account", async () => {
  const me = await join();
  expect((await join(me.key)).body.code).toBe("PasskeyTaken");
});

test("the server never signs for a passkey wallet, and a slow network does not lose the signup", async () => {
  h.stellar.down = true;
  const me = await join();
  h.stellar.down = false;
  expect(me.status).toBe(201);
  expect((await post("/api/wallet/sign", { xdr: "AAAA" }, me.cookie)).status).toBe(403);
  const wallet = (await h.app.inject({ url: "/api/wallet/me", headers: { cookie: me.cookie } })).json();
  expect(wallet.usdcTrustlineReady).toBe(true);
});

test("sending money checks the address and the balance first", async () => {
  const a = await signUp(h.app, "client");
  const b = await signUp(h.app, "freelancer");
  const [from, to] = await Promise.all([a, b].map(async (p) => (await p.call("GET", "/api/wallet/me")).body.managedPublicKey));
  const send = (body: object) => a.call("POST", "/api/wallet/send/prepare", body);
  expect((await send({ to: "nonsense", amount: "1" })).status).toBe(400);
  expect((await send({ to, amount: "0" })).status).toBe(400);
  expect((await send({ to: from, amount: "1" })).body.message).toMatch(/your own/);
  expect((await send({ to: ESCROW, amount: "1" })).body.message).toMatch(/contract/);
  expect((await send({ to, amount: "1" })).body.code).toBe("InsufficientBalance");
});
