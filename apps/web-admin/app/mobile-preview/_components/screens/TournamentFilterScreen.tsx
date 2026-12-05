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



export function TournamentFilterScreen({ ctx }: { ctx: any }) {
  const {
    targetScreen,
    switchScreen,
    tournamentFormatFilter,
    setTournamentFormatFilter,
    tournamentClubFilter,
    setTournamentClubFilter,
    isHostClubDropdownOpen,
    setIsHostClubDropdownOpen,
    hostClubSearchQuery,
    setHostClubSearchQuery,
    filterLocation,
    setFilterLocation,
    filterProximityKm,
    setFilterProximityKm,
    filterWhen,
    setFilterWhen,
    filterFeeMin,
    setFilterFeeMin,
    filterFeeMax,
    setFilterFeeMax,
    filterHandicapRange,
    setFilterHandicapRange,
    allAvailableHostClubs
  } = ctx;

  return (
    <>
        {targetScreen === "tournament-filter" && (() => {
          const filteredClubs = allAvailableHostClubs.filter((c: any) =>
            !hostClubSearchQuery.trim() || c.toLowerCase().includes(hostClubSearchQuery.toLowerCase())
          );

          const gameFormats = [
            "Stroke Play",
            "Stableford",
            "Match Play",
            "Scramble",
            "Four-Ball",
          ];

          const handicapRanges: Array<"0 – 9" | "10 – 18" | "19 – 28+"> = [
            "0 – 9",
            "10 – 18",
            "19 – 28+",
          ];

          const whenOptions: Array<"Anytime" | "This Weekend" | "Next 7 Days" | "Next 30 Days"> = [
            "Anytime",
            "This Weekend",
            "Next 7 Days",
            "Next 30 Days",
          ];

          return (
            <div className="h-full bg-white text-[#0f3d2e] flex flex-col overflow-hidden relative font-sans select-none">
              {/* FIXED TOP NAVIGATION BAR (Matching Login / Registration Header) */}
              <div className="w-full shrink-0 z-20 bg-white border-b border-slate-100">
                <div className="w-full px-6 pt-4 pb-3 flex items-center justify-between">
                  <button
                    type="button"
                    onClick={() => switchScreen("tournaments")}
                    className="h-10 w-10 rounded-full flex items-center justify-center bg-white border border-slate-200 text-[#0f3d2e] hover:bg-slate-50 active:scale-95 transition-colors shadow-2xs cursor-pointer shrink-0"
                    title="Back to Tournaments"
                    aria-label="Back"
                  >
                    <ChevronLeft className="h-5 w-5 text-[#0f3d2e] stroke-[2.2]" />
                  </button>
                  <h2 className="text-base font-bold text-[#0f3d2e]">Tournament Filter</h2>
                  <button
                    type="button"
                    onClick={() => {
                      setFilterLocation("Ikoyi, Lagos");
                      setFilterProximityKm(25);
                      setTournamentClubFilter("All");
                      setFilterWhen("Anytime");
                      setTournamentFormatFilter("Stroke Play");
                      setFilterFeeMin(0);
                      setFilterFeeMax(250000);
                      setFilterHandicapRange("10 – 18");
                      setHostClubSearchQuery("");
                      setIsHostClubDropdownOpen(false);
                    }}
                    className="text-[10.5px] font-bold text-[#1f6b4f] bg-[#f5f1e6] border border-[#0f3d2e]/15 hover:bg-[#d8f3e3] px-2.5 py-1 rounded-full uppercase tracking-wider cursor-pointer transition-colors"
                  >
                    Reset
                  </button>
                </div>
              </div>

              {/* SCROLLABLE FORM BODY (Pure White Background matching Login/Signup Steps) */}
              <div className="flex-1 overflow-y-auto px-6 pt-4 space-y-7 scrollbar-hide no-scrollbar" style={{ scrollbarWidth: "none", msOverflowStyle: "none" }}>
                <div className="w-full space-y-7 pb-28">

                  {/* 1. LOCATION & PROXIMITY */}
                  <div>
                    <div className="flex items-center justify-between mb-3">
                      <span className="text-[11px] font-bold tracking-[0.14em] text-[#64748B] uppercase">
                        LOCATION & PROXIMITY
                      </span>
                      <span className="text-[10px] font-bold text-[#1f6b4f] bg-[#f5f1e6] border border-[#0f3d2e]/15 px-2.5 py-0.5 rounded-full">
                        Within {filterProximityKm}km
                      </span>
                    </div>

                    <div className="w-full h-12 bg-[#f5f1e6] border border-[#0f3d2e]/12 focus-within:border-[#1f6b4f] focus-within:ring-2 focus-within:ring-[#009A60]/20 rounded-xl px-3.5 flex items-center gap-2.5 transition-all shadow-2xs">
                      <MapPin className="h-4 w-4 text-[#8CA0BA] shrink-0" />
                      <input
                        type="text"
                        value={filterLocation}
                        onChange={(e) => setFilterLocation(e.target.value)}
                        placeholder="City, State or Region"
                        className="bg-transparent text-[13.5px] leading-normal font-medium text-[#0f3d2e] placeholder:text-[#8CA0BA] placeholder:font-medium focus:outline-hidden w-full"
                      />
                      {filterLocation && (
                        <button
                          type="button"
                          onClick={() => setFilterLocation("")}
                          className="text-[#8CA0BA] hover:text-[#0f3d2e] p-0.5 cursor-pointer shrink-0"
                          aria-label="Clear location"
                        >
                          <X className="h-3.5 w-3.5" />
                        </button>
                      )}
                    </div>

                    <div className="mt-3.5 px-1">
                      <input
                        type="range"
                        min={0}
                        max={100}
                        step={5}
                        value={filterProximityKm}
                        onChange={(e) => setFilterProximityKm(Number(e.target.value))}
                        className="w-full h-1.5 bg-[#e1efe5] rounded-lg appearance-none cursor-pointer accent-[#009A60]"
                      />
                      <div className="flex justify-between text-[10px] font-semibold text-[#8CA0BA] mt-1.5">
                        <span>0km</span>
                        <span>50km</span>
                        <span>100km+</span>
                      </div>
                    </div>
                  </div>

                  {/* 2. HOST GOLF CLUB (SEARCHABLE SELECT WITH ALL CLUBS) */}
                  <div>
                    <div className="flex items-center justify-between mb-3">
                      <span className="text-[11px] font-bold tracking-[0.14em] text-[#64748B] uppercase">
                        HOST GOLF CLUB
                      </span>
                      <span className="text-[10px] font-bold text-[#5B6B7F] bg-[#f5f1e6] border border-[#0f3d2e]/12 px-2.5 py-0.5 rounded-full truncate max-w-[150px]">
                        {tournamentClubFilter === "All" ? "All Clubs" : tournamentClubFilter}
                      </span>
                    </div>

                    <button
                      type="button"
                      onClick={() => setIsHostClubDropdownOpen(!isHostClubDropdownOpen)}
                      className="w-full h-12 bg-[#f5f1e6] border border-[#0f3d2e]/12 hover:border-[#1f6b4f]/40 focus:border-[#1f6b4f] focus:ring-2 focus:ring-[#009A60]/20 rounded-xl px-3.5 flex items-center justify-between text-left shadow-2xs transition-all cursor-pointer"
                    >
                      <span className="text-[13.5px] leading-normal font-medium text-[#0f3d2e] truncate">
                        {tournamentClubFilter === "All" ? "Select Host Golf Club (All)" : tournamentClubFilter}
                      </span>
                      <ChevronDown className={`h-4 w-4 text-[#8CA0BA] transition-transform ${isHostClubDropdownOpen ? "rotate-180 text-[#1f6b4f]" : ""}`} />
                    </button>

                    {isHostClubDropdownOpen && (
                      <div className="mt-2 bg-white border border-[#0f3d2e]/12 rounded-xl p-2.5 shadow-lg space-y-2 animate-in fade-in duration-150">
                        <div className="relative">
                          <Search className="absolute left-3 top-2.5 h-3.5 w-3.5 text-[#8CA0BA]" />
                          <input
                            type="text"
                            value={hostClubSearchQuery}
                            onChange={(e) => setHostClubSearchQuery(e.target.value)}
                            placeholder="Search all golf clubs..."
                            className="w-full h-10 pl-8 pr-3.5 text-[13px] font-medium bg-[#f5f1e6] border border-[#0f3d2e]/12 rounded-xl text-[#0f3d2e] placeholder:text-[#8CA0BA] placeholder:font-medium focus:outline-hidden focus:border-[#1f6b4f] focus:ring-2 focus:ring-[#009A60]/20 transition-all"
                          />
                        </div>

                        <div className="max-h-44 overflow-y-auto space-y-0.5 pr-1 no-scrollbar">
                          <button
                            type="button"
                            onClick={() => {
                              setTournamentClubFilter("All");
                              setIsHostClubDropdownOpen(false);
                              setHostClubSearchQuery("");
                            }}
                            className={`w-full text-left px-3 py-2.5 rounded-xl text-[13px] flex items-center justify-between cursor-pointer transition-all ${tournamentClubFilter === "All"
                              ? "bg-[#f5f1e6] border border-[#1f6b4f] text-[#1f6b4f] font-semibold"
                              : "bg-white hover:bg-[#f5f1e6] text-[#0f3d2e] border border-transparent hover:border-[#0f3d2e]/12 font-medium"
                              }`}
                          >
                            <span>All Host Clubs ({allAvailableHostClubs.length})</span>
                            {tournamentClubFilter === "All" && <Check className="h-3.5 w-3.5 text-[#1f6b4f]" />}
                          </button>

                          {filteredClubs.map((club: any) => (
                            <button
                              key={club}
                              type="button"
                              onClick={() => {
                                setTournamentClubFilter(club);
                                setIsHostClubDropdownOpen(false);
                                setHostClubSearchQuery("");
                              }}
                              className={`w-full text-left px-3 py-2.5 rounded-xl text-[13px] flex items-center justify-between cursor-pointer transition-all ${tournamentClubFilter === club
                                ? "bg-[#f5f1e6] border border-[#1f6b4f] text-[#1f6b4f] font-semibold"
                                : "bg-white hover:bg-[#f5f1e6] text-[#0f3d2e] border border-transparent hover:border-[#0f3d2e]/12 font-medium"
                                }`}
                            >
                              <span className="truncate">{club}</span>
                              {tournamentClubFilter === club && <Check className="h-3.5 w-3.5 text-[#1f6b4f] shrink-0" />}
                            </button>
                          ))}
                          {filteredClubs.length === 0 && (
                            <p className="text-center text-xs text-[#8CA0BA] py-3 font-medium">No golf clubs match search</p>
                          )}
                        </div>
                      </div>
                    )}
                  </div>

                  {/* 3. WHEN */}
                  <div>
                    <span className="text-[11px] font-bold tracking-[0.14em] text-[#64748B] uppercase mb-3 block">
                      WHEN
                    </span>
                    <div className="bg-[#f5f1e6] border border-[#0f3d2e]/12 rounded-xl p-1 flex items-center gap-1 overflow-x-auto no-scrollbar">
                      {whenOptions.map((opt) => {
                        const isActive = filterWhen === opt;
                        return (
                          <button
                            key={opt}
                            type="button"
                            onClick={() => setFilterWhen(opt)}
                            className={`px-3.5 py-1.5 rounded-lg text-xs shrink-0 cursor-pointer transition-all ${isActive
                              ? "bg-white text-[#1f6b4f] border border-[#0f3d2e]/12 shadow-xs font-semibold"
                              : "text-[#62758D] hover:text-[#0f3d2e] border border-transparent font-medium"
                              }`}
                          >
                            {opt}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* 4. GAME FORMAT */}
                  <div>
                    <span className="text-[11px] font-bold tracking-[0.14em] text-[#64748B] uppercase mb-3 block">
                      GAME FORMAT
                    </span>
                    <div className="flex flex-wrap gap-2">
                      {gameFormats.map((format) => {
                        const isActive =
                          tournamentFormatFilter === format ||
                          (format === "Stroke Play" && (tournamentFormatFilter === "Strokeplay" || tournamentFormatFilter === "Stroke Play")) ||
                          (format === "Match Play" && (tournamentFormatFilter === "Matchplay" || tournamentFormatFilter === "Match Play"));
                        return (
                          <button
                            key={format}
                            type="button"
                            onClick={() => setTournamentFormatFilter(isActive ? "All" : format)}
                            className={`px-4 py-2 rounded-xl text-xs cursor-pointer transition-all ${isActive
                              ? "bg-[#0f3d2e] text-white border border-[#1f6b4f] shadow-xs font-bold"
                              : "bg-[#f5f1e6] border border-[#0f3d2e]/12 text-[#5B6B7F] hover:text-[#1f6b4f] hover:bg-[#f5f1e6]/40 font-medium"
                              }`}
                          >
                            {format}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* 5. ENTRY FEE */}
                  <div>
                    <div className="flex items-center justify-between mb-3">
                      <span className="text-[11px] font-bold tracking-[0.14em] text-[#64748B] uppercase">
                        ENTRY FEE
                      </span>
                      <span className="text-xs font-bold text-[#1f6b4f]">
                        ₦{filterFeeMin === 0 ? "0" : filterFeeMin >= 1000 ? `${(filterFeeMin / 1000).toFixed(0)}k` : filterFeeMin} – {filterFeeMax >= 250000 ? "₦250k+" : `₦${(filterFeeMax / 1000).toFixed(0)}k`}
                      </span>
                    </div>

                    <div className="relative w-full h-8 flex items-center select-none my-1">
                      {/* Base Track */}
                      <div className="w-full h-1.5 bg-[#e1efe5] rounded-full relative">
                        {/* Active Green Track */}
                        <div
                          className="absolute top-0 bottom-0 bg-[#0f3d2e] rounded-full"
                          style={{
                            left: `${(filterFeeMin / 250000) * 100}%`,
                            width: `${Math.max(0, ((filterFeeMax - filterFeeMin) / 250000) * 100)}%`,
                          }}
                        />
                      </div>

                      {/* Left Thumb Handle (White circle with green border) */}
                      <div
                        className="absolute top-1/2 -translate-y-1/2 -translate-x-1/2 w-5 h-5 rounded-full bg-white border-[3px] border-[#1f6b4f] shadow-xs pointer-events-none z-10"
                        style={{ left: `${(filterFeeMin / 250000) * 100}%` }}
                      />

                      {/* Right Thumb Handle (White circle with green border) */}
                      <div
                        className="absolute top-1/2 -translate-y-1/2 -translate-x-1/2 w-5 h-5 rounded-full bg-white border-[3px] border-[#1f6b4f] shadow-xs pointer-events-none z-10"
                        style={{ left: `${(filterFeeMax / 250000) * 100}%` }}
                      />

                      {/* Invisible Native Min Range Input */}
                      <input
                        type="range"
                        min={0}
                        max={250000}
                        step={10000}
                        value={filterFeeMin}
                        onChange={(e) => {
                          const val = Math.min(Number(e.target.value), filterFeeMax - 10000);
                          setFilterFeeMin(Math.max(0, val));
                        }}
                        className="absolute inset-0 w-full h-full opacity-0 cursor-pointer pointer-events-none z-20 [&::-webkit-slider-thumb]:pointer-events-auto [&::-webkit-slider-thumb]:w-6 [&::-webkit-slider-thumb]:h-6 [&::-webkit-slider-thumb]:appearance-none [&::-moz-range-thumb]:pointer-events-auto [&::-moz-range-thumb]:w-6 [&::-moz-range-thumb]:h-6"
                        aria-label="Minimum Entry Fee"
                      />

                      {/* Invisible Native Max Range Input */}
                      <input
                        type="range"
                        min={0}
                        max={250000}
                        step={10000}
                        value={filterFeeMax}
                        onChange={(e) => {
                          const val = Math.max(Number(e.target.value), filterFeeMin + 10000);
                          setFilterFeeMax(val);
                        }}
                        className="absolute inset-0 w-full h-full opacity-0 cursor-pointer pointer-events-none z-20 [&::-webkit-slider-thumb]:pointer-events-auto [&::-webkit-slider-thumb]:w-6 [&::-webkit-slider-thumb]:h-6 [&::-webkit-slider-thumb]:appearance-none [&::-moz-range-thumb]:pointer-events-auto [&::-moz-range-thumb]:w-6 [&::-moz-range-thumb]:h-6"
                        aria-label="Maximum Entry Fee"
                      />
                    </div>

                    <div className="grid grid-cols-2 gap-3.5 mt-3">
                      <div className="bg-[#f5f1e6] border border-[#0f3d2e]/12 rounded-2xl py-3 px-3 text-center shadow-2xs">
                        <span className="block text-[10px] font-bold uppercase tracking-wider text-[#8A99AD] mb-1">
                          MIN
                        </span>
                        <span className="block text-base font-bold text-[#0f3d2e]">
                          {filterFeeMin === 0 ? "₦0" : `₦${filterFeeMin.toLocaleString()}`}
                        </span>
                      </div>
                      <div className="bg-[#f5f1e6] border border-[#0f3d2e]/12 rounded-2xl py-3 px-3 text-center shadow-2xs">
                        <span className="block text-[10px] font-bold uppercase tracking-wider text-[#8A99AD] mb-1">
                          MAX
                        </span>
                        <span className="block text-base font-bold text-[#0f3d2e]">
                          {filterFeeMax >= 250000 ? "₦250,000+" : `₦${filterFeeMax.toLocaleString()}`}
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* 6. YOUR HANDICAP RANGE */}
                  <div>
                    <span className="text-[11px] font-bold tracking-[0.14em] text-[#64748B] uppercase mb-3 block">
                      YOUR HANDICAP RANGE
                    </span>
                    <div className="bg-[#f5f1e6] border border-[#0f3d2e]/12 rounded-xl p-1 grid grid-cols-3 gap-1">
                      {handicapRanges.map((range) => {
                        const isActive = filterHandicapRange === range;
                        return (
                          <button
                            key={range}
                            type="button"
                            onClick={() => setFilterHandicapRange(range)}
                            className={`py-2 rounded-lg text-center text-xs cursor-pointer transition-all ${isActive
                              ? "bg-white text-[#1f6b4f] border border-[#0f3d2e]/12 shadow-xs font-semibold"
                              : "text-[#62758D] hover:text-[#0f3d2e] border border-transparent font-medium"
                              }`}
                          >
                            {range}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                </div>
              </div>

              {/* PINNED BOTTOM ACTION BAR (Matching Login / Registration Steps) */}
              <div className="w-full shrink-0 z-20 bg-white border-t border-slate-100 p-4 shadow-xs">
                <div className="w-full">
                  <button
                    type="button"
                    onClick={() => switchScreen("tournaments")}
                    className="w-full h-12 rounded-xl text-sm font-medium bg-[#0f3d2e] hover:bg-[#1f6b4f] text-white shadow-md shadow-emerald-700/20 flex items-center justify-center gap-2 cursor-pointer transition-all active:scale-[0.99]"
                  >Apply Filters</button>
                </div>
              </div>
            </div>
          );
        })()}
    </>
  );
}
