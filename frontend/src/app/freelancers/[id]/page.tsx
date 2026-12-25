"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { Suspense, useEffect, useState } from "react";
import { Navbar } from "@/components/Navbar";
import { getCurrentUser, type UserProfile } from "@/lib/auth";
import {
  fetchFreelancerProfile,
  updateMyProfile,
  type FreelancerProfile,
} from "@/lib/marketplace";

function FreelancerProfileInner() {
  const { id } = useParams<{ id: string }>();

  const [profile, setProfile] = useState<FreelancerProfile | null>(null);
  const [viewer, setViewer] = useState<UserProfile | null>(null);
  const [loading, setLoading] = useState(true);
  const [editing, setEditing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  const [headline, setHeadline] = useState("");
  const [bio, setBio] = useState("");
  const [skillsText, setSkillsText] = useState("");
  const [linksText, setLinksText] = useState("");

  useEffect(() => {
    if (!id) return;
    async function load() {
      setLoading(true);
      setError("");
      try {
        const [profRes, session] = await Promise.all([
          fetchFreelancerProfile(id),
          getCurrentUser(),
        ]);
        const p = profRes.profile;
        setProfile(p);
        setViewer(session?.user ?? null);

        setHeadline(p.headline);
        setBio(p.bio);
        setSkillsText(p.skills.join(", "));
        setLinksText(p.portfolioLinks.join("\n"));
      } catch (err) {
        setError(
          err instanceof Error ? err.message : "Could not load freelancer."
        );
      } finally {
        setLoading(false);
      }
    }
    load();
  }, [id]);

  const isOwner = Boolean(viewer && profile && viewer.id === profile.id);

  async function handleSaveProfile(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setError("");
    try {
      const skills = skillsText
        .split(",")
        .map((s) => s.trim())
        .filter(Boolean);
      const portfolioLinks = linksText
        .split(/[\n,]+/)
        .map((s) => s.trim())
        .filter(Boolean);

      const res = await updateMyProfile({
        headline: headline.trim(),
        bio: bio.trim(),
        skills,
        portfolioLinks,
      });
      setProfile(res.profile);
      setEditing(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save profile.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <main className="mx-auto max-w-5xl px-5 py-10 md:py-14">
      {loading ? (
        <div className="rounded-2xl border border-zinc-200 bg-white p-12 text-center text-sm text-zinc-500">
          Loading profile...
        </div>
      ) : !profile ? (
        <div className="rounded-2xl border border-zinc-200 bg-white p-10 text-center text-sm font-semibold text-rose-700">
          {error || "Freelancer not found."}
        </div>
      ) : (
        <div className="space-y-8">
          <div className="rounded-2xl border border-zinc-200 bg-white p-7 sm:p-9">
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div className="flex items-center gap-4">
                <span className="flex h-16 w-16 items-center justify-center rounded-full bg-black text-xl font-bold text-white">
                  {profile.displayName.slice(0, 2).toUpperCase()}
                </span>
                <div>
                  <h1 className="text-2xl font-bold tracking-tight text-black sm:text-3xl">
                    {profile.displayName}
                  </h1>
                  <p className="mt-1 text-sm text-zinc-600">
                    {profile.headline || "Freelancer on Provabyte"}
                  </p>
                </div>
              </div>

              {isOwner && (
                <button
                  type="button"
                  onClick={() => setEditing((v) => !v)}
                  className="m-0 rounded-xl border border-zinc-300 bg-white px-4 py-2 text-xs font-semibold text-black hover:border-black hover:bg-zinc-50"
                >
                  {editing ? "Cancel edit" : "Edit profile"}
                </button>
              )}
            </div>

            {error && (
              <div className="mt-4 rounded-xl border border-rose-200 bg-rose-50 px-4 py-2.5 text-xs text-rose-700">
                {error}
              </div>
            )}

            {editing ? (
              <form
                onSubmit={handleSaveProfile}
                className="mt-6 space-y-4 border-t border-zinc-100 pt-6"
              >
                <div>
                  <label className="m-0 block text-xs font-semibold text-zinc-700">
                    Headline
                  </label>
                  <input
                    type="text"
                    value={headline}
                    onChange={(e) => setHeadline(e.target.value)}
                    placeholder="e.g. Full-Stack TypeScript & Soroban Developer"
                    className="mt-1.5 rounded-xl border border-zinc-300 bg-white px-3.5 py-2.5 text-sm"
                  />
                </div>
                <div>
                  <label className="m-0 block text-xs font-semibold text-zinc-700">
                    Bio
                  </label>
                  <textarea
                    rows={4}
                    value={bio}
                    onChange={(e) => setBio(e.target.value)}
                    placeholder="Tell clients what you specialize in..."
                    className="mt-1.5 w-full rounded-xl border border-zinc-300 bg-white px-3.5 py-2.5 text-sm text-black"
                  />
                </div>
                <div>
                  <label className="m-0 block text-xs font-semibold text-zinc-700">
                    Skills (comma-separated)
                  </label>
                  <input
                    type="text"
                    value={skillsText}
                    onChange={(e) => setSkillsText(e.target.value)}
                    placeholder="Next.js, TypeScript, Figma, Stellar"
                    className="mt-1.5 rounded-xl border border-zinc-300 bg-white px-3.5 py-2.5 text-sm"
                  />
                </div>
                <div>
                  <label className="m-0 block text-xs font-semibold text-zinc-700">
                    Portfolio links (one URL per line)
                  </label>
                  <textarea
                    rows={3}
                    value={linksText}
                    onChange={(e) => setLinksText(e.target.value)}
                    className="mt-1.5 w-full rounded-xl border border-zinc-300 bg-white px-3.5 py-2.5 font-mono text-xs text-black"
                  />
                </div>
                <button
                  type="submit"
                  disabled={saving}
                  className="m-0 rounded-xl border-0 bg-black px-5 py-2.5 text-xs font-semibold text-white hover:bg-zinc-800"
                >
                  {saving ? "Saving..." : "Save profile"}
                </button>
              </form>
            ) : (
              <div className="mt-6 space-y-5 border-t border-zinc-100 pt-6">
                {profile.bio && (
                  <p className="m-0 text-sm leading-relaxed text-zinc-700">
                    {profile.bio}
                  </p>
                )}

                {profile.skills.length > 0 && (
                  <div className="flex flex-wrap gap-2">
                    {profile.skills.map((skill) => (
                      <span
                        key={skill}
                        className="rounded-full border border-zinc-200 bg-[#f7f7f5] px-3 py-1 text-xs font-medium text-zinc-800"
                      >
                        {skill}
                      </span>
                    ))}
                  </div>
                )}

                {profile.portfolioLinks.length > 0 && (
                  <div className="flex flex-wrap gap-4">
                    {profile.portfolioLinks.map((url) => (
                      <a
                        key={url}
                        href={url}
                        target="_blank"
                        rel="noreferrer"
                        className="font-mono text-xs text-zinc-700 underline hover:text-black"
                      >
                        {url} ↗
                      </a>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>

          <div>
            <div className="flex items-center justify-between">
              <h2 className="text-xl font-bold text-black">
                Services ({profile.listings.length})
              </h2>
              {isOwner && (
                <Link
                  href="/listings/new"
                  className="rounded-xl bg-black px-4 py-2 text-xs font-semibold text-white no-underline hover:bg-zinc-800"
                >
                  + Post a Service
                </Link>
              )}
            </div>

            {profile.listings.length === 0 ? (
              <div className="mt-4 rounded-2xl border border-dashed border-zinc-300 bg-white p-8 text-center text-sm text-zinc-500">
                No active services posted yet.
              </div>
            ) : (
              <div className="mt-4 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
                {profile.listings.map((item) => (
                  <Link
                    key={item.id}
                    href={`/listings/${item.id}`}
                    className="flex flex-col justify-between rounded-2xl border border-zinc-200 bg-white p-5 no-underline transition hover:-translate-y-0.5 hover:border-black"
                  >
                    <div>
                      <span className="rounded bg-zinc-100 px-2 py-0.5 font-mono text-[11px] text-zinc-700">
                        {item.category}
                      </span>
                      <h3 className="mt-3 text-base font-bold text-black">
                        {item.title}
                      </h3>
                    </div>
                    <div className="mt-5 flex items-center justify-between border-t border-zinc-100 pt-3">
                      <span className="font-mono text-xs text-zinc-500">
                        {item.deliveryDays}d delivery
                      </span>
                      <span className="font-mono text-sm font-bold text-black">
                        ${item.startingPriceUsdc}
                      </span>
                    </div>
                  </Link>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </main>
  );
}

export default function FreelancerProfilePage() {
  return (
    <div className="min-h-screen bg-[#f7f7f5] text-[#09090b]">
      <Navbar />
      <Suspense
        fallback={
          <div className="mx-auto max-w-5xl px-5 py-14 text-center text-sm text-zinc-500">
            Loading profile...
          </div>
        }
      >
        <FreelancerProfileInner />
      </Suspense>
    </div>
  );
}