import { Networks, StrKey } from "@stellar/stellar-sdk";
import { z } from "zod";

const optional = z.string().trim().transform((v) => v || undefined).optional();
const contractId = z.string().refine(StrKey.isValidContract, "must be a C... contract address");

const schema = z.object({
  PORT: z.coerce.number().int().default(4000),
  NODE_ENV: z.string().default("development"),
  FRONTEND_URL: z.url().default("http://localhost:3000"),
  DATABASE_URL: optional,
  WALLET_ENCRYPTION_KEY: z
    .string()
    .refine((v) => Buffer.from(v, "base64").length === 32, "must be 32 bytes, base64 encoded"),
  // Literal values: this service refuses to start against mainnet.
  STELLAR_NETWORK: z.literal("testnet").default("testnet"),
  STELLAR_NETWORK_PASSPHRASE: z.literal(Networks.TESTNET).default(Networks.TESTNET),
  STELLAR_HORIZON_URL: z.url().default("https://horizon-testnet.stellar.org"),
  STELLAR_SOROBAN_RPC_URL: z.url().default("https://soroban-testnet.stellar.org"),
  PROVABYTE_ESCROW_CONTRACT_ID: contractId,
  TESTNET_USDC_CONTRACT_ID: contractId,
  TESTNET_USDC_ISSUER: z.string().refine(StrKey.isValidEd25519PublicKey, "must be a G... address"),
  TESTNET_TREASURY_SECRET: z.string().refine(StrKey.isValidEd25519SecretSeed, "must be an S... secret"),
  ARBITER_EMAIL: optional,
  ARBITER_PASSWORD: optional,
  // Example jobs, marked as such. Turn off once there is enough real work.
  SAMPLE_JOBS: z.enum(["on", "off"]).default("on"),
  GOOGLE_CLIENT_ID: optional,
  GOOGLE_CLIENT_SECRET: optional,
  GOOGLE_CALLBACK_URL: optional,
});

export type Config = z.infer<typeof schema>;

export function loadConfig(env: Record<string, string | undefined> = process.env): Config {
  const parsed = schema.safeParse(env);
  if (!parsed.success) {
    // Names and reasons only: never print the values.
    const problems = parsed.error.issues.map((i) => `  ${i.path.join(".")}: ${i.message}`);
    throw new Error(`Bad configuration:\n${problems.join("\n")}`);
  }
  return parsed.data;
}
