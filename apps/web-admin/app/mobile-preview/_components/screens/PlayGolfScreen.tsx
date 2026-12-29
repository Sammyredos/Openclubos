"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowLeft,
  ArrowRight,
  Award,
  Ban,
  Calendar,
  Check,
  ChevronLeft,
  ChevronRight,
  Clock,
  Copy,
  Flag,
  Info,
  KeyRound,
  Lock,
  Minus,
  MoreHorizontal,
  Pencil,
  Plus,
  RefreshCw,
  RotateCcw,
  Search,
  Share2,
  ShieldAlert,
  Trash2,
  Trophy,
  Users,
  X,
} from "lucide-react";
import {
  ClipboardDocumentListIcon as SolidScorecardIcon,
  TrophyIcon as SolidTrophyIcon,
} from "@heroicons/react/24/solid";
import QRCode from "qrcode";
import { SmartImage, resolveMediaUrl } from "@/components/ui/smart-image";
import { loadPlayerPreferences } from "./ProfileHubScreen";
import {
  playGolfApi,
  getCachedPlayGolfSessions,
  fetchMyPlayGolfSessionsShared,
  subscribePlayGolfSessions,
  getCachedMiniDetail,
  setCachedMiniDetail,
  getCachedCasualDetail,
  setCachedCasualDetail,
  upsertCachedMiniTournament,
  removeCachedMiniTournament,
  upsertCachedCasualRound,
  removeCachedCasualRound,
  queuePlayGolfOfflineScore,
  flushPlayGolfOfflineScores,
  type CasualRoundDetail,
  type HoleScoreEntry,
  type MiniTournamentDetail,
  type MiniTournamentFormat,
  type MiniTournamentStanding,
  type MiniTournamentLookup,
  type PlayGolfCourseItem,
  type PlayGolfHolesMode,
} from "@/lib/api/play-golf";
import { getTwoInitials, copyTextToClipboard, nativeShare } from "../../_lib/helpers";
import { MiniPlayerScorecardModal } from "../MiniPlayerScorecardModal";
import { subscribeAdminEvents } from "@/lib/utils";

type PlayGolfView =
  | "mode-picker"
  | "loading-session"
  | "select-course"
  | "round-setup"
  | "create-mini"
  | "lobby"
  | "join-code"
  | "scorecard"
  | "leaderboard";

const NORMAL_GAME_PHOTO = "/images/tournaments/ikoyi_sunrise_fairway.jpg";
const MINI_TOURNAMENT_PHOTO = "/images/tournaments/lagos_championship_golf.jpg";
const FALLBACK_COURSE_PHOTOS = [
  "/images/tournaments/course_banner_01.jpg",
  "/images/tournaments/course_banner_02.jpg",
  "/images/tournaments/course_banner_03.jpg",
  "/images/tournaments/course_banner_04.jpg",
  "/images/tournaments/course_banner_05.jpg",
];

function getCourseBannerPhoto(_course?: PlayGolfCourseItem | null, idx = 0): string {
  // Course.coverImage stores the golf club crest/logo; always use scenic African course photography for full-bleed photo banners
  return FALLBACK_COURSE_PHOTOS[idx % FALLBACK_COURSE_PHOTOS.length];
}

function holesModeLabel(mode: PlayGolfHolesMode): string {
  if (mode === "FRONT_9") return "Front 9 Holes";
  if (mode === "BACK_9") return "Back 9 Holes";
  return "Full 18 Holes";
}

function formatToPar(diff: number): string {
  if (diff === 0) return "E";
  return diff > 0 ? `+${diff}` : `${diff}`;
}

function getScoreBadge(strokes: number, par: number): { label: string; cls: string } {
  const diff = strokes - par;
  if (strokes === 1) return { label: "HOLE IN ONE", cls: "bg-[#c9f26b] text-[#0f3d2e]" };
  if (diff <= -2) return { label: "EAGLE", cls: "bg-[#c9f26b] text-[#0f3d2e]" };
  if (diff === -1) return { label: "BIRDIE", cls: "bg-[#009A60] text-white" };
  if (diff === 0) return { label: "PAR", cls: "bg-[#0f3d2e] text-white" };
  if (diff === 1) return { label: "BOGEY", cls: "bg-amber-100 text-amber-900" };
  return { label: diff === 2 ? "DOUBLE BOGEY" : `+${diff}`, cls: "bg-rose-100 text-rose-700" };
}

let cachedPlayGolfCourses: PlayGolfCourseItem[] | null = null;
let cachedPlayGolfCoursesAt = 0;

function formatJoinCodeInput(raw: string): string {
  const cleaned = String(raw || "")
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, "");
  if (!cleaned) return "";
  if (cleaned === "O") return "O";
  if (cleaned === "OC") return "OC-";
  const body = cleaned.startsWith("OC") ? cleaned.slice(2, 8) : cleaned.slice(0, 6);
  return `OC-${body}`;
}

const MINI_TEE_TIME_SLOTS: { value: string; label: string }[] = [
  { value: "06:30", label: "6:30 AM" },
  { value: "07:00", label: "7:00 AM" },
  { value: "07:30", label: "7:30 AM" },
  { value: "08:00", label: "8:00 AM" },
  { value: "08:30", label: "8:30 AM" },
  { value: "09:00", label: "9:00 AM" },
  { value: "09:30", label: "9:30 AM" },
  { value: "10:00", label: "10:00 AM" },
  { value: "10:30", label: "10:30 AM" },
  { value: "11:00", label: "11:00 AM" },
  { value: "11:30", label: "11:30 AM" },
  { value: "12:00", label: "12:00 PM" },
  { value: "12:30", label: "12:30 PM" },
  { value: "13:00", label: "1:00 PM" },
  { value: "13:30", label: "1:30 PM" },
  { value: "14:00", label: "2:00 PM" },
  { value: "14:30", label: "2:30 PM" },
  { value: "15:00", label: "3:00 PM" },
  { value: "15:30", label: "3:30 PM" },
  { value: "16:00", label: "4:00 PM" },
  { value: "16:30", label: "4:30 PM" },
];

function formatScheduledLabel(iso?: string | null): string | null {
  if (!iso) return null;
  const d = new Date(iso);
  if (isNaN(d.getTime())) return null;
  const datePart = d.toLocaleDateString("en-US", {
    weekday: "short",
    month: "short",
    day: "numeric",
  });
  const timePart = d.toLocaleTimeString("en-US", {
    hour: "numeric",
    minute: "2-digit",
    hour12: true,
  });
  return `${datePart} · ${timePart}`;
}

const copyTextReliably = copyTextToClipboard;

