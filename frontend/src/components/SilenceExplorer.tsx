"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Ghost, { GONE } from "@/components/print/Ghost";

type Tone = "soft" | "frozen" | "open";
type Case = {
  tab: string;
  name: string;
  leaves: boolean;
  story: string;
  before: { label: string; tone: Tone };
  after: { label: string; tone: Tone };
  turn: number; // where the clock runs out, in percent
  marks: [string, string];
  who: string;
  freelancer: number;
  note: string;
};

const CASES: Case[] = [
  {
    tab: "The client",
    name: "Client",
    leaves: true,
    story: "The work was delivered. The client never opens it, never replies.",
    before: { label: "Client can approve or dispute", tone: "soft" },
    after: { label: "Freelancer can claim", tone: "open" },
    turn: 60,
    marks: ["Delivered", "Review window ends"],
    who: "The freelancer presses Claim.",
    freelancer: 100,
    note: "Silence counts as acceptance.",
  },
  {
    tab: "The freelancer",
    name: "Freelancer",
    leaves: true,
    story: "The money is locked. The deadline arrives and nothing has been delivered.",
    before: { label: "Freelancer can deliver", tone: "soft" },
    after: { label: "Client can refund", tone: "open" },
    turn: 60,
    marks: ["Funded", "Delivery deadline"],
    who: "The client presses Refund.",
    freelancer: 0,
    note: "Only the missed milestone goes back. Other milestones keep running.",
  },
  {
    tab: "Nobody, they disagree",
    name: "Nobody",
    leaves: false,
    story: "The client opens a dispute inside the review window, so the milestone freezes.",
    before: { label: "Client reviews", tone: "soft" },
    after: { label: "Frozen until it is settled", tone: "frozen" },
    turn: 40,
    marks: ["Delivered", "Dispute opened"],
    who: "Both sides name the same split, or the arbiter decides one.",
    freelancer: 70,
    note: "70 and 30 is an example. Any split is possible.",
  },
  {
    tab: "Even the arbiter",
    name: "Arbiter",
    leaves: true,
    story: "A dispute is open, and the person meant to settle it disappears too.",
    before: { label: "Arbiter can decide", tone: "frozen" },
    after: { label: "Either side can end it", tone: "open" },
    turn: 60,
    marks: ["Dispute opened", "Two days pass"],
    who: "Either side presses Split evenly.",
    freelancer: 50,
    note: "The money can never be stuck behind a missing person.",
  },
];

const END = 97;
const PLAY_MS = 2600;

// Pick who disappears, then drag through time: who fades, who may act, and where 100 USDC goes.
export default function SilenceExplorer() {
  const [index, setIndex] = useState(0);
  const [time, setTime] = useState(END);
  const box = useRef<HTMLDivElement>(null);
  const frame = useRef(0);
  const c = CASES[index];
  const over = time >= c.turn;
  const now = over ? c.after : c.before;
  const shares = [
    { key: "freelancer", amount: c.freelancer },
    { key: "client", amount: 100 - c.freelancer },
  ];

  const stop = () => cancelAnimationFrame(frame.current);

  const play = useCallback(() => {
    cancelAnimationFrame(frame.current);
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return setTime(END);
    const start = performance.now();
    const tick = (at: number) => {
      const part = Math.min(1, Math.max(0, (at - start) / PLAY_MS));
      setTime(part * END);
      if (part < 1) frame.current = requestAnimationFrame(tick);
    };
    frame.current = requestAnimationFrame(tick);
  }, []);

  // Runs once by itself, when the reader first reaches it.
  useEffect(() => {
    if (!box.current) return;
    const seen = new IntersectionObserver(
      ([entry]) => {
        if (!entry.isIntersecting) return;
        seen.disconnect();
        play();
      },
      { threshold: 0.6 },
    );
    seen.observe(box.current);
    return () => {
      seen.disconnect();
      stop();
    };
  }, [play]);

  return (
    <div>
      <div className="pick" role="group" aria-label="Who goes silent?">
        {CASES.map((item, i) => (
          <button
            key={item.tab}
            type="button"
            aria-pressed={i === index}
            onClick={() => {
              setIndex(i);
              play();
            }}
          >
            {item.tab}
          </button>
        ))}
      </div>

      <div ref={box} className="silence">
        <div className="silence-top">
          <p className="silence-name">
            <Ghost level={c.leaves ? Math.floor((time / END) * GONE) : 0}>{c.name}</Ghost>
          </p>
          <p className="silence-story" aria-live="polite">{c.story}</p>
        </div>

        <div className="clock">
          <div className="clock-bar" style={{ "--turn": `${c.turn}%`, "--now": `${time}%` } as React.CSSProperties}>
            <span className={`is-${c.before.tone} ${over ? "" : "is-now"}`}>{c.before.label}</span>
            <span className={`is-${c.after.tone} ${over ? "is-now" : ""}`}>{c.after.label}</span>
            <i className="clock-hand" aria-hidden="true" />
            <input
              type="range"
              min={0}
              max={100}
              step={1}
              value={Math.round(time)}
              aria-label="Move through time"
              aria-valuetext={`${over ? c.marks[1] : c.marks[0]}. ${now.label}.`}
              onChange={(e) => {
                stop();
                setTime(Number(e.target.value));
              }}
            />
          </div>
          <div className="clock-marks" aria-hidden="true">
            <span>{c.marks[0]}</span>
            <span style={{ left: `${c.turn}%` }}>{c.marks[1]}</span>
          </div>
        </div>

        <div className={`silence-end ${over ? "" : "is-waiting"}`}>
          <div>
            <h3>{c.who}</h3>
            <p>{c.note}</p>
          </div>
          <div>
            <div className="share" aria-hidden="true">
              {shares.map((s) => (
                <span key={s.key} className={`mono is-${s.key}`} style={{ flexGrow: over ? s.amount : 50, display: s.amount ? undefined : "none" }}>
                  {over && s.amount}
                </span>
              ))}
            </div>
            <p className="mt-2 text-sm">
              Out of 100 USDC: <b>freelancer {c.freelancer}</b>, <b>client {100 - c.freelancer}</b>.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
