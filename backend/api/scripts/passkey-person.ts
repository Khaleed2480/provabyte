import { Networks, xdr } from "@stellar/stellar-sdk";
import { computeEntryAuthDigest, signAuthEntryWithSigners, signerToScVal } from "smart-account-kit";
import { challengeFor } from "../src/auth/passkeys.ts";
import { loadConfig } from "../src/config.ts";
import { PASSKEY_VERIFIER } from "../src/stellar/passkey-wallet.ts";
import { credentialsOf } from "../src/stellar/smart-auth.ts";
import { softPasskey } from "../test/authenticator.ts";

const API = process.env.API_URL ?? "http://localhost:4000";
export const config = loadConfig();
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
function rulesFor(auth: string, rule: number): number[] {
  const count = (i: xdr.SorobanAuthorizedInvocation): number => 1 + i.subInvocations.reduce((n, s) => n + count(s), 0);
  return Array(count(xdr.SorobanAuthorizationEntry.fromXdr(auth, "base64").rootInvocation)).fill(rule);
}

const entry = (key: string, val: xdr.ScVal) => new xdr.ScMapEntry({ key: xdr.ScVal.scvSymbol(key), val });

type Prepared = { id: string; auth: string; latestLedger: number };

/** Someone with nothing but a passkey, using the API the way the website does. */
export class Person {
  cookie = "";
  address = "";
  ruleId = 0;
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
  /** Adding or removing a device. The library keeps these off its everyday signing path on purpose. */
  async changeDevices(p: Prepared, signWith = this.key) {
    const permission = xdr.SorobanAuthorizationEntry.fromXdr(p.auth, "base64");
    const expiration = p.latestLedger + 60;
    const { authDigest } = computeEntryAuthDigest(Networks.TESTNET, p.auth, expiration, [this.ruleId], "preimage-v1");
    const signature = xdr.ScVal.scvMap([
      entry("context_rule_ids", xdr.ScVal.scvVec([xdr.ScVal.scvU32(this.ruleId)])),
      entry("signers", xdr.ScVal.scvMap([
        new xdr.ScMapEntry({
          key: signerToScVal({ tag: "External", values: [PASSKEY_VERIFIER, this.keyData()] }),
          val: xdr.ScVal.scvBytes(packSignature(signWith.get(authDigest.toString("base64url")).response)),
        }),
      ])),
    ]);
    const { address, nonce } = credentialsOf(permission);
    const signed = new xdr.SorobanAddressCredentials({ address, nonce, signatureExpirationLedger: expiration, signature });
    const credentials = permission.credentials.type === "sorobanCredentialsAddressV2"
      ? xdr.SorobanCredentials.sorobanCredentialsAddressV2(signed)
      : xdr.SorobanCredentials.sorobanCredentialsAddress(signed);
    const signedAuth = new xdr.SorobanAuthorizationEntry({ credentials, rootInvocation: permission.rootInvocation }).toXdr("base64");
    return this.call("POST", "/api/transactions/submit", { id: p.id, signedAuth });
  }
  private keyData = () => Buffer.concat([bytes(this.key.publicKey), bytes(this.key.credentialId)]);

  async approve(p: Prepared, signWith = this.key) {
    const signedAuth = await signAuthEntryWithSigners(
      p.auth,
      [{
        signer: { tag: "External", values: [PASSKEY_VERIFIER, this.keyData()] },
        signAuthDigest: (digest) => packSignature(signWith.get(digest.toString("base64url")).response),
      }],
      { networkPassphrase: Networks.TESTNET, authDigestScheme: "preimage-v1", contextRuleIds: rulesFor(p.auth, this.ruleId), expiration: p.latestLedger + 60 },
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
