import { getAuthToken, handleAuthFailure } from "./auth";

const API_BASE = process.env.NEXT_PUBLIC_API_URL || "/api";

export type SpotlightAdStatus = "DRAFT" | "ACTIVE" | "PAUSED" | "ENDED";

export type SpotlightAdTheme =
  | "WARM_PAPER"
  | "CLUBHOUSE_FOREST"
  | "REGAL_NAVY"
  | "HERITAGE_GOLD"
  | "INVITATIONAL_BURGUNDY";

export interface SpotlightAdThemeSpec {
  id: SpotlightAdTheme;
  label: string;
  tierHint: string;
  swatchBg: string;
  swatchAccent: string;
  cardBg: string;
  cardBorder: string;
  eyebrowText: string;
  pillBg: string;
  pillText: string;
  headlineText: string;
  subtitleText: string;
  buttonBg: string;
  buttonHover: string;
  buttonText: string;
  tileBg: string;
  tileBorder: string;
  logoFrameBg: string;
}

export const SPOTLIGHT_AD_THEMES: Record<SpotlightAdTheme, SpotlightAdThemeSpec> = {
  WARM_PAPER: {
    id: "WARM_PAPER",
    label: "Warm Paper",
    tierHint: "Standard",
    swatchBg: "#fffdf7",
    swatchAccent: "#0f3d2e",
    cardBg: "bg-[#fffdf7]",
    cardBorder: "border-[#0f3d2e]/10",
    eyebrowText: "text-[#0f3d2e]",
    pillBg: "bg-[#0f3d2e]",
    pillText: "text-white",
    headlineText: "text-[#0f3d2e]",
    subtitleText: "text-[#F97316]",
    buttonBg: "bg-[#0f3d2e]",
    buttonHover: "hover:bg-[#1f6b4f]",
    buttonText: "text-white",
    tileBg: "bg-[#E8F5ED]",
    tileBorder: "border-[#C6F0DB]",
    logoFrameBg: "bg-white",
  },
  CLUBHOUSE_FOREST: {
    id: "CLUBHOUSE_FOREST",
    label: "Clubhouse Forest",
    tierHint: "Pro Tour",
    swatchBg: "#0f3d2e",
    swatchAccent: "#c9f26b",
    cardBg: "bg-[#0f3d2e]",
    cardBorder: "border-[#1f6b4f]/50",
    eyebrowText: "text-white/80",
    pillBg: "bg-[#c9f26b]",
    pillText: "text-[#0f3d2e]",
    headlineText: "text-[#fffdf7]",
    subtitleText: "text-[#c9f26b]",
    buttonBg: "bg-[#c9f26b]",
    buttonHover: "hover:brightness-95",
    buttonText: "text-[#0f3d2e]",
    tileBg: "bg-white/10",
    tileBorder: "border-white/15",
    logoFrameBg: "bg-white",
  },
  REGAL_NAVY: {
    id: "REGAL_NAVY",
    label: "Regal Championship",
    tierHint: "Major",
    swatchBg: "#132247",
    swatchAccent: "#E5C158",
    cardBg: "bg-[#132247]",
    cardBorder: "border-[#23396D]",
    eyebrowText: "text-white/80",
    pillBg: "bg-[#E5C158]",
    pillText: "text-[#132247]",
    headlineText: "text-[#F9F6F0]",
    subtitleText: "text-[#E5C158]",
    buttonBg: "bg-[#E5C158]",
    buttonHover: "hover:bg-[#ECCE74]",
    buttonText: "text-[#132247]",
    tileBg: "bg-white/10",
    tileBorder: "border-white/15",
    logoFrameBg: "bg-white",
  },
  HERITAGE_GOLD: {
    id: "HERITAGE_GOLD",
    label: "Heritage Gold",
    tierHint: "Sponsor",
    swatchBg: "#FBF6E8",
    swatchAccent: "#B45309",
    cardBg: "bg-[#FBF6E8]",
    cardBorder: "border-[#E5C158]/45",
    eyebrowText: "text-[#132247]",
    pillBg: "bg-[#132247]",
    pillText: "text-[#E5C158]",
    headlineText: "text-[#132247]",
    subtitleText: "text-[#B45309]",
    buttonBg: "bg-[#132247]",
    buttonHover: "hover:bg-[#1E3365]",
    buttonText: "text-[#E5C158]",
    tileBg: "bg-[#F3E7C4]/80",
    tileBorder: "border-[#E5C158]/50",
    logoFrameBg: "bg-white",
  },
  INVITATIONAL_BURGUNDY: {
    id: "INVITATIONAL_BURGUNDY",
    label: "Invitational Wine",
    tierHint: "VIP",
    swatchBg: "#3B1320",
    swatchAccent: "#E5C158",
    cardBg: "bg-[#3B1320]",
    cardBorder: "border-[#5D2235]",
    eyebrowText: "text-white/80",
    pillBg: "bg-[#E5C158]",
    pillText: "text-[#3B1320]",
    headlineText: "text-[#FFFDF7]",
    subtitleText: "text-[#E5C158]",
    buttonBg: "bg-[#E5C158]",
    buttonHover: "hover:bg-[#ECCE74]",
    buttonText: "text-[#3B1320]",
    tileBg: "bg-white/10",
    tileBorder: "border-white/15",
    logoFrameBg: "bg-white",
  },
};

