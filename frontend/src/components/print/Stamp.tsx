// A rubber stamp for something final. It lands once, when it first appears.
export default function Stamp({ children, className = "" }: { children: string; className?: string }) {
  return <span className={`stamp ${className}`}>{children}</span>;
}

// Rough edges for the stamp ink. Rendered once, in the layout.
export function StampInk() {
  return (
    <svg width="0" height="0" className="absolute" aria-hidden="true" focusable="false">
      <filter id="stamp-ink" x="-5%" y="-10%" width="110%" height="120%">
        <feTurbulence type="fractalNoise" baseFrequency="0.7" numOctaves="2" seed="4" result="grain" />
        <feDisplacementMap in="SourceGraphic" in2="grain" scale="1.6" result="rough" />
        <feColorMatrix in="grain" type="matrix" values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 -6 4.9" result="wear" />
        <feComposite in="rough" in2="wear" operator="in" />
      </filter>
    </svg>
  );
}
