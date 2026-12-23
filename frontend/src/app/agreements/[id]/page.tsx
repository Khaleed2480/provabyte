"use client";
import { useWalletState } from "@/lib/useWallet";
import Link from "next/link";
import { useParams } from "next/navigation";
import { Suspense, useCallback, useEffect, useState } from "react";
import Footer from "@/components/Footer";
import Header from "@/components/Header";
import MilestoneBoard from "@/components/MilestoneBoard";
import StatusChip from "@/components/StatusChip";
import { EXPLORER_TX_URL } from "@/config";
import { api } from "@/lib/api";
import { runAction } from "@/lib/escrow";
import type { ActionExtra, ActionName, Agreement } from "@/types";

function AgreementView() {
  const { id } = useParams<{ id: string }>();
  const agreementId = Number(id);

  const [wallet, setWallet] = useWalletState();
  const [agreement, setAgreement] = useState<Agreement | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [lastTx, setLastTx] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    try {
      setAgreement(await api.getAgreement(agreementId));
      setError(null);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not load this agreement.");
    }
  }, [agreementId]);

  useEffect(() => {
    load();
  }, [load]);

  async function handleAction(action: ActionName, extra?: ActionExtra) {
    if (!wallet) {
      setError("Connect your wallet first.");
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const result = await runAction(agreementId, action, wallet, extra);
      setLastTx(result.txHash);
      await load();
    } catch (e) {
      setError(e instanceof Error ? e.message : "That action failed.");
    } finally {
      setBusy(false);
    }
  }

  const role =
    !wallet || !agreement
      ? null
      : wallet === agreement.freelancer
        ? "Freelancer"
        : wallet === agreement.client
          ? "Client"
          : wallet === agreement.arbiter
            ? "Arbiter"
            : "Viewer";

  return (
    <main className="shell">
      <Header address={wallet} onConnected={setWallet} />

      <p>
        <Link href="/agreements">← My agreements</Link>
      </p>

      {error && (
        <p role="alert" className="alert">
          {error}
        </p>
      )}
      {!agreement && !error && <p className="empty">Loading…</p>}

      {agreement && (
        <>
          <h1 className="page-title">
            Agreement #{agreement.id} <StatusChip status={agreement.status} />
          </h1>
          <div className="meta">
            <span>
              Total: <strong className="mono">{agreement.total} USDC</strong>
            </span>
            {role && (
              <span>
                You are the: <strong>{role}</strong>
              </span>
            )}
          </div>
          <p className="hash">
            Terms fingerprint: <code>{agreement.termsHash}</code>
          </p>

          <MilestoneBoard agreement={agreement} wallet={wallet} busy={busy} onAction={handleAction} />

          {lastTx && (
            <p role="status" className="notice">
              Last transaction:{" "}
              <a href={`${EXPLORER_TX_URL}${lastTx}`} target="_blank" rel="noreferrer" className="mono">
                {lastTx.slice(0, 10)}…
              </a>
            </p>
          )}
        </>
      )}

      <Footer />
    </main>
  );
}

export default function AgreementPage() {
  return (
    <Suspense
      fallback={
        <main className="shell">
          <p className="empty">Loading…</p>
        </main>
      }
    >
      <AgreementView />
    </Suspense>
  );
}