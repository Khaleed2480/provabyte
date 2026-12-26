"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import Money from "@/components/Money";
import { initials } from "@/components/market/ListingCard";
import { errorMessage } from "@/lib/http";
import { jobs, type Job, type Proposal } from "@/lib/jobs";
import { formatDuration } from "@/lib/time";

function Application({ proposal: p, open }: { proposal: Proposal; open: boolean }) {
  const router = useRouter();
  const [confirming, setConfirming] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function go(job: () => Promise<{ conversationId: string }>) {
    setBusy(true);
    setError(null);
    try {
      router.push(`/messages/${(await job()).conversationId}`);
    } catch (e) {
      setError(errorMessage(e, "That did not work. Try again."));
      setBusy(false);
    }
  }

  return (
    <li className="card">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <span className="flex min-w-0 items-center gap-3">
          <span className="avatar" aria-hidden="true">{initials(p.freelancer.displayName)}</span>
          <span className="min-w-0">
            <Link href={`/freelancers/${p.freelancer.id}`} className="font-bold underline">{p.freelancer.displayName}</Link>{" "}
            {p.status === "hired" && <span className="chip chip-ledger">Hired</span>}
            <span className="small block">{p.freelancer.headline || "See profile"}</span>
          </span>
        </span>
        <span className="text-right">
          <Money amount={p.priceUsdc} className="text-xl" />
          <span className="small block">in {formatDuration(p.deliveryDays * 86400)}</span>
        </span>
      </div>
      <p className="mt-4 whitespace-pre-line wrap-anywhere">{p.message}</p>
      {confirming ? (
        <div className="notice" role="group" aria-label={`Hire ${p.freelancer.displayName}?`}>
          <p>
            Hire {p.freelancer.displayName} for {p.priceUsdc} USDC? This closes the job to others. No money moves until you accept their offer in the chat.
          </p>
          <div className="actions">
            <button type="button" autoFocus disabled={busy} onClick={() => go(() => jobs.hire(p.id))}>{busy ? "Hiring…" : "Yes, hire"}</button>
            <button type="button" className="ghost" disabled={busy} onClick={() => setConfirming(false)}>Not yet</button>
          </div>
        </div>
      ) : (
        <div className="actions">
          {open && p.status === "sent" && <button type="button" onClick={() => setConfirming(true)}>Hire</button>}
          <button type="button" className="ghost" disabled={busy} onClick={() => go(() => jobs.chat(p.id))}>
            {p.status === "hired" ? "Open chat" : "Message"}
          </button>
        </div>
      )}
      {error && <p role="alert" className="alert">{error}</p>}
    </li>
  );
}

export default function Applications({ job, proposals }: { job: Job; proposals: Proposal[] }) {
  return (
    <section>
      <h2 className="section-title">Applications</h2>
      {proposals.length === 0 ? (
        <p className="empty">Nobody has applied yet. New applications show up here and in the menu.</p>
      ) : (
        <ul className="m-0 list-none p-0">
          {proposals.map((p) => <Application key={p.id} proposal={p} open={job.status === "open"} />)}
        </ul>
      )}
    </section>
  );
}
