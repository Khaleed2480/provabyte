"use client";

import { useState } from "react";
import { setWalletAddress } from "@/lib/useWallet";
import { connectWallet, WalletNotInstalledError } from "@/lib/wallet";

type Props = {
  address: string | null;
  onConnected: (address: string) => void;
};

export default function ConnectWallet({ address, onConnected }: Props) {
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

  return (
    <div className="wallet">
      <span className="net">Testnet</span>
      {address ? (
        <>
          <code className="addr mono" title={address}>
            {address.slice(0, 4)}…{address.slice(-4)}
          </code>
          <button
            type="button"
            className="ghost"
            style={{ padding: "4px 10px", fontSize: "0.8rem" }}
            onClick={() => setWalletAddress(null)}
          >
            Disconnect
          </button>
        </>
      ) : (
        <button onClick={handleClick} disabled={busy}>
          {busy ? "Connecting…" : "Connect wallet"}
        </button>
      )}
      {missing && (
        <p role="alert" className="wallet-error">
          No Freighter wallet found.{" "}
          <a href="https://www.freighter.app" target="_blank" rel="noreferrer">
            Install Freighter
          </a>
          , then refresh this page.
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