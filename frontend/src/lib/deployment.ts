import published from "@/data/deployment.json";

// Our own contracts, unless `npm run demo` made a private copy. The proof pages always show the published ones.
const own = process.env.NEXT_PUBLIC_ESCROW;

export const deployment = own
  ? {
      escrow: own,
      usdc: { contract: process.env.NEXT_PUBLIC_USDC ?? "", treasury: process.env.NEXT_PUBLIC_TREASURY ?? "" },
    }
  : { escrow: published.escrow, usdc: { contract: published.usdc.contract, treasury: published.usdc.treasury } };
