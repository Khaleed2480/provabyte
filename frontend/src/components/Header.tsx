"use client";

import Link from "next/link";
import ConnectWallet from "@/components/ConnectWallet";

type Props = { address: string | null; onConnected: (address: string) => void };

export default function Header({ address, onConnected }: Props) {
  return (
    <header className="topbar">
      <Link href="/" className="brand">
        <span className="brand-mark" aria-hidden="true" />
        Provabyte
      </Link>
      <nav className="nav">
        <Link href="/agreements">My agreements</Link>
        <Link href="/agreements/new">New agreement</Link>
      </nav>
      <ConnectWallet address={address} onConnected={onConnected} />
    </header>
  );
}