"use client";

import { useState } from "react";
import { formatAmount, parseAmount } from "@/lib/escrow";

type Props = { amount: string; label: string; busy: boolean; onSubmit: (toFreelancer: string) => void };

export default function SplitForm({ amount, label, busy, onSubmit }: Props) {
  const total = parseAmount(amount) ?? BigInt(0);
  const [text, setText] = useState(formatAmount(total / BigInt(2)));
  const share = parseAmount(text);
  const valid = share !== null && share <= total;

  return (
    <form
      className="mt-4"
      onSubmit={(e) => {
        e.preventDefault();
        if (valid) onSubmit(formatAmount(share));
      }}
    >
      <label>
        Freelancer receives (USDC)
        <input value={text} inputMode="decimal" onChange={(e) => setText(e.target.value)} className="mono" />
      </label>
      <p className="small mt-3" aria-live="polite">
        {valid ? `Client receives ${formatAmount(total - share)} USDC. Total stays ${amount} USDC.` : `Enter 0 to ${amount}.`}
      </p>
      <button type="submit" disabled={busy || !valid}>
        {label}
      </button>
    </form>
  );
}
