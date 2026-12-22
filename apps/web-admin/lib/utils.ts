import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";
import { Country } from "country-state-city";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function formatAddress(
  address?: string | null,
  city?: string | null,
  state?: string | null,
  countryCode?: string | null
): string {
  const countryName = countryCode
    ? Country.getCountryByCode(countryCode)?.name || countryCode
    : "";

  const addressParts = address
    ? address.split(/[,.]+/).map((t) => t.trim()).filter(Boolean)
    : [];
  const cityParts = city
    ? city.split(/[,.]+/).map((t) => t.trim()).filter(Boolean)
    : [];
  const stateParts = state
    ? state.split(/[,.]+/).map((t) => t.trim()).filter(Boolean)
    : [];
  const countryParts = countryName
    ? countryName.split(/[,.]+/).map((t) => t.trim()).filter(Boolean)
    : [];

  const uniqueTokens: string[] = [];
  const seen = new Set<string>();

  const addTokens = (parts: string[]) => {
    for (const part of parts) {
      const lower = part.toLowerCase();
      if (!seen.has(lower)) {
        seen.add(lower);
        uniqueTokens.push(part);
      }
    }
  };

  addTokens(addressParts);
  addTokens(cityParts);
  addTokens(stateParts);
  addTokens(countryParts);

  const lowerCityParts = new Set(cityParts.map((c) => c.toLowerCase()));
  const lowerStateParts = new Set(stateParts.map((s) => s.toLowerCase()));
  const lowerCountryParts = new Set(countryParts.map((c) => c.toLowerCase()));

  const streetTokens: string[] = [];
  const matchedCityTokens: string[] = [];
  const matchedStateTokens: string[] = [];
  const matchedCountryTokens: string[] = [];

  for (const token of uniqueTokens) {
    const lower = token.toLowerCase();
    if (lowerCountryParts.has(lower) || lower === countryCode?.toLowerCase()) {
      matchedCountryTokens.push(token);
    } else if (lowerStateParts.has(lower)) {
      matchedStateTokens.push(token);
    } else if (lowerCityParts.has(lower)) {
      matchedCityTokens.push(token);
    } else {
      streetTokens.push(token);
    }
  }

  const orderedParts = [
    ...streetTokens,
    ...matchedCityTokens,
    ...matchedStateTokens,
    ...matchedCountryTokens,
  ];

  return orderedParts.join(", ");
}

export function formatThousandsInput(raw: string): string {
  const digits = raw.replace(/[^\d]/g, "");
  if (!digits) return "";
  const n = Number(digits);
  if (!Number.isFinite(n)) return "";
  return new Intl.NumberFormat("en-US").format(n);
}

export function formatWithCommas(value: number): string {
  return new Intl.NumberFormat("en-US").format(value);
}

export function formatHandicap(
  value: number | string | null | undefined,
  fallback = "—"
): string {
  if (value === null || value === undefined) return fallback;
  const trimmed = String(value).trim();
  if (!trimmed) return fallback;
  const cleaned = trimmed.replace(/\s*HCP$/i, "").trim();
  const num = Number(cleaned);
  if (!Number.isFinite(num)) return trimmed;
  return num.toFixed(1);
}

export function formatRegistrationCode(
  registrationId?: string | null,
  startDate?: string | null
): string {
  const yearShort = startDate
    ? String(new Date(startDate).getFullYear()).slice(-2)
    : String(new Date().getFullYear()).slice(-2);
  const cleanId = String(registrationId || "")
    .replace(/[^a-zA-Z0-9]/g, "")
    .toUpperCase();
  const suffix = (cleanId.slice(-8) || "00000000").padStart(8, "0");
  return `OC-${yearShort}-${suffix}`;
}

export function formatTournamentFormat(format?: string | null): string {
  if (!format || !format.trim()) return "Stroke Play";
  return format
    .trim()
    .replace(/[-_]+/g, " ")
    .replace(/\s+/g, " ")
    .split(" ")
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1).toLowerCase())
    .join(" ");
}

export function formatNumber(
  value: string | number,
  options?: { compact?: boolean }
): string {
  const raw = value.toString().trim();
  const numericValue =
    typeof value === "string"
      ? parseFloat(value.replace(/[^0-9.-]+/g, ""))
      : value;

  if (isNaN(numericValue)) return value.toString();

  const isNaira = raw.includes("₦");
  const absValue = Math.abs(numericValue);
  const sign = numericValue < 0 ? "-" : "";
  const prefix = isNaira ? "₦" : "";

  // Only use abbreviations for values more than 9,999,999 (e.g. 10m+, 1b+)
  // Values <= 9,999,999 display the actual full amount
  if (options?.compact !== false && absValue > 9_999_999) {
    if (absValue >= 1_000_000_000) {
      return `${sign}${prefix}${(absValue / 1_000_000_000).toFixed(1).replace(/\.0$/, "")}b`;
    }
    return `${sign}${prefix}${(absValue / 1_000_000).toFixed(1).replace(/\.0$/, "")}m`;
  }

  // Never include .00 on whole numbers
  const hasFraction = absValue % 1 !== 0;
  const nf = new Intl.NumberFormat(isNaira ? "en-NG" : "en-US", {
    minimumFractionDigits: 0,
    maximumFractionDigits: hasFraction ? 2 : 0,
  });

  const formatted = nf.format(hasFraction ? absValue : Math.round(absValue)).replace(/\.00(?=[a-zA-Z\s]|$)/, "");
  return `${sign}${prefix ? prefix + " " : ""}${formatted}`;
}

