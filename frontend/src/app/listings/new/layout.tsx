import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Post a service",
  description: "Publish a service so clients can find you.",
};

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
