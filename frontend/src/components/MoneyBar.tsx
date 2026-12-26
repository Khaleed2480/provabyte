import type { Part } from "@/lib/progress";

type Props = { parts: Part[]; legend?: boolean };

// One bar for all the money, split by where it is. The legend carries the exact amounts.
export default function MoneyBar({ parts, legend = true }: Props) {
  if (parts.length === 0) return null;
  const summary = parts.map((p) => `${p.label} ${p.amount} USDC`).join(", ");
  return (
    <div>
      <div className="money-bar" role="img" aria-label={summary}>
        {parts.map((p) => (
          <span key={p.key} className={`money-part part-${p.key}`} style={{ flexGrow: p.weight, flexBasis: 0 }} title={`${p.label}: ${p.amount} USDC`} />
        ))}
      </div>
      {legend && (
        <ul className="money-key">
          {parts.map((p) => (
            <li key={p.key}>
              <i className={`part-${p.key}`} aria-hidden="true" />
              {p.label}
              <span className="mono">{p.amount}</span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
