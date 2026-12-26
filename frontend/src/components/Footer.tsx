import Link from "next/link";
import BrandMark from "@/components/site/BrandMark";

const GROUPS = [
  { title: "Marketplace", links: [["Find work", "/jobs"], ["Post a job", "/jobs/new"], ["Find talent", "/listings"], ["Offer a service", "/listings/new"]] },
  { title: "Escrow", links: [["How it works", "/escrow"], ["My agreements", "/agreements"], ["Try to steal it", "/steal"], ["On-chain proof", "/judge"]] },
  { title: "Account", links: [["Wallet", "/wallet"], ["Bytes", "/bytes"], ["Messages", "/messages"], ["Sign in", "/auth?mode=login"], ["Arbiter desk", "/arbiter"]] },
  { title: "Legal", links: [["Privacy Policy", "/privacy"], ["Terms", "/terms"]] },
];

export default function Footer() {
  return (
    <footer className="night on-dark">
      <div className="weave" aria-hidden="true" />
      <div className="mx-auto grid max-w-page gap-10 px-gutter py-12 md:grid-cols-[1.4fr_2fr]">
        <div>
          <p className="flex items-center gap-2.5 font-bold">
            <BrandMark /> Provabyte
          </p>
          <p className="m-0 max-w-xs text-sm text-night-muted">Runs on Stellar testnet. Not audited, and no real money is involved.</p>
        </div>
        <nav aria-label="Footer" className="grid grid-cols-2 gap-8 sm:grid-cols-4">
          {GROUPS.map((group) => (
            <div key={group.title}>
              <h2 className="text-sm">{group.title}</h2>
              <ul className="mt-2 list-none p-0">
                {group.links.map(([label, href]) => (
                  <li key={href}>
                    <Link href={href} className="inline-flex min-h-11 items-center text-sm text-night-muted no-underline hover:text-white hover:underline">
                      {label}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </nav>
      </div>
    </footer>
  );
}
