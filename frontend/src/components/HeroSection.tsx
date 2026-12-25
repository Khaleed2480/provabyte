"use client";

import Link from "next/link";
import { useEffect, useState } from "react";

const DEAL_STEPS = [
  {
    step: 0,
    badge: "1 · Agreed in Chat",
    status: "Offer Accepted",
    note: "Client & freelancer agreed on 2 milestones inside the conversation.",
    walletDelta: "$450.00 ready in wallet",
    progress: 25,
    timer: "Ready to fund",
  },
  {
    step: 1,
    badge: "2 · Locked in Contract",
    status: "Escrow Funded",
    note: "$450.00 USDC moved from built-in wallet into Soroban smart contract.",
    walletDelta: "Locked safely on-chain",
    progress: 55,
    timer: "Delivery due in 3d 14h",
  },
  {
    step: 2,
    badge: "3 · Work Submitted",
    status: "Under Review",
    note: "Deliverable link + file hash submitted. 48-hour review clock is ticking.",
    walletDelta: "Protected by silence clock",
    progress: 80,
    timer: "Review window: 47h 52m",
  },
  {
    step: 3,
    badge: "4 · Settled",
    status: "Paid to Freelancer",
    note: "Client approved (or stayed silent past window). Funds released instantly.",
    walletDelta: "+$450.00 USDC received",
    progress: 100,
    timer: "Completed · 0 disputes",
  },
];

