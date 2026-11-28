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

          return (
            <div className="flex-1 flex flex-col bg-white min-h-0 relative select-none font-sans">
              {/* SCROLLABLE SCREEN BODY */}
              <div className="flex-1 overflow-y-auto scrollbar-hide no-scrollbar pb-28">
                {/* 1. HERO COVER BANNER */}
                <div className="relative w-full h-[340px] sm:h-[370px] bg-slate-900 overflow-hidden shrink-0">
                  {/* Course / Event Photo */}
                  <img
                    src={activeTournament.bannerUrl || "/images/tournaments/ikoyi_sunrise_fairway.jpg"}
                    alt={activeTournament.name}
                    className="w-full h-full object-cover object-center"
                  />

                  {/* Top Dark Vignette for Frosted Navigation Buttons */}
                  <div className="absolute inset-x-0 top-0 h-28 bg-gradient-to-b from-black/50 via-black/20 to-transparent pointer-events-none" />

                  {/* Bottom Dark Gradient for 100% Crisp White Legibility */}
                  <div className="absolute inset-x-0 bottom-0 h-64 bg-gradient-to-t from-black/85 via-black/40 to-transparent pointer-events-none" />

                  {/* Floating Top Navigation Header */}
                  <div className="absolute top-0 inset-x-0 pt-4 px-6 z-20">
                    <div className="w-full flex items-center justify-between">
                      {/* Back Button: Frosted Circular Glass Pill */}
                      <button
                        type="button"
                        onClick={() => switchScreen("tournaments")}
                        className="h-10 w-10 rounded-full bg-black/40 hover:bg-black/60 active:scale-95 backdrop-blur-md border border-white/20 flex items-center justify-center text-white cursor-pointer transition-all shadow-2xs"
                        aria-label="Back to tournaments"
                      >
                        <ChevronLeft className="w-5 h-5 text-white stroke-[2.8]" />
                      </button>

                      {/* Right Frosted Glass Actions */}
                      <div className="flex items-center gap-2.5">
                        {/* Share Button */}
                        <button
                          type="button"
                          onClick={async () => {
                            const tournId = (activeTournament as any)?.id || "ikoyi-open-2024";
                            const shareUrl = typeof window !== "undefined"
                              ? `${window.location.origin}/tournaments/${tournId}`
                              : `${getAppOrigin()}/tournaments/${tournId}`;
                            const shareTitle = activeTournament.name || "Tournament";
                            const shareText = `Join ${shareTitle} at ${activeTournament.club || "OpenClub"}! Register now on OpenClub OS.`;

                            if (typeof navigator !== "undefined" && navigator.share) {
                              try {
                                await navigator.share({
                                  title: shareTitle,
                                  text: shareText,
                                  url: shareUrl,
                                });
                                showToast(`Shared ${shareTitle}`, "success", "SHARE LINK");
                                return;
                              } catch {
                                // Fallback to clipboard if share was cancelled or unavailable
                              }
                            }

                            if (typeof navigator !== "undefined" && navigator.clipboard) {
                              try {
                                await navigator.clipboard.writeText(shareUrl);
                                showToast("Tournament invitation link copied to clipboard!", "success", "SHARE LINK");
                                return;
                              } catch {
                                // Ignore clipboard failure
                              }
                            }

                            showToast("Tournament invitation link copied to clipboard!", "success", "SHARE LINK");
                          }}
                          className="h-10 w-10 rounded-full bg-black/40 hover:bg-black/60 active:scale-95 backdrop-blur-md border border-white/20 flex items-center justify-center text-white cursor-pointer transition-all shadow-2xs"
                          title="Share tournament"
                        >
                          <Share2 className="w-4 h-4 text-white stroke-[2.3]" />
                        </button>

                        {/* Bookmark / Heart Button */}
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
                          className="h-10 w-10 rounded-full bg-black/40 hover:bg-black/60 active:scale-95 backdrop-blur-md border border-white/20 flex items-center justify-center text-white cursor-pointer transition-all shadow-2xs"
                          title="Bookmark tournament"
                        >
                          <Bookmark
                            className={`w-4 h-4 transition-colors ${isTournamentBookmarked ? "text-emerald-400 fill-emerald-400" : "text-white stroke-[2.3]"
                              }`}
                          />
                        </button>
                      </div>
                    </div>
                  </div>

                  {/* Hero Overlay Content: Badge, Title & Date */}
                  <div className="absolute inset-x-0 bottom-12 sm:bottom-14 px-5 sm:px-6 z-10">
                    <div className="w-full">
                      {/* Division Pill Badge (e.g. CHAMPIONSHIP) */}
                      <div className="inline-flex items-center text-white text-[11px] font-bold uppercase tracking-wider px-3 py-1 rounded-lg mb-2 shadow-xs bg-[#009A60]">
                        {(activeTournament as any).division || "CHAMPIONSHIP"}
                      </div>

                      {/* Tournament Title (Bold Crisp White Display) */}
                      <h1 className="text-[22px] sm:text-[25px] font-bold text-white tracking-tight leading-[1.15] mb-2 drop-shadow-md">
                        {activeTournament.name}
                      </h1>

                      {/* Calendar Date with Green Calendar Icon */}
                      <div className="flex items-center gap-1.5 text-[12.5px] sm:text-[13px] font-bold text-white/95 uppercase tracking-wide">
                        <Calendar className="w-4 h-4 text-[#009A60] stroke-[2.5] shrink-0" />
                        <span>{activeTournament.date || "NOV 29, 2026"}</span>
                      </div>
                    </div>
                  </div>
                </div>

                {/* 2. FLOATING SPEC CARD (Overlapping Hero Banner with Duration, Format & Handicap at TOP) */}
                {(() => {
                  const formatFeeShort = (fee?: string, feeAmount?: number) => {
                    if (!fee && !feeAmount) return "Free";
                    const num = typeof feeAmount === "number" && !isNaN(feeAmount) && feeAmount > 0
                      ? feeAmount
                      : Number(String(fee).replace(/[^0-9]/g, ""));
                    if (isNaN(num) || num <= 0) {
                      if (String(fee).toLowerCase().includes("free")) return "Free";
                      return String(fee || "Free");
                    }
                    return `₦${num.toLocaleString()}`;
                  };

                  const tournDuration = (activeTournament as any).duration || (
                    activeTournament.schedule && Array.isArray(activeTournament.schedule) && activeTournament.schedule.length > 0
                      ? `${Math.min(activeTournament.schedule.length, 3)} Days`
                      : "3 Days"
                  );

                  const getCleanFormat = (formatStr?: string) => {
                    if (!formatStr) return "Strokeplay";
                    const upper = formatStr.toUpperCase();
                    if (upper.includes("STROKE")) return "Strokeplay";
                    if (upper.includes("MATCH")) return "Matchplay";
                    if (upper.includes("STABLEFORD")) return "Stableford";
                    if (upper.includes("SCRAMBLE")) return "Scramble";
                    if (upper.includes("FOUR-BALL") || upper.includes("BEST BALL")) return "Four-Ball";
                    return formatStr.split(" ")[0] || "Strokeplay";
                  };

                  const tournFormat = getCleanFormat(activeTournament.formatType || activeTournament.format);

                  const tournHandicap = (activeTournament as any).handicapEligibility || (
                    activeTournament.hcpLimit && activeTournament.hcpLimit !== "No Limit" && activeTournament.hcpLimit !== "0"
                      ? (String(activeTournament.hcpLimit).toUpperCase().includes("HCP") ? String(activeTournament.hcpLimit) : `${activeTournament.hcpLimit} HCP`)
                      : "All HCP"
                  );

                  return (
                    <div className="relative z-20 mx-4 -mt-8 sm:-mt-10 bg-white rounded-[26px] border border-slate-100 shadow-md px-4 sm:px-5 pt-3.5 pb-3">
                      {/* Top Spec Row: DURATION, FORMAT, HANDICAP */}
                      <div className="grid grid-cols-3 divide-x divide-slate-100 text-center">
                        <div className="px-2">
                          <span className="text-[10px] font-bold text-[#8CA0BA] uppercase tracking-wider block mb-1">
                            DURATION
                          </span>
                          <span className="text-[15.5px] font-bold text-[#0F172A] block truncate">
                            {tournDuration}
                          </span>
                        </div>
                        <div className="px-2">
                          <span className="text-[10px] font-bold text-[#8CA0BA] uppercase tracking-wider block mb-1">
                            FORMAT
                          </span>
                          <span className="text-[15.5px] font-bold text-[#0F172A] block truncate">
                            {tournFormat}
                          </span>
                        </div>
                        <div className="px-2">
                          <span className="text-[10px] font-bold text-[#8CA0BA] uppercase tracking-wider block mb-1">
                            HANDICAP
                          </span>
                          <span className="text-[15.5px] font-bold text-[#009A60] block truncate">
                            {tournHandicap}
                          </span>
                        </div>
                      </div>

                      {/* Thin Divider Between Specs and Club/Fee */}
                      <div className="border-t border-slate-100 my-2.5 sm:my-3" />

                      {/* Bottom Row: CLUB (Squircle + Name) & ENTRY FEE (Squircle Tag + Fee) */}
                      <div className="grid grid-cols-2 gap-3 items-center">
                        {/* Club Section */}
                        <div className="flex items-center gap-2.5 min-w-0">
                          <div className="w-11 h-11 rounded-2xl bg-[#f5faf6] border border-[#e1efe5] flex items-center justify-center shrink-0">
                            <svg className="w-5 h-5 text-[#009A60]" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                              <circle cx="12" cy="8" r="5" fill="#009A60" />
                              <path d="M12 13v8" />
                              <path d="M9 21h6" />
                            </svg>
                          </div>
                          <div className="min-w-0 flex-1">
                            <span className="text-[10px] font-bold text-[#8CA0BA] uppercase tracking-wider block leading-tight">
                              CLUB
                            </span>
                            <span className="text-[13px] sm:text-[13.5px] font-bold text-[#0F172A] truncate block leading-tight mt-0.5" title={activeTournament.club}>
                              {activeTournament.club ? activeTournament.club.split(",")[0] : "Ikoyi Golf Club"}
                            </span>
                          </div>
                        </div>

                        {/* Entry Fee Section */}
                        <div className="flex items-center gap-2.5 min-w-0">
                          <div className="w-11 h-11 rounded-2xl bg-[#EAF7EE] border border-[#C6F0DB]/80 flex items-center justify-center shrink-0">
                            <Tag className="w-5 h-5 text-[#009A60] stroke-[2.2]" />
                          </div>
                          <div className="min-w-0 flex-1">
                            <span className="text-[10px] font-bold text-[#8CA0BA] uppercase tracking-wider block leading-tight">
                              ENTRY FEE
                            </span>
                            <span className="text-[14px] sm:text-[15px] font-bold text-[#009A60] truncate block leading-tight mt-0.5">
                              {formatFeeShort(activeTournament.fee, activeTournament.feeAmount)}
                            </span>
                          </div>
                        </div>
                      </div>

                      {/* Tournament Divisions Badges */}
                      {(() => {
                        const activeDivsStr = (activeTournament as any).divisions;
                        const rawDivs = Array.isArray((activeTournament as any).rawDivisions) && (activeTournament as any).rawDivisions.length > 0
                          ? (activeTournament as any).rawDivisions
                          : (typeof activeDivsStr === "string" && activeDivsStr.trim() && activeDivsStr !== "Championship" && activeDivsStr !== "Grand Final Series"
                            ? activeDivsStr.split(/\s*[&,]\s*/).filter(Boolean)
                            : []);
                        const divs = normalizeTournamentDivisions(rawDivs);
                        if (divs.length === 0) return null;
                        const getDivSolid = (div: string) => {
                          if (div === "PRO Tour") return "bg-[#0F172A] text-white border-[#0F172A]";
                          if (div === "Amateur") return "bg-[#009A60] text-white border-[#009A60]";
                          if (div === "Seniors") return "bg-[#0369A1] text-white border-[#0369A1]";
                          if (div === "Veteran") return "bg-[#B45309] text-white border-[#B45309]";
                          if (div === "Juniors") return "bg-[#6D28D9] text-white border-[#6D28D9]";
                          return "bg-[#475569] text-white border-[#475569]";
                        };
                        return (
                          <div className="mt-3 pt-2.5 border-t border-slate-100 flex items-center justify-between gap-2 flex-wrap">
                            <span className="text-[10px] font-bold text-[#8CA0BA] uppercase tracking-wider shrink-0">
                              DIVISIONS
                            </span>
                            <div className="flex items-center gap-1.5 flex-wrap justify-end">
                              {divs.map((div) => (
                                <span
                                  key={div}
                                  className={`inline-flex items-center px-2.5 py-[1.5px] rounded-full text-[11px] font-bold leading-[1.15] border ${getDivSolid(div)}`}
                                >
                                  {div}
                                </span>
                              ))}
                            </div>
                          </div>
                        );
                      })()}
                    </div>
                  );
                })()}

                {/* 3. BODY CONTENT (Tabs & Details) */}
                <div className="w-full px-4 pt-5">
                  {/* Navigation Tabs Bar */}
                  <div className={`flex items-center justify-center ${isTablet ? "gap-7 mb-7" : "gap-5 mb-6"} border-b border-slate-100`}>
                    {(["OVERVIEW", "RULES", "PLAYERS", "SPONSORS"] as const).map((tab) => {
                      const isActive = tournamentDetailTab === tab;
                      return (
                        <button
                          key={tab}
                          type="button"
                          onClick={() => setTournamentDetailTab(tab)}
                          className={`${isTablet ? "pb-3 text-[12.5px] font-bold" : "pb-2.5 text-[12px] font-bold"} uppercase tracking-wider transition-all cursor-pointer relative ${isActive
                            ? "text-[#009A60]"
                            : "text-[#8CA0BA] hover:text-[#0F172A]"
                            }`}
                        >
                          <span>{tab}</span>
                          {isActive && (
                            <span className={`absolute bottom-0 inset-x-0 ${isTablet ? "h-[2.5px]" : "h-[2px]"} bg-[#009A60] rounded-full`} />
                          )}
                        </button>
                      );
                    })}
                  </div>

                  {/* TAB 1: OVERVIEW CONTENT */}
                  {tournamentDetailTab === "OVERVIEW" && (
                    <div className="space-y-8">
                      {/* About the Event */}
                      <div>
                        <h3 className="text-[11px] font-bold tracking-[0.14em] text-[#64748B] uppercase mb-3.5 block">
                          ABOUT THE EVENT
                        </h3>
                        <p className="text-[14.5px] text-[#0B1B2B] font-bold leading-[1.65]">
                          {activeTournament.description ? (
                            <span>
                              {activeTournament.description.includes("Ikoyi Open Championship") ? (
                                <>
                                  {activeTournament.description.split("Ikoyi Open Championship")[0]}
                                  <strong className="font-bold text-[#0B1B2B]">Ikoyi Open Championship</strong>
                                  {activeTournament.description.split("Ikoyi Open Championship")[1]}
                                </>
                              ) : (
                                activeTournament.description
                              )}
                            </span>
                          ) : (
                            <>
                              Join us for the most anticipated golf event of the year. The <strong className="font-bold text-[#0B1B2B]">Ikoyi Open Championship</strong> gathers elite amateurs and club members for a 3–day competitive tournament on the historic {activeTournament.club} course.
                            </>
                          )}
                        </p>
                      </div>

                      {/* Course Specs */}
                      <div>
                        <h3 className="text-[11px] font-bold tracking-[0.14em] text-[#64748B] uppercase mb-3.5 block">
                          COURSE SPECS
                        </h3>
                        <div className="bg-[#f5faf6] border border-[#e1efe5] rounded-[24px] py-4.5 px-3 grid grid-cols-3 divide-x divide-[#e1efe5] text-center shadow-none">
                          <div>
                            <span className="text-[10px] font-bold text-[#64748B] tracking-[0.12em] uppercase block mb-1">
                              PAR
                            </span>
                            <span className="text-[22px] font-bold text-[#0B1B2B] block">
                              {activeTournament.par || 72}
                            </span>
                          </div>
                          <div>
                            <span className="text-[10px] font-bold text-[#64748B] tracking-[0.12em] uppercase block mb-1">
                              HOLES
                            </span>
                            <span className="text-[22px] font-bold text-[#0B1B2B] block">
                              {activeTournament.holes || 18}
                            </span>
                          </div>
                          <div>
                            <span className="text-[10px] font-bold text-[#64748B] tracking-[0.12em] uppercase block mb-1">
                              HCP LIMIT
                            </span>
                            {(() => {
                              const hcpInfo = parseHandicapDisplay(activeTournament.hcpLimit);
                              return (
                                <div className="flex items-baseline justify-center gap-1 whitespace-nowrap overflow-hidden px-0.5">
                                  <span
                                    className={`font-bold text-[#0B1B2B] block leading-none shrink-0 ${hcpInfo.value.length <= 3
                                      ? "text-[22px]"
                                      : hcpInfo.value.length <= 6
                                        ? "text-[20px]"
                                        : hcpInfo.value.length <= 8
                                          ? "text-[18px]"
                                          : "text-[14px]"
                                      }`}
                                  >
                                    {hcpInfo.value}
                                  </span>
                                  <span className="text-[10px] font-semibold text-[#64748B] whitespace-nowrap shrink-0">
                                    {hcpInfo.unit}
                                  </span>
                                </div>
                              );
                            })()}
                          </div>
                        </div>
                      </div>

                      {/* Tournament Schedule */}
                      <div>
                        <h3 className="text-[11px] font-bold tracking-[0.14em] text-[#64748B] uppercase mb-3.5 block">
                          TOURNAMENT SCHEDULE
                        </h3>
                        <div className="space-y-3">
                          {(activeTournament.schedule || [
                            { month: "OCT", date: "23", title: "Practice Round", time: "COURSE OPEN • 8:00 AM — 5:00 PM" },
                            { month: "OCT", date: "24", title: "Day 1: Opening Round", time: "SHOTGUN START • 7:30 AM" },
                            { month: "OCT", date: "25", title: "Day 2: Moving Day", time: "TEE TIMES • 7:00 AM" },
                            { month: "OCT", date: "26", title: "Day 3: Championship Final", time: "AWARDS CEREMONY • 4:00 PM", isFinal: true },
                          ]).map((item: any, idx: number, arr: any[]) => {
                            const isFinalCard = item.isFinal || idx === arr.length - 1 || (item.title && item.title.toLowerCase().includes("final"));
                            const rawTime = (item.time || "").replace(/\s+FROM\s+/i, " • ");
                            const hasDot = rawTime.includes("•");
                            const label = hasDot ? rawTime.split("•")[0].trim() : rawTime.trim();
                            const timeVal = hasDot ? rawTime.split("•").slice(1).join("•").trim() : "";

                            return (
                              <div
                                key={idx}
                                className={`rounded-[22px] p-4 flex items-center gap-4 transition-all ${isFinalCard
                                  ? "bg-[#f2faf5] border border-[#c6f0db] shadow-[0_2px_10px_rgba(0,154,96,0.04)]"
                                  : "bg-white border border-slate-100/90 shadow-[0_2px_10px_rgba(0,0,0,0.02)]"
                                  }`}
                              >
                                <div className="w-14 h-14 rounded-[20px] bg-white border border-slate-100 shadow-2xs flex flex-col items-center justify-center shrink-0">
                                  <span className="text-[10px] font-bold text-[#009A60] tracking-wider uppercase leading-none">
                                    {item.month}
                                  </span>
                                  <span className="text-[20px] font-bold text-[#009A60] leading-none mt-1">
                                    {item.date}
                                  </span>
                                </div>
                                <div className="min-w-0 flex-1">
                                  <h4 className="text-[15px] font-bold text-[#0B1B2B] leading-snug">
                                    {item.title}
                                  </h4>
                                  <div className="flex items-center gap-1.5 mt-1 whitespace-nowrap overflow-hidden">
                                    <span
                                      className={`text-[10px] font-bold uppercase tracking-[0.08em] whitespace-nowrap shrink-0 ${isFinalCard ? "text-[#009A60]" : "text-[#64748B]"
                                        }`}
                                    >
                                      {label}
                                    </span>
                                    {timeVal && (
                                      <>
                                        <span
                                          className={`font-bold text-[8px] shrink-0 ${isFinalCard ? "text-[#009A60]/70" : "text-slate-300"
                                            }`}
                                        >
                                          •
                                        </span>
                                        <span
                                          className={`text-[11px] font-medium tracking-normal whitespace-nowrap shrink-0 ${isFinalCard ? "text-[#009A60]" : "text-[#64748B]"
                                            }`}
                                        >
                                          {timeVal}
                                        </span>
                                      </>
                                    )}
                                  </div>
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      </div>

                      {/* Organizer */}
                      <div>
                        <h3 className="text-[11px] font-bold tracking-[0.14em] text-[#64748B] uppercase mb-3.5 block">
                          ORGANIZER
                        </h3>
                        <div
                          onClick={() => showToast(`Organizer: ${activeTournament.organizer?.name || activeTournament.club}`, "success", "HOST CLUB")}
                          className="bg-white border border-slate-100/90 rounded-[24px] p-4 flex items-center justify-between shadow-[0_2px_10px_rgba(0,0,0,0.02)] cursor-pointer hover:bg-slate-50/50 transition-all active:scale-[0.99]"
                        >
                          <div className="flex items-center gap-3.5 min-w-0">
                            {/* Mint squircle container with dark crest avatar */}
                            <div className="w-14 h-14 rounded-[20px] bg-[#EAF7EE] border border-[#C6F0DB]/70 flex items-center justify-center shrink-0">
                              <div className="w-11 h-11 rounded-[14px] bg-[#0E1E17] border border-emerald-900/60 flex items-center justify-center shadow-xs relative overflow-hidden">
                                <svg className="w-6 h-6" viewBox="0 0 24 24" fill="none">
                                  <path d="M7 3v17" stroke="#F59E0B" strokeWidth="1.8" strokeLinecap="round" />
                                  <path d="M7 4h8.5l-2.5 3.5 2.5 3.5H7V4z" fill="#EF4444" stroke="#EF4444" strokeWidth="1.2" strokeLinejoin="round" />
                                  <path d="M4 19.5c2.5-1.2 5.5-1.2 8 0s5.5 1.2 8 0" stroke="#10B981" strokeWidth="2.2" strokeLinecap="round" />
                                  <circle cx="16" cy="18" r="1.3" fill="#FFFFFF" />
                                </svg>
                              </div>
                            </div>
                            <div className="min-w-0 flex-1">
                              <h4 className="text-[15px] font-bold text-[#0B1B2B] truncate leading-tight">
                                {activeTournament.organizer?.name || (activeTournament.club ? activeTournament.club.split(",")[0] : "Ikoyi Club 1938")}
                              </h4>
                              <span className="text-[10px] font-bold text-[#64748B] tracking-[0.12em] uppercase block mt-1">
                                OFFICIAL CLUB ORGANIZER
                              </span>
                            </div>
                          </div>
                          {/* Light gray circular chevron button */}
                          <div className="w-8 h-8 rounded-full bg-[#F8FAFC] border border-slate-100 flex items-center justify-center text-slate-400 shrink-0 transition-colors">
                            <ChevronRight className="w-4 h-4 text-slate-400 stroke-[2.5]" />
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
                            <div className="w-7 h-7 rounded-full bg-[#EAF7EE] text-[#009A60] font-bold text-[12px] flex items-center justify-center shrink-0 mt-0.5">
                              {String(idx + 1).padStart(2, "0")}
                            </div>
                            <p className="text-[14.5px] font-bold text-[#0F172A] leading-snug">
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
                      <div className="space-y-1.5">
                        {registeredPlayers && registeredPlayers.length > 0 ? (
                          registeredPlayers.map((player: any, idx: any) => (
                            <div
                              key={player.id || idx}
                              className="w-full bg-[#f5faf6] rounded-2xl border border-[#e1efe5] shadow-2xs p-3.5 flex items-center justify-between gap-3 transition-all hover:border-[#c6f0db]"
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
                                    className={`w-11 h-11 rounded-full bg-[#EAF7EE] text-[#009A60] font-bold text-sm items-center justify-center border border-[#C6F0DB] avatar-initials-fallback ${player.avatar || player.profilePhoto ? "hidden" : "flex"}`}
                                  >
                                    {player.initials || getTwoInitials(player.name)}
                                  </div>
                                  {/* Status check badge from friend request screen */}
                                  <div className="w-4 h-4 rounded-full bg-[#009A60] border-2 border-white flex items-center justify-center text-white absolute -bottom-0.5 -right-0.5 shadow-xs">
                                    <Check className="w-2.5 h-2.5 stroke-[3]" />
                                  </div>
                                </div>
                                <div className="min-w-0 flex-1">
                                  <h4 className="text-[14.5px] font-bold text-[#0F172A] leading-tight">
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
                                <span className="px-2.5 py-0.5 rounded-full bg-[#EAF7EE] border border-[#C6F0DB]/80 text-[10.5px] font-bold text-[#009A60] capitalize">
                                  Verified
                                </span>
                              </div>
                            </div>
                          ))
                        ) : (
                          <div className="py-8 px-4 text-center">
                            <p className="text-xs font-semibold text-slate-600">No registered players yet for this tournament.</p>
                            <p className="text-[11px] text-slate-400 mt-1">Players will appear here once registered in the database.</p>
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
                        <div className="rounded-2xl border border-dashed border-[#C6F0DB] bg-[#EAF7EE]/50 p-4 text-center">
                          <h5 className="text-[13px] font-bold text-[#0F172A]">Interested in Tournament Sponsorship?</h5>
                          <p className="text-[11.5px] text-[#64748B] mt-1 mb-2.5 max-w-xs mx-auto">
                            Showcase your brand to elite amateur and club competitors.
                          </p>
                          <button
                            type="button"
                            onClick={() => showToast("Sponsorship inquiry packet requested. Organizer notified.", "success", "SPONSORSHIP")}
                            className="px-4 py-2 rounded-xl bg-[#009A60] hover:bg-[#008251] text-white text-[12px] font-bold shadow-xs transition-all active:scale-95 cursor-pointer capitalize"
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
                  <div className="w-full shrink-0 z-30 bg-white/95 backdrop-blur-md border-t border-slate-100 p-4 pb-6 shadow-[0_-6px_25px_rgba(0,0,0,0.06)]">
                    <div className="w-full flex items-center gap-3">
                      {/* Calendar Button */}
                      <button
                        type="button"
                        onClick={() => showToast(`Added ${activeTournament.name} to calendar`, "success", "CALENDAR SYNCED")}
                        className="w-13 h-13 rounded-[22px] bg-[#F8FAFC] border border-slate-200/80 flex items-center justify-center text-[#0B1B2B] hover:bg-slate-100 cursor-pointer shadow-2xs transition-all active:scale-95 shrink-0"
                        title="Add to calendar"
                      >
                        <CalendarPlus className="w-5 h-5 text-[#0B1B2B] stroke-[2.2]" />
                      </button>

                      {/* Join Tournament Pill Button / Registered / Waitlisted / Closed / Ineligible State */}
                      {isUserRegistered ? (
                        <div
                          className={`flex-1 h-13 rounded-full px-4 border font-semibold text-[13px] flex items-center justify-between gap-2 ${isUserWaitlisted
                            ? "bg-sky-50 border-sky-200 text-sky-700"
                            : "bg-[#EAF7EE] border-[#C6F0DB] text-[#009A60]"
                            }`}
                        >
                          <div className="flex items-center gap-1.5 min-w-0">
                            {isUserWaitlisted ? (
                              <Clock className="w-4 h-4 shrink-0 stroke-[2.3]" />
                            ) : (
                              <Check className="w-4 h-4 shrink-0 stroke-[2.5]" />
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
                              className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-semibold shrink-0 cursor-pointer transition-colors ${isUserWaitlisted
                                ? "bg-white/90 text-sky-800 hover:bg-white border border-sky-200/80"
                                : "bg-white/90 text-[#0F172A] hover:bg-white border border-[#C6F0DB]"
                                }`}
                              title="Copy Registration ID"
                            >
                              <span className="tracking-tight">{displayRegCode}</span>
                              <Copy className="w-3 h-3 text-[#64748B]" />
                            </button>
                          )}
                        </div>
                      ) : isRegistrationClosed ? (
                        <div
                          aria-disabled="true"
                          className="flex-1 h-13 rounded-full bg-slate-100 border border-slate-200 text-[#64748B] font-semibold text-[13.5px] flex items-center justify-center gap-2 cursor-not-allowed select-none"
                        >
                          <Lock className="w-4 h-4 text-[#64748B] shrink-0" />
                          <span>Registration Closed</span>
                        </div>
                      ) : !eligibility.eligible ? (
                        <button
                          type="button"
                          onClick={() => openEligibilityModal(activeTournament, eligibility)}
                          className="flex-1 h-13 rounded-full bg-amber-50 hover:bg-amber-100/80 border border-amber-200 text-amber-800 font-semibold text-[13px] tracking-normal flex items-center justify-center gap-2 cursor-pointer transition-all active:scale-[0.98]"
                        >
                          <AlertCircle className="w-4 h-4 text-amber-600 shrink-0" />
                          <span>{eligibility.buttonLabel}</span>
                        </button>
                      ) : (
                        <button
                          type="button"
                          disabled={isRegisteringTournament}
                          onClick={() => handleJoinTournamentClick(activeTournament)}
                          className="flex-1 h-13 rounded-full bg-[#009A60] hover:bg-[#008251] disabled:opacity-60 text-white font-bold text-[14px] capitalize tracking-normal flex items-center justify-center gap-2 shadow-md shadow-emerald-700/25 cursor-pointer transition-all active:scale-[0.98]"
                        >
                          <span>{isRegisteringTournament ? "Registering..." : eligibility.buttonLabel}</span>
                          {!isRegisteringTournament && <ArrowRight className="w-4 h-4 text-white stroke-[2.5]" />}
                        </button>
                      )}
                    </div>
                  </div>
                );
              })()}

              {/* Eligibility Bottom Modal (Tailored Requirement Card + Browse Link) */}
              {eligibilityModal && (
                <div
                  className="absolute inset-0 z-50 bg-[#0F172A]/50 backdrop-blur-[2px] flex items-end justify-center p-3 normal-case"
                  style={{ textTransform: "none" }}
                  onClick={() => setEligibilityModal(null)}
                >
                  <div
                    className="w-full max-h-[90%] flex flex-col rounded-[28px] bg-white border border-[#E1EFE5] shadow-2xl overflow-hidden animate-in slide-in-from-bottom-4 duration-200 normal-case"
                    style={{ textTransform: "none" }}
                    onClick={(e) => e.stopPropagation()}
                  >
                    {/* Header */}
                    <div className="px-5 py-4 border-b border-[#E1EFE5] flex items-center justify-between gap-3 shrink-0">
                      <div className="flex items-center gap-3 min-w-0">
                        <div className="w-10 h-10 rounded-xl bg-amber-50 text-amber-600 flex items-center justify-center shrink-0">
                          <Ban className="w-5 h-5" />
                        </div>
                        <div className="min-w-0">
                          <h3 className="text-[15.5px] font-semibold text-[#0F172A] leading-snug normal-case">
                            {eligibilityModal.title}
                          </h3>
                          <p className="text-[12px] font-normal text-[#94A3B8] leading-snug mt-0.5 normal-case">
                            {eligibilityModal.subtitle}
                          </p>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => setEligibilityModal(null)}
                        className="w-9 h-9 rounded-xl border border-[#E1EFE5] bg-white hover:bg-slate-50 flex items-center justify-center text-[#64748B] shrink-0 cursor-pointer"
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
                      <h4 className="text-[18px] font-semibold text-[#0F172A] leading-snug normal-case">
                        {eligibilityModal.heading}
                      </h4>
                      <p className="text-[13.5px] font-normal text-[#64748B] leading-relaxed mt-2 normal-case">
                        {eligibilityModal.reason}
                      </p>

                      {/* Multi-Failure Eligibility Check List OR Single-Failure Comparison Card */}
                      {eligibilityModal.checklist ? (
                        <div className="mt-5 rounded-2xl border border-[#E1EFE5] bg-white overflow-hidden text-left shadow-2xs normal-case">
                          <div className="px-4 py-3 border-b border-[#E1EFE5] flex items-center justify-between gap-2">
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
                                      ? "bg-[#E8F5ED] text-[#009A60]"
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
                                    <p className="text-[13.5px] font-semibold text-[#0F172A] leading-snug normal-case truncate">
                                      {item.label}
                                    </p>
                                    <p className="text-[11.5px] font-normal text-[#94A3B8] leading-snug normal-case truncate">
                                      {item.requirement}
                                    </p>
                                  </div>
                                </div>
                                <span
                                  className={`text-[13.5px] font-semibold shrink-0 normal-case ${item.passed ? "text-[#0F172A]" : "text-rose-600"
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
                          <div className="mt-5 rounded-2xl border border-[#E1EFE5] bg-white p-4 text-left shadow-2xs normal-case">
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
                                    } font-semibold text-[#0F172A] mt-1 leading-tight normal-case truncate`}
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
                                      className="absolute left-0 top-0 bottom-0 rounded-full bg-[#009A60]"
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
                              <div className="mt-3.5 pt-3 border-t border-[#E1EFE5]/70 flex items-center justify-center normal-case">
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
                    <div className="px-5 py-4 border-t border-[#E1EFE5] bg-white space-y-3 shrink-0 text-center normal-case">
                      <button
                        type="button"
                        onClick={() => setEligibilityModal(null)}
                        className="w-full h-11 rounded-2xl bg-[#009A60] hover:bg-[#008754] text-white text-[14px] font-semibold cursor-pointer transition-colors normal-case"
                      >
                        Got it
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setEligibilityModal(null);
                          switchScreen("tournaments");
                        }}
                        className="w-full text-[13.5px] font-semibold text-[#009A60] hover:text-[#008754] cursor-pointer py-1 normal-case"
                      >
                        Browse Tournaments →
                      </button>
                    </div>
                  </div>
                </div>
              )}

              {/* Registration Confirmed Bottom Modal (Eligibility Passed) */}
              {registrationConfirmedModal && (
                <div
                  className="absolute inset-0 z-50 bg-[#0F172A]/50 backdrop-blur-[2px] flex items-end justify-center p-3 normal-case"
                  style={{ textTransform: "none" }}
                  onClick={() => setRegistrationConfirmedModal(null)}
                >
                  <div
                    className="w-full max-h-[92%] flex flex-col rounded-[28px] bg-white border border-[#E1EFE5] shadow-2xl overflow-hidden animate-in slide-in-from-bottom-4 duration-200 normal-case"
                    style={{ textTransform: "none" }}
                    onClick={(e) => e.stopPropagation()}
                  >
                    {/* Header */}
                    <div className="px-5 py-4 border-b border-[#E1EFE5] flex items-center justify-between gap-3 shrink-0">
                      <div className="flex items-center gap-3 min-w-0">
                        <div className="w-10 h-10 rounded-xl bg-[#E8F5ED] text-[#009A60] flex items-center justify-center shrink-0">
                          <UserCheck className="w-5 h-5" />
                        </div>
                        <div className="min-w-0">
                          <h3 className="text-[15.5px] font-semibold text-[#0F172A] leading-snug normal-case">
                            Registration confirmed
                          </h3>
                          <p className="text-[12px] font-normal text-[#94A3B8] leading-snug mt-0.5 normal-case truncate">
                            {registrationConfirmedModal.tournamentName} · {registrationConfirmedModal.statusLabel}
                          </p>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => setRegistrationConfirmedModal(null)}
                        className="w-9 h-9 rounded-xl border border-[#E1EFE5] bg-white hover:bg-slate-50 flex items-center justify-center text-[#64748B] shrink-0 cursor-pointer"
                      >
                        <X className="w-4 h-4" />
                      </button>
                    </div>

                    {/* Scrollable Body */}
                    <div className="px-5 pt-6 pb-5 text-center overflow-y-auto normal-case">
                      {/* Soft Nested Emerald Hero Badge with Golf Ball on Tee Icon */}
                      <div className="w-16 h-16 rounded-3xl bg-[#E8F5ED]/60 mx-auto flex items-center justify-center mb-4">
                        <div className="w-12 h-12 rounded-2xl bg-[#E8F5ED] text-[#009A60] flex items-center justify-center">
                          <svg viewBox="0 0 24 24" className="w-6 h-6" fill="currentColor" aria-hidden="true">
                            <circle cx="12" cy="8.5" r="5" />
                            <path d="M9.5 14.5h5l-1.3 2.2v3.8a1.2 1.2 0 1 1-2.4 0v-3.8l-1.3-2.2z" />
                          </svg>
                        </div>
                      </div>
                      <h4 className="text-[18px] font-semibold text-[#0F172A] leading-snug normal-case">
                        {registrationConfirmedModal.heading}
                      </h4>
                      <p className="text-[13.5px] font-normal text-[#64748B] leading-relaxed mt-1.5 normal-case">
                        {registrationConfirmedModal.subtitle}
                      </p>

                      {/* Summary Details Table Card */}
                      <div className="mt-5 rounded-2xl border border-[#E1EFE5] bg-white divide-y divide-[#E1EFE5] text-left shadow-2xs normal-case">
                        <div className="px-4 py-3 flex items-center justify-between gap-3">
                          <span className="text-[13px] font-normal text-[#94A3B8]">Dates</span>
                          <span className="text-[13.5px] font-semibold text-[#0F172A] text-right">
                            {registrationConfirmedModal.dates}
                          </span>
                        </div>
                        <div className="px-4 py-3 flex items-center justify-between gap-3">
                          <span className="text-[13px] font-normal text-[#94A3B8]">Course</span>
                          <span className="text-[13.5px] font-semibold text-[#0F172A] text-right truncate">
                            {registrationConfirmedModal.course}
                          </span>
                        </div>
                        <div className="px-4 py-3 flex items-center justify-between gap-3">
                          <span className="text-[13px] font-normal text-[#94A3B8]">Division</span>
                          <span className="text-[13.5px] font-semibold text-[#0F172A] text-right">
                            {registrationConfirmedModal.division}
                          </span>
                        </div>
                        <div className="px-4 py-3 flex items-center justify-between gap-3">
                          <span className="text-[13px] font-normal text-[#94A3B8]">Entry fee</span>
                          <div className="flex items-center gap-2">
                            <span className="text-[13.5px] font-semibold text-[#0F172A]">
                              {registrationConfirmedModal.entryFee}
                            </span>
                            <span
                              className={`px-2 py-0.5 rounded-full text-[10.5px] font-semibold uppercase ${registrationConfirmedModal.paymentBadge === "PENDING"
                                ? "bg-amber-50 text-amber-700"
                                : "bg-[#E8F5ED] text-[#009A60]"
                                }`}
                            >
                              {registrationConfirmedModal.paymentBadge}
                            </span>
                          </div>
                        </div>
                        <div className="px-4 py-3 flex items-center justify-between gap-3">
                          <span className="text-[13px] font-normal text-[#94A3B8]">Tee time</span>
                          <span className="px-2.5 py-0.5 rounded-full bg-sky-50 text-sky-600 text-[10.5px] font-semibold uppercase">
                            {registrationConfirmedModal.teeTimeLabel}
                          </span>
                        </div>
                        <div className="px-4 py-3 flex items-center justify-between gap-3">
                          <span className="text-[13px] font-normal text-[#94A3B8]">Registration ID</span>
                          <div className="flex items-center gap-1.5">
                            <span className="text-[13.5px] font-semibold text-[#0F172A] tracking-tight">
                              {registrationConfirmedModal.regCode}
                            </span>
                            <button
                              type="button"
                              onClick={() => {
                                navigator.clipboard?.writeText(registrationConfirmedModal.regCode);
                                showToast("Registration ID copied", "success", "COPIED");
                              }}
                              className="text-[#94A3B8] hover:text-[#009A60] cursor-pointer p-0.5 transition-colors"
                              title="Copy Registration ID"
                            >
                              <Copy className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>
                      </div>

                      {/* Notification Info Pill */}
                      <div className="mt-3.5 px-4 py-3 rounded-2xl bg-[#F4F7F5] flex items-start gap-2.5 text-left normal-case">
                        <SolidBell className="w-4 h-4 text-[#009A60] shrink-0 mt-0.5" />
                        <p className="text-[12.5px] font-normal text-[#64748B] leading-relaxed normal-case">
                          We&apos;ll notify you when flights and tee times are published. We sent your entry details to your email already.
                        </p>
                      </div>
                    </div>

                    {/* Footer */}
                    <div className="px-5 py-4 border-t border-[#E1EFE5] bg-white space-y-3 shrink-0 text-center normal-case">
                      <button
                        type="button"
                        onClick={() => setRegistrationConfirmedModal(null)}
                        className="w-full h-11 rounded-2xl bg-[#009A60] hover:bg-[#008754] text-white text-[14px] font-semibold cursor-pointer transition-colors normal-case"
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
                        className="w-full inline-flex items-center justify-center gap-1.5 text-[13.5px] font-semibold text-[#009A60] hover:text-[#008754] cursor-pointer py-1 normal-case"
                      >
                        <CalendarPlus className="w-4 h-4" />
                        <span>Add to calendar</span>
                      </button>
                    </div>
                  </div>
                </div>
              )}

              {/* Payment & Registration Confirmation Sheet (Paid Tournaments) */}
              {paymentSheetTournament && (
                <div className="absolute inset-0 z-50 bg-slate-900/50 backdrop-blur-[2px] flex items-end justify-center p-3">
                  <div className="w-full rounded-[28px] bg-white border border-[#E1EFE5] shadow-2xl overflow-hidden animate-in slide-in-from-bottom-4 duration-200">
                    <div className="px-5 py-4 border-b border-[#E1EFE5] flex items-center justify-between">
                      <div>
                        <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[#009A60]">
                          Tournament Payment
                        </p>
                        <h3 className="text-[16px] font-bold text-[#0F172A] truncate max-w-[240px]">
                          {paymentSheetTournament.name}
                        </h3>
                      </div>
                      <button
                        type="button"
                        onClick={() => !isRegisteringTournament && setPaymentSheetTournament(null)}
                        className="w-8 h-8 rounded-full bg-slate-100 hover:bg-slate-200 flex items-center justify-center text-slate-600 cursor-pointer"
                      >
                        <X className="w-4 h-4" />
                      </button>
                    </div>
                    <div className="p-5 space-y-4">
                      <div className="rounded-2xl bg-[#F4FBF7] border border-[#E1EFE5] p-4 space-y-2.5 text-[13px]">
                        <div className="flex items-center justify-between">
                          <span className="text-[#64748B]">Player</span>
                          <span className="font-semibold text-[#0F172A]">
                            {(authenticatedPlayer as any)?.name || `${(authenticatedPlayer as any)?.firstName || ""} ${(authenticatedPlayer as any)?.lastName || ""}`.trim() || (authenticatedPlayer as any)?.email || "Golfer"}
                          </span>
                        </div>
                        <div className="flex items-center justify-between">
                          <span className="text-[#64748B]">Handicap Index</span>
                          <span className="font-semibold text-[#0F172A]">
                            {formatHandicap(handicapProfile?.handicapIndex ?? (authenticatedPlayer as any)?.handicap, "0.0")}
                          </span>
                        </div>
                        <div className="flex items-center justify-between border-t border-[#E1EFE5] pt-2.5">
                          <span className="font-medium text-[#334155]">Entry Fee</span>
                          <span className="text-[16px] font-bold text-[#009A60]">
                            {paymentSheetTournament.entryFee}
                          </span>
                        </div>
                      </div>
                      <button
                        type="button"
                        disabled={isRegisteringTournament}
                        onClick={() => void submitTournamentRegistration(paymentSheetTournament)}
                        className="w-full h-12 rounded-full bg-[#009A60] hover:bg-[#008251] disabled:opacity-60 text-white font-bold text-[14px] flex items-center justify-center gap-2 shadow-md shadow-emerald-700/25 cursor-pointer transition-all"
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
                        className="w-full h-10 rounded-full bg-white border border-[#E1EFE5] text-[#475569] font-semibold text-[13px] hover:bg-slate-50 cursor-pointer"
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
