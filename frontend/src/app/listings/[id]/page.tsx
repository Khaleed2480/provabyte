"use client";

import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { Suspense, useEffect, useState } from "react";
import { Navbar } from "@/components/Navbar";
import { getCurrentUser, type UserProfile } from "@/lib/auth";
import {
  deleteListing,
  fetchListingById,
  startConversationFromListing,
  updateListing,
  type ServiceListing,
} from "@/lib/marketplace";

function ListingDetailInner() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();

  const [listing, setListing] = useState<ServiceListing | null>(null);
  const [viewer, setViewer] = useState<UserProfile | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!id) return;
    async function load() {
      setLoading(true);
      setError("");
      try {
        const [listingRes, session] = await Promise.all([
          fetchListingById(id),
          getCurrentUser(),
        ]);
        setListing(listingRes.listing);
        setViewer(session?.user ?? null);
      } catch (err) {
        setError(
          err instanceof Error ? err.message : "Could not load listing."
        );
      } finally {
        setLoading(false);
      }
    }
    load();
  }, [id]);

  const isOwner = Boolean(
    viewer && listing && viewer.id === listing.freelancerId
  );

  async function handleStartChat() {
    if (!listing) return;
    if (!viewer) {
      router.push("/auth");
      return;
    }
    setBusy(true);
    setError("");
    try {
      const { conversationId } = await startConversationFromListing(listing.id);
      router.push(`/messages/${conversationId}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not open chat.");
      setBusy(false);
    }
  }

  async function handleTogglePause() {
    if (!listing) return;
    setBusy(true);
    setError("");
    try {
      const nextStatus = listing.status === "active" ? "paused" : "active";
      const res = await updateListing(listing.id, { status: nextStatus });
      setListing(res.listing);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not update status.");
    } finally {
      setBusy(false);
    }
  }

  async function handleDelete() {
    if (!listing) return;
    if (!window.confirm("Delete this listing permanently?")) return;
    setBusy(true);
    try {
      await deleteListing(listing.id);
      router.push("/listings");
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Could not delete listing."
      );
      setBusy(false);
    }
  }

  return (
    <main className="mx-auto max-w-5xl px-5 py-10 md:py-14">
      <Link
        href="/listings"
        className="text-xs font-semibold text-zinc-500 no-underline hover:text-black"
      >
        ← All services
      </Link>

      {loading ? (
        <div className="mt-6 rounded-2xl border border-zinc-200 bg-white p-12 text-center text-sm text-zinc-500">
          Loading service details...
        </div>
      ) : !listing ? (
        <div className="mt-6 rounded-2xl border border-zinc-200 bg-white p-10 text-center">
          <p className="text-sm font-semibold text-rose-700">
            {error || "Listing not found."}
          </p>
        </div>
      ) : (
        <div className="mt-6 grid gap-8 lg:grid-cols-12">
          <div className="space-y-6 lg:col-span-8">
            <div className="rounded-2xl border border-zinc-200 bg-white p-7 sm:p-8">
              <div className="flex flex-wrap items-center gap-2">
                <span className="rounded-md bg-zinc-100 px-2.5 py-1 font-mono text-xs font-medium text-zinc-700">
                  {listing.category}
                </span>
                {listing.status === "paused" && (
                  <span className="rounded-full border border-amber-300 bg-amber-50 px-2.5 py-0.5 font-mono text-xs font-semibold text-amber-800">
                    Paused (hidden from public search)
                  </span>
                )}
              </div>

              <h1 className="mt-4 text-3xl font-bold tracking-tight text-black">
                {listing.title}
              </h1>

              <div className="mt-5 whitespace-pre-line text-[15px] leading-relaxed text-zinc-700">
                {listing.description}
              </div>

              {listing.sampleLinks.length > 0 && (
                <div className="mt-7 border-t border-zinc-100 pt-6">
                  <h2 className="text-sm font-bold text-black">Sample work</h2>
                  <ul className="mt-3 list-none space-y-2 pl-0">
                    {listing.sampleLinks.map((url) => (
                      <li key={url}>
                        <a
                          href={url}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center gap-1.5 font-mono text-xs text-zinc-700 underline hover:text-black"
                        >
                          {url} ↗
                        </a>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </div>

            <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-zinc-200 bg-white p-6">
              <div className="flex items-center gap-3.5">
                <span className="flex h-11 w-11 items-center justify-center rounded-full bg-black text-sm font-bold text-white">
                  {listing.freelancer.displayName.slice(0, 2).toUpperCase()}
                </span>
                <div>
                  <p className="m-0 text-sm font-bold text-black">
                    {listing.freelancer.displayName}
                  </p>
                  <p className="m-0 text-xs text-zinc-500">
                    {listing.freelancer.headline || "Provabyte Freelancer"}
                  </p>
                </div>
              </div>

              <Link
                href={`/freelancers/${listing.freelancerId}`}
                className="rounded-xl border border-zinc-300 bg-white px-4 py-2 text-xs font-semibold text-black no-underline transition hover:border-black"
              >
                View full profile →
              </Link>
            </div>
          </div>

          <div className="lg:col-span-4">
            <div className="sticky top-24 rounded-2xl border border-black bg-white p-6">
              <div className="flex items-baseline justify-between border-b border-zinc-100 pb-4">
                <span className="text-xs font-semibold uppercase tracking-wider text-zinc-500">
                  Starting price
                </span>
                <span className="font-mono text-2xl font-bold text-black">
                  ${listing.startingPriceUsdc}{" "}
                  <span className="text-xs font-normal text-zinc-500">
                    USDC
                  </span>
                </span>
              </div>

              <div className="mt-4 space-y-2 text-xs text-zinc-600">
                <div className="flex justify-between">
                  <span>Estimated delivery</span>
                  <span className="font-mono font-semibold text-black">
                    {listing.deliveryDays} days
                  </span>
                </div>
                <div className="flex justify-between">
                  <span>Protection</span>
                  <span className="font-mono font-semibold text-emerald-700">
                    Smart contract escrow
                  </span>
                </div>
                <div className="flex justify-between">
                  <span>Platform fee (MVP)</span>
                  <span className="font-mono font-semibold text-black">0%</span>
                </div>
              </div>

              {error && (
                <div className="mt-4 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700">
                  {error}
                </div>
              )}

              {isOwner ? (
                <div className="mt-6 space-y-2.5">
                  <Link
                    href={`/listings/new?edit=${listing.id}`}
                    className="block rounded-xl bg-black px-4 py-3 text-center text-xs font-semibold text-white no-underline hover:bg-zinc-800"
                  >
                    Edit listing
                  </Link>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={handleTogglePause}
                    className="m-0 w-full rounded-xl border border-zinc-300 bg-white px-4 py-2.5 text-xs font-semibold text-black hover:border-black hover:bg-zinc-50"
                  >
                    {listing.status === "active"
                      ? "Pause listing"
                      : "Resume listing"}
                  </button>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={handleDelete}
                    className="m-0 w-full rounded-xl border border-rose-200 bg-white px-4 py-2.5 text-xs font-semibold text-rose-700 hover:border-rose-400 hover:bg-rose-50"
                  >
                    Delete listing
                  </button>
                </div>
              ) : (
                <div className="mt-6 space-y-3">
                  <button
                    type="button"
                    disabled={busy}
                    onClick={handleStartChat}
                    className="m-0 w-full rounded-xl border-0 bg-black px-4 py-3.5 text-sm font-semibold text-white transition hover:bg-zinc-800 disabled:opacity-50"
                  >
                    {busy
                      ? "Opening chat..."
                      : viewer
                      ? "Chat & request offer →"
                      : "Sign in to chat →"}
                  </button>
                  <p className="m-0 text-center text-[11px] text-zinc-500">
                    You only pay after agreeing milestones inside chat.
                  </p>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </main>
  );
}

export default function ListingDetailPage() {
  return (
    <div className="min-h-screen bg-[#f7f7f5] text-[#09090b]">
      <Navbar />
      <Suspense
        fallback={
          <div className="mx-auto max-w-5xl px-5 py-14 text-center text-sm text-zinc-500">
            Loading service details...
          </div>
        }
      >
        <ListingDetailInner />
      </Suspense>
    </div>
  );
}