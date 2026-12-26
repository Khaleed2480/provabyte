import { Address, hash, xdr } from "@stellar/stellar-sdk";
import { afterAll, beforeAll, expect, test } from "vitest";
import { challengeFor } from "../src/auth/passkeys.ts";
import type { EscrowApi, EscrowCall } from "../src/stellar/escrow.ts";
import { softPasskey } from "./authenticator.ts";
import { harness, ORIGIN, signUp } from "./helpers.ts";

let h: Awaited<ReturnType<typeof harness>>;
const calls: EscrowCall[] = [];
let ok = true;

// A stand-in network that accepts any signed permission and hands out rule numbers like the contract.
function permission(wallet: string, signature: xdr.ScVal, nonce: number) {
  const contractFn = new xdr.InvokeContractArgs({ contractAddress: new Address(wallet).toScAddress(), functionName: "f", args: [] });
  return new xdr.SorobanAuthorizationEntry({
    credentials: xdr.SorobanCredentials.sorobanCredentialsAddress(
      new xdr.SorobanAddressCredentials({ address: new Address(wallet).toScAddress(), nonce: BigInt(nonce), signatureExpirationLedger: 0, signature }),
    ),
    rootInvocation: new xdr.SorobanAuthorizedInvocation({
      function: xdr.SorobanAuthorizedFunction.sorobanAuthorizedFunctionTypeContractFn(contractFn),
      subInvocations: [],
    }),
  }).toXdr("base64");
}
let current: { wallet: string; nonce: number };
beforeAll(async () => {
  h = await harness();
  Object.assign(h.ctx.escrow, {
    async preparePasskey(wallet, call) {
      calls.push(call);
      current = { wallet, nonce: calls.length };
      return { id: Buffer.from(hash(Buffer.from(`${calls.length}`))).toString("hex"), invocation: "x", auth: permission(wallet, xdr.ScVal.scvVoid(), calls.length), latestLedger: 1 };
    },
    sendPasskey: (_i, _s, beforeSend) => beforeSend(Buffer.from(hash(Buffer.from(`sent ${calls.length}`))).toString("hex")),
    outcome: async () => (ok ? { status: "success", closedAt: 1, value: { id: calls.length } } : { status: "failed" }),
  } satisfies Partial<EscrowApi>);
});
afterAll(() => h.app.close());

function browser() {
  let cookie = "";
  const call = async (method: "GET" | "POST" | "DELETE", url: string, payload?: object) => {
    const r = await h.app.inject({ method, url, payload, headers: { cookie } });
    if (r.cookies[0]) cookie = `${r.cookies[0].name}=${r.cookies[0].value}`;
    return { status: r.statusCode, body: r.json() };
  };
  const nonceFor = async (kind: string) => (await call("POST", "/api/auth/passkey/options", { kind })).body.nonce as string;
  const key = softPasskey(ORIGIN);
  return {
    key,
    call,
    async join() {
      const nonce = await nonceFor("register");
      await call("POST", "/api/auth/passkey/register", { nonce, displayName: "Ada", role: "client", device: "Phone", response: key.create(challengeFor(nonce)) });
    },
    async signIn() {
      const nonce = await nonceFor("login");
      return call("POST", "/api/auth/passkey/login", { nonce, response: key.get(challengeFor(nonce)) });
    },
    async ask(token: string, label = "Laptop") {
      const nonce = await nonceFor("register");
      return call("POST", "/api/device-link/ask", { token, nonce, label, response: key.create(challengeFor(nonce)) });
    },
    link: async () => (await call("POST", "/api/wallet/devices/link")).body.token as string,
    list: async () => (await call("GET", "/api/wallet/devices")).body,
    async approve(path: "approve" | "remove", credentialId: string) {
      const prepared = await call("POST", `/api/wallet/devices/${path}/prepare`, { credentialId });
      if (prepared.status !== 200) return prepared;
      const signedAuth = permission(current.wallet, xdr.ScVal.scvMap([]), current.nonce);
      return call("POST", "/api/transactions/submit", { id: prepared.body.id, signedAuth });
    },
  };
}
const linked = async () => {
  const [phone, laptop] = [browser(), browser()];
  await phone.join();
  await laptop.ask(await phone.link());
  await phone.approve("approve", laptop.key.credentialId);
  await laptop.signIn();
  return { phone, laptop };
};

