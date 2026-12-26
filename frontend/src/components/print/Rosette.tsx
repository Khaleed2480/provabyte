import { useId } from "react";
import { engrave } from "@/lib/engraving";

type Props = { of: string; bands?: number; strands?: number; inner?: number; className?: string };

// An engraved seal. Pass the text it stands for, and that text decides the pattern.
export default function Rosette({ of, bands = 4, strands = 6, inner = 24, className = "" }: Props) {
  const id = useId();
  return (
    <svg viewBox="-100 -100 200 200" className={`rosette ${className}`} aria-hidden="true" focusable="false">
      {engrave(of, { bands, strands, inner }).map((band, b) => (
        <g key={b}>
          <path id={`${id}${b}`} d={band.d} pathLength={1} />
          {band.turns.slice(1).map((turn) => (
            <use key={turn} href={`#${id}${b}`} transform={`rotate(${turn.toFixed(2)})`} />
          ))}
        </g>
      ))}
    </svg>
  );
}
