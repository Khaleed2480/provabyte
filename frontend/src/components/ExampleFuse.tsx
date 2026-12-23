"use client";

import { useEffect, useState } from "react";
import { formatCountdown } from "@/lib/time";

const START = 2 * 86400 + 4 * 3600 + 12 * 60 + 9;

// A demo countdown for the home page. It is not real data, and it restarts when it reaches zero.
export default function ExampleFuse() {
  const [left, setLeft] = useState(START);

  useEffect(() => {
    const timer = setInterval(() => setLeft((l) => (l > 0 ? l - 1 : START)), 1000);
    return () => clearInterval(timer);
  }, []);

  return (
    <div className="fuse fuse-live">
      <span className="fuse-label">Review ends</span>
      <span className="fuse-time mono">{formatCountdown(left)}</span>
    </div>
  );
}