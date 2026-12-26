import { useSyncExternalStore } from "react";
import { sessionAddress, useSession } from "@/lib/session";

// Address of a Varial wallet connected without an account. One shared wallet address for the whole site. It lives in sessionStorage, so it survives
// moving between pages and refreshes, and is forgotten when the browser tab is closed.
const KEY = "provabyte.wallet";
const listeners = new Set<() => void>();
let current: string | null = null;
let loaded = false;

function readStored(): string | null {
  try {
    return window.sessionStorage.getItem(KEY);
  } catch {
    return null;
  }
}

function getSnapshot(): string | null {
  if (!loaded) {
    current = readStored();
    loaded = true;
  }
  return current;
}

function getServerSnapshot(): string | null {
  return null;
}

function subscribe(callback: () => void) {
  listeners.add(callback);
  return () => {
    listeners.delete(callback);
  };
}

export function setWalletAddress(address: string | null) {
  current = address;
  loaded = true;
  try {
    if (address) window.sessionStorage.setItem(KEY, address);
    else window.sessionStorage.removeItem(KEY);
  } catch {
    // Storage is blocked; the address still works for this page view.
  }
  listeners.forEach((listener) => listener());
}

// Works like useState: const [wallet, setWallet] = useWalletState();
// A signed-in account's wallet wins over one connected by hand.
export function useWalletState(): [string | null, (address: string | null) => void] {
  const connected = useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
  const { wallet } = useSession();
  return [sessionAddress(wallet) ?? connected, setWalletAddress];
}
