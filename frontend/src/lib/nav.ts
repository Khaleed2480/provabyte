// Where to go after signing in. Only paths on this site are allowed.
export function safeNext(value: string | null): string {
  return value && /^\/(?![/\\])/.test(value) && !value.startsWith("/auth") ? value : "/wallet";
}

export const signInHref = (from: string) => `/auth?next=${encodeURIComponent(from)}`;
