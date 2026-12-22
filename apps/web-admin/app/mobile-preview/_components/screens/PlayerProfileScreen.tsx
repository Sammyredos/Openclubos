"use client";

import React, { useState, useEffect, useMemo } from "react";
import {
  ArrowLeft,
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
import { getTwoInitials, getAppOrigin, getUserInviteCode, nativeShare, copyTextToClipboard, getMobileApiBase } from "../../_lib/helpers";
import {
  fetchHandicapProfileCached,
  getCachedHandicapProfile,
  fetchMemberProfileCached,
  getCachedMemberProfile,
} from "../../_lib/mobile-swr-cache";
import { loadPlayerPreferences } from "./ProfileHubScreen";
import {
  computePlayerHonours,
  HONOUR_CATEGORIES,
  type HonourCategory,
} from "../../_lib/player-honours";
import { useAutoRevealCount } from "../../_lib/use-auto-reveal";

interface ProfileRound {
  id: string;
  tournamentId?: string | null;
  roundNumber?: number | null;
  title: string;
  clubName: string;
  date: Date;
  gross: number;
  net?: number | null;
  par: number;
  toPar: number;
  differential?: number | null;
  points?: number | null;
  putts?: number | null;
  fairwaysHit?: number | null;
  holes?: Array<{ hole: number; par: number; strokes: number }>;
}

interface GroupedProfileTour {
  key: string;
  title: string;
  clubName: string;
  latestDate: Date;
  totalGross: number;
  totalPar: number;
  totalToPar: number;
  rounds: ProfileRound[];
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
    dbAcceptedFriends = [],
    acceptedFriendIds = [],
    outgoingFriendRequests = [],
    sentFriendRequests = [],
    sendFriendRequest,
    handleSendFriendRequest,
    setActiveChatFriend,
    setSelectedPlayerForScorecard,
    setScorecardViewSection,
    getInMemoryMobileToken,
    recentRounds = [],
    handicapProfile,
  } = ctx;

  const profileTarget = selectedPlayerForProfile || authenticatedPlayer || null;
  const targetUserId: string | null = profileTarget?.userId || profileTarget?.id || null;
  const isSelf = Boolean(
    authenticatedPlayer?.id && targetUserId && authenticatedPlayer.id === targetUserId,
  );

  const [activeTab, setActiveTab] = useState<"overview" | "rounds" | "honours">("overview");
  const [honourCategory, setHonourCategory] = useState<HonourCategory>("all");
  const [expandedRoundId, setExpandedRoundId] = useState<string | null>(null);
  const [selectedRoundIdxByGroup, setSelectedRoundIdxByGroup] = useState<Record<string, number>>({});
  const [showMoreSheet, setShowMoreSheet] = useState(false);
  const [fetchedProfile, setFetchedProfile] = useState<any | null>(() =>
    targetUserId ? getCachedHandicapProfile(targetUserId) : null,
  );
  const [fetchedMember, setFetchedMember] = useState<any | null>(() =>
    targetUserId ? getCachedMemberProfile(targetUserId) : null,
  );
  const [loadedUserId, setLoadedUserId] = useState<string | null>(() =>
    targetUserId && (getCachedHandicapProfile(targetUserId) || (isSelf && handicapProfile))
      ? targetUserId
      : null,
  );
  const [sendingRequest, setSendingRequest] = useState(false);

  // Hydrate immediately from cache (or reset cleanly) when viewing a different player
  useEffect(() => {
    setActiveTab("overview");
    setExpandedRoundId(null);
    setShowMoreSheet(false);
    const cachedHcp = targetUserId ? getCachedHandicapProfile(targetUserId) : null;
    const cachedMem = targetUserId ? getCachedMemberProfile(targetUserId) : null;
    setFetchedProfile(cachedHcp);
    setFetchedMember(cachedMem);
    setLoadedUserId(
      targetUserId && (cachedHcp || (isSelf && handicapProfile)) ? targetUserId : null,
    );
  }, [targetUserId, isSelf, handicapProfile]);

  // Fetch real handicap/rounds profile & member metadata from backend
  useEffect(() => {
    if (targetScreen !== "player-profile" || !targetUserId) return;
    let active = true;
    const loadProfileData = async () => {
      const backendBase = getMobileApiBase();
      const token =
        (typeof getInMemoryMobileToken === "function" ? getInMemoryMobileToken() : null) ||
        (typeof window !== "undefined" ? localStorage.getItem("token") : null);

      const cachedHcp = getCachedHandicapProfile(targetUserId);
      const cachedMem = getCachedMemberProfile(targetUserId);
      if (cachedHcp) setFetchedProfile(cachedHcp);
      if (cachedMem) setFetchedMember(cachedMem);

      const [hcpRes, memberRes] = await Promise.all([
        fetchHandicapProfileCached(targetUserId, backendBase, token),
        fetchMemberProfileCached(targetUserId, backendBase, token),
      ]);

      if (!active) return;
      if (hcpRes && typeof hcpRes === "object") setFetchedProfile(hcpRes);
      if (memberRes && typeof memberRes === "object") setFetchedMember(memberRes);
      setLoadedUserId(targetUserId);
    };
    void loadProfileData();
    return () => {
      active = false;
    };
  }, [targetScreen, targetUserId, getInMemoryMobileToken]);

  const isLoadingProfile = Boolean(
    targetUserId &&
      loadedUserId !== targetUserId &&
      !fetchedProfile &&
      !(isSelf && handicapProfile),
  );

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
    "No Club Attached";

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
  const isHandicapPrivate = Boolean(!isSelf && fetchedMember?.handicapHidden);
  const rawHandicap = isHandicapPrivate
    ? null
    : (activeHcpSource?.handicapIndex ??
      fetchedMember?.handicap ??
      profileTarget?.handicap ??
      profileTarget?.hcp ??
      null);
  const hcpDisplay = isHandicapPrivate
    ? "Private"
    : rawHandicap !== null && rawHandicap !== undefined && !Number.isNaN(Number(rawHandicap))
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
          tournamentId: r.tournamentId || r.tournament?.id || null,
          roundNumber:
            typeof r.roundNumber === "number"
              ? r.roundNumber
              : typeof r.day === "number"
                ? r.day
                : null,
          title: r.tournamentName || r.eventName || r.courseName || r.clubName || "Golf Round",
          clubName: r.courseName || r.clubName || homeClub,
          date: d,
          gross,
          net: typeof r.netScore === "number" ? r.netScore : typeof r.net === "number" ? r.net : null,
          par,
          toPar,
          differential:
            typeof r.differential === "number"
              ? r.differential
              : typeof r.scoreDifferential === "number"
                ? r.scoreDifferential
                : null,
          points: r.stablefordPoints ?? r.points ?? null,
          putts: r.totalPutts ?? r.putts ?? null,
          fairwaysHit: r.fairwaysHitPct ?? null,
          holes: holesArr && holesArr.length > 0 ? holesArr : undefined,
        };
      })
      .filter((r: ProfileRound) => r.gross > 0)
      .sort((a: ProfileRound, b: ProfileRound) => b.date.getTime() - a.date.getTime());
  }, [activeHcpSource, isSelf, recentRounds, homeClub]);

  // Group multi-round tournaments into a single card (matching My Rounds -> Completed)
  const groupedRounds: GroupedProfileTour[] = useMemo(() => {
    const groups = new Map<string, ProfileRound[]>();
    for (const r of roundsList) {
      const normalizedTitle = r.title.trim().toLowerCase();
      const normalizedClub = r.clubName.trim().toLowerCase();
      const key = r.tournamentId
        ? `tour:${r.tournamentId}`
        : normalizedTitle && normalizedTitle !== "golf round"
          ? `name:${normalizedTitle}::${normalizedClub}`
          : `single:${r.id}`;
      const list = groups.get(key) || [];
      list.push(r);
      groups.set(key, list);
    }
    const result: GroupedProfileTour[] = [];
    for (const [key, list] of groups.entries()) {
      const ordered = [...list].sort((a, b) => {
        if (a.roundNumber && b.roundNumber && a.roundNumber !== b.roundNumber) {
          return a.roundNumber - b.roundNumber;
        }
        return a.date.getTime() - b.date.getTime();
      });
      const latestDate = ordered.reduce(
        (max, r) => (r.date.getTime() > max.getTime() ? r.date : max),
        ordered[0].date,
      );
      const totalGross = ordered.reduce((sum, r) => sum + r.gross, 0);
      const totalPar = ordered.reduce((sum, r) => sum + r.par, 0);
      result.push({
        key,
        title: ordered[0].title,
        clubName: ordered[0].clubName,
        latestDate,
        totalGross,
        totalPar,
        totalToPar: totalGross - totalPar,
        rounds: ordered,
      });
    }
    return result.sort((a, b) => b.latestDate.getTime() - a.latestDate.getTime());
  }, [roundsList]);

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

  // Friendship status (reconcile both dbAcceptedFriends/acceptedFriendIds and acceptedFriends)
  const targetEmailLower = String(
    fetchedMember?.email || profileTarget?.email || "",
  )
    .trim()
    .toLowerCase();

  const isAlreadyFriend = useMemo(() => {
    if (!targetUserId || isSelf) return false;
    if (fetchedMember?.isFriend === true || fetchedMember?.friendshipStatus === "ACCEPTED") {
      return true;
    }
    if (Array.isArray(acceptedFriendIds) && acceptedFriendIds.includes(targetUserId)) {
      return true;
    }
    const merged = [
      ...(Array.isArray(dbAcceptedFriends) ? dbAcceptedFriends : []),
      ...(Array.isArray(acceptedFriends) ? acceptedFriends : []),
    ];
    return merged.some((f: any) => {
      if (!f) return false;
      if (f.id === targetUserId || f.userId === targetUserId || f.friendId === targetUserId) {
        return true;
      }
      if (targetEmailLower && f.email && String(f.email).trim().toLowerCase() === targetEmailLower) {
        return true;
      }
      return false;
    });
  }, [fetchedMember?.isFriend, fetchedMember?.friendshipStatus, acceptedFriendIds, dbAcceptedFriends, acceptedFriends, targetUserId, targetEmailLower, isSelf]);

  const hasPendingRequest = useMemo(() => {
    if (!targetUserId || isSelf) return false;
    if (fetchedMember?.friendshipStatus === "PENDING_SENT") {
      return true;
    }
    const mergedPending = [
      ...(Array.isArray(sentFriendRequests) ? sentFriendRequests : []),
      ...(Array.isArray(outgoingFriendRequests) ? outgoingFriendRequests : []),
    ];
    return mergedPending.some((r: any) => {
      if (typeof r === "string") return r === targetUserId;
      return r?.receiverId === targetUserId || r?.id === targetUserId || r?.targetUserId === targetUserId;
    });
  }, [fetchedMember?.friendshipStatus, sentFriendRequests, outgoingFriendRequests, targetUserId, isSelf]);

  if (targetScreen !== "player-profile") return null;

  const handleOpenLiveCard = () => {
    if (!liveFriendMatch) return;
    const pg = liveFriendMatch.playGolfScorecard;
    if (pg) {
      setSelectedPlayerForScorecard?.({
        id: pg.id,
        sessionId:
          pg.sessionId ||
          pg.casualRoundId ||
          pg.miniTournamentId ||
          liveFriendMatch.sessionId ||
          null,
        tournamentId: null,
        mode: pg.mode || "casual",
        holesMode:
          pg.holesMode ||
          (Array.isArray(pg.holes) && pg.holes.length > 0 && pg.holes.length <= 9
            ? Number(pg.holes[0]?.hole ?? 1) >= 10
              ? "BACK_9"
              : "FRONT_9"
            : "FULL_18"),
        name: pg.name,
        initials: pg.initials,
        avatar: pg.avatar,
        hcp: pg.hcp ?? 0,
        isPro: Boolean(pg.isPro),
        club: pg.courseName || homeClub,
        tournament: pg.tournamentLabel || pg.courseName || "Live Round",
        flight: pg.mode === "mini" ? `Code ${pg.joinCode || ""}`.trim() : "Normal Round",
        scoringFormat: pg.scoringFormat || "STROKE_PLAY",
        stablefordPoints: pg.stablefordPoints ?? null,
        toPar: pg.toPar || "E",
        thru: pg.holesCompleted || 0,
        gross: pg.totalStrokes > 0 ? pg.totalStrokes : "--",
        holes: Array.isArray(pg.holes) ? pg.holes : [],
      });
    } else {
      setSelectedPlayerForScorecard?.({
        ...liveFriendMatch,
        id: liveFriendMatch.id || targetUserId,
        sessionId: liveFriendMatch.sessionId || null,
        mode: liveFriendMatch.mode || (liveFriendMatch.sessionId ? "casual" : undefined),
        holesMode: liveFriendMatch.holesMode || "FULL_18",
        club: liveFriendMatch.courseName || homeClub,
        tournament: liveFriendMatch.courseName || "Live Round",
      });
    }
    setScorecardViewSection?.("all");
    switchScreen("player-scorecard");
  };

  const handleShareProfile = async () => {
    const code = getUserInviteCode({ id: targetUserId || undefined, name: displayName });
    const shareUrl = `${getAppOrigin()}/invite/${code}`;
    setShowMoreSheet(false);
    if (typeof ctx?.openRichShare === "function") {
      ctx.openRichShare({
        eyebrow: "GOLFER PROFILE",
        title: displayName,
        subtitle: homeClub,
        heroLabel: "HANDICAP INDEX",
        heroValue: String(hcpDisplay),
        details: [
          { label: "Home Club", value: homeClub },
          { label: "Invite Code", value: code },
        ],
        shareText: `${displayName} (${homeClub}) · HCP ${hcpDisplay} on Openclub Golf`,
        shareUrl,
        fileNameBase: `OpenclubGolf-${code}`,
      });
      return;
    }
    const res = await nativeShare({
      title: `${displayName} · Openclub Golf Golf Profile`,
      text: `${displayName} (${homeClub}) · HCP ${hcpDisplay} on Openclub Golf`,
      url: shareUrl,
      dialogTitle: `Share ${displayName}'s Profile`,
    });
    if (res === "shared") showToast?.("Profile shared!", "success", "SHARED");
    else if (res === "copied") showToast?.("Profile link copied to clipboard", "success", "COPIED");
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
    const fn =
      typeof handleSendFriendRequest === "function"
        ? handleSendFriendRequest
        : typeof sendFriendRequest === "function"
          ? sendFriendRequest
          : null;
    if (fn) {
      setSendingRequest(true);
      try {
        await fn(targetUserId, displayName);
      } finally {
        setSendingRequest(false);
      }
    } else {
      switchScreen("add-friends");
    }
  };

  const honours = useMemo(
    () =>
      computePlayerHonours({
        roundsList,
        totalRoundsCount,
        winsCount,
        bestGross,
        sub70Count,
        sub80Count,
        uniqueCoursesCount: courseRecords.length,
        homeClub,
        hcpDisplay,
        rawHandicap:
          rawHandicap !== null && rawHandicap !== undefined && !Number.isNaN(Number(rawHandicap))
            ? Number(rawHandicap)
            : null,
        hcpDelta,
        isPro,
      }),
    [
      roundsList,
      totalRoundsCount,
      winsCount,
      bestGross,
      sub70Count,
      sub80Count,
      courseRecords.length,
      homeClub,
      hcpDisplay,
      rawHandicap,
      hcpDelta,
      isPro,
    ],
  );

  const unlockedHonoursCount = useMemo(
    () => honours.filter((h) => h.unlocked).length,
    [honours],
  );
  const filteredHonours = useMemo(
    () =>
      honourCategory === "all"
        ? honours
        : honours.filter((h) => h.category === honourCategory),
    [honours, honourCategory],
  );
  const honoursAutoReveal = useAutoRevealCount(filteredHonours.length, {
    initialCount: 16,
    step: 16,
    resetKey: `${activeTab}:${honourCategory}`,
  });

  const getChipClass = (strokes: number, par: number) => {
    const diff = strokes - par;
    if (diff <= -1) return "rounded-full bg-[#C4F255] text-[#12412A] font-bold";
    if (diff === 0) return "rounded-lg bg-[#EFECE4] text-[#12412A] font-semibold";
    if (diff === 1) return "rounded-lg bg-[#FBE3C2] text-[#B4691E] font-semibold";
    return "rounded-lg bg-[#FEE2E2] text-[#B91C1C] font-semibold";
  };

  return (
    <div className="h-full bg-[#F4F1EA] text-[#12412A] flex flex-col overflow-hidden relative">
      {/* 1. Sticky Top Header */}
      <header className="px-5 pt-5 pb-4 flex items-center justify-between gap-3 bg-[#F4F1EA] shrink-0 z-10">
        <div className="flex items-center gap-3 min-w-0 flex-1">
          <button
            type="button"
            onClick={() => (typeof goBack === "function" ? goBack("hub") : switchScreen("hub"))}
            className="h-10 w-10 rounded-full bg-white border border-[#E8E4DC] flex items-center justify-center text-[#12412A] active:scale-95 transition-transform cursor-pointer shrink-0 shadow-2xs"
            aria-label="Back"
          >
            <ArrowLeft className="h-5 w-5 stroke-[2.2]" />
          </button>
          <div className="min-w-0">
            <span className="text-[10.5px] font-bold uppercase tracking-[0.14em] text-[#1F6B4F] block leading-tight">
              PLAYER PROFILE
            </span>
            <p className="text-[13px] font-medium text-[#6E746F] truncate leading-tight mt-0.5">
              {homeClub}
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => setShowMoreSheet(true)}
          className="h-10 w-10 rounded-full bg-white border border-[#E8E4DC] flex items-center justify-center text-[#12412A] active:scale-95 transition-transform cursor-pointer shrink-0 shadow-2xs"
          aria-label="More options"
        >
          <MoreHorizontal className="h-5 w-5" />
        </button>
      </header>

      {/* Scrollable Body */}
      <div className="flex-1 overflow-y-auto px-5 pb-8 space-y-5 scrollbar-hide">
        {/* 2. Dark Green Clubhouse Hero Card */}
        <section className="rounded-[24px] bg-gradient-to-b from-[#164830] to-[#0E3221] text-white p-5 shadow-[0_12px_28px_rgba(18,65,42,0.18)] overflow-hidden">
          {/* Top Row: Avatar + Identity + HCP Index */}
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-center gap-3.5 min-w-0">
              <div className="w-[62px] h-[62px] rounded-full ring-2 ring-[#C4F255]/85 overflow-hidden bg-[#1F6B4F] flex items-center justify-center shrink-0">
                {avatarUrl ? (
                  <SmartImage
                    src={avatarUrl}
                    alt={displayName}
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <span className="text-[19px] font-bold text-[#C4F255]">
                    {getTwoInitials(displayName)}
                  </span>
                )}
              </div>
              <div className="min-w-0">
                <h1 className="font-serif text-[22px] font-bold text-white leading-[1.15] line-clamp-2">
                  {displayName}
                </h1>
                <p className="text-[12.5px] text-white/80 truncate mt-1">{homeClub}</p>
                <p className="text-[11.5px] text-white/55 mt-0.5">
                  Member since {memberSinceYear}
                </p>
              </div>
            </div>

            <div className="text-right shrink-0 pl-1">
              {isLoadingProfile ? (
                <div className="h-[34px] w-[58px] ml-auto rounded-lg bg-[#C4F255]/25 animate-pulse" />
              ) : (
                <span className="font-serif text-[34px] font-bold text-[#C4F255] leading-none block tabular-nums">
                  {hcpDisplay}
                </span>
              )}
              <span className="text-[9.5px] font-semibold uppercase tracking-[0.14em] text-white/60 block mt-1.5">
                HCP INDEX
              </span>
              {isLoadingProfile ? (
                <div className="mt-2 h-5 w-16 ml-auto rounded-full bg-white/10 animate-pulse" />
              ) : (
                hcpDelta !== null && (
                  <span className="mt-2 inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-white/10 text-[#C4F255] text-[10.5px] font-semibold tabular-nums">
                    {hcpDelta <= 0 ? (
                      <TrendingDown className="w-3 h-3" />
                    ) : (
                      <TrendingUp className="w-3 h-3" />
                    )}
                    {Math.abs(hcpDelta).toFixed(1)} in 3M
                  </span>
                )
              )}
            </div>
          </div>

          {/* Middle Row: Badges */}
          <div className="flex items-center flex-wrap gap-2 mt-4">
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#C4F255] text-[#12412A] text-[10.5px] font-bold uppercase tracking-[0.08em]">
              <IdCard className="w-3.5 h-3.5" />
              {isPro ? "PRO GOLFER" : homeClub !== "No Club Attached" ? "CLUB MEMBER" : "GOLFER"}
            </span>
            {hcpDisplay !== "—" && (
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/10 border border-[#C4F255]/30 text-[#C4F255] text-[10.5px] font-bold uppercase tracking-[0.08em]">
                <CheckCircle2 className="w-3.5 h-3.5" />
                VERIFIED HCP
              </span>
            )}
          </div>

          {/* Divider + 4-Column Stat Strip */}
          <div className="grid grid-cols-4 gap-2 mt-5 pt-4 border-t border-white/12">
            <div className="min-w-0">
              <span className="text-[9.5px] font-semibold uppercase tracking-[0.12em] text-white/55 block">
                ROUNDS
              </span>
              {isLoadingProfile ? (
                <div className="h-[24px] w-8 rounded-md bg-white/15 animate-pulse mt-1.5" />
              ) : (
                <span className="font-serif text-[21px] font-bold text-white tabular-nums block mt-1">
                  {totalRoundsCount}
                </span>
              )}
            </div>
            <div className="min-w-0">
              <span className="text-[9.5px] font-semibold uppercase tracking-[0.12em] text-white/55 block">
                WINS
              </span>
              {isLoadingProfile ? (
                <div className="h-[24px] w-8 rounded-md bg-white/15 animate-pulse mt-1.5" />
              ) : (
                <span className="font-serif text-[21px] font-bold text-white tabular-nums block mt-1">
                  {winsCount}
                </span>
              )}
            </div>
            <div className="min-w-0">
              <span className="text-[9.5px] font-semibold uppercase tracking-[0.12em] text-white/55 block">
                BEST
              </span>
              {isLoadingProfile ? (
                <div className="h-[24px] w-10 rounded-md bg-white/15 animate-pulse mt-1.5" />
              ) : (
                <span className="font-serif text-[21px] font-bold text-white tabular-nums block mt-1">
                  {bestGross ?? "—"}
                </span>
              )}
            </div>
            <div className="min-w-0">
              <span className="text-[9.5px] font-semibold uppercase tracking-[0.12em] text-white/55 block">
                AVG PTS
              </span>
              {isLoadingProfile ? (
                <div className="h-[24px] w-10 rounded-md bg-white/15 animate-pulse mt-1.5" />
              ) : (
                <span className="font-serif text-[21px] font-bold text-white tabular-nums block mt-1">
                  {avgPts ?? "—"}
                </span>
              )}
            </div>
          </div>
        </section>

        {/* 3. Segmented Tab Bar */}
        <nav
          aria-label="Profile sections"
          className="rounded-full bg-white border border-[#E8E4DC] p-1.5 grid grid-cols-3 gap-1 shadow-2xs"
        >
          {(["overview", "rounds", "honours"] as const).map((tab) => {
            const active = activeTab === tab;
            return (
              <button
                key={tab}
                type="button"
                onClick={() => setActiveTab(tab)}
                className={`py-2.5 rounded-full text-[13px] font-semibold capitalize transition-all cursor-pointer ${
                  active
                    ? "bg-[#12412A] text-white shadow-xs"
                    : "text-[#6E746F] hover:text-[#12412A]"
                }`}
              >
                {tab}
              </button>
            );
          })}
        </nav>

        {/* 4. TAB 1: OVERVIEW */}
        {activeTab === "overview" && (
          <div className="space-y-4">
            {/* A. Live Round Banner (only when currently playing on course) */}
            {liveFriendMatch && (
              <div className="rounded-[22px] bg-white border border-[#E8E4DC] p-4 flex items-center gap-3.5 shadow-[0_2px_10px_rgba(18,65,42,0.03)]">
                <div className="w-11 h-11 rounded-full bg-[#C4F255] flex items-center justify-center text-[#12412A] shrink-0">
                  <Flag className="w-5 h-5" />
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-1.5">
                    <span className="w-2 h-2 rounded-full bg-[#009A60] animate-pulse" />
                    <span className="text-[10.5px] font-bold uppercase tracking-[0.14em] text-[#12412A]">
                      PLAYING NOW
                    </span>
                  </div>
                  <p className="text-[13.5px] font-semibold text-[#12412A] truncate mt-0.5">
                    {liveFriendMatch.playGolfScorecard?.courseName || homeClub} · Thru{" "}
                    {liveFriendMatch.playGolfScorecard?.holesCompleted ?? liveFriendMatch.thru ?? 1} ·{" "}
                    {liveFriendMatch.score || liveFriendMatch.playGolfScorecard?.toPar || "E"}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={handleOpenLiveCard}
                  className="px-4 py-2.5 rounded-full bg-[#12412A] text-white text-[12.5px] font-semibold shrink-0 cursor-pointer active:scale-95 transition-transform"
                >
                  Live card
                </button>
              </div>
            )}

            {/* B. Current Form 5-Bar Chart */}
            <div className="rounded-[22px] bg-white border border-[#E8E4DC] p-5 shadow-[0_2px_10px_rgba(18,65,42,0.03)]">
              <div className="flex items-center justify-between mb-5">
                <span className="text-[11px] font-bold uppercase tracking-[0.14em] text-[#1F6B4F]">
                  CURRENT FORM
                </span>
                {isLoadingProfile ? (
                  <div className="h-3.5 w-20 rounded-full bg-[#ECE8DD] animate-pulse" />
                ) : (
                  <span className="text-[12px] text-[#8A8E88]">
                    {formRounds.length > 0 ? `Last ${formRounds.length} rounds` : "No rounds yet"}
                  </span>
                )}
              </div>

              {isLoadingProfile ? (
                <div className="grid grid-cols-5 gap-3 items-end h-[128px] pt-2" aria-label="Loading current form">
                  {[58, 72, 64, 84, 76].map((h, i) => (
                    <div key={i} className="flex flex-col items-center h-full justify-end">
                      <div className="h-3.5 w-6 rounded bg-[#ECE8DD] animate-pulse mb-2" />
                      <div className="w-full flex-1 flex items-end">
                        <div
                          className="w-full rounded-t-xl bg-[#ECE8DD] animate-pulse"
                          style={{ height: `${h}%` }}
                        />
                      </div>
                      <div className="h-3 w-9 rounded bg-[#ECE8DD] animate-pulse mt-2" />
                    </div>
                  ))}
                </div>
              ) : formRounds.length > 0 ? (
                <div className="grid grid-cols-5 gap-3 items-end h-[128px] pt-2">
                  {formRounds.map((r, idx) => {
                    const isBest = formBestGross !== null && r.gross === formBestGross;
                    const isLatest = idx === formRounds.length - 1;
                    const maxG = Math.max(...formRounds.map((x) => x.gross), 75);
                    const minG = Math.min(...formRounds.map((x) => x.gross), 65);
                    const span = Math.max(8, maxG - minG);
                    const heightPct = Math.round(42 + ((r.gross - minG) / span) * 52);
                    const barColor = isLatest
                      ? "bg-[#12412A]"
                      : isBest
                        ? "bg-[#C4F255]"
                        : "bg-[#D9D9D4]";
                    return (
                      <div key={r.id} className="flex flex-col items-center h-full justify-end">
                        <span className="text-[12.5px] font-bold text-[#12412A] tabular-nums mb-2">
                          {r.gross}
                        </span>
                        <div className="w-full flex-1 flex items-end">
                          <div
                            className={`w-full rounded-t-xl transition-all ${barColor}`}
                            style={{ height: `${heightPct}%` }}
                          />
                        </div>
                        <span className="text-[10.5px] text-[#8A8E88] mt-2 whitespace-nowrap">
                          {formatDayMonth(r.date).short}
                        </span>
                      </div>
                    );
                  })}
                </div>
              ) : (
                <div className="py-6 text-center text-[13px] text-[#8A8E88]">
                  Completed rounds will chart scoring form automatically.
                </div>
              )}
            </div>

            {/* C. 2×2 Stats Grid */}
            <div className="grid grid-cols-2 gap-3.5">
              <div className="rounded-[22px] bg-white border border-[#E8E4DC] p-5 shadow-[0_2px_10px_rgba(18,65,42,0.03)]">
                <div className="w-10 h-10 rounded-[12px] bg-[#C4F255] flex items-center justify-center text-[#12412A] mb-4">
                  <TrendingDown className="w-4.5 h-4.5" />
                </div>
                {isLoadingProfile ? (
                  <div className="h-[28px] w-14 rounded-lg bg-[#ECE8DD] animate-pulse" />
                ) : (
                  <div className="font-serif text-[28px] font-bold text-[#12412A] leading-none tabular-nums">
                    {scoringAvg ?? "—"}
                  </div>
                )}
                <p className="text-[12.5px] text-[#8A8E88] mt-2">Scoring average</p>
              </div>

              <div className="rounded-[22px] bg-white border border-[#E8E4DC] p-5 shadow-[0_2px_10px_rgba(18,65,42,0.03)]">
                <div className="w-10 h-10 rounded-[12px] bg-[#C4F255] flex items-center justify-center text-[#12412A] mb-4">
                  <Target className="w-4.5 h-4.5" />
                </div>
                {isLoadingProfile ? (
                  <div className="h-[28px] w-10 rounded-lg bg-[#ECE8DD] animate-pulse" />
                ) : (
                  <div className="font-serif text-[28px] font-bold text-[#12412A] leading-none tabular-nums">
                    {sub80Count}
                  </div>
                )}
                <p className="text-[12.5px] text-[#8A8E88] mt-2">Sub-80 rounds</p>
              </div>

              <div className="rounded-[22px] bg-white border border-[#E8E4DC] p-5 shadow-[0_2px_10px_rgba(18,65,42,0.03)]">
                <div className="w-10 h-10 rounded-[12px] bg-[#C4F255] flex items-center justify-center text-[#12412A] mb-4">
                  <Flag className="w-4.5 h-4.5" />
                </div>
                {isLoadingProfile ? (
                  <div className="h-[28px] w-12 rounded-lg bg-[#ECE8DD] animate-pulse" />
                ) : (
                  <div className="font-serif text-[28px] font-bold text-[#12412A] leading-none tabular-nums">
                    {avgPutts ?? "—"}
                  </div>
                )}
                <p className="text-[12.5px] text-[#8A8E88] mt-2">Putts per round</p>
              </div>

              <div className="rounded-[22px] bg-white border border-[#E8E4DC] p-5 shadow-[0_2px_10px_rgba(18,65,42,0.03)]">
                <div className="w-10 h-10 rounded-[12px] bg-[#C4F255] flex items-center justify-center text-[#12412A] mb-4">
                  <Zap className="w-4.5 h-4.5" />
                </div>
                {isLoadingProfile ? (
                  <div className="h-[28px] w-10 rounded-lg bg-[#ECE8DD] animate-pulse" />
                ) : (
                  <div className="font-serif text-[28px] font-bold text-[#12412A] leading-none tabular-nums">
                    {sub70Count}
                  </div>
                )}
                <p className="text-[12.5px] text-[#8A8E88] mt-2">Sub-70 rounds</p>
              </div>
            </div>

            {/* D. Course Records Card */}
            <div className="rounded-[22px] bg-white border border-[#E8E4DC] p-5 shadow-[0_2px_10px_rgba(18,65,42,0.03)]">
              <span className="text-[11px] font-bold uppercase tracking-[0.14em] text-[#1F6B4F] block mb-3.5">
                COURSE RECORDS
              </span>
              {isLoadingProfile ? (
                <div className="space-y-3.5">
                  {[0, 1].map((i) => (
                    <div key={i} className="flex items-center justify-between gap-3">
                      <div className="space-y-1.5 flex-1">
                        <div className="h-4 w-36 rounded bg-[#ECE8DD] animate-pulse" />
                        <div className="h-3 w-24 rounded bg-[#ECE8DD] animate-pulse" />
                      </div>
                      <div className="h-7 w-10 rounded bg-[#ECE8DD] animate-pulse" />
                    </div>
                  ))}
                </div>
              ) : courseRecords.length > 0 ? (
                <div className="divide-y divide-[#F0EDE6]">
                  {courseRecords.map((rec) => (
                    <div key={rec.id} className="py-3.5 first:pt-0 last:pb-0 flex items-center justify-between gap-3">
                      <div className="min-w-0">
                        <p className="text-[14.5px] font-semibold text-[#12412A] truncate">
                          {rec.clubName}
                        </p>
                        <p className="text-[12px] text-[#8A8E88] truncate mt-0.5">
                          {rec.title} · {formatDayMonth(rec.date).short}
                        </p>
                      </div>
                      <div className="text-right shrink-0">
                        <span className="font-serif text-[22px] font-bold text-[#12412A] leading-none block tabular-nums">
                          {rec.gross}
                        </span>
                        <span
                          className={`text-[11.5px] font-semibold tabular-nums ${
                            rec.toPar <= 0 ? "text-[#1F6B4F]" : "text-[#8A8E88]"
                          }`}
                        >
                          {formatToPar(rec.toPar)}
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-[13px] text-[#8A8E88] py-2">
                  No recorded course bests yet.
                </p>
              )}
            </div>

            {/* E. About Card */}
            <div className="rounded-[22px] bg-white border border-[#E8E4DC] p-5 shadow-[0_2px_10px_rgba(18,65,42,0.03)]">
              <span className="text-[11px] font-bold uppercase tracking-[0.14em] text-[#1F6B4F] block mb-3.5">
                ABOUT
              </span>
              <div className="divide-y divide-[#F0EDE6] text-[13.5px]">
                <div className="py-3.5 first:pt-0 flex items-center justify-between gap-3">
                  <span className="flex items-center gap-2.5 text-[#6E746F]">
                    <Home className="w-4 h-4 text-[#1F6B4F]" />
                    Home club
                  </span>
                  <span className="font-semibold text-[#12412A] truncate max-w-[55%] text-right">
                    {homeClub}
                  </span>
                </div>
                <div className="py-3.5 flex items-center justify-between gap-3">
                  <span className="flex items-center gap-2.5 text-[#6E746F]">
                    <MapPin className="w-4 h-4 text-[#1F6B4F]" />
                    Location
                  </span>
                  <span className="font-semibold text-[#12412A] truncate max-w-[55%] text-right">
                    {locationText}
                  </span>
                </div>
                <div className="py-3.5 flex items-center justify-between gap-3">
                  <span className="flex items-center gap-2.5 text-[#6E746F]">
                    <Flag className="w-4 h-4 text-[#1F6B4F]" />
                    Preferred tees
                  </span>
                  <span className="font-semibold text-[#12412A]">
                    {isSelf ? loadPlayerPreferences().preferredTees : "Yellow"}
                  </span>
                </div>
                <div className="py-3.5 last:pb-0 flex items-center justify-between gap-3">
                  <span className="flex items-center gap-2.5 text-[#6E746F]">
                    <ListFilter className="w-4 h-4 text-[#1F6B4F]" />
                    Favourite format
                  </span>
                  <span className="font-semibold text-[#12412A]">
                    {isSelf ? loadPlayerPreferences().favouriteFormat : "Stroke Play"}
                  </span>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* 5. TAB 2: ROUNDS (Grouped Multi-Round Tournaments + R1-R4 18-Hole Breakdown) */}
        {activeTab === "rounds" && (
          <div className="space-y-3.5">
            <p className="text-[12.5px] text-[#8A8E88] px-1">
              Tap a tournament or round to view every hole
            </p>
            {isLoadingProfile ? (
              <div className="space-y-3">
                {[0, 1, 2].map((i) => (
                  <div
                    key={i}
                    className="rounded-[22px] bg-white border border-[#E8E4DC] p-4 flex items-center gap-3.5"
                  >
                    <div className="w-12 h-12 rounded-[14px] bg-[#ECE8DD] animate-pulse shrink-0" />
                    <div className="flex-1 space-y-2">
                      <div className="h-4 w-40 rounded bg-[#ECE8DD] animate-pulse" />
                      <div className="h-3 w-28 rounded bg-[#ECE8DD] animate-pulse" />
                    </div>
                    <div className="h-7 w-10 rounded bg-[#ECE8DD] animate-pulse shrink-0" />
                  </div>
                ))}
              </div>
            ) : groupedRounds.length > 0 ? (
              groupedRounds.map((group) => {
                const dm = formatDayMonth(group.latestDate);
                const isExpanded = expandedRoundId === group.key;
                const activeIdx = Math.min(
                  selectedRoundIdxByGroup[group.key] ?? 0,
                  group.rounds.length - 1,
                );
                const activeRound = group.rounds[activeIdx] || group.rounds[0];
                const front9 = activeRound.holes?.filter((h) => h.hole <= 9) || [];
                const back9 = activeRound.holes?.filter((h) => h.hole > 9) || [];
                const frontPar = front9.reduce((s, h) => s + h.par, 0);
                const backPar = back9.reduce((s, h) => s + h.par, 0);
                const frontSum = front9.reduce((s, h) => s + h.strokes, 0);
                const backSum = back9.reduce((s, h) => s + h.strokes, 0);
                const isMultiRound = group.rounds.length > 1;

                return (
                  <div
                    key={group.key}
                    className="rounded-[22px] bg-white border border-[#E8E4DC] overflow-hidden shadow-[0_2px_10px_rgba(18,65,42,0.03)]"
                  >
                    <button
                      type="button"
                      onClick={() => setExpandedRoundId(isExpanded ? null : group.key)}
                      className="w-full p-4 flex items-center gap-3.5 text-left cursor-pointer"
                    >
                      <div className="w-12 h-12 rounded-[14px] bg-[#C4F255] flex flex-col items-center justify-center shrink-0">
                        <span className="text-[9.5px] font-bold uppercase tracking-wider text-[#12412A]/75 leading-none">
                          {dm.month}
                        </span>
                        <span className="font-serif text-[17px] font-bold text-[#12412A] leading-none mt-0.5">
                          {dm.day}
                        </span>
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className="text-[14.5px] font-bold text-[#12412A] truncate">
                          {group.title}
                        </p>
                        <p className="text-[12px] text-[#8A8E88] truncate mt-0.5">
                          {group.clubName}
                          {isMultiRound ? ` · ${group.rounds.length} Rounds` : ""}
                        </p>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <div className="text-right">
                          <span className="font-serif text-[22px] font-bold text-[#12412A] leading-none block tabular-nums">
                            {group.totalGross}
                          </span>
                          <span className="text-[9.5px] font-bold uppercase tracking-wider text-[#8A8E88] block mt-0.5">
                            {isMultiRound ? "TOTAL GROSS" : formatToPar(group.totalToPar)}
                          </span>
                        </div>
                        {isExpanded ? (
                          <ChevronUp className="w-4 h-4 text-[#8A8E88]" />
                        ) : (
                          <ChevronDown className="w-4 h-4 text-[#8A8E88]" />
                        )}
                      </div>
                    </button>

                    {isExpanded && (
                      <div className="px-4 pb-4 pt-3 border-t border-[#F0EDE6] space-y-3.5 bg-[#FAF8F3]/60">
                        {/* Dark Scorecard Header Summary */}
                        <div className="rounded-[18px] bg-[#0F3D2E] p-4 text-white">
                          <div className="flex items-center justify-between text-[11px] font-semibold text-[#C9F26B] mb-1">
                            <span className="truncate pr-2">
                              {group.title}
                              {isMultiRound ? ` · R${activeIdx + 1}` : ""}
                            </span>
                            <span className="shrink-0 text-white/75 uppercase tracking-wider">
                              PAR {activeRound.par}
                            </span>
                          </div>
                          <p className="font-serif text-[18px] font-bold text-white leading-tight mb-3.5 truncate">
                            {activeRound.clubName}
                          </p>
                          <div className="grid grid-cols-4 gap-2 text-center pt-2.5 border-t border-white/10">
                            <div>
                              <span className="text-[10px] text-white/60 block">Gross</span>
                              <span className="font-serif text-[20px] font-bold text-white tabular-nums">
                                {activeRound.gross}
                              </span>
                            </div>
                            <div>
                              <span className="text-[10px] text-white/60 block">Net</span>
                              <span className="font-serif text-[20px] font-bold text-[#C9F26B] tabular-nums">
                                {activeRound.net ?? "—"}
                              </span>
                            </div>
                            <div>
                              <span className="text-[10px] text-white/60 block">To Par</span>
                              <span className="font-serif text-[20px] font-bold text-white tabular-nums">
                                {formatToPar(activeRound.toPar)}
                              </span>
                            </div>
                            <div>
                              <span className="text-[10px] text-white/60 block">Diff</span>
                              <span className="font-serif text-[20px] font-bold text-white tabular-nums">
                                {typeof activeRound.differential === "number"
                                  ? activeRound.differential.toFixed(1)
                                  : "—"}
                              </span>
                            </div>
                          </div>
                        </div>

                        {/* R1 | R2 | R3 | R4 Round Switcher */}
                        {isMultiRound && (
                          <div className="p-1 rounded-2xl bg-[#ECE8DD] flex items-center gap-1">
                            {group.rounds.map((rd, rIdx) => {
                              const isSelected = rIdx === activeIdx;
                              return (
                                <button
                                  key={rd.id}
                                  type="button"
                                  onClick={() =>
                                    setSelectedRoundIdxByGroup((prev) => ({
                                      ...prev,
                                      [group.key]: rIdx,
                                    }))
                                  }
                                  className={`flex-1 py-2 rounded-xl text-[12px] font-bold transition-colors cursor-pointer ${
                                    isSelected
                                      ? "bg-[#0F3D2E] text-white shadow-xs"
                                      : "text-[#5C6660] hover:text-[#0F3D2E]"
                                  }`}
                                >
                                  R{rIdx + 1}
                                </button>
                              );
                            })}
                          </div>
                        )}

                        {/* 18-Hole OUT / IN Breakdown */}
                        <div className="flex items-center justify-between px-0.5">
                          <span className="text-[12px] font-bold text-[#12412A]">
                            18-Hole Breakdown
                          </span>
                          <span className="text-[11px] text-[#8A8E88]">
                            {activeRound.holes?.length || 0} Holes Recorded
                          </span>
                        </div>

                        {front9.length > 0 || back9.length > 0 ? (
                          <div className="space-y-2.5">
                            {front9.length > 0 && (
                              <div className="rounded-2xl bg-white border border-[#E8E4DC] overflow-hidden">
                                <div className="grid grid-cols-10 text-center text-[10px] font-bold text-[#6E746F] bg-[#F7F5EE] border-b border-[#E8E4DC]">
                                  {front9.map((h) => (
                                    <div key={`fh-${h.hole}`} className="py-1.5">
                                      {h.hole}
                                    </div>
                                  ))}
                                  <div className="py-1.5 bg-[#EFECE3] text-[#12412A]">OUT</div>
                                </div>
                                <div className="grid grid-cols-10 text-center text-[11px] text-[#8A8E88] border-b border-[#F0EDE6]">
                                  {front9.map((h) => (
                                    <div key={`fp-${h.hole}`} className="py-1.5 tabular-nums">
                                      {h.par}
                                    </div>
                                  ))}
                                  <div className="py-1.5 bg-[#F7F5EE] font-semibold text-[#12412A] tabular-nums">
                                    {frontPar}
                                  </div>
                                </div>
                                <div className="grid grid-cols-10 text-center items-center py-1.5">
                                  {front9.map((h) => (
                                    <div key={`fs-${h.hole}`} className="flex justify-center">
                                      <span
                                        className={`w-6 h-6 flex items-center justify-center text-[11.5px] font-bold tabular-nums ${getChipClass(
                                          h.strokes,
                                          h.par,
                                        )}`}
                                      >
                                        {h.strokes}
                                      </span>
                                    </div>
                                  ))}
                                  <div className="font-bold text-[12px] text-[#12412A] tabular-nums">
                                    {frontSum}
                                  </div>
                                </div>
                              </div>
                            )}

                            {back9.length > 0 && (
                              <div className="rounded-2xl bg-white border border-[#E8E4DC] overflow-hidden">
                                <div className="grid grid-cols-10 text-center text-[10px] font-bold text-[#6E746F] bg-[#F7F5EE] border-b border-[#E8E4DC]">
                                  {back9.map((h) => (
                                    <div key={`bh-${h.hole}`} className="py-1.5">
                                      {h.hole}
                                    </div>
                                  ))}
                                  <div className="py-1.5 bg-[#EFECE3] text-[#12412A]">IN</div>
                                </div>
                                <div className="grid grid-cols-10 text-center text-[11px] text-[#8A8E88] border-b border-[#F0EDE6]">
                                  {back9.map((h) => (
                                    <div key={`bp-${h.hole}`} className="py-1.5 tabular-nums">
                                      {h.par}
                                    </div>
                                  ))}
                                  <div className="py-1.5 bg-[#F7F5EE] font-semibold text-[#12412A] tabular-nums">
                                    {backPar}
                                  </div>
                                </div>
                                <div className="grid grid-cols-10 text-center items-center py-1.5">
                                  {back9.map((h) => (
                                    <div key={`bs-${h.hole}`} className="flex justify-center">
                                      <span
                                        className={`w-6 h-6 flex items-center justify-center text-[11.5px] font-bold tabular-nums ${getChipClass(
                                          h.strokes,
                                          h.par,
                                        )}`}
                                      >
                                        {h.strokes}
                                      </span>
                                    </div>
                                  ))}
                                  <div className="font-bold text-[12px] text-[#12412A] tabular-nums">
                                    {backSum}
                                  </div>
                                </div>
                              </div>
                            )}
                          </div>
                        ) : (
                          <p className="text-[12.5px] text-[#8A8E88] text-center py-2">
                            Gross {activeRound.gross} (Par {activeRound.par} · {formatToPar(activeRound.toPar)}) — hole-by-hole detail not recorded for this round.
                          </p>
                        )}
                      </div>
                    )}
                  </div>
                );
              })
            ) : (
              <div className="rounded-[22px] bg-white border border-[#E8E4DC] p-7 text-center">
                <div className="w-[76px] h-[76px] mx-auto rounded-[24px] bg-[#C4F255] border border-[#12412A]/10 flex items-center justify-center text-[#12412A] mb-3.5">
                  <Flag className="w-7 h-7" />
                </div>
                <p className="font-serif text-[18px] font-bold text-[#12412A]">No Rounds Recorded</p>
                <p className="text-[13px] text-[#8A8E88] mt-1">
                  Completed tournament and Play Golf rounds will appear here.
                </p>
              </div>
            )}
          </div>
        )}

        {/* 6. TAB 3: HONOURS (59 Real Data-Backed Golf Honours) */}
        {activeTab === "honours" && (
          <div className="space-y-3.5">
            {/* Unlocked Progress Summary Card */}
            <div className="rounded-[20px] bg-white border border-[#E8E4DC] px-4 py-3.5 shadow-[0_2px_10px_rgba(18,65,42,0.03)]">
              <div className="flex items-center justify-between gap-2 mb-2">
                <span className="text-[11px] font-bold uppercase tracking-[0.14em] text-[#1F6B4F]">
                  CAREER HONOURS
                </span>
                <span className="text-[12.5px] font-bold text-[#12412A] tabular-nums">
                  {unlockedHonoursCount} / {honours.length} Unlocked
                </span>
              </div>
              <div className="w-full h-2 rounded-full bg-[#ECE8DD] overflow-hidden">
                <div
                  className="h-full rounded-full bg-[#12412A] transition-all duration-300"
                  style={{
                    width: `${Math.max(4, Math.round((unlockedHonoursCount / Math.max(1, honours.length)) * 100))}%`,
                  }}
                />
              </div>
            </div>

            {/* Horizontal Category Filter Pills */}
            <div className="flex items-center gap-1.5 overflow-x-auto scrollbar-hide pb-0.5">
              {HONOUR_CATEGORIES.map((cat) => {
                const active = honourCategory === cat.id;
                return (
                  <button
                    key={cat.id}
                    type="button"
                    onClick={() => setHonourCategory(cat.id)}
                    className={`px-3.5 py-1.5 rounded-full text-[12px] font-semibold whitespace-nowrap shrink-0 transition-all cursor-pointer ${
                      active
                        ? "bg-[#12412A] text-white shadow-xs"
                        : "bg-white text-[#6E746F] border border-[#E8E4DC] hover:text-[#12412A]"
                    }`}
                  >
                    {cat.label}
                  </button>
                );
              })}
            </div>

            {/* 2-Column Honours Grid with Seamless Auto-Reveal */}
            <div className="grid grid-cols-2 gap-3.5">
              {filteredHonours.slice(0, honoursAutoReveal.visibleCount).map((t) => {
                const IconComp = t.icon;
                return (
                  <div
                    key={t.id}
                    className={`rounded-[22px] bg-white border border-[#E8E4DC] p-5 shadow-[0_2px_10px_rgba(18,65,42,0.03)] ${
                      t.unlocked ? "" : "opacity-60"
                    }`}
                  >
                    <div
                      className={`w-11 h-11 rounded-[14px] flex items-center justify-center mb-4 ${
                        t.unlocked
                          ? "bg-[#C4F255] text-[#12412A]"
                          : "bg-[#E8E6DF] text-[#8A8E88]"
                      }`}
                    >
                      <IconComp className="w-5 h-5" />
                    </div>
                    <p className="text-[14.5px] font-bold text-[#12412A] leading-snug">{t.title}</p>
                    <p className="text-[12px] text-[#8A8E88] mt-1.5 leading-snug">{t.subtitle}</p>
                  </div>
                );
              })}
            </div>
            {honoursAutoReveal.hasMore && (
              <div ref={honoursAutoReveal.sentinelRef} className="h-2 w-full" aria-hidden="true" />
            )}
          </div>
        )}
      </div>

      {/* 7. Sticky Bottom Action Bar */}
      <footer className="px-5 py-3.5 bg-[#F4F1EA]/95 backdrop-blur-md border-t border-[#E5E1D6] flex items-center gap-3 shrink-0">
        {isSelf ? (
          <>
            <button
              type="button"
              onClick={handleShareProfile}
              className="h-12 px-5 rounded-full bg-white border border-[#E8E4DC] text-[#12412A] text-[13.5px] font-semibold flex items-center justify-center gap-2 cursor-pointer active:scale-[0.98] transition-transform shrink-0 shadow-2xs"
            >
              <Share2 className="w-4 h-4 text-[#1F6B4F]" />
              <span>Share</span>
            </button>
            <button
              type="button"
              onClick={() => switchScreen("handicap-tracker")}
              className="flex-1 h-12 rounded-full bg-[#12412A] text-white text-[13.5px] font-semibold flex items-center justify-center gap-2 cursor-pointer active:scale-[0.98] transition-transform shadow-sm"
            >
              <TrendingDown className="w-4 h-4 text-[#C4F255]" />
              <span>View Handicap Index</span>
            </button>
          </>
        ) : (
          <>
            <button
              type="button"
              onClick={handleMessage}
              className="h-12 px-5 rounded-full bg-white border border-[#E8E4DC] text-[#12412A] text-[13.5px] font-semibold flex items-center justify-center gap-2 cursor-pointer active:scale-[0.98] transition-transform shrink-0 shadow-2xs"
            >
              <MessageCircle className="w-4 h-4 text-[#1F6B4F]" />
              <span>Message</span>
            </button>
            <button
              type="button"
              onClick={handleAddFriend}
              disabled={isAlreadyFriend || hasPendingRequest || sendingRequest}
              className="flex-1 h-12 rounded-full bg-[#12412A] text-white text-[13.5px] font-semibold flex items-center justify-center gap-2 cursor-pointer active:scale-[0.98] transition-transform shadow-sm disabled:opacity-75"
            >
              {isAlreadyFriend ? (
                <>
                  <UserCheck className="w-4 h-4 text-[#C4F255]" />
                  <span>Friends</span>
                </>
              ) : hasPendingRequest ? (
                <>
                  <CheckCircle2 className="w-4 h-4 text-[#C4F255]" />
                  <span>Request Sent</span>
                </>
              ) : (
                <>
                  <UserPlus className="w-4 h-4 text-[#C4F255]" />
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
          className="absolute inset-0 z-50 bg-[#0f3d2e]/55 backdrop-blur-[2px] flex flex-col justify-end"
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
