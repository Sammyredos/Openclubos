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



export function LeaderboardScreen({ ctx }: { ctx: any }) {
  const {
    activeTournament,
    targetScreen,
    showToast,
    switchScreen,
    registeredPlayers,
    isLoadingLeaderboard
  } = ctx;

  return (
    <>
        {targetScreen === "leaderboard" && (
          <div className="flex-1 flex flex-col pb-6 bg-[radial-gradient(ellipse_at_top,_var(--tw-gradient-stops))] from-[#0D1D19] via-[#090F16] to-[#06090E]">
            {/* Header */}
            <div className="px-5 pt-1 pb-3 flex items-center justify-between border-b border-emerald-950/40">
              <button
                onClick={() => switchScreen("hub")}
                className="h-8 w-8 rounded-full bg-slate-900/60 flex items-center justify-center text-slate-300 hover:text-white"
              >
                <ArrowLeft className="h-4 w-4" />
              </button>
              <div className="text-center">
                <h2 className="text-xs font-bold tracking-widest text-white uppercase">
                  Live Standings
                </h2>
                <span className="text-[9px] text-slate-400 block truncate max-w-[180px]">
                  {formatTitleCase(activeTournament?.name || "Championship Tournament")}
                </span>
              </div>
              <button
                onClick={() => showToast("Leaderboard refreshed from database")}
                className="h-8 w-8 rounded-full bg-slate-900/60 flex items-center justify-center text-slate-300 hover:text-white"
              >
                <RotateCcw className="h-3.5 w-3.5 text-emerald-400" />
              </button>
            </div>

            <div className="px-4 pt-3 flex-1 flex flex-col">
              {/* Course summary strip */}
              <div className="rounded-xl p-2.5 bg-black/40 border border-slate-800/80 mb-3 flex items-center justify-between text-[10px] font-mono text-slate-400">
                <span>PAR {activeTournament?.coursePar || 72}</span>
                <span className="text-emerald-400">{activeTournament?.organizerClub || "Championship Club"}</span>
                <span className="text-amber-400">FIELD: {activeTournament?.fieldCount || registeredPlayers.length}</span>
              </div>

              {/* Standings Table */}
              <div className="rounded-2xl bg-[#0E1521]/90 border border-slate-800/80 overflow-hidden shadow-xl">
                <div className="grid grid-cols-12 px-3 py-2 text-[10px] font-semibold text-slate-400 uppercase tracking-wider border-b border-slate-800 bg-slate-950/50">
                  <span className="col-span-2">Pos</span>
                  <span className="col-span-6">Player</span>
                  <span className="col-span-2 text-center">HCP</span>
                  <span className="col-span-2 text-right">Gross</span>
                </div>

                {registeredPlayers.length === 0 ? (
                  <div className="p-8 text-center text-slate-400 text-xs">
                    {isLoadingLeaderboard ? (
                      <div className="flex items-center justify-center gap-2">
                        <Loader2 className="h-4 w-4 animate-spin text-emerald-400" />
                        <span>Loading live standings from database...</span>
                      </div>
                    ) : (
                      <div className="space-y-1 py-4">
                        <Award className="h-7 w-7 text-slate-500 mx-auto mb-1" />
                        <p className="text-slate-300 font-medium text-xs">No Standings Yet</p>
                        <p className="text-[10px] text-slate-500">
                          No players or scores have been recorded in the database for this event.
                        </p>
                      </div>
                    )}
                  </div>
                ) : (
                  registeredPlayers.map((p: any, idx: any) => (
                    <div
                      key={p.id || idx}
                      className="grid grid-cols-12 px-3 py-2.5 text-xs items-center border-b border-slate-900/80 hover:bg-slate-800/30"
                    >
                      <span className="col-span-2 font-bold text-slate-200">
                        {idx === 0 ? (
                          <span className="px-1.5 py-0.5 rounded text-[10px] font-bold bg-amber-500/20 text-amber-300 border border-amber-500/30">
                            1
                          </span>
                        ) : idx === 1 ? (
                          <span className="px-1.5 py-0.5 rounded text-[10px] font-bold bg-slate-500/20 text-slate-200 border border-slate-500/30">
                            2
                          </span>
                        ) : (
                          `T${idx + 1}`
                        )}
                      </span>
                      <span className="col-span-6 font-medium text-white truncate">
                        {p.name}
                      </span>
                      <span className="col-span-2 text-center text-slate-400 font-mono text-[11px]">
                        {p.handicap}
                      </span>
                      <span className="col-span-2 text-right font-bold text-emerald-400 font-mono text-[11px]">
                        {p.gross}
                      </span>
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>
        )}
    </>
  );
}
