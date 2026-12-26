import type { Metadata } from "next";
import Link from "next/link";
import Heist from "@/components/Heist";

export const metadata: Metadata = {
  title: "Try to steal this escrow",
  description: "Real test money is locked in a live contract. Try five ways to take it, with no wallet and no account.",
};

export default function StealPage() {
  return (
    <main className="shell">
      <h1 className="page-title">Try to steal this escrow</h1>
      <p className="lede">This money is locked in our live contract on Stellar testnet. Try to take it. You need no wallet and no account.</p>
      <Heist />

      <section className="clause mt-12">
        <div className="clause-head">
          <h2>How this works</h2>
          <p>So you can judge it fairly.</p>
        </div>
        <ul className="terms">
          <li>
            <h3>The stranger attacks are real</h3>
            <p>Your browser makes a throwaway wallet, signs, and sends. The network runs the transaction and records that it failed.</p>
          </li>
          <li>
            <h3>The insider attacks are dry runs</h3>
            <p>You do not hold those keys, so your browser asks the live contract what it would say if you did.</p>
          </li>
          <li>
            <h3>The money can still leave the honest way</h3>
            <p>We hold the two wallets in this agreement. If the client approves the work, the contract pays the freelancer. <Link href="/judge">See an agreement that paid out</Link>.</p>
          </li>
        </ul>
      </section>
    </main>
  );
}
