// Proves on testnet that people with nothing but a passkey can use the escrow, and that
// a permission signed by any other key is refused. Usage: npm run e2e:passkey (API must be running)
import { createHash } from "node:crypto";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { softPasskey } from "../test/authenticator.ts";
import { config, Person } from "./passkey-person.ts";

const PROOF = new URL("../../../frontend/src/data/evidence.json", import.meta.url);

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
