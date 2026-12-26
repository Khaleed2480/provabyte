import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { ImageResponse } from "next/og";
import { engrave } from "@/lib/engraving";

export const alt = "Provabyte. Escrow you cannot be ghosted on.";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

const font = (file: string) => readFile(join(process.cwd(), "src/assets/fonts", file));

export default async function Image() {
  const [whole, broken] = await Promise.all([
    font("redaction.ttf"),
    font("redaction-50.ttf"),
  ]);
  const seal = engrave("Provabyte escrow", { bands: 5, strands: 6, inner: 18 });
  const line = { display: "flex", fontSize: 128, lineHeight: 0.98, letterSpacing: -4 } as const;
  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", flexDirection: "column", justifyContent: "space-between", padding: 72, background: "#0d0d0c", color: "#fff", fontFamily: "Redaction" }}>
        <svg viewBox="-100 -100 200 200" width="820" height="820" style={{ position: "absolute", right: -260, top: -95 }}>
          {seal.flatMap((band, b) =>
            band.turns.map((turn) => <path key={`${b}-${turn}`} d={band.d} transform={`rotate(${turn})`} fill="none" stroke="#5a5a55" strokeWidth="0.3" />),
          )}
        </svg>
        <div style={{ display: "flex", fontSize: 40 }}>Provabyte</div>
        <div style={{ display: "flex", flexDirection: "column" }}>
          <div style={line}>Escrow you</div>
          <div style={line}>cannot be</div>
          <div style={line}>
            <span style={{ fontFamily: "Redaction 50", marginRight: 34 }}>ghosted</span> on.
          </div>
        </div>
        <div style={{ display: "flex", fontSize: 30, color: "#b4b4ac" }}>Freelance work, paid by a clock. Stellar testnet.</div>
      </div>
    ),
    { ...size, fonts: [{ name: "Redaction", data: whole }, { name: "Redaction 50", data: broken }] },
  );
}
