import { Keypair } from "@stellar/stellar-sdk";
import { afterAll, beforeAll, expect, test } from "vitest";
import { settleTx } from "../src/agreements/transactions.ts";
import { closeSilentJobs } from "../src/jobs/routes.ts";
import { ensureSampleJobs, SAMPLES } from "../src/jobs/samples.ts";
import { assertSafe } from "../src/jobs/safety.ts";
import { harness, signUp } from "./helpers.ts";

let h: Awaited<ReturnType<typeof harness>>;
beforeAll(async () => void (h = await harness()));
afterAll(() => h.app.close());

type Who = Awaited<ReturnType<typeof signUp>>;
const JOB = { title: "Logo for a bakery", category: "Design", description: "A simple mark.", budgetUsdc: 80, deliveryDays: 5 };
const BID = { message: "I draw bakeries.", priceUsdc: 75, deliveryDays: 4 };
const bytes = async (who: Who) => (await who.call("GET", "/api/bytes")).body;
const balance = async (who: Who) => (await bytes(who)).balance as number;
const post = async (who: Who, change = {}) => (await who.call("POST", "/api/jobs", { ...JOB, ...change })).body.job;
const apply = (who: Who, id: string) => who.call("POST", `/api/jobs/${id}/proposals`, BID);
const pair = async () => [await signUp(h.app, "client"), await signUp(h.app, "freelancer")] as const;

test("everyone gets 10 free Bytes a month, once", async () => {
  const [client] = await pair();
  expect(await Promise.all([balance(client), balance(client), balance(client)])).toEqual([10, 10, 10]);
  expect((await client.call("GET", "/api/wallet/me")).body.bytes).toBe(10);
  expect((await bytes(client)).history).toHaveLength(1);
});

test("posting and applying cost Bytes, and bigger budgets cost more", async () => {
  const [client, ann] = await pair();
  const [small, big] = [await post(client), await post(client, { budgetUsdc: 1500 })];
  expect([small.applyCost, big.applyCost]).toEqual([2, 6]);
  expect(await balance(client)).toBe(0);
  expect((await client.call("POST", "/api/jobs", JOB)).body.code).toBe("NotEnoughBytes");
  expect((await apply(ann, big.id)).status).toBe(201);
  expect(await balance(ann)).toBe(4);
});

test("clicking twice at once can never overspend", async () => {
  const [client, ann] = await pair();
  const [client2] = await pair();
  const jobs = [await post(client, { budgetUsdc: 5000 }), await post(client2, { budgetUsdc: 5000 })];
  const results = await Promise.all(jobs.map((j) => apply(ann, j.id)));
  expect(results.map((r) => r.status).sort()).toEqual([201, 409]);
  expect(await balance(ann)).toBe(2);
  const mine = (await ann.call("GET", "/api/jobs/mine")).body.applied;
  expect(mine).toHaveLength(1);
});

test("closing without hiring returns every application, once. Withdrawing alone does not", async () => {
  const [client, ann] = await pair();
  const job = await post(client);
  await apply(ann, job.id);
  await ann.call("DELETE", `/api/jobs/${job.id}/proposals/mine`);
  expect(await balance(ann)).toBe(8);
  for (const status of ["closed", "open", "closed"]) await client.call("PATCH", `/api/jobs/${job.id}`, { status });
  expect(await balance(ann)).toBe(10);
  // Opening it again was a second posting, and nothing is left for a third.
  expect(await balance(client)).toBe(0);
  const reopen = await client.call("PATCH", `/api/jobs/${job.id}`, { status: "open" });
  expect(reopen.body.code).toBe("NotEnoughBytes");
  expect((await client.call("GET", `/api/jobs/${job.id}`)).body.job.status).toBe("closed");
});

test("hiring returns the client's deposit, not the winning application", async () => {
  const [client, ann] = await pair();
  const job = await post(client);
  const { proposal } = (await apply(ann, job.id)).body;
  await client.call("POST", `/api/proposals/${proposal.id}/hire`);
  expect([await balance(client), await balance(ann)]).toEqual([10, 8]);
  expect((await client.call("GET", `/api/jobs/${job.id}`)).body.client).toMatchObject({ jobsPosted: 1, hires: 1 });
});

test("a job whose client goes silent closes itself and returns the Bytes", async () => {
  const [client, ann] = await pair();
  const [late, fresh] = [await post(client), await post(client)];
  await apply(ann, late.id);
  await h.ctx.db.query("UPDATE jobs SET expires_at = now() - interval '1 minute' WHERE id = $1", [late.id]);
  await closeSilentJobs(h.ctx);
  const statusOf = async (id: string) => (await ann.call("GET", `/api/jobs/${id}`)).body.job.status;
  expect([await statusOf(late.id), await statusOf(fresh.id)]).toEqual(["closed", "open"]);
  expect(await balance(ann)).toBe(10);
});

