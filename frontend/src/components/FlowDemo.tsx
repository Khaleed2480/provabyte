"use client";

import { useEffect, useState } from "react";
import Ghost, { GONE } from "@/components/print/Ghost";
import Stamp from "@/components/print/Stamp";
import { formatCountdown } from "@/lib/time";

type Tone = "clay" | "fuse" | "breach" | "ledger";

type Step = {
  label: string;
  chip: string;
  tone: Tone;
  caption: string;
  timer?: { label: string; base: number };
  claim?: boolean;
  paid?: boolean;
};

const STEPS: Step[] = [
  {
    label: "Funded",
    chip: "Funded",
    tone: "clay",
    caption: "The client locks 300 USDC in the contract. Nobody can take it back early.",
    timer: { label: "Delivery deadline", base: 6 * 86400 },
  },
  {
    label: "Delivered",
    chip: "Submitted",
    tone: "fuse",
    caption: "The freelancer delivers. A 5-day review clock starts.",
    timer: { label: "Review ends", base: 5 * 86400 },
  },
  {
    label: "Silence",
    chip: "Submitted",
    tone: "fuse",
    caption: "The client says nothing. The clock keeps burning.",
    timer: { label: "Review ends", base: 4 },
  },
  {
    label: "Claimable",
    chip: "Review passed",
    tone: "breach",
    caption: "The window closed with no answer, so the freelancer can claim the payment.",
    timer: { label: "Review ends", base: 0 },
    claim: true,
  },
  {
    label: "Paid",
    chip: "Released",
    tone: "ledger",
    caption: "300 USDC is released to the freelancer. Nobody had to chase anyone.",
    paid: true,
  },
];

const SECONDS_PER_STEP = 3;

// A looping demo of one milestone's life. Click any step to jump to it; clicking pauses the loop.
export default function FlowDemo() {
  const [state, setState] = useState({ step: 0, tick: 0 });
  const [playing, setPlaying] = useState(true);

  useEffect(() => {
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const timer = setInterval(() => {
      setState((s) =>
        playing && !reduce && s.tick + 1 >= SECONDS_PER_STEP
          ? { step: (s.step + 1) % STEPS.length, tick: 0 }
          : { step: s.step, tick: s.tick + 1 },
      );
    }, 1000);
    return () => clearInterval(timer);
  }, [playing]);

  const current = STEPS[state.step];
  const left = current.timer ? Math.max(0, current.timer.base - state.tick) : 0;
  // The silent client breaks up during step 3 and never comes back.
  const silence = state.step < 2 ? 0 : state.step === 2 ? 1 + state.tick * 2 : GONE;
  const progress = state.step / (STEPS.length - 1);

  return (
    <div className="doc" role="group" aria-label="Example agreement">
      <div className="doc-sheet">
      <div className="doc-top">
        <span className="doc-title">Sample agreement</span>
        <span className="doc-live">
          <span className="chip chip-muted">Example</span>
          <button
            type="button"
            className="ghost doc-pause"
            onClick={() => setPlaying((p) => !p)}
            aria-label={playing ? "Pause the example" : "Play the example"}
          >
            {playing ? "Pause" : "Play"}
          </button>
        </span>
      </div>

      <dl className="doc-parties">
        <div>
          <dt>Freelancer</dt>
          <dd className="mono">GBX7…4F2A</dd>
        </div>
        <div>
          <dt><Ghost level={silence}>Client</Ghost></dt>
          <dd className="mono">GCD3…91B3</dd>
        </div>
        <div>
          <dt>Arbiter</dt>
          <dd className="mono">GA9K…77LQ</dd>
        </div>
      </dl>

      <ol className="doc-ms">
        <li>
          <span className="doc-no">1</span>
          <span className="doc-name">Logo design</span>
          <span className="doc-amt mono">100</span>
          <span className="chip chip-ledger">Released</span>
        </li>
        <li className="doc-active">
          <span className="doc-no">2</span>
          <span className="doc-name">Website build</span>
          <span className="doc-amt mono">300</span>
          <span className={`chip chip-${current.tone}`}>{current.chip}</span>
        </li>
        <li>
          <span className="doc-no">3</span>
          <span className="doc-name">Launch support</span>
          <span className="doc-amt mono">100</span>
          <span className="chip chip-muted">Pending</span>
        </li>
      </ol>

      <div className="doc-detail">
        {current.timer && (
          <div className={`fuse ${left > 0 ? "fuse-live" : "fuse-breached"}`}>
            <span className="fuse-label">{current.timer.label}</span>
            <span className="fuse-time mono">{left > 0 ? formatCountdown(left) : "Passed"}</span>
          </div>
        )}
        {current.paid && <Stamp>Paid</Stamp>}
        <p className="doc-caption" aria-live={playing ? "off" : "polite"}>
          {current.caption}
        </p>
        {current.claim && (
          <span className="doc-claim" aria-hidden="true">
            Claim payment
          </span>
        )}
      </div>

      <div className="doc-rail" style={{ "--prog": progress } as React.CSSProperties}>
        {STEPS.map((step, i) => (
          <button
            key={step.label}
            type="button"
            className={`doc-node ${i < state.step ? "is-done" : ""} ${i === state.step ? "is-now" : ""}`}
            aria-current={i === state.step ? "step" : undefined}
            onClick={() => {
              setState({ step: i, tick: 0 });
              setPlaying(false);
            }}
          >
            <i />
            {step.label}
          </button>
        ))}
      </div>
      </div>
    </div>
  );
}