// Shapes shared between the pages and the API. Keep in sync with the routes in backend/api/src.
// Amounts are strings like "12.5" (never numbers). Times are unix seconds.

export type AgreementStatus = "Draft" | "Funded" | "Cancelled";
export type MilestoneStatus = "Pending" | "Submitted" | "Disputed" | "Released" | "Refunded";

export type Milestone = {
  index: number;
  title: string;
  description: string;
  brief: { hash: string; salt: string | null };
  amount: string;
  deliveryDeadline: number;
  reviewWindow: number;
  status: MilestoneStatus;
  submittedAt: number | null;
  disputedAt: number | null;
  closedAt: number | null;
  paid: string;
  deliverableHash: string | null;
  delivery: { note: string; link: string | null } | null;
  splitOffer: { by: string; toFreelancer: string } | null;
};

export type TxRecord = { hash: string; action: string; milestoneIndex: number | null; at: number };

export type Agreement = {
  id: number;
  freelancer: string;
  client: string;
  arbiter: string;
  status: AgreementStatus;
  total: string;
  termsHash: string;
  arbiterWindow: number;
  conversationId: string | null;
  milestones: Milestone[];
  transactions: TxRecord[];
};

export type MilestoneBody = {
  title: string;
  description: string;
  amount: string;
  deliveryDeadline: number;
  reviewWindow: number;
};
export type CreateAgreementBody = {
  freelancer: string;
  client: string;
  arbiter: string;
  milestones: MilestoneBody[];
};

export type ActionName =
  | "fund"
  | "cancel"
  | "submit"
  | "approve"
  | "dispute"
  | "claim-silence"
  | "refund"
  | "agree-split"
  | "resolve"
  | "expire-dispute";
export type ActionExtra = {
  milestoneIndex?: number;
  deliverableHash?: string;
  note?: string;
  link?: string;
  toFreelancer?: string;
};

// A normal wallet signs a whole transaction. A passkey wallet signs only its own permission.
export type PreparedTx = { xdr: string } | { id: string; auth: string; latestLedger: number };
export type SubmitResult = { txHash: string; agreementId?: number };