export type AdminEvent = { type: string; payload?: unknown; at: number };

export function broadcastAdminEvent(type: string, payload?: unknown) {
  if (typeof window === "undefined") return;
  const msg: AdminEvent = { type, payload, at: Date.now() };
  try {
    const ch = new BroadcastChannel("oc_admin_events");
    ch.postMessage(msg);
    ch.close();
  } catch { }
  try {
    window.localStorage.setItem("__oc_admin_event", JSON.stringify(msg));
    window.localStorage.removeItem("__oc_admin_event");
  } catch { }
}

export function subscribeAdminEvents(handler: (event: AdminEvent) => void) {
  if (typeof window === "undefined") return () => { };
  let bc: BroadcastChannel | null = null;
  function coerceEvent(data: unknown): AdminEvent | null {
    if (!data || typeof data !== "object" || !("type" in data)) return null;
    const t = (data as { type?: unknown }).type;
    if (typeof t !== "string") return null;
    const payload = (data as { payload?: unknown }).payload;
    const atRaw = (data as { at?: unknown }).at;
    const at = typeof atRaw === "number" ? atRaw : Date.now();
    return { type: t, payload, at };
  }
  function onBroadcast(ev: MessageEvent) {
    const evt = coerceEvent(ev.data);
    if (evt) handler(evt);
  }
  try {
    bc = new BroadcastChannel("oc_admin_events");
    bc.addEventListener("message", onBroadcast);
  } catch { }
  function onStorage(ev: StorageEvent) {
    if (ev.key !== "__oc_admin_event" || !ev.newValue) return;
    try {
      const parsed: unknown = JSON.parse(ev.newValue);
      const evt = coerceEvent(parsed);
      if (evt) handler(evt);
    } catch { }
  }
  window.addEventListener("storage", onStorage);
  return () => {
    window.removeEventListener("storage", onStorage);
    if (bc) {
      bc.removeEventListener("message", onBroadcast);
      bc.close();
    }
  };
}

export function getAvatarUrl(user?: {
  profilePhoto?: string | null;
  gender?: string | null;
  email?: string | null;
  id?: string | null;
  name?: string | null;
}): string {
  if (!user) return `https://api.dicebear.com/7.x/initials/svg?seed=guest&backgroundColor=10b981`;

  if (user.profilePhoto) {
    return user.profilePhoto;
  }

  const name = user.name || user.email || user.id || "user";
  const seed = encodeURIComponent(name);

  return `https://api.dicebear.com/7.x/initials/svg?seed=${seed}&backgroundColor=10b981`;
}

export function isProGolfer(
  user?: { isPro?: boolean | null; classification?: string | null; handicap?: number | null } | object | null
): boolean {
  if (!user || typeof user !== "object") return false;
  const u = user as { isPro?: boolean | null; classification?: string | null };
  if (u.isPro === true) return true;
  if (String(u.classification || "").toUpperCase() === "PROFESSIONAL") return true;
  return false;
}

export function formatPlayerName(
  name: string,
  user?: { isPro?: boolean | null; classification?: string | null } | object | null
): string {
  const clean = (name || "").trim();
  if (!clean) return "";
  if (!isProGolfer(user)) return clean;
  if (/^pro\.\s*/i.test(clean)) return clean;
  return `PRO. ${clean}`;
}

export const GOLF_DIVISIONS = [
  "Regular Professional",
  "Senior Professional",
  "Amateur",
  "Seniors",
  "Juniors",
  "Guest",
] as const;

const SENIOR_PRO_DIV_REGEX = /^(senior\s*pro(fessional)?s?|senior\s*pro\s*tour)$/i;
const REGULAR_PRO_DIV_REGEX = /^(regular\s*pro(fessional)?s?|regular\s*pro\s*tour|pro\s*tour|pro(fessional)?s?)$/i;

export function isSeniorProDivision(division?: string | null): boolean {
  return SENIOR_PRO_DIV_REGEX.test(String(division || "").trim());
}

export function isAnyProDivision(division?: string | null): boolean {
  const s = String(division || "").trim();
  return SENIOR_PRO_DIV_REGEX.test(s) || REGULAR_PRO_DIV_REGEX.test(s);
}

