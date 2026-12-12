const API_BASE = process.env.NEXT_PUBLIC_API_URL || "/api";

export type PlayGolfHolesMode = "FULL_18" | "FRONT_9" | "BACK_9";
export type MiniTournamentFormat = "STROKE_PLAY" | "STABLEFORD";

export interface PlayGolfCourseItem {
  id: string;
  name: string;
  location: string;
  address?: string | null;
  city?: string | null;
  state?: string | null;
  country?: string | null;
  par: number;
  holesCount: number;
  courseRating?: number | null;
  slopeRating?: number | null;
  type?: string | null;
  coverImage?: string | null;
  clubLogo?: string | null;
  clubId?: string | null;
  isFeatured?: boolean;
}

export interface PlayGolfHoleSpec {
  holeNumber: number;
  par: number;
  yardage: number;
  handicapIndex: number;
}

export interface HoleScoreEntry {
  strokes: number;
  putts?: number;
  fairway?: "LEFT" | "HIT" | "RIGHT" | null;
  gir?: boolean | null;
}

export interface CasualRoundDetail {
  id: string;
  userId: string;
  courseId: string;
  holesMode: PlayGolfHolesMode;
  status: "IN_PROGRESS" | "COMPLETED" | "CANCELLED";
  totalStrokes: number;
  totalPutts: number;
  holesCompleted: number;
  holeScores?: Record<string, HoleScoreEntry> | null;
  startedAt: string;
  completedAt?: string | null;
  course: PlayGolfCourseItem & { holes: PlayGolfHoleSpec[] };
}

export interface MiniTournamentStanding {
  participantId: string;
  userId: string;
  name: string;
  profilePhoto?: string | null;
  handicap: number;
  isPro: boolean;
  isHost: boolean;
  isCurrentUser: boolean;
  gross: number;
  toPar: number;
  stablefordPoints: number;
  thru: number;
  rank: number;
  holeScores: Record<string, HoleScoreEntry>;
  joinedAt: string;
  isWithdrawn?: boolean;
}

export interface MiniTournamentDetail {
  id: string;
  joinCode: string;
  name: string;
  hostId: string;
  isHost: boolean;
  holesMode: PlayGolfHolesMode;
  format: MiniTournamentFormat;
  maxPlayers: number;
  status: "WAITING" | "IN_PROGRESS" | "COMPLETED" | "CANCELLED";
  scheduledAt?: string | null;
  startedAt?: string | null;
  completedAt?: string | null;
  course: PlayGolfCourseItem & { holes: PlayGolfHoleSpec[] };
  participantsCount: number;
  spotsLeft: number;
  standings: MiniTournamentStanding[];
  myEntry: MiniTournamentStanding | null;
}

export interface MiniTournamentLookup {
  id: string;
  joinCode: string;
  name: string;
  holesMode: PlayGolfHolesMode;
  format: MiniTournamentFormat;
  maxPlayers: number;
  status: string;
  scheduledAt?: string | null;
  participantsCount: number;
  spotsLeft: number;
  isFull: boolean;
  hostName: string;
  hostPhoto?: string | null;
  course: PlayGolfCourseItem & { holes: PlayGolfHoleSpec[] };
}

async function playGolfFetch<T>(
  path: string,
  options: RequestInit = {},
  token?: string | null,
): Promise<T> {
  const headers: Record<string, string> = {
    "Content-Type": "application/json",
    ...(options.headers as Record<string, string> | undefined),
  };
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }
  const res = await fetch(`${API_BASE}${path}`, {
    ...options,
    headers,
    credentials: "include",
    cache: "no-store",
  });
  const data = await res.json().catch(() => null);
  if (!res.ok) {
    throw new Error(data?.message || `Request failed (${res.status})`);
  }
  return data as T;
}

// Shared stale-while-revalidate caches across PlayGolfScreen & MyRoundsScreen
// so switching between screens renders immediately (0ms) with zero duplicate fetches.
interface CachedPlayGolfSessions {
  rounds: any[];
  minis: any[];
  fetchedAt: number;
}
let cachedSessions: CachedPlayGolfSessions | null = null;
let inflightSessionsPromise: Promise<{ rounds: any[]; minis: any[] }> | null = null;

export function getCachedPlayGolfSessions(): CachedPlayGolfSessions | null {
  return cachedSessions;
}

export function invalidatePlayGolfSessionsCache(): void {
  cachedSessions = null;
}

export async function fetchMyPlayGolfSessionsShared(
  token?: string | null,
  options?: { force?: boolean },
): Promise<{ rounds: any[]; minis: any[] }> {
  if (!token) {
    cachedSessions = null;
    return { rounds: [], minis: [] };
  }
  const now = Date.now();
  if (!options?.force && cachedSessions && now - cachedSessions.fetchedAt < 5000) {
    return { rounds: cachedSessions.rounds, minis: cachedSessions.minis };
  }
  if (!options?.force && inflightSessionsPromise) {
    return inflightSessionsPromise;
  }
  inflightSessionsPromise = Promise.all([
    playGolfApi.listMyCasualRounds(token).catch(() => []),
    playGolfApi.listMyMiniTournaments(token).catch(() => []),
  ])
    .then(([roundsRes, minisRes]) => {
      const rounds = Array.isArray(roundsRes) ? roundsRes : [];
      const minis = Array.isArray(minisRes) ? minisRes : [];
      cachedSessions = { rounds, minis, fetchedAt: Date.now() };
      return { rounds, minis };
    })
    .finally(() => {
      inflightSessionsPromise = null;
    });
  return inflightSessionsPromise;
}

