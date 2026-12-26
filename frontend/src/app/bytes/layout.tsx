import type { Metadata } from "next";

export const metadata: Metadata = { title: "Bytes", description: "Applying costs a few Bytes, so spam is not free. Go silent on applicants, and theirs come back." };

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
