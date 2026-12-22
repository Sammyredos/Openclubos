"use client";

import React, { useEffect, useMemo, useState } from "react";
import { ArrowLeft } from "lucide-react";
import {
  ArrowLeftIcon,
  ArrowRightIcon,
  CalendarDaysIcon,
  ChevronDownIcon,
  ChevronRightIcon,
  ClipboardDocumentIcon,
  FlagIcon,
  PlusIcon,
  TrophyIcon,
  XMarkIcon,
} from "@heroicons/react/24/solid";
import { formatTitleCase } from "@/lib/utils";
import { getGroupings } from "@/lib/api/tournaments";
import {
  playGolfApi,
  getCachedPlayGolfSessions,
  fetchMyPlayGolfSessionsShared,
  subscribePlayGolfSessions,
  removeCachedMiniTournament,
  removeCachedCasualRound,
} from "@/lib/api/play-golf";
import { SmartImage } from "@/components/ui/smart-image";
import { getTwoInitials } from "../../_lib/helpers";
import { useAutoRevealCount } from "../../_lib/use-auto-reveal";
import {
  MiniPlayerScorecardModal,
  formatToParShort,
  getToParColorClass,
} from "../MiniPlayerScorecardModal";

function getDateParts(rawDate?: string | null): { month: string; day: string; daysUntil: number | null } {
  if (!rawDate) return { month: "TBD", day: "—", daysUntil: null };
  const d = new Date(rawDate);
  if (isNaN(d.getTime())) return { month: "TBD", day: "—", daysUntil: null };
  const month = d.toLocaleString("en-US", { month: "short" }).toUpperCase();
  const day = String(d.getDate()).padStart(2, "0");
  const diffDays = Math.ceil((d.getTime() - Date.now()) / (1000 * 60 * 60 * 24));
  return { month, day, daysUntil: diffDays };
}

function formatTeeTimeLabel(raw?: string | null): string | null {
  if (!raw) return null;
  const trimmed = String(raw).trim();
  if (!trimmed) return null;
  // Already formatted clock string like "07:20 AM" or "7:20"
  if (/^\d{1,2}:\d{2}(\s*[AP]M)?$/i.test(trimmed)) {
    const match = trimmed.match(/^(\d{1,2}):(\d{2})(?:\s*([AP]M))?$/i);
    if (!match) return trimmed;
    let h = parseInt(match[1], 10);
    const m = match[2];
    const suffix = match[3] ? match[3].toUpperCase() : h >= 12 ? "PM" : "AM";
    if (!match[3]) {
      h = h % 12 || 12;
    }
    return `${h}:${m} ${suffix}`;
  }
  const d = new Date(trimmed);
  if (isNaN(d.getTime())) return null;
  // Backend stores organizer tee times using setUTCHours(h, m), so format in UTC to preserve exact wall-clock time
  return d.toLocaleTimeString("en-US", {
    hour: "numeric",
    minute: "2-digit",
    hour12: true,
    timeZone: "UTC",
  });
}

// Module-level stale-while-revalidate cache so My Rounds tee-time renders immediately on revisit
const cachedMyRoundsGroupings = new Map<string, any>();

