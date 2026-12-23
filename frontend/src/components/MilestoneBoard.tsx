"use client";

import { useState } from "react";
import FuseTimer from "@/components/FuseTimer";
import StatusChip from "@/components/StatusChip";
import { sha256Hex } from "@/lib/escrow";
import { useNow } from "@/lib/time";
import type { ActionExtra, ActionName, Agreement } from "@/types";

type Props = {
  agreement: Agreement;
  wallet: string | null;
  busy: boolean;
  onAction: (action: ActionName, extra?: ActionExtra) => void;
};

export default function MilestoneBoard({ agreement, wallet, busy, onAction }: Props) {
  const now = useNow();
  const [hashes, setHashes] = useState<Record<number, string>>({});

  const isClient = wallet === agreement.client;
  const isFreelancer = wallet === agreement.freelancer;

  async function pickFile(index: number, file: File | undefined) {
    if (!file) return;
    const hash = await sha256Hex(file);
    setHashes((h) => ({ ...h, [index]: hash }));
  }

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
              <button disabled={busy} onClick={() => onAction("fund")}>
                Fund {agreement.total} USDC
              </button>
            </>
          ) : (
            <p>Waiting for the client to fund this agreement.</p>
          )}
        </div>
      )}

      <h2 className="section-title">Milestones</h2>

      {agreement.milestones.map((m) => {
        const reviewEnds = m.submittedAt !== null ? m.submittedAt + m.reviewWindow : null;
        const funded = agreement.status === "Funded";

        return (
          <article key={m.index} className="card">
            <div className="card-title">
              <h3>
                {m.index + 1}. {m.title}
              </h3>
              <StatusChip status={m.status} />
            </div>
            <p className="amount mono">{m.amount} USDC</p>

            {m.status === "Released" && <div className="seal">Paid</div>}

            {m.status === "Pending" && <FuseTimer label="Delivery deadline" target={m.deliveryDeadline} />}
            {m.status === "Submitted" && reviewEnds !== null && <FuseTimer label="Review ends" target={reviewEnds} />}
            {m.deliverableHash && (
              <p className="hash">
                File fingerprint: <code>{m.deliverableHash}</code>
              </p>
            )}

            {funded && m.status === "Pending" && isFreelancer && now < m.deliveryDeadline && (
              <div>
                <label>
                  Choose the file you are delivering
                  <input type="file" onChange={(e) => pickFile(m.index, e.target.files?.[0])} />
                </label>
                <button
                  disabled={busy || !hashes[m.index]}
                  onClick={() => onAction("submit", { milestoneIndex: m.index, deliverableHash: hashes[m.index] })}
                >
                  Submit delivery
                </button>
              </div>
            )}

            {funded && m.status === "Pending" && isClient && now >= m.deliveryDeadline && (
              <button disabled={busy} onClick={() => onAction("refund", { milestoneIndex: m.index })}>
                Refund this milestone
              </button>
            )}

            {funded && m.status === "Submitted" && reviewEnds !== null && isClient && now < reviewEnds && (
              <div>
                <button disabled={busy} onClick={() => onAction("approve", { milestoneIndex: m.index })}>
                  Approve and release
                </button>
                <button className="danger" disabled={busy} onClick={() => onAction("dispute", { milestoneIndex: m.index })}>
                  Dispute
                </button>
              </div>
            )}

            {funded && m.status === "Submitted" && reviewEnds !== null && isFreelancer && now >= reviewEnds && (
              <button disabled={busy} onClick={() => onAction("claim-silence", { milestoneIndex: m.index })}>
                Claim payment (the review window passed)
              </button>
            )}

            {m.status === "Disputed" && <p>Frozen. Waiting for the arbiter to decide.</p>}
          </article>
        );
      })}
    </section>
  );
}