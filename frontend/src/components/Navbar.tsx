"use client";

import Link from "next/link";
import { useState } from "react";

export function Navbar() {
  const [menuOpen, setMenuOpen] = useState(false);

  return (
    <header className="sticky top-0 z-50 border-b border-white/10 bg-[#08090c]/85 backdrop-blur-xl">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-5">
        <Link href="/" className="group flex items-center gap-2.5 text-white no-underline">
          <span className="flex h-7 w-7 items-center justify-center rounded-lg border border-emerald-400/40 bg-emerald-400/10 font-mono text-xs font-bold text-emerald-300 transition duration-300 group-hover:scale-105 group-hover:bg-emerald-400 group-hover:text-black">
            P
          </span>
          <span className="text-[15px] font-semibold tracking-tight">Provabyte</span>
        </Link>

        <nav className="hidden items-center gap-7 text-xs font-medium text-zinc-400 md:flex">
          <Link href="/listings" className="text-zinc-400 no-underline transition hover:text-white">
            Find Talent
          </Link>
          <Link href="/messages" className="text-zinc-400 no-underline transition hover:text-white">
            Messages
          </Link>
          <Link href="/agreements" className="text-zinc-400 no-underline transition hover:text-white">
            Agreements
          </Link>
          <Link href="/escrow" className="text-zinc-400 no-underline transition hover:text-white">
            How Escrow Works
          </Link>
        </nav>

        <div className="flex items-center gap-2.5">
          <Link
            href="/wallet"
            className="hidden rounded-lg border border-white/15 bg-white/[0.04] px-3 py-1.5 text-xs font-medium text-zinc-200 no-underline transition hover:border-white/35 hover:bg-white/[0.09] sm:inline-flex"
          >
            Wallet
          </Link>

          <Link
            href="/auth"
            className="rounded-lg bg-white px-3.5 py-1.5 text-xs font-semibold text-black no-underline transition hover:bg-zinc-200"
          >
            Get Started
          </Link>

          <button
            type="button"
            onClick={() => setMenuOpen((prev) => !prev)}
            aria-label="Toggle navigation menu"
            className="m-0 flex h-8 w-8 items-center justify-center rounded-lg border border-white/15 bg-white/[0.04] p-0 text-zinc-200 transition hover:border-white/35 hover:bg-white/10"
          >
            <svg
              className={`h-4 w-4 transition-transform duration-300 ${menuOpen ? "rotate-90" : ""}`}
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.75"
            >
              {menuOpen ? (
                <path d="M18 6L6 18M6 6l12 12" strokeLinecap="round" />
              ) : (
                <path d="M4 7h16M4 12h16M4 17h16" strokeLinecap="round" />
              )}
            </svg>
          </button>
        </div>
      </div>

      {/* Smooth Animated Mobile / Full Menu */}
      <div
        className={`grid transition-all duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] ${
          menuOpen ? "grid-rows-[1fr] opacity-100" : "grid-rows-[0fr] opacity-0"
        }`}
      >
        <div className="overflow-hidden border-t border-white/10 bg-[#08090c]">
          <nav className="mx-auto grid max-w-6xl gap-2 px-5 py-4 sm:grid-cols-2 md:grid-cols-3">
            {[
              { label: "Find Talent", sub: "Browse freelancer services", href: "/listings" },
              { label: "Messages & Offers", sub: "Negotiate and fund in chat", href: "/messages" },
              { label: "Built-In Wallet", sub: "USDC balance & test funds", href: "/wallet" },
              { label: "My Agreements", sub: "Active milestone contracts", href: "/agreements" },
              { label: "How Escrow Works", sub: "Interactive clause walkthrough", href: "/escrow" },
              { label: "Arbiter Panel", sub: "Neutral dispute queue", href: "/arbiter" },
            ].map((item) => (
              <Link
                key={item.href}
                href={item.href}
                onClick={() => setMenuOpen(false)}
                className="group rounded-xl border border-white/10 bg-white/[0.03] px-4 py-3 no-underline transition hover:border-emerald-400/40 hover:bg-white/[0.07]"
              >
                <p className="m-0 text-sm font-semibold text-white">{item.label}</p>
                <p className="m-0 mt-0.5 text-xs text-zinc-400 group-hover:text-zinc-300">
                  {item.sub}
                </p>
              </Link>
            ))}
          </nav>
        </div>
      </div>
    </header>
  );
}