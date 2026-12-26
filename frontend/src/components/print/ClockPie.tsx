// The brand clock with a chosen share burned, from 0 to 1.
export default function ClockPie({ part, size = 28 }: { part: number; size?: number }) {
  const angle = part * 2 * Math.PI;
  const [x, y] = [16 + 9 * Math.sin(angle), 16 - 9 * Math.cos(angle)].map((n) => n.toFixed(2));
  return (
    <svg width={size} height={size} viewBox="0 0 32 32" aria-hidden="true">
      <circle cx="16" cy="16" r="13.5" fill="var(--pie-face, none)" stroke="currentColor" strokeWidth="2.5" />
      {part >= 1 ? <circle cx="16" cy="16" r="9" fill="currentColor" /> : <path d={`M16 16V7A9 9 0 ${part > 0.5 ? 1 : 0} 1 ${x} ${y}Z`} fill="currentColor" />}
    </svg>
  );
}
