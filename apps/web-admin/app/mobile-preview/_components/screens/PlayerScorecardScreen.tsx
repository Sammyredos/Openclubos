"use client";

import React, { useState, useEffect, useMemo, useCallback, useRef } from "react";
import {
  ArrowLeft,
  ChevronLeft,
  Share2,
  Flag,
  RefreshCw,
  MessageCircle,
  CheckCircle2,
} from "lucide-react";
import { formatHandicap, formatPlayerName } from "@/lib/utils";
import { SmartImage } from "@/components/ui/smart-image";
import { useTournamentLiveSocket } from "@/hooks/use-tournament-live-socket";
import { playGolfApi } from "@/lib/api/play-golf";
import { nativeShare, getMobileApiBase } from "../../_lib/helpers";

interface ScorecardHole {
  hole: number;
  par: number;
  yards?: number;
  strokes: number | null;
}

function getScoreLabel(strokes: number | null, par: number): { label: string; detail: string } {
  if (strokes === null) {
    return { label: "Not scored", detail: "Playing now · not scored yet" };
  }
  const diff = strokes - par;
  if (strokes === 1) return { label: "Hole-in-One", detail: `Hole-in-One · ${diff} under par` };
  if (diff <= -2) return { label: "Eagle", detail: `Eagle · ${diff} under par` };
  if (diff === -1) return { label: "Birdie", detail: "Birdie · -1 under par" };
  if (diff === 0) return { label: "Par", detail: "Par · Even" };
  if (diff === 1) return { label: "Bogey", detail: "Bogey · +1 over par" };
  if (diff === 2) return { label: "Double Bogey", detail: "Double Bogey · +2 over par" };
  return { label: `+${diff}`, detail: `+${diff} over par` };
}

function formatToParValue(raw: unknown, playedCount: number, diffSum: number): string {
  if (playedCount === 0) {
    if (typeof raw === "string" && raw.trim() && raw !== "--") return raw;
    return "E";
  }
  if (diffSum === 0) return "E";
  return diffSum > 0 ? `+${diffSum}` : `${diffSum}`;
}

function formatRelativeTime(updatedAt: Date, nowTick: number): string {
  const diffSec = Math.max(0, Math.floor((nowTick - updatedAt.getTime()) / 1000));
  if (diffSec < 15) return "just now";
  if (diffSec < 60) return `${diffSec}s ago`;
  const mins = Math.floor(diffSec / 60);
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  return `${hrs}h ago`;
}

