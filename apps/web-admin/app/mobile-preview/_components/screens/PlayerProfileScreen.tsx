"use client";

import React, { useState, useEffect, useMemo } from "react";
import {
  ChevronLeft,
  MoreHorizontal,
  TrendingDown,
  IdCard,
  CheckCircle2,
  Target,
  Flag,
  Zap,
  Home,
  MapPin,
  ListFilter,
  ChevronDown,
  ChevronUp,
  Trophy,
  Award,
  Flame,
  Users,
  Star,
  MessageCircle,
  UserPlus,
  UserCheck,
  Share2,
  X,
  Copy,
  TrendingUp,
} from "lucide-react";
import { formatHandicap, formatPlayerName } from "@/lib/utils";
import { SmartImage } from "@/components/ui/smart-image";
import { getTwoInitials, getAppOrigin, getUserInviteCode, nativeShare, copyTextToClipboard } from "../../_lib/helpers";
import { loadPlayerPreferences } from "./ProfileHubScreen";

interface ProfileRound {
  id: string;
  title: string;
  clubName: string;
  date: Date;
  gross: number;
  par: number;
  toPar: number;
  points?: number | null;
  putts?: number | null;
  fairwaysHit?: number | null;
  holes?: Array<{ hole: number; par: number; strokes: number }>;
}

function formatDayMonth(d: Date): { day: string; month: string; short: string } {
  if (isNaN(d.getTime())) return { day: "--", month: "---", short: "--" };
  const day = String(d.getDate()).padStart(2, "0");
  const months = ["JAN", "FEB", "MAR", "APR", "MAY", "JUN", "JUL", "AUG", "SEP", "OCT", "NOV", "DEC"];
  const shortMonths = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  return {
    day,
    month: months[d.getMonth()],
    short: `${day} ${shortMonths[d.getMonth()]}`,
  };
}

function formatToPar(diff: number): string {
  if (diff === 0) return "E";
  return diff > 0 ? `+${diff}` : `−${Math.abs(diff)}`;
}

