function resolvePlayGolfApiBase(): string {
  const configured = (process.env.NEXT_PUBLIC_API_URL || "").trim().replace(/\/+$/, "");
  if (typeof window === "undefined") return configured || "/api";
  const isCap =
    process.env.NEXT_PUBLIC_CAPACITOR_APP === "true" ||
    Boolean(
      (window as unknown as { Capacitor?: { isNativePlatform?: () => boolean } })
        .Capacitor?.isNativePlatform?.(),
    );
  if (isCap) return configured || "http://10.0.2.2:3001/api";
  const host = window.location.hostname;
  const isLocal = host === "localhost" || host === "127.0.0.1";
  if (configured && /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?(\/|$)/i.test(configured) && !isLocal) {
    return "/api";
  }
  return configured || "/api";
}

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
  rankLabel?: string;
  isFinished?: boolean;
  holeScores: Record<string, HoleScoreEntry>;
  joinedAt: string;
  isWithdrawn?: boolean;
  status?: "ACTIVE" | "DISQUALIFIED" | "FORFEITED" | "WITHDRAWN";
  penaltyStrokes?: number;
  penaltyReason?: string | null;
  disqualifiedReason?: string | null;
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

export interface FriendPlayingNowItem {
  id: string;
  sessionId?: string;
  name: string;
  initials: string;
  avatar?: string;
  hcp?: number;
  isPro?: boolean;
  score: string;
  toPar?: string;
  courseName: string;
  tournamentLabel?: string;
  mode: "mini" | "casual";
  holesMode?: PlayGolfHolesMode;
  holesCompleted: number;
  totalStrokes: number;
  holes?: Array<{ hole: number; par: number; yards: number; strokes: number | null }>;
  miniTournamentId?: string;
  joinCode?: string;
  casualRoundId?: string;
  isCompleted?: boolean;
  roundCompleted?: boolean;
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
  hostId?: string;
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
  const res = await fetch(`${resolvePlayGolfApiBase()}${path}`, {
    ...options,
    headers,
    credentials: "include",
    cache: "no-store",
  });
  const data = await res.json().catch(() => null);
  if (!res.ok) {
    const error = new Error(data?.message || `Request failed (${res.status})`);
    if (data?.code === "SCHEDULE_CONFLICT") {
      (error as any).conflict = data;
    }
    throw error;
  }
  return data as T;
}

// Shared stale-while-revalidate store across HubScreen, PlayGolfScreen & MyRoundsScreen
// so switching screens or creating/cancelling events updates in 0ms with zero flash.
export interface CachedPlayGolfSessions {
  rounds: any[];
  minis: any[];
  fetchedAt: number;
}
let cachedSessions: CachedPlayGolfSessions | null = null;
let inflightSessionsPromise: Promise<{ rounds: any[]; minis: any[] }> | null = null;
const sessionListeners = new Set<(snapshot: CachedPlayGolfSessions) => void>();
const cachedMiniDetails = new Map<string, MiniTournamentDetail>();
const cachedCasualDetails = new Map<string, CasualRoundDetail>();

function notifySessionListeners() {
  if (!cachedSessions) return;
  const snapshot: CachedPlayGolfSessions = {
    rounds: [...cachedSessions.rounds],
    minis: [...cachedSessions.minis],
    fetchedAt: cachedSessions.fetchedAt,
  };
  sessionListeners.forEach((fn) => {
    try {
      fn(snapshot);
    } catch {
      // ignore subscriber errors
    }
  });
}

export function subscribePlayGolfSessions(
  listener: (snapshot: CachedPlayGolfSessions) => void,
): () => void {
  sessionListeners.add(listener);
  return () => {
    sessionListeners.delete(listener);
  };
}

export function getCachedPlayGolfSessions(): CachedPlayGolfSessions | null {
  return cachedSessions;
}

export function getCachedMiniDetail(id: string): MiniTournamentDetail | null {
  return cachedMiniDetails.get(id) || null;
}

