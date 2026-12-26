import { http } from "@/lib/http";
import type { ActionExtra, ActionName, Agreement, CreateAgreementBody, MilestoneBody, PreparedTx, SubmitResult } from "@/types";

export { ApiRequestError } from "@/lib/http";

export type NetworkInfo = {
  escrow: string;
  usdcContract: string;
  usdcIssuer: string;
  arbiter: string | null;
  googleSignIn: boolean;
};

export const api = {
  network: () => http<NetworkInfo>("/api/network"),
  prepareCreateAgreement: (body: CreateAgreementBody) => http<PreparedTx>("/api/agreements/prepare", "POST", body),
  prepareOffer: (conversationId: string, milestones: MilestoneBody[]) =>
    http<PreparedTx>(`/api/conversations/${conversationId}/offers/prepare`, "POST", { milestones }),
  prepareAction: (id: number, action: ActionName, address: string, extra: ActionExtra = {}) =>
    http<PreparedTx>(`/api/agreements/${id}/actions/${action}/prepare`, "POST", { address, ...extra }),
  prepareWithdrawal: (address: string) => http<PreparedTx>("/api/withdrawals/prepare", "POST", { address }),
  prepareSend: (to: string, amount: string) => http<PreparedTx>("/api/wallet/send/prepare", "POST", { to, amount }),
  prepareBytes: (bytes: number) => http<PreparedTx>("/api/bytes/buy/prepare", "POST", { bytes }),
  submitSignature: (id: string, signedAuth: string) => http<SubmitResult>("/api/transactions/submit", "POST", { id, signedAuth }),
  submitTransaction: (signedXdr: string) => http<SubmitResult>("/api/transactions/submit", "POST", { signedXdr }),
  getAgreement: (id: number) => http<Agreement>(`/api/agreements/${id}`),
  listAgreements: (address: string) => http<Agreement[]>(`/api/agreements?address=${encodeURIComponent(address)}`),
  listDisputes: () => http<{ disputes: Agreement[] }>("/api/disputes"),
};
