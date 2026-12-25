"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { Suspense, useCallback, useEffect, useRef, useState } from "react";
import { Navbar } from "@/components/Navbar";
import { getCurrentUser, type UserProfile } from "@/lib/auth";
import {
  acceptOfferAndCreateEscrow,
  declineOffer,
  fetchConversationDetail,
  sendChatMessage,
  sendOfferInChat,
  type ChatOffer,
  type ConversationDetail,
  type OfferMilestone,
} from "@/lib/chat";

interface DraftMilestone {
  title: string;
  amount: string;
  daysFromNow: string;
  reviewHours: string;
}

function ChatRoomInner() {
  const { id } = useParams<{ id: string }>();

  const [viewer, setViewer] = useState<UserProfile | null>(null);
  const [convo, setConvo] = useState<ConversationDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [actionError, setActionError] = useState("");

  // Text + link composer
  const [text, setText] = useState("");
  const [linkUrl, setLinkUrl] = useState("");
  const [showLinkInput, setShowLinkInput] = useState(false);
  const [sending, setSending] = useState(false);

  // Offer builder (for freelancer inside chat)
  const [showOfferForm, setShowOfferForm] = useState(false);
  const [milestones, setMilestones] = useState<DraftMilestone[]>([
    { title: "Full delivery", amount: "100", daysFromNow: "5", reviewHours: "48" },
  ]);
  const [offerBusy, setOfferBusy] = useState(false);
  const [acceptingOfferId, setAcceptingOfferId] = useState<string | null>(null);

  const bottomRef = useRef<HTMLDivElement>(null);

  const loadConversation = useCallback(
    async (silent = false) => {
      if (!id) return;
      if (!silent) setLoading(true);
      try {
        const [session, detail] = await Promise.all([
          getCurrentUser(),
          fetchConversationDetail(id),
        ]);
        setViewer(session?.user ?? null);
        setConvo(detail.conversation);
      } catch (err) {
        if (!silent) {
          setError(
            err instanceof Error ? err.message : "Could not load chat."
          );
        }
      } finally {
        if (!silent) setLoading(false);
      }
    },
    [id]
  );

  useEffect(() => {
    loadConversation(false);
    // Poll every 4 seconds so messages appear without page refresh (PRD C2)
    const timer = setInterval(() => loadConversation(true), 4000);
    return () => clearInterval(timer);
  }, [loadConversation]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [convo?.messages.length]);

  const isFreelancer = Boolean(
    viewer && convo && viewer.id === convo.freelancerId
  );
  const isClient = Boolean(viewer && convo && viewer.id === convo.clientId);

  async function handleSendText(e: React.FormEvent) {
    e.preventDefault();
    if (!convo || (!text.trim() && !linkUrl.trim())) return;

    setSending(true);
    setActionError("");
    try {
      await sendChatMessage(convo.id, {
        body: text.trim() || "Shared a link",
        ...(linkUrl.trim() ? { linkUrl: linkUrl.trim() } : {}),
      });
      setText("");
      setLinkUrl("");
      setShowLinkInput(false);
      await loadConversation(true);
    } catch (err) {
      setActionError(
        err instanceof Error ? err.message : "Failed to send message."
      );
    } finally {
      setSending(false);
    }
  }

  function addMilestoneRow() {
    setMilestones((prev) => [
      ...prev,
      {
        title: `Milestone ${prev.length + 1}`,
        amount: "100",
        daysFromNow: "7",
        reviewHours: "48",
      },
    ]);
  }

  function updateMilestoneRow(
    idx: number,
    field: keyof DraftMilestone,
    val: string
  ) {
    setMilestones((prev) =>
      prev.map((m, i) => (i === idx ? { ...m, [field]: val } : m))
    );
  }

  function removeMilestoneRow(idx: number) {
    setMilestones((prev) => prev.filter((_, i) => i !== idx));
  }

  async function handleSendOffer(e: React.FormEvent) {
    e.preventDefault();
    if (!convo) return;
    setActionError("");

    const nowSec = Math.floor(Date.now() / 1000);
    const formatted: OfferMilestone[] = [];

    for (const m of milestones) {
      const amt = Number(m.amount);
      const days = Number(m.daysFromNow);
      const revHrs = Number(m.reviewHours);
      if (!m.title.trim()) {
        setActionError("Every milestone needs a title.");
        return;
      }
      if (!Number.isFinite(amt) || amt <= 0) {
        setActionError("Milestone amounts must be greater than 0.");
        return;
      }
      if (!Number.isFinite(days) || days <= 0) {
        setActionError("Delivery deadlines must be in the future (at least 1 day).");
        return;
      }
      if (!Number.isFinite(revHrs) || revHrs < 1) {
        setActionError("Review window must be at least 1 hour.");
        return;
      }
      formatted.push({
        title: m.title.trim(),
        amount: m.amount.trim(),
        deliveryDeadline: nowSec + Math.round(days * 86400),
        reviewWindowSeconds: Math.round(revHrs * 3600),
      });
    }

    setOfferBusy(true);
    try {
      await sendOfferInChat(convo.id, formatted);
      setShowOfferForm(false);
      await loadConversation(true);
    } catch (err) {
      setActionError(
        err instanceof Error ? err.message : "Could not send offer."
      );
    } finally {
      setOfferBusy(false);
    }
  }

  async function handleAcceptOffer(offer: ChatOffer) {
    if (!convo) return;
    setAcceptingOfferId(offer.id);
    setActionError("");
    try {
      await acceptOfferAndCreateEscrow(convo, offer);
      await loadConversation(true);
    } catch (err) {
      setActionError(
        err instanceof Error
          ? err.message
          : "Could not accept offer and create escrow."
      );
    } finally {
      setAcceptingOfferId(null);
    }
  }

  async function handleDeclineOffer(offerId: string) {
    setActionError("");
    try {
      await declineOffer(offerId);
      await loadConversation(true);
    } catch (err) {
      setActionError(
        err instanceof Error ? err.message : "Could not decline offer."
      );
    }
  }

  const offerTotal = milestones.reduce(
    (sum, m) => sum + (Number(m.amount) || 0),
    0
  );

  return (
    <main className="mx-auto max-w-4xl px-5 py-8">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <Link
          href="/messages"
          className="text-xs font-semibold text-zinc-500 no-underline hover:text-black"
        >
          ← All conversations
        </Link>

        {convo?.activeAgreementId && (
          <Link
            href={`/agreements/${convo.activeAgreementId}`}
            className="rounded-xl bg-emerald-600 px-4 py-2 text-xs font-semibold text-white no-underline hover:bg-emerald-700"
          >
            Open Active Escrow Agreement →
          </Link>
        )}
      </div>

      {loading ? (
        <div className="rounded-2xl border border-zinc-200 bg-white p-12 text-center text-sm text-zinc-500">
          Loading conversation...
        </div>
      ) : !convo ? (
        <div className="rounded-2xl border border-zinc-200 bg-white p-10 text-center text-sm text-rose-700">
          {error || "Conversation not found."}
        </div>
      ) : (
        <div className="overflow-hidden rounded-2xl border border-zinc-200 bg-white shadow-sm">
          {/* Chat Header */}
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-zinc-200 bg-[#08090c] px-6 py-4 text-white">
            <div>
              <p className="m-0 text-sm font-bold">
                {isFreelancer ? convo.clientName : convo.freelancerName}
              </p>
              <p className="m-0 text-xs text-zinc-400">
                Service: {convo.listingTitle}
              </p>
            </div>

            {isFreelancer && (
              <button
                type="button"
                onClick={() => setShowOfferForm((v) => !v)}
                className="m-0 rounded-xl border-0 bg-white px-4 py-2 text-xs font-semibold text-black hover:bg-zinc-200"
              >
                {showOfferForm ? "Close Offer Builder" : "+ Send Milestone Offer"}
              </button>
            )}
          </div>

          {/* Inline Offer Builder (Freelancer only) */}
          {showOfferForm && isFreelancer && (
            <form
              onSubmit={handleSendOffer}
              className="border-b border-zinc-200 bg-[#f7f7f5] p-6"
            >
              <div className="flex items-center justify-between">
                <div>
                  <h2 className="text-sm font-bold text-black">
                    Create Milestone Offer
                  </h2>
                  <p className="m-0 text-xs text-zinc-600">
                    When accepted, these terms lock into an on-chain escrow
                    agreement.
                  </p>
                </div>
                <span className="font-mono text-sm font-bold text-black">
                  Total: {offerTotal.toFixed(2)} USDC
                </span>
              </div>

              <div className="mt-4 space-y-3">
                {milestones.map((m, idx) => (
                  <div
                    key={idx}
                    className="grid gap-3 rounded-xl border border-zinc-200 bg-white p-4 sm:grid-cols-12"
                  >
                    <div className="sm:col-span-5">
                      <label className="m-0 block text-[11px] font-semibold text-zinc-600">
                        Milestone {idx + 1} title
                      </label>
                      <input
                        type="text"
                        required
                        value={m.title}
                        onChange={(e) =>
                          updateMilestoneRow(idx, "title", e.target.value)
                        }
                        className="mt-1 rounded-lg border border-zinc-300 px-3 py-2 text-xs"
                      />
                    </div>
                    <div className="sm:col-span-2">
                      <label className="m-0 block text-[11px] font-semibold text-zinc-600">
                        Amount (USDC)
                      </label>
                      <input
                        type="number"
                        min={1}
                        step="0.01"
                        required
                        value={m.amount}
                        onChange={(e) =>
                          updateMilestoneRow(idx, "amount", e.target.value)
                        }
                        className="mt-1 rounded-lg border border-zinc-300 px-3 py-2 text-xs"
                      />
                    </div>
                    <div className="sm:col-span-2">
                      <label className="m-0 block text-[11px] font-semibold text-zinc-600">
                        Due (days)
                      </label>
                      <input
                        type="number"
                        min={1}
                        required
                        value={m.daysFromNow}
                        onChange={(e) =>
                          updateMilestoneRow(idx, "daysFromNow", e.target.value)
                        }
                        className="mt-1 rounded-lg border border-zinc-300 px-3 py-2 text-xs"
                      />
                    </div>
                    <div className="sm:col-span-2">
                      <label className="m-0 block text-[11px] font-semibold text-zinc-600">
                        Review (hrs)
                      </label>
                      <input
                        type="number"
                        min={1}
                        required
                        value={m.reviewHours}
                        onChange={(e) =>
                          updateMilestoneRow(idx, "reviewHours", e.target.value)
                        }
                        className="mt-1 rounded-lg border border-zinc-300 px-3 py-2 text-xs"
                      />
                    </div>
                    <div className="flex items-end sm:col-span-1">
                      {milestones.length > 1 && (
                        <button
                          type="button"
                          onClick={() => removeMilestoneRow(idx)}
                          className="m-0 w-full rounded-lg border border-zinc-300 bg-white px-2 py-2 text-xs text-zinc-600 hover:border-rose-400 hover:bg-rose-50 hover:text-rose-700"
                        >
                          ✕
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>

              <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
                <button
                  type="button"
                  onClick={addMilestoneRow}
                  className="m-0 rounded-xl border border-zinc-300 bg-white px-3.5 py-2 text-xs font-semibold text-black hover:border-black hover:bg-zinc-50"
                >
                  + Add another milestone
                </button>

                <button
                  type="submit"
                  disabled={offerBusy}
                  className="m-0 rounded-xl border-0 bg-black px-5 py-2.5 text-xs font-semibold text-white hover:bg-zinc-800 disabled:opacity-50"
                >
                  {offerBusy ? "Sending offer..." : "Send Offer in Chat"}
                </button>
              </div>
            </form>
          )}

          {/* Message Feed */}
          <div className="h-[460px] space-y-4 overflow-y-auto bg-[#fafafa] p-5 sm:p-6">
            {convo.messages.length === 0 ? (
              <div className="py-20 text-center text-sm text-zinc-500">
                No messages yet. Say hello and discuss the scope below.
              </div>
            ) : (
              convo.messages.map((msg) => {
                const isMine = viewer?.id === msg.senderId;

                if (msg.type === "system") {
                  return (
                    <div
                      key={msg.id}
                      className="mx-auto max-w-md rounded-xl border border-zinc-200 bg-white px-4 py-2.5 text-center text-xs text-zinc-600"
                    >
                      <span>{msg.body}</span>
                      {msg.agreementId && (
                        <Link
                          href={`/agreements/${msg.agreementId}`}
                          className="ml-2 font-semibold text-emerald-700 underline"
                        >
                          View Escrow →
                        </Link>
                      )}
                    </div>
                  );
                }

                if (msg.type === "offer" && msg.offer) {
                  const o = msg.offer;
                  return (
                    <div
                      key={msg.id}
                      className="mx-auto max-w-lg rounded-2xl border border-black/15 bg-white p-5 shadow-sm"
                    >
                      <div className="flex items-center justify-between border-b border-zinc-100 pb-3">
                        <span className="font-mono text-xs font-bold uppercase tracking-wider text-zinc-500">
                          Milestone Offer
                        </span>
                        <span
                          className={`rounded-full px-2.5 py-0.5 font-mono text-[11px] font-semibold ${
                            o.status === "accepted"
                              ? "bg-emerald-50 text-emerald-700"
                              : o.status === "declined"
                              ? "bg-zinc-100 text-zinc-500"
                              : "bg-amber-50 text-amber-800"
                          }`}
                        >
                          {o.status}
                        </span>
                      </div>

                      <div className="mt-3 space-y-2">
                        {o.milestones.map((m, i) => (
                          <div
                            key={i}
                            className="flex items-center justify-between text-xs"
                          >
                            <span className="font-medium text-zinc-800">
                              {i + 1}. {m.title}
                            </span>
                            <span className="font-mono font-semibold text-black">
                              {m.amount} USDC
                            </span>
                          </div>
                        ))}
                      </div>

                      <div className="mt-3 flex items-center justify-between border-t border-zinc-100 pt-3 text-sm font-bold">
                        <span>Total</span>
                        <span className="font-mono">{o.totalAmount} USDC</span>
                      </div>

                      {o.status === "pending" && isClient && (
                        <div className="mt-4 flex flex-wrap gap-2">
                          <button
                            type="button"
                            disabled={acceptingOfferId === o.id}
                            onClick={() => handleAcceptOffer(o)}
                            className="m-0 rounded-xl border-0 bg-black px-4 py-2.5 text-xs font-semibold text-white hover:bg-zinc-800 disabled:opacity-50"
                          >
                            {acceptingOfferId === o.id
                              ? "Locking Escrow..."
                              : "Accept & Create Escrow"}
                          </button>
                          <button
                            type="button"
                            disabled={acceptingOfferId === o.id}
                            onClick={() => handleDeclineOffer(o.id)}
                            className="m-0 rounded-xl border border-zinc-300 bg-white px-4 py-2.5 text-xs font-semibold text-zinc-700 hover:border-black hover:bg-zinc-50"
                          >
                            Decline
                          </button>
                        </div>
                      )}

                      {o.agreementId && (
                        <div className="mt-4">
                          <Link
                            href={`/agreements/${o.agreementId}`}
                            className="inline-flex rounded-xl bg-emerald-600 px-4 py-2 text-xs font-semibold text-white no-underline hover:bg-emerald-700"
                          >
                            Fund / Manage Escrow Agreement →
                          </Link>
                        </div>
                      )}
                    </div>
                  );
                }

                return (
                  <div
                    key={msg.id}
                    className={`flex flex-col ${
                      isMine ? "items-end" : "items-start"
                    }`}
                  >
                    <span className="mb-1 text-[11px] text-zinc-400">
                      {msg.senderName}
                    </span>
                    <div
                      className={`max-w-[82%] rounded-2xl px-4 py-2.5 text-sm ${
                        isMine
                          ? "rounded-tr-sm bg-black text-white"
                          : "rounded-tl-sm border border-zinc-200 bg-white text-zinc-800"
                      }`}
                    >
                      <p className="m-0 whitespace-pre-wrap">{msg.body}</p>
                      {msg.linkUrl && (
                        <a
                          href={msg.linkUrl}
                          target="_blank"
                          rel="noreferrer"
                          className={`mt-1.5 block font-mono text-xs underline ${
                            isMine ? "text-emerald-300" : "text-emerald-700"
                          }`}
                        >
                          {msg.linkUrl} ↗
                        </a>
                      )}
                    </div>
                  </div>
                );
              })
            )}
            <div ref={bottomRef} />
          </div>

          {actionError && (
            <div className="border-t border-rose-200 bg-rose-50 px-5 py-2.5 text-xs font-medium text-rose-700">
              {actionError}
            </div>
          )}

          {/* Message Composer */}
          <form
            onSubmit={handleSendText}
            className="border-t border-zinc-200 bg-white p-4"
          >
            {showLinkInput && (
              <div className="mb-2.5">
                <input
                  type="url"
                  value={linkUrl}
                  onChange={(e) => setLinkUrl(e.target.value)}
                  placeholder="Paste deliverable or reference link (https://...)"
                  className="m-0 rounded-xl border border-zinc-300 px-3.5 py-2 font-mono text-xs"
                />
              </div>
            )}

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setShowLinkInput((v) => !v)}
                className="m-0 shrink-0 rounded-xl border border-zinc-300 bg-white px-3 py-2.5 text-xs font-semibold text-zinc-700 hover:border-black hover:bg-zinc-50"
              >
                {showLinkInput ? "Hide Link" : "+ Link"}
              </button>

              <input
                type="text"
                value={text}
                onChange={(e) => setText(e.target.value)}
                placeholder="Write a message..."
                className="m-0 flex-1 rounded-xl border border-zinc-300 px-4 py-2.5 text-sm"
              />

              <button
                type="submit"
                disabled={sending}
                className="m-0 shrink-0 rounded-xl border-0 bg-black px-5 py-2.5 text-xs font-semibold text-white hover:bg-zinc-800 disabled:opacity-50"
              >
                {sending ? "..." : "Send"}
              </button>
            </div>
          </form>
        </div>
      )}
    </main>
  );
}

export default function ConversationPage() {
  return (
    <div className="min-h-screen bg-[#f7f7f5] text-[#09090b]">
      <Navbar />
      <Suspense
        fallback={
          <div className="mx-auto max-w-4xl px-5 py-14 text-center text-sm text-zinc-500">
            Loading conversation...
          </div>
        }
      >
        <ChatRoomInner />
      </Suspense>
    </div>
  );
}