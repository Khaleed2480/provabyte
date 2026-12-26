"use client";

import { useEffect, useState } from "react";

// Seven cuts of the same typeface, each coarser than the last.
export const GONE = 6;
const CUTS = ["Redaction", "Redaction 10", "Redaction 20", "Redaction 35", "Redaction 50", "Redaction 70", "Redaction 100"];

const loadCuts = () => void Promise.all(CUTS.map((cut) => document.fonts.load(`1em "${cut}"`))).catch(() => {});

/** Text that breaks up as someone goes silent. 0 is present, 6 is gone. */
export default function Ghost({ level, children }: { level: number; children: string }) {
  useEffect(loadCuts, []);
  return <span style={{ fontFamily: `"${CUTS[Math.min(GONE, Math.max(0, level))]}", "Redaction", serif` }}>{children}</span>;
}

/** Breaks up once, shortly after the page opens, and stops while it can still be read. */
export function GhostOnce({ children, until = 4 }: { children: string; until?: number }) {
  const [level, setLevel] = useState(0);
  useEffect(() => {
    if (level >= until) return;
    const calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const timer = setTimeout(() => setLevel(calm ? until : level + 1), calm ? 0 : level === 0 ? 1100 : 170);
    return () => clearTimeout(timer);
  }, [level, until]);
  return <Ghost level={level}>{children}</Ghost>;
}
