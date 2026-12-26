"use client";
import { useWalletState } from "@/lib/useWallet";
import { ArrowLeft } from "lucide-react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { Suspense, useCallback, useState } from "react";
import Header from "@/components/Header";
import MilestoneBoard from "@/components/MilestoneBoard";
import StatusChip, { agreementStatus } from "@/components/StatusChip";
import History from "@/components/agreement/History";
import Summary from "@/components/agreement/Summary";
import TxLink from "@/components/agreement/TxLink";
import { api } from "@/lib/api";
import { runAction } from "@/lib/escrow";
import { errorMessage } from "@/lib/http";
import { refreshSession } from "@/lib/session";
import { usePolling } from "@/lib/usePolling";
import type { ActionExtra, ActionName, Agreement } from "@/types";

function AgreementView() {
  const { id } = useParams<{ id: string }>();
  const agreementId = Number(id);

  const [wallet, setWallet] = useWalletState();
  const [agreement, setAgreement] = useState<Agreement | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [lastTx, setLastTx] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const [loadError, setLoadError] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      setAgreement(await api.getAgreement(agreementId));
      setLoadError(null);
    } catch (e) {
      setLoadError(errorMessage(e, "Could not load this agreement."));
    }
  }, [agreementId]);

  // Picks up what the other side does without a refresh.
  usePolling(load, 8000);

  async function handleAction(action: ActionName, extra?: ActionExtra) {
    if (!wallet) {
      setError("Sign in or connect your wallet first.");
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const result = await runAction(agreementId, action, wallet, extra, agreement?.total);
      setLastTx(result.txHash);
      void refreshSession();
      await load();
    } catch (e) {
      setError(errorMessage(e, "That action failed."));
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

      <Link href="/agreements" className="back">
        <ArrowLeft size={16} aria-hidden /> My agreements
      </Link>

      {(error ?? loadError) && (
        <p role="alert" className="alert">
          {error ?? loadError}
        </p>
      )}
      {!agreement && !loadError && <div className="skeleton min-h-80" role="status" aria-label="Loading" />}

      {agreement && (
        <>
          <h1 className="page-title">
            Agreement #{agreement.id} <StatusChip status={agreementStatus(agreement)} />
          </h1>
          {role && <p className="lede">{role === "Viewer" ? "You are viewing this agreement. Only its parties can act." : `You are the ${role.toLowerCase()}.`}</p>}
          <div className="split mt-6">
            <div>
              <div aria-live="polite">
                {busy && <p className="notice">Waiting for the Stellar network. This takes about five seconds.</p>}
                {!busy && lastTx && (
                  <p className="notice">
                    Done. Transaction: <TxLink hash={lastTx} />
                  </p>
                )}
              </div>
              <MilestoneBoard agreement={agreement} wallet={wallet} busy={busy} onAction={handleAction} />
              <History transactions={agreement.transactions} />
            </div>
            <Summary agreement={agreement} wallet={wallet} />
          </div>
        </>
      )}
    </main>
  );
}

export default function AgreementPage() {
  return (
    <Suspense fallback={<main className="shell" />}>
      <AgreementView />
    </Suspense>
  );
}
