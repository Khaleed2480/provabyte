"use client";

import Link from "next/link";
import { useState } from "react";

const TABS = [
  {
    id: "chat",
    label: "1. Chat & Offer",
    title: "Negotiate and lock deals inside the conversation.",
    body: "Stop juggling WhatsApp chats, invoices, and separate payment links. Agree scope in chat, send a milestone offer right inside the thread, and track delivery in one place.",
  },
  {
    id: "wallet",
    label: "2. Built-In Wallet",
    title: "Sign in with Google. Pay without extensions.",
    body: "New clients don’t have to install browser extensions or learn seed phrases. Provabyte provisions a ready-to-use testnet wallet at sign-up—while letting crypto pros link Varial anytime.",
  },
  {
    id: "protection",
    label: "3. Silence Protection",
    title: "Deadlines and review clocks enforce fairness.",
    body: "If a freelancer misses a deadline with nothing submitted, the client gets a refund. If a client goes quiet after delivery, the freelancer still gets paid when the review window closes.",
  },
] as const;

export function WorkspaceTabs() {
  const [active, setActive] = useState<(typeof TABS)[number]["id"]>("chat");
  const [fundedDemo, setFundedDemo] = useState(false);

  const current = TABS.find((t) => t.id === active)!;

  return (
    <section className="border-b border-[#e4e4e7] bg-white py-20 md:py-24">
      <div className="mx-auto max-w-page px-gutter">
        <div className="max-w-2xl">
          <p className="m-0 font-mono text-xs uppercase tracking-widest text-zinc-500">
            Inside Provabyte
          </p>
          <h2 className="mt-2 text-3xl font-bold tracking-[-0.03em] text-[#09090b] sm:text-5xl">
            Everything built around trust.
          </h2>
        </div>

        {/* Interactive Tab Selector */}
        <div className="mt-10 flex flex-wrap gap-2 border-b border-zinc-200 pb-4">
          {TABS.map((tab) => {
            const isSelected = tab.id === active;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActive(tab.id)}
                className={`m-0 rounded-xl border px-4 py-2.5 text-xs font-semibold transition ${
                  isSelected
                    ? "border-black bg-black text-white"
                    : "border-zinc-200 bg-[#f7f7f5] text-zinc-700 hover:border-black hover:bg-white"
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>

        {/* Tab Stage */}
        <div className="mt-10 grid items-center gap-10 lg:grid-cols-12">
          <div className="lg:col-span-5">
            <h3 className="text-2xl font-bold tracking-tight text-[#09090b] sm:text-3xl">
              {current.title}
            </h3>
            <p className="mt-4 text-[15px] leading-relaxed text-zinc-600">
              {current.body}
            </p>
            <div className="mt-7">
              <Link
                href={
                  active === "wallet"
                    ? "/wallet"
                    : active === "chat"
                    ? "/messages"
                    : "/escrow"
                }
                className="inline-flex items-center gap-2 rounded-xl bg-black px-5 py-3 text-xs font-semibold text-white no-underline transition hover:bg-zinc-800"
              >
                {active === "wallet" && "Open Built-In Wallet →"}
                {active === "chat" && "Open Messages & Offers →"}
                {active === "protection" && "See Interactive Escrow Rules →"}
              </Link>
            </div>
          </div>

          <div className="rounded-2xl border border-zinc-200 bg-[#f7f7f5] p-6 sm:p-8 lg:col-span-7">
            {active === "chat" && (
              <div className="space-y-3.5">
                <div className="max-w-[82%] rounded-2xl rounded-tl-sm border border-zinc-200 bg-white px-4 py-3 text-sm text-zinc-800">
                  Hi! I need the 3-screen mobile UI + interactive prototype by Thursday.
                </div>
                <div className="ml-auto max-w-[82%] rounded-2xl rounded-tr-sm bg-black px-4 py-3 text-sm text-white">
                  Deal. Here is the milestone offer locked with escrow:
                </div>
                <div className="rounded-2xl border border-black/15 bg-white p-5 shadow-sm">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold uppercase tracking-wider text-zinc-500">
                      Milestone Offer
                    </span>
                    <span className="font-mono text-sm font-bold text-black">
                      $280.00 USDC
                    </span>
                  </div>
                  <p className="mt-1.5 text-xs text-zinc-500">
                    Delivery: 4 days · Review window: 48 hours
                  </p>
                  <div className="mt-4 flex items-center gap-2.5">
                    <button
                      type="button"
                      onClick={() => setFundedDemo((v) => !v)}
                      className={`m-0 rounded-xl border-0 px-4 py-2 text-xs font-semibold text-white transition ${
                        fundedDemo
                          ? "bg-emerald-600 hover:bg-emerald-700"
                          : "bg-black hover:bg-zinc-800"
                      }`}
                    >
                      {fundedDemo ? "✓ Funded in Escrow" : "Try Click: Accept & Fund"}
                    </button>
                    <span className="font-mono text-[11px] text-zinc-500">
                      {fundedDemo ? "Wallet balance updated" : "Instant lock"}
                    </span>
                  </div>
                </div>
              </div>
            )}

            {active === "wallet" && (
              <div className="rounded-2xl border border-zinc-200 bg-white p-6">
                <div className="flex items-center justify-between border-b border-zinc-100 pb-4">
                  <div>
                    <p className="m-0 text-xs text-zinc-500">Provabyte Wallet</p>
                    <p className="m-0 mt-1 font-mono text-3xl font-bold text-black">
                      {fundedDemo ? "960.00" : "1,240.00"}{" "}
                      <span className="text-sm font-normal text-zinc-500">USDC</span>
                    </p>
                  </div>
                  <span className="rounded-full bg-emerald-50 px-3 py-1 font-mono text-xs font-semibold text-emerald-700">
                    ✓ Ready
                  </span>
                </div>
                <div className="mt-5 grid gap-3 sm:grid-cols-2">
                  <div className="rounded-xl border border-zinc-200 bg-[#f7f7f5] p-3.5">
                    <p className="m-0 text-xs font-semibold text-black">
                      Auto-Provisioned
                    </p>
                    <p className="m-0 mt-1 text-xs text-zinc-600">
                      XLM gas reserve &amp; USDC trustline configured automatically.
                    </p>
                  </div>
                  <div className="rounded-xl border border-zinc-200 bg-[#f7f7f5] p-3.5">
                    <p className="m-0 text-xs font-semibold text-black">
                      Optional Varial Link
                    </p>
                    <p className="m-0 mt-1 text-xs text-zinc-600">
                      Already use a Stellar wallet? Switch modes anytime.
                    </p>
                  </div>
                </div>
              </div>
            )}

            {active === "protection" && (
              <div className="space-y-4">
                <div className="rounded-xl border border-zinc-200 bg-white p-4">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-black">
                      Case A: Missed Deadline (No Delivery)
                    </span>
                    <span className="rounded bg-zinc-900 px-2 py-0.5 font-mono text-[10px] text-white">
                      CLIENT REFUNDED
                    </span>
                  </div>
                  <p className="m-0 mt-2 text-xs text-zinc-600">
                    Client clicks Refund for that milestone and receives 100% of
                    those locked funds back.
                  </p>
                </div>
                <div className="rounded-xl border border-zinc-200 bg-white p-4">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-black">
                      Case B: Client Goes Quiet After Delivery
                    </span>
                    <span className="rounded bg-emerald-600 px-2 py-0.5 font-mono text-[10px] text-white">
                      FREELANCER PAID
                    </span>
                  </div>
                  <p className="m-0 mt-2 text-xs text-zinc-600">
                    Once the review countdown ends with no dispute, the
                    freelancer clicks Claim and gets paid.
                  </p>
                </div>
                <div className="rounded-xl border border-zinc-200 bg-white p-4">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-black">
                      Case C: Disagreement Inside Review Window
                    </span>
                    <span className="rounded bg-zinc-200 px-2 py-0.5 font-mono text-[10px] text-black">
                      ARBITER SPLIT
                    </span>
                  </div>
                  <p className="m-0 mt-2 text-xs text-zinc-600">
                    Funds freeze while a neutral arbiter checks the saved chat
                    history and delivery proof.
                  </p>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}