import { http } from "@/lib/http";

export type Job = {
  id: string;
  client: { id: string; displayName: string };
  title: string;
  category: string;
  description: string;
  budgetUsdc: number;
  deliveryDays: number;
  status: "open" | "filled" | "closed" | "removed";
  proposalCount: number;
  sample: boolean; // One of our own examples. Nobody will answer it.
  applyCost: number;
  closesAt: string | null;
  createdAt: string;
};
export type Proposal = {
  id: string;
  jobId: string;
  freelancer: { id: string; displayName: string; headline: string };
  message: string;
  priceUsdc: number;
  deliveryDays: number;
  status: "sent" | "hired" | "withdrawn";
  createdAt: string;
};
export type JobQuery = { q: string; category: string; sort: "newest" | "budget" };
export type ClientRecord = { jobsPosted: number; hires: number; joinedAt: string };
export type JobDetail = { job: Job; client: ClientRecord; proposals: Proposal[]; myProposal: Proposal | null };
export type MyJobs = { posted: Job[]; applied: { proposal: Proposal; job: Job }[] };
export type ReportReason = "fee" | "contact" | "free_work" | "fake" | "other";
export type ReportedJob = {
  id: string;
  title: string;
  description: string;
  budgetUsdc: number;
  client: string;
  reports: { reason: ReportReason; note: string }[];
};

export const REASONS: Record<ReportReason, string> = {
  fee: "Asks me to pay first",
  contact: "Wants to move to another app",
  free_work: "Wants free work as a test",
  fake: "Looks fake or copied",
  other: "Something else",
};

type NewJob = Pick<Job, "title" | "category" | "description" | "budgetUsdc" | "deliveryDays">;
type NewProposal = Pick<Proposal, "message" | "priceUsdc" | "deliveryDays">;

const one = (id: string) => `/api/jobs/${encodeURIComponent(id)}`;

export const jobs = {
  list({ q, category, sort }: JobQuery) {
    const params = new URLSearchParams({ sort });
    if (q.trim()) params.set("q", q.trim());
    if (category !== "All") params.set("category", category);
    return http<{ jobs: Job[] }>(`/api/jobs?${params}`);
  },
  mine: () => http<MyJobs>("/api/jobs/mine"),
  get: (id: string) => http<JobDetail>(one(id)),
  post: (body: NewJob) => http<{ job: Job }>("/api/jobs", "POST", body),
  setStatus: (id: string, status: "open" | "closed") => http<{ job: Job }>(one(id), "PATCH", { status }),
  apply: (id: string, body: NewProposal) => http<{ proposal: Proposal }>(`${one(id)}/proposals`, "POST", body),
  withdraw: (id: string) => http<{ ok: true }>(`${one(id)}/proposals/mine`, "DELETE"),
  funds: (id: string) => http<{ ready: boolean }>(`${one(id)}/funds`),
  report: (id: string, reason: ReportReason, note: string) => http<{ ok: true }>(`${one(id)}/report`, "POST", { reason, note }),
  reported: () => http<{ jobs: ReportedJob[] }>("/api/reports"),
  decide: (id: string, verdict: "remove" | "keep") => http<{ ok: true }>(`/api/reports/${encodeURIComponent(id)}`, "POST", { verdict }),
  chat: (proposalId: string) => http<{ conversationId: string }>(`/api/proposals/${proposalId}/chat`, "POST"),
  hire: (proposalId: string) => http<{ conversationId: string }>(`/api/proposals/${proposalId}/hire`, "POST"),
};
