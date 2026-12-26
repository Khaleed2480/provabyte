"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";
import type { UserProfile } from "@/lib/auth";
import { signInHref } from "@/lib/nav";
import { refreshSession, useSession } from "@/lib/session";

type Props = { title: string; children: (user: UserProfile) => ReactNode };

export default function SignInGate({ title, children }: Props) {
  const path = usePathname();
  const { ready, user, error } = useSession();
  if (user) return children(user);
  if (!ready) return <div className="skeleton min-h-80" role="status" aria-label="Loading" />;
  return (
    <div className="empty">
      <h1 className="page-title">{title}</h1>
      <p>{error ?? "Sign in to continue. It takes a minute, and there is nothing to install."}</p>
      {error ? (
        <button type="button" onClick={() => void refreshSession()}>Try again</button>
      ) : (
        <Link href={signInHref(path)} className="btn">Sign in or create an account</Link>
      )}
    </div>
  );
}