export const SPOTLIGHT_AD_THEME_LIST: SpotlightAdThemeSpec[] = [
  SPOTLIGHT_AD_THEMES.WARM_PAPER,
  SPOTLIGHT_AD_THEMES.CLUBHOUSE_FOREST,
  SPOTLIGHT_AD_THEMES.REGAL_NAVY,
  SPOTLIGHT_AD_THEMES.HERITAGE_GOLD,
  SPOTLIGHT_AD_THEMES.INVITATIONAL_BURGUNDY,
];

export function getSpotlightTheme(raw?: string | null): SpotlightAdThemeSpec {
  const key = String(raw || "WARM_PAPER").toUpperCase() as SpotlightAdTheme;
  return SPOTLIGHT_AD_THEMES[key] || SPOTLIGHT_AD_THEMES.WARM_PAPER;
}

export interface SpotlightAdItem {
  id: string;
  eyebrow: string;
  badgeText: string;
  headline: string;
  subtitle: string;
  ctaLabel: string;
  theme?: SpotlightAdTheme;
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
  theme?: SpotlightAdTheme;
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
const inflightActiveAds = new Map<string, Promise<SpotlightAdItem[]>>();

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
  if (!force) {
    const existing = inflightActiveAds.get(key);
    if (existing) return existing;
  }
  const qs = key ? `?country=${encodeURIComponent(key)}` : "";
  const req = fetch(`${API_BASE}/spotlight-ads/active${qs}`, {
    method: "GET",
    cache: "no-store",
  })
    .then(async (res) => {
      if (!res.ok) return cachedActiveAds?.items || [];
      const data = (await res.json().catch(() => [])) as SpotlightAdItem[];
      const items = Array.isArray(data) ? data : [];
      cachedActiveAds = { items, country: key, at: Date.now() };
      return items;
    })
    .catch(() => cachedActiveAds?.items || [])
    .finally(() => {
      inflightActiveAds.delete(key);
    });
  inflightActiveAds.set(key, req);
  return req;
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

export interface SpotlightSponsorshipTier {
  key: "BRONZE" | "SILVER" | "GOLD";
  name: string;
  durationDays: number;
  price: number;
  priority: number;
  badge: string;
  description: string;
}

export async function getSpotlightTiers(): Promise<SpotlightSponsorshipTier[]> {
  const res = await fetch(`${API_BASE}/spotlight-ads/tiers`, {
    method: "GET",
    cache: "no-store",
  });
  if (!res.ok) return [];
  return res.json();
}

export async function listMySpotlightAds(params?: {
  status?: string;
  search?: string;
}): Promise<SpotlightAdItem[]> {
  const qs = new URLSearchParams();
  if (params?.status && params.status !== "ALL") qs.set("status", params.status);
  if (params?.search?.trim()) qs.set("search", params.search.trim());
  const query = qs.toString() ? `?${qs.toString()}` : "";
  const res = await fetch(`${API_BASE}/spotlight-ads/my${query}`, {
    method: "GET",
    headers: authHeaders(),
    credentials: "include",
    cache: "no-store",
  });
  if (res.status === 401) {
    handleAuthFailure(res);
    throw new Error("Unauthorized");
  }
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err?.message || "Failed to load your Spotlight campaigns");
  }
  return res.json();
}

export async function initializeOrganizerSpotlight(payload: {
  tournamentId: string;
  tier: "BRONZE" | "SILVER" | "GOLD";
  headline?: string;
  subtitle?: string;
  theme?: SpotlightAdTheme;
}) {
  const res = await fetch(`${API_BASE}/spotlight-ads/sponsor/initialize`, {
    method: "POST",
    headers: authHeaders(),
    credentials: "include",
    body: JSON.stringify(payload),
  });
  if (res.status === 401) {
    handleAuthFailure(res);
    throw new Error("Unauthorized");
  }
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err?.message || "Failed to initialize Spotlight sponsorship");
  }
  return res.json() as Promise<{
    ad: SpotlightAdItem;
    paymentReference: string;
    paystackAuthorizationUrl: string | null;
    mode: "PAYSTACK" | "SANDBOX";
    amount: number;
    tier: SpotlightSponsorshipTier;
    currency: string;
  }>;
}

export async function verifyOrganizerSpotlight(paymentReference: string) {
  const res = await fetch(`${API_BASE}/spotlight-ads/sponsor/verify`, {
    method: "POST",
    headers: authHeaders(),
    credentials: "include",
    body: JSON.stringify({ paymentReference }),
  });
  if (res.status === 401) {
    handleAuthFailure(res);
    throw new Error("Unauthorized");
  }
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err?.message || "Could not verify Spotlight payment");
  }
  cachedActiveAds = null;
  return res.json() as Promise<{ alreadyPaid: boolean; ad: SpotlightAdItem }>;
}

export async function toggleOrganizerSpotlightStatus(
  id: string,
  status: "ACTIVE" | "PAUSED",
): Promise<SpotlightAdItem> {
  const res = await fetch(`${API_BASE}/spotlight-ads/my/${encodeURIComponent(id)}/status`, {
    method: "PATCH",
    headers: authHeaders(),
    credentials: "include",
    body: JSON.stringify({ status }),
  });
  if (res.status === 401) {
    handleAuthFailure(res);
    throw new Error("Unauthorized");
  }
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err?.message || "Failed to update Spotlight status");
  }
  cachedActiveAds = null;
  return res.json();
}
