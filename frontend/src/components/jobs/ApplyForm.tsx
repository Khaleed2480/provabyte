"use client";

import { useState } from "react";
import { errorMessage } from "@/lib/http";
import { jobs, type Job } from "@/lib/jobs";

// Starts from the client's own numbers, so agreeing takes one message.
export default function ApplyForm({ job, onSent }: { job: Job; onSent: () => Promise<void> }) {
  const [message, setMessage] = useState("");
  const [price, setPrice] = useState(String(job.budgetUsdc));
  const [days, setDays] = useState(String(job.deliveryDays));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      await jobs.apply(job.id, { message: message.trim(), priceUsdc: Number(price), deliveryDays: Number(days) });
      await onSent();
    } catch (err) {
      setError(errorMessage(err, "Your application was not sent."));
      setBusy(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="card">
      <h2 className="mb-3 text-lg">Apply for this job</h2>
      <label>
        Why you
        <textarea required rows={5} maxLength={3000} value={message} onChange={(e) => setMessage(e.target.value)} placeholder="Similar work you have done, and how you would start" />
      </label>
      <div className="grid-2 mt-3.5">
        <label>
          Your price (USDC)
          <input type="number" inputMode="decimal" required min={1} step="0.01" value={price} onChange={(e) => setPrice(e.target.value)} className="mono" />
        </label>
        <label>
          Days you need
          <input type="number" inputMode="numeric" required min={1} max={365} step={1} value={days} onChange={(e) => setDays(e.target.value)} className="mono" />
        </label>
      </div>
      {error && <p role="alert" className="alert">{error}</p>}
      <button type="submit" disabled={busy} className="mt-5">
        {busy ? "Sending…" : "Send application"}
      </button>
    </form>
  );
}
