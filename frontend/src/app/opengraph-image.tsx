import { ImageResponse } from "next/og";

export const alt = "Provabyte. Escrow you cannot be ghosted on.";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default function Image() {
  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", flexDirection: "column", justifyContent: "space-between", padding: 80, background: "#0d0d0c", color: "#fff" }}>
        <div style={{ display: "flex", fontSize: 40 }}>Provabyte</div>
        <div style={{ display: "flex", fontSize: 108, lineHeight: 1, letterSpacing: -4, maxWidth: 980 }}>Escrow you cannot be ghosted on.</div>
        <div style={{ display: "flex", fontSize: 32, color: "#b4b4ac" }}>Freelance work, paid by a clock. Stellar testnet.</div>
      </div>
    ),
    size,
  );
}
