import { expect, test } from "vitest";
import { harness, signUp } from "./helpers.ts";

const listing = {
  title: "Responsive website",
  category: "Development",
  description: "Modern landing pages",
  startingPriceUsdc: 50,
  deliveryDays: 5,
  sampleLinks: ["https://example.com/work"],
};

test("listing rules: roles, validation, ownership, pausing", async () => {
  const { app } = await harness();
  const owner = await signUp(app, "freelancer");
  const other = await signUp(app, "freelancer");
  const client = await signUp(app, "client");
  expect((await client.call("POST", "/api/listings", listing)).status).toBe(403);
  for (const bad of [
    { title: "" }, { title: "x".repeat(121) }, { startingPriceUsdc: 0 }, { deliveryDays: 0 },
    { sampleLinks: ["javascript:alert(1)"] }, { description: " " },
  ]) {
    expect((await owner.call("POST", "/api/listings", { ...listing, ...bad })).status, JSON.stringify(bad)).toBe(400);
  }
  const made = await owner.call("POST", "/api/listings", listing);
  expect(made.status).toBe(201);
  const url = `/api/listings/${made.body.listing.id}`;
  expect(made.body.listing).toMatchObject({ freelancerId: owner.user.id, startingPriceUsdc: 50, status: "active" });

  expect((await other.call("PATCH", url, { title: "stolen" })).status).toBe(403);
  expect((await other.call("DELETE", url)).status).toBe(403);
  expect((await owner.call("PATCH", url, { status: "paused" })).body.listing.status).toBe("paused");
  expect((await app.inject({ url })).statusCode).toBe(404);
  expect((await other.call("GET", url)).status).toBe(404);
  expect((await owner.call("GET", url)).status).toBe(200);
  expect((await app.inject({ url: "/api/listings" })).json().listings).toEqual([]);
  const profile = `/api/freelancers/${owner.user.id}`;
  expect((await other.call("GET", profile)).body.profile.listings).toHaveLength(0);
  expect((await owner.call("GET", profile)).body.profile.listings).toHaveLength(1);

  expect((await owner.call("DELETE", url)).status).toBe(200);
  expect((await owner.call("GET", "/api/listings/mine")).body.listings).toEqual([]);
});

test("search, filters and all four sorts", async () => {
  const { app } = await harness();
  const f = await signUp(app, "freelancer");
  await f.call("POST", "/api/listings", { ...listing, title: "Logo design", category: "Design", startingPriceUsdc: 20, deliveryDays: 9 });
  await f.call("POST", "/api/listings", { ...listing, title: "Smart contract audit", startingPriceUsdc: 500, deliveryDays: 2 });
  await f.call("POST", "/api/listings", { ...listing, title: "Website build", startingPriceUsdc: 80, deliveryDays: 4 });
  const titles = async (qs: string) =>
    (await app.inject({ url: `/api/listings?${qs}` })).json().listings.map((l: any) => l.title.split(" ")[0]);
  expect(await titles("q=logo")).toEqual(["Logo"]);
  expect(await titles("q=audi")).toEqual(["Smart"]);
  expect(await titles("q=landing+pages&category=Design")).toEqual(["Logo"]);
  expect(await titles("q=%27%3B+DROP+TABLE+users%3B--")).toEqual([]);
  expect(await titles("maxPrice=100&maxDays=5")).toEqual(["Website"]);
  expect(await titles("sort=newest")).toEqual(["Website", "Smart", "Logo"]);
  expect(await titles("sort=price_asc")).toEqual(["Logo", "Website", "Smart"]);
  expect(await titles("sort=price_desc")).toEqual(["Smart", "Website", "Logo"]);
  expect(await titles("sort=fastest")).toEqual(["Smart", "Website", "Logo"]);
});

test("profile edits stick and hide private data", async () => {
  const { app } = await harness();
  const f = await signUp(app, "freelancer", "private@example.com");
  const body = { headline: "Dev", bio: "Hi", skills: ["React"], portfolioLinks: ["https://example.com"] };
  expect((await f.call("PATCH", "/api/freelancers/me", { ...body, portfolioLinks: ["ftp://x"] })).status).toBe(400);
  expect((await f.call("PATCH", "/api/freelancers/me", body)).body.profile).toMatchObject(body);
  const seen = await app.inject({ url: `/api/freelancers/${f.user.id}` });
  expect(seen.json().profile).toMatchObject(body);
  expect(seen.body).not.toMatch(/private@example|public_key|password/);
  const c = await signUp(app, "client");
  expect((await app.inject({ url: `/api/freelancers/${c.user.id}` })).statusCode).toBe(404);
});

test("chat: one thread per pair, unread counts, outsiders shut out", async () => {
  const { app } = await harness();
  const f = await signUp(app, "freelancer");
  const c = await signUp(app, "client");
  const spy = await signUp(app, "client");
  const { listing: l } = (await f.call("POST", "/api/listings", listing)).body;
  expect((await f.call("POST", "/api/conversations", { listingId: l.id })).status).toBe(400);
  const first = (await c.call("POST", "/api/conversations", { listingId: l.id })).body.conversationId;
  expect((await c.call("POST", "/api/conversations", { listingId: l.id })).body.conversationId).toBe(first);

  const url = `/api/conversations/${first}`;
  await c.call("POST", `${url}/messages`, { body: "Hello" });
  await c.call("POST", `${url}/messages`, { body: "Are you free?" });
  expect((await f.call("GET", "/api/notifications")).body.unreadMessages).toBe(2);
  expect((await c.call("GET", "/api/notifications")).body.unreadMessages).toBe(0);
  const { messages } = (await f.call("GET", `${url}/messages`)).body;
  expect(messages.map((m: any) => m.body)).toEqual(["Hello", "Are you free?"]);
  expect((await f.call("GET", "/api/conversations")).body.conversations[0]).toMatchObject({ unread: 0, myRole: "freelancer" });
  await f.call("POST", `${url}/messages`, { body: "Yes" });
  const fresh = await c.call("GET", `${url}/messages?after=${messages.at(-1).seq}`);
  expect(fresh.body.messages.map((m: any) => m.body)).toEqual(["Yes"]);

  for (const path of [url, `${url}/messages`]) expect((await spy.call("GET", path)).status).toBe(404);
  expect((await spy.call("POST", `${url}/messages`, { body: "x" })).status).toBe(404);
  expect((await c.call("POST", `${url}/offers/prepare`, { milestones: [] })).status).toBe(403);
  expect((await f.call("GET", "/api/disputes")).status).toBe(403);
});

test("login attempts are rate limited", async () => {
  const { app } = await harness({ rateLimits: true });
  const attempt = () =>
    app.inject({ method: "POST", url: "/api/auth/email", payload: { mode: "login", email: "a@example.com", password: "x" } });
  const codes = [];
  for (let i = 0; i < 12; i++) codes.push((await attempt()).statusCode);
  expect(codes.slice(-2)).toEqual([429, 429]);
});
