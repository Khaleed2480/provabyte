import Link from "next/link";
import { Navbar } from "@/components/Navbar";
import { HeroSection } from "@/components/HeroSection";
import { MarketplacePreview } from "@/components/MarketplacePreview";
import { EscrowOrbit } from "@/components/EscrowOrbit";
import { WorkspaceTabs } from "@/components/WorkspaceTabs";
import { PlatformGuide } from "@/components/PlatformGuide";
import { Reveal } from "@/components/Reveal";

export default function HomePage() {
  return (
    <div className="min-h-screen bg-[#f7f7f5] text-[#09090b]">
      <Navbar />

      {/* 1. Split Kinetic Hero + Animated Live Deal Card + Marquee */}
      <HeroSection />

      {/* 2. Marketplace Discovery Preview (Search + Categories + Listings) */}
      <Reveal>
        <MarketplacePreview />
      </Reveal>

      {/* 3. Draggable 3D Orbital Ring ("Five checks, one contract") */}
      <EscrowOrbit />

      {/* 4. Interactive Workspace Tabs (Chat + Built-In Wallet + Fairness) */}
      <Reveal delay={60}>
        <WorkspaceTabs />
      </Reveal>

      {/* 5. Informative PRD Guide (6-Step Flow + Money Rules + Architecture) */}
      <Reveal delay={60}>
        <PlatformGuide />
      </Reveal>

      {/* 6. Built For Freelancers vs. Clients */}
      <section className="bg-white py-20 md:py-24">
        <div className="mx-auto max-w-6xl px-5">
          <Reveal>
            <div className="grid gap-6 md:grid-cols-2">
              <div className="rounded-2xl border border-zinc-200 bg-[#f7f7f5] p-8 transition duration-300 hover:-translate-y-1 hover:border-black">
                <span className="font-mono text-xs uppercase tracking-widest text-zinc-500">
                  For Freelancers
                </span>
                <h3 className="mt-3 text-2xl font-bold tracking-tight text-[#09090b]">
                  Deliver great work, never chase an invoice.
                </h3>
                <p className="mt-3 text-sm leading-relaxed text-zinc-600">
                  Post your service, agree milestones in chat, and start working
                  only once the client funds the contract. Even if they go
                  silent after delivery, the clock pays you.
                </p>
                <Link
                  href="/auth"
                  className="mt-6 inline-flex items-center gap-2 rounded-xl bg-black px-5 py-2.5 text-xs font-semibold text-white no-underline transition hover:bg-zinc-800"
                >
                  Post a service →
                </Link>
              </div>

              <div className="rounded-2xl border border-zinc-200 bg-[#f7f7f5] p-8 transition duration-300 hover:-translate-y-1 hover:border-black">
                <span className="font-mono text-xs uppercase tracking-widest text-zinc-500">
                  For Clients
                </span>
                <h3 className="mt-3 text-2xl font-bold tracking-tight text-[#09090b]">
                  Hire anywhere without risking upfront cash.
                </h3>
                <p className="mt-3 text-sm leading-relaxed text-zinc-600">
                  Pay straight from your built-in wallet in seconds. Your money
                  stays locked until work arrives—and if a deadline is missed,
                  you get a refund for that milestone.
                </p>
                <Link
                  href="/listings"
                  className="mt-6 inline-flex items-center gap-2 rounded-xl border border-black bg-white px-5 py-2.5 text-xs font-semibold text-black no-underline transition hover:bg-zinc-100"
                >
                  Browse freelancers →
                </Link>
              </div>
            </div>
          </Reveal>
        </div>
      </section>

      {/* 7. Closing Emotional CTA + Footer */}
      <section className="border-t border-white/10 bg-[#08090c] py-20 text-white">
        <div className="mx-auto max-w-6xl px-5 text-center">
          <Reveal>
            <p className="m-0 font-mono text-xs uppercase tracking-widest text-emerald-400">
              Testnet MVP · Open to try
            </p>
            <h2 className="mx-auto mt-3 max-w-2xl text-3xl font-bold tracking-[-0.03em] sm:text-5xl">
              Your next project shouldn’t depend on a handshake.
            </h2>
            <p className="mx-auto mt-4 max-w-lg text-sm leading-relaxed text-zinc-400 sm:text-base">
              Create an account, get free test USDC in your built-in wallet, and
              test the full loop in minutes.
            </p>
            <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
              <Link
                href="/auth"
                className="rounded-xl bg-white px-6 py-3.5 text-sm font-semibold text-black no-underline transition hover:bg-zinc-200"
              >
                Create Free Account
              </Link>
              <Link
                href="/wallet"
                className="rounded-xl border border-white/20 px-6 py-3.5 text-sm font-medium text-white no-underline transition hover:border-white/45 hover:bg-white/5"
              >
                Open Built-In Wallet
              </Link>
              <Link
                href="/escrow"
                className="rounded-xl px-5 py-3.5 text-sm font-medium text-zinc-400 no-underline transition hover:text-white"
              >
                View Escrow Demo →
              </Link>
            </div>
          </Reveal>
        </div>
      </section>

      <footer className="border-t border-white/10 bg-[#08090c] py-10 text-zinc-500">
        <div className="mx-auto flex max-w-6xl flex-col justify-between gap-6 px-5 sm:flex-row sm:items-center">
          <p className="m-0 text-xs">
            <strong className="text-zinc-200">Provabyte</strong> · Stellar
            Soroban Testnet · Unaudited Beta
          </p>
          <div className="flex flex-wrap gap-5 text-xs">
            <Link href="/listings" className="text-zinc-400 no-underline hover:text-white">
              Listings
            </Link>
            <Link href="/messages" className="text-zinc-400 no-underline hover:text-white">
              Messages
            </Link>
            <Link href="/wallet" className="text-zinc-400 no-underline hover:text-white">
              Wallet
            </Link>
            <Link href="/agreements" className="text-zinc-400 no-underline hover:text-white">
              Agreements
            </Link>
            <Link href="/escrow" className="text-zinc-400 no-underline hover:text-white">
              Escrow Demo
            </Link>
          </div>
        </div>
      </footer>
    </div>
  );
}