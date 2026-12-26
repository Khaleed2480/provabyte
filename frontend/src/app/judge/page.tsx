import Link from "next/link";
import LiveCheck from "@/components/LiveCheck";
import TxLink from "@/components/agreement/TxLink";
import { EXPLORER_URL } from "@/config";
import deployment from "@/data/deployment.json";
import evidence from "@/data/evidence.json";

export const metadata = { title: "On-chain proof", description: "Every transition of the escrow, with public transactions you can check yourself." };

type Run = { escrow: string; agreementId: number; steps: Record<string, string> };

const STEPS: [key: string, who: string, what: string][] = [
  ["create", "Freelancer", "Sends the offer. Terms are fixed from here on."],
  ["fund", "Client", "Accepts and locks 32 USDC in the contract."],
  ["submit", "Freelancer", "Delivers milestone 1. The review clock starts."],
  ["approve", "Client", "Approves milestone 1. The freelancer is paid."],
  ["claim-silence", "Freelancer", "Milestone 2: the client said nothing, so the payment is claimed."],
  ["refund", "Client", "Milestone 3: nothing was delivered in time, so it is refunded."],
  ["dispute", "Client", "Milestone 4: a dispute freezes the money."],
  ["resolve", "Arbiter", "Milestone 4: splits it 3 and 2."],
  ["offerSplit", "Freelancer", "Milestone 5: proposes a split without the arbiter."],
  ["acceptSplit", "Client", "Milestone 5: names the same split, which closes it."],
  ["disputeLeftOpen", "Client", "Milestone 6: disputed, and the arbiter is left silent on purpose."],
  ["expire-dispute", "Client", "Milestone 6: the arbiter window ran out, so it is split evenly."],
];

export default function JudgePage() {
  const runs = (evidence.runs as unknown as Run[]).filter((r) => r.escrow === deployment.escrow);
  const id = runs.findLast((r) => r.steps.create)?.agreementId;
  const steps = Object.assign({}, ...runs.filter((r) => r.agreementId === id).map((r) => r.steps)) as Record<string, string>;
  const contracts = [
    ["Escrow contract", deployment.escrow, `${EXPLORER_URL}/contract/${deployment.escrow}`],
    ["Test USDC contract", deployment.usdc.contract, `${EXPLORER_URL}/contract/${deployment.usdc.contract}`],
    ["Test USDC issuer", deployment.usdc.issuer, `${EXPLORER_URL}/account/${deployment.usdc.issuer}`],
  ];

  return (
    <main className="shell">
      <h1 className="page-title">On-chain proof</h1>
      <p className="lede">One real agreement on Stellar testnet, taken through every way a milestone can end.</p>

      <div className="split">
        <div>
          {id !== undefined && <LiveCheck escrow={deployment.escrow} agreementId={id} reader={deployment.usdc.issuer} />}
          <h2 className="section-title">Every transition</h2>
          <ol className="ledger">
            {STEPS.map(([key, who, what]) => (
              <li key={key}>
                <span>
                  <b>{who}</b>
                  <br />
                  {what}
                </span>
                {steps[key] ? <TxLink hash={steps[key]} /> : <span className="small whitespace-nowrap">Not run yet</span>}
              </li>
            ))}
          </ol>
        </div>

        <aside>
          <section className="card">
            <h2 className="text-lg">What is deployed</h2>
            {contracts.map(([label, address, href]) => (
              <div key={label} className="mt-3 border-t border-line pt-3">
                <a href={href} target="_blank" rel="noreferrer" className="font-semibold underline">
                  {label}
                </a>
                <p className="hash mono mt-1 mb-0">{address}</p>
              </div>
            ))}
          </section>
          <section className="card">
            <h2 className="mb-3 text-lg">What is not claimed</h2>
            <p>The USDC is a test coin we issue. It is not Circle USDC and has no value.</p>
            <p>The contract is unaudited. It has no admin, no pause and no upgrade path.</p>
            <p>Built-in wallet keys are held by our server, encrypted, for testnet only.</p>
            <p>A contract cannot judge quality. Disputes need a person, or an even split if that person goes silent.</p>
          </section>
          <Link href="/auth" className="btn w-full">
            Try the full flow yourself
          </Link>
        </aside>
      </div>
    </main>
  );
}
