"use client";

import { useEffect, useRef, type CSSProperties, type ReactNode } from "react";

type Props = {
  children: ReactNode;
  id?: string;
  /** Height of the scroll runway, in screen heights. More = slower animation. */
  length?: number;
  /** For the ring: how many cards there are (drives the progress dots). */
  steps?: number;
  /** True when the content is a row that slides sideways. */
  horizontal?: boolean;
};

// A tall section with a sticky screen inside. While you scroll through it, --p goes from 0 to 1
// and the CSS turns that number into rotation (ring) or sideways movement (row).
// Without JavaScript, or with "reduce motion" switched on, it stays a normal static layout.
export default function ScrollStage({ children, id, length = 220, steps = 0, horizontal = false }: Props) {
  const ref = useRef<HTMLElement>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    const node: HTMLElement = el;
    const sticky = node.firstElementChild as HTMLElement | null;
    const track = node.querySelector<HTMLElement>("[data-track]");
    let frame = 0;

    function measure() {
      if (!track) return;
      node.style.setProperty("--shift", `${Math.max(0, track.scrollWidth - window.innerWidth)}px`);
    }

    function update() {
      frame = 0;
      const runway = node.offsetHeight - (sticky ? sticky.offsetHeight : window.innerHeight);
      const progress = runway > 0 ? Math.min(1, Math.max(0, -node.getBoundingClientRect().top / runway)) : 0;
      node.style.setProperty("--p", progress.toFixed(4));
      if (steps > 1) node.dataset.active = String(Math.min(steps - 1, Math.round(progress * (steps - 1))));
    }

    function schedule() {
      if (!frame) frame = requestAnimationFrame(update);
    }

    function onResize() {
      measure();
      schedule();
    }

    node.classList.add("stage-live");
    measure();
    update();
    window.addEventListener("scroll", schedule, { passive: true });
    window.addEventListener("resize", onResize);
    document.fonts?.ready.then(onResize);

    return () => {
      window.removeEventListener("scroll", schedule);
      window.removeEventListener("resize", onResize);
      cancelAnimationFrame(frame);
      node.classList.remove("stage-live");
    };
  }, [steps]);

  return (
    <section
      ref={ref}
      id={id}
      className={`stage ${horizontal ? "stage-h" : ""}`}
      style={{ "--len": `${length}vh` } as CSSProperties}
    >
      <div className="stage-sticky">{children}</div>
    </section>
  );
}