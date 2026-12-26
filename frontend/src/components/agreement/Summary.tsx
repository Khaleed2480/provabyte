import Link from "next/link";
import Money from "@/components/Money";
import MoneyBar from "@/components/MoneyBar";
import { EXPLORER_URL } from "@/config";
import { moneyParts } from "@/lib/progress";
import type { Agreement } from "@/types";

type Props = { agreement: Agreement; wallet: string | null };

export default function Summary({ agreement: a, wallet }: Props) {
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
              <a href={`${EXPLORER_URL}/account/${address}`} target="_blank" rel="noreferrer" className="mono font-medium" title={address}>
                {address.slice(0, 4)}…{address.slice(-4)}
              </a>
            </dd>
          </div>
        ))}
      </dl>
      {a.conversationId && (
        <Link href={`/messages/${a.conversationId}`} className="btn ghost mt-3 w-full">Open the chat</Link>
      )}
      <details>
        <summary>Terms fingerprint</summary>
        <p className="hash mono mt-2">{a.termsHash}</p>
      </details>
    </aside>
  );
}
