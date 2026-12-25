"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { Navbar } from "@/components/Navbar";
import {
  fetchListings,
  fetchMyListings,
  type ListingQuery,
  type ServiceListing,
} from "@/lib/marketplace";

const CATEGORIES = [
  "All",
  "Development",
  "Design",
  "Motion",
  "Writing",
  "Marketing",
  "AI & Data",
];

export default function ListingsPage() {
  const [view, setView] = useState<"all" | "mine">("all");
  const [q, setQ] = useState("");
  const [category, setCategory] = useState("All");
  const [maxPrice, setMaxPrice] = useState("");
  const [maxDays, setMaxDays] = useState("");
  const [sort, setSort] = useState<ListingQuery["sort"]>("newest");

  const [listings, setListings] = useState<ServiceListing[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  async function load() {
    setLoading(true);
    setError("");
    try {
      if (view === "mine") {
        const res = await fetchMyListings();
        setListings(res.listings);
      } else {
        const res = await fetchListings({
          q,
          category,
          maxPrice,
          maxDays,
          sort,
        });
        setListings(res.listings);
      }
    } catch (err) {
      setListings([]);
      setError(
        err instanceof Error
          ? err.message
          : "Could not load listings from backend."
      );
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    const timer = setTimeout(() => {
      load();
    }, 180);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [view, q, category, maxPrice, maxDays, sort]);

  function resetFilters() {
    setQ("");
    setCategory("All");
    setMaxPrice("");
    setMaxDays("");
    setSort("newest");
  }

  return (
    <div className="min-h-screen bg-[#f7f7f5] text-[#09090b]">
      <Navbar />

      <main className="mx-auto max-w-6xl px-5 py-10 md:py-14">
        {/* Header */}
        <div className="flex flex-wrap items-end justify-between gap-4 border-b border-zinc-200 pb-6">
          <div>
            <p className="m-0 font-mono text-xs uppercase tracking-widest text-zinc-500">
              Marketplace
            </p>
            <h1 className="mt-1 text-3xl font-bold tracking-tight sm:text-4xl">
              Browse freelancer services
            </h1>
            <p className="mt-2 text-sm text-zinc-600">
              Pick a service, agree terms in chat, and pay safely with escrow.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <div className="flex rounded-xl border border-zinc-200 bg-white p-1">
              <button
                type="button"
                onClick={() => setView("all")}
                className={`m-0 rounded-lg border-0 px-3.5 py-1.5 text-xs font-semibold transition ${
                  view === "all"
                    ? "bg-black text-white"
                    : "bg-transparent text-zinc-600 hover:bg-transparent hover:text-black"
                }`}
              >
                All Services
              </button>
              <button
                type="button"
                onClick={() => setView("mine")}
                className={`m-0 rounded-lg border-0 px-3.5 py-1.5 text-xs font-semibold transition ${
                  view === "mine"
                    ? "bg-black text-white"
                    : "bg-transparent text-zinc-600 hover:bg-transparent hover:text-black"
                }`}
              >
                My Listings
              </button>
            </div>

            <Link
              href="/listings/new"
              className="rounded-xl bg-black px-4 py-2.5 text-xs font-semibold text-white no-underline transition hover:bg-zinc-800"
            >
              + Post a Service
            </Link>
          </div>
        </div>

        {/* Search & Filters (shown in All Services view) */}
        {view === "all" && (
          <div className="mt-6 space-y-4">
            <div className="grid gap-3 md:grid-cols-12">
              <div className="md:col-span-5">
                <input
                  type="search"
                  value={q}
                  onChange={(e) => setQ(e.target.value)}
                  placeholder="Search by skill, title, or keyword..."
                  className="m-0 rounded-xl border border-zinc-300 bg-white px-4 py-2.5 text-sm"
                />
              </div>

              <div className="md:col-span-2">
                <select
                  value={maxPrice}
                  onChange={(e) => setMaxPrice(e.target.value)}
                  aria-label="Maximum price"
                  className="w-full rounded-xl border border-zinc-300 bg-white px-3 py-2.5 text-sm font-medium text-black"
                >
                  <option value="">Any price</option>
                  <option value="100">Up to $100</option>
                  <option value="300">Up to $300</option>
                  <option value="500">Up to $500</option>
                  <option value="1000">Up to $1,000</option>
                </select>
              </div>

              <div className="md:col-span-2">
                <select
                  value={maxDays}
                  onChange={(e) => setMaxDays(e.target.value)}
                  aria-label="Maximum delivery time"
                  className="w-full rounded-xl border border-zinc-300 bg-white px-3 py-2.5 text-sm font-medium text-black"
                >
                  <option value="">Any delivery</option>
                  <option value="3">Up to 3 days</option>
                  <option value="7">Up to 7 days</option>
                  <option value="14">Up to 14 days</option>
                </select>
              </div>

              <div className="md:col-span-3">
                <select
                  value={sort}
                  onChange={(e) =>
                    setSort(e.target.value as ListingQuery["sort"])
                  }
                  aria-label="Sort listings"
                  className="w-full rounded-xl border border-zinc-300 bg-white px-3 py-2.5 text-sm font-medium text-black"
                >
                  <option value="newest">Sort: Newest</option>
                  <option value="price_asc">Price: Low to High</option>
                  <option value="price_desc">Price: High to Low</option>
                  <option value="fastest">Fastest Delivery</option>
                </select>
              </div>
            </div>

            {/* Category Chips */}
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
          </div>
        )}

        {/* Content State */}
        <div className="mt-8">
          {loading ? (
            <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
              {[1, 2, 3].map((n) => (
                <div
                  key={n}
                  className="h-56 animate-pulse rounded-2xl border border-zinc-200 bg-white p-6"
                />
              ))}
            </div>
          ) : error ? (
            <div className="rounded-2xl border border-zinc-200 bg-white p-8 text-center">
              <p className="m-0 text-sm font-semibold text-rose-700">{error}</p>
              <p className="mt-1 text-xs text-zinc-500">
                {view === "mine"
                  ? "Make sure you are signed in to view your own listings."
                  : "Check that your backend /api/listings endpoint is running."}
              </p>
              <button
                type="button"
                onClick={load}
                className="m-0 mt-4 rounded-xl border border-zinc-300 bg-white px-4 py-2 text-xs font-semibold text-black hover:border-black hover:bg-zinc-50"
              >
                Retry
              </button>
            </div>
          ) : listings.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-zinc-300 bg-white p-12 text-center">
              <h2 className="text-lg font-bold text-black">
                {view === "mine"
                  ? "You haven't posted any services yet"
                  : "No services match your search"}
              </h2>
              <p className="mx-auto mt-2 max-w-md text-sm text-zinc-600">
                {view === "mine"
                  ? "Create your first listing so clients can discover you, chat, and fund milestone offers."
                  : "Try removing a price or delivery filter, or search with a broader keyword."}
              </p>
              {view === "mine" ? (
                <Link
                  href="/listings/new"
                  className="mt-5 inline-flex rounded-xl bg-black px-5 py-2.5 text-xs font-semibold text-white no-underline hover:bg-zinc-800"
                >
                  + Post a Service
                </Link>
              ) : (
                <button
                  type="button"
                  onClick={resetFilters}
                  className="m-0 mt-5 rounded-xl border border-black bg-white px-5 py-2.5 text-xs font-semibold text-black hover:bg-zinc-100"
                >
                  Clear all filters
                </button>
              )}
            </div>
          ) : (
            <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
              {listings.map((item) => (
                <Link
                  key={item.id}
                  href={`/listings/${item.id}`}
                  className="group flex flex-col justify-between rounded-2xl border border-zinc-200 bg-white p-6 no-underline transition duration-300 hover:-translate-y-1 hover:border-black hover:shadow-[0_14px_34px_rgba(0,0,0,0.06)]"
                >
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <span className="rounded-md bg-zinc-100 px-2.5 py-1 font-mono text-[11px] font-medium text-zinc-700">
                        {item.category}
                      </span>
                      {item.status === "paused" ? (
                        <span className="rounded-full border border-amber-300 bg-amber-50 px-2.5 py-0.5 font-mono text-[10px] font-semibold text-amber-800">
                          Paused
                        </span>
                      ) : (
                        <span className="font-mono text-[11px] text-zinc-500">
                          {item.deliveryDays}d delivery
                        </span>
                      )}
                    </div>

                    <h3 className="mt-4 text-lg font-bold leading-snug text-black group-hover:underline">
                      {item.title}
                    </h3>

                    <p className="mt-2 line-clamp-2 text-xs leading-relaxed text-zinc-600">
                      {item.description}
                    </p>
                  </div>

                  <div className="mt-6 flex items-center justify-between border-t border-zinc-100 pt-4">
                    <div className="flex items-center gap-2">
                      <span className="flex h-7 w-7 items-center justify-center rounded-full bg-zinc-900 text-[11px] font-bold text-white">
                        {item.freelancer.displayName.slice(0, 2).toUpperCase()}
                      </span>
                      <span className="text-xs font-semibold text-zinc-800">
                        {item.freelancer.displayName}
                      </span>
                    </div>

                    <span className="font-mono text-sm font-bold text-black">
                      ${item.startingPriceUsdc}
                    </span>
                  </div>
                </Link>
              ))}
            </div>
          )}
        </div>
      </main>
    </div>
  );
}