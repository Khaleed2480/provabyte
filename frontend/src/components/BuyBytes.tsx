"use client";

import Link from "next/link";
import { useState } from "react";
import TxLink from "@/components/agreement/TxLink";
import type { BytePack } from "@/lib/bytes";
import { buyBytes, parseAmount } from "@/lib/escrow";
import { errorMessage } from "@/lib/http";
import { refreshSession } from "@/lib/session";

type Props = { address: string; balance: string; packs: BytePack[]; onBought: () => Promise<unknown> };

const twoPlaces = (amount: string) => Number(amount).toFixed(2);

export default function BuyBytes({ address, balance, packs, onBought }: Props) {
  const [picked, setPicked] = useState(packs[1].bytes);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [bought, setBought] = useState<{ bytes: number; hash: string } | null>(null);
  const pack = packs.find((p) => p.bytes === picked)!;
  const short = (parseAmount(balance) ?? BigInt(0)) < parseAmount(pack.priceUsdc)!;

  async function handleBuy() {
    setBusy(true);
    setError(null);
    setBought(null);
    try {
      const { txHash } = await buyBytes(address, pack.bytes, pack.priceUsdc);
      setBought({ bytes: pack.bytes, hash: txHash });
      await Promise.all([refreshSession(), onBought()]);
    } catch (e) {
      setError(errorMessage(e, "Nothing was bought."));
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="card mt-4">
      <h2 className="mb-3 text-lg">Buy Bytes</h2>
      <div className="choice" role="radiogroup" aria-label="How many Bytes">
        {packs.map((p) => (
          <label key={p.bytes}>
            <input type="radio" name="pack" checked={picked === p.bytes} disabled={busy} onChange={() => setPicked(p.bytes)} />
            <span>
              <span className="mono">{p.bytes}</span> Bytes
              <span className="small block font-normal"><span className="mono">{twoPlaces(p.priceUsdc)}</span> test USDC</span>
            </span>
          </label>
        ))}
      </div>
      {short ? (
        <div className="notice">
          <p>You need {twoPlaces(pack.priceUsdc)} test USDC for this pack.</p>
          <Link href="/wallet" className="btn">Add test USDC</Link>
        </div>
      ) : (
        <button type="button" className="mt-4" disabled={busy} onClick={handleBuy}>
          {busy ? "Paying…" : `Pay ${twoPlaces(pack.priceUsdc)} test USDC`}
        </button>
      )}
      {error && <p role="alert" className="alert">{error}</p>}
      {bought && <p role="status" className="notice">{bought.bytes} Bytes added. Transaction: <TxLink hash={bought.hash} /></p>}
    </section>
  );
}
