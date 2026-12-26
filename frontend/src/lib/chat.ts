import { http } from "@/lib/http";

export type ConversationSummary = {
  id: string;
  with: string;
  myRole: "client" | "freelancer";
  listingTitle: string | null;
  lastMessage: string | null;
  lastAt: string;
  unread: number;
};
export type Conversation = {
  id: string;
  client: { id: string; displayName: string };
  freelancer: { id: string; displayName: string };
  listing: { id: string; title: string } | null;
  job: { id: string; title: string } | null;
  hired: { priceUsdc: number; deliveryDays: number } | null;
  myRole: "client" | "freelancer" | "arbiter";
};
export type Message = {
  seq: number;
  senderId: string | null;
  kind: "text" | "event";
  body: string;
  event: string | null;
  agreementId: number | null;
  milestoneIndex: number | null;
  txHash: string | null;
  createdAt: string;
};
export type Clock = { agreementId: number; milestoneIndex: number; kind: "delivery" | "review"; at: number };

const one = (id: string) => `/api/conversations/${encodeURIComponent(id)}`;

export const chat = {
  list: () => http<{ conversations: ConversationSummary[] }>("/api/conversations"),
  get: (id: string) => http<{ conversation: Conversation }>(one(id)),
  messages: (id: string, after: number) => http<{ messages: Message[] }>(`${one(id)}/messages?after=${after}`),
  send: (id: string, body: string) => http<{ message: Message }>(`${one(id)}/messages`, "POST", { body }),
  notifications: () => http<{ unreadMessages: number; waitingProposals: number; clocks: Clock[] }>("/api/notifications"),
};
