import { useEffect, useRef } from "react";

// Runs now and then every few seconds, but only while the tab is visible.
export function usePolling(job: () => Promise<unknown> | void, ms: number, enabled = true) {
  const latest = useRef(job);
  useEffect(() => {
    latest.current = job;
  });
  useEffect(() => {
    if (!enabled) return;
    let timer: ReturnType<typeof setTimeout>;
    let stopped = false;
    const tick = async () => {
      if (!document.hidden) await Promise.resolve(latest.current()).catch(() => {});
      if (!stopped) timer = setTimeout(tick, ms);
    };
    void tick();
    return () => {
      stopped = true;
      clearTimeout(timer);
    };
  }, [ms, enabled]);
}
