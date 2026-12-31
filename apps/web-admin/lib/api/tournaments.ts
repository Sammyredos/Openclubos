import { getAuthToken, handleAuthFailure } from './auth';
import { getTournamentScores } from './scores';

const API_BASE = process.env.NEXT_PUBLIC_API_URL || '/api';

export interface TournamentSponsor {
  id: string;
  name: string;
  logoUrl?: string;
  tier: 'TITLE' | 'GOLD' | 'PARTNER';
  tagline?: string;
  isActive?: boolean;
  lockedByPlatform?: boolean;
}

export interface TvSponsorSettings {
  showHeaderBadge?: boolean;
  showFooterTicker?: boolean;
  rotationSeconds?: number;
}

export interface Tournament {
  id: string;
  name: string;
  startDate: string;
  endDate?: string;
  status: 'DRAFT' | 'REGISTRATION_OPEN' | 'ONGOING' | 'COMPLETED' | 'CANCELLED';
  entryFee?: number;
  currency?: string | null;
  requiresPayment?: boolean;
  minHandicap?: number;
  maxHandicap?: number;
  playerTypes: string[];
  maxPlayers?: number;
  maxPlayersPerGroup?: number;
  registrationOpenAt?: string;
  registrationCloseAt?: string;
  paymentDeadline?: string;
  clubId: string;
  courseId: string;
  club?: { id: string; name: string; logo?: string | null; email?: string | null } | null;
  course?: { id: string; name: string; coverImage?: string | null } | null;
  enableWaitlist?: boolean;
  enableCut?: boolean;
  cutAfterRound?: number;
  scoringType?: string;
  visibility?: string;
  createdAt?: string;
  _count?: { registrations: number };
  lockedGroupingsDays?: number[];
  bannerUrl?: string | null;
  videoUrl?: string | null;
  description?: string | null;
  autoGrouping?: boolean;
  startType?: 'TEE_TIMES' | 'SHOTGUN';
  teeStartTime?: string | null;
  teeIntervalMinutes?: number;
  sponsors?: TournamentSponsor[] | null;
  tvSponsorSettings?: TvSponsorSettings | null;
}

export type UpdateTournamentPayload = {
  name?: string;
  startDate?: string;
  endDate?: string | null;
  status?: Tournament['status'];
  description?: string | null;
  bannerUrl?: string | null;
  videoUrl?: string | null;
  venue?: string | null;
  location?: string | null;
  registrationOpenAt?: string | null;
  registrationCloseAt?: string | null;
  format?: 'STROKE_PLAY' | 'MATCH_PLAY' | 'STABLEFORD' | 'SCRAMBLE' | 'BEST_BALL';
  scoringType?: 'GROSS' | 'NET' | 'BOTH';
  holes?: number;
  divisions?: string[];
  allowRegisteredPlayers?: boolean;
  allowGuests?: boolean;
  allowExternalPlayers?: boolean;
  genderRestriction?: 'MALE_ONLY' | 'FEMALE_ONLY' | 'MIXED';
  hasHandicapRestriction?: boolean;
  minHandicap?: number | null;
  maxHandicap?: number | null;
  maxPlayers?: number | null;
  maxPlayersPerGroup?: number;
  enableWaitlist?: boolean | null;
  enableCut?: boolean;
  cutAfterRound?: number | null;
  cutLine?: number | null;
  divisionCutLines?: Record<string, number> | null;
  divisionTeeMap?: Record<string, string> | null;
  strictProOnly?: boolean;
  requiresPayment?: boolean;
  entryFee?: number | null;
  currency?: string | null;
  paymentDeadline?: string | null;
  isRefundable?: boolean | null;
  autoGrouping?: boolean;
  startType?: 'TEE_TIMES' | 'SHOTGUN';
  teeStartTime?: string | null;
  teeIntervalMinutes?: number;
  enableLiveScoring?: boolean;
  requireMarkerVerification?: boolean;
  enableHoleScoring?: boolean;
  publishImmediately?: boolean;
  visibility?: 'PUBLIC' | 'PRIVATE' | 'INVITE_ONLY';
  clubId?: string;
  courseId?: string;
  lockedGroupingsDays?: number[];
  sponsors?: TournamentSponsor[] | null;
  tvSponsorSettings?: TvSponsorSettings | null;
};

