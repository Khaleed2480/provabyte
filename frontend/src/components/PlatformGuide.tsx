const JOURNEY = [
  {
    step: "01",
    title: "Sign in & Auto-Wallet",
    desc: "Sign up with Google or email. Your Stellar testnet wallet and USDC trustline are ready instantly.",
  },
  {
    step: "02",
    title: "Post or Discover",
    desc: "Freelancers publish service listings with prices and delivery times. Clients search and compare.",
  },
  {
    step: "03",
    title: "Chat & Send Offer",
    desc: "Agree scope in chat. Freelancer sends a milestone offer right inside the conversation.",
  },
  {
    step: "04",
    title: "Fund Smart Contract",
    desc: "Client pays from their built-in wallet (or Varial). Funds lock on-chain—nobody can touch them alone.",
  },
  {
    step: "05",
    title: "Deliver & Review Clock",
    desc: "Freelancer submits work with a file fingerprint. A live review countdown begins immediately.",
  },
  {
    step: "06",
    title: "Release, Claim or Refund",
    desc: "Approved work pays out. Silent client? Freelancer claims. Missed deadline? Client refunds.",
  },
];

const MONEY_RULES = [
  {
    situation: "Client funds the agreement",
    outcome: "Locked in the Soroban contract. Neither side can withdraw alone.",
    tag: "LOCKED",
  },
  {
    situation: "Freelancer delivers & client approves",
    outcome: "Funds release immediately to the freelancer's wallet.",
    tag: "PAID",
  },
  {
    situation: "Client stays silent past review window",
    outcome: "Freelancer clicks Claim and receives the milestone payout.",
    tag: "CLAIMABLE",
  },
  {
    situation: "No delivery by the milestone deadline",
    outcome: "Refunded to the client's wallet (for that missed milestone only).",
    tag: "REFUNDED",
  },
  {
    situation: "Dispute opened inside review window",
    outcome: "Milestone freezes. Neutral arbiter reviews chat + deliveries and sets split.",
    tag: "FROZEN",
  },
  {
    situation: "Offer declined before funding",
    outcome: "No funds move. Both sides remain free to revise terms in chat.",
    tag: "NO CHARGE",
  },
];

