import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Freelancer",
  description: "Profile and services of a freelancer on Provabyte.",
};

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
