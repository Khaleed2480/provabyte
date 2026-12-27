import { expect, it } from "vitest";
import { harness } from "./helpers.ts";

const site = "10.9.9.9"; // everyone arrives from the website's one address

async function join(app: any, name: string) {
  const res = await app.inject({
    method: "POST",
    url: "/api/auth/email",
    remoteAddress: site,
    payload: { mode: "register", email: `${name}@example.com`, password: "correct horse", displayName: name, role: "freelancer" },
  });
  return { status: res.statusCode, cookie: `${res.cookies[0]?.name}=${res.cookies[0]?.value}` };
}

const publish = (app: any, cookie: string) =>
  app.inject({ method: "POST", url: "/api/listings", remoteAddress: site, headers: { cookie }, payload: {} });

it("counts signed in people one by one, even from one address", async () => {
  const { app } = await harness({ rateLimits: true });
  const [mina, tomas] = [await join(app, "mina"), await join(app, "tomas")];
  for (let i = 0; i < 10; i++) expect((await publish(app, mina.cookie)).statusCode).toBe(400);
  expect((await publish(app, mina.cookie)).statusCode).toBe(429);
  expect((await publish(app, tomas.cookie)).statusCode).toBe(400);
});

it("does not give a made up session its own allowance", async () => {
  const { app } = await harness({ rateLimits: true });
  const codes = [];
  for (let i = 0; i < 11; i++) codes.push((await publish(app, `provabyte_session=fake${i}`)).statusCode);
  expect(codes.at(-2)).toBe(401);
  expect(codes.at(-1)).toBe(429);
});

it("stops password guessing on one account from any address, and leaves others alone", async () => {
  const { app } = await harness({ rateLimits: true });
  await join(app, "mina");
  await join(app, "tomas");
  const login = (name: string, password: string, ip: string) =>
    app.inject({ method: "POST", url: "/api/auth/email", remoteAddress: ip, payload: { mode: "login", email: `${name}@example.com`, password } });
  for (let i = 0; i < 10; i++) expect((await login("mina", "wrong", `10.1.1.${i}`)).statusCode).toBe(401);
  expect((await login("mina", "wrong", "10.1.2.1")).statusCode).toBe(429);
  expect((await login("tomas", "correct horse", site)).statusCode).toBe(200);
});
