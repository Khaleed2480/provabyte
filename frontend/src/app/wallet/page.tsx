"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { Navbar } from "@/components/Navbar";
import {
  getCurrentUser,
  getWalletMe,
  logout,
  requestTestnetFaucet,
  saveWalletMode,
  type UserProfile,
  type WalletInfo,
} from "@/lib/auth";
import {
  connectWallet,
  setActiveWalletMode,
  type WalletMode,
} from "@/lib/wallet";

export default function WalletPage() {
  const [user, setUser] = useState<UserProfile | null>(null);
  const [wallet, setWallet] = useState<WalletInfo | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [copied, setCopied] = useState(false);
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");

  async function loadAll() {
    setLoading(true);
    setError("");
    try {
      const session = await getCurrentUser();
      if (!session) {
        setUser(null);
        setWallet(null);
        return;
      }
      setUser(session.user);
      const w = await getWalletMe();
      setWallet(w);
      setActiveWalletMode(w.activeMode);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load wallet.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadAll();
  }, []);

  const activeAddress =
    wallet?.activeMode === "varial" && wallet.varialPublicKey
      ? wallet.varialPublicKey
      : wallet?.managedPublicKey ?? "";

  async function handleFaucet() {
    setBusy(true);
    setError("");
    setNotice("");
    try {
      const res = await requestTestnetFaucet();
      setWallet((prev) =>
        prev ? { ...prev, balances: res.balances } : prev
      );
      setNotice("Added 100 test USDC to your wallet.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Top-up failed.");
    } finally {
      setBusy(false);
    }
  }

  async function handleSwitchMode(mode: WalletMode) {
    setBusy(true);
    setError("");
    setNotice("");
    try {
      let varialKey = wallet?.varialPublicKey ?? undefined;
      if (mode === "varial" && !varialKey) {
        varialKey = await connectWallet();
      }
      const updated = await saveWalletMode({
        mode,
        ...(varialKey ? { varialPublicKey: varialKey } : {}),
      });
      setWallet(updated);
      setActiveWalletMode(updated.activeMode);
      setNotice(
        mode === "varial"
          ? "Switched signing to Varial extension."
          : "Switched signing to your Built-In Wallet."
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not switch wallet.");
    } finally {
      setBusy(false);
    }
  }

  async function handleCopy() {
    if (!activeAddress) return;
    await navigator.clipboard.writeText(activeAddress);
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  }

  return (
    <div className="min-h-screen bg-[#f7f7f5] text-[#09090b]">
      <Navbar />

      <main className="mx-auto max-w-3xl px-5 py-12 md:py-16">
        {loading ? (
          <div className="rounded-2xl border border-zinc-200 bg-white p-10 text-center text-sm text-zinc-500">
            Loading your wallet...
          </div>
        ) : !user ? (
          <div className="rounded-2xl border border-zinc-200 bg-white p-10 text-center">
            <h1 className="text-2xl font-bold tracking-tight">
              Sign in to access your wallet
            </h1>
            <p className="mx-auto mt-2 max-w-md text-sm text-zinc-600">
              Signing in with Google or email automatically creates your
              built-in Stellar testnet wallet with zero setup.
            </p>
            <Link
              href="/auth"
              className="mt-6 inline-flex rounded-xl bg-black px-6 py-3 text-sm font-semibold text-white no-underline transition hover:bg-zinc-800"
            >
              Sign in or create account →
            </Link>
          </div>
        ) : (
          <div className="space-y-6">
            {/* Header Bar */}
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div>
                <p className="m-0 font-mono text-xs uppercase tracking-widest text-zinc-500">
                  Signed in as {user.displayName} ({user.role})
                </p>
                <h1 className="mt-1 text-3xl font-bold tracking-tight">
                  Your Wallet
                </h1>
              </div>

              <button
                type="button"
                onClick={async () => {
                  await logout();
                  setUser(null);
                  setWallet(null);
                }}
                className="m-0 rounded-xl border border-zinc-300 bg-white px-4 py-2 text-xs font-semibold text-black transition hover:border-black hover:bg-zinc-50"
              >
                Sign out
              </button>
            </div>

            {notice && (
              <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs font-medium text-emerald-800">
                {notice}
              </div>
            )}

            {error && (
              <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs font-medium text-rose-700">
                {error}
              </div>
            )}

            {/* Main Balance Card */}
            <div className="rounded-2xl border border-black bg-[#08090c] p-7 text-white sm:p-8">
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 pb-5">
                <span className="inline-flex items-center gap-2 font-mono text-xs text-emerald-300">
                  <span className="h-2 w-2 rounded-full bg-emerald-400" />
                  {wallet?.activeMode === "varial"
                    ? "Varial Extension Active"
                    : "Built-In Testnet Wallet"}
                </span>

                <span className="rounded-full border border-white/15 bg-white/5 px-3 py-1 font-mono text-[11px] text-zinc-300">
                  {wallet?.usdcTrustlineReady
                    ? "✓ USDC Trustline Ready"
                    : "Setting up trustline..."}
                </span>
              </div>

              <div className="mt-6 flex flex-wrap items-end justify-between gap-6">
                <div>
                  <p className="m-0 text-xs text-zinc-400">Available balance</p>
                  <p className="m-0 mt-1 font-mono text-4xl font-bold tracking-tight">
                    {Number(wallet?.balances.usdc ?? 0).toFixed(2)}{" "}
                    <span className="text-lg font-normal text-zinc-400">
                      USDC
                    </span>
                  </p>
                  <p className="m-0 mt-2 font-mono text-xs text-zinc-400">
                    Gas reserve: {Number(wallet?.balances.xlm ?? 0).toFixed(2)} XLM
                  </p>
                </div>

                <button
                  type="button"
                  disabled={busy}
                  onClick={handleFaucet}
                  className="m-0 rounded-xl border-0 bg-white px-5 py-3 text-xs font-semibold text-black transition hover:bg-zinc-200 disabled:opacity-50"
                >
                  {busy ? "Processing..." : "+ Add 100 Test USDC"}
                </button>
              </div>

              {/* Public Address Bar */}
              <div className="mt-7 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-white/10 bg-white/[0.04] px-4 py-3">
                <div className="min-w-0 flex-1">
                  <span className="block text-[11px] text-zinc-400">
                    Stellar Testnet Address
                  </span>
                  <span className="block truncate font-mono text-xs text-zinc-200">
                    {activeAddress}
                  </span>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={handleCopy}
                    className="m-0 rounded-lg border border-white/20 bg-transparent px-3 py-1.5 font-mono text-[11px] text-white transition hover:bg-white/10"
                  >
                    {copied ? "✓ Copied" : "Copy"}
                  </button>
                  {activeAddress && (
                    <a
                      href={`https://stellar.expert/explorer/testnet/account/${activeAddress}`}
                      target="_blank"
                      rel="noreferrer"
                      className="rounded-lg border border-white/20 px-3 py-1.5 font-mono text-[11px] text-zinc-300 no-underline transition hover:bg-white/10 hover:text-white"
                    >
                      Explorer ↗
                    </a>
                  )}
                </div>
              </div>
            </div>

            {/* Wallet Mode Switcher */}
            <div className="rounded-2xl border border-zinc-200 bg-white p-6">
              <h2 className="text-base font-bold text-black">
                Signing Method
              </h2>
              <p className="mt-1 text-xs text-zinc-600">
                Use the built-in wallet for instant clicks, or switch to your
                own Varial browser wallet anytime.
              </p>

              <div className="mt-4 grid gap-3 sm:grid-cols-2">
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => handleSwitchMode("managed")}
                  className={`m-0 rounded-xl border p-4 text-left transition ${
                    wallet?.activeMode === "managed"
                      ? "border-black bg-zinc-50 text-black"
                      : "border-zinc-200 bg-white text-zinc-600 hover:border-black hover:bg-white"
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <span className="text-sm font-bold text-black">
                      Built-In Wallet
                    </span>
                    {wallet?.activeMode === "managed" && (
                      <span className="font-mono text-[11px] text-emerald-600">
                        ● active
                      </span>
                    )}
                  </div>
                  <p className="m-0 mt-1 text-xs text-zinc-500">
                    Managed testnet account. No popups or extensions.
                  </p>
                </button>

                <button
                  type="button"
                  disabled={busy}
                  onClick={() => handleSwitchMode("varial")}
                  className={`m-0 rounded-xl border p-4 text-left transition ${
                    wallet?.activeMode === "varial"
                      ? "border-black bg-zinc-50 text-black"
                      : "border-zinc-200 bg-white text-zinc-600 hover:border-black hover:bg-white"
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <span className="text-sm font-bold text-black">
                      Varial Extension
                    </span>
                    {wallet?.activeMode === "varial" && (
                      <span className="font-mono text-[11px] text-emerald-600">
                        ● active
                      </span>
                    )}
                  </div>
                  <p className="m-0 mt-1 text-xs text-zinc-500">
                    {wallet?.varialPublicKey
                      ? `Linked: ${wallet.varialPublicKey.slice(0, 6)}...${wallet.varialPublicKey.slice(-4)}`
                      : "Connect your own Stellar wallet."}
                  </p>
                </button>
              </div>
            </div>

            {/* Next Actions */}
            <div className="grid gap-3 sm:grid-cols-3">
              <Link
                href="/listings"
                className="rounded-xl border border-zinc-200 bg-white p-4 text-sm font-semibold text-black no-underline transition hover:border-black"
              >
                Browse Services →
              </Link>
              <Link
                href="/messages"
                className="rounded-xl border border-zinc-200 bg-white p-4 text-sm font-semibold text-black no-underline transition hover:border-black"
              >
                Messages &amp; Offers →
              </Link>
              <Link
                href="/agreements"
                className="rounded-xl border border-zinc-200 bg-white p-4 text-sm font-semibold text-black no-underline transition hover:border-black"
              >
                My Agreements →
              </Link>
            </div>
          </div>
        )}
      </main>
    </div>
  );
}