type QueryValue = string | number | boolean | null | undefined;
type QueryRecord = Record<string, QueryValue>;

function toSearchParams(query?: QueryRecord) {
  const sp = new URLSearchParams();
  if (!query) return sp;
  for (const [k, v] of Object.entries(query)) {
    if (v === undefined || v === null) continue;
    sp.set(k, String(v));
  }
  return sp;
}

async function authedFetch(path: string, init: RequestInit) {
  return fetch(`${API_BASE}${path}`, { ...init, credentials: 'include', cache: 'no-store' });
}

export async function createTournament(data: Record<string, unknown>) {
  const res = await authedFetch(`/tournaments`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(data),
  });

  if (!res.ok) {
    await handleAuthFailure(res);
    const error = await res.json();
    throw new Error(error.message || 'Failed to create tournament');
  }
  return res.json();
}

export async function getTournaments(query?: QueryRecord) {
  const searchParams = toSearchParams(query);
  // Add cache buster
  searchParams.set('_t', Date.now().toString());
  const qs = searchParams.toString();
  const res = await authedFetch(`/tournaments${qs ? `?${qs}` : ''}`, {
    method: 'GET',
  });

  if (!res.ok) {
    await handleAuthFailure(res);
    const error = await res.json().catch(() => null);
    throw new Error(error?.message || 'Failed to fetch tournaments');
  }
  return res.json();
}

export async function getTournament(id: string) {
  const res = await authedFetch(`/tournaments/${id}`, { method: 'GET' });
  if (!res.ok) {
    await handleAuthFailure(res);
    const error = await res.json().catch(() => null);
    throw new Error(error?.message || 'Failed to fetch tournament');
  }
  return res.json();
}

export async function checkTournamentName(name: string, clubId?: string, excludeId?: string): Promise<{ isUnique: boolean }> {
  if (!name || !name.trim()) return { isUnique: false };
  const params = new URLSearchParams();
  params.append('name', name.trim());
  if (excludeId) params.append('excludeId', excludeId);
  if (clubId) params.append('clubId', clubId);

  const res = await authedFetch(`/tournaments/check-name?${params.toString()}`, { method: 'GET' });
  if (!res.ok) {
    await handleAuthFailure(res);
    return { isUnique: true }; // Assume unique if check fails to prevent blocking
  }
  return res.json();
}

