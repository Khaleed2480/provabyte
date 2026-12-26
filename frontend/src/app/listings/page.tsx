"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Suspense, useEffect, useState } from "react";
import { ListingGrid } from "@/components/market/ListingCard";
import { errorMessage } from "@/lib/http";
import { CATEGORIES, fetchListings, fetchMyListings, type ListingQuery, type ServiceListing } from "@/lib/marketplace";
import { useSession } from "@/lib/session";

const NO_FILTERS = { q: "", category: "All", maxPrice: "", maxDays: "", sort: "newest" as ListingQuery["sort"] };

function Listings() {
  const wanted = useSearchParams().get("category");
  const { user } = useSession();
  const [mine, setMine] = useState(false);
  const [filters, setFilters] = useState({ ...NO_FILTERS, category: wanted && CATEGORIES.includes(wanted) ? wanted : "All" });
  const [listings, setListings] = useState<ServiceListing[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);
  const showMine = mine && user !== null;

  // The last results stay on screen while new ones load, and late answers are ignored.
  useEffect(() => {
    let stale = false;
    const timer = setTimeout(async () => {
      try {
        const res = await (showMine ? fetchMyListings() : fetchListings(filters));
        if (stale) return;
        setListings(res.listings);
        setError(null);
      } catch (e) {
        if (!stale) setError(errorMessage(e, "Services could not load."));
      }
    }, 200);
    return () => {
      stale = true;
      clearTimeout(timer);
    };
  }, [filters, showMine, attempt]);

  const set = (change: Partial<typeof filters>) => setFilters((f) => ({ ...f, ...change }));
  const filtered = JSON.stringify(filters) !== JSON.stringify(NO_FILTERS);
  const count = listings?.length ?? 0;

  return (
    <main className="shell">
      <div className="flex flex-wrap items-end justify-between gap-x-6 gap-y-2">
        <div>
          <h1 className="page-title">Find talent</h1>
          <p className="lede">Pick a service, agree the terms in chat, and pay through escrow.</p>
        </div>
        {user?.role !== "client" && (
          <Link href="/listings/new" className="btn mb-6">
            Post a service
          </Link>
        )}
      </div>

      {user?.role === "freelancer" && (
        <div className="pick mb-5" role="group" aria-label="Which services">
          <button type="button" aria-pressed={!mine} onClick={() => setMine(false)}>
            All services
          </button>
          <button type="button" aria-pressed={mine} onClick={() => setMine(true)}>
            My services
          </button>
        </div>
      )}

      {!showMine && (
        <search className="block border-y border-line py-5">
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-[2fr_1fr_1fr_1fr]">
            <label className="m-0 col-span-2 sm:col-span-3 lg:col-span-1">
              Search
              <input type="search" value={filters.q} onChange={(e) => set({ q: e.target.value })} placeholder="Skill, title or keyword" />
            </label>
            <label className="m-0">
              Price
              <select value={filters.maxPrice} onChange={(e) => set({ maxPrice: e.target.value })}>
                <option value="">Any price</option>
                {[100, 300, 500, 1000].map((n) => (
                  <option key={n} value={n}>
                    Up to {n.toLocaleString("en")} USDC
                  </option>
                ))}
              </select>
            </label>
            <label className="m-0">
              Delivery
              <select value={filters.maxDays} onChange={(e) => set({ maxDays: e.target.value })}>
                <option value="">Any time</option>
                {[3, 7, 14].map((n) => (
                  <option key={n} value={n}>
                    Up to {n} days
                  </option>
                ))}
              </select>
            </label>
            <label className="m-0 max-sm:col-span-2">
              Sort by
              <select value={filters.sort} onChange={(e) => set({ sort: e.target.value as ListingQuery["sort"] })}>
                <option value="newest">Newest</option>
                <option value="price_asc">Lowest price</option>
                <option value="price_desc">Highest price</option>
                <option value="fastest">Fastest delivery</option>
              </select>
            </label>
          </div>
          <div className="pick pick-scroll mt-4" role="group" aria-label="Category">
            {["All", ...CATEGORIES].map((c) => (
              <button key={c} type="button" aria-pressed={filters.category === c} onClick={() => set({ category: c })}>
                {c}
              </button>
            ))}
          </div>
        </search>
      )}

      <section className="mt-6">
        <h2 className="sr-only">Services</h2>
        {error ? (
          <div className="empty">
            <p role="alert">{error}</p>
            <button type="button" onClick={() => setAttempt((n) => n + 1)}>
              Try again
            </button>
          </div>
        ) : listings && count === 0 ? (
          <div className="empty">
            <p>{showMine ? "You have not posted a service yet." : filtered ? "No services match these filters." : "Nothing is listed yet."}</p>
            {!showMine && filtered ? (
              <button type="button" className="ghost" onClick={() => setFilters(NO_FILTERS)}>
                Clear all filters
              </button>
            ) : (
              <Link href="/listings/new" className="btn">
                Post a service
              </Link>
            )}
          </div>
        ) : (
          <>
            <p className="small" role="status">
              {listings === null ? "Loading services…" : `${count} service${count === 1 ? "" : "s"}`}
            </p>
            <ListingGrid listings={listings} />
          </>
        )}
      </section>
    </main>
  );
}

export default function ListingsPage() {
  return (
    <Suspense
      fallback={
        <main className="shell">
          <h1 className="page-title">Find talent</h1>
        </main>
      }
    >
      <Listings />
    </Suspense>
  );
}
