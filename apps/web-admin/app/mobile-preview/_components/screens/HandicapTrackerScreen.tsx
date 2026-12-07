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



export function HandicapTrackerScreen({ ctx }: { ctx: any }) {
  const {
    targetScreen,
    showToast,
    copied,
    switchScreen,
    hcpTrendPeriod,
    setHcpTrendPeriod,
    showAllHcpRounds,
    setShowAllHcpRounds,
    hcpTrackerStateMode,
    handicapProfile,
    isLoadingHandicapProfile,
    recentRounds,
    authenticatedPlayer,
    renderHandicapTrackerSkeleton,
    currentIsPro,
    isTablet
  } = ctx;

  return (
    <>
        {targetScreen === "handicap-tracker" && (() => {
          if (isLoadingHandicapProfile && !handicapProfile) {
            return renderHandicapTrackerSkeleton();
          }

          const dummyWHSList = [
            {
              id: "whs-round-1",
              day: "04",
              month: "AUG",
              courseName: "Pebble Beach Golf Links",
              gross: 78,
              diff: "9.8",
              esrAdjustment: 0,
              pccAdjustment: 0,
              status: "COUNTED" as const,
            },
            {
              id: "whs-round-2",
              day: "28",
              month: "JUL",
              courseName: "Spyglass Hill Golf Course",
              gross: 83,
              diff: "13.4",
              esrAdjustment: 0,
              pccAdjustment: 0,
              status: "EXCLUDED" as const,
            },
            {
              id: "whs-round-3",
              day: "19",
              month: "JUL",
              courseName: "Spanish Bay Golf Links",
              gross: 76,
              diff: "8.9",
              esrAdjustment: 0,
              pccAdjustment: 0,
              status: "COUNTED" as const,
            },
            {
              id: "whs-round-4",
              day: "11",
              month: "JUL",
              courseName: "Olympic Club (Lake)",
              gross: 81,
              diff: "12.1",
              esrAdjustment: 0,
              pccAdjustment: 0,
              status: "EXCLUDED" as const,
            },
            {
              id: "whs-round-5",
              day: "02",
              month: "JUL",
              courseName: "Pasatiempo Golf Club",
              gross: 75,
              diff: "8.4",
              esrAdjustment: 0,
              pccAdjustment: 0,
              status: "COUNTED" as const,
            },
            {
              id: "whs-round-6",
              day: "21",
              month: "JUN",
              courseName: "TPC Harding Park",
              gross: 79,
              diff: "10.6",
              esrAdjustment: 0,
              pccAdjustment: 0,
              status: "COUNTED" as const,
            },
          ];

          const realDbRoundsCount = Math.max(
            handicapProfile?.roundsCount ?? 0,
            Array.isArray(handicapProfile?.recentRounds) ? handicapProfile.recentRounds.length : 0,
          );
          const isEmptyStateActive = hcpTrackerStateMode === "empty" && realDbRoundsCount < 20;

          const rawHcp = handicapProfile?.handicapIndex ?? authenticatedPlayer?.handicap;
          const displayHcpIndex = currentIsPro
            ? "0.0"
            : isEmptyStateActive
              ? (rawHcp !== undefined && rawHcp !== null && Number(rawHcp) > 0 ? Number(rawHcp).toFixed(1) : "36.0")
              : (realDbRoundsCount >= 20 && rawHcp !== undefined && rawHcp !== null ? Number(rawHcp).toFixed(1) : "11.8");

          const activeRoundsList =
            handicapProfile && Array.isArray(handicapProfile.recentRounds) && handicapProfile.recentRounds.length >= 20
              ? handicapProfile.recentRounds.map((r: any) => ({
                id: r.id || `${r.date}_${r.courseName}`,
                day: r.day || "01",
                month: r.month || "JAN",
                courseName: r.courseName || "Golf Course",
                gross: r.grossScore,
                diff: Number(r.scoreDifferential ?? 0).toFixed(1),
                esrAdjustment: r.esrAdjustment || 0,
                pccAdjustment: r.pccAdjustment || 0,
                status: (r.status === "COUNTED" || r.isCounting ? "COUNTED" : "EXCLUDED") as "COUNTED" | "EXCLUDED",
              }))
              : dummyWHSList;

          const totalRoundsCount = realDbRoundsCount >= 20 ? realDbRoundsCount : 20;
          const visibleRounds = showAllHcpRounds ? activeRoundsList : activeRoundsList.slice(0, 3);

          const bestRoundDisplay =
            realDbRoundsCount >= 20 && handicapProfile?.bestRoundGross !== null && handicapProfile?.bestRoundGross !== undefined
              ? String(handicapProfile.bestRoundGross)
              : "71";

          const averageGrossDisplay =
            realDbRoundsCount >= 20 && handicapProfile?.averageGross !== null && handicapProfile?.averageGross !== undefined
              ? Number(handicapProfile.averageGross).toFixed(1)
              : "79.4";

          const lowIndexDisplay =
            realDbRoundsCount >= 20 && handicapProfile?.lowHandicapIndex !== null && handicapProfile?.lowHandicapIndex !== undefined
              ? Number(handicapProfile.lowHandicapIndex).toFixed(1)
              : "11.2";

          const trendDir = realDbRoundsCount >= 20 ? (handicapProfile?.trendDirection || "DOWN") : "DOWN";
          const trendDeltaVal = realDbRoundsCount >= 20 && handicapProfile?.trendDelta !== undefined ? handicapProfile.trendDelta : -0.4;
          const updatedAgoLabel =
            realDbRoundsCount >= 20 && handicapProfile?.updatedAgoText
              ? `${handicapProfile.updatedAgoText} · Official calculation`
              : "Updated 2 days ago · Official calculation";

          // Build SVG chart path (uses real DB trend if >= 20 rounds, otherwise UX Pilot smooth curve)
          let chartLinePoints =
            hcpTrendPeriod === "3M"
              ? "M 4 34 C 48 36, 75 56, 115 58 C 155 60, 185 88, 225 94 C 255 98, 275 108, 294 112"
              : hcpTrendPeriod === "6M"
                ? "M 4 24 C 52 28, 82 48, 122 54 C 160 60, 192 84, 230 92 C 260 98, 278 106, 294 112"
                : "M 4 18 C 54 24, 88 44, 128 52 C 166 60, 198 82, 234 92 C 262 99, 280 107, 294 112";
          let chartAreaPath = `${chartLinePoints} L 294 132 L 4 132 Z`;
          let terminalDotX = 294;
          let terminalDotY = 112;
          let startAxisLabel =
            hcpTrendPeriod === "3M" ? "MAY 12 — 13.2" : hcpTrendPeriod === "6M" ? "FEB 14 — 13.8" : "AUG '24 — 14.4";
          let endAxisLabel = `AUG 04 — ${displayHcpIndex}`;

          const rawTrendSeries = handicapProfile?.indexTrend || [];
          if (realDbRoundsCount >= 20 && rawTrendSeries.length >= 2) {
            const values = rawTrendSeries.map((p: any) => p.index);
            const minVal = Math.min(...values);
            const maxVal = Math.max(...values);
            const range = Math.max(0.5, maxVal - minVal);
            const coords = rawTrendSeries.map((pt: any, i: any) => {
              const x = Math.round(4 + (i / (rawTrendSeries.length - 1)) * 290);
              const normalized = (pt.index - minVal) / range;
              const y = Math.round(112 - normalized * 84);
              return { x, y };
            });
            chartLinePoints = coords
              .map((c: any, idx: any) => `${idx === 0 ? "M" : "L"} ${c.x} ${c.y}`)
              .join(" ");
            chartAreaPath = `${chartLinePoints} L 294 132 L 4 132 Z`;
            terminalDotX = coords[coords.length - 1].x;
            terminalDotY = coords[coords.length - 1].y;
            startAxisLabel = rawTrendSeries[0].label || rawTrendSeries[0].date;
            endAxisLabel = rawTrendSeries[rawTrendSeries.length - 1].label || rawTrendSeries[rawTrendSeries.length - 1].date;
          }

          const roundsSubLabel =
            hcpTrendPeriod === "3M"
              ? "20 rounds in window"
              : hcpTrendPeriod === "6M"
                ? "32 rounds in window"
                : "54 rounds in window";

          // Empty state progress metrics (< 20 rounds) wired to real DB rounds played
          const emptyRoundsPlayed = Math.min(19, realDbRoundsCount);
          const progressFraction = emptyRoundsPlayed / 20;
          const ringRadius = 52;
          const ringCircumference = 2 * Math.PI * ringRadius;
          const ringStrokeDashoffset = ringCircumference * (1 - progressFraction);
          const bestCalculatedDisplay = (() => {
            if (emptyRoundsPlayed === 0) return "-";
            if (Array.isArray(handicapProfile?.recentRounds) && handicapProfile.recentRounds.length > 0) {
              const diffs = handicapProfile.recentRounds
                .map((r: any) => Number(r.scoreDifferential))
                .filter((d: any) => !isNaN(d));
              if (diffs.length > 0) return Math.min(...diffs).toFixed(1);
            }
            if (handicapProfile?.lowHandicapIndex !== null && handicapProfile?.lowHandicapIndex !== undefined) {
              return Number(handicapProfile.lowHandicapIndex).toFixed(1);
            }
            if (handicapProfile?.handicapIndex !== null && handicapProfile?.handicapIndex !== undefined && Number(handicapProfile.handicapIndex) > 0) {
              return Number(handicapProfile.handicapIndex).toFixed(1);
            }
            return displayHcpIndex;
          })();
          const hcpAccuracyDisplay =
            emptyRoundsPlayed >= 15 ? "High" : emptyRoundsPlayed >= 5 ? "Medium" : "Low";

          if (isEmptyStateActive) {
            return (
              <div className="flex-1 h-full flex flex-col bg-[#f5f1e6] relative overflow-hidden select-none font-sans text-[#0f3d2e]">
                {/* Sticky Top Navigation Header (App Default Crisp White Header, No Filter or Info Buttons) */}
                <header className="w-full bg-white border-b border-slate-100 px-6 pt-4 pb-3 flex items-center justify-between relative z-20 shrink-0">
                  <button
                    type="button"
                    onClick={() => switchScreen("hub")}
                    className="h-10 w-10 rounded-full bg-white border border-slate-200 shadow-2xs hover:bg-slate-50 active:scale-95 flex items-center justify-center text-[#0f3d2e] transition-all cursor-pointer shrink-0"
                    title="Back to Home"
                  >
                    <ChevronLeft className="h-5 w-5 text-[#0f3d2e] stroke-[2.2]" />
                  </button>

                  <h1 className="text-[14.5px] font-bold uppercase tracking-[0.08em] text-[#0f3d2e]">
                    OPENCLUB HANDICAP
                  </h1>

                  <div className="w-10 h-10 shrink-0" />
                </header>

                {/* Scrollable Body on Default #F4F6F3 Background */}
                <div className="flex-1 overflow-y-auto scrollbar-none relative z-10">
                  <div className={`w-full ${isTablet ? "max-w-xl" : "max-w-sm"} mx-auto px-4 pt-4 pb-8 space-y-4 flex flex-col`}>
                    {/* 1. Deep Green Handicap Hero Card (Matches 3rd Attached Card Background) */}
                    <div className="relative overflow-hidden rounded-[28px] bg-gradient-to-br from-[#073824] via-[#052417] to-[#02180F] border border-[#0D3826] p-6 text-white shadow-[0_14px_32px_rgba(5,36,23,0.2)]">
                      {/* Subtle Ambient Mint Glow */}
                      <div className="absolute -right-10 -top-10 w-36 h-36 rounded-full bg-[#00C853]/15 blur-2xl pointer-events-none" />
                      <div className="absolute -left-10 -bottom-10 w-32 h-32 rounded-full bg-[#00C853]/10 blur-2xl pointer-events-none" />

                      {/* Micro Dot Pattern Texture */}
                      <div
                        className="absolute inset-0 opacity-[0.07] pointer-events-none"
                        style={{
                          backgroundImage: "radial-gradient(#10B981 0.75px, transparent 0.75px)",
                          backgroundSize: "16px 16px",
                        }}
                      />

                      {/* Topographic Contour Pattern */}
                      <svg
                        className="absolute inset-0 w-full h-full pointer-events-none opacity-20"
                        viewBox="0 0 360 180"
                        fill="none"
                        preserveAspectRatio="none"
                      >
                        <defs>
                          <linearGradient id="hcpHeroCardGradientEmpty" x1="0%" y1="0%" x2="100%" y2="100%">
                            <stop offset="0%" stopColor="#10B981" stopOpacity="0.35" />
                            <stop offset="50%" stopColor="#00C853" stopOpacity="0.2" />
                            <stop offset="100%" stopColor="#009A60" stopOpacity="0.1" />
                          </linearGradient>
                        </defs>
                        <path
                          d="M-20 120 Q 80 40, 180 110 T 380 70"
                          stroke="url(#hcpHeroCardGradientEmpty)"
                          strokeWidth="1.3"
                          fill="none"
                        />
                        <path
                          d="M-10 150 Q 100 80, 220 140 T 400 110"
                          stroke="url(#hcpHeroCardGradientEmpty)"
                          strokeWidth="1.0"
                          fill="none"
                        />
                        <path
                          d="M-30 80 Q 90 140, 240 50 T 390 100"
                          stroke="url(#hcpHeroCardGradientEmpty)"
                          strokeWidth="1.1"
                          fill="none"
                        />
                        <circle
                          cx="300"
                          cy="60"
                          r="45"
                          stroke="#10B981"
                          strokeWidth="1"
                          strokeOpacity="0.25"
                        />
                        <circle
                          cx="300"
                          cy="60"
                          r="75"
                          stroke="#10B981"
                          strokeWidth="0.8"
                          strokeOpacity="0.15"
                        />
                      </svg>

                      {/* Top Row: CURRENT HCP INDEX */}
                      <div className="relative z-10 flex items-center justify-between gap-3 mb-5">
                        <span className="text-[10.5px] font-bold uppercase tracking-[0.12em] text-[#00C853] leading-tight block">
                          CURRENT HCP<br />INDEX
                        </span>
                      </div>

                      {/* Middle Value Row + Share Action */}
                      <div className="relative z-10 flex items-center justify-between gap-3 mb-3.5">
                        <div className="flex items-baseline gap-2.5">
                          <span className="text-[52px] leading-none font-bold tracking-tight text-white">
                            {displayHcpIndex}
                          </span>
                          <span className="text-[14px] font-semibold text-white/60">
                            Index
                          </span>
                        </div>
                        <button
                          type="button"
                          onClick={async () => {
                            const shareData = {
                              title: "OpenClub Handicap",
                              text: `Check out my OpenClub Handicap Index: ${displayHcpIndex}`,
                            };
                            if (typeof navigator !== "undefined" && navigator.share) {
                              try {
                                await navigator.share(shareData);
                                showToast("Handicap shared successfully!", "success", "HANDICAP SHARED");
                                return;
                              } catch (err) {
                                if ((err as Error)?.name === "AbortError") return;
                              }
                            }
                            if (typeof navigator !== "undefined" && navigator.clipboard) {
                              await navigator.clipboard.writeText(`OpenClub Handicap Index: ${displayHcpIndex}`);
                              showToast("Handicap copied to clipboard!", "success", "COPIED TO CLIPBOARD");
                            } else {
                              showToast(`Shared ${displayHcpIndex} OpenClub Handicap Index!`, "success", "HANDICAP SHARED");
                            }
                          }}
                          className="w-9 h-9 rounded-full bg-white/12 hover:bg-white/20 active:scale-95 flex items-center justify-center text-white/90 transition-all cursor-pointer shrink-0"
                          title="Share Handicap"
                        >
                          <Share2 className="w-4 h-4 stroke-[2.2]" />
                        </button>
                      </div>

                      {/* Bottom Subtitle */}
                      <p className="relative z-10 text-[12px] font-medium text-white/60 leading-relaxed">
                        OpenClub Handicap
                      </p>
                    </div>

                    {/* 2. Deep Green Handicap Progress Card (Matches Current HCP Index Gradient) */}
                    <div className="rounded-2xl bg-gradient-to-br from-[#073824] via-[#052417] to-[#02180F] border border-[#0D3826] p-5 shadow-2xs text-white">
                      <h2 className="text-[15.5px] font-bold text-white leading-snug">
                        Handicap Progress
                      </h2>
                      <p className="text-[12.5px] font-normal text-[#8FAEA2] mt-1 leading-relaxed">
                        Add 20 rounds to your history to get the most accurate handicap.
                      </p>

                      {/* Centered Circular Progress Ring (Wired to emptyRoundsPlayed / 20) */}
                      <div className="relative w-32 h-32 mx-auto my-7 flex items-center justify-center">
                        <svg className="w-full h-full -rotate-90" viewBox="0 0 120 120">
                          <circle
                            cx="60"
                            cy="60"
                            r={ringRadius}
                            fill="none"
                            stroke="rgba(255,255,255,0.16)"
                            strokeWidth="9"
                          />
                          {emptyRoundsPlayed > 0 && (
                            <circle
                              cx="60"
                              cy="60"
                              r={ringRadius}
                              fill="none"
                              stroke="#00C853"
                              strokeWidth="9"
                              strokeLinecap="round"
                              strokeDasharray={ringCircumference}
                              strokeDashoffset={ringStrokeDashoffset}
                            />
                          )}
                        </svg>
                        <div className="absolute inset-0 flex items-center justify-center">
                          <span className="text-[21px] font-bold text-white">
                            {emptyRoundsPlayed}
                          </span>
                          <span className="text-[21px] font-normal text-white/80">
                            /20
                          </span>
                        </div>
                      </div>

                      {/* Bottom Two-Column Row: Best calculated & HCP accuracy */}
                      <div className="grid grid-cols-2 gap-4 pt-1 text-center">
                        <div>
                          <span className="text-[17px] font-bold text-white block leading-none">
                            {bestCalculatedDisplay}
                          </span>
                          <span className="text-[12px] font-normal text-[#8FAEA2] mt-1.5 block">
                            Best calculated
                          </span>
                        </div>
                        <div>
                          <span className="text-[17px] font-bold text-white block leading-none">
                            {hcpAccuracyDisplay}
                          </span>
                          <span className="text-[12px] font-normal text-[#8FAEA2] mt-1.5 block">
                            HCP accuracy
                          </span>
                        </div>
                      </div>
                    </div>

                    {/* 3. Soft Mint Notice Card (Matches 4th Attached Official Index Card Design) */}
                    <div className="rounded-2xl bg-[#E8F8EE] border border-[#1f6b4f]/20 p-4 flex items-start gap-3.5">
                      <div className="w-11 h-11 rounded-2xl bg-white border border-[#1f6b4f]/15 flex items-center justify-center shrink-0 shadow-2xs">
                        <Flag className="w-5 h-5 text-[#1f6b4f] fill-[#009A60]/20 stroke-[2.2]" />
                      </div>
                      <div className="flex-1 min-w-0">
                        <h4 className="text-[14px] font-bold text-[#0f3d2e] mb-1">
                          Get Started
                        </h4>
                        <p className="text-[12px] font-medium text-[#64748B] leading-relaxed">
                          Play your first rounds with OpenClub to start calculating your official handicap.
                        </p>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            );
          }

          return (
            <div className="flex-1 h-full flex flex-col bg-[#f5f1e6] relative overflow-hidden select-none font-sans">
              {/* Sticky Top Navigation Header (No Filter or Info Buttons) */}
              <header className="w-full bg-white border-b border-slate-100 px-6 pt-4 pb-3 flex items-center justify-between sticky top-0 z-30 shrink-0">
                <button
                  type="button"
                  onClick={() => switchScreen("hub")}
                  className="h-10 w-10 rounded-full bg-white border border-slate-200 shadow-2xs hover:bg-slate-50 active:scale-95 flex items-center justify-center text-[#0f3d2e] transition-all cursor-pointer shrink-0"
                  title="Back to Home"
                >
                  <ChevronLeft className="h-5 w-5 text-[#0f3d2e] stroke-[2.2]" />
                </button>

                <h1 className="text-[17px] font-bold text-[#0f3d2e] tracking-tight">
                  Handicap
                </h1>

                <div className="w-10 h-10 shrink-0" />
              </header>

              {/* Main Scrollable Content (20 Rounds Populated Analytics State) */}
              <div className="flex-1 overflow-y-auto scrollbar-none">
                <div className={`w-full ${isTablet ? "max-w-xl" : "max-w-sm"} mx-auto px-4 py-5 space-y-5 pb-8`}>
                  {/* 1. Current HCP Index Hero Card */}
                  <div className="relative overflow-hidden rounded-[28px] bg-gradient-to-br from-[#073824] via-[#052417] to-[#02180F] border border-[#0D3826] p-6 text-white shadow-[0_14px_32px_rgba(5,36,23,0.2)]">
                    {/* Subtle Ambient Mint Glow */}
                    <div className="absolute -right-10 -top-10 w-36 h-36 rounded-full bg-[#00C853]/15 blur-2xl pointer-events-none" />
                    <div className="absolute -left-10 -bottom-10 w-32 h-32 rounded-full bg-[#00C853]/10 blur-2xl pointer-events-none" />

                    {/* Micro Dot Pattern Texture */}
                    <div
                      className="absolute inset-0 opacity-[0.07] pointer-events-none"
                      style={{
                        backgroundImage: "radial-gradient(#10B981 0.75px, transparent 0.75px)",
                        backgroundSize: "16px 16px",
                      }}
                    />

                    {/* Topographic Contour Pattern */}
                    <svg
                      className="absolute inset-0 w-full h-full pointer-events-none opacity-20"
                      viewBox="0 0 360 180"
                      fill="none"
                      preserveAspectRatio="none"
                    >
                      <defs>
                        <linearGradient id="hcpHeroCardGradientPopulated" x1="0%" y1="0%" x2="100%" y2="100%">
                          <stop offset="0%" stopColor="#10B981" stopOpacity="0.35" />
                          <stop offset="50%" stopColor="#00C853" stopOpacity="0.2" />
                          <stop offset="100%" stopColor="#009A60" stopOpacity="0.1" />
                        </linearGradient>
                      </defs>
                      <path
                        d="M-20 120 Q 80 40, 180 110 T 380 70"
                        stroke="url(#hcpHeroCardGradientPopulated)"
                        strokeWidth="1.3"
                        fill="none"
                      />
                      <path
                        d="M-10 150 Q 100 80, 220 140 T 400 110"
                        stroke="url(#hcpHeroCardGradientPopulated)"
                        strokeWidth="1.0"
                        fill="none"
                      />
                      <path
                        d="M-30 80 Q 90 140, 240 50 T 390 100"
                        stroke="url(#hcpHeroCardGradientPopulated)"
                        strokeWidth="1.1"
                        fill="none"
                      />
                      <circle
                        cx="300"
                        cy="60"
                        r="45"
                        stroke="#10B981"
                        strokeWidth="1"
                        strokeOpacity="0.25"
                      />
                      <circle
                        cx="300"
                        cy="60"
                        r="75"
                        stroke="#10B981"
                        strokeWidth="0.8"
                        strokeOpacity="0.15"
                      />
                    </svg>

                    {/* Top Row: CURRENT HCP INDEX + Status Pill */}
                    <div className="relative z-10 flex items-center justify-between gap-3 mb-5">
                      <span className="text-[10.5px] font-bold uppercase tracking-[0.12em] text-[#00C853] leading-tight block">
                        CURRENT HCP<br />INDEX
                      </span>

                      <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-[#00C853]/15 border border-[#00C853]/25">
                        <svg
                          className="w-3.5 h-3.5 text-[#00C853] shrink-0"
                          viewBox="0 0 24 24"
                          fill="none"
                          stroke="currentColor"
                          strokeWidth="2.4"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                        >
                          {trendDir === "UP" ? (
                            <>
                              <polyline points="23 6 13.5 15.5 8.5 10.5 1 18" />
                              <polyline points="17 6 23 6 23 12" />
                            </>
                          ) : (
                            <>
                              <polyline points="23 18 13.5 8.5 8.5 13.5 1 6" />
                              <polyline points="17 18 23 18 23 12" />
                            </>
                          )}
                        </svg>
                        <span className="text-[9.5px] font-bold uppercase tracking-wider text-[#00C853] leading-tight text-left">
                          {trendDir === "UP" ? (
                            <>TRENDING UP<br />+{Math.abs(trendDeltaVal).toFixed(1)}</>
                          ) : (
                            <>TRENDING<br />DOWN {trendDeltaVal < 0 ? trendDeltaVal.toFixed(1) : "-0.4"}</>
                          )}
                        </span>
                      </div>
                    </div>

                    {/* Middle Value Row + Share Action */}
                    <div className="relative z-10 flex items-center justify-between gap-3 mb-3.5">
                      <div className="flex items-baseline gap-2.5">
                        <span className="text-[52px] leading-none font-bold tracking-tight text-white">
                          {displayHcpIndex}
                        </span>
                        <span className="text-[14px] font-semibold text-white/60">
                          Index
                        </span>
                      </div>
                      <button
                        type="button"
                        onClick={async () => {
                          const shareData = {
                            title: "OpenClub Handicap",
                            text: `Check out my OpenClub Handicap Index: ${displayHcpIndex}`,
                          };
                          if (typeof navigator !== "undefined" && navigator.share) {
                            try {
                              await navigator.share(shareData);
                              showToast("Handicap shared successfully!", "success", "HANDICAP SHARED");
                              return;
                            } catch (err) {
                              if ((err as Error)?.name === "AbortError") return;
                            }
                          }
                          if (typeof navigator !== "undefined" && navigator.clipboard) {
                            await navigator.clipboard.writeText(`OpenClub Handicap Index: ${displayHcpIndex}`);
                            showToast("Handicap copied to clipboard!", "success", "COPIED TO CLIPBOARD");
                          } else {
                            showToast(`Shared ${displayHcpIndex} OpenClub Handicap Index!`, "success", "HANDICAP SHARED");
                          }
                        }}
                        className="w-9 h-9 rounded-full bg-white/12 hover:bg-white/20 active:scale-95 flex items-center justify-center text-white/90 transition-all cursor-pointer shrink-0"
                        title="Share Handicap"
                      >
                        <Share2 className="w-4 h-4 stroke-[2.2]" />
                      </button>
                    </div>

                    {/* Bottom Timestamp Subtitle */}
                    <p className="relative z-10 text-[12px] font-medium text-white/60 leading-relaxed">
                      {updatedAgoLabel}
                    </p>
                  </div>

                  {/* 2. Three Stat Tiles Row (BEST ROUND, AVERAGE, COUNTED) */}
                  <div className="grid grid-cols-3 gap-3">
                    {/* Tile 1: BEST ROUND */}
                    <div className="bg-white rounded-2xl p-3.5 border border-slate-200/80 shadow-2xs flex flex-col justify-between">
                      <span className="text-[10px] font-bold uppercase tracking-wider text-[#64748B] leading-tight mb-2 block">
                        BEST<br />ROUND
                      </span>
                      <div>
                        <span className="text-[22px] font-bold text-[#0f3d2e] tracking-tight leading-none block">
                          {bestRoundDisplay}
                        </span>
                        <span className="text-[11px] font-medium text-[#94A3B8] mt-1.5 block">
                          Gross
                        </span>
                      </div>
                    </div>

                    {/* Tile 2: AVERAGE */}
                    <div className="bg-white rounded-2xl p-3.5 border border-slate-200/80 shadow-2xs flex flex-col justify-between">
                      <span className="text-[10px] font-bold uppercase tracking-wider text-[#64748B] leading-tight mb-2 block">
                        AVERAGE
                      </span>
                      <div>
                        <span className="text-[22px] font-bold text-[#0f3d2e] tracking-tight leading-none block">
                          {averageGrossDisplay}
                        </span>
                        <span className="text-[11px] font-medium text-[#94A3B8] mt-1.5 block">
                          Gross
                        </span>
                      </div>
                    </div>

                    {/* Tile 3: 365D LOW (Anchor) */}
                    <div className="bg-white rounded-2xl p-3.5 border border-slate-200/80 shadow-2xs flex flex-col justify-between">
                      <span className="text-[10px] font-bold uppercase tracking-wider text-[#64748B] leading-tight mb-2 block">
                        365D<br />LOW
                      </span>
                      <div>
                        <span className="text-[22px] font-bold text-[#0f3d2e] tracking-tight leading-none block">
                          {lowIndexDisplay}
                        </span>
                        <span className="text-[11px] font-medium text-[#94A3B8] mt-1.5 block">
                          Anchor
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* 3. Index Trend Chart Card */}
                  <div className="bg-white rounded-2xl p-5 border border-slate-200/80 shadow-2xs">
                    {/* Card Header */}
                    <div className="flex items-start justify-between mb-4">
                      <div>
                        <h2 className="text-[16px] font-bold text-[#0f3d2e] tracking-tight">
                          Index Trend
                        </h2>
                        <p className="text-[12px] font-medium text-[#64748B] mt-0.5">
                          {roundsSubLabel}
                        </p>
                      </div>

                      {/* Segmented Timeframe Toggle: 3M | 6M | 1Y */}
                      <div className="inline-flex items-center bg-[#F4F5F7] p-1 rounded-xl">
                        {(["3M", "6M", "1Y"] as const).map((period) => {
                          const isActive = hcpTrendPeriod === period;
                          return (
                            <button
                              key={period}
                              type="button"
                              onClick={() => setHcpTrendPeriod(period)}
                              className={`px-2.5 py-1 rounded-lg text-[11px] font-bold transition-all cursor-pointer ${isActive
                                ? "bg-white text-[#0f3d2e] shadow-2xs"
                                : "text-[#64748B] hover:text-[#0f3d2e]"
                                }`}
                            >
                              {period}
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    {/* Line Chart SVG */}
                    <div className="relative h-36 w-full my-1">
                      <svg
                        key={`hcpTrendSvg_${hcpTrendPeriod}`}
                        viewBox="0 0 300 136"
                        className="w-full h-full overflow-visible"
                        preserveAspectRatio="none"
                      >
                        <defs>
                          <linearGradient id="hcpTrendAreaFill" x1="0" y1="0" x2="0" y2="1">
                            <stop offset="0%" stopColor="#00C853" stopOpacity="0.2" />
                            <stop offset="100%" stopColor="#00C853" stopOpacity="0.0" />
                          </linearGradient>
                          <clipPath id={`hcpTrendClip_${hcpTrendPeriod}`}>
                            <rect x="0" y="0" width="300" height="136">
                              <animate
                                attributeName="width"
                                from="0"
                                to="300"
                                dur="0.85s"
                                fill="freeze"
                                calcMode="spline"
                                keyTimes="0;1"
                                keySplines="0.16 1 0.3 1"
                              />
                            </rect>
                          </clipPath>
                        </defs>
                        {/* Horizontal Grid Lines */}
                        <line x1="0" y1="20" x2="300" y2="20" stroke="#F1F5F9" strokeWidth="1" />
                        <line x1="0" y1="74" x2="300" y2="74" stroke="#F1F5F9" strokeWidth="1" />
                        <line x1="0" y1="128" x2="300" y2="128" stroke="#F1F5F9" strokeWidth="1" />

                        {/* Shaded Area Under Curve with Animated Left-to-Right Reveal */}
                        <g clipPath={`url(#hcpTrendClip_${hcpTrendPeriod})`}>
                          <path d={chartAreaPath} fill="url(#hcpTrendAreaFill)">
                            <animate
                              attributeName="opacity"
                              from="0"
                              to="1"
                              dur="0.6s"
                              fill="freeze"
                            />
                          </path>

                          {/* Primary Trend Line with Synchronized Stroke Draw */}
                          <path
                            d={chartLinePoints}
                            fill="none"
                            stroke="#00C853"
                            strokeWidth="3"
                            strokeLinecap="round"
                            strokeLinejoin="round"
                            strokeDasharray="600"
                            strokeDashoffset="600"
                          >
                            <animate
                              attributeName="stroke-dashoffset"
                              from="600"
                              to="0"
                              dur="0.85s"
                              fill="freeze"
                              calcMode="spline"
                              keyTimes="0;1"
                              keySplines="0.16 1 0.3 1"
                            />
                          </path>
                        </g>

                        {/* Animated Terminal Point Halo Ring */}
                        <circle
                          key={`terminalHalo_${hcpTrendPeriod}`}
                          cx={terminalDotX}
                          cy={terminalDotY}
                          r="9"
                          fill="#00C853"
                          opacity="0.3"
                        >
                          <animate
                            attributeName="r"
                            values="4.5;10;4.5"
                            dur="2.4s"
                            repeatCount="indefinite"
                          />
                          <animate
                            attributeName="opacity"
                            values="0.35;0.08;0.35"
                            dur="2.4s"
                            repeatCount="indefinite"
                          />
                        </circle>

                        {/* Final Data Point Dot */}
                        <circle
                          key={`terminalDot_${hcpTrendPeriod}`}
                          cx={terminalDotX}
                          cy={terminalDotY}
                          r="4.5"
                          fill="#00C853"
                        >
                          <animate
                            attributeName="r"
                            from="0"
                            to="4.5"
                            dur="0.85s"
                            fill="freeze"
                            calcMode="spline"
                            keyTimes="0;1"
                            keySplines="0.16 1 0.3 1"
                          />
                        </circle>

                        {/* Crisp White Center Pip */}
                        <circle
                          key={`terminalPip_${hcpTrendPeriod}`}
                          cx={terminalDotX}
                          cy={terminalDotY}
                          r="1.8"
                          fill="#ffffff"
                        >
                          <animate
                            attributeName="opacity"
                            from="0"
                            to="1"
                            dur="0.85s"
                            fill="freeze"
                          />
                        </circle>
                      </svg>
                    </div>

                    {/* X-Axis Date Labels */}
                    <div className="flex items-center justify-between mt-3 pt-1 text-[10px] font-bold uppercase tracking-wider text-[#64748B]">
                      <span>{startAxisLabel}</span>
                      <span>{endAxisLabel}</span>
                    </div>
                  </div>

                  {/* 4. Recent Rounds Section */}
                  <div>
                    <div className="flex items-center justify-between mb-3.5">
                      <h2 className="text-[17px] font-bold text-[#0f3d2e] tracking-tight">
                        Recent Rounds
                      </h2>
                      {activeRoundsList.length > 3 && (
                        <button
                          type="button"
                          onClick={() => setShowAllHcpRounds((prev: any) => !prev)}
                          className="text-[11px] font-bold uppercase tracking-wider text-[#00C853] hover:text-[#1f6b4f] transition-colors cursor-pointer"
                        >
                          {showAllHcpRounds ? "SHOW LESS" : "SEE ALL"}
                        </button>
                      )}
                    </div>

                    <div className="space-y-3">
                      {visibleRounds.map((round: any) => {
                        const isCounted = round.status === "COUNTED";
                        return (
                          <div
                            key={round.id}
                            className="flex items-center gap-3.5 bg-white p-3 sm:p-3.5 rounded-2xl border border-slate-200/90 hover:border-[#1f6b4f] shadow-2xs transition-all duration-200 group"
                          >
                            {/* Mint Date Block (Replicates Home Tournament Card UI) */}
                            <div className="w-13 h-13 bg-[#f5f1e6] rounded-xl flex flex-col items-center justify-center text-[#1f6b4f] border border-[#0f3d2e]/15/70 shrink-0">
                              <span className="text-[18px] font-bold leading-none">
                                {round.day}
                              </span>
                              <span className="text-[9.5px] font-bold uppercase tracking-wider mt-0.5">
                                {round.month}
                              </span>
                            </div>

                            {/* Middle Course & Score Info */}
                            <div className="flex-1 min-w-0">
                              <h3 className="font-bold text-[#0f3d2e] text-[15px] leading-tight truncate mb-1 group-hover:text-[#1f6b4f] transition-colors">
                                {round.courseName}
                              </h3>
                              <div className="flex items-center text-[12px] font-medium text-[#64748B]">
                                <span className="truncate">Gross {round.gross}</span>
                                <span className="mx-1.5 text-slate-300 font-normal shrink-0">|</span>
                                <span className="text-[#1f6b4f] font-semibold shrink-0 text-[12px]">
                                  Diff {round.diff}
                                  {round.esrAdjustment < 0 ? ` · ESR ${round.esrAdjustment.toFixed(1)}` : ""}
                                </span>
                              </div>
                            </div>

                            {/* Right Status Pill Badge */}
                            <span
                              className={`px-3 py-1.5 rounded-full text-[10px] font-bold uppercase tracking-wider shrink-0 ${isCounted
                                ? "bg-[#c9f26b] border border-[#0f3d2e]/10 text-[#0f3d2e]"
                                : "bg-rose-50 border border-rose-200/70 text-rose-600"
                                }`}
                            >
                              {round.status}
                            </span>
                          </div>
                        );
                      })}
                    </div>
                  </div>

                  {/* 5. Official Index WHS Notice Card */}
                  <div className="rounded-2xl bg-[#E8F8EE]/85 border border-[#00C853]/20 p-4 flex items-start gap-3.5">
                    <div className="w-11 h-11 rounded-2xl bg-white flex items-center justify-center shrink-0 shadow-2xs">
                      <svg className="w-5 h-5 text-[#00C853]" viewBox="0 0 24 24" fill="currentColor">
                        <path d="M12 2L4 5v6.09c0 5.05 3.41 9.76 8 10.91 4.59-1.15 8-5.86 8-10.91V5l-8-3zm0 17.93V4.17l6 2.25v4.67c0 4.08-2.55 7.89-6 8.84z" />
                      </svg>
                    </div>
                    <div className="flex-1 min-w-0">
                      <h4 className="text-[14px] font-bold text-[#0f3d2e] mb-1">
                        Official index
                      </h4>
                      <p className="text-[12px] font-medium text-[#64748B] leading-relaxed">
                        Your index is calculated using your 8 best score differentials from your last 20 rounds. Rounds marked Excluded do not count.
                      </p>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          );
        })()}
    </>
  );
}
