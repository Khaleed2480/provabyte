// Runs the whole product journey against a live API and testnet, then records the proof.
// Usage: npm run e2e            (API must be running)
//        npm run e2e -- --expire (two days later: closes the milestone the arbiter ignored)
import { createHash, randomBytes } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { loadConfig } from "../src/config.ts";

const API = process.env.API_URL ?? "http://localhost:4000";
const SAVED = new URL("../data/e2e.json", import.meta.url);
const PROOF = new URL("../../../frontend/src/data/evidence.json", import.meta.url);
const config = loadConfig();

class Person {
  cookie = "";
  address = "";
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
  async login(email: string, password: string) {
    await this.call("POST", "/api/auth/email", { mode: "login", email, password });
    this.address = (await this.call("GET", "/api/wallet/me")).managedPublicKey;
  }
  async signAndSubmit(xdr: string) {
    const { signedXdr } = await this.call("POST", "/api/wallet/sign", { xdr });
    return this.call("POST", "/api/transactions/submit", { signedXdr });
  }
  async act(id: number, action: string, body: object = {}) {
    const { xdr } = await this.call("POST", `/api/agreements/${id}/actions/${action}/prepare`, { address: this.address, ...body });
    const { txHash } = await this.signAndSubmit(xdr);
    console.log(`  ${this.name}: ${action} ${JSON.stringify(body).slice(0, 60)} ${txHash.slice(0, 10)}`);
    return txHash as string;
  }
}

const sleepUntil = (unix: number) => new Promise((r) => setTimeout(r, Math.max(0, unix * 1000 - Date.now())));
const now = () => Math.floor(Date.now() / 1000);
async function mustFail(what: string, job: Promise<unknown>) {
  const error = await job.then(() => null, (e: Error) => e.message);
  if (!error) throw new Error(`${what} should have been refused`);
  console.log(`  refused as expected: ${what}`);
}
const recordProof = (entry: Record<string, unknown>) => {
  const all = existsSync(PROOF) ? JSON.parse(readFileSync(PROOF, "utf8")) : { network: "testnet", runs: [] };
  all.runs.push({ at: new Date().toISOString(), escrow: config.PROVABYTE_ESCROW_CONTRACT_ID, ...entry });
  writeFileSync(PROOF, JSON.stringify(all, null, 2) + "\n");
};

if (process.argv.includes("--expire")) {
  const saved = JSON.parse(readFileSync(SAVED, "utf8"));
  const client = new Person("client");
  await client.login(saved.client.email, saved.client.password);
  const tx = await client.act(saved.agreementId, "expire-dispute", { milestoneIndex: 5 });
  const a = await client.call("GET", `/api/agreements/${saved.agreementId}`);
  recordProof({ agreementId: a.id, steps: { "expire-dispute": tx }, milestone5: a.milestones[5] });
  console.log(`milestone 6 closed, freelancer got ${a.milestones[5].paid} of ${a.milestones[5].amount}`);
  process.exit(0);
}

const tag = randomBytes(4).toString("hex");
const password = randomBytes(12).toString("base64url");
const [freelancer, client, arbiter] = [new Person("freelancer"), new Person("client"), new Person("arbiter")];
const signUp = (p: Person, role: string) =>
  p.call("POST", "/api/auth/email", {
    mode: "register", role, password, email: `${p.name}-${tag}@provabyte.test`, displayName: `Demo ${p.name} ${tag}`,
  });

console.log("1. sign up, wallets, test funds");
await Promise.all([signUp(freelancer, "freelancer"), signUp(client, "client")]);
await arbiter.login(config.ARBITER_EMAIL!, config.ARBITER_PASSWORD!);
freelancer.address = (await freelancer.call("GET", "/api/wallet/me")).managedPublicKey;
client.address = (await client.call("GET", "/api/wallet/me")).managedPublicKey;
const top = await client.call("POST", "/api/wallet/faucet");
console.log(`  client has ${top.balances.usdc} test USDC`);

console.log("2. list, find, chat");
const { listing } = await freelancer.call("POST", "/api/listings", {
  title: `Brand kit ${tag}`, category: "Design", description: "Logo, colours and type.", startingPriceUsdc: 10, deliveryDays: 3, sampleLinks: [],
});
const found = await client.call("GET", `/api/listings?q=${tag}`);
if (found.listings[0]?.id !== listing.id) throw new Error("search did not find the listing");
const { conversationId } = await client.call("POST", "/api/conversations", { listingId: listing.id });
await client.call("POST", `/api/conversations/${conversationId}/messages`, { body: "Can you do a brand kit in stages?" });