export function PlayerScorecardScreen({ ctx }: { ctx: any }) {
  const {
    targetScreen,
    switchScreen,
    goBack,
    showToast,
    selectedPlayerForScorecard,
    scorecardViewSection,
    setScorecardViewSection,
    activeCompetitorsData = [],
    activeTournament,
    setActiveChatFriend,
    refreshLiveLeaderboard,
    getInMemoryMobileToken,
    lastPlayGolfSocketEvent,
  } = ctx;

  const [liveSessionOverride, setLiveSessionOverride] = useState<any | null>(null);
  const [lastUpdatedAt, setLastUpdatedAt] = useState<Date>(() => new Date());
  const [nowTick, setNowTick] = useState<number>(() => Date.now());
  const [selectedHoleNum, setSelectedHoleNum] = useState<number | null>(null);
  const [isSyncing, setIsSyncing] = useState(false);
  const [justFinishedBanner, setJustFinishedBanner] = useState(false);
  const wasFinishedRef = useRef<boolean | null>(null);

  // Always prefer the freshest live competitor object from activeCompetitorsData ONLY for official tournament scorecards
  // (never overwrite a Play Golf casual/mini scorecard with a tournament stub!)
  const baseCompetitor = useMemo(() => {
    const picked = selectedPlayerForScorecard || activeCompetitorsData[0] || null;
    if (!picked) return null;
    const isPlayGolfPicked = Boolean(
      picked.sessionId ||
        picked.mode === "casual" ||
        picked.mode === "mini" ||
        picked.mode === "tournament",
    );
    if (isPlayGolfPicked) return picked;
    const matchedLive = activeCompetitorsData.find(
      (c: any) =>
        (picked.id && c.id === picked.id) ||
        (picked.name && c.name?.toLowerCase() === picked.name?.toLowerCase()),
    );
    return matchedLive ? { ...picked, ...matchedLive } : picked;
  }, [selectedPlayerForScorecard, activeCompetitorsData]);

  const competitor = useMemo(() => {
    if (!baseCompetitor) return null;
    if (!liveSessionOverride) return baseCompetitor;
    return { ...baseCompetitor, ...liveSessionOverride };
  }, [baseCompetitor, liveSessionOverride]);

  const isPlayGolfCard = Boolean(
    competitor?.sessionId ||
      competitor?.mode === "casual" ||
      competitor?.mode === "mini" ||
      competitor?.mode === "tournament",
  );
  const tournamentId = isPlayGolfCard ? null : (competitor?.tournamentId || activeTournament?.id || null);
  const sessionId = competitor?.sessionId || null;

  // Reset overrides when switching to a different player
  useEffect(() => {
    setLiveSessionOverride(null);
    setSelectedHoleNum(null);
    setJustFinishedBanner(false);
    wasFinishedRef.current = null;
    setLastUpdatedAt(new Date());
  }, [selectedPlayerForScorecard?.id, selectedPlayerForScorecard?.sessionId, selectedPlayerForScorecard?.name]);

  // Relative timestamp ticker (pauses when tab is hidden)
  useEffect(() => {
    if (targetScreen !== "player-scorecard") return;
    const timer = setInterval(() => {
      if (typeof document !== "undefined" && document.hidden) return;
      setNowTick(Date.now());
    }, 15000);
    return () => clearInterval(timer);
  }, [targetScreen]);

  // Live Play Golf / Mini-Tournament friend scorecard refresh via GET /play-golf/friends-playing (+ completed session fallback)
  const fetchPlayGolfLive = useCallback(
    async (silent = true) => {
      if (!isPlayGolfCard && !sessionId) return;
      if (!silent) setIsSyncing(true);
      try {
        const backendBase = getMobileApiBase();
        const memToken =
          typeof getInMemoryMobileToken === "function" ? getInMemoryMobileToken() : null;
        const token =
          memToken || (typeof window !== "undefined" ? localStorage.getItem("token") : null);
        const headers: Record<string, string> = {};
        if (token) headers.Authorization = `Bearer ${token}`;

        const applyMatchSnapshot = (match: any) => {
          const rawHoles = Array.isArray(match.holes) ? match.holes : [];
          const matchHolesMode: "FULL_18" | "FRONT_9" | "BACK_9" =
            match.holesMode === "FRONT_9" || match.holesMode === "BACK_9"
              ? match.holesMode
              : rawHoles.length > 0 && rawHoles.length <= 9
                ? Number(rawHoles[0]?.hole ?? rawHoles[0]?.holeNumber ?? 1) >= 10
                  ? "BACK_9"
                  : "FRONT_9"
                : "FULL_18";
          const startNum = matchHolesMode === "BACK_9" ? 10 : 1;
          const len = matchHolesMode === "FULL_18" ? 18 : 9;
          const nextHoles: ScorecardHole[] = Array.from({ length: len }, (_, i) => {
            const holeNum = startNum + i;
            const found = rawHoles.find((h: any) => Number(h.hole ?? h.holeNumber) === holeNum);
            return {
              hole: holeNum,
              par: Number(found?.par ?? 4),
              yards: Number(found?.yards ?? found?.yardage ?? 380),
              strokes: found?.strokes != null ? Number(found.strokes) : null,
            };
          });
          setLiveSessionOverride({
            sessionId: match.sessionId || match.casualRoundId || match.miniTournamentId || sessionId,
            mode: match.mode || competitor?.mode,
            holesMode: matchHolesMode,
            holes: nextHoles,
            scoringFormat: match.scoringFormat || competitor?.scoringFormat,
            stablefordPoints: match.stablefordPoints ?? competitor?.stablefordPoints,
            club: match.courseName || competitor?.club,
            courseName: match.courseName || competitor?.courseName,
            tournament: match.tournamentLabel || match.courseName || competitor?.tournament,
            toPar: match.toPar ?? competitor?.toPar,
            thru: match.holesCompleted ?? competitor?.thru,
            gross: match.totalStrokes > 0 ? match.totalStrokes : "--",
            isCompleted: Boolean(match.isCompleted || match.roundCompleted),
            roundCompleted: Boolean(match.roundCompleted || match.isCompleted),
          });
          setLastUpdatedAt(new Date());
          setNowTick(Date.now());
        };

        const res = await fetch(`${backendBase}/play-golf/friends-playing`, {
          credentials: "include",
          headers,
          cache: "no-store",
        }).catch(() => null);
        let matched = false;
        if (res && res.ok) {
          const list = await res.json().catch(() => null);
          const items = Array.isArray(list) ? list : [];
          const match = items.find(
            (item: any) =>
              (sessionId &&
                (item.sessionId === sessionId ||
                  item.casualRoundId === sessionId ||
                  item.miniTournamentId === sessionId)) ||
              (competitor?.id && (item.id === competitor.id || item.userId === competitor.id)),
          );
          if (match) {
            matched = true;
            applyMatchSnapshot(match);
          }
        }
        // If round transitioned from IN_PROGRESS -> COMPLETED, fetch the final session snapshot directly
        if (!matched && sessionId) {
          const completedMatch = await playGolfApi
            .getFriendSessionLive(sessionId, competitor?.id, token)
            .catch(() => null);
          if (completedMatch) {
            applyMatchSnapshot(completedMatch);
          }
        }
      } finally {
        if (!silent) setIsSyncing(false);
      }
    },
    [isPlayGolfCard, sessionId, getInMemoryMobileToken, competitor?.id, competitor?.mode, competitor?.scoringFormat, competitor?.stablefordPoints, competitor?.club, competitor?.courseName, competitor?.tournament, competitor?.toPar, competitor?.thru],
  );

  // Instant WebSocket updates for Play Golf / Mini-Tournament rounds (including Round Finished events)
  useEffect(() => {
    if (targetScreen !== "player-scorecard" || !lastPlayGolfSocketEvent?.payload) return;
    const payload = lastPlayGolfSocketEvent.payload;
    const matchesSession = Boolean(sessionId && payload.sessionId && payload.sessionId === sessionId);
    const matchesPlayer = Boolean(competitor?.id && payload.friendId && payload.friendId === competitor.id);
    if (!matchesSession && !matchesPlayer) return;

    const rawHoles = Array.isArray(payload.holes) ? payload.holes : [];
    const payloadCompleted = Boolean(payload.roundCompleted || payload.isPlaying === false);
    if (rawHoles.length > 0) {
      const nextHolesMode: "FULL_18" | "FRONT_9" | "BACK_9" =
        payload.holesMode === "FRONT_9" || payload.holesMode === "BACK_9"
          ? payload.holesMode
          : rawHoles.length <= 9
            ? Number(rawHoles[0]?.hole ?? rawHoles[0]?.holeNumber ?? 1) >= 10
              ? "BACK_9"
              : "FRONT_9"
            : "FULL_18";
      const startNum = nextHolesMode === "BACK_9" ? 10 : 1;
      const len = nextHolesMode === "FULL_18" ? 18 : 9;
      const normalizedHoles: ScorecardHole[] = Array.from({ length: len }, (_, i) => {
        const holeNum = startNum + i;
        const found = rawHoles.find((h: any) => Number(h.hole ?? h.holeNumber) === holeNum);
        return {
          hole: holeNum,
          par: Number(found?.par ?? 4),
          yards: Number(found?.yards ?? found?.yardage ?? 380),
          strokes: found?.strokes != null ? Number(found.strokes) : null,
        };
      });
      setLiveSessionOverride((prev: any) => ({
        ...(prev || {}),
        sessionId: payload.sessionId || sessionId,
        mode: payload.mode || competitor?.mode,
        holesMode: nextHolesMode,
        holes: normalizedHoles,
        courseName: payload.courseName || competitor?.courseName,
        club: payload.courseName || competitor?.club,
        toPar: payload.toPar ?? payload.score ?? competitor?.toPar,
        thru: typeof payload.thru === "number" ? payload.thru : competitor?.thru,
        gross: typeof payload.gross === "number" && payload.gross > 0 ? payload.gross : competitor?.gross,
        isCompleted: payloadCompleted,
        roundCompleted: payloadCompleted,
      }));
      setLastUpdatedAt(new Date());
      setNowTick(Date.now());
    } else {
      if (payloadCompleted) {
        setLiveSessionOverride((prev: any) => ({
          ...(prev || {}),
          isCompleted: true,
          roundCompleted: true,
        }));
      }
      void fetchPlayGolfLive(true);
    }
  }, [targetScreen, lastPlayGolfSocketEvent, sessionId, competitor?.id, competitor?.mode, competitor?.courseName, competitor?.club, competitor?.toPar, competitor?.thru, competitor?.gross, fetchPlayGolfLive]);

  // Real-time Socket.IO auto-updates for official tournament rounds
  useTournamentLiveSocket({
    tournamentId,
    enabled: targetScreen === "player-scorecard" && Boolean(tournamentId),
    onUpdate: () => {
      if (typeof refreshLiveLeaderboard === "function") {
        void refreshLiveLeaderboard();
      }
      setLastUpdatedAt(new Date());
      setNowTick(Date.now());
    },
  });

  // Foreground-only fallback sync for Play Golf / casual friend rounds (10s, pauses when backgrounded)
  useEffect(() => {
    if (targetScreen !== "player-scorecard" || !isPlayGolfCard) return;
    void fetchPlayGolfLive(true);
    const interval = setInterval(() => {
      if (typeof document !== "undefined" && document.hidden) return;
      void fetchPlayGolfLive(true);
    }, 10000);
    return () => clearInterval(interval);
  }, [targetScreen, isPlayGolfCard, fetchPlayGolfLive]);

  // Detect whether player is actively playing Full 18, Front 9, or Back 9
  const rawCompetitorHoles = Array.isArray(competitor?.holes) ? competitor.holes : [];
  const resolvedHolesMode: "FULL_18" | "FRONT_9" | "BACK_9" = (() => {
    if (competitor?.holesMode === "FRONT_9" || competitor?.holesMode === "BACK_9" || competitor?.holesMode === "FULL_18") {
      return competitor.holesMode;
    }
    if (rawCompetitorHoles.length > 0 && rawCompetitorHoles.length <= 9) {
      const nums = rawCompetitorHoles.map((h: any) => Number(h.hole ?? h.holeNumber ?? 0)).filter((n: number) => n > 0);
      if (nums.length > 0 && Math.min(...nums) >= 10) return "BACK_9";
      return "FRONT_9";
    }
    const tourHoleCount = Number(activeTournament?.holes ?? 0);
    if (tourHoleCount === 9) {
      const playedBack = rawCompetitorHoles.some((h: any) => Number(h.hole ?? h.holeNumber ?? 0) >= 10 && h.strokes != null);
      return playedBack ? "BACK_9" : "FRONT_9";
    }
    return "FULL_18";
  })();

  const totalHolesCount = resolvedHolesMode === "FULL_18" ? 18 : 9;
  const holesStartNum = resolvedHolesMode === "BACK_9" ? 10 : 1;

  // Normalize holes strictly to player's active format (1..18, 1..9, or 10..18)
  const holes: ScorecardHole[] = Array.from({ length: totalHolesCount }, (_, i) => {
    const holeNum = holesStartNum + i;
    const found = rawCompetitorHoles.find((h: any) => Number(h.hole ?? h.holeNumber) === holeNum) || null;
    return {
      hole: holeNum,
      par: Number(found?.par ?? 4),
      yards: Number(found?.yards ?? found?.yardage ?? 380),
      strokes: found?.strokes != null && !Number.isNaN(Number(found.strokes)) ? Number(found.strokes) : null,
    };
  });

  const front9 = resolvedHolesMode === "BACK_9" ? [] : holes.slice(0, 9);
  const back9 = resolvedHolesMode === "FRONT_9" ? [] : resolvedHolesMode === "BACK_9" ? holes : holes.slice(9, 18);

  const calcSplit = (slice: ScorecardHole[]) => {
    const parTotal = slice.reduce((acc, h) => acc + h.par, 0);
    const played = slice.filter((h) => h.strokes !== null);
    const gross = played.reduce((acc, h) => acc + (h.strokes || 0), 0);
    const parPlayed = played.reduce((acc, h) => acc + h.par, 0);
    const diff = played.length > 0 ? gross - parPlayed : 0;
    return { parTotal, playedCount: played.length, gross, diff };
  };

  const outStats = calcSplit(front9);
  const inStats = calcSplit(back9);
  const totalStats = calcSplit(holes);

  const thruCount = totalStats.playedCount > 0 ? totalStats.playedCount : 0;
  const isFinished = Boolean(
    competitor?.roundCompleted ||
    competitor?.isCompleted ||
    totalStats.playedCount >= totalHolesCount,
  );
  const lastScoredHole = [...holes].reverse().find((h) => h.strokes !== null)?.hole ?? null;
  const activePlayingHole = isFinished
    ? holes[holes.length - 1]?.hole ?? (resolvedHolesMode === "FRONT_9" ? 9 : 18)
    : lastScoredHole ?? (holes.find((h) => h.strokes === null)?.hole ?? holesStartNum);

  const focusedHoleNum = selectedHoleNum ?? activePlayingHole;
  const focusedHole = holes.find((h) => h.hole === focusedHoleNum) || holes[0];
  const focusedHoleMeta = getScoreLabel(focusedHole.strokes, focusedHole.par);

  const hcpNum = Number(competitor?.hcp ?? 0);
  const displayGross = totalStats.playedCount > 0 ? totalStats.gross : (competitor?.gross ?? "—");
  const computedNet =
    totalStats.playedCount > 0
      ? Math.max(0, totalStats.gross - Math.round((hcpNum * totalStats.playedCount) / 18))
      : competitor?.net ?? "—";
  const toParDisplay = formatToParValue(competitor?.toPar, totalStats.playedCount, totalStats.diff);

  const rawFormat = String(competitor?.scoringFormat || activeTournament?.format || "STROKE_PLAY")
    .replace(/_/g, " ")
    .toLowerCase();
  const formatDisplay = rawFormat.includes("stableford")
    ? "Stableford"
    : rawFormat.includes("match")
      ? "Match Play"
      : "Stroke Play";
  const stablefordPts =
    competitor?.stablefordPoints != null
      ? competitor.stablefordPoints
      : rawFormat.includes("stableford")
        ? holes.reduce((pts, h) => {
            if (h.strokes === null) return pts;
            const d = h.strokes - h.par;
            return pts + Math.max(0, 2 - d);
          }, 0)
        : null;

  const displayName = formatPlayerName(competitor?.name || "Golfer", competitor || {});
  const firstName = (competitor?.name || "Friend").trim().split(/\s+/)[0];
  const courseSubtitle = competitor?.club || competitor?.courseName || competitor?.tournament || "Golf Course";

  // Notify spectator the moment a watched player transitions from in-progress to finished
  useEffect(() => {
    if (targetScreen !== "player-scorecard" || !competitor) return;
    if (wasFinishedRef.current === null) {
      wasFinishedRef.current = isFinished;
      return;
    }
    if (!wasFinishedRef.current && isFinished) {
      wasFinishedRef.current = true;
      setJustFinishedBanner(true);
      showToast?.(
        `${displayName} finished their round · Gross ${displayGross} (${toParDisplay})`,
        "success",
        "ROUND FINISHED",
      );
    }
  }, [targetScreen, competitor, isFinished, displayName, displayGross, toParDisplay, showToast]);

  if (targetScreen !== "player-scorecard") return null;

  if (!competitor) {
    return (
      <div className="h-full bg-[#f5f1e6] text-[#0f3d2e] flex flex-col items-center justify-center p-8 text-center">
        <p className="text-[16px] font-bold text-[#0f3d2e] font-serif">No Live Scorecard Selected</p>
        <p className="text-[13px] text-[#0f3d2e]/60 mt-1">
          Tap a friend currently playing on the course to view their live round.
        </p>
        <button
          type="button"
          onClick={() => (typeof goBack === "function" ? goBack("hub") : switchScreen("hub"))}
          className="mt-4 px-5 py-2.5 rounded-full bg-[#0f3d2e] text-[#fffdf7] text-[13px] font-semibold cursor-pointer"
        >
          Back to Home
        </button>
      </div>
    );
  }

  const handleShare = async () => {
    const shareText = `${displayName} is ${toParDisplay} (Gross ${displayGross}, Thru ${thruCount}/${totalHolesCount}) at ${courseSubtitle} on Openclub Golf.`;
    if (typeof ctx?.openRichShare === "function") {
      ctx.openRichShare({
        eyebrow: "LIVE SCORECARD",
        title: displayName,
        subtitle: courseSubtitle,
        heroLabel: `THRU ${thruCount}/${totalHolesCount} · GROSS ${displayGross}`,
        heroValue: String(toParDisplay),
        details: [
          { label: "Course / Event", value: courseSubtitle },
          { label: "Score", value: `Gross ${displayGross} (${toParDisplay})` },
        ],
        shareText,
        fileNameBase: "OpenclubGolf-Scorecard",
      });
      return;
    }
    const res = await nativeShare({
      title: `${displayName} · Live Scorecard`,
      text: shareText,
      dialogTitle: `Share ${displayName}'s Scorecard`,
    });
    if (res === "copied") {
      showToast?.("Live scorecard summary copied to clipboard", "success", "COPIED");
    } else if (res === "shared") {
      showToast?.("Live scorecard shared!", "success", "SHARED");
    }
  };

  const handleMessageFriend = () => {
    if (typeof setActiveChatFriend === "function") {
      setActiveChatFriend({
        id: competitor.id,
        name: competitor.name || displayName,
        initials: competitor.initials || firstName.slice(0, 2).toUpperCase(),
        avatar: competitor.avatar || competitor.profilePhoto || null,
        club: courseSubtitle,
      });
      switchScreen("chat");
    } else {
      switchScreen("add-friends");
    }
  };

  const getHoleCellStyle = (h: ScorecardHole, isSelected: boolean) => {
    const ring = isSelected ? "ring-2 ring-[#0f3d2e] ring-offset-1 ring-offset-[#fffdf7]" : "";
    if (h.strokes === null) {
      return `rounded-xl border border-dashed border-[#0f3d2e]/25 bg-transparent text-[#0f3d2e]/40 ${ring}`;
    }
    const diff = h.strokes - h.par;
    if (diff <= -2) {
      return `rounded-full bg-[#c9f26b] text-[#0f3d2e] font-bold border-2 border-[#0f3d2e] ${ring}`;
    }
    if (diff === -1) {
      return `rounded-full bg-[#c9f26b] text-[#0f3d2e] font-bold ${ring}`;
    }
    if (diff === 0) {
      return `rounded-xl bg-[#f5f1e6] text-[#0f3d2e] font-semibold ${ring}`;
    }
    if (diff === 1) {
      return `rounded-xl bg-[#fde9c9] text-[#92400e] font-semibold ${ring}`;
    }
    return `rounded-xl bg-[#fee2e2] text-[#b91c1c] font-semibold ${ring}`;
  };

  const renderNineCard = (
    title: string,
    slice: ScorecardHole[],
    stats: ReturnType<typeof calcSplit>,
    isBackNine: boolean,
  ) => {
    const diffStr =
      stats.playedCount === 0
        ? "—"
        : stats.diff === 0
          ? "E"
          : stats.diff > 0
            ? `+${stats.diff}`
            : `${stats.diff}`;
    const summaryText =
      isBackNine && stats.playedCount < 9
        ? `Thru ${stats.playedCount} · Gross ${stats.playedCount > 0 ? stats.gross : "—"} (${diffStr})`
        : `Par ${stats.parTotal} · Gross ${stats.playedCount > 0 ? stats.gross : "—"} (${diffStr})`;

    return (
      <div className="rounded-[22px] bg-[#fffdf7] border border-[#0f3d2e]/10 p-4 shadow-[0_2px_10px_rgba(15,61,46,0.04)]">
        <div className="flex items-center justify-between gap-2 mb-3">
          <span className="text-[11px] font-bold uppercase tracking-[0.14em] text-[#1f6b4f]">
            {title}
          </span>
          <span className="text-[12px] font-semibold text-[#0f3d2e] tabular-nums">
            {summaryText}
          </span>
        </div>

        <div className="grid grid-cols-9 gap-1 text-center">
          {/* Hole Numbers */}
          {slice.map((h) => (
            <span key={`hn-${h.hole}`} className="text-[11px] font-medium text-[#0f3d2e]/50 tabular-nums pb-0.5">
              {h.hole}
            </span>
          ))}

          {/* Pars */}
          {slice.map((h) => (
            <span key={`hp-${h.hole}`} className="text-[11px] font-semibold text-[#0f3d2e]/75 tabular-nums pb-2">
              {h.par}
            </span>
          ))}

          {/* Score Pills */}
          {slice.map((h) => {
            const isSelected = h.hole === focusedHoleNum;
            return (
              <button
                key={`hs-${h.hole}`}
                type="button"
                onClick={() => setSelectedHoleNum(h.hole)}
                className={`h-8 w-8 mx-auto flex items-center justify-center text-[13px] tabular-nums transition-all cursor-pointer active:scale-95 ${getHoleCellStyle(
                  h,
                  isSelected,
                )}`}
                aria-label={`Hole ${h.hole}, Par ${h.par}, Score ${h.strokes ?? "not scored"}`}
              >
                {h.strokes ?? "–"}
              </button>
            );
          })}
        </div>
      </div>
    );
  };

  return (
    <div className="h-full bg-[#f5f1e6] text-[#0f3d2e] flex flex-col overflow-hidden relative">
      {/* Top Header */}
      <div className="px-4 pt-3.5 pb-2.5 flex items-center justify-between gap-2 shrink-0 bg-[#f5f1e6] z-10">
        <div className="flex items-center gap-2.5 min-w-0 flex-1">
          <button
            type="button"
            onClick={() => (typeof goBack === "function" ? goBack("hub") : switchScreen("hub"))}
            className="h-9 w-9 rounded-full bg-[#fffdf7] border border-[#0f3d2e]/12 flex items-center justify-center text-[#0f3d2e] active:scale-95 transition-transform cursor-pointer shrink-0"
            aria-label="Back"
          >
            <ArrowLeft className="h-5 w-5 stroke-[2.2]" />
          </button>
          <div className="min-w-0">
            <span className="text-[10px] font-bold uppercase tracking-[0.14em] text-[#1f6b4f] block leading-tight">
              LIVE SCORECARD
            </span>
            <p className="text-[12.5px] font-medium text-[#0f3d2e]/75 truncate leading-tight mt-0.5">
              {courseSubtitle}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[#c9f26b] text-[#0f3d2e] text-[10.5px] font-bold uppercase tracking-wide">
            <span className={`w-1.5 h-1.5 rounded-full bg-[#0f3d2e] ${!isFinished ? "animate-pulse" : ""}`} />
            {isFinished ? `FINAL · ${totalHolesCount}` : `LIVE · THRU ${thruCount}`}
          </span>
          <button
            type="button"
            onClick={handleShare}
            className="h-9 w-9 rounded-full bg-[#fffdf7] border border-[#0f3d2e]/12 flex items-center justify-center text-[#0f3d2e] active:scale-95 transition-transform cursor-pointer"
            aria-label="Share live scorecard"
          >
            <Share2 className="h-4 w-4" />
          </button>
        </div>
      </div>

      {/* Scrollable Body */}
      <div className="flex-1 overflow-y-auto px-4 pb-5 space-y-3.5 scrollbar-hide">
        {/* Round Finished Notification Banner (Appears when watched player completes their round) */}
        {(justFinishedBanner || isFinished) && (
          <div className="rounded-[20px] bg-[#fffdf7] border border-[#0f3d2e]/15 px-3.5 py-3 flex items-center gap-3 shadow-[0_4px_14px_rgba(15,61,46,0.06)]">
            <div className="w-10 h-10 rounded-[14px] bg-[#c9f26b] border border-[#0f3d2e]/10 flex items-center justify-center shrink-0">
              <CheckCircle2 className="w-5 h-5 text-[#0f3d2e]" />
            </div>
            <div className="min-w-0 flex-1">
              <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-[#1f6b4f] leading-tight">
                Round Finished
              </p>
              <p className="text-[12.5px] font-medium text-[#0f3d2e] mt-0.5 leading-snug">
                {displayName} completed all {totalHolesCount} holes · Gross{" "}
                <span className="font-bold tabular-nums">{displayGross}</span> ({toParDisplay})
              </p>
            </div>
          </div>
        )}

        {/* 1. Deep Forest Editorial Hero Card */}
        <div className="rounded-[24px] bg-[#0f3d2e] text-[#fffdf7] p-4 shadow-[0_10px_24px_rgba(15,61,46,0.16)]">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-14 h-14 rounded-full ring-2 ring-[#c9f26b] overflow-hidden bg-[#1f6b4f] flex items-center justify-center shrink-0">
                {competitor.avatar || competitor.profilePhoto ? (
                  <SmartImage
                    src={competitor.avatar || competitor.profilePhoto}
                    alt={displayName}
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <span className="text-[16px] font-bold text-[#c9f26b]">
                    {competitor.initials || firstName.slice(0, 2).toUpperCase()}
                  </span>
                )}
              </div>
              <div className="min-w-0">
                <h2 className="text-[21px] font-bold text-[#fffdf7] leading-tight truncate font-serif">
                  {displayName}
                </h2>
                <p className="text-[12px] text-[#fffdf7]/70 truncate mt-0.5">
                  {courseSubtitle} · HCP {formatHandicap(competitor.hcp, "0.0")}
                </p>
              </div>
            </div>

            <div className="text-right shrink-0 pl-1">
              <span className="text-[30px] font-bold text-[#c9f26b] leading-none block font-serif tabular-nums">
                {toParDisplay}
              </span>
              <span className="text-[9.5px] font-semibold uppercase tracking-[0.14em] text-[#fffdf7]/60 block mt-1">
                TO PAR
              </span>
            </div>
          </div>

          {/* 4-Column Metric Strip */}
          <div className="grid grid-cols-[1fr_1fr_1.05fr_1.25fr] gap-2 mt-4 pt-3.5 border-t border-white/10">
            <div>
              <span className="text-[9.5px] font-semibold uppercase tracking-[0.12em] text-[#fffdf7]/55 block">
                GROSS
              </span>
              <span className="text-[20px] font-bold text-[#fffdf7] font-serif tabular-nums block mt-0.5">
                {displayGross}
              </span>
            </div>
            <div className="border-l border-white/10 pl-2">
              <span className="text-[9.5px] font-semibold uppercase tracking-[0.12em] text-[#fffdf7]/55 block">
                NET
              </span>
              <span className="text-[20px] font-bold text-[#fffdf7] font-serif tabular-nums block mt-0.5">
                {computedNet}
              </span>
            </div>
            <div className="border-l border-white/10 pl-2">
              <span className="text-[9.5px] font-semibold uppercase tracking-[0.12em] text-[#fffdf7]/55 block">
                THRU
              </span>
              <span className="text-[17px] font-bold text-[#fffdf7] font-serif tabular-nums block mt-1 whitespace-nowrap">
                {thruCount} / {totalHolesCount}
              </span>
            </div>
            <div className="border-l border-white/10 pl-2">
              <span className="text-[9.5px] font-semibold uppercase tracking-[0.12em] text-[#fffdf7]/55 block">
                FORMAT
              </span>
              <span className="text-[12px] font-bold text-[#c9f26b] block mt-1.5 leading-tight whitespace-nowrap">
                {formatDisplay}
              </span>
              {stablefordPts !== null && (
                <span className="text-[11px] text-[#fffdf7]/70 block tabular-nums">
                  {stablefordPts} pts
                </span>
              )}
            </div>
          </div>

          {/* Bottom Live Status Bar */}
          <div className="mt-3.5 rounded-xl bg-white/[0.08] px-3 py-2 flex items-center justify-between gap-2 text-[11.5px]">
            <div className="flex items-center gap-1.5 min-w-0">
              <Flag className="w-3.5 h-3.5 text-[#c9f26b] shrink-0" />
              <span className="text-[#fffdf7] font-medium truncate">
                {isFinished
                  ? `Round Complete · ${totalHolesCount} Holes`
                  : `Playing Hole ${activePlayingHole} · Par ${holes.find((h) => h.hole === activePlayingHole)?.par ?? 4}`}
              </span>
            </div>
            <button
              type="button"
              onClick={() => {
                if (isPlayGolfCard || sessionId) void fetchPlayGolfLive(false);
                else if (typeof refreshLiveLeaderboard === "function") void refreshLiveLeaderboard();
                setLastUpdatedAt(new Date());
                setNowTick(Date.now());
              }}
              className="flex items-center gap-1 text-[#fffdf7]/70 hover:text-[#c9f26b] shrink-0 cursor-pointer"
            >
              <RefreshCw className={`w-3 h-3 ${isSyncing ? "animate-spin" : ""}`} />
              <span>Updated {formatRelativeTime(lastUpdatedAt, nowTick)}</span>
            </button>
          </div>
        </div>

        {/* 2. View Switcher: Smartly adapts to All 18 vs Front 9 vs Back 9 */}
        {resolvedHolesMode === "FULL_18" ? (
          <div className="rounded-full bg-[#fffdf7] border border-[#0f3d2e]/10 p-1 grid grid-cols-3 gap-1">
            {[
              { id: "all", label: "All 18" },
              { id: "out", label: "Front 9 (OUT)" },
              { id: "in", label: "Back 9 (IN)" },
            ].map((tab) => {
              const active = (scorecardViewSection || "all") === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setScorecardViewSection(tab.id)}
                  className={`py-2 px-2 rounded-full text-[12px] font-semibold transition-all cursor-pointer ${
                    active
                      ? "bg-[#0f3d2e] text-[#fffdf7] shadow-xs"
                      : "text-[#0f3d2e]/65 hover:text-[#0f3d2e]"
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>
        ) : (
          <div className="rounded-full bg-[#fffdf7] border border-[#0f3d2e]/10 px-4 py-2 flex items-center justify-between">
            <span className="text-[11px] font-bold uppercase tracking-[0.14em] text-[#1f6b4f]">
              {resolvedHolesMode === "BACK_9" ? "BACK 9 · IN" : "FRONT 9 · OUT"}
            </span>
            <span className="px-2.5 py-0.5 rounded-full bg-[#0f3d2e] text-[#fffdf7] text-[11px] font-semibold">
              9 Holes ({resolvedHolesMode === "BACK_9" ? "Holes 10–18" : "Holes 1–9"})
            </span>
          </div>
        )}

        {/* 3. Helper Caption + Tapped Hole Callout Card */}
        <div className="space-y-2">
          <p className="text-[12px] text-[#0f3d2e]/55 px-1">Tap any hole to see its result</p>
          <div className="rounded-[20px] bg-[#fffdf7] border border-[#0f3d2e]/10 p-3.5 flex items-center gap-3.5 shadow-[0_2px_8px_rgba(15,61,46,0.03)]">
            <div
              className={`w-12 h-12 shrink-0 flex items-center justify-center text-[18px] font-serif tabular-nums ${getHoleCellStyle(
                focusedHole,
                false,
              )}`}
            >
              {focusedHole.strokes ?? "–"}
            </div>
            <div className="min-w-0 flex-1">
              <h3 className="text-[17px] font-bold text-[#0f3d2e] font-serif leading-tight">
                Hole {focusedHole.hole} · Par {focusedHole.par}
              </h3>
              <p className="text-[12.5px] text-[#0f3d2e]/65 mt-0.5 truncate">
                {focusedHoleMeta.detail}
              </p>
            </div>
          </div>
        </div>

        {/* 4. Interactive Hole Grids (Only render Front 9 / Back 9 matching player's round) */}
        {resolvedHolesMode !== "BACK_9" &&
          (resolvedHolesMode === "FRONT_9" || scorecardViewSection === "all" || scorecardViewSection === "out" || !scorecardViewSection) &&
          renderNineCard("FRONT 9 · OUT", front9, outStats, false)}

        {resolvedHolesMode !== "FRONT_9" &&
          (resolvedHolesMode === "BACK_9" || scorecardViewSection === "all" || scorecardViewSection === "in" || !scorecardViewSection) &&
          renderNineCard("BACK 9 · IN", back9, inStats, true)}
      </div>

      {/* 5. Sticky Bottom Action Bar */}
      <div className="px-4 py-3 bg-[#f5f1e6]/95 backdrop-blur-md border-t border-[#0f3d2e]/10 shrink-0">
        <button
          type="button"
          onClick={handleMessageFriend}
          className="w-full h-11 rounded-full bg-[#0f3d2e] text-[#fffdf7] text-[13.5px] font-semibold flex items-center justify-center gap-2 active:scale-[0.98] transition-transform cursor-pointer shadow-sm"
        >
          <MessageCircle className="w-4 h-4 text-[#c9f26b]" />
          <span className="truncate">Message {firstName}</span>
        </button>
      </div>
    </div>
  );
}
