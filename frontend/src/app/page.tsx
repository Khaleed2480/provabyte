import Link from "next/link";
import { HeroSection } from "@/components/HeroSection";
import { MarketplacePreview } from "@/components/MarketplacePreview";
import SilenceExplorer from "@/components/SilenceExplorer";
import evidence from "@/data/evidence.json";

const STEPS = [
  ["Agree in chat", "The freelancer sends an offer with milestones, amounts, deadlines and review windows."],
  ["Lock the money", "The client accepts once. The full amount moves into the contract, out of reach of both sides."],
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
        <ol className="mt-8 grid list-none gap-x-10 gap-y-8 p-0 sm:grid-cols-2 lg:grid-cols-4">
          {STEPS.map(([title, text], i) => (
            <li key={title} className="border-t-[1.5px] border-ink pt-4">
              <span className="mono text-sm font-semibold text-muted">{i + 1}</span>
              <h3 className="mt-1 text-xl">{title}</h3>
              <p className="mt-2 text-muted">{text}</p>
            </li>
          ))}
        </ol>
        <p className="mt-8">
          <Link href="/escrow">Read every rule of the escrow</Link>
        </p>
      </section>

      <section className="night on-dark border-b border-night-line">
        <div className="shell shell-band grid items-end gap-8 md:grid-cols-[1.6fr_1fr]">
          <div>
            <h2 className="page-title">Do not take our word for it.</h2>
            <p className="lede mb-0">
              We ran one agreement through its endings on Stellar testnet. All {transactions} transactions are public, and your
              browser can read the contract without us.
            </p>
          </div>
          <div className="actions md:justify-end">
            <Link href="/judge" className="btn">
              See the proof
            </Link>
          </div>
        </div>
      </section>
    </main>
  );
}
