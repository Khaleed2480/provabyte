const API_BASE = process.env.NEXT_PUBLIC_API_URL ?? "";

export type ListingStatus = "active" | "paused";

export interface FreelancerSummary {
  id: string;
  displayName: string;
  avatarUrl: string | null;
  headline: string;
}

export interface ServiceListing {
  id: string;
  freelancerId: string;
  freelancer: FreelancerSummary;
  title: string;
  category: string;
  description: string;
  startingPriceUsdc: number;
  deliveryDays: number;
  sampleLinks: string[];
  status: ListingStatus;
  createdAt: string;
}

export interface FreelancerProfile {
  id: string;
  displayName: string;
  avatarUrl: string | null;
  headline: string;
  bio: string;
  skills: string[];
  portfolioLinks: string[];
  listings: ServiceListing[];
}

export interface ListingQuery {
  q?: string;
  category?: string;
  maxPrice?: string;
  maxDays?: string;
  sort?: "newest" | "price_asc" | "price_desc" | "fastest";
}

async function apiFetch<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(`${API_BASE}${path}`, {
    ...init,
    credentials: "include",
    headers: {
      "Content-Type": "application/json",
      ...(init?.headers ?? {}),
    },
  });

  if (!res.ok) {
    const body = await res.json().catch(() => ({}));
    throw new Error(body.message || `Request failed (${res.status})`);
  }

  return res.json();
}

export async function fetchListings(
  query: ListingQuery
): Promise<{ listings: ServiceListing[] }> {
  const params = new URLSearchParams();
  if (query.q?.trim()) params.set("q", query.q.trim());
  if (query.category && query.category !== "All") {
    params.set("category", query.category);
  }
  if (query.maxPrice) params.set("maxPrice", query.maxPrice);
  if (query.maxDays) params.set("maxDays", query.maxDays);
  if (query.sort) params.set("sort", query.sort);

  const qs = params.toString();
  return apiFetch(`/api/listings${qs ? `?${qs}` : ""}`);
}

export async function fetchMyListings(): Promise<{
  listings: ServiceListing[];
}> {
  return apiFetch("/api/listings/mine");
}

export async function fetchListingById(
  id: string
): Promise<{ listing: ServiceListing }> {
  return apiFetch(`/api/listings/${encodeURIComponent(id)}`);
}

export async function createListing(payload: {
  title: string;
  category: string;
  description: string;
  startingPriceUsdc: number;
  deliveryDays: number;
  sampleLinks: string[];
}): Promise<{ listing: ServiceListing }> {
  return apiFetch("/api/listings", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export async function updateListing(
  id: string,
  payload: Partial<{
    title: string;
    category: string;
    description: string;
    startingPriceUsdc: number;
    deliveryDays: number;
    sampleLinks: string[];
    status: ListingStatus;
  }>
): Promise<{ listing: ServiceListing }> {
  return apiFetch(`/api/listings/${encodeURIComponent(id)}`, {
    method: "PATCH",
    body: JSON.stringify(payload),
  });
}

export async function deleteListing(id: string): Promise<void> {
  await apiFetch(`/api/listings/${encodeURIComponent(id)}`, {
    method: "DELETE",
  });
}

export async function fetchFreelancerProfile(
  id: string
): Promise<{ profile: FreelancerProfile }> {
  return apiFetch(`/api/freelancers/${encodeURIComponent(id)}`);
}

export async function updateMyProfile(payload: {
  displayName?: string;
  avatarUrl?: string | null;
  headline: string;
  bio: string;
  skills: string[];
  portfolioLinks: string[];
}): Promise<{ profile: FreelancerProfile }> {
  return apiFetch("/api/freelancers/me", {
    method: "PATCH",
    body: JSON.stringify(payload),
  });
}

export async function startConversationFromListing(
  listingId: string
): Promise<{ conversationId: string }> {
  return apiFetch("/api/conversations", {
    method: "POST",
    body: JSON.stringify({ listingId }),
  });
}