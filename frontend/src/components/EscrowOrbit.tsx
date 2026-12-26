"use client";

import { useEffect, useState, useSyncExternalStore } from "react";

const ORBIT_RULES = [
  {
    id: "01",
    tag: "chat / offer",
    title: "Offer & Terms Hash",
    summary:
      "Freelancer sends milestones, USDC amounts, deadlines, and review window inside chat. Accepted terms are fingerprinted on-chain.",
    proof: "terms_hash === immutable after funding",
    badge: "locked terms",
  },
  {
    id: "02",
    tag: "wallet / custody",
    title: "Built-In Wallet Lock",
    summary:
      "Client pays in one click from their Google-provisioned wallet. Money sits inside the Soroban contract, not a company bank.",
    proof: "custody: smart_contract · admin_access: none",
    badge: "escrowed",
  },
  {
    id: "03",
    tag: "milestone / proof",
    title: "Delivery & Fingerprint",
    summary:
      "Freelancer submits deliverable links and notes with a file fingerprint. Instantly starts the live review countdown.",
    proof: "delivery_submitted => review_clock.start()",
    badge: "verified",
  },
  {
    id: "04",
    tag: "timer / fairness",
    title: "Silence Clocks",
    summary:
      "No delivery by deadline? Client refunds that milestone. Client ghosts past the review window? Freelancer claims payout.",
    proof: "silence_has_a_cost === true",
    badge: "auto-guarded",
  },
  {
    id: "05",
    tag: "dispute / arbiter",
    title: "Neutral Arbiter Split",
    summary:
      "Disputing inside the review window freezes that milestone. An arbiter reviews the full chat history and deliveries to set a split.",
    proof: "client_split + freelancer_split === 100%",
    badge: "protected",
  },
];

const noSubscription = () => () => {};

