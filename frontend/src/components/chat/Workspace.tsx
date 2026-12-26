"use client";

import { useParams } from "next/navigation";
import type { ReactNode } from "react";
import SignInGate from "@/components/SignInGate";
import Inbox from "@/components/chat/Inbox";

// The conversation list stays put while the open thread changes beside it.
export default function Workspace({ children }: { children: ReactNode }) {
  const id = useParams<{ id?: string }>().id ?? null;
  return (
    <SignInGate title="Your messages">
      {(user) =>
        user.role === "arbiter" ? (
          children
        ) : (
          <div className={`inbox ${id ? "inbox-open" : "inbox-idle"}`}>
            <Inbox openId={id} />
            <div className="inbox-main min-w-0">{children}</div>
          </div>
        )
      }
    </SignInGate>
  );
}
