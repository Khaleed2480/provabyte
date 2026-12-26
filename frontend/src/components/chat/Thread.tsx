"use client";

import { ArrowLeft } from "lucide-react";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import TxLink from "@/components/agreement/TxLink";
import OfferCard from "@/components/chat/OfferCard";
import OfferForm from "@/components/chat/OfferForm";
import type { UserProfile } from "@/lib/auth";
import { chat, type Conversation, type Message } from "@/lib/chat";
import { newMilestone, type MilestoneForm } from "@/lib/escrow";
import { errorMessage } from "@/lib/http";
import { usePolling } from "@/lib/usePolling";
import { useWalletState } from "@/lib/useWallet";

const clock = (iso: string) =>
  new Date(iso).toLocaleString(undefined, { month: "short", day: "numeric", hour: "2-digit", minute: "2-digit" });

// After a hire, the offer opens with the job and price both sides already agreed.
function firstMilestone({ job, hired }: Conversation): MilestoneForm {
  if (!job || !hired) return newMilestone();
  const due = new Date(Date.now() + hired.deliveryDays * 86_400_000);
  const local = new Date(due.getTime() - due.getTimezoneOffset() * 60_000).toISOString().slice(0, 16);
  return { ...newMilestone(), title: job.title.slice(0, 100), amount: String(hired.priceUsdc), deadline: local };
}

type RowProps = { message: Message; mine: boolean; author: string; address: string | null; onChanged: () => void };

function Row({ message: m, mine, author, address, onChanged }: RowProps) {
  if (m.kind === "text") {
    return (
      <li className={`bubble ${mine ? "bubble-mine" : ""}`}>
        <span className="bubble-by">
          {author}, {clock(m.createdAt)}
        </span>
        {m.body}
      </li>
    );
  }
  return (
    <li className="event">
      <p>
        <b>{m.body}</b>
        {m.milestoneIndex !== null && ` (milestone ${m.milestoneIndex + 1})`} <span className="hash">{clock(m.createdAt)}</span>
        <br />
        {m.agreementId !== null && m.event !== "create" && <Link href={`/agreements/${m.agreementId}`}>Agreement #{m.agreementId}</Link>}{" "}
        {m.txHash && <TxLink hash={m.txHash} />}
      </p>
      {m.event === "create" && m.agreementId !== null && (
        <OfferCard agreementId={m.agreementId} address={address} onChanged={onChanged} />
      )}
    </li>
  );
}

export default function Thread({ id, user }: { id: string; user: UserProfile }) {
  const [address] = useWalletState();
  const [conversation, setConversation] = useState<Conversation | null>(null);
  const [messages, setMessages] = useState<Message[]>([]);
  const [draft, setDraft] = useState("");
  const [offering, setOffering] = useState(false);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const list = useRef<HTMLOListElement>(null);
  const ready = conversation !== null;
  const lastSeq = messages.at(-1)?.seq ?? 0;

  const add = (fresh: Message[]) =>
    setMessages((old) => {
      const seen = new Set(old.map((m) => m.seq));
      const next = fresh.filter((m) => !seen.has(m.seq));
      return next.length > 0 ? [...old, ...next].sort((a, b) => a.seq - b.seq) : old;
    });

  const load = async () => {
    try {
      if (!conversation) setConversation((await chat.get(id)).conversation);
      add((await chat.messages(id, lastSeq)).messages);
      setError(null);
    } catch (e) {
      setError(errorMessage(e));
    }
  };
  usePolling(load, 3000);

  // Stay at the newest item, also when an offer card finishes loading and grows.
  useEffect(() => {
    if (!list.current) return;
    const observer = new ResizeObserver(() => list.current?.lastElementChild?.scrollIntoView({ block: "end" }));
    observer.observe(list.current);
    return () => observer.disconnect();
  }, [ready]);

  async function handleSend(e: React.FormEvent) {
    e.preventDefault();
    const body = draft.trim();
    if (!body) return;
    setSending(true);
    try {
      add([(await chat.send(id, body)).message]);
      setDraft("");
      setError(null);
    } catch (err) {
      setError(errorMessage(err, "Message not sent."));
    } finally {
      setSending(false);
    }
  }

  if (!conversation) return error ? <p role="alert" className="alert">{error}</p> : <div className="skeleton min-h-80" role="status" aria-label="Loading" />;

  const { client, freelancer, myRole } = conversation;
  const names: Record<string, string> = { [client.id]: client.displayName, [freelancer.id]: freelancer.displayName, [user.id]: "You" };
  const title =
    myRole === "arbiter"
      ? `${client.displayName} and ${freelancer.displayName}`
      : myRole === "client" ? freelancer.displayName : client.displayName;

  const hiredAt = messages.findLast((m) => m.event === "hired")?.seq;
  const awaitingOffer =
    conversation.hired !== null && myRole !== "arbiter" && hiredAt !== undefined && !messages.some((m) => m.event === "create" && m.seq > hiredAt);

  return (
    <>
      <Link href={myRole === "arbiter" ? "/arbiter" : "/messages"} className={`back ${myRole === "arbiter" ? "" : "lg:hidden"}`}>
        <ArrowLeft size={16} aria-hidden /> {myRole === "arbiter" ? "All disputes" : "All messages"}
      </Link>
      <h1 className="page-title text-2xl">{title}</h1>
      {conversation.listing && (
        <p className="meta">
          <span>About <Link href={`/listings/${conversation.listing.id}`}>{conversation.listing.title}</Link></span>
        </p>
      )}

      {conversation.job && (
        <p className="meta">
          <span>About <Link href={`/jobs/${conversation.job.id}`}>{conversation.job.title}</Link></span>
        </p>
      )}

      <ol ref={list} className="thread" aria-label="Conversation" aria-live="polite">
        {messages.length === 0 && <li className="empty">Say hello and describe the work.</li>}
        {messages.map((m) => (
          <Row
            key={m.seq}
            message={m}
            mine={m.senderId === user.id}
            author={(m.senderId && names[m.senderId]) || "Provabyte"}
            address={address}
            onChanged={load}
          />
        ))}
      </ol>

      {error && <p role="alert" className="alert">{error}</p>}
      {awaitingOffer && !offering && (
        <p className="notice">
          {myRole === "freelancer"
            ? "You are hired. Create an offer next, and start work once the money is locked."
            : `You hired ${title}. Their offer will appear here for you to accept and fund.`}
        </p>
      )}
      {offering && address ? (
        <OfferForm
          start={firstMilestone(conversation)}
          conversationId={id}
          address={address}
          onCancel={() => setOffering(false)}
          onSent={() => {
            setOffering(false);
            void load();
          }}
        />
      ) : (
        <form onSubmit={handleSend} className="composer">
          {myRole === "freelancer" && (
            <button type="button" className="ghost mb-2.5" disabled={!address} onClick={() => setOffering(true)}>
              Create an offer
            </button>
          )}
          <div className="composer-row">
            <label>
              <span className="sr-only">{myRole === "arbiter" ? "Message both sides" : "Message"}</span>
              <textarea
                rows={1}
                maxLength={4000}
                value={draft}
                placeholder={myRole === "arbiter" ? "Write to both sides" : `Write to ${title}`}
                onChange={(e) => setDraft(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
                    e.preventDefault();
                    e.currentTarget.form?.requestSubmit();
                  }
                }}
              />
            </label>
            <button type="submit" disabled={sending || !draft.trim()}>
              Send
            </button>
          </div>
        </form>
      )}
    </>
  );
}
