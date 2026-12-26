"use client";

import { ArrowLeft } from "lucide-react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useState } from "react";
import SignInGate from "@/components/SignInGate";
import { CardBody } from "@/components/market/ListingCard";
import { updateAccount, type UserProfile } from "@/lib/auth";
import { errorMessage } from "@/lib/http";
import { CATEGORIES, createListing, fetchListingById, updateListing } from "@/lib/marketplace";
import { refreshSession } from "@/lib/session";

const EMPTY = { title: "", category: "Development", description: "", price: "", days: "", links: "" };

function BecomeFreelancer() {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  async function handleSwitch() {
    setBusy(true);
    try {
      await updateAccount({ role: "freelancer" });
      await refreshSession();
    } catch (e) {
      setError(errorMessage(e));
      setBusy(false);
    }
  }
  return (
    <div className="empty">
      <h1 className="page-title">Post a service</h1>
      <p>Your account is set to hiring. Switch it to freelancer to offer services. You can switch back at any time.</p>
      <button type="button" disabled={busy} onClick={handleSwitch}>
        Switch to freelancer
      </button>
      {error && <p role="alert" className="alert">{error}</p>}
    </div>
  );
}

function ListingForm({ user, editId }: { user: UserProfile; editId: string | null }) {
  const router = useRouter();
  const [form, setForm] = useState(EMPTY);
  const [loading, setLoading] = useState(editId !== null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const set = (change: Partial<typeof EMPTY>) => setForm((f) => ({ ...f, ...change }));

  useEffect(() => {
    if (!editId) return;
    fetchListingById(editId)
      .then(({ listing: l }) =>
        setForm({ title: l.title, category: l.category, description: l.description, price: String(l.startingPriceUsdc), days: String(l.deliveryDays), links: l.sampleLinks.join("\n") }),
      )
      .catch((e) => setError(errorMessage(e, "This service could not load.")))
      .finally(() => setLoading(false));
  }, [editId]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setSaving(true);
    const body = {
      title: form.title.trim(),
      category: form.category,
      description: form.description.trim(),
      startingPriceUsdc: Number(form.price),
      deliveryDays: Number(form.days),
      sampleLinks: form.links.split(/[\n,]+/).map((s) => s.trim()).filter(Boolean),
    };
    try {
      const { listing } = await (editId ? updateListing(editId, body) : createListing(body));
      router.push(`/listings/${listing.id}`);
    } catch (err) {
      setError(errorMessage(err, "The service was not saved."));
      setSaving(false);
    }
  }

  if (loading) return <div className="skeleton min-h-96" role="status" aria-label="Loading" />;

  return (
    <>
      <h1 className="page-title">{editId ? "Edit your service" : "Post a service"}</h1>
      <p className="lede">Clients find it in search and message you. The real terms are agreed in the chat.</p>
      <div className="split">
        <form onSubmit={handleSubmit} className="card">
          <label>
            Service title
            <input required minLength={6} maxLength={120} value={form.title} onChange={(e) => set({ title: e.target.value })} placeholder="Build a responsive landing page" />
          </label>
          <label>
            Category
            <select value={form.category} onChange={(e) => set({ category: e.target.value })}>
              {CATEGORIES.map((c) => (
                <option key={c}>{c}</option>
              ))}
            </select>
          </label>
          <div className="grid-2 mt-3.5">
            <label>
              Starting price (USDC)
              <input type="number" inputMode="decimal" required min={1} step="any" value={form.price} onChange={(e) => set({ price: e.target.value })} placeholder="150" className="mono" />
            </label>
            <label>
              Delivery time (days)
              <input type="number" inputMode="numeric" required min={1} max={180} step={1} value={form.days} onChange={(e) => set({ days: e.target.value })} placeholder="5" className="mono" />
            </label>
          </div>
          <label>
            Description
            <textarea required minLength={20} rows={6} value={form.description} onChange={(e) => set({ description: e.target.value })} placeholder="What you deliver, how many revisions, and what you need to start" />
          </label>
          <label>
            Sample work, one link per line (optional)
            <textarea rows={3} value={form.links} onChange={(e) => set({ links: e.target.value })} placeholder="https://" />
          </label>
          {error && <p role="alert" className="alert">{error}</p>}
          <div className="actions">
            <button type="submit" disabled={saving}>
              {saving ? "Saving…" : editId ? "Save changes" : "Publish service"}
            </button>
            <Link href={editId ? `/listings/${editId}` : "/listings"} className="btn ghost">
              Cancel
            </Link>
          </div>
        </form>
        <aside className="split-aside" aria-label="Preview">
          <h2 className="small mb-2">How clients will see it</h2>
          <div className="card flex flex-col">
            <CardBody
              item={{
                title: form.title || "Your service title",
                category: form.category,
                description: form.description || "The first lines of your description appear here.",
                startingPriceUsdc: Number(form.price) || 0,
                deliveryDays: Number(form.days) || 1,
                status: "active",
                by: user.displayName,
              }}
            />
          </div>
        </aside>
      </div>
    </>
  );
}

function NewListing() {
  const editId = useSearchParams().get("edit");
  return (
    <SignInGate title="Post a service">
      {(user) => (user.role === "client" ? <BecomeFreelancer /> : <ListingForm user={user} editId={editId} />)}
    </SignInGate>
  );
}

export default function NewListingPage() {
  return (
    <main className="shell">
      <Link href="/listings" className="back">
        <ArrowLeft size={16} aria-hidden /> All services
      </Link>
      <Suspense>
        <NewListing />
      </Suspense>
    </main>
  );
}
