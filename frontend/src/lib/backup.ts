import { useSyncExternalStore } from "react";

export type PasskeyBackup = "synced" | "not_synced" | "device_only" | null;

// Set at every sign up and sign in, and kept through a reload until the person closes the warning.
const KEY = "provabyte:check-backup";
const listeners = new Set<() => void>();
const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => listeners.delete(listener);
};

export function askAboutBackup(ask: boolean) {
  if (ask) sessionStorage.setItem(KEY, "1");
  else sessionStorage.removeItem(KEY);
  listeners.forEach((l) => l());
}

export const useBackupQuestion = () =>
  useSyncExternalStore(subscribe, () => sessionStorage.getItem(KEY) !== null, () => false);

export const atRisk = (backup: PasskeyBackup | undefined) => backup === "not_synced" || backup === "device_only";