test("a new device gets in only after an old one approves it", async () => {
  const [phone, laptop] = [browser(), browser()];
  await phone.join();
  const token = await phone.link();
  expect((await laptop.call("POST", "/api/device-link/open", { token })).body).toMatchObject({ displayName: "Ada", state: "open", existing: [phone.key.credentialId] });
  expect((await laptop.ask(token)).status).toBe(200);
  expect((await laptop.signIn()).status).toBe(401);
  expect((await phone.list()).asking).toEqual({ credentialId: laptop.key.credentialId, publicKey: laptop.key.publicKey, label: "Laptop" });

  expect((await phone.approve("approve", laptop.key.credentialId)).status).toBe(200);
  expect(calls.at(-1)).toMatchObject({ fn: "add_context_rule", credentialId: laptop.key.credentialId, publicKey: laptop.key.publicKey });
  expect((await laptop.call("POST", "/api/device-link/open", { token })).body.state).toBe("added");
  expect((await laptop.signIn()).status).toBe(200);

  const [a, b] = [(await phone.call("GET", "/api/wallet/me")).body, (await laptop.call("GET", "/api/wallet/me")).body];
  expect(b.managedPublicKey).toBe(a.managedPublicKey);
  expect(a.passkey).toMatchObject({ credentialId: phone.key.credentialId, ruleId: 0, devices: 2 });
  expect(b.passkey).toMatchObject({ credentialId: laptop.key.credentialId, ruleId: calls.length, devices: 2 });
});

test("nothing is added when the network refuses", async () => {
  const [phone, laptop] = [browser(), browser()];
  await phone.join();
  await laptop.ask(await phone.link());
  ok = false;
  expect((await phone.approve("approve", laptop.key.credentialId)).body.code).toBe("TxFailed");
  ok = true;
  expect((await phone.list()).devices).toHaveLength(1);
  expect((await laptop.signIn()).status).toBe(401);
});

test("a link works once, expires, and dies when a newer one is made", async () => {
  const phone = browser();
  await phone.join();
  const first = await phone.link();
  const second = await phone.link();
  expect((await browser().ask(first)).status).toBe(404);
  expect((await browser().ask(second)).status).toBe(200);
  expect((await browser().ask(second)).body.code).toBe("LinkUsed");
  const third = await phone.link();
  await h.ctx.db.query("UPDATE device_links SET expires_at = now() - interval '1 second'");
  expect((await browser().ask(third)).status).toBe(404);
});

test("a stranger cannot approve or remove devices on someone else's account", async () => {
  const { laptop } = await linked();
  const thief = browser();
  await thief.join();
  expect((await thief.approve("remove", laptop.key.credentialId)).status).toBe(404);
  expect((await thief.approve("approve", laptop.key.credentialId)).status).toBe(404);
  expect((await browser().call("GET", "/api/wallet/devices")).status).toBe(401);
});

test("removing a lost device ends its session and its sign in", async () => {
  const { phone, laptop } = await linked();
  expect((await laptop.approve("remove", laptop.key.credentialId)).body.code).toBe("CurrentDevice");
  expect((await laptop.approve("remove", phone.key.credentialId)).status).toBe(200);
  expect(calls.at(-1)).toMatchObject({ fn: "remove_context_rule", ruleId: 0 });
  expect((await phone.call("GET", "/api/wallet/me")).status).toBe(401);
  expect((await phone.signIn()).status).toBe(401);
  expect((await laptop.list()).devices).toMatchObject([{ label: "Laptop", current: true }]);
});

test("email accounts have no devices to link", async () => {
  const person = await signUp(h.app, "client");
  expect((await person.call("POST", "/api/wallet/devices/link", {})).status).toBe(400);
});
