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



export function ResetPasswordScreen({ ctx }: { ctx: any }) {
  const {
    targetScreen,
    phoneIdx,
    openVirtualKeyboard,
    switchScreen,
    goBack,
    newResetPassword,
    setNewResetPassword,
    confirmResetPassword,
    setConfirmResetPassword,
    showNewResetPassword,
    setShowNewResetPassword,
    showConfirmResetPassword,
    setShowConfirmResetPassword,
    isSubmittingReset,
    handleResetPasswordSubmit,
    calcPasswordStrength
  } = ctx;

  return (
    <>
        {targetScreen === "reset-password" && (
          <div className="h-full bg-[#f5f1e6] text-[#0f3d2e] flex flex-col overflow-hidden relative">
            {/* Top Navigation Row: Circular Back Button (Exact match with signup screen) */}
            <div className="px-6 pt-4 pb-2 bg-[#f5f1e6] shrink-0 z-10">
              <div className="w-full max-w-sm mx-auto h-10 flex items-center justify-between">
                <button
                  type="button"
                  onClick={() => (typeof goBack === "function" ? goBack("login") : switchScreen("login"))}
                  className="h-10 w-10 rounded-full border border-slate-200 bg-white shadow-2xs flex items-center justify-center text-[#0f3d2e] hover:bg-slate-50 active:scale-95 transition-all cursor-pointer shrink-0"
                  title="Back"
                  aria-label="Back"
                >
                  <ChevronLeft className="h-5 w-5 text-[#0f3d2e] stroke-[2.2]" />
                </button>
              </div>
            </div>

            {/* Scrollable Form Content */}
            <div className="flex-1 overflow-y-auto px-6 pb-6 scrollbar-hide flex flex-col justify-between">
              <div className="w-full max-w-sm mx-auto space-y-4">
                {/* Brand Icon: Centered Soft Green Squircle with Shield (Standardized 76x76px) */}
                <div className="flex justify-center pt-2 pb-1 mb-2">
                  <div className="w-[76px] h-[76px] rounded-[24px] bg-[#c9f26b] border border-[#0f3d2e]/10 flex items-center justify-center text-[#0f3d2e] shadow-xs">
                    <ShieldCheck className="w-9 h-9 text-[#1f6b4f] stroke-[1.9]" />
                  </div>
                </div>

                {/* Title & Subtitle (Centralized) */}
                <div className="text-center space-y-2 mb-6">
                  <h1
                    className="font-serif text-[24px] font-semibold text-[#0f3d2e] tracking-tight leading-tight"
                    style={{ fontFamily: "'Fraunces', Georgia, Cambria, serif" }}
                  >
                    Set New Password
                  </h1>
                  <p className="text-[14px] text-[#64748B] leading-relaxed font-normal max-w-[290px] mx-auto">
                    Create a strong password to secure your tournament player account. Your new password must be different from previous ones.
                  </p>
                </div>

                {/* Form Inputs Container */}
                <div className="space-y-4 pt-1">
                  {/* Field 1: Password */}
                  <div>
                    <label className="text-[13px] font-normal text-[#0f3d2e]/75 block mb-1.5">
                      Password
                    </label>
                    <div className="relative">
                      <input
                        type={showNewResetPassword ? "text" : "password"}
                        value={newResetPassword}
                        onFocus={() => {
                          openVirtualKeyboard({
                            phoneIndex: phoneIdx,
                            type: "text",
                            title: "New Password",
                            onInput: (char: any) => setNewResetPassword((prev: any) => prev + char),
                            onBackspace: () => setNewResetPassword((prev: any) => prev.slice(0, -1)),
                          });
                        }}
                        onChange={(e) => setNewResetPassword(e.target.value)}
                        placeholder="••••••••••••"
                        className="w-full h-12 bg-white border border-[#0f3d2e]/12 focus:border-[#1f6b4f] focus:ring-2 focus:ring-[#009A60]/20 rounded-xl px-3.5 pr-10 text-[13.5px] leading-normal font-normal text-[#0f3d2e] placeholder:text-[#8CA0BA] focus:outline-hidden transition-all"
                      />
                      <button
                        type="button"
                        onClick={() => setShowNewResetPassword(!showNewResetPassword)}
                        className="absolute right-3 top-1/2 -translate-y-1/2 text-[#8CA0BA] hover:text-[#5B6B7F] cursor-pointer"
                      >
                        {showNewResetPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                      </button>
                    </div>

                    {/* 4-Segment Password Strength Indicator (Exact Screenshot Match) */}
                    <div className="space-y-1.5 mt-2">
                      <div className="flex items-center gap-2">
                        <div className="flex-1 grid grid-cols-4 gap-1">
                          {[1, 2, 3, 4].map((bar) => {
                            const strength = calcPasswordStrength(newResetPassword);
                            return (
                              <div
                                key={bar}
                                className={`h-[3.5px] rounded-full transition-all duration-300 ${bar <= strength ? "bg-[#0f3d2e]" : "bg-[#E2E8F0]"
                                  }`}
                              />
                            );
                          })}
                        </div>
                        <span className="text-[9px] font-medium text-[#5B6B7F] tracking-wider uppercase">
                          {calcPasswordStrength(newResetPassword) === 4 ? "STRONG PASSWORD" : "MIN. 8 CHARACTERS"}
                        </span>
                      </div>
                      {newResetPassword.length > 0 && calcPasswordStrength(newResetPassword) < 4 && (
                        <div className="mt-2 p-2.5 rounded-xl bg-[#FFFBEB] border border-[#FDE68A] text-[#92400E] flex items-start gap-2 animate-in fade-in duration-150 text-left">
                          <AlertTriangle className="h-4 w-4 shrink-0 text-[#D97706] mt-0.5" />
                          <p className="text-[12px] font-medium leading-snug text-[#92400E]">
                            Password meter is not full.<br />
                            Add uppercase, number & symbol to proceed.
                          </p>
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Field 2: Confirm Password */}
                  <div>
                    <label className="text-[13px] font-normal text-[#0f3d2e]/75 block mb-1.5">
                      Confirm Password
                    </label>
                    <div className="relative">
                      <input
                        type={showConfirmResetPassword ? "text" : "password"}
                        value={confirmResetPassword}
                        onFocus={() => {
                          openVirtualKeyboard({
                            phoneIndex: phoneIdx,
                            type: "text",
                            title: "Confirm Password",
                            onInput: (char: any) => setConfirmResetPassword((prev: any) => prev + char),
                            onBackspace: () => setConfirmResetPassword((prev: any) => prev.slice(0, -1)),
                          });
                        }}
                        onChange={(e) => setConfirmResetPassword(e.target.value)}
                        placeholder="••••••••••••"
                        className="w-full h-12 bg-white border border-[#0f3d2e]/12 focus:border-[#1f6b4f] focus:ring-2 focus:ring-[#009A60]/20 rounded-xl px-3.5 pr-10 text-[13.5px] leading-normal font-normal text-[#0f3d2e] placeholder:text-[#8CA0BA] focus:outline-hidden transition-all"
                      />
                      {confirmResetPassword && confirmResetPassword === newResetPassword && calcPasswordStrength(confirmResetPassword) === 4 ? (
                        <div className="absolute right-3 top-1/2 -translate-y-1/2 text-[#1f6b4f]">
                          <CheckCircle2 className="h-4 w-4 fill-emerald-100 text-[#1f6b4f]" />
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setShowConfirmResetPassword(!showConfirmResetPassword)}
                          className="absolute right-3 top-1/2 -translate-y-1/2 text-[#8CA0BA] hover:text-[#5B6B7F] cursor-pointer"
                        >
                          {showConfirmResetPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                        </button>
                      )}
                    </div>
                  </div>
                </div>

                {/* Primary Button: Update Password & Login */}
                <div className="pt-2">
                  <button
                    type="button"
                    disabled={
                      !newResetPassword ||
                      newResetPassword.length < 8 ||
                      calcPasswordStrength(newResetPassword) < 4 ||
                      newResetPassword !== confirmResetPassword ||
                      isSubmittingReset
                    }
                    onClick={handleResetPasswordSubmit}
                    className={`w-full h-12 rounded-xl text-[15px] font-bold transition-all flex items-center justify-center gap-2 ${newResetPassword &&
                      newResetPassword.length >= 8 &&
                      calcPasswordStrength(newResetPassword) === 4 &&
                      newResetPassword === confirmResetPassword &&
                      !isSubmittingReset
                      ? "bg-[#0f3d2e] hover:bg-[#1f6b4f] text-white shadow-md shadow-emerald-700/20 active:scale-[0.99] cursor-pointer"
                      : "bg-[#0f3d2e]/35 text-white/75 cursor-not-allowed shadow-none"
                      }`}
                  >
                    {isSubmittingReset ? (
                      <>
                        <Loader2 className="w-4 h-4 animate-spin text-white" />
                        <span>Updating Password...</span>
                      </>
                    ) : (
                      <>
                        <span>Update Password & Login</span>
                        <div className="w-5 h-5 rounded-full bg-white/20 flex items-center justify-center shrink-0">
                          <ArrowRight className="w-3 h-3 text-white stroke-[3]" />
                        </div>
                      </>
                    )}
                  </button>
                </div>
              </div>

              {/* Bottom Footer Notice: Device Sessions Disclaimer */}
              <div className="w-full max-w-sm mx-auto mt-auto pt-6 pb-1">
                <div className="border-t border-slate-100 pt-4 flex items-start gap-2.5">
                  <div className="w-4 h-4 rounded-full bg-[#0F172A] text-white flex items-center justify-center shrink-0 mt-0.5">
                    <Info className="w-2.5 h-2.5 stroke-[3]" />
                  </div>
                  <p className="text-[11.5px] text-[#64748B] leading-relaxed font-normal">
                    By resetting your password, you will be signed out of all other active sessions on other devices for your security.
                  </p>
                </div>
              </div>
            </div>
          </div>
        )}
    </>
  );
}