console.log("3. offer with six milestones");
const start = now();
const far = start + 7 * 86_400;
const missed = start + 75;
const milestone = (title: string, amount: string, deliveryDeadline: number, reviewWindow: number) => ({
  title, amount, deliveryDeadline, reviewWindow,
});
const offer = await freelancer.call("POST", `/api/conversations/${conversationId}/offers/prepare`, {
  milestones: [
    milestone("Approved by the client", "10", far, 3600),
    milestone("Client goes silent", "5", far, 60),
    milestone("Never delivered", "5", missed, 3600),
    milestone("Arbiter decides", "5", far, 3600),
    milestone("Both sides agree a split", "5", far, 3600),
    milestone("Arbiter goes silent", "2", far, 3600),
  ],
});
const created = await freelancer.signAndSubmit(offer.xdr);
const id: number = created.agreementId;
const steps: Record<string, string> = { create: created.txHash };
console.log(`  agreement #${id}`);
await mustFail("freelancer funding for the client", freelancer.act(id, "fund"));
steps.fund = await client.act(id, "fund");

console.log("4. deliver, then every way a milestone can end");
const deliverableHash = createHash("sha256").update(tag).digest("hex");
const deliver = (milestoneIndex: number) =>
  freelancer.act(id, "submit", { milestoneIndex, deliverableHash, note: "First version", link: "https://example.com/file" });
steps.submit = await deliver(0);
await deliver(1);
await mustFail("claiming before the review window ends", freelancer.act(id, "claim-silence", { milestoneIndex: 1 }));
await mustFail("refunding delivered work", client.act(id, "refund", { milestoneIndex: 1 }));
steps.approve = await client.act(id, "approve", { milestoneIndex: 0 });
for (const i of [3, 4, 5]) await deliver(i);
steps.dispute = await client.act(id, "dispute", { milestoneIndex: 3 });
steps.resolve = await arbiter.act(id, "resolve", { milestoneIndex: 3, toFreelancer: "3" });
await freelancer.act(id, "dispute", { milestoneIndex: 4 });
steps.offerSplit = await freelancer.act(id, "agree-split", { milestoneIndex: 4, toFreelancer: "4" });
steps.acceptSplit = await client.act(id, "agree-split", { milestoneIndex: 4, toFreelancer: "4" });
steps.disputeLeftOpen = await client.act(id, "dispute", { milestoneIndex: 5 });

const clock = (await client.call("GET", `/api/agreements/${id}`)).milestones;
await sleepUntil(Math.max(missed, clock[1].submittedAt + 60) + 6);
steps["claim-silence"] = await freelancer.act(id, "claim-silence", { milestoneIndex: 1 });
steps.refund = await client.act(id, "refund", { milestoneIndex: 2 });

console.log("5. check the money and the chat");
const a = await client.call("GET", `/api/agreements/${id}`);
const got = a.milestones.map((m: any) => `${m.status} ${m.paid}`);
const expected = ["Released 10", "Released 5", "Refunded 0", "Released 3", "Released 4", "Disputed 0"];
if (JSON.stringify(got) !== JSON.stringify(expected)) throw new Error(`unexpected result: ${got}`);
const balances = await Promise.all([freelancer, client].map(async (p) => (await p.call("GET", "/api/wallet/me")).balances));
if (Number(balances[0].usdc) !== 22 || Number(balances[1].usdc) !== 76) {
  throw new Error(`unexpected balances: ${JSON.stringify(balances)}`);
}
const { messages } = await client.call("GET", `/api/conversations/${conversationId}/messages`);
const events = messages.filter((m: any) => m.kind === "event").map((m: any) => m.event);
console.log(`  freelancer 22, client 76 (68 + 8 back), 2 still held. ${events.length} transaction cards in chat`);
console.log(`  gas left: ${balances.map((b) => b.xlm).join(", ")} XLM`);
const outsider = await (await fetch(`${API}/api/agreements/${id}`)).json();
if (outsider.milestones[0].title !== "Milestone 1" || outsider.conversationId) throw new Error("private text leaked");

mkdirSync(new URL(".", SAVED), { recursive: true });
writeFileSync(SAVED, JSON.stringify({ agreementId: id, client: { email: `client-${tag}@provabyte.test`, password } }), { mode: 0o600 });
recordProof({ agreementId: id, steps, result: got });
console.log(`done in ${now() - start}s`);
