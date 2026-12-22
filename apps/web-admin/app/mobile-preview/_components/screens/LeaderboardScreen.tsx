"use client";

import React, { useState, useEffect, useMemo, useCallback, useRef } from "react";
import {
  ArrowLeft,
  Check,
  ChevronDown,
  Clock,
  ExternalLink,
  HelpCircle,
  Loader2,
  Search,
  UserCheck,
  Award,
  Sparkles,
  X,
} from "lucide-react";
import {
  formatHandicap,
  formatTitleCase,
  matchesTournamentDivision,
  normalizeTournamentDivisions,
  getGolfCategory,
} from "@/lib/utils";
import { fetchTournamentLeaderboardCached } from "../../_lib/mobile-swr-cache";
import { getTwoInitials } from "../../_lib/helpers";
import { CountryFlag, resolvePlayerCountryIso } from "../CountryFlag";
import { SmartImage, resolveMediaUrl } from "@/components/ui/smart-image";
import { useTournamentLiveSocket } from "@/hooks/use-tournament-live-socket";

interface RawLeaderboardScore {
  strokes: number;
  points?: number | null;
  userId: string;
  holeId?: string;
  hole?: {
    number: number;
    par: number;
    distance?: number | null;
  } | null;
  group?: {
    day?: number | null;
  } | null;
  holeNumber?: number;
  day?: number;
}

interface HoleScoreCell {
  holeNumber: number;
  par: number;
  strokes: number | null;
}

interface PlayerRoundStats {
  day: number;
  holes: HoleScoreCell[];
  holesPlayed: number;
  totalStrokes: number;
  parPlayed: number;
  toPar: number | null; // null if 0 holes played
}

interface StandingEntry {
  id: string;
  name: string;
  initials: string;
  avatar?: string;
  club: string;
  countryIso: string | null;
  handicap: number;
  gender: "MALE" | "FEMALE";
  playerType?: string | null;
  isPro?: boolean;
  classification?: string | null;
  dob?: string | null;
  divisionBadge: string;
  matchEntry: any;
  isCurrentUser: boolean;
  madeCut: boolean | null;
  rounds: Record<number, PlayerRoundStats>;
  // Computed for currently active tab
  displayToPar: number | null;
  displayTotalStrokes: number;
  displayThru: number;
  isFinal: boolean;
  rankLabel: string;
  numericRank: number;
}

const AVATAR_COLORS = [
  "bg-[#1f6b4f]",
  "bg-[#0f3d2e]",
  "bg-amber-700",
  "bg-sky-800",
  "bg-slate-700",
  "bg-rose-800",
  "bg-purple-700",
  "bg-teal-700",
];

function formatToPar(val: number | null): string {
  if (val === null) return "—";
  if (val === 0) return "E";
  if (val < 0) return `−${Math.abs(val)}`;
  return `+${val}`;
}

function getScoreTextColor(val: number | null, onDark = false): string {
  if (val === null) return onDark ? "text-[#f5f1e6]/50" : "text-[#0f3d2e]/40";
  if (val < 0) return onDark ? "text-[#c9f26b]" : "text-[#1f6b4f]";
  if (val === 0) return onDark ? "text-[#f5f1e6]" : "text-[#0f3d2e]";
  return onDark ? "text-amber-300" : "text-orange-600";
}

function getHoleBadgeClass(strokes: number | null, par: number): string {
  if (strokes === null) return "text-[#0f3d2e]/30 font-normal";
  const diff = strokes - par;
  if (diff <= -2) {
    // Eagle or better
    return "bg-[#c9f26b] text-[#0f3d2e] ring-1 ring-[#0f3d2e]/30 rounded-full font-bold";
  }
  if (diff === -1) {
    // Birdie
    return "bg-[#1f6b4f] text-white rounded-full font-bold";
  }
  if (diff === 0) {
    // Par
    return "text-[#0f3d2e] font-semibold";
  }
  if (diff === 1) {
    // Bogey
    return "bg-orange-100 text-orange-700 rounded-md font-semibold";
  }
  // Double bogey or worse
  return "bg-rose-100 text-rose-700 rounded-md font-bold";
}

function computeTournamentDays(tournament: any, scores: RawLeaderboardScore[]): number {
  let maxScoreDay = 1;
  for (const s of scores) {
    const d = Number(s.group?.day ?? s.day ?? 1);
    if (d > maxScoreDay) maxScoreDay = d;
  }
  if (tournament?.startDate && tournament?.endDate) {
    const start = new Date(tournament.startDate);
    const end = new Date(tournament.endDate);
    if (!isNaN(start.getTime()) && !isNaN(end.getTime())) {
      const diffDays = Math.round((end.getTime() - start.getTime()) / (1000 * 60 * 60 * 24)) + 1;
      if (diffDays >= 1 && diffDays <= 4) {
        return Math.max(diffDays, maxScoreDay);
      }
    }
  }
  return Math.min(4, Math.max(1, maxScoreDay));
}

// Module-level stale-while-revalidate cache so revisiting a Leaderboard renders immediately
const cachedLeaderboardByTournamentId = new Map<
  string,
  { registrations: any[]; scores: any[]; updatedAt: Date }
>();

