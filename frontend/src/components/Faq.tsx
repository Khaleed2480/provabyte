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
    a: "No. You join with your fingerprint, face or screen lock, and that becomes your wallet. There is no seed phrase. If you already use Varial, you can link it on the wallet page.",
  },
  {
    q: "Can Provabyte take my money?",
    a: "Not with a passkey account. The key stays with your device, and the wallet contract refuses anything you did not approve. If you join with email instead, our server holds your testnet key.",
  },
  {
    q: "What if I lose my phone?",
    a: "Phones and browsers usually back up passkeys to your Google or Apple account, so it returns on your next device. You can also add a second device on the wallet page, and remove a lost one from it. If you lose every device with no backup, we cannot restore the account.",
  },
  {
    q: "What are Bytes?",
    a: "Applying to a job costs 2 to 8 Bytes, and posting one costs 5, so spam is not free. You get 10 every month and can buy more with USDC. If the client goes silent or closes the job without hiring, applicants get theirs back.",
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