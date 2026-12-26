"use client";

import { ArrowLeft } from "lucide-react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { Suspense, useCallback, useEffect, useState } from "react";
import Money from "@/components/Money";
import Applications from "@/components/jobs/Applications";
import ApplyForm from "@/components/jobs/ApplyForm";
import { applicants } from "@/components/jobs/JobCard";
import { errorMessage } from "@/lib/http";
import { jobs, type JobDetail } from "@/lib/jobs";
import { signInHref } from "@/lib/nav";
import { useSession } from "@/lib/session";
import { formatDuration } from "@/lib/time";

const STATE = { open: "Open", filled: "Hired", closed: "Closed" } as const;

function Detail() {
  const { id } = useParams<{ id: string }>();
  const { ready, user } = useSession();
  const [detail, setDetail] = useState<JobDetail | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const userId = user?.id;

  const load = useCallback(async () => {
    try {
      setDetail(await jobs.get(id));
      setError(null);
    } catch (e) {
      setError(errorMessage(e, "This job could not load."));
    }
  }, [id]);

  // Loads again after signing in, because applications depend on who is asking.
  useEffect(() => {
    let stale = false;
    jobs.get(id).then(
      (d) => !stale && setDetail(d),
      (e) => !stale && setError(errorMessage(e, "This job could not load.")),
    );
    return () => {
      stale = true;
    };
  }, [id, userId]);

  async function run(job: () => Promise<unknown>) {
    setBusy(true);
    try {
      await job();
      await load();
    } catch (e) {
      setError(errorMessage(e, "That did not work. Try again."));
    } finally {
      setBusy(false);
    }
  }

  if (!detail) return error ? <p role="alert" className="alert">{error}</p> : <div className="skeleton mt-4 min-h-80" aria-label="Loading" role="status" />;
  const { job, proposals, myProposal } = detail;
  const owner = userId === job.client.id;

  return (
    <div className="split mt-2">
      <div>
        <p className="m-0 text-sm font-semibold text-muted">{job.category}</p>
        <h1 className="page-title mt-2 wrap-anywhere">{job.title}</h1>
        <p className="mt-3 text-xl lg:hidden"><Money amount={job.budgetUsdc} /></p>
        <p className="mt-6 mb-8 max-w-[65ch] text-lg whitespace-pre-line wrap-anywhere">{job.description}</p>
        {error && <p role="alert" className="alert">{error}</p>}

        {owner && <Applications job={job} proposals={proposals} />}
        {!owner && myProposal && (
          <section className="card explain">
            <h2 className="text-lg">{myProposal.status === "hired" ? "You are hired" : "You applied"}</h2>
            <p className="mt-2 whitespace-pre-line wrap-anywhere">{myProposal.message}</p>
            <p>
              <Money amount={myProposal.priceUsdc} /> in {formatDuration(myProposal.deliveryDays * 86400)}
            </p>
            {myProposal.status === "hired" ? (
              <Link href="/messages" className="btn">Open messages</Link>
            ) : (
              <button type="button" className="ghost" disabled={busy} onClick={() => run(() => jobs.withdraw(job.id))}>Withdraw application</button>
            )}
          </section>
        )}
        {!owner && !myProposal && job.status === "open" && user && user.role !== "arbiter" && <ApplyForm job={job} onSent={load} />}
        {!owner && !myProposal && job.status === "open" && ready && !user && (
          <div className="card explain">
            <h2 className="text-lg">Want this job?</h2>
            <p>It takes a name and a fingerprint to join.</p>
            <Link href={`${signInHref(`/jobs/${job.id}`)}&role=freelancer`} className="btn">Sign in to apply</Link>
          </div>
        )}
        {!owner && !myProposal && job.status !== "open" && <p className="notice">This job is no longer taking applications.</p>}
      </div>

      <aside className="split-aside card" aria-label="Budget and dates">
        <p className="small m-0">Budget</p>
        <p className="text-3xl"><Money amount={job.budgetUsdc} /></p>
        <dl className="facts">
          <div><dt>Posted by</dt><dd>{job.client.displayName}</dd></div>
          <div><dt>Time to deliver</dt><dd>{formatDuration(job.deliveryDays * 86400)}</dd></div>
          <div><dt>Status</dt><dd>{STATE[job.status]}</dd></div>
          <div><dt>Interest</dt><dd>{applicants(job.proposalCount)}</dd></div>
          <div><dt>Paid through</dt><dd>Escrow</dd></div>
        </dl>
        {owner && job.status !== "filled" && (
          <button type="button" className="ghost mt-4 w-full" disabled={busy} onClick={() => run(() => jobs.setStatus(job.id, job.status === "open" ? "closed" : "open"))}>
            {job.status === "open" ? "Close job" : "Open it again"}
          </button>
        )}
      </aside>
    </div>
  );
}

export default function JobPage() {
  return (
    <main className="shell">
      <Link href="/jobs" className="back">
        <ArrowLeft size={16} aria-hidden /> All jobs
      </Link>
      <Suspense>
        <Detail />
      </Suspense>
    </main>
  );
}
