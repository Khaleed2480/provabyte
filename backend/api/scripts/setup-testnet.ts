// Creates a test USDC issuer and treasury, deploys the escrow, and writes .env.
// With --escrow-only it keeps the existing asset and accounts and deploys a new escrow.
// With --demo it reuses the contract code already on testnet and leaves our published addresses alone.
import { randomBytes } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import {
  Address, Asset, BASE_FEE, Horizon, Keypair, Networks, Operation, TransactionBuilder, hash, nativeToScVal, rpc,
  type xdr,
} from "@stellar/stellar-sdk";

const ENV = new URL("../.env", import.meta.url);
const WASM = new URL("../../../contracts/target/wasm32v1-none/release/provabyte_escrow.wasm", import.meta.url);
// Lives with the website, so the judge page always shows what is really deployed.
const OUT = new URL("../../../frontend/src/data/deployment.json", import.meta.url);
const WEB_ENV = new URL("../../../frontend/.env.local", import.meta.url);
const ARBITER_WINDOW = 2 * 86_400;
const demo = process.argv.includes("--demo");

const horizon = new Horizon.Server("https://horizon-testnet.stellar.org");
const soroban = new rpc.Server("https://soroban-testnet.stellar.org");

async function friendbot(address: string) {
  const res = await fetch(`https://friendbot.stellar.org?addr=${address}`);
  if (!res.ok) throw new Error(`Friendbot refused ${address}: ${res.status}`);
}

async function classic(source: Keypair, ops: xdr.Operation[], signers: Keypair[]) {
  const account = await horizon.loadAccount(source.publicKey());
  const builder = new TransactionBuilder(account, { fee: "10000", networkPassphrase: Networks.TESTNET });
  ops.forEach((op) => builder.addOperation(op));
  const tx = builder.setTimeout(60).build();
  tx.sign(...signers);
  return (await horizon.submitTransaction(tx)).hash;
}

async function invoke(source: Keypair, op: xdr.Operation) {
  const account = await soroban.getAccount(source.publicKey());
  const built = new TransactionBuilder(account, { fee: BASE_FEE, networkPassphrase: Networks.TESTNET })
    .addOperation(op)
    .setTimeout(60)
    .build();
  const tx = await soroban.prepareTransaction(built);
  tx.sign(source);
  const sent = await soroban.sendTransaction(tx);
  if (sent.status === "ERROR") throw new Error(`Rejected: ${JSON.stringify(sent.errorResult)}`);
  const done = await soroban.pollTransaction(sent.hash, { attempts: 40 });
  if (done.status !== "SUCCESS") throw new Error(`Transaction ${sent.hash} ended as ${done.status}`);
  return { hash: sent.hash, value: done.returnValue };
}

async function newAsset() {
  if (existsSync(ENV)) throw new Error(".env already exists. Use --escrow-only, or move it away first.");
  const issuer = Keypair.random();
  const treasury = Keypair.random();
  const usdc = new Asset("USDC", issuer.publicKey());
  await Promise.all([friendbot(issuer.publicKey()), friendbot(treasury.publicKey())]);
  const issue = await classic(
    treasury,
    [
      Operation.changeTrust({ asset: usdc }),
      Operation.payment({ source: issuer.publicKey(), destination: treasury.publicKey(), asset: usdc, amount: "10000000" }),
    ],
    [treasury, issuer],
  );
  const sac = await invoke(treasury, Operation.createStellarAssetContract({ asset: usdc }));
  const token = usdc.contractId(Networks.TESTNET);

  let env = readFileSync(new URL("../.env.example", import.meta.url), "utf8");
  const values = {
    WALLET_ENCRYPTION_KEY: randomBytes(32).toString("base64"),
    TESTNET_USDC_ISSUER: issuer.publicKey(),
    TESTNET_USDC_CONTRACT_ID: token,
    TESTNET_TREASURY_SECRET: treasury.secret(),
    ARBITER_EMAIL: "arbiter@provabyte.test",
    ARBITER_PASSWORD: randomBytes(12).toString("base64url"),
  };
  for (const [key, value] of Object.entries(values)) env = setLine(env, key, value);
  // The issuer secret is kept only so more test USDC can be minted by hand.
  env += `\n# Not read by the API\nTESTNET_ISSUER_SECRET=${issuer.secret()}\n`;
  return {
    env,
    treasury,
    token,
    usdc: { contract: token, issuer: issuer.publicKey(), note: "Test asset issued by us, not Circle USDC" },
    transactions: { issue, tokenContract: sac.hash },
  };
}

function existingAsset() {
  const env = readFileSync(ENV, "utf8");
  const saved = JSON.parse(readFileSync(OUT, "utf8"));
  const secret = /^TESTNET_TREASURY_SECRET=(\S+)$/m.exec(env)?.[1];
  if (!secret) throw new Error("No treasury secret in .env. Run without --escrow-only first.");
  const { issue, tokenContract } = saved.transactions;
  return {
    env,
    treasury: Keypair.fromSecret(secret),
    token: saved.usdc.contract as string,
    usdc: saved.usdc,
    transactions: { issue, tokenContract },
  };
}

const setLine = (env: string, key: string, value: string) =>
  env.replace(new RegExp(`^${key}=.*$`, "m"), () => `${key}=${value}`);

const { env, treasury, token, usdc, transactions } = process.argv.includes("--escrow-only")
  ? existingAsset()
  : await newAsset();

// The same code we published, found on testnet by its hash. No Rust is needed for that.
const published = demo ? JSON.parse(readFileSync(OUT, "utf8")) : null;
const wasm = demo ? null : readFileSync(WASM);
const wasmHash = wasm ? hash(wasm) : Buffer.from(published.escrowWasmHash, "hex");
const uploadTx = wasm ? (await invoke(treasury, Operation.uploadContractWasm({ wasm }))).hash : published.transactions.upload;
const deploy = await invoke(
  treasury,
  Operation.createCustomContract({
    address: new Address(treasury.publicKey()),
    wasmHash,
    salt: randomBytes(32),
    constructorArgs: [new Address(token).toScVal(), nativeToScVal(ARBITER_WINDOW, { type: "u64" })],
  }),
);
const escrow = Address.fromScVal(deploy.value!).toString();
console.log("escrow", escrow);

// Written last, so a failed run leaves nothing half done.
writeFileSync(ENV, setLine(env, "PROVABYTE_ESCROW_CONTRACT_ID", escrow), { mode: 0o600 });

if (demo) {
  const lines = [`NEXT_PUBLIC_ESCROW=${escrow}`, `NEXT_PUBLIC_USDC=${token}`, `NEXT_PUBLIC_TREASURY=${treasury.publicKey()}`];
  writeFileSync(WEB_ENV, lines.join("\n") + "\n");
  console.log("wrote backend/api/.env and frontend/.env.local");
  process.exit(0);
}

mkdirSync(new URL(".", OUT), { recursive: true });
writeFileSync(
  OUT,
  JSON.stringify(
    {
      network: "testnet",
      deployedAt: new Date().toISOString(),
      escrow,
      escrowWasmHash: wasmHash.toString("hex"),
      arbiterWindowSeconds: ARBITER_WINDOW,
      usdc: { ...usdc, treasury: treasury.publicKey() },
      transactions: { ...transactions, upload: uploadTx, deploy: deploy.hash },
    },
    null,
    2,
  ) + "\n",
);
console.log("wrote .env and deployment.json");
