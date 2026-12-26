"use client";

import { Fingerprint } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import DeviceCode from "@/components/DeviceCode";
import { askToJoin, openLink, type LinkState, type NewKey } from "@/lib/devices";
import { errorMessage } from "@/lib/http";
import { deviceName, passkeySignIn } from "@/lib/passkey";
import { refreshSession } from "@/lib/session";

const POLL_MS = 2500;

// Opened on the new device. It makes a key here, then waits for the old device to let it in.
export default function LinkPage() {
  const router = useRouter();
  const [token, setToken] = useState("");
  const [link, setLink] = useState<LinkState | null>(null);
  const [label, setLabel] = useState("");
  const [key, setKey] = useState<NewKey | null>(null);
  const [busy, setBusy] = useState(false);
  const [dead, setDead] = useState("");
  const [error, setError] = useState("");
  const added = link?.state === "added";

  useEffect(() => {
    const found = window.location.hash.slice(1);
    openLink(found)
      .then((l) => {
        setToken(found);
        setLabel(deviceName());
        setLink(l);
      })
      .catch(() => setDead("This link is not valid any more. Make a new one on your other device."));
  }, []);

  useEffect(() => {
    if (!key || added) return;
    const timer = setInterval(() => {
      openLink(token).then(setLink).catch(() => setDead("Your other device did not approve this one. Make a new link to try again."));
    }, POLL_MS);
    return () => clearInterval(timer);
  }, [key, added, token]);

  async function run(job: () => Promise<unknown>) {
    setBusy(true);
    setError("");
    try {
      await job();
    } catch (e) {
      setError(errorMessage(e, "That did not work. Try again."));
    } finally {
      setBusy(false);
    }
  }
  const join = (e: React.FormEvent) => {
    e.preventDefault();
    void run(async () => setKey(await askToJoin(token, link!, label.trim())));
  };
  const enter = () =>
    run(async () => {
      await passkeySignIn();
      await refreshSession();
      router.push("/wallet");
    });

  return (
    <main className="shell shell-form">
      <h1 className="page-title">{added ? "This device is in" : "Add this device"}</h1>
      {dead && !added ? (
        <>
          <p role="alert" className="alert">{dead}</p>
          <Link href="/auth?mode=login" className="btn ghost">Go to sign in</Link>
        </>
      ) : !link ? (
        <p className="lede" role="status">Checking your link.</p>
      ) : added ? (
        <>
          <p className="lede" role="status">It has its own key now. Sign in with the same finger, face or screen lock you just used.</p>
          <button type="button" className="w-full" disabled={busy} onClick={enter}>
            <Fingerprint size={20} aria-hidden />
            {busy ? "Signing in…" : "Sign in with passkey"}
          </button>
        </>
      ) : key ? (
        <>
          <p className="lede">Go back to your other device. If it shows this code, approve it there.</p>
          <div className="card explain">
            <DeviceCode of={key} />
            <p role="status" className="small text-center">Waiting for approval. Keep this page open.</p>
          </div>
        </>
      ) : link.state === "asking" ? (
        <p className="lede">Another device already used this link. Make a new one if that was not you.</p>
      ) : (
        <>
          <p className="lede">It will be able to sign in to {link.displayName}&apos;s account and pay from its wallet.</p>
          <form onSubmit={join} className="card explain">
            <label>
              Name this device
              <input required maxLength={40} value={label} onChange={(e) => setLabel(e.target.value)} />
            </label>
            <button type="submit" className="mt-5 w-full" disabled={busy}>
              <Fingerprint size={20} aria-hidden />
              {busy ? "Waiting for your device…" : "Make a passkey here"}
            </button>
            <p className="small mt-3">Only do this on a device that is yours.</p>
          </form>
        </>
      )}
      {error && <p role="alert" className="alert">{error}</p>}
    </main>
  );
}
