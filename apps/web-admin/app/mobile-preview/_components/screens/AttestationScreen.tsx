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



export function AttestationScreen({ ctx }: { ctx: any }) {
  const {
    activeTournament,
    targetScreen,
    switchScreen,
    goBack,
    setShowAttestModal,
    attestationConfirmed,
    registeredPlayers,
    isLoadingLeaderboard
  } = ctx;

  return (
    <>
        {targetScreen === "attestation" && (
          <div className="flex-1 flex flex-col pb-6 bg-[radial-gradient(ellipse_at_top,_var(--tw-gradient-stops))] from-[#0D1D18] via-[#090F16] to-[#06090E]">
            {/* Header */}
            <div className="px-5 pt-1 pb-3 flex items-center justify-between border-b border-emerald-950/40">
              <button
                onClick={() => (typeof goBack === "function" ? goBack("scoring") : switchScreen("scoring"))}
                className="h-8 w-8 rounded-full bg-slate-900/60 border border-white/20 flex items-center justify-center text-slate-300 hover:text-white hover:border-white/35 transition-colors"
              >
                <ArrowLeft className="h-4 w-4" />
              </button>
              <h2 className="text-xs font-bold tracking-widest text-white uppercase">
                Official Attestation
              </h2>
              <div className="w-8" />
            </div>

            <div className="px-4 pt-3 flex-1 flex flex-col justify-between">
              <div>
                {/* USGA Rule Notice */}
                <div className="rounded-xl p-3 bg-amber-500/10 border border-amber-500/25 mb-3 flex items-start gap-2.5 relative overflow-hidden group">
                  {/* Fitted Background Pattern: Official USGA Certificate Security Guilloche & Seal Wave Lines */}
                  <svg
                    className="absolute inset-0 w-full h-full pointer-events-none opacity-25 transition-opacity duration-300 group-hover:opacity-40"
                    viewBox="0 0 340 56"
                    fill="none"
                    preserveAspectRatio="none"
                  >
                    <defs>
                      <radialGradient id="usgaRuleGlow" cx="15%" cy="50%" r="50%">
                        <stop offset="0%" stopColor="#F59E0B" stopOpacity="0.22" />
                        <stop offset="100%" stopColor="#F59E0B" stopOpacity="0" />
                      </radialGradient>
                    </defs>
                    <rect width="100%" height="100%" fill="url(#usgaRuleGlow)" />
                    {/* Official certificate security guilloche waves */}
                    <path d="M-10 20 Q 75 40, 160 18 T 330 25 T 400 15" stroke="#F59E0B" strokeWidth="0.9" fill="none" opacity="0.3" />
                    <path d="M-10 32 Q 80 12, 165 35 T 335 28 T 400 38" stroke="#F59E0B" strokeWidth="0.8" strokeDasharray="3 3" fill="none" opacity="0.22" />
                    <circle cx="28" cy="24" r="16" stroke="#F59E0B" strokeWidth="0.8" opacity="0.2" fill="none" />
                  </svg>

                  <ShieldCheck className="h-4 w-4 text-amber-400 shrink-0 mt-0.5 relative z-10" />
                  <p className="text-[10px] text-amber-200/90 leading-relaxed relative z-10">
                    USGA Rule 3.3b: The marker must certify the hole
                    scores. Once attested, scores are committed to the
                    tournament championship ledger.
                  </p>
                </div>

                <span className="text-[11px] font-semibold text-slate-300 uppercase tracking-wider block mb-2 px-1">
                  Pairing Roster • {activeTournament?.organizerClub || "Championship Event"}
                </span>

                {registeredPlayers.length === 0 ? (
                  <div className="rounded-2xl bg-[#0E1521]/90 border border-slate-800/90 p-6 text-center text-slate-400 text-xs shadow-lg mb-3">
                    {isLoadingLeaderboard ? (
                      <div className="space-y-2.5 animate-pulse text-left" aria-label="Loading pairing roster">
                        {[0, 1].map((idx) => (
                          <div
                            key={idx}
                            className="rounded-xl bg-slate-800/60 border border-slate-700/60 p-3 flex items-center justify-between gap-3"
                          >
                            <div className="flex items-center gap-3 min-w-0 flex-1">
                              <div className="w-9 h-9 rounded-full bg-slate-700/80 shrink-0" />
                              <div className="space-y-1.5 flex-1">
                                <div className="h-3 w-32 rounded-md bg-slate-700/90" />
                                <div className="h-2.5 w-20 rounded-md bg-slate-700/60" />
                              </div>
                            </div>
                            <div className="h-6 w-16 rounded-full bg-slate-700/70 shrink-0" />
                          </div>
                        ))}
                      </div>
                    ) : (
                      <div className="space-y-1">
                        <Users className="h-6 w-6 text-slate-500 mx-auto mb-1" />
                        <p className="text-slate-300 font-medium text-xs">No Players in Roster</p>
                        <p className="text-[10px] text-slate-500">
                          No registered players found in database for this event yet.
                        </p>
                      </div>
                    )}
                  </div>
                ) : (
                  registeredPlayers.slice(0, 2).map((player: any, idx: any) => {
                    const isFirst = idx === 0;
                    const isAttested = isFirst || attestationConfirmed;
                    return (
                      <div
                        key={player.id}
                        className={`rounded-2xl bg-[#0E1521]/90 border ${isAttested ? "border-emerald-500/40" : "border-slate-800/90"
                          } p-3.5 mb-2.5 shadow-lg relative overflow-hidden group`}
                      >
                        {/* Fitted Background Pattern: Digital Scorecard Certification Ledger Guilloche */}
                        <svg
                          className="absolute inset-0 w-full h-full pointer-events-none opacity-20 transition-opacity duration-300 group-hover:opacity-35"
                          viewBox="0 0 340 80"
                          fill="none"
                          preserveAspectRatio="none"
                        >
                          <defs>
                            <radialGradient id={`attestLedgerGlow-${player.id}`} cx="85%" cy="30%" r="55%">
                              <stop offset="0%" stopColor={isAttested ? "#10B981" : "#F59E0B"} stopOpacity="0.25" />
                              <stop offset="100%" stopColor={isAttested ? "#10B981" : "#F59E0B"} stopOpacity="0" />
                            </radialGradient>
                          </defs>
                          <rect width="100%" height="100%" fill={`url(#attestLedgerGlow-${player.id})`} />
                          {/* Certification ledger tracks */}
                          <line x1="0" y1="26" x2="340" y2="26" stroke={isAttested ? "#10B981" : "#F59E0B"} strokeWidth="0.6" strokeDasharray="3 3" opacity="0.3" />
                          <line x1="0" y1="54" x2="340" y2="54" stroke={isAttested ? "#10B981" : "#F59E0B"} strokeWidth="0.5" opacity="0.2" />
                          <circle cx="295" cy="26" r="22" stroke={isAttested ? "#10B981" : "#F59E0B"} strokeWidth="0.8" strokeDasharray="2 3" opacity="0.25" fill="none" />
                        </svg>

                        <div className="relative z-10 flex items-center justify-between mb-2">
                          <div className="flex items-center gap-2.5">
                            <div
                              className={`w-8 h-8 rounded-xl ${isAttested
                                ? "bg-emerald-500/20 text-emerald-400 border-emerald-500/30"
                                : "bg-amber-500/20 text-amber-400 border-amber-500/30"
                                } font-bold flex items-center justify-center text-xs border`}
                            >
                              {player.initials}
                            </div>
                            <div>
                              <h3 className="text-xs font-bold text-white">
                                {formatPlayerName(player.name, player)}
                              </h3>
                              <span className="text-[10px] text-slate-400">
                                Handicap: {player.handicap} • Seed #{player.seed}
                              </span>
                            </div>
                          </div>
                          <div className="text-right">
                            <span
                              className={`text-base font-bold ${player.gross.includes("-")
                                ? "text-emerald-400"
                                : "text-amber-400"
                                } font-mono block`}
                            >
                              {player.gross}
                            </span>
                            <span
                              className={`text-[9px] px-2 py-0.5 rounded-full font-semibold ${isAttested
                                ? "bg-emerald-500/20 text-emerald-300 border border-emerald-500/30"
                                : "bg-amber-500/20 text-amber-300 border border-amber-500/30 animate-pulse"
                                }`}
                            >
                              {isAttested ? "ATTESTED" : "PENDING"}
                            </span>
                          </div>
                        </div>
                        <div className="relative z-10 pt-2 border-t border-slate-800/80 flex items-center justify-between text-[10px] text-slate-400 font-mono">
                          <span>Front 9: {player.f9}</span>
                          <span>Back 9: {player.b9}</span>
                          <span>Putts: {player.putts}</span>
                        </div>
                      </div>
                    );
                  })
                )}
              </div>

              {/* Attest Action Button */}
              <button
                onClick={() => setShowAttestModal(true)}
                className={`w-full h-12 rounded-2xl font-medium text-xs tracking-wide shadow-xl flex items-center justify-center gap-2 transition-all ${attestationConfirmed
                  ? "bg-slate-800 text-slate-400 border border-slate-700 cursor-default"
                  : "bg-gradient-to-r from-emerald-600 to-emerald-500 text-white shadow-emerald-950 border border-emerald-400/30 active:scale-[0.98]"
                  }`}
              >
                <ShieldCheck className="h-4 w-4" />
                <span>
                  {attestationConfirmed
                    ? "SCORES FULLY CERTIFIED"
                    : "ATTEST & SIGN SCORECARDS"}
                </span>
              </button>
            </div>
          </div>
        )}
    </>
  );
}
