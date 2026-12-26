"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useState, useSyncExternalStore } from "react";
import EmailForm from "@/components/auth/EmailForm";
import PasskeyForm from "@/components/auth/PasskeyForm";
import type { Role } from "@/components/auth/RolePicker";
import { api } from "@/lib/api";
import { getGoogleLoginUrl } from "@/lib/auth";
import { askAboutBackup } from "@/lib/backup";
import { safeNext } from "@/lib/nav";
import { passkeysWork } from "@/lib/passkey";
import { refreshSession, useSession } from "@/lib/session";

const GOOGLE_ERRORS: Record<string, string> = {
  google_not_configured: "Google sign-in is not switched on yet. Use a passkey or your email instead.",
  google_cancelled: "Google sign-in was cancelled.",
};
const never = () => () => {};

function AuthForm() {
  const router = useRouter();
  const params = useSearchParams();
  const next = safeNext(params.get("next"));
  const role: Role = params.get("role") === "freelancer" ? "freelancer" : "client";
  const { user } = useSession();
  const [joining, setJoining] = useState(params.get("mode") !== "login");
  const [withEmail, setWithEmail] = useState(false);
  const [leaving, setLeaving] = useState(false);
  const [google, setGoogle] = useState(false);
  const canPasskey = useSyncExternalStore(never, passkeysWork, () => true);
  const useEmail = withEmail || !canPasskey;
  const googleError = GOOGLE_ERRORS[params.get("error") ?? ""];

  // The Google button only appears when the server can actually use it.
  useEffect(() => {
    api.network().then((n) => setGoogle(n.googleSignIn)).catch(() => {});
  }, []);

  async function handleDone() {
    setLeaving(true);
    askAboutBackup(true);
    await refreshSession();
    router.push(next);
  }

  if (user && !leaving) {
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
      <p className="lede">{joining ? "It comes with your own testnet wallet. There is nothing to install." : "Sign in to your jobs, chats and wallet."}</p>
      {googleError && <p role="alert" className="alert">{googleError}</p>}

      {useEmail ? (
        <EmailForm key={`email-${joining}`} joining={joining} firstRole={role} onDone={handleDone} />
      ) : (
        <PasskeyForm key={`passkey-${joining}`} joining={joining} firstRole={role} onDone={handleDone} />
      )}

      <div className="grid gap-2.5">
        {google && (
          <a href={getGoogleLoginUrl(role)} className="btn ghost w-full">
            Continue with Google
          </a>
        )}
        {canPasskey && (
          <button type="button" className="ghost w-full" onClick={() => setWithEmail((v) => !v)}>
            {useEmail ? "Use a passkey instead" : "Use email and password instead"}
          </button>
        )}
      </div>

      <p className="mt-4 flex flex-wrap items-center gap-x-2">
        {joining ? "Already have an account?" : "New to Provabyte?"}
        <button type="button" className="text" onClick={() => setJoining((v) => !v)}>
          {joining ? "Sign in instead" : "Create an account"}
        </button>
      </p>
      <p className="small mt-2">
        By continuing, you accept our <Link href="/terms">Terms and Conditions</Link> and <Link href="/privacy">Privacy Policy</Link>.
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