export function isProOnlyTournament(divisions?: string[] | string | null): boolean {
  const list = Array.isArray(divisions)
    ? divisions
    : typeof divisions === "string"
      ? divisions.split(/[&,]/).map((s) => s.trim()).filter(Boolean)
      : [];
  const cleaned = list.map((d) => String(d).trim()).filter(Boolean);
  if (cleaned.length === 0) return false;
  return cleaned.every((d) => isAnyProDivision(d));
}

export function isSeniorProOnlyTournament(divisions?: string[] | string | null): boolean {
  const list = Array.isArray(divisions)
    ? divisions
    : typeof divisions === "string"
      ? divisions.split(/[&,]/).map((s) => s.trim()).filter(Boolean)
      : [];
  const cleaned = list.map((d) => String(d).trim()).filter(Boolean);
  if (cleaned.length === 0) return false;
  return cleaned.every((d) => isSeniorProDivision(d));
}

export function isAmateurOnlyTournament(divisions?: string[] | string | null): boolean {
  const list = Array.isArray(divisions)
    ? divisions
    : typeof divisions === "string"
      ? divisions.split(/[&,]/).map((s) => s.trim()).filter(Boolean)
      : [];
  const cleaned = list.map((d) => String(d).trim()).filter(Boolean);
  if (cleaned.length === 0) return false;
  // Exclude generic fallback labels when no divisions were explicitly configured
  if (cleaned.length === 1 && /^(championship|grand final series)$/i.test(cleaned[0])) {
    return false;
  }
  return !cleaned.some((d) => isAnyProDivision(d));
}

export function getPlayerAge(dob?: string | Date | null): number | null {
  if (!dob) return null;
  const birth = new Date(dob);
  if (isNaN(birth.getTime())) return null;
  const today = new Date();
  let age = today.getFullYear() - birth.getFullYear();
  const m = today.getMonth() - birth.getMonth();
  if (m < 0 || (m === 0 && today.getDate() < birth.getDate())) age--;
  return age;
}

export function normalizeTournamentDivisions(divisions?: string[] | null): string[] {
  if (!Array.isArray(divisions) || divisions.length === 0) return [];
  const seen = new Set<string>();
  const result: string[] = [];
  for (const raw of divisions) {
    const val = String(raw || "").trim();
    if (!val) continue;
    let normalized = val;
    if (SENIOR_PRO_DIV_REGEX.test(val)) {
      normalized = "Senior Professional";
    } else if (REGULAR_PRO_DIV_REGEX.test(val)) {
      normalized = "Regular Professional";
    } else if (/^(amateurs?|category\s*\d+(\s*\/\s*\d+)?|open)$/i.test(val)) {
      normalized = "Amateur";
    } else if (/^(seniors?|veterans?)$/i.test(val)) {
      normalized = "Seniors";
    } else if (/^juniors?$/i.test(val)) {
      normalized = "Juniors";
    } else if (/^guests?$/i.test(val)) {
      normalized = "Guest";
    }
    if (!seen.has(normalized)) {
      seen.add(normalized);
      result.push(normalized);
    }
  }
  return result;
}

export function matchesTournamentDivision(
  entry: {
    user?: {
      isPro?: boolean | null;
      classification?: string | null;
      handicap?: number | null;
      dob?: string | Date | null;
      role?: string | null;
    } | null;
    isGuest?: boolean | null;
    division?: string | null;
  },
  divisionFilter: string
): boolean {
  if (!divisionFilter || divisionFilter === "ALL") return true;
  const div = divisionFilter.trim().toLowerCase();
  const user = entry?.user;
  const pro = isProGolfer(user);

  // If filtering by Amateur Handicap Category (Category 1 - Category 4), match non-Pro players in that category
  // (including players whose explicit division is "Amateur")
  const catMatch = div.match(/^cat(?:egory)?\s*([1-4])$/i);
  if (catMatch) {
    if (pro) return false;
    const rawExplicit = String(entry?.division || "").trim();
    const normExplicit = rawExplicit ? normalizeTournamentDivisions([rawExplicit])[0] : "";
    if (normExplicit && normExplicit !== "Amateur" && (GOLF_DIVISIONS as readonly string[]).includes(normExplicit)) {
      return false;
    }
    const hcp = typeof user?.handicap === "number" ? user.handicap : 0;
    const targetCat = Number(catMatch[1]);
    if (targetCat === 1) return hcp <= 5;
    if (targetCat === 2) return hcp > 5 && hcp <= 12;
    if (targetCat === 3) return hcp > 12 && hcp <= 20;
    return hcp > 20;
  }

  // If the registration has an explicit tournament division assigned (e.g., Regular Professional, Senior Professional, Guest, Seniors),
  // match strictly against that assigned division so divisions stay completely separate on every leaderboard.
  const rawExplicitDiv = String(entry?.division || "").trim();
  const normalizedExplicit = rawExplicitDiv ? normalizeTournamentDivisions([rawExplicitDiv])[0] : "";
  const isExplicitGolfDivision = Boolean(
    normalizedExplicit &&
    (GOLF_DIVISIONS as readonly string[]).includes(normalizedExplicit)
  );
  if (isExplicitGolfDivision) {
    const normalizedFilter = normalizeTournamentDivisions([divisionFilter])[0] || divisionFilter;
    return normalizedExplicit.toLowerCase() === normalizedFilter.toLowerCase();
  }

  if (SENIOR_PRO_DIV_REGEX.test(div)) {
    if (!pro) return false;
    const age = getPlayerAge(user?.dob);
    return age !== null && age >= 50;
  }
  if (REGULAR_PRO_DIV_REGEX.test(div)) {
    return pro;
  }
  if (div === "amateur" || div === "amateurs") {
    return !pro;
  }
  if (div === "seniors" || div === "senior") {
    if (pro) return false;
    if (entry.division && entry.division.toLowerCase() === div) return true;
    const age = getPlayerAge(user?.dob);
    return age !== null && age >= 55;
  }
  if (div === "juniors" || div === "junior") {
    if (pro) return false;
    if (entry.division && entry.division.toLowerCase() === div) return true;
    const age = getPlayerAge(user?.dob);
    return age !== null && age < 18;
  }
  if (div === "guest" || div === "guests") {
    if (entry.division && entry.division.toLowerCase() === div) return true;
    return Boolean(entry.isGuest || String(user?.role || "").toUpperCase() === "GUEST");
  }
  return getGolfCategory(user?.handicap, user).toLowerCase() === div;
}

