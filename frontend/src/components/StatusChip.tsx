import type { Agreement } from "@/types";

const TONE: Record<string, string> = {
  Draft: "muted",
  Funded: "clay",
  Complete: "ledger",
  Cancelled: "muted",
  Pending: "muted",
  Submitted: "fuse",
  Disputed: "breach",
  Released: "ledger",
  Refunded: "muted",
};

export default function StatusChip({ status }: { status: string }) {
  return <span className={`chip chip-${TONE[status] ?? "muted"}`}>{status}</span>;
}

// The contract keeps "Funded" forever, so a finished job is worked out from its milestones.
export function agreementStatus(a: Agreement): string {
  const closed = a.milestones.every((m) => m.status === "Released" || m.status === "Refunded");
  return a.status === "Funded" && closed ? "Complete" : a.status;
}
