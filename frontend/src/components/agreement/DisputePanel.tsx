"use client";

import FuseTimer from "@/components/FuseTimer";
import SplitForm from "@/components/agreement/SplitForm";
import type { ActionExtra, ActionName, Agreement, Milestone } from "@/types";

type Props = {
  agreement: Agreement;
  milestone: Milestone;
  wallet: string | null;
  now: number;
  busy: boolean;
  onAction: (action: ActionName, extra: ActionExtra) => void;
};

export default function DisputePanel({ agreement, milestone: m, wallet, now, busy, onAction }: Props) {
  const arbiterEnds = (m.disputedAt ?? 0) + agreement.arbiterWindow;
  const arbiterLate = now >= arbiterEnds;
  const isParty = wallet === agreement.client || wallet === agreement.freelancer;
  const offer = m.splitOffer;
  const theirOffer = offer !== null && isParty && offer.by !== wallet ? offer : null;
  const at = { milestoneIndex: m.index };

  return (
    <div>
      <p>This payment is frozen until the arbiter decides, or both sides name the same split.</p>
      <FuseTimer label="Arbiter must decide by" target={arbiterEnds} />

      {theirOffer && (
        <div className="notice">
          <p>
            The other side proposes <b className="mono">{theirOffer.toFreelancer}</b> of {m.amount} USDC for the freelancer.
          </p>
          <button disabled={busy} onClick={() => onAction("agree-split", { ...at, toFreelancer: theirOffer.toFreelancer })}>
            Accept this split
          </button>
        </div>
      )}
      {offer && isParty && offer.by === wallet && (
        <p className="notice">
          You proposed <b className="mono">{offer.toFreelancer}</b> USDC for the freelancer. Waiting for the other side.
        </p>
      )}

      {isParty && (
        <details>
          <summary>{offer ? "Propose a different split" : "Propose a split"}</summary>
          <SplitForm
            amount={m.amount}
            label="Propose this split"
            busy={busy}
            onSubmit={(toFreelancer) => onAction("agree-split", { ...at, toFreelancer })}
          />
        </details>
      )}
      <div className="actions empty:hidden">
      {wallet === agreement.client && (
        <button className="ghost" disabled={busy} onClick={() => onAction("approve", at)}>
          Drop the dispute and pay in full
        </button>
      )}
      {isParty && arbiterLate && (
        <button disabled={busy} onClick={() => onAction("expire-dispute", at)}>
          Arbiter went silent: split evenly
        </button>
      )}
      </div>
      {wallet === agreement.arbiter && !arbiterLate && (
        <SplitForm
          amount={m.amount}
          label="Decide this split"
          busy={busy}
          onSubmit={(toFreelancer) => onAction("resolve", { ...at, toFreelancer })}
        />
      )}
    </div>
  );
}