export function getGolfCategory(
  handicap: number | null | undefined,
  user?: { isPro?: boolean | null; classification?: string | null } | object | null
): string {
  if (isProGolfer(user)) return "Professional";
  if (handicap === null || handicap === undefined) return "Amateur";
  if (handicap <= 5) return "Category 1";
  if (handicap <= 12) return "Category 2";
  if (handicap <= 20) return "Category 3";
  if (handicap <= 28) return "Category 4";
  return "Category 5/6";
}

export interface CountbackHoleScore {
  round: number;
  holeNumber: number;
  strokes: number;
  par?: number;
}

export interface CountbackCandidate {
  status?: string;
  madeCut?: boolean | null;
  grossStrokes: number;
  netStrokes: number;
  toPar: number;
  latestRound?: number;
  holeScores?: CountbackHoleScore[];
  user?: {
    handicap?: number | null;
    firstName?: string | null;
    lastName?: string | null;
  };
}

/**
 * Official USGA & The R&A Committee Procedures (Section 5A) Matching Scorecards / Count-Back:
 * Breaks ties on the latest round in order:
 * 1. Last 9 holes (10-18)  [Net: deduct 1/2 playing handicap]
 * 2. Last 6 holes (13-18)  [Net: deduct 1/3 playing handicap]
 * 3. Last 3 holes (16-18)  [Net: deduct 1/6 playing handicap]
 * 4. 18th hole (18)        [Net: deduct 1/18 playing handicap]
 * 5. Front 9 retrogression (4-9, 7-9, hole 9)
 */
export function compareGolfCountback(
  a: CountbackCandidate,
  b: CountbackCandidate,
  scoringType: "NET" | "GROSS"
): number {
  const segmentSum = (
    player: CountbackCandidate,
    startHole: number,
    endHole: number,
    hcpDivisor: number
  ): number => {
    const scores = player.holeScores || [];
    const targetRound =
      player.latestRound ||
      scores.reduce((max, s) => (s.round > max ? s.round : max), 1);
    const seg = scores.filter(
      (s) => s.round === targetRound && s.holeNumber >= startHole && s.holeNumber <= endHole
    );
    if (seg.length === 0) return Number.POSITIVE_INFINITY;
    const raw = seg.reduce((sum, s) => sum + (s.strokes || 0), 0);
    if (scoringType === "NET") {
      const hcp = Math.round(Number(player.user?.handicap || 0));
      return raw - hcp / hcpDivisor;
    }
    return raw;
  };

  const segments: Array<[number, number, number]> = [
    [10, 18, 2],  // Back 9 (1/2 hcp)
    [13, 18, 3],  // Last 6 (1/3 hcp)
    [16, 18, 6],  // Last 3 (1/6 hcp)
    [18, 18, 18], // Hole 18 (1/18 hcp)
    [4, 9, 3],    // Front 9 last 6
    [7, 9, 6],    // Front 9 last 3
    [9, 9, 18],   // Hole 9
  ];

  for (const [startH, endH, div] of segments) {
    const aVal = segmentSum(a, startH, endH, div);
    const bVal = segmentSum(b, startH, endH, div);
    if (aVal !== bVal && Number.isFinite(aVal) && Number.isFinite(bVal)) {
      return aVal - bVal;
    }
  }

  // Fallback: lower handicap (stronger scratch player) then alphabetical
  const aHcp = Number(a.user?.handicap || 0);
  const bHcp = Number(b.user?.handicap || 0);
  if (aHcp !== bHcp) return aHcp - bHcp;
  const aName = `${a.user?.firstName || ""} ${a.user?.lastName || ""}`.trim();
  const bName = `${b.user?.firstName || ""} ${b.user?.lastName || ""}`.trim();
  return aName.localeCompare(bName);
}