export function EscrowOrbit() {
  // False on the server and the first paint, true right after.
  const mounted = useSyncExternalStore(noSubscription, () => true, () => false);
  const [active, setActive] = useState(0);
  const [paused, setPaused] = useState(false);
  const [dragAngle, setDragAngle] = useState(0);
  const [dragStartX, setDragStartX] = useState<number | null>(null);

  const count = ORBIT_RULES.length;
  const angleStep = (2 * Math.PI) / count;

  useEffect(() => {
    if (!mounted || paused || dragStartX !== null) return;
    const id = setInterval(() => {
      setActive((prev) => (prev + 1) % count);
    }, 3600);
    return () => clearInterval(id);
  }, [mounted, paused, count, dragStartX]);

  function handlePointerDown(e: React.PointerEvent<HTMLDivElement>) {
    setDragStartX(e.clientX);
    setPaused(true);
  }

  function handlePointerMove(e: React.PointerEvent<HTMLDivElement>) {
    if (dragStartX === null) return;
    const deltaX = e.clientX - dragStartX;
    setDragAngle((deltaX / 240) * angleStep);
  }

  function handlePointerUp(e: React.PointerEvent<HTMLDivElement>) {
    if (dragStartX === null) return;
    const deltaX = e.clientX - dragStartX;
    if (deltaX < -45) {
      setActive((prev) => (prev + 1) % count);
    } else if (deltaX > 45) {
      setActive((prev) => (prev - 1 + count) % count);
    }
    setDragStartX(null);
    setDragAngle(0);
  }

  return (
    <section className="overflow-hidden border-b border-white/10 bg-[#08090c] py-24 text-white">
      <div className="mx-auto max-w-page px-gutter">
        {/* Header */}
        <div className="flex flex-col justify-between gap-6 md:flex-row md:items-end">
          <div className="max-w-xl">
            <p className="m-0 font-mono text-xs uppercase tracking-widest text-emerald-400">
              Five checks, one contract
            </p>
            <h2 className="mt-2 text-3xl font-bold tracking-[-0.035em] text-white sm:text-5xl">
              Every job orbits the
              <br />
              same five guarantees.
            </h2>
            <p className="mt-4 text-sm leading-relaxed text-zinc-400 sm:text-[15px]">
              Drag the ring to turn it, click any card, or let it orbit. Every
              rule is enforced by code—never by promises.
            </p>
          </div>

          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={() => setPaused((p) => !p)}
              className="m-0 rounded-full border border-white/15 bg-white/[0.04] px-3.5 py-2 font-mono text-[11px] text-zinc-300 transition hover:border-white/35 hover:text-white"
            >
              {paused ? "▶ Resume Orbit" : "❚❚ Orbiting"}
            </button>
            <button
              type="button"
              onClick={() => {
                setPaused(true);
                setActive((p) => (p - 1 + count) % count);
              }}
              aria-label="Turn orbit left"
              className="m-0 flex h-9 w-9 items-center justify-center rounded-full border border-white/15 bg-white/[0.04] p-0 text-white transition hover:border-white/40 hover:bg-white/10"
            >
              ←
            </button>
            <button
              type="button"
              onClick={() => {
                setPaused(true);
                setActive((p) => (p + 1) % count);
              }}
              aria-label="Turn orbit right"
              className="m-0 flex h-9 w-9 items-center justify-center rounded-full border border-white bg-white p-0 text-black transition hover:bg-zinc-200"
            >
              →
            </button>
          </div>
        </div>

        {/* 3D Orbital Ring Stage */}
        <div
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          onPointerLeave={handlePointerUp}
          className="relative mt-14 flex h-[380px] cursor-grab items-center justify-center select-none active:cursor-grabbing"
          style={{ perspective: "1300px", touchAction: "pan-y" }}
        >
          {/* Subtle Orbital Ring Track */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute h-[240px] w-[520px] rounded-[100%] border border-dashed border-white/10 sm:w-[680px]"
            style={{ transform: "rotateX(72deg)" }}
          />

          {ORBIT_RULES.map((card, index) => {
            // Deterministic SSR + first paint (zero float hydration mismatch)
            let translateX = 0;
            let translateZ = 0;
            let rotateY = 0;
            let scale = 1;
            let opacity = index === 0 ? 1 : 0;
            let zIndex = index === 0 ? 40 : 0;
            let isFront = index === 0;

            if (mounted) {
              const theta = (index - active) * angleStep + dragAngle;
              const sinT = Math.sin(theta);
              const cosT = Math.cos(theta);

              translateX = Number((sinT * 235).toFixed(2));
              translateZ = Number((cosT * 170 - 170).toFixed(2));
              rotateY = Number((-(sinT * 22)).toFixed(2));
              scale = Number((0.72 + ((cosT + 1) / 2) * 0.28).toFixed(3));
              opacity = Number((0.22 + ((cosT + 1) / 2) * 0.78).toFixed(3));
              zIndex = Math.round(((cosT + 1) / 2) * 40);
              isFront = cosT > 0.85;
            }

            return (
              <div
                key={card.id}
                onClick={() => {
                  setPaused(true);
                  setActive(index);
                }}
                style={{
                  transform: `translate3d(${translateX}px, 0px, ${translateZ}px) rotateY(${rotateY}deg) scale(${scale})`,
                  opacity,
                  zIndex,
                  transition:
                    dragStartX !== null
                      ? "none"
                      : "all 0.75s cubic-bezier(0.22, 1, 0.36, 1)",
                }}
                className={`absolute w-[88%] max-w-[380px] cursor-pointer rounded-2xl border p-6 sm:p-7 ${
                  isFront
                    ? "border-emerald-400/50 bg-[#12141a] text-white shadow-[0_30px_80px_rgba(0,0,0,0.8)]"
                    : "border-white/15 bg-[#0d0e12]/90 text-zinc-300 backdrop-blur-md hover:border-white/30"
                }`}
              >
                <div className="flex items-center justify-between border-b border-white/10 pb-3.5">
                  <span className="font-mono text-xs text-zinc-400">
                    {card.id} · {card.tag}
                  </span>
                  <span
                    className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 font-mono text-[11px] ${
                      isFront
                        ? "border border-emerald-400/30 bg-emerald-400/10 text-emerald-300"
                        : "border border-white/10 bg-white/5 text-zinc-400"
                    }`}
                  >
                    ✓ {card.badge}
                  </span>
                </div>

                <h3 className="mt-5 text-xl font-bold tracking-tight text-white sm:text-2xl">
                  {card.title}
                </h3>
                <p className="mt-2.5 text-sm leading-relaxed text-zinc-300">
                  {card.summary}
                </p>

                <div className="mt-6 rounded-xl border border-white/10 bg-black/50 px-3.5 py-2.5 font-mono text-[11px] text-emerald-300">
                  {card.proof}
                </div>
              </div>
            );
          })}
        </div>

        {/* Orbit Dots + Active Label */}
        <div className="mt-6 flex flex-col items-center gap-3">
          <div className="flex items-center gap-2">
            {ORBIT_RULES.map((item, idx) => (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  setPaused(true);
                  setActive(idx);
                }}
                aria-label={`Select rule ${item.id}`}
                className={`m-0 h-2 rounded-full border-0 p-0 transition-all duration-300 ${
                  idx === active
                    ? "w-8 bg-emerald-400"
                    : "w-2 bg-white/25 hover:bg-white/50"
                }`}
              />
            ))}
          </div>
          <p className="m-0 font-mono text-[11px] text-zinc-500">
            Drag left/right to spin the ring · Rule 0{active + 1} of 0{count}
          </p>
        </div>
      </div>
    </section>
  );
}