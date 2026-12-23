const TONE: Record<string, string> = {
  Draft: "muted",
  Funded: "clay",
  Pending: "muted",
  Submitted: "fuse",
  Disputed: "breach",
  Released: "ledger",
  Refunded: "muted",
};

export default function StatusChip({ status }: { status: string }) {
  return <span className={`chip chip-${TONE[status] ?? "muted"}`}>{status}</span>;
}