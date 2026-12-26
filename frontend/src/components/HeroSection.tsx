import Link from "next/link";
import FlowDemo from "@/components/FlowDemo";

export function HeroSection() {
  return (
    <section className="night on-dark">
      <div className="hero mx-auto max-w-6xl px-5 pb-20 pt-12 md:pb-28 md:pt-20">
        <div className="hero-copy">
          <h1>Escrow you cannot be ghosted on.</h1>
          <p className="lede">
            Hire or get hired, agree the milestones in chat, and lock the money in a contract. If someone goes silent, a clock
            decides.
          </p>
          <div className="actions">
            <Link href="/auth" className="btn">
              Get started
            </Link>
            <Link href="/listings" className="btn ghost">
              Browse services
            </Link>
          </div>
          <p className="hero-note">Free test money and a wallet come with your account. Stellar testnet only.</p>
        </div>
        <FlowDemo />
      </div>
    </section>
  );
}
