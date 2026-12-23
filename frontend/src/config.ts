// One place for every setting. Restart `npm run dev` after changing .env.local.
export const API_URL = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:4000";

export const NETWORK_PASSPHRASE = "Test SDF Network ; September 2015";
export const EXPLORER_TX_URL = "https://stellar.expert/explorer/testnet/tx/";

// Stellar tokens use 7 decimal places (1 USDC = 10,000,000 base units).
export const TOKEN_DECIMALS = 7;