/**
 * Standard golf competition ranking with ties (T1, T1, T1, 4, T5, T5, 7...).
 * Assumes rows are already sorted by primary score + countback.
 */
export function computeLeaderboardPositions<T extends CountbackCandidate>(
  rows: T[],
  scoringType: "NET" | "GROSS"
): Array<{ rankNum: number | null; isTied: boolean; label: string }> {
  const getPrimaryScore = (r: T): number | null => {
    if (r.status === "DISQUALIFIED" || r.madeCut === false || r.grossStrokes <= 0) return null;
    return scoringType === "NET" ? r.netStrokes : r.grossStrokes;
  };

  const results: Array<{ rankNum: number | null; isTied: boolean; label: string }> = rows.map(
    (r) => {
      if (r.status === "DISQUALIFIED") return { rankNum: null, isTied: false, label: "DQ" };
      if (r.madeCut === false) return { rankNum: null, isTied: false, label: "MC" };
      if (r.grossStrokes <= 0) return { rankNum: null, isTied: false, label: "—" };
      return { rankNum: null, isTied: false, label: "—" };
    }
  );

  // Assign competition ranks among active scored players
  let activePosition = 0;
  let i = 0;
  while (i < rows.length) {
    const score = getPrimaryScore(rows[i]);
    if (score === null) {
      i++;
      continue;
    }
    // Find full tie group with identical primary score & toPar
    let j = i;
    while (
      j < rows.length &&
      getPrimaryScore(rows[j]) === score &&
      rows[j].toPar === rows[i].toPar
    ) {
      j++;
    }
    const groupSize = j - i;
    const rankNum = activePosition + 1;
    const isTied = groupSize > 1;
    const label = isTied ? `T${rankNum}` : String(rankNum);
    for (let k = i; k < j; k++) {
      results[k] = { rankNum, isTied, label };
    }
    activePosition += groupSize;
    i = j;
  }

  return results;
}

export const CURRENCY_SYMBOLS: Record<string, string> = {
  NGN: "₦",
  USD: "$",
  EUR: "€",
  GBP: "£",
  ZAR: "R",
  GHS: "GH₵",
  KES: "KSh",
  CAD: "CA$",
  AUD: "A$",
  AED: "AED ",
  JPY: "¥",
  INR: "₹",
  CNY: "¥",
  CHF: "CHF ",
  NZD: "NZ$",
  SGD: "SG$",
};

export function getCurrencySymbol(currency?: string | null): string {
  if (!currency) return "₦";
  const code = currency.trim().toUpperCase();
  return CURRENCY_SYMBOLS[code] || `${code} `;
}

export function formatCurrency(
  amount: number,
  currency: string = "NGN",
  options?: { showDecimals?: boolean; compact?: boolean }
): string {
  const absValue = Math.abs(amount);
  const sign = amount < 0 ? "-" : "";
  const symbol = getCurrencySymbol(currency);

  // Only use abbreviations for values more than 9,999,999 (e.g. 10m+, 1b+)
  // Values <= 9,999,999 display the actual full amount without abbreviation
  if (options?.compact !== false && absValue > 9_999_999) {
    if (absValue >= 1_000_000_000) {
      return `${sign}${symbol}${(absValue / 1_000_000_000).toFixed(1).replace(/\.0$/, "")}b`;
    }
    return `${sign}${symbol}${(absValue / 1_000_000).toFixed(1).replace(/\.0$/, "")}m`;
  }

  // Never show .00 on any amount across the app
  const hasFraction = absValue % 1 !== 0;
  const showDecimals = options?.showDecimals === true && hasFraction;

  const formatted = new Intl.NumberFormat("en-US", {
    minimumFractionDigits: showDecimals ? 2 : 0,
    maximumFractionDigits: showDecimals ? 2 : 0,
  }).format(absValue).replace(/\.00(?=[a-zA-Z\s]|$)/, "");

  return `${sign ? sign + " " : ""}${symbol}${formatted}`;
}

export function formatTournamentFee(
  entryFee?: number | string | null,
  currency?: string | null,
  options?: { requiresPayment?: boolean }
): string {
  if (options?.requiresPayment === false) return "FREE";
  if (entryFee === null || entryFee === undefined || entryFee === "") return "FREE";
  const num = typeof entryFee === "string" ? parseFloat(entryFee.replace(/[^0-9.-]+/g, "")) : entryFee;
  if (!Number.isFinite(num) || num <= 0) return "FREE";

  const symbol = getCurrencySymbol(currency || "NGN");
  const hasFraction = num % 1 !== 0;
  const formatted = hasFraction
    ? new Intl.NumberFormat("en-US", { minimumFractionDigits: 0, maximumFractionDigits: 2 }).format(num).replace(/\.00$/, "")
    : formatWithCommas(Math.round(num));
  return `${symbol}${formatted}`;
}

