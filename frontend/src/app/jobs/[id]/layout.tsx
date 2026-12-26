import type { Metadata } from "next";

export const metadata: Metadata = { title: "Job", description: "A freelance job paid through escrow." };

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
