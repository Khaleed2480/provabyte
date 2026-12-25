import {
  isConnected,
  requestAccess,
  getNetwork,
  signTransaction,
} from "@stellar/freighter-api";
import { NETWORK_PASSPHRASE } from "@/config";

export type WalletMode = "managed" | "varial";

const WALLET_MODE_KEY = "provabyte_wallet_mode";
const API_BASE = process.env.NEXT_PUBLIC_API_URL ?? "";

// Varial/Freighter returns { error } objects instead of throwing, so unwrap them here.
function errorText(e: unknown): string {
  if (!e) return "";
  if (typeof e === "string") return e;
  if (typeof e === "object" && "message" in e) {
    return String((e as { message: unknown }).message);
  }
  return "Unknown wallet error";
}

// Thrown when the Varial extension is not installed (or not reachable) in this browser.
export class WalletNotInstalledError extends Error {
  constructor() {
    super("Varial wallet not found in this browser.");
    this.name = "WalletNotInstalledError";
  }
}

export function getActiveWalletMode(): WalletMode {
  if (typeof window === "undefined") return "managed";
  const saved = window.localStorage.getItem(WALLET_MODE_KEY);
  return saved === "varial" ? "varial" : "managed";
}

export function setActiveWalletMode(mode: WalletMode): void {
  if (typeof window === "undefined") return;
  window.localStorage.setItem(WALLET_MODE_KEY, mode);
}

// Optional: connect external Varial browser extension and switch active mode to "varial".
export async function connectWallet(): Promise<string> {
  const status = await isConnected();
  if (status.error || !status.isConnected) {
    throw new WalletNotInstalledError();
  }

  const access = await requestAccess();
  if (access.error) throw new Error(errorText(access.error));

  const net = await getNetwork();
  if (net.error || net.networkPassphrase !== NETWORK_PASSPHRASE) {
    throw new Error(
      "Varial is not on Testnet. Switch the network in Varial and try again."
    );
  }

  setActiveWalletMode("varial");
  return access.address;
}

async function signWithVarial(xdr: string, address?: string): Promise<string> {
  const status = await isConnected();
  if (status.error || !status.isConnected) {
    throw new WalletNotInstalledError();
  }

  const net = await getNetwork();
  if (net.error || net.networkPassphrase !== NETWORK_PASSPHRASE) {
    throw new Error(
      "Varial is not on Testnet. Switch the network in Varial and try again."
    );
  }

  const res = await signTransaction(xdr, {
    networkPassphrase: NETWORK_PASSPHRASE,
    ...(address ? { address } : {}),
  });

  if (res.error) throw new Error(errorText(res.error));
  if (!res.signedTxXdr) {
    throw new Error("Varial returned an empty signature.");
  }

  return res.signedTxXdr;
}

// Used by all escrow actions (fund, deliver, approve, dispute, claim, refund).
// Signs via the in-app wallet ("managed") by default, or Varial if connected.
export async function signXdr(xdr: string, address?: string): Promise<string> {
  const mode = getActiveWalletMode();

  if (mode === "varial") {
    return await signWithVarial(xdr, address);
  }

  // In-app managed wallet: backend verifies user session & signs the testnet XDR
  const res = await fetch(`${API_BASE}/api/wallet/sign`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    credentials: "include",
    body: JSON.stringify({ xdr, address }),
  });

  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(
      err.message || "Failed to sign transaction with in-app wallet."
    );
  }

  const data: { signedXdr: string } = await res.json();
  return data.signedXdr;
}