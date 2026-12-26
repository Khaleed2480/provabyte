import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Sign in",
  description: "Create an account with a built-in testnet wallet.",
};

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
