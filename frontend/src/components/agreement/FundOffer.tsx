"use client";

import { useState } from "react";
import { offerRisks, useOurArbiter } from "@/lib/offer";
import { formatDuration } from "@/lib/time";
import type { Agreement } from "@/types";

type Props = { agreement: Agreement; busy: boolean; label: string; onFund: () => void; onDecline: () => void };

// The last step before money is locked. Unusual terms are spelled out here, not in the small print.
export default function FundOffer({ agreement, busy, label, onFund, onDecline }: Props) {
  const ours = useOurArbiter();
  const [accepted, setAccepted] = useState(false);
  const risks = ours === undefined ? null : offerRisks(agreement, ours);
  const blocked = !risks || (risks.unknownArbiter && !accepted);

  return (
    <>
      {risks?.unknownArbiter && (
        <div className="alert" role="alert">
          <p>We do not know the arbiter on this offer. In a dispute, that person decides who gets the money. It could be a friend of the freelancer.</p>
          <label className="flex min-h-11 items-center gap-3">
            <input type="checkbox" className="m-0 size-5 flex-none" checked={accepted} onChange={(e) => setAccepted(e.target.checked)} />
            I chose this arbiter and trust them
          </label>
        </div>
      )}
      {risks?.shortReview && (
        <p className="notice">
          Short review: you get only {formatDuration(risks.shortestReview)} to check a delivery. After that, the freelancer can take the pay.
        </p>
      )}
      <div className="actions mb-3">
        <button type="button" disabled={busy || blocked} onClick={onFund}>{label}</button>
        <button type="button" className="ghost" disabled={busy} onClick={onDecline}>Decline</button>
      </div>
    </>
  );
}
