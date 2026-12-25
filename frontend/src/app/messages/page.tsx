"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { Navbar } from "@/components/Navbar";
import { getCurrentUser, type UserProfile } from "@/lib/auth";
import {
  fetchConversations,
  type ConversationSummary,
} from "@/lib/chat";

export default function MessagesInboxPage() {
  const [viewer, setViewer] = useState<UserProfile | null>(null);
  const [conversations, setConversations] = useState<ConversationSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    async function load() {
      setLoading(true);
      setError("");
      try {
        const session = await getCurrentUser();
        if (!session) {
          setViewer(null);
          return;
        }
        setViewer(session.user);
        const res = await fetchConversations();
        setConversations(res.conversations);
      } catch (err) {
        setError(
          err instanceof Error ? err.message : "Could not load conversations."
        );
      } finally {
        setLoading(false);
      }
    }
    load();
  }, []);

  return (
    <div className="min-h-screen bg-[#f7f7f5] text-[#09090b]">
      <Navbar />

      <main className="mx-auto max-w-4xl px-5 py-10 md:py-14">
        <div className="flex flex-wrap items-end justify-between gap-4 border-b border-zinc-200 pb-6">
          <div>
            <p className="m-0 font-mono text-xs uppercase tracking-widest text-zinc-500">
              Conversation Board
            </p>
            <h1 className="mt-1 text-3xl font-bold tracking-tight text-black">
              Messages &amp; Offers
            </h1>
            <p className="mt-1.5 text-sm text-zinc-600">
              Agree on scope, send milestone offers, and jump straight into
              active escrow contracts.
            </p>
          </div>

          <Link
            href="/listings"
            className="rounded-xl border border-zinc-300 bg-white px-4 py-2.5 text-xs font-semibold text-black no-underline hover:border-black"
          >
            Browse Services →
          </Link>
        </div>

        <div className="mt-7">
          {loading ? (
            <div className="rounded-2xl border border-zinc-200 bg-white p-10 text-center text-sm text-zinc-500">
              Loading conversations...
            </div>
          ) : !viewer ? (
            <div className="rounded-2xl border border-zinc-200 bg-white p-10 text-center">
              <h2 className="text-lg font-bold text-black">
                Sign in to view your messages
              </h2>
              <p className="mt-2 text-sm text-zinc-600">
                Your chats and milestone offers stay saved to your account.
              </p>
              <Link
                href="/auth"
                className="mt-5 inline-flex rounded-xl bg-black px-5 py-2.5 text-xs font-semibold text-white no-underline hover:bg-zinc-800"
              >
                Sign in →
              </Link>
            </div>
          ) : error ? (
            <div className="rounded-2xl border border-zinc-200 bg-white p-8 text-center text-sm text-rose-700">
              {error}
            </div>
          ) : conversations.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-zinc-300 bg-white p-12 text-center">
              <h2 className="text-lg font-bold text-black">
                No conversations yet
              </h2>
              <p className="mx-auto mt-2 max-w-md text-sm text-zinc-600">
                Open any freelancer listing and click{" "}
                <strong>Chat &amp; request offer</strong> to start a thread.
              </p>
              <Link
                href="/listings"
                className="mt-5 inline-flex rounded-xl bg-black px-5 py-2.5 text-xs font-semibold text-white no-underline hover:bg-zinc-800"
              >
                Find talent →
              </Link>
            </div>
          ) : (
            <div className="divide-y divide-zinc-200 overflow-hidden rounded-2xl border border-zinc-200 bg-white">
              {conversations.map((c) => (
                <Link
                  key={c.id}
                  href={`/messages/${c.id}`}
                  className="flex items-center justify-between gap-4 p-5 no-underline transition hover:bg-[#f7f7f5]"
                >
                  <div className="flex min-w-0 items-center gap-3.5">
                    <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-black text-xs font-bold text-white">
                      {c.otherPartyName.slice(0, 2).toUpperCase()}
                    </span>
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="text-sm font-bold text-black">
                          {c.otherPartyName}
                        </span>
                        {c.unreadCount > 0 && (
                          <span className="rounded-full bg-emerald-600 px-2 py-0.5 font-mono text-[10px] font-semibold text-white">
                            {c.unreadCount} new
                          </span>
                        )}
                      </div>
                      <p className="m-0 truncate text-xs font-medium text-zinc-500">
                        {c.listingTitle}
                      </p>
                      <p className="m-0 mt-1 truncate text-xs text-zinc-700">
                        {c.lastMessage || "Conversation started"}
                      </p>
                    </div>
                  </div>

                  <div className="shrink-0 text-right">
                    {c.activeAgreementId && (
                      <span className="mb-1 inline-block rounded-md border border-emerald-200 bg-emerald-50 px-2 py-0.5 font-mono text-[10px] font-semibold text-emerald-700">
                        Escrow Active
                      </span>
                    )}
                    <span className="block font-mono text-[11px] text-zinc-400">
                      Open →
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