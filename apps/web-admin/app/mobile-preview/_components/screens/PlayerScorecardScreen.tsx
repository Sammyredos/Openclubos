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
} from "../../_lib/helpers";
import { DART_CODE_MAP } from "../../_lib/dart-snippets";
import { GroupPlayerAvatarItem } from "../GroupPlayerAvatarItem";
import { LuxuryClubCrest } from "../LuxuryClubCrest";
import { SplashScreen } from "../SplashScreen";
import { ScoringScreen } from "../ScoringScreen";



export function PlayerScorecardScreen({ ctx }: { ctx: any }) {
  const {
    targetScreen,
    switchScreen,
    goBack,
    setShowActivePlayersModal,
    selectedPlayerForScorecard,
    scorecardViewSection,
    setScorecardViewSection,
    activeRound,
    activeCompetitorsData
  } = ctx;

  return (
    <>
        {targetScreen === "player-scorecard" && (() => {
          const competitor = selectedPlayerForScorecard || activeCompetitorsData[0];
          if (!competitor) {
            return (
              <div className="p-8 text-center text-slate-400">
                <p className="text-sm font-bold text-slate-700">No Competitor Selected</p>
                <p className="text-xs text-slate-400 mt-1">Select an active player from the leaderboard or carousel.</p>
              </div>
            );
          }
          const holes: Array<{ hole: number; par: number; yards: number; strokes: number | null }> = competitor.holes || [];
          const front9Holes = holes.slice(0, 9);
          const back9Holes = holes.slice(9, 18);

          const displayedHoles =
            scorecardViewSection === "out"
              ? front9Holes
              : scorecardViewSection === "in"
                ? back9Holes
                : holes;

          // Compute Out / In / Total stats
          const calcSubtotal = (slice: typeof holes) => {
            const parTotal = slice.reduce((sum: number, h: { par: number }) => sum + h.par, 0);
            const yardsTotal = slice.reduce((sum: number, h: { yards: number }) => sum + h.yards, 0);
            const played = slice.filter((h: { strokes: number | null }) => h.strokes !== null);
            const grossTotal = played.reduce((sum: number, h: { strokes: number | null }) => sum + (h.strokes || 0), 0);
            const parOfPlayed = played.reduce((sum: number, h: { par: number }) => sum + h.par, 0);
            const diffTotal = played.length > 0 ? grossTotal - parOfPlayed : 0;
            return { parTotal, yardsTotal, grossTotal, diffTotal, playedCount: played.length };
          };

          const outStats = calcSubtotal(front9Holes);
          const inStats = calcSubtotal(back9Holes);
          const totalStats = calcSubtotal(holes);

          const formatDiff = (diff: number, count: number) => {
            if (count === 0) return "-";
            if (diff === 0) return "E";
            return diff > 0 ? `+${diff}` : `${diff}`;
          };

          const getStrokeBadge = (strokes: number | null, par: number) => {
            if (strokes === null) {
              return <span className="text-slate-300 font-medium">-</span>;
            }
            const diff = strokes - par;
            if (diff <= -2) {
              return (
                <span className="inline-flex items-center justify-center w-6 h-6 rounded-full bg-amber-100/80 border-2 border-amber-500 text-amber-700 font-bold text-[11px] shadow-xs">
                  {strokes}
                </span>
              );
            }
            if (diff === -1) {
              return (
                <span className="inline-flex items-center justify-center w-6 h-6 rounded-full bg-emerald-50 border border-[#1f6b4f] text-[#1f6b4f] font-bold text-[11px] shadow-2xs">
                  {strokes}
                </span>
              );
            }
            if (diff === 0) {
              return <span className="text-slate-800 font-bold text-xs">{strokes}</span>;
            }
            if (diff === 1) {
              return (
                <span className="inline-flex items-center justify-center w-6 h-6 rounded-md bg-slate-100 border border-slate-200 text-slate-700 font-bold text-[11px]">
                  {strokes}
                </span>
              );
            }
            return (
              <span className="inline-flex items-center justify-center w-6 h-6 rounded-md bg-rose-50 border border-rose-200 text-rose-600 font-bold text-[11px]">
                {strokes}
              </span>
            );
          };

          return (
            <div className="h-full bg-[#f5f1e6] text-[#0f3d2e] flex flex-col overflow-hidden relative">
              {/* Top Navigation Header (Unified Mobile System: 16px top, 24px gutter, 48px height) */}
              <div className="px-6 pt-4 pb-3 bg-white border-b border-slate-200/80 shrink-0 z-10">
                <div className="w-full flex items-center justify-between">
                  <button
                    type="button"
                    onClick={() => (typeof goBack === "function" ? goBack("hub") : switchScreen("hub"))}
                    className="h-10 w-10 rounded-full flex items-center justify-center bg-white border border-slate-200 text-[#0f3d2e] hover:bg-slate-50 active:scale-95 transition-colors shadow-2xs cursor-pointer shrink-0"
                    title="Back to Tournament Hub"
                  >
                    <ChevronLeft className="h-5 w-5 text-[#0f3d2e] stroke-[2.2]" />
                  </button>

                  <div className="text-center">
                    <h2 className="text-sm font-bold text-[#0f3d2e] leading-tight">Player Scorecard</h2>
                    <p className="text-[10.5px] text-[#64748B] font-medium leading-none mt-0.5">
                      {competitor.tournament}
                    </p>
                  </div>

                  <button
                    type="button"
                    onClick={() => setShowActivePlayersModal(true)}
                    className="h-8 px-2.5 rounded-full bg-[#f5f1e6] text-[#1f6b4f] hover:bg-emerald-100 transition-colors text-[11px] font-bold flex items-center gap-1 cursor-pointer border border-[#0f3d2e]/15"
                    title="Switch Player"
                  >
                    <Users className="h-3 w-3" />
                    <span>All</span>
                  </button>
                </div>
              </div>

              {/* Scrollable Body */}
              <div className="flex-1 overflow-y-auto px-4 py-3.5 space-y-3 scrollbar-hide">
                <div className="w-full space-y-3">
                  {/* 1. On-Course Telemetry Hero Card */}
                  <div className="bg-white rounded-2xl p-4 border border-slate-200/90 shadow-xs relative overflow-hidden group">
                    {/* Fitted Background Pattern: On-Course Telemetry Radar Arcs & Tournament Distance Fairway Grid */}
                    <svg
                      className="absolute inset-0 w-full h-full pointer-events-none opacity-35 transition-opacity duration-300 group-hover:opacity-50"
                      viewBox="0 0 360 140"
                      fill="none"
                      preserveAspectRatio="none"
                    >
                      <defs>
                        <radialGradient id="telemetryRadarGlow" cx="90%" cy="25%" r="60%">
                          <stop offset="0%" stopColor="#009A60" stopOpacity="0.12" />
                          <stop offset="100%" stopColor="#009A60" stopOpacity="0" />
                        </radialGradient>
                        <pattern id="telemetryGrid" width="20" height="20" patternUnits="userSpaceOnUse">
                          <path d="M 20 0 L 0 0 0 20" fill="none" stroke="#009A60" strokeWidth="0.6" strokeOpacity="0.06" />
                        </pattern>
                      </defs>
                      <rect width="100%" height="100%" fill="url(#telemetryGrid)" />
                      <rect width="100%" height="100%" fill="url(#telemetryRadarGlow)" />
                      {/* Telemetry yardage range arcs radiating from To Par Score badge */}
                      <circle cx="310" cy="36" r="38" stroke="#009A60" strokeWidth="0.9" strokeDasharray="3 3" opacity="0.18" fill="none" />
                      <circle cx="310" cy="36" r="68" stroke="#009A60" strokeWidth="0.7" opacity="0.12" fill="none" />
                      <circle cx="310" cy="36" r="102" stroke="#009A60" strokeWidth="0.6" strokeDasharray="4 4" opacity="0.08" fill="none" />
                      {/* Shot track arc */}
                      <path d="M 30 110 Q 150 70, 310 36" stroke="#009A60" strokeWidth="0.8" strokeDasharray="2 3" opacity="0.15" fill="none" />
                    </svg>

                    <div className="relative z-10 flex items-start justify-between gap-3">
                      <div className="flex items-center gap-3 min-w-0">
                        <div className="relative shrink-0">
                          <div className="w-12 h-12 rounded-full bg-gradient-to-b from-slate-200 to-slate-300 text-slate-700 font-bold text-sm flex items-center justify-center border-2 border-white shadow-xs">
                            {competitor.initials}
                          </div>
                          <span className="absolute bottom-0 right-0 w-3 h-3 rounded-full bg-emerald-500 border-2 border-white" />
                        </div>
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5 flex-wrap">
                            <h3 className="text-[15px] font-bold text-[#0f3d2e] truncate">
                              {formatPlayerName(competitor.name, competitor)}
                            </h3>
                            <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-emerald-50 text-[#1f6b4f] border border-[#0f3d2e]/15">
                              HCP {formatHandicap(competitor.hcp, "0.0")}
                            </span>
                          </div>
                          <p className="text-[11px] text-slate-500 truncate mt-0.5">
                            {competitor.club} • {competitor.flight}
                          </p>
                        </div>
                      </div>

                      <div className="text-right shrink-0">
                        <span
                          className={`inline-block px-2.5 py-1 rounded-lg text-xs font-bold tracking-tight border ${competitor.toPar < 0
                            ? "bg-emerald-50 text-[#1f6b4f] border-emerald-200"
                            : competitor.toPar === 0
                              ? "bg-slate-50 text-slate-700 border-slate-200"
                              : "bg-rose-50 text-rose-600 border-rose-200"
                            }`}
                        >
                          {competitor.toPar < 0 ? `${competitor.toPar}` : competitor.toPar === 0 ? "Even" : `+${competitor.toPar}`}
                        </span>
                        <span className="block text-[9.5px] font-bold text-slate-400 uppercase tracking-wider mt-1">
                          TO PAR
                        </span>
                      </div>
                    </div>

                    {/* On-Course Telemetry Metrics 4-Box Grid */}
                    <div className="relative z-10 grid grid-cols-4 gap-2 mt-3.5 pt-3 border-t border-slate-100">
                      <div className="bg-[#F8FAFC] rounded-xl p-2 text-center border border-slate-100">
                        <span className="text-[10px] font-bold text-slate-400 uppercase block">HOLE</span>
                        <span className="text-sm font-bold text-[#0f3d2e] block mt-0.5">#{competitor.currentHole}</span>
                      </div>
                      <div className="bg-[#F8FAFC] rounded-xl p-2 text-center border border-slate-100">
                        <span className="text-[10px] font-bold text-slate-400 uppercase block">THRU</span>
                        <span className="text-sm font-bold text-[#0f3d2e] block mt-0.5">{competitor.thru}</span>
                      </div>
                      <div className="bg-[#F8FAFC] rounded-xl p-2 text-center border border-slate-100">
                        <span className="text-[10px] font-bold text-slate-400 uppercase block">GROSS</span>
                        <span className="text-sm font-bold text-[#0f3d2e] block mt-0.5">{competitor.gross}</span>
                      </div>
                      <div className="bg-[#F8FAFC] rounded-xl p-2 text-center border border-slate-100">
                        <span className="text-[10px] font-bold text-slate-400 uppercase block">NET</span>
                        <span className="text-sm font-bold text-[#1f6b4f] block mt-0.5">{competitor.net}</span>
                      </div>
                    </div>

                    {/* Telemetry Details Pills */}
                    <div className="relative z-10 mt-3 flex flex-wrap gap-1.5 text-[11px] font-medium text-slate-600">
                      <span className="px-2 py-0.5 rounded-md bg-slate-100 text-slate-700">
                        Tee: {competitor.teeTime}
                      </span>
                      <span className="px-2 py-0.5 rounded-md bg-slate-100 text-slate-700">
                        Ball: {competitor.ball}
                      </span>
                      <span className="px-2 py-0.5 rounded-md bg-emerald-50 text-[#1f6b4f] border border-[#0f3d2e]/15">
                        Pace: {competitor.pace}
                      </span>
                      <span className="px-2 py-0.5 rounded-md bg-slate-100 text-slate-700">
                        Marker: {competitor.marker}
                      </span>
                    </div>
                  </div>

                  {/* 2. Official Scorecard Card (Matching Reference Design Pattern) */}
                  <div className="bg-white rounded-2xl sm:rounded-3xl p-4 border border-slate-100 shadow-xs">
                    {/* Header: FINAL SCORECARD • ROUND 1   and   Total: 71 (-1) */}
                    <div className="flex items-center justify-between pb-3.5 border-b border-slate-100">
                      <div>
                        <span className="text-[11px] font-bold uppercase tracking-wider text-[#8CA0BA]">
                          FINAL SCORECARD • {activeRound?.dayText || "ROUND 1"}
                        </span>
                      </div>
                      <div className="flex items-center gap-1.5 text-[14px]">
                        <span className="font-bold text-[#0f3d2e]">Total:</span>
                        <span className="font-bold text-[#0f3d2e]">
                          {totalStats.playedCount > 0 ? totalStats.grossTotal : totalStats.parTotal}
                        </span>
                        <span
                          className={`font-bold text-[13.5px] ${totalStats.diffTotal < 0
                            ? "text-[#1f6b4f]"
                            : totalStats.diffTotal === 0
                              ? "text-slate-500"
                              : "text-[#D97706]"
                            }`}
                        >
                          ({formatDiff(totalStats.diffTotal, totalStats.playedCount)})
                        </span>
                      </div>
                    </div>

                    {/* Filter Tabs Row (All 18 / Out (1-9) / In (10-18)) */}
                    <div className="flex items-center justify-between pt-2.5 pb-1">
                      <div className="flex items-center gap-2 text-[10px] text-[#8CA0BA]">
                        <span className="flex items-center gap-1">
                          <span className="w-2.5 h-2.5 rounded-sm bg-[#f5f1e6] border border-[#86EFAC] inline-block" /> Birdie
                        </span>
                        <span className="flex items-center gap-1">
                          <span className="w-2.5 h-2.5 rounded-sm bg-white border border-slate-200 inline-block" /> Par
                        </span>
                        <span className="flex items-center gap-1">
                          <span className="w-2.5 h-2.5 rounded-sm bg-[#FFFBEB] border border-[#FDE68A] inline-block" /> Bogey
                        </span>
                      </div>
                      <div className="flex items-center bg-[#F1F5F9] p-0.5 rounded-lg">
                        <button
                          type="button"
                          onClick={() => setScorecardViewSection("all")}
                          className={`px-2 py-0.5 rounded-md text-[10.5px] font-bold transition-all cursor-pointer ${scorecardViewSection === "all"
                            ? "bg-white text-[#0f3d2e] shadow-xs"
                            : "text-slate-500 hover:text-[#0f3d2e]"
                            }`}
                        >
                          All 18
                        </button>
                        <button
                          type="button"
                          onClick={() => setScorecardViewSection("out")}
                          className={`px-2 py-0.5 rounded-md text-[10.5px] font-bold transition-all cursor-pointer ${scorecardViewSection === "out"
                            ? "bg-white text-[#0f3d2e] shadow-xs"
                            : "text-slate-500 hover:text-[#0f3d2e]"
                            }`}
                        >
                          Out
                        </button>
                        <button
                          type="button"
                          onClick={() => setScorecardViewSection("in")}
                          className={`px-2 py-0.5 rounded-md text-[10.5px] font-bold transition-all cursor-pointer ${scorecardViewSection === "in"
                            ? "bg-white text-[#0f3d2e] shadow-xs"
                            : "text-slate-500 hover:text-[#0f3d2e]"
                            }`}
                        >
                          In
                        </button>
                      </div>
                    </div>

                    {/* Front 9 (OUT: 1-9) */}
                    {(scorecardViewSection === "all" || scorecardViewSection === "out") && (
                      <div className="pt-2">
                        <div className="space-y-1.5">
                          {/* Hole Numbers (H) */}
                          <div className="flex items-center">
                            <span className="w-4 shrink-0 text-left text-[11px] font-bold text-[#8CA0BA]">H</span>
                            <div className="flex-1 grid grid-cols-9 gap-1 text-center">
                              {front9Holes.map((h) => (
                                <span key={`h-${h.hole}`} className="text-[11px] font-semibold text-[#8CA0BA]">
                                  {h.hole}
                                </span>
                              ))}
                            </div>
                          </div>

                          {/* Pars (P) */}
                          <div className="flex items-center">
                            <span className="w-4 shrink-0 text-left text-[11px] font-bold text-[#8CA0BA]">P</span>
                            <div className="flex-1 grid grid-cols-9 gap-1 text-center">
                              {front9Holes.map((h) => (
                                <span key={`p-${h.hole}`} className="text-[11px] font-semibold text-[#64748B]">
                                  {h.par}
                                </span>
                              ))}
                            </div>
                          </div>

                          {/* Scores (S) */}
                          <div className="flex items-center pt-0.5">
                            <span className="w-4 shrink-0 text-left text-[13px] font-bold text-[#0f3d2e]">S</span>
                            <div className="flex-1 grid grid-cols-9 gap-1 text-center">
                              {front9Holes.map((h) => {
                                const strokes = h.strokes;
                                const par = h.par;
                                const isPlayed = strokes !== null;
                                const diff = isPlayed ? strokes - par : null;
                                let badgeStyle = "bg-white border-slate-200/90 text-[#0f3d2e]";
                                if (isPlayed) {
                                  if (diff! < 0) {
                                    badgeStyle = "bg-[#f5f1e6] border-[#86EFAC] text-[#1f6b4f]";
                                  } else if (diff! > 0) {
                                    badgeStyle = "bg-[#FFFBEB] border-[#FDE68A] text-[#D97706]";
                                  } else {
                                    badgeStyle = "bg-white border-slate-200/90 text-[#0f3d2e]";
                                  }
                                } else {
                                  badgeStyle = "bg-slate-50/40 border-slate-200/60 border-dashed text-slate-300";
                                }

                                return (
                                  <div
                                    key={`s-${h.hole}`}
                                    className={`h-9 flex items-center justify-center rounded-xl border text-[13px] font-bold transition-all shadow-2xs ${badgeStyle}`}
                                  >
                                    {strokes !== null ? strokes : "-"}
                                  </div>
                                );
                              })}
                            </div>
                          </div>
                        </div>

                        {/* Subtotal OUT */}
                        <div className="text-right pt-2 pb-0.5">
                          <span className="text-[11px] font-bold text-[#8CA0BA] tracking-wider">
                            OUT: {outStats.playedCount > 0 ? outStats.grossTotal : outStats.parTotal}
                          </span>
                        </div>
                      </div>
                    )}

                    {/* Back 9 (IN: 10-18) */}
                    {(scorecardViewSection === "all" || scorecardViewSection === "in") && (
                      <div className={scorecardViewSection === "all" ? "pt-3.5 mt-2 border-t border-slate-100/80" : "pt-2"}>
                        <div className="space-y-1.5">
                          {/* Hole Numbers (H) */}
                          <div className="flex items-center">
                            <span className="w-4 shrink-0 text-left text-[11px] font-bold text-[#8CA0BA]">H</span>
                            <div className="flex-1 grid grid-cols-9 gap-1 text-center">
                              {back9Holes.map((h) => (
                                <span key={`h-${h.hole}`} className="text-[11px] font-semibold text-[#8CA0BA]">
                                  {h.hole}
                                </span>
                              ))}
                            </div>
                          </div>

                          {/* Pars (P) */}
                          <div className="flex items-center">
                            <span className="w-4 shrink-0 text-left text-[11px] font-bold text-[#8CA0BA]">P</span>
                            <div className="flex-1 grid grid-cols-9 gap-1 text-center">
                              {back9Holes.map((h) => (
                                <span key={`p-${h.hole}`} className="text-[11px] font-semibold text-[#64748B]">
                                  {h.par}
                                </span>
                              ))}
                            </div>
                          </div>

                          {/* Scores (S) */}
                          <div className="flex items-center pt-0.5">
                            <span className="w-4 shrink-0 text-left text-[13px] font-bold text-[#0f3d2e]">S</span>
                            <div className="flex-1 grid grid-cols-9 gap-1 text-center">
                              {back9Holes.map((h) => {
                                const strokes = h.strokes;
                                const par = h.par;
                                const isPlayed = strokes !== null;
                                const diff = isPlayed ? strokes - par : null;
                                let badgeStyle = "bg-white border-slate-200/90 text-[#0f3d2e]";
                                if (isPlayed) {
                                  if (diff! < 0) {
                                    badgeStyle = "bg-[#f5f1e6] border-[#86EFAC] text-[#1f6b4f]";
                                  } else if (diff! > 0) {
                                    badgeStyle = "bg-[#FFFBEB] border-[#FDE68A] text-[#D97706]";
                                  } else {
                                    badgeStyle = "bg-white border-slate-200/90 text-[#0f3d2e]";
                                  }
                                } else {
                                  badgeStyle = "bg-slate-50/40 border-slate-200/60 border-dashed text-slate-300";
                                }

                                return (
                                  <div
                                    key={`s-${h.hole}`}
                                    className={`h-9 flex items-center justify-center rounded-xl border text-[13px] font-bold transition-all shadow-2xs ${badgeStyle}`}
                                  >
                                    {strokes !== null ? strokes : "-"}
                                  </div>
                                );
                              })}
                            </div>
                          </div>
                        </div>

                        {/* Subtotal IN */}
                        <div className="text-right pt-2 pb-0.5">
                          <span className="text-[11px] font-bold text-[#8CA0BA] tracking-wider">
                            IN: {inStats.playedCount > 0 ? inStats.grossTotal : inStats.parTotal}
                          </span>
                        </div>
                      </div>
                    )}
                  </div>

                  {/* 3. Attestation & Marker Verification Card */}
                  <div className="p-3 rounded-2xl bg-white border border-slate-200/90 shadow-xs flex items-start gap-2.5">
                    <div className="w-8 h-8 rounded-full bg-[#c9f26b] border border-[#0f3d2e]/15 flex items-center justify-center shrink-0 mt-0.5 text-[#0f3d2e]">
                      <ShieldCheck className="w-4 h-4" />
                    </div>
                    <div className="flex-1 min-w-0">
                      <span className="text-xs font-bold text-[#0f3d2e] block">
                        USGA Rule 3.3b Peer Attestation
                      </span>
                      <p className="text-[11px] text-slate-500 mt-0.5 leading-relaxed">
                        Scores actively recorded and certified by marker{" "}
                        <strong className="text-slate-800 font-bold">{competitor.marker}</strong> for {competitor.round}.
                      </p>
                    </div>
                  </div>

                  {/* Action Button: Return to Hub */}
                  <button
                    type="button"
                    onClick={() => (typeof goBack === "function" ? goBack("hub") : switchScreen("hub"))}
                    className="w-full h-12 rounded-xl bg-[#0f3d2e] hover:bg-[#1f6b4f] active:scale-[0.98] text-white text-xs font-bold transition-all shadow-md shadow-emerald-900/20 flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <ChevronLeft className="w-4 h-4" />
                    <span>Return to Tournament Hub</span>
                  </button>
                </div>
              </div>
            </div>
          );
        })()}
    </>
  );
}
