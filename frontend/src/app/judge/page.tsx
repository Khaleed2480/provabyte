import Link from "next/link";

export default function Page() {
  return (
    <main style={{ maxWidth: 640, margin: "0 auto", padding: 16 }}>
      <h1>Coming later</h1>
      <p>This screen is built after the escrow flow works.</p>
      <Link href="/">Back home</Link>
    </main>
  );
}
