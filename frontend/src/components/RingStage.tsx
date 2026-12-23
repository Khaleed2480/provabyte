import type { CSSProperties } from "react";
import ScrollStage from "@/components/ScrollStage";

export type RingItem = {
  chip: string;
  tone: "clay" | "fuse" | "ledger";
  title: string;
  text: string;
};

type Props = { id?: string; title: string; sub: string; items: RingItem[] };

// Cards arranged on a ring that turns as you scroll.
export default function RingStage({ id, title, sub, items }: Props) {
  return (
    <ScrollStage id={id} length={230} steps={items.length}>
      <div className="stage-head">
        <h2 className="section-heading">{title}</h2>
        <p className="section-sub">{sub}</p>
      </div>

      <div className="ring" style={{ "--n": items.length } as CSSProperties}>
        <div className="orbit" aria-hidden="true">
          {items.map((item, i) => (
            <span key={item.title} style={{ "--i": i } as CSSProperties} />
          ))}
        </div>
        <div className="ring-track">
          {items.map((item, i) => (
            <article key={item.title} className="card ring-card" style={{ "--i": i } as CSSProperties}>
              <span className={`chip chip-${item.tone}`}>{item.chip}</span>
              <h3>{item.title}</h3>
              <p>{item.text}</p>
            </article>
          ))}
        </div>
      </div>

      <div className="dots" aria-hidden="true">
        {items.map((item) => (
          <span key={item.title} className="dot" />
        ))}
      </div>
    </ScrollStage>
  );
}