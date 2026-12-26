import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Find talent",
  description: "Browse freelance services and agree the work in chat.",
};

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
