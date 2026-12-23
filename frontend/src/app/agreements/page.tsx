"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import Footer from "@/components/Footer";
import Header from "@/components/Header";
import StatusChip from "@/components/StatusChip";
import { useWalletState } from "@/lib/useWallet";
import { api } from "@/lib/api";
import type { Agreement } from "@/types";

export default function AgreementsPage() {
  const [wallet, setWallet] = useWalletState();
  const [agreements, setAgreements] = useState<Agreement[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!wallet) return;
    api
      .listAgreements(wallet)
      .then((list) => {
        setAgreements(list);
        setError(null);
      })
      .catch((e) => setError(e instanceof Error ? e.message : "Could not load agreements."));
  }, [wallet]);

  return (
    <main className="shell">
      <Header address={wallet} onConnected={setWallet} />

      <h1 className="page-title">My agreements</h1>
      <p className="lede">Every job you are part of, as freelancer, client or arbiter.</p>

      {!wallet && <p className="empty">Connect your wallet to see your agreements.</p>}
      {error && (
        <p role="alert" className="alert">
          {error}
        </p>
      )}
      {wallet && agreements && agreements.length === 0 && (
        <p className="empty">
          No agreements yet. <Link href="/agreements/new">Create the first one.</Link>
        </p>
      )}

      {agreements?.map((a) => (
        <Link key={a.id} href={`/agreements/${a.id}`} className="card row-link">
          <span>
            <span className="row-title">Agreement #{a.id}</span>
            <br />
            <span className="mono">{a.total} USDC</span> · {a.milestones.length} milestone
            {a.milestones.length === 1 ? "" : "s"}
          </span>
          <StatusChip status={a.status} />
        </Link>
      ))}

      <Footer />
    </main>
  );
}