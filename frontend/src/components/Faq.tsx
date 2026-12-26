"use client";

import { useState } from "react";

const ITEMS = [
  {
    q: "What if the client disappears after I deliver?",
    a: "Once the review window passes with no answer, the freelancer can claim the payment for that milestone.",
  },
  {
    q: "What if the work is not good enough?",
    a: "A contract cannot judge quality. The client can dispute inside the review window, the money freezes, and you either agree a split or a named arbiter decides one.",
  },
  {
    q: "Do I need a crypto wallet?",
    a: "No. Your account comes with a testnet wallet, so there is nothing to install. If you already use Varial, you can link it on the wallet page.",
  },
  {
    q: "Is this real money?",
    a: "No. It runs on Stellar testnet with test coins only, and it has not been audited.",
  },
];

export default function Faq() {
  const [open, setOpen] = useState<number | null>(0);

  return (
    <div className="faq">
      {ITEMS.map((item, i) => {
        const isOpen = open === i;
        return (
          <div key={item.q} className={`faq-item ${isOpen ? "is-open" : ""}`}>
            <h3>
              <button
                type="button"
                className="faq-q"
                id={`faq-q-${i}`}
                aria-expanded={isOpen}
                aria-controls={`faq-a-${i}`}
                onClick={() => setOpen(isOpen ? null : i)}
              >
                <span>{item.q}</span>
                <span className="faq-icon" aria-hidden="true" />
              </button>
            </h3>
            <div className="faq-a" id={`faq-a-${i}`} role="region" aria-labelledby={`faq-q-${i}`}>
              <div>
                <p>{item.a}</p>
              </div>
            </div>
          </div>
        );
      })}
    </div>
  );
}