export function PlayGolfScreen({ ctx }: { ctx: any }) {
  const {
    authenticatedPlayer,
    switchScreen,
    goBack,
    showToast,
    getInMemoryMobileToken,
    renderBottomNav,
    liveTournaments = [],
    registeredTournamentIds = [],
    myRegistrationsMap = {},
    setSelectedTournamentIndex,
    pendingPlayGolfTarget = null,
    setPendingPlayGolfTarget,
  } = ctx;

  const token = typeof getInMemoryMobileToken === "function" ? getInMemoryMobileToken() : null;

  // Synchronous zero-flash initialization when deep-linking from My Rounds
  const initialMiniDetail =
    pendingPlayGolfTarget?.kind === "mini" && pendingPlayGolfTarget?.id
      ? getCachedMiniDetail(pendingPlayGolfTarget.id)
      : null;
  const initialCasualDetail =
    pendingPlayGolfTarget?.kind === "casual" && pendingPlayGolfTarget?.id
      ? getCachedCasualDetail(pendingPlayGolfTarget.id)
      : null;

  // Navigation state
  const [view, setView] = useState<PlayGolfView>(() => {
    if (pendingPlayGolfTarget?.kind === "mini" && pendingPlayGolfTarget?.id) {
      if (initialMiniDetail) {
        return initialMiniDetail.status === "IN_PROGRESS" && !pendingPlayGolfTarget.preferLobby
          ? "scorecard"
          : "lobby";
      }
      return "loading-session";
    }
    if (pendingPlayGolfTarget?.kind === "casual" && pendingPlayGolfTarget?.id) {
      return initialCasualDetail ? "scorecard" : "loading-session";
    }
    return "mode-picker";
  });
  const [activeCardIdx, setActiveCardIdx] = useState<0 | 1>(0);
  const carouselRef = useRef<HTMLDivElement | null>(null);

  // Courses state
  const [courses, setCourses] = useState<PlayGolfCourseItem[]>(() => cachedPlayGolfCourses || []);
  const [loadingCourses, setLoadingCourses] = useState<boolean>(() => !cachedPlayGolfCourses);
  const [courseSearch, setCourseSearch] = useState("");
  const [coursePickerFor, setCoursePickerFor] = useState<"normal" | "mini">("normal");

  // Normal Game setup & active round (hydrated from user's Playing Preferences)
  const savedPlayerPrefs = typeof window !== "undefined" ? loadPlayerPreferences() : null;
  const preferredDefaultHoles: PlayGolfHolesMode =
    savedPlayerPrefs?.defaultHolesMode || "FULL_18";
  const preferredDefaultFormat: MiniTournamentFormat =
    savedPlayerPrefs?.favouriteFormat === "Stableford" ? "STABLEFORD" : "STROKE_PLAY";

  const [selectedCourse, setSelectedCourse] = useState<PlayGolfCourseItem | null>(null);
  const [holesMode, setHolesMode] = useState<PlayGolfHolesMode | null>(preferredDefaultHoles);
  const [startingRound, setStartingRound] = useState(false);

  // Re-sync default holes & scoring format whenever returning to Play Golf mode picker
  useEffect(() => {
    if (view !== "mode-picker") return;
    const latest = loadPlayerPreferences();
    const latestHoles: PlayGolfHolesMode = latest?.defaultHolesMode || "FULL_18";
    const latestFormat: MiniTournamentFormat =
      latest?.favouriteFormat === "Stableford" ? "STABLEFORD" : "STROKE_PLAY";
    setHolesMode(latestHoles);
    setMiniHolesMode(latestHoles);
    setMiniFormat(latestFormat);
  }, [view]);
  const [activeCasualRound, setActiveCasualRound] = useState<CasualRoundDetail | null>(
    () => initialCasualDetail,
  );

  // Mini Tournament create, edit, join & active state
  const [miniName, setMiniName] = useState("");
  const [miniCourse, setMiniCourse] = useState<PlayGolfCourseItem | null>(null);
  const [miniHolesMode, setMiniHolesMode] = useState<PlayGolfHolesMode>(preferredDefaultHoles);
  const [miniFormat, setMiniFormat] = useState<MiniTournamentFormat>(preferredDefaultFormat);
  const [miniMaxPlayers, setMiniMaxPlayers] = useState<number>(8);
  const [miniScheduleMode, setMiniScheduleMode] = useState<"now" | "later">("now");
  const [miniScheduleDate, setMiniScheduleDate] = useState("");
  const [miniScheduleTime, setMiniScheduleTime] = useState("08:00");
  const [miniCalMonth, setMiniCalMonth] = useState<Date>(() => {
    const now = new Date();
    return new Date(now.getFullYear(), now.getMonth(), 1);
  });
  const [editingMiniId, setEditingMiniId] = useState<string | null>(null);
  const [creatingMini, setCreatingMini] = useState(false);
  const [activeMini, setActiveMini] = useState<MiniTournamentDetail | null>(
    () => initialMiniDetail,
  );
  const [refreshingLobby, setRefreshingLobby] = useState(false);
  const [cancelTargetMini, setCancelTargetMini] = useState<any | null>(null);
  const [cancellingMini, setCancellingMini] = useState(false);
  const [officiateTarget, setOfficiateTarget] = useState<MiniTournamentStanding | null>(null);
  const [selectedLeaderboardPlayer, setSelectedLeaderboardPlayer] =
    useState<MiniTournamentStanding | null>(null);
  const [officiateReason, setOfficiateReason] = useState("");
  const [officiating, setOfficiating] = useState(false);
  const [showStartMiniConfirm, setShowStartMiniConfirm] = useState(false);
  const [showRemoveRegConfirm, setShowRemoveRegConfirm] = useState(false);
  const [removingReg, setRemovingReg] = useState(false);
  const [blockedByActiveMini, setBlockedByActiveMini] = useState<any | null>(null);
  const [blockedByActiveRound, setBlockedByActiveRound] = useState<any | null>(null);
  const [showHostLimitSheet, setShowHostLimitSheet] = useState(false);
  const [forfeitPrompt, setForfeitPrompt] = useState<{
    action: "join" | "start";
    targetName: string;
    joinCode?: string;
    miniId?: string;
  } | null>(null);

  // Join by code state
  const [joinCodeInput, setJoinCodeInput] = useState("");
  const [lookupResult, setLookupResult] = useState<MiniTournamentLookup | null>(null);
  const [lookupError, setLookupError] = useState<string | null>(null);
  const [lookingUp, setLookingUp] = useState(false);
  const [joiningMini, setJoiningMini] = useState(false);

  // Scorecard state (shared cleanly between Normal Game & Mini Tournament)
  const [scorecardMode, setScorecardMode] = useState<"casual" | "mini">(() =>
    pendingPlayGolfTarget?.kind === "mini" ? "mini" : "casual",
  );
  const [activeHoleIdx, setActiveHoleIdx] = useState(() => {
    if (initialMiniDetail && initialMiniDetail.status === "IN_PROGRESS" && !pendingPlayGolfTarget?.preferLobby) {
      const savedMap = initialMiniDetail.myEntry?.holeScores || {};
      const holes = initialMiniDetail.course?.holes || [];
      const idx = holes.findIndex((h) => !savedMap[String(h.holeNumber)]);
      return idx >= 0 ? idx : Math.max(0, holes.length - 1);
    }
    if (initialCasualDetail) {
      const savedMap = (initialCasualDetail.holeScores as Record<string, HoleScoreEntry>) || {};
      const holes = initialCasualDetail.course?.holes || [];
      const idx = holes.findIndex((h) => !savedMap[String(h.holeNumber)]);
      return idx >= 0 ? idx : Math.max(0, holes.length - 1);
    }
    return 0;
  });
  const [holeScoresMap, setHoleScoresMap] = useState<Record<string, HoleScoreEntry>>(() => {
    if (initialMiniDetail && initialMiniDetail.status === "IN_PROGRESS" && !pendingPlayGolfTarget?.preferLobby) {
      return initialMiniDetail.myEntry?.holeScores || {};
    }
    if (initialCasualDetail) {
      return (initialCasualDetail.holeScores as Record<string, HoleScoreEntry>) || {};
    }
    return {};
  });
  const [savingHole, setSavingHole] = useState(false);
  const [finishingRound, setFinishingRound] = useState(false);
  const [showOwnScorecardModal, setShowOwnScorecardModal] = useState(false);

  // Inform root shell whether Play Golf is actively on the live scorecard view (for context-aware offline handling)
  useEffect(() => {
    ctx?.setIsPlayGolfScorecardOpen?.(view === "scorecard");
    return () => {
      ctx?.setIsPlayGolfScorecardOpen?.(false);
    };
  }, [view, ctx]);

  // Saved in-progress sessions recovery (hydrated immediately from shared SWR cache)
  const [inProgressRounds, setInProgressRounds] = useState<any[]>(() => {
    const cached = getCachedPlayGolfSessions();
    if (!cached) return [];
    return cached.rounds.filter(
      (r: any) => String(r?.status || "").toUpperCase() === "IN_PROGRESS",
    );
  });
  const [activeMinis, setActiveMinis] = useState<any[]>(() => {
    const cached = getCachedPlayGolfSessions();
    if (!cached) return [];
    return cached.minis.filter((m: any) => {
      const st = String(m?.status || "").toUpperCase();
      return st === "WAITING" || st === "LOBBY" || st === "IN_PROGRESS";
    });
  });
  const [enteredFromExternalScreen, setEnteredFromExternalScreen] = useState(
    () => Boolean(pendingPlayGolfTarget),
  );
  const [resumingSessionId, setResumingSessionId] = useState<string | null>(null);
  const [abandonTargetRound, setAbandonTargetRound] = useState<any | null>(null);
  const [abandoningRound, setAbandoningRound] = useState(false);

  // Share Invite bottom sheet state (Mini Tournament Lobby)
  const [showShareInviteSheet, setShowShareInviteSheet] = useState(false);
  const [shareInviteQrUrl, setShareInviteQrUrl] = useState<string>("");

  // Official live registered tournament shortcut (strictly for Official Club Tournaments, never Mini Tours):
  // - Hidden when NR / DQ / Completed / Before tee time
  // - Shows "Start Round →" when 0 holes scored within the 1-hour start window
  // - Shows "Resume Round · Hole X →" when 1..17 holes scored
  const activeOfficialShortcut = useMemo(() => {
    const regSet = new Set(Array.isArray(registeredTournamentIds) ? registeredTournamentIds : []);
    for (const t of liveTournaments) {
      if (!t?.id || !regSet.has(t.id)) continue;
      const rawSt = String(t.rawStatus || "").toUpperCase();
      const isLive = t.status === "LIVE" || rawSt === "ONGOING" || rawSt === "IN_PROGRESS";
      if (!isLive) continue;

      const regInfo = myRegistrationsMap?.[t.id];
      const regStatus = String(regInfo?.status || "").toUpperCase();
      if (regStatus === "NO_RETURN" || regStatus === "DISQUALIFIED" || regStatus === "REJECTED") {
        continue;
      }

      const rs = regInfo?.officialRoundState;
      if (rs) {
        if (
          rs.phase === "NR" ||
          rs.phase === "DQ" ||
          rs.phase === "COMPLETED" ||
          rs.phase === "BEFORE_TEE_TIME"
        ) {
          continue;
        }
        return {
          tournament: t,
          isResume: rs.phase === "IN_PROGRESS" && rs.holesCompleted > 0,
          ctaLabel:
            rs.phase === "IN_PROGRESS" && rs.holesCompleted > 0
              ? `Resume · Hole ${rs.nextHole} →`
              : "Start Round →",
        };
      }

      // Fallback before /registrations/my settles: show Start Round (never false Resume)
      return {
        tournament: t,
        isResume: false,
        ctaLabel: "Start Round →",
      };
    }
    return null;
  }, [liveTournaments, registeredTournamentIds, myRegistrationsMap]);
  const activeOfficialTournament = activeOfficialShortcut?.tournament || null;

  const loadCourses = useCallback(async (force = false) => {
    if (!force && cachedPlayGolfCourses && Date.now() - cachedPlayGolfCoursesAt < 120_000) {
      setCourses(cachedPlayGolfCourses);
      setLoadingCourses(false);
      return;
    }
    if (!cachedPlayGolfCourses) setLoadingCourses(true);
    try {
      const list = await playGolfApi.listCourses();
      cachedPlayGolfCourses = Array.isArray(list) ? list : [];
      cachedPlayGolfCoursesAt = Date.now();
      setCourses(cachedPlayGolfCourses);
    } catch {
      // keep existing
    } finally {
      setLoadingCourses(false);
    }
  }, []);

  useEffect(() => {
    void loadCourses(false);
    const unsubscribe = subscribeAdminEvents((ev) => {
      if (ev?.type === "courses:updated") {
        cachedPlayGolfCourses = null;
        cachedPlayGolfCoursesAt = 0;
        void loadCourses(true);
      }
    });
    return () => unsubscribe();
  }, [loadCourses]);

  // Recover any IN_PROGRESS Normal Rounds & active (WAITING / IN_PROGRESS) Mini Tournaments from shared SWR cache
  const loadActiveSessions = useCallback(async (force = false) => {
    const isSignedIn = Boolean(token || authenticatedPlayer?.id);
    if (!isSignedIn) {
      setInProgressRounds([]);
      setActiveMinis([]);
      return;
    }
    try {
      const { rounds: roundsRes, minis: minisRes } = await fetchMyPlayGolfSessionsShared(token, {
        force,
        allowCookieAuth: Boolean(authenticatedPlayer?.id),
      });
      const openRounds = (Array.isArray(roundsRes) ? roundsRes : []).filter(
        (r: any) => String(r?.status || "").toUpperCase() === "IN_PROGRESS",
      );
      const openMinis = (Array.isArray(minisRes) ? minisRes : []).filter((m: any) => {
        const st = String(m?.status || "").toUpperCase();
        return st === "WAITING" || st === "LOBBY" || st === "IN_PROGRESS";
      });
      setInProgressRounds(openRounds);
      setActiveMinis(openMinis);
    } catch {
      // keep existing
    }
  }, [token, authenticatedPlayer?.id]);

  // Split active sessions: ANY started IN_PROGRESS game (even 0 holes scored yet) appears as ONGOING on Play Golf;
  // WAITING / LOBBY scheduled tours live cleanly in My Rounds → Upcoming via "View my Tours →"
  const ongoingScoredRound = useMemo(
    () =>
      inProgressRounds.find(
        (r: any) => String(r?.status || "").toUpperCase() === "IN_PROGRESS",
      ) || null,
    [inProgressRounds],
  );

  const ongoingScoredMini = useMemo(
    () =>
      activeMinis.find((m: any) => {
        if (String(m?.status || "").toUpperCase() !== "IN_PROGRESS") return false;
        const totalHoles = m?.holesMode === "FULL_18" ? 18 : 9;
        return Number(m?.myHolesCompleted || 0) < totalHoles;
      }) || null,
    [activeMinis],
  );

  const upcomingOrUnstartedMinis = useMemo(
    () =>
      activeMinis.filter((m: any) => {
        const st = String(m?.status || "").toUpperCase();
        return st === "WAITING" || st === "LOBBY";
      }),
    [activeMinis],
  );

  const hostedActiveMinis = useMemo(
    () =>
      activeMinis.filter((m: any) => {
        const st = String(m?.status || "").toUpperCase();
        return Boolean(m?.isHost) && (st === "WAITING" || st === "LOBBY" || st === "IN_PROGRESS");
      }),
    [activeMinis],
  );

  const hasAnyOngoingGame = Boolean(ongoingScoredMini || ongoingScoredRound);
  const currentOngoingLabel = ongoingScoredMini
    ? `"${ongoingScoredMini.name}" (${ongoingScoredMini.joinCode})`
    : ongoingScoredRound
      ? `your Normal Round at ${ongoingScoredRound.course?.name || "the course"}`
      : "your current game";

  useEffect(() => {
    const unsubscribe = subscribePlayGolfSessions((snapshot) => {
      setInProgressRounds(
        snapshot.rounds.filter(
          (r: any) => String(r?.status || "").toUpperCase() === "IN_PROGRESS",
        ),
      );
      setActiveMinis(
        snapshot.minis.filter((m: any) => {
          const st = String(m?.status || "").toUpperCase();
          return st === "WAITING" || st === "LOBBY" || st === "IN_PROGRESS";
        }),
      );
    });
    return () => unsubscribe();
  }, []);

  useEffect(() => {
    if (view === "mode-picker") {
      void loadActiveSessions();
    }
  }, [view, loadActiveSessions]);

  // Direct deep-link from My Rounds → jump straight to Tour Lobby or Live Scorecard without flashing mode-picker
  useEffect(() => {
    if (!pendingPlayGolfTarget) return;
    const target = pendingPlayGolfTarget;
    if (typeof setPendingPlayGolfTarget === "function") {
      setPendingPlayGolfTarget(null);
    }
    setEnteredFromExternalScreen(true);
    if (target.kind === "mini" && target.id) {
      void handleResumeMiniTournament(target.id, target.preferLobby, true);
    } else if (target.kind === "casual" && target.id) {
      void handleResumeCasualRound(target.id, true);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pendingPlayGolfTarget]);

  // Generate QR code whenever Share Invite sheet opens for an active Mini Tournament
  useEffect(() => {
    if (!showShareInviteSheet || !activeMini) {
      setShareInviteQrUrl("");
      return;
    }
    let cancelled = false;
    const shareUrl =
      typeof window !== "undefined"
        ? `${window.location.origin}/mobile-preview?screen=play-golf&joinCode=${encodeURIComponent(activeMini.joinCode)}`
        : activeMini.joinCode;
    QRCode.toDataURL(shareUrl, {
      width: 220,
      margin: 1,
      color: { dark: "#0f3d2e", light: "#ffffff" },
    })
      .then((url) => {
        if (!cancelled) setShareInviteQrUrl(url);
      })
      .catch(() => {
        if (!cancelled) setShareInviteQrUrl("");
      });
    return () => {
      cancelled = true;
    };
  }, [showShareInviteSheet, activeMini]);

  const handleResumeCasualRound = async (roundId: string, silent = false) => {
    if (!requireSignedIn()) return;
    const cached = getCachedCasualDetail(roundId);
    if (cached) {
      const savedMap = (cached.holeScores as Record<string, HoleScoreEntry>) || {};
      const holes = cached.course?.holes || [];
      const firstUnscoredIdx = holes.findIndex((h) => !savedMap[String(h.holeNumber)]);
      setActiveCasualRound(cached);
      setScorecardMode("casual");
      setHoleScoresMap(savedMap);
      setActiveHoleIdx(firstUnscoredIdx >= 0 ? firstUnscoredIdx : Math.max(0, holes.length - 1));
      setView("scorecard");
    } else {
      setView("loading-session");
    }
    setResumingSessionId(roundId);
    try {
      const round = await playGolfApi.getCasualRound(roundId, token);
      setCachedCasualDetail(round);
      upsertCachedCasualRound(round);
      const savedMap = (round.holeScores as Record<string, HoleScoreEntry>) || {};
      const holes = round.course?.holes || [];
      const firstUnscoredIdx = holes.findIndex((h) => !savedMap[String(h.holeNumber)]);
      setActiveCasualRound(round);
      setScorecardMode("casual");
      setHoleScoresMap(savedMap);
      setActiveHoleIdx(firstUnscoredIdx >= 0 ? firstUnscoredIdx : Math.max(0, holes.length - 1));
      setView("scorecard");
      if (!silent && !cached) {
        showToast?.(`Resumed round at ${round.course?.name || "course"}`, "success", "RESUMED");
      }
    } catch (e: any) {
      if (!cached) {
        setView("mode-picker");
        showToast?.(e?.message || "Could not resume round", "error", "ERROR");
      }
    } finally {
      setResumingSessionId(null);
    }
  };

  const handleResumeMiniTournament = async (
    miniId: string,
    preferLobby = false,
    silent = false,
  ) => {
    if (!requireSignedIn()) return;
    const cached = getCachedMiniDetail(miniId);
    const summaryFallback =
      !cached
        ? activeMinis.find((m: any) => m?.id === miniId) ||
        getCachedPlayGolfSessions()?.minis?.find((m: any) => m?.id === miniId) ||
        null
        : null;

    if (cached) {
      setActiveMini(cached);
      if (cached.status === "IN_PROGRESS" && !preferLobby) {
        const savedMap = cached.myEntry?.holeScores || {};
        const holes = cached.course?.holes || [];
        const firstUnscoredIdx = holes.findIndex((h) => !savedMap[String(h.holeNumber)]);
        setScorecardMode("mini");
        setHoleScoresMap(savedMap);
        if (holes.length > 0 && firstUnscoredIdx === -1) {
          setView("leaderboard");
        } else {
          setActiveHoleIdx(firstUnscoredIdx >= 0 ? firstUnscoredIdx : Math.max(0, holes.length - 1));
          setView("scorecard");
        }
      } else if (cached.status === "COMPLETED") {
        setView("leaderboard");
      } else {
        setView("lobby");
      }
    } else if (summaryFallback && (preferLobby || summaryFallback.status !== "IN_PROGRESS")) {
      // Zero-wait optimistic lobby hydration from already-loaded session summary
      setActiveMini({
        ...summaryFallback,
        standings: summaryFallback.standings || [],
        participantsCount: summaryFallback.participantsCount ?? 1,
      });
      setView("lobby");
    } else if (silent) {
      setView("loading-session");
    }
    setResumingSessionId(miniId);
    try {
      const mini = await playGolfApi.getMiniTournament(miniId, token);
      setCachedMiniDetail(mini);
      upsertCachedMiniTournament(mini);
      setActiveMini(mini);
      if (mini.status === "IN_PROGRESS" && !preferLobby) {
        const savedMap = mini.myEntry?.holeScores || {};
        const holes = mini.course?.holes || [];
        const firstUnscoredIdx = holes.findIndex((h) => !savedMap[String(h.holeNumber)]);
        setScorecardMode("mini");
        setHoleScoresMap(savedMap);
        if (holes.length > 0 && firstUnscoredIdx === -1) {
          setView("leaderboard");
        } else {
          setActiveHoleIdx(firstUnscoredIdx >= 0 ? firstUnscoredIdx : Math.max(0, holes.length - 1));
          setView("scorecard");
        }
      } else if (mini.status === "COMPLETED") {
        setView("leaderboard");
      } else {
        setView("lobby");
      }
    } catch (e: any) {
      if (!cached) {
        setView("mode-picker");
        showToast?.(e?.message || "Could not open Group Game", "error", "ERROR");
      }
    } finally {
      setResumingSessionId(null);
    }
  };

  const handleConfirmCancelOrLeaveMini = async () => {
    if (!cancelTargetMini) return;
    setCancellingMini(true);
    try {
      const res = await playGolfApi.cancelOrLeaveMiniTournament(cancelTargetMini.id, token);
      removeCachedMiniTournament(cancelTargetMini.id);
      if (activeMini?.id === cancelTargetMini.id) {
        setActiveMini(null);
        setView("mode-picker");
      }
      setCancelTargetMini(null);
      if (res.action === "cancelled") {
        showToast?.("Group Game cancelled and players notified.", "info", "CANCELLED");
      } else if (res.action === "withdrawn") {
        showToast?.("You have withdrawn (WD) from the Group Game.", "info", "WITHDRAWN");
      } else {
        showToast?.("Your registration has been removed.", "info", "REMOVED");
      }
    } catch (e: any) {
      showToast?.(e?.message || "Could not cancel Group Game", "error", "ERROR");
    } finally {
      setCancellingMini(false);
    }
  };

  const handleConfirmRemoveRegistration = async () => {
    if (!activeMini) return;
    setRemovingReg(true);
    try {
      await playGolfApi.cancelOrLeaveMiniTournament(activeMini.id, token);
      removeCachedMiniTournament(activeMini.id);
      setShowRemoveRegConfirm(false);
      setActiveMini(null);
      showToast?.("Your registration has been removed.", "info", "REMOVED");
      if (enteredFromExternalScreen && typeof goBack === "function") {
        setEnteredFromExternalScreen(false);
        goBack("my-rounds");
      } else {
        setView("mode-picker");
      }
    } catch (e: any) {
      showToast?.(e?.message || "Could not remove registration", "error", "ERROR");
    } finally {
      setRemovingReg(false);
    }
  };

  const openEditMiniTournament = (mini: MiniTournamentDetail) => {
    setEditingMiniId(mini.id);
    setMiniName(mini.name);
    setMiniCourse(mini.course);
    setMiniHolesMode(mini.holesMode);
    setMiniFormat(mini.format);
    setMiniMaxPlayers(mini.maxPlayers);
    if (mini.scheduledAt) {
      const d = new Date(mini.scheduledAt);
      if (!isNaN(d.getTime())) {
        const yyyy = d.getFullYear();
        const mm = String(d.getMonth() + 1).padStart(2, "0");
        const dd = String(d.getDate()).padStart(2, "0");
        const hh = String(d.getHours()).padStart(2, "0");
        const mi = String(d.getMinutes()).padStart(2, "0");
        setMiniScheduleMode("later");
        setMiniScheduleDate(`${yyyy}-${mm}-${dd}`);
        setMiniScheduleTime(`${hh}:${mi}`);
      } else {
        setMiniScheduleMode("now");
        setMiniScheduleDate("");
        setMiniScheduleTime("08:00");
      }
    } else {
      setMiniScheduleMode("now");
      setMiniScheduleDate("");
      setMiniScheduleTime("08:00");
    }
    setView("create-mini");
  };

  const handleConfirmAbandonCasualRound = async () => {
    if (!abandonTargetRound) return;
    setAbandoningRound(true);
    try {
      await playGolfApi.abandonCasualRound(abandonTargetRound.id, token);
      removeCachedCasualRound(abandonTargetRound.id);
      if (activeCasualRound?.id === abandonTargetRound.id) {
        setActiveCasualRound(null);
      }
      setAbandonTargetRound(null);
      showToast?.("Round ended and removed from active games.", "info", "ROUND ENDED");
    } catch (e: any) {
      showToast?.(e?.message || "Could not end round", "error", "ERROR");
    } finally {
      setAbandoningRound(false);
    }
  };

  // Match player's home club to a course
  const homeCourse = useMemo(() => {
    const userClub = String(
      authenticatedPlayer?.club || authenticatedPlayer?.homeClub || "",
    )
      .trim()
      .toLowerCase();
    if (!courses.length) return null;
    if (userClub) {
      const found = courses.find(
        (c) =>
          c.name.toLowerCase().includes(userClub) ||
          userClub.includes(c.name.toLowerCase().replace(/\bgolf\s*(club|course)\b/g, "").trim()),
      );
      if (found) return found;
    }
    return courses[0] || null;
  }, [courses, authenticatedPlayer?.club, authenticatedPlayer?.homeClub]);

  useEffect(() => {
    if (!miniCourse && homeCourse) {
      setMiniCourse(homeCourse);
    }
  }, [homeCourse, miniCourse]);

  // Debounced lookup when typing Join Code
  useEffect(() => {
    if (view !== "join-code") return;
    const cleaned = joinCodeInput.replace(/[^A-Za-z0-9]/g, "");
    if (cleaned.length < 4) {
      setLookupResult(null);
      setLookupError(null);
      return;
    }
    let cancelled = false;
    const timer = window.setTimeout(async () => {
      setLookingUp(true);
      setLookupError(null);
      try {
        const res = await playGolfApi.lookupMiniTournament(joinCodeInput, token);
        if (!cancelled) {
          setLookupResult(res);
          setLookupError(null);
        }
      } catch (e: any) {
        if (!cancelled) {
          setLookupResult(null);
          setLookupError(e?.message || "No Group Game found with that code.");
        }
      } finally {
        if (!cancelled) setLookingUp(false);
      }
    }, 350);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [view, joinCodeInput, token]);

  const scrollToModeCard = (idx: 0 | 1) => {
    setActiveCardIdx(idx);
    const el = carouselRef.current;
    if (!el) return;
    const cardWidth = el.clientWidth * 0.86;
    el.scrollTo({ left: idx === 0 ? 0 : cardWidth, behavior: "smooth" });
  };

  const requireSignedIn = (): boolean => {
    if (!authenticatedPlayer?.id) {
      showToast?.("Please sign in to play and save rounds", "error", "SIGN IN REQUIRED");
      switchScreen("login");
      return false;
    }
    return true;
  };

  const handleStartNormalRound = async () => {
    if (!requireSignedIn() || !selectedCourse || !holesMode) return;
    setStartingRound(true);
    try {
      const round = await playGolfApi.startCasualRound(
        { courseId: selectedCourse.id, holesMode },
        token,
      );
      setCachedCasualDetail(round);
      upsertCachedCasualRound(round);
      setActiveCasualRound(round);
      setScorecardMode("casual");
      setActiveHoleIdx(0);
      setHoleScoresMap((round.holeScores as Record<string, HoleScoreEntry>) || {});
      setView("scorecard");
      showToast?.(`Round started at ${selectedCourse.name}`, "success", "TEE OFF");
    } catch (e: any) {
      if (e?.conflict?.code === "SCHEDULE_CONFLICT") {
        ctx?.setScheduleClash?.(e.conflict);
        return;
      }
      showToast?.(e?.message || "Could not start round", "error", "ERROR");
    } finally {
      setStartingRound(false);
    }
  };

  const handleCreateMiniTournament = async () => {
    if (!requireSignedIn()) return;
    if (!miniName.trim() || miniName.trim().length < 2) {
      showToast?.("Enter a group game name", "error", "MISSING NAME");
      return;
    }
    if (!miniCourse) {
      showToast?.("Select a golf course", "error", "MISSING COURSE");
      return;
    }
    let scheduledAtIso: string | null = null;
    if (miniScheduleMode === "later") {
      if (!miniScheduleDate) {
        showToast?.("Choose a group game date on the calendar", "error", "DATE REQUIRED");
        return;
      }
      if (!miniScheduleTime) {
        showToast?.("Choose a tee-off time", "error", "TIME REQUIRED");
        return;
      }
      const parsed = new Date(`${miniScheduleDate}T${miniScheduleTime}:00`);
      if (isNaN(parsed.getTime())) {
        showToast?.("Choose a valid date and time", "error", "INVALID SCHEDULE");
        return;
      }
      scheduledAtIso = parsed.toISOString();
    }

    setCreatingMini(true);
    try {
      if (editingMiniId) {
        const updated = await playGolfApi.updateMiniTournament(
          editingMiniId,
          {
            name: miniName.trim(),
            courseId: miniCourse.id,
            holesMode: miniHolesMode,
            format: miniFormat,
            maxPlayers: miniMaxPlayers,
            scheduledAt: scheduledAtIso,
          },
          token,
        );
        setCachedMiniDetail(updated);
        upsertCachedMiniTournament(updated);
        setActiveMini(updated);
        setEditingMiniId(null);
        setView("lobby");
        showToast?.(`Updated "${updated.name}"`, "success", "SAVED");
      } else {
        const created = await playGolfApi.createMiniTournament(
          {
            name: miniName.trim(),
            courseId: miniCourse.id,
            holesMode: miniHolesMode,
            format: miniFormat,
            maxPlayers: miniMaxPlayers,
            scheduledAt: scheduledAtIso,
          },
          token,
        );
        setCachedMiniDetail(created);
        upsertCachedMiniTournament(created);
        setActiveMini(created);
        setMiniName("");
        setMiniScheduleMode("now");
        setMiniScheduleDate("");
        setMiniScheduleTime("08:00");
        setView("lobby");
        showToast?.(`Join code ${created.joinCode} ready to share!`, "success", "GROUP GAME");
      }
    } catch (e: any) {
      if (e?.conflict?.code === "SCHEDULE_CONFLICT") {
        ctx?.setScheduleClash?.(e.conflict);
        return;
      }
      showToast?.(e?.message || "Could not save Group Game", "error", "ERROR");
    } finally {
      setCreatingMini(false);
    }
  };

  const handleJoinMiniTournament = async (forfeitCurrent = false) => {
    if (!requireSignedIn()) return;
    if (!joinCodeInput.trim()) {
      showToast?.("Enter a join code first", "error", "MISSING CODE");
      return;
    }
    // If target tour is ALREADY ongoing AND player has an ongoing scored game, ask to forfeit current first
    if (
      !forfeitCurrent &&
      lookupResult &&
      String(lookupResult.status || "").toUpperCase() === "IN_PROGRESS" &&
      hasAnyOngoingGame &&
      ongoingScoredMini?.id !== lookupResult.id
    ) {
      setForfeitPrompt({
        action: "join",
        targetName: lookupResult.name,
        joinCode: joinCodeInput.trim(),
      });
      return;
    }

    setJoiningMini(true);
    try {
      const joined = await playGolfApi.joinMiniTournament(joinCodeInput.trim(), token, {
        forfeitCurrent,
      });
      setCachedMiniDetail(joined);
      upsertCachedMiniTournament(joined);
      if (forfeitCurrent) {
        void loadActiveSessions(true);
      }
      setForfeitPrompt(null);
      setActiveMini(joined);
      setJoinCodeInput("");
      setLookupResult(null);
      if (joined.status === "IN_PROGRESS") {
        setScorecardMode("mini");
        setActiveHoleIdx(0);
        setHoleScoresMap(joined.myEntry?.holeScores || {});
        setView("scorecard");
      } else {
        setView("lobby");
      }
      showToast?.(`Joined "${joined.name}"!`, "success", "JOINED");
    } catch (e: any) {
      if (e?.conflict?.code === "SCHEDULE_CONFLICT") {
        ctx?.setScheduleClash?.(e.conflict);
        return;
      }
      showToast?.(e?.message || "Could not join Group Game", "error", "JOIN FAILED");
    } finally {
      setJoiningMini(false);
    }
  };

  const refreshActiveMini = async () => {
    if (!activeMini) return;
    setRefreshingLobby(true);
    try {
      const fresh = await playGolfApi.getMiniTournament(activeMini.id, token);
      setCachedMiniDetail(fresh);
      upsertCachedMiniTournament(fresh);
      setActiveMini(fresh);
      if (fresh.status === "IN_PROGRESS" && view === "lobby" && !fresh.isHost) {
        setScorecardMode("mini");
        setActiveHoleIdx(0);
        setHoleScoresMap(fresh.myEntry?.holeScores || {});
        setView("scorecard");
      }
    } catch {
      // ignore
    } finally {
      setRefreshingLobby(false);
    }
  };

  const handleStartMiniRound = async (forfeitCurrent = false) => {
    if (!activeMini) return;
    if (
      !forfeitCurrent &&
      hasAnyOngoingGame &&
      ongoingScoredMini?.id !== activeMini.id
    ) {
      setShowStartMiniConfirm(false);
      setForfeitPrompt({
        action: "start",
        targetName: activeMini.name,
        miniId: activeMini.id,
      });
      return;
    }
    setStartingRound(true);
    try {
      const started = activeMini.isHost
        ? await playGolfApi.startMiniTournament(activeMini.id, token, { forfeitCurrent })
        : await playGolfApi.getMiniTournament(activeMini.id, token);
      setCachedMiniDetail(started);
      upsertCachedMiniTournament(started);
      if (forfeitCurrent) {
        void loadActiveSessions(true);
      }
      setShowStartMiniConfirm(false);
      setForfeitPrompt(null);
      setActiveMini(started);
      setScorecardMode("mini");
      setActiveHoleIdx(0);
      setHoleScoresMap(started.myEntry?.holeScores || {});
      setView("scorecard");
    } catch (e: any) {
      showToast?.(e?.message || "Could not start group game", "error", "ERROR");
    } finally {
      setStartingRound(false);
    }
  };

  const activeHoles = useMemo(() => {
    if (scorecardMode === "mini") return activeMini?.course?.holes || [];
    return activeCasualRound?.course?.holes || [];
  }, [scorecardMode, activeMini, activeCasualRound]);

  const currentHole = activeHoles[activeHoleIdx] || activeHoles[0];

  const getCurrentHoleEntry = (): HoleScoreEntry => {
    if (!currentHole) return { strokes: 4, putts: 2, fairway: null, gir: null };
    const existing = holeScoresMap[String(currentHole.holeNumber)];
    if (existing) return existing;
    return { strokes: currentHole.par || 4, putts: 2, fairway: null, gir: null };
  };

  // Auto-sync any queued offline Play Golf hole scores the moment network returns
  useEffect(() => {
    const syncOffline = async () => {
      const synced = await flushPlayGolfOfflineScores(token);
      if (synced > 0) {
        showToast?.(
          `Synced ${synced} offline hole ${synced === 1 ? "score" : "scores"}!`,
          "success",
          "SCORES SYNCED",
        );
      }
    };
    if (typeof window !== "undefined") {
      if (navigator.onLine) {
        void syncOffline();
      }
      window.addEventListener("online", syncOffline);
      return () => window.removeEventListener("online", syncOffline);
    }
  }, [token, showToast]);

  const draftHoleNumbersRef = useRef<Set<number>>(new Set());
  const [draftTick, setDraftTick] = useState(0);

  // Edits on the live scorecard stay on the device (draft) until the player confirms the
  // hole with "Next Hole" / "Finish Round" — spectators never see an unconfirmed score.
  const draftHoleEntry = (holeNumber: number, nextEntry: HoleScoreEntry) => {
    draftHoleNumbersRef.current.add(holeNumber);
    setHoleScoresMap((prev) => ({ ...prev, [String(holeNumber)]: nextEntry }));
    setDraftTick((t) => t + 1);
  };

  const persistHoleEntry = async (holeNumber: number, nextEntry: HoleScoreEntry) => {
    draftHoleNumbersRef.current.delete(holeNumber);
    setHoleScoresMap((prev) => ({ ...prev, [String(holeNumber)]: nextEntry }));
    const sessionId =
      scorecardMode === "mini" ? activeMini?.id : activeCasualRound?.id;
    if (!sessionId) return;

    // If currently offline, queue locally immediately and skip failing network call
    if (typeof navigator !== "undefined" && !navigator.onLine) {
      queuePlayGolfOfflineScore({
        mode: scorecardMode,
        sessionId,
        holeNumber,
        entry: nextEntry,
      });
      return;
    }

    setSavingHole(true);
    try {
      if (scorecardMode === "mini" && activeMini) {
        const updated = await playGolfApi.updateMiniTournamentScore(
          activeMini.id,
          { holeNumber, ...nextEntry },
          token,
        );
        setCachedMiniDetail(updated);
        upsertCachedMiniTournament(updated);
        setActiveMini(updated);
      } else if (scorecardMode === "casual" && activeCasualRound) {
        const updated = await playGolfApi.updateCasualRoundScore(
          activeCasualRound.id,
          { holeNumber, ...nextEntry },
          token,
        );
        setCachedCasualDetail(updated);
        upsertCachedCasualRound(updated);
        setActiveCasualRound(updated);
      }
    } catch {
      // Queue offline on network error so score is never lost and auto-syncs on reconnect
      queuePlayGolfOfflineScore({
        mode: scorecardMode,
        sessionId,
        holeNumber,
        entry: nextEntry,
      });
    } finally {
      setSavingHole(false);
    }
  };

  const handleFinishRound = async () => {
    if (!currentHole) return;
    const entry = getCurrentHoleEntry();
    const isStrokePlay =
      (scorecardMode === "mini"
        ? String(activeMini?.format || "STROKE_PLAY").toUpperCase()
        : "STROKE_PLAY") !== "STABLEFORD";

    // Strict Stroke Play Rule 3.3c gate: block finishing if any hole is left unscored
    if (isStrokePlay && Array.isArray(activeHoles) && activeHoles.length > 0) {
      const firstMissingIdx = activeHoles.findIndex((h) => {
        if (h.holeNumber === currentHole.holeNumber) {
          return !(typeof entry?.strokes === "number" && entry.strokes > 0);
        }
        const saved = holeScoresMap[String(h.holeNumber)];
        return !(saved && typeof saved.strokes === "number" && saved.strokes > 0);
      });
      if (firstMissingIdx >= 0) {
        const missingHole = activeHoles[firstMissingIdx];
        setActiveHoleIdx(firstMissingIdx);
        showToast?.(
          `Hole ${missingHole.holeNumber} has no score yet. In Stroke Play, all holes must be scored before finishing.`,
          "error",
          "UNSCORED HOLE",
        );
        return;
      }
    }

    setFinishingRound(true);
    try {
      // Publish any other edited-but-unconfirmed holes (e.g. an earlier hole that was corrected)
      for (const hn of Array.from(draftHoleNumbersRef.current)) {
        if (hn === currentHole.holeNumber) continue;
        const draft = holeScoresMap[String(hn)];
        if (draft) await persistHoleEntry(hn, draft);
      }
      await persistHoleEntry(currentHole.holeNumber, entry);
      if (scorecardMode === "mini" && activeMini) {
        const finalMini = activeMini.isHost
          ? await playGolfApi.completeMiniTournament(activeMini.id, token)
          : await playGolfApi.getMiniTournament(activeMini.id, token);
        setCachedMiniDetail(finalMini);
        upsertCachedMiniTournament(finalMini);
        setActiveMini(finalMini);
        setView("mode-picker");
        switchScreen("hub");
        showToast?.("Group Game scores saved!", "success", "ROUND COMPLETE");
      } else if (scorecardMode === "casual" && activeCasualRound) {
        const done = await playGolfApi.completeCasualRound(activeCasualRound.id, token);
        setCachedCasualDetail(done);
        upsertCachedCasualRound(done);
        setActiveCasualRound(done);
        setView("mode-picker");
        switchScreen("hub");
        showToast?.("Casual round saved to your history!", "success", "ROUND COMPLETE");
      }
    } catch (e: any) {
      showToast?.(e?.message || "Could not finish round", "error", "ERROR");
    } finally {
      setFinishingRound(false);
    }
  };

  // Auto-finish safety net: if a player has entered the final hole but forgets to press
  // "Finish Round", confirm it automatically after a short idle period.
  const handleFinishRef = useRef(handleFinishRound);
  handleFinishRef.current = handleFinishRound;
  useEffect(() => {
    if (view !== "scorecard" || draftTick === 0) return;
    if (!currentHole || activeHoleIdx < activeHoles.length - 1) return;
    if (!draftHoleNumbersRef.current.has(currentHole.holeNumber)) return;
    const timer = setTimeout(() => {
      void handleFinishRef.current();
    }, 3 * 60 * 1000);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [draftTick, view, activeHoleIdx]);

  // Filtered courses for Screen 2
  const filteredCourses = useMemo(() => {
    const q = courseSearch.trim().toLowerCase();
    const list = q
      ? courses.filter(
        (c) =>
          c.name.toLowerCase().includes(q) || c.location.toLowerCase().includes(q),
      )
      : courses;
    if (!q && homeCourse) {
      return list.filter((c) => c.id !== homeCourse.id);
    }
    return list;
  }, [courses, courseSearch, homeCourse]);

  // ── ZERO-FLASH LOADING SKELETON WHEN DEEP-LINKING FROM MY ROUNDS ──
  if (view === "loading-session") {
    return (
      <div className="flex-1 flex flex-col bg-[#f5f1e6] text-[#0f3d2e] h-full overflow-hidden">
        <div className="flex-1 overflow-y-auto scrollbar-hide px-4 pt-5 pb-8 space-y-5">
          <header className="flex items-center justify-between">
            <button
              type="button"
              onClick={() => {
                if (enteredFromExternalScreen && typeof goBack === "function") {
                  setEnteredFromExternalScreen(false);
                  goBack("my-rounds");
                } else {
                  setView("mode-picker");
                }
              }}
              className="w-11 h-11 shrink-0 aspect-square rounded-full bg-[#fffdf7] hover:bg-white border border-[#0f3d2e]/15 shadow-2xs grid place-items-center text-[#0f3d2e] active:scale-95 transition-all cursor-pointer"
              aria-label="Back"
            >
              <ArrowLeft className="w-5 h-5 stroke-[2.2]" />
            </button>
            <div className="text-center">
              <h1
                className="font-serif text-[19px] font-bold text-[#0f3d2e]"
                style={{ fontFamily: "'Fraunces', Georgia, Cambria, serif" }}
              >
                Game Lobby
              </h1>
              <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-[#1f6b4f]">
                OPENING SESSION...
              </p>
            </div>
            <div className="w-10" />
          </header>

          <div className="rounded-[28px] bg-[#0f3d2e] p-5 space-y-4 animate-pulse">
            <div className="h-3 w-28 mx-auto rounded bg-white/20" />
            <div className="h-9 w-44 mx-auto rounded-lg bg-white/25" />
            <div className="grid grid-cols-2 gap-2.5 pt-2">
              <div className="h-10 rounded-full bg-[#c9f26b]/50" />
              <div className="h-10 rounded-full bg-white/15" />
            </div>
            <div className="h-3 w-52 mx-auto rounded bg-white/15" />
          </div>

          <div className="space-y-2.5 animate-pulse">
            <div className="h-3 w-36 rounded bg-[#0f3d2e]/15" />
            <div className="h-2 w-full rounded-full bg-[#0f3d2e]/10" />
            {[0, 1].map((i) => (
              <div
                key={i}
                className="rounded-[20px] bg-[#fffdf7] border border-[#0f3d2e]/10 p-3.5 flex items-center gap-3"
              >
                <div className="w-10 h-10 rounded-full bg-[#0f3d2e]/15 shrink-0" />
                <div className="flex-1 space-y-1.5">
                  <div className="h-3.5 w-32 rounded bg-[#0f3d2e]/15" />
                  <div className="h-3 w-20 rounded bg-[#0f3d2e]/10" />
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    );
  }

  // ── SCREEN 8: MINI LEADERBOARD / ROUND COMPLETE SUMMARY ──
  if (view === "leaderboard") {
    if (scorecardMode === "casual" && activeCasualRound) {
      const holes = activeCasualRound.course?.holes || [];
      const totalPar = holes.reduce((s, h) => s + h.par, 0);
      const entries = Object.values(holeScoresMap);
      const gross = entries.reduce((s, e) => s + (e.strokes || 0), 0);
      const putts = entries.reduce((s, e) => s + (e.putts || 0), 0);
      const toPar = entries.length > 0 ? gross - totalPar : 0;

      return (
        <div className="flex-1 flex flex-col bg-[#f5f1e6] text-[#0f3d2e] h-full overflow-hidden">
          <div className="flex-1 overflow-y-auto scrollbar-hide px-4 pt-5 pb-8 space-y-5">
            <header className="flex items-center justify-between">
              <button
                type="button"
                onClick={() => setView("mode-picker")}
                className="w-11 h-11 shrink-0 aspect-square rounded-full bg-[#fffdf7] hover:bg-white border border-[#0f3d2e]/15 shadow-2xs grid place-items-center text-[#0f3d2e] active:scale-95 transition-all cursor-pointer"
                aria-label="Back"
              >
                <ArrowLeft className="w-5 h-5 stroke-[2.2]" />
              </button>
              <div className="text-center">
                <h1
                  className="font-serif text-[19px] font-bold text-[#0f3d2e]"
                  style={{ fontFamily: "'Fraunces', Georgia, Cambria, serif" }}
                >
                  Round Summary
                </h1>
                <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-[#1f6b4f]">
                  {activeCasualRound.course.name} · {holesModeLabel(activeCasualRound.holesMode)}
                </p>
              </div>
              <div className="w-10" />
            </header>

            <div className="rounded-[28px] bg-[#0f3d2e] text-white p-6 text-center shadow-lg shadow-[#0f3d2e]/20">
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#c9f26b] text-[#0f3d2e] text-[10.5px] font-bold uppercase tracking-wider">
                <Check className="w-3 h-3 stroke-[3]" />
                CASUAL ROUND COMPLETE
              </span>
              <div
                className="font-serif text-[48px] font-bold text-white leading-none mt-4 tabular-nums"
                style={{ fontFamily: "'Fraunces', Georgia, Cambria, serif" }}
              >
                {gross || "--"}
              </div>
              <p className="text-[13px] text-[#c9f26b] font-semibold mt-1.5">
                {formatToPar(toPar)} to Par · {entries.length} Holes Recorded · {putts} Putts
              </p>
              <p className="text-[11.5px] text-white/60 mt-3">
                Saved to your casual round history (does not affect official WHS Handicap).
              </p>
            </div>

            <div className="space-y-2.5 pt-2">
              <button
                type="button"
                onClick={async () => {
                  const summary = `Openclub Golf Casual Round at ${activeCasualRound.course.name} (${holesModeLabel(activeCasualRound.holesMode)}): Gross ${gross} (${formatToPar(toPar)}), ${putts} Putts.`;
                  if (typeof ctx?.openRichShare === "function") {
                    ctx.openRichShare({
                      eyebrow: "CASUAL ROUND SCORECARD",
                      title: activeCasualRound.course.name,
                      subtitle: holesModeLabel(activeCasualRound.holesMode),
                      heroLabel: `GROSS ${gross || "--"} · ${putts} PUTTS`,
                      heroValue: formatToPar(toPar),
                      details: [
                        { label: "Holes Recorded", value: `${entries.length} Holes` },
                        { label: "Total Putts", value: String(putts) },
                      ],
                      shareText: summary,
                      fileNameBase: "OpenclubGolf-Round-Summary",
                    });
                    return;
                  }
                  const res = await nativeShare({
                    title: `Round at ${activeCasualRound.course.name}`,
                    text: summary,
                    dialogTitle: "Share Round Summary",
                  });
                  if (res === "copied") {
                    showToast?.("Round summary copied to clipboard!", "success", "COPIED");
                  } else if (res === "shared") {
                    showToast?.("Round summary shared!", "success", "SHARED");
                  }
                }}
                className="w-full h-12 rounded-full bg-[#c9f26b] hover:brightness-95 text-[#0f3d2e] font-semibold text-[14px] flex items-center justify-center gap-2 cursor-pointer"
              >
                <Share2 className="w-4 h-4" />
                <span>Share Scorecard &amp; Results</span>
              </button>
              <button
                type="button"
                onClick={() => switchScreen("hub")}
                className="w-full h-12 rounded-full bg-[#0f3d2e] hover:bg-[#1f6b4f] text-white font-semibold text-[14px] cursor-pointer"
              >
                Back to Home
              </button>
            </div>
          </div>
        </div>
      );
    }

    if (activeMini) {
      const leader = activeMini.standings[0];
      const isFinished = activeMini.status === "COMPLETED";
      return (
        <div className="flex-1 flex flex-col bg-[#f5f1e6] text-[#0f3d2e] h-full overflow-hidden">
          <div className="flex-1 overflow-y-auto scrollbar-hide px-4 pt-5 pb-8 space-y-5">
            <header className="flex items-center justify-between">
              <button
                type="button"
                onClick={() => setView(isFinished ? "mode-picker" : "scorecard")}
                className="w-11 h-11 shrink-0 aspect-square rounded-full bg-[#fffdf7] hover:bg-white border border-[#0f3d2e]/15 shadow-2xs grid place-items-center text-[#0f3d2e] active:scale-95 transition-all cursor-pointer"
                aria-label="Back"
              >
                <ArrowLeft className="w-5 h-5 stroke-[2.2]" />
              </button>
              <div className="text-center min-w-0 px-2">
                <h1
                  className="font-serif text-[19px] font-bold text-[#0f3d2e] truncate"
                  style={{ fontFamily: "'Fraunces', Georgia, Cambria, serif" }}
                >
                  Group Leaderboard
                </h1>
                <p className="text-[10px] font-bold uppercase tracking-[0.15em] text-[#1f6b4f] truncate">
                  {activeMini.course.name} · {holesModeLabel(activeMini.holesMode)}
                </p>
              </div>
              <button
                type="button"
                onClick={() => void refreshActiveMini()}
                className="w-11 h-11 shrink-0 aspect-square rounded-full bg-[#fffdf7] hover:bg-white border border-[#0f3d2e]/15 shadow-2xs grid place-items-center text-[#0f3d2e] active:scale-95 transition-all cursor-pointer"
                aria-label="Refresh leaderboard"
              >
                <RefreshCw className={`w-4 h-4 ${refreshingLobby ? "animate-spin" : ""}`} />
              </button>
            </header>

            {leader && (
              <div className="rounded-[28px] bg-[#0f3d2e] text-white p-5 flex items-center justify-between gap-3 shadow-lg shadow-[#0f3d2e]/20">
                <div className="flex items-center gap-3.5 min-w-0">
                  <div className="w-14 h-14 rounded-full ring-2 ring-[#c9f26b] bg-white/15 overflow-hidden grid place-items-center font-bold text-[15px] shrink-0">
                    <SmartImage
                      src={leader.profilePhoto || undefined}
                      alt={leader.name}
                      className="w-full h-full object-cover"
                      fallback={<span>{getTwoInitials(leader.name)}</span>}
                    />
                  </div>
                  <div className="min-w-0">
                    <span className="text-[10px] font-bold uppercase tracking-[0.16em] text-[#c9f26b] block">
                      {isFinished ? "GROUP GAME WINNER" : "CURRENT LEADER"}
                    </span>
                    <h2
                      className="font-serif text-[20px] font-bold text-white truncate mt-0.5"
                      style={{ fontFamily: "'Fraunces', Georgia, Cambria, serif" }}
                    >
                      {leader.name}
                    </h2>
                    <span className="text-[12px] text-white/65">
                      {leader.thru > 0 ? `${leader.gross} Gross · Thru ${leader.thru}` : "Ready to tee off"}
                    </span>
                  </div>
                </div>
                <div className="text-right shrink-0">
                  <div
                    className="font-serif text-[28px] font-bold text-[#c9f26b] leading-none tabular-nums"
                    style={{ fontFamily: "'Fraunces', Georgia, Cambria, serif" }}
                  >
                    {activeMini.format === "STABLEFORD"
                      ? `${leader.stablefordPoints} pts`
                      : leader.thru > 0
                        ? formatToPar(leader.toPar)
                        : "E"}
                  </div>
                </div>
              </div>
            )}

            <div className="space-y-2.5">
              {activeMini.standings.map((row) => {
                const isDq = row.status === "DISQUALIFIED";
                const isForfeit = row.status === "FORFEITED";
                const isOut = isDq || isForfeit || Boolean(row.isWithdrawn);
                const penCount = Number(row.penaltyStrokes || 0);
                return (
                  <div
                    key={row.participantId}
                    role="button"
                    tabIndex={0}
                    onClick={() => setSelectedLeaderboardPlayer(row)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter" || e.key === " ") {
                        e.preventDefault();
                        setSelectedLeaderboardPlayer(row);
                      }
                    }}
                    className={`rounded-[22px] p-3.5 flex items-center justify-between gap-2.5 border transition-all cursor-pointer active:scale-[0.99] ${row.isCurrentUser
                      ? "bg-[#f5faf6] border-2 border-[#0f3d2e]"
                      : isOut
                        ? "bg-[#fffdf7]/70 border-rose-200/70 opacity-85"
                        : "bg-[#fffdf7] hover:border-[#1f6b4f]/35 border-[#0f3d2e]/10"
                      }`}
                  >
                    <div className="flex items-center gap-3 min-w-0 flex-1">
                      <span
                        className={`min-w-[28px] text-center font-serif text-[14.5px] font-bold shrink-0 tabular-nums whitespace-nowrap ${isOut ? "text-rose-600" : "text-[#0f3d2e]/75"
                          }`}
                      >
                        {isDq ? "DQ" : isForfeit ? "FOR" : row.isWithdrawn ? "WD" : (row.rankLabel || row.rank)}
                      </span>
                      <div className="w-10 h-10 rounded-full bg-[#0f3d2e] text-white text-[12px] font-bold overflow-hidden grid place-items-center shrink-0">
                        <SmartImage
                          src={row.profilePhoto || undefined}
                          alt={row.name}
                          className="w-full h-full object-cover"
                          fallback={<span>{getTwoInitials(row.name)}</span>}
                        />
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-1.5 min-w-0 flex-wrap">
                          <span className="text-[14px] font-bold text-[#0f3d2e] truncate">
                            {row.name}
                          </span>
                          {row.isCurrentUser && (
                            <span className="px-1.5 py-0.5 rounded-full bg-[#c9f26b] text-[#0f3d2e] text-[9px] font-bold uppercase shrink-0">
                              YOU
                            </span>
                          )}
                          {penCount > 0 && (
                            <span className="px-1.5 py-0.5 rounded-full bg-amber-100 text-amber-800 text-[9.5px] font-bold shrink-0">
                              +{penCount} Pen
                            </span>
                          )}
                          {(isDq || isForfeit) && (
                            <span className="px-1.5 py-0.5 rounded-full bg-rose-100 text-rose-700 text-[9.5px] font-bold uppercase shrink-0">
                              {isDq ? "DQ" : "Forfeit"}
                            </span>
                          )}
                        </div>
                        <span className="text-[11.5px] text-[#0f3d2e]/55 block truncate">
                          {isDq || isForfeit
                            ? row.disqualifiedReason || (isDq ? "Disqualified by host" : "Forfeited round")
                            : row.thru > 0
                              ? `${row.isFinished || row.thru >= (activeMini.course?.holes?.length || (activeMini.holesMode === "FULL_18" ? 18 : 9)) ? "F" : `Thru ${row.thru}`} · Gross ${row.gross}`
                              : "Not started"}
                        </span>
                      </div>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <span
                        className={`px-3 py-1 rounded-full text-[12.5px] font-bold tabular-nums ${isOut
                          ? "bg-rose-50 text-rose-600"
                          : row.thru === 0
                            ? "bg-[#ebe6da] text-[#0f3d2e]/60"
                            : row.toPar < 0
                              ? "bg-[#009A60] text-white"
                              : row.toPar === 0
                                ? "bg-[#0f3d2e] text-white"
                                : "bg-rose-50 text-[#e11d48] border border-rose-200/80"
                          }`}
                      >
                        {isDq
                          ? "DQ"
                          : isForfeit
                            ? "FOR"
                            : activeMini.format === "STABLEFORD"
                              ? `${row.stablefordPoints} pts`
                              : row.thru > 0
                                ? formatToPar(row.toPar)
                                : "—"}
                      </span>
                      {activeMini.isHost && (
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setOfficiateTarget(row);
                            setOfficiateReason(row.penaltyReason || row.disqualifiedReason || "");
                          }}
                          className="w-8 h-8 rounded-full bg-[#f5f1e6] hover:bg-[#c9f26b]/50 border border-[#0f3d2e]/12 flex items-center justify-center text-[#0f3d2e] cursor-pointer active:scale-95 transition-all"
                          title="Host officiating controls"
                          aria-label={`Officiate ${row.name}`}
                        >
                          <MoreHorizontal className="w-4 h-4" />
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Player Hole-by-Hole Scorecard Modal */}
            {selectedLeaderboardPlayer && (
              <MiniPlayerScorecardModal
                player={selectedLeaderboardPlayer}
                holes={activeMini.course?.holes || []}
                tournamentName={activeMini.name}
                courseName={activeMini.course?.name || "Golf Course"}
                format={activeMini.format}
                onClose={() => setSelectedLeaderboardPlayer(null)}
              />
            )}

            {/* Host Officiating Bottom Sheet (Editorial Warm Paper + Deep Forest + Lime) */}
            {officiateTarget && activeMini.isHost && (
              <div
                className="absolute inset-0 z-50 bg-[#0f3d2e]/55 backdrop-blur-[2px] flex flex-col justify-end"
                onClick={() => !officiating && setOfficiateTarget(null)}
              >
                <div
                  className="w-full max-w-[560px] mx-auto rounded-t-[28px] bg-[#fffdf7] border-t border-[#0f3d2e]/10 shadow-2xl p-5 space-y-4"
                  onClick={(e) => e.stopPropagation()}
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="w-11 h-11 rounded-2xl bg-[#c9f26b] border border-[#0f3d2e]/10 flex items-center justify-center text-[#0f3d2e] shrink-0">
                        <ShieldAlert className="w-5 h-5" />
                      </div>
                      <div className="min-w-0">
                        <span className="text-[10px] font-bold uppercase tracking-[0.16em] text-[#1f6b4f] block">
                          HOST OFFICIATING
                        </span>
                        <h3
                          className="font-serif text-[19px] font-bold text-[#0f3d2e] truncate leading-tight"
                          style={{ fontFamily: "'Fraunces', Georgia, Cambria, serif" }}
                        >
                          {officiateTarget.name}
                        </h3>
                      </div>
                    </div>
                    <button
                      type="button"
                      disabled={officiating}
                      onClick={() => setOfficiateTarget(null)}
                      className="w-9 h-9 rounded-full bg-[#f5f1e6] border border-[#0f3d2e]/12 flex items-center justify-center text-[#0f3d2e] cursor-pointer"
                      aria-label="Close"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>

                  <div>
                    <label className="text-[10.5px] font-bold uppercase tracking-[0.14em] text-[#1f6b4f] block mb-1.5">
                      Rule Note / Reason (Optional)
                    </label>
                    <input
                      type="text"
                      value={officiateReason}
                      onChange={(e) => setOfficiateReason(e.target.value)}
                      placeholder="e.g. Out of Bounds, Lost Ball, Slow Play..."
                      className="w-full h-11 px-3.5 rounded-xl bg-[#f5f1e6] border border-[#0f3d2e]/15 text-[13.5px] text-[#0f3d2e] placeholder:text-[#0f3d2e]/45 focus:outline-none focus:border-[#1f6b4f]"
                    />
                  </div>

                  {/* Stroke Penalty Controls */}
                  <div className="space-y-2">
                    <span className="text-[10.5px] font-bold uppercase tracking-[0.14em] text-[#0f3d2e]/55 block">
                      Stroke Penalties {Number(officiateTarget.penaltyStrokes || 0) > 0 ? `(Current: +${officiateTarget.penaltyStrokes})` : ""}
                    </span>
                    <div className="grid grid-cols-3 gap-2">
                      {([1, 2] as const).map((st) => (
                        <button
                          key={st}
                          type="button"
                          disabled={officiating}
                          onClick={async () => {
                            setOfficiating(true);
                            try {
                              const updated = await playGolfApi.officiateMiniParticipant(
                                activeMini.id,
                                officiateTarget.userId,
                                { action: "ADD_PENALTY", strokes: st, reason: officiateReason.trim() || undefined },
                                token,
                              );
                              setActiveMini(updated);
                              setCachedMiniDetail(updated);
                              upsertCachedMiniTournament(updated);
                              showToast?.(`Added +${st} penalty stroke${st > 1 ? "s" : ""} to ${officiateTarget.name}.`, "info", "PENALTY APPLIED");
                              setOfficiateTarget(null);
                            } catch (err: any) {
                              showToast?.(err?.message || "Failed to apply penalty", "error", "ERROR");
                            } finally {
                              setOfficiating(false);
                            }
                          }}
                          className="h-11 rounded-xl bg-[#f5f1e6] hover:bg-[#c9f26b]/45 border border-[#0f3d2e]/15 text-[13px] font-bold text-[#0f3d2e] cursor-pointer active:scale-95 transition-all disabled:opacity-50"
                        >
                          +{st} Stroke{st > 1 ? "s" : ""}
                        </button>
                      ))}
                      <button
                        type="button"
                        disabled={officiating || Number(officiateTarget.penaltyStrokes || 0) === 0}
                        onClick={async () => {
                          setOfficiating(true);
                          try {
                            const updated = await playGolfApi.officiateMiniParticipant(
                              activeMini.id,
                              officiateTarget.userId,
                              { action: "CLEAR_PENALTY" },
                              token,
                            );
                            setActiveMini(updated);
                            setCachedMiniDetail(updated);
                            upsertCachedMiniTournament(updated);
                            showToast?.(`Cleared penalty strokes for ${officiateTarget.name}.`, "success", "PENALTY CLEARED");
                            setOfficiateTarget(null);
                          } catch (err: any) {
                            showToast?.(err?.message || "Failed to clear penalty", "error", "ERROR");
                          } finally {
                            setOfficiating(false);
                          }
                        }}
                        className="h-11 rounded-xl bg-white border border-[#0f3d2e]/15 text-[12.5px] font-semibold text-[#1f6b4f] cursor-pointer active:scale-95 transition-all disabled:opacity-40"
                      >
                        Clear
                      </button>
                    </div>
                  </div>

                  {/* DQ / Forfeit / Reinstate Actions (non-host players) */}
                  {!officiateTarget.isHost && (
                    <div className="pt-2 border-t border-[#0f3d2e]/10 space-y-2">
                      {officiateTarget.status === "DISQUALIFIED" || officiateTarget.status === "FORFEITED" || officiateTarget.isWithdrawn ? (
                        <button
                          type="button"
                          disabled={officiating}
                          onClick={async () => {
                            setOfficiating(true);
                            try {
                              const updated = await playGolfApi.officiateMiniParticipant(
                                activeMini.id,
                                officiateTarget.userId,
                                { action: "REINSTATE" },
                                token,
                              );
                              setActiveMini(updated);
                              setCachedMiniDetail(updated);
                              upsertCachedMiniTournament(updated);
                              showToast?.(`${officiateTarget.name} has been reinstated.`, "success", "REINSTATED");
                              setOfficiateTarget(null);
                            } catch (err: any) {
                              showToast?.(err?.message || "Failed to reinstate player", "error", "ERROR");
                            } finally {
                              setOfficiating(false);
                            }
                          }}
                          className="w-full h-11 rounded-full bg-[#0f3d2e] hover:bg-[#1f6b4f] text-white text-[13.5px] font-semibold flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
                        >
                          <RotateCcw className="w-4 h-4" />
                          <span>Reinstate Player</span>
                        </button>
                      ) : (
                        <div className="grid grid-cols-2 gap-2.5">
                          <button
                            type="button"
                            disabled={officiating}
                            onClick={async () => {
                              setOfficiating(true);
                              try {
                                const updated = await playGolfApi.officiateMiniParticipant(
                                  activeMini.id,
                                  officiateTarget.userId,
                                  { action: "FORFEIT", reason: officiateReason.trim() || undefined },
                                  token,
                                );
                                setActiveMini(updated);
                                setCachedMiniDetail(updated);
                                upsertCachedMiniTournament(updated);
                                showToast?.(`${officiateTarget.name} marked as Forfeit.`, "info", "FORFEIT");
                                setOfficiateTarget(null);
                              } catch (err: any) {
                                showToast?.(err?.message || "Failed to forfeit player", "error", "ERROR");
                              } finally {
                                setOfficiating(false);
                              }
                            }}
                            className="h-11 rounded-full bg-amber-50 hover:bg-amber-100 border border-amber-200 text-amber-800 text-[13px] font-semibold cursor-pointer disabled:opacity-50"
                          >
                            Mark Forfeit
                          </button>
                          <button
                            type="button"
                            disabled={officiating}
                            onClick={async () => {
                              setOfficiating(true);
                              try {
                                const updated = await playGolfApi.officiateMiniParticipant(
                                  activeMini.id,
                                  officiateTarget.userId,
                                  { action: "DISQUALIFY", reason: officiateReason.trim() || undefined },
                                  token,
                                );
                                setActiveMini(updated);
                                setCachedMiniDetail(updated);
                                upsertCachedMiniTournament(updated);
                                showToast?.(`${officiateTarget.name} has been disqualified (DQ).`, "info", "DISQUALIFIED");
                                setOfficiateTarget(null);
                              } catch (err: any) {
                                showToast?.(err?.message || "Failed to disqualify player", "error", "ERROR");
                              } finally {
                                setOfficiating(false);
                              }
                            }}
                            className="h-11 rounded-full bg-rose-600 hover:bg-rose-700 text-white text-[13px] font-semibold flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50"
                          >
                            <Ban className="w-4 h-4" />
                            <span>Disqualify (DQ)</span>
                          </button>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              </div>
            )}

            <div className="space-y-2.5 pt-2">
              <button
                type="button"
                onClick={async () => {
                  const lines = activeMini.standings.map(
                    (s) =>
                      `${s.rank}. ${s.name} — ${activeMini.format === "STABLEFORD"
                        ? `${s.stablefordPoints} pts`
                        : `${s.gross} (${formatToPar(s.toPar)})`
                      }`,
                  );
                  const txt = `${activeMini.name} (${activeMini.course.name})\n${lines.join("\n")}`;
                  if (typeof ctx?.openRichShare === "function") {
                    const leader = activeMini.standings[0];
                    ctx.openRichShare({
                      eyebrow: "GROUP GAME RESULTS",
                      title: activeMini.name,
                      subtitle: activeMini.course.name,
                      heroLabel: leader ? `LEADER · ${leader.name.toUpperCase()}` : "FINAL STANDINGS",
                      heroValue: leader
                        ? activeMini.format === "STABLEFORD"
                          ? `${leader.stablefordPoints} pts`
                          : `${leader.gross} (${formatToPar(leader.toPar)})`
                        : `${activeMini.standings.length} Players`,
                      details: activeMini.standings.slice(0, 4).map((s) => ({
                        label: `#${s.rank} ${s.name}`,
                        value:
                          activeMini.format === "STABLEFORD"
                            ? `${s.stablefordPoints} pts`
                            : `${s.gross} (${formatToPar(s.toPar)})`,
                      })),
                      shareText: txt,
                      fileNameBase: `OpenclubGolf-Mini-${activeMini.joinCode || "Results"}`,
                    });
                    return;
                  }
                  const res = await nativeShare({
                    title: `${activeMini.name} · Results`,
                    text: txt,
                    dialogTitle: "Share Group Game Results",
                  });
                  if (res === "copied") {
                    showToast?.("Group Leaderboard copied to clipboard!", "success", "COPIED");
                  } else if (res === "shared") {
                    showToast?.("Group Leaderboard shared!", "success", "SHARED");
                  }
                }}
                className="w-full h-12 rounded-full bg-[#c9f26b] hover:brightness-95 text-[#0f3d2e] font-semibold text-[14px] flex items-center justify-center gap-2 cursor-pointer"
              >
                <Share2 className="w-4 h-4" />
                <span>Share Scorecard &amp; Results</span>
              </button>
              <button
                type="button"
                onClick={() => switchScreen("hub")}
                className="w-full h-12 rounded-full bg-[#0f3d2e] hover:bg-[#1f6b4f] text-white font-semibold text-[14px] cursor-pointer"
              >
                Back to Home
              </button>
            </div>
          </div>
        </div>
      );
    }
  }

  // ── SCREEN 7: LIVE HOLE-BY-HOLE SCORECARD ──
  if (view === "scorecard" && currentHole) {
    const entry = getCurrentHoleEntry();
    const badge = getScoreBadge(entry.strokes, currentHole.par);
    const totalStrokesSoFar = Object.values(holeScoresMap).reduce(
      (s, e) => s + (e.strokes || 0),
      0,
    );
    const parSoFar = activeHoles.reduce(
      (s, h) => (holeScoresMap[String(h.holeNumber)] ? s + h.par : s),
      0,
    );
    const runningToPar =
      Object.keys(holeScoresMap).length > 0 ? totalStrokesSoFar - parSoFar : 0;
    const isLastHole = activeHoleIdx >= activeHoles.length - 1;
    const title =
      scorecardMode === "mini"
        ? activeMini?.name || "Group Game"
        : activeCasualRound?.course?.name || "Casual Round";
    const subTitle =
      scorecardMode === "mini"
        ? activeMini?.course?.name || ""
        : holesModeLabel(activeCasualRound?.holesMode || "FULL_18");

    return (
      <div className="flex-1 flex flex-col bg-[#f5f1e6] text-[#0f3d2e] h-full overflow-hidden relative">
        {/* Top Dark Forest Header + Horizontal Hole Strip */}
        <div className="bg-[#0f3d2e] text-white px-4 pt-4 pb-3.5 shrink-0">
          <div className="flex items-center justify-between gap-2">
            <button
              type="button"
              onClick={() => setView(scorecardMode === "mini" ? "lobby" : "mode-picker")}
              className="w-11 h-11 shrink-0 aspect-square rounded-full bg-white/15 hover:bg-white/25 border border-white/20 grid place-items-center text-white active:scale-95 transition-all cursor-pointer"
              aria-label="Back"
            >
              <ArrowLeft className="w-5 h-5 stroke-[2.2]" />
            </button>
            <div className="text-center min-w-0 flex-1">
              <div className="text-[14.5px] font-bold truncate">{title}</div>
              <div className="text-[10.5px] text-white/65 truncate">{subTitle}</div>
            </div>
            <div className="w-11 shrink-0" />
          </div>

          {/* Horizontal Hole Selector Strip */}
          <div className="flex gap-1.5 overflow-x-auto scrollbar-hide mt-3.5 pb-0.5">
            {activeHoles.map((h, i) => {
              const saved = holeScoresMap[String(h.holeNumber)];
              const isActive = i === activeHoleIdx;
              return (
                <button
                  key={h.holeNumber}
                  type="button"
                  onClick={() => {
                    // Shotgun-safe soft guard: warn (don't trap) if jumping ahead over an unscored hole
                    if (i > activeHoleIdx) {
                      const skippedHole = activeHoles
                        .slice(0, i)
                        .find((prevH) => {
                          const saved = holeScoresMap[String(prevH.holeNumber)];
                          return !(saved && typeof saved.strokes === "number" && saved.strokes > 0);
                        });
                      if (skippedHole) {
                        showToast?.(
                          `Hole ${skippedHole.holeNumber} isn't scored yet — remember to score it before finishing.`,
                          "alert",
                          "HOLE UNSCORED",
                        );
                      }
                    }
                    setActiveHoleIdx(i);
                  }}
                  className={`min-w-[40px] py-1.5 px-2 rounded-xl flex flex-col items-center justify-center transition-all cursor-pointer shrink-0 ${isActive
                    ? "bg-[#c9f26b] text-[#0f3d2e] font-bold"
                    : saved
                      ? "bg-white/15 text-white"
                      : "bg-white/5 text-white/55 hover:bg-white/10"
                    }`}
                >
                  <span className="text-[11px] font-bold leading-none">{h.holeNumber}</span>
                  <span className="text-[9.5px] mt-1 leading-none opacity-80">
                    {saved ? saved.strokes : `P${h.par}`}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Scrollable Active Hole Body */}
        <div className="flex-1 overflow-y-auto scrollbar-hide px-4 py-4 space-y-4">
          {/* Active Hole Card */}
          <div className="rounded-[28px] bg-[#fffdf7] border border-[#0f3d2e]/10 p-5 shadow-xs space-y-5">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h2
                  className="font-serif text-[28px] font-bold text-[#0f3d2e] leading-none"
                  style={{ fontFamily: "'Fraunces', Georgia, Cambria, serif" }}
                >
                  Hole {currentHole.holeNumber}
                </h2>
                <p className="text-[12.5px] font-medium text-[#1f6b4f] mt-1">
                  {(() => {
                    const p = loadPlayerPreferences();
                    const dist =
                      String(p.distanceUnit || "").toUpperCase() === "METRES"
                        ? `${Math.round(currentHole.yardage * 0.9144)} m`
                        : `${currentHole.yardage} yds`;
                    return `Par ${currentHole.par} · ${dist} · ${p.preferredTees} Tees`;
                  })()}
                </p>
              </div>
              <div className="text-right">
                <span className="px-3 py-1 rounded-full bg-[#f5f1e6] text-[#0f3d2e] text-[12px] font-bold tabular-nums inline-block">
                  Total: {totalStrokesSoFar || 0} · {formatToPar(runningToPar)}
                </span>
                {savingHole && (
                  <span className="block text-[10px] text-[#1f6b4f] mt-1">Saving...</span>
                )}
              </div>
            </div>

            {/* Giant Stroke Stepper */}
            <div className="flex items-center justify-center gap-6 py-2">
              <button
                type="button"
                onClick={() => {
                  const next = Math.max(1, entry.strokes - 1);
                  draftHoleEntry(currentHole.holeNumber, { ...entry, strokes: next });
                }}
                className="w-14 h-14 rounded-full bg-[#f5f1e6] hover:bg-[#ebe6da] border border-[#0f3d2e]/15 grid place-items-center text-[#0f3d2e] active:scale-95 cursor-pointer transition-all"
                aria-label="Decrease strokes"
              >
                <Minus className="w-5 h-5 stroke-[2.5]" />
              </button>
              <div className="text-center min-w-[96px]">
                <div
                  className="font-serif text-[56px] font-bold text-[#0f3d2e] leading-none tabular-nums"
                  style={{ fontFamily: "'Fraunces', Georgia, Cambria, serif" }}
                >
                  {entry.strokes}
                </div>
                <span
                  className={`inline-block mt-2 px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider ${badge.cls}`}
                >
                  {badge.label}
                </span>
              </div>
              <button
                type="button"
                onClick={() => {
                  const next = Math.min(20, entry.strokes + 1);
                  draftHoleEntry(currentHole.holeNumber, { ...entry, strokes: next });
                }}
                className="w-14 h-14 rounded-full bg-[#0f3d2e] hover:bg-[#1f6b4f] grid place-items-center text-[#c9f26b] active:scale-95 cursor-pointer transition-all shadow-md shadow-[#0f3d2e]/20"
                aria-label="Increase strokes"
              >
                <Plus className="w-5 h-5 stroke-[2.5]" />
              </button>
            </div>

            {/* Putts, Fairway & GIR */}
            <div className="border-t border-[#0f3d2e]/10 pt-4 space-y-3.5">
              {/* Putts */}
              <div className="flex items-center justify-between">
                <span className="text-[12.5px] font-semibold text-[#0f3d2e]">Putts</span>
                <div className="flex items-center gap-3">
                  <button
                    type="button"
                    onClick={() =>
                      draftHoleEntry(currentHole.holeNumber, {
                        ...entry,
                        putts: Math.max(0, (entry.putts ?? 2) - 1),
                      })
                    }
                    className="w-8 h-8 rounded-full bg-[#f5f1e6] border border-[#0f3d2e]/12 grid place-items-center text-[#0f3d2e] cursor-pointer"
                  >
                    <Minus className="w-3.5 h-3.5" />
                  </button>
                  <span className="w-5 text-center text-[14px] font-bold tabular-nums">
                    {entry.putts ?? 2}
                  </span>
                  <button
                    type="button"
                    onClick={() =>
                      draftHoleEntry(currentHole.holeNumber, {
                        ...entry,
                        putts: Math.min(10, (entry.putts ?? 2) + 1),
                      })
                    }
                    className="w-8 h-8 rounded-full bg-[#0f3d2e] text-[#c9f26b] grid place-items-center cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>

              {/* Fairway */}
              <div className="flex items-center justify-between gap-2">
                <span className="text-[12.5px] font-semibold text-[#0f3d2e]">Fairway</span>
                <div className="flex gap-1.5">
                  {(["LEFT", "HIT", "RIGHT"] as const).map((fw) => {
                    const active = entry.fairway === fw;
                    return (
                      <button
                        key={fw}
                        type="button"
                        onClick={() =>
                          draftHoleEntry(currentHole.holeNumber, {
                            ...entry,
                            fairway: active ? null : fw,
                          })
                        }
                        className={`px-3 py-1 rounded-full text-[11.5px] font-semibold border cursor-pointer transition-all ${active
                          ? "bg-[#0f3d2e] border-[#0f3d2e] text-white"
                          : "bg-white border-[#0f3d2e]/12 text-[#0f3d2e]/70"
                          }`}
                      >
                        {fw === "LEFT" ? "Left" : fw === "HIT" ? "Hit" : "Right"}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* GIR */}
              <div className="flex items-center justify-between gap-2">
                <span className="text-[12.5px] font-semibold text-[#0f3d2e]">
                  Green in Regulation
                </span>
                <div className="flex gap-1.5">
                  {[
                    { label: "Yes", val: true },
                    { label: "No", val: false },
                  ].map((opt) => {
                    const active = entry.gir === opt.val;
                    return (
                      <button
                        key={opt.label}
                        type="button"
                        onClick={() =>
                          draftHoleEntry(currentHole.holeNumber, {
                            ...entry,
                            gir: active ? null : opt.val,
                          })
                        }
                        className={`px-3.5 py-1 rounded-full text-[11.5px] font-semibold border cursor-pointer transition-all ${active
                          ? "bg-[#0f3d2e] border-[#0f3d2e] text-white"
                          : "bg-white border-[#0f3d2e]/12 text-[#0f3d2e]/70"
                          }`}
                      >
                        {opt.label}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          </div>

          {/* Option A: Action Pills Below Hole Card (Filled Icons + Full Labels) */}
          <div className={scorecardMode === "mini" ? "grid grid-cols-2 gap-2.5" : ""}>
            <button
              type="button"
              onClick={() => setShowOwnScorecardModal(true)}
              className="w-full h-12 rounded-full bg-[#fffdf7] hover:bg-white border border-[#0f3d2e]/15 text-[#0f3d2e] text-[13.5px] font-semibold inline-flex items-center justify-center gap-2 shadow-2xs active:scale-[0.98] transition-all cursor-pointer"
            >
              <SolidScorecardIcon className="w-4.5 h-4.5 text-[#1f6b4f] shrink-0" />
              <span>Scorecard</span>
            </button>
            {scorecardMode === "mini" && (
              <button
                type="button"
                onClick={() => {
                  void refreshActiveMini();
                  setView("leaderboard");
                }}
                className="w-full h-12 rounded-full bg-[#0f3d2e] hover:bg-[#1f6b4f] text-white text-[13.5px] font-semibold inline-flex items-center justify-center gap-2 shadow-sm active:scale-[0.98] transition-all cursor-pointer"
              >
                <SolidTrophyIcon className="w-4.5 h-4.5 text-[#c9f26b] shrink-0" />
                <span>Leaderboard</span>
              </button>
            )}
          </div>
        </div>

        {/* Live Full Scorecard Modal for Current Player */}
        {showOwnScorecardModal && (() => {
          const scoredEntries = Object.values(holeScoresMap).filter(
            (e) => e && typeof e.strokes === "number" && e.strokes > 0,
          );
          const existingMe = activeMini?.standings?.find((s) => s.isCurrentUser);
          const playerName =
            authenticatedPlayer?.name ||
            `${(authenticatedPlayer as any)?.firstName || ""} ${(authenticatedPlayer as any)?.lastName || ""}`.trim() ||
            "You";
          const myStanding: MiniTournamentStanding = {
            participantId: activeMini?.myEntry?.participantId || activeCasualRound?.id || "me",
            userId: authenticatedPlayer?.id || "me",
            name: playerName,
            profilePhoto: (authenticatedPlayer as any)?.profilePhoto || authenticatedPlayer?.avatar || null,
            handicap: Number(authenticatedPlayer?.handicap ?? 0),
            isPro: Boolean(authenticatedPlayer?.isPro || authenticatedPlayer?.classification === "PROFESSIONAL"),
            isHost: Boolean(activeMini?.isHost),
            isCurrentUser: true,
            gross: totalStrokesSoFar,
            toPar: runningToPar,
            stablefordPoints: existingMe?.stablefordPoints || 0,
            thru: scoredEntries.length,
            rank: existingMe?.rank || 1,
            rankLabel: existingMe?.rankLabel,
            holeScores: holeScoresMap,
            joinedAt: activeCasualRound?.startedAt || new Date().toISOString(),
            status: "ACTIVE",
          };
          return (
            <MiniPlayerScorecardModal
              player={myStanding}
              holes={activeHoles}
              tournamentName={title}
              courseName={
                scorecardMode === "mini"
                  ? activeMini?.course?.name || "Golf Course"
                  : activeCasualRound?.course?.name || "Golf Course"
              }
              format={scorecardMode === "mini" ? activeMini?.format : "STROKE_PLAY"}
              onClose={() => setShowOwnScorecardModal(false)}
            />
          );
        })()}

        {/* Sticky Hole Navigation Footer */}
        <div className="px-4 py-3.5 bg-[#f5f1e6] border-t border-[#0f3d2e]/10 grid grid-cols-2 gap-2.5 shrink-0">
          <button
            type="button"
            disabled={activeHoleIdx === 0}
            onClick={() => setActiveHoleIdx((i) => Math.max(0, i - 1))}
            className="h-12 rounded-full bg-[#fffdf7] border border-[#0f3d2e]/15 text-[#0f3d2e] font-semibold text-[13.5px] disabled:opacity-40 flex items-center justify-center gap-1.5 cursor-pointer"
          >
            <ArrowLeft className="w-5 h-5 stroke-[2.2]" />
            <span>Previous Hole</span>
          </button>
          {isLastHole ? (
            <button
              type="button"
              disabled={finishingRound}
              onClick={() => void handleFinishRound()}
              className="h-12 rounded-full bg-[#0f3d2e] hover:bg-[#1f6b4f] text-white font-semibold text-[13.5px] flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <span>{finishingRound ? "Finishing..." : "Finish Round"}</span>
              <Check className="w-4 h-4 text-[#c9f26b]" />
            </button>
          ) : (
            <button
              type="button"
              onClick={async () => {
                await persistHoleEntry(currentHole.holeNumber, entry);
                setActiveHoleIdx((i) => Math.min(activeHoles.length - 1, i + 1));
              }}
              className="h-12 rounded-full bg-[#0f3d2e] hover:bg-[#1f6b4f] text-white font-semibold text-[13.5px] flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <span>Next Hole</span>
              <ArrowRight className="w-4 h-4 text-[#c9f26b]" />
            </button>
          )}
        </div>
      </div>
    );
  }

  // ── SCREEN 6: JOIN MINI TOURNAMENT WITH CODE ──
  if (view === "join-code") {
    return (
      <div className="flex-1 flex flex-col bg-[#f5f1e6] text-[#0f3d2e] h-full overflow-hidden relative">
        <div className="flex-1 overflow-y-auto scrollbar-hide px-4 pt-5 pb-8 space-y-5">
          <header className="flex items-center justify-between">
            <button
              type="button"
              onClick={() => {
                if (enteredFromExternalScreen && typeof goBack === "function") {
                  setEnteredFromExternalScreen(false);
                  goBack("my-rounds");
                } else {
                  setView("mode-picker");
                }
              }}
              className="w-11 h-11 shrink-0 aspect-square rounded-full bg-[#fffdf7] hover:bg-white border border-[#0f3d2e]/15 shadow-2xs grid place-items-center text-[#0f3d2e] active:scale-95 transition-all cursor-pointer"
              aria-label="Back"
            >
              <ArrowLeft className="w-5 h-5 stroke-[2.2]" />
            </button>
            <div className="text-center">
              <h1
                className="font-serif text-[19px] font-bold text-[#0f3d2e]"
                style={{ fontFamily: "'Fraunces', Georgia, Cambria, serif" }}
              >
                Join Group Game
              </h1>
              <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-[#1f6b4f]">
                ENTER JOIN CODE
              </p>
            </div>
            <div className="w-10" />
          </header>

          <div className="text-center pt-2">
            <div className="w-[100px] h-[100px] rounded-[32px] bg-[#c9f26b]/35 grid place-items-center mx-auto mb-4">
              <div className="w-[76px] h-[76px] rounded-[24px] bg-[#c9f26b] border border-[#0f3d2e]/10 grid place-items-center text-[#0f3d2e]">
                <KeyRound className="w-8 h-8" />
              </div>
            </div>
            <h2
              className="font-serif text-[24px] font-bold text-[#0f3d2e]"
              style={{ fontFamily: "'Fraunces', Georgia, Cambria, serif" }}
            >
              Enter your join code
            </h2>
            <p className="text-[13px] text-[#0f3d2e]/65 mt-1.5 max-w-[280px] mx-auto leading-relaxed">
              Ask the host for their Group Game code to join.
            </p>
          </div>

          <input
            type="text"
            value={joinCodeInput}
            onChange={(e) => setJoinCodeInput(formatJoinCodeInput(e.target.value))}
            maxLength={9}
            placeholder="OC-7K4M9P"
            className="w-full h-14 rounded-2xl bg-white border border-[#0f3d2e]/15 text-center font-serif text-[25px] font-bold tracking-[0.16em] text-[#0f3d2e] placeholder:text-[#0f3d2e]/25 focus:outline-none focus:border-[#0f3d2e] uppercase"
            style={{ fontFamily: "'Fraunces', Georgia, Cambria, serif" }}
          />

          {lookingUp && (
            <div className="rounded-[24px] bg-[#fffdf7] border border-[#0f3d2e]/10 p-4 animate-pulse space-y-2.5">
              <div className="h-24 rounded-2xl bg-[#0f3d2e]/10" />
              <div className="h-4 w-44 rounded bg-[#0f3d2e]/15" />
              <div className="h-3 w-32 rounded bg-[#0f3d2e]/10" />
            </div>
          )}

          {lookupError && !lookingUp && (
            <div className="rounded-2xl bg-rose-50 border border-rose-200 px-4 py-3 text-[12.5px] text-rose-700 text-center">
              {lookupError}
            </div>
          )}

          {lookupResult && !lookingUp && (
            <div className="rounded-[24px] bg-[#fffdf7] border border-[#0f3d2e]/12 overflow-hidden shadow-xs">
              <div className="relative h-28 bg-[#0f3d2e]">
                <img
                  src={resolveMediaUrl(getCourseBannerPhoto(lookupResult.course, 1))}
                  alt={lookupResult.course.name}
                  className="w-full h-full object-cover"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-[#0f3d2e]/85 via-[#0f3d2e]/20 to-transparent" />
                <span
                  className={`absolute top-3 left-3 px-2.5 py-1 rounded-full text-[10px] font-bold uppercase tracking-wider ${lookupResult.isFull
                    ? "bg-rose-600 text-white"
                    : "bg-[#c9f26b] text-[#0f3d2e]"
                    }`}
                >
                  {lookupResult.isFull
                    ? `FULL (${lookupResult.participantsCount}/${lookupResult.maxPlayers})`
                    : `${lookupResult.participantsCount} / ${lookupResult.maxPlayers} PLAYERS · ${lookupResult.spotsLeft} SPOTS LEFT`}
                </span>
              </div>
              <div className="p-4 space-y-2">
                <h3
                  className="font-serif text-[19px] font-bold text-[#0f3d2e]"
                  style={{ fontFamily: "'Fraunces', Georgia, Cambria, serif" }}
                >
                  {lookupResult.name}
                </h3>
                <p className="text-[12.5px] text-[#0f3d2e]/65 flex items-center flex-wrap gap-1.5">
                  <span>
                    Hosted by <strong className="text-[#0f3d2e]">{lookupResult.hostName}</strong>
                  </span>
                  {(Boolean(lookupResult.hostId && authenticatedPlayer?.id && lookupResult.hostId === authenticatedPlayer.id) ||
                    activeMinis.some((m) => m.id === lookupResult.id && m.isHost)) && (
                      <span className="inline-flex items-center px-2 py-0.5 rounded-full bg-[#c9f26b] border border-[#0f3d2e]/15 text-[10px] font-bold uppercase tracking-wider text-[#0f3d2e]">
                        You
                      </span>
                    )}
                </p>
                <p className="text-[12px] font-medium text-[#1f6b4f]">
                  {lookupResult.course.name} · {holesModeLabel(lookupResult.holesMode)} ·{" "}
                  {lookupResult.format === "STABLEFORD" ? "Stableford" : "Stroke Play"}
                </p>
                {lookupResult.scheduledAt && (
                  <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[#f5f1e6] border border-[#0f3d2e]/10 text-[11px] font-semibold text-[#0f3d2e]">
                    <Calendar className="w-3 h-3 text-[#1f6b4f]" />
                    <span>{formatScheduledLabel(lookupResult.scheduledAt)}</span>
                  </div>
                )}
              </div>
            </div>
          )}
        </div>

        <div className="px-4 py-3.5 bg-[#f5f1e6] border-t border-[#0f3d2e]/10 shrink-0">
          {(() => {
            const isMyCreatedTour = Boolean(
              lookupResult &&
              ((lookupResult.hostId &&
                authenticatedPlayer?.id &&
                lookupResult.hostId === authenticatedPlayer.id) ||
                activeMinis.some((m) => m.id === lookupResult.id && m.isHost)),
            );
            return (
              <button
                type="button"
                disabled={joiningMini || !lookupResult || lookupResult.isFull || isMyCreatedTour}
                onClick={() => void handleJoinMiniTournament(false)}
                className="w-full h-12 rounded-full bg-[#0f3d2e] hover:bg-[#1f6b4f] disabled:bg-[#0f3d2e]/30 disabled:text-white/80 disabled:cursor-not-allowed text-white font-semibold text-[14px] flex items-center justify-center gap-2 cursor-pointer transition-all"
              >
                {isMyCreatedTour ? (
                  <span>You Created This Tour</span>
                ) : lookupResult?.isFull ? (
                  <>
                    <Lock className="w-4 h-4" />
                    <span>Group Game Full ({lookupResult.maxPlayers}/{lookupResult.maxPlayers})</span>
                  </>
                ) : (
                  <>
                    <span>{joiningMini ? "Joining..." : "Join Group Game"}</span>
                    {!joiningMini && <ArrowRight className="w-4 h-4 text-[#c9f26b]" />}
                  </>
                )}
              </button>
            );
          })()}
        </div>

        {/* Forfeit Current Ongoing Game & Join Bottom Sheet */}
        {forfeitPrompt && forfeitPrompt.action === "join" && (
          <div className="absolute inset-0 z-50 bg-[#0f3d2e]/55 backdrop-blur-[2px] flex flex-col justify-end">
            <div className="w-full max-w-[560px] mx-auto rounded-t-[28px] bg-[#fffdf7] border-t border-[#0f3d2e]/12 shadow-2xl px-5 pt-3 pb-6 space-y-4">
              <div className="w-10 h-1.5 rounded-full bg-[#0f3d2e]/15 mx-auto" />
              <div className="flex flex-col items-center text-center">
                <div className="w-16 h-16 rounded-[24px] bg-[#c9f26b]/35 flex items-center justify-center">
                  <div className="w-12 h-12 rounded-[18px] bg-[#c9f26b] border border-[#0f3d2e]/10 flex items-center justify-center text-[#0f3d2e]">
                    <Trophy className="w-5 h-5" />
                  </div>
                </div>
                <h3
                  className="font-serif text-[19px] font-bold text-[#0f3d2e] mt-3"
                  style={{ fontFamily: "'Fraunces', Georgia, Cambria, serif" }}
                >
                  Forfeit Ongoing Game to Join?
                </h3>
                <p className="text-[13px] text-[#0f3d2e]/70 leading-relaxed mt-1.5">
                  <strong className="text-[#0f3d2e]">{forfeitPrompt.targetName}</strong> is already{" "}
                  <strong className="text-[#0f3d2e]">ongoing</strong>, and you are currently playing{" "}
                  <strong className="text-[#0f3d2e]">{currentOngoingLabel}</strong>. Forfeit your
                  current game (marked <strong className="text-[#0f3d2e]">WD</strong>) to join now?
                </p>
              </div>
              <div className="grid grid-cols-2 gap-2.5">
                <button
                  type="button"
                  disabled={joiningMini}
                  onClick={() => setForfeitPrompt(null)}
                  className="h-11 rounded-full bg-white border border-[#0f3d2e]/15 text-[#0f3d2e] text-[13px] font-semibold cursor-pointer"
                >
                  Keep Current
                </button>
                <button
                  type="button"
                  disabled={joiningMini}
                  onClick={() => void handleJoinMiniTournament(true)}
                  className="h-11 rounded-full bg-rose-600 hover:bg-rose-700 text-white text-[13px] font-semibold cursor-pointer disabled:opacity-60"
                >
                  {joiningMini ? "Joining..." : "Forfeit & Join"}
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    );
  }

  // ── SCREEN 5: MINI TOURNAMENT LIVE LOBBY & JOIN CODE ──
  if (view === "lobby" && activeMini) {
    const pct = Math.min(100, Math.round((activeMini.participantsCount / activeMini.maxPlayers) * 100));
    return (
      <div className="flex-1 flex flex-col bg-[#f5f1e6] text-[#0f3d2e] h-full overflow-hidden relative">
        <div className="flex-1 overflow-y-auto scrollbar-hide px-4 pb-8 space-y-5">
          <header className="sticky top-0 z-20 -mx-4 px-4 pt-4 pb-3 bg-[#f5f1e6]/95 backdrop-blur-md border-b border-[#0f3d2e]/10 flex items-center justify-between gap-2">
            <button
              type="button"
              onClick={() => {
                if (enteredFromExternalScreen && typeof goBack === "function") {
                  setEnteredFromExternalScreen(false);
                  goBack("my-rounds");
                } else {
                  setView("mode-picker");
                }
              }}
              className="w-11 h-11 shrink-0 aspect-square rounded-full bg-[#fffdf7] hover:bg-white border border-[#0f3d2e]/15 shadow-2xs grid place-items-center text-[#0f3d2e] active:scale-95 transition-all cursor-pointer"
              aria-label="Back"
            >
              <ArrowLeft className="w-5 h-5 stroke-[2.2]" />
            </button>
            <div className="text-center min-w-0 flex-1">
              <h1 className="text-[19px] font-bold text-[#0f3d2e] leading-tight">
                Game Lobby
              </h1>
              <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-[#1f6b4f] truncate mt-0.5">
                {activeMini.name}
              </p>
            </div>
            <div className="flex items-center gap-1.5">
              {activeMini.isHost && activeMini.status === "WAITING" && (
                <button
                  type="button"
                  onClick={() => openEditMiniTournament(activeMini)}
                  title="Edit Group Game"
                  aria-label="Edit Group Game"
                  className="w-9 h-9 rounded-full bg-[#fffdf7] hover:bg-[#c9f26b]/35 border border-[#0f3d2e]/15 grid place-items-center text-[#0f3d2e] cursor-pointer transition-colors"
                >
                  <Pencil className="w-3.5 h-3.5" />
                </button>
              )}
              <span className="px-2.5 py-1 rounded-full bg-[#c9f26b] text-[#0f3d2e] text-[10px] font-bold uppercase tracking-wider">
                {activeMini.status === "IN_PROGRESS" ? "LIVE" : activeMini.scheduledAt ? "SCHEDULED" : "WAITING"}
              </span>
            </div>
          </header>

          {/* Dark Forest Shareable Join Code Hero Card */}
          <div className="rounded-[28px] bg-[#0f3d2e] text-white p-5 text-center shadow-lg shadow-[#0f3d2e]/20">
            <span className="text-[10.5px] font-bold uppercase tracking-[0.18em] text-[#c9f26b]">
              SHAREABLE JOIN CODE
            </span>
            <div
              className="font-serif text-[32px] font-bold tracking-[0.14em] text-white leading-tight mt-2"
              style={{ fontFamily: "'Fraunces', Georgia, Cambria, serif" }}
            >
              {activeMini.joinCode}
            </div>
            {activeMini.scheduledAt && (
              <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/12 border border-white/15 text-[11px] font-semibold text-[#c9f26b] mt-2.5">
                <Calendar className="w-3.5 h-3.5" />
                <span>{formatScheduledLabel(activeMini.scheduledAt)}</span>
              </div>
            )}
            <div className="grid grid-cols-2 gap-2.5 mt-4">
              <button
                type="button"
                onClick={async () => {
                  const ok = await copyTextReliably(activeMini.joinCode);
                  showToast?.(
                    ok
                      ? `Join code ${activeMini.joinCode} copied!`
                      : `Code: ${activeMini.joinCode}`,
                    ok ? "success" : "info",
                    ok ? "COPIED" : "JOIN CODE",
                  );
                }}
                className="h-10 px-3 min-w-0 overflow-hidden rounded-full bg-[#c9f26b] hover:brightness-95 text-[#0f3d2e] text-[12.5px] font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <Copy className="w-3.5 h-3.5 shrink-0" />
                <span className="truncate">Copy Code</span>
              </button>
              <button
                type="button"
                onClick={() => setShowShareInviteSheet(true)}
                className="h-10 px-3 min-w-0 overflow-hidden rounded-full bg-white/15 hover:bg-white/25 border border-white/25 text-white text-[12.5px] font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <Share2 className="w-3.5 h-3.5 shrink-0" />
                <span className="truncate">Share Invite</span>
              </button>
            </div>
            <p className="text-[11.5px] text-white/70 mt-4 pt-3.5 border-t border-white/15">
              {activeMini.course.name} · {holesModeLabel(activeMini.holesMode)} ·{" "}
              {activeMini.format === "STABLEFORD" ? "Stableford" : "Stroke Play"}
            </p>
          </div>

          {/* Players Joined Roster */}
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-[10.5px] font-bold uppercase tracking-[0.16em] text-[#1f6b4f]">
                PLAYERS JOINED · {activeMini.participantsCount} / {activeMini.maxPlayers}
              </span>
              <button
                type="button"
                onClick={() => void refreshActiveMini()}
                className="text-[11.5px] font-semibold text-[#1f6b4f] inline-flex items-center gap-1 cursor-pointer"
              >
                <RefreshCw className={`w-3 h-3 ${refreshingLobby ? "animate-spin" : ""}`} />
                <span>Refresh</span>
              </button>
            </div>
            <div className="h-2 rounded-full bg-[#0f3d2e]/10 overflow-hidden">
              <div
                className="h-full rounded-full bg-[#009A60] transition-all duration-300"
                style={{ width: `${pct}%` }}
              />
            </div>

            <div className="space-y-2">
              {(resumingSessionId === activeMini.id || refreshingLobby) &&
                activeMini.standings.length === 0 ? (
                <div className="space-y-2.5" aria-label="Loading players">
                  <div className="flex items-center gap-2 px-1 text-[11.5px] font-medium text-[#1f6b4f]">
                    <RefreshCw className="w-3.5 h-3.5 animate-spin shrink-0" />
                    <span>Loading players in lobby...</span>
                  </div>
                  {[0, 1, 2].map((skeletonIdx) => (
                    <div
                      key={skeletonIdx}
                      className="rounded-[20px] bg-[#fffdf7] border border-[#0f3d2e]/10 p-3.5 flex items-center justify-between gap-3 animate-pulse"
                    >
                      <div className="flex items-center gap-3 min-w-0 flex-1">
                        <div className="w-10 h-10 rounded-full bg-[#0f3d2e]/12 shrink-0" />
                        <div className="space-y-1.5 flex-1 min-w-0">
                          <div className="h-3.5 w-32 rounded-md bg-[#0f3d2e]/14" />
                          <div className="h-2.5 w-16 rounded-md bg-[#0f3d2e]/8" />
                        </div>
                      </div>
                      <div className="h-6 w-14 rounded-full bg-[#0f3d2e]/10 shrink-0" />
                    </div>
                  ))}
                </div>
              ) : (
                activeMini.standings.map((p) => (
                  <button
                    key={p.participantId}
                    type="button"
                    onClick={() =>
                      ctx.openPlayerProfile?.({
                        id: p.userId,
                        name: p.name,
                        avatar: p.profilePhoto || null,
                        handicap: p.handicap,
                        club: activeMini.course?.name || "",
                      })
                    }
                    className="w-full text-left rounded-[20px] bg-[#fffdf7] border border-[#0f3d2e]/10 p-3.5 flex items-center justify-between gap-3 cursor-pointer hover:border-[#0f3d2e]/25 active:scale-[0.99] transition-all"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="w-10 h-10 rounded-full bg-[#0f3d2e] text-white text-[12px] font-bold overflow-hidden grid place-items-center shrink-0">
                        <SmartImage
                          src={p.profilePhoto || undefined}
                          alt={p.name}
                          className="w-full h-full object-cover"
                          fallback={<span>{getTwoInitials(p.name)}</span>}
                        />
                      </div>
                      <div className="min-w-0">
                        <div className="text-[14px] font-bold text-[#0f3d2e] truncate">{p.name}</div>
                        <div className="text-[11.5px] text-[#0f3d2e]/55">
                          HCP {Number(p.handicap || 0).toFixed(1)}
                        </div>
                      </div>
                    </div>
                    <span
                      className={`px-2.5 py-1 rounded-full text-[10px] font-bold uppercase tracking-wider shrink-0 ${p.isHost
                        ? "bg-[#c9f26b] text-[#0f3d2e]"
                        : "bg-[#e8f5ed] text-[#1f6b4f]"
                        }`}
                    >
                      {p.isHost ? "HOST" : "READY"}
                    </span>
                  </button>
                ))
              )}
            </div>

            {activeMini.spotsLeft > 0 && (
              <div className="rounded-2xl border border-dashed border-[#0f3d2e]/20 bg-[#fffdf7]/60 p-3.5 text-center text-[12px] text-[#0f3d2e]/65">
                Share code <strong className="text-[#0f3d2e]">{activeMini.joinCode}</strong> to
                invite up to {activeMini.spotsLeft} more{" "}
                {activeMini.spotsLeft === 1 ? "player" : "players"}.
              </div>
            )}

            {/* Slim Single-Line Created Tour Strip (Matches "1 Upcoming Mini Tour | View My Tours →" UI) */}
            <button
              type="button"
              onClick={() => switchScreen("my-rounds")}
              className="w-full px-3.5 py-2 rounded-xl bg-[#fffdf7] hover:bg-white border border-[#0f3d2e]/12 flex items-center justify-between gap-2 text-left cursor-pointer transition-colors"
            >
              <div className="flex items-center gap-2 min-w-0">
                <Trophy className="w-3.5 h-3.5 text-[#1f6b4f] shrink-0" />
                <span className="text-[12px] font-medium text-[#0f3d2e] truncate">
                  {activeMini.isHost ? "You created this tour" : "Saved in your schedule"}
                </span>
              </div>
              <span className="ml-auto inline-flex items-center gap-1 text-[12px] font-semibold text-[#1f6b4f] underline underline-offset-2 shrink-0 text-right">
                <span>View in Upcomings</span>
                <ArrowRight className="w-3 h-3" />
              </span>
            </button>
          </div>
        </div>

        <div className="px-4 py-3.5 bg-[#f5f1e6] border-t border-[#0f3d2e]/10 shrink-0">
          {activeMini.isHost || activeMini.status === "IN_PROGRESS" ? (() => {
            const needsMorePlayers =
              activeMini.status === "WAITING" && activeMini.participantsCount < 2;
            return (
              <div className="space-y-1.5">
                {needsMorePlayers && (
                  <p className="text-[11px] font-medium text-[#1f6b4f] text-center">
                    Invite at least 1 more player (2+ required to start)
                  </p>
                )}
                <button
                  type="button"
                  disabled={startingRound || needsMorePlayers}
                  onClick={() => {
                    if (activeMini.status === "IN_PROGRESS") {
                      void handleStartMiniRound(false);
                    } else {
                      setShowStartMiniConfirm(true);
                    }
                  }}
                  className="w-full h-12 rounded-full bg-[#0f3d2e] hover:bg-[#1f6b4f] disabled:bg-[#0f3d2e]/30 disabled:text-white/80 disabled:cursor-not-allowed text-white font-semibold text-[14px] flex items-center justify-center gap-2 cursor-pointer transition-all"
                >
                  <span>
                    {startingRound
                      ? "Launching..."
                      : activeMini.status === "IN_PROGRESS"
                        ? "Open Live Scorecard"
                        : needsMorePlayers
                          ? `Need 2+ Players to Start (${activeMini.participantsCount} joined)`
                          : "Start Group Game"}
                  </span>
                  {!needsMorePlayers && <ArrowRight className="w-4 h-4 text-[#c9f26b]" />}
                </button>
              </div>
            );
          })() : (
            <div className="flex items-center justify-between gap-2 flex-nowrap">
              <span className="text-[12.5px] font-medium text-[#0f3d2e]/70 truncate whitespace-nowrap min-w-0">
                Waiting for host to tee off...
              </span>
              <button
                type="button"
                onClick={() => setShowRemoveRegConfirm(true)}
                className="px-4 py-2 rounded-full bg-white hover:bg-rose-50 border border-[#0f3d2e]/15 text-[12px] font-semibold text-rose-600 cursor-pointer transition-colors shrink-0 whitespace-nowrap"
              >
                Remove Me
              </button>
            </div>
          )}
        </div>

        {/* Share Invite Bottom Sheet */}
        {showShareInviteSheet && (
          <div className="absolute inset-0 z-50 bg-[#0f3d2e]/55 backdrop-blur-[2px] flex flex-col justify-end">
            <div className="w-full max-w-[560px] mx-auto rounded-t-[28px] bg-[#fffdf7] border-t border-[#0f3d2e]/12 shadow-2xl overflow-hidden">
              <div className="pt-3 pb-1 flex justify-center">
                <div className="w-10 h-1.5 rounded-full bg-[#0f3d2e]/15" />
              </div>
              <div className="px-5 pt-2 pb-3 border-b border-[#0f3d2e]/10 flex items-center justify-between">
                <div>
                  <div className="text-[10px] font-bold uppercase tracking-[0.16em] text-[#1f6b4f]">
                    SHARE GROUP GAME
                  </div>
                  <h3
                    className="font-serif text-[18px] font-bold text-[#0f3d2e] leading-tight mt-0.5"
                    style={{ fontFamily: "'Fraunces', Georgia, Cambria, serif" }}
                  >
                    {activeMini.name}
                  </h3>
                </div>
                <button
                  type="button"
                  onClick={() => setShowShareInviteSheet(false)}
                  aria-label="Close share sheet"
                  className="w-9 h-9 rounded-full bg-[#f5f1e6] border border-[#0f3d2e]/10 flex items-center justify-center text-[#0f3d2e] cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="p-5 space-y-4">
                {/* QR Code & Join Code Card */}
                <div className="rounded-[22px] bg-[#f5f1e6] border border-[#0f3d2e]/10 p-4 flex flex-col items-center text-center">
                  {shareInviteQrUrl ? (
                    <div className="w-[152px] h-[152px] rounded-2xl bg-white p-2 border border-[#0f3d2e]/10 shadow-2xs flex items-center justify-center">
                      <img
                        src={shareInviteQrUrl}
                        alt={`QR Code for ${activeMini.joinCode}`}
                        className="w-full h-full object-contain"
                      />
                    </div>
                  ) : (
                    <div className="w-[152px] h-[152px] rounded-2xl bg-white border border-[#0f3d2e]/10 animate-pulse" />
                  )}
                  <span className="text-[10px] font-bold uppercase tracking-[0.18em] text-[#1f6b4f] mt-3">
                    JOIN CODE
                  </span>
                  <div
                    className="font-serif text-[28px] font-bold tracking-[0.14em] text-[#0f3d2e] leading-none mt-1"
                    style={{ fontFamily: "'Fraunces', Georgia, Cambria, serif" }}
                  >
                    {activeMini.joinCode}
                  </div>
                  <p className="text-[11.5px] text-[#0f3d2e]/65 mt-1">
                    {activeMini.course.name} · {holesModeLabel(activeMini.holesMode)}
                  </p>
                </div>

                {/* Action Buttons */}
                <div className="space-y-2.5">
                  {typeof ctx?.openRichShare === "function" && (
                    <button
                      type="button"
                      onClick={() => {
                        const inviteText = `Join my Openclub Golf Group Game "${activeMini.name}" at ${activeMini.course.name}! Use join code: ${activeMini.joinCode}`;
                        setShowShareInviteSheet(false);
                        ctx.openRichShare({
                          eyebrow: "GROUP GAME INVITE",
                          title: activeMini.name,
                          subtitle: `${activeMini.course.name} · ${holesModeLabel(activeMini.holesMode)}`,
                          heroLabel: "JOIN CODE",
                          heroValue: activeMini.joinCode,
                          qrDataUrl: shareInviteQrUrl || null,
                          details: [
                            { label: "Course", value: activeMini.course.name },
                            { label: "Format", value: activeMini.format === "STABLEFORD" ? "Stableford" : "Stroke Play" },
                          ],
                          shareText: inviteText,
                          fileNameBase: `OpenclubGolf-Invite-${activeMini.joinCode}`,
                        });
                      }}
                      className="w-full h-11 rounded-full bg-[#c9f26b] hover:brightness-95 text-[#0f3d2e] text-[13px] font-bold flex items-center justify-center gap-2 cursor-pointer transition-all"
                    >
                      <Share2 className="w-4 h-4" />
                      <span>Share Invite Card (Image / PDF)</span>
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={async () => {
                      const inviteText = `Join my Openclub Golf Group Game "${activeMini.name}" at ${activeMini.course.name}! Use join code: ${activeMini.joinCode}`;
                      const ok = await copyTextReliably(inviteText);
                      showToast?.(
                        ok
                          ? "Invite message & join code copied!"
                          : `Share code: ${activeMini.joinCode}`,
                        ok ? "success" : "info",
                        ok ? "COPIED" : "JOIN CODE",
                      );
                      if (ok) setShowShareInviteSheet(false);
                    }}
                    className="w-full h-11 rounded-full bg-white hover:bg-[#f5f1e6] border border-[#0f3d2e]/15 text-[#0f3d2e] text-[13px] font-semibold flex items-center justify-center gap-2 cursor-pointer transition-colors"
                  >
                    <Copy className="w-4 h-4 text-[#1f6b4f]" />
                    <span>Copy Invite Message</span>
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Start Mini Tournament Confirmation Bottom Sheet (Host) */}
        {showStartMiniConfirm && (
          <div className="absolute inset-0 z-50 bg-[#0f3d2e]/55 backdrop-blur-[2px] flex flex-col justify-end">
            <div className="w-full max-w-[560px] mx-auto rounded-t-[28px] bg-[#fffdf7] border-t border-[#0f3d2e]/12 shadow-2xl px-5 pt-3 pb-6 space-y-4">
              <div className="w-10 h-1.5 rounded-full bg-[#0f3d2e]/15 mx-auto" />
              <div className="flex flex-col items-center text-center">
                <div className="w-16 h-16 rounded-[24px] bg-[#c9f26b]/35 flex items-center justify-center">
                  <div className="w-12 h-12 rounded-[18px] bg-[#c9f26b] border border-[#0f3d2e]/10 flex items-center justify-center text-[#0f3d2e]">
                    <Trophy className="w-5 h-5" />
                  </div>
                </div>
                <h3
                  className="font-serif text-[19px] font-bold text-[#0f3d2e] mt-3"
                  style={{ fontFamily: "'Fraunces', Georgia, Cambria, serif" }}
                >
                  Start Group Game?
                </h3>
                <p className="text-[13px] text-[#0f3d2e]/70 leading-relaxed mt-1.5">
                  Launch <strong className="text-[#0f3d2e]">{activeMini.name}</strong> at{" "}
                  <strong className="text-[#0f3d2e]">{activeMini.course.name}</strong> with{" "}
                  <strong className="text-[#0f3d2e]">
                    {activeMini.participantsCount}{" "}
                    {activeMini.participantsCount === 1 ? "player" : "players"}
                  </strong>{" "}
                  joined? Group game settings will lock once live scoring begins.
                </p>
              </div>
              <div className="grid grid-cols-2 gap-2.5">
                <button
                  type="button"
                  disabled={startingRound}
                  onClick={() => setShowStartMiniConfirm(false)}
                  className="h-11 rounded-full bg-white border border-[#0f3d2e]/15 text-[#0f3d2e] text-[13px] font-semibold cursor-pointer"
                >
                  Not Yet
                </button>
                <button
                  type="button"
                  disabled={startingRound}
                  onClick={() => void handleStartMiniRound(false)}
                  className="h-11 rounded-full bg-[#0f3d2e] hover:bg-[#1f6b4f] text-white text-[13px] font-semibold cursor-pointer disabled:opacity-60"
                >
                  {startingRound ? "Starting..." : "Start Group Game"}
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Remove my Registration Confirmation Bottom Sheet (Player) */}
        {showRemoveRegConfirm && (
          <div className="absolute inset-0 z-50 bg-[#0f3d2e]/55 backdrop-blur-[2px] flex flex-col justify-end">
            <div className="w-full max-w-[560px] mx-auto rounded-t-[28px] bg-[#fffdf7] border-t border-[#0f3d2e]/12 shadow-2xl px-5 pt-3 pb-6 space-y-4">
              <div className="w-10 h-1.5 rounded-full bg-[#0f3d2e]/15 mx-auto" />
              <div className="flex flex-col items-center text-center">
                <div className="w-16 h-16 rounded-[24px] bg-[#c9f26b]/35 flex items-center justify-center">
                  <div className="w-12 h-12 rounded-[18px] bg-[#c9f26b] border border-[#0f3d2e]/10 flex items-center justify-center text-[#0f3d2e]">
                    <X className="w-5 h-5 stroke-[2.5]" />
                  </div>
                </div>
                <h3
                  className="font-serif text-[19px] font-bold text-[#0f3d2e] mt-3"
                  style={{ fontFamily: "'Fraunces', Georgia, Cambria, serif" }}
                >
                  Remove Your Registration?
                </h3>
                <p className="text-[13px] text-[#0f3d2e]/70 leading-relaxed mt-1.5">
                  You will be removed from{" "}
                  <strong className="text-[#0f3d2e]">{activeMini.name}</strong>. Your spot will
                  reopen for other players and the host will be notified.
                </p>
              </div>
              <div className="grid grid-cols-2 gap-2.5">
                <button
                  type="button"
                  disabled={removingReg}
                  onClick={() => setShowRemoveRegConfirm(false)}
                  className="h-11 rounded-full bg-white border border-[#0f3d2e]/15 text-[#0f3d2e] text-[13px] font-semibold cursor-pointer"
                >
                  Keep Spot
                </button>
                <button
                  type="button"
                  disabled={removingReg}
                  onClick={() => void handleConfirmRemoveRegistration()}
                  className="h-11 rounded-full bg-rose-600 hover:bg-rose-700 text-white text-[13px] font-semibold cursor-pointer disabled:opacity-60"
                >
                  {removingReg ? "Removing..." : "Remove Registration"}
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Forfeit Current Ongoing Game & Start Tour Bottom Sheet */}
        {forfeitPrompt && forfeitPrompt.action === "start" && (
          <div className="absolute inset-0 z-50 bg-[#0f3d2e]/55 backdrop-blur-[2px] flex flex-col justify-end">
            <div className="w-full max-w-[560px] mx-auto rounded-t-[28px] bg-[#fffdf7] border-t border-[#0f3d2e]/12 shadow-2xl px-5 pt-3 pb-6 space-y-4">
              <div className="w-10 h-1.5 rounded-full bg-[#0f3d2e]/15 mx-auto" />
              <div className="flex flex-col items-center text-center">
                <div className="w-16 h-16 rounded-[24px] bg-[#c9f26b]/35 flex items-center justify-center">
                  <div className="w-12 h-12 rounded-[18px] bg-[#c9f26b] border border-[#0f3d2e]/10 flex items-center justify-center text-[#0f3d2e]">
                    <Trophy className="w-5 h-5" />
                  </div>
                </div>
                <h3
                  className="font-serif text-[19px] font-bold text-[#0f3d2e] mt-3"
                  style={{ fontFamily: "'Fraunces', Georgia, Cambria, serif" }}
                >
                  Forfeit Ongoing Game to Start?
                </h3>
                <p className="text-[13px] text-[#0f3d2e]/70 leading-relaxed mt-1.5">
                  You are currently playing{" "}
                  <strong className="text-[#0f3d2e]">{currentOngoingLabel}</strong>. Forfeit your
                  current game to launch{" "}
                  <strong className="text-[#0f3d2e]">{forfeitPrompt.targetName}</strong> now?
                </p>
              </div>
              <div className="grid grid-cols-2 gap-2.5">
                <button
                  type="button"
                  disabled={startingRound}
                  onClick={() => setForfeitPrompt(null)}
                  className="h-11 rounded-full bg-white border border-[#0f3d2e]/15 text-[#0f3d2e] text-[13px] font-semibold cursor-pointer"
                >
                  Keep Current
                </button>
                <button
                  type="button"
                  disabled={startingRound}
                  onClick={() => void handleStartMiniRound(true)}
                  className="h-11 rounded-full bg-rose-600 hover:bg-rose-700 text-white text-[13px] font-semibold cursor-pointer disabled:opacity-60"
                >
                  {startingRound ? "Starting..." : "Forfeit & Start"}
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    );
  }

  // ── SCREEN 4: CREATE / EDIT MINI TOURNAMENT ──
  if (view === "create-mini") {
    const isEditing = Boolean(editingMiniId);
    const minPlayersAllowed =
      isEditing && activeMini ? Math.max(2, activeMini.participantsCount) : 2;
    const isScheduleValid =
      miniScheduleMode === "now" ||
      (Boolean(miniScheduleDate.trim()) && Boolean(miniScheduleTime.trim()));
    const isMiniFormValid =
      miniName.trim().length >= 2 &&
      Boolean(miniCourse?.id) &&
      Boolean(miniHolesMode) &&
      Boolean(miniFormat) &&
      miniMaxPlayers >= minPlayersAllowed &&
      miniMaxPlayers <= 80 &&
      isScheduleValid;

    return (
      <div className="flex-1 flex flex-col bg-[#f5f1e6] text-[#0f3d2e] h-full overflow-hidden relative">
        <div className="flex-1 overflow-y-auto scrollbar-hide px-4 pt-5 pb-8 space-y-4">
          <header className="flex items-center justify-between">
            <button
              type="button"
              onClick={() => {
                if (isEditing && activeMini) {
                  setEditingMiniId(null);
                  setView("lobby");
                } else {
                  setView("mode-picker");
                }
              }}
              className="w-11 h-11 shrink-0 aspect-square rounded-full bg-[#fffdf7] hover:bg-white border border-[#0f3d2e]/15 shadow-2xs grid place-items-center text-[#0f3d2e] active:scale-95 transition-all cursor-pointer"
              aria-label="Back"
            >
              <ArrowLeft className="w-5 h-5 stroke-[2.2]" />
            </button>
            <div className="text-center">
              <h1
                className="font-serif text-[19px] font-bold text-[#0f3d2e]"
                style={{ fontFamily: "'Fraunces', Georgia, Cambria, serif" }}
              >
                {isEditing ? "Edit Group Game" : "Group Game"}
              </h1>
              <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-[#1f6b4f]">
                {isEditing ? "UPDATE EVENT DETAILS" : "CREATE GROUP GAME"}
              </p>
            </div>
            <div className="w-10" />
          </header>

          {/* Live Photo Preview Banner */}
          <div className="relative h-32 rounded-[24px] overflow-hidden bg-[#0f3d2e]">
            <img
              src={resolveMediaUrl(getCourseBannerPhoto(miniCourse, 0))}
              alt={miniCourse?.name || "Golf Course"}
              className="w-full h-full object-cover"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-[#0f3d2e]/90 via-[#0f3d2e]/30 to-transparent" />
            <span className="absolute top-3 right-3 px-2.5 py-1 rounded-full bg-[#c9f26b] text-[#0f3d2e] text-[10px] font-bold uppercase tracking-wider">
              FREE · MAX {miniMaxPlayers}
            </span>
            <div className="absolute bottom-3 left-4 right-4 text-white">
              <h2
                className="font-serif text-[18px] font-bold leading-tight truncate"
                style={{ fontFamily: "'Fraunces', Georgia, Cambria, serif" }}
              >
                {miniName.trim() || "Untitled Group Game"}
              </h2>
              <p className="text-[11.5px] text-white/75 truncate mt-0.5">
                {miniCourse?.name || "Select a golf course"} · {holesModeLabel(miniHolesMode)}
              </p>
            </div>
          </div>

          {/* Form Card */}
          <div className="rounded-[24px] bg-[#fffdf7] border border-[#0f3d2e]/10 p-4 space-y-4">
            <div>
              <label className="block text-[10.5px] font-bold uppercase tracking-[0.14em] text-[#1f6b4f] mb-1.5">
                GROUP GAME NAME
              </label>
              <input
                type="text"
                value={miniName}
                onChange={(e) => setMiniName(e.target.value)}
                placeholder="Monthly Medal Competition"
                className="w-full h-11 rounded-xl bg-white border border-[#0f3d2e]/12 px-3.5 text-[13.5px] text-[#0f3d2e] placeholder:text-[#0f3d2e]/35 focus:outline-none focus:border-[#0f3d2e]"
              />
            </div>

            <div>
              <label className="block text-[10.5px] font-bold uppercase tracking-[0.14em] text-[#1f6b4f] mb-1.5">
                GOLF COURSE
              </label>
              <button
                type="button"
                onClick={() => {
                  setCoursePickerFor("mini");
                  setCourseSearch("");
                  setView("select-course");
                }}
                className="w-full rounded-xl bg-white border border-[#0f3d2e]/12 p-3 flex items-center justify-between gap-3 text-left cursor-pointer hover:border-[#0f3d2e]/35"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-10 h-10 rounded-full bg-white border border-[#0f3d2e]/12 overflow-hidden grid place-items-center font-serif font-bold text-[12px] text-[#0f3d2e] shrink-0 p-1">
                    <SmartImage
                      src={miniCourse?.clubLogo || miniCourse?.coverImage || undefined}
                      alt={miniCourse?.name || "Club"}
                      className="w-full h-full object-contain"
                      fallback={<span>{getTwoInitials(miniCourse?.name || "GC")}</span>}
                    />
                  </div>
                  <div className="min-w-0">
                    <div className="text-[13.5px] font-bold text-[#0f3d2e] truncate">
                      {miniCourse?.name || "Choose golf course"}
                    </div>
                    <div className="text-[11.5px] text-[#0f3d2e]/55 truncate">
                      {miniCourse?.location || "Tap to browse courses"}
                    </div>
                  </div>
                </div>
                <ChevronRight className="w-4 h-4 text-[#0f3d2e]/40 shrink-0" />
              </button>
            </div>

            <div>
              <label className="block text-[10.5px] font-bold uppercase tracking-[0.14em] text-[#1f6b4f] mb-1.5">
                ROUND LENGTH
              </label>
              <div className="grid grid-cols-3 gap-2">
                {(
                  [
                    { id: "FULL_18", label: "Full 18" },
                    { id: "FRONT_9", label: "Front 9" },
                    { id: "BACK_9", label: "Back 9" },
                  ] as const
                ).map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setMiniHolesMode(opt.id)}
                    className={`h-10 rounded-full text-[12px] font-semibold border cursor-pointer transition-all ${miniHolesMode === opt.id
                      ? "bg-[#0f3d2e] border-[#0f3d2e] text-white"
                      : "bg-white border-[#0f3d2e]/12 text-[#0f3d2e]/75"
                      }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label className="block text-[10.5px] font-bold uppercase tracking-[0.14em] text-[#1f6b4f] mb-1.5">
                SCORING FORMAT
              </label>
              <div className="grid grid-cols-2 gap-2">
                {(
                  [
                    { id: "STROKE_PLAY", label: "Stroke Play", Icon: Flag },
                    { id: "STABLEFORD", label: "Stableford", Icon: Award },
                  ] as const
                ).map(({ id, label, Icon }) => (
                  <button
                    key={id}
                    type="button"
                    onClick={() => setMiniFormat(id)}
                    className={`h-10 px-3 min-w-0 overflow-hidden rounded-full text-[12px] font-semibold border cursor-pointer transition-all inline-flex items-center justify-center gap-1.5 ${miniFormat === id
                      ? "bg-[#0f3d2e] border-[#0f3d2e] text-white"
                      : "bg-white border-[#0f3d2e]/12 text-[#0f3d2e]/75"
                      }`}
                  >
                    <Icon
                      className={`w-3.5 h-3.5 shrink-0 ${miniFormat === id ? "text-[#c9f26b]" : "text-[#1f6b4f]"
                        }`}
                    />
                    <span className="truncate">{label}</span>
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label className="block text-[10.5px] font-bold uppercase tracking-[0.14em] text-[#1f6b4f] mb-1.5">
                PLAYER LIMIT (MAX 80)
              </label>
              <div className="rounded-xl bg-white border border-[#0f3d2e]/12 px-3.5 py-2.5 flex items-center justify-between">
                <button
                  type="button"
                  disabled={miniMaxPlayers <= minPlayersAllowed}
                  onClick={() => setMiniMaxPlayers((n) => Math.max(minPlayersAllowed, n - 1))}
                  className="w-9 h-9 rounded-full bg-[#f5f1e6] disabled:opacity-35 grid place-items-center text-[#0f3d2e] cursor-pointer"
                >
                  <Minus className="w-4 h-4" />
                </button>
                <span
                  className="font-serif text-[18px] font-bold text-[#0f3d2e]"
                  style={{ fontFamily: "'Fraunces', Georgia, Cambria, serif" }}
                >
                  {miniMaxPlayers} Players
                </span>
                <button
                  type="button"
                  disabled={miniMaxPlayers >= 80}
                  onClick={() => setMiniMaxPlayers((n) => Math.min(80, n + 1))}
                  className="w-9 h-9 rounded-full bg-[#0f3d2e] disabled:opacity-35 grid place-items-center text-[#c9f26b] cursor-pointer"
                >
                  <Plus className="w-4 h-4" />
                </button>
              </div>
              <div className="flex items-center gap-1.5 mt-2">
                {[4, 8, 16, 32, 80].map((preset) => {
                  const disabledPreset = preset < minPlayersAllowed;
                  const activePreset = miniMaxPlayers === preset;
                  return (
                    <button
                      key={preset}
                      type="button"
                      disabled={disabledPreset}
                      onClick={() => setMiniMaxPlayers(preset)}
                      className={`flex-1 h-8 rounded-full text-[11px] font-bold border transition-all cursor-pointer disabled:opacity-35 disabled:cursor-not-allowed ${activePreset
                        ? "bg-[#0f3d2e] border-[#0f3d2e] text-[#c9f26b]"
                        : "bg-white border-[#0f3d2e]/12 text-[#0f3d2e]/75 hover:border-[#0f3d2e]/30"
                        }`}
                    >
                      {preset}
                    </button>
                  );
                })}
              </div>
              <p className="text-[11px] text-[#0f3d2e]/55 mt-1.5">
                Minimum {minPlayersAllowed}, maximum 80 players per Group Game.
              </p>
            </div>

            {/* Schedule: Start Now vs Schedule for Later */}
            <div>
              <label className="block text-[10.5px] font-bold uppercase tracking-[0.14em] text-[#1f6b4f] mb-1.5">
                TEE-OFF SCHEDULE
              </label>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setMiniScheduleMode("now")}
                  className={`h-10 px-3 min-w-0 overflow-hidden rounded-full text-[12px] font-semibold border cursor-pointer transition-all inline-flex items-center justify-center gap-1.5 ${miniScheduleMode === "now"
                    ? "bg-[#0f3d2e] border-[#0f3d2e] text-white"
                    : "bg-white border-[#0f3d2e]/12 text-[#0f3d2e]/75"
                    }`}
                >
                  <Clock className={`w-3.5 h-3.5 shrink-0 ${miniScheduleMode === "now" ? "text-[#c9f26b]" : "text-[#1f6b4f]"}`} />
                  <span className="truncate">Start Now</span>
                </button>
                <button
                  type="button"
                  onClick={() => setMiniScheduleMode("later")}
                  className={`h-10 px-3 min-w-0 overflow-hidden rounded-full text-[12px] font-semibold border cursor-pointer transition-all inline-flex items-center justify-center gap-1.5 ${miniScheduleMode === "later"
                    ? "bg-[#0f3d2e] border-[#0f3d2e] text-white"
                    : "bg-white border-[#0f3d2e]/12 text-[#0f3d2e]/75"
                    }`}
                >
                  <Calendar className={`w-3.5 h-3.5 shrink-0 ${miniScheduleMode === "later" ? "text-[#c9f26b]" : "text-[#1f6b4f]"}`} />
                  <span className="truncate">Schedule Later</span>
                </button>
              </div>
              {miniScheduleMode === "later" && (() => {
                const today = new Date();
                const todayY = today.getFullYear();
                const todayM = today.getMonth();
                const todayD = today.getDate();
                const todayKey = `${todayY}-${String(todayM + 1).padStart(2, "0")}-${String(todayD).padStart(2, "0")}`;

                const year = miniCalMonth.getFullYear();
                const month = miniCalMonth.getMonth();
                const firstDayOfWeek = new Date(year, month, 1).getDay();
                const daysInMonth = new Date(year, month + 1, 0).getDate();
                const isCurrentMonth = year === todayY && month === todayM;
                const monthLabel = miniCalMonth.toLocaleDateString("en-US", {
                  month: "long",
                  year: "numeric",
                });

                const cells: (number | null)[] = [];
                for (let i = 0; i < firstDayOfWeek; i++) cells.push(null);
                for (let d = 1; d <= daysInMonth; d++) cells.push(d);

                return (
                  <div className="mt-3 space-y-2">
                    {/* Conventional Monthly Calendar */}
                    <div className="rounded-2xl bg-white border border-[#0f3d2e]/12 p-3.5">
                      <div className="flex items-center justify-between mb-3">
                        <button
                          type="button"
                          disabled={isCurrentMonth}
                          onClick={() => setMiniCalMonth(new Date(year, month - 1, 1))}
                          aria-label="Previous month"
                          className="w-8 h-8 rounded-full bg-[#f5f1e6] border border-[#0f3d2e]/10 flex items-center justify-center text-[#0f3d2e] disabled:opacity-30 cursor-pointer disabled:cursor-not-allowed"
                        >
                          <ChevronLeft className="w-4 h-4" />
                        </button>
                        <span className="text-[13.5px] font-semibold text-[#0f3d2e]">
                          {monthLabel}
                        </span>
                        <button
                          type="button"
                          onClick={() => setMiniCalMonth(new Date(year, month + 1, 1))}
                          aria-label="Next month"
                          className="w-8 h-8 rounded-full bg-[#f5f1e6] border border-[#0f3d2e]/10 flex items-center justify-center text-[#0f3d2e] cursor-pointer"
                        >
                          <ChevronRight className="w-4 h-4" />
                        </button>
                      </div>

                      <div className="grid grid-cols-7 gap-1 text-center mb-1.5">
                        {["Su", "Mo", "Tu", "We", "Th", "Fr", "Sa"].map((wk) => (
                          <span
                            key={wk}
                            className="text-[10px] font-bold uppercase tracking-wider text-[#1f6b4f]/70 py-1"
                          >
                            {wk}
                          </span>
                        ))}
                      </div>

                      <div className="grid grid-cols-7 gap-1">
                        {cells.map((day, idx) => {
                          if (!day) return <div key={`empty-${idx}`} className="h-8" />;
                          const cellKey = `${year}-${String(month + 1).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
                          const isPast =
                            year < todayY ||
                            (year === todayY && month < todayM) ||
                            (year === todayY && month === todayM && day < todayD);
                          const isSelected = miniScheduleDate === cellKey;
                          const isToday = cellKey === todayKey;
                          return (
                            <button
                              key={cellKey}
                              type="button"
                              disabled={isPast}
                              onClick={() => {
                                setMiniScheduleDate(cellKey);
                                if (cellKey === todayKey && miniScheduleTime) {
                                  const [hh, mm] = miniScheduleTime.split(":").map(Number);
                                  const slotMins = (hh || 0) * 60 + (mm || 0);
                                  const nowMins = today.getHours() * 60 + today.getMinutes();
                                  if (slotMins <= nowMins) {
                                    const firstFuture = MINI_TEE_TIME_SLOTS.find((s) => {
                                      const [sh, sm] = s.value.split(":").map(Number);
                                      return sh * 60 + sm > nowMins;
                                    });
                                    setMiniScheduleTime(firstFuture?.value || "");
                                  }
                                } else if (!miniScheduleTime) {
                                  setMiniScheduleTime("08:00");
                                }
                              }}
                              className={`h-8 rounded-full text-[12px] font-semibold transition-all cursor-pointer disabled:opacity-25 disabled:cursor-not-allowed ${isSelected
                                ? "bg-[#0f3d2e] text-white shadow-xs ring-2 ring-[#c9f26b]"
                                : isToday
                                  ? "bg-[#c9f26b]/45 text-[#0f3d2e] font-bold"
                                  : "text-[#0f3d2e] hover:bg-[#f5f1e6]"
                                }`}
                            >
                              {day}
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    {/* 12-Hour AM/PM Tee-Off Time Picker */}
                    <div className="rounded-2xl bg-white border border-[#0f3d2e]/12 p-3.5 space-y-2">
                      <div className="flex items-center justify-between">
                        <span className="text-[10px] font-bold uppercase tracking-[0.14em] text-[#1f6b4f]">
                          TEE-OFF TIME
                        </span>
                        {miniScheduleTime && (
                          <span className="text-[11px] font-semibold text-[#0f3d2e]">
                            {MINI_TEE_TIME_SLOTS.find((s) => s.value === miniScheduleTime)?.label ||
                              miniScheduleTime}
                          </span>
                        )}
                      </div>
                      <div className="grid grid-cols-3 gap-1.5">
                        {MINI_TEE_TIME_SLOTS.map((slot) => {
                          const [sh, sm] = slot.value.split(":").map(Number);
                          const isPastToday =
                            miniScheduleDate === todayKey &&
                            sh * 60 + sm <= today.getHours() * 60 + today.getMinutes();
                          const activeSlot = miniScheduleTime === slot.value;
                          return (
                            <button
                              key={slot.value}
                              type="button"
                              disabled={isPastToday}
                              onClick={() => setMiniScheduleTime(slot.value)}
                              className={`h-8 rounded-full text-[11.5px] font-semibold border transition-all cursor-pointer disabled:opacity-30 disabled:cursor-not-allowed ${activeSlot
                                ? "bg-[#0f3d2e] border-[#0f3d2e] text-[#c9f26b]"
                                : "bg-[#f5f1e6]/60 border-[#0f3d2e]/10 text-[#0f3d2e] hover:border-[#0f3d2e]/30"
                                }`}
                            >
                              {slot.label}
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    {miniScheduleDate && miniScheduleTime ? (
                      <p className="text-[11.5px] font-semibold text-[#1f6b4f] px-1">
                        Scheduled for{" "}
                        {formatScheduledLabel(`${miniScheduleDate}T${miniScheduleTime}:00`)}
                      </p>
                    ) : (
                      <p className="text-[11px] text-[#0f3d2e]/55 px-1">
                        Select both a group game date and tee-off time above.
                      </p>
                    )}
                  </div>
                );
              })()}
            </div>

            {/* Friendly Event Non-Handicap Notice */}
            <div className="rounded-2xl bg-[#f5f1e6] border border-[#0f3d2e]/10 p-3 flex items-start gap-2.5">
              <div className="w-7 h-7 rounded-xl bg-[#c9f26b] border border-[#0f3d2e]/10 grid place-items-center text-[#0f3d2e] shrink-0">
                <Info className="w-3.5 h-3.5" />
              </div>
              <p className="text-[11.5px] text-[#0f3d2e]/70 leading-relaxed">
                Friendly Event — saved automatically to{" "}
                <button
                  type="button"
                  onClick={() => switchScreen("my-rounds")}
                  className="font-bold text-[#0f3d2e] underline underline-offset-2 cursor-pointer"
                >
                  Upcoming Rounds
                </button>{" "}
                with live leaderboard &amp; scorecard history (does not affect your official WHS
                Handicap Index).
              </p>
            </div>
          </div>
        </div>

        <div className="px-4 py-3.5 bg-[#f5f1e6] border-t border-[#0f3d2e]/10 shrink-0">
          <button
            type="button"
            disabled={creatingMini || !isMiniFormValid}
            onClick={() => void handleCreateMiniTournament()}
            className="w-full h-12 rounded-full bg-[#0f3d2e] hover:bg-[#1f6b4f] disabled:bg-[#0f3d2e]/30 disabled:text-white/75 disabled:cursor-not-allowed text-white font-semibold text-[14px] flex items-center justify-center gap-2 cursor-pointer transition-all"
          >
            <span>
              {creatingMini
                ? isEditing
                  ? "Saving Changes..."
                  : "Creating..."
                : isEditing
                  ? "Save Changes"
                  : "Create & Get Join Code"}
            </span>
            {!creatingMini && (
              <ArrowRight
                className={`w-4 h-4 ${isMiniFormValid ? "text-[#c9f26b]" : "text-white/50"}`}
              />
            )}
          </button>
        </div>
      </div>
    );
  }

  // ── SCREEN 3: NORMAL GAME — ROUND SETUP (CHOOSE HOLES) ──
  if (view === "round-setup" && selectedCourse) {
    return (
      <div className="flex-1 flex flex-col bg-[#f5f1e6] text-[#0f3d2e] h-full overflow-hidden relative">
        <div className="flex-1 overflow-y-auto scrollbar-hide px-4 pt-5 pb-8 space-y-5">
          <header className="flex items-center justify-between">
            <button
              type="button"
              onClick={() => setView("select-course")}
              className="w-11 h-11 shrink-0 aspect-square rounded-full bg-[#fffdf7] hover:bg-white border border-[#0f3d2e]/15 shadow-2xs grid place-items-center text-[#0f3d2e] active:scale-95 transition-all cursor-pointer"
              aria-label="Back"
            >
              <ArrowLeft className="w-5 h-5 stroke-[2.2]" />
            </button>
            <div className="text-center">
              <h1
                className="font-serif text-[19px] font-bold text-[#0f3d2e]"
                style={{ fontFamily: "'Fraunces', Georgia, Cambria, serif" }}
              >
                Round Setup
              </h1>
              <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-[#1f6b4f]">
                STEP 2 OF 2 · CHOOSE HOLES
              </p>
            </div>
            <div className="w-10" />
          </header>

          {/* Selected Course Banner with Real Photo + Club Logo */}
          <div className="relative h-36 rounded-[24px] overflow-hidden bg-[#0f3d2e]">
            <img
              src={resolveMediaUrl(getCourseBannerPhoto(selectedCourse, 0))}
              alt={selectedCourse.name}
              className="w-full h-full object-cover"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-[#0f3d2e]/90 via-[#0f3d2e]/25 to-transparent" />
            <div className="absolute bottom-3.5 left-4 right-4 flex items-center gap-3 text-white">
              <div className="w-11 h-11 rounded-full bg-white border-2 border-[#c9f26b] overflow-hidden grid place-items-center font-serif font-bold text-[#0f3d2e] text-[13px] shrink-0 p-1">
                <SmartImage
                  src={selectedCourse.clubLogo || selectedCourse.coverImage || undefined}
                  alt={selectedCourse.name}
                  className="w-full h-full object-contain"
                  fallback={<span>{getTwoInitials(selectedCourse.name)}</span>}
                />
              </div>
              <div className="min-w-0">
                <h2
                  className="font-serif text-[18px] font-bold leading-tight truncate"
                  style={{ fontFamily: "'Fraunces', Georgia, Cambria, serif" }}
                >
                  {selectedCourse.name}
                </h2>
                <p className="text-[12px] text-white/75 truncate">
                  {selectedCourse.location} · Par {selectedCourse.par}
                </p>
              </div>
            </div>
          </div>

          {/* Choose Round Length */}
          <div>
            <span className="text-[10.5px] font-bold uppercase tracking-[0.16em] text-[#1f6b4f] block mb-2.5">
              CHOOSE ROUND LENGTH
            </span>
            <div className="space-y-2.5">
              {(
                [
                  {
                    id: "FULL_18" as const,
                    title: "Full 18 Holes",
                    subtitle: "Holes 1 – 18 · Complete championship round",
                    duration: "~4 hrs",
                    badgeTop: "18",
                    badgeSub: "HOLES",
                  },
                  {
                    id: "FRONT_9" as const,
                    title: "Front 9 Holes",
                    subtitle: "Holes 1 – 9 · Outward nine",
                    duration: "~2 hrs",
                    badgeTop: "1–9",
                    badgeSub: "OUT",
                  },
                  {
                    id: "BACK_9" as const,
                    title: "Back 9 Holes",
                    subtitle: "Holes 10 – 18 · Inward nine",
                    duration: "~2 hrs",
                    badgeTop: "10–18",
                    badgeSub: "IN",
                  },
                ]
              ).map((opt) => {
                const active = holesMode === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setHolesMode(opt.id)}
                    className={`w-full rounded-[22px] bg-[#fffdf7] border-2 p-4 flex items-center gap-3.5 text-left transition-all cursor-pointer ${active
                      ? "border-[#0f3d2e] shadow-sm"
                      : "border-[#0f3d2e]/10 hover:border-[#0f3d2e]/30"
                      }`}
                  >
                    <div className="w-[56px] h-[54px] px-1 rounded-2xl bg-[#c9f26b] border border-[#0f3d2e]/10 flex flex-col items-center justify-center text-[#0f3d2e] shrink-0 leading-none">
                      <span className="text-[13px] font-bold tracking-tight tabular-nums whitespace-nowrap">
                        {opt.badgeTop}
                      </span>
                      <span className="text-[8.5px] font-bold uppercase tracking-[0.12em] text-[#1f6b4f] mt-1 whitespace-nowrap">
                        {opt.badgeSub}
                      </span>
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 min-w-0">
                        <span className="text-[15.5px] font-bold text-[#0f3d2e] truncate">
                          {opt.title}
                        </span>
                        <span className="px-2 py-0.5 rounded-full bg-[#f5f1e6] text-[#1f6b4f] text-[10px] font-bold whitespace-nowrap shrink-0">
                          {opt.duration}
                        </span>
                      </div>
                      <p className="text-[12px] text-[#0f3d2e]/60 mt-0.5">{opt.subtitle}</p>
                    </div>
                    <div
                      className={`w-5 h-5 rounded-full flex items-center justify-center shrink-0 ${active
                        ? "bg-[#0f3d2e] border-2 border-[#0f3d2e]"
                        : "border-2 border-[#0f3d2e]/25"
                        }`}
                    >
                      {active && <Check className="w-3 h-3 text-[#c9f26b] stroke-[3]" />}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Casual WHS Notice */}
          <div className="rounded-[20px] bg-[#fffdf7] border border-[#0f3d2e]/10 p-3.5 flex items-start gap-3">
            <div className="w-8 h-8 rounded-xl bg-[#c9f26b] border border-[#0f3d2e]/10 grid place-items-center text-[#0f3d2e] shrink-0">
              <Info className="w-4 h-4" />
            </div>
            <p className="text-[12px] text-[#0f3d2e]/70 leading-relaxed">
              Casual practice round — saved to your Round History without affecting your official
              WHS Handicap Index.
            </p>
          </div>
        </div>

        <div className="px-4 py-3.5 bg-[#f5f1e6] border-t border-[#0f3d2e]/10 shrink-0">
          <button
            type="button"
            disabled={startingRound || !selectedCourse || !holesMode}
            onClick={() => void handleStartNormalRound()}
            className="w-full h-12 rounded-full bg-[#0f3d2e] hover:bg-[#1f6b4f] disabled:bg-[#0f3d2e]/30 disabled:text-white/75 disabled:cursor-not-allowed text-white font-semibold text-[14px] flex items-center justify-center gap-2 cursor-pointer shadow-lg shadow-[#0f3d2e]/15 transition-all"
          >
            <span>
              {startingRound
                ? "Starting Round..."
                : !holesMode
                  ? "Select Round Length to Start"
                  : "Tee Off · Start Round"}
            </span>
            {!startingRound && holesMode && <ArrowRight className="w-4 h-4 text-[#c9f26b]" />}
          </button>
        </div>
      </div>
    );
  }

  // ── SCREEN 2: SELECT GOLF COURSE (WITH REAL GOLF CLUB LOGOS) ──
  if (view === "select-course") {
    const handlePickCourse = (course: PlayGolfCourseItem) => {
      if (coursePickerFor === "mini") {
        setMiniCourse(course);
        setView("create-mini");
      } else {
        setSelectedCourse(course);
        const latestHoles: PlayGolfHolesMode =
          loadPlayerPreferences()?.defaultHolesMode || "FULL_18";
        setHolesMode(latestHoles);
        setView("round-setup");
      }
    };

    return (
      <div className="flex-1 flex flex-col bg-[#f5f1e6] text-[#0f3d2e] h-full overflow-hidden relative">
        <div className="flex-1 overflow-y-auto scrollbar-hide px-4 pt-5 pb-8 space-y-5">
          <header className="flex items-center justify-between">
            <button
              type="button"
              onClick={() => setView(coursePickerFor === "mini" ? "create-mini" : "mode-picker")}
              className="w-11 h-11 shrink-0 aspect-square rounded-full bg-[#fffdf7] hover:bg-white border border-[#0f3d2e]/15 shadow-2xs grid place-items-center text-[#0f3d2e] active:scale-95 transition-all cursor-pointer"
              aria-label="Back"
            >
              <ArrowLeft className="w-5 h-5 stroke-[2.2]" />
            </button>
            <div className="text-center">
              <h1
                className="font-serif text-[19px] font-bold text-[#0f3d2e]"
                style={{ fontFamily: "'Fraunces', Georgia, Cambria, serif" }}
              >
                {coursePickerFor === "mini" ? "Choose Course" : "Start a Round"}
              </h1>
              <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-[#1f6b4f]">
                {coursePickerFor === "mini"
                  ? "GROUP GAME VENUE"
                  : "STEP 1 OF 2 · SELECT COURSE"}
              </p>
            </div>
            <div className="w-10" />
          </header>

          {/* Search Bar */}
          <div className="relative">
            <Search className="w-4 h-4 text-[#0f3d2e]/40 absolute left-4 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={courseSearch}
              onChange={(e) => setCourseSearch(e.target.value)}
              placeholder="Search golf courses or cities..."
              className="w-full h-12 pl-11 pr-10 rounded-full bg-white border border-[#0f3d2e]/10 text-[13.5px] text-[#0f3d2e] placeholder:text-[#0f3d2e]/40 focus:outline-none focus:border-[#1f6b4f]"
            />
            {courseSearch && (
              <button
                type="button"
                onClick={() => setCourseSearch("")}
                className="w-6 h-6 rounded-full bg-[#f5f1e6] grid place-items-center text-[#0f3d2e]/70 absolute right-3.5 top-1/2 -translate-y-1/2 cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          {/* Home Course Highlighted Card (Using Golf Club Logo) */}
          {homeCourse && !courseSearch.trim() && (
            <div>
              <span className="text-[10.5px] font-bold uppercase tracking-[0.16em] text-[#1f6b4f] block mb-2.5">
                YOUR HOME COURSE
              </span>
              <button
                type="button"
                onClick={() => handlePickCourse(homeCourse)}
                className="w-full rounded-[24px] bg-[#0f3d2e] hover:bg-[#164e3b] text-white p-4 flex items-center justify-between gap-3 text-left shadow-md shadow-[#0f3d2e]/15 cursor-pointer transition-all"
              >
                <div className="flex items-center gap-3.5 min-w-0 flex-1">
                  <div className="w-13 h-13 rounded-full bg-white border-2 border-[#c9f26b] overflow-hidden grid place-items-center font-serif font-bold text-[#0f3d2e] text-[14px] shrink-0 p-1">
                    <SmartImage
                      src={homeCourse.clubLogo || homeCourse.coverImage || undefined}
                      alt={homeCourse.name}
                      className="w-full h-full object-contain"
                      fallback={<span>{getTwoInitials(homeCourse.name)}</span>}
                    />
                  </div>
                  <div className="min-w-0 flex-1">
                    <h3
                      className="font-serif text-[16.5px] font-bold text-white leading-snug truncate"
                      style={{ fontFamily: "'Fraunces', Georgia, Cambria, serif" }}
                    >
                      {homeCourse.name}
                    </h3>
                    <p className="text-[12px] text-white/70 truncate mt-0.5">
                      {homeCourse.location} · Par {homeCourse.par} · {homeCourse.holesCount} Holes
                    </p>
                  </div>
                </div>
                <span className="px-3 py-1.5 rounded-full bg-[#c9f26b] text-[#0f3d2e] text-[11.5px] font-bold shrink-0">
                  Select →
                </span>
              </button>
            </div>
          )}

          {/* All Golf Courses List (Using Golf Club Logo on Every Card) */}
          <div>
            <span className="text-[10.5px] font-bold uppercase tracking-[0.16em] text-[#1f6b4f] block mb-2.5">
              ALL GOLF COURSES
            </span>
            {loadingCourses ? (
              <div className="space-y-2.5 animate-pulse">
                {[0, 1, 2, 3].map((i) => (
                  <div
                    key={i}
                    className="rounded-[22px] bg-[#fffdf7] border border-[#0f3d2e]/10 p-3.5 flex items-center gap-3"
                  >
                    <div className="w-12 h-12 rounded-full bg-[#0f3d2e]/12 shrink-0" />
                    <div className="flex-1 space-y-2">
                      <div className="h-4 w-40 rounded bg-[#0f3d2e]/15" />
                      <div className="h-3 w-28 rounded bg-[#0f3d2e]/10" />
                    </div>
                  </div>
                ))}
              </div>
            ) : filteredCourses.length === 0 ? (
              <div className="rounded-2xl bg-[#fffdf7] border border-dashed border-[#0f3d2e]/15 p-6 text-center text-[13px] text-[#0f3d2e]/60">
                No golf courses match your search.
              </div>
            ) : (
              <div className="space-y-2.5">
                {filteredCourses.map((course) => (
                  <button
                    key={course.id}
                    type="button"
                    onClick={() => handlePickCourse(course)}
                    className="w-full rounded-[22px] bg-[#fffdf7] hover:bg-white border border-[#0f3d2e]/10 p-3.5 flex items-center justify-between gap-3 text-left shadow-2xs transition-all cursor-pointer"
                  >
                    <div className="flex items-center gap-3.5 min-w-0 flex-1">
                      <div className="w-12 h-12 rounded-full bg-white border border-[#0f3d2e]/12 overflow-hidden grid place-items-center font-serif font-bold text-[#0f3d2e] text-[13px] shrink-0 p-1">
                        <SmartImage
                          src={course.clubLogo || course.coverImage || undefined}
                          alt={course.name}
                          className="w-full h-full object-contain"
                          fallback={<span>{getTwoInitials(course.name)}</span>}
                        />
                      </div>
                      <div className="min-w-0 flex-1">
                        <h3
                          className="font-serif text-[15.5px] font-bold text-[#0f3d2e] leading-snug truncate"
                          style={{ fontFamily: "'Fraunces', Georgia, Cambria, serif" }}
                        >
                          {course.name}
                        </h3>
                        <p className="text-[12px] text-[#0f3d2e]/55 truncate mt-0.5">
                          {course.location}
                        </p>
                        <span className="inline-block mt-1 px-2 py-0.5 rounded-full bg-[#f5f1e6] text-[#1f6b4f] text-[10px] font-semibold">
                          Par {course.par} · {course.holesCount} Holes
                        </span>
                      </div>
                    </div>
                    <ChevronRight className="w-4 h-4 text-[#0f3d2e]/40 shrink-0" />
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    );
  }

  // ── SCREEN 1: PLAY GOLF — SWIPEABLE MODE PICKER (DEFAULT) ──
  return (
    <div className="flex-1 flex flex-col bg-[#f5f1e6] text-[#0f3d2e] h-full min-h-0 overflow-hidden">
      <div className="flex-1 min-h-0 overflow-y-auto scrollbar-hide flex flex-col px-4 pt-5 pb-4">
        {/* Centered Header */}
        <header className="text-center shrink-0">
          <h1
            className="font-serif text-[26px] font-bold text-[#0f3d2e] leading-tight"
            style={{ fontFamily: "'Fraunces', Georgia, Cambria, serif" }}
          >
            Play Golf
          </h1>
          <p className="text-[10.5px] font-bold uppercase tracking-[0.18em] text-[#1f6b4f] mt-0.5">
            CHOOSE YOUR GAME MODE
          </p>
        </header>

        {/* Optional Live Official Tournament Resume Pill */}
        {activeOfficialTournament && (
          <button
            type="button"
            onClick={() => {
              const targetIdx = liveTournaments.findIndex(
                (t: any) => t.id === activeOfficialTournament.id,
              );
              if (targetIdx >= 0 && typeof setSelectedTournamentIndex === "function") {
                setSelectedTournamentIndex(targetIdx);
              }
              switchScreen("scoring");
            }}
            className="mt-3.5 w-full rounded-full bg-[#0f3d2e] text-white px-4 py-2.5 flex items-center justify-between gap-2 shadow-sm cursor-pointer shrink-0"
          >
            <div className="flex items-center gap-2 min-w-0">
              <span className="w-2 h-2 rounded-full bg-[#c9f26b] animate-pulse shrink-0" />
              <span className="text-[12px] font-medium truncate">
                Official Event Today · {activeOfficialTournament.name}
              </span>
            </div>
            <span className="text-[12px] font-bold text-[#c9f26b] shrink-0">
              {activeOfficialShortcut?.ctaLabel || "Start Round →"}
            </span>
          </button>
        )}

        {/* ONLY Ongoing Scored Games appear on Play Golf (with ONGOING pill + Resume + X) */}
        {(ongoingScoredRound || ongoingScoredMini) && (
          <div className="mt-3.5 space-y-2 shrink-0">
            <div className="flex items-center justify-between px-1">
              <span className="text-[10px] font-bold uppercase tracking-[0.16em] text-[#1f6b4f]">
                ONGOING GAME
              </span>
            </div>

            {ongoingScoredRound && (() => {
              const round = ongoingScoredRound;
              const totalHoles = round.holesMode === "FULL_18" ? 18 : 9;
              const scored = Number(round.holesCompleted || 0);
              const isBusy = resumingSessionId === round.id;
              return (
                <div
                  key={round.id}
                  className="rounded-[20px] bg-[#fffdf7] border border-[#0f3d2e]/12 p-3 flex items-center justify-between gap-2.5 shadow-2xs"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <div className="w-10 h-10 rounded-full bg-white border border-[#0f3d2e]/12 p-1 overflow-hidden flex items-center justify-center shrink-0">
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
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5">
                        <span className="px-1.5 py-0.5 rounded-full bg-[#c9f26b] text-[#0f3d2e] text-[9px] font-bold uppercase tracking-wider shrink-0">
                          ONGOING
                        </span>
                        <span className="text-[10.5px] font-semibold text-[#1f6b4f] truncate">
                          {scored}/{totalHoles} holes
                        </span>
                      </div>
                      <p className="text-[13px] font-bold text-[#0f3d2e] truncate mt-0.5">
                        {round.course?.name || "Golf Course"}
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() => void handleResumeCasualRound(round.id)}
                      className="inline-flex items-center gap-1.5 h-10 pl-2.5 pr-3.5 rounded-full bg-[#0f3d2e] hover:bg-[#1f6b4f] text-white text-[12px] font-medium cursor-pointer active:scale-95 transition-all disabled:opacity-60 shrink-0 whitespace-nowrap"
                    >
                      <span className="w-[18px] h-[18px] rounded-full bg-[#c9f26b] grid place-items-center shrink-0">
                        <svg viewBox="0 0 24 24" className="w-3.5 h-3.5 text-[#0f3d2e]" fill="currentColor" aria-hidden="true">
                          <path d="M9 3a1 1 0 0 1 1 1v.5l7.2 2.4a.75.75 0 0 1 0 1.42L10 10.72V18a3.5 1.3 0 1 1-2 0V4a1 1 0 0 1 1-1Zm6.5 13a2 2 0 1 1 0 4 2 2 0 0 1 0-4Z" />
                        </svg>
                      </span>
                      <span>{isBusy ? "Opening..." : "Resume"}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setAbandonTargetRound(round)}
                      title="Cancel Round"
                      aria-label="Cancel Round"
                      className="w-8 h-8 rounded-full bg-[#f5f1e6] hover:bg-rose-50 text-[#64748B] hover:text-rose-600 border border-[#0f3d2e]/10 flex items-center justify-center cursor-pointer transition-colors"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              );
            })()}

            {ongoingScoredMini && (() => {
              const mini = ongoingScoredMini;
              const isBusy = resumingSessionId === mini.id;
              const totalHoles = mini.holesMode === "FULL_18" ? 18 : 9;
              const scored = Number(mini.myHolesCompleted || 0);
              const myRoundFinished = scored >= totalHoles;
              const playerCount = mini._count?.participants || mini.participantsCount || 1;
              return (
                <div
                  key={mini.id}
                  className="rounded-[24px] bg-[#fffdf7] border border-[#0f3d2e]/12 p-3.5 flex items-center justify-between gap-2.5 shadow-2xs"
                >
                  <div className="flex items-center gap-3 min-w-0 flex-1">
                    <div className="w-11 h-11 rounded-full bg-white border border-[#0f3d2e]/12 p-1 overflow-hidden flex items-center justify-center shrink-0">
                      <SmartImage
                        src={mini.course?.clubLogo || mini.course?.coverImage || undefined}
                        alt={mini.course?.name || "Golf Course"}
                        className="w-full h-full object-contain"
                        fallback={
                          <span className="text-[11px] font-bold text-[#0f3d2e]">
                            {getTwoInitials(mini.course?.name || "GC")}
                          </span>
                        }
                      />
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <span className="px-2 py-0.5 rounded-full bg-[#c9f26b] text-[#0f3d2e] text-[9px] font-bold uppercase tracking-wider">
                          {myRoundFinished ? "FINISHED" : "ONGOING"}
                        </span>
                        <button
                          type="button"
                          onClick={async () => {
                            const ok = await copyTextReliably(mini.joinCode);
                            showToast?.(
                              ok ? `Code ${mini.joinCode} copied!` : `Code: ${mini.joinCode}`,
                              ok ? "success" : "info",
                              "JOIN CODE",
                            );
                          }}
                          className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[#f5f1e6] hover:bg-[#e9e3d2] border border-[#0f3d2e]/10 text-[10px] font-bold tracking-wider text-[#0f3d2e] cursor-pointer"
                        >
                          <span>{mini.joinCode}</span>
                          <Copy className="w-2.5 h-2.5 text-[#1f6b4f]" />
                        </button>
                      </div>
                      <p className="text-[15px] font-bold text-[#0f3d2e] truncate mt-1 leading-snug">
                        {mini.name}
                      </p>
                      <p className="text-[11px] text-[#0f3d2e]/60 truncate">
                        {myRoundFinished
                          ? `Round Complete (${scored}/${totalHoles}) · Waiting on field · ${playerCount}/${mini.maxPlayers}`
                          : `In Progress Now · ${scored}/${totalHoles} holes · ${playerCount}/${mini.maxPlayers}`}
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() => void handleResumeMiniTournament(mini.id)}
                      className="inline-flex items-center gap-1.5 h-10 pl-2.5 pr-3.5 rounded-full bg-[#0f3d2e] hover:bg-[#1f6b4f] text-white text-[12px] font-medium cursor-pointer active:scale-95 transition-all disabled:opacity-60 shrink-0 whitespace-nowrap"
                    >
                      <span className="w-[18px] h-[18px] rounded-full bg-[#c9f26b] grid place-items-center shrink-0">
                        {myRoundFinished ? (
                          <Trophy className="w-3 h-3 text-[#0f3d2e]" />
                        ) : (
                          <svg viewBox="0 0 24 24" className="w-3.5 h-3.5 text-[#0f3d2e]" fill="currentColor" aria-hidden="true">
                            <path d="M9 3a1 1 0 0 1 1 1v.5l7.2 2.4a.75.75 0 0 1 0 1.42L10 10.72V18a3.5 1.3 0 1 1-2 0V4a1 1 0 0 1 1-1Zm6.5 13a2 2 0 1 1 0 4 2 2 0 0 1 0-4Z" />
                          </svg>
                        )}
                      </span>
                      <span>{isBusy ? "..." : myRoundFinished ? "Leaderboard" : "Resume"}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setCancelTargetMini(mini)}
                      title={mini.isHost ? "Cancel Group Game" : "Remove my Registration"}
                      aria-label={mini.isHost ? "Cancel Group Game" : "Remove my Registration"}
                      className="w-9 h-9 rounded-full bg-[#f5f1e6] hover:bg-rose-50 text-[#0f3d2e]/70 hover:text-rose-600 border border-[#0f3d2e]/12 flex items-center justify-center cursor-pointer transition-colors"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              );
            })()}
          </div>
        )}

        {/* Slim Single-Line "View My Tours →" Strip for Upcoming / Waiting Mini Tours */}
        {upcomingOrUnstartedMinis.length > 0 && (
          <button
            type="button"
            onClick={() => switchScreen("my-rounds")}
            className={`${ongoingScoredRound || ongoingScoredMini ? "mt-1.5" : "mt-2.5"} w-full px-3.5 py-2 rounded-xl bg-[#fffdf7] hover:bg-white border border-[#0f3d2e]/12 flex items-center justify-between gap-2 text-left cursor-pointer transition-colors shrink-0`}
          >
            <div className="flex items-center gap-2 min-w-0">
              <Trophy className="w-3.5 h-3.5 text-[#1f6b4f] shrink-0" />
              <span className="text-[12px] text-[#0f3d2e] truncate">
                <strong className="font-bold">{upcomingOrUnstartedMinis.length}</strong>{" "}
                {upcomingOrUnstartedMinis.length === 1
                  ? "Upcoming Group Game"
                  : "Upcoming Group Games"}
              </span>
            </div>
            <span className="inline-flex items-center gap-1 text-[12px] font-semibold text-[#1f6b4f] underline underline-offset-2 shrink-0">
              <span>View My Games</span>
              <ArrowRight className="w-3 h-3" />
            </span>
          </button>
        )}

        {/* Full-Bleed Swipeable Mode Carousel */}
        <div
          ref={carouselRef}
          onScroll={(e) => {
            const el = e.currentTarget;
            const nextIdx = el.scrollLeft > el.clientWidth * 0.35 ? 1 : 0;
            if (nextIdx !== activeCardIdx) setActiveCardIdx(nextIdx);
          }}
          className="mt-4 -mx-4 px-4 flex gap-3.5 overflow-x-auto snap-x snap-mandatory scrollbar-hide flex-1 min-h-[430px]"
        >
          {/* CARD 1: NORMAL GAME */}
          <div className="snap-center shrink-0 w-[86%] rounded-[28px] overflow-hidden relative bg-[#0f3d2e] shadow-xl shadow-[#0f3d2e]/20 flex flex-col justify-between p-5">
            <img
              src={NORMAL_GAME_PHOTO}
              alt="Sunlit championship fairway"
              className="absolute inset-0 w-full h-full object-cover"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-[#0f3d2e] via-[#0f3d2e]/50 to-[#0f3d2e]/15" />

            <div className="relative z-10">
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#c9f26b] text-[#0f3d2e] text-[10.5px] font-bold uppercase tracking-wider">
                CASUAL ROUND
              </span>
            </div>

            <div className="relative z-10 space-y-3.5">
              <div>
                <h2
                  className="font-serif text-[28px] font-bold text-white leading-tight"
                  style={{ fontFamily: "'Fraunces', Georgia, Cambria, serif" }}
                >
                  Normal Game
                </h2>
                <p className="text-[13px] text-white/80 leading-relaxed mt-1.5">
                  Play a solo or friendly practice round at any golf course. Choose Full 18, Front
                  9, or Back 9 and track every hole.
                </p>
              </div>

              <div className="flex flex-wrap gap-1.5">
                {["18 / 9 Holes", "Any Course", "Free"].map((pill) => (
                  <span
                    key={pill}
                    className="px-2.5 py-1 rounded-full bg-white/15 border border-white/20 backdrop-blur-xs text-[11px] font-semibold text-white"
                  >
                    {pill}
                  </span>
                ))}
              </div>

              <button
                type="button"
                onClick={() => {
                  if (ongoingScoredRound) {
                    setBlockedByActiveRound(ongoingScoredRound);
                    return;
                  }
                  if (ongoingScoredMini) {
                    setBlockedByActiveMini(ongoingScoredMini);
                    return;
                  }
                  setCoursePickerFor("normal");
                  setCourseSearch("");
                  setView("select-course");
                }}
                className="w-full h-12 rounded-full bg-[#c9f26b] hover:brightness-95 active:scale-[0.99] text-[#0f3d2e] font-bold text-[14px] flex items-center justify-center gap-2 cursor-pointer transition-all shadow-md"
              >
                <span>Start a Round</span>
                <ArrowRight className="w-4 h-4 stroke-[2.5]" />
              </button>
            </div>
          </div>

          {/* CARD 2: MINI TOURNAMENT */}
          <div className="snap-center shrink-0 w-[86%] rounded-[28px] overflow-hidden relative bg-[#0f3d2e] shadow-xl shadow-[#0f3d2e]/20 flex flex-col justify-between p-5">
            <img
              src={MINI_TOURNAMENT_PHOTO}
              alt="Friends walking onto the green"
              className="absolute inset-0 w-full h-full object-cover"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-[#0f3d2e] via-[#0f3d2e]/55 to-[#0f3d2e]/15" />

            <div className="relative z-10">
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#009A60] text-white text-[10.5px] font-bold uppercase tracking-wider border border-white/20">
                <Users className="w-3 h-3" />
                UP TO 80 PLAYERS
              </span>
            </div>

            <div className="relative z-10 space-y-3">
              <div>
                <h2
                  className="font-serif text-[28px] font-bold text-white leading-tight"
                  style={{ fontFamily: "'Fraunces', Georgia, Cambria, serif" }}
                >
                  Group Game
                </h2>
                <p className="text-[13px] text-white/80 leading-relaxed mt-1.5">
                  Create or schedule a private group game for up to 80 friends with a live
                  leaderboard and shareable join code or join with a code.
                </p>
              </div>

              <div className="space-y-2 pt-1">
                <button
                  type="button"
                  onClick={() => {
                    if (hostedActiveMinis.length >= 2) {
                      setShowHostLimitSheet(true);
                      return;
                    }
                    setEditingMiniId(null);
                    setMiniName("");
                    setMiniScheduleMode(hasAnyOngoingGame ? "later" : "now");
                    setMiniScheduleDate("");
                    setMiniScheduleTime("");
                    setView("create-mini");
                  }}
                  className="w-full h-12 rounded-full bg-[#c9f26b] hover:brightness-95 active:scale-[0.99] text-[#0f3d2e] font-bold text-[14px] flex items-center justify-center gap-2 cursor-pointer transition-all shadow-md"
                >
                  <span>Start a Group Game</span>
                  <ArrowRight className="w-4 h-4 stroke-[2.5]" />
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setJoinCodeInput("");
                    setLookupResult(null);
                    setLookupError(null);
                    setView("join-code");
                  }}
                  className="w-full h-11 rounded-full bg-white/15 hover:bg-white/25 border border-white/30 backdrop-blur-xs text-white font-semibold text-[13.5px] flex items-center justify-center gap-2 cursor-pointer transition-all"
                >
                  <KeyRound className="w-4 h-4 text-[#c9f26b]" />
                  <span>Join with Code</span>
                </button>
              </div>
            </div>
          </div>
        </div>

        {/* Pagination Dots + Breathable Swipe Cue */}
        <div className="mt-3.5 flex flex-col items-center gap-1.5 shrink-0">
          <div className="flex items-center gap-1.5">
            {[0, 1].map((idx) => (
              <button
                key={idx}
                type="button"
                onClick={() => scrollToModeCard(idx as 0 | 1)}
                aria-label={idx === 0 ? "Normal Game" : "Group Game"}
                className={`h-2 rounded-full transition-all cursor-pointer ${activeCardIdx === idx
                  ? "w-7 bg-[#0f3d2e]"
                  : "w-2 bg-[#0f3d2e]/25 hover:bg-[#0f3d2e]/45"
                  }`}
              />
            ))}
          </div>
          <div className="flex items-center gap-2 text-[11px] font-semibold text-[#0f3d2e]/55">
            <button
              type="button"
              onClick={() => scrollToModeCard(0)}
              className="p-0.5 text-[#0f3d2e]/70 hover:text-[#0f3d2e] cursor-pointer"
              aria-label="Previous mode"
            >
              <ChevronLeft className="w-3.5 h-3.5 animate-scroll-breathe-left" />
            </button>
            <span>Swipe to switch mode</span>
            <button
              type="button"
              onClick={() => scrollToModeCard(1)}
              className="p-0.5 text-[#0f3d2e]/70 hover:text-[#0f3d2e] cursor-pointer"
              aria-label="Next mode"
            >
              <ChevronRight className="w-3.5 h-3.5 animate-scroll-breathe-right" />
            </button>
          </div>
        </div>
      </div>

      {typeof renderBottomNav === "function" && renderBottomNav("play-golf")}

      {/* End / Abandon Normal Round Confirmation Bottom Sheet */}
      {abandonTargetRound && (
        <div className="absolute inset-0 z-50 bg-[#0f3d2e]/55 backdrop-blur-[2px] flex flex-col justify-end">
          <div className="w-full max-w-[560px] mx-auto rounded-t-[28px] bg-[#fffdf7] border-t border-[#0f3d2e]/12 shadow-2xl px-5 pt-3 pb-6 space-y-4">
            <div className="w-10 h-1.5 rounded-full bg-[#0f3d2e]/15 mx-auto" />
            <div className="flex flex-col items-center text-center">
              <div className="w-16 h-16 rounded-[24px] bg-[#c9f26b]/35 flex items-center justify-center">
                <div className="w-12 h-12 rounded-[18px] bg-[#c9f26b] border border-[#0f3d2e]/10 flex items-center justify-center text-[#0f3d2e]">
                  <Trash2 className="w-5 h-5" />
                </div>
              </div>
              <h3
                className="font-serif text-[19px] font-bold text-[#0f3d2e] mt-3"
                style={{ fontFamily: "'Fraunces', Georgia, Cambria, serif" }}
              >
                End In-Progress Round?
              </h3>
              <p className="text-[13px] text-[#0f3d2e]/70 leading-relaxed mt-1.5">
                Your active round at{" "}
                <strong className="text-[#0f3d2e]">
                  {abandonTargetRound.course?.name || "this course"}
                </strong>{" "}
                ({abandonTargetRound.holesCompleted || 0} holes scored) will be closed and removed
                from Active Games.
              </p>
            </div>
            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                disabled={abandoningRound}
                onClick={() => setAbandonTargetRound(null)}
                className="h-11 rounded-full bg-white border border-[#0f3d2e]/15 text-[#0f3d2e] text-[13px] font-semibold cursor-pointer"
              >
                Keep Playing
              </button>
              <button
                type="button"
                disabled={abandoningRound}
                onClick={() => void handleConfirmAbandonCasualRound()}
                className="h-11 rounded-full bg-rose-600 hover:bg-rose-700 text-white text-[13px] font-semibold cursor-pointer disabled:opacity-60"
              >
                {abandoningRound ? "Ending..." : "End Round"}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Cancel / Leave Mini Tournament Confirmation Bottom Sheet */}
      {cancelTargetMini && (
        <div className="absolute inset-0 z-50 bg-[#0f3d2e]/55 backdrop-blur-[2px] flex flex-col justify-end">
          <div className="w-full max-w-[560px] mx-auto rounded-t-[28px] bg-[#fffdf7] border-t border-[#0f3d2e]/12 shadow-2xl px-5 pt-3 pb-6 space-y-4">
            <div className="w-10 h-1.5 rounded-full bg-[#0f3d2e]/15 mx-auto" />
            <div className="flex flex-col items-center text-center">
              <div className="w-16 h-16 rounded-[24px] bg-[#c9f26b]/35 flex items-center justify-center">
                <div className="w-12 h-12 rounded-[18px] bg-[#c9f26b] border border-[#0f3d2e]/10 flex items-center justify-center text-[#0f3d2e]">
                  <X className="w-5 h-5 stroke-[2.5]" />
                </div>
              </div>
              <h3
                className="font-serif text-[19px] font-bold text-[#0f3d2e] mt-3"
                style={{ fontFamily: "'Fraunces', Georgia, Cambria, serif" }}
              >
                {cancelTargetMini.isHost
                  ? "Cancel Group Game?"
                  : "Leave Group Game?"}
              </h3>
              <p className="text-[13px] text-[#0f3d2e]/70 leading-relaxed mt-1.5">
                {cancelTargetMini.isHost ? (
                  <>
                    Cancelling{" "}
                    <strong className="text-[#0f3d2e]">{cancelTargetMini.name}</strong> (
                    {cancelTargetMini.joinCode}) will close the group game for all{" "}
                    <strong className="text-[#0f3d2e]">
                      {cancelTargetMini.participantsCount || 1} joined player
                      {(cancelTargetMini.participantsCount || 1) === 1 ? "" : "s"}
                    </strong>{" "}
                    and send them a cancellation notice.
                  </>
                ) : String(cancelTargetMini.status || "").toUpperCase() === "IN_PROGRESS" ? (
                  <>
                    You will be marked <strong className="text-[#0f3d2e]">Withdrawn (WD)</strong>{" "}
                    from <strong className="text-[#0f3d2e]">{cancelTargetMini.name}</strong> and
                    the host will be notified.
                  </>
                ) : (
                  <>
                    You will be removed from{" "}
                    <strong className="text-[#0f3d2e]">{cancelTargetMini.name}</strong> and your
                    spot will reopen for another player.
                  </>
                )}
              </p>
            </div>
            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                disabled={cancellingMini}
                onClick={() => setCancelTargetMini(null)}
                className="h-11 rounded-full bg-white border border-[#0f3d2e]/15 text-[#0f3d2e] text-[13px] font-semibold cursor-pointer"
              >
                Keep Event
              </button>
              <button
                type="button"
                disabled={cancellingMini}
                onClick={() => void handleConfirmCancelOrLeaveMini()}
                className="h-11 rounded-full bg-rose-600 hover:bg-rose-700 text-white text-[13px] font-semibold cursor-pointer disabled:opacity-60"
              >
                {cancellingMini
                  ? "Updating..."
                  : cancelTargetMini.isHost
                    ? "Cancel Event"
                    : "Leave Event"}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Single Active Mini Tournament Guard Bottom Sheet (Host or Player) */}
      {blockedByActiveMini && (
        <div className="absolute inset-0 z-50 bg-[#0f3d2e]/55 backdrop-blur-[2px] flex flex-col justify-end">
          <div className="w-full max-w-[560px] mx-auto rounded-t-[28px] bg-[#fffdf7] border-t border-[#0f3d2e]/12 shadow-2xl px-5 pt-3 pb-6 space-y-4">
            <div className="w-10 h-1.5 rounded-full bg-[#0f3d2e]/15 mx-auto" />
            <div className="flex flex-col items-center text-center">
              <div className="w-16 h-16 rounded-[24px] bg-[#c9f26b]/35 flex items-center justify-center">
                <div className="w-12 h-12 rounded-[18px] bg-[#c9f26b] border border-[#0f3d2e]/10 flex items-center justify-center text-[#0f3d2e]">
                  <Trophy className="w-5 h-5" />
                </div>
              </div>
              <h3
                className="font-serif text-[19px] font-bold text-[#0f3d2e] mt-3"
                style={{ fontFamily: "'Fraunces', Georgia, Cambria, serif" }}
              >
                Active Group Game in Progress
              </h3>
              <p className="text-[13px] text-[#0f3d2e]/70 leading-relaxed mt-1.5">
                You are already{" "}
                {blockedByActiveMini.isHost ? "hosting" : "playing in"}{" "}
                <strong className="text-[#0f3d2e]">{blockedByActiveMini.name}</strong> (
                <strong className="text-[#0f3d2e]">{blockedByActiveMini.joinCode}</strong>).
                Only one active Group Game is allowed at a time — finish, leave, or cancel
                it before starting or joining another.
              </p>
            </div>
            <div className="space-y-2">
              <button
                type="button"
                onClick={() => {
                  const targetId = blockedByActiveMini.id;
                  setBlockedByActiveMini(null);
                  void handleResumeMiniTournament(targetId);
                }}
                className="w-full h-11 rounded-full bg-[#0f3d2e] hover:bg-[#1f6b4f] text-white text-[13px] font-semibold cursor-pointer"
              >
                {String(blockedByActiveMini.status || "").toUpperCase() === "IN_PROGRESS"
                  ? "Resume Active Group Game"
                  : "Open Active Lobby"}
              </button>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setBlockedByActiveMini(null)}
                  className="h-10 rounded-full bg-white border border-[#0f3d2e]/15 text-[#0f3d2e] text-[12.5px] font-semibold cursor-pointer"
                >
                  Close
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const target = blockedByActiveMini;
                    setBlockedByActiveMini(null);
                    setCancelTargetMini(target);
                  }}
                  className="h-10 rounded-full bg-rose-50 hover:bg-rose-100 border border-rose-200 text-rose-700 text-[12.5px] font-semibold cursor-pointer"
                >
                  {blockedByActiveMini.isHost ? "Cancel Current" : "Leave Current"}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Single Active Normal Round Guard Bottom Sheet */}
      {blockedByActiveRound && (
        <div className="absolute inset-0 z-50 bg-[#0f3d2e]/55 backdrop-blur-[2px] flex flex-col justify-end">
          <div className="w-full max-w-[560px] mx-auto rounded-t-[28px] bg-[#fffdf7] border-t border-[#0f3d2e]/12 shadow-2xl px-5 pt-3 pb-6 space-y-4">
            <div className="w-10 h-1.5 rounded-full bg-[#0f3d2e]/15 mx-auto" />
            <div className="flex flex-col items-center text-center">
              <div className="w-16 h-16 rounded-[24px] bg-[#c9f26b]/35 flex items-center justify-center">
                <div className="w-12 h-12 rounded-[18px] bg-[#c9f26b] border border-[#0f3d2e]/10 flex items-center justify-center text-[#0f3d2e]">
                  <Flag className="w-5 h-5" />
                </div>
              </div>
              <h3
                className="font-serif text-[19px] font-bold text-[#0f3d2e] mt-3"
                style={{ fontFamily: "'Fraunces', Georgia, Cambria, serif" }}
              >
                Normal Round Already Active
              </h3>
              <p className="text-[13px] text-[#0f3d2e]/70 leading-relaxed mt-1.5">
                You already have an active round at{" "}
                <strong className="text-[#0f3d2e]">
                  {blockedByActiveRound.course?.name || "this course"}
                </strong>
                . Resume or end it before starting a new round.
              </p>
            </div>
            <div className="space-y-2">
              <button
                type="button"
                onClick={() => {
                  const targetId = blockedByActiveRound.id;
                  setBlockedByActiveRound(null);
                  void handleResumeCasualRound(targetId);
                }}
                className="w-full h-11 rounded-full bg-[#0f3d2e] hover:bg-[#1f6b4f] text-white text-[13px] font-semibold cursor-pointer"
              >
                Resume Current Round
              </button>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setBlockedByActiveRound(null)}
                  className="h-10 rounded-full bg-white border border-[#0f3d2e]/15 text-[#0f3d2e] text-[12.5px] font-semibold cursor-pointer"
                >
                  Close
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const target = blockedByActiveRound;
                    setBlockedByActiveRound(null);
                    setAbandonTargetRound(target);
                  }}
                  className="h-10 rounded-full bg-rose-50 hover:bg-rose-100 border border-rose-200 text-rose-700 text-[12.5px] font-semibold cursor-pointer"
                >
                  End Current
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
      {/* Max 2 Hosted Mini Tournaments Limit Bottom Sheet */}
      {showHostLimitSheet && (
        <div className="absolute inset-0 z-50 bg-[#0f3d2e]/55 backdrop-blur-[2px] flex flex-col justify-end">
          <div className="w-full max-w-[560px] mx-auto rounded-t-[28px] bg-[#fffdf7] border-t border-[#0f3d2e]/12 shadow-2xl px-5 pt-3 pb-6 space-y-4">
            <div className="w-10 h-1.5 rounded-full bg-[#0f3d2e]/15 mx-auto" />
            <div className="flex flex-col items-center text-center">
              <div className="w-16 h-16 rounded-[24px] bg-[#c9f26b]/35 flex items-center justify-center">
                <div className="w-12 h-12 rounded-[18px] bg-[#c9f26b] border border-[#0f3d2e]/10 flex items-center justify-center text-[#0f3d2e]">
                  <Trophy className="w-5 h-5" />
                </div>
              </div>
              <h3
                className="font-serif text-[19px] font-bold text-[#0f3d2e] mt-3"
                style={{ fontFamily: "'Fraunces', Georgia, Cambria, serif" }}
              >
                Host Limit Reached (2 / 2)
              </h3>
              <p className="text-[13px] text-[#0f3d2e]/70 leading-relaxed mt-1.5">
                You can host up to <strong className="text-[#0f3d2e]">2 active or upcoming Group Games</strong> at a time. Complete or cancel one in{" "}
                <strong className="text-[#0f3d2e]">My Rounds</strong> before creating a new one.
              </p>
            </div>
            <div className="space-y-2">
              <button
                type="button"
                onClick={() => {
                  setShowHostLimitSheet(false);
                  switchScreen("my-rounds");
                }}
                className="w-full h-11 rounded-full bg-[#0f3d2e] hover:bg-[#1f6b4f] text-white text-[13px] font-semibold cursor-pointer"
              >
                View Group Games in Rounds
              </button>
              <button
                type="button"
                onClick={() => setShowHostLimitSheet(false)}
                className="w-full h-10 rounded-full bg-white border border-[#0f3d2e]/15 text-[#0f3d2e] text-[12.5px] font-semibold cursor-pointer"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
