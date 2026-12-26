import Link from "next/link";
import { HeroSection } from "@/components/HeroSection";
import { MarketplacePreview } from "@/components/MarketplacePreview";
import ClockPie from "@/components/print/ClockPie";
import Rosette from "@/components/print/Rosette";
import SilenceExplorer from "@/components/SilenceExplorer";
import evidence from "@/data/evidence.json";
import vault from "@/data/vault.json";

const STEPS = [
  ["Post and hire", "The client posts a job. Freelancers apply with a price, and one is hired."],
  ["Lock the money", "The freelancer sends an offer and the client accepts once. The full amount moves into the contract, out of reach of both sides."],
  ["Deliver", "Each delivery starts a review clock that both sides can see."],
  ["Settle", "Approval pays at once. If nobody answers, the clock settles it instead."],
];

export default function HomePage() {
  const transactions = new Set(evidence.runs.flatMap((r) => Object.values(r.steps))).size;

  return (
    <main>
      <HeroSection />
      <MarketplacePreview />

      <section className="border-y border-line bg-card">
        <div className="shell shell-band">
          <h2 className="page-title">Who goes silent?</h2>
          <p className="lede">Most escrow waits for an approval that may never come. Pick who disappears and see how this one ends.</p>
          <SilenceExplorer />
        </div>
      </section>

      <section className="shell shell-band">
        <h2 className="page-title">How a job runs</h2>
        <ol className="steps mt-10">
          {STEPS.map(([title, text], i) => (
            <li key={title} className="step">
              <ClockPie part={(i + 1) / STEPS.length} />
              <h3 className="serif mt-4 text-2xl">{title}</h3>
              <p className="mt-2 text-muted">{text}</p>
            </li>
          ))}
        </ol>
        <p className="mt-8">
          <Link href="/escrow">Read every rule of the escrow</Link>
        </p>
      </section>

      <section className="night on-dark relative overflow-hidden border-b border-night-line">
        <div className="corner-seal" aria-hidden="true">
          <Rosette of={`Agreement ${vault.agreementId}`} bands={6} strands={8} inner={14} />
        </div>
        <div className="shell shell-band relative grid items-end gap-8 md:grid-cols-[1.6fr_1fr]">
          <div>
            <h2 className="page-title">Try to steal it.</h2>
            <p className="lede mb-0">
              {vault.amount} test USDC is locked in our live contract. Attack it from your browser, with no wallet. Or read
              the {transactions} public transactions of an agreement that ran through its endings.
            </p>
          </div>
          <div className="actions md:justify-end">
            <Link href="/steal" className="btn">
              Try to steal it
            </Link>
            <Link href="/judge" className="btn ghost">
              See the proof
            </Link>
          </div>
        </div>
      </section>
    </main>
  );
}
