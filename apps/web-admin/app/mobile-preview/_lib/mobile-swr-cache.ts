/**
 * Shared SWR + in-flight promise deduplication cache for high-traffic
 * mobile-preview endpoints (tournament leaderboards & WHS handicap profiles).
 * Prevents duplicate concurrent requests on React Strict Mode mounts and rapid tab switches.
 */

interface CacheEntry<T> {
  data: T;
  fetchedAt: number;
}

const leaderboardCache = new Map<string, CacheEntry<any>>();
const leaderboardInflight = new Map<string, Promise<any>>();

const handicapCache = new Map<string, CacheEntry<any>>();
const handicapInflight = new Map<string, Promise<any>>();

const memberProfileCache = new Map<string, CacheEntry<any>>();
const memberProfileInflight = new Map<string, Promise<any>>();

const LEADERBOARD_TTL_MS = 15_000;
const HANDICAP_TTL_MS = 60_000;
const MEMBER_PROFILE_TTL_MS = 60_000;

export function getCachedTournamentLeaderboard(tournamentId: string): any | null {
  const hit = leaderboardCache.get(tournamentId);
  return hit ? hit.data : null;
}

export async function fetchTournamentLeaderboardCached(
  tournamentId: string,
  backendBase: string,
  options?: { force?: boolean },
): Promise<any | null> {
  if (!tournamentId) return null;
  const hit = leaderboardCache.get(tournamentId);
  if (!options?.force && hit && Date.now() - hit.fetchedAt < LEADERBOARD_TTL_MS) {
    return hit.data;
  }
  const existing = leaderboardInflight.get(tournamentId);
  if (existing) return existing;

  const promise = fetch(
    `${backendBase}/scores/tournament/${encodeURIComponent(tournamentId)}/leaderboard-data`,
    { credentials: "include" },
  )
    .then(async (res) => {
      if (!res.ok) return null;
      const data = await res.json().catch(() => null);
      if (data) {
        if (leaderboardCache.size > 50) leaderboardCache.clear();
        leaderboardCache.set(tournamentId, { data, fetchedAt: Date.now() });
      }
      return data;
    })
    .catch(() => null)
    .finally(() => {
      leaderboardInflight.delete(tournamentId);
    });

  leaderboardInflight.set(tournamentId, promise);
  return promise;
}

export function getCachedHandicapProfile(userId: string): any | null {
  const hit = handicapCache.get(userId);
  return hit ? hit.data : null;
}

export function setCachedHandicapProfile(userId: string, data: any): void {
  if (!userId || !data) return;
  if (handicapCache.size > 100) handicapCache.clear();
  handicapCache.set(userId, { data, fetchedAt: Date.now() });
}

export function getCachedMemberProfile(userId: string): any | null {
  const hit = memberProfileCache.get(userId);
  return hit ? hit.data : null;
}

export async function fetchMemberProfileCached(
  userId: string,
  backendBase: string,
  token?: string | null,
  options?: { force?: boolean },
): Promise<any | null> {
  if (!userId) return null;
  const hit = memberProfileCache.get(userId);
  if (!options?.force && hit && Date.now() - hit.fetchedAt < MEMBER_PROFILE_TTL_MS) {
    return hit.data;
  }
  const existing = memberProfileInflight.get(userId);
  if (existing) return existing;

  const headers: Record<string, string> = {};
  if (token) headers.Authorization = `Bearer ${token}`;

  const promise = fetch(`${backendBase}/members/profile/${encodeURIComponent(userId)}`, {
    credentials: "include",
    headers,
    cache: "no-store",
  })
    .then(async (res) => {
      if (!res.ok) return null;
      const data = await res.json().catch(() => null);
      if (data) {
        if (memberProfileCache.size > 100) memberProfileCache.clear();
        memberProfileCache.set(userId, { data, fetchedAt: Date.now() });
      }
      return data;
    })
    .catch(() => null)
    .finally(() => {
      memberProfileInflight.delete(userId);
    });

  memberProfileInflight.set(userId, promise);
  return promise;
}

export async function fetchHandicapProfileCached(
  userId: string,
  backendBase: string,
  token?: string | null,
  options?: { force?: boolean },
): Promise<any | null> {
  const key = userId || "me";
  const hit = handicapCache.get(key);
  if (!options?.force && hit && Date.now() - hit.fetchedAt < HANDICAP_TTL_MS) {
    return hit.data;
  }
  const existing = handicapInflight.get(key);
  if (existing) return existing;

  const headers: Record<string, string> = {};
  if (token) headers.Authorization = `Bearer ${token}`;
  const url = userId
    ? `${backendBase}/scores/handicap/profile/${encodeURIComponent(userId)}`
    : `${backendBase}/scores/handicap/me`;

  const promise = fetch(url, { credentials: "include", headers })
    .then(async (res) => {
      if (!res.ok) return null;
      const data = await res.json().catch(() => null);
      if (data) {
        if (handicapCache.size > 100) handicapCache.clear();
        handicapCache.set(key, { data, fetchedAt: Date.now() });
      }
      return data;
    })
    .catch(() => null)
    .finally(() => {
      handicapInflight.delete(key);
    });

  handicapInflight.set(key, promise);
  return promise;
}