export function formatTeeTime(timeStr?: string | null): string {
  if (!timeStr) return "TBA";
  const trimmed = timeStr.trim();

  // If it's an ISO timestamp string like 2026-08-18T08:20:00.000Z
  if (trimmed.includes("T")) {
    const d = new Date(trimmed);
    if (!isNaN(d.getTime())) {
      // Extract UTC/local time
      const hours = d.getUTCHours();
      const minutes = d.getUTCMinutes();
      const ampm = hours >= 12 ? "PM" : "AM";
      const h12 = hours % 12 || 12;
      const strHours = h12 < 10 ? `0${h12}` : `${h12}`;
      const strMinutes = minutes < 10 ? `0${minutes}` : `${minutes}`;
      return `${strHours}:${strMinutes} ${ampm}`;
    }
  }

  // If already formatted like "08:30 AM" or "8:30 PM"
  if (/^\d{1,2}:\d{2}\s*(AM|PM)$/i.test(trimmed)) {
    return trimmed;
  }

  // If 24-hour time string like "08:30" or "14:20:00"
  const match = trimmed.match(/^(\d{1,2}):(\d{2})/);
  if (match) {
    let hours = parseInt(match[1], 10);
    const minutes = match[2];
    const ampm = hours >= 12 ? "PM" : "AM";
    hours = hours % 12 || 12;
    const strHours = hours < 10 ? `0${hours}` : `${hours}`;
    return `${strHours}:${minutes} ${ampm}`;
  }

  return trimmed;
}

const PRESERVED_ACRONYMS = new Set([
  "PGA",
  "USGA",
  "LPGA",
  "GHIN",
  "WHS",
  "DP",
  "OWGR",
  "UK",
  "USA",
  "USD",
  "NGN",
  "EUR",
  "GBP",
  "R&A",
]);

const ROMAN_NUMERALS = new Set([
  "I",
  "II",
  "III",
  "IV",
  "V",
  "VI",
  "VII",
  "VIII",
  "IX",
  "X",
  "XI",
  "XII",
  "XIII",
  "XIV",
  "XV",
  "XVI",
  "XVII",
  "XVIII",
  "XIX",
  "XX",
]);

const MINOR_WORDS = new Set([
  "a",
  "an",
  "the",
  "and",
  "but",
  "or",
  "nor",
  "for",
  "yet",
  "so",
  "at",
  "by",
  "in",
  "of",
  "on",
  "to",
  "up",
  "via",
  "with",
]);

function capitalizeSingleWord(word: string): string {
  if (!word) return "";

  const upper = word.toUpperCase();
  if (PRESERVED_ACRONYMS.has(upper)) return upper;
  if (ROMAN_NUMERALS.has(upper)) return upper;

  // Handle ordinals like 1st, 2nd, 3rd, 4th, 150th
  const ordinalMatch = word.match(/^(\d+)(st|nd|rd|th)$/i);
  if (ordinalMatch) {
    return `${ordinalMatch[1]}${ordinalMatch[2].toLowerCase()}`;
  }

  // Handle words with apostrophes like President's, Men's, O'Connor
  if (word.includes("'")) {
    return word
      .split("'")
      .map((part, index) => {
        if (index === 0) {
          return part.charAt(0).toUpperCase() + part.slice(1).toLowerCase();
        }
        if (part.length === 1 && part.toLowerCase() === "s") {
          return "s";
        }
        return part.charAt(0).toUpperCase() + part.slice(1).toLowerCase();
      })
      .join("'");
  }

  // Handle hyphenated words like Mid-Amateur, Four-Ball
  if (word.includes("-")) {
    return word
      .split("-")
      .map((part) => capitalizeSingleWord(part))
      .join("-");
  }

  return word.charAt(0).toUpperCase() + word.slice(1).toLowerCase();
}

export function toTitleCase(input?: string | null): string {
  if (!input) return "";
  const trimmed = input.trim();
  if (!trimmed) return "";

  const words = trimmed.split(/\s+/);
  const total = words.length;

  return words
    .map((word, index) => {
      const lower = word.toLowerCase();
      if (index > 0 && index < total - 1 && MINOR_WORDS.has(lower)) {
        return lower;
      }
      return capitalizeSingleWord(word);
    })
    .join(" ");
}

export const formatTitleCase = toTitleCase;

export function getOrdinalSuffix(day: number): string {
  const abs = Math.abs(day);
  const rem100 = abs % 100;
  if (rem100 >= 11 && rem100 <= 13) {
    return "th";
  }
  const rem10 = abs % 10;
  switch (rem10) {
    case 1:
      return "st";
    case 2:
      return "nd";
    case 3:
      return "rd";
    default:
      return "th";
  }
}

