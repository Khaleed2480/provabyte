"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useState } from "react";
import { Navbar } from "@/components/Navbar";
import {
  createListing,
  fetchListingById,
  updateListing,
} from "@/lib/marketplace";

const CATEGORIES = [
  "Development",
  "Design",
  "Motion",
  "Writing",
  "Marketing",
  "AI & Data",
];

function ListingFormInner() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const editId = searchParams.get("edit");

  const [title, setTitle] = useState("");
  const [category, setCategory] = useState("Development");
  const [description, setDescription] = useState("");
  const [startingPriceUsdc, setStartingPriceUsdc] = useState("150");
  const [deliveryDays, setDeliveryDays] = useState("5");
  const [sampleLinksText, setSampleLinksText] = useState("");

  const [loading, setLoading] = useState(Boolean(editId));
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!editId) return;
    fetchListingById(editId)
      .then(({ listing }) => {
        setTitle(listing.title);
        setCategory(listing.category);
        setDescription(listing.description);
        setStartingPriceUsdc(String(listing.startingPriceUsdc));
        setDeliveryDays(String(listing.deliveryDays));
        setSampleLinksText(listing.sampleLinks.join("\n"));
      })
      .catch((err) => {
        setError(
          err instanceof Error ? err.message : "Could not load listing."
        );
      })
      .finally(() => setLoading(false));
  }, [editId]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError("");

    const price = Number(startingPriceUsdc);
    const days = Number(deliveryDays);
    if (!Number.isFinite(price) || price <= 0) {
      setError("Starting price must be greater than 0 USDC.");
      return;
    }
    if (!Number.isInteger(days) || days <= 0) {
      setError("Delivery time must be a whole number of days (1 or more).");
      return;
    }

    const sampleLinks = sampleLinksText
      .split(/[\n,]+/)
      .map((s) => s.trim())
      .filter(Boolean);

    setSaving(true);
    try {
      if (editId) {
        const { listing } = await updateListing(editId, {
          title: title.trim(),
          category,
          description: description.trim(),
          startingPriceUsdc: price,
          deliveryDays: days,
          sampleLinks,
        });
        router.push(`/listings/${listing.id}`);
      } else {
        const { listing } = await createListing({
          title: title.trim(),
          category,
          description: description.trim(),
          startingPriceUsdc: price,
          deliveryDays: days,
          sampleLinks,
        });
        router.push(`/listings/${listing.id}`);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save listing.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <main className="mx-auto max-w-2xl px-5 py-12">
      <Link
        href="/listings"
        className="text-xs font-semibold text-zinc-500 no-underline hover:text-black"
      >
        ← Back to listings
      </Link>

      <div className="mt-4 rounded-2xl border border-zinc-200 bg-white p-7 sm:p-8">
        <p className="m-0 font-mono text-xs uppercase tracking-widest text-zinc-500">
          {editId ? "Edit listing" : "New service listing"}
        </p>
        <h1 className="mt-1 text-2xl font-bold tracking-tight text-black">
          {editId ? "Update your service" : "Post what you do"}
        </h1>
        <p className="mt-1.5 text-sm text-zinc-600">
          Clients can find this in search, message you, and agree milestones in
          chat.
        </p>

        {loading ? (
          <div className="py-12 text-center text-sm text-zinc-500">
            Loading listing...
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="mt-6 space-y-5">
            <div>
              <label htmlFor="title" className="m-0 block text-xs font-semibold text-zinc-700">
                Service title
              </label>
              <input
                id="title"
                type="text"
                required
                minLength={6}
                maxLength={120}
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g. Build a responsive Next.js landing page"
                className="mt-1.5 rounded-xl border border-zinc-300 bg-white px-3.5 py-2.5 text-sm"
              />
            </div>

            <div className="grid gap-4 sm:grid-cols-3">
              <div>
                <label htmlFor="category" className="m-0 block text-xs font-semibold text-zinc-700">
                  Category
                </label>
                <select
                  id="category"
                  value={category}
                  onChange={(e) => setCategory(e.target.value)}
                  className="mt-1.5 w-full rounded-xl border border-zinc-300 bg-white px-3 py-2.5 text-sm font-medium text-black"
                >
                  {CATEGORIES.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label htmlFor="price" className="m-0 block text-xs font-semibold text-zinc-700">
                  Starting price (USDC)
                </label>
                <input
                  id="price"
                  type="number"
                  min={1}
                  step="1"
                  required
                  value={startingPriceUsdc}
                  onChange={(e) => setStartingPriceUsdc(e.target.value)}
                  className="mt-1.5 rounded-xl border border-zinc-300 bg-white px-3.5 py-2.5 text-sm"
                />
              </div>

              <div>
                <label htmlFor="days" className="m-0 block text-xs font-semibold text-zinc-700">
                  Delivery time (days)
                </label>
                <input
                  id="days"
                  type="number"
                  min={1}
                  max={180}
                  step="1"
                  required
                  value={deliveryDays}
                  onChange={(e) => setDeliveryDays(e.target.value)}
                  className="mt-1.5 rounded-xl border border-zinc-300 bg-white px-3.5 py-2.5 text-sm"
                />
              </div>
            </div>

            <div>
              <label htmlFor="description" className="m-0 block text-xs font-semibold text-zinc-700">
                Description &amp; what&apos;s included
              </label>
              <textarea
                id="description"
                rows={5}
                required
                minLength={20}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Describe deliverables, revisions, and what you need from the client to start..."
                className="mt-1.5 w-full rounded-xl border border-zinc-300 bg-white px-3.5 py-2.5 text-sm text-black"
              />
            </div>

            <div>
              <label htmlFor="samples" className="m-0 block text-xs font-semibold text-zinc-700">
                Sample work links (one URL per line, optional)
              </label>
              <textarea
                id="samples"
                rows={3}
                value={sampleLinksText}
                onChange={(e) => setSampleLinksText(e.target.value)}
                placeholder={"https://github.com/yourname/project\nhttps://dribbble.com/shots/example"}
                className="mt-1.5 w-full rounded-xl border border-zinc-300 bg-white px-3.5 py-2.5 font-mono text-xs text-black"
              />
            </div>

            {error && (
              <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs font-medium text-rose-700">
                {error}
              </div>
            )}

            <div className="flex flex-wrap items-center gap-3 pt-2">
              <button
                type="submit"
                disabled={saving}
                className="m-0 rounded-xl border-0 bg-black px-6 py-3 text-sm font-semibold text-white transition hover:bg-zinc-800 disabled:opacity-50"
              >
                {saving
                  ? "Saving..."
                  : editId
                  ? "Save changes"
                  : "Publish listing"}
              </button>
              <Link
                href="/listings"
                className="rounded-xl border border-zinc-300 bg-white px-5 py-3 text-sm font-medium text-zinc-700 no-underline hover:border-black hover:text-black"
              >
                Cancel
              </Link>
            </div>
          </form>
        )}
      </div>
    </main>
  );
}

export default function NewListingPage() {
  return (
    <div className="min-h-screen bg-[#f7f7f5] text-[#09090b]">
      <Navbar />
      <Suspense
        fallback={
          <div className="mx-auto max-w-2xl px-5 py-14 text-center text-sm text-zinc-500">
            Loading editor...
          </div>
        }
      >
        <ListingFormInner />
      </Suspense>
    </div>
  );
}