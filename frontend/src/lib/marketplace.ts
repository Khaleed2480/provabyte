import { http } from "@/lib/http";

export const CATEGORIES = ["Development", "Design", "Motion", "Writing", "Marketing", "AI & Data", "Audio", "Translation", "Support", "Business"];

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
  return http(`/api/listings${qs ? `?${qs}` : ""}`);
}

export async function fetchMyListings(): Promise<{
  listings: ServiceListing[];
}> {
  return http("/api/listings/mine");
}

export async function fetchListingById(
  id: string
): Promise<{ listing: ServiceListing }> {
  return http(`/api/listings/${encodeURIComponent(id)}`);
}

export async function createListing(payload: {
  title: string;
  category: string;
  description: string;
  startingPriceUsdc: number;
  deliveryDays: number;
  sampleLinks: string[];
}): Promise<{ listing: ServiceListing }> {
  return http("/api/listings", "POST", payload);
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
  return http(`/api/listings/${encodeURIComponent(id)}`, "PATCH", payload);
}

export async function deleteListing(id: string): Promise<void> {
  await http(`/api/listings/${encodeURIComponent(id)}`, "DELETE");
}

export async function fetchFreelancerProfile(
  id: string
): Promise<{ profile: FreelancerProfile }> {
  return http(`/api/freelancers/${encodeURIComponent(id)}`);
}

export async function updateMyProfile(payload: {
  displayName?: string;
  avatarUrl?: string | null;
  headline: string;
  bio: string;
  skills: string[];
  portfolioLinks: string[];
}): Promise<{ profile: FreelancerProfile }> {
  return http("/api/freelancers/me", "PATCH", payload);
}

export async function startConversationFromListing(
  listingId: string
): Promise<{ conversationId: string }> {
  return http("/api/conversations", "POST", { listingId });
}
