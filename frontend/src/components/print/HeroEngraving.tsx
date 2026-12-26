"use client";

import { useEffect, useRef } from "react";

// Two seals spinning against each other, so the lines interfere. Scroll and pointer turn them further.
export default function HeroEngraving({ front, back }: { front: React.ReactNode; back: React.ReactNode }) {
  const box = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = box.current;
    const area = el?.parentElement;
    if (!el || !area || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    let frame = 0;
    let pointer = 0;
    const draw = () => {
      frame = 0;
      el.style.setProperty("--turn", (window.scrollY / 14 + pointer).toFixed(2));
    };
    const queue = () => {
      frame ||= requestAnimationFrame(draw);
    };
    const move = (e: PointerEvent) => {
      pointer = (e.clientX / window.innerWidth - 0.5) * 16;
      queue();
    };
    window.addEventListener("scroll", queue, { passive: true });
    area.addEventListener("pointermove", move, { passive: true });
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("scroll", queue);
      area.removeEventListener("pointermove", move);
    };
  }, []);

  return (
    <div ref={box} className="hero-engraving" aria-hidden="true">
      <div>{back}</div>
      <div>{front}</div>
    </div>
  );
}
