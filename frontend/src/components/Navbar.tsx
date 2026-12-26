"use client";

import { Menu, X } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Suspense, useEffect, useState } from "react";
import BrandMark from "@/components/site/BrandMark";
import { chat } from "@/lib/chat";
import { useSession } from "@/lib/session";
import { usePolling } from "@/lib/usePolling";

type Item = { label: string; href: string; count?: number; countLabel?: string };

function Badge({ count = 0, label }: { count?: number; label?: string }) {
  if (count === 0) return null;
  return (
    <span className="mono rounded-full bg-white px-2 text-xs font-semibold text-ink">
      {count}
      <span className="sr-only"> {label}</span>
    </span>
  );
}

function Links({ items, path, tall, onPick }: { items: Item[]; path: string; tall?: boolean; onPick?: () => void }) {
  return items.map((item) => {
    const here = path === item.href || path.startsWith(`${item.href}/`);
    return (
      <Link
        key={item.href}
        href={item.href}
        onClick={onPick}
        aria-current={here ? "page" : undefined}
        className={`inline-flex items-center gap-2 font-semibold no-underline transition-colors hover:text-white ${
          tall ? "min-h-13 border-b border-night-line text-lg" : "min-h-11 text-sm"
        } ${here ? "text-white" : "text-night-muted"} ${here && !tall ? "shadow-[inset_0_-2px_0_#fff]" : ""}`}
      >
        {item.label}
        <Badge count={item.count} label={item.countLabel} />
      </Link>
    );
  });
}

// Reading the path has to sit behind Suspense, so only the links wait for it.
function ActiveLinks(props: { items: Item[]; tall?: boolean; onPick?: () => void }) {
  return <Links {...props} path={usePathname()} />;
}

export function Navbar() {
  const [open, setOpen] = useState(false);
  const [unread, setUnread] = useState(0);
  const [clocks, setClocks] = useState(0);
  const [waiting, setWaiting] = useState(0);
  const { ready, user, wallet } = useSession();

  usePolling(
    async () => {
      const n = await chat.notifications();
      setUnread(n.unreadMessages);
      setClocks(n.clocks.length);
      setWaiting(n.waitingProposals);
    },
    15_000,
    user !== null,
  );

  useEffect(() => {
    if (!open) return;
    const close = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    window.addEventListener("keydown", close);
    return () => window.removeEventListener("keydown", close);
  }, [open]);

  const items: Item[] = [
    { label: "Find work", href: "/jobs", count: user ? waiting : 0, countLabel: "applications to read" },
    { label: "Find talent", href: "/listings" },
    ...(user
      ? [
          { label: "Messages", href: "/messages", count: unread, countLabel: "unread" },
          { label: "Agreements", href: "/agreements", count: clocks, countLabel: "clocks ending soon" },
        ]
      : []),
    ...(user?.role === "arbiter" ? [{ label: "Disputes", href: "/arbiter" }] : []),
    { label: "How it works", href: "/escrow" },
    { label: "Try to steal it", href: "/steal" },
    ...(user ? [] : [{ label: "On-chain proof", href: "/judge" }]),
  ];

  return (
    <header className="night on-dark sticky top-0 z-50 border-b border-night-line">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-6 px-5">
        <Link href="/" className="inline-flex min-h-11 items-center gap-2.5 font-bold no-underline">
          <BrandMark /> Provabyte
        </Link>

        <nav aria-label="Main" className="hidden items-center gap-7 lg:flex">
          <Suspense fallback={<Links items={items} path="" />}>
            <ActiveLinks items={items} />
          </Suspense>
        </nav>

        <div className={`flex items-center gap-2 ${ready ? "" : "invisible"}`}>
          {user ? (
            <Link href="/wallet" className="btn ghost text-sm" aria-label={`Wallet of ${user.displayName}`}>
              Wallet
              {wallet && <span className="mono font-medium text-night-muted">{Number(wallet.balances.usdc).toFixed(2)}</span>}
            </Link>
          ) : (
            <>
              <Link href="/auth?mode=login" className="hidden min-h-11 items-center px-3 text-sm font-semibold no-underline hover:underline sm:inline-flex">
                Sign in
              </Link>
              <Link href="/auth" className="btn text-sm">
                Get started
              </Link>
            </>
          )}
          <button
            type="button"
            onClick={() => setOpen((v) => !v)}
            aria-label={open ? "Close menu" : "Open menu"}
            aria-expanded={open}
            aria-controls="site-menu"
            className="w-11.5 border-night-line px-0 lg:hidden"
          >
            {open ? <X size={20} aria-hidden /> : <Menu size={20} aria-hidden />}
          </button>
        </div>
      </div>

      <nav
        id="site-menu"
        aria-label="Menu"
        hidden={!open}
        className={`${open ? "grid" : ""} max-h-[calc(100dvh-4rem)] overflow-y-auto border-t border-night-line px-5 pb-6 pt-2 lg:hidden`}
      >
        <Suspense>
          <ActiveLinks items={items} tall onPick={() => setOpen(false)} />
          {!user && <ActiveLinks items={[{ label: "Sign in", href: "/auth?mode=login" }]} tall onPick={() => setOpen(false)} />}
        </Suspense>
      </nav>
    </header>
  );
}
