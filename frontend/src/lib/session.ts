import { useEffect, useSyncExternalStore } from "react";
import { getCurrentUser, getWalletMe, type UserProfile, type WalletInfo } from "@/lib/auth";
import { setActiveWalletMode } from "@/lib/wallet";

export type Session = { ready: boolean; user: UserProfile | null; wallet: WalletInfo | null; error: string | null };

const EMPTY: Session = { ready: false, user: null, wallet: null, error: null };
const listeners = new Set<() => void>();
let state = EMPTY;
let loading: Promise<void> | null = null;

function update(next: Partial<Session>) {
  state = { ...state, ...next };
  listeners.forEach((l) => l());
}

export function setSessionWallet(wallet: WalletInfo) {
  setActiveWalletMode(wallet.activeMode);
  update({ wallet });
}

export const currentWallet = () => state.wallet;

export const clearSession = () => update({ user: null, wallet: null, ready: true, error: null });

// One shared load for the whole page, however many components ask.
export function refreshSession(): Promise<void> {
  loading ??= (async () => {
    try {
      const session = await getCurrentUser();
      if (!session) return clearSession();
      update({ user: session.user });
      setSessionWallet(await getWalletMe());
      update({ ready: true, error: null });
    } catch (e) {
      update({ ready: true, error: e instanceof Error ? e.message : "Could not load your account." });
    } finally {
      loading = null;
    }
  })();
  return loading;
}

const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => listeners.delete(listener);
};

export function useSession(): Session {
  const session = useSyncExternalStore(subscribe, () => state, () => EMPTY);
  useEffect(() => {
    if (!state.ready) void refreshSession();
  }, []);
  return session;
}

export function sessionAddress(wallet: WalletInfo | null): string | null {
  if (!wallet) return null;
  return wallet.activeMode === "varial" && wallet.varialPublicKey ? wallet.varialPublicKey : wallet.managedPublicKey;
}
