import { useEffect, useState } from "react";
import { api } from "@/lib/api";
import type { Agreement } from "@/types";

const DAY = 86_400;
let known: Promise<string | null> | null = null;

/** The Provabyte arbiter. Undefined while loading, null when it could not be read. */
export function useOurArbiter(): string | null | undefined {
  const [arbiter, setArbiter] = useState<string | null>();
  useEffect(() => {
    let stale = false;
    known ??= api.network().then((n) => n.arbiter, () => ((known = null), null));
    known.then((a) => !stale && setArbiter(a));
    return () => {
      stale = true;
    };
  }, []);
  return arbiter;
}

/** Anyone can write an offer straight to the contract, so the client is told what is unusual before paying. */
export function offerRisks(a: Pick<Agreement, "arbiter" | "milestones">, ourArbiter: string | null) {
  return {
    unknownArbiter: a.arbiter !== ourArbiter,
    shortestReview: Math.min(...a.milestones.map((m) => m.reviewWindow)),
    shortReview: a.milestones.some((m) => m.reviewWindow < DAY),
  };
}
