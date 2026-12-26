"use client";

import { useState } from "react";

type Span = { label: string; size: number; tone: "soft" | "frozen" | "open" };
type Case = { tab: string; story: string; spans: [Span, Span]; marks: [string, string]; who: string; freelancer: number; note: string };

const CASES: Case[] = [
  {
    tab: "The client",
    story: "The work was delivered. The client never opens it, never replies.",
    spans: [
      { label: "Client can approve or dispute", size: 3, tone: "soft" },
      { label: "Freelancer can claim", size: 2, tone: "open" },
    ],
    marks: ["Delivered", "Review window ends"],
    who: "The freelancer presses Claim.",
    freelancer: 100,
    note: "Silence counts as acceptance.",
  },
  {
    tab: "The freelancer",
    story: "The money is locked. The deadline arrives and nothing has been delivered.",
    spans: [
      { label: "Freelancer can deliver", size: 3, tone: "soft" },
      { label: "Client can refund", size: 2, tone: "open" },
    ],
    marks: ["Funded", "Delivery deadline"],
    who: "The client presses Refund.",
    freelancer: 0,
    note: "Only the missed milestone goes back. Other milestones keep running.",
  },
  {
    tab: "Nobody, they disagree",
    story: "The client opens a dispute inside the review window, so the milestone freezes.",
    spans: [
      { label: "Client reviews", size: 2, tone: "soft" },
      { label: "Frozen until it is settled", size: 3, tone: "frozen" },
    ],
    marks: ["Delivered", "Dispute opened"],
    who: "Both sides name the same split, or the arbiter decides one.",
    freelancer: 70,
    note: "70 and 30 is an example. Any split is possible.",
  },
  {
    tab: "Even the arbiter",
    story: "A dispute is open, and the person meant to settle it disappears too.",
    spans: [
      { label: "Arbiter can decide", size: 3, tone: "frozen" },
      { label: "Either side can end it", size: 2, tone: "open" },
    ],
    marks: ["Dispute opened", "Two days pass"],
    who: "Either side presses Split evenly.",
    freelancer: 50,
    note: "The money can never be stuck behind a missing person.",
  },
];

// Pick who disappears and see which clock runs, who acts, and where 100 USDC ends up.
export default function SilenceExplorer() {
  const [index, setIndex] = useState(0);
  const c = CASES[index];
  const shares = [
    { key: "freelancer", label: "Freelancer", amount: c.freelancer },
    { key: "client", label: "Client", amount: 100 - c.freelancer },
  ];

  return (
    <div>
      <div className="pick" role="group" aria-label="Who goes silent?">
        {CASES.map((item, i) => (
          <button key={item.tab} type="button" aria-pressed={i === index} onClick={() => setIndex(i)}>
            {item.tab}
          </button>
        ))}
      </div>

      <div className="card mt-5 md:p-8" aria-live="polite">
        <p className="text-lg font-semibold md:min-h-14">{c.story}</p>
        <div className="clock mt-5">
          <div className="clock-bar">
            {c.spans.map((s, i) => (
              <span key={i} className={`is-${s.tone} leading-tight`} style={{ flexGrow: s.size, flexBasis: 0 }}>
                {s.label}
              </span>
            ))}
          </div>
          <div className="clock-marks">
            {c.marks.map((m, i) => (
              <span key={i} style={{ flexGrow: c.spans[i].size, flexBasis: 0 }}>
                {m}
              </span>
            ))}
          </div>
        </div>

        <div className="mt-8 grid gap-6 md:grid-cols-2 md:gap-12">
          <div>
            <h3>{c.who}</h3>
            <p className="mt-1 text-muted">{c.note}</p>
          </div>
          <div>
            <div className="share" aria-hidden="true">
              {shares.map((s) => (
                <span key={s.key} className={`mono is-${s.key}`} style={{ flexGrow: s.amount, flexBasis: 0, display: s.amount ? undefined : "none" }}>
                  {s.amount}
                </span>
              ))}
            </div>
            <p className="mt-2 text-sm text-muted">
              Out of 100 USDC: <b className="text-ink">freelancer {c.freelancer}</b>, <b className="text-ink">client {100 - c.freelancer}</b>.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
