"use client";

import Link from "next/link";
import { useState } from "react";
import Money from "@/components/Money";
import StatusChip, { agreementStatus } from "@/components/StatusChip";
import { api } from "@/lib/api";
import { runAction } from "@/lib/escrow";
import { ApiRequestError, errorMessage } from "@/lib/http";
import { formatDate, formatDuration } from "@/lib/time";
import { refreshSession } from "@/lib/session";
import { usePolling } from "@/lib/usePolling";
import type { ActionName, Agreement } from "@/types";

type Props = { agreementId: number; address: string | null; onChanged: () => void };

// The live state of an offer inside the chat. Funding is one click for the client.
export default function OfferCard({ agreementId, address, onChanged }: Props) {
  const [agreement, setAgreement] = useState<Agreement | null>(null);
  const [error, setError] = useState<{ text: string; needsFunds: boolean } | null>(null);
  const [busy, setBusy] = useState(false);

  const load = async () => setAgreement(await api.getAgreement(agreementId));
  usePolling(load, 10_000);

  async function act(action: ActionName) {
    if (!address || !agreement) return;
    setBusy(true);
    setError(null);
    try {
      await runAction(agreementId, action, address, {}, agreement.total);
      await load();
      onChanged();
      void refreshSession();
    } catch (e) {
      setError({ text: errorMessage(e), needsFunds: e instanceof ApiRequestError && e.code === "InsufficientBalance" });
    } finally {
      setBusy(false);
    }
  }

  if (!agreement) return <div className="card">Loading offer #{agreementId}…</div>;
  const isDraft = agreement.status === "Draft";

  return (
    <article className="card offer">
      <div className="card-title">
        <h3>Offer #{agreement.id}</h3>
        <StatusChip status={agreementStatus(agreement)} />
      </div>
      <p className="text-2xl"><Money amount={agreement.total} /></p>
      <ol className="ledger">
        {agreement.milestones.map((m) => (
          <li key={m.index}>
            <span>
              <b>{m.title}</b>
              <br />
              <span className="hash">
                Due {formatDate(m.deliveryDeadline)}, then {formatDuration(m.reviewWindow)} to review
              </span>
            </span>
            <span className="mono">{m.amount}</span>
          </li>
        ))}
      </ol>
      {isDraft && address === agreement.client && (
        <div className="actions mb-3">
          <button disabled={busy} onClick={() => act("fund")}>
            {busy ? "Working…" : "Accept and fund"}
          </button>
          <button className="ghost" disabled={busy} onClick={() => act("cancel")}>
            Decline
          </button>
        </div>
      )}
      {isDraft && address === agreement.freelancer && (
        <button className="ghost mb-3" disabled={busy} onClick={() => act("cancel")}>
          Withdraw offer
        </button>
      )}
      <p>
        <Link href={`/agreements/${agreement.id}`}>{isDraft ? "Read the full terms" : "Open deliveries and payments"}</Link>
      </p>
      {error && (
        <p role="alert" className="alert">
          {error.text} {error.needsFunds && <Link href="/wallet">Open your wallet</Link>}
        </p>
      )}
    </article>
  );
}
