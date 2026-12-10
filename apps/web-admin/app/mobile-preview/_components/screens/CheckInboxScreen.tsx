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



export function CheckInboxScreen({ ctx }: { ctx: any }) {
  const {
    targetScreen,
    showToast,
    switchScreen,
    checkInboxEmail,
    checkInboxCountdown,
    handleResendFromInbox
  } = ctx;

  return (
    <>
        {targetScreen === "check-inbox" && (
          <div className="h-full bg-[#f5f1e6] text-[#0f3d2e] flex flex-col overflow-hidden relative">
            {/* Top Header Navigation (Exact match with signup screen) */}
            <div className="px-6 pt-4 pb-2 bg-[#f5f1e6] shrink-0 z-10">
              <div className="w-full max-w-sm mx-auto h-10 flex items-center justify-between">
                <button
                  type="button"
                  onClick={() => switchScreen("forgot-password")}
                  className="h-10 w-10 rounded-full border border-slate-200 bg-white shadow-2xs flex items-center justify-center text-[#0f3d2e] hover:bg-slate-50 active:scale-95 transition-all cursor-pointer shrink-0"
                  title="Back to forgot password"
                  aria-label="Back"
                >
                  <ChevronLeft className="h-5 w-5 text-[#0f3d2e] stroke-[2.2]" />
                </button>
              </div>
            </div>

            {/* Scrollable Form Content - Natural Top-Anchored Flow */}
            <div className="flex-1 overflow-y-auto px-6 pb-6 scrollbar-hide flex flex-col justify-between">
              {/* Main Visual Centerpiece & Instructions (Standardized 76x76px Badge) */}
              <div className="w-full max-w-sm mx-auto pt-4 flex flex-col items-center text-center px-1">
                {/* Centered Squircle Badge with Emerald Envelope & Top-Right Check Badge */}
                <div className="relative mb-6">
                  <div className="w-[76px] h-[76px] rounded-[24px] bg-[#c9f26b] border border-[#0f3d2e]/10 flex items-center justify-center text-[#0f3d2e] shadow-xs">
                    <svg className="w-9 h-9 text-[#1f6b4f]" viewBox="0 0 48 48" fill="none">
                      <rect x="7" y="14" width="34" height="26" rx="5" fill="#009A60" />
                      <rect x="13" y="8" width="22" height="15" rx="3" fill="white" stroke="#009A60" strokeWidth="2.5" />
                      <line x1="17" y1="13" x2="31" y2="13" stroke="#009A60" strokeWidth="2" strokeLinecap="round" />
                      <line x1="17" y1="17" x2="27" y2="17" stroke="#009A60" strokeWidth="2" strokeLinecap="round" />
                      <path d="M7 16L24 28L41 16" stroke="#EAF7EE" strokeWidth="2.5" strokeLinejoin="round" />
                    </svg>
                  </div>

                  {/* Floating Top-Right Green Checkmark Badge */}
                  <div className="absolute -top-1.5 -right-1.5 w-6 h-6 rounded-full bg-[#0f3d2e] border-2 border-white flex items-center justify-center shadow-xs">
                    <Check className="w-3.5 h-3.5 text-white stroke-[3.5]" />
                  </div>
                </div>

                {/* Title */}
                <h1
                  className="font-serif text-[24px] font-semibold text-[#0f3d2e] tracking-tight leading-tight mb-2"
                  style={{ fontFamily: "'Fraunces', Georgia, Cambria, serif" }}
                >
                  Check Your Inbox
                </h1>

                {/* Description with dynamic recipient email */}
                <p className="text-[14px] text-[#64748B] leading-relaxed max-w-[290px] mb-7 font-normal">
                  We&apos;ve sent password reset instructions to{" "}
                  <span className="font-bold text-[#0f3d2e]">{checkInboxEmail || "your email address"}</span>.
                </p>

                {/* Action Button: "Open Email App" */}
                <button
                  type="button"
                  onClick={() => {
                    showToast("Reset link confirmed: Opening Set New Password screen...", "success", "PASSWORD RESET");
                    switchScreen("reset-password");
                  }}
                  className="w-full h-12 rounded-full bg-[#0f3d2e] hover:bg-[#1f6b4f] text-white font-medium text-[15px] flex items-center justify-center gap-2 shadow-md shadow-emerald-700/20 active:scale-[0.99] transition-all cursor-pointer mb-5"
                >
                  <Send className="w-4 h-4 text-white -rotate-12 stroke-[2.5]" />
                  <span>Open Email App</span>
                </button>

                {/* Resend Prompt with Active Countdown */}
                <div className="text-center text-[12.5px] text-[#64748B] font-medium">
                  Didn&apos;t receive the email?{" "}
                  {checkInboxCountdown > 0 ? (
                    <span className="font-medium text-[#1f6b4f] tracking-wider text-[11.5px]">
                      RESEND IN {checkInboxCountdown}s
                    </span>
                  ) : (
                    <button
                      type="button"
                      onClick={() => handleResendFromInbox()}
                      className="font-medium text-[#1f6b4f] hover:underline tracking-wider text-[11.5px] cursor-pointer inline-block"
                    >
                      RESEND NOW
                    </button>
                  )}
                </div>
              </div>
            </div>
          </div>
        )}
    </>
  );
}
