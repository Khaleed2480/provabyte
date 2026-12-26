const UNIT = 10_000_000n;

// "12.5" -> 125000000n, or null when it is not a valid amount.
export function parseAmount(text: string): bigint | null {
  const m = /^(\d{1,11})(?:\.(\d{1,7}))?$/.exec(text.trim());
  if (!m) return null;
  return BigInt(m[1]!) * UNIT + BigInt((m[2] ?? "").padEnd(7, "0"));
}

export function formatAmount(value: bigint): string {
  const frac = (value % UNIT).toString().padStart(7, "0").replace(/0+$/, "");
  return frac ? `${value / UNIT}.${frac}` : (value / UNIT).toString();
}
