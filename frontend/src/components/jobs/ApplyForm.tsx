"use client";

import Link from "next/link";
import { useState } from "react";
import { errorMessage } from "@/lib/http";
import { jobs, type Job } from "@/lib/jobs";
import { refreshSession, useSession } from "@/lib/session";

// Starts from the client's own numbers, so agreeing takes one message.
export default function ApplyForm({ job, onSent }: { job: Job; onSent: () => Promise<void> }) {
  const { wallet } = useSession();
  const short = wallet !== null && wallet.bytes < job.applyCost;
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
      await Promise.all([onSent(), refreshSession()]);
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
      <p className="small mt-5">
        {job.sample
          ? `This is an example, so nobody will answer it. Try it: the ${job.applyCost} Bytes come straight back.`
          : `Costs ${job.applyCost} Bytes. You get them back if the client goes silent or closes the job without hiring.`}
      </p>
      {short ? (
        <div className="notice">
          <p>You have {wallet.bytes} Bytes, and this takes {job.applyCost}.</p>
          <Link href="/bytes" className="btn">Get more Bytes</Link>
        </div>
      ) : (
        <button type="submit" disabled={busy}>
          {busy ? "Sending…" : `Send for ${job.applyCost} Bytes`}
        </button>
      )}
    </form>
  );
}
