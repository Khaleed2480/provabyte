import { afterAll, beforeAll, expect, test } from "vitest";
import { harness, signUp } from "./helpers.ts";

let h: Awaited<ReturnType<typeof harness>>;
let people: Awaited<ReturnType<typeof signUp>>[];
beforeAll(async () => {
  h = await harness();
  people = [await signUp(h.app, "client"), await signUp(h.app, "freelancer"), await signUp(h.app, "freelancer")];
});
afterAll(() => h.app.close());

const JOB = { title: "Logo for a bakery", category: "Design", description: "A simple mark.", budgetUsdc: 80, deliveryDays: 5 };
const BID = { message: "I draw bakeries.", priceUsdc: 75, deliveryDays: 4 };
async function scene() {
  const [client, ann, ben] = people as [(typeof people)[0], (typeof people)[0], (typeof people)[0]];
  const { job } = (await client.call("POST", "/api/jobs", JOB)).body;
  const apply = async (who: typeof ann) => (await who.call("POST", `/api/jobs/${job.id}/proposals`, BID)).body.proposal;
  return { client, ann, ben, job, apply };
}

test("post, find, apply, hire, and land in a chat with the agreed price", async () => {
  const { client, ann, job, apply } = await scene();
  const found = (await h.app.inject({ url: "/api/jobs?q=bakery" })).json().jobs;
  expect(found.map((j: any) => j.id)).toContain(job.id);
  const proposal = await apply(ann);
  expect((await client.call("GET", "/api/notifications")).body.waitingProposals).toBe(1);

  const { conversationId } = (await client.call("POST", `/api/proposals/${proposal.id}/hire`)).body;
  const { conversation } = (await ann.call("GET", `/api/conversations/${conversationId}`)).body;
  expect(conversation).toMatchObject({ job: { id: job.id }, hired: { priceUsdc: 75, deliveryDays: 4 }, myRole: "freelancer" });
  const { messages } = (await ann.call("GET", `/api/conversations/${conversationId}/messages`)).body;
  expect(messages.at(-1)).toMatchObject({ event: "hired", body: 'Hired for "Logo for a bakery": 75 USDC, 4 days' });
  expect((await h.app.inject({ url: `/api/jobs/${job.id}` })).json().job.status).toBe("filled");
});

test("only one person can be hired, even when both are clicked at once", async () => {
  const { client, ann, ben, apply } = await scene();
  const [a, b] = [await apply(ann), await apply(ben)];
  const results = await Promise.all([a, b].map((p) => client.call("POST", `/api/proposals/${p.id}/hire`)));
  expect(results.map((r) => r.status).sort()).toEqual([200, 409]);
});

test("applications are private to the client and their author", async () => {
  const { client, ann, ben, job, apply } = await scene();
  const proposal = await apply(ann);
  const view = async (who: typeof ann) => (await who.call("GET", `/api/jobs/${job.id}`)).body;
  expect((await view(client)).proposals).toHaveLength(1);
  expect((await view(ann)).myProposal.id).toBe(proposal.id);
  expect(await view(ben)).toMatchObject({ proposals: [], myProposal: null });
  expect((await h.app.inject({ url: `/api/jobs/${job.id}` })).json().proposals).toEqual([]);
  expect((await ben.call("POST", `/api/proposals/${proposal.id}/hire`)).status).toBe(404);
  expect((await ann.call("POST", `/api/proposals/${proposal.id}/chat`)).status).toBe(404);
});

test("no double, self or late applications; withdrawing allows a new one", async () => {
  const { client, ann, ben, job, apply } = await scene();
  await apply(ann);
  const again = () => ann.call("POST", `/api/jobs/${job.id}/proposals`, BID);
  expect((await again()).status).toBe(409);
  expect((await client.call("POST", `/api/jobs/${job.id}/proposals`, BID)).status).toBe(400);
  expect((await ann.call("DELETE", `/api/jobs/${job.id}/proposals/mine`)).status).toBe(200);
  expect((await again()).status).toBe(201);
  expect((await ben.call("PATCH", `/api/jobs/${job.id}`, { status: "closed" })).status).toBe(403);
  await client.call("PATCH", `/api/jobs/${job.id}`, { status: "closed" });
  expect((await ben.call("POST", `/api/jobs/${job.id}/proposals`, BID)).status).toBe(409);
});
