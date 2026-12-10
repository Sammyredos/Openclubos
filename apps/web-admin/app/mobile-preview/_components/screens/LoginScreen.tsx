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



export function LoginScreen({ ctx }: { ctx: any }) {
  const {
    targetScreen,
    phoneIdx,
    openVirtualKeyboard,
    showToast,
    switchScreen,
    loginEmail,
    setLoginEmail,
    loginPassword,
    setLoginPassword,
    loginError,
    setLoginError,
    isLoggingIn,
    showPassword,
    setShowPassword,
    isCurrentMobileEmailLocked,
    formattedMobileLockTimer,
    handleLoginSubmit
  } = ctx;

  return (
    <>
        {targetScreen === "login" && (
          <div className="flex-1 flex flex-col justify-between p-6 bg-[#f5f1e6] overflow-y-auto scrollbar-hide no-scrollbar" style={{ scrollbarWidth: "none", msOverflowStyle: "none" }}>
            <div className="w-full max-w-sm mx-auto space-y-4">
              {/* 1. Header with Brand Squircle Badge */}
              <div className="flex justify-center pt-2 pb-1">
                <div className="w-[64px] h-[64px] rounded-[22px] bg-[#0f3d2e] flex items-center justify-center relative shadow-sm">
                  {/* White Lightbulb Symbol */}
                  <svg
                    className="w-8 h-8 text-white"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2.2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  >
                    <path d="M15 13.5c.3-.8 1-1.6 1.8-2.3 1-.9 1.7-2.1 1.7-3.7a6.5 6.5 0 1 0-13 0c0 1.6.7 2.8 1.7 3.7.8.7 1.5 1.5 1.8 2.3" />
                    <path d="M9.5 17.5h5" />
                    <path d="M10.5 20.5h3" />
                  </svg>
                </div>
              </div>

              {/* Title & Subtitle */}
              <div className="text-center space-y-1.5 pb-1">
                <h2
                  className="font-serif text-[24px] font-semibold tracking-tight text-[#0f3d2e] leading-tight"
                  style={{ fontFamily: "'Fraunces', Georgia, Cambria, serif" }}
                >
                  Welcome Back
                </h2>
                <p className="text-[14px] text-[#64748B] font-normal leading-relaxed">
                  Continue with email
                </p>
              </div>

              {/* 2. Google OAuth Button */}
              <button
                type="button"
                disabled={isLoggingIn}
                onClick={() => {
                  if (!isLoggingIn) showToast("Google Sign-In is configured for Player accounts");
                }}
                className={`w-full h-12 px-4 rounded-2xl border border-slate-200/90 hover:border-slate-300 bg-white hover:bg-slate-50 transition-all flex items-center justify-center gap-3 shadow-2xs group ${isLoggingIn ? "opacity-50 cursor-not-allowed pointer-events-none" : "cursor-pointer"
                  }`}
              >
                <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24">
                  <path
                    fill="#4285F4"
                    d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
                  />
                  <path
                    fill="#34A853"
                    d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
                  />
                  <path
                    fill="#FBBC05"
                    d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22.81-.63z"
                  />
                  <path
                    fill="#EA4335"
                    d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.52 6.16-4.52z"
                  />
                </svg>
                <span className="text-[14px] font-normal text-[#374151] group-hover:text-[#0f3d2e]">
                  Continue with Google
                </span>
              </button>

              {/* 3. Divider: "OR EMAIL LOGIN" */}
              <div className="flex items-center gap-3 my-2 px-1">
                <div className="flex-1 h-px bg-slate-200/80" />
                <span className="text-[10.5px] font-medium tracking-[0.14em] text-[#8CA0BA] uppercase">
                  OR EMAIL LOGIN
                </span>
                <div className="flex-1 h-px bg-slate-200/80" />
              </div>

              {/* 4. Form Inputs */}
              <div className="space-y-4 pt-0.5">
                {/* Email Address */}
                <div>
                  <label className="text-[13px] font-normal text-[#0f3d2e]/75 block mb-1.5 text-left">
                    Email Address
                  </label>
                  <div className="relative flex items-center">
                    <div className="absolute left-3.5 text-slate-400 pointer-events-none">
                      <Mail className="w-4 h-4 text-[#8CA0BA]" />
                    </div>
                    <input
                      type="email"
                      disabled={isLoggingIn}
                      value={loginEmail}
                      onFocus={() => {
                        openVirtualKeyboard({
                          phoneIndex: phoneIdx,
                          type: "text",
                          title: "Email Address",
                          onInput: (char: any) => setLoginEmail((prev: any) => prev + char),
                          onBackspace: () => setLoginEmail((prev: any) => prev.slice(0, -1)),
                        });
                      }}
                      onChange={(e) => {
                        setLoginEmail(e.target.value);
                        if (loginError) setLoginError(null);
                      }}
                      placeholder="player@golfclub.com"
                      className={`w-full h-12 bg-white border border-[#0f3d2e]/12 focus:border-[#1f6b4f] focus:ring-2 focus:ring-[#009A60]/20 rounded-xl pl-10 pr-3.5 text-[13.5px] font-normal text-[#0f3d2e] placeholder:text-[#8CA0BA] focus:outline-hidden transition-all ${isLoggingIn ? "opacity-60 cursor-not-allowed bg-slate-100/80" : ""
                        }`}
                    />
                  </div>
                </div>

                {/* Password */}
                <div>
                  <div className="flex items-center justify-between mb-1.5">
                    <label className="text-[13px] font-normal text-[#0f3d2e]/75">
                      Password
                    </label>
                    <button
                      type="button"
                      disabled={isLoggingIn}
                      onClick={() => !isLoggingIn && switchScreen("forgot-password")}
                      className={`text-[13px] font-medium text-[#1f6b4f] hover:underline ${isLoggingIn ? "opacity-50 pointer-events-none" : "cursor-pointer"
                        }`}
                    >
                      Forgot Password?
                    </button>
                  </div>
                  <div className="relative flex items-center">
                    <div className="absolute left-3.5 text-slate-400 pointer-events-none">
                      <Lock className="w-4 h-4 text-[#8CA0BA]" />
                    </div>
                    <input
                      type={showPassword ? "text" : "password"}
                      disabled={isLoggingIn}
                      value={loginPassword}
                      onFocus={() => {
                        openVirtualKeyboard({
                          phoneIndex: phoneIdx,
                          type: "text",
                          title: "Password",
                          onInput: (char: any) => setLoginPassword((prev: any) => prev + char),
                          onBackspace: () => setLoginPassword((prev: any) => prev.slice(0, -1)),
                        });
                      }}
                      onChange={(e) => setLoginPassword(e.target.value)}
                      placeholder="••••••••"
                      className={`w-full h-12 bg-white border border-[#0f3d2e]/12 focus:border-[#1f6b4f] focus:ring-2 focus:ring-[#009A60]/20 rounded-xl pl-10 pr-10 text-[13.5px] font-normal text-[#0f3d2e] placeholder:text-[#8CA0BA] focus:outline-hidden transition-all ${isLoggingIn ? "opacity-60 cursor-not-allowed bg-slate-100/80" : ""
                        }`}
                    />
                    <button
                      type="button"
                      disabled={isLoggingIn}
                      onClick={() => setShowPassword(!showPassword)}
                      className={`absolute right-3 text-slate-400 hover:text-slate-600 focus:outline-hidden p-1 ${isLoggingIn ? "opacity-50 pointer-events-none" : "cursor-pointer"
                        }`}
                    >
                      {showPassword ? (
                        <Eye className="w-4 h-4 text-[#8CA0BA]" />
                      ) : (
                        <EyeOff className="w-4 h-4 text-[#8CA0BA]" />
                      )}
                    </button>
                  </div>
                </div>
              </div>

              {/* Sign In Primary Button */}
              <div className="pt-2">
                <button
                  type="button"
                  disabled={!loginEmail.trim() || !loginPassword.trim() || isLoggingIn || isCurrentMobileEmailLocked}
                  onClick={() => handleLoginSubmit(loginEmail)}
                  className={`w-full h-12 rounded-full text-[15px] font-medium transition-all flex items-center justify-center gap-2 ${loginEmail.trim() && loginPassword.trim() && !isLoggingIn && !isCurrentMobileEmailLocked
                    ? "bg-[#0f3d2e] hover:bg-[#1f6b4f] text-white shadow-md shadow-emerald-700/20 active:scale-[0.99] cursor-pointer"
                    : "bg-[#0f3d2e]/35 text-white/75 cursor-not-allowed shadow-none"
                    }`}
                >
                  {isLoggingIn ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin text-white" />
                      <span>Signing In...</span>
                    </>
                  ) : isCurrentMobileEmailLocked ? (
                    <>
                      <Clock className="w-4 h-4 text-white shrink-0" />
                      <span className="tabular-nums">Account Locked • Try again in {formattedMobileLockTimer}</span>
                    </>
                  ) : (
                    <>
                      <span>Sign In</span>
                      <div className="w-5 h-5 rounded-full bg-white/20 flex items-center justify-center shrink-0">
                        <ArrowRight className="w-3 h-3 text-white stroke-[3]" />
                      </div>
                    </>
                  )}
                </button>
              </div>
            </div>

            {/* 7. Footer: "New to OpenclubOS? Create Player Account" */}
            <div className="w-full max-w-sm mx-auto text-center pt-8 pb-1 mt-auto">
              <span className="text-[13px] text-[#64748B] font-normal">
                New to OpenclubOS?{" "}
              </span>
              <button
                type="button"
                disabled={isLoggingIn}
                onClick={() => !isLoggingIn && switchScreen("register")}
                className={`text-[13px] font-bold text-[#1f6b4f] underline underline-offset-2 hover:text-[#008754] ${isLoggingIn ? "opacity-50 pointer-events-none" : "cursor-pointer"
                  }`}
              >
                Create Player Account
              </button>
            </div>
          </div>
        )}
    </>
  );
}
