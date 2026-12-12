import { getAuthToken, handleAuthFailure } from "./auth";

const API_BASE = process.env.NEXT_PUBLIC_API_URL || "/api";

export type SpotlightAdStatus = "DRAFT" | "ACTIVE" | "PAUSED" | "ENDED";

export interface SpotlightAdItem {
  id: string;
  eyebrow: string;
  badgeText: string;
  headline: string;
  subtitle: string;
  ctaLabel: string;
  imageUrl?: string | null;
  customImageUrl?: string | null;
  tournamentId?: string | null;
  tournament?: {
    id: string;
    name: string;
    status: string;
    startDate: string;
    clubName?: string | null;
    courseName?: string | null;
  } | null;
  targetUrl?: string | null;
  targetCountry?: string | null;
  status: SpotlightAdStatus;
  priority: number;
  startsAt?: string | null;
  endsAt?: string | null;
  impressions: number;
  clicks: number;
  ctr: number;
  createdAt: string;
  updatedAt: string;
}

export interface SpotlightAdSummary {
  total: number;
  activeCount: number;
  totalImpressions: number;
  totalClicks: number;
  avgCtr: number;
}

export interface UpsertSpotlightAdPayload {
  eyebrow?: string;
  badgeText?: string;
  headline: string;
  subtitle: string;
  ctaLabel?: string;
  imageUrl?: string | null;
  tournamentId?: string | null;
  targetUrl?: string | null;
  targetCountry?: string | null;
  status?: SpotlightAdStatus;
  priority?: number;
  startsAt?: string | null;
  endsAt?: string | null;
}

function authHeaders(): HeadersInit {
  const token = getAuthToken();
  return {
    "Content-Type": "application/json",
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
  };
}

let cachedActiveAds: { items: SpotlightAdItem[]; country: string; at: number } | null = null;

export function getCachedActiveSpotlightAds(country = ""): SpotlightAdItem[] | null {
  const key = String(country || "").trim().toUpperCase();
  if (cachedActiveAds && cachedActiveAds.country === key) {
    return cachedActiveAds.items;
  }
  return null;
}

export async function listActiveSpotlightAds(country?: string, force = false): Promise<SpotlightAdItem[]> {
  const key = String(country || "").trim().toUpperCase();
  if (!force && cachedActiveAds && cachedActiveAds.country === key && Date.now() - cachedActiveAds.at < 60_000) {
    return cachedActiveAds.items;
  }
  const qs = key ? `?country=${encodeURIComponent(key)}` : "";
  const res = await fetch(`${API_BASE}/spotlight-ads/active${qs}`, {
    method: "GET",
    cache: "no-store",
  });
  if (!res.ok) return cachedActiveAds?.items || [];
  const data = (await res.json().catch(() => [])) as SpotlightAdItem[];
  const items = Array.isArray(data) ? data : [];
  cachedActiveAds = { items, country: key, at: Date.now() };
  return items;
}

export function recordSpotlightImpression(id: string): void {
  if (!id) return;
  void fetch(`${API_BASE}/spotlight-ads/${encodeURIComponent(id)}/impression`, {
    method: "POST",
    keepalive: true,
  }).catch(() => {});
}

export function recordSpotlightClick(id: string): void {
  if (!id) return;
  void fetch(`${API_BASE}/spotlight-ads/${encodeURIComponent(id)}/click`, {
    method: "POST",
    keepalive: true,
  }).catch(() => {});
}

export async function listAdminSpotlightAds(params?: {
  status?: string;
  search?: string;
  signal?: AbortSignal;
}): Promise<{ items: SpotlightAdItem[]; summary: SpotlightAdSummary }> {
  const qs = new URLSearchParams();
  if (params?.status && params.status !== "ALL") qs.set("status", params.status);
  if (params?.search?.trim()) qs.set("search", params.search.trim());
  const query = qs.toString() ? `?${qs.toString()}` : "";

  const res = await fetch(`${API_BASE}/spotlight-ads${query}`, {
    method: "GET",
    headers: authHeaders(),
    cache: "no-store",
    signal: params?.signal,
  });
  if (res.status === 401) {
    handleAuthFailure(res);
    throw new Error("Unauthorized");
  }
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err?.message || "Failed to load Spotlight Ads");
  }
  return res.json();
}

export async function createSpotlightAd(payload: UpsertSpotlightAdPayload): Promise<SpotlightAdItem> {
  const res = await fetch(`${API_BASE}/spotlight-ads`, {
    method: "POST",
    headers: authHeaders(),
    body: JSON.stringify(payload),
  });
  if (res.status === 401) {
    handleAuthFailure(res);
    throw new Error("Unauthorized");
  }
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err?.message || "Failed to create Spotlight Ad");
  }
  cachedActiveAds = null;
  return res.json();
}

export async function updateSpotlightAd(
  id: string,
  payload: Partial<UpsertSpotlightAdPayload>,
): Promise<SpotlightAdItem> {
  const res = await fetch(`${API_BASE}/spotlight-ads/${encodeURIComponent(id)}`, {
    method: "PATCH",
    headers: authHeaders(),
    body: JSON.stringify(payload),
  });
  if (res.status === 401) {
    handleAuthFailure(res);
    throw new Error("Unauthorized");
  }
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err?.message || "Failed to update Spotlight Ad");
  }
  cachedActiveAds = null;
  return res.json();
}

export async function deleteSpotlightAd(id: string): Promise<void> {
  const res = await fetch(`${API_BASE}/spotlight-ads/${encodeURIComponent(id)}`, {
    method: "DELETE",
    headers: authHeaders(),
  });
  if (res.status === 401) {
    handleAuthFailure(res);
    throw new Error("Unauthorized");
  }
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err?.message || "Failed to delete Spotlight Ad");
  }
  cachedActiveAds = null;
}
