"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { Suspense, useEffect, useState } from "react";
import { initials, ListingGrid } from "@/components/market/ListingCard";
import { errorMessage } from "@/lib/http";
import { fetchFreelancerProfile, updateMyProfile, type FreelancerProfile } from "@/lib/marketplace";
import { useSession } from "@/lib/session";

type EditorProps = { profile: FreelancerProfile; onSaved: (p: FreelancerProfile) => void; onCancel: () => void };

function ProfileEditor({ profile, onSaved, onCancel }: EditorProps) {
  const [form, setForm] = useState({
    headline: profile.headline,
    bio: profile.bio,
    skills: profile.skills.join(", "),
    links: profile.portfolioLinks.join("\n"),
  });
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const list = (text: string, by: RegExp) => text.split(by).map((s) => s.trim()).filter(Boolean);

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setError(null);
    try {
      const { profile: saved } = await updateMyProfile({
        headline: form.headline.trim(),
        bio: form.bio.trim(),
        skills: list(form.skills, /,/),
        portfolioLinks: list(form.links, /[\n,]+/),
      });
      onSaved(saved);
    } catch (err) {
      setError(errorMessage(err, "Your profile was not saved."));
      setSaving(false);
    }
  }

  return (
    <form onSubmit={handleSave} className="card mt-6">
      <label>
        Headline
        <input value={form.headline} onChange={(e) => setForm({ ...form, headline: e.target.value })} placeholder="Full-stack developer for small teams" />
      </label>
      <label>
        Bio
        <textarea rows={4} value={form.bio} onChange={(e) => setForm({ ...form, bio: e.target.value })} placeholder="What you do best, and for whom" />
      </label>
      <label>
        Skills, separated by commas
        <input value={form.skills} onChange={(e) => setForm({ ...form, skills: e.target.value })} placeholder="Next.js, Figma, Rust" />
      </label>
      <label>
        Portfolio, one link per line
        <textarea rows={3} value={form.links} onChange={(e) => setForm({ ...form, links: e.target.value })} placeholder="https://" />
      </label>
      {error && <p role="alert" className="alert">{error}</p>}
      <div className="actions">
        <button type="submit" disabled={saving}>{saving ? "Saving…" : "Save profile"}</button>
        <button type="button" className="ghost" disabled={saving} onClick={onCancel}>Cancel</button>
      </div>
    </form>
  );
}

function Profile() {
  const { id } = useParams<{ id: string }>();
  const { user } = useSession();
  const [profile, setProfile] = useState<FreelancerProfile | null>(null);
  const [editing, setEditing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    fetchFreelancerProfile(id)
      .then((res) => setProfile(res.profile))
      .catch((e) => setError(errorMessage(e, "This profile could not load.")));
  }, [id]);

  if (!profile) return error ? <p role="alert" className="alert">{error}</p> : <div className="skeleton min-h-80" role="status" aria-label="Loading" />;
  const isOwner = user?.id === profile.id;
  const blank = !profile.bio && profile.skills.length === 0 && profile.portfolioLinks.length === 0;

  return (
    <>
      <div className="flex flex-wrap items-center gap-5">
        <span className="avatar h-18 w-18 text-2xl" aria-hidden="true">{initials(profile.displayName)}</span>
        <div className="min-w-0 flex-1">
          <h1 className="page-title mb-1 wrap-anywhere">{profile.displayName}</h1>
          <p className="m-0 text-muted">{profile.headline || "Freelancer on Provabyte"}</p>
        </div>
        {isOwner && !editing && (
          <button type="button" className="ghost" onClick={() => setEditing(true)}>Edit profile</button>
        )}
      </div>

      {editing ? (
        <ProfileEditor
          profile={profile}
          onCancel={() => setEditing(false)}
          onSaved={(p) => {
            setProfile(p);
            setEditing(false);
          }}
        />
      ) : (
        <div className="mt-6">
          {isOwner && blank && <p className="notice">Your profile is empty. A short bio and a few skills help clients choose you.</p>}
          {profile.bio && <p className="max-w-[65ch] text-lg whitespace-pre-line wrap-anywhere">{profile.bio}</p>}
          {profile.skills.length > 0 && (
            <ul className="m-0 mt-4 flex list-none flex-wrap gap-2 p-0" aria-label="Skills">
              {profile.skills.map((s) => <li key={s} className="chip">{s}</li>)}
            </ul>
          )}
          {profile.portfolioLinks.length > 0 && (
            <ul className="m-0 mt-4 list-none p-0" aria-label="Portfolio">
              {profile.portfolioLinks.map((url) => (
                <li key={url} className="py-1.5">
                  <a href={url} target="_blank" rel="noreferrer nofollow" className="wrap-anywhere">{url.replace(/^https?:\/\//, "")}</a>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}

      <div className="mt-10 mb-4 flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-xl">Services</h2>
        {isOwner && <Link href="/listings/new" className="btn ghost">Post a service</Link>}
      </div>
      {profile.listings.length === 0 ? <p className="empty">No services posted yet.</p> : <ListingGrid listings={profile.listings} />}
    </>
  );
}

export default function FreelancerPage() {
  return (
    <main className="shell">
      <Suspense>
        <Profile />
      </Suspense>
    </main>
  );
}
