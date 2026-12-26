import type { Metadata } from "next";

export const metadata: Metadata = { title: "Post a job", description: "Post a job for free and hire a freelancer through escrow." };

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
