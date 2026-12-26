import Link from "next/link";

export const metadata = { title: "Private proof of income" };

export default function ProofPage() {
  return (
    <main className="shell">
      <h1 className="page-title">
        Private proof of income <span className="chip chip-fuse">Planned</span>
      </h1>
      <p className="lede">
        The idea: turn your escrow payments into a short proof that you earned enough. A landlord could check it without seeing your
        wallet or your clients.
      </p>
      <p>This is not built yet. What works today is the escrow underneath it.</p>
      <div className="actions">
        <Link href="/judge" className="btn">See what is live</Link>
        <Link href="/escrow" className="btn ghost">How the escrow works</Link>
      </div>
    </main>
  );
}
