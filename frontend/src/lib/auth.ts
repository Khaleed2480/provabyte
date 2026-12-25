import type { WalletMode } from "@/lib/wallet";

const API_BASE = process.env.NEXT_PUBLIC_API_URL ?? "";

export interface UserProfile {
  id: string;
  email: string;
  displayName: string;
  role: "client" | "freelancer" | "arbiter";
}

export interface WalletInfo {
  activeMode: WalletMode;
  managedPublicKey: string;
  varialPublicKey: string | null;
  usdcTrustlineReady: boolean;
  balances: {
    xlm: string;
    usdc: string;
  };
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

export function getGoogleLoginUrl(): string {
  return `${API_BASE}/api/auth/google`;
}

export async function emailAuth(payload: {
  mode: "login" | "register";
  email: string;
  password: string;
  displayName?: string;
  role?: "client" | "freelancer";
}): Promise<{ user: UserProfile }> {
  return apiFetch("/api/auth/email", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export async function getCurrentUser(): Promise<{ user: UserProfile } | null> {
  try {
    return await apiFetch<{ user: UserProfile }>("/api/auth/me");
  } catch {
    return null;
  }
}

export async function logout(): Promise<void> {
  await apiFetch("/api/auth/logout", { method: "POST" });
}

export async function getWalletMe(): Promise<WalletInfo> {
  return apiFetch<WalletInfo>("/api/wallet/me");
}

export async function requestTestnetFaucet(): Promise<{
  txHash: string;
  balances: { xlm: string; usdc: string };
}> {
  return apiFetch("/api/wallet/faucet", { method: "POST" });
}

export async function saveWalletMode(payload: {
  mode: WalletMode;
  varialPublicKey?: string;
}): Promise<WalletInfo> {
  return apiFetch("/api/wallet/mode", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}