export function setCachedMiniDetail(mini: MiniTournamentDetail): void {
  if (mini?.id) {
    cachedMiniDetails.set(mini.id, mini);
  }
}

export function getCachedCasualDetail(id: string): CasualRoundDetail | null {
  return cachedCasualDetails.get(id) || null;
}

export function setCachedCasualDetail(round: CasualRoundDetail): void {
  if (round?.id) {
    cachedCasualDetails.set(round.id, round);
  }
}

export function upsertCachedMiniTournament(mini: any): void {
  if (!mini?.id) return;
  if (mini.standings && mini.course?.holes) {
    cachedMiniDetails.set(mini.id, mini as MiniTournamentDetail);
  }
  const summary = {
    id: mini.id,
    joinCode: mini.joinCode,
    name: mini.name,
    holesMode: mini.holesMode,
    format: mini.format,
    maxPlayers: mini.maxPlayers,
    status: mini.status,
    scheduledAt: mini.scheduledAt ?? null,
    isHost: Boolean(mini.isHost),
    myTotalStrokes: mini.myEntry?.gross ?? mini.myTotalStrokes ?? 0,
    myHolesCompleted: mini.myEntry?.thru ?? mini.myHolesCompleted ?? 0,
    participantsCount: mini.participantsCount ?? mini.standings?.length ?? 1,
    course: mini.course,
    completedAt: mini.completedAt ?? null,
    createdAt: mini.createdAt || new Date().toISOString(),
  };
  const prev = cachedSessions || { rounds: [], minis: [], fetchedAt: Date.now() };
  const idx = prev.minis.findIndex((m) => m.id === summary.id);
  const nextMinis =
    idx >= 0
      ? prev.minis.map((m, i) => (i === idx ? { ...m, ...summary } : m))
      : [summary, ...prev.minis];
  cachedSessions = { rounds: prev.rounds, minis: nextMinis, fetchedAt: Date.now() };
  notifySessionListeners();
}

export function removeCachedMiniTournament(id: string): void {
  cachedMiniDetails.delete(id);
  if (!cachedSessions) return;
  cachedSessions = {
    ...cachedSessions,
    minis: cachedSessions.minis.filter((m) => m.id !== id),
    fetchedAt: Date.now(),
  };
  notifySessionListeners();
}

export function upsertCachedCasualRound(round: any): void {
  if (!round?.id) return;
  if (round.course?.holes) {
    cachedCasualDetails.set(round.id, round as CasualRoundDetail);
  }
  const prev = cachedSessions || { rounds: [], minis: [], fetchedAt: Date.now() };
  const idx = prev.rounds.findIndex((r) => r.id === round.id);
  const nextRounds =
    idx >= 0
      ? prev.rounds.map((r, i) => (i === idx ? { ...r, ...round } : r))
      : [round, ...prev.rounds];
  cachedSessions = { rounds: nextRounds, minis: prev.minis, fetchedAt: Date.now() };
  notifySessionListeners();
}

export function removeCachedCasualRound(id: string): void {
  cachedCasualDetails.delete(id);
  if (!cachedSessions) return;
  cachedSessions = {
    ...cachedSessions,
    rounds: cachedSessions.rounds.filter((r) => r.id !== id),
    fetchedAt: Date.now(),
  };
  notifySessionListeners();
}

export function invalidatePlayGolfSessionsCache(): void {
  cachedSessions = null;
}

