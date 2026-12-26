"use client";

import Link from "next/link";
import { useState } from "react";
import Money from "@/components/Money";
import { errorMessage } from "@/lib/http";
import { jobs, REASONS, type ReportedJob } from "@/lib/jobs";
import { usePolling } from "@/lib/usePolling";

export default function ReportedJobs() {
  const [list, setList] = useState<ReportedJob[] | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function load() {
    try {
      setList((await jobs.reported()).jobs);
      setError(null);
    } catch (e) {
      setError(errorMessage(e));
    }
  }
  usePolling(load, 10_000);

  async function decide(id: string, verdict: "remove" | "keep") {
    setBusy(true);
    try {
      await jobs.decide(id, verdict);
      await load();
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="mt-12">
      <h2 className="section-title">Reported jobs</h2>
      <p className="lede">Removing a job gives applicants their Bytes back. The person who posted it loses theirs.</p>
      {error && <p role="alert" className="alert">{error}</p>}
      {!list && !error && <div className="skeleton" role="status" aria-label="Loading" />}
      {list?.length === 0 && <p className="empty">No job is reported.</p>}
      {list?.map((job) => (
        <article key={job.id} className="card">
          <div className="card-title">
            <h3><Link href={`/jobs/${job.id}`}>{job.title}</Link></h3>
            <Money amount={job.budgetUsdc} className="text-xl" />
          </div>
          <p className="small">Posted by {job.client}</p>
          <p className="line-clamp-4 whitespace-pre-line wrap-anywhere">{job.description}</p>
          <ul className="ledger">
            {job.reports.map((r, i) => (
              <li key={i}><span className="wrap-anywhere"><strong>{REASONS[r.reason]}</strong>{r.note && <span className="small block">{r.note}</span>}</span></li>
            ))}
          </ul>
          <div className="actions">
            <button type="button" disabled={busy} onClick={() => decide(job.id, "remove")}>Remove the job</button>
            <button type="button" className="ghost" disabled={busy} onClick={() => decide(job.id, "keep")}>Keep it</button>
          </div>
        </article>
      ))}
    </section>
  );
}
