"use client";

import { Check, Copy } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import Rosette from "@/components/print/Rosette";
import Devices from "@/components/Devices";
import SendMoney from "@/components/SendMoney";
import SignInGate from "@/components/SignInGate";
import WalletMoney from "@/components/WalletMoney";
import { explorerAddress } from "@/config";
import { askAboutBackup, atRisk } from "@/lib/backup";
import { logout, requestTestnetFaucet, saveWalletMode, updateAccount, type UserProfile } from "@/lib/auth";
import { withdraw } from "@/lib/escrow";
import { errorMessage } from "@/lib/http";
import { clearSession, refreshSession, sessionAddress, setSessionWallet, useSession } from "@/lib/session";
import { connectWallet, type WalletMode } from "@/lib/wallet";

function Wallet({ user }: { user: UserProfile }) {
  const { wallet, error: loadError } = useSession();
  const [busy, setBusy] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [notice, setNotice] = useState("");
  const [actionError, setError] = useState("");
  const address = sessionAddress(wallet) ?? "";
  const error = actionError || loadError;

  // Every button shares one busy state, so two actions never overlap.
  async function run(name: string, done: string, job: () => Promise<unknown>) {
    setBusy(name);
    setError("");
    setNotice("");
    try {
      await job();
      setNotice(done);
    } catch (e) {
      setError(errorMessage(e, "That did not work. Try again."));
    } finally {
      setBusy(null);
    }
  }

  const addFunds = () =>
    run("faucet", "Added 100 test USDC to your wallet.", async () => {
      const res = await requestTestnetFaucet();
      if (wallet) setSessionWallet({ ...wallet, balances: res.balances });
    });

  const collect = () =>
    run("collect", "Held payment collected.", async () => {
      await withdraw(address);
      await refreshSession();
    });

  const switchRole = (role: "client" | "freelancer") =>
    run("role", role === "freelancer" ? "You can now post services." : "Your account is set to hiring.", async () => {
      await updateAccount({ role });
      await refreshSession();
    });

  const switchMode = (mode: WalletMode) =>
    run("mode", mode === "varial" ? "Varial now signs for you." : "Your Provabyte wallet now signs for you.", async () => {
      const varialPublicKey = mode === "varial" ? (wallet?.varialPublicKey ?? (await connectWallet())) : undefined;
      setSessionWallet(await saveWalletMode({ mode, ...(varialPublicKey ? { varialPublicKey } : {}) }));
    });

  async function copy() {
    await navigator.clipboard.writeText(address);
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  }

  const modes: [WalletMode, string, string][] = [
    wallet?.builtInMode === "passkey"
      ? ["passkey", "Your passkey", "Your fingerprint, face or screen lock approves every payment. We never hold a key."]
      : ["managed", "Built-in wallet", "One click, nothing to install. Our server holds the key."],
    ["varial", "Varial extension", wallet?.varialPublicKey ? `Linked to ${wallet.varialPublicKey.slice(0, 4)}…${wallet.varialPublicKey.slice(-4)}` : "Use your own Stellar wallet. You hold the key."],
  ];

  return (
    <>
      <h1 className="page-title">Your wallet</h1>
      <p className="lede">
        Signed in as {user.displayName}, {user.role}.
      </p>
      {notice && <p role="status" className="notice">{notice}</p>}
      {error && <p role="alert" className="alert">{error}</p>}

      <div className="split">
        <div>
          <section className="banknote night on-dark" aria-label="Balance">
            <Rosette of={address} bands={5} strands={7} inner={20} />
            <p className="m-0 text-night-muted">Balance</p>
            <p className="mono mb-1 text-5xl font-medium tracking-tight sm:text-6xl">
              {Number(wallet?.balances.usdc ?? 0).toFixed(2)}
              <span className="font-sans text-lg tracking-normal text-night-muted">{" test USDC"}</span>
            </p>
            <p className="text-sm text-night-muted">
              {wallet?.activeMode === "passkey" ? (
                "Provabyte pays the network fees"
              ) : (
                <>
                  <span className="mono">{Math.floor(Number(wallet?.balances.xlm ?? 0)).toLocaleString("en")}</span> test XLM for network fees
                </>
              )}
            </p>
            <div className="actions mt-5">
              <button type="button" className="btn" disabled={busy !== null} onClick={addFunds}>
                {busy === "faucet" ? "Adding…" : "Add 100 test USDC"}
              </button>
              <Link href={user.role === "freelancer" ? "/jobs" : "/jobs/new"} className="btn ghost">{user.role === "freelancer" ? "Find work" : "Post a job"}</Link>
            </div>
            {wallet && !wallet.usdcTrustlineReady && <p className="mt-4 text-sm">This wallet cannot hold our test USDC yet. Add test USDC once to set it up.</p>}
          </section>

          <SendMoney address={address} balance={wallet?.balances.usdc ?? "0"} />

          <section className="card mt-4">
            <h2 className="text-lg">Receive money</h2>
            <p className="mt-1 text-muted">Share this address to be paid in our test USDC.</p>
            <p className="mono mt-2 text-sm break-all">{address}</p>
            <div className="actions">
              <button type="button" className="ghost" onClick={copy}>
                {copied ? <Check size={16} aria-hidden /> : <Copy size={16} aria-hidden />}
                {copied ? "Copied" : "Copy address"}
              </button>
              <a href={explorerAddress(address)} target="_blank" rel="noreferrer" className="btn ghost">
                View on explorer
              </a>
            </div>
          </section>

          <section className="card">
            <h2 className="text-lg">Who signs</h2>
            <div className="choice max-sm:grid-cols-1" role="radiogroup" aria-label="Who signs">
              {modes.map(([mode, label, text]) => (
                <label key={mode}>
                  <input type="radio" name="mode" checked={wallet?.activeMode === mode} disabled={busy !== null} onChange={() => switchMode(mode)} />
                  <span>
                    {label}
                    <span className="small block font-normal">{text}</span>
                  </span>
                </label>
              ))}
            </div>
          </section>

          {wallet?.passkey && wallet.builtInMode === "passkey" && <Devices address={wallet.managedPublicKey} passkey={wallet.passkey} />}
        </div>

        <aside>
          {Number(wallet?.owed ?? 0) > 0 && (
            <section className="card explain">
              <h2 className="text-lg">{wallet?.owed} USDC is waiting for you</h2>
              <p>An earlier payment could not reach this wallet, so the contract kept it safe.</p>
              <button type="button" disabled={busy !== null} onClick={collect}>Collect it</button>
            </section>
          )}
          {address && <WalletMoney key={address} address={address} />}
          <section className="card">
            <h2 className="text-lg">Bytes</h2>
            <p className="mt-1 text-muted">
              You have <span className="mono font-semibold text-ink">{wallet?.bytes ?? 0}</span>. Applying and posting use them.
            </p>
            <Link href="/bytes" className="btn ghost">Get more Bytes</Link>
          </section>
          <section className="card">
            <h2 className="mb-2 text-lg">Account</h2>
            {atRisk(wallet?.passkey) && (
              <div className="notice">
                <p>Your login has no backup yet.</p>
                <button type="button" className="ghost" onClick={() => askAboutBackup(true)}>How to fix it</button>
              </div>
            )}
            {user.role === "freelancer" && <p><Link href={`/freelancers/${user.id}`}>View my public profile</Link></p>}
            <div className="actions">
              {user.role !== "arbiter" && (
                <button type="button" className="ghost" disabled={busy !== null} onClick={() => switchRole(user.role === "client" ? "freelancer" : "client")}>
                  {user.role === "client" ? "Switch to freelancer" : "Switch to client"}
                </button>
              )}
              <button
                type="button"
                className="ghost"
                disabled={busy !== null}
                onClick={() =>
                  run("out", "", async () => {
                    await logout();
                    clearSession();
                  })
                }
              >
                Sign out
              </button>
            </div>
          </section>
        </aside>
      </div>
    </>
  );
}

export default function WalletPage() {
  return (
    <main className="shell">
      <SignInGate title="Your wallet">{(user) => <Wallet user={user} />}</SignInGate>
    </main>
  );
}
