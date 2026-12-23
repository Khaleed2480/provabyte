"use client";

import { formatCountdown, formatDate, useNow } from "@/lib/time";

type Props = { label: string; target: number };

export default function FuseTimer({ label, target }: Props) {
  const left = target - useNow();
  const running = left > 0;
  return (
    <div className={`fuse ${running ? "fuse-live" : "fuse-breached"}`}>
      <span className="fuse-label">{label}</span>
      <span className="fuse-time mono">{running ? formatCountdown(left) : "Passed"}</span>
      <span className="fuse-date">{formatDate(target)}</span>
    </div>
  );
}