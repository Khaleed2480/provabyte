import { API_URL } from "@/config";
import type {
  ActionExtra,
  ActionName,
  Agreement,
  CreateAgreementBody,
  PreparedTx,
  SubmitResult,
} from "@/types";

// ASSUMED endpoint names. When the backend sends the real list, this is the only file to change.

export class ApiRequestError extends Error {
  code: string;
  constructor(code: string, message: string) {
    super(message);
    this.code = code;
  }
}

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  let res: Response;
  try {
    res = await fetch(`${API_URL}${path}`, { ...init, headers: { "Content-Type": "application/json" } });
  } catch {
    throw new ApiRequestError(
      "NetworkError",
      `Cannot reach the API at ${API_URL}. Check that it is running and allows requests from this page (CORS).`,
    );
  }

  if (!res.ok) {
    let code = "HttpError";
    let message = `The API returned status ${res.status}.`;
    try {
      const body = await res.json();
      if (body?.code) code = String(body.code);
      if (body?.message) message = String(body.message);
    } catch {
      // The body was not JSON; keep the default message.
    }
    throw new ApiRequestError(code, message);
  }
  return (await res.json()) as T;
}

export const api = {
  prepareCreateAgreement: (body: CreateAgreementBody) =>
    request<PreparedTx>("/agreements/prepare", { method: "POST", body: JSON.stringify(body) }),

  submitTransaction: (signedXdr: string) =>
    request<SubmitResult>("/transactions/submit", { method: "POST", body: JSON.stringify({ signedXdr }) }),

  getAgreement: (id: number) => request<Agreement>(`/agreements/${id}`),

  listAgreements: (address: string) => request<Agreement[]>(`/agreements?address=${encodeURIComponent(address)}`),

  prepareAction: (id: number, action: ActionName, address: string, extra: ActionExtra = {}) =>
    request<PreparedTx>(`/agreements/${id}/actions/${action}/prepare`, {
      method: "POST",
      body: JSON.stringify({ address, ...extra }),
    }),
};
