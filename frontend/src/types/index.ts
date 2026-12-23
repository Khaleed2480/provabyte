// Shapes shared between the pages and the API. Keep in sync with docs/INTEGRATION.md.
// Amounts are strings like "12.5" (never numbers). Times are unix seconds.

export type AgreementStatus = "Draft" | "Funded";
export type MilestoneStatus = "Pending" | "Submitted" | "Disputed" | "Released" | "Refunded";

export type Milestone = {
  index: number;
  title: string;
  amount: string;
  deliveryDeadline: number;
  reviewWindow: number;
  status: MilestoneStatus;
  submittedAt: number | null;
  deliverableHash: string | null;
};

export type Agreement = {
  id: number;
  freelancer: string;
  client: string;
  arbiter: string;
  status: AgreementStatus;
  total: string;
  termsHash: string;
  milestones: Milestone[];
};

export type CreateAgreementBody = {
  freelancer: string;
  client: string;
  arbiter: string;
  milestones: { title: string; amount: string; deliveryDeadline: number; reviewWindow: number }[];
};

export type ActionName = "fund" | "submit" | "approve" | "dispute" | "claim-silence" | "refund";
export type ActionExtra = { milestoneIndex?: number; deliverableHash?: string };

export type PreparedTx = { xdr: string };
export type SubmitResult = { txHash: string; agreementId?: number };
