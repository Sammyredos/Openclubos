"use client";

import React, { useState, useRef, useEffect, useMemo, useCallback } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { formatHandicap, formatPlayerName, formatRegistrationCode, isAmateurOnlyTournament, normalizeTournamentDivisions } from "@/lib/utils";
import { CountryFlag } from "../CountryFlag";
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



export function RegisterScreen({ ctx }: { ctx: any }) {
  const {
    targetScreen,
    phoneIdx,
    virtualKeyboard,
    setVirtualKeyboard,
    openVirtualKeyboard,
    showToast,
    incomingReferrer,
    regScrollRef,
    switchScreen,
    handleStrictNumericKeyDown,
    regStep,
    setRegStep,
    regFirstName,
    setRegFirstName,
    regLastName,
    setRegLastName,
    regEmail,
    setRegEmail,
    regPassword,
    setRegPassword,
    regConfirmPassword,
    setRegConfirmPassword,
    regShowPassword,
    setRegShowPassword,
    regShowConfirm,
    setRegShowConfirm,
    regClassification,
    setRegClassification,
    showClassificationModal,
    setShowClassificationModal,
    regHandicap,
    setRegHandicap,
    regHomeClub,
    setRegHomeClub,
    regGender,
    setRegGender,
    regDob,
    setRegDob,
    showDobCalendar,
    setShowDobCalendar,
    dobCalendarMonth,
    setDobCalendarMonth,
    showClubModal,
    setShowClubModal,
    clubSearchQuery,
    setClubSearchQuery,
    formatClubLocation,
    filteredCourses,
    countryList,
    regAvatar,
    setRegAvatar,
    avatarInputRef,
    regCountry,
    setRegCountry,
    regPhoneCode,
    setRegPhoneCode,
    regCountryFlag,
    setRegCountryFlag,
    showCountryModal,
    setShowCountryModal,
    countrySearchQuery,
    setCountrySearchQuery,
    regPhone,
    setRegPhone,
    regState,
    setRegState,
    regCity,
    setRegCity,
    regPushNotifications,
    setRegPushNotifications,
    showStateModal,
    setShowStateModal,
    stateSearchQuery,
    setStateSearchQuery,
    showCityModal,
    setShowCityModal,
    citySearchQuery,
    setCitySearchQuery,
    handleAvatarChange,
    regError,
    setRegError,
    isRegistering,
    regEmailError,
    setRegEmailError,
    isCheckingEmail,
    regPhoneError,
    setRegPhoneError,
    isCheckingPhone,
    calcPasswordStrength,
    isRegStep1Valid,
    isRegStep2Valid,
    isRegStep3Valid,
    isRegStep4Valid,
    checkEmailUniqueness,
    checkPhoneUniqueness,
    handleRegNext,
    handleRegPrev,
    handleRegComplete,
    isTablet
  } = ctx;

  return (
    <>
        {targetScreen === "register" && (
          <div className="h-full bg-white text-[#0f3d2e] flex flex-col overflow-hidden relative">
            {/* Top Header Navigation (Fixed pinned header) */}
            <div className="px-6 pt-4 pb-3 border-b border-slate-100 bg-white shrink-0 z-10">
              <div className="w-full max-w-sm mx-auto">
                <div className="h-10 flex items-center justify-between mb-3">
                  <button
                    type="button"
                    onClick={handleRegPrev}
                    className="h-10 w-10 rounded-full border border-slate-200 bg-white shadow-2xs flex items-center justify-center text-[#0f3d2e] hover:bg-slate-50 active:scale-95 transition-all cursor-pointer shrink-0"
                    title="Back"
                    aria-label="Back"
                  >
                    <ChevronLeft className="h-5 w-5 text-[#0f3d2e] stroke-[2.2]" />
                  </button>

                  <div className="flex items-center gap-2">
                    {incomingReferrer && (
                      <span className="text-[10px] font-bold text-[#1f6b4f] bg-[#f5f1e6] border border-[#0f3d2e]/15 px-2.5 py-1 rounded-full truncate max-w-[150px] capitalize">
                        Invited by {incomingReferrer.split("-")[0]}
                      </span>
                    )}
                    <span className="text-[10px] font-bold text-[#5B6B7F] bg-[#f5f1e6] border border-[#0f3d2e]/12 px-3 py-1 rounded-full tracking-wider uppercase">
                      STEP {regStep} OF 4
                    </span>
                  </div>
                </div>

                {/* 4-Segment Progress Bar */}
                <div className="grid grid-cols-4 gap-1.5">
                  {[1, 2, 3, 4].map((step) => (
                    <div
                      key={step}
                      className={`h-[3.5px] rounded-full transition-all duration-300 ${step <= regStep ? "bg-[#0f3d2e]" : "bg-[#E5E7EB]"
                        }`}
                    />
                  ))}
                </div>
              </div>
            </div>

            {/* Step Content (Scrollable with regScrollRef) */}
            <div
              ref={regScrollRef}
              className="flex-1 overflow-y-auto p-6 pt-3 space-y-3.5 scrollbar-hide no-scrollbar"
              style={{ scrollbarWidth: "none", msOverflowStyle: "none", paddingBottom: virtualKeyboard?.isOpen ? "320px" : "24px" }}
            >
              <div className="w-full max-w-sm mx-auto space-y-3.5">
                {/* --- STEP 1: CREATE PLAYER ACCOUNT --- */}
                {regStep === 1 && (
                  <div className="space-y-3.5">
                    <div>
                      <h1 className="text-[18px] font-bold text-[#0f3d2e] tracking-tight mb-2 leading-tight">
                        Create Player Account
                      </h1>
                      <p className="text-[12px] text-[#64748B] mt-1 leading-relaxed font-medium">
                        Enter your personal credentials to compete in verified club tournaments.
                      </p>
                    </div>

                    {/* Google Sign Up Button */}
                    <button
                      type="button"
                      onClick={() => showToast("Google Sign-In ready for Player accounts.")}
                      className="w-full h-12 px-4 rounded-2xl border border-slate-200/90 hover:border-slate-300 bg-white hover:bg-slate-50 transition-all flex items-center justify-center gap-3 shadow-2xs group cursor-pointer"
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
                      <span className="text-[14px] font-medium text-[#374151] group-hover:text-[#0f3d2e]">
                        Sign up with Google
                      </span>
                    </button>

                    {/* Divider */}
                    <div className="flex items-center gap-3 my-2 px-1">
                      <div className="flex-1 h-px bg-slate-200/80" />
                      <span className="text-[10.5px] font-bold tracking-[0.14em] text-[#8CA0BA] uppercase">
                        OR REGISTER WITH EMAIL
                      </span>
                      <div className="flex-1 h-px bg-slate-200/80" />
                    </div>

                    {/* First Name */}
                    <div>
                      <label className="text-[14.5px] font-bold text-[#0f3d2e] tracking-tight block mb-1.5">First Name</label>
                      <input
                        type="text"
                        value={regFirstName}
                        onFocus={() => {
                          openVirtualKeyboard({
                            phoneIndex: phoneIdx,
                            type: "text",
                            title: "First Name",
                            onInput: (char: any) => setRegFirstName((prev: any) => prev + char),
                            onBackspace: () => setRegFirstName((prev: any) => prev.slice(0, -1)),
                          });
                        }}
                        onChange={(e) => setRegFirstName(e.target.value)}
                        placeholder="Alex"
                        className="w-full h-12 bg-[#f5f1e6] border border-[#0f3d2e]/12 focus:border-[#1f6b4f] focus:ring-2 focus:ring-[#009A60]/20 rounded-xl px-3.5 text-[13.5px] leading-normal font-medium text-[#0f3d2e] placeholder:text-[#8CA0BA] placeholder:font-medium focus:outline-hidden transition-all"
                      />
                    </div>

                    {/* Last Name */}
                    <div>
                      <label className="text-[14.5px] font-bold text-[#0f3d2e] tracking-tight block mb-1.5">Last Name</label>
                      <input
                        type="text"
                        value={regLastName}
                        onFocus={() => {
                          openVirtualKeyboard({
                            phoneIndex: phoneIdx,
                            type: "text",
                            title: "Last Name",
                            onInput: (char: any) => setRegLastName((prev: any) => prev + char),
                            onBackspace: () => setRegLastName((prev: any) => prev.slice(0, -1)),
                          });
                        }}
                        onChange={(e) => setRegLastName(e.target.value)}
                        placeholder="Wright"
                        className="w-full h-12 bg-[#f5f1e6] border border-[#0f3d2e]/12 focus:border-[#1f6b4f] focus:ring-2 focus:ring-[#009A60]/20 rounded-xl px-3.5 text-[13.5px] leading-normal font-medium text-[#0f3d2e] placeholder:text-[#8CA0BA] placeholder:font-medium focus:outline-hidden transition-all"
                      />
                    </div>

                    {/* Email Address */}
                    <div>
                      <div className="flex items-center justify-between mb-1.5">
                        <label className="text-[14.5px] font-bold text-[#0f3d2e] tracking-tight block">Email Address</label>
                        {isCheckingEmail && (
                          <span className="text-xs text-[#1f6b4f] flex items-center gap-1 font-medium">
                            <Loader2 className="h-3 w-3 animate-spin" /> Verifying...
                          </span>
                        )}
                      </div>
                      <div className="relative">
                        <input
                          type="email"
                          value={regEmail}
                          onFocus={() => {
                            openVirtualKeyboard({
                              phoneIndex: phoneIdx,
                              type: "text",
                              title: "Email Address",
                              onInput: (char: any) => setRegEmail((prev: any) => prev + char),
                              onBackspace: () => setRegEmail((prev: any) => prev.slice(0, -1)),
                            });
                          }}
                          onChange={(e) => {
                            setRegEmail(e.target.value);
                            if (regEmailError) setRegEmailError(null);
                            if (regError) setRegError(null);
                          }}
                          onBlur={() => {
                            if (regEmail.includes("@") && regEmail.includes(".")) {
                              checkEmailUniqueness(regEmail);
                            }
                          }}
                          placeholder="player@domain.com"
                          className={`w-full h-12 rounded-xl px-3.5 text-[13.5px] leading-normal font-medium text-[#0f3d2e] placeholder:text-[#8CA0BA] placeholder:font-medium focus:outline-hidden transition-all ${regEmailError
                            ? "bg-rose-50/60 border-2 border-rose-400 focus:border-rose-500 focus:ring-2 focus:ring-rose-500/20"
                            : "bg-[#f5f1e6] border border-[#0f3d2e]/12 focus:border-[#1f6b4f] focus:ring-2 focus:ring-[#009A60]/20"
                            }`}
                        />
                      </div>
                      {regEmailError && (
                        <div className="mt-1.5 text-left animate-in fade-in duration-150">
                          <button
                            type="button"
                            onClick={() => switchScreen("login")}
                            className="no-underline text-[13.5px] text-[#1f6b4f] hover:text-[#008754] font-medium text-left cursor-pointer inline-block transition-colors"
                          >
                            Sign In to your existing account →
                          </button>
                        </div>
                      )}
                    </div>

                    {/* Password */}
                    <div>
                      <label className="text-[14.5px] font-bold text-[#0f3d2e] tracking-tight block mb-1.5">Password</label>
                      <div className="relative">
                        <input
                          type={regShowPassword ? "text" : "password"}
                          value={regPassword}
                          onFocus={() => {
                            openVirtualKeyboard({
                              phoneIndex: phoneIdx,
                              type: "text",
                              title: "Password",
                              onInput: (char: any) => setRegPassword((prev: any) => prev + char),
                              onBackspace: () => setRegPassword((prev: any) => prev.slice(0, -1)),
                            });
                            setTimeout(() => {
                              if (regScrollRef.current) {
                                regScrollRef.current.scrollTo({ top: 380, behavior: "smooth" });
                              }
                            }, 100);
                          }}
                          onChange={(e) => setRegPassword(e.target.value)}
                          placeholder="••••••••••••"
                          className="w-full h-12 bg-[#f5f1e6] border border-[#0f3d2e]/12 focus:border-[#1f6b4f] focus:ring-2 focus:ring-[#009A60]/20 rounded-xl px-3.5 pr-10 text-[13.5px] leading-normal font-medium text-[#0f3d2e] placeholder:text-[#8CA0BA] placeholder:font-medium focus:outline-hidden transition-all"
                        />
                        <button
                          type="button"
                          onClick={() => setRegShowPassword(!regShowPassword)}
                          className="absolute right-3 top-1/2 -translate-y-1/2 text-[#8CA0BA] hover:text-[#5B6B7F] cursor-pointer"
                        >
                          {regShowPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                        </button>
                      </div>

                      {/* Password Strength Indicator */}
                      <div className="space-y-1.5 mt-2">
                        <div className="flex items-center gap-2">
                          <div className="flex-1 grid grid-cols-4 gap-1">
                            {[1, 2, 3, 4].map((bar) => {
                              const strength = calcPasswordStrength(regPassword);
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
                            {calcPasswordStrength(regPassword) === 4 ? "STRONG PASSWORD" : "MIN. 8 CHARACTERS"}
                          </span>
                        </div>
                        {regPassword.length > 0 && calcPasswordStrength(regPassword) < 4 && (
                          <div className="mt-2 p-2.5 rounded-xl bg-amber-50/90 border border-amber-200/80 text-amber-800 flex items-start gap-2 animate-in fade-in duration-150 text-left">
                            <AlertTriangle className="h-4 w-4 shrink-0 text-amber-600 mt-0.5" />
                            <p className="text-[12px] font-medium leading-snug text-amber-800">
                              Password meter is not full.<br />
                              Add uppercase, number & symbol to proceed.
                            </p>
                          </div>
                        )}
                      </div>
                    </div>

                    {/* Confirm Password */}
                    <div>
                      <label className="text-[14.5px] font-bold text-[#0f3d2e] tracking-tight block mb-1.5">Confirm Password</label>
                      <div className="relative">
                        <input
                          type={regShowConfirm ? "text" : "password"}
                          value={regConfirmPassword}
                          onFocus={() => {
                            openVirtualKeyboard({
                              phoneIndex: phoneIdx,
                              type: "text",
                              title: "Confirm Password",
                              onInput: (char: any) => setRegConfirmPassword((prev: any) => prev + char),
                              onBackspace: () => setRegConfirmPassword((prev: any) => prev.slice(0, -1)),
                            });
                            setTimeout(() => {
                              if (regScrollRef.current) {
                                regScrollRef.current.scrollTo({ top: regScrollRef.current.scrollHeight, behavior: "smooth" });
                              }
                            }, 100);
                          }}
                          onChange={(e) => setRegConfirmPassword(e.target.value)}
                          placeholder="••••••••••••"
                          className="w-full h-12 bg-[#f5f1e6] border border-[#0f3d2e]/12 focus:border-[#1f6b4f] focus:ring-2 focus:ring-[#009A60]/20 rounded-xl px-3.5 pr-10 text-[13.5px] leading-normal font-medium text-[#0f3d2e] placeholder:text-[#8CA0BA] placeholder:font-medium focus:outline-hidden transition-all"
                        />
                        {regConfirmPassword && regConfirmPassword === regPassword ? (
                          <div className="absolute right-3 top-1/2 -translate-y-1/2 text-[#1f6b4f]">
                            <CheckCircle2 className="h-4 w-4 fill-emerald-100 text-[#1f6b4f]" />
                          </div>
                        ) : (
                          <button
                            type="button"
                            onClick={() => setRegShowConfirm(!regShowConfirm)}
                            className="absolute right-3 top-1/2 -translate-y-1/2 text-[#8CA0BA] hover:text-[#5B6B7F] cursor-pointer"
                          >
                            {regShowConfirm ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                          </button>
                        )}
                      </div>
                    </div>

                    {/* CTA Button */}
                    <button
                      type="button"
                      onClick={() => {
                        if (isCheckingEmail) return;
                        if (!regFirstName.trim() || !regLastName.trim()) {
                          showToast("Please enter your full first and last name.", "error");
                          return;
                        }
                        if (!regEmail.includes("@") || !regEmail.includes(".")) {
                          showToast("Please enter a valid email address.", "error");
                          return;
                        }
                        if (regPassword.length < 8) {
                          showToast("Password must be at least 8 characters.", "error");
                          return;
                        }
                        if (calcPasswordStrength(regPassword) < 4) {
                          showToast("Password is too weak. Please make it stronger before moving to the next step.", "error");
                          return;
                        }
                        if (regPassword !== regConfirmPassword) {
                          showToast("Passwords do not match.", "error");
                          return;
                        }
                        handleRegNext();
                      }}
                      className={`w-full mt-2 h-12 rounded-xl text-[15px] font-bold transition-all flex items-center justify-center gap-2 ${isRegStep1Valid && !isCheckingEmail
                        ? "bg-[#0f3d2e] hover:bg-[#1f6b4f] text-white shadow-md shadow-emerald-700/20 cursor-pointer"
                        : "bg-[#0f3d2e]/40 hover:bg-[#0f3d2e]/55 text-white/90 cursor-pointer shadow-none"
                        }`}
                    >
                      {isCheckingEmail ? (
                        <>
                          <Loader2 className="h-4 w-4 animate-spin text-white" />
                          <span>Verifying Email...</span>
                        </>
                      ) : (
                        <span>Continue to Golf Profile →</span>
                      )}
                    </button>

                    {/* Sign In Link */}
                    <div className="text-center pt-2 pb-1">
                      <span className="text-[13px] text-[#64748B] font-normal">
                        Already registered?{" "}
                      </span>
                      <button
                        type="button"
                        onClick={() => switchScreen("login")}
                        className="text-[13px] font-bold text-[#1f6b4f] underline underline-offset-2 hover:text-[#008754] cursor-pointer"
                      >
                        Sign In
                      </button>
                    </div>
                  </div>
                )}

                {/* --- STEP 2: YOUR GOLF PROFILE --- */}
                {regStep === 2 && (
                  <div className="space-y-3.5">
                    <div>
                      <h1 className="text-[18px] font-bold text-[#0f3d2e] tracking-tight mb-2 leading-tight">
                        Your Golf Profile
                      </h1>
                      <p className="text-[12px] text-[#64748B] mt-1 leading-relaxed font-medium">
                        Used by tournament committees to calculate course handicaps and flight brackets.
                      </p>
                    </div>

                    {/* Player Classification */}
                    <div>
                      <label className="text-[14.5px] font-bold text-[#0f3d2e] tracking-tight block mb-1.5">Player Classification</label>
                      <div className="relative">
                        <input
                          type="text"
                          readOnly
                          value={
                            regClassification === "BEGINNER"
                              ? "Beginner"
                              : regClassification === "AMATEUR"
                                ? "Intermediate / Amateur"
                                : regClassification === "PROFESSIONAL"
                                  ? "Professional"
                                  : ""
                          }
                          onClick={() => setShowClassificationModal(true)}
                          placeholder="Select player classification..."
                          className="w-full h-12 bg-[#f5f1e6] border border-[#0f3d2e]/12 focus:border-[#1f6b4f] focus:ring-2 focus:ring-[#009A60]/20 rounded-xl px-3.5 pr-10 text-[13.5px] leading-normal font-medium text-[#0f3d2e] placeholder:text-[#8CA0BA] placeholder:font-medium focus:outline-hidden transition-all cursor-pointer select-none"
                        />
                        <button
                          type="button"
                          onClick={() => setShowClassificationModal(true)}
                          className="absolute right-3.5 top-1/2 -translate-y-1/2 text-[#8CA0BA] hover:text-[#1f6b4f] transition-colors cursor-pointer"
                        >
                          <Sliders className="h-4 w-4" />
                        </button>
                      </div>
                      <p className="text-[11px] text-[#8CA0BA] italic mt-1">
                        Determines tournament flight bracket and scoring allowances.
                      </p>
                    </div>

                    {/* Conditional Official Handicap Index (Only for Beginner or Intermediate / Amateur; display: none for Professional) */}
                    {(regClassification === "BEGINNER" || regClassification === "AMATEUR") && (
                      <div>
                        <div className="flex items-center justify-between mb-1.5">
                          <label className="text-[13.5px] font-semibold text-[#0f3d2e] tracking-tight">
                            Official Handicap Index
                          </label>
                          {regClassification === "BEGINNER" && (
                            <span className="text-[11px] font-medium text-[#1f6b4f] bg-[#f5f1e6] border border-[#1f6b4f]/20 px-2 py-0.5 rounded-md">
                              Auto-assigned 54.0
                            </span>
                          )}
                        </div>
                        <div className="relative">
                          <input
                            type="text"
                            inputMode="decimal"
                            value={regHandicap}
                            disabled={regClassification === "BEGINNER"}
                            readOnly={regClassification === "BEGINNER"}
                            onFocus={() => {
                              if (regClassification === "BEGINNER") return;
                              openVirtualKeyboard({
                                phoneIndex: phoneIdx,
                                type: "numeric",
                                allowDecimal: true,
                                title: "Handicap Index",
                                onInput: (char: any) => {
                                  setRegHandicap((prev: any) => {
                                    if (char === ".") {
                                      if (prev.includes(".")) return prev;
                                      return prev === "" ? "0." : prev + ".";
                                    }
                                    if (!/^\d$/.test(char)) return prev;
                                    const next = prev + char;
                                    const num = parseFloat(next);
                                    if (!isNaN(num) && num > 54) {
                                      showToast("Handicap index cannot exceed WHS maximum of 54.0", "alert", "HANDICAP LIMIT");
                                      return "54.0";
                                    }
                                    return next;
                                  });
                                },
                                onBackspace: () => {
                                  setRegHandicap((prev: any) => prev.slice(0, -1));
                                },
                              });
                            }}
                            onKeyDown={(e) => handleStrictNumericKeyDown(e, { allowDecimal: true, allowPlus: false })}
                            onChange={(e) => {
                              // Strictly filter out any alphabetic or invalid characters
                              const rawVal = e.target.value.replace(/[^0-9.]/g, "");
                              const parts = rawVal.split(".");
                              const val = parts.length > 2 ? parts[0] + "." + parts.slice(1).join("") : rawVal;
                              if (val === "" || val === ".") {
                                setRegHandicap(val);
                                return;
                              }
                              const num = parseFloat(val);
                              if (!isNaN(num)) {
                                if (num > 54) {
                                  setRegHandicap("54.0");
                                  showToast("Handicap index cannot exceed WHS maximum of 54.0", "alert", "HANDICAP LIMIT");
                                  return;
                                }
                                if (num < 0) {
                                  setRegHandicap("0.0");
                                  return;
                                }
                              }
                              setRegHandicap(val);
                            }}
                            placeholder={regClassification === "BEGINNER" ? "36" : "e.g. 12.4 (0 – 54)"}
                            className={`w-full h-12 border rounded-xl px-3.5 pr-14 text-[13.5px] leading-normal font-medium transition-all ${regClassification === "BEGINNER"
                              ? "bg-slate-100 border-[#0f3d2e]/12 text-[#64748B] cursor-not-allowed select-none"
                              : "bg-[#f5f1e6] border-[#0f3d2e]/12 text-[#0f3d2e] focus:border-[#1f6b4f] focus:ring-2 focus:ring-[#009A60]/20 placeholder:text-[#8CA0BA] placeholder:font-medium focus:outline-hidden"
                              }`}
                          />
                          <span className="absolute right-3.5 top-1/2 -translate-y-1/2 text-[11px] font-medium text-[#1f6b4f] tracking-wider uppercase">
                            WHS
                          </span>
                        </div>
                        {regClassification === "AMATEUR" && (
                          <p className="text-[11px] text-[#8CA0BA] italic mt-1">
                            Official WHS / GHIN handicap index (0.0 – 54.0).
                          </p>
                        )}
                      </div>
                    )}

                    {/* Home Golf Club */}
                    <div>
                      <label className="text-[14.5px] font-bold text-[#0f3d2e] tracking-tight block mb-1.5">Home Golf Club</label>
                      <div className="relative">
                        <MapPin className="h-4 w-4 text-[#5B6B7F] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                        <input
                          type="text"
                          readOnly
                          value={regHomeClub}
                          onClick={() => {
                            setClubSearchQuery(regHomeClub);
                            setShowClubModal(true);
                          }}
                          placeholder="Select or search home golf club..."
                          className="w-full h-12 bg-[#f5f1e6] border border-[#0f3d2e]/12 focus:border-[#1f6b4f] focus:ring-2 focus:ring-[#009A60]/20 rounded-xl pl-10 pr-10 text-[13.5px] leading-normal font-medium text-[#0f3d2e] placeholder:text-[#8CA0BA] placeholder:font-medium focus:outline-hidden transition-all cursor-pointer select-none"
                        />
                        <button
                          type="button"
                          onClick={() => {
                            setClubSearchQuery(regHomeClub);
                            setShowClubModal(true);
                          }}
                          className="absolute right-3.5 top-1/2 -translate-y-1/2 text-[#8CA0BA] hover:text-[#1f6b4f] transition-colors cursor-pointer"
                        >
                          <Search className="h-4 w-4" />
                        </button>
                      </div>
                      <p className="text-[11px] text-[#8CA0BA] italic mt-1">
                        Tap to search or select from registered golf courses.
                      </p>
                    </div>

                    {/* Gender Segmented Control */}
                    <div>
                      <label className="text-[14.5px] font-bold text-[#0f3d2e] tracking-tight block mb-1.5">Gender</label>
                      <div className="h-12 bg-[#f5f1e6] border border-[#0f3d2e]/12 rounded-xl p-1 grid grid-cols-2 gap-1">
                        <button
                          type="button"
                          onClick={() => setRegGender("MALE")}
                          className={`h-full rounded-lg text-[13.5px] font-medium transition-all cursor-pointer flex items-center justify-center gap-1.5 ${regGender === "MALE"
                            ? "bg-white text-[#1f6b4f] border border-[#0f3d2e]/12 shadow-xs"
                            : "text-[#62758D] hover:text-slate-800 border border-transparent"
                            }`}
                        >
                          <span>Male</span>
                          <Mars className="h-4 w-4 shrink-0" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setRegGender("FEMALE")}
                          className={`h-full rounded-lg text-[13.5px] font-medium transition-all cursor-pointer flex items-center justify-center gap-1.5 ${regGender === "FEMALE"
                            ? "bg-white text-[#1f6b4f] border border-[#0f3d2e]/12 shadow-xs"
                            : "text-[#62758D] hover:text-slate-800 border border-transparent"
                            }`}
                        >
                          <span>Female</span>
                          <Venus className="h-4 w-4 shrink-0" />
                        </button>
                      </div>
                    </div>

                    {/* Date of Birth */}
                    <div>
                      <label className="text-[14.5px] font-bold text-[#0f3d2e] tracking-tight block mb-1.5">Date of Birth</label>
                      <div className="relative">
                        <input
                          type="text"
                          readOnly
                          value={regDob}
                          onClick={() => {
                            const parts = regDob.split("/").map((p: any) => parseInt(p.trim(), 10));
                            if (parts.length === 3 && !isNaN(parts[0]) && !isNaN(parts[1]) && !isNaN(parts[2])) {
                              const parsed = new Date(parts[2], parts[0] - 1, parts[1]);
                              if (!isNaN(parsed.getTime())) setDobCalendarMonth(parsed);
                            }
                            setShowDobCalendar(true);
                          }}
                          placeholder="MM / DD / YYYY"
                          className="w-full h-12 bg-[#f5f1e6] border border-[#0f3d2e]/12 focus:border-[#1f6b4f] focus:ring-2 focus:ring-[#009A60]/20 rounded-xl px-3.5 pr-10 text-[13.5px] leading-normal font-medium text-[#0f3d2e] placeholder:text-[#8CA0BA] placeholder:font-medium focus:outline-hidden transition-all cursor-pointer select-none"
                        />
                        <button
                          type="button"
                          onClick={() => {
                            const parts = regDob.split("/").map((p: any) => parseInt(p.trim(), 10));
                            if (parts.length === 3 && !isNaN(parts[0]) && !isNaN(parts[1]) && !isNaN(parts[2])) {
                              const parsed = new Date(parts[2], parts[0] - 1, parts[1]);
                              if (!isNaN(parsed.getTime())) setDobCalendarMonth(parsed);
                            }
                            setShowDobCalendar(true);
                          }}
                          className="absolute right-3.5 top-1/2 -translate-y-1/2 text-[#8CA0BA] hover:text-[#1f6b4f] transition-colors cursor-pointer"
                        >
                          <Calendar className="h-4 w-4" />
                        </button>
                      </div>
                      <p className="text-[11px] text-[#8CA0BA] italic mt-1">
                        For Junior / Senior bracket eligibility verification.
                      </p>
                    </div>

                    {/* Bottom Buttons */}
                    <div className="flex gap-2.5 pt-1.5">
                      <button
                        type="button"
                        onClick={handleRegPrev}
                        className="h-12 w-12 shrink-0 rounded-xl border border-[#E5E7EB] bg-white hover:bg-slate-50 text-[#0f3d2e] flex items-center justify-center transition-all cursor-pointer shadow-2xs"
                        title="Back"
                      >
                        <ArrowLeft className="h-5 w-5" />
                      </button>
                      <button
                        type="button"
                        disabled={!isRegStep2Valid}
                        onClick={handleRegNext}
                        className={`flex-1 h-12 rounded-xl text-sm font-medium transition-all flex items-center justify-center gap-2 ${isRegStep2Valid
                          ? "bg-[#0f3d2e] hover:bg-[#1f6b4f] text-white shadow-md shadow-emerald-700/20 cursor-pointer"
                          : "bg-[#0f3d2e]/35 text-white/75 cursor-not-allowed shadow-none"
                          }`}
                      >
                        Continue to Contact →
                      </button>
                    </div>
                  </div>
                )}

                {/* --- STEP 3: PLAYER CONTACT & AVATAR --- */}
                {regStep === 3 && (
                  <div className="space-y-3.5">
                    <div>
                      <h1 className="text-[18px] font-bold text-[#0f3d2e] tracking-tight mb-2 leading-tight">
                        Player Contact & Avatar
                      </h1>
                      <p className="text-[12px] text-[#64748B] mt-1 leading-relaxed font-medium">
                        Used for live on-course tee time notifications and official pairing scorecards.
                      </p>
                    </div>

                    {/* Avatar Photo Section */}
                    <div className="flex flex-col items-center pt-2 pb-1">
                      <input
                        ref={avatarInputRef}
                        type="file"
                        accept="image/*"
                        className="hidden"
                        onChange={handleAvatarChange}
                      />
                      <div
                        onClick={() => avatarInputRef.current?.click()}
                        className="w-[130px] h-[130px] rounded-full bg-[#eef7f4] border-2 border-dashed border-[#c6e8d6] flex flex-col items-center justify-center text-[#1f6b4f] shadow-2xs transition-transform hover:scale-[1.02] cursor-pointer overflow-hidden relative group"
                      >
                        {regAvatar ? (
                          <>
                            <img
                              src={regAvatar}
                              alt="Player Headshot"
                              className="w-full h-full object-cover rounded-full"
                            />
                            <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 flex items-center justify-center transition-opacity text-white text-xs font-semibold">
                              Change
                            </div>
                          </>
                        ) : (
                          <>
                            <Camera className="h-9 w-9 text-[#1f6b4f] stroke-[1.8]" />
                            <span className="text-xs font-bold text-[#1f6b4f] tracking-wider mt-1.5 uppercase">
                              PHOTO
                            </span>
                          </>
                        )}
                      </div>
                      <div className="flex items-center gap-2 mt-4">
                        <button
                          type="button"
                          onClick={() => avatarInputRef.current?.click()}
                          className="h-10 px-5 rounded-full border border-slate-200 bg-white hover:bg-slate-50 text-[#0f3d2e] text-sm font-semibold transition-all shadow-xs cursor-pointer flex items-center gap-1.5"
                        >
                          <Upload className="h-4 w-4 text-[#1f6b4f]" />
                          {regAvatar ? "Change Photo" : "Upload Player Photo"}
                        </button>
                        {regAvatar && (
                          <button
                            type="button"
                            onClick={() => {
                              setRegAvatar(null);
                              if (avatarInputRef.current) avatarInputRef.current.value = "";
                            }}
                            className="h-10 w-10 rounded-full border border-rose-200 bg-rose-50 hover:bg-rose-100 text-rose-600 flex items-center justify-center transition-all cursor-pointer text-xs font-bold"
                            title="Remove Photo"
                          >
                            ✕
                          </button>
                        )}
                      </div>
                      <p className="text-xs text-[#8CA0BA] mt-2 text-center max-w-[260px] leading-relaxed font-normal">
                        High-contrast headshot used on the live clubhouse leaderboard (max 500KB strictly).
                      </p>
                    </div>

                    {/* Mobile Phone Number */}
                    <div>
                      <div className="flex items-center justify-between mb-1.5">
                        <label className="text-[13.5px] font-semibold text-[#0f3d2e] tracking-tight block">
                          Mobile Phone Number
                        </label>
                        {isCheckingPhone && (
                          <span className="text-xs text-[#1f6b4f] flex items-center gap-1 font-medium">
                            <Loader2 className="h-3 w-3 animate-spin" /> Verifying...
                          </span>
                        )}
                      </div>
                      <div className="flex gap-2">
                        <button
                          type="button"
                          onClick={() => {
                            setCountrySearchQuery("");
                            setShowCountryModal(true);
                          }}
                          className="h-12 px-3 bg-[#f5f1e6] border border-[#0f3d2e]/12 hover:border-[#1f6b4f] rounded-xl flex items-center justify-center gap-2 text-xs font-semibold text-[#0f3d2e] shrink-0 transition-all cursor-pointer"
                          title="Change country"
                        >
                          <CountryFlag iso={regCountry} className="w-5 h-[15px]" />
                          <span>+{regPhoneCode}</span>
                          <span className="text-[#8CA0BA] text-[10px]">▼</span>
                        </button>
                        <input
                          type="tel"
                          inputMode="numeric"
                          value={regPhone}
                          onFocus={() => {
                            openVirtualKeyboard({
                              phoneIndex: phoneIdx,
                              type: "numeric",
                              allowDecimal: false,
                              allowPlus: false,
                              title: "Phone Number",
                              onInput: (char: any) => {
                                if (!/^\d$/.test(char)) return;
                                setRegPhone((prev: any) => prev + char);
                                if (regPhoneError) setRegPhoneError(null);
                                if (regError) setRegError(null);
                              },
                              onBackspace: () => {
                                setRegPhone((prev: any) => prev.slice(0, -1));
                              },
                            });
                          }}
                          onKeyDown={(e) => handleStrictNumericKeyDown(e, { allowDecimal: false, allowPlus: false })}
                          onChange={(e) => {
                            const cleanDigits = e.target.value.replace(/\D/g, "");
                            setRegPhone(cleanDigits);
                            if (regPhoneError) setRegPhoneError(null);
                            if (regError) setRegError(null);
                          }}
                          onBlur={() => {
                            const cleanDigits = regPhone.replace(/\D/g, "");
                            if (cleanDigits.length >= 7) {
                              checkPhoneUniqueness(regPhone);
                            }
                          }}
                          placeholder={regCountry === "NG" ? "803 555 0192" : "Phone number"}
                          className={`flex-1 h-12 rounded-xl px-3.5 text-[13.5px] leading-normal font-medium text-[#0f3d2e] placeholder:text-[#8CA0BA] placeholder:font-medium focus:outline-hidden transition-all ${regPhoneError
                            ? "bg-rose-50/60 border-2 border-rose-400 focus:border-rose-500 focus:ring-2 focus:ring-rose-500/20"
                            : "bg-[#f5f1e6] border border-[#0f3d2e]/12 focus:border-[#1f6b4f] focus:ring-2 focus:ring-[#009A60]/20"
                            }`}
                        />
                      </div>
                      {regPhoneError ? (
                        <p className="text-[13px] text-rose-600 font-medium text-left mt-1.5 animate-in fade-in duration-150">
                          This phone number is already registered.
                        </p>
                      ) : (
                        <p className="text-[11px] text-[#8CA0BA] mt-1 font-normal text-left">
                          Used for emergency shotgun and weather sirens. Must be unique.
                        </p>
                      )}
                    </div>

                    {/* State & City / LGA */}
                    <div className="grid grid-cols-2 gap-2.5">
                      <div>
                        <label className="text-[13.5px] font-semibold text-[#0f3d2e] tracking-tight block mb-1.5">
                          State
                        </label>
                        <button
                          type="button"
                          onClick={() => {
                            setStateSearchQuery("");
                            setShowStateModal(true);
                          }}
                          className="w-full h-12 bg-[#f5f1e6] border border-[#0f3d2e]/12 hover:border-[#1f6b4f] rounded-xl px-3.5 flex items-center justify-between text-[13.5px] leading-normal font-medium text-[#0f3d2e] transition-all cursor-pointer text-left"
                        >
                          <span className="truncate">{regState || "Select State"}</span>
                          <span className="text-[#8CA0BA] text-[10px] ml-1 shrink-0">▼</span>
                        </button>
                      </div>
                      <div>
                        <label className="text-[13.5px] font-semibold text-[#0f3d2e] tracking-tight block mb-1.5">
                          City / LGA
                        </label>
                        <button
                          type="button"
                          onClick={() => {
                            setCitySearchQuery("");
                            setShowCityModal(true);
                          }}
                          className="w-full h-12 bg-[#f5f1e6] border border-[#0f3d2e]/12 hover:border-[#1f6b4f] rounded-xl px-3.5 flex items-center justify-between text-[13.5px] leading-normal font-medium text-[#0f3d2e] transition-all cursor-pointer text-left"
                        >
                          <span className="truncate">{regCity || "Select LGA"}</span>
                          <span className="text-[#8CA0BA] text-[10px] ml-1 shrink-0">▼</span>
                        </button>
                      </div>
                    </div>

                    {/* Push Notifications Card */}
                    <div className="mt-4 mb-2 bg-[#EBF7EE] border border-[#BDE3CA] rounded-2xl p-3.5 shadow-2xs transition-all">
                      <div className="flex items-start justify-between gap-3">
                        <div className="flex items-start gap-2.5 min-w-0">
                          <div
                            className={`w-8.5 h-8.5 rounded-xl flex items-center justify-center shrink-0 transition-all ${regPushNotifications
                              ? "bg-[#0f3d2e] text-white shadow-xs shadow-emerald-700/20"
                              : "bg-slate-100 border border-slate-200 text-slate-400"
                              }`}
                          >
                            <Bell className={`h-4.5 w-4.5 ${regPushNotifications ? "fill-white text-white" : ""}`} />
                          </div>
                          <div className="min-w-0 flex-1">
                            <div className="flex items-center gap-2">
                              <h4 className="text-[13px] font-semibold text-[#0f3d2e] tracking-tight leading-none">
                                Push Notifications
                              </h4>
                              <span
                                className={`text-[10px] font-medium px-2 py-0.5 rounded-full transition-all ${regPushNotifications
                                  ? "bg-white text-[#1f6b4f] border border-[#BDE3CA]"
                                  : "bg-white/70 text-slate-500 border border-slate-200"
                                  }`}
                              >
                                {regPushNotifications ? "Enabled" : "Off"}
                              </span>
                            </div>
                            <p className="text-[11.5px] text-[#335C49] mt-1 leading-snug">
                              Instant Tee Time & Marker Pairing Alerts
                            </p>
                          </div>
                        </div>

                        <button
                          type="button"
                          onClick={() => setRegPushNotifications(!regPushNotifications)}
                          className={`w-11 h-6.5 rounded-full p-1 transition-colors duration-200 ease-in-out cursor-pointer shrink-0 mt-0.5 ${regPushNotifications ? "bg-[#0f3d2e]" : "bg-slate-200"
                            }`}
                          aria-label="Toggle Push Notifications"
                        >
                          <div
                            className={`w-4.5 h-4.5 rounded-full bg-white transition-transform duration-200 ease-in-out shadow-xs ${regPushNotifications ? "translate-x-4.5" : "translate-x-0"
                              }`}
                          />
                        </button>
                      </div>

                      {/* Notification feature badges row with uniform height, icons & left alignment */}
                      <div className="flex flex-wrap items-center justify-start gap-x-2 gap-y-2 pt-3.5 mt-3.5 border-t border-[#D3ECD9]">
                        <span className="h-6.5 px-2.5 rounded-lg bg-white border border-[#BDE3CA] text-[#008754] text-[10.5px] font-medium whitespace-nowrap inline-flex items-center justify-center gap-1.5 shadow-2xs">
                          <Users className="h-3 w-3 shrink-0 text-[#008754]" />
                          <span>Pairings</span>
                        </span>
                        <span className="h-6.5 px-2.5 rounded-lg bg-white border border-[#BDE3CA] text-[#008754] text-[10.5px] font-medium whitespace-nowrap inline-flex items-center justify-center gap-1.5 shadow-2xs">
                          <Clock className="h-3 w-3 shrink-0 text-[#008754]" />
                          <span>Tee Times</span>
                        </span>
                        <span className="h-6.5 px-2.5 rounded-lg bg-white border border-[#BDE3CA] text-[#008754] text-[10.5px] font-medium whitespace-nowrap inline-flex items-center justify-center gap-1.5 shadow-2xs">
                          <Activity className="h-3 w-3 shrink-0 text-[#008754]" />
                          <span>Live Scores</span>
                        </span>
                      </div>
                    </div>

                    {/* Bottom Buttons */}
                    <div className="flex gap-2.5 pt-1.5">
                      <button
                        type="button"
                        onClick={handleRegPrev}
                        className="h-12 w-12 shrink-0 rounded-xl border border-[#E5E7EB] bg-white hover:bg-slate-50 text-[#0f3d2e] flex items-center justify-center transition-all cursor-pointer shadow-2xs"
                        title="Back"
                      >
                        <ArrowLeft className="h-5 w-5" />
                      </button>
                      <button
                        type="button"
                        disabled={!isRegStep3Valid || isCheckingPhone}
                        onClick={handleRegNext}
                        className={`flex-1 h-12 rounded-xl text-sm font-medium transition-all flex items-center justify-center gap-2 ${isRegStep3Valid && !isCheckingPhone
                          ? "bg-[#0f3d2e] hover:bg-[#1f6b4f] text-white shadow-md shadow-emerald-700/20 cursor-pointer"
                          : "bg-[#0f3d2e]/35 text-white/75 cursor-not-allowed shadow-none"
                          }`}
                      >
                        {isCheckingPhone ? (
                          <>
                            <Loader2 className="h-4 w-4 animate-spin text-white" />
                            <span>Verifying Phone...</span>
                          </>
                        ) : (
                          <span>Review & Finish →</span>
                        )}
                      </button>
                    </div>
                  </div>
                )}

                {/* --- STEP 4: REVIEW YOUR DETAILS --- */}
                {regStep === 4 && (
                  <div className="space-y-4">
                    <div>
                      <h1 className="text-2xl font-bold text-[#111827] tracking-tight">
                        Review your details
                      </h1>
                      <p className="text-[12.5px] text-[#5B6B7F] mt-1 leading-relaxed font-normal">
                        Please ensure your golf credentials and contact info are accurate for handicap scoring and tournament prize eligibility.
                      </p>
                    </div>

                    {/* Section 1: Personal Details */}
                    <div>
                      <div className="flex items-center justify-between mb-1.5 px-0.5">
                        <span className="text-[11px] font-bold uppercase tracking-wider text-[#8A99AD]">
                          Personal Details
                        </span>
                        <button
                          type="button"
                          onClick={() => setRegStep(1)}
                          className="text-[11px] font-bold uppercase tracking-wider text-[#1f6b4f] hover:text-[#008754] hover:underline cursor-pointer transition-colors"
                        >
                          Edit
                        </button>
                      </div>
                      <div className="bg-[#f5f1e6] border border-[#0f3d2e]/12 rounded-2xl p-3.5 shadow-2xs space-y-2">
                        <div className="flex items-center justify-between text-xs">
                          <span className="text-[#8CA0BA] font-normal shrink-0">Full Name</span>
                          <span className="text-[#0f3d2e] font-medium text-[13px] text-right truncate flex-1 ml-4" title={`${regFirstName || "Alex"} ${regLastName || "Thompson"}`}>
                            {regFirstName || "Alex"} {regLastName || "Thompson"}
                          </span>
                        </div>
                        <div className="flex items-center justify-between text-xs pt-1 border-t border-[#0f3d2e]/12">
                          <span className="text-[#8CA0BA] font-normal shrink-0">Gender</span>
                          <span className="text-[#0f3d2e] font-medium text-[13px] capitalize text-right">
                            {regGender === "MALE" ? "Male" : regGender === "FEMALE" ? "Female" : (regGender || "Male")}
                          </span>
                        </div>
                        <div className="flex items-center justify-between text-xs pt-1 border-t border-[#0f3d2e]/12">
                          <span className="text-[#8CA0BA] font-normal shrink-0">Date of Birth</span>
                          <span className="text-[#0f3d2e] font-medium text-[13px] text-right">
                            {regDob
                              ? new Date(regDob).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" })
                              : "Jan 5, 2000"}
                          </span>
                        </div>
                      </div>
                    </div>

                    {/* Section 2: Golf Credentials (GHIN Removed) */}
                    <div>
                      <div className="flex items-center justify-between mb-1.5 px-0.5">
                        <span className="text-[11px] font-bold uppercase tracking-wider text-[#8A99AD]">
                          Golf Credentials
                        </span>
                        <button
                          type="button"
                          onClick={() => setRegStep(2)}
                          className="text-[11px] font-bold uppercase tracking-wider text-[#1f6b4f] hover:text-[#008754] hover:underline cursor-pointer transition-colors"
                        >
                          Edit
                        </button>
                      </div>
                      <div className="bg-[#f5f1e6] border border-[#0f3d2e]/12 rounded-2xl p-3.5 shadow-2xs space-y-2 relative">
                        <div className="flex items-center justify-between pb-1 border-b border-[#0f3d2e]/12">
                          <span className="text-[#8CA0BA] font-normal text-xs shrink-0">Classification</span>
                          <div className="flex items-center gap-2 shrink-0">
                            <span className="text-[#0f3d2e] font-medium text-[13px]">
                              {regClassification === "PROFESSIONAL" ? "Professional" : regClassification === "BEGINNER" ? "Beginner" : "Amateur"}
                            </span>
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold bg-[#EBF7EE] border border-[#BDE3CA] text-[#008754]">
                              <Check className="h-2.5 w-2.5 stroke-[2.5]" />
                              VERIFIED
                            </span>
                          </div>
                        </div>
                        <div className="flex items-center justify-between text-xs pt-0.5">
                          <span className="text-[#8CA0BA] font-normal shrink-0">Handicap Index</span>
                          <span className="text-[#1f6b4f] font-medium text-[13px] italic font-sans text-right">
                            {regClassification === "PROFESSIONAL"
                              ? "0.0 (Scratch)"
                              : regClassification === "BEGINNER"
                                ? "36.0"
                                : regHandicap && Number(regHandicap) <= 54
                                  ? regHandicap
                                  : "4.2"}
                          </span>
                        </div>
                        <div className="flex items-center justify-between text-xs pt-1 border-t border-[#0f3d2e]/12">
                          <span className="text-[#8CA0BA] font-normal shrink-0">Home Club</span>
                          <span className="text-[#0f3d2e] font-medium text-[13px] text-right truncate flex-1 ml-4" title={regHomeClub.trim() ? regHomeClub.trim() : "Not specified"}>
                            {regHomeClub.trim() ? regHomeClub.trim() : "Not specified"}
                          </span>
                        </div>
                      </div>
                    </div>

                    {/* Section 3: Contact Information */}
                    <div>
                      <div className="flex items-center justify-between mb-1.5 px-0.5">
                        <span className="text-[11px] font-bold uppercase tracking-wider text-[#8A99AD]">
                          Contact Information
                        </span>
                        <button
                          type="button"
                          onClick={() => setRegStep(3)}
                          className="text-[11px] font-bold uppercase tracking-wider text-[#1f6b4f] hover:text-[#008754] hover:underline cursor-pointer transition-colors"
                        >
                          Edit
                        </button>
                      </div>
                      <div className="bg-[#f5f1e6] border border-[#0f3d2e]/12 rounded-2xl p-3.5 shadow-2xs space-y-2">
                        <div className="flex items-center justify-between text-xs">
                          <span className="text-[#8CA0BA] font-normal shrink-0">Email</span>
                          <span className="text-[#0f3d2e] font-medium text-[13px] text-right truncate flex-1 ml-4" title={regEmail || "alex.t@example.com"}>
                            {regEmail || "alex.t@example.com"}
                          </span>
                        </div>
                        <div className="flex items-center justify-between text-xs pt-1 border-t border-[#0f3d2e]/12">
                          <span className="text-[#8CA0BA] font-normal shrink-0">Phone Number</span>
                          <span className="text-[#0f3d2e] font-medium text-[13px] text-right inline-flex items-center gap-2">
                            <CountryFlag iso={regPhone ? regCountry : "US"} className="w-[18px] h-[13px]" />
                            <span>{regPhone ? `+${regPhoneCode} ${regPhone}` : "+1 (555) 012-3456"}</span>
                          </span>
                        </div>
                      </div>
                    </div>

                    {/* Section 4: Notice / Certification Card */}
                    <div className="bg-[#EBF7EE] border border-[#BDE3CA] rounded-2xl p-3.5 flex items-start gap-2.5 shadow-2xs">
                      <Info className="h-4 w-4 text-[#008754] shrink-0 mt-0.5" />
                      <p className="text-[11.5px] text-[#23533E] leading-relaxed">
                        By confirming, you certify that these details match your golf credentials profile. Misreporting handicaps may result in tournament disqualification.
                      </p>
                    </div>

                    {/* Bottom Action Buttons: Preserving Back button + Confirm Information */}
                    <div className="flex gap-2.5 pt-1">
                      <button
                        type="button"
                        onClick={handleRegPrev}
                        className="h-12 w-12 shrink-0 rounded-xl border border-[#E5E7EB] bg-white hover:bg-slate-50 text-[#0f3d2e] flex items-center justify-center transition-all cursor-pointer shadow-2xs"
                        title="Back"
                      >
                        <ArrowLeft className="h-5 w-5" />
                      </button>
                      <button
                        type="button"
                        disabled={!isRegStep4Valid || isRegistering}
                        onClick={handleRegComplete}
                        className={`flex-1 h-12 rounded-xl text-sm font-medium transition-all flex items-center justify-center gap-2 cursor-pointer ${isRegStep4Valid && !isRegistering
                          ? "bg-[#0f3d2e] hover:bg-[#1f6b4f] text-white shadow-md shadow-emerald-700/20"
                          : "bg-[#0f3d2e]/35 text-white/75 cursor-not-allowed shadow-none"
                          }`}
                      >
                        {isRegistering ? (
                          <div className="h-4 w-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                        ) : (
                          <span>Complete Information →</span>
                        )}
                      </button>
                    </div>
                  </div>
                )}
              </div>
            </div>

            {/* Ultra-Modern Realistic Home Golf Club Bottom Sheet (Contained 100% inside phone display grid) */}
            {showClubModal && (
              <div className="absolute inset-0 z-50 flex flex-col justify-end">
                {/* Dark Backdrop Overlay */}
                <div
                  className="absolute inset-0 bg-black/40 backdrop-blur-[2px] transition-opacity animate-in fade-in duration-200"
                  onClick={() => {
                    setShowClubModal(false);
                    setVirtualKeyboard(null);
                  }}
                />

                {/* Bottom Sheet Card */}
                <div
                  className={`relative z-10 bg-white rounded-t-[28px] border-t border-[#0f3d2e]/12 shadow-2xl p-5 pb-6 animate-in slide-in-from-bottom duration-200 flex flex-col w-full ${isTablet ? "" : "max-w-sm mx-auto"} transition-all`}
                  style={{
                    marginBottom: virtualKeyboard?.isOpen ? "270px" : "0px",
                    maxHeight: virtualKeyboard?.isOpen ? "calc(100% - 280px)" : "88%",
                  }}
                >
                  {/* Drag Pill Handle */}
                  <div className="w-10 h-1 rounded-full bg-slate-300 mx-auto mb-3 shrink-0" />

                  {/* Header */}
                  <div className="flex items-center justify-between pb-3 border-b border-[#f1f5f9] mb-3 shrink-0">
                    <div>
                      <h3 className="font-serif text-[19px] font-bold text-[#0f3d2e] leading-snug">
                        Select Home Golf Club
                      </h3>
                      <p className="text-[11px] text-[#64748B] mt-0.5 font-normal">
                        Choose your registered course or enter location
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        setShowClubModal(false);
                        setVirtualKeyboard(null);
                      }}
                      className="h-8 w-8 rounded-full bg-[#f5f1e6] border border-[#0f3d2e]/12 flex items-center justify-center text-slate-500 hover:text-slate-800 transition-colors cursor-pointer"
                    >
                      <span className="text-sm font-semibold">✕</span>
                    </button>
                  </div>

                  {/* Search Input */}
                  <div className="relative mb-3 shrink-0">
                    <MapPin className="h-4 w-4 text-[#1f6b4f] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      type="text"
                      value={clubSearchQuery}
                      onFocus={() => {
                        openVirtualKeyboard({
                          phoneIndex: phoneIdx,
                          type: "text",
                          title: "Search Golf Club",
                          queryValue: clubSearchQuery,
                          onInput: (char: any) => {
                            setClubSearchQuery((prev: any) => {
                              const next = prev + char;
                              setVirtualKeyboard((k: any) => k ? { ...k, queryValue: next } : null);
                              return next;
                            });
                          },
                          onBackspace: () => {
                            setClubSearchQuery((prev: any) => {
                              const next = prev.slice(0, -1);
                              setVirtualKeyboard((k: any) => k ? { ...k, queryValue: next } : null);
                              return next;
                            });
                          },
                        });
                      }}
                      onChange={(e) => {
                        const val = e.target.value;
                        setClubSearchQuery(val);
                        setVirtualKeyboard((k: any) => k ? { ...k, queryValue: val } : null);
                      }}
                      placeholder="Search golf club or location..."
                      className="w-full h-12 bg-[#f5f1e6] border border-[#0f3d2e]/12 focus:border-[#1f6b4f] focus:ring-2 focus:ring-[#009A60]/20 rounded-xl pl-10 pr-10 text-[13.5px] font-medium text-[#0f3d2e] placeholder:text-[#8CA0BA] placeholder:font-medium focus:outline-hidden transition-all"
                    />
                    {clubSearchQuery ? (
                      <button
                        type="button"
                        onClick={() => {
                          setClubSearchQuery("");
                          setVirtualKeyboard((k: any) => k ? { ...k, queryValue: "" } : null);
                        }}
                        className="absolute right-3.5 top-1/2 -translate-y-1/2 text-[#8CA0BA] hover:text-[#0f3d2e] transition-colors cursor-pointer"
                      >
                        <span className="text-xs font-semibold bg-slate-200 hover:bg-slate-300 text-slate-600 rounded-full w-4 h-4 flex items-center justify-center">✕</span>
                      </button>
                    ) : (
                      <Search className="h-4 w-4 text-[#8CA0BA] absolute right-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                    )}
                  </div>

                  {/* Courses List */}
                  <div className="overflow-y-auto flex-1 divide-y divide-[#f1f5f9] -mx-5 px-5 min-h-48 max-h-72 scrollbar-hide no-scrollbar" style={{ scrollbarWidth: "none", msOverflowStyle: "none" }}>
                    {(!clubSearchQuery.trim() || "no club none no home golf club".includes(clubSearchQuery.trim().toLowerCase())) && (
                      <button
                        type="button"
                        onClick={() => {
                          setRegHomeClub("No Club");
                          setShowClubModal(false);
                        }}
                        className={`w-full text-left py-3 px-3 rounded-xl flex items-center gap-3 transition-colors cursor-pointer ${regHomeClub === "No Club" ? "bg-[#f5f1e6] border border-[#bce3cb]" : "hover:bg-[#f5f1e6]"}`}
                      >
                        <div className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${regHomeClub === "No Club" ? "bg-[#0f3d2e] text-white" : "bg-[#c9f26b] border border-[#0f3d2e]/12 text-[#64748B]"}`}>
                          <MapPinOff className="h-4 w-4" />
                        </div>
                        <div className="min-w-0 flex-1">
                          <div className="text-[13px] font-medium text-[#0f3d2e] truncate" style={{ fontWeight: 500 }}>
                            No Club
                          </div>
                          <div className="text-[11px] font-normal text-[#64748B] truncate" style={{ fontWeight: 400 }}>
                            I don&apos;t belong to a home golf club
                          </div>
                        </div>
                        {regHomeClub === "No Club" && (
                          <Check className="h-4 w-4 text-[#1f6b4f] shrink-0" />
                        )}
                      </button>
                    )}
                    {filteredCourses.length > 0 ? (
                      filteredCourses.map((c: any) => {
                        const isSelected = regHomeClub === c.name;
                        const clubLogo = (c as any).logo || (c as any).coverImage || (c as any).logoUrl;
                        return (
                          <button
                            key={c.id || c.name}
                            type="button"
                            onClick={() => {
                              setRegHomeClub(c.name);
                              setShowClubModal(false);
                            }}
                            className={`w-full text-left py-3 px-3 rounded-xl flex items-center gap-3 transition-colors cursor-pointer ${isSelected ? "bg-[#f5f1e6] border border-[#bce3cb]" : "hover:bg-[#f5f1e6]"
                              }`}
                          >
                            {clubLogo ? (
                              <div className="w-10 h-10 rounded-full overflow-hidden flex items-center justify-center shrink-0 border border-[#0f3d2e]/10 bg-white p-1.5 shadow-2xs">
                                <img
                                  src={clubLogo}
                                  alt={c.name}
                                  className="w-full h-full object-contain rounded-full"
                                  onError={(e) => {
                                    (e.currentTarget as HTMLElement).style.display = "none";
                                  }}
                                />
                              </div>
                            ) : (
                              <div className={`w-10 h-10 rounded-full flex items-center justify-center shrink-0 ${isSelected ? "bg-[#0f3d2e] text-white" : "bg-[#c9f26b] border border-[#0f3d2e]/12 text-[#0f3d2e]"
                                }`}>
                                <MapPin className="h-4 w-4" />
                              </div>
                            )}
                            <div className="min-w-0 flex-1">
                              <div className="text-[13px] font-medium text-[#0f3d2e] truncate" style={{ fontWeight: 500 }}>
                                {c.name}
                              </div>
                              <div className="text-[11px] font-normal text-[#64748B] truncate" style={{ fontWeight: 400 }}>
                                {formatClubLocation(c)}
                              </div>
                            </div>
                            {isSelected && (
                              <Check className="h-4 w-4 text-[#1f6b4f] shrink-0" />
                            )}
                          </button>
                        );
                      })
                    ) : (
                      <div className="py-8 text-center px-4">
                        <div className="w-12 h-12 mx-auto rounded-full bg-[#c9f26b] border border-[#0f3d2e]/12 flex items-center justify-center text-[#5B6B7F] mb-2.5">
                          <MapPinOff className="h-5 w-5 text-[#8CA0BA]" />
                        </div>
                        <p className="text-xs font-semibold text-[#0f3d2e]">
                          No golf clubs found
                        </p>
                        <p className="text-[11px] text-[#64748B] font-normal mt-1 leading-relaxed">
                          No registered courses matching &ldquo;{clubSearchQuery.trim()}&rdquo;.
                        </p>
                        {clubSearchQuery.trim().length > 0 && (
                          <button
                            type="button"
                            onClick={() => {
                              setRegHomeClub(clubSearchQuery.trim());
                              setShowClubModal(false);
                            }}
                            className="mt-4 px-4 py-2.5 rounded-xl bg-[#0f3d2e] hover:bg-[#1f6b4f] text-white text-xs font-medium shadow-sm transition-all cursor-pointer"
                          >
                            Use &ldquo;{clubSearchQuery.trim()}&rdquo; as my Home Club
                          </button>
                        )}
                      </div>
                    )}
                  </div>

                  {/* Footer / Clear selection if selected */}
                  {regHomeClub && (
                    <div className="pt-3 border-t border-[#f1f5f9] mt-2 flex items-center justify-between shrink-0">
                      <button
                        type="button"
                        onClick={() => {
                          setRegHomeClub("");
                          setClubSearchQuery("");
                        }}
                        className="text-xs font-medium text-[#EF4444] hover:underline cursor-pointer"
                      >
                        Clear Selection
                      </button>
                      <button
                        type="button"
                        onClick={() => setShowClubModal(false)}
                        className="h-10 px-5 rounded-xl bg-[#0f3d2e] hover:bg-[#1f6b4f] text-white text-xs font-medium shadow-xs transition-all cursor-pointer"
                      >
                        Confirm
                      </button>
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* Player Classification Bottom Sheet Modal (Contained 100% inside phone display grid) */}
            {showClassificationModal && (
              <div className="absolute inset-0 z-50 flex flex-col justify-end">
                {/* Dark Backdrop Overlay */}
                <div
                  className="absolute inset-0 bg-black/40 backdrop-blur-[2px] transition-opacity animate-in fade-in duration-200"
                  onClick={() => setShowClassificationModal(false)}
                />
                {/* Bottom Sheet Card */}
                <div className={`relative z-10 bg-white rounded-t-[28px] border-t border-[#0f3d2e]/12 shadow-2xl p-5 pb-6 animate-in slide-in-from-bottom duration-200 max-h-[85%] flex flex-col w-full ${isTablet ? "" : "max-w-sm mx-auto"}`}>
                  {/* Drag Pill Handle */}
                  <div className="w-10 h-1 rounded-full bg-slate-300 mx-auto mb-3 shrink-0" />

                  {/* Header */}
                  <div className="flex items-center justify-between pb-3 border-b border-[#f1f5f9] mb-3.5 shrink-0">
                    <div>
                      <h3 className="font-serif text-[19px] font-bold text-[#0f3d2e] leading-snug">Player Classification</h3>
                      <p className="text-xs text-[#5B6B7F]">Select your tournament flight level</p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setShowClassificationModal(false)}
                      className="h-8 w-8 rounded-full bg-[#f5f1e6] border border-[#0f3d2e]/12 flex items-center justify-center text-slate-500 hover:text-slate-800 transition-colors cursor-pointer"
                    >
                      <span className="text-sm font-semibold">✕</span>
                    </button>
                  </div>

                  {/* Options List */}
                  <div className="space-y-2.5">
                    {[
                      {
                        id: "BEGINNER" as const,
                        title: "Beginner",
                        description: "New to tournament golf • Standard WHS 54.0 handicap allowance",
                        badge: null,
                      },
                      {
                        id: "AMATEUR" as const,
                        title: "Intermediate / Amateur",
                        description: "Official GHIN / USGA index • Net tournament flight play",
                        badge: null,
                      },
                      {
                        id: "PROFESSIONAL" as const,
                        title: "Professional",
                        description: "Tour Professional • Championship gross scratch competition",
                        badge: "PRO",
                      },
                    ].map((opt) => {
                      const isSelected = regClassification === opt.id;
                      return (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() => {
                            setRegClassification(opt.id);
                            if (opt.id === "BEGINNER") {
                              setRegHandicap("54.0");
                            } else if (opt.id === "AMATEUR") {
                              if (!regHandicap || Number(regHandicap) > 54) {
                                setRegHandicap("");
                              }
                            } else if (opt.id === "PROFESSIONAL") {
                              setRegHandicap("0.0");
                            }
                          }}
                          className={`w-full text-left p-3.5 rounded-xl border transition-all cursor-pointer flex items-center justify-between ${isSelected
                            ? "bg-[#f5f1e6] border-[#1f6b4f] shadow-xs"
                            : "bg-[#f5f1e6] border border-[#0f3d2e]/12 hover:bg-[#f5f1e6]/50"
                            }`}
                        >
                          <div className="min-w-0 pr-2">
                            <div className="flex items-center gap-2">
                              <span className={`text-[13.5px] font-semibold ${isSelected ? "text-[#1f6b4f]" : "text-[#0f3d2e]"}`}>
                                {opt.title}
                              </span>
                              {opt.badge && (
                                <span className="bg-[#0f3d2e] text-white text-[9px] font-bold px-1.5 py-0.5 rounded tracking-wider">
                                  {opt.badge}
                                </span>
                              )}
                            </div>
                            <p className="text-xs text-[#5B6B7F] mt-0.5 leading-normal">
                              {opt.description}
                            </p>
                          </div>
                          <div
                            className={`w-5 h-5 rounded-full border flex items-center justify-center shrink-0 ${isSelected
                              ? "border-[#1f6b4f] bg-[#0f3d2e] text-white"
                              : "border-slate-300 bg-white"
                              }`}
                          >
                            {isSelected && <Check className="h-3 w-3 stroke-[3]" />}
                          </div>
                        </button>
                      );
                    })}
                  </div>

                  {/* Footer with Confirm Selection button matching screenshot */}
                  <div className="pt-3 border-t border-[#f1f5f9] mt-3.5 flex justify-end">
                    <button
                      type="button"
                      onClick={() => {
                        if (regClassification === "BEGINNER") {
                          setRegHandicap("54.0");
                        } else if (regClassification === "AMATEUR") {
                          if (!regHandicap || Number(regHandicap) > 54) {
                            setRegHandicap("");
                          }
                        } else if (regClassification === "PROFESSIONAL") {
                          setRegHandicap("0.0");
                        }
                        setShowClassificationModal(false);
                      }}
                      className="h-10 px-5 rounded-xl bg-[#0f3d2e] hover:bg-[#1f6b4f] text-white text-xs font-semibold shadow-xs transition-all cursor-pointer"
                    >
                      Confirm Selection
                    </button>
                  </div>
                </div>
              </div>
            )}

            {/* Ultra-Modern Realistic Date of Birth Bottom Sheet (Contained 100% inside phone display grid) */}
            {showDobCalendar && (() => {
              const parts = regDob.split("/").map((p: any) => parseInt(p.trim(), 10));
              const selectedDate = parts.length === 3 && !isNaN(parts[0]) && !isNaN(parts[1]) && !isNaN(parts[2])
                ? new Date(parts[2], parts[0] - 1, parts[1])
                : null;

              const y = dobCalendarMonth.getFullYear();
              const m = dobCalendarMonth.getMonth();
              const daysInMonth = new Date(y, m + 1, 0).getDate();
              const startDay = new Date(y, m, 1).getDay();
              const today = new Date();

              const cells: (number | null)[] = [];
              for (let i = 0; i < startDay; i++) cells.push(null);
              for (let d = 1; d <= daysInMonth; d++) cells.push(d);

              return (
                <div className="absolute inset-0 z-50 flex flex-col justify-end">
                  {/* Dark Backdrop Overlay */}
                  <div
                    className="absolute inset-0 bg-black/40 backdrop-blur-[2px] transition-opacity animate-in fade-in duration-200"
                    onClick={() => setShowDobCalendar(false)}
                  />

                  {/* Bottom Sheet Card */}
                  <div className="relative z-10 bg-white rounded-t-[28px] border-t border-[#0f3d2e]/12 shadow-2xl p-5 pb-6 animate-in slide-in-from-bottom duration-200 max-h-[92%] overflow-y-auto scrollbar-hide no-scrollbar" style={{ scrollbarWidth: "none", msOverflowStyle: "none" }}>
                    {/* Drag Pill Handle */}
                    <div className="w-10 h-1 rounded-full bg-slate-300 mx-auto mb-3" />

                    {/* Header */}
                    <div className="flex items-center justify-between pb-3 border-b border-[#f1f5f9] mb-3">
                      <div>
                        <h3 className="font-serif text-[19px] font-bold text-[#0f3d2e] leading-snug">
                          Select Date of Birth
                        </h3>
                        <p className="text-[11px] text-[#64748B] mt-0.5 font-normal">
                          Choose year, month, and day
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => setShowDobCalendar(false)}
                        className="h-8 w-8 rounded-full bg-[#f5f1e6] border border-[#0f3d2e]/12 flex items-center justify-center text-slate-500 hover:text-slate-800 transition-colors cursor-pointer"
                      >
                        <span className="text-sm font-semibold">✕</span>
                      </button>
                    </div>

                    {/* Month & Year Selectors with Large, Comfortable Touch Targets */}
                    <div className="flex items-center justify-between gap-2 p-2 bg-[#f5f1e6] border border-[#0f3d2e]/12 rounded-2xl mb-3.5">
                      <button
                        type="button"
                        onClick={() => setDobCalendarMonth(new Date(y, m - 1, 1))}
                        className="h-10 w-10 rounded-xl bg-white border border-[#0f3d2e]/12 flex items-center justify-center text-slate-700 hover:text-[#1f6b4f] hover:border-[#1f6b4f] shadow-2xs transition-all cursor-pointer shrink-0"
                        title="Previous Month"
                      >
                        <ChevronLeft className="h-5 w-5 stroke-[2.5]" />
                      </button>

                      <div className="flex items-center gap-2 flex-1 justify-center min-w-0">
                        {/* Month Selector */}
                        <div className="relative flex-1 min-w-0">
                          <select
                            value={m}
                            onChange={(e) => setDobCalendarMonth(new Date(y, parseInt(e.target.value, 10), 1))}
                            className="w-full h-10 bg-white border border-[#0f3d2e]/12 rounded-xl text-[13.5px] font-medium text-[#0f3d2e] px-3 pr-7 focus:outline-hidden focus:border-[#1f6b4f] shadow-2xs cursor-pointer appearance-none truncate"
                          >
                            {[
                              "January", "February", "March", "April", "May", "June",
                              "July", "August", "September", "October", "November", "December"
                            ].map((mName, idx) => (
                              <option key={mName} value={idx}>
                                {mName}
                              </option>
                            ))}
                          </select>
                          <span className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none text-xs">
                            ▼
                          </span>
                        </div>

                        {/* Year Selector */}
                        <div className="relative w-28 shrink-0">
                          <select
                            value={y}
                            onChange={(e) => setDobCalendarMonth(new Date(parseInt(e.target.value, 10), m, 1))}
                            className="w-full h-10 bg-white border border-[#0f3d2e]/12 rounded-xl text-[13.5px] font-medium text-[#0f3d2e] px-3 pr-7 focus:outline-hidden focus:border-[#1f6b4f] shadow-2xs cursor-pointer appearance-none"
                          >
                            {Array.from({ length: 100 }, (_, i) => today.getFullYear() - i).map((yr) => (
                              <option key={yr} value={yr}>
                                {yr}
                              </option>
                            ))}
                          </select>
                          <span className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none text-xs">
                            ▼
                          </span>
                        </div>
                      </div>

                      <button
                        type="button"
                        disabled={y >= today.getFullYear() && m >= today.getMonth()}
                        onClick={() => setDobCalendarMonth(new Date(y, m + 1, 1))}
                        className={`h-10 w-10 rounded-xl bg-white border border-[#0f3d2e]/12 flex items-center justify-center shadow-2xs transition-all shrink-0 ${y >= today.getFullYear() && m >= today.getMonth()
                          ? "opacity-30 cursor-not-allowed text-slate-300"
                          : "text-slate-700 hover:text-[#1f6b4f] hover:border-[#1f6b4f] cursor-pointer"
                          }`}
                        title="Next Month"
                      >
                        <ChevronRight className="h-5 w-5 stroke-[2.5]" />
                      </button>
                    </div>

                    {/* Weekday Row */}
                    <div className="grid grid-cols-7 gap-1 mb-1 text-center">
                      {["Su", "Mo", "Tu", "We", "Th", "Fr", "Sa"].map((d) => (
                        <div key={d} className="text-[11px] font-medium text-[#8CA0BA] py-1">
                          {d}
                        </div>
                      ))}
                    </div>

                    {/* Days Grid */}
                    <div className="grid grid-cols-7 gap-1">
                      {cells.map((day, idx) => {
                        if (day === null) {
                          return <div key={`empty-${idx}`} className="h-9" />;
                        }

                        const cellDate = new Date(y, m, day);
                        const isFuture = cellDate > today;
                        const isSelected =
                          selectedDate &&
                          selectedDate.getFullYear() === y &&
                          selectedDate.getMonth() === m &&
                          selectedDate.getDate() === day;
                        const isToday =
                          today.getFullYear() === y &&
                          today.getMonth() === m &&
                          today.getDate() === day;

                        return (
                          <button
                            key={`day-${day}`}
                            type="button"
                            disabled={isFuture}
                            onClick={() => {
                              const formatted = `${String(m + 1).padStart(2, "0")} / ${String(day).padStart(2, "0")} / ${y}`;
                              setRegDob(formatted);
                              setShowDobCalendar(false);
                            }}
                            className={`h-9 rounded-xl text-[13px] font-medium transition-all flex items-center justify-center relative cursor-pointer ${isFuture
                              ? "text-slate-300 opacity-40 cursor-not-allowed"
                              : isSelected
                                ? "bg-[#0f3d2e] text-white shadow-sm font-semibold"
                                : isToday
                                  ? "text-[#1f6b4f] ring-1.5 ring-[#009A60] bg-emerald-50 hover:bg-emerald-100"
                                  : "text-[#1E293B] hover:bg-[#f5f1e6]"
                              }`}
                          >
                            {day}
                            {isToday && !isSelected && (
                              <span className="absolute bottom-1 left-1/2 -translate-x-1/2 w-1.5 h-1.5 rounded-full bg-[#0f3d2e]" />
                            )}
                          </button>
                        );
                      })}
                    </div>

                    {/* Footer Details & Confirm Action */}
                    <div className="pt-3.5 mt-3.5 border-t border-[#f1f5f9] flex items-center justify-between gap-3">
                      <div className="text-xs text-[#64748B] font-medium">
                        {selectedDate ? (
                          <span>
                            Age: <strong className="text-[#0f3d2e] font-semibold">{Math.floor((today.getTime() - selectedDate.getTime()) / (365.25 * 24 * 60 * 60 * 1000))}</strong> years
                          </span>
                        ) : (
                          <span>Select a date</span>
                        )}
                      </div>
                      <button
                        type="button"
                        onClick={() => setShowDobCalendar(false)}
                        className="h-10 px-5 rounded-xl bg-[#0f3d2e] hover:bg-[#1f6b4f] text-white text-sm font-medium shadow-sm transition-all cursor-pointer"
                      >
                        Confirm Date
                      </button>
                    </div>
                  </div>
                </div>
              );
            })()}

            {/* Country Bottom Sheet Modal */}
            {showCountryModal && (
              <div className="absolute inset-0 z-50 flex flex-col justify-end">
                <div
                  className="absolute inset-0 bg-black/40 backdrop-blur-[2px] transition-opacity animate-in fade-in duration-200"
                  onClick={() => {
                    setShowCountryModal(false);
                    setVirtualKeyboard(null);
                  }}
                />
                <div
                  className={`relative z-10 bg-white rounded-t-[28px] border-t border-[#0f3d2e]/12 shadow-2xl p-5 pb-6 animate-in slide-in-from-bottom duration-200 flex flex-col w-full ${isTablet ? "" : "max-w-sm mx-auto"} transition-all`}
                  style={{
                    marginBottom: virtualKeyboard?.isOpen ? "270px" : "0px",
                    maxHeight: virtualKeyboard?.isOpen ? "calc(100% - 280px)" : "85%",
                  }}
                >
                  <div className="w-10 h-1 rounded-full bg-slate-300 mx-auto mb-3 shrink-0" />
                  <div className="flex items-center justify-between pb-3 border-b border-[#f1f5f9] mb-3.5 shrink-0">
                    <div>
                      <h3 className="font-serif text-[19px] font-bold text-[#0f3d2e] leading-snug">Select Country</h3>
                      <p className="text-xs text-[#5B6B7F]">International & Regional Dial Codes</p>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        setShowCountryModal(false);
                        setVirtualKeyboard(null);
                      }}
                      className="h-8 w-8 rounded-full bg-[#f5f1e6] border border-[#0f3d2e]/12 flex items-center justify-center text-slate-500 hover:text-slate-800 transition-colors cursor-pointer"
                    >
                      <span className="text-sm font-semibold">✕</span>
                    </button>
                  </div>

                  {/* Search Input */}
                  <div className="relative mb-3 shrink-0">
                    <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-[#8CA0BA]" />
                    <input
                      type="text"
                      value={countrySearchQuery}
                      onFocus={() => {
                        openVirtualKeyboard({
                          phoneIndex: phoneIdx,
                          type: "text",
                          title: "Search Country",
                          queryValue: countrySearchQuery,
                          onInput: (char: any) => {
                            setCountrySearchQuery((prev: any) => {
                              const next = prev + char;
                              setVirtualKeyboard((k: any) => k ? { ...k, queryValue: next } : null);
                              return next;
                            });
                          },
                          onBackspace: () => {
                            setCountrySearchQuery((prev: any) => {
                              const next = prev.slice(0, -1);
                              setVirtualKeyboard((k: any) => k ? { ...k, queryValue: next } : null);
                              return next;
                            });
                          },
                        });
                      }}
                      onChange={(e) => {
                        const val = e.target.value;
                        setCountrySearchQuery(val);
                        setVirtualKeyboard((k: any) => k ? { ...k, queryValue: val } : null);
                      }}
                      placeholder="Search country name or dial code..."
                      className="w-full h-10 bg-[#f5f1e6] border border-[#0f3d2e]/12 focus:border-[#1f6b4f] rounded-xl pl-9 pr-3.5 text-xs font-medium text-[#0f3d2e] placeholder:text-[#8CA0BA] focus:outline-hidden"
                    />
                  </div>

                  {/* List */}
                  <div className="flex-1 overflow-y-auto space-y-1.5 pr-1 max-h-[260px] scrollbar-hide">
                    {countryList
                      .filter(
                        (c: any) =>
                          c.name.toLowerCase().includes(countrySearchQuery.toLowerCase()) ||
                          c.isoCode.toLowerCase().includes(countrySearchQuery.toLowerCase()) ||
                          c.phonecode.includes(countrySearchQuery.replace(/^\+/, ""))
                      )
                      .map((c: any) => {
                        const isSelected = regCountry === c.isoCode;
                        return (
                          <button
                            key={c.isoCode}
                            type="button"
                            onClick={() => {
                              setRegCountry(c.isoCode);
                              setRegPhoneCode(c.phonecode);
                              setRegCountryFlag(c.flag);
                              if (c.isoCode === "NG") {
                                setRegState("Lagos");
                                setRegCity("Ikeja");
                              } else {
                                const states = State.getStatesOfCountry(c.isoCode);
                                if (states.length > 0) {
                                  setRegState(states[0].name);
                                  const cities = City.getCitiesOfState(c.isoCode, states[0].isoCode);
                                  setRegCity(cities.length > 0 ? cities[0].name : states[0].name);
                                } else {
                                  setRegState(c.name);
                                  setRegCity(c.name);
                                }
                              }
                              setShowCountryModal(false);
                            }}
                            className={`w-full p-3 rounded-xl border text-left flex items-center justify-between transition-all cursor-pointer ${isSelected
                              ? "bg-[#f5f1e6] border-[#1f6b4f] shadow-xs"
                              : "bg-[#f5f1e6] border border-[#0f3d2e]/12 hover:bg-[#f5f1e6]/50"
                              }`}
                          >
                            <div className="flex items-center gap-3">
                              <CountryFlag iso={c.isoCode} className="w-6 h-[18px]" />
                              <div>
                                <p className={`text-sm font-semibold ${isSelected ? "text-[#1f6b4f]" : "text-[#0f3d2e]"}`}>
                                  {c.name}
                                </p>
                                <p className="text-xs text-[#5B6B7F]">+{c.phonecode} • {c.isoCode}</p>
                              </div>
                            </div>
                            {isSelected && (
                              <div className="w-5 h-5 rounded-full bg-[#0f3d2e] text-white flex items-center justify-center shrink-0">
                                <Check className="h-3 w-3 stroke-[3]" />
                              </div>
                            )}
                          </button>
                        );
                      })}
                  </div>
                </div>
              </div>
            )}

            {/* Nigerian State Bottom Sheet Modal */}
            {showStateModal && (
              <div className="absolute inset-0 z-50 flex flex-col justify-end">
                <div
                  className="absolute inset-0 bg-black/40 backdrop-blur-[2px] transition-opacity animate-in fade-in duration-200"
                  onClick={() => {
                    setShowStateModal(false);
                    setVirtualKeyboard(null);
                  }}
                />
                <div
                  className={`relative z-10 bg-white rounded-t-[28px] border-t border-[#0f3d2e]/12 shadow-2xl p-5 pb-6 animate-in slide-in-from-bottom duration-200 flex flex-col w-full ${isTablet ? "" : "max-w-sm mx-auto"} transition-all`}
                  style={{
                    marginBottom: virtualKeyboard?.isOpen ? "270px" : "0px",
                    maxHeight: virtualKeyboard?.isOpen ? "calc(100% - 280px)" : "85%",
                  }}
                >
                  <div className="w-10 h-1 rounded-full bg-slate-300 mx-auto mb-3 shrink-0" />
                  <div className="flex items-center justify-between pb-3 border-b border-[#f1f5f9] mb-3.5 shrink-0">
                    <div>
                      <h3 className="font-serif text-[19px] font-bold text-[#0f3d2e] leading-snug">Select State</h3>
                      <p className="text-xs text-[#5B6B7F]">
                        {regCountry === "NG"
                          ? "Nigerian States & Federal Capital Territory"
                          : `States / Regions of ${countryList.find((c: any) => c.isoCode === regCountry)?.name || regCountry}`}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        setShowStateModal(false);
                        setVirtualKeyboard(null);
                      }}
                      className="h-8 w-8 rounded-full bg-[#f5f1e6] border border-[#0f3d2e]/12 flex items-center justify-center text-slate-500 hover:text-slate-800 transition-colors cursor-pointer"
                    >
                      <span className="text-sm font-semibold">✕</span>
                    </button>
                  </div>

                  {/* Search Input */}
                  <div className="relative mb-3 shrink-0">
                    <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-[#8CA0BA]" />
                    <input
                      type="text"
                      value={stateSearchQuery}
                      onFocus={() => {
                        openVirtualKeyboard({
                          phoneIndex: phoneIdx,
                          type: "text",
                          title: "Search State",
                          queryValue: stateSearchQuery,
                          onInput: (char: any) => {
                            setStateSearchQuery((prev: any) => {
                              const next = prev + char;
                              setVirtualKeyboard((k: any) => k ? { ...k, queryValue: next } : null);
                              return next;
                            });
                          },
                          onBackspace: () => {
                            setStateSearchQuery((prev: any) => {
                              const next = prev.slice(0, -1);
                              setVirtualKeyboard((k: any) => k ? { ...k, queryValue: next } : null);
                              return next;
                            });
                          },
                        });
                      }}
                      onChange={(e) => {
                        const val = e.target.value;
                        setStateSearchQuery(val);
                        setVirtualKeyboard((k: any) => k ? { ...k, queryValue: val } : null);
                      }}
                      placeholder="Search states..."
                      className="w-full h-10 bg-[#f5f1e6] border border-[#0f3d2e]/12 focus:border-[#1f6b4f] rounded-xl pl-9 pr-3.5 text-xs font-medium text-[#0f3d2e] placeholder:text-[#8CA0BA] focus:outline-hidden"
                    />
                  </div>

                  {/* List */}
                  <div className="flex-1 overflow-y-auto space-y-1.5 pr-1 max-h-[260px] scrollbar-hide">
                    {(regCountry === "NG"
                      ? getNigerianStates()
                      : State.getStatesOfCountry(regCountry).map((s) => ({ value: s.name, label: s.name }))
                    )
                      .filter((s) => s.label.toLowerCase().includes(stateSearchQuery.toLowerCase()))
                      .map((s) => {
                        const isSelected = regState === s.value;
                        return (
                          <button
                            key={s.value}
                            type="button"
                            onClick={() => {
                              setRegState(s.value);
                              if (regCountry === "NG") {
                                const lgas = NIGERIAN_STATES_LGAS[s.value] || [];
                                if (lgas.length > 0) {
                                  setRegCity(lgas[0]);
                                }
                              } else {
                                const countryStates = State.getStatesOfCountry(regCountry);
                                const matchedState = countryStates.find((st) => st.name === s.value);
                                const cities = matchedState
                                  ? City.getCitiesOfState(regCountry, matchedState.isoCode)
                                  : [];
                                setRegCity(cities.length > 0 ? cities[0].name : s.value);
                              }
                              setShowStateModal(false);
                            }}
                            className={`w-full p-3 rounded-xl border text-left flex items-center justify-between transition-all cursor-pointer ${isSelected
                              ? "bg-[#f5f1e6] border-[#1f6b4f] shadow-xs"
                              : "bg-[#f5f1e6] border border-[#0f3d2e]/12 hover:bg-[#f5f1e6]/50"
                              }`}
                          >
                            <p className={`text-sm font-semibold ${isSelected ? "text-[#1f6b4f]" : "text-[#0f3d2e]"}`}>
                              {s.label}
                            </p>
                            {isSelected && (
                              <div className="w-5 h-5 rounded-full bg-[#0f3d2e] text-white flex items-center justify-center shrink-0">
                                <Check className="h-3 w-3 stroke-[3]" />
                              </div>
                            )}
                          </button>
                        );
                      })}
                  </div>
                </div>
              </div>
            )}

            {/* City / LGA Bottom Sheet Modal */}
            {showCityModal && (
              <div className="absolute inset-0 z-50 flex flex-col justify-end">
                <div
                  className="absolute inset-0 bg-black/40 backdrop-blur-[2px] transition-opacity animate-in fade-in duration-200"
                  onClick={() => {
                    setShowCityModal(false);
                    setVirtualKeyboard(null);
                  }}
                />
                <div
                  className={`relative z-10 bg-white rounded-t-[28px] border-t border-[#0f3d2e]/12 shadow-2xl p-5 pb-6 animate-in slide-in-from-bottom duration-200 flex flex-col w-full ${isTablet ? "" : "max-w-sm mx-auto"} transition-all`}
                  style={{
                    marginBottom: virtualKeyboard?.isOpen ? "270px" : "0px",
                    maxHeight: virtualKeyboard?.isOpen ? "calc(100% - 280px)" : "85%",
                  }}
                >
                  <div className="w-10 h-1 rounded-full bg-slate-300 mx-auto mb-3 shrink-0" />
                  <div className="flex items-center justify-between pb-3 border-b border-[#f1f5f9] mb-3.5 shrink-0">
                    <div>
                      <h3 className="font-serif text-[19px] font-bold text-[#0f3d2e] leading-snug">Select City / LGA</h3>
                      <p className="text-xs text-[#5B6B7F]">
                        {regCountry === "NG"
                          ? `Local Government Areas in ${regState} State`
                          : `Cities in ${regState}, ${countryList.find((c: any) => c.isoCode === regCountry)?.name || regCountry}`}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        setShowCityModal(false);
                        setVirtualKeyboard(null);
                      }}
                      className="h-8 w-8 rounded-full bg-[#f5f1e6] border border-[#0f3d2e]/12 flex items-center justify-center text-slate-500 hover:text-slate-800 transition-colors cursor-pointer"
                    >
                      <span className="text-sm font-semibold">✕</span>
                    </button>
                  </div>

                  {/* Search Input */}
                  <div className="relative mb-3 shrink-0">
                    <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-[#8CA0BA]" />
                    <input
                      type="text"
                      value={citySearchQuery}
                      onFocus={() => {
                        openVirtualKeyboard({
                          phoneIndex: phoneIdx,
                          type: "text",
                          title: "Search City",
                          queryValue: citySearchQuery,
                          onInput: (char: any) => {
                            setCitySearchQuery((prev: any) => {
                              const next = prev + char;
                              setVirtualKeyboard((k: any) => k ? { ...k, queryValue: next } : null);
                              return next;
                            });
                          },
                          onBackspace: () => {
                            setCitySearchQuery((prev: any) => {
                              const next = prev.slice(0, -1);
                              setVirtualKeyboard((k: any) => k ? { ...k, queryValue: next } : null);
                              return next;
                            });
                          },
                        });
                      }}
                      onChange={(e) => {
                        const val = e.target.value;
                        setCitySearchQuery(val);
                        setVirtualKeyboard((k: any) => k ? { ...k, queryValue: val } : null);
                      }}
                      placeholder={`Search in ${regState}...`}
                      className="w-full h-10 bg-[#f5f1e6] border border-[#0f3d2e]/12 focus:border-[#1f6b4f] rounded-xl pl-9 pr-3.5 text-xs font-medium text-[#0f3d2e] placeholder:text-[#8CA0BA] focus:outline-hidden"
                    />
                  </div>

                  {/* List */}
                  <div className="flex-1 overflow-y-auto space-y-1.5 pr-1 max-h-[260px] scrollbar-hide">
                    {(regCountry === "NG"
                      ? getNigerianLGAs(regState)
                      : (() => {
                        const countryStates = State.getStatesOfCountry(regCountry);
                        const matchedState = countryStates.find((st) => st.name === regState);
                        const cities = matchedState
                          ? City.getCitiesOfState(regCountry, matchedState.isoCode)
                          : [];
                        return cities.length > 0
                          ? cities.map((c) => ({ value: c.name, label: c.name }))
                          : [{ value: regState, label: regState }];
                      })()
                    )
                      .filter((c) => c.label.toLowerCase().includes(citySearchQuery.toLowerCase()))
                      .map((c) => {
                        const isSelected = regCity === c.value;
                        return (
                          <button
                            key={c.value}
                            type="button"
                            onClick={() => {
                              setRegCity(c.value);
                              setShowCityModal(false);
                            }}
                            className={`w-full p-3 rounded-xl border text-left flex items-center justify-between transition-all cursor-pointer ${isSelected
                              ? "bg-[#f5f1e6] border-[#1f6b4f] shadow-xs"
                              : "bg-[#f5f1e6] border border-[#0f3d2e]/12 hover:bg-[#f5f1e6]/50"
                              }`}
                          >
                            <div>
                              <p className={`text-sm font-semibold ${isSelected ? "text-[#1f6b4f]" : "text-[#0f3d2e]"}`}>
                                {c.label}
                              </p>
                              <p className="text-xs text-[#5B6B7F]">
                                {regState}, {countryList.find((cntry: any) => cntry.isoCode === regCountry)?.name || regCountry}
                              </p>
                            </div>
                            {isSelected && (
                              <div className="w-5 h-5 rounded-full bg-[#0f3d2e] text-white flex items-center justify-center shrink-0">
                                <Check className="h-3 w-3 stroke-[3]" />
                              </div>
                            )}
                          </button>
                        );
                      })}
                  </div>
                </div>
              </div>
            )}
          </div>
        )}
    </>
  );
}
