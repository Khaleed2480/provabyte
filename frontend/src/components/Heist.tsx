"use client";

import { useEffect, useState } from "react";
import TxLink from "@/components/agreement/TxLink";
import Rosette from "@/components/print/Rosette";
import Stamp from "@/components/print/Stamp";
import vault from "@/data/vault.json";
import { ATTACKS, attempt, readVault, type Attack, type Attempt } from "@/lib/heist";
import { errorMessage } from "@/lib/http";

const WHO: Record<Attack["who"], string> = {
  stranger: "As a stranger",
  freelancer: "As the freelancer",
  client: "As the client",
  arbiter: "As the arbiter",
};

type Outcome = Attempt | { failed: string };
const held = (o: Outcome | undefined) => o !== undefined && "refused" in o && o.refused;

function Result({ outcome, lesson }: { outcome: Outcome; lesson: string }) {
  if ("failed" in outcome) return <p role="alert" className="alert">{outcome.failed}</p>;
  return (
    <div role="status" className="verdict">
      <p>
        <Stamp className="stamp-big">{outcome.refused ? "Refused" : "It worked"}</Stamp>
      </p>
      <p>
        <b>{outcome.reason}</b>
      </p>
      {outcome.refused && <p>{lesson}</p>}
      {outcome.txHash ? (
        <p>
          Your failed transaction is public: <TxLink hash={outcome.txHash} />
        </p>
      ) : (
        <p className="small">This was a dry run on the live contract, so it leaves no transaction.</p>
      )}
    </div>
  );
}

// Every answer here comes from Stellar. Our server is never asked.
export default function Heist() {
  const [locked, setLocked] = useState<number | null>(null);
  const [offline, setOffline] = useState(false);
  const [running, setRunning] = useState<string | null>(null);
  const [outcomes, setOutcomes] = useState<Record<string, Outcome>>({});
  const refused = Object.values(outcomes).filter(held).length;

  useEffect(() => {
    readVault().then(setLocked, () => setOffline(true));
  }, []);

  async function handleAttempt(id: string) {
    setRunning(id);
    let outcome: Outcome;
    try {
      outcome = await attempt(id);
    } catch (e) {
      outcome = { failed: errorMessage(e, "Stellar did not answer. Try again in a moment.") };
    }
    setOutcomes((old) => ({ ...old, [id]: outcome }));
    setRunning(null);
    await readVault().then((n) => { setLocked(n); setOffline(false); }, () => setOffline(true));
  }

  return (
    <div className="split">
      <ol className="index">
        {ATTACKS.map((a) => (
          <li key={a.id} className="card">
            <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3">
              <div className="min-w-0 flex-[1_1_18rem]">
                <p className="small m-0 font-semibold">{WHO[a.who]}</p>
                <h2 className="serif text-2xl">{a.title}</h2>
                <p className="mt-1 text-muted">{a.plan}</p>
              </div>
              <button type="button" disabled={running !== null} onClick={() => handleAttempt(a.id)} aria-label={`Try it: ${a.title}`}>
                {running === a.id ? "Trying…" : outcomes[a.id] ? "Try again" : "Try it"}
              </button>
            </div>
            {outcomes[a.id] && running !== a.id && <Result outcome={outcomes[a.id]} lesson={a.lesson} />}
          </li>
        ))}
      </ol>

      <aside className="split-aside card max-lg:order-first" aria-label="The target">
        <div className="dial">
          <Rosette of={`Agreement ${vault.agreementId}`} bands={4} strands={7} inner={56} />
          <svg viewBox="-100 -100 200 200" aria-hidden="true">
            {ATTACKS.map((a, i) => (
              <circle key={a.id} r="97" pathLength={ATTACKS.length} strokeDasharray={`0.94 ${ATTACKS.length}`} strokeDashoffset={-i - 0.03} className={held(outcomes[a.id]) ? "is-held" : ""} />
            ))}
          </svg>
          <p aria-live="polite">
            <span className="mono money">{locked ?? "…"}</span>
            <small>USDC locked</small>
          </p>
        </div>
        {offline && <p role="alert" className="alert">Stellar could not be reached for the live amount.</p>}
        <dl className="facts">
          <div><dt>Agreement</dt><dd className="mono">#{vault.agreementId}</dd></div>
          <div><dt>Attempts refused</dt><dd className="mono">{refused} of {ATTACKS.length}</dd></div>
          <div><dt>Money moved in</dt><dd><TxLink hash={vault.fundTx} /></dd></div>
          <div><dt>Read from</dt><dd>Stellar, by your browser</dd></div>
        </dl>
      </aside>
    </div>
  );
}