export function PlayerProfileScreen({ ctx }: { ctx: any }) {
  const {
    targetScreen,
    switchScreen,
    goBack,
    showToast,
    authenticatedPlayer,
    selectedPlayerForProfile,
    friendsOnCourse = [],
    acceptedFriends = [],
    outgoingFriendRequests = [],
    sendFriendRequest,
    setActiveChatFriend,
    setSelectedPlayerForScorecard,
    setScorecardViewSection,
    getInMemoryMobileToken,
    recentRounds = [],
    handicapProfile,
  } = ctx;

  const [activeTab, setActiveTab] = useState<"overview" | "rounds" | "trophies">("overview");
  const [expandedRoundId, setExpandedRoundId] = useState<string | null>(null);
  const [showMoreSheet, setShowMoreSheet] = useState(false);
  const [fetchedProfile, setFetchedProfile] = useState<any | null>(null);
  const [fetchedMember, setFetchedMember] = useState<any | null>(null);
  const [sendingRequest, setSendingRequest] = useState(false);

  const profileTarget = selectedPlayerForProfile || authenticatedPlayer || null;
  const targetUserId: string | null = profileTarget?.id || null;
  const isSelf = Boolean(
    authenticatedPlayer?.id && targetUserId && authenticatedPlayer.id === targetUserId,
  );

  // Reset tab & expanded card when viewing a different player
  useEffect(() => {
    setActiveTab("overview");
    setExpandedRoundId(null);
    setShowMoreSheet(false);
    setFetchedProfile(null);
    setFetchedMember(null);
  }, [targetUserId]);

  // Fetch real handicap/rounds profile & member metadata from backend
  useEffect(() => {
    if (targetScreen !== "player-profile" || !targetUserId) return;
    let active = true;
    const loadProfileData = async () => {
      const backendBase = process.env.NEXT_PUBLIC_API_URL || "http://localhost:3001/api";
      const token =
        (typeof getInMemoryMobileToken === "function" ? getInMemoryMobileToken() : null) ||
        (typeof window !== "undefined" ? localStorage.getItem("token") : null);
      const headers: Record<string, string> = {};
      if (token) headers.Authorization = `Bearer ${token}`;

      const [hcpRes, memberRes] = await Promise.all([
        fetch(`${backendBase}/scores/handicap/profile/${encodeURIComponent(targetUserId)}`, {
          credentials: "include",
          headers,
          cache: "no-store",
        })
          .then((r) => (r.ok ? r.json() : null))
          .catch(() => null),
        fetch(`${backendBase}/members/profile/${encodeURIComponent(targetUserId)}`, {
          credentials: "include",
          headers,
          cache: "no-store",
        })
          .then((r) => (r.ok ? r.json() : null))
          .catch(() => null),
      ]);

      if (!active) return;
      if (hcpRes && typeof hcpRes === "object") setFetchedProfile(hcpRes);
      if (memberRes && typeof memberRes === "object") setFetchedMember(memberRes);
    };
    void loadProfileData();
    return () => {
      active = false;
    };
  }, [targetScreen, targetUserId, getInMemoryMobileToken]);

  // Merge hydrated profile info
  const displayName = useMemo(() => {
    const memberFull = fetchedMember
      ? `${fetchedMember.firstName || ""} ${fetchedMember.lastName || ""}`.trim()
      : "";
    const raw =
      memberFull ||
      profileTarget?.name ||
      `${profileTarget?.firstName || ""} ${profileTarget?.lastName || ""}`.trim() ||
      "Golfer";
    return formatPlayerName(raw, {
      isPro: Boolean(
        fetchedMember?.isPro ||
          profileTarget?.isPro ||
          String(fetchedMember?.classification || profileTarget?.classification || "").toUpperCase() ===
            "PROFESSIONAL",
      ),
    });
  }, [fetchedMember, profileTarget]);

  const avatarUrl =
    fetchedMember?.profilePhoto ||
    profileTarget?.avatar ||
    profileTarget?.profilePhoto ||
    null;

  const homeClub =
    fetchedMember?.club?.name ||
    fetchedMember?.clubName ||
    profileTarget?.club ||
    profileTarget?.clubName ||
    "Independent Golfer";

  const locationText = useMemo(() => {
    const city = fetchedMember?.city || profileTarget?.city || "";
    const state = fetchedMember?.state || profileTarget?.state || "";
    const joined = [city, state].filter(Boolean).join(", ");
    return joined || "Nigeria";
  }, [fetchedMember, profileTarget]);

  const memberSinceYear = useMemo(() => {
    const raw = fetchedMember?.createdAt || profileTarget?.createdAt;
    if (!raw) return new Date().getFullYear();
    const d = new Date(raw);
    return isNaN(d.getTime()) ? new Date().getFullYear() : d.getFullYear();
  }, [fetchedMember, profileTarget]);

  const isPro = Boolean(
    fetchedMember?.isPro ||
      profileTarget?.isPro ||
      String(fetchedMember?.classification || profileTarget?.classification || "").toUpperCase() ===
        "PROFESSIONAL",
  );

  const activeHcpSource = fetchedProfile || (isSelf ? handicapProfile : null);
  const rawHandicap =
    activeHcpSource?.handicapIndex ??
    fetchedMember?.handicap ??
    profileTarget?.handicap ??
    profileTarget?.hcp ??
    null;
  const hcpDisplay =
    rawHandicap !== null && rawHandicap !== undefined && !Number.isNaN(Number(rawHandicap))
      ? formatHandicap(rawHandicap, "0.0")
      : "—";

  const hcpDelta = typeof activeHcpSource?.trendDelta === "number" ? activeHcpSource.trendDelta : null;

  // Build normalized rounds list from backend handicap profile (or self recentRounds)
  const roundsList: ProfileRound[] = useMemo(() => {
    const rawArr = Array.isArray(activeHcpSource?.recentRounds)
      ? activeHcpSource.recentRounds
      : isSelf && Array.isArray(recentRounds)
        ? recentRounds
        : [];
    return rawArr
      .map((r: any, idx: number) => {
        const gross = Number(r.rawGrossScore ?? r.grossScore ?? r.gross ?? 0);
        const par = Number(r.par ?? 72);
        const toPar = gross > 0 ? gross - par : 0;
        const rawDate = r.recordedAt || r.date || r.createdAt;
        const d = rawDate ? new Date(rawDate) : new Date();
        const holesArr = Array.isArray(r.holes)
          ? r.holes
              .map((h: any) => ({
                hole: Number(h.holeNumber ?? h.hole),
                par: Number(h.par ?? 4),
                strokes: Number(h.strokes ?? 0),
              }))
              .filter((h: any) => h.hole >= 1 && h.hole <= 18 && h.strokes > 0)
              .sort((a: any, b: any) => a.hole - b.hole)
          : undefined;
        return {
          id: String(r.id || `round-${idx}`),
          title: r.tournamentName || r.eventName || r.courseName || r.clubName || "Golf Round",
          clubName: r.courseName || r.clubName || homeClub,
          date: d,
          gross,
          par,
          toPar,
          points: r.stablefordPoints ?? r.points ?? null,
          putts: r.totalPutts ?? r.putts ?? null,
          fairwaysHit: r.fairwaysHitPct ?? null,
          holes: holesArr && holesArr.length > 0 ? holesArr : undefined,
        };
      })
      .filter((r: ProfileRound) => r.gross > 0)
      .sort((a: ProfileRound, b: ProfileRound) => b.date.getTime() - a.date.getTime());
  }, [activeHcpSource, isSelf, recentRounds, homeClub]);

  // Derived stats
  const totalRoundsCount = Math.max(
    roundsList.length,
    Number(activeHcpSource?.totalRounds ?? activeHcpSource?.roundsCount ?? 0),
  );
  const winsCount = Number(activeHcpSource?.wins ?? fetchedMember?.wins ?? 0);
  const bestGross = useMemo(() => {
    if (roundsList.length === 0) return null;
    return Math.min(...roundsList.map((r) => r.gross));
  }, [roundsList]);

  const scoringAvg = useMemo(() => {
    if (roundsList.length === 0) return null;
    const sum = roundsList.reduce((acc, r) => acc + r.gross, 0);
    return (sum / roundsList.length).toFixed(1);
  }, [roundsList]);

  const avgPts = useMemo(() => {
    const withPts = roundsList.filter((r) => typeof r.points === "number" && r.points > 0);
    if (withPts.length > 0) {
      return Math.round(withPts.reduce((acc, r) => acc + (r.points || 0), 0) / withPts.length);
    }
    if (roundsList.length === 0) return null;
    const est = roundsList.reduce((acc, r) => acc + Math.max(0, 36 - r.toPar), 0) / roundsList.length;
    return Math.round(est);
  }, [roundsList]);

  const avgPutts = useMemo(() => {
    const withPutts = roundsList.filter((r) => typeof r.putts === "number" && r.putts > 0);
    if (withPutts.length === 0) return null;
    return (withPutts.reduce((acc, r) => acc + (r.putts || 0), 0) / withPutts.length).toFixed(1);
  }, [roundsList]);

  const sub70Count = useMemo(
    () => roundsList.filter((r) => r.gross < 70).length,
    [roundsList],
  );
  const sub80Count = useMemo(
    () => roundsList.filter((r) => r.gross < 80).length,
    [roundsList],
  );

  // Last 5 rounds (oldest → newest left-to-right for the Current Form bar chart)
  const formRounds = useMemo(() => roundsList.slice(0, 5).reverse(), [roundsList]);
  const formBestGross = useMemo(
    () => (formRounds.length > 0 ? Math.min(...formRounds.map((r) => r.gross)) : null),
    [formRounds],
  );

  // Best score per unique course for Course Records
  const courseRecords = useMemo(() => {
    const byCourse = new Map<string, ProfileRound>();
    for (const r of roundsList) {
      const key = r.clubName.toLowerCase();
      const existing = byCourse.get(key);
      if (!existing || r.gross < existing.gross) {
        byCourse.set(key, r);
      }
    }
    return Array.from(byCourse.values())
      .sort((a, b) => a.gross - b.gross)
      .slice(0, 4);
  }, [roundsList]);

  // Live round match (if this player is currently playing on course)
  const liveFriendMatch = useMemo(() => {
    if (!targetUserId) return null;
    return (
      friendsOnCourse.find(
        (f: any) =>
          f.id === targetUserId ||
          f.playGolfScorecard?.id === targetUserId ||
          (f.name && f.name.toLowerCase() === displayName.toLowerCase()),
      ) || null
    );
  }, [friendsOnCourse, targetUserId, displayName]);

  // Friendship status
  const isAlreadyFriend = useMemo(() => {
    if (!targetUserId || isSelf) return false;
    return acceptedFriends.some((f: any) => f.id === targetUserId || f.userId === targetUserId);
  }, [acceptedFriends, targetUserId, isSelf]);

  const hasPendingRequest = useMemo(() => {
    if (!targetUserId || isSelf) return false;
    return outgoingFriendRequests.some(
      (r: any) => r.receiverId === targetUserId || r.id === targetUserId,
    );
  }, [outgoingFriendRequests, targetUserId, isSelf]);

  if (targetScreen !== "player-profile") return null;

  const handleOpenLiveCard = () => {
    if (!liveFriendMatch) return;
    const pg = liveFriendMatch.playGolfScorecard;
    if (pg) {
      setSelectedPlayerForScorecard?.({
        id: pg.id,
        sessionId: pg.sessionId || liveFriendMatch.sessionId || null,
        tournamentId: pg.tournamentId || null,
        name: pg.name,
        initials: pg.initials,
        avatar: pg.avatar,
        hcp: pg.hcp ?? 0,
        isPro: Boolean(pg.isPro),
        club: pg.courseName || homeClub,
        tournament: pg.tournamentLabel || pg.courseName || "Live Round",
        scoringFormat: pg.scoringFormat || "STROKE_PLAY",
        stablefordPoints: pg.stablefordPoints ?? null,
        toPar: pg.toPar || "E",
        thru: pg.holesCompleted || 0,
        gross: pg.totalStrokes > 0 ? pg.totalStrokes : "--",
        holes: Array.isArray(pg.holes) ? pg.holes : [],
      });
    } else {
      setSelectedPlayerForScorecard?.(liveFriendMatch);
    }
    setScorecardViewSection?.("all");
    switchScreen("player-scorecard");
  };

  const handleShareProfile = async () => {
    const code = getUserInviteCode({ id: targetUserId || undefined, name: displayName });
    const shareUrl = `${getAppOrigin()}/invite/${code}`;
    const res = await nativeShare({
      title: `${displayName} · OpenClubOS Golf Profile`,
      text: `${displayName} (${homeClub}) · HCP ${hcpDisplay} on OpenClubOS`,
      url: shareUrl,
      dialogTitle: `Share ${displayName}'s Profile`,
    });
    if (res === "shared") showToast?.("Profile shared!", "success", "SHARED");
    else if (res === "copied") showToast?.("Profile link copied to clipboard", "success", "COPIED");
    setShowMoreSheet(false);
  };

  const handleMessage = () => {
    if (typeof setActiveChatFriend === "function" && targetUserId) {
      setActiveChatFriend({
        id: targetUserId,
        name: displayName,
        initials: getTwoInitials(displayName),
        avatar: avatarUrl,
        club: homeClub,
      });
      switchScreen("chat");
    } else {
      switchScreen("my-friends");
    }
  };

  const handleAddFriend = async () => {
    if (!targetUserId || isAlreadyFriend || hasPendingRequest || sendingRequest) return;
    if (typeof sendFriendRequest === "function") {
      setSendingRequest(true);
      try {
        await sendFriendRequest(targetUserId, displayName);
      } finally {
        setSendingRequest(false);
      }
    } else {
      switchScreen("add-friends");
    }
  };

  const trophies = [
    {
      id: "winner",
      icon: Trophy,
      title: "Tournament Winner",
      subtitle: winsCount > 0 ? `${winsCount} official ${winsCount === 1 ? "win" : "wins"}` : "Not yet",
      unlocked: winsCount > 0,
    },
    {
      id: "verified",
      icon: Award,
      title: "Verified Handicap",
      subtitle: hcpDisplay !== "—" ? `WHS Index ${hcpDisplay}` : "Not yet",
      unlocked: hcpDisplay !== "—",
    },
    {
      id: "sub70",
      icon: Zap,
      title: "Sub-70 Round",
      subtitle:
        sub70Count > 0 && bestGross
          ? `${homeClub} · ${bestGross}`
          : "Not yet",
      unlocked: sub70Count > 0,
    },
    {
      id: "break80",
      icon: Flame,
      title: "Break 80 Club",
      subtitle:
        sub80Count > 0
          ? `${sub80Count} ${sub80Count === 1 ? "round" : "rounds"} under 80`
          : "Not yet",
      unlocked: sub80Count > 0,
    },
    {
      id: "rounds25",
      icon: Users,
      title: "Quarter Century",
      subtitle:
        totalRoundsCount >= 25
          ? `${totalRoundsCount} rounds played`
          : `${totalRoundsCount} / 25 rounds`,
      unlocked: totalRoundsCount >= 25,
    },
    {
      id: "hio",
      icon: Star,
      title: "Hole-in-One",
      subtitle: roundsList.some((r) => r.holes?.some((h) => h.strokes === 1))
        ? "Recorded on OpenClubOS"
        : "Not yet",
      unlocked: roundsList.some((r) => r.holes?.some((h) => h.strokes === 1)),
    },
  ];

  const getChipClass = (strokes: number, par: number) => {
    const diff = strokes - par;
    if (diff <= -1) return "rounded-full bg-[#c9f26b] text-[#0f3d2e] font-bold";
    if (diff === 0) return "rounded-lg bg-[#efece4] text-[#0f3d2e] font-semibold";
    if (diff === 1) return "rounded-lg bg-[#fbe3c2] text-[#b4691e] font-semibold";
    return "rounded-lg bg-[#fee2e2] text-[#b91c1c] font-semibold";
  };

  return (
    <div className="h-full bg-[#f5f1e6] text-[#0f3d2e] flex flex-col overflow-hidden relative">
      {/* 1. Sticky Top Header */}
      <header className="px-4 pt-3.5 pb-2.5 flex items-center justify-between gap-2 bg-[#f5f1e6] shrink-0 z-10">
        <div className="flex items-center gap-2.5 min-w-0 flex-1">
          <button
            type="button"
            onClick={() => (typeof goBack === "function" ? goBack("hub") : switchScreen("hub"))}
            className="h-9 w-9 rounded-full bg-[#fffdf7] border border-[#0f3d2e]/12 flex items-center justify-center text-[#0f3d2e] active:scale-95 transition-transform cursor-pointer shrink-0"
            aria-label="Back"
          >
            <ChevronLeft className="h-4.5 w-4.5 stroke-[2.2]" />
          </button>
          <div className="min-w-0">
            <span className="text-[10px] font-bold uppercase tracking-[0.14em] text-[#1f6b4f] block leading-tight">
              PLAYER PROFILE
            </span>
            <p className="text-[12.5px] font-medium text-[#0f3d2e]/75 truncate leading-tight mt-0.5">
              {homeClub}
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => setShowMoreSheet(true)}
          className="h-9 w-9 rounded-full bg-[#fffdf7] border border-[#0f3d2e]/12 flex items-center justify-center text-[#0f3d2e] active:scale-95 transition-transform cursor-pointer shrink-0"
          aria-label="More options"
        >
          <MoreHorizontal className="h-4.5 w-4.5" />
        </button>
      </header>

      {/* Scrollable Body */}
      <div className="flex-1 overflow-y-auto px-4 pb-6 space-y-3.5 scrollbar-hide">
        {/* 2. Dark Green Clubhouse Hero Card */}
        <section className="rounded-[24px] bg-gradient-to-b from-[#164830] to-[#0f3d2e] text-[#fffdf7] p-4 shadow-[0_12px_28px_rgba(15,61,46,0.18)] overflow-hidden">
          {/* Top Row: Avatar + Identity + HCP Index */}
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-[58px] h-[58px] rounded-full ring-2 ring-[#c9f26b]/85 overflow-hidden bg-[#1f6b4f] flex items-center justify-center shrink-0">
                {avatarUrl ? (
                  <SmartImage
                    src={avatarUrl}
                    alt={displayName}
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <span className="text-[18px] font-bold text-[#c9f26b]">
                    {getTwoInitials(displayName)}
                  </span>
                )}
              </div>
              <div className="min-w-0">
                <h1 className="font-serif text-[21px] font-bold text-[#fffdf7] leading-[1.15] line-clamp-2">
                  {displayName}
                </h1>
                <p className="text-[12px] text-[#fffdf7]/75 truncate mt-1">{homeClub}</p>
                <p className="text-[11px] text-[#fffdf7]/50 mt-0.5">
                  Member since {memberSinceYear}
                </p>
              </div>
            </div>

            <div className="text-right shrink-0 pl-1">
              <span className="font-serif text-[32px] font-bold text-[#c9f26b] leading-none block tabular-nums">
                {hcpDisplay}
              </span>
              <span className="text-[9.5px] font-semibold uppercase tracking-[0.14em] text-[#fffdf7]/60 block mt-1">
                HCP INDEX
              </span>
              {hcpDelta !== null && (
                <span className="mt-1.5 inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-white/10 text-[#c9f26b] text-[10px] font-semibold tabular-nums">
                  {hcpDelta <= 0 ? (
                    <TrendingDown className="w-3 h-3" />
                  ) : (
                    <TrendingUp className="w-3 h-3" />
                  )}
                  {Math.abs(hcpDelta).toFixed(1)} in 3M
                </span>
              )}
            </div>
          </div>

          {/* Middle Row: Badges */}
          <div className="flex items-center flex-wrap gap-2 mt-3.5">
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[#c9f26b] text-[#0f3d2e] text-[10px] font-bold uppercase tracking-[0.08em]">
              <IdCard className="w-3 h-3" />
              {isPro ? "PRO GOLFER" : homeClub !== "Independent Golfer" ? "CLUB MEMBER" : "GOLFER"}
            </span>
            {hcpDisplay !== "—" && (
              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-white/10 border border-[#c9f26b]/30 text-[#c9f26b] text-[10px] font-bold uppercase tracking-[0.08em]">
                <CheckCircle2 className="w-3 h-3" />
                VERIFIED HCP
              </span>
            )}
          </div>

          {/* Divider + 4-Column Stat Strip */}
          <div className="grid grid-cols-4 gap-2 mt-4 pt-3.5 border-t border-white/12">
            <div>
              <span className="text-[9.5px] font-semibold uppercase tracking-[0.12em] text-[#fffdf7]/55 block">
                ROUNDS
              </span>
              <span className="font-serif text-[20px] font-bold text-[#fffdf7] tabular-nums block mt-0.5">
                {totalRoundsCount}
              </span>
            </div>
            <div>
              <span className="text-[9.5px] font-semibold uppercase tracking-[0.12em] text-[#fffdf7]/55 block">
                WINS
              </span>
              <span className="font-serif text-[20px] font-bold text-[#fffdf7] tabular-nums block mt-0.5">
                {winsCount}
              </span>
            </div>
            <div>
              <span className="text-[9.5px] font-semibold uppercase tracking-[0.12em] text-[#fffdf7]/55 block">
                BEST
              </span>
              <span className="font-serif text-[20px] font-bold text-[#fffdf7] tabular-nums block mt-0.5">
                {bestGross ?? "—"}
              </span>
            </div>
            <div>
              <span className="text-[9.5px] font-semibold uppercase tracking-[0.12em] text-[#fffdf7]/55 block">
                AVG PTS
              </span>
              <span className="font-serif text-[20px] font-bold text-[#fffdf7] tabular-nums block mt-0.5">
                {avgPts ?? "—"}
              </span>
            </div>
          </div>
        </section>

        {/* 3. Segmented Tab Bar */}
        <nav
          aria-label="Profile sections"
          className="rounded-full bg-[#fffdf7] border border-[#0f3d2e]/10 p-1 grid grid-cols-3 gap-1"
        >
          {(["overview", "rounds", "trophies"] as const).map((tab) => {
            const active = activeTab === tab;
            return (
              <button
                key={tab}
                type="button"
                onClick={() => setActiveTab(tab)}
                className={`py-2 rounded-full text-[12.5px] font-semibold capitalize transition-all cursor-pointer ${
                  active
                    ? "bg-[#0f3d2e] text-[#fffdf7] shadow-xs"
                    : "text-[#0f3d2e]/65 hover:text-[#0f3d2e]"
                }`}
              >
                {tab}
              </button>
            );
          })}
        </nav>

        {/* 4. TAB 1: OVERVIEW */}
        {activeTab === "overview" && (
          <div className="space-y-3.5">
            {/* A. Live Round Banner (only when currently playing on course) */}
            {liveFriendMatch && (
              <div className="rounded-[20px] bg-[#fffdf7] border border-[#0f3d2e]/10 p-3.5 flex items-center gap-3 shadow-[0_2px_10px_rgba(15,61,46,0.04)]">
                <div className="w-10 h-10 rounded-full bg-[#c9f26b] border border-[#0f3d2e]/10 flex items-center justify-center text-[#0f3d2e] shrink-0">
                  <Flag className="w-4.5 h-4.5" />
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-1.5">
                    <span className="w-2 h-2 rounded-full bg-[#009A60] animate-pulse" />
                    <span className="text-[10px] font-bold uppercase tracking-[0.14em] text-[#0f3d2e]">
                      PLAYING NOW
                    </span>
                  </div>
                  <p className="text-[13px] font-semibold text-[#0f3d2e] truncate mt-0.5">
                    {liveFriendMatch.playGolfScorecard?.courseName || homeClub} · Thru{" "}
                    {liveFriendMatch.playGolfScorecard?.holesCompleted ?? liveFriendMatch.thru ?? 1} ·{" "}
                    {liveFriendMatch.score || liveFriendMatch.playGolfScorecard?.toPar || "E"}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={handleOpenLiveCard}
                  className="px-3.5 py-2 rounded-full bg-[#0f3d2e] text-[#fffdf7] text-[12px] font-semibold shrink-0 cursor-pointer active:scale-95 transition-transform"
                >
                  Live card
                </button>
              </div>
            )}

            {/* B. Current Form 5-Bar Chart */}
            <div className="rounded-[20px] bg-[#fffdf7] border border-[#0f3d2e]/10 p-4 shadow-[0_2px_10px_rgba(15,61,46,0.04)]">
              <div className="flex items-center justify-between mb-4">
                <span className="text-[10.5px] font-bold uppercase tracking-[0.14em] text-[#1f6b4f]">
                  CURRENT FORM
                </span>
                <span className="text-[11.5px] text-[#0f3d2e]/50">
                  {formRounds.length > 0 ? `Last ${formRounds.length} rounds` : "No rounds yet"}
                </span>
              </div>

              {formRounds.length > 0 ? (
                <div className="grid grid-cols-5 gap-2.5 items-end h-[116px] pt-2">
                  {formRounds.map((r, idx) => {
                    const isBest = formBestGross !== null && r.gross === formBestGross;
                    const isLatest = idx === formRounds.length - 1;
                    const maxG = Math.max(...formRounds.map((x) => x.gross), 75);
                    const minG = Math.min(...formRounds.map((x) => x.gross), 65);
                    const span = Math.max(8, maxG - minG);
                    const heightPct = Math.round(42 + ((r.gross - minG) / span) * 52);
                    const barColor = isLatest
                      ? "bg-[#0f3d2e]"
                      : isBest
                        ? "bg-[#c9f26b]"
                        : "bg-[#d9d9d4]";
                    return (
                      <div key={r.id} className="flex flex-col items-center h-full justify-end">
                        <span className="text-[12px] font-bold text-[#0f3d2e] tabular-nums mb-1.5">
                          {r.gross}
                        </span>
                        <div className="w-full flex-1 flex items-end">
                          <div
                            className={`w-full rounded-t-xl transition-all ${barColor}`}
                            style={{ height: `${heightPct}%` }}
                          />
                        </div>
                        <span className="text-[10px] text-[#0f3d2e]/55 mt-1.5 whitespace-nowrap">
                          {formatDayMonth(r.date).short}
                        </span>
                      </div>
                    );
                  })}
                </div>
              ) : (
                <div className="py-6 text-center text-[12.5px] text-[#0f3d2e]/55">
                  Completed rounds will chart scoring form automatically.
                </div>
              )}
            </div>

            {/* C. 2×2 Stats Grid */}
            <div className="grid grid-cols-2 gap-3">
              <div className="rounded-[20px] bg-[#fffdf7] border border-[#0f3d2e]/10 p-4">
                <div className="w-9 h-9 rounded-xl bg-[#c9f26b] border border-[#0f3d2e]/10 flex items-center justify-center text-[#0f3d2e] mb-3">
                  <TrendingDown className="w-4 h-4" />
                </div>
                <div className="font-serif text-[26px] font-bold text-[#0f3d2e] leading-none tabular-nums">
                  {scoringAvg ?? "—"}
                </div>
                <p className="text-[12px] text-[#0f3d2e]/55 mt-1.5">Scoring average</p>
              </div>

              <div className="rounded-[20px] bg-[#fffdf7] border border-[#0f3d2e]/10 p-4">
                <div className="w-9 h-9 rounded-xl bg-[#c9f26b] border border-[#0f3d2e]/10 flex items-center justify-center text-[#0f3d2e] mb-3">
                  <Target className="w-4 h-4" />
                </div>
                <div className="font-serif text-[26px] font-bold text-[#0f3d2e] leading-none tabular-nums">
                  {sub80Count}
                </div>
                <p className="text-[12px] text-[#0f3d2e]/55 mt-1.5">Sub-80 rounds</p>
              </div>

              <div className="rounded-[20px] bg-[#fffdf7] border border-[#0f3d2e]/10 p-4">
                <div className="w-9 h-9 rounded-xl bg-[#c9f26b] border border-[#0f3d2e]/10 flex items-center justify-center text-[#0f3d2e] mb-3">
                  <Flag className="w-4 h-4" />
                </div>
                <div className="font-serif text-[26px] font-bold text-[#0f3d2e] leading-none tabular-nums">
                  {avgPutts ?? "—"}
                </div>
                <p className="text-[12px] text-[#0f3d2e]/55 mt-1.5">Putts per round</p>
              </div>

              <div className="rounded-[20px] bg-[#fffdf7] border border-[#0f3d2e]/10 p-4">
                <div className="w-9 h-9 rounded-xl bg-[#c9f26b] border border-[#0f3d2e]/10 flex items-center justify-center text-[#0f3d2e] mb-3">
                  <Zap className="w-4 h-4" />
                </div>
                <div className="font-serif text-[26px] font-bold text-[#0f3d2e] leading-none tabular-nums">
                  {sub70Count}
                </div>
                <p className="text-[12px] text-[#0f3d2e]/55 mt-1.5">Sub-70 rounds</p>
              </div>
            </div>

            {/* D. Course Records Card */}
            <div className="rounded-[20px] bg-[#fffdf7] border border-[#0f3d2e]/10 p-4">
              <span className="text-[10.5px] font-bold uppercase tracking-[0.14em] text-[#1f6b4f] block mb-3">
                COURSE RECORDS
              </span>
              {courseRecords.length > 0 ? (
                <div className="divide-y divide-[#0f3d2e]/8">
                  {courseRecords.map((rec) => (
                    <div key={rec.id} className="py-2.5 first:pt-0 last:pb-0 flex items-center justify-between gap-3">
                      <div className="min-w-0">
                        <p className="text-[14px] font-semibold text-[#0f3d2e] truncate">
                          {rec.clubName}
                        </p>
                        <p className="text-[11.5px] text-[#0f3d2e]/55 truncate mt-0.5">
                          {rec.title} · {formatDayMonth(rec.date).short}
                        </p>
                      </div>
                      <div className="text-right shrink-0">
                        <span className="font-serif text-[20px] font-bold text-[#0f3d2e] leading-none block tabular-nums">
                          {rec.gross}
                        </span>
                        <span
                          className={`text-[11px] font-semibold tabular-nums ${
                            rec.toPar <= 0 ? "text-[#1f6b4f]" : "text-[#0f3d2e]/55"
                          }`}
                        >
                          {formatToPar(rec.toPar)}
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-[12.5px] text-[#0f3d2e]/55 py-2">
                  No recorded course bests yet.
                </p>
              )}
            </div>

            {/* E. About Card */}
            <div className="rounded-[20px] bg-[#fffdf7] border border-[#0f3d2e]/10 p-4">
              <span className="text-[10.5px] font-bold uppercase tracking-[0.14em] text-[#1f6b4f] block mb-3">
                ABOUT
              </span>
              <div className="divide-y divide-[#0f3d2e]/8 text-[13px]">
                <div className="py-2.5 first:pt-0 flex items-center justify-between gap-3">
                  <span className="flex items-center gap-2 text-[#0f3d2e]/60">
                    <Home className="w-4 h-4 text-[#1f6b4f]" />
                    Home club
                  </span>
                  <span className="font-semibold text-[#0f3d2e] truncate max-w-[55%] text-right">
                    {homeClub}
                  </span>
                </div>
                <div className="py-2.5 flex items-center justify-between gap-3">
                  <span className="flex items-center gap-2 text-[#0f3d2e]/60">
                    <MapPin className="w-4 h-4 text-[#1f6b4f]" />
                    Location
                  </span>
                  <span className="font-semibold text-[#0f3d2e] truncate max-w-[55%] text-right">
                    {locationText}
                  </span>
                </div>
                <div className="py-2.5 flex items-center justify-between gap-3">
                  <span className="flex items-center gap-2 text-[#0f3d2e]/60">
                    <Flag className="w-4 h-4 text-[#1f6b4f]" />
                    Preferred tees
                  </span>
                  <span className="font-semibold text-[#0f3d2e]">
                    {isSelf ? loadPlayerPreferences().preferredTees : "Yellow"}
                  </span>
                </div>
                <div className="py-2.5 last:pb-0 flex items-center justify-between gap-3">
                  <span className="flex items-center gap-2 text-[#0f3d2e]/60">
                    <ListFilter className="w-4 h-4 text-[#1f6b4f]" />
                    Favourite format
                  </span>
                  <span className="font-semibold text-[#0f3d2e]">
                    {isSelf ? loadPlayerPreferences().favouriteFormat : "Stableford"}
                  </span>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* 5. TAB 2: ROUNDS */}
        {activeTab === "rounds" && (
          <div className="space-y-3">
            <p className="text-[12px] text-[#0f3d2e]/55 px-1">Tap a round to see every hole</p>
            {roundsList.length > 0 ? (
              roundsList.map((r) => {
                const dm = formatDayMonth(r.date);
                const isExpanded = expandedRoundId === r.id;
                const front9 = r.holes?.filter((h) => h.hole <= 9) || [];
                const back9 = r.holes?.filter((h) => h.hole > 9) || [];
                const frontSum = front9.reduce((s, h) => s + h.strokes, 0);
                const backSum = back9.reduce((s, h) => s + h.strokes, 0);
                return (
                  <div
                    key={r.id}
                    className="rounded-[20px] bg-[#fffdf7] border border-[#0f3d2e]/10 overflow-hidden shadow-[0_2px_8px_rgba(15,61,46,0.03)]"
                  >
                    <button
                      type="button"
                      onClick={() => setExpandedRoundId(isExpanded ? null : r.id)}
                      className="w-full p-3.5 flex items-center gap-3 text-left cursor-pointer"
                    >
                      <div className="w-11 h-11 rounded-2xl bg-[#c9f26b] border border-[#0f3d2e]/10 flex flex-col items-center justify-center shrink-0">
                        <span className="font-serif text-[16px] font-bold text-[#0f3d2e] leading-none">
                          {dm.day}
                        </span>
                        <span className="text-[9px] font-bold uppercase tracking-wider text-[#0f3d2e]/75 mt-0.5">
                          {dm.month}
                        </span>
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className="text-[14px] font-bold text-[#0f3d2e] truncate">{r.title}</p>
                        <p className="text-[12px] text-[#0f3d2e]/55 truncate mt-0.5">
                          {r.clubName}
                          {typeof r.points === "number" ? ` · ${r.points} pts` : ""}
                        </p>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <div className="text-right">
                          <span className="font-serif text-[20px] font-bold text-[#0f3d2e] leading-none block tabular-nums">
                            {r.gross}
                          </span>
                          <span
                            className={`text-[11px] font-semibold tabular-nums ${
                              r.toPar <= 0 ? "text-[#1f6b4f]" : "text-[#0f3d2e]/55"
                            }`}
                          >
                            {formatToPar(r.toPar)}
                          </span>
                        </div>
                        {isExpanded ? (
                          <ChevronUp className="w-4 h-4 text-[#0f3d2e]/45" />
                        ) : (
                          <ChevronDown className="w-4 h-4 text-[#0f3d2e]/45" />
                        )}
                      </div>
                    </button>

                    {isExpanded && (
                      <div className="px-3.5 pb-3.5 pt-2.5 border-t border-[#0f3d2e]/8 space-y-3">
                        {front9.length > 0 || back9.length > 0 ? (
                          <>
                            {front9.length > 0 && (
                              <div>
                                <span className="text-[10px] font-bold uppercase tracking-[0.14em] text-[#1f6b4f] block mb-1.5">
                                  FRONT 9 · {frontSum}
                                </span>
                                <div className="grid grid-cols-9 gap-1">
                                  {front9.map((h) => (
                                    <div
                                      key={h.hole}
                                      className={`h-7 flex items-center justify-center text-[12px] tabular-nums ${getChipClass(
                                        h.strokes,
                                        h.par,
                                      )}`}
                                    >
                                      {h.strokes}
                                    </div>
                                  ))}
                                </div>
                              </div>
                            )}
                            {back9.length > 0 && (
                              <div>
                                <span className="text-[10px] font-bold uppercase tracking-[0.14em] text-[#1f6b4f] block mb-1.5">
                                  BACK 9 · {backSum}
                                </span>
                                <div className="grid grid-cols-9 gap-1">
                                  {back9.map((h) => (
                                    <div
                                      key={h.hole}
                                      className={`h-7 flex items-center justify-center text-[12px] tabular-nums ${getChipClass(
                                        h.strokes,
                                        h.par,
                                      )}`}
                                    >
                                      {h.strokes}
                                    </div>
                                  ))}
                                </div>
                              </div>
                            )}
                          </>
                        ) : (
                          <p className="text-[12px] text-[#0f3d2e]/55 text-center py-1">
                            Gross {r.gross} (Par {r.par} · {formatToPar(r.toPar)}) — hole-by-hole detail not recorded for this round.
                          </p>
                        )}
                      </div>
                    )}
                  </div>
                );
              })
            ) : (
              <div className="rounded-[22px] bg-[#fffdf7] border border-[#0f3d2e]/10 p-6 text-center">
                <div className="w-[76px] h-[76px] mx-auto rounded-[24px] bg-[#c9f26b] border border-[#0f3d2e]/10 flex items-center justify-center text-[#0f3d2e] mb-3">
                  <Flag className="w-7 h-7" />
                </div>
                <p className="font-serif text-[17px] font-bold text-[#0f3d2e]">No Rounds Recorded</p>
                <p className="text-[12.5px] text-[#0f3d2e]/60 mt-1">
                  Completed tournament and Play Golf rounds will appear here.
                </p>
              </div>
            )}
          </div>
        )}

        {/* 6. TAB 3: TROPHIES */}
        {activeTab === "trophies" && (
          <div className="grid grid-cols-2 gap-3">
            {trophies.map((t) => {
              const IconComp = t.icon;
              return (
                <div
                  key={t.id}
                  className={`rounded-[20px] bg-[#fffdf7] border border-[#0f3d2e]/10 p-4 ${
                    t.unlocked ? "" : "opacity-60"
                  }`}
                >
                  <div
                    className={`w-10 h-10 rounded-xl flex items-center justify-center mb-3 ${
                      t.unlocked
                        ? "bg-[#c9f26b] border border-[#0f3d2e]/10 text-[#0f3d2e]"
                        : "bg-[#e8e6df] text-[#8a8e88]"
                    }`}
                  >
                    <IconComp className="w-4.5 h-4.5" />
                  </div>
                  <p className="text-[13.5px] font-bold text-[#0f3d2e] leading-snug">{t.title}</p>
                  <p className="text-[11.5px] text-[#0f3d2e]/55 mt-1 leading-snug">{t.subtitle}</p>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* 7. Sticky Bottom Action Bar */}
      <footer className="px-4 py-3 bg-[#f5f1e6]/95 backdrop-blur-md border-t border-[#0f3d2e]/10 flex items-center gap-2.5 shrink-0">
        {isSelf ? (
          <>
            <button
              type="button"
              onClick={handleShareProfile}
              className="h-11 px-4 rounded-full bg-[#fffdf7] border border-[#0f3d2e]/15 text-[#0f3d2e] text-[13px] font-semibold flex items-center justify-center gap-2 cursor-pointer active:scale-[0.98] transition-transform shrink-0"
            >
              <Share2 className="w-4 h-4 text-[#1f6b4f]" />
              <span>Share</span>
            </button>
            <button
              type="button"
              onClick={() => switchScreen("handicap-tracker")}
              className="flex-1 h-11 rounded-full bg-[#0f3d2e] text-[#fffdf7] text-[13px] font-semibold flex items-center justify-center gap-2 cursor-pointer active:scale-[0.98] transition-transform shadow-sm"
            >
              <TrendingDown className="w-4 h-4 text-[#c9f26b]" />
              <span>View Handicap Index</span>
            </button>
          </>
        ) : (
          <>
            <button
              type="button"
              onClick={handleMessage}
              className="h-11 px-4 rounded-full bg-[#fffdf7] border border-[#0f3d2e]/15 text-[#0f3d2e] text-[13px] font-semibold flex items-center justify-center gap-2 cursor-pointer active:scale-[0.98] transition-transform shrink-0"
            >
              <MessageCircle className="w-4 h-4 text-[#1f6b4f]" />
              <span>Message</span>
            </button>
            <button
              type="button"
              onClick={handleAddFriend}
              disabled={isAlreadyFriend || hasPendingRequest || sendingRequest}
              className="flex-1 h-11 rounded-full bg-[#0f3d2e] text-[#fffdf7] text-[13px] font-semibold flex items-center justify-center gap-2 cursor-pointer active:scale-[0.98] transition-transform shadow-sm disabled:opacity-75"
            >
              {isAlreadyFriend ? (
                <>
                  <UserCheck className="w-4 h-4 text-[#c9f26b]" />
                  <span>Friends</span>
                </>
              ) : hasPendingRequest ? (
                <>
                  <CheckCircle2 className="w-4 h-4 text-[#c9f26b]" />
                  <span>Request Sent</span>
                </>
              ) : (
                <>
                  <UserPlus className="w-4 h-4 text-[#c9f26b]" />
                  <span>{sendingRequest ? "Sending..." : "Add as friend"}</span>
                </>
              )}
            </button>
          </>
        )}
      </footer>

      {/* More Options Bottom Sheet */}
      {showMoreSheet && (
        <div
          className="absolute inset-0 z-50 bg-[#0f3d2e]/45 backdrop-blur-[2px] flex flex-col justify-end"
          onClick={() => setShowMoreSheet(false)}
        >
          <div
            className="w-full rounded-t-[26px] bg-[#fffdf7] border-t border-[#0f3d2e]/12 px-5 pt-3 pb-6 space-y-3 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="w-10 h-1.5 rounded-full bg-[#0f3d2e]/15 mx-auto" />
            <div className="flex items-center justify-between">
              <span className="font-serif text-[17px] font-bold text-[#0f3d2e]">{displayName}</span>
              <button
                type="button"
                onClick={() => setShowMoreSheet(false)}
                className="w-8 h-8 rounded-full bg-[#f5f1e6] flex items-center justify-center text-[#0f3d2e] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <button
              type="button"
              onClick={handleShareProfile}
              className="w-full h-11 rounded-2xl bg-[#0f3d2e] text-[#fffdf7] text-[13.5px] font-semibold flex items-center justify-center gap-2 cursor-pointer"
            >
              <Share2 className="w-4 h-4 text-[#c9f26b]" />
              <span>Share Player Profile</span>
            </button>
            <button
              type="button"
              onClick={async () => {
                const code = getUserInviteCode({ id: targetUserId || undefined, name: displayName });
                const ok = await copyTextToClipboard(`${getAppOrigin()}/invite/${code}`);
                if (ok) showToast?.("Profile link copied!", "success", "COPIED");
                setShowMoreSheet(false);
              }}
              className="w-full h-11 rounded-2xl bg-[#f5f1e6] text-[#0f3d2e] text-[13.5px] font-semibold flex items-center justify-center gap-2 cursor-pointer"
            >
              <Copy className="w-4 h-4 text-[#1f6b4f]" />
              <span>Copy Profile Link</span>
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
