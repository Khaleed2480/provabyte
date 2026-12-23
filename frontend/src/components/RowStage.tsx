import type { ReactNode } from "react";
import ScrollStage from "@/components/ScrollStage";

export type RowPanel = {
  chip?: string;
  tone?: "clay" | "fuse" | "ledger";
  step?: number;
  title: string;
  body: ReactNode;
};

type Props = { id?: string; title: string; sub: string; panels: RowPanel[]; length?: number };

// Panels in a straight row that slides sideways as you scroll down.
export default function RowStage({ id, title, sub, panels, length = 200 }: Props) {
  return (
    <ScrollStage id={id} length={length} horizontal>
      <div className="htrack" data-track>
        <div className="hpanel intro">
          <h2>{title}</h2>
          <p>{sub}</p>
        </div>
        {panels.map((panel) => (
          <article key={panel.title} className="hpanel">
            {panel.step !== undefined && <span className="hnum">{panel.step}</span>}
            {panel.chip && <span className={`chip chip-${panel.tone ?? "clay"}`}>{panel.chip}</span>}
            <h3>{panel.title}</h3>
            {panel.body}
          </article>
        ))}
      </div>
      <div className="hbar" aria-hidden="true">
        <i />
      </div>
    </ScrollStage>
  );
}