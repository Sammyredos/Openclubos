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



export function SyncContactsScreen({ ctx }: { ctx: any }) {
  const {
    targetScreen,
    showToast,
    switchScreen,
    goBack,
    setShowContactsConnected,
    setShowContactsModal,
    setContactsTabFilter,
    isSyncingContacts,
    setIsSyncingContacts
  } = ctx;

  return (
    <>
        {targetScreen === "sync-contacts" && (() => {
          return (
            <div className="flex-1 min-h-full flex flex-col bg-[#f5f1e6] pb-8 relative overflow-y-auto">
              {/* Top Navigation Bar: Unified 16px top offset, 24px horizontal gutters */}
              <div className="w-full max-w-sm mx-auto px-6 pt-4 pb-3 flex items-center justify-between shrink-0">
                <button
                  type="button"
                  onClick={() => (typeof goBack === "function" ? goBack("add-friends") : switchScreen("add-friends"))}
                  className="h-10 w-10 rounded-full border border-[#0f3d2e]/12 bg-[#fffdf7] shadow-2xs flex items-center justify-center text-[#0f3d2e] hover:bg-white active:scale-95 transition-all cursor-pointer shrink-0"
                  title="Back to Add Friends"
                  aria-label="Back"
                >
                  <ArrowLeft className="h-5 w-5 text-[#0f3d2e] stroke-[2.2]" />
                </button>
                <div className="w-10" />
              </div>

              {/* Screen Content Body */}
              <div className="w-full max-w-sm mx-auto px-6 flex-1 flex flex-col justify-between pt-2 pb-6">
                <div className="flex flex-col items-center text-center">
                  {/* Double-Halo Lime Hero Badge (Mobile Editorial Standard) */}
                  <div className="relative w-[104px] h-[104px] rounded-full bg-[#c9f26b]/35 border border-[#0f3d2e]/10 flex items-center justify-center shadow-xs mt-4 mb-8">
                    <div className="w-14 h-14 rounded-2xl bg-[#c9f26b] border border-[#0f3d2e]/10 flex items-center justify-center text-[#0f3d2e] relative shadow-2xs">
                      <svg viewBox="0 0 24 24" className="w-7 h-7" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                        <path d="M4 4h14a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H4" />
                        <path d="M4 2v20" />
                        <circle cx="12" cy="9.5" r="2.8" />
                        <path d="M7 17.5a4.5 4.5 0 0 1 9 0" />
                        <line x1="1.5" y1="6" x2="4" y2="6" />
                        <line x1="1.5" y1="11" x2="4" y2="11" />
                        <line x1="1.5" y1="16" x2="4" y2="16" />
                      </svg>
                    </div>

                    {/* Shield Indicator Top-Right Badge */}
                    <div className="absolute top-0 right-0 w-7 h-7 rounded-full bg-[#0f3d2e] border-2 border-[#f5f1e6] shadow-xs flex items-center justify-center">
                      <Shield className="w-3.5 h-3.5 text-[#c9f26b]" />
                    </div>
                  </div>

                  {/* Heading */}
                  <h2 className="text-[26px] font-bold text-[#0f3d2e] tracking-tight leading-tight mb-2.5">
                    Sync Your Contacts
                  </h2>

                  {/* Description */}
                  <p className="text-[13.5px] text-[#0f3d2e]/65 leading-snug max-w-[285px] mb-8">
                    Find friends and fellow club members who are already on <strong className="font-bold text-[#0f3d2e]">OpenclubOS</strong>.
                  </p>

                  {/* Benefit Cards */}
                  <div className="w-full space-y-3 mb-6">
                    {/* Benefit Card 1: Auto-Connect */}
                    <div className="w-full bg-[#fffdf7] rounded-2xl p-4 flex items-center gap-3.5 border border-[#0f3d2e]/10 shadow-2xs text-left relative overflow-hidden group">
                      {/* Fitted Background Pattern: Social Discovery Golfer Constellation & Connection Node Mesh */}
                      <svg
                        className="absolute inset-0 w-full h-full pointer-events-none opacity-45 transition-opacity duration-300 group-hover:opacity-60"
                        viewBox="0 0 340 64"
                        fill="none"
                        preserveAspectRatio="none"
                      >
                        <defs>
                          <radialGradient id="autoConnectGlow" cx="88%" cy="50%" r="60%">
                            <stop offset="0%" stopColor="#009A60" stopOpacity="0.10" />
                            <stop offset="100%" stopColor="#009A60" stopOpacity="0" />
                          </radialGradient>
                        </defs>
                        <rect width="100%" height="100%" fill="url(#autoConnectGlow)" />
                        {/* Interconnected friendship nodes & graph lines */}
                        <line x1="210" y1="36" x2="252" y2="20" stroke="#009A60" strokeWidth="0.9" opacity="0.18" />
                        <line x1="252" y1="20" x2="295" y2="38" stroke="#009A60" strokeWidth="0.9" opacity="0.18" />
                        <line x1="252" y1="20" x2="278" y2="12" stroke="#009A60" strokeWidth="0.7" strokeDasharray="2 2" opacity="0.14" />
                        <line x1="295" y1="38" x2="328" y2="24" stroke="#009A60" strokeWidth="0.9" opacity="0.18" />
                        <circle cx="210" cy="36" r="3" fill="#009A60" opacity="0.22" />
                        <circle cx="252" cy="20" r="3.5" fill="#009A60" opacity="0.28" />
                        <circle cx="278" cy="12" r="2" fill="#009A60" opacity="0.20" />
                        <circle cx="295" cy="38" r="4" fill="#009A60" opacity="0.30" />
                        <circle cx="328" cy="24" r="3" fill="#009A60" opacity="0.25" />
                      </svg>

                      <div className="relative z-10 w-9 h-9 rounded-xl bg-[#c9f26b] border border-[#0f3d2e]/10 flex items-center justify-center shrink-0">
                        <Users className="w-4 h-4 text-[#0f3d2e]" />
                      </div>
                      <span className="relative z-10 text-[12.5px] font-bold text-[#0f3d2e]">
                        Auto-Connect with Friends
                      </span>
                    </div>

                    {/* Benefit Card 2: Secure & Private Sync */}
                    <div className="w-full bg-[#fffdf7] rounded-2xl p-4 flex items-center gap-3.5 border border-[#0f3d2e]/10 shadow-2xs text-left relative overflow-hidden group">
                      {/* Fitted Background Pattern: Hexagonal Cryptographic Vault Mesh & Privacy Shield Matrix */}
                      <svg
                        className="absolute inset-0 w-full h-full pointer-events-none opacity-45 transition-opacity duration-300 group-hover:opacity-60"
                        viewBox="0 0 340 64"
                        fill="none"
                        preserveAspectRatio="none"
                      >
                        <defs>
                          <pattern id="secureHexGrid" width="24" height="20.78" patternUnits="userSpaceOnUse">
                            <path d="M12 0 L24 6.93 L24 20.78 L12 27.71 L0 20.78 L0 6.93 Z" fill="none" stroke="#009A60" strokeWidth="0.7" strokeOpacity="0.07" />
                          </pattern>
                          <radialGradient id="secureVaultGlow" cx="92%" cy="50%" r="55%">
                            <stop offset="0%" stopColor="#009A60" stopOpacity="0.10" />
                            <stop offset="100%" stopColor="#009A60" stopOpacity="0" />
                          </radialGradient>
                        </defs>
                        <rect width="100%" height="100%" fill="url(#secureHexGrid)" />
                        <rect width="100%" height="100%" fill="url(#secureVaultGlow)" />
                        {/* Security concentric privacy radar rings */}
                        <circle cx="295" cy="32" r="18" stroke="#009A60" strokeWidth="0.9" strokeDasharray="3 3" opacity="0.18" fill="none" />
                        <circle cx="295" cy="32" r="28" stroke="#009A60" strokeWidth="0.7" opacity="0.12" fill="none" />
                      </svg>

                      <div className="relative z-10 w-9 h-9 rounded-xl bg-[#c9f26b] border border-[#0f3d2e]/10 flex items-center justify-center shrink-0">
                        <Lock className="w-4 h-4 text-[#0f3d2e]" />
                      </div>
                      <span className="relative z-10 text-[12.5px] font-bold text-[#0f3d2e]">
                        Secure & Private Sync
                      </span>
                    </div>
                  </div>
                </div>

                {/* Action Buttons */}
                <div className="w-full space-y-3 pt-4">
                  <button
                    type="button"
                    disabled={isSyncingContacts}
                    onClick={async () => {
                      setIsSyncingContacts(true);
                      try {
                        // Use real native Web Contact Picker API when available (Android Chrome / supported browsers)
                        let pickedRealContacts: Array<{ name: string; phone: string; email?: string }> = [];
                        const navAny = typeof navigator !== "undefined" ? (navigator as any) : null;
                        if (navAny?.contacts && typeof navAny.contacts.select === "function") {
                          try {
                            const selected = await navAny.contacts.select(["name", "tel", "email"], { multiple: true });
                            if (Array.isArray(selected)) {
                              pickedRealContacts = selected
                                .map((c: any) => ({
                                  name: Array.isArray(c.name) ? String(c.name[0] || "").trim() : String(c.name || "").trim(),
                                  phone: Array.isArray(c.tel) ? String(c.tel[0] || "").trim() : String(c.tel || "").trim(),
                                  email: Array.isArray(c.email) ? String(c.email[0] || "").trim() : String(c.email || "").trim(),
                                }))
                                .filter((c) => c.name || c.phone || c.email);
                            }
                          } catch {
                            // User cancelled picker or device denied; fall back to real OpenClubOS clubmates
                          }
                        }
                        try {
                          if (pickedRealContacts.length > 0) {
                            sessionStorage.setItem("openclub_real_picked_contacts", JSON.stringify(pickedRealContacts));
                          }
                          localStorage.setItem("openclub_contacts_synced", "true");
                        } catch { }
                        setShowContactsConnected(true);
                        showToast(
                          pickedRealContacts.length > 0
                            ? `Synced ${pickedRealContacts.length} real contacts from your phone.`
                            : "Connected! Showing real golfers from your club & network.",
                          "success",
                          "CONTACTS CONNECTED",
                        );
                        setContactsTabFilter("all");
                        switchScreen("add-friends");
                        setShowContactsModal(true);
                      } finally {
                        setIsSyncingContacts(false);
                      }
                    }}
                    className="w-full py-3.5 rounded-2xl bg-[#0f3d2e] hover:bg-[#1f6b4f] active:scale-[0.98] text-white font-bold text-sm capitalize shadow-lg shadow-[#009A60]/25 transition-all flex items-center justify-center gap-2 cursor-pointer disabled:opacity-70"
                  >
                    {isSyncingContacts ? (
                      <>
                        <Loader2 className="w-4 h-4 animate-spin text-white" />
                        <span>Syncing Contacts...</span>
                      </>
                    ) : (
                      "Allow Access"
                    )}
                  </button>

                  <button
                    type="button"
                    onClick={() => (typeof goBack === "function" ? goBack("add-friends") : switchScreen("add-friends"))}
                    className="w-full py-2.5 text-center text-xs font-bold text-[#0f3d2e]/60 hover:text-[#0f3d2e] transition-colors cursor-pointer"
                  >
                    Maybe Later
                  </button>
                </div>
              </div>
            </div>
          );
        })()}
    </>
  );
}
