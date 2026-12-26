"use client";

export default function ErrorPage({ reset }: { reset: () => void }) {
  return (
    <main className="shell">
      <h1 className="page-title">Something broke on this page</h1>
      <p className="lede">Your money and agreements are safe. They live in the contract, not on this page.</p>
      <button type="button" onClick={reset}>Try again</button>
    </main>
  );
}
