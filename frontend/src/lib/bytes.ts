import { http } from "@/lib/http";

export type ByteEntry = {
  id: string;
  amount: number;
  kind: "monthly" | "bought" | "apply" | "post" | "returned";
  jobId: string | null;
  jobTitle: string | null;
  txHash: string | null;
  createdAt: string;
};
export type BytePack = { bytes: number; priceUsdc: string };
export type BytesInfo = {
  balance: number;
  monthlyFree: number;
  postCost: number;
  applyPrices: { upTo: number | null; bytes: number }[];
  packs: BytePack[];
  history: ByteEntry[];
};

export const getBytes = () => http<BytesInfo>("/api/bytes");

export function describeEntry(e: ByteEntry): string {
  const job = e.jobTitle ? `: ${e.jobTitle}` : "";
  switch (e.kind) {
    case "monthly": return "Free for this month";
    case "bought": return "Bought with USDC";
    case "apply": return `Applied${job}`;
    case "post": return `Posted${job}`;
    case "returned": return `Returned${job}`;
  }
}
