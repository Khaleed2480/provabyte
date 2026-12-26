"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import JobCard, { applicants, JobList } from "@/components/jobs/JobCard";
import { errorMessage } from "@/lib/http";
import { jobs, type Job, type JobQuery, type MyJobs } from "@/lib/jobs";
import { CATEGORIES } from "@/lib/marketplace";
import { useSession } from "@/lib/session";

const NO_FILTERS: JobQuery = { q: "", category: "All", sort: "newest" };

function Mine({ mine }: { mine: MyJobs | null }) {
  if (!mine) return <JobList jobs={null} />;
  if (mine.posted.length + mine.applied.length === 0) {
    return (
      <div className="empty">
        <p>You have not posted a job or applied to one yet.</p>
        <Link href="/jobs/new" className="btn">Post a job</Link>
      </div>
    );
  }
  return (
    <>
      {mine.posted.length > 0 && (
        <>
          <h2 className="section-title">Jobs you posted</h2>
          <JobList jobs={mine.posted} />
        </>
      )}
      {mine.applied.length > 0 && (
        <>
          <h2 className="section-title">Jobs you applied to</h2>
          <ul className="m-0 grid list-none gap-3 p-0">
            {mine.applied.map(({ proposal, job }) => (
              <li key={proposal.id}>
                <JobCard job={job} note={proposal.status === "hired" ? "You are hired" : `You asked for ${proposal.priceUsdc} USDC`} />
              </li>
            ))}
          </ul>
        </>
      )}
    </>
  );
}

export default function JobsPage() {
  const { user } = useSession();
  const [showMine, setShowMine] = useState(false);
  const [filters, setFilters] = useState(NO_FILTERS);
  const [found, setFound] = useState<Job[] | null>(null);
  const [mine, setMine] = useState<MyJobs | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);
  const onMine = showMine && user !== null;

  // The last results stay on screen while new ones load, and late answers are ignored.
  useEffect(() => {
    let stale = false;
    const timer = setTimeout(async () => {
      try {
        if (onMine) {
          const res = await jobs.mine();
          if (!stale) setMine(res);
        } else {
          const res = await jobs.list(filters);
          if (!stale) setFound(res.jobs);
        }
        if (!stale) setError(null);
      } catch (e) {
        if (!stale) setError(errorMessage(e, "Jobs could not load."));
      }
    }, 200);
    return () => {
      stale = true;
      clearTimeout(timer);
    };
  }, [filters, onMine, attempt]);

  const set = (change: Partial<JobQuery>) => setFilters((f) => ({ ...f, ...change }));
  const filtered = JSON.stringify(filters) !== JSON.stringify(NO_FILTERS);

  return (
    <main className="shell">
      <div className="flex flex-wrap items-end justify-between gap-x-6 gap-y-2">
        <div>
          <h1 className="page-title">Find work</h1>
          <p className="lede">Apply with your price. Once you are hired, the pay is locked before you start.</p>
        </div>
        {user?.role !== "arbiter" && <Link href="/jobs/new" className="btn mb-6">Post a job</Link>}
      </div>

      {user && user.role !== "arbiter" && (
        <div className="pick mb-5" role="group" aria-label="Which jobs">
          <button type="button" aria-pressed={!showMine} onClick={() => setShowMine(false)}>Open jobs</button>
          <button type="button" aria-pressed={showMine} onClick={() => setShowMine(true)}>My jobs</button>
        </div>
      )}

      {!onMine && (
        <search className="block border-y border-line py-5">
          <div className="grid gap-3 sm:grid-cols-[2fr_1fr]">
            <label className="m-0">
              Search
              <input type="search" value={filters.q} onChange={(e) => set({ q: e.target.value })} placeholder="Skill, title or keyword" />
            </label>
            <label className="m-0">
              Sort by
              <select value={filters.sort} onChange={(e) => set({ sort: e.target.value as JobQuery["sort"] })}>
                <option value="newest">Newest</option>
                <option value="budget">Highest budget</option>
              </select>
            </label>
          </div>
          <div className="pick pick-scroll mt-4" role="group" aria-label="Category">
            {["All", ...CATEGORIES].map((c) => (
              <button key={c} type="button" aria-pressed={filters.category === c} onClick={() => set({ category: c })}>{c}</button>
            ))}
          </div>
        </search>
      )}

      <section className="mt-6">
        {error ? (
          <div className="empty">
            <p role="alert">{error}</p>
            <button type="button" onClick={() => setAttempt((n) => n + 1)}>Try again</button>
          </div>
        ) : onMine ? (
          <Mine mine={mine} />
        ) : found?.length === 0 ? (
          <div className="empty">
            <p>{filtered ? "No open jobs match this search." : "No jobs are open right now."}</p>
            {filtered ? (
              <button type="button" className="ghost" onClick={() => setFilters(NO_FILTERS)}>Clear the search</button>
            ) : (
              <Link href="/jobs/new" className="btn">Post the first job</Link>
            )}
          </div>
        ) : (
          <>
            <h2 className="sr-only">Open jobs</h2>
            <p className="small" role="status">{found === null ? "Loading jobs…" : `${found.length} open job${found.length === 1 ? "" : "s"}, ${applicants(found.reduce((n, j) => n + j.proposalCount, 0)).toLowerCase()}`}</p>
            <JobList jobs={found} />
          </>
        )}
      </section>
    </main>
  );
}
