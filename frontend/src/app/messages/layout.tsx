import type { Metadata } from "next";
import { Suspense } from "react";
import Workspace from "@/components/chat/Workspace";

export const metadata: Metadata = { title: "Messages", description: "Agree the work, send offers and follow payments in one thread." };

export default function MessagesLayout({ children }: { children: React.ReactNode }) {
  return (
    <main className="shell">
      <Suspense>
        <Workspace>{children}</Workspace>
      </Suspense>
    </main>
  );
}
