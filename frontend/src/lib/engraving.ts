// Banknote style line work, drawn from any text. The same text always gives the same pattern.
export type Band = { d: string; turns: number[] };
type Options = { bands: number; strands: number; inner: number };

const OUTER = 98;

function seedOf(text: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 0x01000193);
  return h >>> 0;
}

function randomFrom(seed: number) {
  let a = seed;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const point = (x: number, y: number) => `${x.toFixed(1)} ${y.toFixed(1)}`;

// A closed wave around a circle, with one curve from each crest to the next trough.
function wave(radius: number, height: number, lobes: number): string {
  const step = Math.PI / lobes;
  const at = (i: number) => ({ angle: i * step, r: radius + (i % 2 === 0 ? height : -height) });
  const xy = (angle: number, r: number, along: number) =>
    point(r * Math.cos(angle) - along * Math.sin(angle), r * Math.sin(angle) + along * Math.cos(angle));

  const first = at(0);
  let d = `M${xy(first.angle, first.r, 0)}`;
  for (let i = 0; i < lobes * 2; i++) {
    const [a, b] = [at(i), at(i + 1)];
    d += `C${xy(a.angle, a.r, a.r * step * 0.42)} ${xy(b.angle, b.r, -b.r * step * 0.42)} ${xy(b.angle, b.r, 0)}`;
  }
  return `${d}Z`;
}

/** Rings of woven strands. Each strand is the same wave, turned by a fraction of one lobe. */
export function engrave(text: string, { bands, strands, inner }: Options): Band[] {
  const random = randomFrom(seedOf(text));
  const shares = Array.from({ length: bands }, () => 0.6 + random());
  const total = shares.reduce((a, b) => a + b, 0);
  let edge = OUTER;
  return shares.map((share) => {
    const width = ((OUTER - inner) * share) / total;
    const lobes = 7 + Math.floor(random() * 15);
    const middle = edge - width / 2;
    edge -= width;
    const height = Math.min((width / 2) * (1 + random() * 0.5), OUTER - middle);
    return { d: wave(middle, height, lobes), turns: Array.from({ length: strands }, (_, i) => (i * 360) / lobes / strands) };
  });
}
