import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Wallet",
  description: "Your test USDC balance and how you sign.",
};

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
