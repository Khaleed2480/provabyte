"use client";

import Link from "next/link";
import { useState } from "react";
import Money from "@/components/Money";
import FuseTimer from "@/components/FuseTimer";
import ReportedJobs from "@/components/jobs/ReportedJobs";
import SignInGate from "@/components/SignInGate";
import { api } from "@/lib/api";
import { errorMessage } from "@/lib/http";
import { usePolling } from "@/lib/usePolling";
import type { Agreement } from "@/types";

function Disputes() {
  const [disputes, setDisputes] = useState<Agreement[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  usePolling(async () => {
    try {
      setDisputes((await api.listDisputes()).disputes);
      setError(null);
    } catch (e) {
      setError(errorMessage(e));
    }
  }, 10_000);

  return (
    <>
      <h1 className="page-title">Open disputes</h1>
      <p className="lede">Read the chat and the delivery, then set a split. If you stay silent, either side can split it evenly.</p>
      {error && <p role="alert" className="alert">{error}</p>}
      {!disputes && !error && <div className="skeleton" role="status" aria-label="Loading" />}
      {disputes?.length === 0 && <p className="empty">Nothing is waiting for you.</p>}
      {disputes?.flatMap((a) =>
        a.milestones
          .filter((m) => m.status === "Disputed")
          .map((m) => (
            <article key={`${a.id}-${m.index}`} className="card">
              <div className="card-title">
                <h2 className="text-lg">{m.title}</h2>
                <Money amount={m.amount} className="text-xl" />
              </div>
              <FuseTimer label="Decide by" target={(m.disputedAt ?? 0) + a.arbiterWindow} />
              <div className="actions">
              <Link href={`/agreements/${a.id}`} className="btn">
                Review and decide
              </Link>
              {a.conversationId && (
                <Link href={`/messages/${a.conversationId}`} className="btn ghost">
                  Read the chat
                </Link>
              )}
              </div>
            </article>
          )),
      )}
    </>
  );
}

export default function ArbiterPage() {
  return (
    <SignInGate title="Arbiter desk">
      {(user) =>
        user.role === "arbiter" ? (
          <>
            <Disputes />
            <ReportedJobs />
          </>
        ) : (
          <div className="empty">
            <h1 className="page-title">Arbiter desk</h1>
            <p>This page is for the Provabyte team member who settles disputes.</p>
            <Link href="/escrow" className="btn">How disputes are settled</Link>
          </div>
        )
      }
    </SignInGate>
  );
}