export async function updateTournament(id: string, payload: UpdateTournamentPayload) {
  const res = await authedFetch(`/tournaments/${id}`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  if (!res.ok) {
    await handleAuthFailure(res);
    const error = await res.json().catch(() => null);
    throw new Error(error?.message || 'Failed to update tournament');
  }
  return res.json();
}

export async function cancelTournament(id: string) {
  return updateTournament(id, { status: 'CANCELLED' });
}

export async function deleteTournament(id: string) {
  const res = await authedFetch(`/tournaments/${id}`, { method: 'DELETE' });
  if (!res.ok) {
    await handleAuthFailure(res);
    const error = await res.json().catch(() => null);
    throw new Error(error?.message || 'Failed to delete tournament');
  }
  // DELETE may return 204 No Content — safely parse JSON only if body is present
  const text = await res.text();
  return text ? JSON.parse(text) : null;
}

export async function restoreTournament(id: string) {
  const res = await authedFetch(`/tournaments/${id}/restore`, { method: 'POST' });
  if (!res.ok) {
    await handleAuthFailure(res);
    const error = await res.json().catch(() => null);
    throw new Error(error?.message || 'Failed to restore tournament');
  }
  const text = await res.text();
  return text ? JSON.parse(text) : null;
}

export async function permanentlyDeleteTournament(id: string) {
  const res = await authedFetch(`/tournaments/${id}/permanent`, { method: 'DELETE' });
  if (!res.ok) {
    await handleAuthFailure(res);
    const error = await res.json().catch(() => null);
    throw new Error(error?.message || 'Failed to permanently delete tournament');
  }
  const text = await res.text();
  return text ? JSON.parse(text) : null;
}

export interface DivisionCutRule {
  division: string;
  gender: 'MALE' | 'FEMALE' | 'ALL';
  cutLine: number;
}

export async function applyCut(
  id: string,
  payload?: { cuts?: DivisionCutRule[] }
) {
  const res = await authedFetch(`/tournaments/${id}/apply-cut`, {
    method: 'POST',
    ...(payload
      ? {
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      }
      : {}),
  });
  if (!res.ok) {
    await handleAuthFailure(res);
    const error = await res.json().catch(() => null);
    throw new Error(error?.message || 'Failed to apply cut');
  }
  return res.json();
}

// ==========================================
// TOURNEY GROUPINGS (TEE TIMES) LOGIC
// ==========================================

export interface GroupingPlayer {
  id: string;
  paymentStatus?: 'UNPAID' | 'PAID' | 'REFUNDED';
  user?: {
    id: string;
    email: string;
    firstName: string | null;
    lastName: string | null;
    handicap: number | null;
    profilePhoto?: string | null;
    division?: string | null;
    gender?: string | null;
    dob?: string | null;
  } | null;
}

export interface GroupingItem {
  id: string;
  name: string;
  day?: number;
  startTime: string | null;
  markerCode?: string | null;
  markerUserId?: string | null;
  markerName?: string | null;
  markerPhone?: string | null;
  markerStatus?: 'UNASSIGNED' | 'ASSIGNED' | 'ACTIVE' | 'ATTESTED' | string;
  markerLastActiveAt?: string | null;
  markerAttestedAt?: string | null;
  holesScoredCount?: number;
  currentHole?: number;
  registrations: GroupingPlayer[];
}

export interface GroupingData {
  groups: GroupingItem[];
  unassigned: GroupingPlayer[];
  rule?: string;
}

export async function getGroupings(tournamentId: string, day: number = 1): Promise<GroupingData> {
  const res = await authedFetch(`/tournaments/${tournamentId}/groupings?day=${day}`, {
    method: 'GET',
  }).catch(() => null);

  if (res && res.ok) {
    return res.json();
  }

  return { groups: [], unassigned: [] };
}

export async function generateGroupings(
  tournamentId: string,
  day: number = 1,
  rule: 'RANDOM' | 'LEADERBOARD_REVERSE_GROSS' | 'LEADERBOARD_REVERSE_NET' | 'LEADERBOARD_DIRECT_GROSS' | 'LEADERBOARD_DIRECT_NET' | 'CATEGORY_RANDOM' | 'MANUAL_EMPTY' = 'RANDOM',
  teeStartTime?: string,
  maxPlayersPerGroup?: number,
  teeIntervalMinutes?: number,
): Promise<GroupingData> {
  const res = await authedFetch(`/tournaments/${tournamentId}/groupings/generate?day=${day}`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      rule,
      ...(teeStartTime && teeStartTime.trim() ? { teeStartTime: teeStartTime.trim() } : {}),
      ...(maxPlayersPerGroup && maxPlayersPerGroup >= 1 && maxPlayersPerGroup <= 5 ? { maxPlayersPerGroup } : {}),
      ...(teeIntervalMinutes && teeIntervalMinutes >= 1 && teeIntervalMinutes <= 60 ? { teeIntervalMinutes } : {}),
    }),
  }).catch(() => null);

  if (res && res.ok) {
    return res.json();
  }

  if (res) {
    const errData = await res.json().catch(() => null);
    if (errData?.message) {
      throw new Error(Array.isArray(errData.message) ? errData.message.join(', ') : errData.message);
    }
  }

  return { groups: [], unassigned: [] };
}

