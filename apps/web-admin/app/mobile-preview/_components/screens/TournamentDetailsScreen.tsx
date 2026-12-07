"use client";

import React, { useState, useRef, useEffect, useMemo, useCallback } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { formatHandicap, formatPlayerName, formatRegistrationCode, isAmateurOnlyTournament, normalizeTournamentDivisions } from "@/lib/utils";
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
  TrophyIcon as SolidTrophy,
  MapPinIcon as SolidMapPin,
  CalendarDaysIcon as SolidCalendarDays,
  FlagIcon as SolidFlag,
  ShieldCheckIcon as SolidShieldCheck,
  BookmarkIcon as SolidBookmark,
  ShareIcon as SolidShare,
  ClockIcon as SolidClock,
  BuildingOffice2Icon as SolidBuildingOffice2,
  StarIcon as SolidStar,
  CheckCircleIcon as SolidCheckCircle,
} from "@heroicons/react/24/solid";
import { formatNumber, formatTitleCase, subscribeAdminEvents, broadcastAdminEvent, getCurrencySymbol, formatTournamentFee, formatWithOrdinal, formatShortDate, formatDateRange } from "@/lib/utils";
import { forfeitTournamentRound } from "@/lib/api/scores";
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
import { ALL_COMPREHENSIVE_GOLF_CLUBS, DEVICE_MODELS, CHASSIS_COLORS } from "../../_lib/constants";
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
} from "../../_lib/helpers";
import { DART_CODE_MAP } from "../../_lib/dart-snippets";
import { GroupPlayerAvatarItem } from "../GroupPlayerAvatarItem";
import { LuxuryClubCrest } from "../LuxuryClubCrest";
import { SplashScreen } from "../SplashScreen";
import { ScoringScreen } from "../ScoringScreen";



