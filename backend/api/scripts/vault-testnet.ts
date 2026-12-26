// Locks 100 test USDC in one agreement and leaves it there for the "Try to steal it" page.
// Usage: npm run vault (API must be running). Run again only if the agreement is ever settled.
import { createHash, randomBytes } from "node:crypto";
import { writeFileSync } from "node:fs";
import { loadConfig } from "../src/config.ts";

const API = process.env.API_URL ?? "http://localhost:4000";
const OUT = new URL("../../../frontend/src/data/vault.json", import.meta.url);
const DAY = 86_400;
const config = loadConfig();
const now = Math.floor(Date.now() / 1000);

async function person(role: "client" | "freelancer") {
  let cookie = "";
  const call = async (method: string, path: string, body?: object) => {
    const res = await fetch(API + path, {
      method,
      headers: { cookie, ...(body ? { "content-type": "application/json" } : {}) },
      body: body ? JSON.stringify(body) : undefined,
    });
    cookie ||= res.headers.getSetCookie()[0]?.split(";")[0] ?? "";
    const json: any = await res.json();
    if (!res.ok) throw new Error(`${role} ${path}: ${json.message}`);
    return json;
  };
  // The password is random and thrown away: nobody signs in as these two again.
  const email = `vault-${role}-${randomBytes(4).toString("hex")}@provabyte.test`;
  await call("POST", "/api/auth/email", {
    mode: "register", role, email, password: randomBytes(24).toString("base64url"), displayName: `Vault ${role}`,
  });
  const address: string = (await call("GET", "/api/wallet/me")).managedPublicKey;
  const sign = async (xdr: string) =>
    call("POST", "/api/transactions/submit", { signedXdr: (await call("POST", "/api/wallet/sign", { xdr })).signedXdr });
  const act = async (id: number, action: string, body: object = {}) =>
    (await sign((await call("POST", `/api/agreements/${id}/actions/${action}/prepare`, { address, ...body })).xdr)).txHash as string;
  return { address, call, sign, act };
}

const [client, freelancer] = await Promise.all([person("client"), person("freelancer")]);
await client.call("POST", "/api/wallet/faucet");
const { arbiter } = await client.call("GET", "/api/network");
const milestone = (title: string) => ({ title, amount: "50", deliveryDeadline: now + 300 * DAY, reviewWindow: 90 * DAY });
const { xdr } = await freelancer.call("POST", "/api/agreements/prepare", {
  freelancer: freelancer.address, client: client.address, arbiter,
  milestones: [milestone("Delivered, waiting for review"), milestone("Not delivered yet")],
});
const { agreementId } = await freelancer.sign(xdr);
const fundTx = await client.act(agreementId, "fund");
await freelancer.act(agreementId, "submit", { milestoneIndex: 0, deliverableHash: createHash("sha256").update("vault").digest("hex") });

const vault = {
  escrow: config.PROVABYTE_ESCROW_CONTRACT_ID, usdc: config.TESTNET_USDC_CONTRACT_ID, agreementId, amount: "100", fundTx,
  since: new Date().toISOString(), client: client.address, freelancer: freelancer.address, arbiter,
};
writeFileSync(OUT, JSON.stringify(vault, null, 2) + "\n");
console.log(`agreement #${agreementId} holds 100 test USDC`);