export async function movePlayerInGroupings(
  tournamentId: string,
  registrationId: string,
  targetGroupId: string | null,
  day: number = 1
): Promise<GroupingData> {
  const res = await authedFetch(`/tournaments/${tournamentId}/groupings/move`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ registrationId, targetGroupId, day }),
  }).catch(() => null);

  if (res && res.ok) {
    return res.json();
  }

  throw new Error("Failed to move player in groupings.");
}

export async function updateGroupingTime(
  tournamentId: string,
  groupId: string,
  payload: { name?: string; startTime?: string },
  day: number = 1
): Promise<GroupingData> {
  const res = await authedFetch(`/tournaments/${tournamentId}/groupings/${groupId}`, {
    method: 'PATCH',
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ ...payload, day }),
  }).catch(() => null);

  if (res && res.ok) {
    return res.json();
  }

  throw new Error("Failed to update grouping time.");
}

export async function clearGroupings(tournamentId: string, day: number = 1): Promise<GroupingData> {
  const res = await authedFetch(`/tournaments/${tournamentId}/groupings?day=${day}`, {
    method: 'DELETE',
  }).catch(() => null);

  if (res && res.ok) {
    return res.json();
  }

  throw new Error("Failed to clear groupings.");
}

export async function publishGroupingsEmail(tournamentId: string, day: number, data: GroupingData): Promise<{ success: boolean; message: string }> {
  const res = await authedFetch(`/tournaments/${tournamentId}/groupings/email`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ day, groups: data.groups }),
  });

  if (!res.ok) {
    const errorData = await res.json().catch(() => ({}));
    throw new Error(errorData.message || 'Failed to publish groupings via email');
  }

  return res.json();
}

export async function publishGroupingsWhatsApp(tournamentId: string, day: number, data: GroupingData): Promise<{ success: boolean; sentCount?: number; message: string }> {
  const res = await authedFetch(`/tournaments/${tournamentId}/groupings/whatsapp`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ day, groups: data.groups }),
  });

  if (!res.ok) {
    const errorData = await res.json().catch(() => ({}));
    throw new Error(errorData.message || 'Failed to publish groupings via WhatsApp');
  }

  return res.json();
}

// ==========================================
// OFFICIAL FLIGHT MARKER MODE API
// ==========================================

export interface MarkerCandidate {
  id: string;
  firstName: string | null;
  lastName: string | null;
  fullName: string;
  email: string;
  phone: string | null;
  role: string;
  roleLabel: string;
  profilePhoto: string | null;
  handicap: number | null;
}

export interface MarkerAssignmentSummary {
  groupId: string;
  flightName: string;
  day: number;
  startTime: string | null;
  markerCode: string | null;
  markerStatus: string;
  playerCount: number;
  holesScoredCount: number;
  tournamentId: string;
  tournamentName: string;
  tournamentStatus: string;
  courseName: string;
}

export interface MarkerSessionPlayer {
  registrationId: string;
  userId: string;
  fullName: string;
  firstName: string;
  lastName: string;
  handicap: number;
  division: string;
  profilePhoto: string | null;
}

export interface MarkerSessionHole {
  id: string;
  holeNumber: number;
  par: number;
  strokeIndex: number;
  yardage: number;
}

export interface MarkerSessionScore {
  id: string;
  userId: string;
  holeId: string;
  holeNumber: number;
  strokes: number;
  putts: number | null;
  points: number | null;
  fairway: string | null;
  penaltyStrokes: number | null;
  holeStatus: string | null;
  status: string;
}