export function LeaderboardScreen({ ctx }: { ctx: any }) {
  const {
    activeTournament,
    targetScreen,
    showToast,
    switchScreen,
    goBack,
    leaderboardReturnScreen,
    registeredPlayers = [],
    courseHoles = [],
    authenticatedPlayer,
    isLoadingLeaderboard,
  } = ctx;

  const [rawRegistrations, setRawRegistrations] = useState<any[]>([]);
  const [rawScores, setRawScores] = useState<RawLeaderboardScore[]>([]);
  const [isFetching, setIsFetching] = useState(true);
  const [hasLoadedFromApi, setHasLoadedFromApi] = useState(false);
  const [lastUpdatedAt, setLastUpdatedAt] = useState<Date | null>(null);
  const [selectedTab, setSelectedTab] = useState<"total" | number>("total");
  const [genderFilter, setGenderFilter] = useState<"ALL" | "MALE" | "FEMALE">("ALL");
  const [divisionFilter, setDivisionFilter] = useState<string>("ALL");
  const [showDivisionSheet, setShowDivisionSheet] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [expandedPlayerId, setExpandedPlayerId] = useState<string | null>(null);
  const [expandedRoundByPlayer, setExpandedRoundByPlayer] = useState<Record<string, number>>({});
  const [showHelp, setShowHelp] = useState(false);

  const tournamentId = activeTournament?.id;
  const inFlightFetchRef = useRef(false);
  const socketDebounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const fetchFullLeaderboard = useCallback(
    async (silent = false) => {
      if (!tournamentId) return;
      if (silent && inFlightFetchRef.current) return;
      inFlightFetchRef.current = true;
      if (!silent) setIsFetching(true);
      try {
        const backendBase = process.env.NEXT_PUBLIC_API_URL || "http://localhost:3001/api";
        const data = await fetchTournamentLeaderboardCached(tournamentId, backendBase, { force: !silent });
        if (data) {
          const regs = Array.isArray(data.registrations) ? data.registrations : [];
          const scs = Array.isArray(data.scores) ? data.scores : [];
          cachedLeaderboardByTournamentId.set(tournamentId, {
            registrations: regs,
            scores: scs,
            updatedAt: new Date(),
          });
          setRawRegistrations(regs);
          setRawScores(scs);
          setLastUpdatedAt(new Date());
        }
      } finally {
        inFlightFetchRef.current = false;
        setHasLoadedFromApi(true);
        if (!silent) setIsFetching(false);
      }
    },
    [tournamentId]
  );

  useEffect(() => {
    return () => {
      if (socketDebounceRef.current) {
        clearTimeout(socketDebounceRef.current);
      }
    };
  }, []);

  useEffect(() => {
    if (targetScreen !== "leaderboard" || !tournamentId) return;
    setSelectedTab("total");
    setGenderFilter("ALL");
    setDivisionFilter("ALL");
    setShowDivisionSheet(false);
    setExpandedPlayerId(null);
    setExpandedRoundByPlayer({});
    const cached = cachedLeaderboardByTournamentId.get(tournamentId);
    if (cached) {
      setRawRegistrations(cached.registrations);
      setRawScores(cached.scores);
      setLastUpdatedAt(cached.updatedAt);
      setHasLoadedFromApi(true);
      void fetchFullLeaderboard(true);
    } else {
      setHasLoadedFromApi(false);
      setRawRegistrations([]);
      setRawScores([]);
      void fetchFullLeaderboard(false);
    }
  }, [targetScreen, tournamentId, fetchFullLeaderboard]);

  // Real-time Socket.IO room push (zero polling, 400ms coalesced debounce to avoid burst refetches)
  useTournamentLiveSocket({
    tournamentId,
    enabled: targetScreen === "leaderboard" && Boolean(tournamentId),
    onUpdate: () => {
      if (socketDebounceRef.current) clearTimeout(socketDebounceRef.current);
      socketDebounceRef.current = setTimeout(() => {
        void fetchFullLeaderboard(true);
      }, 400);
    },
  });

  const totalDays = useMemo(
    () => computeTournamentDays(activeTournament, rawScores),
    [activeTournament, rawScores]
  );

  // Build hole par map (1..18) from courseHoles or scores
  const holeParMap = useMemo(() => {
    const map: Record<number, number> = {};
    for (let h = 1; h <= 18; h++) map[h] = 4;
    if (Array.isArray(courseHoles)) {
      for (const ch of courseHoles) {
        const num = Number(ch.number ?? ch.holeNumber);
        const par = Number(ch.par);
        if (num >= 1 && num <= 18 && par >= 3 && par <= 6) {
          map[num] = par;
        }
      }
    }
    for (const s of rawScores) {
      const num = Number(s.hole?.number ?? s.holeNumber);
      const par = Number(s.hole?.par);
      if (num >= 1 && num <= 18 && par >= 3 && par <= 6) {
        map[num] = par;
      }
    }
    return map;
  }, [courseHoles, rawScores]);

  // Determine which rounds have at least 1 recorded score
  const activeRoundsSet = useMemo(() => {
    const set = new Set<number>();
    for (const s of rawScores) {
      const d = Number(s.group?.day ?? s.day ?? 1);
      if (d >= 1) set.add(d);
    }
    return set;
  }, [rawScores]);

  const currentRoundNumber = useMemo(() => {
    if (activeRoundsSet.size === 0) return 1;
    return Math.max(...Array.from(activeRoundsSet));
  }, [activeRoundsSet]);

  // Build normalized player standings + 18-hole per-round scorecards (before gender/division slicing)
  const allStandings = useMemo<StandingEntry[]>(() => {
    const sourcePlayers: Array<{
      id: string;
      name: string;
      initials: string;
      avatar?: string;
      club: string;
      countryIso: string | null;
      handicap: number;
      gender: "MALE" | "FEMALE";
      playerType?: string | null;
      isPro?: boolean;
      classification?: string | null;
      dob?: string | null;
      divisionBadge: string;
      matchEntry: any;
      madeCut: boolean | null;
    }> = [];

    const resolveDivisionBadge = (matchEntry: any, isPro?: boolean, playerType?: string | null, handicap?: number, userObj?: any) => {
      if (matchesTournamentDivision(matchEntry, "Senior Professional")) {
        return "SNR PRO";
      }
      if (isPro || String(userObj?.classification || "").toUpperCase() === "PRO" || String(playerType || "").toUpperCase() === "PRO") {
        return "PRO";
      }
      if (String(playerType || "").toUpperCase() === "GUEST") return "GUEST";
      if (matchesTournamentDivision(matchEntry, "Junior")) return "JNR";
      if (matchesTournamentDivision(matchEntry, "Senior")) return "SNR";
      const cat = getGolfCategory(handicap, userObj);
      if (cat === "Category 1") return "CAT 1";
      if (cat === "Category 2") return "CAT 2";
      if (cat === "Category 3") return "CAT 3";
      if (cat === "Category 4") return "CAT 4";
      return "AM";
    };

    const seen = new Set<string>();

    if (rawRegistrations.length > 0) {
      rawRegistrations.forEach((reg, idx) => {
        const uid = reg.user?.id || reg.id;
        if (!uid || seen.has(uid)) return;
        seen.add(uid);
        const fullName = reg.user
          ? `${reg.user.firstName || ""} ${reg.user.lastName || ""}`.trim() || `Player ${idx + 1}`
          : `Player ${idx + 1}`;
        const genderRaw = String(reg.user?.gender || "MALE").toUpperCase();
        const gender: "MALE" | "FEMALE" = genderRaw === "FEMALE" ? "FEMALE" : "MALE";
        const handicap = Number(reg.user?.handicap ?? reg.extraStrokes ?? 0);
        const matchEntry = {
          playerType: reg.playerType ?? null,
          user: {
            ...(reg.user || {}),
            gender,
            handicap,
          },
        };
        sourcePlayers.push({
          id: uid,
          name: fullName,
          initials: getTwoInitials(fullName),
          avatar: reg.user?.profilePhoto || reg.user?.avatar || undefined,
          club: reg.user?.club?.name || "",
          countryIso: resolvePlayerCountryIso(reg.user),
          handicap,
          gender,
          playerType: reg.playerType ?? null,
          isPro: Boolean(reg.user?.isPro),
          classification: reg.user?.classification ?? null,
          dob: reg.user?.dob ?? null,
          divisionBadge: resolveDivisionBadge(matchEntry, Boolean(reg.user?.isPro), reg.playerType, handicap, matchEntry.user),
          matchEntry,
          madeCut: typeof reg.madeCut === "boolean" ? reg.madeCut : null,
        });
      });
    } else if (hasLoadedFromApi && Array.isArray(registeredPlayers) && registeredPlayers.length > 0) {
      registeredPlayers.forEach((p: any, idx: number) => {
        const uid = p.id || p.registrationId || `p-${idx}`;
        if (seen.has(uid)) return;
        seen.add(uid);
        const fullName = p.name || `Player ${idx + 1}`;
        const genderRaw = String(p.gender || "MALE").toUpperCase();
        const gender: "MALE" | "FEMALE" = genderRaw === "FEMALE" ? "FEMALE" : "MALE";
        const handicap = Number(p.handicap ?? 0);
        const matchEntry = {
          playerType: p.playerType ?? null,
          user: {
            gender,
            handicap,
            isPro: Boolean(p.isPro),
            classification: p.classification ?? null,
            dob: p.dob ?? null,
          },
        };
        sourcePlayers.push({
          id: uid,
          name: fullName,
          initials: p.initials || getTwoInitials(fullName),
          avatar: p.profilePhoto || p.avatar || undefined,
          club: p.clubName || p.club || "",
          countryIso: resolvePlayerCountryIso(p),
          handicap,
          gender,
          playerType: p.playerType ?? null,
          isPro: Boolean(p.isPro),
          classification: p.classification ?? null,
          dob: p.dob ?? null,
          divisionBadge: resolveDivisionBadge(matchEntry, Boolean(p.isPro), p.playerType, handicap, matchEntry.user),
          matchEntry,
          madeCut: typeof p.madeCut === "boolean" ? p.madeCut : null,
        });
      });
    }

    // Group scores by userId -> day -> holeNumber
    const scoreIndex: Record<string, Record<number, Record<number, number>>> = {};
    for (const s of rawScores) {
      const uid = s.userId;
      const day = Number(s.group?.day ?? s.day ?? 1);
      const holeNum = Number(s.hole?.number ?? s.holeNumber);
      if (!uid || !(holeNum >= 1 && holeNum <= 18)) continue;
      if (!scoreIndex[uid]) scoreIndex[uid] = {};
      if (!scoreIndex[uid][day]) scoreIndex[uid][day] = {};
      scoreIndex[uid][day][holeNum] = Number(s.strokes || 0);
    }

    const authId = authenticatedPlayer?.id;
    const authEmail = String(authenticatedPlayer?.email || "").toLowerCase();

    const entries: StandingEntry[] = sourcePlayers.map((p) => {
      const rounds: Record<number, PlayerRoundStats> = {};
      for (let d = 1; d <= totalDays; d++) {
        const dayMap = scoreIndex[p.id]?.[d] || {};
        const holes: HoleScoreCell[] = [];
        let holesPlayed = 0;
        let totalStrokes = 0;
        let parPlayed = 0;
        for (let h = 1; h <= 18; h++) {
          const par = holeParMap[h] ?? 4;
          const strokes = dayMap[h] !== undefined && dayMap[h] > 0 ? dayMap[h] : null;
          holes.push({ holeNumber: h, par, strokes });
          if (strokes !== null) {
            holesPlayed++;
            totalStrokes += strokes;
            parPlayed += par;
          }
        }
        rounds[d] = {
          day: d,
          holes,
          holesPlayed,
          totalStrokes,
          parPlayed,
          toPar: holesPlayed > 0 ? totalStrokes - parPlayed : null,
        };
      }

      let displayToPar: number | null = null;
      let displayTotalStrokes = 0;
      let displayThru = 0;
      let isFinal = false;

      if (selectedTab === "total") {
        let aggStrokes = 0;
        let aggPar = 0;
        let totalPlayedHoles = 0;
        let latestDayWithScores = 1;
        for (let d = 1; d <= totalDays; d++) {
          const r = rounds[d];
          if (r.holesPlayed > 0) {
            aggStrokes += r.totalStrokes;
            aggPar += r.parPlayed;
            totalPlayedHoles += r.holesPlayed;
            latestDayWithScores = d;
          }
        }
        displayToPar = totalPlayedHoles > 0 ? aggStrokes - aggPar : null;
        displayTotalStrokes = aggStrokes;
        displayThru = rounds[latestDayWithScores]?.holesPlayed || 0;
        isFinal = displayThru >= 18;
      } else {
        const r = rounds[selectedTab];
        displayToPar = r?.toPar ?? null;
        displayTotalStrokes = r?.totalStrokes ?? 0;
        displayThru = r?.holesPlayed ?? 0;
        isFinal = displayThru >= 18;
      }

      const isCurrentUser = Boolean(
        (authId && p.id === authId) ||
          (authEmail &&
            authenticatedPlayer?.name &&
            p.name.toLowerCase() === String(authenticatedPlayer.name).toLowerCase())
      );

      return {
        ...p,
        isCurrentUser,
        rounds,
        displayToPar,
        displayTotalStrokes,
        displayThru,
        isFinal,
        rankLabel: "—",
        numericRank: 999,
      };
    });

    // Sort: active/made-cut players first, missed-cut (madeCut === false) below the cut line
    entries.sort((a, b) => {
      const aMissed = a.madeCut === false ? 1 : 0;
      const bMissed = b.madeCut === false ? 1 : 0;
      if (aMissed !== bMissed) return aMissed - bMissed;
      if (a.displayToPar === null && b.displayToPar === null) return a.name.localeCompare(b.name);
      if (a.displayToPar === null) return 1;
      if (b.displayToPar === null) return -1;
      if (a.displayToPar !== b.displayToPar) return a.displayToPar - b.displayToPar;
      if (b.displayThru !== a.displayThru) return b.displayThru - a.displayThru;
      return a.name.localeCompare(b.name);
    });

    // Assign standard golf tie ranks (T1, 3, T4, ...) for active players; MC for missed-cut players
    const scoreCounts = new Map<number, number>();
    for (const e of entries) {
      if (e.madeCut !== false && e.displayToPar !== null) {
        scoreCounts.set(e.displayToPar, (scoreCounts.get(e.displayToPar) || 0) + 1);
      }
    }
    let currentRank = 1;
    entries.forEach((e, idx) => {
      if (e.madeCut === false) {
        e.rankLabel = "MC";
        e.numericRank = 998;
        return;
      }
      if (e.displayToPar === null) {
        e.rankLabel = "—";
        e.numericRank = 999;
        return;
      }
      if (
        idx > 0 &&
        entries[idx - 1].madeCut !== false &&
        entries[idx - 1].displayToPar === e.displayToPar
      ) {
        e.numericRank = entries[idx - 1].numericRank;
      } else {
        currentRank = idx + 1;
        e.numericRank = currentRank;
      }
      const isTied = (scoreCounts.get(e.displayToPar) || 0) > 1;
      e.rankLabel = isTied ? `T${e.numericRank}` : `${e.numericRank}`;
    });

    return entries;
  }, [
    rawRegistrations,
    registeredPlayers,
    hasLoadedFromApi,
    rawScores,
    totalDays,
    holeParMap,
    selectedTab,
    authenticatedPlayer,
    activeTournament,
  ]);

  // Gender counts — hide Gender segmented control completely when only 1 gender played
  const { maleCount, femaleCount, hasBothGenders } = useMemo(() => {
    let m = 0;
    let f = 0;
    for (const p of allStandings) {
      if (p.gender === "FEMALE") f++;
      else m++;
    }
    return { maleCount: m, femaleCount: f, hasBothGenders: m > 0 && f > 0 };
  }, [allStandings]);

  const effectiveGenderFilter: "ALL" | "MALE" | "FEMALE" = hasBothGenders ? genderFilter : "ALL";

  const genderScopedStandings = useMemo(() => {
    if (effectiveGenderFilter === "ALL") return allStandings;
    return allStandings.filter((p) => p.gender === effectiveGenderFilter);
  }, [allStandings, effectiveGenderFilter]);

  // Build Division + Amateur Category dropdown options ONLY for configured divisions with >= 1 player
  const divisionOptions = useMemo(() => {
    const rawDivs = Array.isArray((activeTournament as any)?.divisions)
      ? (activeTournament as any).divisions
      : [];
    const configuredDivs = normalizeTournamentDivisions(rawDivs);
    const candidateDivs =
      configuredDivs.length > 0
        ? configuredDivs
        : ["Professional", "Amateur", "Senior", "Junior", "Guest"];

    const opts: Array<{
      id: string;
      label: string;
      shortBadge: string;
      count: number;
      scoringNote: string;
    }> = [];

    for (const div of candidateDivs) {
      const matching = genderScopedStandings.filter((p) =>
        matchesTournamentDivision(p.matchEntry, div)
      );
      if (matching.length === 0) continue;
      const isProDiv = /pro/i.test(div);
      const shortBadge = isProDiv
        ? "PRO"
        : /amateur/i.test(div)
          ? "AM"
          : /senior/i.test(div)
            ? "SNR"
            : /junior/i.test(div)
              ? "JNR"
              : /guest/i.test(div)
                ? "GST"
                : div.slice(0, 3).toUpperCase();
      opts.push({
        id: `DIV:${div}`,
        label: div,
        shortBadge,
        count: matching.length,
        scoringNote: isProDiv ? "Gross Only" : "Gross & Net",
      });

      // Add Amateur handicap sub-categories (Cat 1–4) ONLY if they have >= 1 player
      if (div === "Amateur") {
        const cats = [
          { key: "Category 1", label: "Amateur — Category 1 (HCP 0–5)", badge: "CAT 1" },
          { key: "Category 2", label: "Amateur — Category 2 (HCP 6–12)", badge: "CAT 2" },
          { key: "Category 3", label: "Amateur — Category 3 (HCP 13–20)", badge: "CAT 3" },
          { key: "Category 4", label: "Amateur — Category 4 (HCP 21–28)", badge: "CAT 4" },
        ];
        for (const cat of cats) {
          const catCount = matching.filter(
            (p) => getGolfCategory(p.handicap, p.matchEntry?.user) === cat.key
          ).length;
          if (catCount > 0) {
            opts.push({
              id: `CAT:${cat.key}`,
              label: cat.label,
              shortBadge: cat.badge,
              count: catCount,
              scoringNote: "Handicap Division",
            });
          }
        }
      }
    }

    if (opts.length <= 1) return opts;
    return [
      {
        id: "ALL",
        label: "All Divisions",
        shortBadge: "ALL",
        count: genderScopedStandings.length,
        scoringNote: "Overall Field",
      },
      ...opts,
    ];
  }, [activeTournament, genderScopedStandings]);

  // Auto-reset divisionFilter if switching gender leaves the previous selection empty
  useEffect(() => {
    if (divisionFilter === "ALL") return;
    const stillExists = divisionOptions.some((o) => o.id === divisionFilter);
    if (!stillExists) {
      setDivisionFilter("ALL");
    }
  }, [divisionFilter, divisionOptions]);

  const activeDivisionMeta = useMemo(
    () => divisionOptions.find((o) => o.id === divisionFilter) || divisionOptions[0] || null,
    [divisionOptions, divisionFilter]
  );

  // Recalculate independent tie ranks (1, 2, T3...) for the active Gender + Division slice
  const standings = useMemo<StandingEntry[]>(() => {
    const sliced = genderScopedStandings.filter((p) => {
      if (divisionFilter === "ALL") return true;
      if (divisionFilter.startsWith("DIV:")) {
        return matchesTournamentDivision(p.matchEntry, divisionFilter.slice(4));
      }
      if (divisionFilter.startsWith("CAT:")) {
        return (
          matchesTournamentDivision(p.matchEntry, "Amateur") &&
          getGolfCategory(p.handicap, p.matchEntry?.user) === divisionFilter.slice(4)
        );
      }
      return true;
    });

    const cloned = sliced.map((e) => ({ ...e }));
    const scoreCounts = new Map<number, number>();
    for (const e of cloned) {
      if (e.madeCut !== false && e.displayToPar !== null) {
        scoreCounts.set(e.displayToPar, (scoreCounts.get(e.displayToPar) || 0) + 1);
      }
    }
    let currentRank = 1;
    cloned.forEach((e, idx) => {
      if (e.madeCut === false) {
        e.rankLabel = "MC";
        e.numericRank = 998;
        return;
      }
      if (e.displayToPar === null) {
        e.rankLabel = "—";
        e.numericRank = 999;
        return;
      }
      if (
        idx > 0 &&
        cloned[idx - 1].madeCut !== false &&
        cloned[idx - 1].displayToPar === e.displayToPar
      ) {
        e.numericRank = cloned[idx - 1].numericRank;
      } else {
        currentRank = idx + 1;
        e.numericRank = currentRank;
      }
      const isTied = (scoreCounts.get(e.displayToPar) || 0) > 1;
      e.rankLabel = isTied ? `T${e.numericRank}` : `${e.numericRank}`;
    });
    return cloned;
  }, [genderScopedStandings, divisionFilter]);

  const isSelectedRoundUnstarted =
    typeof selectedTab === "number" && !activeRoundsSet.has(selectedTab) && rawScores.length > 0;

  const leader = useMemo(
    () => standings.find((s) => s.displayToPar !== null) || standings[0] || null,
    [standings]
  );

  const currentUserEntry = useMemo(
    () => standings.find((s) => s.isCurrentUser) || null,
    [standings]
  );

  const tournamentSponsors: Array<{ name: string; tier?: string; url?: string; logoUrl?: string }> =
    useMemo(() => {
      const raw = (activeTournament as any)?.sponsors;
      return Array.isArray(raw) ? raw.filter((s: any) => s?.name) : [];
    }, [activeTournament]);

  const titleSponsor =
    tournamentSponsors.find((s) => /title|presenting|headline/i.test(String(s.tier || ""))) ||
    tournamentSponsors[0] ||
    null;

  const partnerSponsors = useMemo(() => {
    const others = tournamentSponsors.filter((s) => s !== titleSponsor);
    return others.slice(0, 3);
  }, [tournamentSponsors, titleSponsor]);

  const formatLabel = useMemo(() => {
    const raw = String(activeTournament?.format || "STROKE_PLAY").replace(/_/g, " ");
    return raw.toUpperCase();
  }, [activeTournament]);

  const tabHintText = useMemo(() => {
    if (selectedTab === "total") {
      return "Total adds every round together. Tap any player to view their 18-hole scorecard.";
    }
    if (isSelectedRoundUnstarted) {
      return `Round ${selectedTab} hasn't started yet. Scores appear here once players tee off.`;
    }
    const allFinal =
      standings.some((s) => s.displayThru > 0) &&
      standings.every((s) => s.displayThru === 0 || s.isFinal);
    if (allFinal) {
      return `Round ${selectedTab} is complete. Tap any player to view all 18 hole scores.`;
    }
    return `Live Round ${selectedTab} standings. Tap any player to inspect their 18-hole scores.`;
  }, [selectedTab, isSelectedRoundUnstarted, standings]);

  const filteredStandings = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return standings;
    return standings.filter(
      (p) =>
        p.name.toLowerCase().includes(q) ||
        p.club.toLowerCase().includes(q) ||
        p.rankLabel.toLowerCase().includes(q)
    );
  }, [standings, searchQuery]);

  const hasMissedCutPlayers = useMemo(
    () => filteredStandings.some((p) => p.madeCut === false),
    [filteredStandings]
  );

  const firstMissedCutIndex = useMemo(
    () => filteredStandings.findIndex((p) => p.madeCut === false),
    [filteredStandings]
  );

  const toggleRow = (id: string) => {
    setExpandedPlayerId((prev) => (prev === id ? null : id));
  };

  if (targetScreen !== "leaderboard") return null;

  const isTournamentCompleted =
    String(activeTournament?.status || "").toUpperCase() === "COMPLETED" ||
    String(activeTournament?.rawStatus || "").toUpperCase() === "COMPLETED";

  const tabs: Array<{ key: "total" | number; label: string }> = [
    { key: "total", label: "Total" },
    ...Array.from({ length: totalDays }, (_, i) => ({ key: i + 1, label: `R${i + 1}` })),
  ];

  const renderNineHoleGrid = (holes: HoleScoreCell[], totalLabel: "OUT" | "IN") => {
    const parSum = holes.reduce((acc, h) => acc + h.par, 0);
    const played = holes.filter((h) => h.strokes !== null);
    const strokeSum = played.reduce((acc, h) => acc + (h.strokes || 0), 0);

    return (
      <div className="rounded-xl bg-[#fffdf7] border border-[#0f3d2e]/10 overflow-hidden">
        <div className="grid grid-cols-10 text-center">
          {/* Header Row: Hole # */}
          {holes.map((h) => (
            <div
              key={`h-${h.holeNumber}`}
              className="py-2 bg-[#0f3d2e]/[0.05] text-[#0f3d2e]/70 text-[11px] font-bold border-b border-[#0f3d2e]/10"
            >
              {h.holeNumber}
            </div>
          ))}
          <div className="py-2 bg-[#0f3d2e]/12 text-[#0f3d2e] text-[10.5px] font-bold border-b border-[#0f3d2e]/10">
            {totalLabel}
          </div>

          {/* Par Row */}
          {holes.map((h) => (
            <div
              key={`p-${h.holeNumber}`}
              className="py-1.5 text-[#0f3d2e]/50 text-[10.5px] font-medium border-b border-[#0f3d2e]/8"
            >
              {h.par}
            </div>
          ))}
          <div className="py-1.5 bg-[#0f3d2e]/[0.04] text-[#0f3d2e]/75 text-[10.5px] font-semibold border-b border-[#0f3d2e]/8">
            {parSum}
          </div>

          {/* Strokes Row */}
          {holes.map((h) => (
            <div
              key={`s-${h.holeNumber}`}
              className="py-2 flex items-center justify-center"
            >
              <span
                className={`w-6 h-6 inline-flex items-center justify-center text-[12px] tabular-nums ${getHoleBadgeClass(
                  h.strokes,
                  h.par
                )}`}
              >
                {h.strokes ?? "–"}
              </span>
            </div>
          ))}
          <div className="py-2 bg-[#0f3d2e]/[0.05] flex items-center justify-center font-bold text-[12px] text-[#0f3d2e] tabular-nums">
            {played.length > 0 ? strokeSum : "–"}
          </div>
        </div>
      </div>
    );
  };

  return (
    <div className="flex-1 flex flex-col bg-[#f5f1e6] text-[#0f3d2e] h-full relative overflow-hidden">
      {/* 1. Static Pinned Top Bar */}
      <header className="flex items-center justify-between px-4 pt-4 pb-3 shrink-0 bg-[#f5f1e6] border-b border-[#0f3d2e]/8 z-20">
        <button
          type="button"
          onClick={() => (typeof goBack === "function" ? goBack(leaderboardReturnScreen || "hub") : switchScreen(leaderboardReturnScreen || "hub"))}
          className="w-11 h-11 shrink-0 aspect-square rounded-full bg-[#fffdf7] border border-[#0f3d2e]/15 shadow-2xs grid place-items-center text-[#0f3d2e] hover:bg-white hover:border-[#0f3d2e]/30 active:scale-95 transition-all cursor-pointer"
          aria-label="Go back"
        >
          <ArrowLeft className="w-5 h-5 stroke-[2.2]" />
        </button>

        <h2
          className="font-serif text-[18px] font-bold text-[#0f3d2e] tracking-tight"
          style={{ fontFamily: "'Fraunces', Georgia, Cambria, serif" }}
        >
          Leaderboard
        </h2>

        <button
          type="button"
          onClick={() => {
            void fetchFullLeaderboard(false);
            showToast("Leaderboard synced with live scores", "success", "UPDATED");
          }}
          className="inline-flex items-center gap-1.5 bg-[#0f3d2e] text-[#f5f1e6] text-[10px] font-bold tracking-[0.16em] uppercase px-2.5 py-1.5 rounded-full cursor-pointer active:scale-95 transition-transform"
          title="Refresh live leaderboard"
        >
          {!isTournamentCompleted && (
            <span className="w-1.5 h-1.5 rounded-full bg-[#22c55e] animate-pulse" />
          )}
          <span>{isTournamentCompleted ? "FINAL" : "LIVE"}</span>
        </button>
      </header>

      <div className="flex-1 overflow-y-auto scrollbar-hide pt-3 pb-6">
      {/* 2. Tournament Event Card with Title Sponsor */}
      <section className="px-4">
        <div className="bg-[#fffdf7] rounded-[24px] shadow-md shadow-[#0f3d2e]/8 border border-[#0f3d2e]/6 p-5">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[10px] font-bold tracking-[0.16em] text-[#1f6b4f] uppercase">
              ROUND {currentRoundNumber} OF {totalDays} · {formatLabel}
            </span>
            {isFetching && <Loader2 className="w-3.5 h-3.5 animate-spin text-[#1f6b4f]" />}
          </div>

          <h1
            className="font-serif text-[23px] leading-tight font-bold text-[#0f3d2e] mt-2"
            style={{ fontFamily: "'Fraunces', Georgia, Cambria, serif" }}
          >
            {formatTitleCase(activeTournament?.name || "Championship Tournament")}
          </h1>

          <p className="text-[13px] text-[#0f3d2e]/60 mt-1">
            Showing {standings.length} {standings.length === 1 ? "player" : "players"}
            {activeTournament?.coursePar ? ` · Par ${activeTournament.coursePar}` : ""}
            {lastUpdatedAt
              ? ` · Updated ${lastUpdatedAt.toLocaleTimeString([], { hour: "numeric", minute: "2-digit" })}`
              : ""}
          </p>

          {/* Nested Title Sponsor / Host Club Bar */}
          {(() => {
            const badgeLogo =
              titleSponsor?.logoUrl ||
              activeTournament?.clubLogo ||
              (activeTournament as any)?.organizerLogo ||
              (activeTournament as any)?.club?.logoUrl ||
              (activeTournament as any)?.course?.coverImage ||
              null;
            const badgeName =
              titleSponsor?.name ||
              activeTournament?.organizerClub ||
              activeTournament?.clubName ||
              "Openclub Golf Championship";
            return (
              <div className="mt-4 flex items-center gap-3 rounded-2xl bg-[#f5f1e6] p-3">
                <div className="w-12 h-12 rounded-full bg-white border border-[#0f3d2e]/10 flex items-center justify-center shrink-0 overflow-hidden p-2">
                  <SmartImage
                    src={badgeLogo}
                    alt={badgeName}
                    shimmerTheme="editorial"
                    className="w-full h-full object-contain rounded-full"
                    fallback={
                      <span className="w-full h-full rounded-full bg-[#0f3d2e] text-[#c9f26b] grid place-items-center font-serif font-bold text-[14px]">
                        {getTwoInitials(badgeName)}
                      </span>
                    }
                  />
                </div>
                <div className="flex-1 min-w-0">
                  <div className="text-[10px] font-bold tracking-[0.14em] text-[#0f3d2e]/50 uppercase">
                    {titleSponsor ? "PRESENTED BY" : "HOST CLUB"}
                  </div>
                  <div className="text-[14px] font-bold text-[#0f3d2e] truncate">
                    {badgeName}
                  </div>
                </div>
                {titleSponsor?.url ? (
                  <a
                    href={titleSponsor.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#1f6b4f] hover:text-[#0f3d2e] no-underline shrink-0"
                  >
                    <span>Visit</span>
                    <ExternalLink className="w-3 h-3" />
                  </a>
                ) : (
                  <button
                    type="button"
                    onClick={() => switchScreen("tournament-details")}
                    className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#1f6b4f] hover:text-[#0f3d2e] cursor-pointer shrink-0"
                  >
                    <span>Details</span>
                    <ExternalLink className="w-3 h-3" />
                  </button>
                )}
              </div>
            );
          })()}
        </div>
      </section>

      {/* 3. Round / Day Segmented Tabs */}
      <section className="px-4 mt-5">
        <div
          role="tablist"
          className="grid gap-1 p-1 rounded-2xl bg-[#0f3d2e]/[0.06]"
          style={{ gridTemplateColumns: `repeat(${tabs.length}, minmax(0, 1fr))` }}
        >
          {tabs.map((tab) => {
            const isActive = selectedTab === tab.key;
            return (
              <button
                key={String(tab.key)}
                type="button"
                role="tab"
                aria-selected={isActive}
                onClick={() => {
                  setSelectedTab(tab.key);
                  setExpandedRoundByPlayer({});
                }}
                className={`py-2.5 rounded-xl text-[12px] font-bold transition-all cursor-pointer ${
                  isActive
                    ? "bg-[#0f3d2e] text-[#f5f1e6] shadow-xs"
                    : "text-[#0f3d2e]/60 hover:text-[#0f3d2e]"
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>
        <p className="text-[12px] text-[#0f3d2e]/60 mt-2 px-1 leading-snug">{tabHintText}</p>
      </section>

      {/* 3.5 Gender Segmented Control + Division Dropdown Selector (with matching skeleton while loading) */}
      {!hasLoadedFromApi && (isFetching || isLoadingLeaderboard) ? (
        <section className="px-4 mt-4 space-y-2.5 animate-pulse">
          <div className="grid grid-cols-3 h-11 rounded-xl bg-[#fffdf7] border border-[#0f3d2e]/10 overflow-hidden divide-x divide-[#0f3d2e]/8">
            <div className="bg-[#0f3d2e]/15" />
            <div className="bg-[#fffdf7]" />
            <div className="bg-[#fffdf7]" />
          </div>
          <div className="w-full h-12 px-4 rounded-xl bg-[#fffdf7] border border-[#0f3d2e]/10 flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <div className="w-10 h-5 rounded-md bg-[#c9f26b]/60" />
              <div className="w-36 h-3.5 rounded bg-[#0f3d2e]/12" />
            </div>
            <div className="w-4 h-4 rounded bg-[#0f3d2e]/10" />
          </div>
          <div className="rounded-[24px] bg-[#0f3d2e]/90 p-5 flex items-center justify-between gap-4">
            <div className="space-y-2.5 flex-1">
              <div className="h-2.5 w-32 rounded bg-[#c9f26b]/35" />
              <div className="h-5 w-44 rounded bg-white/20" />
              <div className="h-3 w-28 rounded bg-white/15" />
            </div>
            <div className="w-14 h-11 rounded-xl bg-white/15 shrink-0" />
          </div>
        </section>
      ) : hasLoadedFromApi && (hasBothGenders || divisionOptions.length > 1) ? (
        <section className="px-4 mt-4 space-y-2.5">
          {hasBothGenders && (
            <div
              role="tablist"
              aria-label="Filter by gender"
              className="grid grid-cols-3 h-11 rounded-xl bg-[#fffdf7] border border-[#0f3d2e]/15 overflow-hidden divide-x divide-[#0f3d2e]/10 shadow-2xs"
            >
              {(
                [
                  { id: "ALL", label: `All (${allStandings.length})` },
                  { id: "MALE", label: `Men (${maleCount})` },
                  { id: "FEMALE", label: `Ladies (${femaleCount})` },
                ] as const
              ).map((tab) => {
                const isActive = effectiveGenderFilter === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    role="tab"
                    aria-selected={isActive}
                    onClick={() => setGenderFilter(tab.id)}
                    className={`h-full text-[13px] transition-colors cursor-pointer ${
                      isActive
                        ? "bg-[#0f3d2e] text-[#f5f1e6] font-semibold"
                        : "bg-[#fffdf7] text-[#0f3d2e]/70 font-medium hover:text-[#0f3d2e]"
                    }`}
                  >
                    {tab.label}
                  </button>
                );
              })}
            </div>
          )}

          {divisionOptions.length > 1 && activeDivisionMeta && (
            <button
              type="button"
              onClick={() => setShowDivisionSheet(true)}
              className="w-full h-12 px-4 rounded-xl bg-[#fffdf7] border border-[#1f6b4f]/35 shadow-2xs flex items-center justify-between gap-2 cursor-pointer active:scale-[0.99] transition-all"
              aria-label="Select division"
            >
              <div className="flex items-center gap-2.5 min-w-0">
                <span className="px-2 py-0.5 rounded-md bg-[#c9f26b] text-[#0f3d2e] text-[10.5px] font-extrabold tracking-wide shrink-0">
                  {activeDivisionMeta.shortBadge}
                </span>
                <span className="text-[13.5px] font-semibold text-[#0f3d2e] truncate">
                  {activeDivisionMeta.label}
                </span>
                <span className="text-[12px] text-[#0f3d2e]/55 shrink-0">
                  ({activeDivisionMeta.count})
                </span>
              </div>
              <ChevronDown className="w-4 h-4 text-[#0f3d2e]/70 shrink-0" />
            </button>
          )}
        </section>
      ) : null}

      {/* 4. Dark Hero CURRENT LEADER Card */}
      {!isSelectedRoundUnstarted && leader && leader.displayToPar !== null && (
        <section className="px-4 mt-4">
          <div className="rounded-[24px] bg-[#0f3d2e] text-[#f5f1e6] p-5 relative overflow-hidden shadow-lg shadow-[#0f3d2e]/15">
            <div className="absolute -right-10 -top-10 w-36 h-36 rounded-full bg-[#c9f26b]/12 pointer-events-none" />
            <div className="relative flex items-center justify-between gap-4">
              <div className="min-w-0">
                <span className="text-[10px] font-bold tracking-[0.16em] text-[#c9f26b] uppercase block">
                  {(() => {
                    const scopePrefix =
                      divisionFilter !== "ALL" && activeDivisionMeta
                        ? `${effectiveGenderFilter === "MALE" ? "MEN'S " : effectiveGenderFilter === "FEMALE" ? "LADIES' " : ""}${activeDivisionMeta.label.toUpperCase()} `
                        : effectiveGenderFilter === "MALE"
                          ? "MEN'S "
                          : effectiveGenderFilter === "FEMALE"
                            ? "LADIES' "
                            : "";
                    if (selectedTab !== "total") return `${scopePrefix}ROUND ${selectedTab} LEADER`;
                    return isTournamentCompleted ? `${scopePrefix}WINNER` : `${scopePrefix}LEADER`;
                  })()}
                </span>
                <div
                  className="font-serif text-[20px] font-bold text-[#f5f1e6] mt-1 flex items-center gap-2.5 min-w-0"
                  style={{ fontFamily: "'Fraunces', Georgia, Cambria, serif" }}
                >
                  <CountryFlag iso={leader.countryIso} className="w-5 h-[15px]" />
                  <span className="truncate">{leader.name}</span>
                </div>
                <div className="text-[12px] text-[#f5f1e6]/70 mt-0.5 truncate">
                  {leader.club ? `${leader.club} · ` : ""}
                  {leader.isFinal
                    ? "Final"
                    : leader.displayThru > 0
                      ? `Thru ${leader.displayThru}`
                      : "Not started"}
                </div>
              </div>
              <div
                className={`font-serif text-[44px] font-bold leading-none tabular-nums shrink-0 ${getScoreTextColor(
                  leader.displayToPar,
                  true
                )}`}
                style={{ fontFamily: "'Fraunces', Georgia, Cambria, serif" }}
              >
                {formatToPar(leader.displayToPar)}
              </div>
            </div>

            {currentUserEntry && currentUserEntry.displayToPar !== null && (
              <div className="relative mt-4 rounded-2xl bg-[#f5f1e6]/10 px-3 py-2.5 flex items-center gap-2 text-[12px] font-semibold text-[#f5f1e6]">
                <UserCheck className="w-3.5 h-3.5 text-[#c9f26b] shrink-0" />
                <span className="truncate">
                  {currentUserEntry.id === leader.id
                    ? `You're ${currentUserEntry.rankLabel} · Leading the field`
                    : (() => {
                        const behind =
                          (currentUserEntry.displayToPar ?? 0) - (leader.displayToPar ?? 0);
                        return `You're ${currentUserEntry.rankLabel} · ${
                          behind === 0
                            ? "Tied for the lead"
                            : `${behind} ${behind === 1 ? "shot" : "shots"} behind the leader`
                        }`;
                      })()}
                </span>
              </div>
            )}
          </div>
        </section>
      )}

      {/* 5. Standings Section */}
      <section className="px-4 mt-6">
        {/* Player Search Bar (above Standings & How to read) */}
        {!isSelectedRoundUnstarted && hasLoadedFromApi && standings.length > 0 && (
          <div className="mb-4 flex items-center gap-2.5 rounded-2xl bg-[#fffdf7] border border-[#0f3d2e]/10 px-3.5 py-2.5 shadow-2xs focus-within:border-[#1f6b4f]/50 transition-colors">
            <Search className="w-4 h-4 text-[#0f3d2e]/45 shrink-0" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search player name or club..."
              className="flex-1 bg-transparent text-[13.5px] text-[#0f3d2e] placeholder:text-[#0f3d2e]/40 focus:outline-none min-w-0"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery("")}
                className="w-5 h-5 rounded-full bg-[#0f3d2e]/10 text-[#0f3d2e]/70 hover:bg-[#0f3d2e]/20 grid place-items-center shrink-0 cursor-pointer"
                aria-label="Clear search"
              >
                <X className="w-3 h-3" />
              </button>
            )}
          </div>
        )}

        <div className="flex items-center justify-between mb-3">
          <span className="text-[10px] font-bold tracking-[0.16em] text-[#0f3d2e]/50 uppercase">
            STANDINGS
          </span>
          <button
            type="button"
            onClick={() => setShowHelp(true)}
            className="inline-flex items-center gap-1.5 text-[12px] font-bold text-[#1f6b4f] hover:text-[#0f3d2e] cursor-pointer"
          >
            <HelpCircle className="w-3.5 h-3.5" />
            <span>How to read</span>
          </button>
        </div>

        {/* Empty State for Unstarted Future Rounds */}
        {isSelectedRoundUnstarted ? (
          <div className="rounded-[24px] bg-[#fffdf7] border border-dashed border-[#0f3d2e]/20 p-6 text-center">
            <div className="w-12 h-12 mx-auto rounded-2xl bg-[#c9f26b] border border-[#0f3d2e]/10 grid place-items-center text-[#0f3d2e]">
              <Clock className="w-5 h-5" />
            </div>
            <h3
              className="font-serif text-[18px] font-bold text-[#0f3d2e] mt-3 normal-case"
              style={{ fontFamily: "'Fraunces', Georgia, Cambria, serif", textTransform: "none" }}
            >
              {`Round ${selectedTab} hasn't started`}
            </h3>
            <p className="text-[13px] text-[#0f3d2e]/60 mt-1 leading-relaxed normal-case" style={{ textTransform: "none" }}>
              {`Scores for Round ${selectedTab} will appear here as soon as players tee off.`}
            </p>
          </div>
        ) : !hasLoadedFromApi || ((isLoadingLeaderboard || isFetching) && standings.length === 0) ? (
          <div className="space-y-2.5">
            {[1, 2, 3, 4].map((i) => (
              <div
                key={i}
                className="rounded-2xl bg-[#fffdf7] border border-[#0f3d2e]/6 px-3.5 py-3.5 flex items-center gap-3 animate-pulse"
              >
                <div className="w-5 h-4 rounded bg-[#0f3d2e]/10 shrink-0" />
                <div className="w-10 h-10 rounded-full bg-[#0f3d2e]/10 shrink-0" />
                <div className="flex-1 space-y-2">
                  <div className="h-3.5 w-32 rounded bg-[#0f3d2e]/12" />
                  <div className="h-2.5 w-24 rounded bg-[#0f3d2e]/8" />
                </div>
                <div className="space-y-1.5 text-right">
                  <div className="h-4 w-8 rounded bg-[#0f3d2e]/12 ml-auto" />
                  <div className="h-2.5 w-12 rounded bg-[#0f3d2e]/8 ml-auto" />
                </div>
              </div>
            ))}
          </div>
        ) : standings.length === 0 ? (
          <div className="rounded-[24px] bg-[#fffdf7] border border-dashed border-[#0f3d2e]/20 p-6 text-center">
            <div className="w-12 h-12 mx-auto rounded-2xl bg-[#c9f26b] border border-[#0f3d2e]/10 grid place-items-center text-[#0f3d2e]">
              <Award className="w-5 h-5" />
            </div>
            <h3
              className="font-serif text-[18px] font-bold text-[#0f3d2e] mt-3"
              style={{ fontFamily: "'Fraunces', Georgia, Cambria, serif" }}
            >
              No Standings Yet
            </h3>
            <p className="text-[13px] text-[#0f3d2e]/60 mt-1">
              No players or scores have been recorded for this tournament yet.
            </p>
          </div>
        ) : filteredStandings.length === 0 ? (
          <div className="rounded-[24px] bg-[#fffdf7] border border-dashed border-[#0f3d2e]/20 p-6 text-center">
            <p className="text-[13.5px] font-semibold text-[#0f3d2e]">
              No players match &ldquo;{searchQuery}&rdquo;
            </p>
            <button
              type="button"
              onClick={() => setSearchQuery("")}
              className="mt-2 text-[12px] font-bold text-[#1f6b4f] hover:text-[#0f3d2e] cursor-pointer"
            >
              Clear search
            </button>
          </div>
        ) : (
          /* Standings Rows */
          <div className="space-y-2.5">
            {filteredStandings.map((player, idx) => {
              const isExpanded = expandedPlayerId === player.id;
              const isMissedCut = player.madeCut === false;
              const showCutLineBefore =
                hasMissedCutPlayers && firstMissedCutIndex === idx && idx > 0;

              // Determine which round (R1..Rx) 18-hole scorecard to show in the expanded player dropdown
              const defaultRoundForTotal = (() => {
                for (let d = 1; d <= totalDays; d++) {
                  if (player.rounds[d]?.holesPlayed > 0) return d;
                }
                return 1;
              })();

              const activeDropdownDay =
                expandedRoundByPlayer[player.id] ??
                (typeof selectedTab === "number"
                  ? selectedTab
                  : defaultRoundForTotal);
              const roundData = player.rounds[activeDropdownDay];
              const frontNine = roundData?.holes.slice(0, 9) || [];
              const backNine = roundData?.holes.slice(9, 18) || [];

              return (
                <React.Fragment key={player.id}>
                  {showCutLineBefore && (
                    <div className="py-1.5 flex items-center gap-2.5">
                      <div className="flex-1 border-t-2 border-dashed border-rose-300/80" />
                      <span className="text-[10px] font-bold uppercase tracking-[0.16em] px-2.5 py-1 rounded-full bg-rose-50 text-rose-600 border border-rose-200/80 shrink-0">
                        Missed Cut Line
                      </span>
                      <div className="flex-1 border-t-2 border-dashed border-rose-300/80" />
                    </div>
                  )}
                  <div
                    className={`rounded-2xl border transition-all overflow-hidden ${
                      isMissedCut
                        ? "bg-[#fffdf7]/70 border-rose-200/60 opacity-85"
                        : player.isCurrentUser
                          ? "bg-[#1f6b4f]/[0.08] border-[#1f6b4f]/30"
                          : "bg-[#fffdf7] border-[#0f3d2e]/6 shadow-2xs"
                    }`}
                  >
                    {/* Main Row */}
                    <button
                      type="button"
                      onClick={() => toggleRow(player.id)}
                      className="w-full px-3.5 py-3 flex items-center gap-2.5 text-left active:scale-[0.985] transition-transform cursor-pointer"
                    >
                      {/* Rank / MC */}
                      {isMissedCut ? (
                        <span className="text-[10px] font-bold uppercase px-1.5 py-0.5 rounded-md bg-rose-50 text-rose-600 border border-rose-200/70 w-7 text-center shrink-0">
                          MC
                        </span>
                      ) : (
                        <span
                          className="font-serif text-[14px] font-bold text-[#0f3d2e] w-6 text-center shrink-0 tabular-nums"
                          style={{ fontFamily: "'Fraunces', Georgia, Cambria, serif" }}
                        >
                          {player.rankLabel}
                        </span>
                      )}

                      {/* Avatar (Unified Deep Forest #0f3d2e circle with crisp white initials) */}
                      <div className="w-10 h-10 rounded-full bg-[#0f3d2e] text-white font-bold text-[12px] grid place-items-center shrink-0 overflow-hidden uppercase select-none">
                        <SmartImage
                          src={player.avatar}
                          alt={player.name}
                          shimmerTheme="editorial"
                          className="w-full h-full object-cover"
                          fallback={<span>{player.initials}</span>}
                        />
                      </div>

                    {/* Player Name & Meta */}
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 min-w-0">
                        <CountryFlag iso={player.countryIso} className="w-[18px] h-[13px]" />
                        <span className="text-[14px] font-bold text-[#0f3d2e] truncate">
                          {player.name}
                        </span>
                        {player.isCurrentUser && (
                          <span className="text-[9.5px] font-bold uppercase tracking-wider px-1.5 py-0.5 rounded-md bg-[#1f6b4f] text-[#fffdf7] shrink-0">
                            YOU
                          </span>
                        )}
                      </div>
                      <div className="flex items-center gap-1 text-[11.5px] text-[#0f3d2e]/60 mt-0.5 min-w-0">
                        {player.club && (
                          <>
                            <span className="truncate">{player.club}</span>
                            <span className="shrink-0">·</span>
                          </>
                        )}
                        <span className="shrink-0 font-medium">
                          HCP {formatHandicap(player.handicap, "0.0")}
                        </span>
                      </div>
                    </div>

                    {/* Score + Thru */}
                    <div className="text-right shrink-0">
                      <div
                        className={`font-serif text-[19px] font-bold leading-none tabular-nums ${getScoreTextColor(
                          player.displayToPar,
                          false
                        )}`}
                        style={{ fontFamily: "'Fraunces', Georgia, Cambria, serif" }}
                      >
                        {formatToPar(player.displayToPar)}
                      </div>
                      <div className="text-[10.5px] text-[#0f3d2e]/55 mt-1 font-medium">
                        {player.displayThru === 0
                          ? "Not started"
                          : player.isFinal
                            ? "Final"
                            : `Thru ${player.displayThru}`}
                      </div>
                    </div>

                    {/* Chevron */}
                    <ChevronDown
                      className={`w-4 h-4 text-[#0f3d2e]/35 shrink-0 transition-transform duration-200 ${
                        isExpanded ? "rotate-180 text-[#1f6b4f]" : ""
                      }`}
                    />
                  </button>

                  {/* Expanded 18-Hole Round Scorecard Dropdown */}
                  {isExpanded && (
                    <div className="px-3 pb-3.5 pt-0.5">
                      <div className="rounded-xl bg-[#f5f1e6] p-3 space-y-2.5 border border-[#0f3d2e]/8">
                        {/* Per-Player Round Switcher Tabs (R1..Rx) */}
                        {totalDays > 1 && (
                          <div
                            className="grid gap-1 p-1 rounded-xl bg-[#0f3d2e]/[0.06]"
                            style={{ gridTemplateColumns: `repeat(${totalDays}, minmax(0, 1fr))` }}
                          >
                            {Array.from({ length: totalDays }, (_, i) => i + 1).map((dayNum) => {
                              const rStats = player.rounds[dayNum];
                              const hasScore = Boolean(rStats && rStats.holesPlayed > 0);
                              const isRoundActive = activeDropdownDay === dayNum;
                              return (
                                <button
                                  key={`p-r-${dayNum}`}
                                  type="button"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    setExpandedRoundByPlayer((prev) => ({
                                      ...prev,
                                      [player.id]: dayNum,
                                    }));
                                  }}
                                  className={`py-1.5 px-1 rounded-lg text-[11.5px] font-semibold transition-all cursor-pointer flex items-center justify-center ${
                                    isRoundActive
                                      ? "bg-[#0f3d2e] text-[#f5f1e6] shadow-xs"
                                      : hasScore
                                        ? "text-[#0f3d2e]/75 hover:text-[#0f3d2e]"
                                        : "text-[#0f3d2e]/35 hover:text-[#0f3d2e]/55"
                                  }`}
                                >
                                  R{dayNum}
                                </button>
                              );
                            })}
                          </div>
                        )}

                        {/* Dropdown Header: Selected Round + Round Summary */}
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-[11.5px] font-bold uppercase tracking-[0.1em] text-[#1f6b4f]">
                            Round {activeDropdownDay} · 18 Holes
                          </span>
                          {roundData && roundData.holesPlayed > 0 && (
                            <span className="text-[12px] font-bold text-[#0f3d2e] bg-[#fffdf7] border border-[#0f3d2e]/12 px-2.5 py-0.5 rounded-full tabular-nums">
                              {roundData.totalStrokes} ({formatToPar(roundData.toPar)})
                            </span>
                          )}
                        </div>

                        {roundData && roundData.holesPlayed > 0 ? (
                          <div className="space-y-2.5">
                            {renderNineHoleGrid(frontNine, "OUT")}
                            {renderNineHoleGrid(backNine, "IN")}
                          </div>
                        ) : (
                          <div className="rounded-xl bg-[#fffdf7] border border-dashed border-[#0f3d2e]/15 py-3 px-3 text-center text-[12px] text-[#0f3d2e]/60">
                            No hole scores recorded for Round {activeDropdownDay} yet.
                          </div>
                        )}
                      </div>
                    </div>
                  )}
                  </div>
                </React.Fragment>
              );
            })}
          </div>
        )}
      </section>

      {/* 6. Official Partners (only when tournament has sponsors configured) */}
      {partnerSponsors.length > 0 && (
        <section className="px-4 mt-7">
          <div className="text-center text-[10px] font-bold tracking-[0.16em] text-[#0f3d2e]/50 uppercase">
            OFFICIAL PARTNERS
          </div>
          <div
            className="grid gap-2.5 mt-3"
            style={{
              gridTemplateColumns: `repeat(${Math.min(3, partnerSponsors.length)}, minmax(0, 1fr))`,
            }}
          >
            {partnerSponsors.map((sp, i) => (
              <div
                key={`${sp.name}-${i}`}
                className="rounded-2xl bg-[#fffdf7] border border-[#0f3d2e]/6 p-3 text-center flex flex-col items-center justify-center gap-1.5"
              >
                {sp.logoUrl ? (
                  <img src={resolveMediaUrl(sp.logoUrl)} alt={sp.name} loading="lazy" decoding="async" className="w-6 h-6 object-contain" />
                ) : (
                  <Sparkles className="w-4 h-4 text-[#1f6b4f]" />
                )}
                <span className="text-[11px] font-bold text-[#0f3d2e] truncate w-full">
                  {sp.name}
                </span>
              </div>
            ))}
          </div>
        </section>
      )}
      </div>

      {/* How to Read Editorial Bottom Drawer Sheet */}
      {showHelp && (
        <div
          className="absolute inset-0 z-50 bg-[#0F172A]/50 backdrop-blur-[2px] flex flex-col justify-end animate-in fade-in duration-150"
          style={{ textTransform: "none" }}
          onClick={() => setShowHelp(false)}
        >
          <div
            className="w-full max-w-[560px] mx-auto max-h-[85%] flex flex-col rounded-t-[28px] bg-[#fffdf7] border-t border-[#0f3d2e]/12 shadow-2xl overflow-hidden animate-in slide-in-from-bottom duration-200"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Drag Handle */}
            <div className="w-10 h-1 rounded-full bg-[#0f3d2e]/15 mx-auto mt-3 shrink-0" />

            {/* Header */}
            <div className="px-5 py-4 border-b border-[#0f3d2e]/10 flex items-center justify-between gap-3 shrink-0">
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-10 h-10 rounded-xl bg-[#c9f26b] border border-[#0f3d2e]/10 text-[#0f3d2e] grid place-items-center shrink-0">
                  <HelpCircle className="w-5 h-5" />
                </div>
                <div className="min-w-0">
                  <h3
                    className="font-serif text-[18px] font-bold text-[#0f3d2e] leading-snug"
                    style={{ fontFamily: "'Fraunces', Georgia, Cambria, serif" }}
                  >
                    How to read the board
                  </h3>
                  <p className="text-[12.5px] text-[#0f3d2e]/60 mt-0.5">
                    Quick guide to golf scoring &amp; badges
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowHelp(false)}
                className="w-9 h-9 rounded-xl border border-[#0f3d2e]/12 bg-white hover:bg-[#f5f1e6] grid place-items-center text-[#0f3d2e]/70 shrink-0 cursor-pointer"
                aria-label="Close guide"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Body */}
            <div className="px-5 py-5 overflow-y-auto space-y-4 text-[13.5px]">
              <div className="rounded-2xl bg-white border border-[#0f3d2e]/10 divide-y divide-[#0f3d2e]/8">
                <div className="p-3.5 flex gap-3">
                  <span className="w-14 shrink-0 font-bold text-[#1f6b4f]">Pos</span>
                  <p className="text-[#0f3d2e]/75 leading-relaxed">
                    Player rank on the board. <strong className="text-[#0f3d2e]">T</strong> means tied for that position, and{" "}
                    <strong className="text-rose-600">MC</strong> means missed the tournament cut.
                  </p>
                </div>
                <div className="p-3.5 flex gap-3">
                  <span className="w-14 shrink-0 font-bold text-[#1f6b4f]">Score</span>
                  <p className="text-[#0f3d2e]/75 leading-relaxed">
                    <strong className="text-[#0f3d2e]">E</strong> is even par.{" "}
                    <strong className="text-[#1f6b4f]">−2</strong> is 2 under par (better).{" "}
                    <strong className="text-orange-600">+1</strong> is 1 over par.
                  </p>
                </div>
                <div className="p-3.5 flex gap-3">
                  <span className="w-14 shrink-0 font-bold text-[#1f6b4f]">Thru</span>
                  <p className="text-[#0f3d2e]/75 leading-relaxed">
                    How many holes the player has completed in the selected round.{" "}
                    <strong className="text-[#0f3d2e]">Final</strong> means all 18 holes are finished.
                  </p>
                </div>
              </div>

              <div className="rounded-2xl bg-[#f5f1e6] border border-[#0f3d2e]/8 p-4">
                <div className="text-[11px] font-bold uppercase tracking-[0.14em] text-[#0f3d2e]/55 mb-3">
                  18-Hole Scorecard Key
                </div>
                <div className="grid grid-cols-2 gap-2.5 text-[12.5px]">
                  <div className="flex items-center gap-2">
                    <span className="w-6 h-6 rounded-full bg-[#c9f26b] text-[#0f3d2e] ring-1 ring-[#0f3d2e]/30 font-bold text-[11px] grid place-items-center">
                      3
                    </span>
                    <span className="text-[#0f3d2e]/80 font-medium">Eagle or better (−2)</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="w-6 h-6 rounded-full bg-[#1f6b4f] text-white font-bold text-[11px] grid place-items-center">
                      3
                    </span>
                    <span className="text-[#0f3d2e]/80 font-medium">Birdie (−1)</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="w-6 h-6 text-[#0f3d2e] font-semibold text-[12px] grid place-items-center">
                      4
                    </span>
                    <span className="text-[#0f3d2e]/80 font-medium">Par (E)</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="w-6 h-6 rounded-md bg-orange-100 text-orange-700 font-semibold text-[11px] grid place-items-center">
                      5
                    </span>
                    <span className="text-[#0f3d2e]/80 font-medium">Bogey (+1)</span>
                  </div>
                  <div className="flex items-center gap-2 col-span-2">
                    <span className="w-6 h-6 rounded-md bg-rose-100 text-rose-700 font-bold text-[11px] grid place-items-center">
                      6
                    </span>
                    <span className="text-[#0f3d2e]/80 font-medium">Double bogey or worse (+2)</span>
                  </div>
                </div>
              </div>
            </div>

            {/* Footer */}
            <div className="px-5 py-4 border-t border-[#0f3d2e]/10 bg-[#fffdf7] shrink-0">
              <button
                type="button"
                onClick={() => setShowHelp(false)}
                className="w-full h-12 rounded-full bg-[#0f3d2e] hover:bg-[#1f6b4f] text-white text-[14.5px] font-semibold cursor-pointer transition-colors"
              >
                Got it
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Division Selector Bottom Sheet */}
      {showDivisionSheet && (
        <div
          className="absolute inset-0 z-50 bg-[#0f3d2e]/55 backdrop-blur-[2px] flex flex-col justify-end"
          onClick={() => setShowDivisionSheet(false)}
        >
          <div
            className="w-full max-w-[560px] mx-auto max-h-[75%] rounded-t-[28px] bg-[#fffdf7] border-t border-[#0f3d2e]/10 shadow-2xl flex flex-col overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-5 py-4 border-b border-[#0f3d2e]/10 flex items-center justify-between gap-3 shrink-0">
              <div>
                <span className="text-[10px] font-bold uppercase tracking-[0.16em] text-[#1f6b4f] block">
                  {effectiveGenderFilter === "MALE"
                    ? "MEN'S DIVISIONS"
                    : effectiveGenderFilter === "FEMALE"
                      ? "LADIES' DIVISIONS"
                      : "TOURNAMENT DIVISIONS"}
                </span>
                <h3
                  className="font-serif text-[19px] font-bold text-[#0f3d2e] leading-tight mt-0.5"
                  style={{ fontFamily: "'Fraunces', Georgia, Cambria, serif" }}
                >
                  Select Division Standings
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setShowDivisionSheet(false)}
                className="w-9 h-9 rounded-full bg-[#f5f1e6] border border-[#0f3d2e]/12 flex items-center justify-center text-[#0f3d2e] cursor-pointer"
                aria-label="Close"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto px-4 py-3 space-y-2">
              {divisionOptions.map((opt) => {
                const isSelected = (activeDivisionMeta?.id || "ALL") === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => {
                      setDivisionFilter(opt.id);
                      setShowDivisionSheet(false);
                    }}
                    className={`w-full px-4 py-3.5 rounded-2xl border flex items-center justify-between gap-3 text-left transition-all cursor-pointer ${
                      isSelected
                        ? "bg-[#0f3d2e] border-[#0f3d2e] text-[#f5f1e6] shadow-xs"
                        : "bg-[#f5f1e6]/60 border-[#0f3d2e]/10 text-[#0f3d2e] hover:border-[#1f6b4f]/35"
                    }`}
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <span
                        className={`px-2 py-1 rounded-lg text-[10.5px] font-extrabold tracking-wide shrink-0 ${
                          isSelected
                            ? "bg-[#c9f26b] text-[#0f3d2e]"
                            : "bg-[#c9f26b]/70 text-[#0f3d2e]"
                        }`}
                      >
                        {opt.shortBadge}
                      </span>
                      <div className="min-w-0">
                        <div className="text-[14px] font-semibold truncate">{opt.label}</div>
                        <div
                          className={`text-[11.5px] mt-0.5 ${
                            isSelected ? "text-[#f5f1e6]/70" : "text-[#0f3d2e]/55"
                          }`}
                        >
                          {opt.count} {opt.count === 1 ? "player" : "players"} · {opt.scoringNote}
                        </div>
                      </div>
                    </div>
                    {isSelected && (
                      <span className="w-6 h-6 rounded-full bg-[#c9f26b] text-[#0f3d2e] flex items-center justify-center shrink-0">
                        <Check className="w-3.5 h-3.5 stroke-[2.8]" />
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