export function TournamentDetailsScreen({ ctx }: { ctx: any }) {
  const {
    targetScreen,
    showToast,
    copied,
    parseHandicapDisplay,
    switchScreen,
    selectedTournamentInfo,
    tournamentDetailTab,
    setTournamentDetailTab,
    tournamentReturnScreen,
    isTournamentBookmarked,
    setIsTournamentBookmarked,
    handicapProfile,
    registeredPlayers,
    authenticatedPlayer,
    isRegisteringTournament,
    registeredTournamentIds,
    myRegistrationsMap,
    paymentSheetTournament,
    setPaymentSheetTournament,
    eligibilityModal,
    setEligibilityModal,
    registrationConfirmedModal,
    setRegistrationConfirmedModal,
    openEligibilityModal,
    getTournamentEligibility,
    submitTournamentRegistration,
    handleJoinTournamentClick,
    isTablet
  } = ctx;

  const isDetailsActive = targetScreen === "tournament-details";
  const activeMaxSpots = Number((selectedTournamentInfo as any)?.maxPlayers || 120);
  const activeFilledSpots = Number(
    (selectedTournamentInfo as any)?.fieldCount ??
      (selectedTournamentInfo as any)?.playersCount ??
      registeredPlayers?.length ??
      0
  );
  const targetFillPct =
    activeMaxSpots > 0
      ? Math.min(100, Math.round((activeFilledSpots / activeMaxSpots) * 100))
      : 0;
  const [animatedFillPct, setAnimatedFillPct] = useState(0);

  useEffect(() => {
    if (!isDetailsActive) {
      setAnimatedFillPct(0);
      return;
    }
    setAnimatedFillPct(0);
    let raf2 = 0;
    const raf1 = requestAnimationFrame(() => {
      raf2 = requestAnimationFrame(() => {
        setAnimatedFillPct(targetFillPct);
      });
    });
    return () => {
      cancelAnimationFrame(raf1);
      cancelAnimationFrame(raf2);
    };
  }, [isDetailsActive, (selectedTournamentInfo as any)?.id, targetFillPct]);

  return (
    <>
        {targetScreen === "tournament-details" && (() => {
          const activeTournament = selectedTournamentInfo || {
            id: "ikoyi-open-2024",
            name: "Ikoyi Open Championship 2024",
            club: "Ikoyi Club 1938, Lagos",
            fee: "₦150,000",
            feeAmount: 150000,
            date: "Oct 24th – 27th, 2024",
            dateFull: "Oct 24th – 27th, 2024",
            format: "Individual Strokeplay • 54 Holes",
            formatType: "Stroke Play",
            purse: "₦15,000,000 Total Purse",
            holes: 18,
            cutLine: "Top 35 Players & Ties",
            bannerUrl: "/images/tournaments/ikoyi_sunrise_fairway.jpg",
            par: 72,
            hcpLimit: 24,
            description: "Join us for the most anticipated golf event of the year. The Ikoyi Open Championship gathers elite amateurs and club members for a 3–day competitive tournament on the historic Ikoyi 1938 course.",
            schedule: [
              { month: "OCT", date: "23", title: "Practice Round", time: "COURSE OPEN • 8:00 AM — 5:00 PM" },
              { month: "OCT", date: "24", title: "Day 1: Opening Round", time: "SHOTGUN START • 7:30 AM" },
              { month: "OCT", date: "25", title: "Day 2: Moving Day", time: "TEE TIMES • 7:00 AM" },
              { month: "OCT", date: "26", title: "Day 3: Championship Final", time: "AWARDS CEREMONY • 4:00 PM", isFinal: true },
            ],
            organizer: {
              name: "Ikoyi Club 1938",
              tag: "OFFICIAL CLUB ORGANIZER",
            },
            isOpen: true,
            statusBadgeText: "REGISTRATION OPEN",
          };

          const formatFeeShort = (fee?: string, feeAmount?: number) => {
            if (!fee && !feeAmount) return "Free";
            const num = typeof feeAmount === "number" && !isNaN(feeAmount) && feeAmount > 0
              ? feeAmount
              : Number(String(fee).replace(/[^0-9.]/g, ""));
            if (isNaN(num) || num <= 0) {
              if (String(fee).toLowerCase().includes("free")) return "Free";
              return String(fee || "Free");
            }
            return formatCompactFee(num, (activeTournament as any).currency || "NGN");
          };

          const getCleanFormat = (formatStr?: string) => {
            if (!formatStr) return "Stroke Play";
            const upper = formatStr.toUpperCase();
            if (upper.includes("STROKE")) return "Stroke Play";
            if (upper.includes("MATCH")) return "Match Play";
            if (upper.includes("STABLEFORD")) return "Stableford";
            if (upper.includes("SCRAMBLE")) return "Scramble";
            if (upper.includes("FOUR-BALL") || upper.includes("BEST BALL")) return "Four-Ball";
            return formatStr;
          };

          const tournFormat = getCleanFormat(activeTournament.formatType || activeTournament.format);
          const rawHandicapText = (activeTournament as any).handicapEligibility || (
            activeTournament.hcpLimit && activeTournament.hcpLimit !== "No Limit" && activeTournament.hcpLimit !== "0"
              ? String(activeTournament.hcpLimit)
              : "All"
          );
          const tournHandicap = rawHandicapText.replace(/\s*HCP\b/gi, "").trim() || "All";
          const feeDisplay = formatFeeShort(activeTournament.fee, activeTournament.feeAmount);
          const maxSpots = Number((activeTournament as any).maxPlayers || 120);
          const filledSpots = Number((activeTournament as any).fieldCount ?? (activeTournament as any).playersCount ?? registeredPlayers?.length ?? 0);
          const spotsLeft = Math.max(0, maxSpots - filledSpots);
          const fillPct = maxSpots > 0 ? Math.min(100, Math.round((filledSpots / maxSpots) * 100)) : 0;
          const statusPillText = (activeTournament as any).statusBadgeText || "REGISTRATION OPEN";

          const rawStart = (activeTournament as any).startDate ? new Date((activeTournament as any).startDate) : null;
          const rawEnd = (activeTournament as any).endDate ? new Date((activeTournament as any).endDate) : null;
          const hasValidStart = Boolean(rawStart && !isNaN(rawStart.getTime()));
          const hasValidEnd = Boolean(rawEnd && !isNaN(rawEnd.getTime()));
          const firstSched = Array.isArray(activeTournament.schedule) && activeTournament.schedule.length > 0 ? activeTournament.schedule[0] : null;
          const badgeDay = hasValidStart
            ? String(rawStart!.getDate()).padStart(2, "0")
            : String(firstSched?.date || "01").replace(/[^0-9]/g, "").padStart(2, "0") || "01";
          const badgeMonth = hasValidStart
            ? rawStart!.toLocaleDateString("en-US", { month: "short" }).toUpperCase()
            : String(firstSched?.month || "DEC").toUpperCase();
          const daySpan = hasValidStart && hasValidEnd
            ? Math.max(1, Math.round((rawEnd!.getTime() - rawStart!.getTime()) / (1000 * 60 * 60 * 24)) + 1)
            : (Array.isArray(activeTournament.schedule) && activeTournament.schedule.length > 0 ? activeTournament.schedule.length : 4);
          const durationHeadline = `${daySpan}-day event`;
          const endsSubline = hasValidEnd
            ? `ends ${rawEnd!.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" })}`
            : (activeTournament.date || "Dates TBD");
          const totalHoles = Number((activeTournament as any).totalHoles) || (Number(activeTournament.holes || 18) * (daySpan > 1 ? Math.min(daySpan, 4) : 1));
          const rawCode = String((activeTournament as any).code || (activeTournament as any).id || "023355").replace(/[^a-zA-Z0-9]/g, "");
          const tournamentCode = `#${rawCode.slice(-6).toUpperCase()}`;
          const venueDisplay = activeTournament.club
            ? activeTournament.club.split(",").map((s: string) => s.trim()).filter(Boolean).slice(0, 2).join(" · ")
            : "Golf Club";
          const scheduleList = (Array.isArray(activeTournament.schedule) && activeTournament.schedule.length > 0)
            ? activeTournament.schedule
            : [
                { month: badgeMonth, date: badgeDay, title: "Practice & Check-in", time: "7:00 AM · Clubhouse" },
                { month: badgeMonth, date: String(Number(badgeDay) + 1).padStart(2, "0"), title: "Round 1", time: "Tee-off from 7:30 AM" },
                { month: badgeMonth, date: String(Number(badgeDay) + 2).padStart(2, "0"), title: "Round 2", time: "Tee-off from 7:30 AM" },
                { month: badgeMonth, date: String(Number(badgeDay) + 3).padStart(2, "0"), title: "Final Round & Awards", time: "Presentation 6:00 PM", isFinal: true },
              ];

          return (
            <div className="flex-1 flex flex-col bg-[#f5f1e6] text-[#0f3d2e] min-h-0 relative select-none font-sans">
              {/* STICKY TOP HEADER */}
              <div className="sticky top-0 z-20 bg-[#f5f1e6]/90 backdrop-blur-md px-5 py-3 flex items-center justify-between shrink-0">
                <button
                  type="button"
                  onClick={() => switchScreen(tournamentReturnScreen || "hub")}
                  className="w-10 h-10 rounded-full bg-[#fffdf7] border border-[#0f3d2e]/10 hover:bg-white active:scale-95 flex items-center justify-center text-[#0f3d2e] cursor-pointer transition-all"
                  aria-label="Go back"
                >
                  <ArrowLeft className="w-4 h-4 text-[#0f3d2e] stroke-[2.2]" />
                </button>

                <span className="text-xs font-semibold tracking-[0.2em] text-[#1f6b4f] uppercase">
                  TOURNAMENT
                </span>

                <button
                  type="button"
                  onClick={() => {
                    setIsTournamentBookmarked((prev: any) => !prev);
                    showToast(
                      isTournamentBookmarked ? "Removed from saved events" : "Saved to your bookmarks",
                      "success",
                      "TOURNAMENT SAVED"
                    );
                  }}
                  className="w-10 h-10 rounded-full bg-[#fffdf7] border border-[#0f3d2e]/10 hover:bg-white active:scale-95 flex items-center justify-center text-[#0f3d2e] cursor-pointer transition-all"
                  title="Bookmark tournament"
                >
                  <SolidBookmark
                    className={`w-4 h-4 transition-colors ${isTournamentBookmarked ? "text-[#1f6b4f]" : "text-[#0f3d2e]/80"}`}
                  />
                </button>
              </div>

              {/* SCROLLABLE EDITORIAL BODY */}
              <div className="flex-1 overflow-y-auto overflow-x-hidden pb-28 scrollbar-hide no-scrollbar">
                {/* 1. INTRO HEADER */}
                <div className="px-5 pt-2">
                  <div className="flex items-center gap-2 text-[11px] font-semibold tracking-wider">
                    <span className="inline-flex items-center gap-1.5 bg-[#c9f26b] text-[#0f3d2e] px-2.5 py-1 rounded-full uppercase">
                      <span className="w-1.5 h-1.5 rounded-full bg-[#0f3d2e]" />
                      {statusPillText}
                    </span>
                  </div>

                  <h1
                    className="font-serif text-[30px] leading-[1.08] font-bold mt-3 tracking-tight text-[#0f3d2e]"
                    style={{ fontFamily: "'Fraunces', Georgia, Cambria, serif" }}
                  >
                    {activeTournament.name}
                  </h1>

                  <p className="mt-3 text-sm text-[#0f3d2e]/70 flex items-center gap-2">
                    <SolidMapPin className="w-4 h-4 text-[#1f6b4f] shrink-0" />
                    <span className="leading-snug">{venueDisplay}</span>
                  </p>
                </div>

                {/* 2. HERO PHOTO BANNER WITH INSET DATE BADGE */}
                <div className="px-5 mt-5">
                  <div className="relative h-56 rounded-[28px] overflow-hidden bg-[#0f3d2e]">
                    <img
                      src={resolveTournamentBanner(activeTournament.bannerUrl, 0)}
                      alt={activeTournament.name}
                      onError={(e) => {
                        e.currentTarget.src = "/images/tournaments/course_banner_01.jpg";
                      }}
                      className="absolute inset-0 w-full h-full object-cover"
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-[#0f3d2e]/60 to-transparent pointer-events-none" />

                    {/* Inset Date Badge */}
                    <div className="absolute bottom-4 left-4 bg-[#fffdf7] rounded-2xl px-4 py-2.5 flex items-center gap-3 shadow-sm">
                      <div className="text-center leading-none">
                        <div
                          className="font-serif text-2xl font-bold text-[#0f3d2e]"
                          style={{ fontFamily: "'Fraunces', Georgia, Cambria, serif" }}
                        >
                          {badgeDay}
                        </div>
                        <div className="text-[9px] font-bold tracking-widest text-[#1f6b4f] mt-1 uppercase">
                          {badgeMonth}
                        </div>
                      </div>
                      <div className="w-px h-8 bg-[#0f3d2e]/15" />
                      <div className="text-xs font-semibold leading-tight text-[#0f3d2e]">
                        <div>{durationHeadline}</div>
                        <div className="text-[#0f3d2e]/60 font-medium mt-0.5">{endsSubline}</div>
                      </div>
                    </div>
                  </div>
                </div>

                {/* 3. DARK EVENT OVERVIEW & FIELD CAPACITY CARD */}
                <div className="px-5 mt-5">
                  <div className="bg-[#0f3d2e] text-white rounded-[28px] p-5">
                    <div className="flex items-center justify-between">
                      <span className="text-[11px] font-bold tracking-[0.2em] text-[#c9f26b] uppercase">
                        EVENT OVERVIEW
                      </span>
                      <span className="text-xs text-white/60">{tournFormat}</span>
                    </div>

                    <div className="grid grid-cols-3 divide-x divide-white/15 mt-4 text-center">
                      <div className="px-2 flex flex-col items-center">
                        <div
                          className="font-serif text-[28px] font-bold leading-none text-white tabular-nums"
                          style={{ fontFamily: "'Fraunces', Georgia, Cambria, serif" }}
                        >
                          {totalHoles}
                        </div>
                        <div className="text-[11px] text-white/60 mt-1.5">Holes</div>
                      </div>

                      <div className="px-2 flex flex-col items-center">
                        <div
                          className="font-serif text-[26px] font-bold leading-none text-white whitespace-nowrap"
                          style={{ fontFamily: "'Fraunces', Georgia, Cambria, serif" }}
                        >
                          {tournHandicap}
                        </div>
                        <div className="text-[11px] text-white/60 mt-1.5">Handicap</div>
                      </div>

                      <div className="px-2 flex flex-col items-center">
                        <div
                          className="font-serif text-[28px] font-bold leading-none text-white tabular-nums"
                          style={{ fontFamily: "'Fraunces', Georgia, Cambria, serif" }}
                        >
                          {maxSpots}
                        </div>
                        <div className="text-[11px] text-white/60 mt-1.5">Max Players</div>
                      </div>
                    </div>

                    {/* Registration Progress Bar */}
                    <div className="mt-5">
                      <div className="flex justify-between text-xs mb-2">
                        <span className="text-white/70">{filledSpots} players registered</span>
                        <span className="font-semibold text-[#c9f26b]">{spotsLeft} spots left</span>
                      </div>
                      <div className="h-2 rounded-full bg-white/15 overflow-hidden">
                        <div
                          className="h-full w-0 rounded-full bg-[#c9f26b] transition-[width] duration-500 ease-out"
                          style={{ width: `${animatedFillPct}%` }}
                        />
                      </div>
                    </div>
                  </div>
                </div>

                {/* 4. EDITORIAL SEGMENTED TAB SWITCHER + CONTENT */}
                <div className="w-full px-5 pt-6">
                  <div className="flex rounded-full bg-[#fffdf7] border border-[#0f3d2e]/10 p-1 gap-1 mb-6 shrink-0">
                    {[
                      { id: "OVERVIEW", label: "Overview" },
                      { id: "PLAYERS", label: "Tee Sheet" },
                      { id: "LEADERBOARD", label: "Leaderboard" },
                    ].map((tab) => {
                      const isActive = tournamentDetailTab === tab.id;
                      return (
                        <button
                          key={tab.id}
                          type="button"
                          onClick={() => {
                            if (tab.id === "LEADERBOARD") {
                              switchScreen("leaderboard");
                            } else {
                              setTournamentDetailTab(tab.id as any);
                            }
                          }}
                          className={`flex-1 py-2 rounded-full text-xs transition-all cursor-pointer ${
                            isActive
                              ? "bg-[#0f3d2e] text-white font-semibold"
                              : "bg-transparent text-[#0f3d2e]/60 hover:text-[#0f3d2e] font-medium"
                          }`}
                        >
                          {tab.label}
                        </button>
                      );
                    })}
                  </div>

                  {/* TAB 1: OVERVIEW CONTENT (Editorial Sections) */}
                  {tournamentDetailTab === "OVERVIEW" && (
                    <div className="space-y-7">
                      {/* A. About the Event */}
                      <div>
                        <h2
                          className="font-serif text-xl font-bold text-[#0f3d2e]"
                          style={{ fontFamily: "'Fraunces', Georgia, Cambria, serif" }}
                        >
                          About the event
                        </h2>
                        <p className="text-sm text-[#0f3d2e]/70 leading-relaxed mt-2">
                          {activeTournament.description ||
                            "Championship golf competition for amateur and club players holding a valid handicap index, scored under official WHS stroke-play rules."}
                        </p>
                      </div>

                      {/* B. Schedule */}
                      <div>
                        <h2
                          className="font-serif text-xl font-bold text-[#0f3d2e]"
                          style={{ fontFamily: "'Fraunces', Georgia, Cambria, serif" }}
                        >
                          Schedule
                        </h2>
                        <div className="mt-3 bg-[#fffdf7] rounded-[24px] border border-[#0f3d2e]/10 divide-y divide-[#0f3d2e]/10">
                          {scheduleList.map((item: any, idx: number) => (
                            <div key={idx} className="flex items-center gap-4 p-4">
                              <div className="w-12 text-center shrink-0">
                                <div
                                  className="font-serif text-xl font-bold leading-none text-[#0f3d2e]"
                                  style={{ fontFamily: "'Fraunces', Georgia, Cambria, serif" }}
                                >
                                  {String(item.date || idx + 1).padStart(2, "0")}
                                </div>
                                <div className="text-[9px] font-bold tracking-widest text-[#1f6b4f] mt-1 uppercase">
                                  {item.month || badgeMonth}
                                </div>
                              </div>
                              <div className="flex-1 min-w-0">
                                <div className="text-sm font-semibold text-[#0f3d2e] leading-snug">
                                  {item.title}
                                </div>
                                <div className="text-xs text-[#0f3d2e]/60 mt-0.5">
                                  {String(item.time || "").replace(/•/g, "·")}
                                </div>
                              </div>
                              {idx === 0 ? (
                                <SolidCheckCircle className="w-5 h-5 text-[#1f6b4f] shrink-0" />
                              ) : (
                                <ChevronRight className="w-4 h-4 text-[#0f3d2e]/30 shrink-0" />
                              )}
                            </div>
                          ))}
                        </div>
                      </div>

                      {/* C. Partners */}
                      <div>
                        <div className="flex items-end justify-between">
                          <h2
                            className="font-serif text-xl font-bold text-[#0f3d2e]"
                            style={{ fontFamily: "'Fraunces', Georgia, Cambria, serif" }}
                          >
                            Partners
                          </h2>
                          <span className="text-xs text-[#0f3d2e]/50">2 sponsors</span>
                        </div>
                        <div className="mt-3 grid grid-cols-2 gap-3">
                          <div className="bg-[#fffdf7] rounded-[20px] border border-[#0f3d2e]/10 p-4">
                            <div className="w-10 h-10 rounded-full bg-[#c9f26b] text-[#0f3d2e] flex items-center justify-center">
                              <SolidBuildingOffice2 className="w-4 h-4" />
                            </div>
                            <p className="text-sm font-semibold text-[#0f3d2e] mt-3 leading-tight">
                              {activeTournament.organizer?.name || (activeTournament.club ? activeTournament.club.split(",")[0] : "Official Host Club")}
                            </p>
                            <p className="text-[10px] font-bold tracking-wider text-[#1f6b4f] uppercase mt-1">
                              TITLE
                            </p>
                          </div>

                          <div className="bg-[#fffdf7] rounded-[20px] border border-[#0f3d2e]/10 p-4">
                            <div className="w-10 h-10 rounded-full bg-[#0f3d2e] text-[#c9f26b] flex items-center justify-center">
                              <SolidTrophy className="w-4 h-4" />
                            </div>
                            <p className="text-sm font-semibold text-[#0f3d2e] mt-3 leading-tight">
                              OpenClubOS Tour Partners
                            </p>
                            <p className="text-[10px] font-bold tracking-wider text-[#1f6b4f] uppercase mt-1">
                              GOLD
                            </p>
                          </div>
                        </div>
                      </div>
                    </div>
                  )}

                  {/* TAB 2: RULES CONTENT */}
                  {tournamentDetailTab === "RULES" && (
                    <div>
                      <h3 className="text-[11px] font-bold tracking-[0.14em] text-[#64748B] uppercase mb-4 block">
                        COMPETITION RULES
                      </h3>
                      <div className="space-y-5">
                        {(
                          (((activeTournament as any).rules && Array.isArray((activeTournament as any).rules) && (activeTournament as any).rules.length > 0)
                            ? (activeTournament as any).rules
                            : [
                              "R&A and USGA Rules of Golf apply alongside Local Rules.",
                              "Format is Individual Stroke Play over 54 holes (3 rounds).",
                              "Players must be in the tee box 15 minutes before start.",
                            ])
                        ).map((rule: string, idx: number) => (
                          <div key={idx} className="flex items-start gap-3.5">
                            <div className="w-7 h-7 rounded-full bg-[#f5f1e6] text-[#1f6b4f] font-bold text-[12px] flex items-center justify-center shrink-0 mt-0.5">
                              {String(idx + 1).padStart(2, "0")}
                            </div>
                            <p className="text-[14.5px] font-bold text-[#0f3d2e] leading-snug">
                              {rule}
                            </p>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* TAB 3: PLAYERS CONTENT */}
                  {tournamentDetailTab === "PLAYERS" && (
                    <div>
                      <div className="mb-3.5">
                        <h3 className="text-[11px] font-bold tracking-[0.14em] text-[#64748B] uppercase">
                          REGISTERED PLAYERS ({registeredPlayers ? registeredPlayers.length : 0})
                        </h3>
                      </div>
                      <div className="space-y-2">
                        {registeredPlayers && registeredPlayers.length > 0 ? (
                          registeredPlayers.map((player: any, idx: any) => (
                            <div
                              key={player.id || idx}
                              className="w-full bg-white rounded-2xl border border-[#0f3d2e]/10 shadow-2xs p-3.5 flex items-center justify-between gap-3 transition-all hover:border-[#1f6b4f]/35"
                            >
                              <div className="flex items-center gap-3 min-w-0 flex-1">
                                <div className="relative shrink-0">
                                  {player.avatar || player.profilePhoto ? (
                                    <img
                                      src={player.avatar || player.profilePhoto}
                                      alt={player.name}
                                      className="w-11 h-11 rounded-full object-cover border border-slate-200"
                                      onError={(e) => {
                                        (e.currentTarget as HTMLElement).style.display = "none";
                                        const fb = e.currentTarget.parentElement?.querySelector(".avatar-initials-fallback") as HTMLElement;
                                        if (fb) fb.style.display = "flex";
                                      }}
                                    />
                                  ) : null}
                                  <div
                                    className={`w-11 h-11 rounded-full bg-[#c9f26b] text-[#0f3d2e] font-bold text-sm items-center justify-center border border-[#0f3d2e]/15 avatar-initials-fallback ${player.avatar || player.profilePhoto ? "hidden" : "flex"}`}
                                  >
                                    {player.initials || getTwoInitials(player.name)}
                                  </div>
                                  {/* Status check badge from friend request screen */}
                                  <div className="w-4 h-4 rounded-full bg-[#0f3d2e] border-2 border-white flex items-center justify-center text-white absolute -bottom-0.5 -right-0.5 shadow-xs">
                                    <Check className="w-2.5 h-2.5 stroke-[3]" />
                                  </div>
                                </div>
                                <div className="min-w-0 flex-1">
                                  <h4 className="text-[14.5px] font-bold text-[#0f3d2e] leading-tight">
                                    {formatPlayerName(player.name, player)}
                                  </h4>
                                  <p className="text-[12px] font-medium text-[#64748B] truncate leading-tight mt-0.5 flex items-center">
                                    {player.club && (
                                      <>
                                        <span className="truncate">{player.club}</span>
                                        <span className="mx-1.5 text-slate-300 font-normal shrink-0">|</span>
                                      </>
                                    )}
                                    <span className="shrink-0">{formatHandicap(player.handicap ?? (player as any).hcp, "0.0")} HCP</span>
                                  </p>
                                </div>
                              </div>
                              <div className="shrink-0 flex items-center pl-2">
                                <span className="px-2.5 py-0.5 rounded-full bg-[#f5f1e6] border border-[#0f3d2e]/15/80 text-[10.5px] font-bold text-[#1f6b4f] capitalize">
                                  Verified
                                </span>
                              </div>
                            </div>
                          ))
                        ) : (
                          <div className="py-10 px-4 text-center">
                            <div className="w-[76px] h-[76px] rounded-[24px] bg-[#c9f26b] border border-[#0f3d2e]/10 flex items-center justify-center mx-auto mb-4 text-[#0f3d2e] shadow-xs">
                              <Users className="w-8 h-8 text-[#0f3d2e]" />
                            </div>
                            <p className="text-sm font-semibold text-[#0f3d2e]">No registered players yet</p>
                            <p className="text-xs text-[#0f3d2e]/60 mt-1">Players will appear here once registered for this tournament.</p>
                          </div>
                        )}
                      </div>
                    </div>
                  )}

                  {/* TAB 4: SPONSORS CONTENT */}
                  {tournamentDetailTab === "SPONSORS" && (
                    <div>
                      <div className="mb-3.5">
                        <h3 className="text-[11px] font-bold tracking-[0.14em] text-[#64748B] uppercase">
                          TOURNAMENT SPONSORS
                        </h3>
                      </div>
                      <div className="space-y-3.5">
                        <div className="py-8 px-4 text-center">
                          <p className="text-xs font-semibold text-slate-600">No official sponsors registered in the database for this event.</p>
                        </div>

                        {/* Corporate Sponsorship Inquiries Footer Banner */}
                        <div className="rounded-2xl border border-dashed border-[#0f3d2e]/15 bg-[#f5f1e6]/50 p-4 text-center">
                          <h5 className="text-[13px] font-bold text-[#0f3d2e]">Interested in Tournament Sponsorship?</h5>
                          <p className="text-[11.5px] text-[#64748B] mt-1 mb-2.5 max-w-xs mx-auto">
                            Showcase your brand to elite amateur and club competitors.
                          </p>
                          <button
                            type="button"
                            onClick={() => showToast("Sponsorship inquiry packet requested. Organizer notified.", "success", "SPONSORSHIP")}
                            className="px-4 py-2 rounded-xl bg-[#0f3d2e] hover:bg-[#1f6b4f] text-white text-[12px] font-bold shadow-xs transition-all active:scale-95 cursor-pointer capitalize"
                          >
                            Inquire About Sponsorship
                          </button>
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              </div>

              {/* 3. PINNED BOTTOM ACTION BAR */}
              {(() => {
                const eligibility = getTournamentEligibility(activeTournament);
                const isUserRegistered = Boolean(activeTournament.id && registeredTournamentIds.includes(activeTournament.id));
                const myReg = activeTournament.id ? myRegistrationsMap[activeTournament.id] : undefined;
                const isUserWaitlisted = isUserRegistered && String(myReg?.status || "").toUpperCase() === "WAITLISTED";
                const displayRegCode =
                  myReg?.regCode ||
                  (activeTournament.id
                    ? formatRegistrationCode(myReg?.id || `${activeTournament.id}-${authenticatedPlayer?.id || "player"}`, new Date().toISOString())
                    : "");
                const closeAtVal = (activeTournament as any).registrationCloseAt || (activeTournament as any).registrationDeadline;
                const isDeadlinePassed = Boolean(
                  closeAtVal && !isNaN(new Date(closeAtVal).getTime()) && Date.now() > new Date(closeAtVal).getTime()
                );
                const isRegistrationClosed =
                  isDeadlinePassed ||
                  eligibility.buttonLabel === "Registration Closed" ||
                  String((activeTournament as any).rawStatus || "").toUpperCase() === "REGISTRATION_CLOSED" ||
                  (activeTournament as any).isOpen === false;

                return (
                  <div className="absolute bottom-0 inset-x-0 z-30 px-4 pb-4 pt-7 bg-gradient-to-t from-[#f5f1e6] via-[#f5f1e6]/95 to-transparent pointer-events-none">
                    <div className="pointer-events-auto flex items-center gap-3 bg-[#fffdf7] border border-[#0f3d2e]/10 rounded-full p-2 pl-5 shadow-xl shadow-[#0f3d2e]/10">
                      {/* Left: Entry Fee Summary */}
                      <div className="shrink-0 leading-tight">
                        <span className="text-[10px] font-bold uppercase tracking-widest text-[#0f3d2e]/50 block">
                          ENTRY
                        </span>
                        <span
                          className="font-serif text-xl font-bold text-[#0f3d2e] block tabular-nums"
                          style={{ fontFamily: "'Fraunces', Georgia, Cambria, serif" }}
                        >
                          {feeDisplay}
                        </span>
                      </div>

                      {/* Right: Register Now / Registered / Waitlisted / Closed / Ineligible CTA */}
                      {isUserRegistered ? (
                        <div
                          className={`flex-1 h-12 rounded-full px-4 border font-semibold text-xs flex items-center justify-between gap-2 ${isUserWaitlisted
                            ? "bg-sky-50 border-sky-200 text-sky-800"
                            : "bg-[#c9f26b]/35 border-[#1f6b4f]/20 text-[#0f3d2e]"
                            }`}
                        >
                          <div className="flex items-center gap-1.5 min-w-0">
                            {isUserWaitlisted ? (
                              <Clock className="w-4 h-4 shrink-0 stroke-[2.3]" />
                            ) : (
                              <Check className="w-4 h-4 shrink-0 stroke-[2.5] text-[#1f6b4f]" />
                            )}
                            <span className="truncate">{isUserWaitlisted ? "Waitlisted" : "Registered"}</span>
                          </div>
                          {displayRegCode && (
                            <button
                              type="button"
                              onClick={() => {
                                navigator.clipboard?.writeText(displayRegCode);
                                showToast(`Registration ID ${displayRegCode} copied`, "success", "COPIED");
                              }}
                              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-semibold shrink-0 cursor-pointer transition-colors bg-[#fffdf7] text-[#0f3d2e] border border-[#0f3d2e]/15"
                              title="Copy Registration ID"
                            >
                              <span className="tracking-tight">{displayRegCode}</span>
                              <Copy className="w-3 h-3 text-[#1f6b4f]" />
                            </button>
                          )}
                        </div>
                      ) : isRegistrationClosed ? (
                        <div
                          aria-disabled="true"
                          className="flex-1 h-12 rounded-full bg-[#0f3d2e]/10 text-[#0f3d2e]/60 font-semibold text-sm flex items-center justify-center gap-2 cursor-not-allowed select-none"
                        >
                          <Lock className="w-4 h-4 shrink-0" />
                          <span>Registration Closed</span>
                        </div>
                      ) : !eligibility.eligible ? (
                        <button
                          type="button"
                          onClick={() => openEligibilityModal(activeTournament, eligibility)}
                          className="flex-1 h-12 rounded-full bg-amber-50 hover:bg-amber-100/80 border border-amber-200 text-amber-900 font-semibold text-xs flex items-center justify-center gap-2 cursor-pointer transition-all active:scale-[0.98]"
                        >
                          <AlertCircle className="w-4 h-4 text-amber-600 shrink-0" />
                          <span>{eligibility.buttonLabel}</span>
                        </button>
                      ) : (
                        <button
                          type="button"
                          disabled={isRegisteringTournament}
                          onClick={() => handleJoinTournamentClick(activeTournament)}
                          className="flex-1 h-12 rounded-full bg-[#0f3d2e] hover:bg-[#1f6b4f] disabled:opacity-60 text-white font-semibold text-sm flex items-center justify-center gap-1.5 cursor-pointer transition-all active:scale-[0.98]"
                        >
                          <span>{isRegisteringTournament ? "Registering..." : (eligibility.buttonLabel === "Register Now" ? "Register now" : eligibility.buttonLabel)}</span>
                          {!isRegisteringTournament && <ArrowRight className="w-4 h-4 text-[#c9f26b] stroke-[2.5]" />}
                        </button>
                      )}
                    </div>
                  </div>
                );
              })()}

              {/* Eligibility Bottom Drawer Sheet (Tailored Requirement Card + Browse Link) */}
              {eligibilityModal && (
                <div
                  className="absolute inset-0 z-50 bg-[#0F172A]/50 backdrop-blur-[2px] flex flex-col justify-end normal-case animate-in fade-in duration-150"
                  style={{ textTransform: "none" }}
                  onClick={() => setEligibilityModal(null)}
                >
                  <div
                    className="w-full max-h-[88%] flex flex-col rounded-t-[28px] bg-white border-t border-[#0f3d2e]/12 shadow-2xl overflow-hidden animate-in slide-in-from-bottom duration-200 normal-case"
                    style={{ textTransform: "none" }}
                    onClick={(e) => e.stopPropagation()}
                  >
                    {/* Bottom Sheet Drag Handle */}
                    <div className="flex justify-center pt-3 pb-1 shrink-0">
                      <div className="w-10 h-1 rounded-full bg-[#0f3d2e]/15" />
                    </div>
                    {/* Header */}
                    <div className="px-5 pt-2 pb-4 border-b border-[#0f3d2e]/12 flex items-center justify-between gap-3 shrink-0">
                      <div className="flex items-center gap-3 min-w-0">
                        <div className="w-10 h-10 rounded-xl bg-amber-50 text-amber-600 flex items-center justify-center shrink-0">
                          <Ban className="w-5 h-5" />
                        </div>
                        <div className="min-w-0">
                          <h3 className="font-serif text-[19px] font-bold text-[#0f3d2e] leading-snug normal-case">
                            {eligibilityModal.title}
                          </h3>
                          <p className="text-[13px] font-normal text-[#0f3d2e]/60 leading-snug mt-0.5 normal-case">
                            {eligibilityModal.subtitle}
                          </p>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => setEligibilityModal(null)}
                        className="w-9 h-9 rounded-xl border border-[#0f3d2e]/12 bg-white hover:bg-[#f5f1e6] flex items-center justify-center text-[#0f3d2e]/60 shrink-0 cursor-pointer"
                      >
                        <X className="w-4 h-4" />
                      </button>
                    </div>

                    {/* Scrollable Body */}
                    <div className="px-5 pt-6 pb-5 text-center overflow-y-auto normal-case">
                      {/* Soft Nested Pastel Hero Badge */}
                      <div className="w-16 h-16 rounded-3xl bg-amber-50/70 mx-auto flex items-center justify-center mb-4">
                        <div className="w-12 h-12 rounded-2xl bg-amber-100 text-amber-600 flex items-center justify-center">
                          <SolidExclamationTriangle className="w-6 h-6" />
                        </div>
                      </div>
                      <h4 className="font-serif text-[22px] font-bold text-[#0f3d2e] leading-snug normal-case">
                        {eligibilityModal.heading}
                      </h4>
                      <p className="text-[14.5px] font-normal text-[#0f3d2e]/70 leading-relaxed mt-2 normal-case">
                        {eligibilityModal.reason}
                      </p>

                      {/* Multi-Failure Eligibility Check List OR Single-Failure Comparison Card */}
                      {eligibilityModal.checklist ? (
                        <div className="mt-5 rounded-2xl border border-[#0f3d2e]/12 bg-white overflow-hidden text-left shadow-2xs normal-case">
                          <div className="px-4 py-3 border-b border-[#0f3d2e]/12 flex items-center justify-between gap-2">
                            <span className="text-[11px] font-medium uppercase tracking-[0.14em] text-[#94A3B8]">
                              ELIGIBILITY CHECK
                            </span>
                            <span className="px-2.5 py-0.5 rounded-full bg-amber-50 text-amber-700 text-[11px] font-semibold normal-case">
                              {eligibilityModal.checklist.failedCount} of {eligibilityModal.checklist.totalCount} not met
                            </span>
                          </div>
                          <div className="divide-y divide-[#E1EFE5]">
                            {eligibilityModal.checklist.items.map((item: any, idx: any) => (
                              <div
                                key={`${item.label}-${idx}`}
                                className={`px-4 py-3 flex items-center justify-between gap-3 ${item.passed ? "bg-white" : "bg-rose-50/75"
                                  }`}
                              >
                                <div className="flex items-center gap-3 min-w-0">
                                  <div
                                    className={`w-7 h-7 rounded-full flex items-center justify-center shrink-0 ${item.passed
                                      ? "bg-[#f5f1e6] text-[#1f6b4f]"
                                      : "bg-rose-100 text-rose-500"
                                      }`}
                                  >
                                    {item.passed ? (
                                      <Check className="w-3.5 h-3.5 stroke-[2.6]" />
                                    ) : (
                                      <X className="w-3.5 h-3.5 stroke-[2.6]" />
                                    )}
                                  </div>
                                  <div className="min-w-0">
                                    <p className="text-[13.5px] font-semibold text-[#0f3d2e] leading-snug normal-case truncate">
                                      {item.label}
                                    </p>
                                    <p className="text-[11.5px] font-normal text-[#94A3B8] leading-snug normal-case truncate">
                                      {item.requirement}
                                    </p>
                                  </div>
                                </div>
                                <span
                                  className={`text-[13.5px] font-semibold shrink-0 normal-case ${item.passed ? "text-[#0f3d2e]" : "text-rose-600"
                                    }`}
                                >
                                  {item.userValue}
                                </span>
                              </div>
                            ))}
                          </div>
                        </div>
                      ) : eligibilityModal.statusCard ? (() => {
                        const sc = eligibilityModal.statusCard;
                        const isNumericValues =
                          sc.leftValue.length <= 4 && sc.rightValue.length <= 4;
                        return (
                          <div className="mt-5 rounded-2xl border border-[#0f3d2e]/12 bg-white p-4 text-left shadow-2xs normal-case">
                            <div className="grid grid-cols-2 divide-x divide-[#E1EFE5]">
                              <div className="pr-3 min-w-0">
                                <p className="text-[12px] font-normal text-[#64748B] normal-case">
                                  {sc.leftLabel}
                                </p>
                                <p
                                  className={`${isNumericValues ? "text-[22px]" : "text-[16px]"
                                    } font-semibold text-amber-600 mt-1 leading-tight normal-case truncate`}
                                >
                                  {sc.leftValue}
                                </p>
                              </div>
                              <div className="pl-4 min-w-0">
                                <p className="text-[12px] font-normal text-[#64748B] normal-case">
                                  {sc.rightLabel}
                                </p>
                                <p
                                  className={`${isNumericValues ? "text-[22px]" : "text-[16px]"
                                    } font-semibold text-[#0f3d2e] mt-1 leading-tight normal-case truncate`}
                                >
                                  {sc.rightValue}
                                </p>
                              </div>
                            </div>

                            {/* Visual Range Progress Bar (for numeric limits like handicap / capacity) */}
                            {sc.bar ? (
                              <>
                                <div className="relative mt-4 h-3.5 flex items-center">
                                  <div className="w-full h-1.5 rounded-full bg-slate-100 overflow-hidden relative">
                                    <div
                                      className="absolute left-0 top-0 bottom-0 rounded-full bg-amber-400"
                                      style={{ width: `${sc.bar.amberPct}%` }}
                                    />
                                    <div
                                      className="absolute left-0 top-0 bottom-0 rounded-full bg-[#0f3d2e]"
                                      style={{ width: `${sc.bar.greenPct}%` }}
                                    />
                                  </div>
                                  {sc.bar.markerPct !== undefined && (
                                    <div
                                      className="absolute top-0 bottom-0 w-[3px] rounded-full bg-[#0F172A]"
                                      style={{ left: `calc(${sc.bar.markerPct}% - 1.5px)` }}
                                    />
                                  )}
                                </div>

                                <div className="mt-2 flex items-center justify-between text-[11px] normal-case">
                                  <span className="text-[#94A3B8] normal-case">{sc.bar.startLabel}</span>
                                  <span className="px-2.5 py-0.5 rounded-full bg-amber-50 text-amber-700 font-semibold normal-case">
                                    {sc.pillText}
                                  </span>
                                  <span className="text-[#94A3B8] normal-case">{sc.bar.endLabel}</span>
                                </div>
                              </>
                            ) : (
                              <div className="mt-3.5 pt-3 border-t border-[#0f3d2e]/12/70 flex items-center justify-center normal-case">
                                <span className="px-3 py-1 rounded-full bg-amber-50 text-amber-700 text-[11.5px] font-semibold normal-case">
                                  {sc.pillText}
                                </span>
                              </div>
                            )}
                          </div>
                        );
                      })() : null}
                    </div>

                    {/* Footer */}
                    <div className="px-5 pt-4 pb-6 border-t border-[#0f3d2e]/12 bg-white space-y-3 shrink-0 text-center normal-case">
                      <button
                        type="button"
                        onClick={() => setEligibilityModal(null)}
                        className="w-full h-12 rounded-2xl bg-[#0f3d2e] hover:bg-[#1f6b4f] text-white text-[15px] font-semibold cursor-pointer transition-colors normal-case"
                      >
                        Got it
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setEligibilityModal(null);
                          switchScreen("tournaments");
                        }}
                        className="w-full text-[14.5px] font-semibold text-[#1f6b4f] hover:text-[#0f3d2e] cursor-pointer py-1 normal-case"
                      >
                        Browse Tournaments →
                      </button>
                    </div>
                  </div>
                </div>
              )}

              {/* Registration Confirmed Bottom Drawer Sheet (Eligibility Passed) */}
              {registrationConfirmedModal && (
                <div
                  className="absolute inset-0 z-50 bg-[#0F172A]/50 backdrop-blur-[2px] flex flex-col justify-end normal-case animate-in fade-in duration-150"
                  style={{ textTransform: "none" }}
                  onClick={() => setRegistrationConfirmedModal(null)}
                >
                  <div
                    className="w-full max-h-[92%] flex flex-col rounded-t-[28px] bg-white border-t border-[#0f3d2e]/12 shadow-2xl overflow-hidden animate-in slide-in-from-bottom duration-200 normal-case"
                    style={{ textTransform: "none" }}
                    onClick={(e) => e.stopPropagation()}
                  >
                    {/* Bottom Sheet Drag Handle */}
                    <div className="w-10 h-1 rounded-full bg-[#0f3d2e]/15 mx-auto mt-3 shrink-0" />
                    {/* Header */}
                    <div className="px-5 py-4 border-b border-[#0f3d2e]/12 flex items-center justify-between gap-3 shrink-0">
                      <div className="flex items-center gap-3 min-w-0">
                        <div className="w-11 h-11 rounded-xl bg-[#c9f26b] border border-[#0f3d2e]/10 text-[#0f3d2e] flex items-center justify-center shrink-0">
                          <UserCheck className="w-5 h-5" />
                        </div>
                        <div className="min-w-0">
                          <h3
                            className="font-serif text-[19px] font-bold text-[#0f3d2e] leading-snug normal-case"
                            style={{ fontFamily: "'Fraunces', Georgia, Cambria, serif" }}
                          >
                            Registration confirmed
                          </h3>
                          <p className="text-[13px] font-normal text-[#0f3d2e]/60 leading-snug mt-0.5 normal-case truncate">
                            {registrationConfirmedModal.tournamentName} · {registrationConfirmedModal.statusLabel}
                          </p>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => setRegistrationConfirmedModal(null)}
                        className="w-9 h-9 rounded-xl border border-[#0f3d2e]/12 bg-white hover:bg-slate-50 flex items-center justify-center text-[#0f3d2e]/60 shrink-0 cursor-pointer"
                      >
                        <X className="w-4 h-4" />
                      </button>
                    </div>

                    {/* Scrollable Body */}
                    <div className="px-5 pt-6 pb-5 text-center overflow-y-auto normal-case">
                      {/* Nested Lime Hero Badge with Golf Ball on Tee Icon */}
                      <div className="w-18 h-18 rounded-3xl bg-[#c9f26b]/35 mx-auto flex items-center justify-center mb-4">
                        <div className="w-13 h-13 rounded-2xl bg-[#c9f26b] border border-[#0f3d2e]/10 text-[#0f3d2e] flex items-center justify-center">
                          <svg viewBox="0 0 24 24" className="w-6 h-6" fill="currentColor" aria-hidden="true">
                            <circle cx="12" cy="8.5" r="5" />
                            <path d="M9.5 14.5h5l-1.3 2.2v3.8a1.2 1.2 0 1 1-2.4 0v-3.8l-1.3-2.2z" />
                          </svg>
                        </div>
                      </div>
                      <h4
                        className="font-serif text-[23px] font-bold text-[#0f3d2e] leading-snug normal-case"
                        style={{ fontFamily: "'Fraunces', Georgia, Cambria, serif" }}
                      >
                        {registrationConfirmedModal.heading}
                      </h4>
                      <p className="text-[14.5px] font-normal text-[#0f3d2e]/65 leading-relaxed mt-1.5 normal-case">
                        {registrationConfirmedModal.subtitle}
                      </p>

                      {/* Summary Details Table Card */}
                      <div className="mt-5 rounded-2xl border border-[#0f3d2e]/12 bg-white divide-y divide-[#0f3d2e]/10 text-left shadow-2xs normal-case">
                        <div className="px-4 py-3.5 flex items-center justify-between gap-3">
                          <span className="text-[14px] font-normal text-[#0f3d2e]/55">Dates</span>
                          <span className="text-[15px] font-semibold text-[#0f3d2e] text-right">
                            {registrationConfirmedModal.dates}
                          </span>
                        </div>
                        <div className="px-4 py-3.5 flex items-center justify-between gap-3">
                          <span className="text-[14px] font-normal text-[#0f3d2e]/55">Course</span>
                          <span className="text-[15px] font-semibold text-[#0f3d2e] text-right truncate">
                            {registrationConfirmedModal.course}
                          </span>
                        </div>
                        <div className="px-4 py-3.5 flex items-center justify-between gap-3">
                          <span className="text-[14px] font-normal text-[#0f3d2e]/55">Division</span>
                          <span className="text-[15px] font-semibold text-[#0f3d2e] text-right">
                            {registrationConfirmedModal.division}
                          </span>
                        </div>
                        <div className="px-4 py-3.5 flex items-center justify-between gap-3">
                          <span className="text-[14px] font-normal text-[#0f3d2e]/55">Entry fee</span>
                          <div className="flex items-center gap-2">
                            <span className="text-[15px] font-semibold text-[#0f3d2e]">
                              {registrationConfirmedModal.entryFee}
                            </span>
                            <span
                              className={`px-2.5 py-0.5 rounded-full text-[11.5px] font-semibold uppercase ${registrationConfirmedModal.paymentBadge === "PENDING"
                                ? "bg-amber-50 text-amber-700"
                                : "bg-[#c9f26b] text-[#0f3d2e]"
                                }`}
                            >
                              {registrationConfirmedModal.paymentBadge}
                            </span>
                          </div>
                        </div>
                        <div className="px-4 py-3.5 flex items-center justify-between gap-3">
                          <span className="text-[14px] font-normal text-[#0f3d2e]/55">Tee time</span>
                          <span className="px-2.5 py-0.5 rounded-full bg-sky-50 text-sky-700 text-[11.5px] font-semibold uppercase">
                            {registrationConfirmedModal.teeTimeLabel}
                          </span>
                        </div>
                        <div className="px-4 py-3.5 flex items-center justify-between gap-3">
                          <span className="text-[14px] font-normal text-[#0f3d2e]/55">Registration ID</span>
                          <div className="flex items-center gap-1.5">
                            <span className="text-[15px] font-semibold text-[#0f3d2e] tracking-tight">
                              {registrationConfirmedModal.regCode}
                            </span>
                            <button
                              type="button"
                              onClick={() => {
                                navigator.clipboard?.writeText(registrationConfirmedModal.regCode);
                                showToast("Registration ID copied", "success", "COPIED");
                              }}
                              className="text-[#0f3d2e]/50 hover:text-[#1f6b4f] cursor-pointer p-0.5 transition-colors"
                              title="Copy Registration ID"
                            >
                              <Copy className="w-4 h-4" />
                            </button>
                          </div>
                        </div>
                      </div>

                      {/* Notification Info Pill */}
                      <div className="mt-4 px-4 py-3.5 rounded-2xl bg-[#f5f1e6] flex items-start gap-2.5 text-left normal-case">
                        <SolidBell className="w-4 h-4 text-[#1f6b4f] shrink-0 mt-0.5" />
                        <p className="text-[13.5px] font-normal text-[#0f3d2e]/70 leading-relaxed normal-case">
                          We&apos;ll notify you when flights and tee times are published. We sent your entry details to your email already.
                        </p>
                      </div>
                    </div>

                    {/* Footer */}
                    <div className="px-5 py-4 border-t border-[#0f3d2e]/12 bg-white space-y-3 shrink-0 text-center normal-case">
                      <button
                        type="button"
                        onClick={() => setRegistrationConfirmedModal(null)}
                        className="w-full h-12 rounded-full bg-[#0f3d2e] hover:bg-[#1f6b4f] text-white text-[15px] font-semibold cursor-pointer transition-colors normal-case"
                      >
                        View my registration
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          const t = registrationConfirmedModal.tournament;
                          const title = encodeURIComponent(t?.name || registrationConfirmedModal.tournamentName);
                          const location = encodeURIComponent(registrationConfirmedModal.course);
                          const start = t?.startDate ? new Date(t.startDate) : new Date();
                          const end = t?.endDate ? new Date(t.endDate) : start;
                          const fmt = (d: Date) => d.toISOString().replace(/-|:|\.\d\d\d/g, "");
                          window.open(
                            `https://calendar.google.com/calendar/render?action=TEMPLATE&text=${title}&dates=${fmt(start)}/${fmt(end)}&location=${location}`,
                            "_blank"
                          );
                        }}
                        className="w-full inline-flex items-center justify-center gap-2 text-[14.5px] font-semibold text-[#1f6b4f] hover:text-[#0f3d2e] cursor-pointer py-1 normal-case"
                      >
                        <CalendarPlus className="w-4 h-4" />
                        <span>Add to calendar</span>
                      </button>
                    </div>
                  </div>
                </div>
              )}

              {/* Payment & Registration Confirmation Bottom Drawer Sheet (Paid Tournaments) */}
              {paymentSheetTournament && (
                <div
                  className="absolute inset-0 z-50 bg-[#0F172A]/50 backdrop-blur-[2px] flex flex-col justify-end animate-in fade-in duration-150"
                  onClick={() => !isRegisteringTournament && setPaymentSheetTournament(null)}
                >
                  <div
                    className="w-full rounded-t-[28px] bg-white border-t border-[#0f3d2e]/12 shadow-2xl overflow-hidden animate-in slide-in-from-bottom duration-200"
                    onClick={(e) => e.stopPropagation()}
                  >
                    {/* Bottom Sheet Drag Handle */}
                    <div className="flex justify-center pt-3 pb-1 shrink-0">
                      <div className="w-10 h-1 rounded-full bg-[#0f3d2e]/15" />
                    </div>
                    <div className="px-5 pt-2 pb-4 border-b border-[#0f3d2e]/12 flex items-center justify-between gap-3">
                      <div className="min-w-0">
                        <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[#1f6b4f]">
                          Tournament Payment
                        </p>
                        <h3 className="font-serif text-[19px] font-bold text-[#0f3d2e] leading-snug truncate max-w-[260px] mt-0.5">
                          {paymentSheetTournament.name}
                        </h3>
                      </div>
                      <button
                        type="button"
                        onClick={() => !isRegisteringTournament && setPaymentSheetTournament(null)}
                        className="w-9 h-9 rounded-xl border border-[#0f3d2e]/12 bg-white hover:bg-[#f5f1e6] flex items-center justify-center text-[#0f3d2e]/60 cursor-pointer shrink-0"
                      >
                        <X className="w-4 h-4" />
                      </button>
                    </div>
                    <div className="px-5 pt-5 pb-6 space-y-4">
                      <div className="rounded-2xl bg-[#fffdf7] border border-[#0f3d2e]/12 p-4 space-y-3 text-[14px]">
                        <div className="flex items-center justify-between gap-3">
                          <span className="text-[#0f3d2e]/60">Player</span>
                          <span className="text-[15px] font-semibold text-[#0f3d2e] truncate">
                            {(authenticatedPlayer as any)?.name || `${(authenticatedPlayer as any)?.firstName || ""} ${(authenticatedPlayer as any)?.lastName || ""}`.trim() || (authenticatedPlayer as any)?.email || "Golfer"}
                          </span>
                        </div>
                        <div className="flex items-center justify-between gap-3">
                          <span className="text-[#0f3d2e]/60">Handicap Index</span>
                          <span className="text-[15px] font-semibold text-[#0f3d2e]">
                            {formatHandicap(handicapProfile?.handicapIndex ?? (authenticatedPlayer as any)?.handicap, "0.0")}
                          </span>
                        </div>
                        <div className="flex items-center justify-between gap-3 border-t border-[#0f3d2e]/12 pt-3">
                          <span className="font-medium text-[#0f3d2e]/75">Entry Fee</span>
                          <span className="font-serif text-[19px] font-bold text-[#1f6b4f]">
                            {paymentSheetTournament.entryFee}
                          </span>
                        </div>
                      </div>
                      <button
                        type="button"
                        disabled={isRegisteringTournament}
                        onClick={() => void submitTournamentRegistration(paymentSheetTournament)}
                        className="w-full h-12 rounded-2xl bg-[#0f3d2e] hover:bg-[#1f6b4f] disabled:opacity-60 text-white font-semibold text-[15px] flex items-center justify-center gap-2 shadow-md shadow-[#0f3d2e]/20 cursor-pointer transition-all"
                      >
                        <span>
                          {isRegisteringTournament
                            ? "Processing..."
                            : `Proceed & Register (${paymentSheetTournament.entryFee})`}
                        </span>
                        {!isRegisteringTournament && <ArrowRight className="w-4 h-4 stroke-[2.5]" />}
                      </button>
                      <button
                        type="button"
                        disabled={isRegisteringTournament}
                        onClick={() => setPaymentSheetTournament(null)}
                        className="w-full h-11 rounded-2xl bg-white border border-[#0f3d2e]/12 text-[#0f3d2e]/70 font-semibold text-[14px] hover:bg-[#f5f1e6] cursor-pointer transition-colors"
                      >
                        Cancel
                      </button>
                    </div>
                  </div>
                </div>
              )}
            </div>
          );
        })()}
    </>
  );
}