export interface MarkerSessionPayload {
  group: {
    id: string;
    name: string;
    day: number;
    startTime: string | null;
    markerCode: string | null;
    markerName: string;
    markerPhone: string;
    markerStatus: string;
    markerLastActiveAt: string | null;
    markerAttestedAt: string | null;
    markerSignature: string | null;
    markerPlayerVerifications: Record<string, boolean>;
  };
  tournament: {
    id: string;
    name: string;
    format: string;
    scoringType: string;
    status: string;
    courseName: string;
    teeName: string;
    coursePar: number;
  };
  holes: MarkerSessionHole[];
  players: MarkerSessionPlayer[];
  scores: MarkerSessionScore[];
}

export async function getMarkerCandidates(
  tournamentId: string,
  search?: string,
): Promise<MarkerCandidate[]> {
  const sp = new URLSearchParams();
  if (search && search.trim()) sp.set('search', search.trim());
  const qs = sp.toString();
  const res = await authedFetch(
    `/tournaments/${tournamentId}/markers/candidates${qs ? `?${qs}` : ''}`,
    { method: 'GET' },
  );
  if (!res.ok) return [];
  return res.json();
}

export async function generateGroupMarkerCode(
  tournamentId: string,
  groupId: string,
  regenerate: boolean = false,
): Promise<{ groupId: string; markerCode: string; markerStatus: string }> {
  const res = await authedFetch(`/tournaments/${tournamentId}/groupings/${groupId}/marker/code`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ regenerate }),
  });
  if (!res.ok) {
    const err = await res.json().catch(() => null);
    throw new Error(err?.message || 'Failed to generate marker code');
  }
  return res.json();
}

export async function assignRegisteredMarker(
  tournamentId: string,
  groupId: string,
  markerUserId: string,
): Promise<{
  groupId: string;
  markerCode: string;
  markerUserId: string;
  markerName: string;
  markerPhone: string | null;
  markerStatus: string;
}> {
  const res = await authedFetch(`/tournaments/${tournamentId}/groupings/${groupId}/marker/assign`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ markerUserId }),
  });
  if (!res.ok) {
    const err = await res.json().catch(() => null);
    throw new Error(err?.message || 'Failed to assign marker');
  }
  return res.json();
}

export async function revokeGroupMarker(
  tournamentId: string,
  groupId: string,
  mode: 'all' | 'code-only' = 'all',
): Promise<{ groupId: string; markerCode: string | null; markerStatus: string }> {
  const res = await authedFetch(`/tournaments/${tournamentId}/groupings/${groupId}/marker?mode=${mode}`, {
    method: 'DELETE',
  });
  if (!res.ok) {
    const err = await res.json().catch(() => null);
    throw new Error(err?.message || 'Failed to revoke marker');
  }
  return res.json();
}

export interface MarkerDirectoryItem {
  id: string;
  firstName: string | null;
  lastName: string | null;
  fullName: string;
  email: string;
  phone: string | null;
  role: string;
  roleLabel: string;
  availability: 'Available' | 'On Course' | string;
  flightsMarked: number;
  attestedFlights: number;
  attestationRate: number;
  profilePhoto: string | null;
}

export async function autoGenerateMissingMarkerCodes(
  tournamentId: string,
  day: number = 1,
): Promise<GroupingData & { generatedCount: number }> {
  const res = await authedFetch(`/tournaments/${tournamentId}/markers/auto-generate-codes`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ day }),
  });
  if (!res.ok) {
    const err = await res.json().catch(() => null);
    throw new Error(err?.message || 'Failed to auto-generate marker codes');
  }
  return res.json();
}

export async function getMarkerDirectory(
  search?: string,
  clubId?: string,
): Promise<MarkerDirectoryItem[]> {
  const sp = new URLSearchParams();
  if (search && search.trim()) sp.set('search', search.trim());
  if (clubId) sp.set('clubId', clubId);
  const qs = sp.toString();
  const res = await authedFetch(`/tournaments/markers/directory${qs ? `?${qs}` : ''}`, {
    method: 'GET',
  });
  if (!res.ok) return [];
  return res.json();
}

