"use client";

import { useEffect, useRef, type CSSProperties, type ReactNode } from "react";

type Props = { children: ReactNode; className?: string; delay?: number };

// Fades and lifts its content into place the first time it scrolls into view.
// Content already on screen, or users who prefer reduced motion, see no animation at all.
export default function Reveal({ children, className = "", delay = 0 }: Props) {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;

    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const aboveTheFold = el.getBoundingClientRect().top < window.innerHeight * 0.92;
    if (reduce || aboveTheFold || !("IntersectionObserver" in window)) {
      el.classList.add("reveal-in");
      return;
    }

    el.classList.add("reveal-armed");
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0].isIntersecting) {
          el.classList.add("reveal-in");
          observer.disconnect();
        }
      },
      { threshold: 0.12, rootMargin: "0px 0px -6% 0px" },
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  return (
    <div ref={ref} className={`reveal ${className}`} style={{ "--d": `${delay}ms` } as CSSProperties}>
      {children}
    </div>
  );
}