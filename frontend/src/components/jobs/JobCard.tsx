import Link from "next/link";
import Money from "@/components/Money";
import type { Job } from "@/lib/jobs";
import { formatDuration } from "@/lib/time";

const STATE = { open: null, filled: "Hired", closed: "Closed", removed: "Removed" } as const;

export const applicants = (n: number) => (n === 0 ? "No applications yet" : `${n} application${n === 1 ? "" : "s"}`);

export default function JobCard({ job, note }: { job: Job; note?: string }) {
  return (
    <Link href={`/jobs/${job.id}`} className="card card-link h-full">
      <span className="flex min-h-7 items-center justify-between gap-3 text-sm font-semibold text-muted">
        {job.category}
        {STATE[job.status] && <span className="chip chip-muted">{STATE[job.status]}</span>}
        {job.sample && <span className="chip chip-fuse">Example</span>}
      </span>
      <h3 className="serif mt-3 text-2xl leading-tight wrap-anywhere">{job.title}</h3>
      <p className="mt-2 mb-5 line-clamp-3 text-sm text-muted wrap-anywhere">{job.description}</p>
      <span className="mt-auto flex flex-wrap justify-between gap-x-4 gap-y-1 text-sm text-muted">
        <span>{formatDuration(job.deliveryDays * 86400)} to deliver</span>
        {(note || !job.sample) && <span>{note ?? applicants(job.proposalCount)}</span>}
      </span>
      <span className="mt-3 flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1 border-t border-line pt-4">
        <Money amount={job.budgetUsdc} className="text-2xl" />
        {job.status === "open" && <span className="text-sm text-muted"><span className="mono">{job.applyCost}</span> Bytes to apply</span>}
      </span>
    </Link>
  );
}

export function JobList({ jobs }: { jobs: Job[] | null }) {
  return (
    <ul className="cards" aria-busy={jobs === null}>
      {jobs === null
        ? [1, 2, 3, 4].map((n) => <li key={n} className="skeleton min-h-32" />)
        : jobs.map((job) => (
            <li key={job.id}>
              <JobCard job={job} />
            </li>
          ))}
    </ul>
  );
}