export function PlatformGuide() {
  return (
    <section className="border-b border-[#e4e4e7] bg-[#f7f7f5] py-20 md:py-24">
      <div className="mx-auto max-w-page px-gutter space-y-16">
        {/* Part A: The Complete 6-Step Journey */}
        <div>
          <div className="max-w-2xl">
            <p className="m-0 font-mono text-xs uppercase tracking-widest text-zinc-500">
              End-to-end flow
            </p>
            <h2 className="mt-2 text-3xl font-bold tracking-[-0.03em] text-[#09090b] sm:text-4xl">
              From first message to final payout.
            </h2>
            <p className="mt-3 text-[15px] leading-relaxed text-zinc-600">
              Everything required to hire, deliver, and settle lives inside one
              connected workflow.
            </p>
          </div>

          <div className="mt-9 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {JOURNEY.map((item) => (
              <div
                key={item.step}
                className="rounded-2xl border border-zinc-200 bg-white p-6 transition duration-300 hover:-translate-y-0.5 hover:border-black"
              >
                <span className="font-mono text-xs font-semibold text-emerald-700">
                  STEP {item.step}
                </span>
                <h3 className="mt-2 text-base font-bold text-[#09090b]">
                  {item.title}
                </h3>
                <p className="mt-2 text-sm leading-relaxed text-zinc-600">
                  {item.desc}
                </p>
              </div>
            ))}
          </div>
        </div>

        {/* Part B: Exact Money Rules Matrix */}
        <div className="rounded-2xl border border-zinc-200 bg-white p-7 sm:p-9">
          <div className="flex flex-wrap items-end justify-between gap-4 border-b border-zinc-200 pb-5">
            <div>
              <p className="m-0 font-mono text-xs uppercase tracking-widest text-zinc-500">
                Money rules
              </p>
              <h3 className="mt-1.5 text-2xl font-bold tracking-tight text-[#09090b]">
                What happens to your money in every situation.
              </h3>
            </div>
            <span className="rounded-full bg-zinc-100 px-3 py-1 font-mono text-xs text-zinc-700">
              Enforced by Stellar Soroban
            </span>
          </div>

          <div className="divide-y divide-zinc-100">
            {MONEY_RULES.map((row) => (
              <div
                key={row.situation}
                className="grid items-center gap-3 py-4 sm:grid-cols-12"
              >
                <div className="text-sm font-semibold text-[#09090b] sm:col-span-5">
                  {row.situation}
                </div>
                <div className="text-sm text-zinc-600 sm:col-span-5">
                  {row.outcome}
                </div>
                <div className="sm:col-span-2 sm:text-right">
                  <span className="inline-block rounded-md border border-zinc-200 bg-[#f7f7f5] px-2.5 py-1 font-mono text-[10px] font-bold text-black">
                    {row.tag}
                  </span>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Part C: On-Chain vs Off-Chain & Honest Limits */}
        <div className="grid gap-6 lg:grid-cols-2">
          <div className="rounded-2xl border border-zinc-200 bg-white p-7">
            <p className="m-0 font-mono text-xs uppercase tracking-widest text-zinc-500">
              Architecture clarity
            </p>
            <h3 className="mt-2 text-xl font-bold text-[#09090b]">
              What stays on-chain vs. off-chain
            </h3>
            <div className="mt-5 grid gap-4 sm:grid-cols-2">
              <div className="rounded-xl border border-zinc-200 bg-[#f7f7f5] p-4">
                <p className="m-0 font-mono text-xs font-bold text-black">
                  KEPT ON-CHAIN
                </p>
                <ul className="mt-2.5 list-disc space-y-1.5 pl-4 text-xs text-zinc-700">
                  <li>Parties &amp; USDC amounts</li>
                  <li>Deadlines &amp; review windows</li>
                  <li>Milestone states &amp; funds</li>
                  <li>Terms &amp; delivery hashes</li>
                </ul>
              </div>
              <div className="rounded-xl border border-zinc-200 bg-[#f7f7f5] p-4">
                <p className="m-0 font-mono text-xs font-bold text-zinc-600">
                  KEPT OFF-CHAIN
                </p>
                <ul className="mt-2.5 list-disc space-y-1.5 pl-4 text-xs text-zinc-600">
                  <li>Profiles &amp; service listings</li>
                  <li>Private chat conversations</li>
                  <li>Milestone titles &amp; notes</li>
                  <li>Delivered files &amp; links</li>
                </ul>
              </div>
            </div>
          </div>

          <div className="rounded-2xl border border-zinc-200 bg-white p-7">
            <p className="m-0 font-mono text-xs uppercase tracking-widest text-zinc-500">
              Honest limits
            </p>
            <h3 className="mt-2 text-xl font-bold text-[#09090b]">
              Transparent about where the MVP stands
            </h3>
            <div className="mt-5 space-y-3 text-sm text-zinc-600">
              <p className="m-0">
                <strong className="text-black">Testnet only for now:</strong>{" "}
                Runs on Stellar Testnet USDC. Real money &amp; fiat on-ramps wait
                for contract audits, Passkey wallets, and legal review.
              </p>
              <p className="m-0">
                <strong className="text-black">Manual triggers in MVP:</strong>{" "}
                Blockchains don’t wake themselves—clients click Refund or
                freelancers click Claim when clocks expire (keeper runs in Phase
                2).
              </p>
              <p className="m-0">
                <strong className="text-black">Team arbiters first:</strong>{" "}
                Early disputes are handled by the Provabyte team before opening
                an independent arbiter pool.
              </p>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}