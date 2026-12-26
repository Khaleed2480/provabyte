"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { signInHref } from "@/lib/nav";
import { useSession } from "@/lib/session";
import { setWalletAddress } from "@/lib/useWallet";
import { connectWallet, WalletNotInstalledError } from "@/lib/wallet";

type Props = {
  address: string | null;
  onConnected: (address: string) => void;
};

export default function ConnectWallet({ address, onConnected }: Props) {
  const path = usePathname();
  const { ready, user } = useSession();
  const [error, setError] = useState<string | null>(null);
  const [missing, setMissing] = useState(false);
  const [busy, setBusy] = useState(false);

  async function handleClick() {
    setError(null);
    setMissing(false);
    setBusy(true);
    try {
      onConnected(await connectWallet());
    } catch (e) {
      if (e instanceof WalletNotInstalledError) setMissing(true);
      else setError(e instanceof Error ? e.message : "Could not connect.");
    } finally {
      setBusy(false);
    }
  }

  if (!ready) return null;
  return (
    <div className="wallet">
      {address ? (
        <>
          <span className="small">{user ? "Signing as" : "Connected"}</span>
          <code className="addr mono" title={address}>
            {address.slice(0, 4)}…{address.slice(-4)}
          </code>
          {!user && (
            <button type="button" className="ghost" onClick={() => setWalletAddress(null)}>
              Disconnect
            </button>
          )}
        </>
      ) : (
        <button type="button" className="ghost" onClick={handleClick} disabled={busy}>
          {busy ? "Connecting…" : "Connect Varial"}
        </button>
      )}
      {missing && (
        <p role="alert" className="wallet-error">
          No Varial wallet found in this browser. <Link href={signInHref(path)}>Sign in</Link> to use a built-in wallet instead.
        </p>
      )}
      {error && (
        <p role="alert" className="wallet-error">
          {error}
        </p>
      )}
    </div>
  );
}