export function HeroSection() {
  const [step, setStep] = useState(0);
  const [paused, setPaused] = useState(false);
  const [spot, setSpot] = useState({ x: 65, y: 30 });

  useEffect(() => {
    if (paused) return;
    const id = setInterval(() => {
      setStep((s) => (s + 1) % DEAL_STEPS.length);
    }, 3400);
    return () => clearInterval(id);
  }, [paused]);

  const current = DEAL_STEPS[step];

  function handleMove(e: React.MouseEvent<HTMLElement>) {
    const rect = e.currentTarget.getBoundingClientRect();
    setSpot({
      x: ((e.clientX - rect.left) / rect.width) * 100,
      y: ((e.clientY - rect.top) / rect.height) * 100,
    });
  }

  return (
    <section
      onMouseMove={handleMove}
      className="relative overflow-hidden border-b border-white/10 bg-[#08090c] text-white"
    >
      {/* Subtle Architectural Dot Grid */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 opacity-20"
        style={{
          backgroundImage:
            "radial-gradient(rgba(255,255,255,0.28) 1px, transparent 1px)",
          backgroundSize: "28px 28px",
        }}
      />

      {/* Interactive Cursor Spotlight */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 transition-opacity duration-500"
        style={{
          background: `radial-gradient(620px circle at ${spot.x}% ${spot.y}%, rgba(16,185,129,0.12), transparent 55%)`,
        }}
      />

      <div className="relative mx-auto grid max-w-6xl items-center gap-12 px-5 pb-20 pt-16 md:grid-cols-12 md:pb-28 md:pt-24">
        {/* LEFT COPY */}
        <div className="md:col-span-6">
          <div className="animate-hero-1 inline-flex items-center gap-2 rounded-full border border-emerald-400/25 bg-emerald-400/10 px-3.5 py-1.5 font-mono text-[11px] text-emerald-300">
            <span className="relative flex h-2 w-2">
              <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-75" />
              <span className="relative inline-flex h-2 w-2 rounded-full bg-emerald-400" />
            </span>
            Freelance Marketplace · Built-In Escrow
          </div>

          <h1 className="animate-hero-2 mt-6 text-4xl font-bold tracking-[-0.04em] text-white sm:text-6xl sm:leading-[1.03]">
            Great work deserves
            <br />
            <span className="bg-gradient-to-r from-white via-emerald-200 to-emerald-400 bg-clip-text text-transparent">
              guaranteed pay.
            </span>
          </h1>

          <p className="animate-hero-3 mt-6 max-w-lg text-base leading-relaxed text-zinc-400 sm:text-lg">
            Hire skilled freelancers, talk and agree milestones in chat, and pay
            from an instant built-in wallet. Smart contracts make sure nobody
            gets ghosted.
          </p>

          <div className="animate-hero-4 mt-9 flex flex-wrap items-center gap-3">
            <Link
              href="/auth"
              className="group inline-flex items-center gap-2 rounded-xl bg-white px-6 py-3.5 text-sm font-semibold text-black no-underline transition duration-300 hover:-translate-y-0.5 hover:shadow-[0_12px_30px_rgba(255,255,255,0.18)]"
            >
              Start Free with Google
              <span className="transition-transform duration-300 group-hover:translate-x-1">
                →
              </span>
            </Link>

            <Link
              href="/listings"
              className="inline-flex items-center gap-2 rounded-xl border border-white/20 bg-white/[0.04] px-6 py-3.5 text-sm font-medium text-white no-underline transition duration-300 hover:-translate-y-0.5 hover:border-white/45 hover:bg-white/[0.09]"
            >
              Explore Services
            </Link>
          </div>

          {/* Trust Micro-Stats */}
          <div className="animate-hero-4 mt-10 flex flex-wrap items-center gap-x-8 gap-y-3 border-t border-white/10 pt-6 text-xs text-zinc-400">
            <div>
              <span className="block font-mono text-sm font-semibold text-white">0%</span>
              MVP platform fee
            </div>
            <div>
              <span className="block font-mono text-sm font-semibold text-white">1-Click</span>
              In-app wallet setup
            </div>
            <div>
              <span className="block font-mono text-sm font-semibold text-emerald-400">On-Chain</span>
              Deadline &amp; silence rules
            </div>
          </div>
        </div>

        {/* RIGHT: LIVE ANIMATED DEAL / ORDER CARD */}
        <div className="animate-hero-card md:col-span-6">
          <div className="animate-float rounded-2xl border border-white/15 bg-[#111216]/90 p-6 shadow-[0_30px_80px_rgba(0,0,0,0.65)] backdrop-blur-md sm:p-7">
            {/* Header */}
            <div className="flex items-center justify-between border-b border-white/10 pb-4">
              <div className="flex items-center gap-3">
                <div className="flex h-9 w-9 items-center justify-center rounded-full border border-white/15 bg-white/10 text-xs font-bold text-white">
                  KA
                </div>
                <div>
                  <p className="m-0 text-sm font-semibold text-white">
                    Brand &amp; Next.js Build
                  </p>
                  <p className="m-0 text-xs text-zinc-400">
                    Kemi A. ↔ Studio North
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={() => setPaused((p) => !p)}
                className="m-0 rounded-lg border border-white/15 bg-white/5 px-2.5 py-1 font-mono text-[11px] text-zinc-300 transition hover:border-white/35 hover:text-white"
              >
                {paused ? "▶ Play" : "❚❚ Live"}
              </button>
            </div>

            {/* Amount & Status */}
            <div className="mt-5 flex flex-wrap items-center justify-between gap-2">
              <div>
                <p className="m-0 text-xs text-zinc-400">Order Value</p>
                <p className="m-0 mt-0.5 font-mono text-2xl font-bold text-white">
                  $450.00{" "}
                  <span className="text-xs font-normal text-zinc-400">USDC</span>
                </p>
              </div>
              <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-400/30 bg-emerald-400/10 px-3 py-1 font-mono text-xs font-medium text-emerald-300 transition-all duration-300">
                <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
                {current.status}
              </span>
            </div>

            {/* Smooth Progress Bar */}
            <div className="mt-5">
              <div className="h-2 w-full overflow-hidden rounded-full bg-white/10">
                <div
                  className="h-full rounded-full bg-gradient-to-r from-emerald-400 to-white transition-all duration-700 ease-out"
                  style={{ width: `${current.progress}%` }}
                />
              </div>

              <div className="mt-2 flex items-center justify-between font-mono text-[11px] text-zinc-400">
                <span>{current.badge}</span>
                <span>{current.timer}</span>
              </div>
            </div>

            {/* Dynamic Live Explanation Box */}
            <div className="mt-5 rounded-xl border border-white/10 bg-black/40 p-4 transition-all duration-300">
              <p className="m-0 text-sm leading-relaxed text-zinc-200">
                {current.note}
              </p>
              <p className="m-0 mt-2 font-mono text-xs text-emerald-400">
                → {current.walletDelta}
              </p>
            </div>

            {/* Step Pills */}
            <div className="mt-5 grid grid-cols-4 gap-2">
              {DEAL_STEPS.map((item, idx) => (
                <button
                  key={item.step}
                  type="button"
                  onClick={() => {
                    setStep(idx);
                    setPaused(true);
                  }}
                  className={`m-0 rounded-lg border px-2 py-2 text-center font-mono text-[11px] transition ${
                    idx === step
                      ? "border-white bg-white font-semibold text-black"
                      : "border-white/10 bg-white/[0.03] text-zinc-400 hover:border-white/30 hover:text-white"
                  }`}
                >
                  0{idx + 1}
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* Calm Marquee Strip */}
      <div className="overflow-hidden border-t border-white/10 bg-white/[0.02] py-3">
        <div className="animate-marquee font-mono text-xs text-zinc-400">
          {[0, 1].map((dup) => (
            <div key={dup} className="flex shrink-0 items-center gap-8 pr-8">
              <span className="text-emerald-300">● Built-in wallet (no seed phrases)</span>
              <span>•</span>
              <span>Milestone escrow on Stellar Soroban</span>
              <span>•</span>
              <span>Chat + offers in one place</span>
              <span>•</span>
              <span>Missed deadline = instant refund</span>
              <span>•</span>
              <span>Silent client = freelancer still paid</span>
              <span>•</span>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}