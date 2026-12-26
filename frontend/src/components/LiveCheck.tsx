"use client";

import { useState } from "react";
import StatusChip from "@/components/StatusChip";
import { readAgreement, type OnChainMilestone } from "@/lib/chain";
import { errorMessage } from "@/lib/http";

type Props = { escrow: string; agreementId: number; reader: string };

export default function LiveCheck({ escrow, agreementId, reader }: Props) {
  const [rows, setRows] = useState<OnChainMilestone[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function check() {
    setBusy(true);
    setError(null);
    try {
      setRows(await readAgreement(escrow, agreementId, reader));
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="card explain">
      <h2 className="mb-1 text-lg">Check agreement #{agreementId} yourself</h2>
      <p>Your browser asks Stellar directly. No wallet, no account, and our server is not involved.</p>
      <button type="button" onClick={check} disabled={busy}>
        {busy ? "Asking Stellar…" : "Read the contract now"}
      </button>
      {error && <p role="alert" className="alert">{error}</p>}
      {rows && (
        <ol className="ledger" aria-live="polite">
          {rows.map((m, i) => (
            <li key={i}>
              <span>
                <b>Milestone {i + 1}</b> <StatusChip status={m.status} />
              </span>
              <span className="mono">
                {m.paid} of {m.amount} USDC paid out
              </span>
            </li>
          ))}
        </ol>
      )}
    </div>
  );
}
