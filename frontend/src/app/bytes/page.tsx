"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import TxLink from "@/components/agreement/TxLink";
import BuyBytes from "@/components/BuyBytes";
import Rosette from "@/components/print/Rosette";
import SignInGate from "@/components/SignInGate";
import { describeEntry, getBytes, type BytesInfo } from "@/lib/bytes";
import { errorMessage } from "@/lib/http";
import { sessionAddress, useSession } from "@/lib/session";

const RETURNS = [
  "The client closes the job without hiring.",
  "The client goes silent. The job closes itself after 14 days.",
  "We remove the job as a scam.",
];

function Bytes() {
  const { wallet } = useSession();
  const [info, setInfo] = useState<BytesInfo | null>(null);
  const [error, setError] = useState<string | null>(null);
  const address = sessionAddress(wallet);

  const load = useCallback(
    () => getBytes().then((i) => { setInfo(i); setError(null); }, (e) => setError(errorMessage(e, "Your Bytes could not load."))),
    [],
  );
  useEffect(() => void load(), [load]);

  if (!info) {
    return error ? (
      <div className="empty">
        <p role="alert">{error}</p>
        <button type="button" onClick={() => void load()}>Try again</button>
      </div>
    ) : (
      <div className="skeleton min-h-80" role="status" aria-label="Loading" />
    );
  }

  return (
    <>
      <h1 className="page-title">Bytes</h1>
      <p className="lede">Applying and posting cost a few Bytes, so nobody can flood the site with spam or fake jobs.</p>
      <div className="split">
        <div>
          <section className="banknote night on-dark" aria-label="Your Bytes">
            <Rosette of="Provabyte bytes" bands={5} strands={9} inner={20} />
            <p className="m-0 text-night-muted">You have</p>
            <p className="mono mb-1 text-5xl font-medium tracking-tight sm:text-6xl">
              {info.balance}
              <span className="font-sans text-lg tracking-normal text-night-muted">{" Bytes"}</span>
            </p>
            <p className="text-sm text-night-muted">{info.monthlyFree} free every month. Unused ones never expire.</p>
          </section>

          {address && <BuyBytes address={address} balance={wallet?.balances.usdc ?? "0"} packs={info.packs} onBought={load} />}

          <section className="mt-8">
            <h2 className="section-title">History</h2>
            <ul className="ledger">
              {info.history.map((e) => (
                <li key={e.id}>
                  <span className="min-w-0 wrap-anywhere">
                    {e.jobId ? <Link href={`/jobs/${e.jobId}`} className="min-h-0 text-base">{describeEntry(e)}</Link> : describeEntry(e)}
                    <span className="small block">
                      {new Date(e.createdAt).toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric" })}
                      {e.txHash && <> · <TxLink hash={e.txHash} /></>}
                    </span>
                  </span>
                  <span className="mono font-semibold">{e.amount > 0 ? `+${e.amount}` : `\u2212${-e.amount}`}</span>
                </li>
              ))}
            </ul>
          </section>
        </div>

        <aside>
          <section className="card">
            <h2 className="mb-2 text-lg">What things cost</h2>
            <dl className="facts">
              {info.applyPrices.map((p, i) => (
                <div key={p.bytes}>
                  <dt>{p.upTo === null ? `Apply, over ${info.applyPrices[i - 1].upTo?.toLocaleString("en")} USDC` : `Apply, up to ${p.upTo.toLocaleString("en")} USDC`}</dt>
                  <dd className="mono">{p.bytes}</dd>
                </div>
              ))}
              <div><dt>Post a job</dt><dd className="mono">{info.postCost}</dd></div>
            </dl>
          </section>
          <section className="card explain">
            <h2 className="mb-2 text-lg">When applicants get them back</h2>
            <ul className="m-0 list-none p-0">
              {RETURNS.map((text) => <li key={text} className="border-t border-line py-2.5">{text}</li>)}
            </ul>
            <p className="small mt-2">Not if you withdraw, or if someone else is hired. Clients get their {info.postCost} back when they hire.</p>
          </section>
          <p className="small mt-4">Bytes are credits on your account, not a coin. They cannot be sold, sent or turned back into USDC.</p>
        </aside>
      </div>
    </>
  );
}

export default function BytesPage() {
  return (
    <main className="shell">
      <SignInGate title="Bytes">{() => <Bytes />}</SignInGate>
    </main>
  );
}
