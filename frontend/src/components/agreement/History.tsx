import TxLink from "@/components/agreement/TxLink";
import { formatDate } from "@/lib/time";
import type { TxRecord } from "@/types";

const LABEL: Record<string, string> = {
  create: "Offer created",
  fund: "Escrow funded",
  cancel: "Offer cancelled",
  submit: "Work delivered",
  approve: "Approved and paid",
  "claim-silence": "Claimed after silence",
  refund: "Refunded after missed deadline",
  dispute: "Dispute opened",
  "agree-split": "Split proposed or accepted",
  resolve: "Arbiter decided",
  "expire-dispute": "Split evenly, arbiter silent",
};

export default function History({ transactions }: { transactions: TxRecord[] }) {
  if (transactions.length === 0) return null;
  return (
    <section className="mt-10">
      <h2 className="section-title">Every step, on chain</h2>
      <ol className="ledger">
        {transactions.map((t) => (
          <li key={t.hash}>
            <span>
              <b>{LABEL[t.action] ?? t.action}</b>
              {t.milestoneIndex !== null && <span className="hash"> milestone {t.milestoneIndex + 1}</span>}
              <br />
              <span className="hash">{formatDate(t.at)}</span>
            </span>
            <TxLink hash={t.hash} />
          </li>
        ))}
      </ol>
    </section>
  );
}
