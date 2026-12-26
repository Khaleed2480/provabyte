// Proves on testnet that people with nothing but a passkey can use the escrow, and that
// a permission signed by any other key is refused. Usage: npm run e2e:passkey (API must be running)
import { createHash } from "node:crypto";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { Networks, xdr } from "@stellar/stellar-sdk";
import { signAuthEntryWithSigners } from "smart-account-kit";
import { challengeFor } from "../src/auth/passkeys.ts";
import { loadConfig } from "../src/config.ts";
import { PASSKEY_VERIFIER } from "../src/stellar/passkey-wallet.ts";
import { softPasskey } from "../test/authenticator.ts";

const API = process.env.API_URL ?? "http://localhost:4000";
const PROOF = new URL("../../../frontend/src/data/evidence.json", import.meta.url);
const config = loadConfig();
const bytes = (v: string) => Buffer.from(v, "base64url");

function packSignature(a: { authenticatorData: string; clientDataJSON: string; signature: string }) {
  const der = bytes(a.signature);
  const rEnd = 4 + der[3]!;
  const order = 0xffffffff00000000ffffffffffffffffbce6faada7179e84f3b9cac2fc632551n;
  const r = BigInt(`0x${der.subarray(4, rEnd).toString("hex")}`);
  let s = BigInt(`0x${der.subarray(rEnd + 2).toString("hex")}`);
  if (s > order / 2n) s = order - s;
  const raw = Buffer.from([r, s].map((n) => n.toString(16).padStart(64, "0")).join(""), "hex");
  const field = (key: string, val: Uint8Array) => new xdr.ScMapEntry({ key: xdr.ScVal.scvSymbol(key), val: xdr.ScVal.scvBytes(val) });
  return Buffer.from(
    xdr.ScVal.scvMap([
      field("authenticator_data", bytes(a.authenticatorData)),
      field("client_data", bytes(a.clientDataJSON)),
      field("signature", raw),
    ]).toXdr(),
  );
}

// The wallet wants one rule per step it approves: `fund` is two, the call and the deposit inside it.
function rulesFor(auth: string): number[] {
  const count = (i: xdr.SorobanAuthorizedInvocation): number => 1 + i.subInvocations.reduce((n, s) => n + count(s), 0);
  return Array(count(xdr.SorobanAuthorizationEntry.fromXdr(auth, "base64").rootInvocation)).fill(0);
}

class Person {
  cookie = "";
  address = "";
  key = softPasskey(config.FRONTEND_URL);
  constructor(readonly name: string) {}

  async call(method: string, path: string, body?: object) {
    const res = await fetch(API + path, {
      method,
      headers: { cookie: this.cookie, ...(body ? { "content-type": "application/json" } : {}) },
      body: body ? JSON.stringify(body) : undefined,
    });
    const set = res.headers.getSetCookie()[0];
    if (set) this.cookie = set.split(";")[0]!;
    const json: any = await res.json();
    if (!res.ok) throw new Error(`${this.name} ${method} ${path}: ${res.status} ${json.code} ${json.message}`);
    return json;
  }
  async signUp(role: string) {
    const { nonce } = await this.call("POST", "/api/auth/passkey/options", { kind: "register" });
    await this.call("POST", "/api/auth/passkey/register", {
      nonce, role, displayName: `Passkey ${this.name}`, response: this.key.create(challengeFor(nonce)),
    });
    this.address = (await this.call("GET", "/api/wallet/me")).managedPublicKey;
  }
  async signIn() {
    this.cookie = "";
    const { nonce } = await this.call("POST", "/api/auth/passkey/options", { kind: "login" });
    return this.call("POST", "/api/auth/passkey/login", { nonce, response: this.key.get(challengeFor(nonce)) });
  }
  async approve(p: { id: string; auth: string; latestLedger: number }, signWith = this.key) {
    const signedAuth = await signAuthEntryWithSigners(
      p.auth,
      [{
        signer: { tag: "External", values: [PASSKEY_VERIFIER, Buffer.concat([bytes(this.key.publicKey), bytes(this.key.credentialId)])] },
        signAuthDigest: (digest) => packSignature(signWith.get(digest.toString("base64url")).response),
      }],
      { networkPassphrase: Networks.TESTNET, authDigestScheme: "preimage-v1", contextRuleIds: rulesFor(p.auth), expiration: p.latestLedger + 60 },
    );
    return this.call("POST", "/api/transactions/submit", { id: p.id, signedAuth });
  }
  async act(id: number, action: string, body: object = {}, signWith = this.key) {
    const prepared = await this.call("POST", `/api/agreements/${id}/actions/${action}/prepare`, { address: this.address, ...body });
    const { txHash } = await this.approve(prepared, signWith);
    console.log(`  ${this.name}: ${action} ${txHash.slice(0, 10)}`);
    return txHash as string;
  }
}

const start = Date.now();
const [client, freelancer] = [new Person("client"), new Person("freelancer")];
console.log("1. sign up with a passkey: no email, no password");
await Promise.all([client.signUp("client"), freelancer.signUp("freelancer")]);
console.log(`  client ${client.address}\n  freelancer ${freelancer.address}`);
await client.signIn();
await client.call("POST", "/api/wallet/faucet");

console.log("2. agree and fund");
const { listing } = await freelancer.call("POST", "/api/listings", {
  title: "Passkey test job", category: "Design", description: "Made by the passkey script.", startingPriceUsdc: 25, deliveryDays: 3,
});
const { conversationId } = await client.call("POST", "/api/conversations", { listingId: listing.id });
const offer = await freelancer.call("POST", `/api/conversations/${conversationId}/offers/prepare`, {
  milestones: [{ title: "Whole job", amount: "25", deliveryDeadline: Math.floor(Date.now() / 1000) + 86_400, reviewWindow: 3600 }],
});
const created = await freelancer.approve(offer);
const id: number = created.agreementId;
console.log(`  agreement #${id}`);

const thief = softPasskey(config.FRONTEND_URL);
const refused = await client.act(id, "fund", {}, thief).then(() => null, (e: Error) => e.message);
if (!refused) throw new Error("a stranger's passkey moved the client's money");
console.log(`  another passkey was refused: ${refused.split(": ").at(-1)}`);
const fund = await client.act(id, "fund");

console.log("3. deliver, approve, send the money out");
const submit = await freelancer.act(id, "submit", { milestoneIndex: 0, deliverableHash: createHash("sha256").update("x").digest("hex") });
const approve = await client.act(id, "approve", { milestoneIndex: 0 });
const send = await freelancer.approve(await freelancer.call("POST", "/api/wallet/send/prepare", { to: client.address, amount: "5" }));
const usdc = await Promise.all([client, freelancer].map(async (p) => Number((await p.call("GET", "/api/wallet/me")).balances.usdc)));
if (usdc[0] !== 80 || usdc[1] !== 20) throw new Error(`unexpected balances: ${usdc}`);
await client.call("PATCH", "/api/auth/me", {});
await freelancer.call("DELETE", `/api/listings/${listing.id}`);

const all = existsSync(PROOF) ? JSON.parse(readFileSync(PROOF, "utf8")) : { network: "testnet", runs: [] };
all.passkey = {
  at: new Date().toISOString(), escrow: config.PROVABYTE_ESCROW_CONTRACT_ID, agreementId: id,
  client: client.address, freelancer: freelancer.address,
  steps: { create: created.txHash, fund, submit, approve, send: send.txHash },
};
writeFileSync(PROOF, JSON.stringify(all, null, 2) + "\n");
console.log(`done in ${Math.round((Date.now() - start) / 1000)}s: client 80, freelancer 20`);
