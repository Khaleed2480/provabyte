// Proves on testnet that Bytes are paid for on chain, spent on a job, and returned when the client closes it.
// Usage: npm run e2e:bytes (API must be running)
import { readFileSync, writeFileSync } from "node:fs";
import { Person } from "./passkey-person.ts";

const PROOF = new URL("../../../frontend/src/data/evidence.json", import.meta.url);
const start = Date.now();
const [client, freelancer] = [new Person("client"), new Person("freelancer")];
await Promise.all([client.signUp("client"), freelancer.signUp("freelancer")]);
await freelancer.call("POST", "/api/wallet/faucet");

const bytes = async (p: Person): Promise<number> => (await p.call("GET", "/api/bytes")).balance;
const expect = (what: string, got: unknown, want: unknown) => {
  if (got !== want) throw new Error(`${what}: got ${got}, expected ${want}`);
  console.log(`  ${what}: ${got}`);
};
expect("free Bytes", await bytes(freelancer), 10);

const { txHash: buy } = await freelancer.approve(await freelancer.call("POST", "/api/bytes/buy/prepare", { bytes: 20 }));
expect("after buying 20", await bytes(freelancer), 30);
expect("USDC left of 100", Number((await freelancer.call("GET", "/api/wallet/me")).balances.usdc), 97);

const { job } = await client.call("POST", "/api/jobs", {
  title: "Bytes test job", category: "Design", description: "Made by the Bytes script.", budgetUsdc: 300, deliveryDays: 3,
});
expect("client after posting", await bytes(client), 5);
await freelancer.call("POST", `/api/jobs/${job.id}/proposals`, { message: "Test application.", priceUsdc: 300, deliveryDays: 3 });
expect("after applying", await bytes(freelancer), 26);
await client.call("PATCH", `/api/jobs/${job.id}`, { status: "closed" });
expect("after the client closed the job", await bytes(freelancer), 30);

const all = JSON.parse(readFileSync(PROOF, "utf8"));
all.bytes = { at: new Date().toISOString(), buyer: freelancer.address, bought: 20, paidUsdc: "3", tx: buy };
writeFileSync(PROOF, JSON.stringify(all, null, 2) + "\n");
console.log(`done in ${Math.round((Date.now() - start) / 1000)}s: ${buy}`);
