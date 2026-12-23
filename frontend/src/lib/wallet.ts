import { isConnected, requestAccess, getNetwork, signTransaction } from "@stellar/freighter-api";
import { NETWORK_PASSPHRASE } from "@/config";

// Freighter returns { error } objects instead of throwing, so unwrap them here.
function errorText(e: unknown): string {
  if (!e) return "";
  if (typeof e === "string") return e;
  if (typeof e === "object" && "message" in e) return String((e as { message: unknown }).message);
  return "Unknown wallet error";
}

// Thrown when the Freighter extension is not installed (or not reachable) in this browser.
export class WalletNotInstalledError extends Error {
  constructor() {
    super("Freighter wallet not found in this browser.");
    this.name = "WalletNotInstalledError";
  }
}

export async function connectWallet(): Promise<string> {
  const status = await isConnected();
  if (status.error || !status.isConnected) {
    throw new WalletNotInstalledError();
  }

  const access = await requestAccess();
  if (access.error) throw new Error(errorText(access.error));

  const net = await getNetwork();
  if (net.error || net.networkPassphrase !== NETWORK_PASSPHRASE) {
    throw new Error("Freighter is not on Testnet. Switch the network in Freighter and try again.");
  }

  return access.address;
}

// Opens Freighter so the user can approve the transaction. Returns the signed transaction.
export async function signXdr(xdr: string, address: string): Promise<string> {
  const signed = await signTransaction(xdr, { networkPassphrase: NETWORK_PASSPHRASE, address });
  if (signed.error) throw new Error(errorText(signed.error));
  return signed.signedTxXdr;
}