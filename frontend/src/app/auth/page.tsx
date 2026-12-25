"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Navbar } from "@/components/Navbar";
import { emailAuth, getGoogleLoginUrl } from "@/lib/auth";

export default function AuthPage() {
  const router = useRouter();
  const [tab, setTab] = useState<"register" | "login">("register");
  const [role, setRole] = useState<"client" | "freelancer">("client");
  const [displayName, setDisplayName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setLoading(true);

    try {
      await emailAuth({
        mode: tab,
        email: email.trim(),
        password,
        ...(tab === "register"
          ? { displayName: displayName.trim(), role }
          : {}),
      });
      router.push("/wallet");
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Could not sign in. Try again."
      );
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="min-h-screen bg-[#f7f7f5] text-[#09090b]">
      <Navbar />

      <main className="mx-auto max-w-md px-5 py-14 md:py-20">
        <div className="rounded-2xl border border-zinc-200 bg-white p-7 shadow-sm sm:p-8">
          <div className="inline-flex items-center gap-2 rounded-full border border-emerald-600/20 bg-emerald-50 px-3 py-1 font-mono text-[11px] font-medium text-emerald-700">
            <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
            Built-in wallet created automatically
          </div>

          <h1 className="mt-4 text-2xl font-bold tracking-tight text-black">
            {tab === "register" ? "Create your Provabyte account" : "Welcome back"}
          </h1>
          <p className="mt-1.5 text-sm text-zinc-600">
            No browser extension or seed phrase needed. Testnet USDC only.
          </p>

          {/* Google OAuth Button */}
          <a
            href={getGoogleLoginUrl()}
            className="mt-6 flex w-full items-center justify-center gap-2.5 rounded-xl border border-zinc-300 bg-white px-4 py-3 text-sm font-semibold text-black no-underline transition hover:border-black hover:bg-zinc-50"
          >
            <svg className="h-4 w-4" viewBox="0 0 24 24" aria-hidden="true">
              <path
                fill="#09090b"
                d="M21.35 11.1h-9.17v2.73h6.51c-.33 3.81-3.5 5.44-6.5 5.44C8.36 19.27 5 16.25 5 12c0-4.1 3.2-7.27 7.2-7.27 3.09 0 4.9 1.97 4.9 1.97L19 4.72S16.56 2 12.1 2C6.42 2 2.03 6.8 2.03 12c0 5.05 4.13 10 10.22 10 5.35 0 9.25-3.67 9.25-9.09 0-1.15-.15-1.81-.15-1.81z"
              />
            </svg>
            Continue with Google
          </a>

          <div className="my-6 flex items-center gap-3 text-xs text-zinc-400">
            <span className="h-px flex-1 bg-zinc-200" />
            <span>or use email</span>
            <span className="h-px flex-1 bg-zinc-200" />
          </div>

          {/* Mode Tabs */}
          <div className="grid grid-cols-2 gap-1.5 rounded-xl bg-[#f7f7f5] p-1">
            <button
              type="button"
              onClick={() => {
                setTab("register");
                setError("");
              }}
              className={`m-0 rounded-lg border-0 py-2 text-xs font-semibold transition ${
                tab === "register"
                  ? "bg-white text-black shadow-sm"
                  : "bg-transparent text-zinc-500 hover:bg-transparent hover:text-black"
              }`}
            >
              Sign up
            </button>
            <button
              type="button"
              onClick={() => {
                setTab("login");
                setError("");
              }}
              className={`m-0 rounded-lg border-0 py-2 text-xs font-semibold transition ${
                tab === "login"
                  ? "bg-white text-black shadow-sm"
                  : "bg-transparent text-zinc-500 hover:bg-transparent hover:text-black"
              }`}
            >
              Sign in
            </button>
          </div>

          <form onSubmit={handleSubmit} className="mt-5 space-y-4">
            {tab === "register" && (
              <>
                <div>
                  <label className="m-0 block text-xs font-semibold text-zinc-700">
                    I want to
                  </label>
                  <div className="mt-1.5 grid grid-cols-2 gap-2">
                    {(["client", "freelancer"] as const).map((r) => (
                      <button
                        key={r}
                        type="button"
                        onClick={() => setRole(r)}
                        className={`m-0 rounded-xl border px-3 py-2.5 text-xs font-semibold capitalize transition ${
                          role === r
                            ? "border-black bg-black text-white"
                            : "border-zinc-200 bg-white text-zinc-700 hover:border-black hover:bg-white"
                        }`}
                      >
                        {r === "client" ? "Hire talent" : "Offer services"}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <label
                    htmlFor="displayName"
                    className="m-0 block text-xs font-semibold text-zinc-700"
                  >
                    Display name
                  </label>
                  <input
                    id="displayName"
                    type="text"
                    required
                    value={displayName}
                    onChange={(e) => setDisplayName(e.target.value)}
                    placeholder="e.g. Kemi Adeyemi"
                    className="mt-1.5 rounded-xl border border-zinc-300 bg-white px-3.5 py-2.5 text-sm"
                  />
                </div>
              </>
            )}

            <div>
              <label
                htmlFor="email"
                className="m-0 block text-xs font-semibold text-zinc-700"
              >
                Email address
              </label>
              <input
                id="email"
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
                className="mt-1.5 rounded-xl border border-zinc-300 bg-white px-3.5 py-2.5 text-sm"
              />
            </div>

            <div>
              <label
                htmlFor="password"
                className="m-0 block text-xs font-semibold text-zinc-700"
              >
                Password
              </label>
              <input
                id="password"
                type="password"
                required
                minLength={8}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="At least 8 characters"
                className="mt-1.5 rounded-xl border border-zinc-300 bg-white px-3.5 py-2.5 text-sm"
              />
            </div>

            {error && (
              <div className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-medium text-rose-700">
                {error}
              </div>
            )}

            <button
              type="submit"
              disabled={loading}
              className="m-0 w-full rounded-xl border-0 bg-black px-4 py-3 text-sm font-semibold text-white transition hover:bg-zinc-800 disabled:opacity-50"
            >
              {loading
                ? "Setting up account & wallet..."
                : tab === "register"
                ? "Create account & wallet"
                : "Sign in"}
            </button>
          </form>

          <p className="mt-6 text-center text-xs text-zinc-500">
            Already have Varial? You can link it anytime inside your{" "}
            <Link href="/wallet" className="font-semibold text-black">
              Wallet
            </Link>{" "}
            page.
          </p>
        </div>
      </main>
    </div>
  );
}