export function formatWithOrdinal(input?: string | Date | null): string {
  if (!input) return "";

  if (input instanceof Date) {
    if (isNaN(input.getTime())) return "";
    const m = input.toLocaleDateString("en-US", { month: "short" });
    const d = input.getDate();
    const y = input.getFullYear();
    return `${m} ${d}${getOrdinalSuffix(d)}, ${y}`;
  }

  let str = String(input).trim();
  if (!str) return "";

  // Auto-heal corrupted strings like "2026-11th-20T00:00:00.000Z" or "2026-11th-20"
  if (/^\d{4}-\d{1,2}(st|nd|rd|th)-\d{1,2}/i.test(str)) {
    str = str.replace(/^(\d{4})-(\d{1,2})(st|nd|rd|th)-(\d{1,2})(st|nd|rd|th)?/i, "$1-$2-$4");
  }

  // Check if string matches ISO or YYYY-MM-DD pattern
  const isoMatch = str.match(/^(\d{4})-(\d{1,2})-(\d{1,2})(?:T(\d{2}):(\d{2}):(\d{2})(?:\.\d+)?Z?)?/i);
  if (isoMatch) {
    const y = parseInt(isoMatch[1], 10);
    const m = parseInt(isoMatch[2], 10);
    const d = parseInt(isoMatch[3], 10);
    const months = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
    const monthStr = months[m - 1] || "Jan";
    return `${monthStr} ${d}${getOrdinalSuffix(d)}, ${y}`;
  }

  // Check if string is parseable as standard Date containing timezone / ISO indicators
  const parsed = new Date(str);
  if (!isNaN(parsed.getTime()) && (str.includes("T") || str.includes("GMT") || str.includes("Z"))) {
    const m = parsed.toLocaleDateString("en-US", { month: "short" });
    const d = parsed.getDate();
    const y = parsed.getFullYear();
    return `${m} ${d}${getOrdinalSuffix(d)}, ${y}`;
  }

  // Replace raw day numbers with ordinals in formatted strings like "Nov 20, 2026" or "Oct 24 - 27, 2024"
  let result = str.replace(
    /\b(Jan(?:uary)?|Feb(?:ruary)?|Mar(?:ch)?|Apr(?:il)?|May|Jun(?:e)?|Jul(?:y)?|Aug(?:ust)?|Sep(?:tember)?|Oct(?:ober)?|Nov(?:ember)?|Dec(?:ember)?)\s+(\d{1,2})(?:st|nd|rd|th)?(?:\s*([–—-])\s*(\d{1,2})(?:st|nd|rd|th)?)?(?:,?\s*(\d{4}))?\b/gi,
    (_, month, d1, sep, d2, year) => {
      const shortMonth = month.slice(0, 3);
      const day1 = parseInt(d1, 10);
      const ord1 = `${day1}${getOrdinalSuffix(day1)}`;
      const yr = year ? `, ${year}` : "";
      if (sep && d2) {
        const day2 = parseInt(d2, 10);
        const ord2 = `${day2}${getOrdinalSuffix(day2)}`;
        return `${shortMonth} ${ord1} – ${ord2}${yr}`;
      }
      return `${shortMonth} ${ord1}${yr}`;
    }
  );

  // Fallback for standalone numbers 1-31 (not monetary, not time, not inside ISO date or phone numbers)
  result = result.replace(/\b(\d{1,2})(st|nd|rd|th)?\b/gi, (match, day, existingSuffix, offset, fullStr) => {
    const prevChar = offset > 0 ? fullStr[offset - 1] : "";
    const nextChar = offset + match.length < fullStr.length ? fullStr[offset + match.length] : "";
    if (prevChar === ":" || nextChar === ":" || prevChar === "/" || nextChar === "/" || prevChar === "-") return match;
    if (prevChar === "₦" || prevChar === "$" || prevChar === "€" || prevChar === "£") return match;
    const num = parseInt(day, 10);
    if (num >= 1 && num <= 31) {
      return `${num}${getOrdinalSuffix(num)}`;
    }
    return match;
  });

  return result;
}

export const formatDateWithOrdinal = formatWithOrdinal;

/**
 * Compact date formatter for mobile cards: "OCT 27TH", "NOV 1ST", "OCT 24TH – 27TH"
 */
