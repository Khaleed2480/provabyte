"use client";

import { useState } from "react";
import RolePicker, { type Role } from "@/components/auth/RolePicker";
import { emailAuth } from "@/lib/auth";
import { errorMessage } from "@/lib/http";

type Props = { joining: boolean; firstRole: Role; onDone: () => Promise<void> };

export default function EmailForm({ joining, firstRole, onDone }: Props) {
  const [role, setRole] = useState<Role>(firstRole);
  const [displayName, setDisplayName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setBusy(true);
    try {
      const mode = joining ? "register" : "login";
      await emailAuth({ mode, email: email.trim(), password, ...(joining ? { displayName: displayName.trim(), role } : {}) });
      await onDone();
    } catch (err) {
      setError(errorMessage(err, "Could not sign in. Try again."));
      setBusy(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="card">
      {joining && (
        <>
          <RolePicker role={role} onChange={setRole} />
          <label>
            Your name
            <input required maxLength={60} autoComplete="name" value={displayName} onChange={(e) => setDisplayName(e.target.value)} />
          </label>
        </>
      )}
      <label className={joining ? "" : "m-0"}>
        Email address
        <input type="email" required autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} />
      </label>
      <label>
        Password
        <input
          type="password"
          required
          minLength={8}
          autoComplete={joining ? "new-password" : "current-password"}
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          aria-describedby={joining ? "password-hint" : undefined}
        />
      </label>
      {joining && <p id="password-hint" className="small mt-1.5">At least 8 characters. We hold the wallet key for email accounts.</p>}
      {error && <p role="alert" className="alert">{error}</p>}
      <button type="submit" disabled={busy} className="mt-5 w-full">
        {busy ? (joining ? "Setting up your wallet…" : "Signing in…") : joining ? "Create account" : "Sign in"}
      </button>
    </form>
  );
}
