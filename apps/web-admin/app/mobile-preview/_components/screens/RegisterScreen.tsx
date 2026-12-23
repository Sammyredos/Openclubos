"use client";

import React, { useState, useRef, useEffect, useMemo, useCallback } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { formatHandicap, formatPlayerName, formatRegistrationCode, isAmateurOnlyTournament, normalizeTournamentDivisions } from "@/lib/utils";
import { CountryFlag } from "../CountryFlag";
import { SmartImage, resolveMediaUrl } from "@/components/ui/smart-image";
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
  ArrowLeftIcon as SolidArrowLeft,
  ArrowRightIcon as SolidArrowRight,
  EyeIcon as SolidEye,
  EyeSlashIcon as SolidEyeSlash,
  CheckCircleIcon as SolidCheckCircle,
  CameraIcon as SolidCamera,
  CalendarIcon as SolidCalendar,
  MagnifyingGlassIcon as SolidSearch,
  FlagIcon as SolidFlag,
  TrophyIcon as SolidTrophy,
  SparklesIcon as SolidSparkles,
  MapPinIcon as SolidMapPin,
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

  const [regLiveScoreAlerts, setRegLiveScoreAlerts] = useState(true);

  const step1Hint = !regFirstName.trim() || !regLastName.trim()
    ? "Add your first and last name to continue."
    : !regEmail.includes("@") || !regEmail.includes(".")
      ? "Enter a valid email address to continue."
      : regPassword.length < 8 || calcPasswordStrength(regPassword) < 4
        ? "Create a strong password (8+ chars, uppercase, number & symbol)."
        : regPassword !== regConfirmPassword
          ? "Confirm your password to continue."
          : "";

  const step2Hint = !regClassification
    ? "Choose how you'd describe your game to continue."
    : !regHomeClub
      ? "Select your home golf club to continue."
      : !regGender
        ? "Select your gender to continue."
        : !regDob
          ? "Select your date of birth to continue."
          : "";

  const step3Hint = !isRegStep3Valid
    ? "Enter a valid mobile number and location to continue."
    : "";

  return (
    <>
      {targetScreen === "register" && (
        <div className="h-full bg-[#f5f1e6] text-[#0F3D2E] flex flex-col overflow-hidden relative">
          {/* Top Header Navigation (UX Pilot 4-Step Auth Bar) */}
          <div className="px-6 pt-4 pb-2 bg-[#f5f1e6] shrink-0 z-10">
            <div className="w-full max-w-sm mx-auto space-y-3">
              <div className="min-h-[38px] flex items-center justify-between">
                <button
                  type="button"
                  onClick={handleRegPrev}
                  className="h-[38px] w-[38px] rounded-full border border-[#E5E1D8] bg-white flex items-center justify-center text-[#0F3D2E] hover:bg-[#F2EFE7] active:scale-95 transition-all cursor-pointer shrink-0"
                  title="Back"
                  aria-label="Back"
                >
                  <SolidArrowLeft className="h-4.5 w-4.5 text-[#0F3D2E]" />
                </button>

                <div className="flex items-center gap-2">
                  {incomingReferrer && (
                    <span className="text-[10px] font-bold text-[#1F6B4F] bg-[#E8F5ED] px-2.5 py-1 rounded-full truncate max-w-[140px] capitalize">
                      Invited by {incomingReferrer.split("-")[0]}
                    </span>
                  )}
                  <span className="inline-flex items-center rounded-full bg-[#c9f26b] border border-[#0f3d2e]/10 px-3 py-1 text-[10.5px] font-bold uppercase tracking-[0.06em] text-[#0F3D2E]">
                    Step {Math.min(regStep, 3)} of 4
                  </span>
                </div>
              </div>

              {/* 4-Segment Progress Bar (Step 4 = VerifyScreen) */}
              <div className="grid grid-cols-4 gap-1.5">
                {[1, 2, 3, 4].map((step) => (
                  <div
                    key={step}
                    className={`h-[3px] rounded-full transition-colors duration-300 ${
                      step <= regStep ? "bg-[#0F3D2E]" : "bg-[#E5E1D8]"
                    }`}
                  />
                ))}
              </div>
            </div>
          </div>

          {/* Step Content (Scrollable with regScrollRef) */}
          <div
            ref={regScrollRef}
            className="flex-1 overflow-y-auto px-6 pt-3 pb-6 space-y-4 scrollbar-hide no-scrollbar"
            style={{ scrollbarWidth: "none", msOverflowStyle: "none", paddingBottom: virtualKeyboard?.isOpen ? "320px" : "24px" }}
          >
            <div className="w-full max-w-sm mx-auto space-y-4">
              {/* --- STEP 1: CREATE YOUR ACCOUNT --- */}
              {regStep === 1 && (
                <div className="space-y-4">
                  <div className="space-y-1.5">
                    <h1 className="text-[25px] font-bold tracking-[-0.02em] text-[#0F3D2E] leading-[1.15]">
                      Create your account
                    </h1>
                    <p className="text-[13.5px] text-[#6E756F] leading-[1.45] font-normal">
                      Just a few details to start. You can complete your golf profile next.
                    </p>
                  </div>

                  {/* Google Sign Up Button */}
                  <button
                    type="button"
                    onClick={() => showToast("Google Sign-In ready for Player accounts.")}
                    className="w-full h-12 px-4 rounded-[14px] border border-[#E5E1D8] hover:border-[#D2CCC0] bg-white hover:bg-[#f5f1e6] transition-all flex items-center justify-center gap-2.5 text-[14px] font-semibold text-[#111814] cursor-pointer"
                  >
                    <span className="text-[15px] font-bold text-[#111814] leading-none">G</span>
                    <span>Continue with Google</span>
                  </button>

                  {/* Divider */}
                  <div className="flex items-center gap-3">
                    <div className="flex-1 h-px bg-[#E8E4DC]" />
                    <span className="text-[10px] font-semibold tracking-[0.08em] text-[#8B918B] uppercase">
                      OR WITH EMAIL
                    </span>
                    <div className="flex-1 h-px bg-[#E8E4DC]" />
                  </div>

                  {/* First Name */}
                  <div>
                    <label className="text-[13px] font-semibold text-[#11221B] block mb-1.5">First Name</label>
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
                      className="w-full h-12 bg-white border border-[#E5E1D8] hover:border-[#D2CCC0] focus:bg-white focus:border-[#0F3D2E] focus:ring-2 focus:ring-[#0F3D2E]/10 rounded-[14px] px-3.5 text-[13.5px] leading-normal font-normal text-[#0f3d2e] placeholder:text-[#9B9A92] placeholder:font-normal focus:outline-hidden transition-all"
                    />
                  </div>

                  {/* Last Name */}
                  <div>
                    <label className="text-[13px] font-semibold text-[#11221B] block mb-1.5">Last Name</label>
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
                      className="w-full h-12 bg-white border border-[#E5E1D8] hover:border-[#D2CCC0] focus:bg-white focus:border-[#0F3D2E] focus:ring-2 focus:ring-[#0F3D2E]/10 rounded-[14px] px-3.5 text-[13.5px] leading-normal font-normal text-[#0f3d2e] placeholder:text-[#9B9A92] placeholder:font-normal focus:outline-hidden transition-all"
                    />
                  </div>

                  {/* Email Address */}
                  <div>
                    <div className="flex items-center justify-between mb-1.5">
                      <label className="text-[13px] font-semibold text-[#11221B] block">Email Address</label>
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
                        className={`w-full h-12 rounded-xl px-3.5 text-[13.5px] leading-normal font-normal text-[#0f3d2e] placeholder:text-[#9B9A92] placeholder:font-normal focus:outline-hidden transition-all ${regEmailError
                          ? "bg-rose-50/60 border-2 border-rose-400 focus:border-rose-500 focus:ring-2 focus:ring-rose-500/20"
                          : "bg-white border border-[#0f3d2e]/12 focus:border-[#1f6b4f] focus:ring-2 focus:ring-[#009A60]/20"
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
                    <label className="text-[13px] font-semibold text-[#11221B] block mb-1.5">Password</label>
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
                        className="w-full h-12 bg-white border border-[#E5E1D8] hover:border-[#D2CCC0] focus:bg-white focus:border-[#0F3D2E] focus:ring-2 focus:ring-[#0F3D2E]/10 rounded-[14px] px-3.5 pr-10 text-[13.5px] leading-normal font-normal text-[#0f3d2e] placeholder:text-[#9B9A92] placeholder:font-normal focus:outline-hidden transition-all"
                      />
                      <button
                        type="button"
                        onClick={() => setRegShowPassword(!regShowPassword)}
                        className="absolute right-3 top-1/2 -translate-y-1/2 text-[#8CA0BA] hover:text-[#5B6B7F] cursor-pointer"
                      >
                        {regShowPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                      </button>
                    </div>

                    {/* Password Strength Indicator (UX Pilot 4-Segment Bar + 3 Sand Chips) */}
                    <div className="space-y-2 mt-2.5">
                      <div className="grid grid-cols-4 gap-1.5">
                        {[1, 2, 3, 4].map((bar) => {
                          const strength = calcPasswordStrength(regPassword);
                          return (
                            <div
                              key={bar}
                              className={`h-[3px] rounded-full transition-colors duration-300 ${bar <= strength ? "bg-[#0F3D2E]" : "bg-[#E5E1D8]"
                                }`}
                            />
                          );
                        })}
                      </div>
                      <div className="flex flex-wrap gap-1.5">
                        {[
                          { label: "8+ characters", ok: regPassword.length >= 8 },
                          { label: "A number", ok: /\d/.test(regPassword) },
                          { label: "A symbol", ok: /[^A-Za-z0-9]/.test(regPassword) },
                        ].map((chip) => (
                          <span
                            key={chip.label}
                            className={`px-2.5 py-1 rounded-full text-[11px] font-medium transition-colors ${
                              chip.ok
                                ? "bg-[#c9f26b]/55 border border-[#0f3d2e]/12 text-[#0F3D2E] font-semibold"
                                : "bg-[#F0EDE4] text-[#5E6660]"
                            }`}
                          >
                            {chip.label}
                          </span>
                        ))}
                      </div>
                    </div>
                  </div>

                  {/* Confirm Password */}
                  <div>
                    <label className="text-[13px] font-semibold text-[#11221B] block mb-1.5">Confirm password</label>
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
                        placeholder="Re-enter your password"
                        className={`w-full h-12 rounded-[14px] px-4 pr-11 text-[14px] leading-normal font-normal text-[#0F3D2E] placeholder:text-[#9B9A92] focus:outline-hidden transition-all ${
                          regConfirmPassword && regConfirmPassword !== regPassword
                            ? "bg-rose-50/50 border-2 border-rose-400 focus:border-rose-500 focus:ring-2 focus:ring-rose-500/20"
                            : "bg-white border border-[#E5E1D8] hover:border-[#D2CCC0] focus:bg-white focus:border-[#0F3D2E] focus:ring-2 focus:ring-[#0F3D2E]/10"
                        }`}
                      />
                      {regConfirmPassword && regConfirmPassword === regPassword ? (
                        <div className="absolute right-3.5 top-1/2 -translate-y-1/2 text-[#1F6B4F]">
                          <SolidCheckCircle className="h-4.5 w-4.5" />
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setRegShowConfirm(!regShowConfirm)}
                          className="absolute right-3.5 top-1/2 -translate-y-1/2 text-[#5E6660] hover:text-[#0F3D2E] cursor-pointer"
                        >
                          {regShowConfirm ? <SolidEyeSlash className="h-4 w-4" /> : <SolidEye className="h-4 w-4" />}
                        </button>
                      )}
                    </div>
                    {regConfirmPassword && regConfirmPassword !== regPassword && (
                      <p className="text-[12.5px] text-rose-600 font-medium text-left mt-1.5 animate-in fade-in duration-150">
                        Passwords do not match.
                      </p>
                    )}
                  </div>

                  {/* Sign In Link */}
                  <div className="text-center pt-1 pb-2">
                    <span className="text-[13px] text-[#6E756F] font-normal">
                      Already a member?{" "}
                    </span>
                    <button
                      type="button"
                      onClick={() => switchScreen("login")}
                      className="text-[13px] font-semibold text-[#0F3D2E] underline underline-offset-2 hover:text-[#1F6B4F] cursor-pointer"
                    >
                      Sign in
                    </button>
                  </div>
                </div>
              )}

              {/* --- STEP 2: YOUR GOLF PROFILE --- */}
              {regStep === 2 && (
                <div className="space-y-4">
                  <div className="space-y-1.5">
                    <h1 className="text-[25px] font-bold tracking-[-0.02em] text-[#0F3D2E] leading-[1.15]">
                      Your golf profile
                    </h1>
                    <p className="text-[13.5px] text-[#6E756F] leading-[1.45] font-normal">
                      Committees use this to set your flight and course handicap.
                    </p>
                  </div>

                  {/* Player Level Stacked Radio Cards (UX Pilot Step 2 — Exact Seedling, Golf Ball on Tee & Trophy Solid Icons) */}
                  <div>
                    <label className="text-[13px] font-semibold text-[#11221B] block mb-2">
                      How would you describe your game?
                    </label>
                    <div className="space-y-2.5" role="radiogroup" aria-label="Player level">
                      {(
                        [
                          {
                            value: "BEGINNER",
                            title: "Beginner",
                            subtitle: "New to golf · Starts at 54.0 WHS handicap",
                            iconKind: "seedling",
                          },
                          {
                            value: "AMATEUR",
                            title: "Club golfer",
                            subtitle: "Amateur golfer · Official handicap 0.0 – 54.0",
                            iconKind: "golf-tee",
                          },
                          {
                            value: "PROFESSIONAL",
                            title: "Professional",
                            subtitle: "Touring or Club Pro · Scratch (0.0)",
                            iconKind: "trophy",
                          },
                        ] as const
                      ).map((opt) => {
                        const selected = regClassification === opt.value;
                        return (
                          <button
                            key={opt.value}
                            type="button"
                            role="radio"
                            aria-checked={selected}
                            onClick={() => {
                              setRegClassification(opt.value);
                              if (opt.value === "BEGINNER") setRegHandicap("54.0");
                              else if (opt.value === "PROFESSIONAL") setRegHandicap("0.0");
                              else if (regHandicap === "54.0" || regHandicap === "0.0") setRegHandicap("");
                            }}
                            className={`w-full rounded-[16px] p-3.5 flex items-center justify-between gap-3 text-left transition-all cursor-pointer ${
                              selected
                                ? "bg-[#c9f26b]/20 border-[1.5px] border-[#0F3D2E]"
                                : "bg-white border border-[#E5E1D8] hover:border-[#0F3D2E]/30"
                            }`}
                          >
                            <div className="flex items-center gap-3 min-w-0">
                              <div
                                className={`w-9 h-9 rounded-[11px] flex items-center justify-center shrink-0 ${
                                  selected
                                    ? "bg-[#E0EFE6] text-[#0F3D2E]"
                                    : "bg-[#c9f26b] border border-[#0f3d2e]/10 text-[#0F3D2E]"
                                }`}
                              >
                                {opt.iconKind === "seedling" ? (
                                  /* Solid Seedling / Sprout Icon (matches UX Pilot Step 2 Beginner) */
                                  <svg viewBox="0 0 512 512" className="w-4.5 h-4.5 fill-current" aria-hidden="true">
                                    <path d="M512 32c0 113.6-84.6 207.5-194.2 222c-7.1-53.4-30.6-101.6-65.3-139.3C290.8 46.3 364 0 448 0l32 0c17.7 0 32 14.3 32 32zM0 96C0 78.3 14.3 64 32 64l32 0c123.7 0 224 100.3 224 224l0 32 0 160c0 17.7-14.3 32-32 32s-32-14.3-32-32l0-160C100.3 320 0 219.7 0 96z" />
                                  </svg>
                                ) : opt.iconKind === "golf-tee" ? (
                                  /* Solid Golf Ball on Tee Icon (matches UX Pilot Step 2 Club Golfer) */
                                  <svg viewBox="0 0 384 512" className="w-4.5 h-4.5 fill-current" aria-hidden="true">
                                    <path d="M192 320A160 160 0 1 0 192 0a160 160 0 1 0 0 320zm-80-176a16 16 0 1 1 32 0 16 16 0 1 1 -32 0zm48-48a16 16 0 1 1 32 0 16 16 0 1 1 -32 0zm48 48a16 16 0 1 1 32 0 16 16 0 1 1 -32 0zM97.4 334.6c-7.8-6.6-19.5-5.6-26.1 2.2s-5.6 19.5 2.2 26.1c33.2 28.2 74.1 45.2 118.5 48.2V480c0 17.7 14.3 32 32 32s32-14.3 32-32V411.1c44.4-3 85.3-20 118.5-48.2c7.8-6.6 8.8-18.3 2.2-26.1s-18.3-8.8-26.1-2.2C280.1 359.7 238.1 376 192 376s-88.1-16.3-94.6-41.4z" />
                                  </svg>
                                ) : (
                                  <SolidTrophy className="w-4.5 h-4.5" />
                                )}
                              </div>
                              <div className="min-w-0">
                                <p className="text-[14px] font-semibold text-[#0F3D2E] leading-tight">
                                  {opt.title}
                                </p>
                                <p className="text-[12px] text-[#6E756F] mt-0.5 leading-snug">
                                  {opt.subtitle}
                                </p>
                              </div>
                            </div>
                            <span
                              className={`w-[22px] h-[22px] rounded-full flex items-center justify-center shrink-0 transition-colors ${
                                selected
                                  ? "bg-[#0F3D2E] text-white"
                                  : "border-[1.5px] border-[#D2CCC0] bg-transparent"
                              }`}
                            >
                              {selected && <Check className="w-3 h-3 stroke-[3]" />}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* Conditional Official Handicap Index (Only for Beginner or Intermediate / Amateur; display: none for Professional) */}
                  {(regClassification === "BEGINNER" || regClassification === "AMATEUR") && (
                    <div>
                      <div className="flex items-center justify-between mb-1.5">
                        <label className="text-[13px] font-semibold text-[#11221B]">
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
                          placeholder={regClassification === "BEGINNER" ? "54.0" : "e.g. 12.4 (0 – 54)"}
                          className={`w-full h-12 rounded-[14px] px-4 pr-14 text-[14px] leading-normal font-medium transition-all ${regClassification === "BEGINNER"
                            ? "bg-[#EFECE3] border border-transparent text-[#6E756F] cursor-not-allowed select-none"
                            : "bg-white border border-[#E5E1D8] hover:border-[#D2CCC0] text-[#0F3D2E] focus:bg-white focus:border-[#0F3D2E] focus:ring-2 focus:ring-[#0F3D2E]/10 placeholder:text-[#9B9A92] focus:outline-hidden"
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
                    <label className="text-[13px] font-semibold text-[#11221B] block mb-1.5">
                      Home golf club <span className="text-rose-500">*</span>
                    </label>
                    <div className="relative">
                      <SolidSearch className="h-4 w-4 text-[#8B918B] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                      <input
                        type="text"
                        readOnly
                        value={regHomeClub}
                        onClick={() => {
                          setClubSearchQuery(regHomeClub);
                          setShowClubModal(true);
                        }}
                        placeholder="Search your club"
                        className="w-full h-12 bg-white border border-[#E5E1D8] hover:border-[#D2CCC0] focus:bg-white focus:border-[#0F3D2E] focus:ring-2 focus:ring-[#0F3D2E]/10 rounded-[14px] pl-10 pr-4 text-[14px] leading-normal font-normal text-[#0F3D2E] placeholder:text-[#9B9A92] focus:outline-hidden transition-all cursor-pointer select-none"
                      />
                    </div>
                  </div>

                  {/* Gender Side-by-Side Pills (UX Pilot Step 2) */}
                  <div>
                    <label className="text-[13px] font-semibold text-[#11221B] block mb-1.5">Gender</label>
                    <div className="grid grid-cols-2 gap-2.5">
                      {(
                        [
                          { value: "MALE", label: "Male" },
                          { value: "FEMALE", label: "Female" },
                        ] as const
                      ).map((g) => {
                        const active = regGender === g.value;
                        return (
                          <button
                            key={g.value}
                            type="button"
                            onClick={() => setRegGender(g.value)}
                            className={`h-12 rounded-[14px] text-[14px] font-semibold transition-all cursor-pointer flex items-center justify-center ${
                              active
                                ? "bg-[#c9f26b]/20 border-[1.5px] border-[#0F3D2E] text-[#0F3D2E]"
                                : "bg-white border border-[#E5E1D8] text-[#11221B] hover:border-[#0F3D2E]/30"
                            }`}
                          >
                            {g.label}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* Date of Birth */}
                  <div>
                    <label className="text-[13px] font-semibold text-[#11221B] block mb-1.5">Date of birth</label>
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
                        placeholder="dd/mm/yyyy"
                        className="w-full h-12 bg-white border border-[#E5E1D8] hover:border-[#D2CCC0] focus:bg-white focus:border-[#0F3D2E] focus:ring-2 focus:ring-[#0F3D2E]/10 rounded-[14px] px-4 pr-10 text-[14px] leading-normal font-normal text-[#0F3D2E] placeholder:text-[#9B9A92] focus:outline-hidden transition-all cursor-pointer select-none"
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
                        className="absolute right-3.5 top-1/2 -translate-y-1/2 text-[#5E6660] hover:text-[#0F3D2E] transition-colors cursor-pointer"
                      >
                        <SolidCalendar className="h-4 w-4" />
                      </button>
                    </div>
                    <p className="text-[11.5px] text-[#8B918B] mt-1">
                      Used only to confirm junior or senior flights.
                    </p>
                  </div>
                </div>
              )}

              {/* --- STEP 3: CONTACT & ALERTS --- */}
              {regStep === 3 && (
                <div className="space-y-4">
                  <div className="space-y-1.5">
                    <h1 className="text-[25px] font-bold tracking-[-0.02em] text-[#0F3D2E] leading-[1.15]">
                      Contact and alerts
                    </h1>
                    <p className="text-[13.5px] text-[#6E756F] leading-[1.45] font-normal">
                      We use your number for tee times, pairings, and live course updates.
                    </p>
                  </div>

                  {/* Dashed Photo Upload Card (matching UX Pilot Step 3) */}
                  <div>
                    <input
                      ref={avatarInputRef}
                      type="file"
                      accept="image/*"
                      className="hidden"
                      onChange={handleAvatarChange}
                    />
                    <div className="rounded-[16px] border border-dashed border-[#D8D3C8] bg-[#f5f1e6] p-3.5 flex items-center justify-between gap-3">
                      <div className="flex items-center gap-3 min-w-0">
                        <div
                          onClick={() => avatarInputRef.current?.click()}
                          className="w-12 h-12 rounded-full bg-[#c9f26b] border border-[#0f3d2e]/10 flex items-center justify-center text-[#0F3D2E] shrink-0 overflow-hidden cursor-pointer"
                        >
                          {regAvatar ? (
                            <img
                              src={regAvatar}
                              alt="Player Headshot"
                              className="w-full h-full object-cover"
                            />
                          ) : (
                            <SolidCamera className="h-5 w-5 text-[#0F3D2E]" />
                          )}
                        </div>
                        <div className="min-w-0">
                          <p className="text-[13px] font-semibold text-[#11221B] leading-tight">
                            {regAvatar ? "Player photo added" : "Add a photo (optional)"}
                          </p>
                          <p className="text-[11.5px] text-[#8B918B] leading-snug">
                            Shown on the leaderboard · Auto-resized
                          </p>
                        </div>
                      </div>
                      <div className="flex items-center gap-1.5 shrink-0">
                        <button
                          type="button"
                          onClick={() => avatarInputRef.current?.click()}
                          className="h-9 px-3.5 rounded-full bg-white border border-[#0f3d2e]/15 hover:border-[#0f3d2e]/30 hover:bg-[#fffdf7] text-[#0F3D2E] text-[12.5px] font-semibold transition-colors cursor-pointer"
                        >
                          {regAvatar ? "Change" : "Upload"}
                        </button>
                        {regAvatar && (
                          <button
                            type="button"
                            onClick={() => {
                              setRegAvatar(null);
                              if (avatarInputRef.current) avatarInputRef.current.value = "";
                            }}
                            className="h-9 w-9 rounded-full bg-rose-50 border border-rose-200 hover:bg-rose-100 hover:border-rose-300 text-rose-600 flex items-center justify-center transition-colors cursor-pointer text-xs font-bold"
                            title="Remove Photo"
                          >
                            ✕
                          </button>
                        )}
                      </div>
                    </div>
                  </div>

                  {/* Mobile Phone Number */}
                  <div>
                    <div className="flex items-center justify-between mb-1.5">
                      <label className="text-[13px] font-semibold text-[#11221B] block">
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
                        className="h-12 px-3 bg-white border border-[#E5E1D8] hover:border-[#D2CCC0] rounded-[14px] flex items-center justify-center gap-2 text-xs font-semibold text-[#0f3d2e] shrink-0 transition-all cursor-pointer"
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
                        className={`flex-1 h-12 rounded-[14px] px-4 text-[14px] leading-normal font-normal text-[#0F3D2E] placeholder:text-[#9B9A92] focus:outline-hidden transition-all ${regPhoneError
                          ? "bg-rose-50/60 border-2 border-rose-400 focus:border-rose-500 focus:ring-2 focus:ring-rose-500/20"
                          : "bg-white border border-[#E5E1D8] hover:border-[#D2CCC0] focus:bg-white focus:border-[#0F3D2E] focus:ring-2 focus:ring-[#0F3D2E]/10"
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
                      <label className="text-[13px] font-semibold text-[#11221B] block mb-1.5">
                        State
                      </label>
                      <button
                        type="button"
                        onClick={() => {
                          setStateSearchQuery("");
                          setShowStateModal(true);
                        }}
                        className="w-full h-12 bg-white border border-[#E5E1D8] hover:border-[#D2CCC0] rounded-[14px] px-3.5 flex items-center justify-between text-[13.5px] leading-normal font-medium text-[#0f3d2e] transition-all cursor-pointer text-left"
                      >
                        <span className="truncate">{regState || "Select State"}</span>
                        <span className="text-[#8CA0BA] text-[10px] ml-1 shrink-0">▼</span>
                      </button>
                    </div>
                    <div>
                      <label className="text-[13px] font-semibold text-[#11221B] block mb-1.5">
                        City / LGA
                      </label>
                      <button
                        type="button"
                        onClick={() => {
                          setCitySearchQuery("");
                          setShowCityModal(true);
                        }}
                        className="w-full h-12 bg-white border border-[#E5E1D8] hover:border-[#D2CCC0] rounded-[14px] px-3.5 flex items-center justify-between text-[13.5px] leading-normal font-medium text-[#0f3d2e] transition-all cursor-pointer text-left"
                      >
                        <span className="truncate">{regCity || "Select LGA"}</span>
                        <span className="text-[#8CA0BA] text-[10px] ml-1 shrink-0">▼</span>
                      </button>
                    </div>
                  </div>

                  {/* Grouped Warm Sand Alerts Card (UX Pilot Step 3) */}
                  <div className="rounded-[16px] bg-white border border-[#E5E1D8] px-4 py-1 divide-y divide-[#E5E1D8]">
                    {/* Toggle 1: Tee times and pairings */}
                    <div className="py-3.5 flex items-center justify-between gap-3">
                      <div className="min-w-0">
                        <p className="text-[13.5px] font-semibold text-[#0F3D2E] leading-tight">
                          Tee times and pairings
                        </p>
                        <p className="text-[12px] text-[#6E756F] mt-0.5 leading-snug">
                          Get a reminder before you play
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => setRegPushNotifications(!regPushNotifications)}
                        className={`w-11 h-6 rounded-full p-0.5 transition-colors duration-200 cursor-pointer shrink-0 ${
                          regPushNotifications ? "bg-[#0F3D2E]" : "bg-[#D5D2C8]"
                        }`}
                        aria-label="Toggle tee times and pairings alerts"
                      >
                        <div
                          className={`w-5 h-5 rounded-full bg-white transition-transform duration-200 shadow-2xs ${
                            regPushNotifications ? "translate-x-5" : "translate-x-0"
                          }`}
                        />
                      </button>
                    </div>

                    {/* Toggle 2: Live scores */}
                    <div className="py-3.5 flex items-center justify-between gap-3">
                      <div className="min-w-0">
                        <p className="text-[13.5px] font-semibold text-[#0F3D2E] leading-tight">
                          Live scores
                        </p>
                        <p className="text-[12px] text-[#6E756F] mt-0.5 leading-snug">
                          Follow friends and the leaderboard
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => setRegLiveScoreAlerts((v) => !v)}
                        className={`w-11 h-6 rounded-full p-0.5 transition-colors duration-200 cursor-pointer shrink-0 ${
                          regLiveScoreAlerts ? "bg-[#0F3D2E]" : "bg-[#D5D2C8]"
                        }`}
                        aria-label="Toggle live scores alerts"
                      >
                        <div
                          className={`w-5 h-5 rounded-full bg-white transition-transform duration-200 shadow-2xs ${
                            regLiveScoreAlerts ? "translate-x-5" : "translate-x-0"
                          }`}
                        />
                      </button>
                    </div>
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* Sticky Pinned Footer (UX Pilot Steps 1–3) */}
          <div className="shrink-0 border-t border-[#ECE8DF] bg-[#f5f1e6] px-6 pt-3.5 pb-6 z-10">
            <div className="w-full max-w-sm mx-auto space-y-2.5">
              {regStep === 1 && (
                <>
                  {step1Hint && (
                    <p className="text-center text-[11.5px] text-[#8B918B]">{step1Hint}</p>
                  )}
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
                    className={`w-full h-[50px] rounded-[14px] text-[15px] font-semibold transition-all flex items-center justify-center gap-2 ${
                      isRegStep1Valid && !isCheckingEmail
                        ? "bg-[#0F3D2E] hover:bg-[#1F6B4F] text-white cursor-pointer"
                        : "bg-[#C1CBC5] text-white/95 cursor-pointer"
                    }`}
                  >
                    {isCheckingEmail ? (
                      <>
                        <Loader2 className="h-4 w-4 animate-spin text-white" />
                        <span>Verifying email...</span>
                      </>
                    ) : (
                      <>
                        <span>Continue</span>
                        <SolidArrowRight className="h-4 w-4 text-[#c9f26b]" />
                      </>
                    )}
                  </button>
                </>
              )}

              {regStep === 2 && (
                <>
                  {step2Hint && (
                    <p className="text-center text-[11.5px] text-[#8B918B]">{step2Hint}</p>
                  )}
                  <div className="flex gap-2.5">
                    <button
                      type="button"
                      onClick={handleRegPrev}
                      className="h-[50px] w-[50px] shrink-0 rounded-[14px] border border-[#E5E1D8] bg-white hover:bg-[#F2EFE7] text-[#0F3D2E] flex items-center justify-center transition-all cursor-pointer"
                      title="Back"
                    >
                      <SolidArrowLeft className="h-4.5 w-4.5" />
                    </button>
                    <button
                      type="button"
                      disabled={!isRegStep2Valid}
                      onClick={handleRegNext}
                      className={`flex-1 h-[50px] rounded-[14px] text-[15px] font-semibold transition-all flex items-center justify-center gap-2 ${
                        isRegStep2Valid
                          ? "bg-[#0F3D2E] hover:bg-[#1F6B4F] text-white cursor-pointer"
                          : "bg-[#C1CBC5] text-white/95 cursor-not-allowed"
                      }`}
                    >
                      <span>Continue</span>
                      <SolidArrowRight className="h-4 w-4 text-[#c9f26b]" />
                    </button>
                  </div>
                </>
              )}

              {regStep === 3 && (
                <>
                  {step3Hint && (
                    <p className="text-center text-[11.5px] text-[#8B918B]">{step3Hint}</p>
                  )}
                  <div className="flex gap-2.5">
                    <button
                      type="button"
                      onClick={handleRegPrev}
                      className="h-[50px] w-[50px] shrink-0 rounded-[14px] border border-[#E5E1D8] bg-white hover:bg-[#F2EFE7] text-[#0F3D2E] flex items-center justify-center transition-all cursor-pointer"
                      title="Back"
                    >
                      <SolidArrowLeft className="h-4.5 w-4.5" />
                    </button>
                    <button
                      type="button"
                      disabled={!isRegStep3Valid || isCheckingPhone || isRegistering}
                      onClick={handleRegNext}
                      className={`flex-1 h-[50px] rounded-[14px] text-[15px] font-semibold transition-all flex items-center justify-center gap-2 ${
                        isRegStep3Valid && !isCheckingPhone && !isRegistering
                          ? "bg-[#0F3D2E] hover:bg-[#1F6B4F] text-white cursor-pointer"
                          : "bg-[#C1CBC5] text-white/95 cursor-not-allowed"
                      }`}
                    >
                      {isCheckingPhone || isRegistering ? (
                        <>
                          <Loader2 className="h-4 w-4 animate-spin text-white" />
                          <span>{isRegistering ? "Creating account..." : "Verifying phone..."}</span>
                        </>
                      ) : (
                        <>
                          <span>Continue</span>
                          <SolidArrowRight className="h-4 w-4 text-[#c9f26b]" />
                        </>
                      )}
                    </button>
                  </div>
                </>
              )}
            </div>
          </div>

          {/* Ultra-Modern Realistic Home Golf Club Bottom Sheet (Contained 100% inside phone display grid) */}
          {showClubModal && (
            <div className="absolute inset-0 z-50 flex flex-col justify-end">
              {/* Dark Backdrop Overlay */}
              <div
                className="absolute inset-0 bg-[#0f3d2e]/55 backdrop-blur-[2px] transition-opacity animate-in fade-in duration-200"
                onClick={() => {
                  setShowClubModal(false);
                  setVirtualKeyboard(null);
                }}
              />

              {/* Bottom Sheet Card */}
              <div
                className={`relative z-10 bg-[#f5f1e6] rounded-t-[28px] border-t border-[#E5E1D8] shadow-2xl p-5 pb-6 animate-in slide-in-from-bottom duration-200 flex flex-col w-full max-w-[560px] mx-auto transition-all`}
                style={{
                  marginBottom: virtualKeyboard?.isOpen ? "270px" : "0px",
                  maxHeight: virtualKeyboard?.isOpen ? "calc(100% - 280px)" : "88%",
                }}
              >
                {/* Drag Pill Handle */}
                <div className="w-10 h-1 rounded-full bg-slate-300 mx-auto mb-3 shrink-0" />

                {/* Header */}
                <div className="flex items-center justify-between pb-3 border-b border-[#ECE8DF] mb-3 shrink-0">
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
                    className="h-8 w-8 rounded-full bg-[#F2EFE7] border border-[#E5E1D8] flex items-center justify-center text-slate-500 hover:text-slate-800 transition-colors cursor-pointer"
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
                    className="w-full h-12 bg-white border border-[#E5E1D8] focus:border-[#1f6b4f] focus:ring-2 focus:ring-[#009A60]/20 rounded-xl pl-10 pr-10 text-[13.5px] font-medium text-[#0f3d2e] placeholder:text-[#8CA0BA] placeholder:font-medium focus:outline-hidden transition-all"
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
                      className={`w-full text-left py-3 px-3 rounded-xl flex items-center gap-3 transition-colors cursor-pointer ${regHomeClub === "No Club" ? "bg-[#c9f26b]/20 border border-[#0F3D2E]" : "bg-white border border-[#E5E1D8] hover:bg-[#f5f1e6]"}`}
                    >
                      <div className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${regHomeClub === "No Club" ? "bg-[#0f3d2e] text-white" : "bg-[#c9f26b] border border-[#E5E1D8] text-[#64748B]"}`}>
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
                          className={`w-full text-left py-3 px-3 rounded-xl flex items-center gap-3 transition-colors cursor-pointer ${isSelected ? "bg-[#c9f26b]/20 border border-[#0F3D2E]" : "bg-white border border-[#E5E1D8] hover:bg-[#f5f1e6]"
                            }`}
                        >
                          {clubLogo ? (
                            <div className="w-10 h-10 rounded-full overflow-hidden flex items-center justify-center shrink-0 border border-[#0f3d2e]/10 bg-white p-1.5 shadow-2xs">
                              <SmartImage
                                src={resolveMediaUrl(clubLogo)}
                                alt={c.name}
                                className="w-full h-full object-contain rounded-full"
                                fallback={
                                  <div className={`w-full h-full rounded-full flex items-center justify-center ${isSelected ? "bg-[#0f3d2e] text-white" : "bg-[#c9f26b] text-[#0f3d2e]"}`}>
                                    <MapPin className="h-4 w-4" />
                                  </div>
                                }
                              />
                            </div>
                          ) : (
                            <div className={`w-10 h-10 rounded-full flex items-center justify-center shrink-0 ${isSelected ? "bg-[#0f3d2e] text-white" : "bg-[#c9f26b] border border-[#E5E1D8] text-[#0f3d2e]"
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
                      <div className="w-12 h-12 mx-auto rounded-full bg-[#c9f26b] border border-[#E5E1D8] flex items-center justify-center text-[#5B6B7F] mb-2.5">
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
                  <div className="pt-3 border-t border-[#ECE8DF] mt-2 flex items-center justify-between shrink-0">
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
                className="absolute inset-0 bg-[#0f3d2e]/55 backdrop-blur-[2px] transition-opacity animate-in fade-in duration-200"
                onClick={() => setShowClassificationModal(false)}
              />
              {/* Bottom Sheet Card */}
              <div className={`relative z-10 bg-[#f5f1e6] rounded-t-[28px] border-t border-[#E5E1D8] shadow-2xl p-5 pb-6 animate-in slide-in-from-bottom duration-200 max-h-[85%] flex flex-col w-full max-w-[560px] mx-auto`}>
                {/* Drag Pill Handle */}
                <div className="w-10 h-1 rounded-full bg-slate-300 mx-auto mb-3 shrink-0" />

                {/* Header */}
                <div className="flex items-center justify-between pb-3 border-b border-[#ECE8DF] mb-3.5 shrink-0">
                  <div>
                    <h3 className="font-serif text-[19px] font-bold text-[#0f3d2e] leading-snug">Player Classification</h3>
                    <p className="text-xs text-[#5B6B7F]">Select your tournament flight level</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setShowClassificationModal(false)}
                    className="h-8 w-8 rounded-full bg-[#F2EFE7] border border-[#E5E1D8] flex items-center justify-center text-slate-500 hover:text-slate-800 transition-colors cursor-pointer"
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
                          ? "bg-[#c9f26b]/20 border-[#0F3D2E] shadow-xs"
                          : "bg-white border border-[#E5E1D8] hover:bg-[#f5f1e6]"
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
                <div className="pt-3 border-t border-[#ECE8DF] mt-3.5 flex justify-end">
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
                  className="absolute inset-0 bg-[#0f3d2e]/55 backdrop-blur-[2px] transition-opacity animate-in fade-in duration-200"
                  onClick={() => setShowDobCalendar(false)}
                />

                {/* Bottom Sheet Card */}
                <div className="relative z-10 bg-[#f5f1e6] rounded-t-[28px] border-t border-[#E5E1D8] shadow-2xl p-5 pb-6 animate-in slide-in-from-bottom duration-200 max-h-[92%] overflow-y-auto scrollbar-hide no-scrollbar" style={{ scrollbarWidth: "none", msOverflowStyle: "none" }}>
                  {/* Drag Pill Handle */}
                  <div className="w-10 h-1 rounded-full bg-slate-300 mx-auto mb-3" />

                  {/* Header */}
                  <div className="flex items-center justify-between pb-3 border-b border-[#ECE8DF] mb-3">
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
                      className="h-8 w-8 rounded-full bg-[#F2EFE7] border border-[#E5E1D8] flex items-center justify-center text-slate-500 hover:text-slate-800 transition-colors cursor-pointer"
                    >
                      <span className="text-sm font-semibold">✕</span>
                    </button>
                  </div>

                  {/* Month & Year Selectors with Large, Comfortable Touch Targets */}
                  <div className="flex items-center justify-between gap-2 p-2 bg-[#F2EFE7] border border-[#E5E1D8] rounded-2xl mb-3.5">
                    <button
                      type="button"
                      onClick={() => setDobCalendarMonth(new Date(y, m - 1, 1))}
                      className="h-10 w-10 rounded-xl bg-white border border-[#E5E1D8] flex items-center justify-center text-slate-700 hover:text-[#1f6b4f] hover:border-[#1f6b4f] shadow-2xs transition-all cursor-pointer shrink-0"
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
                          className="w-full h-10 bg-white border border-[#E5E1D8] rounded-xl text-[13px] font-medium text-[#0f3d2e] px-2.5 pr-6 focus:outline-hidden focus:border-[#1f6b4f] shadow-2xs cursor-pointer appearance-none"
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
                        <span className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none text-[10px]">
                          ▼
                        </span>
                      </div>

                      {/* Year Selector */}
                      <div className="relative w-[84px] shrink-0">
                        <select
                          value={y}
                          onChange={(e) => setDobCalendarMonth(new Date(parseInt(e.target.value, 10), m, 1))}
                          className="w-full h-10 bg-white border border-[#E5E1D8] rounded-xl text-[13px] font-medium text-[#0f3d2e] px-2.5 pr-6 focus:outline-hidden focus:border-[#1f6b4f] shadow-2xs cursor-pointer appearance-none"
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
                      className={`h-10 w-10 rounded-xl bg-white border border-[#E5E1D8] flex items-center justify-center shadow-2xs transition-all shrink-0 ${y >= today.getFullYear() && m >= today.getMonth()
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
                                : "text-[#1E293B] hover:bg-[#F2EFE7]"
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
                  <div className="pt-3.5 mt-3.5 border-t border-[#ECE8DF] flex items-center justify-between gap-3">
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
                className="absolute inset-0 bg-[#0f3d2e]/55 backdrop-blur-[2px] transition-opacity animate-in fade-in duration-200"
                onClick={() => {
                  setShowCountryModal(false);
                  setVirtualKeyboard(null);
                }}
              />
              <div
                className={`relative z-10 bg-[#f5f1e6] rounded-t-[28px] border-t border-[#E5E1D8] shadow-2xl p-5 pb-6 animate-in slide-in-from-bottom duration-200 flex flex-col w-full max-w-[560px] mx-auto transition-all`}
                style={{
                  marginBottom: virtualKeyboard?.isOpen ? "270px" : "0px",
                  maxHeight: virtualKeyboard?.isOpen ? "calc(100% - 280px)" : "85%",
                }}
              >
                <div className="w-10 h-1 rounded-full bg-slate-300 mx-auto mb-3 shrink-0" />
                <div className="flex items-center justify-between pb-3 border-b border-[#ECE8DF] mb-3.5 shrink-0">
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
                    className="h-8 w-8 rounded-full bg-[#F2EFE7] border border-[#E5E1D8] flex items-center justify-center text-slate-500 hover:text-slate-800 transition-colors cursor-pointer"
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
                    className="w-full h-10 bg-white border border-[#E5E1D8] focus:border-[#1f6b4f] rounded-xl pl-9 pr-3.5 text-xs font-medium text-[#0f3d2e] placeholder:text-[#8CA0BA] focus:outline-hidden"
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
                            ? "bg-[#c9f26b]/20 border-[#0F3D2E] shadow-xs"
                            : "bg-white border border-[#E5E1D8] hover:bg-[#f5f1e6]"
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
                className="absolute inset-0 bg-[#0f3d2e]/55 backdrop-blur-[2px] transition-opacity animate-in fade-in duration-200"
                onClick={() => {
                  setShowStateModal(false);
                  setVirtualKeyboard(null);
                }}
              />
              <div
                className={`relative z-10 bg-[#f5f1e6] rounded-t-[28px] border-t border-[#E5E1D8] shadow-2xl p-5 pb-6 animate-in slide-in-from-bottom duration-200 flex flex-col w-full max-w-[560px] mx-auto transition-all`}
                style={{
                  marginBottom: virtualKeyboard?.isOpen ? "270px" : "0px",
                  maxHeight: virtualKeyboard?.isOpen ? "calc(100% - 280px)" : "85%",
                }}
              >
                <div className="w-10 h-1 rounded-full bg-slate-300 mx-auto mb-3 shrink-0" />
                <div className="flex items-center justify-between pb-3 border-b border-[#ECE8DF] mb-3.5 shrink-0">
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
                    className="h-8 w-8 rounded-full bg-[#F2EFE7] border border-[#E5E1D8] flex items-center justify-center text-slate-500 hover:text-slate-800 transition-colors cursor-pointer"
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
                    className="w-full h-10 bg-white border border-[#E5E1D8] focus:border-[#1f6b4f] rounded-xl pl-9 pr-3.5 text-xs font-medium text-[#0f3d2e] placeholder:text-[#8CA0BA] focus:outline-hidden"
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
                            ? "bg-[#c9f26b]/20 border-[#0F3D2E] shadow-xs"
                            : "bg-white border border-[#E5E1D8] hover:bg-[#f5f1e6]"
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
                className="absolute inset-0 bg-[#0f3d2e]/55 backdrop-blur-[2px] transition-opacity animate-in fade-in duration-200"
                onClick={() => {
                  setShowCityModal(false);
                  setVirtualKeyboard(null);
                }}
              />
              <div
                className={`relative z-10 bg-[#f5f1e6] rounded-t-[28px] border-t border-[#E5E1D8] shadow-2xl p-5 pb-6 animate-in slide-in-from-bottom duration-200 flex flex-col w-full max-w-[560px] mx-auto transition-all`}
                style={{
                  marginBottom: virtualKeyboard?.isOpen ? "270px" : "0px",
                  maxHeight: virtualKeyboard?.isOpen ? "calc(100% - 280px)" : "85%",
                }}
              >
                <div className="w-10 h-1 rounded-full bg-slate-300 mx-auto mb-3 shrink-0" />
                <div className="flex items-center justify-between pb-3 border-b border-[#ECE8DF] mb-3.5 shrink-0">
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
                    className="h-8 w-8 rounded-full bg-[#F2EFE7] border border-[#E5E1D8] flex items-center justify-center text-slate-500 hover:text-slate-800 transition-colors cursor-pointer"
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
                    className="w-full h-10 bg-white border border-[#E5E1D8] focus:border-[#1f6b4f] rounded-xl pl-9 pr-3.5 text-xs font-medium text-[#0f3d2e] placeholder:text-[#8CA0BA] focus:outline-hidden"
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
                            ? "bg-[#c9f26b]/20 border-[#0F3D2E] shadow-xs"
                            : "bg-white border border-[#E5E1D8] hover:bg-[#f5f1e6]"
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
