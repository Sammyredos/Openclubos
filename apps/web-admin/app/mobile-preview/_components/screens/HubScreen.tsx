"use client";

import React, { useState, useRef, useEffect, useMemo, useCallback } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { formatHandicap, formatPlayerName, formatRegistrationCode, isAmateurOnlyTournament, normalizeTournamentDivisions } from "@/lib/utils";
import { resolveMediaUrl } from "@/components/ui/smart-image";
import {
  Smartphone,
  CheckCircle2,
  Trophy,
  Flag,
  FileCode2,
  RotateCcw,
  Sparkles,
  Award,
  Calendar,
  CalendarPlus,
  DollarSign,
  UserCheck,
  LogOut,
  ChevronRight,
  ChevronLeft,
  ChevronDown,
  Delete,
  Compass,
  Plus,
  Minus,
  Check,
  CheckCheck,
  ShieldCheck,
  ShieldAlert,
  ExternalLink,
  Copy,
  QrCode,
  Link2,
  TableProperties,
  ArrowLeft,
  ArrowRight,
  Info,
  Sliders,
  Maximize2,
  Minimize2,
  Building2,
  AlertTriangle,
  AlertCircle,
  ZoomIn,
  Lock,
  Users,
  Eye,
  EyeOff,
  Mail,
  UserPlus,
  MapPin,
  MapPinOff,
  GraduationCap,
  Search,
  Camera,
  Upload,
  Download,
  Mars,
  Venus,
  Loader2,
  Bell,
  Clock,
  Activity,
  CloudSun,
  Target,
  Send,
  KeyRound,
  X,
  Menu,
  Shield,
  Home,
  CalendarCheck,
  Star,
  Flame,
  Share2,
  Bookmark,
  Heart,
  Banknote,
  Phone,
  RefreshCw,
  BookUser,
  Contact,
  Bot,
  Lightbulb,
  SlidersHorizontal,
  UserMinus,
  Ban,
  MoreHorizontal,
  Trash2,
  Database,
  Crown,
  User,
  Play,
  MessageSquare,
  Layers,
  Mic,
  MoreVertical,
  Tag,
} from "lucide-react";
import {
  UserPlusIcon as SolidUserPlus,
  BellIcon as SolidBell,
  ChatBubbleLeftIcon as SolidChatBubble,
  Bars3Icon as SolidBars3,
  QrCodeIcon as SolidQrCode,
  ExclamationTriangleIcon as SolidExclamationTriangle,
  LockClosedIcon as SolidLockClosed,
  FlagIcon as SolidFlag,
  UsersIcon as SolidUsers,
  TrophyIcon as SolidTrophy,
} from "@heroicons/react/24/solid";
import { formatNumber, formatTitleCase, subscribeAdminEvents, broadcastAdminEvent, getCurrencySymbol, formatTournamentFee, formatWithOrdinal, formatShortDate, formatDateRange } from "@/lib/utils";
import { getGroupings, type GroupingData } from "@/lib/api/tournaments";
import { COURSE_BANNER_URLS, COURSE_BANNER_PERMUTATION, resolveTournamentBanner, formatFeaturedTournamentTitle } from "@/lib/tournament-banners";
import { getNigerianStates, getNigerianLGAs, NIGERIAN_STATES_LGAS } from "@/lib/nigerian-states-lgas";
import { Country, State, City } from "country-state-city";
import { io } from "socket.io-client";
import jsQR from "jsqr";
import QRCode from "qrcode";
import { toast } from "sonner";

// Extracted modules (phase 1 split)
import type {
  RealTournament,
  CourseHole,
  HoleScore,
  LeaderboardPlayer,
  AuthenticatedPlayer,
  ScreenId,
  DeviceModelId,
  DeviceColorId,
  ViewMode,
  DeviceModelSpec,
  ChassisColorSpec,
  GroupPlayer,
  DummyKeyboardConfig,
} from "../../_lib/types";
import { DEVICE_MODELS, CHASSIS_COLORS } from "../../_lib/constants";
import {
  getTwoInitials,
  addMinutesToTimeString,
  parseTeeTimeStatus,
  generateUniqueQrMatrix,
  getAppOrigin,
  getAppHostname,
  getUserInviteCode,
  getUserNameSlug,
  formatCompactFee,
  formatTournamentDuration,
  normalizeCountryCode,
} from "../../_lib/helpers";
import { GroupPlayerAvatarItem } from "../GroupPlayerAvatarItem";
import { LuxuryClubCrest } from "../LuxuryClubCrest";
import { SplashScreen } from "../SplashScreen";
import { ScoringScreen } from "../ScoringScreen";
import {
  fetchMyPlayGolfSessionsShared,
  getCachedPlayGolfSessions,
  subscribePlayGolfSessions,
} from "@/lib/api/play-golf";
import {
  getCachedActiveSpotlightAds,
  getSpotlightTheme,
  listActiveSpotlightAds,
  recordSpotlightClick,
  recordSpotlightImpression,
  type SpotlightAdItem,
} from "@/lib/api/spotlight-ads";
import {
  getMyMarkerAssignments,
  type MarkerAssignmentSummary,
} from "@/lib/api/tournaments";
import { usePreferredCurrency } from "../../_lib/currency";



