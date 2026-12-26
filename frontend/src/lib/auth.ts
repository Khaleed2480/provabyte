import { API_BASE } from "@/config";
import { ApiRequestError, http } from "@/lib/http";
import type { PasskeyInfo } from "@/lib/passkey";
import type { WalletMode } from "@/lib/wallet";

export interface UserProfile {
  id: string;
  email: string | null;
  displayName: string;
  role: "client" | "freelancer" | "arbiter";
}

export interface WalletInfo {
  activeMode: WalletMode;
  builtInMode: "managed" | "passkey";
  passkey: PasskeyInfo | null;
  managedPublicKey: string;
  varialPublicKey: string | null;
  usdcTrustlineReady: boolean;
  balances: {
    xlm: string;
    usdc: string;
  };
  // Payments the contract is holding because an earlier transfer failed.
  owed: string;
  bytes: number;
}

export function getGoogleLoginUrl(role: "client" | "freelancer"): string {
  return `${API_BASE}/api/auth/google?role=${role}`;
}

export async function emailAuth(payload: {
  mode: "login" | "register";
  email: string;
  password: string;
  displayName?: string;
  role?: "client" | "freelancer";
}): Promise<{ user: UserProfile }> {
  return http("/api/auth/email", "POST", payload);
}

export async function getCurrentUser(): Promise<{ user: UserProfile } | null> {
  try {
    return await http<{ user: UserProfile }>("/api/auth/me");
  } catch (e) {
    if (e instanceof ApiRequestError && e.status === 401) return null;
    throw e;
  }
}

export async function updateAccount(payload: {
  displayName?: string;
  role?: "client" | "freelancer";
}): Promise<{ user: UserProfile }> {
  return http("/api/auth/me", "PATCH", payload);
}

export async function logout(): Promise<void> {
  await http("/api/auth/logout", "POST");
}

export async function getWalletMe(): Promise<WalletInfo> {
  return http<WalletInfo>("/api/wallet/me");
}

export async function requestTestnetFaucet(): Promise<{
  txHash: string;
  balances: { xlm: string; usdc: string };
}> {
  return http("/api/wallet/faucet", "POST");
}

export async function saveWalletMode(payload: {
  mode: WalletMode;
  varialPublicKey?: string;
}): Promise<WalletInfo> {
  return http("/api/wallet/mode", "POST", payload);
}
