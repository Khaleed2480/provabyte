"use client";

import { useState } from "react";
import TxLink from "@/components/agreement/TxLink";
import { isAddress, parseAmount, sendUsdc } from "@/lib/escrow";
import { errorMessage } from "@/lib/http";
import { refreshSession } from "@/lib/session";

const ZERO = BigInt(0);

// Two steps on purpose: a payment cannot be taken back, so the address is read twice.
export default function SendMoney({ address, balance }: { address: string; balance: string }) {
  const [to, setTo] = useState("");
  const [amount, setAmount] = useState("");
  const [checking, setChecking] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [sent, setSent] = useState<string | null>(null);

  function handleReview(e: React.FormEvent) {
    e.preventDefault();
    setSent(null);
    const units = parseAmount(amount);
    const problem = !isAddress(to.trim())
      ? "That is not a Stellar address. It starts with G or C and has 56 characters."
      : to.trim() === address
        ? "That is your own address."
        : units === null || units <= ZERO
          ? "Enter an amount above zero."
          : units > (parseAmount(balance) ?? ZERO)
            ? "You do not have that much test USDC."
            : null;
    setError(problem);
    setChecking(problem === null);
  }

  async function handleSend() {
    setBusy(true);
    setError(null);
    try {
      setSent((await sendUsdc(address, to.trim(), amount.trim())).txHash);
      setTo("");
      setAmount("");
      setChecking(false);
      await refreshSession();
    } catch (e) {
      setError(errorMessage(e, "The money was not sent."));
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="card mt-4">
      <h2 className="mb-3 text-lg">Send money</h2>
      {checking ? (
        <div role="group" aria-label="Check before sending">
          <dl className="facts mt-3">
            <div><dt>Amount</dt><dd className="mono">{amount} test USDC</dd></div>
            <div><dt>To</dt><dd className="mono break-all">{to.trim()}</dd></div>
          </dl>
          <p className="small mt-3">Payments cannot be undone. Check the address.</p>
          <div className="actions">
            <button type="button" autoFocus disabled={busy} onClick={handleSend}>{busy ? "Sending…" : "Send now"}</button>
            <button type="button" className="ghost" disabled={busy} onClick={() => setChecking(false)}>Go back</button>
          </div>
        </div>
      ) : (
        <form onSubmit={handleReview} noValidate>
          <label>
            To address
            <input className="mono" value={to} spellCheck={false} autoCapitalize="none" autoComplete="off" onChange={(e) => setTo(e.target.value)} placeholder="G… or C…" />
          </label>
          <label>
            Amount (test USDC)
            <input className="mono" inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value)} placeholder="25" />
          </label>
          <button type="submit" className="ghost mt-4">Review payment</button>
        </form>
      )}
      {error && <p role="alert" className="alert">{error}</p>}
      {sent && <p role="status" className="notice">Sent. Transaction: <TxLink hash={sent} /></p>}
    </section>
  );
}
