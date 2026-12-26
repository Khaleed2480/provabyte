import { API_BASE } from "@/config";

export class ApiRequestError extends Error {
  constructor(
    readonly code: string,
    message: string,
    readonly status = 0,
  ) {
    super(message);
  }
}

// The only fetch wrapper. Errors always carry a message that is safe to show.
export async function http<T>(path: string, method = "GET", body?: unknown): Promise<T> {
  let res: Response;
  try {
    res = await fetch(`${API_BASE}${path}`, {
      method,
      credentials: "include",
      ...(body === undefined ? {} : { headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) }),
    });
  } catch {
    throw new ApiRequestError("NetworkError", "Cannot reach Provabyte right now. Check your connection and try again.");
  }
  const data = await res.json().catch(() => null);
  if (!res.ok) {
    throw new ApiRequestError(
      data?.code ?? "HttpError",
      data?.message ?? "Provabyte is not responding right now. Try again in a moment.",
      res.status,
    );
  }
  return data as T;
}

export const errorMessage = (e: unknown, fallback = "Something went wrong.") => (e instanceof Error ? e.message : fallback);
