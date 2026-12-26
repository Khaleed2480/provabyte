import Link from "next/link";
import Money from "@/components/Money";
import type { Job } from "@/lib/jobs";
import { formatDuration } from "@/lib/time";

const STATE = { open: null, filled: "Hired", closed: "Closed" } as const;

export const applicants = (n: number) => (n === 0 ? "No applications yet" : `${n} application${n === 1 ? "" : "s"}`);

export default function JobCard({ job, note }: { job: Job; note?: string }) {
  return (
    <Link href={`/jobs/${job.id}`} className="card card-link mb-0">
      <span className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-1">
        <h3 className="text-lg leading-snug wrap-anywhere">
          {job.title} {STATE[job.status] && <span className="chip chip-muted">{STATE[job.status]}</span>}
        </h3>
        <Money amount={job.budgetUsdc} className="text-lg" />
      </span>
      <span className="mt-2 line-clamp-2 text-muted wrap-anywhere">{job.description}</span>
      <span className="mt-3 flex flex-wrap gap-x-5 gap-y-1 text-sm text-muted">
        <span className="font-semibold">{job.category}</span>
        <span>{formatDuration(job.deliveryDays * 86400)} to deliver</span>
        <span>{note ?? applicants(job.proposalCount)}</span>
      </span>
    </Link>
  );
}

export function JobList({ jobs }: { jobs: Job[] | null }) {
  return (
    <ul className="m-0 grid list-none gap-3 p-0" aria-busy={jobs === null}>
      {jobs === null
        ? [1, 2, 3].map((n) => <li key={n} className="skeleton min-h-32" />)
        : jobs.map((job) => (
            <li key={job.id}>
              <JobCard job={job} />
            </li>
          ))}
    </ul>
  );
}
