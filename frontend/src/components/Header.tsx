"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import ConnectWallet from "@/components/ConnectWallet";

type Props = { address: string | null; onConnected: (address: string) => void };

const TABS = [
  ["My agreements", "/agreements"],
  ["New agreement", "/agreements/new"],
];

// Sits under the site navigation and shows which wallet will sign.
export default function Header({ address, onConnected }: Props) {
  const path = usePathname();
  return (
    <div className="subnav">
      <nav aria-label="Agreements">
        {TABS.map(([label, href]) => (
          <Link key={href} href={href} aria-current={path === href ? "page" : undefined}>
            {label}
          </Link>
        ))}
      </nav>
      <ConnectWallet address={address} onConnected={onConnected} />
    </div>
  );
}