export function MyRoundsScreen({ ctx }: { ctx: any }) {
  const {
    targetScreen,
    switchScreen,
    goBack,
    liveTournaments = [],
    registeredTournamentIds = [],
    myRegistrationsMap = {},
    tournamentGroupings,
    authenticatedPlayer,
    recentRounds = [],
    openTournamentDetails,
    setSelectedTournamentIndex,
    setTournamentDetailTab,
    registrationRefreshTick = 0,
    showToast,
    getInMemoryMobileToken,
    openPlayGolfSession,
  } = ctx;

  const [tab, setTab] = useState<"upcoming" | "completed">("upcoming");
  const [featuredGroupings, setFeaturedGroupings] = useState<any>(null);
  const [selectedCompletedRound, setSelectedCompletedRound] = useState<any | null>(null);
  const [completedTypeFilter, setCompletedTypeFilter] = useState<"all" | "official" | "mini" | "normal">("all");
  const [selectedMiniPlayerScorecard, setSelectedMiniPlayerScorecard] = useState<any | null>(null);
  const buildPlayGolfSlices = (roundsRes: any[], minisRes: any[]) => {
    const allRounds = Array.isArray(roundsRes) ? roundsRes : [];
    const allMinis = Array.isArray(minisRes) ? minisRes : [];
    const openRounds = allRounds.filter(
      (r: any) => String(r?.status || "").toUpperCase() === "IN_PROGRESS",
    );
    const isMiniFinishedForMe = (m: any) => {
      const st = String(m?.status || "").toUpperCase();
      if (st === "COMPLETED") return true;
      if (st === "IN_PROGRESS") {
        const totalHoles = m?.holesMode === "FULL_18" ? 18 : 9;
        return Number(m?.myHolesCompleted || 0) >= totalHoles;
      }
      return false;
    };
    const openMinis = allMinis.filter((m: any) => {
      const st = String(m?.status || "").toUpperCase();
      if (isMiniFinishedForMe(m)) return false;
      return st === "WAITING" || st === "LOBBY" || st === "IN_PROGRESS";
    });
    const latestLabel = openMinis[0]
      ? `${openMinis[0].name} (${openMinis[0].joinCode})`
      : openRounds[0]
        ? `${openRounds[0].course?.name || "Normal Round"} · ${openRounds[0].holesCompleted || 0} holes`
        : "";
    const completedCasuals = allRounds
      .filter((r: any) => String(r?.status || "").toUpperCase() === "COMPLETED")
      .map((r: any) => {
        const dt = r.completedAt || r.startedAt || r.createdAt;
        const parts = getDateParts(dt);
        const holesLabel =
          r.holesMode === "FRONT_9"
            ? "Front 9"
            : r.holesMode === "BACK_9"
              ? "Back 9"
              : "18 Holes";
        return {
          key: `casual-${r.id}`,
          id: r.id,
          kind: "casual" as const,
          month: parts.month,
          day: parts.day,
          sortTime: dt ? new Date(dt).getTime() : 0,
          title: r.course?.name || "Normal Round",
          subtitle: `${holesLabel} · Non-Handicap`,
          badge: "NORMAL ROUND",
          gross: r.totalStrokes || "—",
          scoreLabel: "GROSS",
        };
      });
    const completedMinis = allMinis
      .filter((m: any) => isMiniFinishedForMe(m))
      .map((m: any) => {
        const dt = m.completedAt || m.scheduledAt || m.createdAt;
        const parts = getDateParts(dt);
        const fmtLabel = m.format === "STABLEFORD" ? "Stableford" : "Stroke Play";
        return {
          key: `mini-${m.id}`,
          id: m.id,
          kind: "mini" as const,
          month: parts.month,
          day: parts.day,
          sortTime: dt ? new Date(dt).getTime() : 0,
          title: m.name || "Mini Tournament",
          subtitle: `${m.course?.name || "Golf Course"} · ${fmtLabel}`,
          badge: "MINI TOURNAMENT",
          gross: m.myTotalStrokes > 0 ? m.myTotalStrokes : "—",
          scoreLabel: "GROSS",
        };
      });
    const completedMerged = [...completedMinis, ...completedCasuals].sort(
      (a, b) => b.sortTime - a.sortTime,
    );
    return {
      activePlayGolfCount: {
        rounds: openRounds.length,
        minis: openMinis.length,
        latestLabel,
      },
      upcomingMiniTournaments: openMinis,
      inProgressNormalRounds: openRounds,
      completedPlayGolfItems: completedMerged,
    };
  };

  const initialPgSlices = useMemo(() => {
    const cached = getCachedPlayGolfSessions();
    return cached
      ? buildPlayGolfSlices(cached.rounds, cached.minis)
      : {
          activePlayGolfCount: { rounds: 0, minis: 0, latestLabel: "" },
          upcomingMiniTournaments: [] as any[],
          inProgressNormalRounds: [] as any[],
          completedPlayGolfItems: [] as any[],
        };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const [activePlayGolfCount, setActivePlayGolfCount] = useState<{
    rounds: number;
    minis: number;
    latestLabel: string;
  }>(() => initialPgSlices.activePlayGolfCount);
  const [upcomingMiniTournaments, setUpcomingMiniTournaments] = useState<any[]>(
    () => initialPgSlices.upcomingMiniTournaments,
  );
  const [inProgressNormalRounds, setInProgressNormalRounds] = useState<any[]>(
    () => initialPgSlices.inProgressNormalRounds,
  );
  const [completedPlayGolfItems, setCompletedPlayGolfItems] = useState<any[]>(
    () => initialPgSlices.completedPlayGolfItems,
  );
  const [loadingPlayGolf, setLoadingPlayGolf] = useState<boolean>(
    () => !getCachedPlayGolfSessions(),
  );
  const [selectedPlayGolfDetail, setSelectedPlayGolfDetail] = useState<{
    kind: "casual" | "mini";
    loading: boolean;
    data: any;
  } | null>(null);
  const [cancelPlayGolfTarget, setCancelPlayGolfTarget] = useState<{
    kind: "mini" | "casual";
    item: any;
  } | null>(null);
  const [cancellingPlayGolf, setCancellingPlayGolf] = useState(false);

  const handleConfirmCancelPlayGolfFromRounds = async () => {
    if (!cancelPlayGolfTarget) return;
    const token =
      typeof getInMemoryMobileToken === "function" ? getInMemoryMobileToken() : null;
    setCancellingPlayGolf(true);
    try {
      if (cancelPlayGolfTarget.kind === "mini") {
        const res = await playGolfApi.cancelOrLeaveMiniTournament(
          cancelPlayGolfTarget.item.id,
          token,
        );
        removeCachedMiniTournament(cancelPlayGolfTarget.item.id);
        setUpcomingMiniTournaments((prev) =>
          prev.filter((m) => m.id !== cancelPlayGolfTarget.item.id),
        );
        showToast?.(
          res.action === "cancelled"
            ? "Mini Tournament cancelled and players notified."
            : res.action === "withdrawn"
              ? "You withdrew (WD) from the Mini Tournament."
              : "You left the Mini Tournament.",
          "info",
          res.action === "cancelled" ? "CANCELLED" : "UPDATED",
        );
      } else {
        await playGolfApi.abandonCasualRound(cancelPlayGolfTarget.item.id, token);
        removeCachedCasualRound(cancelPlayGolfTarget.item.id);
        setInProgressNormalRounds((prev) =>
          prev.filter((r) => r.id !== cancelPlayGolfTarget.item.id),
        );
        showToast?.("Normal round ended.", "info", "ROUND ENDED");
      }
      setCancelPlayGolfTarget(null);
    } catch (e: any) {
      showToast?.(e?.message || "Could not update event", "error", "ERROR");
    } finally {
      setCancellingPlayGolf(false);
    }
  };

  // Instant 0ms sync from shared Play Golf SWR store + background deduplicated refresh
  useEffect(() => {
    const applySnapshot = (rounds: any[], minis: any[]) => {
      const slices = buildPlayGolfSlices(rounds, minis);
      setActivePlayGolfCount(slices.activePlayGolfCount);
      setUpcomingMiniTournaments(slices.upcomingMiniTournaments);
      setInProgressNormalRounds(slices.inProgressNormalRounds);
      setCompletedPlayGolfItems(slices.completedPlayGolfItems);
    };

    const cached = getCachedPlayGolfSessions();
    if (cached) {
      applySnapshot(cached.rounds, cached.minis);
      setLoadingPlayGolf(false);
    }

    const unsubscribe = subscribePlayGolfSessions((snap) => {
      applySnapshot(snap.rounds, snap.minis);
      setLoadingPlayGolf(false);
    });

    if (targetScreen !== "my-rounds") {
      return () => unsubscribe();
    }

    const token =
      typeof getInMemoryMobileToken === "function" ? getInMemoryMobileToken() : null;
    const isSignedIn = Boolean(token || authenticatedPlayer?.id);
    if (!isSignedIn) {
      setActivePlayGolfCount({ rounds: 0, minis: 0, latestLabel: "" });
      setUpcomingMiniTournaments([]);
      setInProgressNormalRounds([]);
      setCompletedPlayGolfItems([]);
      setLoadingPlayGolf(false);
      return () => unsubscribe();
    }

    let cancelled = false;
    void fetchMyPlayGolfSessionsShared(token, {
      allowCookieAuth: Boolean(authenticatedPlayer?.id),
    }).then(({ rounds, minis }) => {
      if (!cancelled) {
        applySnapshot(rounds, minis);
        setLoadingPlayGolf(false);
      }
    });

    return () => {
      cancelled = true;
      unsubscribe();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [targetScreen, getInMemoryMobileToken, authenticatedPlayer?.id]);

  const copyMiniJoinCode = async (code: string) => {
    let copied = false;
    try {
      if (typeof navigator !== "undefined" && navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(code);
        copied = true;
      }
    } catch {
      // Fallback below
    }
    if (!copied) {
      try {
        const ta = document.createElement("textarea");
        ta.value = code;
        ta.setAttribute("readonly", "");
        ta.style.position = "fixed";
        ta.style.opacity = "0";
        document.body.appendChild(ta);
        ta.focus();
        ta.select();
        copied = document.execCommand("copy");
        document.body.removeChild(ta);
      } catch {
        copied = false;
      }
    }
    showToast?.(
      copied ? `Join code ${code} copied!` : `Join code: ${code}`,
      copied ? "success" : "info",
      copied ? "COPIED" : "JOIN CODE",
    );
  };

  const openCompletedPlayGolfDetail = async (item: { id: string; kind: "casual" | "mini" }) => {
    const token =
      typeof getInMemoryMobileToken === "function" ? getInMemoryMobileToken() : null;
    setSelectedPlayGolfDetail({ kind: item.kind, loading: true, data: null });
    try {
      const data =
        item.kind === "casual"
          ? await playGolfApi.getCasualRound(item.id, token)
          : await playGolfApi.getMiniTournament(item.id, token);
      setSelectedPlayGolfDetail({ kind: item.kind, loading: false, data });
    } catch (e: any) {
      setSelectedPlayGolfDetail(null);
      showToast?.(e?.message || "Could not load scorecard", "error", "ERROR");
    }
  };

  const upcomingTournamentIds = useMemo(() => {
    const regSet = new Set(Array.isArray(registeredTournamentIds) ? registeredTournamentIds : []);
    const matched = (Array.isArray(liveTournaments) ? liveTournaments : []).filter((t: any) => {
      if (!t?.id || !regSet.has(t.id)) return false;
      const st = String(t.status || t.rawStatus || "").toUpperCase();
      return st !== "COMPLETED" && st !== "CANCELLED";
    });
    matched.sort((a: any, b: any) => {
      const aLive = String(a.status || "").toUpperCase() === "LIVE" ? 0 : 1;
      const bLive = String(b.status || "").toUpperCase() === "LIVE" ? 0 : 1;
      if (aLive !== bLive) return aLive - bLive;
      const ta = a.startDate ? new Date(a.startDate).getTime() : Number.MAX_SAFE_INTEGER;
      const tb = b.startDate ? new Date(b.startDate).getTime() : Number.MAX_SAFE_INTEGER;
      return ta - tb;
    });
    return matched.map((t: any) => t.id);
  }, [liveTournaments, registeredTournamentIds]);

  const nextTournamentId = upcomingTournamentIds[0] || null;

  // Hydrate real flight/tee-time assignment from PostgreSQL (re-runs on WebSocket groupings:updated push or tab return — zero polling)
  useEffect(() => {
    if (targetScreen !== "my-rounds" || !nextTournamentId) {
      return;
    }
    const cached = cachedMyRoundsGroupings.get(nextTournamentId);
    if (cached) {
      setFeaturedGroupings(cached);
    }
    let cancelled = false;
    const loadGroupings = () => {
      getGroupings(nextTournamentId, 1)
        .then((data) => {
          if (!cancelled && data && Array.isArray(data.groups)) {
            cachedMyRoundsGroupings.set(nextTournamentId, data);
            setFeaturedGroupings(data);
          }
        })
        .catch(() => {
          if (!cancelled && !cached) setFeaturedGroupings(null);
        });
    };
    loadGroupings();

    const handleVisibility = () => {
      if (document.visibilityState === "visible") {
        loadGroupings();
      }
    };
    document.addEventListener("visibilitychange", handleVisibility);
    return () => {
      cancelled = true;
      document.removeEventListener("visibilitychange", handleVisibility);
    };
  }, [targetScreen, nextTournamentId, registrationRefreshTick]);

  const activeGroupings = featuredGroupings || tournamentGroupings;

  const upcomingRounds = useMemo(() => {
    const regSet = new Set(Array.isArray(registeredTournamentIds) ? registeredTournamentIds : []);
    const matched = (Array.isArray(liveTournaments) ? liveTournaments : []).filter((t: any) => {
      if (!t?.id || !regSet.has(t.id)) return false;
      const st = String(t.status || t.rawStatus || "").toUpperCase();
      return st !== "COMPLETED" && st !== "CANCELLED";
    });

    matched.sort((a: any, b: any) => {
      const aLive = String(a.status || "").toUpperCase() === "LIVE" ? 0 : 1;
      const bLive = String(b.status || "").toUpperCase() === "LIVE" ? 0 : 1;
      if (aLive !== bLive) return aLive - bLive;
      const ta = a.startDate ? new Date(a.startDate).getTime() : Number.MAX_SAFE_INTEGER;
      const tb = b.startDate ? new Date(b.startDate).getTime() : Number.MAX_SAFE_INTEGER;
      return ta - tb;
    });

    return matched.map((t: any) => {
      const reg = myRegistrationsMap?.[t.id];
      const { month, day, daysUntil } = getDateParts(t.startDate);
      const isLive =
        String(t.status || "").toUpperCase() === "LIVE" ||
        (daysUntil !== null && daysUntil <= 0);
      const isWaitlisted = String(reg?.status || "").toUpperCase() === "WAITLISTED";

      // Only show a real clock time once the player is actually assigned to a flight in PostgreSQL
      let teeTime = formatTeeTimeLabel(reg?.groupStartTime) || "TBA";
      let assignedGroupName: string | null = reg?.groupName ? String(reg.groupName).trim() : null;
      const groups =
        t.id === nextTournamentId && Array.isArray(activeGroupings?.groups)
          ? activeGroupings.groups
          : [];
      const authId = String(authenticatedPlayer?.id || "");
      const authEmail = String(authenticatedPlayer?.email || "").toLowerCase();
      const regId = String(reg?.id || "");
      if (groups.length > 0 && (authId || authEmail || regId)) {
        const myGrp = groups.find((g: any) => {
          const members = Array.isArray(g.registrations)
            ? g.registrations
            : Array.isArray(g.players)
              ? g.players
              : [];
          return members.some(
            (p: any) =>
              (regId && String(p.id || p.registrationId || "") === regId) ||
              (authId && String(p.user?.id || p.userId || p.id || "") === authId) ||
              (authEmail && String(p.user?.email || p.email || "").toLowerCase() === authEmail)
          );
        });
        const formattedFromGroup = formatTeeTimeLabel(myGrp?.startTime || myGrp?.teeTime);
        if (formattedFromGroup) {
          teeTime = formattedFromGroup;
        }
        if (myGrp?.name) {
          assignedGroupName = String(myGrp.name).trim();
        }
      }

      const isShotgun = String(t.startType || "").toUpperCase() === "SHOTGUN";
      const teeTimeLabel = isShotgun
        ? teeTime !== "TBA" && assignedGroupName
          ? `Shotgun · ${assignedGroupName}`
          : "Shotgun Start"
        : "Tee Time";

      const NON_DIVISION_TYPES = new Set([
        "PLAYER",
        "MEMBER",
        "EXTERNAL",
        "GUEST",
        "NON_MEMBER",
        "NON-MEMBER",
        "STAFF",
        "COMPETITOR",
        "VISITOR",
      ]);
      const candidateDiv = String(reg?.division || reg?.playerType || "").trim();
      const isRealDivision =
        Boolean(candidateDiv) &&
        !NON_DIVISION_TYPES.has(candidateDiv.toUpperCase().replace(/\s+/g, "_"));

      const playerHcp = Number(authenticatedPlayer?.handicap);
      const tourneyDivs: string[] = Array.isArray(t.rawDivisions) ? t.rawDivisions : [];
      const hasChampDiv = tourneyDivs.some((d) => /champ/i.test(String(d)));
      const fallbackDiv = authenticatedPlayer?.isPro
        ? "Professional"
        : tourneyDivs.length === 1
          ? String(tourneyDivs[0])
          : Number.isFinite(playerHcp) && playerHcp <= 9.0 && hasChampDiv
            ? "Championship"
            : "Amateur";
      const division = formatTitleCase(
        String(isRealDivision ? candidateDiv : fallbackDiv).replace(/_/g, " ")
      );

      return {
        tournament: t,
        id: t.id,
        name: formatTitleCase(t.name || "Club Tournament"),
        clubName: t.courseName || t.organizerClub || t.clubName || "Golf Club",
        clubLogo: t.clubLogo || null,
        format: String(t.format || "Stroke Play").replace(/_/g, " "),
        holes: t.courseHoles || 18,
        month,
        day,
        daysUntil,
        isLive,
        isWaitlisted,
        teeTime,
        teeTimeLabel,
        division,
      };
    });
  }, [liveTournaments, registeredTournamentIds, myRegistrationsMap, activeGroupings, nextTournamentId, authenticatedPlayer]);

  // Combine real DB handicap rounds with any COMPLETED registered tournaments (deduplicated)
  const completedRounds = useMemo(() => {
    const base = Array.isArray(recentRounds) ? [...recentRounds] : [];
    const seenIds = new Set(base.map((r: any) => String(r.id)));
    const scoredCourseDates = new Set(
      base.map((r: any) =>
        `${String(r.clubName || "").trim().toLowerCase()}|${String(r.month || "").toUpperCase()}|${String(r.day || "").padStart(2, "0")}`
      )
    );
    const scoredCourses = new Set(
      base.map((r: any) => String(r.clubName || "").trim().toLowerCase()).filter(Boolean)
    );
    const regSet = new Set(Array.isArray(registeredTournamentIds) ? registeredTournamentIds : []);
    for (const t of Array.isArray(liveTournaments) ? liveTournaments : []) {
      if (!t?.id || !regSet.has(t.id) || seenIds.has(String(t.id))) continue;
      const st = String(t.status || t.rawStatus || "").toUpperCase();
      if (st === "COMPLETED") {
        const { month, day } = getDateParts(t.endDate || t.startDate);
        const courseNorm = String(t.courseName || t.clubName || "").trim().toLowerCase();
        const dateKey = `${courseNorm}|${month}|${day}`;
        // Skip appending a duplicate "—" placeholder when real scored rounds already exist for this tournament's course
        if (courseNorm && (scoredCourseDates.has(dateKey) || scoredCourses.has(courseNorm))) {
          continue;
        }
        base.push({
          id: String(t.id),
          tournamentId: String(t.id),
          tournamentName: formatTitleCase(t.name || "Completed Tournament"),
          clubName: t.courseName || t.clubName || "Golf Club",
          holes: t.courseHoles || 18,
          status: "COMPLETED",
          grossScore: "—",
          netScore: "—",
          day,
          month,
        });
      }
    }
    return base;
  }, [recentRounds, liveTournaments, registeredTournamentIds]);

  // Group multi-day tournament rounds into 1 card per tournament on My Rounds → Completed
  // (Handicap Tracker remains WHS-compliant with individual 18-hole rounds)
  const groupedCompletedEvents = useMemo(() => {
    const getGross = (r: any): number => {
      if (Array.isArray(r?.holeScores) && r.holeScores.length > 0) {
        return r.holeScores.reduce((acc: number, h: any) => acc + Number(h.strokes || 0), 0);
      }
      const g = Number(r?.grossScore || 0);
      return Number.isFinite(g) && g > 0 ? g : 0;
    };

    const byTournament = new Map<string, any[]>();
    const orderedKeys: Array<{ type: "tournament"; key: string } | { type: "single"; round: any }> = [];

    for (const r of completedRounds) {
      if (r?.tournamentId) {
        const key = String(r.tournamentId);
        if (!byTournament.has(key)) {
          byTournament.set(key, []);
          orderedKeys.push({ type: "tournament", key });
        }
        byTournament.get(key)!.push(r);
      } else {
        orderedKeys.push({ type: "single", round: r });
      }
    }

    return orderedKeys.map((entry) => {
      if (entry.type === "single") {
        const r = entry.round;
        const g = getGross(r);
        return {
          id: String(r.id),
          defaultRound: r,
          month: r.month,
          day: r.day,
          title: r.tournamentName ? formatTitleCase(r.tournamentName) : r.clubName,
          subtitle: `${r.holes || 18} Holes · ${r.status || "COMPLETED"}`,
          displayGross: g > 0 ? g : r.grossScore || "—",
          scoreLabel: "GROSS SCORE",
        };
      }

      const rounds = [...(byTournament.get(entry.key) || [])].sort(
        (a: any, b: any) => Number(a.roundNumber || 0) - Number(b.roundNumber || 0)
      );
      const firstRound = rounds[0];
      const latestRound = rounds[rounds.length - 1];
      const isMultiRound = rounds.length > 1;
      const totalGross = rounds.reduce((acc, r) => acc + getGross(r), 0);
      const clubName = firstRound.clubName || "Golf Club";
      const title = firstRound.tournamentName
        ? formatTitleCase(firstRound.tournamentName)
        : clubName;

      return {
        id: `tourn_${entry.key}`,
        defaultRound: firstRound,
        month: latestRound.month,
        day: latestRound.day,
        title,
        subtitle: isMultiRound
          ? `${clubName} · ${rounds.length} Rounds`
          : `${clubName}${firstRound.roundNumber ? ` · R${firstRound.roundNumber}` : ""} · ${firstRound.holes || 18} Holes`,
        displayGross: totalGross > 0 ? totalGross : firstRound.grossScore || "—",
        scoreLabel: isMultiRound ? "TOTAL GROSS" : "GROSS SCORE",
      };
    });
  }, [completedRounds]);

  const completedAutoReveal = useAutoRevealCount(groupedCompletedEvents.length, {
    initialCount: 15,
    step: 15,
    resetKey: tab,
  });

  if (targetScreen !== "my-rounds") return null;

  const getScoreBadgeStyle = (strokes: number | null, par: number) => {
    if (strokes === null) return "text-[#0f3d2e]/35 font-normal";
    const diff = strokes - par;
    if (diff <= -2) return "bg-[#c9f26b] text-[#0f3d2e] ring-1 ring-[#0f3d2e]/25 rounded-full font-bold";
    if (diff === -1) return "bg-[#0f3d2e] text-[#F9F6F0] rounded-full font-bold";
    if (diff === 0) return "text-[#0f3d2e] font-semibold";
    if (diff === 1) return "bg-orange-100 text-orange-700 rounded-md font-semibold";
    return "bg-rose-100 text-rose-700 rounded-md font-bold";
  };

  const renderCompletedNineGrid = (
    holes: Array<{ holeNumber: number; par: number; strokes: number | null }>,
    label: "OUT" | "IN"
  ) => {
    const parSum = holes.reduce((acc, h) => acc + h.par, 0);
    const played = holes.filter((h) => h.strokes !== null);
    const strokeSum = played.reduce((acc, h) => acc + (h.strokes || 0), 0);
    return (
      <div className="rounded-2xl bg-[#fffdf7] border border-[#0f3d2e]/10 overflow-hidden shadow-2xs">
        <div className="grid grid-cols-10 text-center">
          {holes.map((h) => (
            <div
              key={`ch-${h.holeNumber}`}
              className="py-2 bg-[#0f3d2e]/[0.05] text-[#0f3d2e]/70 text-[11px] font-semibold border-b border-[#0f3d2e]/10"
            >
              {h.holeNumber}
            </div>
          ))}
          <div className="py-2 bg-[#0f3d2e]/10 text-[#0f3d2e] text-[10.5px] font-bold border-b border-[#0f3d2e]/10">
            {label}
          </div>

          {holes.map((h) => (
            <div
              key={`cp-${h.holeNumber}`}
              className="py-1.5 text-[#0f3d2e]/50 text-[10.5px] font-normal border-b border-[#0f3d2e]/8"
            >
              {h.par}
            </div>
          ))}
          <div className="py-1.5 bg-[#0f3d2e]/[0.04] text-[#0f3d2e]/75 text-[10.5px] font-semibold border-b border-[#0f3d2e]/8">
            {parSum}
          </div>

          {holes.map((h) => (
            <div key={`cs-${h.holeNumber}`} className="py-2 flex items-center justify-center">
              <span
                className={`w-6 h-6 inline-flex items-center justify-center text-[12px] tabular-nums ${getScoreBadgeStyle(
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

  if (selectedCompletedRound) {
    // Collect all REAL played rounds for the same multi-day tournament (zero dummy rounds)
    const siblingDays = selectedCompletedRound.tournamentId
      ? completedRounds
          .filter(
            (r: any) =>
              r?.tournamentId &&
              String(r.tournamentId) === String(selectedCompletedRound.tournamentId) &&
              r.roundNumber != null
          )
          .sort((a: any, b: any) => Number(a.roundNumber) - Number(b.roundNumber))
      : [];

    const hasMultiDay = siblingDays.length > 1;
    const activeDayRound = selectedCompletedRound;

    const rawHoles: Array<{ holeNumber: number; par: number; strokes: number }> = Array.isArray(
      activeDayRound.holeScores
    )
      ? activeDayRound.holeScores
      : [];
    const holeMap = new Map(rawHoles.map((h) => [h.holeNumber, h]));
    const full18 = Array.from({ length: 18 }, (_, i) => {
      const num = i + 1;
      const found = holeMap.get(num);
      return {
        holeNumber: num,
        par: found?.par ?? 4,
        strokes: found?.strokes ?? null,
      };
    });
    const frontNine = full18.slice(0, 9);
    const backNine = full18.slice(9, 18);

    const displayGross =
      rawHoles.length > 0
        ? rawHoles.reduce((acc, h) => acc + Number(h.strokes || 0), 0)
        : Number(activeDayRound.grossScore || activeDayRound.netScore || 0);
    const displayPar =
      rawHoles.length > 0
        ? rawHoles.reduce((acc, h) => acc + Number(h.par || 0), 0)
        : Number(activeDayRound.par || 72);
    const displayNet =
      typeof activeDayRound.netScore === "number"
        ? activeDayRound.netScore
        : Number.isFinite(Number(activeDayRound.netScore))
          ? Number(activeDayRound.netScore)
          : null;
    const toParVal = displayGross > 0 ? displayGross - displayPar : null;
    const displayToParText =
      toParVal === null ? "—" : toParVal === 0 ? "E" : toParVal < 0 ? `−${Math.abs(toParVal)}` : `+${toParVal}`;
    const displayDiffText =
      typeof activeDayRound.scoreDifferential === "number" ? activeDayRound.scoreDifferential.toFixed(1) : "—";

    const matchedTourneyIdx = selectedCompletedRound.tournamentId
      ? (Array.isArray(liveTournaments) ? liveTournaments : []).findIndex(
          (t: any) => String(t.id) === String(selectedCompletedRound.tournamentId)
        )
      : -1;

    const headerSubtext = `${activeDayRound.month} ${activeDayRound.day} · ${activeDayRound.status || "COMPLETED"}`;

    return (
      <div className="flex-1 flex flex-col bg-[#f5f1e6] text-[#0f3d2e] h-full relative overflow-hidden">
        <div className="flex-1 overflow-y-auto scrollbar-hide pb-8">
          <header className="flex items-center justify-between px-4 pt-5 pb-3">
            <button
              type="button"
              onClick={() => setSelectedCompletedRound(null)}
              className="w-10 h-10 rounded-full bg-[#fffdf7] border border-[#0f3d2e]/20 shadow-xs grid place-items-center text-[#0f3d2e] hover:bg-white active:scale-95 transition-all cursor-pointer shrink-0"
              aria-label="Back to My Rounds"
            >
              <ArrowLeft className="w-5 h-5 stroke-[2.2]" />
            </button>
            <div className="text-center min-w-0 px-2">
              <h1
                className="font-serif text-[19px] font-bold text-[#0f3d2e] leading-tight"
                style={{ fontFamily: "'Fraunces', Georgia, Cambria, serif" }}
              >
                Round Scorecard
              </h1>
              <p className="text-[10px] font-bold tracking-[0.16em] text-[#0f3d2e]/65 uppercase mt-0.5">
                {headerSubtext}
              </p>
            </div>
            <div className="w-10 shrink-0" />
          </header>

          {/* Summary Card */}
          <section className="px-4 mt-2">
            <div className="rounded-[24px] bg-[#0f3d2e] text-[#F9F6F0] p-5 shadow-lg shadow-[#0f3d2e]/15">
              <div className="flex items-center justify-between gap-2 text-[10px] font-bold tracking-[0.14em] uppercase text-[#c9f26b]">
                <span className="truncate">
                  {activeDayRound.tournamentName
                    ? `${formatTitleCase(activeDayRound.tournamentName)}${
                        activeDayRound.roundNumber ? ` · R${activeDayRound.roundNumber}` : ""
                      }`
                    : `${activeDayRound.holes || 18} Holes`}
                </span>
                <span className="shrink-0 text-[#F9F6F0]/75">PAR {displayPar}</span>
              </div>

              <h2
                className="font-serif text-[22px] font-bold text-[#F9F6F0] leading-tight mt-1.5"
                style={{ fontFamily: "'Fraunces', Georgia, Cambria, serif" }}
              >
                {activeDayRound.clubName}
              </h2>

              <div className="mt-4 pt-1 grid grid-cols-4 gap-2 text-center">
                <div>
                  <div className="text-[10px] uppercase tracking-[0.12em] text-[#F9F6F0]/60 font-medium">Gross</div>
                  <div
                    className="font-serif text-[22px] font-bold text-[#F9F6F0] mt-0.5 tabular-nums"
                    style={{ fontFamily: "'Fraunces', Georgia, Cambria, serif" }}
                  >
                    {displayGross > 0 ? displayGross : "—"}
                  </div>
                </div>
                <div>
                  <div className="text-[10px] uppercase tracking-[0.12em] text-[#F9F6F0]/60 font-medium">Net</div>
                  <div
                    className="font-serif text-[22px] font-bold text-[#c9f26b] mt-0.5 tabular-nums"
                    style={{ fontFamily: "'Fraunces', Georgia, Cambria, serif" }}
                  >
                    {displayNet ?? "—"}
                  </div>
                </div>
                <div>
                  <div className="text-[10px] uppercase tracking-[0.12em] text-[#F9F6F0]/60 font-medium">To Par</div>
                  <div
                    className="font-serif text-[22px] font-bold text-[#F9F6F0] mt-0.5 tabular-nums"
                    style={{ fontFamily: "'Fraunces', Georgia, Cambria, serif" }}
                  >
                    {displayToParText}
                  </div>
                </div>
                <div>
                  <div className="text-[10px] uppercase tracking-[0.12em] text-[#F9F6F0]/60 font-medium">Diff</div>
                  <div
                    className="font-serif text-[22px] font-bold text-[#F9F6F0] mt-0.5 tabular-nums"
                    style={{ fontFamily: "'Fraunces', Georgia, Cambria, serif" }}
                  >
                    {displayDiffText}
                  </div>
                </div>
              </div>
            </div>
          </section>

          {/* Per-Round Switcher (R1, R2, ..., Rx) — strictly real played rounds from PostgreSQL */}
          {hasMultiDay && (
            <section className="px-4 mt-4">
              <div
                className="grid gap-1 p-1 rounded-xl bg-[#0f3d2e]/[0.06]"
                style={{ gridTemplateColumns: `repeat(${siblingDays.length}, minmax(0, 1fr))` }}
              >
                {siblingDays.map((dayRound: any) => {
                  const isActiveDay = String(dayRound.id) === String(activeDayRound.id);
                  return (
                    <button
                      key={dayRound.id}
                      type="button"
                      onClick={() => setSelectedCompletedRound(dayRound)}
                      className={`py-2 px-1 rounded-lg text-[12px] font-semibold transition-all cursor-pointer flex items-center justify-center ${
                        isActiveDay
                          ? "bg-[#0f3d2e] text-[#F9F6F0] shadow-xs"
                          : "text-[#0f3d2e]/70 hover:text-[#0f3d2e]"
                      }`}
                    >
                      R{dayRound.roundNumber}
                    </button>
                  );
                })}
              </div>
            </section>
          )}

          {/* 18-Hole Scorecard Breakdown */}
          <section className="px-4 mt-5 space-y-3">
            <div className="flex items-center justify-between px-1">
              <span className="text-[11px] font-bold uppercase tracking-[0.14em] text-[#0f3d2e]/65">
                18-Hole Breakdown
              </span>
              <span className="text-[11px] text-[#0f3d2e]/55">
                {rawHoles.length > 0 ? `${rawHoles.length} holes recorded` : "Summary round"}
              </span>
            </div>
            {rawHoles.length > 0 ? (
              <div className="space-y-3">
                {renderCompletedNineGrid(frontNine, "OUT")}
                {renderCompletedNineGrid(backNine, "IN")}
              </div>
            ) : (
              <div className="rounded-2xl bg-[#fffdf7] border border-dashed border-[#0f3d2e]/15 p-5 text-center text-[13px] text-[#0f3d2e]/65">
                Hole-by-hole details are not available for this round summary.
              </div>
            )}
          </section>

          {/* Actions */}
          <section className="px-4 mt-6 space-y-2.5">
            {matchedTourneyIdx >= 0 && (
              <button
                type="button"
                onClick={() => {
                  if (typeof setSelectedTournamentIndex === "function") {
                    setSelectedTournamentIndex(matchedTourneyIdx);
                  }
                  setSelectedCompletedRound(null);
                  switchScreen("leaderboard");
                }}
                className="w-full h-12 rounded-full bg-[#c9f26b] hover:bg-[#d9b347] text-[#0f3d2e] font-semibold text-[14px] flex items-center justify-center gap-2 cursor-pointer active:scale-[0.99] transition-all shadow-sm"
              >
                <span>View Tournament Leaderboard</span>
                <ArrowRightIcon className="w-4 h-4 text-[#0f3d2e]" />
              </button>
            )}
            <button
              type="button"
              onClick={() => {
                setSelectedCompletedRound(null);
                switchScreen("handicap-tracker");
              }}
              className="w-full h-11 rounded-full bg-[#fffdf7] hover:bg-white border border-[#0f3d2e]/15 text-[#0f3d2e] font-medium text-[13.5px] flex items-center justify-center cursor-pointer transition-all"
            >
              View Handicap Tracker
            </button>
          </section>
        </div>
      </div>
    );
  }

  const featuredRound = upcomingRounds[0] || null;
  const remainingUpcoming = upcomingRounds.slice(1);

  const openTournament = (t: any, goScoring = false) => {
    if (goScoring) {
      const tIdx = (Array.isArray(liveTournaments) ? liveTournaments : []).findIndex((item: any) => item.id === t.id);
      if (tIdx >= 0 && typeof setSelectedTournamentIndex === "function") {
        setSelectedTournamentIndex(tIdx);
      }
      switchScreen("scoring");
    } else if (typeof openTournamentDetails === "function") {
      if (typeof setTournamentDetailTab === "function") {
        setTournamentDetailTab("OVERVIEW");
      }
      openTournamentDetails(t);
    } else {
      switchScreen("tournament-details");
    }
  };

  return (
    <div className="flex-1 flex flex-col bg-[#f5f1e6] text-[#0f3d2e] h-full relative overflow-hidden">
      <div className="flex-1 overflow-y-auto scrollbar-hide pb-8">
        {/* 1. Top Header Bar */}
        <header className="flex items-center justify-between px-4 pt-5 pb-3">
          <button
            type="button"
            onClick={() => (typeof goBack === "function" ? goBack("hub") : switchScreen("hub"))}
            className="w-11 h-11 shrink-0 aspect-square rounded-full bg-[#fffdf7] border border-[#0f3d2e]/15 shadow-2xs grid place-items-center text-[#0f3d2e] hover:bg-white hover:border-[#0f3d2e]/30 active:scale-95 transition-all cursor-pointer"
            aria-label="Go back"
          >
            <ArrowLeft className="w-5 h-5 stroke-[2.2]" />
          </button>

          <div className="text-center min-w-0 px-2">
            <h1
              className="font-serif text-[19px] font-bold text-[#0f3d2e] leading-tight"
              style={{ fontFamily: "'Fraunces', Georgia, Cambria, serif" }}
            >
              My Rounds
            </h1>
            <p className="text-[10px] font-bold tracking-[0.16em] text-[#0f3d2e]/65 uppercase mt-0.5">
              SCHEDULE &amp; HISTORY
            </p>
          </div>

          <button
            type="button"
            onClick={() => switchScreen("tournaments")}
            className="inline-flex items-center gap-1.5 h-9 bg-[#0f3d2e] hover:bg-[#1f6b4f] text-[#F9F6F0] text-[12px] font-medium pl-2 pr-3 rounded-full cursor-pointer active:scale-95 transition-all shrink-0"
          >
            <span className="w-[18px] h-[18px] rounded-full bg-[#c9f26b] grid place-items-center shrink-0">
              <PlusIcon className="w-3 h-3 text-[#0f3d2e]" />
            </span>
            <span>Join</span>
          </button>
        </header>

        {/* 2. Segmented Tab Switcher (QR Tab Geometry in Regal Deep Navy on #f5f1e6) */}
        <section className="px-4 mt-2">
          <div
            className="flex rounded-xl bg-[#f5f1e6] border border-[#0f3d2e]/15 p-1 shrink-0"
            role="tablist"
            aria-label="Rounds filter"
          >
            <button
              type="button"
              role="tab"
              aria-selected={tab === "upcoming"}
              onClick={() => setTab("upcoming")}
              className={`flex-1 py-2 rounded-lg text-[13.5px] transition-all cursor-pointer ${
                tab === "upcoming"
                  ? "bg-[#0f3d2e] text-[#F9F6F0] font-semibold shadow-xs"
                  : "text-[#0f3d2e]/65 hover:text-[#0f3d2e] font-medium"
              }`}
            >
              Upcoming ({upcomingRounds.length + upcomingMiniTournaments.length + inProgressNormalRounds.length})
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={tab === "completed"}
              onClick={() => setTab("completed")}
              className={`flex-1 py-2 rounded-lg text-[13.5px] transition-all cursor-pointer ${
                tab === "completed"
                  ? "bg-[#0f3d2e] text-[#F9F6F0] font-semibold shadow-xs"
                  : "text-[#0f3d2e]/65 hover:text-[#0f3d2e] font-medium"
              }`}
            >
              Completed ({groupedCompletedEvents.length + completedPlayGolfItems.length})
            </button>
          </div>
        </section>

        {/* 3. UPCOMING TAB */}
        {tab === "upcoming" ? (
          featuredRound || upcomingMiniTournaments.length > 0 || inProgressNormalRounds.length > 0 ? (
            <>
              {/* Ongoing Normal Rounds */}
              {inProgressNormalRounds.length > 0 && (
                <section className="px-4 mt-5 space-y-2.5">
                  <span className="text-[10.5px] font-bold tracking-[0.16em] text-[#1f6b4f] uppercase block px-1">
                    ONGOING NORMAL ROUND ({inProgressNormalRounds.length})
                  </span>
                  {inProgressNormalRounds.map((round: any) => {
                    const totalHoles = round.holesMode === "FULL_18" ? 18 : 9;
                    const scored = Number(round.holesCompleted || 0);
                    return (
                      <div
                        key={round.id}
                        className="rounded-[22px] bg-[#fffdf7] border border-[#0f3d2e]/12 p-3.5 flex items-center justify-between gap-2.5 shadow-2xs"
                      >
                        <div className="flex items-center gap-3 min-w-0 flex-1">
                          <div className="w-11 h-11 rounded-full bg-white border border-[#0f3d2e]/12 p-1 overflow-hidden flex items-center justify-center shrink-0">
                            <SmartImage
                              src={round.course?.clubLogo || round.course?.coverImage || undefined}
                              alt={round.course?.name || "Golf Course"}
                              className="w-full h-full object-contain"
                              fallback={
                                <span className="text-[11px] font-bold text-[#0f3d2e]">
                                  {getTwoInitials(round.course?.name || "GC")}
                                </span>
                              }
                            />
                          </div>
                          <div className="min-w-0 flex-1">
                            <div className="flex items-center gap-1.5 flex-wrap">
                              <span className="px-2 py-0.5 rounded-full bg-[#c9f26b] text-[#0f3d2e] text-[9px] font-bold uppercase tracking-wider">
                                ONGOING
                              </span>
                              <span className="text-[10.5px] font-semibold text-[#1f6b4f]">
                                {scored}/{totalHoles} holes
                              </span>
                            </div>
                            <h3 className="text-[14.5px] font-bold text-[#0f3d2e] truncate mt-1 leading-snug">
                              {round.course?.name || "Golf Course"}
                            </h3>
                            <p className="text-[11.5px] text-[#0f3d2e]/60 truncate mt-0.5">
                              Normal Round · {round.holesMode === "FRONT_9" ? "Front 9" : round.holesMode === "BACK_9" ? "Back 9" : "Full 18"}
                            </p>
                          </div>
                        </div>
                        <div className="flex items-center gap-1.5 shrink-0">
                          <button
                            type="button"
                            onClick={() =>
                              openPlayGolfSession?.({
                                kind: "casual",
                                id: round.id,
                              })
                            }
                            className="inline-flex items-center gap-1.5 h-10 pl-2.5 pr-3.5 rounded-full bg-[#0f3d2e] hover:bg-[#1f6b4f] text-white text-[12px] font-medium cursor-pointer active:scale-95 transition-all shrink-0 whitespace-nowrap"
                          >
                            <span className="w-[18px] h-[18px] rounded-full bg-[#c9f26b] grid place-items-center shrink-0">
                              <svg viewBox="0 0 24 24" className="w-3.5 h-3.5 text-[#0f3d2e]" fill="currentColor" aria-hidden="true">
                                <path d="M9 3a1 1 0 0 1 1 1v.5l7.2 2.4a.75.75 0 0 1 0 1.42L10 10.72V18a3.5 1.3 0 1 1-2 0V4a1 1 0 0 1 1-1Zm6.5 13a2 2 0 1 1 0 4 2 2 0 0 1 0-4Z" />
                              </svg>
                            </span>
                            <span>Resume</span>
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              setCancelPlayGolfTarget({ kind: "casual", item: round })
                            }
                            title="Cancel Round"
                            aria-label="Cancel Round"
                            className="w-9 h-9 rounded-full bg-[#f5f1e6] hover:bg-rose-50 text-[#0f3d2e]/70 hover:text-rose-600 border border-[#0f3d2e]/12 flex items-center justify-center cursor-pointer transition-colors"
                          >
                            <XMarkIcon className="w-4 h-4" />
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </section>
              )}

              {/* Ongoing & Upcoming Mini Tournaments */}
              {upcomingMiniTournaments.length > 0 && (
                <section className="px-4 mt-5 space-y-2.5">
                  <span className="text-[10.5px] font-bold tracking-[0.16em] text-[#1f6b4f] uppercase block px-1">
                    MINI TOURNAMENTS ({upcomingMiniTournaments.length})
                  </span>
                  {upcomingMiniTournaments.map((mini: any) => {
                    const st = String(mini?.status || "").toUpperCase();
                    const isLive = st === "IN_PROGRESS";
                    const totalHoles = mini.holesMode === "FULL_18" ? 18 : 9;
                    const scored = Number(mini.myHolesCompleted || 0);
                    const myFinished = isLive && scored >= totalHoles;
                    const playerCount = mini._count?.participants || mini.participantsCount || 1;
                    return (
                      <div
                        key={mini.id}
                        className="rounded-[22px] bg-[#fffdf7] border border-[#0f3d2e]/12 p-3.5 flex items-center justify-between gap-3 shadow-2xs"
                      >
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-1.5 flex-wrap">
                            <span className="px-2 py-0.5 rounded-full bg-[#c9f26b] text-[#0f3d2e] text-[9px] font-bold uppercase tracking-wider">
                              {myFinished ? "FINISHED" : isLive ? "ONGOING" : "UPCOMING"}
                            </span>
                            {mini.joinCode && (
                              <span className="px-2 py-0.5 rounded-full bg-[#f5f1e6] border border-[#0f3d2e]/10 text-[10px] font-bold tracking-wider text-[#0f3d2e]">
                                {mini.joinCode}
                              </span>
                            )}
                          </div>
                          <h3 className="text-[14.5px] font-bold text-[#0f3d2e] truncate mt-1 leading-snug">
                            {mini.name || "Mini Tournament"}
                          </h3>
                          <p className="text-[11.5px] text-[#0f3d2e]/60 truncate mt-0.5">
                            {mini.course?.name || "Golf Course"} · {isLive ? `${scored}/${totalHoles} holes` : "Waiting"} · {playerCount}/{mini.maxPlayers || 80}
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() =>
                            openPlayGolfSession?.({
                              kind: "mini",
                              id: mini.id,
                              preferLobby: !isLive,
                            })
                          }
                          className="inline-flex items-center gap-1.5 h-10 pl-2.5 pr-3.5 rounded-full bg-[#0f3d2e] hover:bg-[#1f6b4f] text-white text-[12px] font-medium cursor-pointer active:scale-95 transition-all shrink-0 whitespace-nowrap"
                        >
                          <span className="w-[18px] h-[18px] rounded-full bg-[#c9f26b] grid place-items-center shrink-0">
                            {isLive && !myFinished ? (
                              <svg viewBox="0 0 24 24" className="w-3.5 h-3.5 text-[#0f3d2e]" fill="currentColor" aria-hidden="true">
                                <path d="M9 3a1 1 0 0 1 1 1v.5l7.2 2.4a.75.75 0 0 1 0 1.42L10 10.72V18a3.5 1.3 0 1 1-2 0V4a1 1 0 0 1 1-1Zm6.5 13a2 2 0 1 1 0 4 2 2 0 0 1 0-4Z" />
                              </svg>
                            ) : (
                              <TrophyIcon className="w-3 h-3 text-[#0f3d2e]" />
                            )}
                          </span>
                          <span>{myFinished ? "Leaderboard" : isLive ? "Resume" : "Lobby"}</span>
                        </button>
                      </div>
                    );
                  })}
                </section>
              )}
              {/* Featured Next Round Hero Card (Regal Deep Navy #0f3d2e + Champagne Gold #c9f26b) */}
              {featuredRound && (
              <section className="px-4 mt-5">
                <span className="text-[10.5px] font-bold tracking-[0.16em] text-[#0f3d2e]/60 uppercase block mb-2.5 px-1">
                  NEXT OFFICIAL TOURNAMENT
                </span>
                <div className="rounded-[28px] bg-[#0f3d2e] text-[#F9F6F0] p-5 relative overflow-hidden shadow-lg shadow-[#0f3d2e]/20 border border-[#1f6b4f]">
                  {/* Top Row: Event Overview micro-label + format */}
                  <div className="relative flex items-center justify-between gap-2">
                    <span className="text-[11px] font-semibold tracking-[0.2em] text-[#c9f26b] uppercase">
                      {featuredRound.isWaitlisted
                        ? "WAITLISTED"
                        : featuredRound.isLive
                          ? "LIVE TODAY"
                          : featuredRound.daysUntil && featuredRound.daysUntil > 0
                            ? `IN ${featuredRound.daysUntil} ${featuredRound.daysUntil === 1 ? "DAY" : "DAYS"}`
                            : "UPCOMING ROUND"}
                    </span>
                    <span className="text-xs font-normal text-white/70 truncate">
                      {featuredRound.format} · {featuredRound.holes} Holes
                    </span>
                  </div>

                  {/* Circular Club Logo Medallion + Title */}
                  <div className="relative mt-4 flex items-center gap-3.5">
                    <div className="w-12 h-12 rounded-full bg-white text-[#0f3d2e] flex items-center justify-center font-serif font-bold text-[14px] shrink-0 overflow-hidden shadow-xs border border-white/25 p-2">
                      <SmartImage
                        src={featuredRound.clubLogo}
                        alt={featuredRound.clubName}
                        shimmerTheme="editorial"
                        className="w-full h-full object-contain rounded-full"
                        fallback={<span>{getTwoInitials(featuredRound.clubName)}</span>}
                      />
                    </div>
                    <div className="min-w-0">
                      <h2
                        className="font-serif text-[21px] font-bold text-[#F9F6F0] leading-snug truncate"
                        style={{ fontFamily: "'Fraunces', Georgia, Cambria, serif" }}
                      >
                        {featuredRound.name}
                      </h2>
                      <p className="text-[12.5px] font-normal text-white/75 truncate mt-0.5">
                        {featuredRound.clubName}
                      </p>
                    </div>
                  </div>

                  {/* 2-Column Metrics Strip (Tee Time | Division — with subtle top horizontal divider) */}
                  <div className="relative grid grid-cols-2 divide-x divide-white/15 mt-4 pt-4 border-t border-white/15 text-center">
                    <div className="px-2 flex flex-col items-center">
                      <div
                        className="font-serif text-[18px] font-bold leading-tight text-[#F9F6F0] truncate max-w-full"
                        style={{ fontFamily: "'Fraunces', Georgia, Cambria, serif" }}
                      >
                        {featuredRound.teeTime}
                      </div>
                      <div className="text-[11px] font-normal text-white/70 mt-1">
                        {featuredRound.teeTimeLabel}
                      </div>
                    </div>

                    <div className="px-2 flex flex-col items-center">
                      <div
                        className="font-serif text-[18px] font-bold leading-tight text-[#c9f26b] truncate max-w-full"
                        style={{ fontFamily: "'Fraunces', Georgia, Cambria, serif" }}
                      >
                        {featuredRound.division}
                      </div>
                      <div className="text-[11px] font-normal text-white/70 mt-1">Division</div>
                    </div>
                  </div>

                  {/* Primary Action CTA */}
                  <button
                    type="button"
                    onClick={() => openTournament(featuredRound.tournament, featuredRound.isLive && !featuredRound.isWaitlisted)}
                    className="relative w-full mt-5 h-12 rounded-full bg-[#c9f26b] hover:bg-[#ECCE74] active:scale-[0.99] text-[#0f3d2e] font-semibold text-[13.5px] flex items-center justify-center gap-2 transition-all cursor-pointer shadow-md"
                  >
                    <span>
                      {featuredRound.isLive && !featuredRound.isWaitlisted
                        ? "Start Live Scoring"
                        : "View Tournament & Tee Sheet"}
                    </span>
                    <ArrowRightIcon className="w-4 h-4" />
                  </button>
                </div>
              </section>
              )}

              {/* Remaining Upcoming Registered Rounds */}
              {remainingUpcoming.length > 0 && (
                <section className="px-4 mt-6">
                  <span className="text-[10px] font-bold tracking-[0.16em] text-[#0f3d2e]/55 uppercase block mb-3">
                    UPCOMING SCHEDULE
                  </span>
                  <div className="space-y-2.5">
                    {remainingUpcoming.map((item: any) => (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => openTournament(item.tournament, false)}
                        className="w-full bg-[#fffdf7] hover:bg-white rounded-[20px] border border-[#0f3d2e]/10 p-3.5 flex items-center justify-between gap-3 text-left shadow-2xs transition-all cursor-pointer"
                      >
                        <div className="flex items-center gap-3 min-w-0 flex-1">
                          <div className="w-12 h-12 rounded-xl bg-[#f5f1e6] border border-[#0f3d2e]/12 flex flex-col items-center justify-center shrink-0">
                            <span className="text-[9.5px] font-bold text-[#0f3d2e]/65 tracking-wider leading-none">
                              {item.month}
                            </span>
                            <span
                              className="font-serif text-[18px] font-bold text-[#0f3d2e] leading-none mt-1"
                              style={{ fontFamily: "'Fraunces', Georgia, Cambria, serif" }}
                            >
                              {item.day}
                            </span>
                          </div>
                          <div className="min-w-0 flex-1">
                            <h3 className="text-[14.5px] font-bold text-[#0f3d2e] truncate leading-snug">
                              {item.name}
                            </h3>
                            <p className="text-[12px] text-[#0f3d2e]/60 truncate mt-0.5">
                              {item.clubName} · {item.division}
                            </p>
                          </div>
                        </div>
                        <ChevronRightIcon className="w-4 h-4 text-[#0f3d2e]/35 shrink-0" />
                      </button>
                    ))}
                  </div>
                </section>
              )}
            </>
          ) : (
            loadingPlayGolf ? (
              <section className="px-4 mt-4 space-y-3" aria-label="Loading upcoming rounds">
                {[0, 1].map((i) => (
                  <div
                    key={i}
                    className="rounded-[22px] bg-[#fffdf7] border border-[#0f3d2e]/10 p-4 flex items-center gap-3.5 animate-pulse"
                  >
                    <div className="w-12 h-12 rounded-[14px] bg-[#0f3d2e]/10 shrink-0" />
                    <div className="flex-1 space-y-2">
                      <div className="h-4 w-44 rounded bg-[#0f3d2e]/12" />
                      <div className="h-3 w-28 rounded bg-[#0f3d2e]/8" />
                    </div>
                  </div>
                ))}
              </section>
            ) : (
            /* Empty Upcoming State (Seamless #f5f1e6 page background + Champagne Gold double halo) */
            <section className="px-6 mt-8">
              <div className="bg-[#f5f1e6] py-6 text-center">
                <div className="w-[100px] h-[100px] rounded-[32px] bg-[#c9f26b]/30 grid place-items-center mx-auto mb-5">
                  <div className="w-[76px] h-[76px] rounded-[24px] bg-[#c9f26b] border border-[#0f3d2e]/10 grid place-items-center text-[#0f3d2e]">
                    <CalendarDaysIcon className="w-8 h-8" />
                  </div>
                </div>
                <h2
                  className="font-serif text-[22px] font-bold text-[#0f3d2e]"
                  style={{ fontFamily: "'Fraunces', Georgia, Cambria, serif" }}
                >
                  No upcoming rounds
                </h2>
                <p className="text-[13.5px] text-[#0f3d2e]/65 mt-2 max-w-[260px] mx-auto leading-relaxed">
                  Register for a club tournament to see your tee times, flights, and live scoring schedule here.
                </p>
                <button
                  type="button"
                  onClick={() => switchScreen("tournaments")}
                  className="mt-6 w-full h-12 rounded-full bg-[#0f3d2e] hover:bg-[#1f6b4f] text-[#F9F6F0] font-semibold text-[14px] flex items-center justify-center gap-2 cursor-pointer transition-all shadow-md shadow-[#0f3d2e]/20"
                >
                  <span>Discover Tournaments</span>
                  <ArrowRightIcon className="w-4 h-4 text-[#c9f26b]" />
                </button>
              </div>
            </section>
            )
          )
        ) : (
          /* 4. COMPLETED TAB */
          <section className="px-4 mt-4 space-y-4">
            {(groupedCompletedEvents.length > 0 || completedPlayGolfItems.length > 0) && (
              <div className="flex items-center gap-1.5 overflow-x-auto scrollbar-hide pb-0.5">
                {(
                  [
                    {
                      id: "all" as const,
                      label: `All (${groupedCompletedEvents.length + completedPlayGolfItems.length})`,
                    },
                    {
                      id: "official" as const,
                      label: `Official Tours (${groupedCompletedEvents.length})`,
                    },
                    {
                      id: "mini" as const,
                      label: `Mini Tours (${completedPlayGolfItems.filter((i: any) => i.kind === "mini").length})`,
                    },
                    {
                      id: "normal" as const,
                      label: `Normal Rounds (${completedPlayGolfItems.filter((i: any) => i.kind === "casual").length})`,
                    },
                  ]
                ).map((pill) => (
                  <button
                    key={pill.id}
                    type="button"
                    onClick={() => setCompletedTypeFilter(pill.id)}
                    className={`px-3 py-1.5 rounded-full text-[11.5px] font-bold whitespace-nowrap shrink-0 transition-all cursor-pointer ${
                      completedTypeFilter === pill.id
                        ? "bg-[#0f3d2e] text-white shadow-xs"
                        : "bg-[#fffdf7] text-[#0f3d2e]/70 border border-[#0f3d2e]/12 hover:text-[#0f3d2e]"
                    }`}
                  >
                    {pill.label}
                  </button>
                ))}
              </div>
            )}

            {(() => {
              const completedMinis =
                completedTypeFilter === "all" || completedTypeFilter === "mini"
                  ? completedPlayGolfItems.filter((i: any) => i.kind === "mini")
                  : [];
              const completedNormals =
                completedTypeFilter === "all" || completedTypeFilter === "normal"
                  ? completedPlayGolfItems.filter((i: any) => i.kind === "casual")
                  : [];
              const showOfficials =
                completedTypeFilter === "all" || completedTypeFilter === "official";
              const hasAnyVisible =
                (showOfficials && groupedCompletedEvents.length > 0) ||
                completedMinis.length > 0 ||
                completedNormals.length > 0;

              if (!hasAnyVisible && !loadingPlayGolf) {
                return (
                  <div className="bg-[#f5f1e6] px-2 py-10 text-center">
                    <div className="w-[100px] h-[100px] rounded-[32px] bg-[#c9f26b]/35 grid place-items-center mx-auto mb-5">
                      <div className="w-[76px] h-[76px] rounded-[24px] bg-[#c9f26b] border border-[#0f3d2e]/10 grid place-items-center text-[#0f3d2e]">
                        <TrophyIcon className="w-8 h-8" />
                      </div>
                    </div>
                    <h2 className="text-[22px] font-bold text-[#0f3d2e]">
                      No completed rounds yet
                    </h2>
                    <p className="text-[13.5px] text-[#0f3d2e]/65 mt-2 max-w-[260px] mx-auto leading-relaxed">
                      Once you finish a tournament, normal game, or mini tournament, your scorecards will appear here.
                    </p>
                  </div>
                );
              }

              return (
                <>
                  {completedMinis.length > 0 && (
                    <div className="space-y-2.5">
                      <span className="text-[10.5px] font-bold tracking-[0.16em] text-[#1f6b4f] uppercase block px-1">
                        MINI TOURS ({completedMinis.length})
                      </span>
                      {completedMinis.map((item: any) => (
                        <button
                          key={item.key}
                          type="button"
                          onClick={() => void openCompletedPlayGolfDetail({ id: item.id, kind: "mini" })}
                          className="w-full text-left rounded-[22px] bg-[#fffdf7] border border-[#0f3d2e]/10 hover:border-[#1f6b4f]/40 p-3.5 flex items-center justify-between gap-3 shadow-2xs transition-all cursor-pointer"
                        >
                          <div className="flex items-center gap-3 min-w-0 flex-1">
                            <div className="w-12 h-12 rounded-[14px] bg-[#f5f1e6] border border-[#0f3d2e]/10 flex flex-col items-center justify-center shrink-0">
                              <span className="text-[9.5px] font-bold uppercase tracking-wider text-[#1f6b4f] leading-none">
                                {item.month}
                              </span>
                              <span className="text-[17px] font-bold text-[#0f3d2e] leading-tight tabular-nums">
                                {item.day}
                              </span>
                            </div>
                            <div className="min-w-0 flex-1">
                              <span className="inline-block px-2 py-0.5 rounded-full bg-[#c9f26b] text-[#0f3d2e] text-[9px] font-extrabold uppercase tracking-wider mb-1">
                                MINI TOUR
                              </span>
                              <h3 className="text-[14.5px] font-bold text-[#0f3d2e] truncate leading-snug">
                                {item.title}
                              </h3>
                              <p className="text-[12px] text-[#0f3d2e]/60 truncate mt-0.5">
                                {item.subtitle}
                              </p>
                            </div>
                          </div>
                          <div className="text-right shrink-0">
                            <span className="text-[20px] font-bold text-[#0f3d2e] leading-none block tabular-nums">
                              {item.gross}
                            </span>
                            <span className="text-[9px] font-bold tracking-wider text-[#1f6b4f] uppercase">
                              {item.scoreLabel}
                            </span>
                          </div>
                        </button>
                      ))}
                    </div>
                  )}

                  {completedNormals.length > 0 && (
                    <div className="space-y-2.5">
                      <span className="text-[10.5px] font-bold tracking-[0.16em] text-[#1f6b4f] uppercase block px-1">
                        NORMAL ROUNDS ({completedNormals.length})
                      </span>
                      {completedNormals.map((item: any) => (
                        <button
                          key={item.key}
                          type="button"
                          onClick={() => void openCompletedPlayGolfDetail({ id: item.id, kind: "casual" })}
                          className="w-full text-left rounded-[22px] bg-[#fffdf7] border border-[#0f3d2e]/10 hover:border-[#1f6b4f]/40 p-3.5 flex items-center justify-between gap-3 shadow-2xs transition-all cursor-pointer"
                        >
                          <div className="flex items-center gap-3 min-w-0 flex-1">
                            <div className="w-12 h-12 rounded-[14px] bg-[#f5f1e6] border border-[#0f3d2e]/10 flex flex-col items-center justify-center shrink-0">
                              <span className="text-[9.5px] font-bold uppercase tracking-wider text-[#1f6b4f] leading-none">
                                {item.month}
                              </span>
                              <span className="text-[17px] font-bold text-[#0f3d2e] leading-tight tabular-nums">
                                {item.day}
                              </span>
                            </div>
                            <div className="min-w-0 flex-1">
                              <span className="inline-block px-2 py-0.5 rounded-full bg-[#f5f1e6] border border-[#0f3d2e]/12 text-[#1f6b4f] text-[9px] font-extrabold uppercase tracking-wider mb-1">
                                NORMAL ROUND
                              </span>
                              <h3 className="text-[14.5px] font-bold text-[#0f3d2e] truncate leading-snug">
                                {item.title}
                              </h3>
                              <p className="text-[12px] text-[#0f3d2e]/60 truncate mt-0.5">
                                {item.subtitle}
                              </p>
                            </div>
                          </div>
                          <div className="text-right shrink-0">
                            <span className="text-[20px] font-bold text-[#0f3d2e] leading-none block tabular-nums">
                              {item.gross}
                            </span>
                            <span className="text-[9px] font-bold tracking-wider text-[#1f6b4f] uppercase">
                              {item.scoreLabel}
                            </span>
                          </div>
                        </button>
                      ))}
                    </div>
                  )}

                  {showOfficials && groupedCompletedEvents.length > 0 && (
                    <div className="space-y-2.5">
                      <span className="text-[10.5px] font-bold tracking-[0.16em] text-[#1f6b4f] uppercase block px-1">
                        OFFICIAL TOURS ({groupedCompletedEvents.length})
                      </span>
                      {groupedCompletedEvents.slice(0, completedAutoReveal.visibleCount).map((item) => (
                        <button
                          key={item.id}
                          type="button"
                          onClick={() => setSelectedCompletedRound(item.defaultRound)}
                          className="w-full text-left rounded-[22px] bg-[#fffdf7] border border-[#0f3d2e]/10 hover:border-[#1f6b4f]/40 p-3.5 flex items-center justify-between gap-3 shadow-2xs transition-all cursor-pointer"
                        >
                          <div className="flex items-center gap-3 min-w-0 flex-1">
                            <div className="w-12 h-12 rounded-[14px] bg-[#f5f1e6] border border-[#0f3d2e]/10 flex flex-col items-center justify-center shrink-0">
                              <span className="text-[9.5px] font-bold uppercase tracking-wider text-[#1f6b4f] leading-none">
                                {item.month}
                              </span>
                              <span className="text-[17px] font-bold text-[#0f3d2e] leading-tight tabular-nums">
                                {item.day}
                              </span>
                            </div>
                            <div className="min-w-0 flex-1">
                              <span className="inline-block px-2 py-0.5 rounded-full bg-[#0f3d2e] text-[#c9f26b] text-[9px] font-extrabold uppercase tracking-wider mb-1">
                                OFFICIAL TOUR
                              </span>
                              <h3 className="text-[14.5px] font-bold text-[#0f3d2e] truncate leading-snug">
                                {item.title}
                              </h3>
                              <p className="text-[12px] text-[#0f3d2e]/60 truncate mt-0.5">
                                {item.subtitle}
                              </p>
                            </div>
                          </div>
                          <div className="text-right shrink-0">
                            <span className="text-[20px] font-bold text-[#0f3d2e] leading-none block tabular-nums">
                              {item.displayGross}
                            </span>
                            <span className="text-[9px] font-bold tracking-wider text-[#1f6b4f] uppercase">
                              {item.scoreLabel}
                            </span>
                          </div>
                        </button>
                      ))}
                      {completedAutoReveal.hasMore && (
                        <div ref={completedAutoReveal.sentinelRef} className="h-2 w-full" aria-hidden="true" />
                      )}
                    </div>
                  )}
                </>
              );
            })()}
          </section>
        )}
      </div>

      {/* Completed Play Golf Scorecard / Mini Tournament Standings Bottom Sheet (Regal Navy #0f3d2e + Champagne Gold #c9f26b) */}
      {selectedPlayGolfDetail && (
        <div className="absolute inset-0 z-50 bg-[#0f3d2e]/55 backdrop-blur-[2px] flex flex-col justify-end">
          <div className="w-full max-w-[560px] mx-auto max-h-[82%] rounded-t-[28px] bg-[#fffdf7] border-t border-[#0f3d2e]/12 shadow-2xl flex flex-col overflow-hidden">
            <div className="pt-3 pb-1 flex justify-center shrink-0">
              <div className="w-10 h-1.5 rounded-full bg-[#0f3d2e]/15" />
            </div>
            <div className="px-5 pt-2 pb-3.5 border-b border-[#0f3d2e]/10 flex items-center justify-between gap-2 shrink-0">
              <div className="min-w-0">
                <span className="text-[10px] font-bold uppercase tracking-[0.16em] text-[#0f3d2e]/60">
                  {selectedPlayGolfDetail.kind === "mini" ? "MINI TOURNAMENT RESULTS" : "NORMAL ROUND SCORECARD"}
                </span>
                <h3
                  className="font-serif text-[18px] font-bold text-[#0f3d2e] truncate mt-0.5"
                  style={{ fontFamily: "'Fraunces', Georgia, Cambria, serif" }}
                >
                  {selectedPlayGolfDetail.loading
                    ? "Loading..."
                    : selectedPlayGolfDetail.kind === "mini"
                      ? selectedPlayGolfDetail.data?.name
                      : selectedPlayGolfDetail.data?.course?.name || "Normal Round"}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setSelectedPlayGolfDetail(null)}
                aria-label="Close"
                className="w-9 h-9 rounded-full bg-[#f5f1e6] hover:bg-[#ebe5d5] border border-[#0f3d2e]/12 grid place-items-center text-[#0f3d2e] transition-colors cursor-pointer shrink-0"
              >
                <XMarkIcon className="w-4 h-4" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-4 pb-6 space-y-4">
              {selectedPlayGolfDetail.loading ? (
                <div className="space-y-3 animate-pulse" aria-label="Loading results">
                  <div className="rounded-2xl bg-[#0f3d2e]/85 p-4 flex items-center justify-between">
                    <div className="space-y-2">
                      <div className="h-2.5 w-16 rounded-full bg-[#c9f26b]/40" />
                      <div className="h-4 w-36 rounded-md bg-white/25" />
                      <div className="h-2.5 w-28 rounded-full bg-white/15" />
                    </div>
                    <div className="h-7 w-14 rounded-lg bg-[#c9f26b]/35" />
                  </div>
                  <div className="space-y-2">
                    {[0, 1, 2, 3].map((idx) => (
                      <div
                        key={idx}
                        className="rounded-xl bg-[#f5f1e6] border border-[#0f3d2e]/10 px-3.5 py-3 flex items-center justify-between gap-3"
                      >
                        <div className="flex items-center gap-2.5 flex-1">
                          <div className="h-3.5 w-6 rounded bg-[#0f3d2e]/15" />
                          <div className="h-3.5 w-32 rounded bg-[#0f3d2e]/15" />
                        </div>
                        <div className="h-4 w-14 rounded bg-[#0f3d2e]/12" />
                      </div>
                    ))}
                  </div>
                </div>
              ) : selectedPlayGolfDetail.kind === "mini" && selectedPlayGolfDetail.data ? (
                <>
                  <div className="rounded-2xl bg-[#0f3d2e] text-[#F9F6F0] p-4 flex items-center justify-between">
                    <div>
                      <span className="text-[9.5px] font-bold uppercase tracking-[0.16em] text-[#c9f26b]">
                        WINNER
                      </span>
                      <p className="font-serif text-[17px] font-bold mt-0.5" style={{ fontFamily: "'Fraunces', Georgia, Cambria, serif" }}>
                        {selectedPlayGolfDetail.data.standings?.[0]?.name || "—"}
                      </p>
                      <p className="text-[11px] text-white/70">
                        {selectedPlayGolfDetail.data.course?.name} · {selectedPlayGolfDetail.data.joinCode}
                      </p>
                    </div>
                    <div className="text-right">
                      <span className="font-serif text-[24px] font-bold text-[#c9f26b]" style={{ fontFamily: "'Fraunces', Georgia, Cambria, serif" }}>
                        {selectedPlayGolfDetail.data.format === "STABLEFORD"
                          ? `${selectedPlayGolfDetail.data.standings?.[0]?.stablefordPoints ?? 0} pts`
                          : selectedPlayGolfDetail.data.standings?.[0]?.gross || "—"}
                      </span>
                    </div>
                  </div>

                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between px-0.5">
                      <span className="text-[10px] font-bold uppercase tracking-[0.16em] text-[#1f6b4f]">
                        FINAL STANDINGS
                      </span>
                      <span className="text-[10px] font-medium text-[#0f3d2e]/50">
                        Tap any player for scorecard
                      </span>
                    </div>
                    {(selectedPlayGolfDetail.data.standings || []).map((row: any) => {
                      const totalHoles =
                        selectedPlayGolfDetail.data.course?.holes?.length ||
                        (selectedPlayGolfDetail.data.holesMode === "FULL_18" ? 18 : 9);
                      const isFinishedRow = Boolean(row.isFinished || row.thru >= totalHoles);
                      const rankText = row.isWithdrawn
                        ? "WD"
                        : row.status === "DISQUALIFIED"
                          ? "DQ"
                          : row.status === "FORFEITED"
                            ? "FOR"
                            : row.rankLabel || String(row.rank);
                      return (
                        <button
                          key={row.participantId}
                          type="button"
                          onClick={() => setSelectedMiniPlayerScorecard(row)}
                          className="w-full text-left rounded-xl bg-white hover:bg-[#f5f1e6]/60 border border-[#0f3d2e]/10 px-3 py-2.5 flex items-center justify-between gap-2 transition-colors cursor-pointer"
                        >
                          <div className="flex items-center gap-2.5 min-w-0">
                            <span className="min-w-[28px] text-center font-bold text-[12.5px] text-[#0f3d2e] tabular-nums whitespace-nowrap">
                              {rankText}
                            </span>
                            <div className="min-w-0">
                              <span className="text-[13px] font-semibold text-[#0f3d2e] truncate block">
                                {row.name}
                              </span>
                              <span className="text-[10.5px] text-[#0f3d2e]/55 block">
                                {row.isWithdrawn
                                  ? "Withdrawn"
                                  : row.thru > 0
                                    ? isFinishedRow
                                      ? "Finished (F)"
                                      : `Thru ${row.thru}`
                                    : "Not started"}
                              </span>
                            </div>
                          </div>
                          <div className="text-right shrink-0 flex items-center gap-1.5 tabular-nums">
                            {row.isWithdrawn ? (
                              <span className="text-[12px] font-bold text-rose-600">WD</span>
                            ) : selectedPlayGolfDetail.data.format === "STABLEFORD" ? (
                              <span className="text-[12.5px] font-bold text-[#009A60]">
                                {row.stablefordPoints} pts
                              </span>
                            ) : (
                              <>
                                <span className="text-[13px] font-bold text-[#0f3d2e]">
                                  {row.gross}
                                </span>
                                <span
                                  className={`text-[12px] font-extrabold ${getToParColorClass(row.toPar, row.thru)}`}
                                >
                                  ({formatToParShort(row.toPar)})
                                </span>
                              </>
                            )}
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </>
              ) : selectedPlayGolfDetail.data ? (
                <>
                  <div className="rounded-2xl bg-[#0f3d2e] text-[#F9F6F0] p-4 grid grid-cols-3 text-center divide-x divide-white/15">
                    <div>
                      <span className="text-[9.5px] font-bold uppercase tracking-wider text-[#c9f26b] block">
                        GROSS
                      </span>
                      <span className="font-serif text-[22px] font-bold" style={{ fontFamily: "'Fraunces', Georgia, Cambria, serif" }}>
                        {selectedPlayGolfDetail.data.totalStrokes || "—"}
                      </span>
                    </div>
                    <div>
                      <span className="text-[9.5px] font-bold uppercase tracking-wider text-[#c9f26b] block">
                        HOLES
                      </span>
                      <span className="font-serif text-[22px] font-bold" style={{ fontFamily: "'Fraunces', Georgia, Cambria, serif" }}>
                        {selectedPlayGolfDetail.data.holesCompleted || 0}
                      </span>
                    </div>
                    <div>
                      <span className="text-[9.5px] font-bold uppercase tracking-wider text-[#c9f26b] block">
                        PUTTS
                      </span>
                      <span className="font-serif text-[22px] font-bold" style={{ fontFamily: "'Fraunces', Georgia, Cambria, serif" }}>
                        {selectedPlayGolfDetail.data.totalPutts || 0}
                      </span>
                    </div>
                  </div>

                  <div className="grid grid-cols-3 gap-2">
                    {(selectedPlayGolfDetail.data.course?.holes || []).map((h: any) => {
                      const entry = selectedPlayGolfDetail.data.holeScores?.[String(h.holeNumber)];
                      return (
                        <div
                          key={h.holeNumber}
                          className="rounded-xl bg-white border border-[#0f3d2e]/10 p-2.5 text-center"
                        >
                          <div className="text-[10px] font-bold text-[#0f3d2e]/65">
                            H{h.holeNumber} · P{h.par}
                          </div>
                          <div
                            className="font-serif text-[18px] font-bold text-[#0f3d2e] mt-0.5"
                            style={{ fontFamily: "'Fraunces', Georgia, Cambria, serif" }}
                          >
                            {entry?.strokes ?? "—"}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </>
              ) : null}
            </div>
          </div>
        </div>
      )}
      {/* Cancel / Leave Play Golf Event Flush Bottom Sheet (Regal Navy #0f3d2e + Champagne Gold #c9f26b) */}
      {cancelPlayGolfTarget && (
        <div className="absolute inset-0 z-50 bg-[#0f3d2e]/55 backdrop-blur-[2px] flex flex-col justify-end">
          <div className="w-full max-w-[560px] mx-auto rounded-t-[28px] bg-[#fffdf7] border-t border-[#0f3d2e]/12 shadow-2xl px-5 pt-3 pb-6 space-y-4">
            <div className="w-10 h-1.5 rounded-full bg-[#0f3d2e]/15 mx-auto" />
            <div className="flex flex-col items-center text-center">
              <div className="w-16 h-16 rounded-[24px] bg-[#c9f26b]/30 flex items-center justify-center">
                <div className="w-12 h-12 rounded-[18px] bg-[#c9f26b] border border-[#0f3d2e]/10 flex items-center justify-center text-[#0f3d2e]">
                  <XMarkIcon className="w-5 h-5" />
                </div>
              </div>
              <h3
                className="font-serif text-[19px] font-bold text-[#0f3d2e] mt-3"
                style={{ fontFamily: "'Fraunces', Georgia, Cambria, serif" }}
              >
                {cancelPlayGolfTarget.kind === "casual"
                  ? "End In-Progress Round?"
                  : cancelPlayGolfTarget.item.isHost
                    ? "Cancel Mini Tournament?"
                    : "Leave Mini Tournament?"}
              </h3>
              <p className="text-[13px] text-[#0f3d2e]/70 leading-relaxed mt-1.5">
                {cancelPlayGolfTarget.kind === "casual" ? (
                  <>
                    Your active round at{" "}
                    <strong className="text-[#0f3d2e]">
                      {cancelPlayGolfTarget.item.course?.name || "this course"}
                    </strong>{" "}
                    will be closed and removed from your active rounds.
                  </>
                ) : cancelPlayGolfTarget.item.isHost ? (
                  <>
                    Cancelling{" "}
                    <strong className="text-[#0f3d2e]">{cancelPlayGolfTarget.item.name}</strong> (
                    {cancelPlayGolfTarget.item.joinCode}) will close it for all joined players and
                    free up your hosting slot.
                  </>
                ) : (
                  <>
                    You will leave{" "}
                    <strong className="text-[#0f3d2e]">{cancelPlayGolfTarget.item.name}</strong>{" "}
                    and your spot will reopen for another player.
                  </>
                )}
              </p>
            </div>
            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                disabled={cancellingPlayGolf}
                onClick={() => setCancelPlayGolfTarget(null)}
                className="h-11 rounded-full bg-white border border-[#0f3d2e]/15 text-[#0f3d2e] text-[13px] font-semibold cursor-pointer"
              >
                Keep Event
              </button>
              <button
                type="button"
                disabled={cancellingPlayGolf}
                onClick={() => void handleConfirmCancelPlayGolfFromRounds()}
                className="h-11 rounded-full bg-rose-600 hover:bg-rose-700 text-white text-[13px] font-semibold cursor-pointer disabled:opacity-60"
              >
                {cancellingPlayGolf
                  ? "Updating..."
                  : cancelPlayGolfTarget.kind === "casual"
                    ? "End Round"
                    : cancelPlayGolfTarget.item.isHost
                      ? "Cancel Event"
                      : "Leave Event"}
              </button>
            </div>
          </div>
        </div>
      )}
      {selectedMiniPlayerScorecard && selectedPlayGolfDetail?.data && (
        <MiniPlayerScorecardModal
          player={selectedMiniPlayerScorecard}
          holes={selectedPlayGolfDetail.data.course?.holes || []}
          tournamentName={selectedPlayGolfDetail.data.name || "Mini Tournament"}
          courseName={selectedPlayGolfDetail.data.course?.name || "Golf Course"}
          format={selectedPlayGolfDetail.data.format || "STROKE_PLAY"}
          onClose={() => setSelectedMiniPlayerScorecard(null)}
        />
      )}
    </div>
  );
}
