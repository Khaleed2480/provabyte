"use client";

import { useState } from "react";

const CHECKS = [
  {
    id: "01",
    tag: "offer / terms",
    title: "Terms locked in hash",
    summary:
      "Milestones, amounts, deadlines, and review window are fingerprinted on-chain before funding.",
    detail: "No silent edits after the client pays.",
    badge: "immutable",
  },
  {
    id: "02",
    tag: "escrow / lock",
    title: "Funds held by contract",
    summary:
      "USDC moves from the client's in-app wallet straight into the Soroban escrow contract.",
    detail:
      "Neither the client, freelancer, nor website can withdraw unilaterally.",
    badge: "locked",
  },
  {
    id: "03",
    tag: "delivery / timer",
    title: "Silence has a clock",
    summary:
      "Once work is submitted, the review window counts down live. Missed deadlines refund on click.",
    detail: "Clients cannot stall payouts by disappearing.",
    badge: "timed",
  },
  {
    id: "04",
    tag: "arbiter / split",
    title: "Fair dispute resolution",
    summary:
      "If either side disputes inside the review window, funds freeze and an arbiter reviews the chat + delivery.",
    detail: "Arbiter split always sums to 100% of the milestone.",
    badge: "protected",
  },
];

export function EscrowChecks() {
  const [active, setActive] = useState(0);
  const current = CHECKS[active];

  return (
    <section className="border-b border-[#e4e4e7] bg-[#f6f6f4] py-20 md:py-24">
      <div className="mx-auto max-w-5xl px-5">
        <div className="max-w-xl">
          <h2 className="text-3xl font-semibold tracking-[-0.03em] text-[#09090b] sm:text-4xl">
            Four rules,
            <br />
            one escrow.
          </h2>
          <p className="mt-4 text-[15px] leading-relaxed text-[#52525b]">
            Every job runs through the same on-chain rules. Pick a step to see
            how your money stays protected from chat to payout.
          </p>
        </div>

        <div className="mt-10 grid gap-6 md:grid-cols-12 md:items-start">
          {/* Selector List */}
          <div className="flex flex-col gap-2 md:col-span-5">
            {CHECKS.map((item, idx) => {
              const isSelected = idx === active;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActive(idx)}
                  className={`m-0 flex w-full items-center justify-between rounded-xl border px-4 py-3.5 text-left transition ${
                    isSelected
                      ? "border-[#09090b] bg-[#09090b] text-white"
                      : "border-[#e4e4e7] bg-white text-[#09090b] hover:border-zinc-400 hover:bg-white"
                  }`}
                >
                  <div className="flex items-center gap-3">
                    <span className="font-mono text-xs text-zinc-400">
                      {item.id}
                    </span>
                    <span className="text-sm font-medium">{item.title}</span>
                  </div>
                  <span
                    className={`font-mono text-[11px] ${
                      isSelected ? "text-emerald-400" : "text-emerald-600"
                    }`}
                  >
                    ✓ {item.badge}
                  </span>
                </button>
              );
            })}
          </div>

          {/* Active Card Display */}
          <div className="rounded-2xl border border-[#09090b] bg-[#09090b] p-7 text-white md:col-span-7 md:p-8">
            <div className="flex items-center justify-between border-b border-white/10 pb-4">
              <span className="font-mono text-xs text-zinc-400">
                {current.tag}
              </span>
              <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-2.5 py-0.5 font-mono text-[11px] text-emerald-400">
                <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
                {current.badge}
              </span>
            </div>

            <h3 className="mt-6 text-2xl font-medium tracking-tight text-white">
              {current.title}
            </h3>
            <p className="mt-3 text-[15px] leading-relaxed text-zinc-300">
              {current.summary}
            </p>

            <div className="mt-8 rounded-xl border border-white/10 bg-white/[0.04] p-4 font-mono text-xs text-zinc-300">
              ✓ pass — {current.detail}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}