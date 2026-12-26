"use client";

import Link from "next/link";
import { useState } from "react";
import { initials } from "@/components/market/ListingCard";
import { chat, type ConversationSummary } from "@/lib/chat";
import { errorMessage } from "@/lib/http";
import { usePolling } from "@/lib/usePolling";

export default function Inbox({ openId }: { openId: string | null }) {
  const [threads, setThreads] = useState<ConversationSummary[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  usePolling(async () => {
    try {
      setThreads((await chat.list()).conversations);
      setError(null);
    } catch (e) {
      setError(errorMessage(e));
    }
  }, 6000);

  return (
    <nav className="inbox-list" aria-label="Conversations">
      {openId ? <p className="page-title text-2xl">Messages</p> : <h1 className="page-title text-2xl">Messages</h1>}
      {error && <p role="alert" className="alert">{error}</p>}
      {!threads && !error && <div className="skeleton" role="status" aria-label="Loading" />}
      {threads?.length === 0 && (
        <p className="empty">
          No conversations yet. <Link href="/listings">Find a freelancer</Link> or <Link href="/jobs">find a job</Link> to start one.
        </p>
      )}
      {threads?.map((t) => (
        <Link key={t.id} href={`/messages/${t.id}`} className="inbox-row" aria-current={t.id === openId ? "page" : undefined}>
          <span className="avatar" aria-hidden="true">{initials(t.with)}</span>
          <span className="thread-text flex-1">
            <b>{t.with}</b> <span className="small">{t.myRole === "client" ? "You are hiring" : "You are working"}</span>
            <span className="thread-last">{t.lastMessage ?? t.listingTitle ?? "No messages yet"}</span>
          </span>
          {t.unread > 0 && <span className="chip chip-ink">{t.unread} new</span>}
        </Link>
      ))}
    </nav>
  );
}
