import { signXdr } from "@/lib/wallet";

const API_BASE = process.env.NEXT_PUBLIC_API_URL ?? "";

export interface ConversationSummary {
  id: string;
  listingId: string | null;
  listingTitle: string;
  otherPartyId: string;
  otherPartyName: string;
  lastMessage: string;
  lastMessageAt: string;
  unreadCount: number;
  activeAgreementId: string | null;
}

export interface OfferMilestone {
  title: string;
  amount: string; // String to match backend precision requirement
  deliveryDeadline: number; // Unix seconds
  reviewWindowSeconds: number;
}

export interface ChatOffer {
  id: string;
  status: "pending" | "accepted" | "declined";
  totalAmount: string;
  milestones: OfferMilestone[];
  agreementId: string | null;
  txHash: string | null;
}

export interface ChatMessage {
  id: string;
  conversationId: string;
  senderId: string;
  senderName: string;
  type: "text" | "offer" | "system";
  body: string;
  linkUrl?: string | null;
  offer?: ChatOffer | null;
  agreementId?: string | null;
  createdAt: string;
}

export interface ConversationDetail {
  id: string;
  listingId: string | null;
  listingTitle: string;
  clientId: string;
  clientName: string;
  clientAddress: string;
  freelancerId: string;
  freelancerName: string;
  freelancerAddress: string;
  arbiterAddress: string;
  activeAgreementId: string | null;
  messages: ChatMessage[];
}

async function apiFetch<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(`${API_BASE}${path}`, {
    ...init,
    credentials: "include",
    headers: {
      "Content-Type": "application/json",
      ...(init?.headers ?? {}),
    },
  });

  if (!res.ok) {
    const body = await res.json().catch(() => ({}));
    throw new Error(body.message || `Request failed (${res.status})`);
  }

  return res.json();
}

export async function fetchConversations(): Promise<{
  conversations: ConversationSummary[];
}> {
  return apiFetch("/api/conversations");
}

export async function fetchConversationDetail(
  id: string
): Promise<{ conversation: ConversationDetail }> {
  return apiFetch(`/api/conversations/${encodeURIComponent(id)}`);
}

export async function sendChatMessage(
  conversationId: string,
  payload: { body: string; linkUrl?: string }
): Promise<{ message: ChatMessage }> {
  return apiFetch(
    `/api/conversations/${encodeURIComponent(conversationId)}/messages`,
    {
      method: "POST",
      body: JSON.stringify(payload),
    }
  );
}

export async function sendOfferInChat(
  conversationId: string,
  milestones: OfferMilestone[]
): Promise<{ message: ChatMessage }> {
  return apiFetch(
    `/api/conversations/${encodeURIComponent(conversationId)}/offers`,
    {
      method: "POST",
      body: JSON.stringify({ milestones }),
    }
  );
}

export async function declineOffer(offerId: string): Promise<void> {
  await apiFetch(`/api/offers/${encodeURIComponent(offerId)}/decline`, {
    method: "POST",
  });
}

// Bridges an in-chat Offer into your existing 3-step Escrow API flow:
// 1) POST /agreements/prepare  ->  2) signXdr()  ->  3) POST /transactions/submit
// 4) POST /api/offers/:id/accept to link the agreementId back into the chat thread
export async function acceptOfferAndCreateEscrow(
  conversation: ConversationDetail,
  offer: ChatOffer
): Promise<{ agreementId: string; txHash: string }> {
  // Step 1: Ask backend to prepare unsigned agreement transaction
  const prep = await apiFetch<{
    unsignedXdr?: string;
    xdr?: string;
    totalAmount: string;
  }>("/agreements/prepare", {
    method: "POST",
    body: JSON.stringify({
      freelancerAddress: conversation.freelancerAddress,
      clientAddress: conversation.clientAddress,
      arbiterAddress: conversation.arbiterAddress,
      milestones: offer.milestones.map((m) => ({
        title: m.title,
        amount: m.amount,
        deliveryDeadline: m.deliveryDeadline,
        reviewWindow: m.reviewWindowSeconds,
      })),
    }),
  });

  const unsignedXdr = prep.unsignedXdr || prep.xdr;
  if (!unsignedXdr) {
    throw new Error("Backend did not return an unsigned transaction.");
  }

  // Step 2: Sign transaction
  const signedXdr = await signXdr(unsignedXdr);

  // Step 3: Submit signed transaction
  const submitted = await apiFetch<{
    txHash: string;
    agreementId: string;
  }>("/transactions/submit", {
    method: "POST",
    body: JSON.stringify({ signedXdr }),
  });

  // Step 4: Mark offer accepted & record agreementId in the chat thread
  await apiFetch(`/api/offers/${encodeURIComponent(offer.id)}/accept`, {
    method: "POST",
    body: JSON.stringify({
      agreementId: submitted.agreementId,
      txHash: submitted.txHash,
    }),
  });

  return submitted;
}