"use client";

import { useEffect, useRef, useState } from "react";
import ErrorList from "@/components/agreement/ErrorList";
import Money from "@/components/Money";
import MilestoneFields from "@/components/agreement/MilestoneFields";
import { buildMilestones, formatAmount, sendOffer, sumAmounts, type MilestoneForm } from "@/lib/escrow";
import { errorMessage } from "@/lib/http";

type Props = { conversationId: string; start: MilestoneForm; address: string; onSent: () => void; onCancel: () => void };

export default function OfferForm({ conversationId, start, address, onSent, onCancel }: Props) {
  const [forms, setForms] = useState<MilestoneForm[]>([start]);
  const [tried, setTried] = useState(false);
  const [failure, setFailure] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const total = sumAmounts(forms);
  // Once a send was tried, the list shrinks as each field is fixed.
  const errors = tried ? buildMilestones(forms).errors : [];
  const top = useRef<HTMLHeadingElement>(null);
  // Braces matter: some browsers return a promise here, which React would treat as a cleanup.
  useEffect(() => {
    top.current?.scrollIntoView({ block: "center" });
  }, []);

  async function handleSend(e: React.FormEvent) {
    e.preventDefault();
    const built = buildMilestones(forms);
    setTried(true);
    setFailure(null);
    if (built.errors.length > 0) return;
    setBusy(true);
    try {
      await sendOffer(conversationId, built.milestones, address);
      onSent();
    } catch (err) {
      setFailure(errorMessage(err, "The offer was not sent."));
      setBusy(false);
    }
  }

  return (
    <form onSubmit={handleSend}>
      <h2 ref={top} className="section-title">New offer</h2>
      <MilestoneFields milestones={forms} onChange={setForms} />
      <div className="card">
        <div className="card-title">
          <h3>Total</h3>
          <Money amount={total !== null ? formatAmount(total) : "0"} className="text-xl" />
        </div>
        <p className="hash">Terms cannot change after sending. To renegotiate, withdraw this offer and send a new one.</p>
        <ErrorList errors={errors} />
        {failure && <p role="alert" className="alert">{failure}</p>}
        <div className="actions">
          <button type="submit" disabled={busy}>
            {busy ? "Sending…" : "Send offer"}
          </button>
          <button type="button" className="ghost" disabled={busy} onClick={onCancel}>
            Close
          </button>
        </div>
      </div>
    </form>
  );
}
