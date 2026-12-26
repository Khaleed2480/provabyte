"use client";

import { useEffect, useRef } from "react";
import { askAboutBackup, atRisk, useBackupQuestion } from "@/lib/backup";
import { useSession } from "@/lib/session";

const FIX = {
  not_synced: {
    title: "Turn on backup for your login",
    steps: [
      "iPhone or Mac: turn on iCloud Keychain in your Apple account settings.",
      "Android or Chrome: sign in to your Google account and turn on sync for passwords and passkeys.",
      "Then sign out here and sign in again. If the backup worked, this message will not come back.",
    ],
  },
  device_only: {
    title: "This login has no backup",
    steps: [
      "The passkey you chose cannot be copied to another device.",
      "To be safe, create a new account and save its passkey in Google Password Manager or iCloud Keychain.",
      "If this account already holds money, send it to the new account from the wallet page.",
    ],
  },
};

// Opens after every sign up and sign in, but only when the device reports no backup.
export default function BackupWarning() {
  const asked = useBackupQuestion();
  const { user, wallet } = useSession();
  const box = useRef<HTMLDialogElement>(null);
  const backup = wallet?.passkey?.backup;
  const fix = user && asked && atRisk(backup) ? FIX[backup === "not_synced" ? "not_synced" : "device_only"] : null;
  const open = fix !== null;

  useEffect(() => {
    if (open) box.current?.showModal();
  }, [open]);

  if (!fix) return null;
  return (
    <dialog ref={box} className="modal" aria-labelledby="backup-title" onClose={() => askAboutBackup(false)}>
      <h2 id="backup-title" className="text-2xl">{fix.title}</h2>
      <p className="mt-3">
        <b>If you lose this device, you lose this account and its money.</b> Only you hold the key, so we cannot recover it.
      </p>
      <ol className="mt-4 list-none border-t border-line p-0">
        {fix.steps.map((step, i) => (
          <li key={step} className="flex gap-4 border-b border-line py-3">
            <span className="mono font-semibold text-muted">{i + 1}</span>
            {step}
          </li>
        ))}
      </ol>
      <button type="button" className="mt-6 w-full" onClick={() => box.current?.close()}>
        I understand
      </button>
    </dialog>
  );
}
