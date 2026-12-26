"use client";

import Link from "next/link";
import { useState } from "react";
import MoneyBar from "@/components/MoneyBar";
import { api } from "@/lib/api";
import { moneyParts } from "@/lib/progress";
import { usePolling } from "@/lib/usePolling";
import type { Agreement } from "@/types";

// All escrow money this wallet is part of, read from its agreements.
export default function WalletMoney({ address }: { address: string }) {
  const [agreements, setAgreements] = useState<Agreement[] | null>(null);
  usePolling(async () => setAgreements(await api.listAgreements(address)), 20_000);
  if (!agreements) return null;
  const parts = moneyParts(agreements);

  return (
    <section className="card">
      <h2 className="mb-4 text-lg">Your escrow money</h2>
      {parts.length > 0 ? <MoneyBar parts={parts} /> : <p className="text-muted">Nothing is in escrow yet. Funded agreements show up here.</p>}
      <p className="mt-4">
        <Link href="/agreements">Open my agreements</Link>
      </p>
    </section>
  );
}
