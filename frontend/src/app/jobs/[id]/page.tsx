"use client";

import { ArrowLeft } from "lucide-react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { Suspense, useCallback, useEffect, useState } from "react";
import Money from "@/components/Money";
import Applications from "@/components/jobs/Applications";
import ApplyForm from "@/components/jobs/ApplyForm";
import { applicants } from "@/components/jobs/JobCard";
import ReportJob from "@/components/jobs/ReportJob";
import { errorMessage } from "@/lib/http";
import { jobs, type JobDetail } from "@/lib/jobs";
import { signInHref } from "@/lib/nav";
import { refreshSession, useSession } from "@/lib/session";
import { formatDuration } from "@/lib/time";

const STATE = { open: "Open", filled: "Hired", closed: "Closed", removed: "Removed" } as const;
const day = (iso: string) => new Date(iso).toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric" });

function Detail() {
  const { id } = useParams<{ id: string }>();
  const { ready, user } = useSession();
  const [detail, setDetail] = useState<JobDetail | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const userId = user?.id;
  const [funds, setFunds] = useState<boolean | null>(null);

  // Slower than the page, because it asks Stellar. If it fails, we say nothing rather than guess.
  useEffect(() => {
    let stale = false;
    jobs.funds(id).then((f) => !stale && setFunds(f.ready), () => {});
    return () => {
      stale = true;
    };
  }, [id]);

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
      await Promise.all([load(), refreshSession()]);
    } catch (e) {
      setError(errorMessage(e, "That did not work. Try again."));
    } finally {
      setBusy(false);
    }
  }

  if (!detail) return error ? <p role="alert" className="alert">{error}</p> : <div className="skeleton mt-4 min-h-80" aria-label="Loading" role="status" />;
  const { job, client, proposals, myProposal } = detail;
  const owner = userId === job.client.id;

  return (
    <div className="split mt-2">
      <div>
        <p className="m-0 text-sm font-semibold text-muted">{job.category} {job.sample && <span className="chip chip-fuse ml-2">Example</span>}</p>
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
            {job.sample && <p>This job is one of our examples, so nobody will answer. Your Bytes are already back.</p>}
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
        {!owner && !myProposal && job.status !== "open" && job.status !== "removed" && <p className="notice">This job is no longer taking applications.</p>}
        {job.status === "removed" && (
          <p className="alert">
            We removed this job because it broke the rules. {owner ? "The Bytes you paid to post it are not returned." : "Everyone who applied got their Bytes back."}
          </p>
        )}
        {!owner && !job.sample && job.status === "open" && <ReportJob jobId={job.id} signedIn={user !== null} />}
      </div>

      <aside className="split-aside card" aria-label="Budget and dates">
        <p className="small m-0">Budget</p>
        <p className="text-3xl"><Money amount={job.budgetUsdc} /></p>
        <dl className="facts">
          <div><dt>Posted by</dt><dd>{job.client.displayName}</dd></div>
          <div><dt>Time to deliver</dt><dd>{formatDuration(job.deliveryDays * 86400)}</dd></div>
          <div><dt>Status</dt><dd>{STATE[job.status]}</dd></div>
          {job.status === "open" && <div><dt>To apply</dt><dd>{job.applyCost} Bytes</dd></div>}
          {!job.sample && <div><dt>Interest</dt><dd>{applicants(job.proposalCount)}</dd></div>}
          {job.closesAt && <div><dt>Closes by itself</dt><dd>{day(job.closesAt)}</dd></div>}
          <div><dt>Paid through</dt><dd>Escrow</dd></div>
        </dl>
        {!job.sample && (
          <>
            <h2 className="mt-5 mb-1 text-base">About the client</h2>
            <dl className="facts">
              {funds !== null && job.status === "open" && <div><dt>Budget in wallet</dt><dd>{funds ? "Yes, checked now" : "Not yet"}</dd></div>}
              <div><dt>Jobs posted</dt><dd className="mono">{client.jobsPosted}</dd></div>
              <div><dt>Hired</dt><dd className="mono">{client.hires}</dd></div>
              <div><dt>Joined</dt><dd>{day(client.joinedAt)}</dd></div>
            </dl>
          </>
        )}
        {owner && (job.status === "open" || job.status === "closed") && (
          <button type="button" className="ghost mt-4 w-full" disabled={busy} onClick={() => run(() => jobs.setStatus(job.id, job.status === "open" ? "closed" : "open"))}>
            {job.status === "open" ? "Close job" : "Open it again for 5 Bytes"}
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
