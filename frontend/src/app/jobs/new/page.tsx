"use client";

import { ArrowLeft } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Suspense, useState } from "react";
import SignInGate from "@/components/SignInGate";
import { errorMessage } from "@/lib/http";
import { jobs } from "@/lib/jobs";
import { CATEGORIES } from "@/lib/marketplace";
import { refreshSession, useSession } from "@/lib/session";

const EMPTY = { title: "", category: "", description: "", budget: "", days: "" };
const POST_COST = 5;
const NEXT = ["Freelancers apply with a price.", "You message them and hire one.", "They send an offer, and you lock the money.", "You approve the work, and it is paid."];

function JobForm() {
  const router = useRouter();
  const { wallet } = useSession();
  const short = wallet !== null && wallet.bytes < POST_COST;
  const [form, setForm] = useState(EMPTY);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const set = (change: Partial<typeof EMPTY>) => setForm((f) => ({ ...f, ...change }));

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const { job } = await jobs.post({
        title: form.title.trim(),
        category: form.category,
        description: form.description.trim(),
        budgetUsdc: Number(form.budget),
        deliveryDays: Number(form.days),
      });
      void refreshSession();
      router.push(`/jobs/${job.id}`);
    } catch (err) {
      setError(errorMessage(err, "The job was not posted."));
      setBusy(false);
    }
  }

  return (
    <>
      <h1 className="page-title">Post a job</h1>
      <p className="lede">Say what you need. You pay nobody until you accept an offer.</p>
      <div className="split">
        <form onSubmit={handleSubmit} className="card">
          <label className="m-0">
            Job title
            <input required maxLength={120} value={form.title} onChange={(e) => set({ title: e.target.value })} placeholder="Design a logo for my bakery" />
          </label>
          <label>
            Category
            <select required value={form.category} onChange={(e) => set({ category: e.target.value })}>
              <option value="" disabled>Choose one</option>
              {CATEGORIES.map((c) => <option key={c}>{c}</option>)}
            </select>
          </label>
          <label>
            What you need
            <textarea required rows={6} maxLength={5000} value={form.description} onChange={(e) => set({ description: e.target.value })} placeholder="The result you want, any examples, and what you will provide" />
          </label>
          <div className="grid-2 mt-3.5">
            <label>
              Budget (USDC)
              <input type="number" inputMode="decimal" required min={1} step="0.01" value={form.budget} onChange={(e) => set({ budget: e.target.value })} placeholder="80" className="mono" />
            </label>
            <label>
              Days to deliver
              <input type="number" inputMode="numeric" required min={1} max={365} step={1} value={form.days} onChange={(e) => set({ days: e.target.value })} placeholder="5" className="mono" />
            </label>
          </div>
          {error && <p role="alert" className="alert">{error}</p>}
          <p className="small mt-5">
            Posting takes {POST_COST} Bytes, which keeps fake jobs out. You get them back when you hire someone. With no hire in 14 days, the job closes and applicants get theirs back.
          </p>
          {short ? (
            <div className="notice">
              <p>You have {wallet.bytes} Bytes, and posting takes {POST_COST}.</p>
              <Link href="/bytes" className="btn">Get more Bytes</Link>
            </div>
          ) : (
            <button type="submit" disabled={busy}>{busy ? "Posting…" : `Post for ${POST_COST} Bytes`}</button>
          )}
        </form>
        <aside className="split-aside">
          <h2 className="text-lg">What happens next</h2>
          <ol className="mt-3 list-none p-0">
            {NEXT.map((text, i) => (
              <li key={text} className="flex gap-4 border-t border-line py-3">
                <span className="mono font-semibold text-muted">{i + 1}</span>
                {text}
              </li>
            ))}
          </ol>
        </aside>
      </div>
    </>
  );
}

export default function NewJobPage() {
  return (
    <main className="shell">
      <Link href="/jobs" className="back">
        <ArrowLeft size={16} aria-hidden /> All jobs
      </Link>
      <Suspense>
        <SignInGate title="Post a job">
          {(user) => (user.role === "arbiter" ? <p className="empty">Arbiters stay neutral, so they cannot hire.</p> : <JobForm />)}
        </SignInGate>
      </Suspense>
    </main>
  );
}