export const playGolfApi = {
  listCourses: (search?: string) => {
    const qs = search?.trim() ? `?search=${encodeURIComponent(search.trim())}` : "";
    return playGolfFetch<PlayGolfCourseItem[]>(`/play-golf/courses${qs}`);
  },

  listMyCasualRounds: (token?: string | null) =>
    playGolfFetch<any[]>(`/play-golf/rounds/my`, {}, token),

  getCasualRound: (roundId: string, token?: string | null) =>
    playGolfFetch<CasualRoundDetail>(`/play-golf/rounds/${roundId}`, {}, token),

  startCasualRound: (
    payload: { courseId: string; holesMode: PlayGolfHolesMode },
    token?: string | null,
  ) =>
    playGolfFetch<CasualRoundDetail>(
      `/play-golf/rounds`,
      { method: "POST", body: JSON.stringify(payload) },
      token,
    ),

  updateCasualRoundScore: (
    roundId: string,
    payload: {
      holeNumber: number;
      strokes: number;
      putts?: number;
      fairway?: "LEFT" | "HIT" | "RIGHT" | null;
      gir?: boolean | null;
    },
    token?: string | null,
  ) =>
    playGolfFetch<CasualRoundDetail>(
      `/play-golf/rounds/${roundId}/score`,
      { method: "PATCH", body: JSON.stringify(payload) },
      token,
    ),

  completeCasualRound: (roundId: string, token?: string | null) =>
    playGolfFetch<CasualRoundDetail>(
      `/play-golf/rounds/${roundId}/complete`,
      { method: "PATCH" },
      token,
    ),

  abandonCasualRound: (roundId: string, token?: string | null) =>
    playGolfFetch<{ id: string; status: string }>(
      `/play-golf/rounds/${roundId}/abandon`,
      { method: "PATCH" },
      token,
    ),

  listMyMiniTournaments: (token?: string | null) =>
    playGolfFetch<any[]>(`/play-golf/mini-tournaments/my`, {}, token),

  createMiniTournament: (
    payload: {
      name: string;
      courseId: string;
      holesMode: PlayGolfHolesMode;
      format: MiniTournamentFormat;
      maxPlayers: number;
      scheduledAt?: string | null;
    },
    token?: string | null,
  ) =>
    playGolfFetch<MiniTournamentDetail>(
      `/play-golf/mini-tournaments`,
      { method: "POST", body: JSON.stringify(payload) },
      token,
    ),

  updateMiniTournament: (
    id: string,
    payload: {
      name?: string;
      courseId?: string;
      holesMode?: PlayGolfHolesMode;
      format?: MiniTournamentFormat;
      maxPlayers?: number;
      scheduledAt?: string | null;
    },
    token?: string | null,
  ) =>
    playGolfFetch<MiniTournamentDetail>(
      `/play-golf/mini-tournaments/${id}`,
      { method: "PATCH", body: JSON.stringify(payload) },
      token,
    ),

  cancelOrLeaveMiniTournament: (id: string, token?: string | null) =>
    playGolfFetch<{ action: "cancelled" | "left" | "withdrawn"; tournamentId: string }>(
      `/play-golf/mini-tournaments/${id}/cancel`,
      { method: "PATCH" },
      token,
    ),

  lookupMiniTournament: (code: string, token?: string | null) =>
    playGolfFetch<MiniTournamentLookup>(
      `/play-golf/mini-tournaments/lookup/${encodeURIComponent(code.trim())}`,
      {},
      token,
    ),

  joinMiniTournament: (
    joinCode: string,
    token?: string | null,
    options?: { forfeitCurrent?: boolean },
  ) =>
    playGolfFetch<MiniTournamentDetail>(
      `/play-golf/mini-tournaments/join`,
      {
        method: "POST",
        body: JSON.stringify({
          joinCode,
          ...(options?.forfeitCurrent ? { forfeitCurrent: true } : {}),
        }),
      },
      token,
    ),

  getMiniTournament: (id: string, token?: string | null) =>
    playGolfFetch<MiniTournamentDetail>(`/play-golf/mini-tournaments/${id}`, {}, token),

  startMiniTournament: (
    id: string,
    token?: string | null,
    options?: { forfeitCurrent?: boolean },
  ) =>
    playGolfFetch<MiniTournamentDetail>(
      `/play-golf/mini-tournaments/${id}/start`,
      {
        method: "PATCH",
        ...(options?.forfeitCurrent
          ? { body: JSON.stringify({ forfeitCurrent: true }) }
          : {}),
      },
      token,
    ),

  updateMiniTournamentScore: (
    id: string,
    payload: {
      holeNumber: number;
      strokes: number;
      putts?: number;
      fairway?: "LEFT" | "HIT" | "RIGHT" | null;
      gir?: boolean | null;
    },
    token?: string | null,
  ) =>
    playGolfFetch<MiniTournamentDetail>(
      `/play-golf/mini-tournaments/${id}/score`,
      { method: "PATCH", body: JSON.stringify(payload) },
      token,
    ),

  completeMiniTournament: (id: string, token?: string | null) =>
    playGolfFetch<MiniTournamentDetail>(
      `/play-golf/mini-tournaments/${id}/complete`,
      { method: "PATCH" },
      token,
    ),

  leaveMiniTournament: (id: string, token?: string | null) =>
    playGolfFetch<{ left: boolean }>(
      `/play-golf/mini-tournaments/${id}/leave`,
      { method: "DELETE" },
      token,
    ),
};
