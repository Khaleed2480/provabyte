import { Keypair } from "@stellar/stellar-sdk";
import type { FastifyInstance } from "fastify";
import { buildApp } from "../src/app.ts";
import { loadConfig } from "../src/config.ts";
import type { Ctx } from "../src/context.ts";
import { openDb } from "../src/db/index.ts";
import type { Stellar } from "../src/stellar/client.ts";
import type { EscrowApi } from "../src/stellar/escrow.ts";
import { passkeyWalletAddress } from "../src/stellar/passkey-wallet.ts";

export const ESCROW = "CAFOO3NYNWQCS3AM75PEPFEIQI2TL5WBLPMS7FW6OUMS6OFKEUOVFIM6";
export const USDC = "CDSITRIXNMFSYHYMW4AGWNLDOZSB2QQI3UZFYV7U26BWGXSB5H26PNXP";
const DEPLOYER = Keypair.random().publicKey();
export const ORIGIN = "http://localhost:3000";

export const config = loadConfig({
  WALLET_ENCRYPTION_KEY: Buffer.alloc(32, 5).toString("base64"),
  PROVABYTE_ESCROW_CONTRACT_ID: ESCROW,
  TESTNET_USDC_CONTRACT_ID: USDC,
  TESTNET_USDC_ISSUER: Keypair.random().publicKey(),
  TESTNET_TREASURY_SECRET: Keypair.random().secret(),
});

// An in-memory stand-in for the classic network, with a switch to simulate an outage.
export function fakeStellar() {
  const accounts = new Map<string, { hasTrustline: boolean; usdc: number }>();
  const calls: string[] = [];
  const net = {
    down: false,
    calls,
    accounts,
    async account(a: string) {
      const found = accounts.get(a);
      return {
        exists: Boolean(found),
        hasTrustline: found?.hasTrustline ?? false,
        balances: { xlm: found ? "10000.0000000" : "0.0000000", usdc: (found?.usdc ?? 0).toFixed(7) },
      };
    },
    async createAccount(a: string) {
      calls.push("create");
      accounts.set(a, { hasTrustline: false, usdc: 0 });
    },
    async addTrustline(secret: string) {
      calls.push("trust");
      if (net.down) throw new Error("horizon is down");
      accounts.get(Keypair.fromSecret(secret).publicKey())!.hasTrustline = true;
    },
    passkeyAddress: (credentialId: string) => passkeyWalletAddress(credentialId, DEPLOYER),
    async deployPasskeyWallet(credentialId: string) {
      calls.push("deploy");
      if (net.down) throw new Error("rpc is down");
      accounts.set(passkeyWalletAddress(credentialId, DEPLOYER), { hasTrustline: true, usdc: 0 });
    },
    async sendTestUsdc(to: string, amount: number) {
      calls.push("send");
      accounts.get(to)!.usdc += amount;
      return "ab".repeat(32);
    },
  };
  return net satisfies Stellar & Record<string, unknown>;
}

export async function harness(options: { rateLimits?: boolean } = {}) {
  const stellar = fakeStellar();
  const escrow = { owed: async () => 0n, count: async () => 0, get: async () => [] } as unknown as EscrowApi;
  const ctx: Ctx = { config, db: await openDb(undefined, true), stellar, escrow };
  const app = await buildApp(ctx, { rateLimits: options.rateLimits ?? false });
  return { ctx, app, stellar };
}

let n = 0;
export async function signUp(app: FastifyInstance, role: "client" | "freelancer", email = `u${++n}@example.com`) {
  // Limits count per address, so everyone gets their own.
  const remoteAddress = `10.0.${n >> 8}.${n & 255}`;
  const res = await app.inject({
    method: "POST",
    remoteAddress,
    url: "/api/auth/email",
    payload: { mode: "register", email, password: "correct horse", displayName: `${role} ${n}`, role },
  });
  if (res.statusCode !== 201) throw new Error(res.body);
  const cookie = `${res.cookies[0]!.name}=${res.cookies[0]!.value}`;
  const call = async (method: "GET" | "POST" | "PATCH" | "DELETE", url: string, payload?: object) => {
    const r = await app.inject({ method, url, payload, remoteAddress, headers: { cookie } });
    return { status: r.statusCode, body: r.json(), raw: r.body };
  };
  return { user: res.json().user, cookie, call, raw: res };
}
