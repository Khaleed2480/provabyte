import type { Metadata } from "next";

export const metadata: Metadata = { title: "Arbiter desk", description: "Open disputes waiting for a decision." };

export default function ArbiterLayout({ children }: { children: React.ReactNode }) {
  return <main className="shell">{children}</main>;
}
