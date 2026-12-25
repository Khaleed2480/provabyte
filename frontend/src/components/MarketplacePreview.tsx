"use client";

import Link from "next/link";
import { useState } from "react";

const CATEGORIES = ["All", "Development", "Design", "Motion", "Writing"] as const;

const SAMPLE_LISTINGS = [
  {
    id: "1",
    category: "Development",
    freelancer: "Tunde O.",
    role: "Full-Stack & Next.js Engineer",
    title: "Build a fast Next.js SaaS landing page + API integration",
    price: "$320",
    delivery: "4 days",
    milestones: "2 milestones",
  },
  {
    id: "2",
    category: "Design",
    freelancer: "Amara K.",
    role: "Product & Brand Designer",
    title: "Design a complete brand identity, UI kit & Figma prototype",
    price: "$280",
    delivery: "5 days",
    milestones: "3 milestones",
  },
  {
    id: "3",
    category: "Motion",
    freelancer: "Chidi E.",
    role: "3D & Product Motion Artist",
    title: "Create a 45-second interactive product launch video",
    price: "$240",
    delivery: "3 days",
    milestones: "2 milestones",
  },
  {
    id: "4",
    category: "Writing",
    freelancer: "Zainab M.",
    role: "Technical & Conversion Writer",
    title: "Write launch copy, docs & product onboarding emails",
    price: "$150",
    delivery: "2 days",
    milestones: "1 milestone",
  },
];

export function MarketplacePreview() {
  const [category, setCategory] = useState<(typeof CATEGORIES)[number]>("All");
  const [query, setQuery] = useState("");

  const filtered = SAMPLE_LISTINGS.filter((item) => {
    const matchesCategory = category === "All" || item.category === category;
    const matchesQuery =
      query.trim() === "" ||
      item.title.toLowerCase().includes(query.toLowerCase()) ||
      item.freelancer.toLowerCase().includes(query.toLowerCase()) ||
      item.category.toLowerCase().includes(query.toLowerCase());
    return matchesCategory && matchesQuery;
  });

  return (
    <section className="border-b border-[#e4e4e7] bg-[#f7f7f5] py-20 md:py-24">
      <div className="mx-auto max-w-6xl px-5">
        <div className="flex flex-col justify-between gap-6 md:flex-row md:items-end">
          <div className="max-w-xl">
            <p className="m-0 font-mono text-xs uppercase tracking-widest text-zinc-500">
              The Marketplace
            </p>
            <h2 className="mt-2 text-3xl font-bold tracking-[-0.03em] text-[#09090b] sm:text-5xl">
              Find talent ready to ship.
            </h2>
            <p className="mt-3 text-[15px] leading-relaxed text-zinc-600">
              Browse services posted by freelancers, open a chat to agree terms,
              and fund only when you’re ready.
            </p>
          </div>

          <Link
            href="/listings"
            className="inline-flex items-center gap-2 self-start rounded-xl border border-zinc-300 bg-white px-4 py-2.5 text-xs font-semibold text-black no-underline transition hover:border-black md:self-auto"
          >
            View all listings →
          </Link>
        </div>

        {/* Search + Category Filter Bar */}
        <div className="mt-10 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex flex-wrap gap-2">
            {CATEGORIES.map((cat) => {
              const active = category === cat;
              return (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setCategory(cat)}
                  className={`m-0 rounded-full border px-4 py-1.5 text-xs font-semibold transition ${
                    active
                      ? "border-black bg-black text-white"
                      : "border-zinc-300 bg-white text-zinc-700 hover:border-black hover:bg-zinc-50"
                  }`}
                >
                  {cat}
                </button>
              );
            })}
          </div>

          <div className="w-full sm:w-64">
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search skills or services..."
              aria-label="Search sample services"
              className="m-0 w-full rounded-xl border border-zinc-300 bg-white px-3.5 py-2 text-sm text-black placeholder:text-zinc-400 focus:border-black"
            />
          </div>
        </div>

        {/* Service Cards Grid */}
        {filtered.length === 0 ? (
          <div className="mt-8 rounded-2xl border border-dashed border-zinc-300 bg-white p-10 text-center text-sm text-zinc-500">
            No matching sample services for &ldquo;{query}&rdquo;. Try clearing
            the search filter.
          </div>
        ) : (
          <div className="mt-8 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {filtered.map((item) => (
              <Link
                key={item.id}
                href="/listings"
                className="group flex flex-col justify-between rounded-2xl border border-zinc-200 bg-white p-5 no-underline transition duration-300 hover:-translate-y-1 hover:border-black hover:shadow-[0_14px_34px_rgba(0,0,0,0.06)]"
              >
                <div>
                  <div className="flex items-center justify-between">
                    <span className="rounded-md bg-zinc-100 px-2.5 py-1 font-mono text-[11px] font-medium text-zinc-700">
                      {item.category}
                    </span>
                    <span className="font-mono text-[11px] text-emerald-700">
                      {item.milestones}
                    </span>
                  </div>

                  <h3 className="mt-4 text-base font-bold leading-snug text-[#09090b] group-hover:underline">
                    {item.title}
                  </h3>

                  <div className="mt-4 flex items-center gap-2.5">
                    <span className="flex h-7 w-7 items-center justify-center rounded-full bg-zinc-900 text-[11px] font-bold text-white">
                      {item.freelancer.slice(0, 2).toUpperCase()}
                    </span>
                    <div>
                      <p className="m-0 text-xs font-semibold text-zinc-900">
                        {item.freelancer}
                      </p>
                      <p className="m-0 text-[11px] text-zinc-500">{item.role}</p>
                    </div>
                  </div>
                </div>

                <div className="mt-6 flex items-center justify-between border-t border-zinc-100 pt-4">
                  <div>
                    <span className="block text-[10px] uppercase tracking-wider text-zinc-400">
                      Starting at
                    </span>
                    <span className="font-mono text-base font-bold text-black">
                      {item.price}
                    </span>
                  </div>
                  <span className="font-mono text-xs text-zinc-500">
                    {item.delivery} →
                  </span>
                </div>
              </Link>
            ))}
          </div>
        )}
      </div>
    </section>
  );
}