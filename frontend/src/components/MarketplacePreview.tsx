"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { ListingGrid } from "@/components/market/ListingCard";
import { CATEGORIES, fetchListings, type ServiceListing } from "@/lib/marketplace";

// The newest real services. Nothing is shown that nobody posted.
export function MarketplacePreview() {
  const [listings, setListings] = useState<ServiceListing[] | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    fetchListings({ sort: "newest" })
      .then((res) => setListings(res.listings.slice(0, 3)))
      .catch(() => setFailed(true));
  }, []);

  return (
    <section className="shell shell-band">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h2 className="page-title">Just listed</h2>
          <p className="lede mb-0">Open a service, talk it through, and fund only when you both agree.</p>
        </div>
        <Link href="/listings" className="btn ghost">
          Browse all services
        </Link>
      </div>
      <ul className="my-6 flex list-none flex-wrap gap-x-6 gap-y-0 p-0">
        {CATEGORIES.map((c) => (
          <li key={c}>
            <Link href={`/listings?category=${encodeURIComponent(c)}`} className="inline-flex min-h-11 items-center font-semibold underline">
              {c}
            </Link>
          </li>
        ))}
      </ul>
      {failed ? (
        <p className="empty">Services could not load just now. Try the full list in a moment.</p>
      ) : listings?.length === 0 ? (
        <p className="empty">
          Nothing is listed yet. <Link href="/listings/new">Post the first service.</Link>
        </p>
      ) : (
        <ListingGrid listings={listings} />
      )}
    </section>
  );
}
