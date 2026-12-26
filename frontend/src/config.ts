// One place for every setting. Restart `npm run dev` after changing .env.local.

// Empty means "same site": next.config.ts forwards /api to the backend.
export const API_BASE = process.env.NEXT_PUBLIC_API_URL ?? "";

export const NETWORK_PASSPHRASE = "Test SDF Network ; September 2015";
export const SOROBAN_RPC_URL = "https://soroban-testnet.stellar.org";
export const EXPLORER_URL = "https://stellar.expert/explorer/testnet";
// Passkey wallets are contracts (C...), which the explorer lists separately.
export const explorerAddress = (a: string) => `${EXPLORER_URL}/${a.startsWith("C") ? "contract" : "account"}/${a}`;
export const EXPLORER_TX_URL = `${EXPLORER_URL}/tx/`;

// Stellar tokens use 7 decimal places (1 USDC = 10,000,000 base units).
export const TOKEN_DECIMALS = 7;
