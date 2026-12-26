"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useState } from "react";
import { api } from "@/lib/api";
import { emailAuth, getGoogleLoginUrl } from "@/lib/auth";
import { errorMessage } from "@/lib/http";
import { safeNext } from "@/lib/nav";
import { refreshSession, useSession } from "@/lib/session";

type Role = "client" | "freelancer";
const ROLES: [Role, string][] = [["client", "Hire talent"], ["freelancer", "Offer services"]];
const GOOGLE_ERRORS: Record<string, string> = {
  google_not_configured: "Google sign-in is not switched on yet. Use your email instead.",
  google_cancelled: "Google sign-in was cancelled.",
};

function AuthForm() {
  const router = useRouter();
  const params = useSearchParams();
  const next = safeNext(params.get("next"));
  const { user } = useSession();
  const [mode, setMode] = useState<"register" | "login">(params.get("mode") === "login" ? "login" : "register");
  const [role, setRole] = useState<Role>(params.get("role") === "freelancer" ? "freelancer" : "client");
  const [displayName, setDisplayName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [google, setGoogle] = useState(false);
  const [error, setError] = useState(GOOGLE_ERRORS[params.get("error") ?? ""] ?? "");
  const joining = mode === "register";

  // The Google button only appears when the server can actually use it.
  useEffect(() => {
    api.network().then((n) => setGoogle(n.googleSignIn)).catch(() => {});
  }, []);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setBusy(true);
    try {
      await emailAuth({ mode, email: email.trim(), password, ...(joining ? { displayName: displayName.trim(), role } : {}) });
      await refreshSession();
      router.push(next);
    } catch (err) {
      setError(errorMessage(err, "Could not sign in. Try again."));
      setBusy(false);
    }
  }

  if (user && !busy) {
    return (
      <>
        <h1 className="page-title">You are signed in</h1>
        <p className="lede">This browser is signed in as {user.displayName}.</p>
        <Link href={next} className="btn">Continue</Link>
      </>
    );
  }

  return (
    <>
      <h1 className="page-title">{joining ? "Create your account" : "Welcome back"}</h1>
      <p className="lede">{joining ? "It comes with a testnet wallet. There is nothing to install." : "Sign in to your chats, agreements and wallet."}</p>

      <form onSubmit={handleSubmit} className="card">
        {joining && (
          <>
            <fieldset className="m-0 mb-4 border-0 p-0">
              <legend>I want to</legend>
              <div className="choice">
                {ROLES.map(([value, label]) => (
                  <label key={value}>
                    <input type="radio" name="role" value={value} checked={role === value} onChange={() => setRole(value)} />
                    {label}
                  </label>
                ))}
              </div>
            </fieldset>
            <label>
              Display name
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
        {joining && <p id="password-hint" className="small mt-1.5">At least 8 characters.</p>}
        {error && <p role="alert" className="alert">{error}</p>}
        <button type="submit" disabled={busy} className="mt-5 w-full">
          {busy ? (joining ? "Setting up your wallet…" : "Signing in…") : joining ? "Create account" : "Sign in"}
        </button>
        {google && (
          <a href={getGoogleLoginUrl(role)} className="btn ghost mt-3 w-full">
            Continue with Google
          </a>
        )}
      </form>

      <p className="mt-4 flex flex-wrap items-center gap-x-2">
        {joining ? "Already have an account?" : "New to Provabyte?"}
        <button
          type="button"
          className="text"
          onClick={() => {
            setMode(joining ? "login" : "register");
            setError("");
          }}
        >
          {joining ? "Sign in instead" : "Create an account"}
        </button>
      </p>
    </>
  );
}

export default function AuthPage() {
  return (
    <main className="shell shell-form">
      <Suspense>
        <AuthForm />
      </Suspense>
    </main>
  );
}
