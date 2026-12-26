"use client";

import Link from "next/link";
import { useState } from "react";
import Header from "@/components/Header";
import MoneyBar from "@/components/MoneyBar";
import Money from "@/components/Money";
import StatusChip, { agreementStatus } from "@/components/StatusChip";
import { api } from "@/lib/api";
import { errorMessage } from "@/lib/http";
import { moneyParts, nextMove } from "@/lib/progress";
import { signInHref } from "@/lib/nav";
import { useSession } from "@/lib/session";
import { formatCountdown, useNow } from "@/lib/time";
import { usePolling } from "@/lib/usePolling";
import { useWalletState } from "@/lib/useWallet";
import type { Agreement } from "@/types";

function Row({ agreement: a, wallet, now }: { agreement: Agreement; wallet: string; now: number }) {
  const move = nextMove(a, wallet, now);
  const role = wallet === a.client ? "You are the client" : wallet === a.freelancer ? "You are the freelancer" : "You are the arbiter";
  return (
    <Link href={`/agreements/${a.id}`} className="card card-link">
      <span className="flex flex-wrap items-center justify-between gap-2">
        <b className="text-lg">Agreement #{a.id}</b>
        <StatusChip status={agreementStatus(a)} />
      </span>
      <span className="small mt-1">
        {role}, {a.milestones.length} milestone{a.milestones.length === 1 ? "" : "s"}
      </span>
      <span className="mt-4 mb-3 block"><MoneyBar parts={moneyParts([a])} legend={false} /></span>
      <span className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
        <span className={move?.mine ? "font-bold" : "text-muted"}>
          {move?.text ?? "Nothing left to do"}
          {move?.at && <span className="mono font-medium"> {formatCountdown(move.at - now)}</span>}
        </span>
        <Money amount={a.total} />
      </span>
    </Link>
  );
}

function List({ wallet }: { wallet: string }) {
  const now = useNow();
  const [agreements, setAgreements] = useState<Agreement[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  usePolling(async () => {
    try {
      setAgreements(await api.listAgreements(wallet));
      setError(null);
    } catch (e) {
      setError(errorMessage(e, "Your agreements could not load."));
    }
  }, 10_000);

  const yours = agreements?.filter((a) => nextMove(a, wallet, now)?.mine) ?? [];
  const rest = agreements?.filter((a) => !yours.includes(a)) ?? [];
  const groups: [string, Agreement[]][] = [["Your move", yours], [yours.length > 0 ? "Everything else" : "All agreements", rest]];

  return (
    <>
      {error && <p role="alert" className="alert">{error}</p>}
      {!agreements && !error && <div className="skeleton" role="status" aria-label="Loading" />}
      {agreements?.length === 0 && (
        <p className="empty">
          No agreements yet. They start in a chat: <Link href="/listings">find a freelancer</Link> or <Link href="/messages">open your messages</Link>.
        </p>
      )}
      {groups.map(([title, list]) =>
        list.length === 0 ? null : (
          <section key={title}>
            <h2 className="section-title">{title}</h2>
            <div className="grid gap-4 md:grid-cols-2">
              {list.map((a) => <Row key={a.id} agreement={a} wallet={wallet} now={now} />)}
            </div>
          </section>
        ),
      )}
    </>
  );
}

export default function AgreementsPage() {
  const [wallet, setWallet] = useWalletState();
  const { ready } = useSession();

  return (
    <main className="shell">
      <Header address={wallet} onConnected={setWallet} />
      <h1 className="page-title">My agreements</h1>
      <p className="lede">Every job you are part of, and what each one needs next.</p>
      {wallet ? (
        <List key={wallet} wallet={wallet} />
      ) : ready ? (
        <div className="empty">
          <p>Sign in to see your agreements.</p>
          <Link href={signInHref("/agreements")} className="btn">Sign in or create an account</Link>
        </div>
      ) : (
        <div className="skeleton" role="status" aria-label="Loading" />
      )}
    </main>
  );
}
