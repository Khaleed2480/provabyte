import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Agreements",
  description: "Every milestone agreement you are part of.",
};

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