export async function addClubMarker(payload: {
  userId?: string;
  firstName?: string;
  lastName?: string;
  email?: string;
  phone?: string;
  clubId?: string;
}): Promise<{ id: string }> {
  const res = await authedFetch(`/tournaments/markers/directory`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  if (!res.ok) {
    const err = await res.json().catch(() => null);
    throw new Error(err?.message || 'Failed to add club marker');
  }
  return res.json();
}

export async function removeClubMarker(userId: string): Promise<{ id: string; removed: boolean }> {
  const res = await authedFetch(`/tournaments/markers/directory/${userId}`, {
    method: 'DELETE',
  });
  if (!res.ok) {
    const err = await res.json().catch(() => null);
    throw new Error(err?.message || 'Failed to remove club marker');
  }
  return res.json();
}

export async function getMyMarkerAssignments(token?: string | null): Promise<MarkerAssignmentSummary[]> {
  const auth = token || getAuthToken();
  if (!auth) return [];
  const res = await fetch(`${API_BASE}/tournaments/markers/my-assignments`, {
    headers: { Authorization: `Bearer ${auth}` },
    cache: 'no-store',
  }).catch(() => null);
  if (!res || !res.ok) return [];
  return res.json();
}

export async function joinMarkerFlight(
  payload: { code: string; markerName?: string; markerPhone?: string },
  token?: string | null,
): Promise<MarkerSessionPayload> {
  const auth = token || getAuthToken();
  const res = await fetch(`${API_BASE}/tournaments/markers/join`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      ...(auth ? { Authorization: `Bearer ${auth}` } : {}),
    },
    body: JSON.stringify(payload),
  });
  if (!res.ok) {
    const err = await res.json().catch(() => null);
    throw new Error(err?.message || 'Could not join flight. Check your marker code.');
  }
  return res.json();
}

export async function getMarkerSession(code: string, token?: string | null): Promise<MarkerSessionPayload> {
  const auth = token || getAuthToken();
  const res = await fetch(`${API_BASE}/tournaments/markers/session/${encodeURIComponent(code)}`, {
    headers: auth ? { Authorization: `Bearer ${auth}` } : undefined,
    cache: 'no-store',
  });
  if (!res.ok) {
    const err = await res.json().catch(() => null);
    throw new Error(err?.message || 'Failed to load flight marker session');
  }
  return res.json();
}

export async function submitMarkerHoleScore(
  code: string,
  payload: {
    userId: string;
    holeId: string;
    strokes: number;
    putts?: number | null;
    fairway?: string | null;
    penaltyStrokes?: number | null;
    holeStatus?: string | null;
  },
  token?: string | null,
): Promise<MarkerSessionScore> {
  const auth = token || getAuthToken();
  const res = await fetch(`${API_BASE}/tournaments/markers/session/${encodeURIComponent(code)}/score`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      ...(auth ? { Authorization: `Bearer ${auth}` } : {}),
    },
    body: JSON.stringify(payload),
  });
  if (!res.ok) {
    const err = await res.json().catch(() => null);
    throw new Error(err?.message || 'Failed to save hole score');
  }
  return res.json();
}

export async function attestMarkerFlight(
  code: string,
  payload: {
    markerName?: string;
    signature: string;
    playerVerifications: Record<string, boolean>;
    certified: boolean;
  },
  token?: string | null,
): Promise<MarkerSessionPayload> {
  const auth = token || getAuthToken();
  const res = await fetch(`${API_BASE}/tournaments/markers/session/${encodeURIComponent(code)}/attest`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      ...(auth ? { Authorization: `Bearer ${auth}` } : {}),
    },
    body: JSON.stringify(payload),
  });
  if (!res.ok) {
    const err = await res.json().catch(() => null);
    throw new Error(err?.message || 'Failed to attest flight scores');
  }
  return res.json();
}

