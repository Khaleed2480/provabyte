"use client";

import { Fingerprint } from "lucide-react";
import { useState } from "react";
import PersonMark from "@/components/print/PersonMark";
import RolePicker, { type Role } from "@/components/auth/RolePicker";
import { errorMessage } from "@/lib/http";
import { passkeySignIn, passkeySignUp } from "@/lib/passkey";

type Props = { joining: boolean; firstRole: Role; onDone: () => Promise<void> };

// A name and a fingerprint. Nothing to remember, and nothing for anyone to steal from us.
export default function PasskeyForm({ joining, firstRole, onDone }: Props) {
  const [role, setRole] = useState<Role>(firstRole);
  const [name, setName] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      await (joining ? passkeySignUp(name.trim(), role) : passkeySignIn());
      await onDone();
    } catch (err) {
      setError(errorMessage(err, "That did not work. Try again."));
      setBusy(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="card explain">
      {joining && (
        <>
          <RolePicker role={role} onChange={setRole} />
          <div className="flex items-end gap-4">
            <label className="min-w-0 flex-1">
              Your name
              <input required maxLength={60} autoComplete="name" value={name} onChange={(e) => setName(e.target.value)} />
            </label>
            <PersonMark name={name || "?"} large />
          </div>
          <p className="small mt-2">The seal is yours. It is drawn from your name.</p>
        </>
      )}
      {!joining && (
        <>
          <p>Use the same fingerprint, face or screen lock you signed up with.</p>
          <p className="small mt-2">New phone or computer? On a device that is already signed in, open your wallet and choose Add another device.</p>
        </>
      )}
      {error && <p role="alert" className="alert">{error}</p>}
      <button type="submit" disabled={busy} className={`w-full ${joining ? "mt-5" : ""}`}>
        <Fingerprint size={20} aria-hidden />
        {busy ? (joining ? "Making your wallet…" : "Signing in…") : joining ? "Create account with passkey" : "Sign in with passkey"}
      </button>
      {joining && (
        <p className="small mt-3">
          Your device asks for your fingerprint, face or screen lock. No password, no email and no seed phrase.
        </p>
      )}
    </form>
  );
}
