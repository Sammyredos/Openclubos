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



export function VerifyScreen({ ctx }: { ctx: any }) {
  const {
    targetScreen,
    phoneIdx,
    openVirtualKeyboard,
    switchScreen,
    verifyEmailTarget,
    otpDigits,
    resendCooldown,
    isVerifying,
    verifySuccess,
    handleOtpChange,
    handleOtpKeyDown,
    handleResendCode,
    setRegStep,
    handleVerifySubmit
  } = ctx;

  return (
    <>
        {targetScreen === "verify" && (
          <div className="h-full bg-[#f5f1e6] text-[#0f3d2e] flex flex-col overflow-hidden relative">
            {/* Top Header Navigation (Fixed pinned header matching registration) */}
            <div className="px-6 pt-4 pb-2 bg-[#f5f1e6] shrink-0 z-10">
              <div className="w-full max-w-sm mx-auto h-10 flex items-center justify-between">
                <button
                  type="button"
                  onClick={() => {
                    setRegStep(1);
                    switchScreen("register");
                  }}
                  className="h-10 w-10 rounded-full border border-slate-200 bg-white shadow-2xs flex items-center justify-center text-[#0f3d2e] hover:bg-slate-50 active:scale-95 transition-all cursor-pointer shrink-0"
                  title="Back"
                  aria-label="Back"
                >
                  <ChevronLeft className="h-5 w-5 text-[#0f3d2e] stroke-[2.2]" />
                </button>
              </div>
            </div>

            {/* Scrollable Form Content - Natural Top-Anchored Flow */}
            <div className="flex-1 overflow-y-auto px-6 pb-6 scrollbar-hide flex flex-col justify-between">
              {/* Top-Anchored Main Verification Card Container */}
              <div className="w-full max-w-sm mx-auto pt-4 flex flex-col items-center text-center">
                {/* Icon Badge: Squircle container with envelope and top-right check badge (Standardized 76x76px) */}
                <div className="relative mb-6">
                  <div className="w-[76px] h-[76px] rounded-[24px] bg-[#c9f26b] border border-[#0f3d2e]/10 flex items-center justify-center text-[#0f3d2e] shadow-xs">
                    <svg className="w-9 h-9" viewBox="0 0 36 36" fill="none" xmlns="http://www.w3.org/2000/svg">
                      {/* Back of envelope */}
                      <path d="M5 13C5 11.3431 6.34315 10 8 10H28C29.6569 10 31 11.3431 31 13V25C31 26.6569 29.6569 28 28 28H8C6.34315 28 5 26.6569 5 25V13Z" fill="#009A60" />
                      {/* Letter Sheet sticking up */}
                      <rect x="9" y="6" width="18" height="14" rx="2" fill="#FFFFFF" />
                      <rect x="12" y="9.5" width="12" height="2" rx="1" fill="#009A60" />
                      <rect x="12" y="13.5" width="8" height="2" rx="1" fill="#009A60" />
                      {/* Envelope front fold / triangular bottom */}
                      <path d="M5 16.5L18 24.5L31 16.5V25C31 26.6569 29.6569 28 28 28H8C6.34315 28 5 26.6569 5 25V16.5Z" fill="#008251" />
                      <path d="M5 14L18 23L31 14" stroke="#FFFFFF" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
                    </svg>
                  </div>
                  {/* Top-right Circular Check Badge */}
                  <div className="absolute -top-1.5 -right-1.5 w-6 h-6 rounded-full bg-[#0f3d2e] border-2 border-white flex items-center justify-center shadow-xs">
                    <Check className="h-3.5 w-3.5 text-white stroke-[3.5]" />
                  </div>
                </div>

                {/* Title: "Verify email" */}
                <h1
                  className="font-serif text-[24px] font-semibold text-[#0f3d2e] tracking-tight leading-tight mb-2"
                  style={{ fontFamily: "'Fraunces', Georgia, Cambria, serif" }}
                >
                  Verify email
                </h1>

                {/* Description */}
                <div className="text-[14px] text-[#64748B] leading-relaxed mb-6 font-normal">
                  <p>We&apos;ve sent a 6-digit verification code to</p>
                  <p className="text-[#111827] font-bold text-sm mt-0.5 break-all">
                    {verifyEmailTarget}
                  </p>
                  <button
                    type="button"
                    onClick={() => {
                      setRegStep(1);
                      switchScreen("register");
                    }}
                    className="text-xs text-[#1f6b4f] hover:text-[#008754] font-medium underline underline-offset-2 mt-1 inline-block cursor-pointer"
                  >
                    Wrong email? Change details
                  </button>
                </div>



                {verifySuccess && (
                  <div className="w-full mb-4 p-3 rounded-xl bg-emerald-50 border border-emerald-200 flex items-center gap-2.5 text-emerald-800 text-xs font-semibold animate-in fade-in text-left">
                    <Check className="h-4 w-4 shrink-0 text-emerald-600" />
                    <span>Account verified successfully! Welcome to OpenclubOS.</span>
                  </div>
                )}

                {/* 6-Digit PIN Boxes */}
                <div className="w-full flex items-center justify-between gap-1.5 sm:gap-2 mb-6">
                  {otpDigits.map((digit: any, idx: any) => (
                    <input
                      key={idx}
                      id={`otp-box-${idx}`}
                      type="text"
                      inputMode="numeric"
                      maxLength={1}
                      value={digit}
                      onFocus={() => {
                        openVirtualKeyboard({
                          phoneIndex: phoneIdx,
                          type: "numeric",
                          allowDecimal: false,
                          allowPlus: false,
                          title: `Digit ${idx + 1} of 6`,
                          onInput: (char: any) => {
                            if (!/^\d$/.test(char)) return;
                            handleOtpChange(idx, char);
                          },
                          onBackspace: () => {
                            handleOtpKeyDown(idx, { key: "Backspace" } as any);
                          },
                        });
                      }}
                      onChange={(e) => handleOtpChange(idx, e.target.value)}
                      onKeyDown={(e) => handleOtpKeyDown(idx, e)}
                      className="w-11 h-13 sm:w-12 sm:h-14 text-center text-xl font-semibold bg-white border border-[#0f3d2e]/12 focus:bg-white focus:border-[#1f6b4f] focus:ring-2 focus:ring-[#009A60]/20 rounded-2xl text-[#111827] focus:outline-hidden transition-all shadow-2xs"
                    />
                  ))}
                </div>

                {/* Primary Action Button: "Verify & Activate" */}
                <button
                  type="button"
                  onClick={handleVerifySubmit}
                  disabled={otpDigits.some((d: any) => !d) || isVerifying}
                  className={`w-full h-12.5 rounded-full text-[15px] font-medium transition-all flex items-center justify-center gap-2 ${!otpDigits.some((d: any) => !d) && !isVerifying
                    ? "bg-[#0f3d2e] hover:bg-[#1f6b4f] text-white shadow-md shadow-emerald-700/20 cursor-pointer"
                    : "bg-[#0f3d2e]/35 text-white/75 cursor-not-allowed shadow-none"
                    }`}
                >
                  {isVerifying ? (
                    <div className="h-4 w-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                  ) : (
                    <span>Verify &amp; Activate</span>
                  )}
                </button>

                {/* Resend Row */}
                <div className="mt-6 text-center">
                  <p className="text-xs text-[#64748B] font-medium mb-1.5">
                    Didn&apos;t receive the code?
                  </p>
                  {resendCooldown > 0 ? (
                    <div className="flex items-center justify-center min-h-[44px]">
                      <span className="text-base font-bold text-[#64748B] tracking-wider">
                        0:{resendCooldown < 10 ? `0${resendCooldown}` : resendCooldown}
                      </span>
                    </div>
                  ) : (
                    <div className="flex items-center justify-center">
                      <button
                        type="button"
                        onClick={handleResendCode}
                        className="min-h-[44px] px-6 py-2.5 rounded-xl text-sm font-bold text-[#1f6b4f] bg-emerald-50/70 hover:bg-emerald-100 active:scale-95 border border-emerald-200/60 cursor-pointer transition-all inline-flex items-center justify-center shadow-xs"
                      >Resend Code</button>
                    </div>
                  )}
                </div>
              </div>

              {/* Bottom Footer Notice */}
              <div className="w-full max-w-sm mx-auto mt-auto pt-6 pb-1 text-center shrink-0">
                <span className="text-[10.5px] font-normal text-[#8CA0BA] tracking-[0.14em] uppercase">
                  VERIFICATION EXPIRES IN 10 MINUTES
                </span>
              </div>
            </div>
          </div>
        )}
    </>
  );
}
