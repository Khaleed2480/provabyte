import Link from "next/link";
import FlowDemo from "@/components/FlowDemo";
import { GhostOnce } from "@/components/print/Ghost";
import HeroEngraving from "@/components/print/HeroEngraving";
import Rosette from "@/components/print/Rosette";

export function HeroSection() {
  return (
    <section className="night on-dark relative overflow-hidden">
      <HeroEngraving
        back={<Rosette of="Provabyte escrow" bands={6} strands={8} inner={16} />}
        front={<Rosette of="Provabyte clock" bands={5} strands={7} inner={22} />}
      />
      <div className="hero relative mx-auto max-w-page px-gutter pb-20 pt-12 md:pb-28 md:pt-20">
        <div>
          <h1>
            Escrow you cannot be <GhostOnce>ghosted</GhostOnce> on.
          </h1>
          <p className="lede">
            Hire or get hired, agree the milestones in chat, and lock the money in a contract. If someone goes silent, a clock
            decides.
          </p>
          <div className="actions">
            <Link href="/jobs/new" className="btn">
              Post a job
            </Link>
            <Link href="/jobs" className="btn ghost">
              Find work
            </Link>
          </div>
          <p className="hero-note">Join with your fingerprint. No seed phrase, and free test money. Stellar testnet only.</p>
        </div>
        <FlowDemo />
      </div>
      <div className="weave" aria-hidden="true" />
    </section>
  );
}
