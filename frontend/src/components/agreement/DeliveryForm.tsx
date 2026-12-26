"use client";

import { useState } from "react";
import { sha256Hex } from "@/lib/escrow";
import type { ActionExtra } from "@/types";

type Props = { busy: boolean; onSubmit: (extra: ActionExtra) => void };

// The file never leaves the browser: only its fingerprint, a note and a link are sent.
export default function DeliveryForm({ busy, onSubmit }: Props) {
  const [hash, setHash] = useState<string | null>(null);
  const [link, setLink] = useState("");
  const [note, setNote] = useState("");

  return (
    <form
      className="mt-4"
      onSubmit={(e) => {
        e.preventDefault();
        if (hash) onSubmit({ deliverableHash: hash, note, ...(link.trim() ? { link: link.trim() } : {}) });
      }}
    >
      <label>
        File you are delivering
        <input type="file" required onChange={async (e) => setHash(e.target.files?.[0] ? await sha256Hex(e.target.files[0]) : null)} />
      </label>
      <label>
        Link where the client can open it
        <input type="url" value={link} onChange={(e) => setLink(e.target.value)} placeholder="https://" />
      </label>
      <label>
        Note (optional)
        <textarea rows={2} maxLength={2000} value={note} onChange={(e) => setNote(e.target.value)} />
      </label>
      <p className="small mt-3">Only the file&apos;s fingerprint goes on chain. The file itself stays with you, so share it through the link.</p>
      <button type="submit" disabled={busy || !hash}>
        Submit delivery
      </button>
    </form>
  );
}
