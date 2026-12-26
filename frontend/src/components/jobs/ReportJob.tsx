"use client";

import Link from "next/link";
import { useState } from "react";
import { errorMessage } from "@/lib/http";
import { jobs, REASONS, type ReportReason } from "@/lib/jobs";
import { signInHref } from "@/lib/nav";

// The three warning signs, next to the way to report them.
export default function ReportJob({ jobId, signedIn }: { jobId: string; signedIn: boolean }) {
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState<ReportReason | "">("");
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!reason) return;
    setBusy(true);
    setError(null);
    try {
      await jobs.report(jobId, reason, note.trim());
      setDone(true);
    } catch (err) {
      setError(errorMessage(err, "The report was not sent."));
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="notice mt-6">
      <h2 className="text-base">Stay safe</h2>
      <p className="mt-1">Never pay to get a job, never share a seed phrase, and keep the chat and the money on Provabyte.</p>
      {done ? (
        <p role="status" className="font-semibold">Thank you. A person on our team will look at this job.</p>
      ) : !open ? (
        signedIn ? (
          <button type="button" className="ghost" onClick={() => setOpen(true)}>Report this job</button>
        ) : (
          <Link href={signInHref(`/jobs/${jobId}`)} className="btn ghost">Sign in to report</Link>
        )
      ) : (
        <form onSubmit={handleSubmit}>
          <label>
            What is wrong
            <select required autoFocus value={reason} onChange={(e) => setReason(e.target.value as ReportReason)}>
              <option value="" disabled>Choose one</option>
              {Object.entries(REASONS).map(([key, text]) => <option key={key} value={key}>{text}</option>)}
            </select>
          </label>
          <label>
            Anything else (optional)
            <textarea rows={2} maxLength={500} value={note} onChange={(e) => setNote(e.target.value)} />
          </label>
          {error && <p role="alert" className="alert">{error}</p>}
          <div className="actions">
            <button type="submit" disabled={busy}>{busy ? "Sending…" : "Send report"}</button>
            <button type="button" className="ghost" disabled={busy} onClick={() => setOpen(false)}>Cancel</button>
          </div>
        </form>
      )}
    </section>
  );
}