export async function fetchMyPlayGolfSessionsShared(
  token?: string | null,
  options?: { force?: boolean; allowCookieAuth?: boolean },
): Promise<{ rounds: any[]; minis: any[] }> {
  if (!token && !options?.allowCookieAuth) {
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
      notifySessionListeners();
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

  officiateMiniParticipant: (
    miniId: string,
    participantUserId: string,
    payload: {
      action: "ADD_PENALTY" | "CLEAR_PENALTY" | "DISQUALIFY" | "FORFEIT" | "REINSTATE";
      strokes?: number;
      reason?: string;
    },
    token?: string | null,
  ) =>
    playGolfFetch<MiniTournamentDetail>(
      `/play-golf/mini-tournaments/${miniId}/participants/${participantUserId}/officiate`,
      { method: "PATCH", body: JSON.stringify(payload) },
      token,
    ),

  leaveMiniTournament: (id: string, token?: string | null) =>
    playGolfFetch<{ left: boolean }>(
      `/play-golf/mini-tournaments/${id}/leave`,
      { method: "DELETE" },
      token,
    ),

  listFriendsPlayingNow: (() => {
    let inflight: Promise<FriendPlayingNowItem[]> | null = null;
    return (token?: string | null) => {
      if (inflight) return inflight;
      inflight = playGolfFetch<FriendPlayingNowItem[]>("/play-golf/friends-playing", {}, token).finally(() => {
        inflight = null;
      });
      return inflight;
    };
  })(),

  getFriendSessionLive: (sessionId: string, targetUserId?: string, token?: string | null) => {
    const qs = targetUserId ? `?userId=${encodeURIComponent(targetUserId)}` : "";
    return playGolfFetch<FriendPlayingNowItem>(
      `/play-golf/friends-playing/${encodeURIComponent(sessionId)}${qs}`,
      {},
      token,
    );
  },
};

// ── Play Golf Offline Hole Score Queue (localStorage-backed auto-sync) ──
const OFFLINE_QUEUE_KEY = "openclub_play_golf_offline_scores_v1";

export interface QueuedPlayGolfScore {
  mode: "casual" | "mini";
  sessionId: string;
  holeNumber: number;
  entry: HoleScoreEntry;
  queuedAt: number;
}

function readOfflineQueue(): QueuedPlayGolfScore[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(OFFLINE_QUEUE_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function writeOfflineQueue(items: QueuedPlayGolfScore[]): void {
  if (typeof window === "undefined") return;
  try {
    if (items.length === 0) {
      window.localStorage.removeItem(OFFLINE_QUEUE_KEY);
    } else {
      window.localStorage.setItem(OFFLINE_QUEUE_KEY, JSON.stringify(items));
    }
  } catch {
    // ignore storage quota errors
  }
}

export function queuePlayGolfOfflineScore(item: Omit<QueuedPlayGolfScore, "queuedAt">): number {
  const existing = readOfflineQueue();
  const filtered = existing.filter(
    (q) =>
      !(
        q.mode === item.mode &&
        q.sessionId === item.sessionId &&
        q.holeNumber === item.holeNumber
      ),
  );
  filtered.push({ ...item, queuedAt: Date.now() });
  writeOfflineQueue(filtered);
  return filtered.length;
}

export function getPendingPlayGolfOfflineCount(): number {
  return readOfflineQueue().length;
}

export async function flushPlayGolfOfflineScores(token?: string | null): Promise<number> {
  const queue = readOfflineQueue();
  if (queue.length === 0) return 0;
  if (typeof navigator !== "undefined" && !navigator.onLine) return 0;

  const remaining: QueuedPlayGolfScore[] = [];
  let synced = 0;

  for (const item of queue) {
    try {
      if (item.mode === "mini") {
        const updated = await playGolfApi.updateMiniTournamentScore(
          item.sessionId,
          { holeNumber: item.holeNumber, ...item.entry },
          token,
        );
        setCachedMiniDetail(updated);
        upsertCachedMiniTournament(updated);
      } else {
        const updated = await playGolfApi.updateCasualRoundScore(
          item.sessionId,
          { holeNumber: item.holeNumber, ...item.entry },
          token,
        );
        setCachedCasualDetail(updated);
        upsertCachedCasualRound(updated);
      }
      synced += 1;
    } catch {
      remaining.push(item);
    }
  }

  writeOfflineQueue(remaining);
  return synced;
}