test("only the team removes a reported job: applicants are repaid, the poster is not", async () => {
  const [client, ann] = await pair();
  const judge = await signUp(h.app, "client");
  await h.ctx.db.query("UPDATE users SET role = 'arbiter' WHERE id = $1", [judge.user.id]);
  const job = await post(client);
  await apply(ann, job.id);
  const report = (who: Who) => who.call("POST", `/api/jobs/${job.id}/report`, { reason: "fee", note: "Asked for money first" });
  expect((await report(client)).status).toBe(400);
  expect((await report(ann)).status).toBe(200);
  expect((await report(ann)).status).toBe(409);
  expect((await ann.call("GET", `/api/jobs/${job.id}`)).body.job.status).toBe("open");
  expect((await ann.call("GET", "/api/reports")).status).toBe(403);
  expect((await ann.call("POST", `/api/reports/${job.id}`, { verdict: "remove" })).status).toBe(403);
  expect((await judge.call("GET", "/api/reports")).body.jobs[0]).toMatchObject({ id: job.id, reports: [{ reason: "fee" }] });
  expect((await judge.call("POST", `/api/reports/${job.id}`, { verdict: "remove" })).status).toBe(200);
  expect([await balance(client), await balance(ann)]).toEqual([5, 10]);
  expect((await client.call("PATCH", `/api/jobs/${job.id}`, { status: "open" })).status).toBe(409);
  expect((await judge.call("GET", "/api/reports")).body.jobs).toEqual([]);
});

test("bought Bytes arrive only after the payment succeeds, and only once", async () => {
  const [client] = await pair();
  const address = (await client.call("GET", "/api/wallet/me")).body.managedPublicKey;
  expect((await client.call("POST", "/api/bytes/buy/prepare", { bytes: 11 })).status).toBe(400);
  expect((await client.call("POST", "/api/bytes/buy/prepare", { bytes: 20 })).body.code).toBe("InsufficientBalance");
  h.stellar.accounts.get(address)!.usdc = 5;

  const seen: any[] = [];
  const outcomes: any[] = [{ status: "pending" }, { status: "success", closedAt: 1, value: null }];
  const hash = "cd".repeat(32);
  Object.assign(h.ctx.escrow, {
    prepare: async (_: string, call: any) => (seen.push(call), { xdr: "x", hash }),
    outcome: async () => outcomes.shift(),
  });
  expect((await client.call("POST", "/api/bytes/buy/prepare", { bytes: 20 })).status).toBe(200);
  const treasury = Keypair.fromSecret(h.ctx.config.TESTNET_TREASURY_SECRET).publicKey();
  expect(seen).toEqual([{ fn: "transfer", from: address, to: treasury, amount: 30_000_000n }]);
  expect(await balance(client)).toBe(10);
  await expect(settleTx(h.ctx, hash, 1)).rejects.toThrow();
  expect(await balance(client)).toBe(10);
  await Promise.all([settleTx(h.ctx, hash, 1), settleTx(h.ctx, hash, 1)]);
  expect(await balance(client)).toBe(30);
  expect((await bytes(client)).history[0]).toMatchObject({ kind: "bought", amount: 20, txHash: hash });
});

test("the 20 examples are marked, free to try, listed last and added once", async () => {
  await ensureSampleJobs(h.ctx);
  await ensureSampleJobs(h.ctx);
  const [client, ann] = await pair();
  const real = await post(client, { budgetUsdc: 1 });
  const { jobs } = (await h.app.inject({ url: "/api/jobs?sort=budget" })).json();
  const samples = jobs.filter((j: any) => j.sample);
  expect(samples).toHaveLength(20);
  expect(new Set(SAMPLES.map((s) => s[1])).size).toBe(10);
  expect(jobs.findIndex((j: any) => j.sample)).toBeGreaterThan(jobs.findIndex((j: any) => j.id === real.id));
  expect((await apply(ann, samples[0].id)).status).toBe(201);
  expect(await balance(ann)).toBe(10);
  expect((await bytes(ann)).history.map((e: any) => e.kind)).toEqual(["returned", "apply", "monthly"]);
  for (const s of SAMPLES) assertSafe(s[2], s[5]);

  await ensureSampleJobs({ ...h.ctx, config: { ...h.ctx.config, SAMPLE_JOBS: "off" } });
  expect((await h.app.inject({ url: "/api/jobs" })).json().jobs.filter((j: any) => j.sample)).toEqual([]);
});

test("a client's money is checked on the network, not taken on their word", async () => {
  const [client, ann] = await pair();
  const job = await post(client);
  const ready = async () => (await ann.call("GET", `/api/jobs/${job.id}/funds`)).body.ready;
  expect(await ready()).toBe(false);
  h.stellar.accounts.get((await client.call("GET", "/api/wallet/me")).body.managedPublicKey)!.usdc = 80;
  expect(await ready()).toBe(true);
});

test.each([
  "Contact me on Telegram for details", "message us via Whats App", "My WhatsApp number is below", "Write to jobs@example.com", "Join t.me/fastjobs",
  "Call +1 415 555 0100 today", "A small registration fee applies", "Pay a refundable deposit first", "Buy a gift card and send the code",
  "Please share your seed phrase to be paid", "Contact me on Tele\u200bgram", "Ｃontact me on ＴＥＬＥＧＲＡＭ",
])("refuses the scam move: %s", (text) => expect(() => assertSafe(text)).toThrow());

test.each([
  "Build a Telegram bot that answers customers", "Plan a WhatsApp campaign for our store", "Write about private keys for beginners",
  "Design a gift card for a spa", "Call the API 3 times and add 2024-2025 data", "Our Discord server needs a moderator", "Budget is 1 200 000 users and 40 pages",
])("allows honest work: %s", (text) => expect(() => assertSafe(text)).not.toThrow());
