"use client";

import FuseTimer from "@/components/FuseTimer";
import Money from "@/components/Money";
import Stamp from "@/components/print/Stamp";
import StatusChip from "@/components/StatusChip";
import DeliveryForm from "@/components/agreement/DeliveryForm";
import DisputePanel from "@/components/agreement/DisputePanel";
import { useNow } from "@/lib/time";
import type { ActionExtra, ActionName, Agreement, Milestone } from "@/types";

type Props = {
  agreement: Agreement;
  wallet: string | null;
  busy: boolean;
  onAction: (action: ActionName, extra?: ActionExtra) => void;
};

function Outcome({ milestone: m }: { milestone: Milestone }) {
  if (m.status === "Released") {
    const full = m.paid === m.amount;
    return (
      <div className="flex flex-wrap items-center gap-x-5 gap-y-3">
        <Stamp>{full ? "Paid" : "Split"}</Stamp>
        <p className="m-0">
          Freelancer received <b className="mono">{m.paid}</b> of {m.amount} USDC.{!full && " The rest went back to the client."}
        </p>
      </div>
    );
  }
  if (m.status === "Refunded") return <p>Returned to the client in full.</p>;
  return null;
}

export default function MilestoneBoard({ agreement, wallet, busy, onAction }: Props) {
  const now = useNow();
  const isClient = wallet === agreement.client;
  const isFreelancer = wallet === agreement.freelancer;
  const funded = agreement.status === "Funded";

  return (
    <section>
      {agreement.status === "Draft" && (
        <div className="card explain">
          {isClient ? (
            <>
              <p>
                <strong>Your move.</strong> Deposit the full amount so the freelancer can start. The money is locked in the
                contract; neither side can take it early.
              </p>
              <div className="actions">
                <button disabled={busy} onClick={() => onAction("fund")}>
                  Accept and fund {agreement.total} USDC
                </button>
                <button className="ghost" disabled={busy} onClick={() => onAction("cancel")}>
                  Decline
                </button>
              </div>
            </>
          ) : (
            <>
              <p>Waiting for the client to fund this agreement.</p>
              {isFreelancer && (
                <button className="ghost" disabled={busy} onClick={() => onAction("cancel")}>
                  Withdraw this offer
                </button>
              )}
            </>
          )}
        </div>
      )}
      {agreement.status === "Cancelled" && <p className="empty">This offer was cancelled before any money moved.</p>}

      <h2 className={`section-title ${funded ? "mt-0" : ""}`}>Milestones</h2>

      {agreement.milestones.map((m) => {
        const at = { milestoneIndex: m.index };
        const reviewEnds = m.submittedAt !== null ? m.submittedAt + m.reviewWindow : 0;
        const inReview = funded && m.status === "Submitted" && now < reviewEnds;

        return (
          <article key={m.index} className="card">
            <div className="card-title">
              <h3>
                {m.index + 1}. {m.title}
              </h3>
              <StatusChip status={m.status} />
            </div>
            {m.description && <p>{m.description}</p>}
            <p className="text-xl"><Money amount={m.amount} /></p>
            <Outcome milestone={m} />

            {funded && m.status === "Pending" && <FuseTimer label="Delivery deadline" target={m.deliveryDeadline} />}
            {m.status === "Submitted" && <FuseTimer label="Review ends" target={reviewEnds} />}

            {m.delivery && (m.delivery.link || m.delivery.note) && (
              <div className="notice">
                {m.delivery.note && <p>{m.delivery.note}</p>}
                {m.delivery.link && (
                  <a href={m.delivery.link} target="_blank" rel="noreferrer nofollow">
                    Open the delivery
                  </a>
                )}
              </div>
            )}
            {m.deliverableHash && (
              <details>
                <summary>File fingerprint</summary>
                <p className="hash mono mt-2">{m.deliverableHash}</p>
              </details>
            )}

            {funded && m.status === "Pending" && isFreelancer && now < m.deliveryDeadline && (
              <DeliveryForm busy={busy} onSubmit={(extra) => onAction("submit", { ...at, ...extra })} />
            )}
            <div className="actions empty:hidden">
            {funded && m.status === "Pending" && isClient && now >= m.deliveryDeadline && (
              <button disabled={busy} onClick={() => onAction("refund", at)}>
                Refund this milestone
              </button>
            )}
            {funded && m.status === "Submitted" && isClient && (
              <button disabled={busy} onClick={() => onAction("approve", at)}>
                Approve and release
              </button>
            )}
            {inReview && (isClient || isFreelancer) && (
              <button className="danger" disabled={busy} onClick={() => onAction("dispute", at)}>
                Dispute
              </button>
            )}
            {funded && m.status === "Submitted" && isFreelancer && !inReview && (
              <button disabled={busy} onClick={() => onAction("claim-silence", at)}>
                Claim payment
              </button>
            )}
            </div>
            {funded && m.status === "Disputed" && (
              <DisputePanel agreement={agreement} milestone={m} wallet={wallet} now={now} busy={busy} onAction={onAction} />
            )}
          </article>
        );
      })}
    </section>
  );
}