export function formatShortDate(
  startStr?: string | Date | null,
  endStr?: string | Date | null
): string {
  if (!startStr) return "TBD";

  let cleanStart = String(startStr).trim();
  if (/^\d{4}-\d{1,2}(st|nd|rd|th)-\d{1,2}/i.test(cleanStart)) {
    cleanStart = cleanStart.replace(/^(\d{4})-(\d{1,2})(st|nd|rd|th)-(\d{1,2})(st|nd|rd|th)?/i, "$1-$2-$4");
  }

  // If startStr already looks like a formatted range like "Oct 24th – 27th, 2024" or "Oct 24 - 26"
  const rangeMatch = cleanStart.match(
    /\b(Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)[a-z]*\s+(\d{1,2})(?:st|nd|rd|th)?(?:\s*[–—-]\s*(?:(Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)[a-z]*\s+)?(\d{1,2})(?:st|nd|rd|th)?)?/i
  );
  if (rangeMatch && !cleanStart.includes("T00:00")) {
    const m1 = rangeMatch[1].toUpperCase();
    const d1 = parseInt(rangeMatch[2], 10);
    const ord1 = `${d1}${getOrdinalSuffix(d1)}`.toUpperCase();
    const m2 = rangeMatch[3] ? rangeMatch[3].toUpperCase() : null;
    const d2 = rangeMatch[4] ? parseInt(rangeMatch[4], 10) : null;
    if (d2) {
      const ord2 = `${d2}${getOrdinalSuffix(d2)}`.toUpperCase();
      if (m2 && m2 !== m1) {
        return `${m1} ${ord1} – ${m2} ${ord2}`;
      }
      return `${m1} ${ord1} – ${ord2}`;
    }
    return `${m1} ${ord1}`;
  }

  // Parse start date
  const isoStart = cleanStart.match(/^(\d{4})-(\d{1,2})-(\d{1,2})/);
  let startMonth = "";
  let startDay = 0;
  if (isoStart) {
    const m = parseInt(isoStart[2], 10);
    startDay = parseInt(isoStart[3], 10);
    const months = ["JAN", "FEB", "MAR", "APR", "MAY", "JUN", "JUL", "AUG", "SEP", "OCT", "NOV", "DEC"];
    startMonth = months[m - 1] || "JAN";
  } else {
    const d = new Date(cleanStart);
    if (!isNaN(d.getTime())) {
      startMonth = d.toLocaleDateString("en-US", { month: "short" }).toUpperCase();
      startDay = d.getDate();
    } else {
      const mMatch = cleanStart.match(/(Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)/i);
      const dMatch = cleanStart.match(/\d+/);
      if (mMatch && dMatch) {
        startMonth = mMatch[1].toUpperCase();
        startDay = parseInt(dMatch[0], 10);
      } else {
        return cleanStart.toUpperCase();
      }
    }
  }

  const startOrd = `${startDay}${getOrdinalSuffix(startDay)}`.toUpperCase();

  // If end date is supplied
  if (endStr) {
    let cleanEnd = String(endStr).trim();
    if (/^\d{4}-\d{1,2}(st|nd|rd|th)-\d{1,2}/i.test(cleanEnd)) {
      cleanEnd = cleanEnd.replace(/^(\d{4})-(\d{1,2})(st|nd|rd|th)-(\d{1,2})(st|nd|rd|th)?/i, "$1-$2-$4");
    }
    const isoEnd = cleanEnd.match(/^(\d{4})-(\d{1,2})-(\d{1,2})/);
    let endMonth = "";
    let endDay = 0;
    if (isoEnd) {
      const m = parseInt(isoEnd[2], 10);
      endDay = parseInt(isoEnd[3], 10);
      const months = ["JAN", "FEB", "MAR", "APR", "MAY", "JUN", "JUL", "AUG", "SEP", "OCT", "NOV", "DEC"];
      endMonth = months[m - 1] || "JAN";
    } else {
      const d = new Date(cleanEnd);
      if (!isNaN(d.getTime())) {
        endMonth = d.toLocaleDateString("en-US", { month: "short" }).toUpperCase();
        endDay = d.getDate();
      }
    }

    if (endDay && endDay !== startDay) {
      const endOrd = `${endDay}${getOrdinalSuffix(endDay)}`.toUpperCase();
      if (endMonth && endMonth !== startMonth) {
        return `${startMonth} ${startOrd} – ${endMonth} ${endOrd}`;
      }
      return `${startMonth} ${startOrd} – ${endOrd}`;
    }
  }

  return `${startMonth} ${startOrd}`;
}

/**
 * Formats date range into human-readable format with ordinals: "Nov 20th – 22nd, 2026"
 */
export function formatDateRange(
  startISO?: string | Date | null,
  endISO?: string | Date | null
): string {
  if (!startISO) return "TBD";
  const startFmt = formatWithOrdinal(startISO);
  if (!endISO) return startFmt;
  const endFmt = formatWithOrdinal(endISO);
  if (startFmt === endFmt || !endFmt) return startFmt;

  const m1 = startFmt.match(/^([A-Za-z]+)\s+(\d{1,2}(?:st|nd|rd|th)),\s*(\d{4})$/);
  const m2 = endFmt.match(/^([A-Za-z]+)\s+(\d{1,2}(?:st|nd|rd|th)),\s*(\d{4})$/);
  if (m1 && m2 && m1[1] === m2[1] && m1[3] === m2[3]) {
    return `${m1[1]} ${m1[2]} – ${m2[2]}, ${m1[3]}`;
  }

  return `${startFmt} – ${endFmt}`;
}

