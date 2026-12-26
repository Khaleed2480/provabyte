import type { Metadata, Viewport } from "next";
import BackupWarning from "@/components/BackupWarning";
import Footer from "@/components/Footer";
import { StampInk } from "@/components/print/Stamp";
import { Navbar } from "@/components/Navbar";
import "./globals.css";

const host = process.env.VERCEL_PROJECT_PRODUCTION_URL;
const description =
  "Hire or get hired, agree milestones in chat, and lock the money in a Stellar contract. If someone goes silent, a clock decides.";

export const metadata: Metadata = {
  metadataBase: new URL(host ? `https://${host}` : "http://localhost:3000"),
  title: { default: "Provabyte | Escrow you cannot be ghosted on", template: "%s | Provabyte" },
  description,
  openGraph: { siteName: "Provabyte", type: "website", description },
  twitter: { card: "summary_large_image" },
};

export const viewport: Viewport = { themeColor: "#0d0d0c" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>
        <a href="#content" className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-3 focus:z-60 focus:bg-card focus:px-4 focus:py-2 focus:font-semibold">
          Skip to content
        </a>
        <StampInk />
        <Navbar />
        <div id="content" tabIndex={-1} className="flex-1 outline-none">
          {children}
        </div>
        <Footer />
        <BackupWarning />
      </body>
    </html>
  );
}
