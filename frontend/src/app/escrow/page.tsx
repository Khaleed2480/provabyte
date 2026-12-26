import type { Metadata } from "next";
import Link from "next/link";
import Faq from "@/components/Faq";
import SilenceExplorer from "@/components/SilenceExplorer";

export const metadata: Metadata = {
  title: "How it works",
  description: "Every rule of the Provabyte escrow: who can act, when, and where the money goes.",
};

const RULES = [
  ["The client funds", "The full amount is locked in the contract. Neither side can take it alone.", "Client"],
  ["The client approves a delivery", "That milestone is paid to the freelancer at once.", "Client"],
  ["The review window ends in silence", "The freelancer can claim the milestone.", "Freelancer"],
  ["The deadline passes with no delivery", "The client can refund that milestone. The others keep running.", "Client"],
  ["Someone disputes during the review", "The milestone freezes until it is settled.", "Either side"],
  ["Both sides name the same split", "The milestone closes on that split, with no arbiter.", "Both sides"],
  ["The arbiter decides", "The milestone closes on the arbiter's split.", "Arbiter"],
  ["The arbiter stays silent for two days", "Either side can split the milestone evenly.", "Either side"],
  ["The offer is declined before funding", "No money ever moves.", "Either side"],
];

const PLACES = [
  ["On the public ledger", ["Wallet addresses and amounts", "Deadlines and review windows", "The state of each milestone", "Fingerprints of the terms and deliveries"]],
  ["Kept private by Provabyte", ["Names, profiles and chat", "Milestone titles sent in chat", "Delivery notes and links", "Files stay with the freelancer"]],
] as const;

export default function EscrowPage() {
  return (
    <main className="shell">
      <h1 className="page-title">How the escrow works</h1>
      <p className="lede">
        A client and a freelancer agree on milestones. The money sits in a contract, and clocks, not goodwill, decide what happens
        next.
      </p>

      <section className="clause mt-10">
        <div className="clause-head">
          <h2>When someone goes silent</h2>
          <p>Nobody can hold the money hostage by disappearing.</p>
        </div>
        <SilenceExplorer />
      </section>

      <section className="clause">
        <div className="clause-head">
          <h2>Every rule</h2>
          <p>This is the whole contract. There is no admin key and no pause button.</p>
        </div>
        <table className="rules">
          <thead>
            <tr>
              <th scope="col">What happens</th>
              <th scope="col">Where the money goes</th>
              <th scope="col">Who acts</th>
            </tr>
          </thead>
          <tbody>
            {RULES.map(([event, result, who]) => (
              <tr key={event}>
                <td>{event}</td>
                <td className="text-muted">{result}</td>
                <td className="whitespace-nowrap">{who}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>

      <section className="clause">
        <div className="clause-head">
          <h2>What is public</h2>
          <p>Payments on Stellar can be seen by anyone. The conversation cannot.</p>
        </div>
        <div className="grid gap-8 sm:grid-cols-2">
          {PLACES.map(([title, items]) => (
            <div key={title}>
              <h3 className="text-lg">{title}</h3>
              <ul className="mt-3 list-none p-0">
                {items.map((item) => (
                  <li key={item} className="border-t border-line py-2.5 text-muted">
                    {item}
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      </section>

      <section className="clause">
        <div className="clause-head">
          <h2>Honest limits</h2>
          <p>What this version does not do.</p>
        </div>
        <ul className="terms">
          <li>
            <h3>It is testnet only</h3>
            <p>The contract is unaudited, and the USDC is a test coin we issue ourselves.</p>
          </li>
          <li>
            <h3>A clock cannot press the button</h3>
            <p>Contracts do not wake themselves. Someone still has to press Claim or Refund when the time is up.</p>
          </li>
          <li>
            <h3>The arbiter is our team</h3>
            <p>A contract cannot judge quality, so a person settles disputes. An open pool of arbiters comes later.</p>
          </li>
        </ul>
      </section>

      <section className="clause" id="questions">
        <div className="clause-head">
          <h2>Questions</h2>
          <p>The short answers.</p>
        </div>
        <Faq />
      </section>

      <section className="clause">
        <div className="clause-head">
          <h2>Try it</h2>
          <p>It takes about a minute, and nothing real is at stake.</p>
        </div>
        <div className="actions mt-0 self-start">
          <Link href="/auth" className="btn">
            Get started
          </Link>
          <Link href="/judge" className="btn ghost">
            See the on-chain proof
          </Link>
        </div>
      </section>
    </main>
  );
}