export function HubScreen({ ctx }: { ctx: any }) {
  usePreferredCurrency();
  const {
    targetScreen,
    showToast,
    playingNowCarouselRef,
    parseHandicapDisplay,
    parseTournamentDateBadge,
    switchScreen,
    setShowQrCodeModal,
    setQrModalTab,
    setShowMenuDrawer,
    setActiveBottomNavTab,
    openTournamentDetails,
    incomingFriendRequests = [],
    friendsOnCourse = [],
    dbAcceptedFriends = [],
    lastUnreadSender,
    unreadCountsBySender = {},
    setActiveChatFriend,
    setSelectedPlayerForScorecard,
    openPlayerProfile,
    setScorecardViewSection,
    unreadMessagesCount,
    liveTournaments,
    registeredTournamentIds = [],
    recentRounds,
    activeCompetitorsData,
    authenticatedPlayer,
    isPlayerOnline,
    unreadNotificationsCount,
    currentDisplayName,
    currentInitials,
    renderBottomNav,
    currentIsPro,
    currentFirstName,
    currentLocation,
    currentHandicap,
    getInMemoryMobileToken,
    openTournamentMarker,
  } = ctx;

  const [markerAssignments, setMarkerAssignments] = useState<MarkerAssignmentSummary[]>([]);

  useEffect(() => {
    const token = getInMemoryMobileToken?.();
    if (!token || !authenticatedPlayer?.id) {
      setMarkerAssignments([]);
      return;
    }
    let active = true;
    getMyMarkerAssignments(token)
      .then((list) => {
        if (active) {
          setMarkerAssignments(
            (list || []).filter((a) => String(a.markerStatus).toUpperCase() !== "ATTESTED"),
          );
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [authenticatedPlayer?.id]);

  // Friends ("Golf companions") card on Hub always opens My Friends directly
  // so users never get unexpectedly redirected to Add Friends.
  const pendingReqCount = Array.isArray(incomingFriendRequests) ? incomingFriendRequests.length : 0;
  const handleFriendsNavigation = useCallback(() => {
    switchScreen("my-friends");
  }, [switchScreen]);

  const [playGolfSessions, setPlayGolfSessions] = useState<{ rounds: any[]; minis: any[] }>(() => {
    const cached = getCachedPlayGolfSessions();
    return cached ? { rounds: cached.rounds, minis: cached.minis } : { rounds: [], minis: [] };
  });

  const userCountryCode = React.useMemo(
    () => normalizeCountryCode((authenticatedPlayer as any)?.country),
    [authenticatedPlayer],
  );

  const [spotlightAds, setSpotlightAds] = useState<SpotlightAdItem[]>(
    () => getCachedActiveSpotlightAds(userCountryCode) || [],
  );
  const [spotlightIdx, setSpotlightIdx] = useState(0);
  const [isHubScrolled, setIsHubScrolled] = useState(false);
  const hubTopSentinelRef = React.useRef<HTMLDivElement | null>(null);
  const spotlightCarouselRef = React.useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (targetScreen !== "hub") {
      setIsHubScrolled(false);
      return;
    }
    const sentinel = hubTopSentinelRef.current;
    if (!sentinel || typeof IntersectionObserver === "undefined") return;
    const observer = new IntersectionObserver(
      (entries) => {
        const entry = entries[0];
        if (entry) {
          setIsHubScrolled(!entry.isIntersecting);
        }
      },
      { threshold: 0 },
    );
    observer.observe(sentinel);
    return () => observer.disconnect();
  }, [targetScreen]);
  const spotlightPausedRef = React.useRef(false);
  const trackedImpressionsRef = React.useRef<Set<string>>(new Set());

  useEffect(() => {
    let cancelled = false;
    void listActiveSpotlightAds(userCountryCode).then((ads) => {
      if (!cancelled) {
        setSpotlightAds(ads);
        setSpotlightIdx(0);
      }
    });
    return () => {
      cancelled = true;
    };
  }, [userCountryCode]);

  // Auto-scroll smoothly between multiple active Spotlight Ads every 5s (pauses on touch/drag or hidden tab)
  useEffect(() => {
    if (spotlightAds.length <= 1 || targetScreen !== "hub") return;
    const timer = window.setInterval(() => {
      if (typeof document !== "undefined" && document.hidden) return;
      if (spotlightPausedRef.current) return;
      const el = spotlightCarouselRef.current;
      if (!el || el.clientWidth <= 0) return;
      setSpotlightIdx((prev) => {
        const next = (prev + 1) % spotlightAds.length;
        el.scrollTo({ left: next * el.clientWidth, behavior: "smooth" });
        return next;
      });
    }, 5000);
    return () => window.clearInterval(timer);
  }, [spotlightAds.length, targetScreen]);

  const activeSpotlightAd = spotlightAds[spotlightIdx] || spotlightAds[0] || null;

  useEffect(() => {
    if (!activeSpotlightAd?.id || targetScreen !== "hub") return;
    if (trackedImpressionsRef.current.has(activeSpotlightAd.id)) return;
    trackedImpressionsRef.current.add(activeSpotlightAd.id);
    recordSpotlightImpression(activeSpotlightAd.id);
  }, [activeSpotlightAd?.id, targetScreen]);

  const handleOpenSpotlightAd = async (ad: SpotlightAdItem) => {
    recordSpotlightClick(ad.id);
    if (ad.tournamentId) {
      const matched = (Array.isArray(liveTournaments) ? liveTournaments : []).find(
        (t: any) => t?.id === ad.tournamentId,
      );
      if (matched && typeof openTournamentDetails === "function") {
        openTournamentDetails(matched);
        return;
      }
      try {
        const apiBase = process.env.NEXT_PUBLIC_API_URL || "/api";
        const res = await fetch(`${apiBase}/tournaments/${encodeURIComponent(ad.tournamentId)}`, {
          cache: "no-store",
        });
        if (res.ok) {
          const data = await res.json().catch(() => null);
          if (data?.id && typeof openTournamentDetails === "function") {
            openTournamentDetails({
              ...data,
              venue: data.course?.name || data.venue || data.club?.name || "",
              courseName: data.course?.name || data.venue || "",
              organizerClub: data.club?.name || "",
              clubLogo: data.club?.logo || null,
            });
            return;
          }
        }
      } catch {
        // fallback below
      }
      switchScreen("tournaments");
      return;
    }
    if (ad.targetUrl) {
      window.open(ad.targetUrl, "_blank", "noopener,noreferrer");
      return;
    }
    switchScreen("tournaments");
  };

  // Prefetch Play Golf sessions on Home mount and stay live-synced via optimistic store
  useEffect(() => {
    const unsubscribe = subscribePlayGolfSessions((snap) => {
      setPlayGolfSessions({ rounds: snap.rounds, minis: snap.minis });
    });
    const token =
      typeof getInMemoryMobileToken === "function" ? getInMemoryMobileToken() : null;
    if (token || authenticatedPlayer?.id) {
      void fetchMyPlayGolfSessionsShared(token, {
        allowCookieAuth: Boolean(authenticatedPlayer?.id),
      });
    }
    return () => unsubscribe();
  }, [getInMemoryMobileToken, authenticatedPlayer?.id]);

  const upcomingPlayGolfMinis = React.useMemo(
    () =>
      (playGolfSessions.minis || []).filter((m: any) => {
        const st = String(m?.status || "").toUpperCase();
        return st === "WAITING" || st === "LOBBY" || st === "IN_PROGRESS";
      }),
    [playGolfSessions.minis],
  );

  const inProgressPlayGolfRounds = React.useMemo(
    () =>
      (playGolfSessions.rounds || []).filter(
        (r: any) => String(r?.status || "").toUpperCase() === "IN_PROGRESS",
      ),
    [playGolfSessions.rounds],
  );

  const upcomingRegisteredRounds = React.useMemo(() => {
    const regSet = new Set(Array.isArray(registeredTournamentIds) ? registeredTournamentIds : []);
    return (Array.isArray(liveTournaments) ? liveTournaments : []).filter((t: any) => {
      if (!t?.id || !regSet.has(t.id)) return false;
      const st = String(t.status || t.rawStatus || "").toUpperCase();
      return st !== "COMPLETED" && st !== "CANCELLED";
    });
  }, [liveTournaments, registeredTournamentIds]);

  const totalUpcomingRoundsCount =
    upcomingRegisteredRounds.length +
    upcomingPlayGolfMinis.length +
    inProgressPlayGolfRounds.length;

  const ongoingRoundVenue = React.useMemo(() => {
    const liveMini = upcomingPlayGolfMinis.find(
      (m: any) => String(m?.status || "").toUpperCase() === "IN_PROGRESS",
    );
    if (liveMini) {
      return liveMini.course?.name || liveMini.name || "Golf Course";
    }
    const liveCasual = inProgressPlayGolfRounds[0];
    if (liveCasual) {
      return liveCasual.course?.name || "Golf Course";
    }
    const liveOfficial = upcomingRegisteredRounds.find((t: any) => {
      const st = String(t?.status || t?.rawStatus || "").toUpperCase();
      return st === "LIVE" || st === "ONGOING" || st === "IN_PROGRESS";
    });
    if (liveOfficial) {
      return (
        liveOfficial.courseName ||
        liveOfficial.venue ||
        liveOfficial.organizerClub ||
        formatTitleCase(liveOfficial.name)
      );
    }
    return null;
  }, [upcomingPlayGolfMinis, inProgressPlayGolfRounds, upcomingRegisteredRounds]);

  const nextUpcomingEventLabel = React.useMemo(() => {
    const candidates: Array<{ name: string; time: number }> = [];
    for (const t of upcomingRegisteredRounds) {
      const ts = t.startDate ? new Date(t.startDate).getTime() : Number.MAX_SAFE_INTEGER;
      candidates.push({
        name: formatTitleCase(t.name),
        time: isNaN(ts) ? Number.MAX_SAFE_INTEGER : ts,
      });
    }
    for (const m of upcomingPlayGolfMinis) {
      const isLive = String(m.status || "").toUpperCase() === "IN_PROGRESS";
      const ts = isLive
        ? 0
        : m.scheduledAt
          ? new Date(m.scheduledAt).getTime()
          : Date.now();
      candidates.push({
        name: m.name,
        time: isNaN(ts) ? Date.now() : ts,
      });
    }
    for (const r of inProgressPlayGolfRounds) {
      candidates.push({
        name: r.course?.name || "Normal Round",
        time: 0,
      });
    }
    candidates.sort((a, b) => a.time - b.time);
    return candidates[0]?.name || null;
  }, [upcomingRegisteredRounds, upcomingPlayGolfMinis, inProgressPlayGolfRounds]);

  const myRoundsSection = (
    <div
      className="w-full px-4 pt-3.5 pb-5"
      id="rounds"
    >
      {/* Section Header */}
      <div className="flex items-center justify-between mb-2.5">
        <h3 className="font-serif text-[17px] font-bold text-[#0f3d2e] tracking-tight">
          My Rounds
        </h3>
        <button
          type="button"
          onClick={() => switchScreen("my-rounds")}
          className="text-[13px] font-semibold text-[#132247] hover:text-[#1A2E5F] transition-colors cursor-pointer"
        >
          View Schedule
        </button>
      </div>

      {/* Upcoming / Ongoing Rounds Card (Regal Deep Navy #132247 + Champagne Gold #E5C158) */}
      <div
        role="button"
        tabIndex={0}
        onClick={() => switchScreen("my-rounds")}
        onKeyDown={(e) => {
          if (e.key === "Enter" || e.key === " ") {
            e.preventDefault();
            switchScreen("my-rounds");
          }
        }}
        className="relative bg-[#132247] hover:bg-[#1A2E5F] text-[#F9F6F0] rounded-[28px] p-5 overflow-hidden shadow-xs border border-[#1E3365] transition-colors cursor-pointer group"
      >
        <div className="relative z-10 flex items-center justify-between gap-3.5">
          <div className="flex items-center gap-3.5 min-w-0 flex-1">
            {/* Count Tile */}
            <div className="w-13 h-13 rounded-2xl border border-white/15 bg-white/10 flex items-center justify-center shrink-0">
              <span
                className="font-serif text-[24px] font-bold text-[#fffdf7] select-none leading-none tabular-nums"
                style={{ fontFamily: "'Fraunces', Georgia, Cambria, serif" }}
              >
                {totalUpcomingRoundsCount}
              </span>
            </div>

            {/* Titles — Smartly switches to Ongoing Round & Venue when playing */}
            <div className="min-w-0 flex-1">
              <h4
                className="font-serif text-[16.5px] font-bold text-[#fffdf7] tracking-tight leading-snug truncate"
                style={{ fontFamily: "'Fraunces', Georgia, Cambria, serif" }}
              >
                {ongoingRoundVenue ? "Ongoing Round" : "Upcoming Rounds"}
              </h4>
              <p className="text-[13px] font-normal text-white/75 mt-0.5 truncate">
                {ongoingRoundVenue
                  ? `Venue: ${ongoingRoundVenue}`
                  : nextUpcomingEventLabel
                    ? `Next: ${nextUpcomingEventLabel}`
                    : "No upcoming rounds scheduled yet"}
              </p>
            </div>
          </div>

          {/* Champagne Gold Action Button */}
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              switchScreen("tournaments");
            }}
            className="w-11 h-11 bg-[#E5C158] hover:bg-[#ECCE74] active:scale-95 text-[#132247] rounded-full flex items-center justify-center shadow-md shadow-black/20 transition-transform cursor-pointer shrink-0"
            title="Browse Tournaments to Join"
            aria-label="Browse Tournaments to Join"
          >
            <Plus className="w-5 h-5 stroke-[2.2]" />
          </button>
        </div>
      </div>
    </div>
  );

  return (
    <>
        {targetScreen === "hub" && (
          <div className="flex-1 min-h-full flex flex-col pb-0 bg-[#f5f1e6] relative overflow-x-hidden">
            {/* 1px Scroll Sentinel to toggle full-width transparent black bar on scroll */}
            <div ref={hubTopSentinelRef} className="w-full h-[12px] -mb-[12px] pointer-events-none shrink-0" aria-hidden="true" />

            {/* Static Pinned Top-Right 3 Action Icons (Full-width light transparent black bar on scroll matching exact icon row height) */}
            <div className="sticky top-0 z-30 h-0 overflow-visible pointer-events-none">
              <div
                className={`w-full px-4 py-2.5 flex items-center justify-end transition-all duration-200 ${
                  isHubScrolled
                    ? "bg-black/15 backdrop-blur-sm pointer-events-auto"
                    : "bg-transparent pointer-events-none"
                }`}
              >
                <div className="pointer-events-auto inline-flex items-center gap-2 sm:gap-2.5">
                  {/* User Plus (Add Friends & Pending Requests) */}
                  <button
                    type="button"
                    onClick={() => switchScreen("add-friends")}
                    className="w-11 h-11 rounded-full bg-black/15 hover:bg-black/25 active:scale-95 border border-white/30 shadow-xs backdrop-blur-sm flex items-center justify-center text-white transition-all cursor-pointer relative"
                    title={pendingReqCount > 0 ? `${pendingReqCount} Pending Friend Request${pendingReqCount > 1 ? "s" : ""}` : "Friends & Requests"}
                    aria-label="Friends & Requests"
                  >
                    <SolidUserPlus className="h-[22px] w-[22px] text-white" />
                    {pendingReqCount > 0 && (
                      <span className="absolute -top-1 -right-1 min-w-[18px] h-[18px] px-1 rounded-full bg-[#c9f26b] text-[#0f3d2e] text-[10px] font-extrabold border-2 border-[#0f3d2e] flex items-center justify-center">
                        {pendingReqCount > 9 ? "9+" : pendingReqCount}
                      </span>
                    )}
                  </button>

                  {/* Notification Bell with Badge */}
                  <button
                    type="button"
                    onClick={() => switchScreen("notifications")}
                    className="w-11 h-11 rounded-full bg-black/15 hover:bg-black/25 active:scale-95 border border-white/30 shadow-xs backdrop-blur-sm flex items-center justify-center text-white transition-all cursor-pointer relative"
                    title="Notifications"
                    aria-label="Notifications"
                  >
                    <SolidBell className="h-[22px] w-[22px] text-white" />
                    {unreadNotificationsCount > 0 && (
                      <span className="absolute -top-1 -right-1 min-w-[18px] h-[18px] rounded-full bg-[#EF4444] border-2 border-white text-white text-[10px] font-bold flex items-center justify-center px-1 shadow-xs leading-none">
                        {unreadNotificationsCount > 9 ? "9+" : unreadNotificationsCount}
                      </span>
                    )}
                  </button>

                  {/* Direct Messages Icon with Live Database Unread Notification Badge */}
                  <button
                    type="button"
                    onClick={() => switchScreen("my-friends")}
                    className="w-11 h-11 rounded-full bg-black/15 hover:bg-black/25 active:scale-95 border border-white/30 shadow-xs backdrop-blur-sm flex items-center justify-center text-white transition-all cursor-pointer relative"
                    title="Direct Messages"
                    aria-label="Direct Messages"
                  >
                    <SolidChatBubble className="h-[22px] w-[22px] text-white" />
                    {unreadMessagesCount > 0 && (
                      <span className="absolute -top-1 -right-1 min-w-[17px] h-[17px] rounded-full bg-[#0f3d2e] border-2 border-white text-white text-[9.5px] font-bold flex items-center justify-center px-1 shadow-xs leading-none">
                        {unreadMessagesCount}
                      </span>
                    )}
                  </button>
                </div>
              </div>
            </div>

            {/* --- 1. TOP SCENIC SUNSET GOLF HERO (SAGAMU GOLF COURSE, AFRICA) --- */}
            <div className="relative w-full h-[325px] shrink-0 overflow-hidden">
              {/* Course Landscape Photo: Sagamu Golf Club, Ogun State, Africa */}
              <div
                className="absolute inset-0 bg-cover bg-center transition-transform duration-700"
                style={{ backgroundImage: "url('/images/competitor/sagamu_golf_course.jpg')" }}
              />

              {/* Protective Contrast Dark Gradient (Crystal clear photo, NO white haze) */}
              <div className="absolute inset-0 bg-gradient-to-b from-black/65 via-black/30 to-black/55 pointer-events-none" />

              {/* Header Content */}
              <div className="relative z-10 px-4 pt-16 pb-8 flex flex-col justify-end h-full w-full">

                {/* Competitor Profile Block: Avatar positioned directly at the top of the welcome text */}
                {/* Horizontal Hero Identity Row: Avatar | Greeting + PRO + Name + Club | QR Code Button */}
                <div className="w-full flex items-center justify-between gap-3 pb-1.5">
                  <div className="flex items-center gap-3 min-w-0 flex-1">
                    {/* Player Avatar with Lime Ring & Verified Check Badge */}
                    <button
                      type="button"
                      onClick={() => openPlayerProfile?.(authenticatedPlayer)}
                      className="relative shrink-0 cursor-pointer active:scale-95 transition-transform"
                      title="View My Profile"
                      aria-label="View My Profile"
                    >
                      <div className="w-[54px] h-[54px] rounded-2xl border-2 border-[#c9f26b] overflow-hidden shadow-xl bg-gradient-to-br from-[#009A60] to-[#0A5536] flex items-center justify-center select-none">
                        {authenticatedPlayer?.avatar && (authenticatedPlayer.avatar.startsWith('/') || authenticatedPlayer.avatar.startsWith('http') || authenticatedPlayer.avatar.startsWith('data:')) ? (
                          <img
                            src={resolveMediaUrl(authenticatedPlayer.avatar)}
                            alt={currentDisplayName}
                            className="w-full h-full object-cover"
                            onError={(e) => {
                              const target = e.target as HTMLElement;
                              target.style.display = "none";
                              const parent = target.parentElement;
                              if (parent && !parent.querySelector('.fallback-initials')) {
                                const span = document.createElement('span');
                                span.className = 'fallback-initials text-[18px] font-bold tracking-tight text-white drop-shadow-sm select-none';
                                span.innerText = currentInitials;
                                parent.appendChild(span);
                              }
                            }}
                          />
                        ) : (
                          <span className="text-[18px] font-bold tracking-tight text-white drop-shadow-sm select-none">
                            {currentInitials}
                          </span>
                        )}
                      </div>
                      {Boolean(authenticatedPlayer?.isVerifiedPro) && (
                        <div className="absolute -bottom-1 -right-1 w-5 h-5 rounded-full bg-[#c9f26b] border-2 border-[#0f3d2e] flex items-center justify-center shadow-xs">
                          <Check className="w-2.5 h-2.5 text-[#0f3d2e] stroke-[3]" />
                        </div>
                      )}
                    </button>

                    {/* Greeting + PRO Pill + Full Name + Home Club */}
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-1.5 mb-0.5">
                        <span className="text-[10px] font-bold uppercase tracking-[0.16em] text-[#c9f26b] drop-shadow-[0_1px_2px_rgba(0,0,0,0.65)]">
                          {(() => {
                            const h = new Date().getHours();
                            if (h < 12) return "GOOD MORNING";
                            if (h < 17) return "GOOD AFTERNOON";
                            return "GOOD EVENING";
                          })()}
                        </span>
                        {currentIsPro && (
                          <span className="shrink-0 text-[9.5px] font-extrabold uppercase px-1.5 py-0.5 rounded-md bg-[#c9f26b] text-[#0f3d2e] tracking-wider leading-none shadow-xs">
                            PRO
                          </span>
                        )}
                      </div>

                      {currentDisplayName ? (
                        <h2
                          className="font-serif text-[22px] font-bold text-white tracking-tight leading-tight drop-shadow-[0_2px_8px_rgba(0,0,0,0.85)] truncate"
                          style={{ fontFamily: "'Fraunces', Georgia, Cambria, serif" }}
                          title={currentDisplayName}
                        >
                          {currentDisplayName}
                        </h2>
                      ) : (
                        <span className="inline-block h-6 w-32 rounded-lg bg-white/25 animate-pulse" />
                      )}

                      <div className="mt-0.5 flex items-center gap-1 text-[12px] font-medium text-white/85 truncate drop-shadow-[0_1px_2px_rgba(0,0,0,0.65)]">
                        <span className="truncate">{currentLocation}</span>
                      </div>
                    </div>
                  </div>

                  {/* Right: Frosted-White Glass QR Code Action Button */}
                  <button
                    type="button"
                    onClick={() => {
                      setQrModalTab("display");
                      setShowQrCodeModal(true);
                    }}
                    className="w-11 h-11 rounded-2xl bg-white/20 hover:bg-white/30 active:scale-95 border border-white/30 shadow-sm backdrop-blur-md flex items-center justify-center text-white transition-all cursor-pointer shrink-0 group"
                    title="My QR Code & Scanner"
                    aria-label="My QR Code & Scanner"
                  >
                    <SolidQrCode className="h-5 w-5 text-white group-hover:scale-105 transition-transform shrink-0" />
                  </button>
                </div>
              </div>
            </div>

            {/* --- 2. DUAL FLOATING ACTION CARDS (EDITORIAL PAPER STYLE) --- */}
            <div className="-mt-5 px-4 relative z-10 w-full">
              <div className="grid grid-cols-2 gap-2.5">
                {/* Left Card: Friends (Opens My Friends directly) */}
                <button
                  type="button"
                  onClick={handleFriendsNavigation}
                  className="min-h-[68px] bg-[#fffdf7] rounded-[20px] px-3 py-3 shadow-[0_6px_18px_rgba(15,61,46,0.06)] border border-[#0f3d2e]/10 flex items-center gap-2.5 hover:border-[#1f6b4f]/30 transition-all cursor-pointer group active:scale-[0.98] min-w-0 overflow-hidden"
                  title="My Friends"
                >
                  <div className="w-9 h-9 rounded-xl bg-[#0f3d2e] flex items-center justify-center shrink-0 shadow-xs group-hover:scale-105 transition-transform">
                    <SolidUsers className="h-[18px] w-[18px] text-white" />
                  </div>
                  <div className="flex flex-col text-left min-w-0 flex-1 justify-center overflow-hidden">
                    <span className="font-serif text-[16px] font-bold text-[#0f3d2e] truncate tracking-tight leading-tight">
                      Friends
                    </span>
                    <span className="text-[11px] font-normal text-[#0f3d2e]/55 truncate leading-tight mt-0.5">
                      Golf companions
                    </span>
                  </div>
                </button>

                {/* Right Card: HCP */}
                <button
                  type="button"
                  onClick={() => switchScreen("handicap-tracker")}
                  className="min-h-[68px] bg-[#fffdf7] rounded-[20px] px-3 py-3 shadow-[0_6px_18px_rgba(15,61,46,0.06)] border border-[#0f3d2e]/10 flex items-center gap-2.5 hover:border-[#1f6b4f]/30 transition-all cursor-pointer group active:scale-[0.98] min-w-0 overflow-hidden"
                >
                  <div className="w-9 h-9 rounded-xl bg-[#0f3d2e] flex items-center justify-center shrink-0 shadow-xs group-hover:scale-105 transition-transform">
                    <SolidTrophy className="h-[18px] w-[18px] text-white" />
                  </div>
                  <div className="flex flex-col text-left min-w-0 flex-1 justify-center overflow-hidden">
                    <span className="font-serif text-[16px] font-bold text-[#0f3d2e] truncate tracking-tight leading-tight">
                      {currentHandicap} HCP
                    </span>
                    <span className="text-[11px] font-normal text-[#0f3d2e]/55 truncate leading-tight mt-0.5">
                      Handicap index
                    </span>
                  </div>
                </button>
              </div>
            </div>

            {/* --- 2.2 OFFICIAL MARKER DUTY CARD (Only when assigned to a tournament flight) --- */}
            {markerAssignments.length > 0 && (
              <div className="px-4 pt-4">
                {markerAssignments.slice(0, 1).map((duty) => (
                  <button
                    key={duty.groupId}
                    type="button"
                    onClick={() => openTournamentMarker?.(duty.markerCode)}
                    className="w-full text-left rounded-[22px] bg-[#0f3d2e] p-4 text-white shadow-[0_10px_24px_rgba(15,61,46,0.18)] border border-[#c9f26b]/25 active:scale-[0.99] transition-transform cursor-pointer"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-[#c9f26b] text-[#0f3d2e] text-[10px] font-extrabold uppercase tracking-wider">
                        MARKER DUTY · ROUND {duty.day}
                      </span>
                      <span className="text-[11px] font-bold text-[#c9f26b] tabular-nums">
                        {duty.markerCode}
                      </span>
                    </div>
                    <p className="text-[15.5px] font-bold text-white mt-2.5 leading-snug truncate">
                      {duty.flightName} · {duty.tournamentName}
                    </p>
                    <div className="mt-2 flex items-center justify-between text-[12px] text-white/75">
                      <span>
                        {duty.playerCount} players · {duty.holesScoredCount}/18 holes scored
                      </span>
                      <span className="font-bold text-[#c9f26b]">
                        {duty.holesScoredCount > 0 ? "Resume →" : "Start Scoring →"}
                      </span>
                    </div>
                  </button>
                ))}
              </div>
            )}

            {/* --- 2.5 PLAYING NOW — ON THE COURSE (NO "See all" / "View more" link) --- */}
            <div className="w-full px-4 pt-6 pb-3">
              <div className="mb-3">
                <div className="flex items-center gap-1.5 mb-0.5">
                  <span className="w-2 h-2 rounded-full bg-[#22c55e] animate-pulse shrink-0" />
                  <span className="text-[10.5px] font-bold uppercase tracking-[0.16em] text-[#1f6b4f]">
                    PLAYING NOW
                  </span>
                </div>
                <h3 className="font-serif text-[17px] font-bold text-[#0f3d2e] tracking-tight leading-tight">
                  Friends on the Course
                </h3>
              </div>

              {friendsOnCourse.length > 0 ? (
                <div
                  ref={playingNowCarouselRef}
                  onWheel={(e) => {
                    if (e.deltaY !== 0) {
                      e.currentTarget.scrollLeft += e.deltaY;
                    }
                  }}
                  onMouseDown={(e) => {
                    const el = e.currentTarget;
                    el.dataset.isDown = "true";
                    el.dataset.startX = String(e.pageX - el.offsetLeft);
                    el.dataset.scrollLeft = String(el.scrollLeft);
                    el.dataset.moved = "false";
                  }}
                  onMouseLeave={(e) => {
                    e.currentTarget.dataset.isDown = "false";
                  }}
                  onMouseUp={(e) => {
                    e.currentTarget.dataset.isDown = "false";
                  }}
                  onMouseMove={(e) => {
                    const el = e.currentTarget;
                    if (el.dataset.isDown !== "true") return;
                    e.preventDefault();
                    const x = e.pageX - el.offsetLeft;
                    const startX = Number(el.dataset.startX);
                    const scrollLeftStart = Number(el.dataset.scrollLeft);
                    const walk = (x - startX) * 1.4;
                    if (Math.abs(walk) > 6) {
                      el.dataset.moved = "true";
                    }
                    el.scrollLeft = scrollLeftStart - walk;
                  }}
                  className="flex items-stretch gap-3 overflow-x-auto scrollbar-hide no-scrollbar pb-1 scroll-smooth cursor-grab active:cursor-grabbing select-none"
                  style={{ scrollbarWidth: "none", msOverflowStyle: "none" }}
                >
                  {friendsOnCourse.slice(0, 8).map((friend: any) => {
                    const pg = friend.playGolfScorecard;
                    const competitor = !pg
                      ? activeCompetitorsData.find(
                          (c: any) =>
                            c.id === friend.id ||
                            c.name?.toLowerCase() === friend.name?.toLowerCase(),
                        )
                      : null;
                    const eventSub =
                      pg?.courseName ||
                      pg?.tournamentLabel ||
                      competitor?.club ||
                      competitor?.tournament ||
                      friend.courseName ||
                      friend.club ||
                      friend.tournament ||
                      "Golf Course";
                    // Derive hole progress and score-to-par atomically from the same holes snapshot
                    // so the score never runs ahead of or behind the displayed hole.
                    const pgHoles = Array.isArray(pg?.holes) ? pg.holes : [];
                    const pgPlayed = pgHoles.filter((h: any) => Number(h?.strokes ?? h?.score ?? 0) > 0);
                    const compHoles = Array.isArray(competitor?.holes) ? competitor.holes : [];
                    const compPlayed = compHoles.filter((h: any) => Number(h?.strokes ?? h?.score ?? 0) > 0);

                    const rawThru = pg
                      ? (pgPlayed.length > 0 ? pgPlayed.length : Number(pg.holesCompleted ?? 0))
                      : competitor
                        ? (compPlayed.length > 0 ? compPlayed.length : Number(competitor.thru ?? 0))
                        : Number(friend.thru ?? friend.holeNumber ?? 0);

                    const expectedTotalHoles = pg?.holesMode && pg.holesMode !== "FULL_18" ? 9 : 18;
                    const holeLabel =
                      rawThru >= expectedTotalHoles
                        ? "Final"
                        : rawThru > 0
                          ? `Hole ${rawThru}`
                          : pg?.holesMode === "BACK_9"
                            ? "Back 9"
                            : pg?.holesMode === "FRONT_9"
                              ? "Front 9"
                              : "Teeing Off";

                    const formatDiffStr = (diff: number) =>
                      diff === 0 ? "E" : diff > 0 ? `+${diff}` : `${diff}`;

                    const computedToPar = (() => {
                      if (pg) {
                        if (pgPlayed.length > 0) {
                          const diff = pgPlayed.reduce(
                            (acc: number, h: any) =>
                              acc + (Number(h?.strokes ?? h?.score ?? 0) - Number(h?.par ?? 4)),
                            0,
                          );
                          return formatDiffStr(diff);
                        }
                        if (rawThru === 0) return "E";
                        const raw = String(pg.toPar ?? "").trim();
                        if (raw === "0" || !raw) return "E";
                        return raw;
                      }
                      if (competitor) {
                        if (compPlayed.length > 0) {
                          const diff = compPlayed.reduce(
                            (acc: number, h: any) =>
                              acc + (Number(h?.strokes ?? h?.score ?? 0) - Number(h?.par ?? 4)),
                            0,
                          );
                          return formatDiffStr(diff);
                        }
                        if (competitor.toPar !== undefined && competitor.toPar !== null && String(competitor.toPar).trim() !== "") {
                          const s = String(competitor.toPar).trim();
                          if (s === "0") return "E";
                          if (/^[+-]?\d+$|^E$/i.test(s)) return s.startsWith("-") || s.startsWith("+") || s.toUpperCase() === "E" ? s : `+${s}`;
                        }
                        return "E";
                      }
                      if (typeof friend.score === "string" && /^[+-]?\d+$|^E$/i.test(friend.score.trim())) {
                        const s = friend.score.trim();
                        return s === "0" ? "E" : s;
                      }
                      return "E";
                    })();
                    return (
                      <button
                        key={friend.id}
                        type="button"
                        onClick={() => {
                          if (playingNowCarouselRef.current?.dataset.moved === "true") {
                            playingNowCarouselRef.current.dataset.moved = "false";
                            return;
                          }
                          if (pg) {
                            setSelectedPlayerForScorecard({
                              id: pg.id,
                              sessionId:
                                pg.sessionId ||
                                pg.casualRoundId ||
                                pg.miniTournamentId ||
                                friend.sessionId ||
                                null,
                              tournamentId: null,
                              name: pg.name,
                              initials: pg.initials,
                              avatar: pg.avatar,
                              hcp: pg.hcp ?? 0,
                              isPro: Boolean(pg.isPro),
                              club: pg.courseName || "Golf Course",
                              tournament: pg.tournamentLabel || pg.courseName || "Live Round",
                              flight: pg.mode === "mini" ? `Code ${pg.joinCode || ""}`.trim() : "Normal Round",
                              scoringFormat: pg.scoringFormat || "STROKE_PLAY",
                              stablefordPoints: pg.stablefordPoints ?? null,
                              mode: pg.mode || "casual",
                              holesMode: pg.holesMode || (pgHoles.length > 0 && pgHoles.length <= 9 ? (Number(pgHoles[0]?.hole ?? 1) >= 10 ? "BACK_9" : "FRONT_9") : "FULL_18"),
                              position: "LIVE",
                              toPar: computedToPar,
                              thru: rawThru,
                              gross: pg.totalStrokes > 0 ? pg.totalStrokes : "--",
                              holes: pgHoles,
                            });
                            setScorecardViewSection("all");
                            switchScreen("player-scorecard");
                            return;
                          }
                          if (competitor) {
                            setSelectedPlayerForScorecard(competitor);
                            setScorecardViewSection("all");
                            switchScreen("player-scorecard");
                          } else {
                            setSelectedPlayerForScorecard({
                              id: friend.id,
                              sessionId: friend.sessionId || null,
                              tournamentId: null,
                              mode: friend.mode || "casual",
                              holesMode: friend.holesMode || "FULL_18",
                              name: friend.name,
                              initials: friend.initials,
                              avatar: friend.avatar,
                              hcp: friend.hcp ?? 0,
                              club: eventSub,
                              tournament: eventSub,
                              toPar: computedToPar,
                              thru: rawThru,
                              gross: "--",
                              holes: [],
                            });
                            setScorecardViewSection("all");
                            switchScreen("player-scorecard");
                          }
                        }}
                        className="w-[206px] shrink-0 text-left rounded-[20px] bg-[#fffdf7] border border-[#0f3d2e]/10 p-3 shadow-[0_4px_14px_rgba(15,61,46,0.05)] hover:border-[#1f6b4f]/30 active:scale-[0.98] transition-all cursor-pointer flex flex-col justify-between gap-2.5"
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          <div className="relative shrink-0">
                            <div className={`w-9 h-9 rounded-xl border border-[#0f3d2e]/10 overflow-hidden ${friend.bg || "bg-[#0f3d2e] text-white"} flex items-center justify-center font-bold text-[12px]`}>
                              {(friend as any).avatar ? (
                                <img src={resolveMediaUrl((friend as any).avatar)} alt={friend.name} loading="lazy" decoding="async" className="w-full h-full object-cover" />
                              ) : (
                                <span>
                                  {friend.initials || (friend.name ? friend.name.split(" ").map((n: string) => n[0]).join("").slice(0, 2).toUpperCase() : "")}
                                </span>
                              )}
                            </div>
                            {isPlayerOnline(friend) && (
                              <span className="absolute -bottom-0.5 -right-0.5 w-2.5 h-2.5 rounded-full bg-[#00E676] border-2 border-[#fffdf7]" />
                            )}
                          </div>
                          <div className="min-w-0 flex-1">
                            <div className="text-[13px] font-bold text-[#0f3d2e] truncate leading-tight">
                              {friend.name}
                            </div>
                            <div className="text-[11px] font-medium text-[#0f3d2e]/55 truncate mt-0.5">
                              {eventSub}
                            </div>
                          </div>
                        </div>

                        <div className="flex items-center justify-between gap-2">
                          <span className="px-2.5 py-1 rounded-full bg-[#c9f26b] text-[#0f3d2e] text-[10.5px] font-bold leading-none">
                            {holeLabel}
                          </span>
                          <span
                            className={`font-serif text-[18px] font-bold tabular-nums leading-none ${
                              computedToPar.startsWith("-")
                                ? "text-[#1f6b4f]"
                                : computedToPar.startsWith("+")
                                  ? "text-rose-600"
                                  : "text-[#0f3d2e]"
                            }`}
                            style={{ fontFamily: "'Fraunces', Georgia, Cambria, serif" }}
                          >
                            {computedToPar}
                          </span>
                        </div>
                      </button>
                    );
                  })}
                </div>
              ) : (
                /* Compact Empty State Card (Inter font, smaller height, filled icon) */
                <div className="w-full rounded-[20px] border-2 border-dashed border-[#0f3d2e]/20 bg-[#fffdf7] px-4 py-3.5 flex flex-col gap-2.5 shadow-2xs select-none">
                  <div className="flex items-center gap-2.5">
                    <div className="w-9 h-9 rounded-xl border border-[#0f3d2e]/10 bg-[#c9f26b] flex items-center justify-center shrink-0 text-[#0f3d2e] shadow-2xs">
                      <SolidUsers className="w-[18px] h-[18px] text-[#0f3d2e]" />
                    </div>
                    <p
                      className="font-sans text-[13px] font-semibold text-[#0f3d2e] leading-snug"
                      style={{ fontFamily: "'Inter Variable', 'Inter', sans-serif" }}
                    >
                      No friends on the course right now
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => switchScreen("add-friends")}
                    className="w-full h-9 rounded-full bg-[#0f3d2e] hover:bg-[#1f6b4f] active:scale-[0.99] font-sans text-[12.5px] font-semibold text-white flex items-center justify-center gap-1.5 transition-all cursor-pointer shadow-2xs"
                    style={{ fontFamily: "'Inter Variable', 'Inter', sans-serif" }}
                  >
                    + Add Friends
                  </button>
                </div>
              )}
            </div>

            {/* --- 2.65 MY ROUNDS SECTION (PRESERVED ROYAL NAVY #132247 + GOLD #E5C158) --- */}
            {myRoundsSection}

            {/* --- 2.75 OPENCLUB GOLF LIVE / SPONSORED SPOTLIGHT CARD (RESTORED ORIGINAL DESIGN) --- */}
            <div className="w-full px-4 pb-2.5">
              {spotlightAds.length > 0 ? (
                <>
                  <div
                    ref={spotlightCarouselRef}
                  onTouchStart={() => {
                    spotlightPausedRef.current = true;
                  }}
                  onTouchEnd={() => {
                    spotlightPausedRef.current = false;
                  }}
                  onMouseEnter={() => {
                    spotlightPausedRef.current = true;
                  }}
                  onMouseLeave={() => {
                    spotlightPausedRef.current = false;
                  }}
                  onScroll={(e) => {
                    const el = e.currentTarget;
                    if (el.clientWidth <= 0) return;
                    const idx = Math.round(el.scrollLeft / el.clientWidth);
                    if (idx !== spotlightIdx && idx >= 0 && idx < spotlightAds.length) {
                      setSpotlightIdx(idx);
                    }
                  }}
                  className="flex overflow-x-auto snap-x snap-mandatory scrollbar-hide no-scrollbar rounded-[24px] scroll-smooth"
                  style={{ scrollbarWidth: "none", msOverflowStyle: "none" }}
                >
                  {spotlightAds.map((ad) => {
                    const adTheme = getSpotlightTheme(ad.theme);
                    return (
                      <div key={ad.id} className="w-full shrink-0 snap-center">
                        <div
                          className={`w-full rounded-[24px] border shadow-[0_6px_20px_rgba(15,61,46,0.08)] p-5 flex items-center justify-between gap-4 select-none transition-colors ${adTheme.cardBg} ${adTheme.cardBorder}`}
                        >
                          {/* Left Column — Exact 4-text-slot layout */}
                          <div className="flex flex-col min-w-0 flex-1">
                            <div className="flex items-center gap-2 mb-1.5">
                              <span
                                className={`text-[11px] font-bold tracking-[0.14em] uppercase truncate ${adTheme.eyebrowText}`}
                              >
                                {ad.eyebrow}
                              </span>
                              <span
                                className={`inline-flex items-center px-2 py-0.5 rounded-md text-[9.5px] font-bold uppercase tracking-wider shrink-0 ${adTheme.pillBg} ${adTheme.pillText}`}
                              >
                                {ad.badgeText}
                              </span>
                            </div>

                            <h3
                              title={ad.headline}
                              className={`font-serif font-bold tracking-tight leading-tight whitespace-nowrap truncate ${
                                (ad.headline || "").length <= 16
                                  ? "text-[20px]"
                                  : (ad.headline || "").length <= 21
                                    ? "text-[17.5px]"
                                    : "text-[15.5px]"
                              } ${adTheme.headlineText}`}
                            >
                              {ad.headline}
                            </h3>

                            <p
                              className={`text-[13.5px] font-semibold tracking-tight mt-1 mb-3.5 truncate ${adTheme.subtitleText}`}
                            >
                              {ad.subtitle}
                            </p>

                            <div>
                              <button
                                type="button"
                                onClick={() => handleOpenSpotlightAd(ad)}
                                className={`h-10 px-5 rounded-xl active:scale-95 font-bold text-[11px] tracking-[0.1em] uppercase transition-all cursor-pointer inline-flex items-center justify-center ${adTheme.buttonBg} ${adTheme.buttonHover} ${adTheme.buttonText}`}
                              >
                                {ad.ctaLabel}
                              </button>
                            </div>
                          </div>

                          {/* Right Column: Tournament / Sponsor Logo or Mint Preview Tile */}
                          <div
                            className={`w-[100px] h-[104px] rounded-[18px] border p-2.5 flex flex-col justify-center items-center gap-2.5 shrink-0 overflow-hidden ${adTheme.tileBg} ${adTheme.tileBorder}`}
                          >
                            {ad.imageUrl ? (
                              <div
                                className={`w-full h-full rounded-xl p-1.5 flex items-center justify-center overflow-hidden ${adTheme.logoFrameBg}`}
                              >
                                <img
                                  src={resolveMediaUrl(ad.imageUrl)}
                                  alt={ad.headline}
                                  loading="lazy"
                                  decoding="async"
                                  className="w-full h-full object-cover rounded-[9px]"
                                />
                              </div>
                            ) : (
                              <div className="w-full flex flex-col justify-start gap-2.5">
                                <span className="h-2.5 rounded-full bg-[#9FB3A6] w-full" />
                                <span className="h-2.5 rounded-full bg-[#7DD3FC] w-4/5" />
                                <span className="h-2.5 rounded-full bg-[#CAD6CE] w-3/5" />
                              </div>
                            )}
                          </div>
                        </div>
                      </div>
                    );
                  })}
                  </div>
                </>
              ) : (
                <div className="w-full bg-[#fffdf7] rounded-[24px] border border-[#0f3d2e]/10 shadow-[0_6px_20px_rgba(15,61,46,0.06)] p-5 flex items-center justify-between gap-4 select-none">
                  {/* Left Column */}
                  <div className="flex flex-col min-w-0 flex-1">
                    {/* Brand Tag + LIVE Pill */}
                    <div className="flex items-center gap-2 mb-1.5">
                      <span className="text-[11px] font-bold tracking-[0.14em] text-[#0f3d2e] uppercase">
                        OPENCLUB GOLF
                      </span>
                      <span className="inline-flex items-center px-2 py-0.5 rounded-md text-[9.5px] font-bold uppercase tracking-wider bg-[#0f3d2e] text-white">
                        LIVE
                      </span>
                    </div>

                    {/* Title */}
                    <h3 className="font-serif text-[21px] font-bold text-[#0f3d2e] tracking-tight leading-tight">
                      Score. Track. Win.
                    </h3>

                    {/* Subtitle */}
                    <p className="text-[13.5px] font-semibold text-[#F97316] tracking-tight mt-1 mb-3.5">
                      Live leaderboard
                    </p>

                    {/* Action Button */}
                    <div>
                      <button
                        type="button"
                        onClick={() => switchScreen("leaderboard")}
                        className="h-10 px-5 rounded-xl bg-[#0f3d2e] hover:bg-[#1f6b4f] active:scale-95 text-white font-bold text-[11px] tracking-[0.1em] uppercase transition-all cursor-pointer inline-flex items-center justify-center"
                      >
                        LEADERBOARD
                      </button>
                    </div>
                  </div>

                  {/* Right Column: Soft Mint Leaderboard Preview Card */}
                  <div className="w-[100px] h-[104px] rounded-[18px] bg-[#E8F5ED] border border-[#C6F0DB] p-3.5 flex flex-col justify-start gap-2.5 shrink-0">
                    <span className="h-2.5 rounded-full bg-[#9FB3A6] w-full" />
                    <span className="h-2.5 rounded-full bg-[#7DD3FC] w-4/5" />
                    <span className="h-2.5 rounded-full bg-[#CAD6CE] w-3/5" />
                  </div>
                </div>
              )}
            </div>

            {/* --- 3. CLUB TOURNAMENTS SECTION (PRECEDENCE: CLUB -> CITY/LGA -> STATE -> COUNTRY) --- */}
            {(() => {
              const userClub = (authenticatedPlayer?.club || "").trim();
              const userCity = (authenticatedPlayer?.city || "").trim();
              const userState = (authenticatedPlayer?.state || "").trim();
              const rawUserCountry = String((authenticatedPlayer as any)?.country || "").trim();

              const normalizeCountry = normalizeCountryCode;

              const userCountry = (() => {
                const direct = normalizeCountry(rawUserCountry);
                if (direct) return direct;
                const hint = `${userCity} ${userState} ${userClub}`.toLowerCase();
                if (/lagos|abuja|fct|ikoyi|ikeja|calabar|kaduna|owerri|ibadan|port harcourt|rivers|imo|cross river|nigeria/.test(hint)) return "NG";
                if (/johannesburg|cape town|durban|pretoria|gauteng|western cape|kwazulu|fancourt|leopard creek|steenberg|arabella|glendower|pearl valley|south africa/.test(hint)) return "ZA";
                if (/nairobi|kilifi|mombasa|muthaiga|vipingo|kenya/.test(hint)) return "KE";
                if (/accra|kumasi|achimota|ghana/.test(hint)) return "GH";
                if (/cairo|katameya|egypt/.test(hint)) return "EG";
                return "";
              })();

              // Filter functions
              const matchesClub = (t: RealTournament) => {
                if (!userClub) return false;
                const u = userClub.toLowerCase();
                const uShort = u.replace(/\s*(golf|club|course|1938)\b/g, "").trim();
                const c = (t.organizerClub || "").toLowerCase();
                const co = (t.courseName || "").toLowerCase();
                const v = (t.venue || "").toLowerCase();
                const n = (t.name || "").toLowerCase();
                return c.includes(u) || co.includes(u) || v.includes(u) || n.includes(u) ||
                  (uShort.length > 2 && (c.includes(uShort) || co.includes(uShort) || v.includes(uShort) || n.includes(uShort)));
              };

              const matchesCity = (t: RealTournament) => {
                if (!userCity) return false;
                const targetCity = /eti[\s-]?osa/i.test(userCity) ? "lagos" : userCity.toLowerCase();
                const c = (t.organizerCity || "").toLowerCase();
                const v = (t.venue || "").toLowerCase();
                return c.includes(targetCity) || v.includes(targetCity);
              };

              const matchesState = (t: RealTournament) => {
                if (!userState) return false;
                const targetState = userState.toLowerCase();
                const s = String((t as any).organizerState || "").toLowerCase();
                const c = (t.organizerCity || "").toLowerCase();
                return s.includes(targetState) || c.includes(targetState);
              };

              const matchesCountry = (t: RealTournament) => {
                // Unknown player country -> never hide every tournament; show national list instead
                if (!userCountry) return true;
                const rawTourCountry = String((t as any).country || "").trim();
                const tc = normalizeCountry(rawTourCountry);
                // Only trust a real ISO-style code (venue names like "Ikoyi Club" must not count as a country)
                if (tc && tc.length === 2) return tc === userCountry;
                const oc = `${t.organizerCity || ""} ${(t as any).organizerState || ""} ${t.venue || ""}`.toLowerCase();
                if (userCountry === "NG" && oc.includes("nigeria")) return true;
                if (userCountry === "ZA" && oc.includes("south africa")) return true;
                if (userCountry === "KE" && oc.includes("kenya")) return true;
                if (userCountry === "GH" && oc.includes("ghana")) return true;
                if (userCountry === "EG" && oc.includes("egypt")) return true;
                // No country metadata on the tournament -> keep it visible rather than silently dropping it
                return !tc;
              };

              // 1. Filter ONLY upcoming tournaments & sort in ascending chronological order
              const isUpcomingTournament = (t: RealTournament) => {
                const statusStr = String(t.status || "").toUpperCase();
                // Exclude any tournament that is completed, closed, past, or cancelled
                if (
                  statusStr === "COMPLETED" ||
                  statusStr === "CLOSED" ||
                  statusStr === "CANCELLED" ||
                  statusStr === "PAST" ||
                  statusStr === "ARCHIVED" ||
                  (t as any).isOpen === false
                ) {
                  return false;
                }

                // If tournament name or description denotes completion
                const nameLower = (t.name || "").toLowerCase();
                const descLower = (t.description || "").toLowerCase();
                if (nameLower.includes("completed") || descLower.includes("completed")) {
                  return false;
                }

                // Check if end date or start date has already passed
                if (t.endDate) {
                  const end = new Date(t.endDate).getTime();
                  if (!isNaN(end)) {
                    const endOfDay = new Date(t.endDate);
                    endOfDay.setHours(23, 59, 59, 999);
                    if (endOfDay.getTime() < Date.now()) return false;
                  }
                } else if (t.startDate) {
                  const start = new Date(t.startDate).getTime();
                  if (!isNaN(start)) {
                    const endOfDay = new Date(t.startDate);
                    endOfDay.setHours(23, 59, 59, 999);
                    if (endOfDay.getTime() < Date.now() && statusStr !== "LIVE" && statusStr !== "ONGOING") {
                      return false;
                    }
                  }
                }

                // Exclude tournaments whose registration is closed
                const rawSt = String((t as any).rawStatus || "").toUpperCase();
                if (rawSt && rawSt !== "REGISTRATION_OPEN" && rawSt !== "OPEN" && rawSt !== "UPCOMING") {
                  return false;
                }
                if ((t as any).isOpen === false || statusStr === "CLOSED") {
                  return false;
                }
                const closeAt = (t as any).registrationCloseAt || (t as any).registrationDeadline;
                if (closeAt) {
                  const closeMs = new Date(closeAt).getTime();
                  if (!isNaN(closeMs) && Date.now() > closeMs) {
                    return false;
                  }
                }
                const maxP = Number((t as any).maxPlayers || 0);
                const curP = Number((t as any).currentPlayers ?? (t as any).playersCount ?? 0);
                if (maxP > 0 && curP >= maxP && !(t as any).enableWaitlist) {
                  return false;
                }

                return true;
              };

              const getUpcomingTournamentTimestamp = (t: RealTournament): number => {
                if (t.startDate) {
                  const time = new Date(t.startDate).getTime();
                  if (!isNaN(time)) return time;
                }
                if (t.endDate) {
                  const time = new Date(t.endDate).getTime();
                  if (!isNaN(time)) return time;
                }
                if (t.dates && t.dates !== "Upcoming") {
                  const parts = t.dates.trim().split(/\s+/);
                  if (parts.length >= 2) {
                    const months: Record<string, number> = {
                      JAN: 0, FEB: 1, MAR: 2, APR: 3, MAY: 4, JUN: 5,
                      JUL: 6, AUG: 7, SEP: 8, OCT: 9, NOV: 10, DEC: 11,
                    };
                    const monthStr = parts[0].toUpperCase().slice(0, 3);
                    const monthIdx = months[monthStr] ?? 0;
                    const dayNum = parseInt(parts[1].replace(/[^0-9]/g, ""), 10) || 1;
                    const currentYear = new Date().getFullYear();
                    let d = new Date(currentYear, monthIdx, dayNum).getTime();
                    if (d < Date.now()) {
                      d = new Date(currentYear + 1, monthIdx, dayNum).getTime();
                    }
                    return d;
                  }
                }
                return Number.MAX_SAFE_INTEGER;
              };

              // Strictly upcoming tournaments within the player's country, sorted in ascending chronological order.
              // If none exist in the player's country, display nothing.
              const countryUpcoming = liveTournaments
                .filter(isUpcomingTournament)
                .filter(matchesCountry)
                .sort((a: any, b: any) => getUpcomingTournamentTimestamp(a) - getUpcomingTournamentTimestamp(b));

              // Precedence evaluation strictly within the player's country:
              // Home Club -> City -> State/Province -> Country
              const sectionTitle = "Upcoming Tournaments";
              const tieredLists = [
                countryUpcoming.filter(matchesClub),
                countryUpcoming.filter(matchesCity),
                countryUpcoming.filter(matchesState),
                countryUpcoming,
              ];
              const seenIds = new Set<string>();
              const rawList: RealTournament[] = [];
              for (const tier of tieredLists) {
                for (const item of tier) {
                  if (!seenIds.has(item.id)) {
                    seenIds.add(item.id);
                    rawList.push(item);
                  }
                }
                if (rawList.length >= 3) break;
              }

              const parseTournamentDateBadge = (t: RealTournament, idx: number) => {
                if (t.startDate) {
                  try {
                    const dt = new Date(t.startDate);
                    if (!isNaN(dt.getTime())) {
                      const months = ["JAN", "FEB", "MAR", "APR", "MAY", "JUN", "JUL", "AUG", "SEP", "OCT", "NOV", "DEC"];
                      return {
                        month: months[dt.getMonth()],
                        day: String(dt.getDate()).padStart(2, "0"),
                      };
                    }
                  } catch {
                    // fallback
                  }
                }
                if (t.dates && t.dates !== "Upcoming") {
                  const parts = t.dates.trim().split(/\s+/);
                  if (parts.length >= 2) {
                    const maybeDay = parts[1].replace(/[^0-9]/g, "");
                    if (maybeDay) {
                      return { month: parts[0].toUpperCase(), day: maybeDay.padStart(2, "0") };
                    }
                    return { month: parts[0].toUpperCase(), day: "15" };
                  }
                }
                const presets = [
                  { day: "15", month: "OCT" },
                  { day: "28", month: "OCT" },
                  { day: "15", month: "NOV" },
                  { day: "22", month: "NOV" },
                  { day: "02", month: "DEC" },
                  { day: "18", month: "DEC" },
                ];
                return presets[idx % presets.length];
              };

              if (rawList.length === 0) {
                return null;
              }

              return (
                <div className="w-full px-4 pt-3 pb-1" id="featured">
                  {/* Section Header */}
                  <div className="flex items-center justify-between mb-3">
                    <h3 className="font-serif text-[17px] font-bold text-[#0f3d2e] tracking-tight">
                      {sectionTitle}
                    </h3>
                    <button
                      type="button"
                      onClick={() => switchScreen("tournaments")}
                      className="text-[13px] font-semibold text-[#1f6b4f] hover:text-[#0f3d2e] transition-colors cursor-pointer"
                    >
                      View More
                    </button>
                  </div>

                  {/* Tournament Rows */}
                  <div className="space-y-3">
                    {rawList.slice(0, 3).map((tourn, idx) => {
                      const dateBadge = parseTournamentDateBadge(tourn, idx);
                      const venueText = tourn.courseName || tourn.venue || tourn.organizerClub || "Golf Course TBD";
                      const hcpInfo = parseHandicapDisplay(tourn.hcpLimit, tourn.minHandicap, tourn.maxHandicap, {
                        divisions: tourn.rawDivisions || tourn.divisions,
                        strictProOnly: Boolean((tourn as any).strictProOnly),
                      });
                      const handicapEligibility =
                        hcpInfo.value === "Open"
                          ? "All HCP"
                          : hcpInfo.value === "Pros Only"
                            ? "Pros Only"
                            : hcpInfo.value === "Pro-Am Tour"
                              ? "Pro-Am Tour"
                              : `${hcpInfo.value} ${hcpInfo.unit}`;
                      const rawFeeNum = Number(tourn.rawFee || 0) || (Number(String(tourn.entryFee || "0").replace(/[^0-9.]/g, "")) || 0);
                      const isFreeEntry = rawFeeNum <= 0;
                      const compactFeeLabel = isFreeEntry
                        ? "FREE"
                        : formatCompactFee(rawFeeNum, tourn.currency || "NGN");
                      const getDivisionSolidClass = (div: string) => {
                        if (div === "PRO Tour" || div === "Professional") return "bg-[#0f3d2e] text-white border-[#0f3d2e]";
                        if (div === "Amateur") return "bg-[#1f6b4f] text-white border-[#1f6b4f]";
                        if (div === "Seniors") return "bg-[#2563EB] text-white border-[#2563EB]";
                        if (div === "Juniors") return "bg-[#6D28D9] text-white border-[#6D28D9]";
                        return "bg-[#0f3d2e] text-white border-[#0f3d2e]";
                      };

                      return (
                        <div
                          key={tourn.id}
                          onClick={() => openTournamentDetails(tourn)}
                          className="flex items-center gap-3.5 bg-[#fffdf7] p-4 rounded-[24px] border border-[#0f3d2e]/10 hover:border-[#1f6b4f] shadow-[0_6px_20px_rgba(15,61,46,0.06)] transition-all duration-200 group cursor-pointer"
                        >
                          {/* Date Block */}
                          <div className="w-[60px] h-[68px] bg-[#efece1] border border-[#0f3d2e]/10 rounded-[18px] flex flex-col items-center justify-center shrink-0">
                            <span className="font-serif text-[22px] font-bold text-[#0f3d2e] leading-none tabular-nums">{dateBadge.day}</span>
                            <span className="text-[10.5px] font-bold text-[#1f6b4f] uppercase tracking-[0.12em] mt-1.5">{dateBadge.month}</span>
                          </div>

                          {/* Info Block — spans full width so Amount stays at extreme right */}
                          <div className="flex-1 min-w-0">
                            {/* Row 1: Title + Amount pushed to extreme right */}
                            <div className="flex items-start justify-between gap-2.5 mb-1.5">
                              <h4 className="font-serif font-bold text-[#0f3d2e] text-[17px] leading-[1.15] line-clamp-2 group-hover:text-[#1f6b4f] transition-colors">
                                {tourn.name}
                              </h4>
                              <span
                                className="font-serif text-[15.5px] font-bold text-[#1f6b4f] tracking-tight leading-tight shrink-0 tabular-nums ml-auto text-right pt-0.5"
                              >
                                {compactFeeLabel}
                              </span>
                            </div>

                            {/* Row 2: Golf Club Logo + Venue · HCP + Circular Chevron on extreme right */}
                            <div className="flex items-center justify-between gap-2 text-[12px] font-normal text-[#0f3d2e]/65">
                              <div className="flex items-center min-w-0">
                                {tourn.clubLogo ? (
                                  <div className="w-4.5 h-4.5 rounded-full overflow-hidden bg-white border border-[#0f3d2e]/10 shrink-0 flex items-center justify-center mr-1.5">
                                    <img
                                      src={resolveMediaUrl(tourn.clubLogo)}
                                      alt={venueText}
                                      loading="lazy"
                                      decoding="async"
                                      className="w-full h-full object-contain rounded-full bg-white"
                                    />
                                  </div>
                                ) : (
                                  <SolidFlag className="w-3.5 h-3.5 text-[#F59E0B] shrink-0 mr-1.5" />
                                )}
                                <span className="truncate">{venueText}</span>
                                <span className="mx-1.5 text-[#0f3d2e]/35 shrink-0">·</span>
                                <span className="text-[#0f3d2e]/70 font-medium shrink-0 text-[12px]">{handicapEligibility}</span>
                              </div>
                              <span className="w-8 h-8 rounded-full bg-[#efece1] border border-[#0f3d2e]/10 group-hover:bg-[#c9f26b] flex items-center justify-center shrink-0 transition-colors">
                                <ChevronRight className="w-4 h-4 text-[#0f3d2e]/65 group-hover:text-[#0f3d2e] group-hover:translate-x-0.5 transition-all" />
                              </span>
                            </div>

                            {/* Row 3: Division Pills */}
                            {(() => {
                              const rawDivs = Array.isArray((tourn as any).rawDivisions) && (tourn as any).rawDivisions.length > 0
                                ? (tourn as any).rawDivisions
                                : (typeof tourn.divisions === "string" && tourn.divisions.trim() && tourn.divisions !== "Championship" && tourn.divisions !== "Grand Final Series"
                                  ? tourn.divisions.split(/\s*[&,]\s*/).filter(Boolean)
                                  : []);
                              const divs = normalizeTournamentDivisions(rawDivs);
                              if (divs.length === 0) return null;
                              const visible = divs.slice(0, 1);
                              const extra = divs.length - visible.length;
                              return (
                                <div className="flex items-center gap-1.5 mt-2 flex-nowrap overflow-hidden">
                                  {visible.map((div) => (
                                    <span
                                      key={div}
                                      className={`inline-flex items-center px-2.5 py-1 rounded-full text-[10.5px] font-semibold leading-tight border whitespace-nowrap truncate ${getDivisionSolidClass(div)}`}
                                    >
                                      {div === "PRO Tour" ? "Professional" : div}
                                    </span>
                                  ))}
                                  {extra > 0 && (
                                    <span className="inline-flex items-center px-2.5 py-1 rounded-full text-[10.5px] font-semibold leading-tight bg-[#E8F5ED] text-[#0F3D2E] border border-[#0F3D2E]/15 whitespace-nowrap shrink-0">
                                      +{extra} more
                                    </span>
                                  )}
                                </div>
                              );
                            })()}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              );
            })()}

            {/* --- 3.25 HANDICAP TRACKER CARD (DEEP FOREST CARD WITH FAINT WHITE BORDER & ARROW CIRCLE) --- */}
            <div className="w-full px-4 pt-3 pb-1" id="handicap-tracker">
              <div
                onClick={() => switchScreen("handicap-tracker")}
                className="w-full rounded-[24px] bg-[#0f3d2e] hover:bg-[#124736] border border-white/15 px-5 py-4 shadow-[0_8px_24px_rgba(15,61,46,0.18)] active:scale-[0.99] transition-all cursor-pointer select-none group relative overflow-hidden"
              >
                {/* Subtle Linear Gradient Highlight & Mint Ambient Glow */}
                <div className="absolute inset-0 bg-gradient-to-br from-[#10B981]/10 via-transparent to-[#000000]/30 pointer-events-none" />
                <div className="absolute -right-8 -top-8 w-32 h-32 rounded-full bg-[#10B981]/12 blur-xl pointer-events-none" />

                {/* Micro Dot Pattern Texture */}
                <div
                  className="absolute inset-0 opacity-[0.07] pointer-events-none"
                  style={{
                    backgroundImage: "radial-gradient(#10B981 0.75px, transparent 0.75px)",
                    backgroundSize: "16px 16px",
                  }}
                />

                {/* Fitted Topographic Contour & Elevation Pattern */}
                <svg
                  className="absolute inset-0 w-full h-full pointer-events-none opacity-20 transition-opacity duration-300 group-hover:opacity-28"
                  viewBox="0 0 360 84"
                  fill="none"
                  preserveAspectRatio="none"
                >
                  <defs>
                    <linearGradient id="hcpCardPatternGradient" x1="0%" y1="0%" x2="100%" y2="100%">
                      <stop offset="0%" stopColor="#10B981" stopOpacity="0.4" />
                      <stop offset="50%" stopColor="#00C853" stopOpacity="0.25" />
                      <stop offset="100%" stopColor="#009A60" stopOpacity="0.15" />
                    </linearGradient>
                  </defs>
                  {/* Elevation contour curves in cohesive emerald */}
                  <path
                    d="M-20 54 Q 65 18, 145 48 T 290 26 T 385 52"
                    stroke="url(#hcpCardPatternGradient)"
                    strokeWidth="1.2"
                    fill="none"
                  />
                  <path
                    d="M-10 72 Q 80 32, 175 66 T 320 42 T 395 68"
                    stroke="url(#hcpCardPatternGradient)"
                    strokeWidth="1.0"
                    fill="none"
                  />
                  <path
                    d="M-15 28 Q 90 64, 210 22 T 375 40"
                    stroke="url(#hcpCardPatternGradient)"
                    strokeWidth="1.1"
                    fill="none"
                  />
                  {/* Concentric elevation rings around action zone */}
                  <circle
                    cx="310"
                    cy="42"
                    r="32"
                    stroke="#10B981"
                    strokeWidth="1"
                    strokeOpacity="0.3"
                  />
                  <circle
                    cx="310"
                    cy="42"
                    r="54"
                    stroke="#10B981"
                    strokeWidth="0.8"
                    strokeOpacity="0.2"
                  />
                  <circle
                    cx="310"
                    cy="42"
                    r="76"
                    stroke="#00C853"
                    strokeWidth="0.6"
                    strokeOpacity="0.12"
                  />
                </svg>

                {/* Title & Description */}
                <h3 className="relative z-10 font-serif text-[21px] font-bold text-[#fffdf7] tracking-tight leading-snug">
                  Handicap
                </h3>
                <p className="relative z-10 text-[13px] text-white/75 font-normal leading-relaxed mt-1 max-w-[295px]">
                  Track your performance trends and official handicap adjustments in real-time.
                </p>

                {/* Bottom Action Row: VIEW ANALYTICS + Faint White Circular Arrow Button */}
                <div className="relative z-10 flex items-center justify-between mt-3.5">
                  <span className="text-[11px] font-bold tracking-[0.15em] text-[#22C55E] uppercase">
                    VIEW ANALYTICS
                  </span>
                  <div className="w-9 h-9 rounded-full bg-white/10 group-hover:bg-white/20 border border-white/25 flex items-center justify-center text-white transition-colors shrink-0">
                    <ArrowRight className="w-4 h-4 stroke-[2.2]" />
                  </div>
                </div>
              </div>
            </div>

            {/* Consistent Persistent Bottom Navigation Bar */}
            {renderBottomNav("hub")}
          </div>
        )}
    </>
  );
}
