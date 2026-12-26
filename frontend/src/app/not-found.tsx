import Link from "next/link";

export const metadata = { title: "Page not found" };

export default function NotFound() {
  return (
    <main className="shell">
      <h1 className="page-title">This page does not exist</h1>
      <p className="lede">The link may be old, or the address has a typo.</p>
      <div className="actions">
        <Link href="/" className="btn">Go home</Link>
        <Link href="/listings" className="btn ghost">Find talent</Link>
      </div>
    </main>
  );
}
