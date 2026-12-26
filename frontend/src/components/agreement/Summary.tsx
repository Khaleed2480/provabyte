import Link from "next/link";
import Rosette from "@/components/print/Rosette";
import Money from "@/components/Money";
import MoneyBar from "@/components/MoneyBar";
import { explorerAddress } from "@/config";
import { useOurArbiter } from "@/lib/offer";
import { moneyParts } from "@/lib/progress";
import type { Agreement } from "@/types";

type Props = { agreement: Agreement; wallet: string | null };

export default function Summary({ agreement: a, wallet }: Props) {
  const ours = useOurArbiter();
  const people = [["Client", a.client], ["Freelancer", a.freelancer], ["Arbiter", a.arbiter]];
  return (
    <aside className="split-aside card" aria-label="Summary">
      <p className="small m-0">{a.status === "Draft" ? "Total to fund" : "Total"}</p>
      <p className="text-3xl"><Money amount={a.total} /></p>
      <MoneyBar parts={moneyParts([a])} />
      <dl className="facts mt-4">
        {people.map(([role, address]) => (
          <div key={role}>
            <dt>{role}</dt>
            <dd>
              {address === wallet && "You, "}
              {role === "Arbiter" && address === ours && "Provabyte, "}
              <a href={explorerAddress(address)} target="_blank" rel="noreferrer" className="mono font-medium" title={address}>
                {address.slice(0, 4)}…{address.slice(-4)}
              </a>
            </dd>
          </div>
        ))}
      </dl>
      {a.conversationId && (
        <Link href={`/messages/${a.conversationId}`} className="btn ghost mt-3 w-full">Open the chat</Link>
      )}
      <div className="terms-seal">
        <Rosette of={a.termsHash} bands={4} strands={6} inner={18} />
        <p>This seal is drawn from the terms. Change one word and it would look different.</p>
      </div>
      <details>
        <summary>Terms fingerprint</summary>
        <p className="hash mono mt-2">{a.termsHash}</p>
      </details>
    </aside>
  );
}
