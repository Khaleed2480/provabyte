"use client";

import { ArrowLeft } from "lucide-react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { Suspense, useEffect, useState } from "react";
import Money from "@/components/Money";
import { initials } from "@/components/market/ListingCard";
import { errorMessage } from "@/lib/http";
import { deleteListing, fetchListingById, startConversationFromListing, updateListing, type ServiceListing } from "@/lib/marketplace";
import { signInHref } from "@/lib/nav";
import { useSession } from "@/lib/session";
import { formatDuration } from "@/lib/time";

function OwnerActions({ listing, onChange }: { listing: ServiceListing; onChange: (l: ServiceListing) => void }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function run(job: () => Promise<void>) {
    setBusy(true);
    setError(null);
    try {
      await job();
    } catch (e) {
      setError(errorMessage(e, "That did not work. Try again."));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="mt-5 grid gap-2.5">
      <Link href={`/listings/new?edit=${listing.id}`} className="btn">
        Edit service
      </Link>
      <button
        type="button"
        className="ghost"
        disabled={busy}
        onClick={() => run(async () => onChange((await updateListing(listing.id, { status: listing.status === "active" ? "paused" : "active" })).listing))}
      >
        {listing.status === "active" ? "Pause service" : "Resume service"}
      </button>
      {confirming ? (
        <div className="notice m-0" role="alertdialog" aria-label="Delete this service?">
          <p>Delete this service for good? Existing chats stay.</p>
          <div className="actions">
            <button
              type="button"
              autoFocus
              disabled={busy}
              onClick={() =>
                run(async () => {
                  await deleteListing(listing.id);
                  router.push("/listings");
                })
              }
            >
              Delete
            </button>
            <button type="button" className="ghost" disabled={busy} onClick={() => setConfirming(false)}>
              Keep it
            </button>
          </div>
        </div>
      ) : (
        <button type="button" className="danger" onClick={() => setConfirming(true)}>
          Delete service
        </button>
      )}
      {error && <p role="alert" className="alert m-0">{error}</p>}
    </div>
  );
}

function Detail() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const { ready, user } = useSession();
  const [listing, setListing] = useState<ServiceListing | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    fetchListingById(id)
      .then((res) => setListing(res.listing))
      .catch((e) => setError(errorMessage(e, "This service could not load.")));
  }, [id]);

  async function handleChat() {
    if (!user) return router.push(signInHref(`/listings/${id}`));
    setBusy(true);
    setError(null);
    try {
      router.push(`/messages/${(await startConversationFromListing(id)).conversationId}`);
    } catch (e) {
      setError(errorMessage(e, "The chat could not open."));
      setBusy(false);
    }
  }

  return (
    <main className="shell">
      <Link href="/listings" className="back">
        <ArrowLeft size={16} aria-hidden /> All services
      </Link>
      {!listing && (error ? <p role="alert" className="alert">{error}</p> : <div className="skeleton mt-4 min-h-80" aria-label="Loading" role="status" />)}
      {listing && (
        <div className="split mt-2">
          <article>
            <p className="m-0 text-sm font-semibold text-muted">{listing.category}</p>
            <h1 className="page-title mt-2 wrap-anywhere">{listing.title}</h1>
            {listing.status === "paused" && <p className="notice">Paused. Only you can see this service.</p>}
            <p className="mt-6 max-w-[65ch] text-lg whitespace-pre-line wrap-anywhere">{listing.description}</p>
            {listing.sampleLinks.length > 0 && (
              <>
                <h2 className="section-title">Sample work</h2>
                <ul className="m-0 list-none p-0">
                  {listing.sampleLinks.map((url) => (
                    <li key={url} className="border-t border-line py-3">
                      <a href={url} target="_blank" rel="noreferrer nofollow" className="wrap-anywhere">
                        {url.replace(/^https?:\/\//, "")}
                      </a>
                    </li>
                  ))}
                </ul>
              </>
            )}
            <h2 className="section-title">Offered by</h2>
            <Link href={`/freelancers/${listing.freelancerId}`} className="card card-link">
              <span className="flex items-center gap-3">
                <span className="avatar" aria-hidden="true">{initials(listing.freelancer.displayName)}</span>
                <span>
                  <b>{listing.freelancer.displayName}</b>
                  <br />
                  <span className="small">{listing.freelancer.headline || "See profile and other services"}</span>
                </span>
              </span>
            </Link>
          </article>

          <aside className="split-aside card" aria-label="Price and next step">
            <p className="small m-0">From</p>
            <p className="text-3xl"><Money amount={listing.startingPriceUsdc} /></p>
            <dl className="facts">
              <div><dt>Usual delivery</dt><dd>{formatDuration(listing.deliveryDays * 86400)}</dd></div>
              <div><dt>Payment</dt><dd>Held in escrow</dd></div>
              <div><dt>Platform fee</dt><dd>None</dd></div>
            </dl>
            {user?.id === listing.freelancerId ? (
              <OwnerActions listing={listing} onChange={setListing} />
            ) : (
              <>
                <button type="button" className="mt-4 w-full" disabled={busy || !ready} onClick={handleChat}>
                  {busy ? "Opening chat…" : user || !ready ? "Start a chat" : "Sign in to chat"}
                </button>
                <p className="small mt-3">You pay only after you accept an offer in the chat.</p>
                {error && <p role="alert" className="alert">{error}</p>}
              </>
            )}
          </aside>
        </div>
      )}
    </main>
  );
}

export default function ListingPage() {
  return (
    <Suspense fallback={<main className="shell" />}>
      <Detail />
    </Suspense>
  );
}
