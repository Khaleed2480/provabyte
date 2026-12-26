import type { Metadata } from "next";

export const metadata: Metadata = { title: "Find work", description: "Open freelance jobs. Get hired, and the pay is locked before you start." };

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
