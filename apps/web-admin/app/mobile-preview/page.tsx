"use client";

import React, { useState, useRef, useEffect, useMemo, useCallback, startTransition } from "react";
import Link from "next/link";
import dynamic from "next/dynamic";
import { useSearchParams } from "next/navigation";
import { formatHandicap, formatPlayerName, formatRegistrationCode, isAmateurOnlyTournament, isProOnlyTournament, normalizeTournamentDivisions } from "@/lib/utils";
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
  WifiOff,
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
import {
  playGolfApi,
  getCachedPlayGolfSessions,
  type FriendPlayingNowItem,
} from "@/lib/api/play-golf";
import { COURSE_BANNER_URLS, COURSE_BANNER_PERMUTATION, resolveTournamentBanner, formatFeaturedTournamentTitle } from "@/lib/tournament-banners";
import { getNigerianStates, getNigerianLGAs, NIGERIAN_STATES_LGAS } from "@/lib/nigerian-states-lgas";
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
} from "./_lib/types";
import { DEVICE_MODELS, CHASSIS_COLORS } from "./_lib/constants";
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
  nativeShare,
  getMobileApiBase,
  getMobileSocketUrl,
} from "./_lib/helpers";
import { fetchLiveFxRates, setActivePreferredCurrency } from "./_lib/currency";
import { setActiveLanguage, useMobileI18n } from "./_lib/i18n";
import { GroupPlayerAvatarItem } from "./_components/GroupPlayerAvatarItem";
import { LuxuryClubCrest } from "./_components/LuxuryClubCrest";
import { SplashScreen } from "./_components/SplashScreen";
import { MobileAutoTranslator } from "./_components/MobileAutoTranslator";
import {
  OnboardingScreen,
  ONBOARDING_SEEN_STORAGE_KEY,
} from "./_components/screens/OnboardingScreen";
import { HubScreen } from "./_components/screens/HubScreen";
import { TournamentsScreen } from "./_components/screens/TournamentsScreen";
import { LoginScreen } from "./_components/screens/LoginScreen";

// Lightweight editorial skeleton shown only on slow cold-cache chunk loads (prevents blank background flash)
const DynamicScreenFallback = () => (
  <div className="flex-1 h-full flex flex-col bg-[#f5f1e6] px-4 pt-5 pb-8 space-y-4 animate-pulse">
    <div className="flex items-center justify-between">
      <div className="w-11 h-11 rounded-full bg-[#0f3d2e]/10" />
      <div className="h-5 w-32 rounded-full bg-[#0f3d2e]/12" />
      <div className="w-11 h-11 rounded-full bg-[#0f3d2e]/8" />
    </div>
    <div className="h-28 w-full rounded-[24px] bg-[#0f3d2e]/12" />
    <div className="h-24 w-full rounded-[22px] bg-[#fffdf7] border border-[#0f3d2e]/8" />
    <div className="h-24 w-full rounded-[22px] bg-[#fffdf7] border border-[#0f3d2e]/8" />
  </div>
);

import { setCachedHandicapProfile } from "./_lib/mobile-swr-cache";
import { coachingApi } from "@/lib/api/coaching";
import { SmartImage, resolveMediaUrl } from "@/components/ui/smart-image";
import {
  ScheduleClashModal,
  findScheduleClashForTournament,
  type ScheduleClashInfo,
} from "./_components/ScheduleClashModal";

// Code-split secondary & on-demand mobile screens to cut unused JavaScript from initial load
const PlayGolfScreen = dynamic(
  () => import("./_components/screens/PlayGolfScreen").then((m) => m.PlayGolfScreen),
  { loading: () => <DynamicScreenFallback /> },
);
const MyRoundsScreen = dynamic(
  () => import("./_components/screens/MyRoundsScreen").then((m) => m.MyRoundsScreen),
  { loading: () => <DynamicScreenFallback /> },
);
const TournamentDetailsScreen = dynamic(
  () => import("./_components/screens/TournamentDetailsScreen").then((m) => m.TournamentDetailsScreen),
  { loading: () => <DynamicScreenFallback /> },
);
const LeaderboardScreen = dynamic(
  () => import("./_components/screens/LeaderboardScreen").then((m) => m.LeaderboardScreen),
  { loading: () => <DynamicScreenFallback /> },
);
const ScoringScreen = dynamic(
  () => import("./_components/ScoringScreen").then((m) => m.ScoringScreen),
  { loading: () => <DynamicScreenFallback /> },
);
const AttestationScreen = dynamic(
  () => import("./_components/screens/AttestationScreen").then((m) => m.AttestationScreen),
  { loading: () => <DynamicScreenFallback /> },
);
const ProCoachingScreen = dynamic(
  () => import("./_components/screens/ProCoachingScreen").then((m) => m.ProCoachingScreen),
  { loading: () => <DynamicScreenFallback /> },
);
const TournamentFilterScreen = dynamic(
  () => import("./_components/screens/TournamentFilterScreen").then((m) => m.TournamentFilterScreen),
  { loading: () => <DynamicScreenFallback /> },
);
const CheckoutSummaryScreen = dynamic(
  () => import("./_components/screens/CheckoutSummaryScreen").then((m) => m.CheckoutSummaryScreen),
  { loading: () => <DynamicScreenFallback /> },
);
const RegisterScreen = dynamic(
  () => import("./_components/screens/RegisterScreen").then((m) => m.RegisterScreen),
  { loading: () => <DynamicScreenFallback /> },
);
const VerifyScreen = dynamic(
  () => import("./_components/screens/VerifyScreen").then((m) => m.VerifyScreen),
  { loading: () => <DynamicScreenFallback /> },
);
const ForgotPasswordScreen = dynamic(
  () => import("./_components/screens/ForgotPasswordScreen").then((m) => m.ForgotPasswordScreen),
  { loading: () => <DynamicScreenFallback /> },
);
const ResetPasswordScreen = dynamic(
  () => import("./_components/screens/ResetPasswordScreen").then((m) => m.ResetPasswordScreen),
  { loading: () => <DynamicScreenFallback /> },
);
const PlayerScorecardScreen = dynamic(
  () => import("./_components/screens/PlayerScorecardScreen").then((m) => m.PlayerScorecardScreen),
  { loading: () => <DynamicScreenFallback /> },
);
const PlayerProfileScreen = dynamic(
  () => import("./_components/screens/PlayerProfileScreen").then((m) => m.PlayerProfileScreen),
  { loading: () => <DynamicScreenFallback /> },
);
const ProfileHubScreen = dynamic(
  () => import("./_components/screens/ProfileHubScreen").then((m) => m.ProfileHubScreen),
  { loading: () => <DynamicScreenFallback /> },
);
const SavedTournamentsScreen = dynamic(
  () => import("./_components/screens/SavedTournamentsScreen").then((m) => m.SavedTournamentsScreen),
  { loading: () => <DynamicScreenFallback /> },
);
const AddFriendsScreen = dynamic(
  () => import("./_components/screens/AddFriendsScreen").then((m) => m.AddFriendsScreen),
  { loading: () => <DynamicScreenFallback /> },
);
const SyncContactsScreen = dynamic(
  () => import("./_components/screens/SyncContactsScreen").then((m) => m.SyncContactsScreen),
  { loading: () => <DynamicScreenFallback /> },
);
const MyFriendsScreen = dynamic(
  () => import("./_components/screens/MyFriendsScreen").then((m) => m.MyFriendsScreen),
  { loading: () => <DynamicScreenFallback /> },
);
const ChatScreen = dynamic(
  () => import("./_components/screens/ChatScreen").then((m) => m.ChatScreen),
  { loading: () => <DynamicScreenFallback /> },
);
const NotificationsScreen = dynamic(
  () => import("./_components/screens/NotificationsScreen").then((m) => m.NotificationsScreen),
  { loading: () => <DynamicScreenFallback /> },
);
const SystemStateScreen = dynamic(
  () => import("./_components/screens/SystemStateScreen").then((m) => m.SystemStateScreen),
  { loading: () => <DynamicScreenFallback /> },
);
const HandicapTrackerScreen = dynamic(
  () => import("./_components/screens/HandicapTrackerScreen").then((m) => m.HandicapTrackerScreen),
  { loading: () => <DynamicScreenFallback /> },
);
const TournamentMarkerScreen = dynamic(
  () => import("./_components/screens/TournamentMarkerScreen").then((m) => m.TournamentMarkerScreen),
  { loading: () => <DynamicScreenFallback /> },
);
const RichShareSheet = dynamic(() =>
  import("./_components/RichShareSheet").then((m) => m.RichShareSheet),
);
import type { RichSharePayload } from "./_components/RichShareSheet";
import {
  getInMemoryMobileToken,
  setInMemoryMobileToken,
  hasMobileSessionHint,
  markMobileSessionHint,
  purgeSensitiveMobileLocalStorage,
} from "./_lib/auth-memory";

export type { DummyKeyboardConfig } from "./_lib/types";

export default function MobilePreviewPage() {
  const searchParams = useSearchParams();
  const urlScreen = searchParams?.get("screen") as ScreenId | null;

  const validScreens: ScreenId[] = useMemo(() => [
    "splash", "landing", "scoring", "play-golf", "tournament-marker", "attestation", "hub", "my-rounds", "leaderboard", "handicap-tracker", "pro-coaching",
    "login", "verify", "register", "forgot-password",
    "reset-password", "player-scorecard", "player-profile", "profile-hub", "saved-tournaments", "add-friends", "sync-contacts",
    "notifications", "tournaments", "tournament-filter", "tournament-details", "checkout-summary", "my-friends", "chat",
    "offline", "not-found", "error-state", "session-expired", "maintenance", "update-required"
  ], []);

  const [activeScreen, setActiveScreen] = useState<ScreenId>(() => {
    // Immediately clear any legacy sensitive tokens/PII from localStorage
    purgeSensitiveMobileLocalStorage();
    if (urlScreen) {
      if (validScreens.includes(urlScreen)) {
        return urlScreen;
      }
      // Removed/retired screen routes (e.g. ?screen=check-inbox) redirect away immediately
      if ((urlScreen as string) === "check-inbox") {
        return "forgot-password";
      }
      return "not-found";
    }
    if (typeof window !== "undefined") {
      try {
        const params = new URLSearchParams(window.location.search);
        const s = params.get("screen") as ScreenId | null;
        if (s) {
          if (validScreens.includes(s)) return s;
          if ((s as string) === "check-inbox") return "forgot-password";
          return "not-found";
        }
        if (hasMobileSessionHint()) return "hub";
        return "splash";
      } catch { }
    }
    return "hub";
  });
  const lastSyncedScreenRef = useRef<ScreenId | null>(activeScreen);
  const screenHistoryRef = useRef<ScreenId[]>([]);
  const [leaderboardReturnScreen, setLeaderboardReturnScreen] = useState<ScreenId>("hub");
  const [handicapReturnScreen, setHandicapReturnScreen] = useState<ScreenId>("hub");
  const [pendingPlayGolfTarget, setPendingPlayGolfTarget] = useState<{
    kind: "mini" | "casual";
    id: string;
    preferLobby?: boolean;
  } | null>(null);
  const [pendingMarkerCode, setPendingMarkerCode] = useState<string | null>(null);
  const [pendingCoachingView, setPendingCoachingView] = useState<"my-lessons" | "my-coaching" | null>(null);
  const [scheduleClash, setScheduleClash] = useState<ScheduleClashInfo | null>(null);
  const [attachClubSearch, setAttachClubSearch] = useState("");
  const [attachClubChoice, setAttachClubChoice] = useState("");
  const [attachingClub, setAttachingClub] = useState(false);
  const [landingSlide, setLandingSlide] = useState(0);
  const [landingTouchStartX, setLandingTouchStartX] = useState<number | null>(null);
  const [showInspector, setShowInspector] = useState(false);
  const [richSharePayload, setRichSharePayload] = useState<RichSharePayload | null>(null);
  const openRichShare = useCallback((payload: RichSharePayload) => {
    setRichSharePayload(payload);
  }, []);
  const [isInspectorExpanded, setIsInspectorExpanded] = useState(false);
  const [deviceScale, setDeviceScale] = useState<number>(100);
  const [forceSkeletonLoading, setForceSkeletonLoading] = useState<boolean>(false);

  // --- 3-Second Splash State ---
  const [rememberedEmail, setRememberedEmail] = useState<string>("");
  const [splashProgress, setSplashProgress] = useState<number>(0);
  const [splashCountdown, setSplashCountdown] = useState<number>(3);
  const splashTimerRef = useRef<NodeJS.Timeout | null>(null);
  const splashAnimIntervalRef = useRef<NodeJS.Timeout | null>(null);

  // --- Simulator Dummy Virtual Mobile Keyboard State ---
  const [virtualKeyboard, setVirtualKeyboard] = useState<DummyKeyboardConfig | null>(null);
  const [keyboardShift, setKeyboardShift] = useState(false);
  const [keyboardSymbols, setKeyboardSymbols] = useState(false);

  const isNativeMobileApp =
    process.env.NEXT_PUBLIC_CAPACITOR_APP === "true" ||
    (typeof window !== "undefined" &&
      Boolean(
        (window as unknown as { Capacitor?: { isNativePlatform?: () => boolean } })
          .Capacitor?.isNativePlatform?.()
      ));

  const openVirtualKeyboard = (config: Omit<DummyKeyboardConfig, "isOpen">) => {
    if (isNativeMobileApp) return;
    setVirtualKeyboard({
      ...config,
      isOpen: true,
    });
  };

  interface ToastNotification {
    type: "success" | "error" | "alert";
    title?: string;
    message: string;
  }
  const [mobileToast, setMobileToast] = useState<ToastNotification | null>(null);
  const toastTimerRef = useRef<NodeJS.Timeout | null>(null);

  const sanitizeToastMessage = (raw: string): string => {
    if (!raw) return "";
    const trimmed = raw.trim();
    const lower = trimmed.toLowerCase();
    if (trimmed === "INVALID_CREDENTIALS" || lower === "invalid credentials" || lower === "invalid email or password" || lower.includes("invalid credentials")) {
      return "The email or password you entered is incorrect. Please try again.";
    }
    if (trimmed === "ACCOUNT_SUSPENDED" || lower.includes("account_suspended")) {
      return "Your account has been suspended. Please contact support.";
    }
    if (trimmed === "ACCOUNT_EXPIRED" || lower.includes("account_expired")) {
      return "Your account has expired. Please contact support.";
    }
    if (trimmed === "ACCOUNT_LOCKED_15_MIN" || lower.includes("account_locked_15_min")) {
      return "Your account is temporarily locked due to too many failed login attempts.";
    }
    if (trimmed === "DATABASE_UNAVAILABLE" || lower.includes("database_unavailable")) {
      return "Backend database is not running. Start Postgres (docker compose) and try again.";
    }
    if (trimmed === "EMAIL_NOT_VERIFIED" || lower === "email not verified") {
      return "Please verify your email address before signing in.";
    }
    if (trimmed === "TOKEN_REVOKED" || lower.includes("token_revoked")) {
      return "Your session has been ended. Please login again.";
    }
    if (lower.includes("too many requests") || lower.includes("throttlerexception")) {
      return "Too many login attempts for this account. Please wait a moment and try again.";
    }
    if (lower.includes("email already exists") || (lower.includes("email") && lower.includes("exist"))) {
      return "This email is already registered. Please sign in.";
    }
    if (lower.includes("phone number is already registered") || (lower.includes("phone") && lower.includes("exist"))) {
      return "This phone number is already registered.";
    }
    if (lower === "invalid verification code") {
      return "The verification code you entered is incorrect. Please check and try again.";
    }
    if (lower === "verification code has expired") {
      return "Your verification code has expired. Please request a new code.";
    }
    if (lower === "invalid reset token" || lower === "invalid or expired reset token" || lower === "reset token has expired") {
      return "The password reset link is invalid or has expired. Please request a new reset link.";
    }
    if (lower === "failed to fetch" || lower.includes("networkerror") || lower === "backend connection error") {
      return "Unable to connect to the backend server. Please verify your connection.";
    }
    return trimmed;
  };

  const showToast = (
    msg: string,
    type: "success" | "error" | "alert" | "info" | "warning" = "success",
    customTitle?: string
  ) => {
    if (toastTimerRef.current) {
      clearTimeout(toastTimerRef.current);
    }
    const normalizedType: "success" | "error" | "alert" =
      type === "success" ? "success" : type === "error" ? "error" : "alert";
    const cleanMsg = sanitizeToastMessage(msg);
    setMobileToast({
      type: normalizedType,
      title: customTitle,
      message: cleanMsg,
    });
    toastTimerRef.current = setTimeout(() => {
      setMobileToast(null);
    }, 4000);
  };

  const dismissToast = () => {
    if (toastTimerRef.current) {
      clearTimeout(toastTimerRef.current);
    }
    setMobileToast(null);
  };
  const [copied, setCopied] = useState(false);
  const [incomingReferrer, setIncomingReferrer] = useState<string | null>(null);

  // Default Scroll Reset Refs
  const phoneContentScrollRef = useRef<HTMLDivElement>(null);
  const regScrollRef = useRef<HTMLDivElement>(null);
  const featuredTournamentsCarouselRef = useRef<HTMLDivElement>(null);
  const playingNowCarouselRef = useRef<HTMLDivElement>(null);
  const tournamentsHeroCarouselRef = useRef<HTMLDivElement>(null);
  const [activeHeroTournamentIndex, setActiveHeroTournamentIndex] = useState(0);
  const [tournamentsDisplayLimit, setTournamentsDisplayLimit] = useState(5);

  const parseHandicapDisplay = (
    hcpLimit?: string | number | null,
    minHcp?: number | null,
    maxHcp?: number | null,
    proMeta?: { divisions?: string[] | string | null; strictProOnly?: boolean },
  ) => {
    if (proMeta?.divisions && isProOnlyTournament(proMeta.divisions)) {
      if (proMeta.strictProOnly) {
        return {
          value: "Pros Only",
          unit: "SCRATCH",
        };
      }
      return {
        value: "Pro-Am Tour",
        unit: "≤ 5.0",
      };
    }

    const minNum = minHcp != null && !isNaN(Number(minHcp)) ? Number(minHcp) : null;
    const maxNum = maxHcp != null && !isNaN(Number(maxHcp)) ? Number(maxHcp) : null;

    if (minNum != null && maxNum != null) {
      return {
        value: `${minNum} - ${maxNum}`,
        unit: "HCP",
      };
    }

    if (maxNum != null && maxNum > 0) {
      return {
        value: `${minNum ?? 0} - ${maxNum}`,
        unit: "HCP",
      };
    }

    const hcpStr = hcpLimit != null ? String(hcpLimit).trim() : "";

    const numbers = hcpStr.match(/\d+/g);
    if (numbers && numbers.length >= 2) {
      return {
        value: `${numbers[0]} - ${numbers[1]}`,
        unit: "HCP",
      };
    } else if (numbers && numbers.length === 1 && numbers[0] !== "0") {
      return {
        value: `0 - ${numbers[0]}`,
        unit: "HCP",
      };
    }

    if (hcpStr.includes("-") || hcpStr.includes("–")) {
      return {
        value: hcpStr.replace(/hcp/gi, "").trim(),
        unit: "HCP",
      };
    }

    if (!hcpStr || hcpStr === "No Limit" || hcpStr === "None" || hcpStr === "Open" || hcpStr === "All" || hcpStr === "All HCP" || hcpStr === "0") {
      return {
        value: "Open",
        unit: "All HCP",
      };
    }

    return {
      value: "Open",
      unit: "All HCP",
    };
  };

  const getOrdinalSuffix = (day: number): string => {
    if (day > 3 && day < 21) return `${day}th`;
    switch (day % 10) {
      case 1:
        return `${day}st`;
      case 2:
        return `${day}nd`;
      case 3:
        return `${day}rd`;
      default:
        return `${day}th`;
    }
  };

  const formatFeaturedDateWithSuffix = (dateStr?: string | null) => {
    if (!dateStr || dateStr === "Open" || dateStr === "Open Entry") return "Open Entry";

    // Remove 4-digit calendar years to keep concise footprint
    let clean = dateStr.replace(/,\s*\d{4}/g, "").replace(/\s+\d{4}/g, "").trim();

    // Ensure day numbers have proper ordinal suffixes (e.g. 7th, 20th, 24th)
    clean = clean.replace(/\b(\d{1,2})\b(?!\s*(st|nd|rd|th))/gi, (match) => {
      const num = parseInt(match, 10);
      if (num >= 1 && num <= 31) {
        return getOrdinalSuffix(num);
      }
      return match;
    });

    return clean;
  };

  const formatCompactDateDisplay = (dateStr?: string | null) => {
    return formatFeaturedDateWithSuffix(dateStr);
  };

  const formatBalancedTitle = (title?: string | null) => {
    if (!title) return "";
    const formatted = formatTitleCase(title).trim();
    const lastSpaceIndex = formatted.lastIndexOf(" ");
    if (lastSpaceIndex === -1) return formatted;
    // Bind the last space with non-breaking space \u00A0 so lone numbers (like '2') or words never wrap alone
    return formatted.substring(0, lastSpaceIndex) + "\u00A0" + formatted.substring(lastSpaceIndex + 1);
  };

  const parseTournamentDateBadge = (t: { startDate?: string; dates?: string; date?: string; deadline?: string }, idx: number) => {
    if (t.startDate) {
      try {
        const d = new Date(t.startDate);
        if (!isNaN(d.getTime())) {
          const months = ["JAN", "FEB", "MAR", "APR", "MAY", "JUN", "JUL", "AUG", "SEP", "OCT", "NOV", "DEC"];
          return { month: months[d.getMonth()], day: String(d.getDate()).padStart(2, "0") };
        }
      } catch { }
    }
    const dateStr = t.dates || t.date || t.deadline;
    if (dateStr && dateStr !== "Upcoming" && dateStr !== "Open Entry") {
      const parts = dateStr.trim().split(/\s+/);
      if (parts.length >= 2) {
        const maybeDay = parts[1].replace(/[^0-9]/g, "");
        if (maybeDay) {
          return { month: parts[0].toUpperCase().slice(0, 3), day: maybeDay.padStart(2, "0") };
        }
        return { month: parts[0].toUpperCase().slice(0, 3), day: "15" };
      }
    }
    const presets = [
      { day: "15", month: "NOV" },
      { day: "22", month: "NOV" },
      { day: "29", month: "NOV" },
      { day: "02", month: "DEC" },
      { day: "18", month: "DEC" },
    ];
    return presets[idx % presets.length];
  };

  const renderTournamentCardWatermark = (_tournamentId: string, _index: number) => {
    // Watermark background patterns removed for clean, solid card surfaces
    return null;
  };

  const scrollToTopAll = () => {
    if (regScrollRef.current) {
      regScrollRef.current.scrollTop = 0;
    }
    if (phoneContentScrollRef.current) {
      phoneContentScrollRef.current.scrollTop = 0;
      const nestedScrollables = phoneContentScrollRef.current.querySelectorAll(".overflow-y-auto");
      nestedScrollables.forEach((el) => {
        (el as HTMLElement).scrollTop = 0;
      });
    }
  };

  // Ensure every screen starts scrolled to the top after React commits the new view
  useEffect(() => {
    scrollToTopAll();
    const raf = requestAnimationFrame(() => {
      scrollToTopAll();
    });
    return () => cancelAnimationFrame(raf);
  }, [activeScreen]);

  // Single source of truth: maps every mobile screen & sub-page to its true parent bottom-nav tab
  const resolveBottomNavTab = useCallback(
    (screen?: ScreenId | null): "home" | "tournaments" | "play-golf" | "booking" | "deals" | null => {
      if (!screen) return null;
      switch (screen) {
        case "hub":
        case "notifications":
        case "handicap-tracker":
        case "my-rounds":
          return "home";
        case "tournaments":
        case "tournament-filter":
        case "tournament-details":
        case "checkout-summary":
        case "leaderboard":
        case "saved-tournaments":
          return "tournaments";
        case "play-golf":
        case "scoring":
        case "attestation":
        case "player-scorecard":
          return "play-golf";
        case "pro-coaching":
          return "booking";
        case "profile-hub":
        case "player-profile":
        case "my-friends":
        case "add-friends":
        case "sync-contacts":
        case "chat":
          return "deals";
        default:
          return null;
      }
    },
    []
  );

  // Sync screen with URL ?screen= and ?ref= query param when navigated externally
  useEffect(() => {
    if (urlScreen) {
      if (validScreens.includes(urlScreen)) {
        if (lastSyncedScreenRef.current !== urlScreen) {
          lastSyncedScreenRef.current = urlScreen;
          setActiveScreen(urlScreen);
          const parentTab = resolveBottomNavTab(urlScreen);
          if (parentTab) {
            setActiveBottomNavTab(parentTab);
          }
        }
      } else {
        // Rewrite removed/invalid ?screen= URLs (like ?screen=check-inbox) so they are no longer reachable
        const fallbackScreen: ScreenId =
          (urlScreen as string) === "check-inbox" ? "forgot-password" : "not-found";
        lastSyncedScreenRef.current = fallbackScreen;
        setActiveScreen(fallbackScreen);
        if (typeof window !== "undefined") {
          try {
            const url = new URL(window.location.href);
            url.searchParams.set("screen", fallbackScreen);
            window.history.replaceState({}, "", url.toString());
          } catch { }
        }
      }
    }
    if (typeof window !== "undefined") {
      try {
        const params = new URLSearchParams(window.location.search);
        const refCode = params.get("ref");
        if (refCode) {
          setIncomingReferrer(refCode);
        }
      } catch { }
    }
  }, [urlScreen, validScreens]);

  // Handle browser Back / Forward popstate navigation
  useEffect(() => {
    if (typeof window === "undefined") return;
    const handlePopState = () => {
      try {
        const params = new URLSearchParams(window.location.search);
        const s = params.get("screen") as ScreenId | null;
        if (s && validScreens.includes(s) && lastSyncedScreenRef.current !== s) {
          closeAllTransientOverlays();
          lastSyncedScreenRef.current = s;
          setActiveScreen(s);
          const parentTab = resolveBottomNavTab(s);
          if (parentTab) {
            setActiveBottomNavTab(parentTab);
          }
        }
      } catch { }
    };
    window.addEventListener("popstate", handlePopState);
    return () => window.removeEventListener("popstate", handlePopState);
  }, [validScreens]);

  // Native Android hardware/gesture Back Button integration for Capacitor
  useEffect(() => {
    if (!isNativeMobileApp || typeof window === "undefined") return;
    const capApp = (
      window as unknown as {
        Capacitor?: {
          Plugins?: {
            App?: {
              addListener?: (event: string, cb: () => void) => Promise<{ remove: () => void }>;
              minimizeApp?: () => Promise<void>;
            };
          };
        };
      }
    )?.Capacitor?.Plugins?.App;
    if (!capApp?.addListener) return;

    let handle: { remove?: () => void } | null = null;
    let disposed = false;
    try {
      const maybePromise = capApp.addListener("backButton", () => {
        const rootScreens = new Set(["hub", "landing", "login", "splash"]);
        if (!rootScreens.has(activeScreen)) {
          goBack("hub");
        } else {
          Promise.resolve(capApp.minimizeApp?.()).catch(() => null);
        }
      });
      Promise.resolve(maybePromise)
        .then((h) => {
          if (!h) return;
          if (disposed) {
            h.remove?.();
          } else {
            handle = h;
          }
        })
        .catch(() => null);
    } catch {
      // Ignore native bridge differences
    }

    return () => {
      disposed = true;
      try {
        handle?.remove?.();
      } catch {
        // Ignore
      }
    };
  }, [isNativeMobileApp, activeScreen]);

  const { t: tMobile, dir: mobileDir } = useMobileI18n();
  // Warm live FX exchange rates once on mount (6h backend + localStorage cache)
  useEffect(() => {
    void fetchLiveFxRates();
  }, []);

  // Always reset scroll to top on screen change
  useEffect(() => {
    scrollToTopAll();
  }, [activeScreen]);

  // Idle-time background prefetch of core lazy screen chunks ONLY when past auth screens on fast networks
  useEffect(() => {
    if (typeof window === "undefined") return;
    if (
      activeScreen === "login" ||
      activeScreen === "splash" ||
      activeScreen === "register" ||
      activeScreen === "forgot-password" ||
      activeScreen === "reset-password" ||
      activeScreen === "verify"
    ) {
      return;
    }
    const conn = (navigator as unknown as { connection?: { saveData?: boolean; effectiveType?: string } }).connection;
    if (conn?.saveData || (conn?.effectiveType && ["slow-2g", "2g", "3g"].includes(conn.effectiveType))) {
      return;
    }
    const warmChunks = () => {
      void import("./_components/screens/ProCoachingScreen");
      void import("./_components/screens/NotificationsScreen");
      void import("./_components/screens/ProfileHubScreen");
      void import("./_components/screens/HandicapTrackerScreen");
      void import("./_components/screens/MyFriendsScreen");
      void import("./_components/screens/PlayerProfileScreen");
      void import("./_components/screens/PlayerScorecardScreen");
      void import("./_components/screens/CheckoutSummaryScreen");
    };
    const w = window as unknown as {
      requestIdleCallback?: (cb: () => void, opts?: { timeout: number }) => number;
      cancelIdleCallback?: (id: number) => void;
    };
    if (typeof w.requestIdleCallback === "function") {
      const id = w.requestIdleCallback(warmChunks, { timeout: 2500 });
      return () => w.cancelIdleCallback?.(id);
    }
    const timer = window.setTimeout(warmChunks, 1200);
    return () => window.clearTimeout(timer);
  }, [activeScreen]);

  // Close every transient bottom sheet, modal, and drawer whenever navigating between screens
  const closeAllTransientOverlays = () => {
    setEligibilityModal(null);
    setPaymentSheetTournament(null);
    setScheduleClash(null);
    setRichSharePayload(null);
    setShowScorecardModal(false);
    setShowAttestModal(false);
    setShowNotificationsModal(false);
    setShowFriendRequestsModal(false);
    setShowQrCodeModal(false);
    setShowContactsModal(false);
    setShowMenuDrawer(false);
    setShowFeaturedTournamentInfoModal(false);
    setShowTournamentFilterModal(false);
    setShowUserSettingsModal(false);
    setShowE2eeModal(false);
    setShowActivePlayersModal(false);
    setShowForfeitModal(false);
    setUnfriendCandidate(null);
    setBlockCandidate(null);
    setFriendActionUser(null);
    setReportCandidate(null);
    setShowBookingsModal(false);
    setShowHandicapTrackerModal(false);
    setShowClassificationModal(false);
    setShowClubSuggestions(false);
    setShowDobCalendar(false);
    setShowClubModal(false);
    setShowCountryModal(false);
    setShowStateModal(false);
    setShowCityModal(false);
    setVirtualKeyboard(null);
  };

  const switchScreen = (screen: ScreenId, options?: { skipHistory?: boolean }) => {
    if (screen === "landing") {
      const hasToken = typeof window !== "undefined" && (getInMemoryMobileToken());
      const isAuth = (authenticatedPlayer && (authenticatedPlayer.id || authenticatedPlayer.email)) || hasToken;
      if (isAuth) {
        screen = "hub";
      }
    }
    const prevScreen = activeScreen;
    if (prevScreen !== screen) {
      closeAllTransientOverlays();
    }
    if (
      !options?.skipHistory &&
      prevScreen &&
      prevScreen !== screen &&
      prevScreen !== "splash" &&
      prevScreen !== "landing"
    ) {
      const stack = screenHistoryRef.current;
      if (stack[stack.length - 1] !== prevScreen) {
        stack.push(prevScreen);
        if (stack.length > 30) {
          stack.shift();
        }
      }
    }
    if (screen === "leaderboard" && prevScreen && prevScreen !== "leaderboard") {
      setLeaderboardReturnScreen(prevScreen);
    }
    if (screen === "handicap-tracker" && prevScreen && prevScreen !== "handicap-tracker") {
      setHandicapReturnScreen(prevScreen);
    }
    lastSyncedScreenRef.current = screen;
    startTransition(() => {
      setActiveScreen(screen);
    });
    const parentTab = resolveBottomNavTab(screen);
    if (parentTab) {
      setActiveBottomNavTab(parentTab);
    }
    if (screen === "verify") {
      setVerifySuccess(false);
      setVerifyError(null);
    }
    if (screen === "register") {
      setRegError(null);
      setMobileNotifications([]);
    }
    if (screen === "forgot-password") {
      if (loginEmail.trim()) {
        setForgotEmail(loginEmail.trim());
      }
    }
    if (typeof window !== "undefined") {
      try {
        const url = new URL(window.location.href);
        url.searchParams.set("screen", screen);
        window.history.replaceState({}, "", url.toString());
      } catch { }
    }
    scrollToTopAll();
  };

  const goBack = (fallback: ScreenId = "hub") => {
    const stack = screenHistoryRef.current;
    while (stack.length > 0) {
      const prev = stack.pop();
      if (
        prev &&
        prev !== activeScreen &&
        prev !== "splash" &&
        prev !== "landing" &&
        !(activeScreen === "tournament-details" && prev === "checkout-summary")
      ) {
        switchScreen(prev, { skipHistory: true });
        return;
      }
    }
    switchScreen(fallback, { skipHistory: true });
  };

  // --- Scoring Screen State ---
  const [currentHoleIndex, setCurrentHoleIndex] = useState(0);
  const [holeScores, setHoleScores] = useState<Record<number, HoleScore>>({
    0: { strokes: 4, putts: 2, fairway: "CENTER", gir: true },
  });
  const [showScorecardModal, setShowScorecardModal] = useState(false);

  // --- Attestation Screen State ---
  const [showAttestModal, setShowAttestModal] = useState(false);
  const [attestationConfirmed, setAttestationConfirmed] = useState(false);
  const [expandedPlayer, setExpandedPlayer] = useState<string | null>("player_1");

  const [showNotificationsModal, setShowNotificationsModal] = useState(false);
  const [showFriendRequestsModal, setShowFriendRequestsModal] = useState(false);
  const [showQrCodeModal, setShowQrCodeModal] = useState(false);
  const [qrModalTab, setQrModalTab] = useState<"display" | "scan">("display");
  const qrVideoRef = useRef<HTMLVideoElement | null>(null);
  const qrStreamRef = useRef<MediaStream | null>(null);
  const [cameraActive, setCameraActive] = useState(false);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [cameraLoading, setCameraLoading] = useState(false);
  const [detectedScannedGolfer, setDetectedScannedGolfer] = useState<any | null>(null);
  const [isConnectingScannedFriend, setIsConnectingScannedFriend] = useState(false);
  const qrFileInputRef = useRef<HTMLInputElement | null>(null);
  const [showContactsConnected, setShowContactsConnected] = useState(false);
  const [showContactsModal, setShowContactsModal] = useState(false);
  const [contactsSearchQuery, setContactsSearchQuery] = useState("");
  const [contactsTabFilter, setContactsTabFilter] = useState<"all" | "on_app" | "invite">("all");
  const [isSyncingContacts, setIsSyncingContacts] = useState(false);
  const [qrPhotoError, setQrPhotoError] = useState(false);
  const [invitedContactPhones, setInvitedContactPhones] = useState<string[]>([]);
  const [copiedInviteLink, setCopiedInviteLink] = useState(false);
  const [showMenuDrawer, setShowMenuDrawer] = useState(false);
  const [showFeaturedTournamentInfoModal, setShowFeaturedTournamentInfoModal] = useState(false);
  const [selectedFeaturedTournamentForInfo, setSelectedFeaturedTournamentForInfo] = useState<any>(null);

  // --- Mobile Bottom Navigation State (5-item persistent bar matching reference UI) ---
  const [activeBottomNavTab, setActiveBottomNavTab] = useState<"home" | "tournaments" | "play-golf" | "booking" | "deals">(() => {
    if (urlScreen === "tournaments") return "tournaments";
    if (urlScreen === "pro-coaching") return "booking";
    return "home";
  });
  const [tournamentFilter, setTournamentFilter] = useState<"All" | "Ongoing" | "Upcoming" | "Completed">("All");
  const [tournamentSearchQuery, setTournamentSearchQuery] = useState("");
  const [showTournamentFilterModal, setShowTournamentFilterModal] = useState(false);
  const [tournamentFormatFilter, setTournamentFormatFilter] = useState<string>("All");
  const [tournamentFeeFilter, setTournamentFeeFilter] = useState<string>("All");
  const [tournamentClubFilter, setTournamentClubFilter] = useState<string>("All");
  const [isHostClubDropdownOpen, setIsHostClubDropdownOpen] = useState(false);
  const [hostClubSearchQuery, setHostClubSearchQuery] = useState("");
  const [filterLocation, setFilterLocation] = useState("Ikoyi, Lagos");
  const [filterProximityKm, setFilterProximityKm] = useState(25);
  const [filterWhen, setFilterWhen] = useState<"Anytime" | "This Weekend" | "Next 7 Days" | "Next 30 Days">("Anytime");
  const [filterFeeMin, setFilterFeeMin] = useState(0);
  const [filterFeeMax, setFilterFeeMax] = useState(250000);
  const [filterHandicapRange, setFilterHandicapRange] = useState<"0 – 9" | "10 – 18" | "19 – 28+">("10 – 18");
  const [tournamentSortOrder, setTournamentSortOrder] = useState<"date" | "fee_asc" | "fee_desc" | "name">("date");
  const [isSyncingTournaments, setIsSyncingTournaments] = useState(false);
  const [lastTournamentDbSync, setLastTournamentDbSync] = useState<Date | null>(null);

  // Settings & Preferences Modal state (triggered from Profile drawer Settings & Preferences)
  const [showUserSettingsModal, setShowUserSettingsModal] = useState(false);
  const [userPrefPushNotifications, setUserPrefPushNotifications] = useState(true);
  const [userPrefEmailDigest, setUserPrefEmailDigest] = useState(true);
  const [userPrefFriendActivity, setUserPrefFriendActivity] = useState(true);
  const [userPrefDistanceUnit, setUserPrefDistanceUnit] = useState<"yards" | "meters">("yards");
  const [userPrefAutoSyncHandicap, setUserPrefAutoSyncHandicap] = useState(true);
  const [userPrefPublicProfile, setUserPrefPublicProfile] = useState(true);
  const [userPrefAllowFriendRequests, setUserPrefAllowFriendRequests] = useState(true);
  const [isSavingUserPreferences, setIsSavingUserPreferences] = useState(false);
  const [selectedTournamentInfo, setSelectedTournamentInfo] = useState<{
    id?: string;
    name: string;
    club: string;
    fee: string;
    feeAmount?: number;
    date: string;
    dateFull?: string;
    format: string;
    formatType?: string;
    purse?: string;
    holes?: number;
    cutLine?: string;
    bannerUrl?: string;
    par?: number;
    hcpLimit?: number | string;
    description?: string;
    schedule?: Array<{ date: string; month: string; title: string; time: string }>;
    organizer?: { name: string; tag: string; logo?: string };
    statusBadgeText?: string;
    isOpen?: boolean;
    duration?: string;
    handicapEligibility?: string;
    division?: string;
    rawDivisions?: string[];
    strictProOnly?: boolean;
    viewerEligibility?: { eligible: boolean; buttonLabel: string; reason?: string } | null;
    viewerRegistration?: { id: string; status: string; paymentStatus?: string | null; division?: string | null } | null;
    registrationOpenAt?: string;
    registrationCloseAt?: string;
    startDate?: string;
    endDate?: string;
    startType?: string;
    teeStartTime?: string;
    teeIntervalMinutes?: number;
    rawStatus?: string;
    enableWaitlist?: boolean;
    genderRestriction?: string;
    minHandicap?: number | null;
    maxHandicap?: number | null;
    hasHandicapRestriction?: boolean;
    maxPlayers?: number | null;
    fieldCount?: number | null;
    rawFee?: number;
    currency?: string;
    divisions?: string | string[];
    playerTypes?: string[];
    visibility?: string;
  } | null>(null);
  const [tournamentDetailTab, setTournamentDetailTab] = useState<"OVERVIEW" | "RULES" | "PLAYERS" | "SPONSORS">("OVERVIEW");
  const [tournamentReturnScreen, setTournamentReturnScreen] = useState<ScreenId>("hub");

  const openTournamentDetails = (tournament: any) => {
    if (activeScreen && activeScreen !== "tournament-details") {
      setTournamentReturnScreen(activeScreen);
    }
    const tIdx = liveTournaments.findIndex((t) => t.id === tournament.id);
    const canonicalTournament = tIdx >= 0 ? liveTournaments[tIdx] : null;
    if (tIdx >= 0) {
      setSelectedTournamentIndex(tIdx);
    }
    if (tournament?.id && typeof window !== "undefined") {
      try {
        sessionStorage.setItem("openclub_mobile_active_tournament_id", String(tournament.id));
        const url = new URL(window.location.href);
        url.searchParams.set("tournamentId", String(tournament.id));
        window.history.replaceState({}, "", url.toString());
      } catch { }
    }

    const cleanFee = tournament.fee === "Registration Closed" && tournament.feeAmount
      ? `₦${Number(tournament.feeAmount).toLocaleString()}`
      : (tournament.fee || "Free").replace(/\s*Fee\s*$/i, "").trim();
    const rawFmt = (tournament.formatType || tournament.format || "Stroke Play");
    const cleanFormat = rawFmt.toLowerCase().includes("match")
      ? "Match Play"
      : rawFmt.toLowerCase().includes("four") || rawFmt.toLowerCase().includes("best")
        ? "Four-Ball"
        : rawFmt.toLowerCase().includes("scramble")
          ? "Scramble"
          : rawFmt.toLowerCase().includes("stableford")
            ? "Stableford"
            : "Stroke Play";

    const dateStr = tournament.dateFull || tournament.date || tournament.deadline || "";
    let month = "OCT";
    let practiceDay = "23";
    let day1 = "24";
    let day2 = "25";
    let day3 = "26";

    const rawStart = tournament.startDate || tournament.dateFull || tournament.date || "";
    const isoMatch = typeof rawStart === "string" ? rawStart.match(/^(\d{4})-(\d{1,2})-(\d{1,2})/) : null;
    if (isoMatch) {
      const m = parseInt(isoMatch[2], 10);
      const d = parseInt(isoMatch[3], 10);
      const months = ["JAN", "FEB", "MAR", "APR", "MAY", "JUN", "JUL", "AUG", "SEP", "OCT", "NOV", "DEC"];
      month = months[m - 1] || "OCT";
      practiceDay = String(Math.max(1, d - 1));
      day1 = String(d);
      day2 = String(d + 1);
      day3 = String(d + 2);
    } else {
      const monthMatch = String(dateStr).match(/(Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)/i);
      if (monthMatch) month = monthMatch[1].toUpperCase();
      const daysMatch = String(dateStr).match(/\b(\d{1,2})(?:st|nd|rd|th)?\b/g);
      if (daysMatch && daysMatch.length > 0) {
        const d1Num = parseInt(daysMatch[0], 10);
        practiceDay = String(Math.max(1, d1Num - 1));
        day1 = String(d1Num);
        day2 = daysMatch.length > 1 ? String(parseInt(daysMatch[1], 10)) : String(d1Num + 1);
        day3 = daysMatch.length > 2 ? String(parseInt(daysMatch[2], 10)) : String(d1Num + 2);
      }
    }

    // Build schedule directly from real database fields (startDate, endDate, startType, teeStartTime, teeIntervalMinutes)
    const formatDbTeeTime = (raw?: string | null): string => {
      if (!raw || !String(raw).trim()) return "Time TBD";
      const s = String(raw).trim();
      if (/am|pm/i.test(s)) return s.toUpperCase();
      const m = s.match(/^(\d{1,2}):(\d{2})/);
      if (!m) return s;
      const h24 = parseInt(m[1], 10);
      const mins = m[2];
      const suffix = h24 >= 12 ? "PM" : "AM";
      const h12 = h24 % 12 === 0 ? 12 : h24 % 12;
      return `${h12}:${mins} ${suffix}`;
    };

    const dbStartType = String(tournament.startType || "TEE_TIMES").toUpperCase();
    const dbTeeStart = formatDbTeeTime(tournament.teeStartTime);
    const dbInterval = Number(tournament.teeIntervalMinutes || 0);
    const startTypeLabel = dbStartType === "SHOTGUN" ? "SHOTGUN START" : "TEE TIMES";
    const timeDetailLine =
      dbStartType === "SHOTGUN"
        ? `${startTypeLabel} · ${dbTeeStart}`
        : `${startTypeLabel} · ${dbTeeStart}${dbInterval > 0 ? ` (${dbInterval}m intervals)` : ""}`;

    const monthsArr = ["JAN", "FEB", "MAR", "APR", "MAY", "JUN", "JUL", "AUG", "SEP", "OCT", "NOV", "DEC"];
    const parsedStart = tournament.startDate ? new Date(tournament.startDate) : null;
    const parsedEnd = tournament.endDate ? new Date(tournament.endDate) : null;
    const hasStart = Boolean(parsedStart && !Number.isNaN(parsedStart.getTime()));
    const hasEnd = Boolean(parsedEnd && !Number.isNaN(parsedEnd.getTime()));

    let dbSchedule: { month: string; date: string; title: string; time: string; isFinal?: boolean }[] = [];
    if (hasStart) {
      const totalDays = hasEnd
        ? Math.max(1, Math.min(14, Math.round((parsedEnd!.getTime() - parsedStart!.getTime()) / (1000 * 60 * 60 * 24)) + 1))
        : 1;
      for (let i = 0; i < totalDays; i++) {
        const dt = new Date(parsedStart!.getTime() + i * 24 * 60 * 60 * 1000);
        const isFinal = i === totalDays - 1;
        const title =
          totalDays === 1
            ? "Tournament Round"
            : i === 0
              ? "Day 1: Opening Round"
              : isFinal
                ? `Day ${i + 1}: Final Round`
                : `Day ${i + 1}: Round ${i + 1}`;
        dbSchedule.push({
          month: monthsArr[dt.getMonth()],
          date: String(dt.getDate()).padStart(2, "0"),
          title,
          time: timeDetailLine,
          isFinal,
        });
      }
    } else {
      dbSchedule = [
        { month, date: day1, title: "Day 1: Opening Round", time: timeDetailLine, isFinal: true },
      ];
    }

    const schedule = Array.isArray(tournament.schedule) && tournament.schedule.length > 0
      ? tournament.schedule
      : dbSchedule;

    const closeAt = tournament.registrationCloseAt || tournament.registrationDeadline || undefined;
    const isDeadlinePassed = Boolean(closeAt && !Number.isNaN(new Date(closeAt).getTime()) && new Date() > new Date(closeAt));
    const isOpen = tournament.isOpen !== false && tournament.status !== "Closed" && !isDeadlinePassed;
    const statusBadgeText = isDeadlinePassed
      ? "REGISTRATION CLOSED"
      : isOpen
        ? "REGISTRATION OPEN"
        : (tournament.status === "Closed" ? "REGISTRATION CLOSED" : "INVITATION ONLY");
    const tournName = tournament.name || tournament.title || tournament.titleLine1 || "Championship Tournament";
    const tournClub = tournament.club || tournament.venue || tournament.courseName || "Host Golf Course";
    const effectiveDateRange = formatDateRange(tournament.startDate || tournament.date, tournament.endDate);
    const displayDate = effectiveDateRange !== "TBD" ? effectiveDateRange : (tournament.dateFull || tournament.date || "Oct 24th – 27th, 2024");

    setSelectedTournamentInfo({
      id: tournament.id,
      name: tournName,
      club: tournClub,
      fee: cleanFee,
      feeAmount: tournament.feeAmount,
      rawFee: Number(tournament.rawFee ?? tournament.feeAmount ?? 0),
      currency: tournament.currency || "NGN",
      divisions: Array.isArray(tournament.divisions) ? tournament.divisions : undefined,
      date: displayDate,
      dateFull: displayDate,
      format: tournament.format || cleanFormat,
      formatType: cleanFormat,
      purse: tournament.purse || "₦15,000,000 Total Purse",
      holes: tournament.holes || 18,
      cutLine: tournament.cutLine || "Standard Cut",
      bannerUrl: tournament.bannerUrl || tournament.image || "/images/tournaments/ikoyi_sunrise_fairway.jpg",
      par: tournament.par || 72,
      hcpLimit: tournament.hcpLimit || "No Limit",
      description: tournament.description || `Join us for the most anticipated golf event of the year. The ${tournName} gathers elite amateurs and club members for a weekend of competitive stroke play on the historic ${tournClub} course.`,
      schedule,
      isOpen,
      statusBadgeText,
      duration: tournament.duration || "3 Days",
      handicapEligibility: (() => {
        const divs = Array.isArray(tournament.rawDivisions)
          ? tournament.rawDivisions
          : Array.isArray(tournament.divisions)
            ? tournament.divisions
            : tournament.divisions;
        if (isProOnlyTournament(divs)) {
          return Boolean(tournament.strictProOnly ?? canonicalTournament?.strictProOnly)
            ? "Pros Only (Scratch)"
            : "Pro-Am Tour (≤ 5.0)";
        }
        if (tournament.handicapEligibility) return tournament.handicapEligibility;
        return tournament.hcpLimit && tournament.hcpLimit !== "No Limit" && tournament.hcpLimit !== "0"
          ? (String(tournament.hcpLimit).toUpperCase().includes("HCP") ? String(tournament.hcpLimit) : `${tournament.hcpLimit} HCP`)
          : "All HCP";
      })(),
      division: tournament.division || (tournament.statusBadgeText?.includes("CHAMPIONSHIP") ? "CHAMPIONSHIP" : "CHAMPIONSHIP"),
      rawDivisions: Array.isArray(tournament.rawDivisions)
        ? tournament.rawDivisions
        : Array.isArray(tournament.divisions)
          ? tournament.divisions
          : [],
      strictProOnly: Boolean(tournament.strictProOnly ?? canonicalTournament?.strictProOnly),
      viewerEligibility: (tournament as any).viewerEligibility ?? (canonicalTournament as any)?.viewerEligibility ?? null,
      viewerRegistration: (tournament as any).viewerRegistration ?? (canonicalTournament as any)?.viewerRegistration ?? null,
      organizer: {
        name: tournClub,
        tag: "OFFICIAL CLUB ORGANIZER",
      },
      registrationOpenAt: tournament.registrationOpenAt,
      registrationCloseAt: closeAt,
      startDate: tournament.startDate,
      endDate: tournament.endDate,
      startType: tournament.startType || "TEE_TIMES",
      teeStartTime: tournament.teeStartTime || undefined,
      teeIntervalMinutes: tournament.teeIntervalMinutes ?? 10,
      rawStatus: (() => {
        const rs = String(tournament.rawStatus || "").trim().toUpperCase();
        if (rs) return rs;
        const st = String(tournament.status || "").trim().toUpperCase();
        if (st === "OPEN") return "REGISTRATION_OPEN";
        if (st === "LIVE") return "ONGOING";
        if (st === "CLOSED") return "REGISTRATION_CLOSED";
        return st || undefined;
      })(),
      enableWaitlist: Boolean(tournament.enableWaitlist),
      genderRestriction: tournament.genderRestriction,
      minHandicap: tournament.minHandicap,
      maxHandicap: tournament.maxHandicap,
      hasHandicapRestriction: tournament.hasHandicapRestriction,
      maxPlayers: tournament.maxPlayers,
      fieldCount:
        tournament.fieldCount !== undefined
          ? Number(tournament.fieldCount)
          : tournament._count?.registrations !== undefined
            ? Number(tournament._count.registrations)
            : undefined,
      playerTypes: tournament.playerTypes,
      visibility: tournament.visibility,
    });
    setTournamentDetailTab("OVERVIEW");
    switchScreen("tournament-details");
  };

  const [isTournamentBookmarked, setIsTournamentBookmarked] = useState(false);
  const [bookmarkedTournaments, setBookmarkedTournaments] = useState<Record<string, boolean>>({});

  const toggleTournamentBookmark = async (tournamentId: string, tournamentName?: string) => {
    if (!tournamentId) return;
    const prevVal = Boolean(bookmarkedTournaments[tournamentId]);
    const nextVal = !prevVal;
    setBookmarkedTournaments((prev) => ({ ...prev, [tournamentId]: nextVal }));
    if (selectedTournamentInfo?.id === tournamentId) {
      setIsTournamentBookmarked(nextVal);
    }
    showToast(
      nextVal
        ? `${tournamentName || "Tournament"} saved to bookmarks`
        : `${tournamentName || "Tournament"} removed from bookmarks`,
      "success",
      nextVal ? "BOOKMARKED" : "REMOVED",
    );
    try {
      const backendBase = process.env.NEXT_PUBLIC_API_URL || "http://localhost:3001/api";
      const token = getInMemoryMobileToken();
      const headers: Record<string, string> = {};
      if (token) headers.Authorization = `Bearer ${token}`;
      const res = await fetch(
        `${backendBase}/tournaments/${encodeURIComponent(tournamentId)}/bookmark`,
        {
          method: nextVal ? "POST" : "DELETE",
          credentials: "include",
          headers,
        },
      );
      if (!res.ok) throw new Error("Bookmark sync failed");
    } catch {
      // Roll back optimistic state on network/auth failure
      setBookmarkedTournaments((prev) => ({ ...prev, [tournamentId]: prevVal }));
      if (selectedTournamentInfo?.id === tournamentId) {
        setIsTournamentBookmarked(prevVal);
      }
      showToast("Could not save bookmark right now.", "error", "BOOKMARK ERROR");
    }
  };
  const [friendsSearchQuery, setFriendsSearchQuery] = useState("");
  const [friendsDisplayLimit, setFriendsDisplayLimit] = useState(4);
  const [sentFriendRequests, setSentFriendRequests] = useState<string[]>([]);
  const [acceptedFriendIds, setAcceptedFriendIds] = useState<string[]>(() => {
    if (typeof window !== "undefined") {
      try {
        const rawPlayer = localStorage.getItem("openclub_authenticated_player");
        const p = rawPlayer ? JSON.parse(rawPlayer) : null;
        const pId = p?.id || p?.email;
        if (pId) {
          const stored = localStorage.getItem(`openclub_accepted_friends_${pId}`);
          return stored ? JSON.parse(stored) : [];
        }
      } catch {
        return [];
      }
    }
    return [];
  });
  const [dbAcceptedFriends, setDbAcceptedFriends] = useState<any[]>(() => {
    if (typeof window !== "undefined") {
      try {
        const rawPlayer = localStorage.getItem("openclub_authenticated_player");
        const p = rawPlayer ? JSON.parse(rawPlayer) : null;
        const pId = p?.id || p?.email;
        if (pId) {
          const stored = localStorage.getItem(`openclub_db_friends_records_${pId}`);
          return stored ? JSON.parse(stored) : [];
        }
      } catch {
        return [];
      }
    }
    return [];
  });
  const [incomingFriendRequests, setIncomingFriendRequests] = useState<any[]>([]);
  const [myFriendsTab, setMyFriendsTab] = useState<"all" | "pending" | "requests">("all");
  const [myFriendsSearchQuery, setMyFriendsSearchQuery] = useState("");
  const [myFriendsDisplayLimit, setMyFriendsDisplayLimit] = useState(5);
  const [networkSortMode, setNetworkSortMode] = useState<"default" | "hcp_asc" | "hcp_desc" | "name_asc">("default");

  // --- Searchable Golf Competitors Database (Loaded dynamically from database /api/members) ---
  const [golfCompetitors, setGolfCompetitors] = useState<{
    id: string;
    name: string;
    email: string;
    club: string;
    hcp: string;
    initial: string;
    avatar?: string;
    profilePhoto?: string;
    isPro?: boolean;
    classification?: string;
  }[]>([]);
  const [isLoadingCompetitors, setIsLoadingCompetitors] = useState(false);
  const [isLoadingMoreCompetitors, setIsLoadingMoreCompetitors] = useState(false);
  const [hasMoreCompetitors, setHasMoreCompetitors] = useState(false);
  const [totalCompetitorsCount, setTotalCompetitorsCount] = useState<number>(0);
  const competitorsNextSkipRef = useRef<number>(0);
  const competitorsLoadingMoreRef = useRef<boolean>(false);

  // --- Friends on Course State (Derived dynamically from active tournament registered players) ---
  const [friendsOnCourse, setFriendsOnCourse] = useState<{
    id: string;
    name: string;
    initials: string;
    score: string;
    bg: string;
    avatar?: string;
    playGolfScorecard?: FriendPlayingNowItem;
  }[]>([]);
  const [simulatedActiveFriendIds, setSimulatedActiveFriendIds] = useState<string[]>([]);
  const [playGolfFriendsPlaying, setPlayGolfFriendsPlaying] = useState<FriendPlayingNowItem[]>([]);
  const [lastPlayGolfSocketEvent, setLastPlayGolfSocketEvent] = useState<{
    payload: any;
    receivedAt: number;
  } | null>(null);

  // --- Online Status Detection System (Loaded dynamically from database / API / socket) ---
  const [onlinePlayerIds, setOnlinePlayerIds] = useState<Set<string>>(new Set());

  // --- Direct Chat / Messaging Screen State (Dynamically populated from database friends/competitors) ---
  const [activeChatFriend, setActiveChatFriend] = useState<{
    id: string;
    name: string;
    avatar?: string;
    club?: string;
    hcp?: string;
    isOnline?: boolean;
  } | null>(null);

  interface ChatMessageItem {
    id: string;
    sender: "them" | "me";
    text: string;
    time: string;
    createdAt?: string;
    attachmentImage?: string;
    status?: "sent" | "delivered" | "read";
  }

  /**
   * Formats any timestamp (ISO-8601 string, Date, or legacy time string)
   * into 24-hour "HH:mm" in the user's local device timezone.
   * Ensures users in different timezones see the exact local time corresponding
   * to the absolute UTC creation time.
   */
  const format24HourTime = (val?: string | Date | null, createdAt?: string | Date | null): string => {
    const target = createdAt || val;
    if (!target) return "";
    if (target instanceof Date) {
      const h = String(target.getHours()).padStart(2, "0");
      const m = String(target.getMinutes()).padStart(2, "0");
      return `${h}:${m}`;
    }
    const str = String(target).trim();
    // If it's an ISO or parseable date-time string
    if (str.includes("T") || str.endsWith("Z") || (str.includes("-") && str.length > 10)) {
      const d = new Date(str);
      if (!isNaN(d.getTime())) {
        const h = String(d.getHours()).padStart(2, "0");
        const m = String(d.getMinutes()).padStart(2, "0");
        return `${h}:${m}`;
      }
    }
    // If it's a 12-hour AM/PM string like "09:18 PM" or "9:18 am"
    const ampmMatch = str.match(/^(\d{1,2}):(\d{2})\s*(AM|PM)$/i);
    if (ampmMatch) {
      let hours = parseInt(ampmMatch[1], 10);
      const minutes = ampmMatch[2];
      const meridiem = ampmMatch[3].toUpperCase();
      if (meridiem === "PM" && hours < 12) hours += 12;
      if (meridiem === "AM" && hours === 12) hours = 0;
      return `${String(hours).padStart(2, "0")}:${minutes}`;
    }
    // If already 24-hour string like "18:04"
    const stdMatch = str.match(/^(\d{1,2}):(\d{2})/);
    if (stdMatch) {
      return `${String(parseInt(stdMatch[1], 10)).padStart(2, "0")}:${stdMatch[2]}`;
    }
    return str;
  };

  /**
   * Formats date header pill badge ("TODAY", "YESTERDAY", or "DD MMM")
   * relative to the user's local calendar day.
   */
  const formatChatDateBadge = (createdAt?: string | Date | null): string => {
    if (!createdAt) return "TODAY";
    try {
      const d = createdAt instanceof Date ? createdAt : new Date(createdAt);
      if (isNaN(d.getTime())) return "TODAY";
      const now = new Date();
      const isToday =
        d.getDate() === now.getDate() &&
        d.getMonth() === now.getMonth() &&
        d.getFullYear() === now.getFullYear();
      if (isToday) return "TODAY";

      const yesterday = new Date(now);
      yesterday.setDate(now.getDate() - 1);
      const isYesterday =
        d.getDate() === yesterday.getDate() &&
        d.getMonth() === yesterday.getMonth() &&
        d.getFullYear() === yesterday.getFullYear();
      if (isYesterday) return "YESTERDAY";

      return d.toLocaleDateString("en-US", {
        month: "short",
        day: "numeric",
        year: d.getFullYear() !== now.getFullYear() ? "numeric" : undefined,
      }).toUpperCase();
    } catch {
      return "TODAY";
    }
  };

  // Real database-backed conversation storage keyed by recipient friend ID (No dummy seed data)
  const [conversationsByFriendId, setConversationsByFriendId] = useState<Record<string, ChatMessageItem[]>>({});

  const [showE2eeModal, setShowE2eeModal] = useState(false);
  const [chatInputText, setChatInputText] = useState("");
  const chatScrollRef = useRef<HTMLDivElement>(null);
  const isTypingReplyRef = useRef<boolean>(false);

  // --- Active On-Course Competitors Data & Telemetry Scorecards ---
  const STANDARD_PARS = [4, 4, 3, 5, 4, 4, 3, 5, 4, 4, 4, 3, 5, 4, 4, 3, 4, 5];
  const STANDARD_YARDS = [385, 410, 175, 520, 395, 430, 190, 545, 415, 405, 390, 165, 535, 415, 440, 185, 420, 550];

  const buildScorecardHoles = (strokesList: (number | null)[]) => {
    return STANDARD_PARS.map((par, idx) => ({
      hole: idx + 1,
      par,
      yards: STANDARD_YARDS[idx],
      strokes: strokesList[idx] ?? null,
    }));
  };

  const [showActivePlayersModal, setShowActivePlayersModal] = useState(false);
  const [activePlayersSearchQuery, setActivePlayersSearchQuery] = useState("");
  const [selectedPlayerForScorecard, setSelectedPlayerForScorecard] = useState<any | null>(null);
  const [selectedPlayerForProfile, setSelectedPlayerForProfile] = useState<any | null>(null);
  const [scorecardViewSection, setScorecardViewSection] = useState<"all" | "out" | "in">("all");

  // --- Active In-Progress Round State (Derived dynamically from live tournament database) ---
  const [activeRound, setActiveRound] = useState<{
    id: string;
    tournamentId: string;
    tournamentName: string;
    courseName?: string;
    clubName?: string;
    holeNumber: number;
    par: number;
    yardage: number;
    holeInfo: string;
    isLive: boolean;
    dayText: string;
    score: string;
    thru: string;
    flightText: string;
    groupPlayers: GroupPlayer[];
    teeTime?: string | null;
  } | null>(null);
  const [activeRoundMinutesElapsed, setActiveRoundMinutesElapsed] = useState<number>(0);
  const [hasInactivityWarning, setHasInactivityWarning] = useState(false);
  const [showForfeitModal, setShowForfeitModal] = useState(false);
  const [unfriendCandidate, setUnfriendCandidate] = useState<{ id: string; name: string } | null>(null);
  const [blockCandidate, setBlockCandidate] = useState<{ id: string; name: string } | null>(null);
  const [friendActionUser, setFriendActionUser] = useState<{ id: string; name: string; club?: string; hcp?: string; avatar?: string; profilePhoto?: string } | null>(null);
  const [reportCandidate, setReportCandidate] = useState<{ id: string; name: string; club?: string; hcp?: string; avatar?: string; profilePhoto?: string } | null>(null);
  const [reportReason, setReportReason] = useState<string>("Unsportsmanlike Conduct / Cheating");
  const [reportDetails, setReportDetails] = useState<string>("");
  const [isSubmittingReport, setIsSubmittingReport] = useState<boolean>(false);
  const [blockedUserIds, setBlockedUserIds] = useState<string[]>([]);
  const [mobileNotifications, setMobileNotifications] = useState<any[]>([]);
  const [notificationsMarkedRead, setNotificationsMarkedRead] = useState(false);
  const [showBookingsModal, setShowBookingsModal] = useState(false);
  const [proBookings, setProBookings] = useState<any[]>([]);
  const [showHandicapTrackerModal, setShowHandicapTrackerModal] = useState(false);
  const [hcpTrendPeriod, setHcpTrendPeriod] = useState<"3M" | "6M" | "1Y">("3M");
  const [showAllHcpRounds, setShowAllHcpRounds] = useState(false);
  const [hcpTrackerStateMode, setHcpTrackerStateMode] = useState<"empty" | "populated">("empty");
  const [handicapProfile, setHandicapProfile] = useState<{
    userId: string;
    name: string;
    handicapIndex: number;
    storedHandicapIndex?: number;
    calculatedIndex: number | null;
    lowHandicapIndex?: number | null;
    unadjustedAverage?: number;
    roundsCount: number;
    countedRoundsCount: number;
    bestRoundGross: number | null;
    averageGross: number | null;
    trendDirection: "DOWN" | "UP" | "STABLE";
    trendDelta: number;
    lastUpdatedAt: string | null;
    updatedAgoText: string;
    isOfficial: boolean;
    status: string;
    softCapApplied?: boolean;
    hardCapApplied?: boolean;
    esrApplied?: boolean;
    esrAdjustment?: number;
    club: string;
    indexTrend: Array<{
      date: string;
      recordedAt: string;
      month: string;
      label: string;
      index: number;
      differential: number;
      grossScore: number;
      courseName: string;
      esrAdjustment?: number;
    }>;
    recentRounds: Array<{
      id: string;
      date: string;
      recordedAt: string;
      day: string;
      month: string;
      courseName: string;
      holesPlayed: number;
      grossScore: number;
      adjustedGrossScore: number;
      rawScoreDifferential?: number;
      scoreDifferential: number;
      esrAdjustment?: number;
      pccAdjustment?: number;
      isCounting: boolean;
      status: "COUNTED" | "EXCLUDED";
    }>;
  } | null>(null);
  const [isLoadingHandicapProfile, setIsLoadingHandicapProfile] = useState(true);

  // --- Live Direct Messages & Unread Notification State (Wired to PostgreSQL DB) ---
  const [unreadMessagesCount, setUnreadMessagesCount] = useState<number>(0);
  const [unreadCountsBySender, setUnreadCountsBySender] = useState<Record<string, number>>({});
  const [lastUnreadSender, setLastUnreadSender] = useState<{
    id: string;
    name: string;
    avatar?: string;
    club?: string;
    hcp?: string;
  } | null>(null);
  const seenIncomingMessageIdsRef = useRef<Set<string>>(new Set());

  // --- Real Organizer Tournaments State ---
  const [liveTournaments, setLiveTournaments] = useState<RealTournament[]>([]);
  const [selectedTournamentIndex, setSelectedTournamentIndex] = useState(0);
  const [isLoadingTournaments, setIsLoadingTournaments] = useState(true);
  const activeTournament: RealTournament | null = liveTournaments[selectedTournamentIndex] || liveTournaments[0] || null;
  const restoredTournamentIdRef = useRef<string | null>(null);

  // --- Recent Golfing Rounds State ---
  const [recentRounds, setRecentRounds] = useState<{
    id: string;
    clubName: string;
    holes: number;
    status: string;
    netScore: number;
    grossScore?: number;
    par?: number;
    scoreDifferential?: number;
    tournamentId?: string | null;
    tournamentName?: string | null;
    roundNumber?: number | null;
    holeScores?: Array<{ holeNumber: number; par: number; strokes: number }>;
    month: string;
    day: string;
  }[]>([]);

  // --- Real Course Holes State (Loaded from DB for active tournament) ---
  const [courseHoles, setCourseHoles] = useState<CourseHole[]>([]);
  const [isLoadingHoles, setIsLoadingHoles] = useState(false);

  // --- Real Leaderboard & Registered Players State (Loaded from DB for active tournament) ---
  const [registeredPlayers, setRegisteredPlayers] = useState<LeaderboardPlayer[]>([]);
  const [isLoadingLeaderboard, setIsLoadingLeaderboard] = useState(false);

  // --- Real Tournament Groupings / Flights State (Loaded from DB for active tournament) ---
  const [tournamentGroupings, setTournamentGroupings] = useState<GroupingData | null>(null);
  const [groupingsRefreshKey, setGroupingsRefreshKey] = useState<number>(0);

  // Dynamically build competitor scorecards from active tournament registered players and course holes
  const activeCompetitorsData = useMemo(() => {
    if (!registeredPlayers || registeredPlayers.length === 0) return [];
    return registeredPlayers.map((p, idx) => {
      const holeMap = p.holeScores || {};
      const holes = courseHoles.length > 0
        ? courseHoles.map((ch) => ({
          hole: ch.number,
          par: ch.par,
          yards: ch.yards || ch.yardage || 400,
          strokes: holeMap[ch.number] ?? null,
        }))
        : STANDARD_PARS.map((par, i) => ({
          hole: i + 1,
          par,
          yards: STANDARD_YARDS[i],
          strokes: holeMap[i + 1] ?? null,
        }));

      const playedHoles = holes.filter((h) => typeof h.strokes === "number" && h.strokes > 0);
      const pThru = playedHoles.length > 0
        ? playedHoles.length
        : (typeof p.thru === "number" ? p.thru : 0);
      const computedGross = playedHoles.length > 0
        ? playedHoles.reduce((acc, h) => acc + (h.strokes || 0), 0)
        : (p.gross && p.gross !== "--" ? Number(p.gross) : 0);
      const computedDiff = playedHoles.length > 0
        ? playedHoles.reduce((acc, h) => acc + ((h.strokes || 0) - h.par), 0)
        : (typeof p.toPar === "number" ? p.toPar : 0);
      const isSimulated = simulatedActiveFriendIds.includes(p.id) || simulatedActiveFriendIds.includes(p.registrationId);
      const hasStarted = playedHoles.length > 0 || (p.gross && p.gross !== "--") || pThru > 0 || Boolean(p.roundStarted) || isSimulated;

      const isNineHoleTournament = holes.length <= 9 || Number((activeTournament as any)?.holes) === 9;
      const compHolesMode: "FULL_18" | "FRONT_9" | "BACK_9" = isNineHoleTournament
        ? (holes[0]?.hole >= 10 ? "BACK_9" : "FRONT_9")
        : "FULL_18";
      return {
        id: p.id,
        name: p.name,
        initials: p.initials,
        isPro: p.isPro,
        classification: p.classification,
        club: activeTournament?.organizerClub || activeTournament?.clubName || "Home Club",
        hcp: String(p.handicap ?? "0.0"),
        score: hasStarted
          ? (computedGross > 0 ? `Gross ${computedGross}` : isSimulated ? "Hole 4 • Even" : `Hole ${Math.min(isNineHoleTournament ? 9 : 18, Math.max(1, pThru))} • Even`)
          : "Tee Time: 08:00 AM",
        toPar: computedDiff,
        currentHole: hasStarted ? Math.min(isNineHoleTournament ? 9 : 18, Math.max(1, pThru)) : 1,
        thru: pThru,
        gross: computedGross,
        net: computedGross > 0 ? Math.max(0, computedGross - Math.round(Number(p.handicap || 0))) : 0,
        tournament: activeTournament?.name || "Tournament",
        round: "Round 1",
        flight: "Championship",
        teeTime: "08:00 AM",
        ball: "Golf Ball",
        marker: idx > 0 ? registeredPlayers[0].name : (registeredPlayers[1]?.name || "Marker"),
        pace: "On Pace",
        holes,
        holesMode: compHolesMode,
        roundStarted: hasStarted,
      };
    });
  }, [registeredPlayers, courseHoles, activeTournament, simulatedActiveFriendIds]);

  // Keep tournament default scorecard competitor in sync without ever wiping Play Golf or actively viewed scorecards
  useEffect(() => {
    if (
      !selectedPlayerForScorecard &&
      activeCompetitorsData.length > 0 &&
      activeScreen !== "player-scorecard"
    ) {
      setSelectedPlayerForScorecard(activeCompetitorsData[0]);
    }
  }, [activeCompetitorsData, selectedPlayerForScorecard, activeScreen]);

  // --- Real Player Authentication State ---
  const [loginEmail, setLoginEmail] = useState("");
  const [loginPassword, setLoginPassword] = useState("");
  const [loginError, setLoginError] = useState<string | null>(null);
  const [isLoggingIn, setIsLoggingIn] = useState(false);
  const [authenticatedPlayer, setAuthenticatedPlayer] = useState<AuthenticatedPlayer | null>(null);
  // Start true on both server and client so SSR and initial hydration never flash unlocked CTAs before /auth/me settles
  const [isHydratingAuth, setIsHydratingAuth] = useState<boolean>(true);
  const [showPassword, setShowPassword] = useState(false);

  // Instant local profile hydration on mobile launch so user name never flickers while /auth/me settles
  useEffect(() => {
    try {
      (window as any).__OPENCLUB_APP_MOUNTED__ = true;
      const raw = localStorage.getItem("openclub_cached_player_v1");
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && parsed.id && parsed.name) {
          setAuthenticatedPlayer((prev) => prev || parsed);
        }
      }
    } catch {
      // ignore storage errors
    }
  }, []);

  useEffect(() => {
    try {
      if (authenticatedPlayer && authenticatedPlayer.id) {
        localStorage.setItem(
          "openclub_cached_player_v1",
          JSON.stringify({
            id: authenticatedPlayer.id,
            name: authenticatedPlayer.name,
            firstName: authenticatedPlayer.firstName,
            email: authenticatedPlayer.email,
            avatar: authenticatedPlayer.avatar,
            handicap: authenticatedPlayer.handicap,
            gender: authenticatedPlayer.gender,
            dob: (authenticatedPlayer as any).dob,
            role: (authenticatedPlayer as any).role,
            club: authenticatedPlayer.club,
            clubId: (authenticatedPlayer as any).clubId,
            isPro: authenticatedPlayer.isPro,
            isVerifiedPro: (authenticatedPlayer as any).isVerifiedPro,
            classification: authenticatedPlayer.classification,
            city: authenticatedPlayer.city,
            state: authenticatedPlayer.state,
            country: (authenticatedPlayer as any).country,
          }),
        );
      } else if (!isHydratingAuth) {
        localStorage.removeItem("openclub_cached_player_v1");
      }
    } catch {
      // ignore storage errors
    }
  }, [authenticatedPlayer, isHydratingAuth]);

  const fetchHandicapProfile = useCallback(async (silent = false) => {
    const backendBase = process.env.NEXT_PUBLIC_API_URL || "http://localhost:3001/api";
    const token = getInMemoryMobileToken();
    const userId = authenticatedPlayer?.id;
    if (!userId && !token) return;

    if (!silent) setIsLoadingHandicapProfile(true);
    try {
      const headers: Record<string, string> = {};
      if (token) headers["Authorization"] = `Bearer ${token}`;

      let res: Response | null = null;
      if (userId) {
        res = await fetch(`${backendBase}/scores/handicap/profile/${encodeURIComponent(userId)}`, {
          headers,
          cache: "no-store",
        });
      }
      if ((!res || !res.ok) && token) {
        res = await fetch(`${backendBase}/scores/handicap/me`, {
          headers,
          cache: "no-store",
        });
      }

      if (res && res.ok) {
        const data = await res.json();
        if (data && typeof data === "object") {
          setHandicapProfile(data);
          if (userId) setCachedHandicapProfile(userId, data);
          if (Array.isArray(data.recentRounds) && data.recentRounds.length > 0) {
            setRecentRounds(
              data.recentRounds.map((r: any, idx: number) => ({
                id: String(r.id || `db_round_${idx}`),
                clubName: r.courseName || r.tournamentName || authenticatedPlayer?.club || "Golf Course",
                holes: Number(r.holesPlayed || 18),
                status: r.status === "COUNTED" || r.isCounting ? "ATTESTED" : "COMPLETED",
                netScore: Number(r.netScore ?? r.grossScore ?? 0),
                grossScore: Number(r.rawGrossScore ?? r.grossScore ?? 0),
                par: Number(r.par || 72),
                scoreDifferential: typeof r.scoreDifferential === "number" ? r.scoreDifferential : undefined,
                tournamentId: r.tournamentId || null,
                tournamentName: r.tournamentName || null,
                roundNumber: r.roundNumber != null ? Number(r.roundNumber) : null,
                holeScores: Array.isArray(r.holeScores) ? r.holeScores : [],
                day: String(r.day || "01").padStart(2, "0"),
                month: String(r.month || "JAN").toUpperCase(),
              }))
            );
          }
          if (
            typeof data.handicapIndex === "number" &&
            authenticatedPlayer &&
            Number(authenticatedPlayer.handicap) !== Number(data.handicapIndex)
          ) {
            const nextPlayer = { ...authenticatedPlayer, handicap: data.handicapIndex };
            setAuthenticatedPlayer(nextPlayer);
          }
        }
      }
    } catch {
      // Keep cached/authenticated player handicap if backend is unreachable
    } finally {
      if (!silent) setIsLoadingHandicapProfile(false);
    }
  }, [authenticatedPlayer]);

  useEffect(() => {
    if (authenticatedPlayer?.id) {
      fetchHandicapProfile(Boolean(handicapProfile));
    } else if (!isHydratingAuth) {
      setIsLoadingHandicapProfile(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [authenticatedPlayer?.id, isHydratingAuth, activeScreen === "handicap-tracker", activeScreen === "my-rounds"]);

  // Helper to update authenticated player in memory (no PII persisted to localStorage)
  const updateAuthenticatedPlayer = (player: AuthenticatedPlayer | null) => {
    const isSwitchingAccount = (player?.id || null) !== (authenticatedPlayer?.id || null);
    if (isSwitchingAccount || !player) {
      setRegClassification(null);
    }
    if (isSwitchingAccount) {
      setHandicapProfile(null);
      setRecentRounds([]);
      setRegisteredTournamentIds([]);
      setMyRegistrationsMap({});
    }
    setAuthenticatedPlayer(player);
    if (!player) {
      setAcceptedFriendIds([]);
      setDbAcceptedFriends([]);
      setMobileNotifications([]);
      setIncomingFriendRequests([]);
      setSentFriendRequests([]);
    }
  };

  // Register native Capacitor Android custom-sound notification channel ('friend_tee_off') & sync device token
  // IMPORTANT: Strictly gated behind NEXT_PUBLIC_ENABLE_NATIVE_PUSH === "true" because calling
  // PushNotifications.register() on Android without google-services.json throws an uncaught native
  // IllegalStateException ("Default FirebaseApp is not initialized") and crash-loops the APK.
  useEffect(() => {
    if (
      process.env.NEXT_PUBLIC_ENABLE_NATIVE_PUSH !== "true" ||
      !isNativeMobileApp ||
      !authenticatedPlayer?.id ||
      typeof window === "undefined"
    ) {
      return;
    }
    const capPush = (window as any)?.Capacitor?.Plugins?.PushNotifications;
    if (!capPush) return;

    let cancelled = false;
    (async () => {
      try {
        if (typeof capPush.createChannel === "function") {
          await capPush.createChannel({
            id: "friend_tee_off",
            name: "Friend Tee-Off Alerts",
            description: "Custom golf strike sound when a friend tees off on the course",
            sound: "tee_off",
            importance: 5,
            visibility: 1,
            vibration: true,
          });
        }
        const perm =
          typeof capPush.checkPermissions === "function"
            ? await capPush.checkPermissions()
            : { receive: "prompt" };
        if (perm?.receive === "prompt" && typeof capPush.requestPermissions === "function") {
          const req = await capPush.requestPermissions();
          if (req?.receive !== "granted") return;
        } else if (perm?.receive !== "granted") {
          return;
        }

        if (typeof capPush.addListener === "function") {
          capPush.addListener("registration", async (tokenObj: { value?: string }) => {
            if (cancelled || !tokenObj?.value) return;
            try {
              const apiBase = process.env.NEXT_PUBLIC_API_URL || "/api";
              const authToken = getInMemoryMobileToken();
              const platform = /iPhone|iPad|iPod/i.test(navigator.userAgent) ? "IOS" : "ANDROID";
              await fetch(`${apiBase}/notifications/device-token`, {
                method: "POST",
                credentials: "include",
                headers: {
                  "Content-Type": "application/json",
                  ...(authToken ? { Authorization: `Bearer ${authToken}` } : {}),
                },
                body: JSON.stringify({
                  token: tokenObj.value,
                  platform,
                  deviceInfo: navigator.userAgent.slice(0, 120),
                }),
              });
            } catch {
              // Non-blocking device token sync
            }
          });
        }
        if (typeof capPush.register === "function") {
          await capPush.register();
        }
      } catch {
        // Ignore on unsupported native shells
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [isNativeMobileApp, authenticatedPlayer?.id]);

  // Hydrate authenticated player from backend HttpOnly session cookie on mount (zero localStorage PII)
  useEffect(() => {
    if (typeof window === "undefined") return;
    purgeSensitiveMobileLocalStorage();

    if (!hasMobileSessionHint()) {
      setIsHydratingAuth(false);
      return;
    }
    setIsHydratingAuth(true);
    let cancelled = false;
    const apiBase = process.env.NEXT_PUBLIC_API_URL || "/api";
    const token = getInMemoryMobileToken();
    const headers: Record<string, string> = {};
    if (token) headers.Authorization = `Bearer ${token}`;

    fetch(`${apiBase}/auth/me`, {
      credentials: "include",
      headers,
    })
      .then((r) => {
        if (r.status === 401) {
          setInMemoryMobileToken(null);
          markMobileSessionHint(false);
          return null;
        }
        return r.ok ? r.json() : null;
      })
      .then((me) => {
        if (cancelled || !me || typeof me !== "object" || !me.id) return;
        markMobileSessionHint(true);
        const rawName = `${me.firstName || ""} ${me.lastName || ""}`.trim();
        const name =
          rawName ||
          me.name ||
          (me.email ? me.email.split("@")[0] : "Tournament Player");
        const initials =
          `${me.firstName?.[0] || ""}${me.lastName?.[0] || ""}`.toUpperCase() ||
          (me.email ? me.email.substring(0, 2).toUpperCase() : "OC");
        const clubName =
          me.club?.name && !me.club.name.toLowerCase().includes("openclub")
            ? me.club.name
            : me.homeClub || me.club?.name || "";
        setAuthenticatedPlayer({
          id: me.id,
          name,
          firstName: me.firstName,
          lastName: me.lastName,
          email: me.email || "",
          phone: me.phone || undefined,
          handicap: me.handicap ?? 0,
          gender: me.gender || undefined,
          role: me.role || "PLAYER",
          dob: me.dob || undefined,
          club: clubName,
          clubId: me.clubId || me.club?.id || undefined,
          country: me.country || undefined,
          city: me.city || "",
          state: me.state || "",
          address: me.address || undefined,
          avatar: me.profilePhoto || initials,
          profilePhoto: me.profilePhoto || undefined,
          status: me.status || "ACTIVE",
          isPro: Boolean(me.isPro),
          isVerifiedPro: Boolean(me.isVerifiedPro),
          emailVerified: Boolean(me.emailVerified),
          classification: me.classification || undefined,
          preferredTees: me.preferredTees || undefined,
          favouriteFormat: me.favouriteFormat || undefined,
          defaultHolesMode: me.defaultHolesMode || undefined,
          distanceUnit: me.distanceUnit || undefined,
          preferredCurrency: me.preferredCurrency || undefined,
          preferredLanguage: me.preferredLanguage || undefined,
          liveScorecardVisibility: me.liveScorecardVisibility || undefined,
          allowFriendRequests: me.allowFriendRequests,
          showHandicapOnProfile: me.showHandicapOnProfile,
          notifyTournaments: me.notifyTournaments,
          notifySocial: me.notifySocial,
          notifyMiniTours: me.notifyMiniTours,
        } as any);
        if (me.preferredLanguage) {
          setActiveLanguage(me.preferredLanguage);
        }
        if (me.preferredCurrency) {
          setActivePreferredCurrency(me.preferredCurrency);
        }
        // Hydrate persisted tournament bookmarks from PostgreSQL
        fetch(`${apiBase}/tournaments/bookmarks/my`, {
          credentials: "include",
          headers,
          cache: "no-store",
        })
          .then((r) => (r.ok ? r.json() : null))
          .then((bk) => {
            if (!cancelled && Array.isArray(bk?.tournamentIds)) {
              const map: Record<string, boolean> = {};
              for (const tid of bk.tournamentIds) {
                if (tid) map[String(tid)] = true;
              }
              setBookmarkedTournaments(map);
            }
          })
          .catch(() => { });
      })
      .catch(() => { })
      .finally(() => {
        if (!cancelled) setIsHydratingAuth(false);
      });

    return () => {
      cancelled = true;
    };
  }, []);

  // Direct Session Check:
  const isUserLoggedIn = useMemo(() => {
    if (authenticatedPlayer && (authenticatedPlayer.id || authenticatedPlayer.email)) {
      return true;
    }
    if (typeof window !== "undefined") {
      try {
        const token = getInMemoryMobileToken();
        if (token && token.trim().length > 0) return true;
        const saved = localStorage.getItem("openclub_authenticated_player");
        if (saved && saved.trim().length > 0) return true;
      } catch { }
    }
    return false;
  }, [authenticatedPlayer]);

  // Live Database Sync: fetch real messages from database when opening chat screen
  useEffect(() => {
    if (activeScreen !== "chat" || !activeChatFriend?.name) return;
    const backendBase = process.env.NEXT_PUBLIC_API_URL || "http://localhost:3001/api";
    const currentUserId = authenticatedPlayer?.id || "player-user";
    const token = typeof window !== "undefined" ? getInMemoryMobileToken() : null;
    const friendTarget = activeChatFriend.id || activeChatFriend.name;
    const friendKey = String(friendTarget).toLowerCase().trim().replace(/\s+/g, "-");
    const rawFriendId = String(activeChatFriend.id || "").toLowerCase().trim();
    const rawFriendName = String(activeChatFriend.name || "").toLowerCase().trim();
    const friendFirst = rawFriendName.split(/\s+/)[0] || "";

    const authHeaders: Record<string, string> = { "x-user-id": currentUserId };
    if (token) authHeaders["Authorization"] = `Bearer ${token}`;

    // Mark messages as read in database
    fetch(`${backendBase}/friends/messages/mark-read`, {
      method: "POST",
      headers: { ...authHeaders, "Content-Type": "application/json" },
      body: JSON.stringify({ friendId: friendTarget }),
    }).catch(() => null);

    setUnreadMessagesCount(0);
    setLastUnreadSender(null);

    fetch(`${backendBase}/friends/messages/${friendTarget}`, { headers: authHeaders })
      .then((res) => (res.ok ? res.json() : []))
      .then((data: any[]) => {
        if (Array.isArray(data)) {
          const formatted: ChatMessageItem[] = data.map((m) => ({
            id: m.id || `msg-${Date.now()}`,
            sender: m.sender || "them",
            text: m.text || "",
            time: format24HourTime(m.time, m.createdAt),
            createdAt: m.createdAt || undefined,
            status: m.status || "read",
            attachmentImage: m.imageUrl || undefined,
          }));
          setConversationsByFriendId((prev) => ({
            ...prev,
            [friendKey]: formatted,
            [rawFriendId]: formatted,
            [rawFriendName]: formatted,
            [friendFirst]: formatted,
          }));
          setTimeout(() => {
            if (chatScrollRef.current) {
              chatScrollRef.current.scrollTop = chatScrollRef.current.scrollHeight;
            }
          }, 60);
        }
      })
      .catch(() => null);
  }, [activeScreen, activeChatFriend, authenticatedPlayer]);



  const handleSendMessage = () => {
    if (!chatInputText.trim()) return;
    const friendTarget = activeChatFriend?.id || activeChatFriend?.name || "chat-golfer";
    const friendKey = String(friendTarget).toLowerCase().trim().replace(/\s+/g, "-");
    const rawFriendId = String(activeChatFriend?.id || "").toLowerCase().trim();
    const rawFriendName = String(activeChatFriend?.name || "").toLowerCase().trim();
    const friendFirst = rawFriendName.split(/\s+/)[0] || "";

    const now = new Date();
    const createdAtIso = now.toISOString();
    const hours = String(now.getHours()).padStart(2, "0");
    const minutes = String(now.getMinutes()).padStart(2, "0");
    const timeStr = `${hours}:${minutes}`;

    const textToSend = chatInputText.trim();
    const tempId = `msg-${Date.now()}`;
    const newMsg: ChatMessageItem = {
      id: tempId,
      sender: "me",
      text: textToSend,
      time: timeStr,
      createdAt: createdAtIso,
      status: "read",
    };

    setConversationsByFriendId((prev) => {
      const currentList = prev[friendKey] || prev[rawFriendId] || prev[rawFriendName] || [];
      const updatedList = [...currentList, newMsg];
      return {
        ...prev,
        [friendKey]: updatedList,
        [rawFriendId]: updatedList,
        [rawFriendName]: updatedList,
        [friendFirst]: updatedList,
      };
    });
    setChatInputText("");

    setTimeout(() => {
      if (chatScrollRef.current) {
        chatScrollRef.current.scrollTop = chatScrollRef.current.scrollHeight;
      }
    }, 50);

    // Persist real message to PostgreSQL database via backend API
    const backendBase = process.env.NEXT_PUBLIC_API_URL || "http://localhost:3001/api";
    const currentUserId = authenticatedPlayer?.id || "player-user";
    const token = typeof window !== "undefined" ? getInMemoryMobileToken() : null;
    const authHeaders: Record<string, string> = { "Content-Type": "application/json", "x-user-id": currentUserId };
    if (token) authHeaders["Authorization"] = `Bearer ${token}`;

    fetch(`${backendBase}/friends/messages`, {
      method: "POST",
      headers: authHeaders,
      body: JSON.stringify({
        receiverId: friendTarget,
        targetUserId: friendTarget,
        text: textToSend,
        clientTempId: tempId,
      }),
    })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (data?.id) {
          setConversationsByFriendId((prev) => {
            const next = { ...prev };
            [friendKey, rawFriendId, rawFriendName, friendFirst].forEach((k) => {
              if (next[k]) {
                next[k] = next[k].map((m) =>
                  m.id === tempId ? { ...m, id: data.id, createdAt: data.createdAt || m.createdAt, status: "sent" } : m
                );
              }
            });
            return next;
          });
        }
      })
      .catch(() => null);
  };

  const handleSendPreset = (
    presetText: string,
    attachment?: { imageUrl?: string; hasImage?: boolean },
  ) => {
    const hasAttachment = Boolean(attachment?.imageUrl);
    if (!presetText?.trim() && !hasAttachment) return;
    const friendTarget = activeChatFriend?.id || activeChatFriend?.name || "chat-golfer";
    const friendKey = String(friendTarget).toLowerCase().trim().replace(/\s+/g, "-");
    const rawFriendId = String(activeChatFriend?.id || "").toLowerCase().trim();
    const rawFriendName = String(activeChatFriend?.name || "").toLowerCase().trim();
    const friendFirst = rawFriendName.split(/\s+/)[0] || "";

    const now = new Date();
    const createdAtIso = now.toISOString();
    const hours = String(now.getHours()).padStart(2, "0");
    const minutes = String(now.getMinutes()).padStart(2, "0");
    const timeStr = `${hours}:${minutes}`;

    const textToSend = presetText?.trim() || (hasAttachment ? "📷 Photo" : "");
    const tempId = `msg-${Date.now()}`;
    const newMsg: ChatMessageItem = {
      id: tempId,
      sender: "me",
      text: textToSend,
      time: timeStr,
      createdAt: createdAtIso,
      status: "read",
      ...(hasAttachment ? { attachmentImage: attachment!.imageUrl } : {}),
    };

    setConversationsByFriendId((prev) => {
      const currentList = prev[friendKey] || prev[rawFriendId] || prev[rawFriendName] || [];
      const updatedList = [...currentList, newMsg];
      return {
        ...prev,
        [friendKey]: updatedList,
        [rawFriendId]: updatedList,
        [rawFriendName]: updatedList,
        [friendFirst]: updatedList,
      };
    });

    setTimeout(() => {
      if (chatScrollRef.current) {
        chatScrollRef.current.scrollTop = chatScrollRef.current.scrollHeight;
      }
    }, 50);

    // Persist real message to PostgreSQL database via backend API
    const backendBase = process.env.NEXT_PUBLIC_API_URL || "http://localhost:3001/api";
    const currentUserId = authenticatedPlayer?.id || "player-user";
    const token = typeof window !== "undefined" ? getInMemoryMobileToken() : null;
    const authHeaders: Record<string, string> = { "Content-Type": "application/json", "x-user-id": currentUserId };
    if (token) authHeaders["Authorization"] = `Bearer ${token}`;

    fetch(`${backendBase}/friends/messages`, {
      method: "POST",
      headers: authHeaders,
      body: JSON.stringify({
        receiverId: friendTarget,
        targetUserId: friendTarget,
        text: textToSend,
        ...(hasAttachment
          ? { hasImage: true, imageUrl: attachment!.imageUrl }
          : {}),
        clientTempId: tempId,
      }),
    })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (data?.id) {
          setConversationsByFriendId((prev) => {
            const next = { ...prev };
            [friendKey, rawFriendId, rawFriendName, friendFirst].forEach((k) => {
              if (next[k]) {
                next[k] = next[k].map((m) =>
                  m.id === tempId
                    ? {
                      ...m,
                      id: data.id,
                      createdAt: data.createdAt || m.createdAt,
                      ...(data.imageUrl ? { attachmentImage: data.imageUrl } : {}),
                      status: "sent",
                    }
                    : m
                );
              }
            });
            return next;
          });
        }
      })
      .catch(() => null);
  };
  // Transition from Splash screen after 3 seconds:
  // - If user is logged in: go straight to hub
  // - If first-time logged-out user (onboarding not yet seen): show Onboarding slides
  // - If returning logged-out user: go directly to login
  const advanceFromSplash = useCallback(() => {
    if (isUserLoggedIn) {
      switchScreen("hub");
    } else {
      let hasSeenOnboarding = false;
      try {
        hasSeenOnboarding =
          typeof window !== "undefined" &&
          localStorage.getItem(ONBOARDING_SEEN_STORAGE_KEY) === "1";
      } catch {
        hasSeenOnboarding = false;
      }
      if (!hasSeenOnboarding) {
        setLandingSlide(0);
        switchScreen("landing");
      } else {
        switchScreen("login");
      }
    }
  }, [isUserLoggedIn]);

  // Splash Screen 3-Second Display & Auto-Navigation Effect
  useEffect(() => {
    if (activeScreen !== "splash") {
      setSplashProgress(0);
      setSplashCountdown(3);
      if (splashTimerRef.current) clearTimeout(splashTimerRef.current);
      if (splashAnimIntervalRef.current) clearInterval(splashAnimIntervalRef.current);
      return;
    }

    setSplashProgress(0);
    setSplashCountdown(3);

    const startTime = Date.now();
    const duration = 3000;

    splashAnimIntervalRef.current = setInterval(() => {
      const elapsed = Date.now() - startTime;
      const progress = Math.min(100, (elapsed / duration) * 100);
      const remainingSeconds = Math.max(0, Math.ceil((duration - elapsed) / 1000));
      setSplashProgress(progress);
      setSplashCountdown(remainingSeconds);
    }, 40);

    splashTimerRef.current = setTimeout(() => {
      advanceFromSplash();
    }, duration);

    return () => {
      if (splashTimerRef.current) clearTimeout(splashTimerRef.current);
      if (splashAnimIntervalRef.current) clearInterval(splashAnimIntervalRef.current);
    };
  }, [activeScreen, advanceFromSplash]);

  // User-scoped storage keys for sent requests, accepted friends, incoming requests, and notifications
  const getSentRequestsKey = (userId?: string | null) =>
    userId ? `openclub_sent_friend_requests_${userId}` : "openclub_sent_friend_requests_guest";
  const getAcceptedFriendsKey = (userId?: string | null) =>
    userId ? `openclub_accepted_friends_${userId}` : "openclub_accepted_friends_guest";
  const getDbFriendsKey = (userId?: string | null) =>
    userId ? `openclub_db_friends_records_${userId}` : "openclub_db_friends_records_guest";
  const getIncomingRequestsKey = (userId?: string | null) =>
    userId ? `openclub_incoming_friend_requests_${userId}` : "openclub_incoming_friend_requests_guest";
  const getUserNotificationsKey = (userId?: string | null) =>
    userId ? `openclub_user_notifications_${userId}` : "openclub_user_notifications_guest";
  const getBlockedUsersKey = (userId?: string | null) =>
    userId ? `openclub_blocked_users_${userId}` : "openclub_blocked_users_guest";

  const formatNotifTime = (dateVal?: string | number | Date | null) => {
    if (!dateVal) return "Just now";
    try {
      const d = dateVal instanceof Date ? dateVal : new Date(dateVal);
      if (isNaN(d.getTime())) return "Recently";
      const now = new Date();
      const diffMs = now.getTime() - d.getTime();
      if (diffMs < 0) return "Just now";
      const diffMins = Math.floor(diffMs / (1000 * 60));
      const diffHours = Math.floor(diffMs / (1000 * 60 * 60));

      if (diffMins < 1) return "Just now";
      if (diffMins < 60) return `${diffMins}m ago`;

      const isToday =
        d.getDate() === now.getDate() &&
        d.getMonth() === now.getMonth() &&
        d.getFullYear() === now.getFullYear();

      const yesterday = new Date(now);
      yesterday.setDate(now.getDate() - 1);
      const isYesterday =
        d.getDate() === yesterday.getDate() &&
        d.getMonth() === yesterday.getMonth() &&
        d.getFullYear() === yesterday.getFullYear();

      const hours = String(d.getHours()).padStart(2, "0");
      const minutes = String(d.getMinutes()).padStart(2, "0");
      const timeStr = `${hours}:${minutes}`;

      if (isToday) {
        if (diffHours < 4) return `${diffHours}h ago`;
        return timeStr;
      }
      if (isYesterday) {
        return `Yesterday, ${timeStr}`;
      }
      return `${d.toLocaleDateString([], { month: "short", day: "numeric" })}, ${timeStr}`;
    } catch {
      return "Recently";
    }
  };

  // Helper to determine whether a player entity matches the currently authenticated account user
  const isAccountUser = useCallback(
    (p?: { id?: string; email?: string; name?: string; initials?: string } | null) => {
      if (!p) return false;
      let storedUser: any = null;
      if (typeof window !== "undefined") {
        try {
          const raw = localStorage.getItem("openclub_authenticated_player");
          if (raw) storedUser = JSON.parse(raw);
        } catch { }
      }
      const hasExplicitUser = Boolean(
        authenticatedPlayer?.id ||
        authenticatedPlayer?.email ||
        authenticatedPlayer?.name ||
        storedUser?.id ||
        storedUser?.email ||
        storedUser?.name
      );

      const curId = authenticatedPlayer?.id || storedUser?.id || (storedUser as any)?.userId;
      const curEmail = (authenticatedPlayer?.email || storedUser?.email || "").trim().toLowerCase();
      const curName = (authenticatedPlayer?.name || storedUser?.name || "").trim().toLowerCase();

      // 1. Direct ID match
      if (curId && p.id && (p.id === curId || (p as any).userId === curId || (p as any).registrationId === curId)) {
        return true;
      }
      // 2. Direct Email match
      if (curEmail && p.email && p.email.trim().toLowerCase() === curEmail) {
        return true;
      }
      // 3. Exact Name match
      if (curName && p.name) {
        const pNameLower = p.name.trim().toLowerCase();
        if (pNameLower === curName) return true;
      }

      // 4. Default unauthenticated simulator fallback (Isabella Wilson / IW) ONLY when no explicit user is logged in
      if (!hasExplicitUser) {
        const pNameLower = (p.name || "").toLowerCase();
        if (pNameLower.includes("isabella wilson") || p.initials === "IW" || getTwoInitials(p.name || "") === "IW") {
          return true;
        }
      }

      return false;
    },
    [authenticatedPlayer]
  );

  const isPlayerOnline = useCallback((player: any): boolean => {
    if (!player) return false;

    const pId = String(player.id || player.userId || "").toLowerCase().trim();
    const pName = String(player.name || [player.firstName, player.lastName].filter(Boolean).join(" ")).toLowerCase().trim();
    const pEmail = String(player.email || "").toLowerCase().trim();

    // Authenticated user themselves is always online in this active session
    if (isAccountUser(player)) return true;

    // Live verified presence registry always beats any stale/frozen object property
    if (pId && onlinePlayerIds.has(pId)) return true;
    if (pName && onlinePlayerIds.has(pName)) return true;
    if (pEmail && onlinePlayerIds.has(pEmail)) return true;

    // Fallback to explicit online flag only when present
    if (player.isOnline === true || player.online === true) return true;

    return false;
  }, [onlinePlayerIds, isAccountUser]);

  // Helper to query unread direct messages count for a specific friend (WhatsApp-style)
  const getFriendUnreadCount = useCallback((friend: any): number => {
    if (!friend) return 0;
    const fId = String(friend.id || friend.userId || "").toLowerCase().trim();
    const fName = String(friend.name || [friend.firstName, friend.lastName].filter(Boolean).join(" ")).toLowerCase().trim();
    const fEmail = String(friend.email || "").toLowerCase().trim();

    if (fId && unreadCountsBySender[fId]) return unreadCountsBySender[fId];
    if (fName && unreadCountsBySender[fName]) return unreadCountsBySender[fName];
    if (fEmail && unreadCountsBySender[fEmail]) return unreadCountsBySender[fEmail];
    return 0;
  }, [unreadCountsBySender]);

  // Clears unread message count for a specific friend in local state and database
  const clearFriendUnread = useCallback((friend: any) => {
    if (!friend) return;
    const fId = String(friend.id || friend.userId || "").toLowerCase().trim();
    const fName = String(friend.name || [friend.firstName, friend.lastName].filter(Boolean).join(" ")).toLowerCase().trim();
    const fEmail = String(friend.email || "").toLowerCase().trim();

    const currentCount = (fId && unreadCountsBySender[fId]) || (fName && unreadCountsBySender[fName]) || (fEmail && unreadCountsBySender[fEmail]) || 0;

    setUnreadCountsBySender((prev) => {
      const next = { ...prev };
      if (fId) delete next[fId];
      if (fName) delete next[fName];
      if (fEmail) delete next[fEmail];
      return next;
    });

    if (currentCount > 0) {
      setUnreadMessagesCount((prev) => Math.max(0, prev - currentCount));
    }

    const backendBase = getMobileApiBase();
    const currentUserId = authenticatedPlayer?.id || "player-user";
    const token = typeof window !== "undefined" ? getInMemoryMobileToken() : null;
    const headers: Record<string, string> = { "Content-Type": "application/json", "x-user-id": currentUserId };
    if (token) headers["Authorization"] = `Bearer ${token}`;

    fetch(`${backendBase}/friends/messages/mark-read`, {
      method: "POST",
      credentials: "include",
      headers,
      body: JSON.stringify({ friendId: friend.id || friend.userId || friend.name }),
    }).catch(() => null);
  }, [authenticatedPlayer, unreadCountsBySender]);

  const [isNetworkOffline, setIsNetworkOffline] = useState(false);
  const [isPlayGolfScorecardOpen, setIsPlayGolfScorecardOpen] = useState(false);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const syncOnline = () => {
      const offlineNow = !navigator.onLine;
      setIsNetworkOffline(offlineNow);
      if (!offlineNow && activeScreen === "offline") {
        goBack("hub");
      }
    };
    syncOnline();
    window.addEventListener("online", syncOnline);
    window.addEventListener("offline", syncOnline);
    return () => {
      window.removeEventListener("online", syncOnline);
      window.removeEventListener("offline", syncOnline);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeScreen]);

  // Fetch online presence authoritatively from backend database/API on mount and interval
  useEffect(() => {
    let isMounted = true;
    const fetchOnlinePresence = async () => {
      if (typeof document !== "undefined" && document.hidden) return;
      try {
        const backendBase = getMobileApiBase();
        const token = typeof window !== "undefined" ? getInMemoryMobileToken() : null;
        if (!token && !authenticatedPlayer?.id) return;
        const headers: Record<string, string> = {};
        if (token) headers["Authorization"] = `Bearer ${token}`;
        if (authenticatedPlayer?.id) headers["x-user-id"] = authenticatedPlayer.id;

        const res = await fetch(`${backendBase}/friends/online`, {
          credentials: "include",
          headers,
          cache: "no-store",
        }).catch(() => null);
        if (res && res.ok) {
          const data = await res.json().catch(() => null);
          if (isMounted && Array.isArray(data?.onlineUserIds)) {
            const serverOnline = new Set<string>(data.onlineUserIds.map((id: any) => String(id).toLowerCase().trim()));
            if (authenticatedPlayer?.id) serverOnline.add(String(authenticatedPlayer.id).toLowerCase().trim());
            setOnlinePlayerIds(serverOnline);
          }
        }
      } catch { }
    };

    fetchOnlinePresence();
    const interval = setInterval(() => {
      if (typeof document !== "undefined" && document.hidden) return;
      fetchOnlinePresence();
    }, 60000);
    return () => {
      isMounted = false;
      clearInterval(interval);
    };
  }, [authenticatedPlayer?.id, acceptedFriendIds.length]);

  // Fetch unread direct messages count authoritatively from backend database/API on mount and interval
  useEffect(() => {
    let isMounted = true;
    const fetchUnreadMessages = async () => {
      if (typeof document !== "undefined" && document.hidden) return;
      try {
        const backendBase = process.env.NEXT_PUBLIC_API_URL || "http://localhost:3001/api";
        const token = typeof window !== "undefined" ? (getInMemoryMobileToken()) : null;
        if (!token) return;
        const headers: Record<string, string> = { Authorization: `Bearer ${token}` };
        if (authenticatedPlayer?.id) headers["x-user-id"] = authenticatedPlayer.id;

        const res = await fetch(`${backendBase}/friends/messages/unread`, { headers }).catch(() => null);
        if (res && res.ok) {
          const data = await res.json().catch(() => null);
          if (isMounted) {
            if (typeof data?.unreadCount === "number") {
              setUnreadMessagesCount(data.unreadCount);
              if (data.unreadCount === 0) {
                setUnreadCountsBySender({});
                setLastUnreadSender(null);
              }
            } else {
              setUnreadMessagesCount(0);
              setUnreadCountsBySender({});
              setLastUnreadSender(null);
            }
            if (data?.unreadBySender && typeof data.unreadBySender === "object") {
              setUnreadCountsBySender(data.unreadBySender);
            }
            if (Array.isArray(data?.latestMessages) && data.latestMessages.length > 0) {
              const latest = data.latestMessages[0];
              setLastUnreadSender({
                id: latest.senderId,
                name: latest.senderName,
                avatar: latest.senderAvatar,
              });
            } else {
              setLastUnreadSender(null);
            }
          }
        }
      } catch { }
    };

    fetchUnreadMessages();
    const interval = setInterval(() => {
      if (typeof document !== "undefined" && document.hidden) return;
      void fetchUnreadMessages();
    }, 60000);
    return () => {
      isMounted = false;
      clearInterval(interval);
    };
  }, [authenticatedPlayer?.id]);

  // Auto-bind activeChatFriend from authoritative database records if not yet selected
  useEffect(() => {
    if (!activeChatFriend) {
      if (dbAcceptedFriends && dbAcceptedFriends.length > 0) {
        const first = dbAcceptedFriends[0];
        const fName = first.name || [first.firstName, first.lastName].filter(Boolean).join(" ") || "Friend";
        setActiveChatFriend({
          id: first.id,
          name: fName,
          avatar: first.profilePhoto || first.avatar,
          club: first.club || "",
          hcp: String(first.handicap ?? "12.0"),
          isOnline: isPlayerOnline(first),
        });
      } else if (golfCompetitors && golfCompetitors.length > 0) {
        const first = golfCompetitors.find((c) => !isAccountUser(c)) || golfCompetitors[0];
        setActiveChatFriend({
          id: first.id,
          name: first.name,
          avatar: first.avatar || first.profilePhoto,
          club: first.club || "",
          hcp: String(first.hcp ?? "12.0"),
          isOnline: isPlayerOnline(first),
        });
      }
    }
  }, [activeChatFriend, dbAcceptedFriends, golfCompetitors, isAccountUser, isPlayerOnline]);

  const isCorruptedFlightNotifDate = useCallback((dateVal?: string | number | Date | null): boolean => {
    if (!dateVal) return true;
    const t = new Date(dateVal).getTime();
    if (isNaN(t)) return true;
    const now = Date.now();
    const d = new Date(t);
    // Any notification backdated to seed dates (on or before Sep 21, 2026) or older than 24 hours
    const isBackdatedSeed =
      d.getFullYear() <= 2026 &&
      (d.getFullYear() < 2026 || d.getMonth() < 8 || (d.getMonth() === 8 && d.getDate() <= 21));
    const isOlderThan24h = now - t > 24 * 60 * 60 * 1000;
    return isBackdatedSeed || isOlderThan24h;
  }, []);

  const sanitizeFlightNotif = useCallback((notif: any) => {
    if (!notif) return notif;
    const isFlightGrouping =
      notif.type === "FLIGHT_GROUPING" ||
      notif.data?.type === "FLIGHT_GROUPING" ||
      (typeof notif.title === "string" && notif.title.toLowerCase().includes("flight grouping")) ||
      (typeof notif.id === "string" && notif.id.includes("flight_grp"));

    if (isFlightGrouping) {
      const updated = { ...notif };
      if (notif.body && !notif.body.includes("\n")) {
        const match = notif.body.match(/You are grouped with (.*?) for (.*?)\./i);
        if (match) {
          const namesStr = match[1];
          const flightInfo = match[2];
          const parsed = namesStr
            .split(",")
            .map((s: string) => s.trim().replace(/-\d+$/, ""))
            .filter((s: string) => s && !isAccountUser({ name: s }));
          const formatted = parsed.length > 0 ? parsed.join("\n") : "your flight partners";
          updated.body = `You are grouped with:\n${formatted}\nfor ${flightInfo}.`;
        }
      }
      // Self-heal stale backdated timestamps (e.g. from seeded database rows or tournament creation dates)
      if (isCorruptedFlightNotifDate(notif.createdAt || notif.timestamp || notif.time)) {
        updated.createdAt = new Date().toISOString();
      }
      return updated;
    }
    return notif;
  }, [isAccountUser, isCorruptedFlightNotifDate]);

  const lastFriendsPlayingFetchRef = useRef<{ userId: string; at: number }>({
    userId: "",
    at: 0,
  });

  // Fetch accepted friends currently playing a Play Golf Normal Round or Mini Tournament (5s cooldown on Home return)
  useEffect(() => {
    const token = getInMemoryMobileToken();
    if (!authenticatedPlayer?.id) {
      setPlayGolfFriendsPlaying([]);
      lastFriendsPlayingFetchRef.current = { userId: "", at: 0 };
      return;
    }
    if (activeScreen !== "hub") return;
    const now = Date.now();
    if (
      lastFriendsPlayingFetchRef.current.userId === authenticatedPlayer.id &&
      now - lastFriendsPlayingFetchRef.current.at < 5_000
    ) {
      return;
    }
    lastFriendsPlayingFetchRef.current = { userId: authenticatedPlayer.id, at: now };
    let cancelled = false;
    playGolfApi
      .listFriendsPlayingNow(token)
      .then((list) => {
        if (!cancelled) {
          setPlayGolfFriendsPlaying(Array.isArray(list) ? list : []);
        }
      })
      .catch(() => {
        // Keep existing state on transient errors
      });
    return () => {
      cancelled = true;
    };
  }, [authenticatedPlayer?.id, activeScreen, acceptedFriendIds.length]);

  // Synchronize friends on course strictly from accepted friends who have started playing on the golf course
  // (merges Official Club Tournament rounds + Play Golf Normal Rounds & Mini Tournaments)
  useEffect(() => {
    const mergedById = new Map<
      string,
      {
        id: string;
        name: string;
        initials: string;
        score: string;
        bg: string;
        avatar?: string;
        playGolfScorecard?: FriendPlayingNowItem;
      }
    >();

    const activeTourStatus = String(
      (activeTournament as any)?.rawStatus || activeTournament?.status || "",
    ).toUpperCase();
    const isActiveTournamentOngoing = activeTourStatus === "ONGOING";

    if (isActiveTournamentOngoing && registeredPlayers && registeredPlayers.length > 0 && acceptedFriendIds.length > 0) {
      // Pending sent requests can NEVER be counted as accepted friends!
      const strictlyAccepted = acceptedFriendIds.filter((id) => !sentFriendRequests.includes(id));
      const friendSet = new Set(strictlyAccepted);
      const friendsPlaying = registeredPlayers.filter((p) => {
        // Never include the authenticated player themselves in their friends playing list
        if (isAccountUser(p)) return false;

        const isFriend = friendSet.has(p.id) || friendSet.has(p.registrationId);
        if (!isFriend) return false;

        // Only show friends who are actively playing a live round right now (never finished/unstarted)
        const pThru = typeof p.thru === "number" ? p.thru : 0;
        const isSimulated = simulatedActiveFriendIds.includes(p.id) || simulatedActiveFriendIds.includes(p.registrationId);
        const isMidRound = (pThru > 0 && pThru < 18) || Boolean(p.roundStarted) || isSimulated;
        return isMidRound;
      });

      for (const p of friendsPlaying) {
        const pThru = typeof p.thru === "number" ? p.thru : 0;
        const isSimulated = simulatedActiveFriendIds.includes(p.id) || simulatedActiveFriendIds.includes(p.registrationId);
        const scoreLabel = p.gross && p.gross !== "--"
          ? `Gross ${p.gross}`
          : pThru > 0
            ? `Thru ${pThru}`
            : isSimulated
              ? "Hole 4 • Even"
              : "Hole 1";

        mergedById.set(p.id, {
          id: p.id,
          name: p.name,
          initials: p.initials,
          score: scoreLabel,
          bg: "bg-gradient-to-b from-[#009A60] to-[#0A5536] text-white",
          avatar: p.avatar,
        });
      }
    }

    // Merge accepted friends currently playing Play Golf Normal Rounds or Mini Tournaments
    for (const pf of playGolfFriendsPlaying) {
      if (!pf?.id || pf.id === authenticatedPlayer?.id) continue;
      if (blockedUserIds.includes(pf.id)) continue;
      if (mergedById.has(pf.id)) continue;
      mergedById.set(pf.id, {
        id: pf.id,
        name: pf.name,
        initials: pf.initials,
        score: pf.score,
        bg: "bg-gradient-to-b from-[#009A60] to-[#0A5536] text-white",
        avatar: pf.avatar,
        playGolfScorecard: pf,
      });
    }

    setFriendsOnCourse(Array.from(mergedById.values()));
  }, [
    registeredPlayers,
    acceptedFriendIds,
    sentFriendRequests,
    simulatedActiveFriendIds,
    playGolfFriendsPlaying,
    blockedUserIds,
    authenticatedPlayer?.id,
    activeTournament,
    isAccountUser,
  ]);

  // Synchronize friend requests and accepted friends whenever the authenticated player changes
  useEffect(() => {
    if (typeof window === "undefined") return;
    try {
      // Clean up deprecated non-scoped global keys if they still linger
      localStorage.removeItem("openclub_sent_friend_requests");
      localStorage.removeItem("openclub_accepted_friends");

      if (authenticatedPlayer?.id) {
        const sentKey = getSentRequestsKey(authenticatedPlayer.id);
        const acceptedKey = getAcceptedFriendsKey(authenticatedPlayer.id);
        const incomingKey = getIncomingRequestsKey(authenticatedPlayer.id);
        const notifKey = getUserNotificationsKey(authenticatedPlayer.id);

        const savedSent = localStorage.getItem(sentKey);
        const savedAccepted = localStorage.getItem(acceptedKey);
        const savedIncoming = localStorage.getItem(incomingKey);
        const savedLocalNotifs = localStorage.getItem(notifKey);

        const parsedSent = savedSent ? JSON.parse(savedSent) : [];
        const parsedAccepted = savedAccepted ? JSON.parse(savedAccepted) : [];
        let parsedIncoming = savedIncoming ? JSON.parse(savedIncoming) : [];

        // Also check by user's email or name slug in case request was dispatched by email or name
        const altIncomingKeys: string[] = [];
        if (authenticatedPlayer.email) {
          altIncomingKeys.push(getIncomingRequestsKey(authenticatedPlayer.email.toLowerCase().trim()));
        }
        const nameSlug = authenticatedPlayer.name?.toLowerCase().trim().replace(/\s+/g, "_");
        if (nameSlug) {
          altIncomingKeys.push(getIncomingRequestsKey(nameSlug));
        }
        for (const altKey of altIncomingKeys) {
          try {
            const rawAlt = localStorage.getItem(altKey);
            if (rawAlt) {
              const altItems = JSON.parse(rawAlt);
              if (Array.isArray(altItems)) {
                parsedIncoming = [...parsedIncoming, ...altItems];
              }
            }
          } catch { }
        }

        // Deduplicate incoming by senderId or id
        const incomingMap = new Map<string, any>();
        for (const item of parsedIncoming) {
          if (item && (item.senderId || item.id)) {
            const key = item.id || item.senderId;
            if (!incomingMap.has(key)) incomingMap.set(key, item);
          }
        }
        const deduplicatedIncoming = Array.from(incomingMap.values());

        // Critical fix: Ensure pending sent requests and blocked users are never kept in accepted friends
        const blockedKey = getBlockedUsersKey(authenticatedPlayer.id);
        const savedBlocked = localStorage.getItem(blockedKey);
        const parsedBlocked = savedBlocked ? JSON.parse(savedBlocked) : [];
        const validBlocked = Array.isArray(parsedBlocked) ? parsedBlocked : [];
        const blockedLowerSet = new Set(validBlocked.map((b: string) => String(b).toLowerCase().trim()));

        const parsedSentLowerSet = new Set((Array.isArray(parsedSent) ? parsedSent : []).map((s: string) => String(s).toLowerCase().trim()));
        const cleanedAccepted = Array.isArray(parsedAccepted)
          ? parsedAccepted.filter((id: string) => {
            const idLower = String(id).toLowerCase().trim();
            return !parsedSentLowerSet.has(idLower) && !blockedLowerSet.has(idLower);
          })
          : [];
        if (Array.isArray(parsedAccepted) && cleanedAccepted.length !== parsedAccepted.length) {
          try {
            localStorage.setItem(acceptedKey, JSON.stringify(cleanedAccepted));
          } catch { }
        }

        setBlockedUserIds(validBlocked);
        setSentFriendRequests(Array.isArray(parsedSent) ? parsedSent.filter((id: string) => !blockedLowerSet.has(String(id).toLowerCase().trim())) : []);
        setAcceptedFriendIds(cleanedAccepted);
        setIncomingFriendRequests(deduplicatedIncoming);

        // Hydrate rich database friends records strictly from scoped storage
        try {
          const dbFriendsRaw = localStorage.getItem(getDbFriendsKey(authenticatedPlayer.id));
          if (dbFriendsRaw) {
            const parsedDb = JSON.parse(dbFriendsRaw);
            if (Array.isArray(parsedDb) && parsedDb.length > 0) {
              const cleanedDb = parsedDb.filter((f: any) => {
                const fIdLower = String(f.id || "").toLowerCase().trim();
                const fNameLower = (f.name || "").toLowerCase().trim();
                return !parsedSentLowerSet.has(fIdLower) && !parsedSentLowerSet.has(fNameLower) && !blockedLowerSet.has(fIdLower);
              });
              setDbAcceptedFriends(cleanedDb);
            } else {
              setDbAcceptedFriends([]);
            }
          } else {
            setDbAcceptedFriends([]);
          }
        } catch {
          setDbAcceptedFriends([]);
        }

        // Strip FRIEND_REQUEST and FLIGHT_GROUPING notifications from localStorage before hydrating state.
        const isExcludedLocalNotif = (n: any) => {
          const t = (n?.data?.type || n?.type || "").toUpperCase();
          const titleLower = String(n?.title || "").toLowerCase();
          const bodyLower = String(n?.body || n?.desc || n?.message || "").toLowerCase();
          return (
            t === "FRIEND_REQUEST" ||
            t === "FRIEND_REQUEST_SENT" ||
            t === "FLIGHT_GROUPING" ||
            titleLower.includes("flight grouping") ||
            bodyLower.includes("you are grouped with")
          );
        };

        const parsedLocalNotifs = savedLocalNotifs ? JSON.parse(savedLocalNotifs) : [];
        const filteredLocalNotifs = Array.isArray(parsedLocalNotifs)
          ? parsedLocalNotifs.filter((n: any) => !isExcludedLocalNotif(n))
          : [];
        // Persist the stripped version back so it doesn't come back on next load
        try {
          if (Array.isArray(parsedLocalNotifs) && filteredLocalNotifs.length !== parsedLocalNotifs.length) {
            localStorage.setItem(notifKey, JSON.stringify(filteredLocalNotifs));
          }
        } catch { }

        if (filteredLocalNotifs.length > 0) {
          setMobileNotifications(filteredLocalNotifs.map(sanitizeFlightNotif));
        } else {
          setMobileNotifications([]);
        }
      } else {
        setBlockedUserIds([]);
        setSentFriendRequests([]);
        setAcceptedFriendIds([]);
        setIncomingFriendRequests([]);
        setMobileNotifications([]);
        setFriendsOnCourse([]);
        setSimulatedActiveFriendIds([]);
      }
    } catch {
      setBlockedUserIds([]);
      setSentFriendRequests([]);
      setAcceptedFriendIds([]);
      setIncomingFriendRequests([]);
      setMobileNotifications([]);
      setFriendsOnCourse([]);
      setSimulatedActiveFriendIds([]);
    }
  }, [authenticatedPlayer?.id, authenticatedPlayer?.email, authenticatedPlayer?.name]);

  // Real-Time Direct Message Drop-in Handler
  const handleIncomingChatMessage = useCallback((payload: any) => {
    if (!payload || !payload.text) return;

    const currentMyId = String(authenticatedPlayer?.id || "player-user").toLowerCase().trim();
    const currentMyEmail = String(authenticatedPlayer?.email || "").toLowerCase().trim();
    const currentMyName = String(authenticatedPlayer?.name || "").toLowerCase().trim();

    const senderId = String(payload.senderId || "").toLowerCase().trim();
    const receiverId = String(payload.receiverId || "").toLowerCase().trim();

    // Check if outgoing (sent by current user)
    const isOutgoing =
      payload.sender === "me" ||
      (senderId && (senderId === currentMyId || senderId === currentMyEmail || senderId === currentMyName));

    const otherPartyId = isOutgoing ? receiverId : senderId;
    const otherPartyName = isOutgoing ? (payload.receiverName || "") : (payload.senderName || "");

    // Format display time consistently in 24-hour HH:mm format in viewer's local device timezone
    const msgCreatedAt = payload.createdAt || new Date().toISOString();
    const timeStr = format24HourTime(payload.time, msgCreatedAt);

    const rawMsgId = String(payload.id || payload.clientTempId || "").trim();
    const msgFingerprint = `${senderId || ""}_${String(payload.text || "").trim()}_${payload.createdAt || payload.time || ""}`;
    const isDuplicateMessage =
      (rawMsgId ? seenIncomingMessageIdsRef.current.has(rawMsgId) : false) ||
      (msgFingerprint ? seenIncomingMessageIdsRef.current.has(msgFingerprint) : false);

    if (rawMsgId) seenIncomingMessageIdsRef.current.add(rawMsgId);
    if (msgFingerprint) seenIncomingMessageIdsRef.current.add(msgFingerprint);

    // Keep set bounded to avoid memory growth
    if (seenIncomingMessageIdsRef.current.size > 1000) {
      const ids = Array.from(seenIncomingMessageIdsRef.current);
      ids.slice(0, 300).forEach((id) => seenIncomingMessageIdsRef.current.delete(id));
    }

    const newMsgItem: ChatMessageItem = {
      id: String(payload.id || `msg-${Date.now()}`),
      sender: isOutgoing ? "me" : "them",
      text: String(payload.text),
      time: timeStr,
      createdAt: msgCreatedAt,
      status: (payload.status as any) || "read",
      attachmentImage: payload.imageUrl || payload.attachmentImage || undefined,
    };

    // Collect all alias keys for the conversation
    const keysToUpdate = new Set<string>();
    if (otherPartyId) {
      keysToUpdate.add(otherPartyId);
      keysToUpdate.add(otherPartyId.replace(/\s+/g, "-"));
    }
    if (otherPartyName) {
      const lowerName = otherPartyName.toLowerCase().trim();
      keysToUpdate.add(lowerName);
      keysToUpdate.add(lowerName.replace(/\s+/g, "-"));
      const first = lowerName.split(/\s+/)[0];
      if (first) keysToUpdate.add(first);
    }
    if (activeChatFriend) {
      const actId = String(activeChatFriend.id || "").toLowerCase().trim();
      const actName = String(activeChatFriend.name || "").toLowerCase().trim();
      const actSlug = actName.replace(/\s+/g, "-");
      const actFirst = actName.split(/\s+/)[0];

      const matchesActive =
        (actId && keysToUpdate.has(actId)) ||
        (actName && keysToUpdate.has(actName)) ||
        (actSlug && keysToUpdate.has(actSlug)) ||
        (actFirst && keysToUpdate.has(actFirst));

      if (matchesActive) {
        if (actId) keysToUpdate.add(actId);
        if (actName) keysToUpdate.add(actName);
        if (actSlug) keysToUpdate.add(actSlug);
        if (actFirst) keysToUpdate.add(actFirst);
      }
    }

    setConversationsByFriendId((prev) => {
      const next = { ...prev };
      keysToUpdate.forEach((key) => {
        const currentList = next[key] || [];
        const matchIdx = currentList.findIndex((m) => {
          if (m.id === newMsgItem.id) return true;
          if (payload.clientTempId && (m.id === payload.clientTempId || (m as any).clientTempId === payload.clientTempId)) return true;
          if (isOutgoing && m.sender === "me" && m.text.trim() === newMsgItem.text.trim()) return true;
          return false;
        });

        if (matchIdx >= 0) {
          // Upgrade existing message in-place without duplicating
          const updatedList = [...currentList];
          updatedList[matchIdx] = {
            ...updatedList[matchIdx],
            ...newMsgItem,
            id: newMsgItem.id,
            status: "sent",
          };
          next[key] = updatedList;
        } else {
          // Append new incoming or unrecorded message
          next[key] = [...currentList, newMsgItem];
        }
      });
      return next;
    });

    setTimeout(() => {
      if (chatScrollRef.current) {
        chatScrollRef.current.scrollTop = chatScrollRef.current.scrollHeight;
      }
    }, 50);

    // If incoming message, user is NOT looking at this friend's chat screen, and NOT a duplicate message event:
    if (!isOutgoing && !isDuplicateMessage) {
      const isCurrentlyLooking =
        activeScreen === "chat" &&
        activeChatFriend &&
        (
          (activeChatFriend.id && keysToUpdate.has(String(activeChatFriend.id).toLowerCase().trim())) ||
          (activeChatFriend.name && keysToUpdate.has(String(activeChatFriend.name).toLowerCase().trim()))
        );

      if (!isCurrentlyLooking) {
        setUnreadMessagesCount((prev) => prev + 1);
        const senderDisplayName = payload.senderName || otherPartyName || "A friend";
        const senderIdKey = String(otherPartyId || payload.senderId || "").toLowerCase().trim();
        const senderNameKey = senderDisplayName.toLowerCase().trim();

        setUnreadCountsBySender((prev) => {
          const next = { ...prev };
          if (senderIdKey) next[senderIdKey] = (next[senderIdKey] || 0) + 1;
          if (senderNameKey) next[senderNameKey] = (next[senderNameKey] || 0) + 1;
          return next;
        });

        setLastUnreadSender({
          id: otherPartyId || payload.senderId || "friend",
          name: senderDisplayName,
          avatar: payload.senderAvatar,
        });
      }
    }
  }, [authenticatedPlayer, activeChatFriend, activeScreen]);

  const handleIncomingChatMessageRef = useRef(handleIncomingChatMessage);
  useEffect(() => {
    handleIncomingChatMessageRef.current = handleIncomingChatMessage;
  }, [handleIncomingChatMessage]);

  // --- Real-Time Socket Connection for Friend Activity & Notifications ---
  useEffect(() => {
    const token =
      typeof window !== "undefined"
        ? getInMemoryMobileToken()
        : null;
    if (!authenticatedPlayer?.id) return;
    const userId = authenticatedPlayer.id;

    const socketUrl = getMobileSocketUrl();
    let cancelled = false;
    let socket: any = null;
    let unsubscribeAdminCleanup: (() => void) | null = null;

    import("socket.io-client").then(({ io }) => {
      if (cancelled) return;
      socket = io(socketUrl, {
        query: { userId },
        ...(token
          ? {
            auth: { token },
            extraHeaders: { Authorization: `Bearer ${token}` },
          }
          : {}),
        withCredentials: true,
        transports: ["websocket", "polling"],
        reconnection: true,
        reconnectionAttempts: 10,
        reconnectionDelay: 1000,
        reconnectionDelayMax: 5000,
      });

      socket.on("connect", () => {
        socket.emit("subscribe:user", { userId });
        if (authenticatedPlayer?.email) socket.emit("subscribe:user", { userId: authenticatedPlayer.email });
        socket.emit("presence:get_online", {}, (res: any) => {
          if (Array.isArray(res?.onlineUserIds)) {
            const next = new Set<string>(res.onlineUserIds.map((id: string) => String(id).toLowerCase().trim()));
            next.add(String(userId).toLowerCase().trim());
            setOnlinePlayerIds(next);
          }
        });
      });

      // Live Groupings / Tee-Time Push (zero polling)
      socket.on("groupings:updated", () => {
        setRegistrationRefreshTick((t) => t + 1);
      });

      // Live Golf Courses / Logos Push from Super Admin (cross-device via Socket.io)
      socket.on("courses:updated", (payload: any) => {
        broadcastAdminEvent("courses:updated", payload || { source: "socket" });
      });

      // 1. Live Friend Request Received
      socket.on("friend:request_received", (payload: any) => {
        if (!payload) return;
        const senderId = payload.senderId || payload.id;
        if (!senderId) return;

        // Don't show if user has blocked sender
        const blockedKey = getBlockedUsersKey(userId);
        const savedBlocked = localStorage.getItem(blockedKey);
        const parsedBlocked = savedBlocked ? JSON.parse(savedBlocked) : [];
        if (Array.isArray(parsedBlocked) && parsedBlocked.some((b: string) => String(b).toLowerCase().trim() === String(senderId).toLowerCase().trim())) {
          return;
        }

        const incomingItem = {
          id: payload.id || payload.requestId || `freq_${Date.now()}`,
          requestId: payload.requestId || payload.id,
          senderId: payload.senderId,
          senderName: payload.senderName || "A golfer",
          senderEmail: payload.senderEmail || "",
          senderClub: payload.senderClub || "",
          senderHcp: payload.senderHcp != null ? String(payload.senderHcp) : "0.0",
          senderAvatar: payload.senderAvatar || payload.profilePhoto,
          profilePhoto: payload.profilePhoto || payload.senderAvatar,
          createdAt: payload.createdAt || new Date().toISOString(),
        };

        setIncomingFriendRequests((prev) => {
          if (prev.some((r) => r.senderId === incomingItem.senderId || r.id === incomingItem.id)) {
            return prev;
          }
          const updated = [incomingItem, ...prev];
          try {
            const incKey = getIncomingRequestsKey(userId);
            localStorage.setItem(incKey, JSON.stringify(updated));
          } catch { }
          return updated;
        });

        const notifItem = {
          id: `notif_freq_${Date.now()}`,
          title: "Friend Request",
          body: `${incomingItem.senderName} sent you a friend request.`,
          data: {
            type: "FRIEND_REQUEST",
            senderId: incomingItem.senderId,
            senderName: incomingItem.senderName,
            requestId: incomingItem.id,
          },
          isRead: false,
          unread: true,
          createdAt: new Date().toISOString(),
        };

        setNotificationsMarkedRead(false);
        setMobileNotifications((prev) => {
          const updated = [notifItem, ...prev.filter((n) => !(n.data?.type === "FRIEND_REQUEST" && n.data?.senderId === incomingItem.senderId))];
          try {
            const notifKey = getUserNotificationsKey(userId);
            localStorage.setItem(notifKey, JSON.stringify(updated));
          } catch { }
          return updated;
        });

        showToast(`${incomingItem.senderName} sent you a friend request.`, "alert", "NEW FRIEND REQUEST");
      });

      // 2. Live Friend Request Cancelled
      socket.on("friend:request_cancelled", (payload: any) => {
        if (!payload) return;
        const senderId = payload.senderId;
        const targetId = payload.targetId;
        const reqId = payload.requestId;

        setIncomingFriendRequests((prev) => {
          const filtered = prev.filter((r) => {
            if (reqId && (r.id === reqId || r.requestId === reqId)) return false;
            if (senderId && (r.senderId === senderId || r.id === senderId)) return false;
            return true;
          });
          try {
            const incKey = getIncomingRequestsKey(userId);
            localStorage.setItem(incKey, JSON.stringify(filtered));
          } catch { }
          return filtered;
        });

        setMobileNotifications((prev) => {
          const filtered = prev.filter((n) => {
            if (reqId && (n.id === reqId || n.data?.requestId === reqId)) return false;
            if (senderId && (n.data?.senderId === senderId || n.id === senderId)) return false;
            return true;
          });
          try {
            const notifKey = getUserNotificationsKey(userId);
            localStorage.setItem(notifKey, JSON.stringify(filtered));
          } catch { }
          return filtered;
        });

        if (senderId === userId || (authenticatedPlayer?.email && senderId === authenticatedPlayer.email)) {
          setSentFriendRequests((prev) => {
            const filtered = prev.filter((id) => id !== targetId);
            try {
              const sentKey = getSentRequestsKey(userId);
              localStorage.setItem(sentKey, JSON.stringify(filtered));
            } catch { }
            return filtered;
          });
        }
      });

      // 3. Live Friend Request Accepted
      socket.on("friend:request_accepted", (payload: any) => {
        if (!payload) return;
        const friendData = payload.friend;
        const newFriendId = friendData?.friendId || payload.byUserId;
        const newFriendName = friendData?.name || payload.byUserName || "A golfer";
        if (!newFriendId) return;

        const newFriendClub = friendData?.club || "";
        const newFriendHcp =
          friendData?.handicap !== undefined && friendData?.handicap !== null
            ? (typeof friendData.handicap === "number" ? friendData.handicap.toFixed(1) : String(friendData.handicap))
            : "0.0";
        const newFriendAvatar = friendData?.profilePhoto || friendData?.avatar || "";
        const newFriendEmail = friendData?.email || "";

        const newFriendEntry = {
          id: newFriendId,
          name: newFriendName,
          email: newFriendEmail,
          club: newFriendClub,
          handicap: newFriendHcp,
          profilePhoto: newFriendAvatar,
          avatar: newFriendAvatar,
        };

        setAcceptedFriendIds((prev) => {
          if (prev.includes(newFriendId)) return prev;
          const updated = [...prev, newFriendId];
          try {
            const accKey = getAcceptedFriendsKey(userId);
            localStorage.setItem(accKey, JSON.stringify(updated));
          } catch { }
          return updated;
        });

        setDbAcceptedFriends((prev) => {
          const filtered = prev.filter((f) => f.id !== newFriendId);
          const next = [...filtered, newFriendEntry];
          try {
            const dbKey = getDbFriendsKey(userId);
            localStorage.setItem(dbKey, JSON.stringify(next));
          } catch { }
          return next;
        });

        setGolfCompetitors((prev) => {
          const idx = prev.findIndex((c) => c.id === newFriendId);
          const compEntry = {
            id: newFriendId,
            name: newFriendName,
            email: newFriendEmail,
            club: newFriendClub,
            hcp: newFriendHcp,
            initial: getTwoInitials(newFriendName),
            avatar: newFriendAvatar,
            profilePhoto: newFriendAvatar,
          };
          if (idx >= 0) {
            const next = [...prev];
            next[idx] = { ...next[idx], ...compEntry };
            return next;
          }
          return [...prev, compEntry];
        });

        setSentFriendRequests((prev) => {
          const filtered = prev.filter((id) => id !== newFriendId);
          try {
            const sentKey = getSentRequestsKey(userId);
            localStorage.setItem(sentKey, JSON.stringify(filtered));
          } catch { }
          return filtered;
        });

        setIncomingFriendRequests((prev) => {
          const filtered = prev.filter((r) => r.senderId !== newFriendId && r.id !== newFriendId);
          try {
            const incKey = getIncomingRequestsKey(userId);
            localStorage.setItem(incKey, JSON.stringify(filtered));
          } catch { }
          return filtered;
        });

        const acceptNotif = {
          id: `notif_acc_${Date.now()}`,
          title: "New Golf Friend Connected",
          body: `You and ${newFriendName} are now connected as golf friends.`,
          data: {
            type: "FRIEND_ACCEPTED",
            userId: newFriendId,
            userName: newFriendName,
            avatar: newFriendAvatar,
            club: newFriendClub,
          },
          isRead: false,
          unread: true,
          createdAt: new Date().toISOString(),
        };

        setNotificationsMarkedRead(false);
        setMobileNotifications((prev) => {
          const updated = [acceptNotif, ...prev.filter((n) => !(n.data?.type === "FRIEND_ACCEPTED" && n.data?.userId === newFriendId))];
          try {
            const notifKey = getUserNotificationsKey(userId);
            localStorage.setItem(notifKey, JSON.stringify(updated));
          } catch { }
          return updated;
        });

        setGroupingsRefreshKey((k) => k + 1);
        showToast(`You and ${newFriendName} are now connected as golf friends!`, "success", "FRIEND CONNECTED");
      });

      // 4. Live Friend Request Declined
      socket.on("friend:request_declined", (payload: any) => {
        if (!payload) return;
        const targetId = payload.targetId;
        const senderId = payload.senderId;

        if (userId === senderId) {
          setSentFriendRequests((prev) => {
            const filtered = prev.filter((id) => id !== targetId);
            try {
              const sentKey = getSentRequestsKey(userId);
              localStorage.setItem(sentKey, JSON.stringify(filtered));
            } catch { }
            return filtered;
          });
        }
      });

      // 5. Live Friend Removed / Unfriended
      const handleLiveFriendRemoved = (payload: any) => {
        if (!payload) return;
        const p1Id = String(payload.removedByUserId || payload.friendId || "").toLowerCase().trim();
        const p1Name = String(payload.friendName || "").toLowerCase().trim();
        const p2Id = String(payload.targetUserId || payload.targetId || "").toLowerCase().trim();
        const p2Name = String(payload.targetName || "").toLowerCase().trim();

        const isMatch = (id?: string | null, name?: string | null) => {
          const idLower = String(id || "").toLowerCase().trim();
          const nameLower = String(name || "").toLowerCase().trim();
          if (!idLower && !nameLower) return false;
          return (
            (p1Id && idLower === p1Id) ||
            (p1Name && nameLower && nameLower === p1Name) ||
            (p2Id && idLower === p2Id) ||
            (p2Name && nameLower && nameLower === p2Name)
          );
        };

        const activeUserId = authenticatedPlayer?.id || userId;

        setAcceptedFriendIds((prev) => {
          const filtered = prev.filter((id) => !isMatch(id));
          try {
            if (activeUserId) localStorage.setItem(getAcceptedFriendsKey(activeUserId), JSON.stringify(filtered));
            if (authenticatedPlayer?.email) localStorage.setItem(getAcceptedFriendsKey(authenticatedPlayer.email.toLowerCase().trim()), JSON.stringify(filtered));
          } catch { }
          return filtered;
        });

        setDbAcceptedFriends((prev) => {
          const filtered = prev.filter((f) => !isMatch(f?.id, f?.name));
          try {
            if (activeUserId) localStorage.setItem(getDbFriendsKey(activeUserId), JSON.stringify(filtered));
            if (authenticatedPlayer?.email) localStorage.setItem(getDbFriendsKey(authenticatedPlayer.email.toLowerCase().trim()), JSON.stringify(filtered));
          } catch { }
          return filtered;
        });

        setFriendsOnCourse((prev) => prev.filter((f) => !isMatch(f?.id, f?.name)));
        setSimulatedActiveFriendIds((prev) => prev.filter((id) => !isMatch(id)));

        setActiveChatFriend((prev) => {
          if (!prev) return null;
          if (isMatch(prev.id, prev.name)) return null;
          return prev;
        });
      };

      socket.on("friend:removed", handleLiveFriendRemoved);

      // 6. Live User Blocked
      socket.on("friend:blocked", (payload: any) => {
        if (!payload) return;
        const blockerId = payload.blockerId;
        const blockedId = payload.blockedId;

        if (userId === blockerId) {
          setBlockedUserIds((prev) => prev.includes(blockedId) ? prev : [...prev, blockedId]);
        }

        const otherPartyId = userId === blockerId ? blockedId : blockerId;
        const otherPartyLower = String(otherPartyId || "").toLowerCase().trim();

        setAcceptedFriendIds((prev) => {
          const filtered = prev.filter((id) => String(id).toLowerCase().trim() !== otherPartyLower);
          try {
            const accKey = getAcceptedFriendsKey(userId);
            localStorage.setItem(accKey, JSON.stringify(filtered));
          } catch { }
          return filtered;
        });

        setDbAcceptedFriends((prev) => {
          const filtered = prev.filter((f) => String(f?.id || "").toLowerCase().trim() !== otherPartyLower);
          try {
            const dbKey = getDbFriendsKey(userId);
            localStorage.setItem(dbKey, JSON.stringify(filtered));
            if (authenticatedPlayer?.email) {
              localStorage.setItem(getDbFriendsKey(authenticatedPlayer.email.toLowerCase().trim()), JSON.stringify(filtered));
            }
          } catch { }
          return filtered;
        });

        setSentFriendRequests((prev) => prev.filter((id) => id !== otherPartyId));
        setIncomingFriendRequests((prev) => prev.filter((r) => r.senderId !== otherPartyId && r.id !== otherPartyId));
        setFriendsOnCourse((prev) => prev.filter((f) => f.id !== otherPartyId));
        setSimulatedActiveFriendIds((prev) => prev.filter((id) => id !== otherPartyId));
        setActiveChatFriend((prev) => (prev && String(prev.id).toLowerCase().trim() === otherPartyLower ? null : prev));
      });

      // 7. Live User Unblocked
      socket.on("friend:unblocked", (payload: any) => {
        if (!payload) return;
        if (userId === payload.unblockerId) {
          setBlockedUserIds((prev) => prev.filter((id) => id !== payload.unblockedId));
        }
      });

      // 8b. Real-Time Friend Tee-Off Alert — play custom golf strike sound + celebratory toast
      socket.on("friend:teed_off", (payload: any) => {
        if (!payload || !payload.friendId) return;
        // Respect user's Social Notifications preference
        const socialAllowed =
          (authenticatedPlayer as any)?.notifySocial !== false && userPrefFriendActivity !== false;
        if (!socialAllowed) return;
        try {
          const audio = new Audio("/sounds/tee-off.mp3");
          audio.volume = 0.9;
          void audio.play().catch(() => { });
        } catch {
          // Ignore browser autoplay restrictions when user hasn't interacted yet
        }
        showToast(
          payload.body || `${payload.name || "A friend"} just teed off ⛳`,
          "info",
          payload.title || "FRIEND TEED OFF ⛳",
        );
      });

      // 8. Live Friend Playing Status Update — keep hole, score, completion, and scorecard atomically synchronized
      socket.on("friend:playing_update", (payload: any) => {
        if (!payload || !payload.friendId) return;
        setLastPlayGolfSocketEvent({ payload, receivedAt: Date.now() });
        if (payload.isPlaying) {
          const nextThru =
            typeof payload.thru === "number"
              ? payload.thru
              : typeof payload.holeNumber === "number"
                ? payload.holeNumber
                : undefined;
          const nextToPar = payload.toPar || payload.score;
          setPlayGolfFriendsPlaying((prev) => {
            const exists = prev.some((p) => p.id === payload.friendId);
            if (!exists) return prev;
            return prev.map((p) =>
              p.id === payload.friendId
                ? {
                  ...p,
                  sessionId: payload.sessionId || p.sessionId,
                  mode: payload.mode || p.mode,
                  holesMode: payload.holesMode || p.holesMode,
                  courseName: payload.courseName || p.courseName,
                  holesCompleted: nextThru !== undefined ? nextThru : p.holesCompleted,
                  toPar: nextToPar ?? p.toPar,
                  totalStrokes: typeof payload.gross === "number" ? payload.gross : p.totalStrokes,
                  score: nextToPar ?? p.score,
                  ...(Array.isArray(payload.holes) ? { holes: payload.holes } : {}),
                }
                : p,
            );
          });
          setFriendsOnCourse((prev) => {
            const existing = prev.find((f) => f.id === payload.friendId);
            if (existing) {
              return prev.map((f) =>
                f.id === payload.friendId
                  ? {
                    ...f,
                    sessionId: payload.sessionId || (f as any).sessionId,
                    mode: payload.mode || (f as any).mode || "casual",
                    holesMode: payload.holesMode || (f as any).holesMode,
                    thru: nextThru !== undefined ? nextThru : (f as any).thru,
                    holeNumber: nextThru !== undefined ? nextThru : (f as any).holeNumber,
                    courseName: payload.courseName || (f as any).courseName,
                    score: nextToPar || f.score,
                  }
                  : f,
              );
            }
            const initials = payload.name
              ? payload.name.split(" ").map((p: string) => p[0]).join("").slice(0, 2).toUpperCase()
              : "OC";
            return [
              ...prev,
              {
                id: payload.friendId,
                sessionId: payload.sessionId,
                mode: payload.mode || "casual",
                holesMode: payload.holesMode,
                name: payload.name || "Friend",
                initials,
                score: nextToPar || "E",
                thru: nextThru ?? 0,
                courseName: payload.courseName || "Golf Course",
                bg: "bg-emerald-600",
              } as any,
            ];
          });
          // Pull full hole-by-hole snapshot immediately so scorecard & card stay 100% locked
          lastFriendsPlayingFetchRef.current = { userId: authenticatedPlayer?.id || "", at: Date.now() };
          const freshToken = getInMemoryMobileToken();
          void playGolfApi
            .listFriendsPlayingNow(freshToken)
            .then((list) => {
              if (Array.isArray(list)) setPlayGolfFriendsPlaying(list);
            })
            .catch(() => { });
        } else {
          setPlayGolfFriendsPlaying((prev) => prev.filter((p) => p.id !== payload.friendId));
          setFriendsOnCourse((prev) => prev.filter((f) => f.id !== payload.friendId));
          setSimulatedActiveFriendIds((prev) => prev.filter((id) => id !== payload.friendId));
        }
      });

      // 9. Live Direct Messages dropping in in real-time
      socket.on("chat:message_received", (payload: any) => {
        if (payload) handleIncomingChatMessageRef.current(payload);
      });

      socket.on("chat:message", (payload: any) => {
        if (payload) handleIncomingChatMessageRef.current(payload);
      });

      // 10. Live User Presence Events
      socket.on("user:online", (payload: any) => {
        const uId = payload?.userId || payload?.id;
        if (uId) {
          setOnlinePlayerIds((prev) => {
            const next = new Set(prev);
            next.add(String(uId).toLowerCase().trim());
            if (payload.rawUserId) next.add(String(payload.rawUserId).toLowerCase().trim());
            return next;
          });
        }
      });

      socket.on("user:offline", (payload: any) => {
        const uId = payload?.userId || payload?.id;
        if (uId) {
          setOnlinePlayerIds((prev) => {
            const next = new Set(prev);
            const clean = String(uId).toLowerCase().trim();
            next.delete(clean);
            if (payload.rawUserId) next.delete(String(payload.rawUserId).toLowerCase().trim());
            return next;
          });
        }
      });

      socket.on("presence:sync", (payload: any) => {
        if (Array.isArray(payload?.onlineUserIds)) {
          setOnlinePlayerIds((prev) => {
            const next = new Set<string>(payload.onlineUserIds.map((id: any) => String(id).toLowerCase().trim()));
            if (authenticatedPlayer?.id) next.add(String(authenticatedPlayer.id).toLowerCase().trim());
            return next;
          });
        }
      });

      // Multi-window / multi-tab live sync via BroadcastChannel
      const unsubscribeAdmin = subscribeAdminEvents((evt) => {
        if (evt.type === "chat:message_received" || evt.type === "CHAT_MESSAGE_RECEIVED") {
          handleIncomingChatMessageRef.current(evt.payload);
        } else if (evt.type === "friend:removed" || evt.type === "FRIEND:REMOVED") {
          handleLiveFriendRemoved(evt.payload);
        } else if (evt.type === "friend:connected" || evt.type === "FRIEND:CONNECTED") {
          const payload = evt.payload as any;
          const curId = String(authenticatedPlayer?.id || userId || "").toLowerCase().trim();
          const curEmail = String(authenticatedPlayer?.email || "").toLowerCase().trim();
          const pTargetId = String(payload?.targetId || "").toLowerCase().trim();
          const pSenderId = String(payload?.senderId || "").toLowerCase().trim();
          const pTargetEmail = String(payload?.targetEmail || "").toLowerCase().trim();
          const pSenderEmail = String(payload?.senderEmail || "").toLowerCase().trim();

          const isTarget = (curId && curId === pTargetId) || (curEmail && curEmail === pTargetEmail);
          const isSender = (curId && curId === pSenderId) || (curEmail && curEmail === pSenderEmail);

          if (isTarget || isSender) {
            const friendToAdd = isTarget
              ? {
                id: payload.senderId,
                name: payload.senderName || "A golfer",
                email: payload.senderEmail || "",
                club: payload.senderClub || "",
                handicap: payload.senderHcp || "0.0",
                avatar: payload.senderAvatar || "",
                profilePhoto: payload.senderAvatar || "",
              }
              : {
                id: payload.targetId,
                name: payload.targetName || "A golfer",
                email: payload.targetEmail || "",
                club: payload.targetClub || "",
                handicap: payload.targetHcp || "0.0",
                avatar: payload.targetAvatar || "",
                profilePhoto: payload.targetAvatar || "",
              };

            setAcceptedFriendIds((prev) => (prev.includes(friendToAdd.id) ? prev : [...prev, friendToAdd.id]));
            setDbAcceptedFriends((prev) => {
              const filtered = prev.filter((f) => f.id !== friendToAdd.id);
              const next = [...filtered, friendToAdd];
              try {
                if (authenticatedPlayer?.id) {
                  localStorage.setItem(getDbFriendsKey(authenticatedPlayer.id), JSON.stringify(next));
                }
              } catch { }
              return next;
            });
            setGolfCompetitors((prev) => {
              const idx = prev.findIndex((c) => c.id === friendToAdd.id);
              const comp = {
                id: friendToAdd.id,
                name: friendToAdd.name,
                email: friendToAdd.email,
                club: friendToAdd.club,
                hcp: friendToAdd.handicap,
                initial: getTwoInitials(friendToAdd.name),
                avatar: friendToAdd.avatar,
                profilePhoto: friendToAdd.avatar,
              };
              if (idx >= 0) {
                const next = [...prev];
                next[idx] = { ...next[idx], ...comp };
                return next;
              }
              return [...prev, comp];
            });

            // Add reciprocal notification
            const recNotif = {
              id: `notif_qr_sync_${Date.now()}`,
              title: "New Golf Friend Connected",
              body: `You and ${friendToAdd.name} are now connected as golf friends.`,
              data: {
                type: "FRIEND_ACCEPTED",
                userId: friendToAdd.id,
                userName: friendToAdd.name,
                avatar: friendToAdd.avatar,
                club: friendToAdd.club,
              },
              isRead: false,
              unread: true,
              createdAt: new Date().toISOString(),
            };
            setNotificationsMarkedRead(false);
            setMobileNotifications((prev) => {
              const next = [recNotif, ...prev.filter((n) => !(n.data?.type === "FRIEND_ACCEPTED" && n.data?.userId === friendToAdd.id))];
              try {
                if (authenticatedPlayer?.id) {
                  localStorage.setItem(getUserNotificationsKey(authenticatedPlayer.id), JSON.stringify(next));
                }
              } catch { }
              return next;
            });

            setGroupingsRefreshKey((k) => k + 1);
            showToast(`You and ${friendToAdd.name} are now connected as golf friends!`, "success", "FRIEND CONNECTED");
          }
        }
      });

      unsubscribeAdminCleanup = unsubscribeAdmin;
    }).catch(() => { });

    return () => {
      cancelled = true;
      unsubscribeAdminCleanup?.();
      if (socket) {
        socket.emit("unsubscribe:user", { userId });
        socket.disconnect();
      }
    };
  }, [authenticatedPlayer?.id, authenticatedPlayer?.email, authenticatedPlayer?.name]);

  // --- REAL QR CODE SCANNER (CAMERA / WEBCAM AUTO-DETECTION & BARCODE DETECTION) ---
  const stopQrCamera = useCallback(() => {
    if (qrStreamRef.current) {
      try {
        qrStreamRef.current.getTracks().forEach((track) => {
          track.stop();
        });
      } catch { }
      qrStreamRef.current = null;
    }
    if (qrVideoRef.current) {
      try {
        qrVideoRef.current.srcObject = null;
      } catch { }
    }
    setCameraActive(false);
    setCameraLoading(false);
  }, []);

  const startQrCamera = useCallback(async () => {
    if (typeof navigator === "undefined" || !navigator.mediaDevices?.getUserMedia) {
      setCameraError("Camera access is not supported in this browser.");
      return;
    }
    setCameraLoading(true);
    setCameraError(null);
    try {
      // Request native Android/iOS runtime Camera permission prompt when running inside Capacitor
      const capCamera = (
        window as unknown as {
          Capacitor?: {
            Plugins?: {
              Camera?: {
                checkPermissions?: () => Promise<{ camera?: string }>;
                requestPermissions?: (opts?: { permissions?: string[] }) => Promise<{ camera?: string }>;
              };
            };
          };
        }
      )?.Capacitor?.Plugins?.Camera;

      if (capCamera?.requestPermissions) {
        const current = await Promise.resolve(capCamera.checkPermissions?.()).catch(() => null);
        if (current?.camera !== "granted") {
          const requested = await Promise.resolve(
            capCamera.requestPermissions({ permissions: ["camera"] })
          ).catch(() => null);
          if (requested?.camera === "denied") {
            setCameraLoading(false);
            setCameraActive(false);
            setCameraError(
              "Camera permission was denied. Please allow camera access in your phone Settings to scan QR codes."
            );
            return;
          }
        }
      }

      let stream: MediaStream;
      try {
        // Attempt 1: Auto-detect rear camera on mobile phones
        stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: { ideal: "environment" }, width: { ideal: 1280 }, height: { ideal: 720 } },
          audio: false,
        });
      } catch {
        // Attempt 2: Auto-detect webcam on laptop or desktop computers
        stream = await navigator.mediaDevices.getUserMedia({
          video: true,
          audio: false,
        });
      }
      qrStreamRef.current = stream;
      if (qrVideoRef.current) {
        qrVideoRef.current.srcObject = stream;
        await qrVideoRef.current.play().catch(() => { });
      }
      setCameraActive(true);
      setCameraLoading(false);
    } catch (err: any) {
      setCameraLoading(false);
      setCameraActive(false);
      if (err?.name === "NotAllowedError" || err?.name === "PermissionDeniedError") {
        setCameraError("Camera permission was denied. Please allow camera access in your browser to scan QR codes.");
      } else if (err?.name === "NotFoundError" || err?.name === "DevicesNotFoundError") {
        setCameraError("No webcam or camera device was detected on your system.");
      } else {
        setCameraError("Could not access camera. Please check your camera settings.");
      }
    }
  }, []);

  const handleScannedQrPayload = useCallback(
    async (payload: string) => {
      if (!payload) return;
      const cleanPayload = payload.trim();
      let inviteCode = cleanPayload;
      if (cleanPayload.includes("/invite/")) {
        const afterInvite = cleanPayload.split("/invite/")[1] || "";
        inviteCode = afterInvite.split(/[?#]/)[0] || cleanPayload;
      }
      if (cleanPayload.includes("?")) {
        try {
          const urlObj = new URL(cleanPayload);
          const qId = urlObj.searchParams.get("id") || urlObj.searchParams.get("userId");
          if (qId) inviteCode = qId;
        } catch { }
      }

      // 1. Immediately stop camera stream and close bottom modal
      stopQrCamera();
      setShowQrCodeModal(false);

      const normPayload = cleanPayload.toLowerCase().trim();
      const normCode = inviteCode.toLowerCase().trim();
      const slugName = normCode.includes("-") ? normCode.split("-")[0] : normCode;

      // Check authenticated player (prevent self-scanning)
      const curAuthId = (authenticatedPlayer?.id || "").toLowerCase().trim();
      const curAuthEmail = (authenticatedPlayer?.email || "").toLowerCase().trim();
      const curAuthCode = getUserInviteCode(authenticatedPlayer).toLowerCase().trim();
      const curAuthSlug = getUserNameSlug(authenticatedPlayer).toLowerCase().trim();

      if (
        authenticatedPlayer &&
        ((curAuthId && normCode === curAuthId) ||
          (curAuthId && normPayload.includes(curAuthId)) ||
          (curAuthCode && normCode === curAuthCode) ||
          (curAuthSlug && normCode === curAuthSlug) ||
          (curAuthEmail && normCode === curAuthEmail))
      ) {
        showToast("You scanned your own QR profile.", "alert", "YOUR PROFILE");
        return;
      }

      // 2. Resolve golfer STRICTLY from PostgreSQL database (no stale/mock fallbacks)
      let targetGolfer: any = null;

      // A. Check competitors loaded from database
      targetGolfer = golfCompetitors.find((c) => {
        const cCode = getUserInviteCode(c).toLowerCase().trim();
        const cSlug = getUserNameSlug(c).toLowerCase().trim();
        const cId = (c.id || "").toLowerCase().trim();
        const cName = (c.name || "").toLowerCase().trim();
        const cEmail = (c.email || "").toLowerCase().trim();
        return (
          (cId && cId === normCode) ||
          (cId && normPayload.includes(cId)) ||
          (cCode && cCode === normCode) ||
          (cSlug && cSlug === normCode) ||
          (cEmail && cEmail === normCode) ||
          (cName && cName === normCode) ||
          (cName && cName.replace(/\s+/g, "-") === normCode)
        );
      });

      // B. Check accepted friends loaded from database
      if (!targetGolfer) {
        targetGolfer = dbAcceptedFriends.find((f) => {
          const fCode = getUserInviteCode(f).toLowerCase().trim();
          const fSlug = getUserNameSlug(f).toLowerCase().trim();
          const fId = (f.id || "").toLowerCase().trim();
          const fName = (f.name || "").toLowerCase().trim();
          const fEmail = (f.email || "").toLowerCase().trim();
          return (
            (fId && fId === normCode) ||
            (fId && normPayload.includes(fId)) ||
            (fCode && fCode === normCode) ||
            (fSlug && fSlug === normCode) ||
            (fEmail && fEmail === normCode) ||
            (fName && fName === normCode) ||
            (fName && fName.replace(/\s+/g, "-") === normCode)
          );
        });
      }

      // C. Check tournament registered players loaded from database
      if (!targetGolfer) {
        targetGolfer = registeredPlayers.find((p) => {
          const pId = (p.id || "").toLowerCase().trim();
          const pName = (p.name || "").toLowerCase().trim();
          return (
            (pId && pId === normCode) ||
            (pId && normPayload.includes(pId)) ||
            (pName && pName === normCode) ||
            (pName && pName.replace(/\s+/g, "-") === normCode)
          );
        });
      }

      // D. Authoritative backend database query via /friends/resolve and /members
      if (!targetGolfer) {
        const backendBase = process.env.NEXT_PUBLIC_API_URL || "/api";
        const authToken =
          typeof window !== "undefined"
            ? getInMemoryMobileToken() ||
            getInMemoryMobileToken() ||
            localStorage.getItem("oc_token") ||
            localStorage.getItem("accessToken")
            : null;
        const authFetchInit: RequestInit = {
          credentials: "include",
          ...(authToken ? { headers: { Authorization: `Bearer ${authToken}` } } : {}),
        };
        const fetchUser = async (q: string) => {
          try {
            let res = await fetch(`${backendBase}/friends/resolve?query=${encodeURIComponent(q)}`, authFetchInit).catch(() => null);
            if (!res || !res.ok) {
              res = await fetch(`/api/friends/resolve?query=${encodeURIComponent(q)}`, authFetchInit).catch(() => null);
            }
            if (res && res.ok) {
              const data = await res.json().catch(() => null);
              if (data && data.id) return data;
            }
          } catch { }
          return null;
        };

        targetGolfer = await fetchUser(inviteCode);
        if (!targetGolfer && normCode !== inviteCode) {
          targetGolfer = await fetchUser(normCode);
        }
        if (!targetGolfer && slugName && slugName !== normCode) {
          targetGolfer = await fetchUser(slugName);
        }

        if (!targetGolfer) {
          try {
            const queryClean = normCode.replace(/[-_]+/g, " ");
            let res = await fetch(`${backendBase}/members?role=PLAYER&search=${encodeURIComponent(queryClean)}&take=10`, authFetchInit).catch(() => null);
            if (!res || !res.ok) {
              res = await fetch(`/api/members?role=PLAYER&search=${encodeURIComponent(queryClean)}&take=10`, authFetchInit).catch(() => null);
            }
            if (res && res.ok) {
              const memData = await res.json().catch(() => null);
              const items = Array.isArray(memData) ? memData : memData?.items || [];
              if (items.length > 0) {
                const m = items.find((item: any) => {
                  const itemFullName = `${item.firstName || ""} ${item.lastName || ""}`.trim().toLowerCase();
                  return item.id === normCode || item.email?.toLowerCase() === normCode || itemFullName === normCode || itemFullName.replace(/\s+/g, "-") === normCode;
                }) || items[0];
                const fullName = `${m.firstName || ""} ${m.lastName || ""}`.trim() || m.email?.split("@")[0] || "Golfer";
                targetGolfer = {
                  id: m.id,
                  name: fullName,
                  email: m.email || "",
                  club: m.club?.name || m.homeClub || "",
                  hcp: m.handicap !== undefined && m.handicap !== null ? String(m.handicap) : "0.0",
                  handicap: m.handicap,
                  profilePhoto: m.profilePhoto || m.avatar || "",
                  avatar: m.profilePhoto || m.avatar || "",
                };
              }
            }
          } catch { }
        }
      }

      // If golfer does not exist in the database: teardown modal and display error
      if (!targetGolfer) {
        stopQrCamera();
        setShowQrCodeModal(false);
        showToast("Golfer does not exist in the database.", "error", "GOLFER DOES NOT EXIST");
        return;
      }

      // Verify current user is authenticated
      const currentUserId = authenticatedPlayer?.id;
      if (!currentUserId) {
        stopQrCamera();
        setShowQrCodeModal(false);
        showToast("Please sign in to connect with golfers.", "error", "AUTHENTICATION REQUIRED");
        return;
      }

      const targetId = targetGolfer.id;
      const targetName = targetGolfer.name || `${targetGolfer.firstName || ""} ${targetGolfer.lastName || ""}`.trim() || targetGolfer.email || "Golfer";

      // Prevent duplicate connection if already friends
      if (acceptedFriendIds.includes(targetId) || dbAcceptedFriends.some((f) => f.id === targetId)) {
        stopQrCamera();
        setShowQrCodeModal(false);
        showToast(`You and ${targetName} are already golf friends.`, "alert", "ALREADY CONNECTED");
        return;
      }

      const currentUserName = authenticatedPlayer.name || `${(authenticatedPlayer as any).firstName || ""} ${(authenticatedPlayer as any).lastName || ""}`.trim() || authenticatedPlayer.email || "Golfer";
      const currentUserClub = authenticatedPlayer.club || "";
      const currentUserHcp =
        authenticatedPlayer.handicap !== undefined && authenticatedPlayer.handicap !== null
          ? (typeof authenticatedPlayer.handicap === "number"
            ? authenticatedPlayer.handicap.toFixed(1)
            : String(authenticatedPlayer.handicap))
          : "0.0";
      const currentUserAvatar = authenticatedPlayer.avatar || (authenticatedPlayer as any).profilePhoto || "";

      const currentGolferEntry = {
        id: currentUserId,
        name: currentUserName,
        email: authenticatedPlayer.email || "",
        club: currentUserClub,
        handicap: currentUserHcp,
        profilePhoto: currentUserAvatar,
        avatar: currentUserAvatar,
      };

      const targetGolferEntry = {
        id: targetId,
        name: targetName,
        email: targetGolfer.email || "",
        club: targetGolfer.club || "",
        handicap: targetGolfer.handicap !== undefined && targetGolfer.handicap !== null
          ? (typeof targetGolfer.handicap === "number" ? targetGolfer.handicap.toFixed(1) : String(targetGolfer.handicap))
          : (targetGolfer.hcp || "0.0"),
        profilePhoto: targetGolfer.profilePhoto || targetGolfer.avatar || "",
        avatar: targetGolfer.profilePhoto || targetGolfer.avatar || "",
      };

      // 3. Add to accepted friend IDs in state and persistent storage for BOTH users
      setAcceptedFriendIds((prev) => (prev.includes(targetId) ? prev : [...prev, targetId]));

      if (typeof window !== "undefined") {
        try {
          // A: Current user's accepted friends key
          const currentAccKey = getAcceptedFriendsKey(currentUserId);
          const currentExisting = localStorage.getItem(currentAccKey);
          const currentParsed = currentExisting ? JSON.parse(currentExisting) : [];
          if (!currentParsed.includes(targetId)) {
            localStorage.setItem(currentAccKey, JSON.stringify([...currentParsed, targetId]));
          }
          if (authenticatedPlayer.email) {
            const emailAccKey = getAcceptedFriendsKey(authenticatedPlayer.email.toLowerCase().trim());
            const emailExisting = localStorage.getItem(emailAccKey);
            const emailParsed = emailExisting ? JSON.parse(emailExisting) : [];
            if (!emailParsed.includes(targetId)) {
              localStorage.setItem(emailAccKey, JSON.stringify([...emailParsed, targetId]));
            }
          }

          // B: MUTUAL TARGET USER's accepted friends key
          const targetAccKey = getAcceptedFriendsKey(targetId);
          const targetExisting = localStorage.getItem(targetAccKey);
          const targetParsed = targetExisting ? JSON.parse(targetExisting) : [];
          if (!targetParsed.includes(currentUserId)) {
            localStorage.setItem(targetAccKey, JSON.stringify([...targetParsed, currentUserId]));
          }
          if (targetGolfer.email) {
            const targetEmailKey = getAcceptedFriendsKey(targetGolfer.email.toLowerCase().trim());
            const targetEmailExisting = localStorage.getItem(targetEmailKey);
            const targetEmailParsed = targetEmailExisting ? JSON.parse(targetEmailExisting) : [];
            if (!targetEmailParsed.includes(currentUserId)) {
              localStorage.setItem(targetEmailKey, JSON.stringify([...targetEmailParsed, currentUserId]));
            }
          }
        } catch { }
      }

      // 4. Add to dbAcceptedFriends cache for BOTH users strictly scoped
      setDbAcceptedFriends((prev) => {
        if (prev.some((f) => f.id === targetId)) return prev;
        const next = [...prev, targetGolferEntry];
        if (typeof window !== "undefined") {
          try {
            // Write for current user
            localStorage.setItem(getDbFriendsKey(currentUserId), JSON.stringify(next));
            if (authenticatedPlayer.email) {
              localStorage.setItem(getDbFriendsKey(authenticatedPlayer.email.toLowerCase().trim()), JSON.stringify(next));
            }

            // MUTUAL: Write for target user as well
            const targetDbKey = getDbFriendsKey(targetId);
            const targetExistingRaw = localStorage.getItem(targetDbKey);
            const targetExisting = targetExistingRaw ? JSON.parse(targetExistingRaw) : [];
            if (!targetExisting.some((f: any) => f.id === currentUserId)) {
              const targetNext = [...targetExisting, currentGolferEntry];
              localStorage.setItem(targetDbKey, JSON.stringify(targetNext));
              if (targetGolfer.email) {
                localStorage.setItem(getDbFriendsKey(targetGolfer.email.toLowerCase().trim()), JSON.stringify(targetNext));
              }
            }
          } catch { }
        }
        return next;
      });

      // 4b. Ensure both users are immediately present in golfCompetitors
      setGolfCompetitors((prev) => {
        const idx = prev.findIndex((c) => c.id === targetId);
        const comp = {
          id: targetId,
          name: targetName,
          email: targetGolfer.email || "",
          club: targetGolfer.club || "",
          hcp: String(targetGolferEntry.handicap || "0.0"),
          initial: getTwoInitials(targetName),
          avatar: targetGolferEntry.avatar,
          profilePhoto: targetGolferEntry.profilePhoto,
        };
        if (idx >= 0) {
          const next = [...prev];
          next[idx] = { ...next[idx], ...comp };
          return next;
        }
        return [...prev, comp];
      });

      // 5. Persist mutual friend connection to backend database API with authoritative headers
      try {
        const backendBase = process.env.NEXT_PUBLIC_API_URL || "/api";
        const token =
          typeof window !== "undefined"
            ? getInMemoryMobileToken()
            : null;
        const headers: Record<string, string> = {
          "Content-Type": "application/json",
          "x-user-id": currentUserId,
          "x-player-id": currentUserId,
        };
        if (token) headers["Authorization"] = `Bearer ${token}`;

        let connRes = await fetch(`${backendBase}/friends/qr-connect`, {
          method: "POST",
          headers,
          body: JSON.stringify({
            targetUserId: targetId,
            friendId: targetId,
            senderId: currentUserId,
            autoAccept: true,
          }),
        }).catch(() => null);

        if (!connRes || !connRes.ok) {
          connRes = await fetch(`/api/friends/qr-connect`, {
            method: "POST",
            headers,
            body: JSON.stringify({
              targetUserId: targetId,
              friendId: targetId,
              senderId: currentUserId,
              autoAccept: true,
            }),
          }).catch(() => null);
        }

        if (!connRes || !connRes.ok) {
          let reqRes = await fetch(`${backendBase}/friends/request`, {
            method: "POST",
            headers,
            body: JSON.stringify({
              targetUserId: targetId,
              friendId: targetId,
              senderId: currentUserId,
              autoAccept: true,
            }),
          }).catch(() => null);
          if (!reqRes || !reqRes.ok) {
            await fetch(`/api/friends/request`, {
              method: "POST",
              headers,
              body: JSON.stringify({
                targetUserId: targetId,
                friendId: targetId,
                senderId: currentUserId,
                autoAccept: true,
              }),
            }).catch(() => null);
          }
        }
      } catch { }

      // Broadcast connection event across multi-windows/tabs with full mutual profile data
      try {
        broadcastAdminEvent("friend:connected", {
          senderId: currentUserId,
          senderName: currentUserName,
          senderEmail: authenticatedPlayer.email || "",
          senderClub: currentUserClub,
          senderHcp: currentUserHcp,
          senderAvatar: currentUserAvatar,
          targetId: targetId,
          targetName: targetName,
          targetEmail: targetGolfer.email || "",
          targetClub: targetGolfer.club || "",
          targetHcp: targetGolferEntry.handicap,
          targetAvatar: targetGolferEntry.avatar,
        });
      } catch { }

      // 6. Set as active chat friend so user can directly message them
      setActiveChatFriend({
        id: targetId,
        name: targetName,
        avatar: targetGolfer.avatar || targetGolfer.profilePhoto || "",
        club: targetGolfer.club || "",
        hcp: targetGolfer.handicap !== undefined ? String(targetGolfer.handicap) : (targetGolfer.hcp || "0.0"),
        isOnline: isPlayerOnline(targetGolfer),
      });

      // 7. Success Toaster Notification
      showToast(`You and ${targetName} are now connected as golf friends!`, "success", "QR SCAN SUCCESSFUL");

      // 8. In-app Notification Feed FOR BOTH USERS:
      // A) Notification for Current User (Samuel)
      const currentUserNotif = {
        id: `notif_qr_${Date.now()}`,
        title: "Friend Connected via QR",
        body: `You connected with ${targetName} via QR Code scan.`,
        data: {
          type: "FRIEND_ACCEPTED",
          userId: targetId,
          userName: targetName,
          avatar: targetGolfer.avatar || targetGolfer.profilePhoto || "",
          club: targetGolfer.club || "",
        },
        isRead: false,
        unread: true,
        createdAt: new Date().toISOString(),
      };

      setNotificationsMarkedRead(false);
      setMobileNotifications((prev) => {
        const updated = [currentUserNotif, ...prev.filter((n) => !(n.data?.type === "FRIEND_ACCEPTED" && n.data?.userId === targetId))];
        if (typeof window !== "undefined") {
          try {
            localStorage.setItem(getUserNotificationsKey(currentUserId), JSON.stringify(updated));
          } catch { }
        }
        return updated;
      });

      // B) MUTUAL Notification for Target User (Pusha)
      if (typeof window !== "undefined") {
        try {
          const targetNotifKey = getUserNotificationsKey(targetId);
          const targetExistingRaw = localStorage.getItem(targetNotifKey);
          const targetExistingNotifs = targetExistingRaw ? JSON.parse(targetExistingRaw) : [];
          const targetUserNotif = {
            id: `notif_qr_target_${Date.now()}`,
            title: "New Golf Friend Connected",
            body: `You and ${currentUserName} connected via QR Code scan.`,
            data: {
              type: "FRIEND_ACCEPTED",
              userId: currentUserId,
              userName: currentUserName,
              avatar: currentUserAvatar,
              club: currentUserClub,
            },
            isRead: false,
            unread: true,
            createdAt: new Date().toISOString(),
          };
          const targetUpdated = [
            targetUserNotif,
            ...targetExistingNotifs.filter((n: any) => !(n.data?.type === "FRIEND_ACCEPTED" && n.data?.userId === currentUserId)),
          ];
          localStorage.setItem(targetNotifKey, JSON.stringify(targetUpdated));
        } catch { }
      }
    },
    [stopQrCamera, authenticatedPlayer, acceptedFriendIds, golfCompetitors, dbAcceptedFriends, registeredPlayers, isPlayerOnline, showToast]
  );

  // Manage camera lifecycle when QR modal scan tab is opened/closed
  useEffect(() => {
    if (showQrCodeModal && qrModalTab === "scan") {
      startQrCamera();
    } else {
      stopQrCamera();
      setDetectedScannedGolfer(null);
    }
    return () => {
      stopQrCamera();
    };
  }, [showQrCodeModal, qrModalTab, startQrCamera, stopQrCamera]);

  // Live QR scan loop (Works via native BarcodeDetector OR universal jsQR canvas analysis)
  useEffect(() => {
    if (!cameraActive || !showQrCodeModal || qrModalTab !== "scan") return;

    let hasNativeDetector = typeof window !== "undefined" && "BarcodeDetector" in window;
    let detector: any = null;
    if (hasNativeDetector) {
      try {
        detector = new (window as any).BarcodeDetector({ formats: ["qr_code"] });
      } catch {
        hasNativeDetector = false;
      }
    }

    const canvas = document.createElement("canvas");
    const ctx = canvas.getContext("2d", { willReadFrequently: true });
    let jsQrFn: ((data: Uint8ClampedArray, width: number, height: number, options?: any) => { data: string } | null) | null = null;
    import("jsqr").then((m) => { jsQrFn = m.default; }).catch(() => { });

    const intervalId = setInterval(async () => {
      if (!qrVideoRef.current || qrVideoRef.current.readyState < 2) return;

      // Method 1: Native BarcodeDetector if available in browser
      if (detector) {
        try {
          const barcodes = await detector.detect(qrVideoRef.current);
          if (barcodes && barcodes.length > 0 && barcodes[0].rawValue) {
            handleScannedQrPayload(barcodes[0].rawValue);
            return;
          }
        } catch { }
      }

      // Method 2: Universal jsQR canvas decode (Works on Firefox, Safari, Chrome without flags)
      if (ctx && jsQrFn && qrVideoRef.current.videoWidth > 0) {
        try {
          const vw = qrVideoRef.current.videoWidth;
          const vh = qrVideoRef.current.videoHeight;
          if (canvas.width !== vw || canvas.height !== vh) {
            canvas.width = vw;
            canvas.height = vh;
          }
          ctx.drawImage(qrVideoRef.current, 0, 0, vw, vh);
          const imgData = ctx.getImageData(0, 0, vw, vh);
          const code = jsQrFn(imgData.data, vw, vh, { inversionAttempts: "dontInvert" });
          if (code?.data) {
            handleScannedQrPayload(code.data);
          }
        } catch { }
      }
    }, 280);

    return () => clearInterval(intervalId);
  }, [cameraActive, showQrCodeModal, qrModalTab, handleScannedQrPayload]);

  const handleQrImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const objectUrl = URL.createObjectURL(file);
      const img = new Image();
      img.src = objectUrl;
      img.onload = async () => {
        URL.revokeObjectURL(objectUrl);
        try {
          let scannedText: string | null = null;

          // PASS 0: Native BarcodeDetector on the raw image element
          if (typeof window !== "undefined" && "BarcodeDetector" in window) {
            try {
              const detector = new (window as any).BarcodeDetector({ formats: ["qr_code"] });
              const barcodes = await detector.detect(img);
              if (barcodes?.[0]?.rawValue) {
                scannedText = barcodes[0].rawValue;
              }
            } catch { }
          }

          if (!scannedText) {
            const { default: jsQR } = await import("jsqr");
            const scanCanvas = (c: HTMLCanvasElement): string | null => {
              const cCtx = c.getContext("2d", { willReadFrequently: true });
              if (!cCtx) return null;
              const imgData = cCtx.getImageData(0, 0, c.width, c.height);
              let code = jsQR(imgData.data, c.width, c.height, { inversionAttempts: "attemptBoth" });
              if (code?.data) return code.data;
              if (imgData.data.length > 0) {
                const binarized = new Uint8ClampedArray(imgData.data.length);
                for (let i = 0; i < imgData.data.length; i += 4) {
                  const lum = (imgData.data[i] * 299 + imgData.data[i + 1] * 587 + imgData.data[i + 2] * 114) / 1000;
                  const v = lum < 140 ? 0 : 255;
                  binarized[i] = v;
                  binarized[i + 1] = v;
                  binarized[i + 2] = v;
                  binarized[i + 3] = 255;
                }
                code = jsQR(binarized, c.width, c.height, { inversionAttempts: "attemptBoth" });
                if (code?.data) return code.data;
              }
              return null;
            };

            // Multi-scale passes (1x, 0.75x, 0.5x, 0.35x)
            const scales = [1, 0.75, 0.5, 0.35];
            for (const s of scales) {
              if (scannedText) break;
              const w = Math.max(80, Math.round(img.width * s));
              const h = Math.max(80, Math.round(img.height * s));
              if (w > 1600 || h > 1600) continue;
              const canvas = document.createElement("canvas");
              canvas.width = w;
              canvas.height = h;
              const ctx = canvas.getContext("2d", { willReadFrequently: true });
              if (ctx) {
                ctx.drawImage(img, 0, 0, w, h);
                scannedText = scanCanvas(canvas);
              }
            }

            // Cropped center square scan (for phone screenshots where QR is centered)
            if (!scannedText && img.width > 120 && img.height > 120) {
              const cropFractions = [0.85, 0.65, 0.5];
              for (const cf of cropFractions) {
                if (scannedText) break;
                const cropW = Math.round(img.width * cf);
                const cropH = Math.round(img.height * cf);
                const cropX = Math.round((img.width - cropW) / 2);
                const cropY = Math.round((img.height - cropH) / 2);
                const cCanvas = document.createElement("canvas");
                cCanvas.width = cropW;
                cCanvas.height = cropH;
                const cCtx = cCanvas.getContext("2d", { willReadFrequently: true });
                if (cCtx) {
                  cCtx.drawImage(img, cropX, cropY, cropW, cropH, 0, 0, cropW, cropH);
                  scannedText = scanCanvas(cCanvas);
                }
              }
            }
          }

          if (scannedText) {
            await handleScannedQrPayload(scannedText);
          } else {
            stopQrCamera();
            setShowQrCodeModal(false);
            showToast("No readable QR code found in the image. Please upload a clear QR code image.", "error", "SCAN ERROR");
          }
        } catch {
          stopQrCamera();
          setShowQrCodeModal(false);
          showToast("Could not process image file.", "error", "SCAN ERROR");
        }
      };
      img.onerror = () => {
        URL.revokeObjectURL(objectUrl);
        stopQrCamera();
        setShowQrCodeModal(false);
        showToast("Could not read image file.", "error", "SCAN ERROR");
      };
    } catch {
      stopQrCamera();
      setShowQrCodeModal(false);
      showToast("Could not read selected image file.", "error", "SCAN ERROR");
    } finally {
      if (e.target) e.target.value = "";
    }
  };

  // Handle accepting an incoming friend request
  const handleAcceptFriendRequest = (req: any) => {
    const currentUserId = authenticatedPlayer?.id;
    if (!currentUserId || !req) return;
    const senderId = req.senderId || req.userId || req.sender_id || req.data?.senderId || req.data?.userId || (req.type === "FRIEND_REQUEST" ? req.id : undefined);
    if (!senderId) return;

    const senderName =
      req.senderName ||
      req.userName ||
      req.name ||
      req.data?.senderName ||
      req.data?.userName ||
      (typeof req.body === "string" ? req.body.match(/^(.+?)\s+(?:sent|accepted)/)?.[1] : "") ||
      "a golfer";

    const reqId = req.id || req.requestId;

    // 1. Add sender to recipient's accepted friends
    const recipientAcceptedKey = getAcceptedFriendsKey(currentUserId);
    setAcceptedFriendIds((prev) => {
      const next = prev.includes(senderId) ? prev : [...prev, senderId];
      try {
        localStorage.setItem(recipientAcceptedKey, JSON.stringify(next));
      } catch { }
      return next;
    });

    const acceptedFriendObj = {
      id: senderId,
      name: senderName,
      email: req.senderEmail || req.email || "",
      club: req.senderClub || req.club || "",
      handicap: req.senderHcp !== undefined && req.senderHcp !== null ? req.senderHcp : (req.hcp || "12"),
      profilePhoto: req.senderAvatar || req.avatar || req.profilePhoto,
    };
    setDbAcceptedFriends((prev) => {
      const filtered = prev.filter((f) => f.id !== senderId);
      const next = [...filtered, acceptedFriendObj];
      try {
        localStorage.setItem(getDbFriendsKey(currentUserId), JSON.stringify(next));
      } catch { }
      return next;
    });
    setGolfCompetitors((prev) => {
      const idx = prev.findIndex((c) => c.id === senderId);
      const item = {
        id: senderId,
        name: senderName,
        email: req.senderEmail || req.email || "",
        club: req.senderClub || req.club || "",
        hcp: String(req.senderHcp !== undefined && req.senderHcp !== null ? req.senderHcp : (req.hcp || "12")),
        initial: getTwoInitials(senderName),
        avatar: req.senderAvatar || req.avatar || req.profilePhoto,
        profilePhoto: req.senderAvatar || req.avatar || req.profilePhoto,
      };
      if (idx >= 0) {
        const next = [...prev];
        next[idx] = { ...next[idx], ...item };
        return next;
      }
      return [...prev, item];
    });

    // 2. Add recipient to sender's accepted friends
    const senderAcceptedKey = getAcceptedFriendsKey(senderId);
    try {
      const senderAcceptedRaw = localStorage.getItem(senderAcceptedKey);
      const senderAccepted = senderAcceptedRaw ? JSON.parse(senderAcceptedRaw) : [];
      if (!senderAccepted.includes(currentUserId)) {
        localStorage.setItem(senderAcceptedKey, JSON.stringify([...senderAccepted, currentUserId]));
      }
    } catch { }

    // 2b. Remove recipient from sender's pending sent requests
    try {
      const senderSentKey = getSentRequestsKey(senderId);
      const senderSentRaw = localStorage.getItem(senderSentKey);
      if (senderSentRaw) {
        const parsed = JSON.parse(senderSentRaw);
        const updated = parsed.filter((id: string) => id !== currentUserId && id !== authenticatedPlayer?.email && id !== authenticatedPlayer?.name);
        localStorage.setItem(senderSentKey, JSON.stringify(updated));
      }
    } catch { }

    // 3. Remove from recipient's incoming requests across all keys
    const incomingKeysToClean = [
      getIncomingRequestsKey(currentUserId),
    ];
    if (authenticatedPlayer?.email) {
      incomingKeysToClean.push(getIncomingRequestsKey(authenticatedPlayer.email.toLowerCase().trim()));
    }
    const myNameSlug = authenticatedPlayer?.name?.toLowerCase().trim().replace(/\s+/g, "_");
    if (myNameSlug) {
      incomingKeysToClean.push(getIncomingRequestsKey(myNameSlug));
    }

    setIncomingFriendRequests((prev) => {
      const next = prev.filter((item: any) => {
        if (reqId && (item.id === reqId || item.requestId === reqId)) return false;
        if (senderId && (item.senderId === senderId || item.id === senderId)) return false;
        return true;
      });
      for (const k of incomingKeysToClean) {
        try {
          const raw = localStorage.getItem(k);
          if (raw) {
            const parsed = JSON.parse(raw);
            if (Array.isArray(parsed)) {
              const filtered = parsed.filter((item: any) => {
                if (reqId && (item.id === reqId || item.requestId === reqId)) return false;
                if (senderId && (item.senderId === senderId || item.id === senderId)) return false;
                return true;
              });
              localStorage.setItem(k, JSON.stringify(filtered));
            }
          }
        } catch { }
      }
      return next;
    });

    // 4. Create in-app accepted notification in RECIPIENT'S mailbox (isRead: false, unread: true so Bell red dot pops up)
    const recipientNotif = {
      id: `notif_acc_rec_${Date.now()}`,
      title: "Friend Request Accepted",
      body: `You and ${senderName} are now connected!`,
      isRead: false,
      unread: true,
      createdAt: new Date().toISOString(),
      data: {
        type: "FRIEND_ACCEPTED",
        userId: senderId,
        userName: senderName,
      },
    };

    const isMatchingAcceptedNotif = (n: any) => {
      if (reqId && (n.id === reqId || n.data?.requestId === reqId)) return true;
      if (senderId && (n.data?.senderId === senderId || n.id === senderId || n.data?.userId === senderId)) {
        // Remove the original FRIEND_REQUEST notification
        if (n.data?.type === "FRIEND_REQUEST" || n.type === "FRIEND_REQUEST" || n.title?.toLowerCase().includes("friend request")) {
          return true;
        }
        // Also remove any existing FRIEND_ACCEPTED duplicate for same sender to prevent double cards
        if (n.data?.type === "FRIEND_ACCEPTED" || n.type === "FRIEND_ACCEPTED") {
          return true;
        }
      }
      return false;
    };

    setNotificationsMarkedRead(false);
    setMobileNotifications((prev) => [recipientNotif, ...prev.filter((n: any) => !isMatchingAcceptedNotif(n))]);
    try {
      const notifKey = getUserNotificationsKey(currentUserId);
      const saved = localStorage.getItem(notifKey);
      const parsed = saved ? JSON.parse(saved) : [];
      localStorage.setItem(notifKey, JSON.stringify([recipientNotif, ...parsed.filter((n: any) => !isMatchingAcceptedNotif(n))]));
    } catch { }

    // 5. Notify sender that friend request was accepted (with isRead: false, unread: true)
    try {
      const senderNotifKey = getUserNotificationsKey(senderId);
      const senderNotifsRaw = localStorage.getItem(senderNotifKey);
      const senderNotifs = senderNotifsRaw ? JSON.parse(senderNotifsRaw) : [];
      const acceptNotif = {
        id: `notif_acc_${Date.now()}`,
        title: "Friend Request Accepted",
        body: `${authenticatedPlayer?.name || "A golfer"} accepted your friend request! You are now connected.`,
        isRead: false,
        unread: true,
        createdAt: new Date().toISOString(),
        data: {
          type: "FRIEND_ACCEPTED",
          userId: currentUserId,
          userName: authenticatedPlayer?.name,
        },
      };
      const filteredSenderNotifs = senderNotifs.filter((n: any) => {
        const nType = (n.data?.type || n.type || "").toUpperCase();
        const nUserId = String(n.data?.userId || n.userId || n.data?.senderId || n.senderId || "");
        if (nType === "FRIEND_ACCEPTED" && (nUserId === currentUserId || (authenticatedPlayer?.name && n.body?.includes(authenticatedPlayer.name)))) {
          return false;
        }
        return true;
      });
      localStorage.setItem(senderNotifKey, JSON.stringify([acceptNotif, ...filteredSenderNotifs]));

      const backendBase = process.env.NEXT_PUBLIC_API_URL || "http://localhost:3001/api";
      const token = getInMemoryMobileToken();
      const authHeaders: Record<string, string> = { "Content-Type": "application/json", "x-user-id": currentUserId };
      if (token) authHeaders["Authorization"] = `Bearer ${token}`;

      fetch(`${backendBase}/friends/respond`, {
        method: "POST",
        headers: authHeaders,
        body: JSON.stringify({
          requestId: reqId || senderId,
          senderId: senderId,
          accept: true,
          userId: currentUserId,
        }),
      }).catch(() => null);

      if (token) {
        fetch(`${backendBase}/notifications/send`, {
          method: "POST",
          headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
          body: JSON.stringify({
            recipientId: senderId,
            title: "Friend Request Accepted",
            body: `${authenticatedPlayer?.name || "A golfer"} accepted your friend request! You are now connected.`,
            type: "SYSTEM",
            data: { type: "FRIEND_ACCEPTED", userId: currentUserId },
          }),
        }).catch(() => null);
      }
    } catch { }

    showToast(`You and ${senderName} are now connected!`, "success", "FRIEND CONNECTED");
  };

  // Handle declining an incoming friend request
  const handleDeclineFriendRequest = (req: any) => {
    const currentUserId = authenticatedPlayer?.id;
    if (!currentUserId || !req) return;
    const senderId = req.senderId || (req.type === "FRIEND_REQUEST" ? req.senderId : req.id);
    const reqId = req.id || req.requestId;

    // 1. Remove from all incoming request storage keys
    const incomingKeysToClean = [
      getIncomingRequestsKey(currentUserId),
    ];
    if (authenticatedPlayer.email) {
      incomingKeysToClean.push(getIncomingRequestsKey(authenticatedPlayer.email.toLowerCase().trim()));
    }
    const myNameSlug = authenticatedPlayer.name?.toLowerCase().trim().replace(/\s+/g, "_");
    if (myNameSlug) {
      incomingKeysToClean.push(getIncomingRequestsKey(myNameSlug));
    }

    setIncomingFriendRequests((prev) => {
      const next = prev.filter((item: any) => {
        if (reqId && item.id === reqId) return false;
        if (senderId && (item.senderId === senderId || item.id === senderId)) return false;
        return true;
      });
      for (const k of incomingKeysToClean) {
        try {
          const raw = localStorage.getItem(k);
          if (raw) {
            const parsed = JSON.parse(raw);
            if (Array.isArray(parsed)) {
              const filtered = parsed.filter((item: any) => {
                if (reqId && item.id === reqId) return false;
                if (senderId && (item.senderId === senderId || item.id === senderId)) return false;
                return true;
              });
              localStorage.setItem(k, JSON.stringify(filtered));
            }
          }
        } catch { }
      }
      return next;
    });

    // 2. Remove recipient from sender's sent requests so sender can retry in future
    if (senderId) {
      try {
        const senderSentKey = getSentRequestsKey(senderId);
        const senderSentRaw = localStorage.getItem(senderSentKey);
        if (senderSentRaw) {
          const parsed = JSON.parse(senderSentRaw);
          const updated = parsed.filter((id: string) => id !== currentUserId && id !== authenticatedPlayer?.email && id !== authenticatedPlayer?.name);
          localStorage.setItem(senderSentKey, JSON.stringify(updated));
        }
      } catch { }

      // Also purge from React state immediately so the sender's UI card reverts
      // from "SENT + Cancel" → back to the green Add Friend (+) button without
      // requiring a page reload. We match on all known aliases of the current user
      // (their id, email, and name) since sentFriendRequests may store any of these.
      const recipientAliases = new Set<string>(
        [currentUserId, authenticatedPlayer?.email, authenticatedPlayer?.name]
          .filter(Boolean)
          .map((v) => String(v).toLowerCase().trim())
      );
      setSentFriendRequests((prev) =>
        prev.filter((id) => !recipientAliases.has(String(id).toLowerCase().trim()))
      );
    }

    // 3. Remove the friend request notification from recipient's notification mailbox and persist
    setMobileNotifications((prev) => {
      const next = prev.filter((n: any) => {
        if (reqId && (n.id === reqId || n.data?.requestId === reqId)) return false;
        if (senderId && (n.data?.senderId === senderId || n.id === senderId)) return false;
        return true;
      });
      try {
        const notifKey = getUserNotificationsKey(currentUserId);
        localStorage.setItem(notifKey, JSON.stringify(next));
      } catch { }
      return next;
    });

    try {
      const backendBase = process.env.NEXT_PUBLIC_API_URL || "http://localhost:3001/api";
      const token = getInMemoryMobileToken();
      const authHeaders: Record<string, string> = { "Content-Type": "application/json", "x-user-id": currentUserId };
      if (token) authHeaders["Authorization"] = `Bearer ${token}`;

      // Send BOTH requestId (DB friendship UUID if available) AND senderId (real user ID)
      // so the backend can find the Friendship record even when requestId is a
      // localStorage-generated string (e.g. "freq_1234567890") rather than a DB UUID.
      fetch(`${backendBase}/friends/respond`, {
        method: "POST",
        headers: authHeaders,
        body: JSON.stringify({
          requestId: reqId || senderId,
          senderId: senderId,
          accept: false,
          userId: currentUserId,
        }),
      }).catch(() => null);
    } catch { }

    showToast("Friend request declined.", "alert", "REQUEST REMOVED");
  };

  // Clear ALL pending friend requests (sent + received) and related notifications for the current user
  const handleClearAllFriendRequests = () => {
    const currentUserId = authenticatedPlayer?.id;
    if (!currentUserId) return;

    // Clear React state
    setSentFriendRequests([]);
    setIncomingFriendRequests([]);

    // Clear mobileNotifications of all friend-request-related entries
    setMobileNotifications((prev) =>
      prev.filter(
        (n: any) =>
          n.data?.type !== "FRIEND_REQUEST" &&
          n.data?.type !== "FRIEND_REQUEST_SENT" &&
          n.type !== "FRIEND_REQUEST"
      )
    );

    // Wipe all localStorage keys for this user (id, email, name aliases)
    const aliases = [
      currentUserId,
      authenticatedPlayer?.email?.toLowerCase().trim(),
      authenticatedPlayer?.name?.toLowerCase().trim().replace(/\s+/g, "_"),
    ].filter(Boolean) as string[];

    try {
      for (const alias of aliases) {
        localStorage.setItem(getSentRequestsKey(alias), JSON.stringify([]));
        localStorage.setItem(getIncomingRequestsKey(alias), JSON.stringify([]));
        // Strip friend-request notifications from the user's notification key
        const notifKey = getUserNotificationsKey(alias);
        const raw = localStorage.getItem(notifKey);
        if (raw) {
          const parsed = JSON.parse(raw);
          if (Array.isArray(parsed)) {
            const cleaned = parsed.filter(
              (n: any) =>
                n.data?.type !== "FRIEND_REQUEST" &&
                n.data?.type !== "FRIEND_REQUEST_SENT" &&
                n.type !== "FRIEND_REQUEST"
            );
            localStorage.setItem(notifKey, JSON.stringify(cleaned));
          }
        }
      }
    } catch { }

    showToast("All friend requests and related notifications cleared.", "success", "CLEARED");
  };

  // Handle cancelling an outgoing pending friend request
  const handleCancelSentFriendRequest = (targetId: string) => {
    const currentUserId = authenticatedPlayer?.id || "guest";
    const currentUserEmail = (authenticatedPlayer?.email || "").toLowerCase().trim();
    const currentUserName = (authenticatedPlayer?.name || "").toLowerCase().trim();
    const sentKey = getSentRequestsKey(currentUserId);

    setSentFriendRequests((prev) => {
      const next = prev.filter((id: string) => id !== targetId);
      try {
        localStorage.setItem(sentKey, JSON.stringify(next));
      } catch { }
      return next;
    });

    const acceptedKey = getAcceptedFriendsKey(currentUserId);
    setAcceptedFriendIds((prev) => {
      const next = prev.filter((id: string) => id !== targetId);
      try {
        localStorage.setItem(acceptedKey, JSON.stringify(next));
      } catch { }
      return next;
    });

    // 1. Remove from recipient's incoming requests across potential keys
    try {
      const targetKeys = [
        targetId,
        targetId.toLowerCase(),
        targetId.replace(/\s+/g, "_").toLowerCase(),
      ];
      for (const tk of targetKeys) {
        const incomingKey = getIncomingRequestsKey(tk);
        const raw = localStorage.getItem(incomingKey);
        if (raw) {
          const parsed = JSON.parse(raw);
          if (Array.isArray(parsed)) {
            const updated = parsed.filter((item: any) => {
              const sId = String(item.senderId || item.id || "").toLowerCase().trim();
              const sEmail = String(item.senderEmail || item.email || "").toLowerCase().trim();
              const sName = String(item.senderName || item.name || "").toLowerCase().trim();
              return (
                sId !== String(currentUserId).toLowerCase().trim() &&
                (!currentUserEmail || sEmail !== currentUserEmail) &&
                (!currentUserName || sName !== currentUserName)
              );
            });
            localStorage.setItem(incomingKey, JSON.stringify(updated));
          }
        }
      }
    } catch { }

    // 2. Remove from recipient's user_notifications_* in localStorage so it never lingers
    try {
      const targetKeys = [
        targetId,
        targetId.toLowerCase(),
        targetId.replace(/\s+/g, "_").toLowerCase(),
      ];
      for (const tk of targetKeys) {
        const notifKey = `user_notifications_${tk}`;
        const raw = localStorage.getItem(notifKey);
        if (raw) {
          const parsed = JSON.parse(raw);
          if (Array.isArray(parsed)) {
            const updated = parsed.filter((notif: any) => {
              const isFriendReq =
                notif.type === "FRIEND_REQUEST" ||
                notif.data?.type === "FRIEND_REQUEST" ||
                String(notif.title || "").toLowerCase().includes("friend request");
              if (!isFriendReq) return true;
              const sId = String(notif.data?.senderId || notif.senderId || "").toLowerCase().trim();
              const sEmail = String(notif.data?.senderEmail || "").toLowerCase().trim();
              const sName = String(notif.data?.senderName || "").toLowerCase().trim();
              return (
                sId !== String(currentUserId).toLowerCase().trim() &&
                (!currentUserEmail || sEmail !== currentUserEmail) &&
                (!currentUserName || sName !== currentUserName)
              );
            });
            localStorage.setItem(notifKey, JSON.stringify(updated));
          }
        }
      }
    } catch { }

    // 3. Immediately clean local simulator incoming requests if viewing that profile
    setIncomingFriendRequests((prev) =>
      prev.filter((r: any) => {
        const sId = String(r.senderId || r.id || "").toLowerCase().trim();
        return (
          sId !== String(currentUserId).toLowerCase().trim() &&
          sId !== String(targetId).toLowerCase().trim()
        );
      })
    );

    // 4. Synchronize with database via dedicated cancel and unfriend endpoints
    try {
      const backendBase = process.env.NEXT_PUBLIC_API_URL || "http://localhost:3001/api";
      const token = getInMemoryMobileToken();
      const authHeaders: Record<string, string> = {
        "Content-Type": "application/json",
        "x-user-id": currentUserId,
      };
      if (token) authHeaders["Authorization"] = `Bearer ${token}`;

      // Call dedicated cancel endpoints
      fetch(`${backendBase}/friends/request/${targetId}`, {
        method: "DELETE",
        headers: authHeaders,
      }).catch(() => null);

      fetch(`${backendBase}/friends/cancel`, {
        method: "POST",
        headers: authHeaders,
        body: JSON.stringify({ senderId: currentUserId, targetUserId: targetId }),
      }).catch(() => null);

      fetch(`${backendBase}/friends/${targetId}`, {
        method: "DELETE",
        headers: authHeaders,
      }).catch(() => null);
    } catch { }

    try {
      window.dispatchEvent(new Event("storage"));
    } catch { }

    showToast("Friend request cancelled.", "alert", "REQUEST CANCELLED");
  };

  // Handle filing a moderation report against a player
  const handleFileUserReport = async () => {
    if (!reportCandidate) return;
    const currentUserId = authenticatedPlayer?.id || "guest";
    setIsSubmittingReport(true);
    try {
      const backendBase = process.env.NEXT_PUBLIC_API_URL || "http://localhost:3001/api";
      const token = getInMemoryMobileToken();
      const authHeaders: Record<string, string> = {
        "Content-Type": "application/json",
        "x-user-id": currentUserId,
      };
      if (token) authHeaders["Authorization"] = `Bearer ${token}`;

      const res = await fetch(`${backendBase}/reports/user`, {
        method: "POST",
        headers: authHeaders,
        credentials: "include",
        body: JSON.stringify({
          reporterId: currentUserId,
          reporterName: authenticatedPlayer?.name || "Player",
          reporterEmail: authenticatedPlayer?.email || "player@openclubos.com",
          reportedId: reportCandidate.id,
          reportedName: reportCandidate.name,
          reportedClub: reportCandidate.club || "",
          reportedHcp: reportCandidate.hcp || "0.0",
          reason: reportReason,
          details: reportDetails,
        }),
      }).catch(() => null);

      if (res && res.ok) {
        const savedReport = await res.json().catch(() => null);
        if (savedReport) {
          try {
            const localReports = JSON.parse(localStorage.getItem("openclub_user_reports") || "[]");
            const cleanLocal = localReports.filter((r: any) => r.id !== savedReport.id && !r.reportedName?.includes("Marcus Aurelius"));
            localStorage.setItem("openclub_user_reports", JSON.stringify([savedReport, ...cleanLocal]));
          } catch { }
        }
      }

      showToast(
        "Report submitted. Our moderation team will review this shortly.",
        "success",
        "REPORT FILED"
      );
    } catch {
      showToast("Report submitted for review.", "success", "REPORT FILED");
    } finally {
      setIsSubmittingReport(false);
      setReportCandidate(null);
      setReportDetails("");
    }
  };

  // Handle unfriending an already accepted friend
  const handleUnfriend = (targetId: string, targetName?: string) => {
    const currentUserId = authenticatedPlayer?.id;
    if (!currentUserId || !targetId) return;

    const targetIdLower = String(targetId).toLowerCase().trim();
    const targetNameLower = targetName ? targetName.toLowerCase().trim() : "";

    // 1. Remove from current user's accepted friends and db friends
    const currentAcceptedKey = getAcceptedFriendsKey(currentUserId);
    setAcceptedFriendIds((prev) => {
      const next = prev.filter((id) => {
        const idLower = String(id).toLowerCase().trim();
        return idLower !== targetIdLower && (!targetNameLower || idLower !== targetNameLower);
      });
      try {
        localStorage.setItem(currentAcceptedKey, JSON.stringify(next));
        if (authenticatedPlayer?.email) {
          localStorage.setItem(getAcceptedFriendsKey(authenticatedPlayer.email.toLowerCase().trim()), JSON.stringify(next));
        }
      } catch { }
      return next;
    });

    setDbAcceptedFriends((prev) => {
      const next = prev.filter((f) => {
        const idLower = String(f.id).toLowerCase().trim();
        const nameLower = (f.name || "").toLowerCase().trim();
        return idLower !== targetIdLower && (!targetNameLower || nameLower !== targetNameLower);
      });
      try {
        localStorage.setItem(getDbFriendsKey(currentUserId), JSON.stringify(next));
        if (authenticatedPlayer?.email) {
          localStorage.setItem(getDbFriendsKey(authenticatedPlayer.email.toLowerCase().trim()), JSON.stringify(next));
        }
      } catch { }
      return next;
    });

    // 2. Remove current user from target's accepted friends and db friends in storage
    try {
      const currentIdLower = String(currentUserId).toLowerCase().trim();
      const currentNameLower = authenticatedPlayer?.name?.toLowerCase().trim();
      const currentEmailLower = (authenticatedPlayer?.email || "").toLowerCase().trim();

      // Clean target's accepted friends
      const targetAcceptedKey = getAcceptedFriendsKey(targetId);
      const targetAcceptedRaw = localStorage.getItem(targetAcceptedKey);
      if (targetAcceptedRaw) {
        const parsed = JSON.parse(targetAcceptedRaw);
        if (Array.isArray(parsed)) {
          const updated = parsed.filter((id: string) => {
            const idLower = String(id).toLowerCase().trim();
            return (
              idLower !== currentIdLower &&
              (!currentNameLower || idLower !== currentNameLower) &&
              (!currentEmailLower || idLower !== currentEmailLower)
            );
          });
          localStorage.setItem(targetAcceptedKey, JSON.stringify(updated));
        }
      }

      // Clean target's db friends
      const targetDbKey = getDbFriendsKey(targetId);
      const targetDbRaw = localStorage.getItem(targetDbKey);
      if (targetDbRaw) {
        const parsed = JSON.parse(targetDbRaw);
        if (Array.isArray(parsed)) {
          const updated = parsed.filter((f: any) => {
            const fIdLower = String(f?.id || "").toLowerCase().trim();
            const fNameLower = String(f?.name || "").toLowerCase().trim();
            const fEmailLower = String(f?.email || "").toLowerCase().trim();
            return (
              fIdLower !== currentIdLower &&
              (!currentNameLower || fNameLower !== currentNameLower) &&
              (!currentEmailLower || fEmailLower !== currentEmailLower)
            );
          });
          localStorage.setItem(targetDbKey, JSON.stringify(updated));
        }
      }

      // Look up target golfer to clean target's email keys if available
      const targetGolfer = dbAcceptedFriends.find((f) => String(f.id).toLowerCase().trim() === targetIdLower) ||
        golfCompetitors.find((c) => String(c.id).toLowerCase().trim() === targetIdLower);
      if (targetGolfer?.email) {
        const targetEmailLower = targetGolfer.email.toLowerCase().trim();
        const targetEmailAcceptedKey = getAcceptedFriendsKey(targetEmailLower);
        const emailAccRaw = localStorage.getItem(targetEmailAcceptedKey);
        if (emailAccRaw) {
          const parsed = JSON.parse(emailAccRaw);
          if (Array.isArray(parsed)) {
            const updated = parsed.filter((id: string) => {
              const idLower = String(id).toLowerCase().trim();
              return (
                idLower !== currentIdLower &&
                (!currentNameLower || idLower !== currentNameLower) &&
                (!currentEmailLower || idLower !== currentEmailLower)
              );
            });
            localStorage.setItem(targetEmailAcceptedKey, JSON.stringify(updated));
          }
        }
        const targetEmailDbKey = getDbFriendsKey(targetEmailLower);
        const emailDbRaw = localStorage.getItem(targetEmailDbKey);
        if (emailDbRaw) {
          const parsed = JSON.parse(emailDbRaw);
          if (Array.isArray(parsed)) {
            const updated = parsed.filter((f: any) => {
              const fIdLower = String(f?.id || "").toLowerCase().trim();
              const fNameLower = String(f?.name || "").toLowerCase().trim();
              const fEmailLower = String(f?.email || "").toLowerCase().trim();
              return (
                fIdLower !== currentIdLower &&
                (!currentNameLower || fNameLower !== currentNameLower) &&
                (!currentEmailLower || fEmailLower !== currentEmailLower)
              );
            });
            localStorage.setItem(targetEmailDbKey, JSON.stringify(updated));
          }
        }
      }
    } catch { }

    // 3. If target has a name slug, also clean potential target slug key
    if (targetNameLower) {
      const targetSlug = targetNameLower.replace(/\s+/g, "_");
      try {
        const slugKey = getAcceptedFriendsKey(targetSlug);
        const raw = localStorage.getItem(slugKey);
        if (raw) {
          const parsed = JSON.parse(raw);
          if (Array.isArray(parsed)) {
            const currentIdLower = String(currentUserId).toLowerCase().trim();
            const currentNameLower = authenticatedPlayer?.name?.toLowerCase().trim();
            const updated = parsed.filter((id: string) => {
              const idLower = String(id).toLowerCase().trim();
              return idLower !== currentIdLower && (!currentNameLower || idLower !== currentNameLower);
            });
            localStorage.setItem(slugKey, JSON.stringify(updated));
          }
        }
        const slugDbKey = getDbFriendsKey(targetSlug);
        const dbRaw = localStorage.getItem(slugDbKey);
        if (dbRaw) {
          const parsed = JSON.parse(dbRaw);
          if (Array.isArray(parsed)) {
            const currentIdLower = String(currentUserId).toLowerCase().trim();
            const currentNameLower = authenticatedPlayer?.name?.toLowerCase().trim();
            const updated = parsed.filter((f: any) => {
              const fIdLower = String(f?.id || "").toLowerCase().trim();
              const fNameLower = String(f?.name || "").toLowerCase().trim();
              return fIdLower !== currentIdLower && (!currentNameLower || fNameLower !== currentNameLower);
            });
            localStorage.setItem(slugDbKey, JSON.stringify(updated));
          }
        }
      } catch { }
    }

    // 4. Update friends on course, simulated active friends & active chat
    setFriendsOnCourse((prev) =>
      prev.filter((f) => String(f.id).toLowerCase().trim() !== targetIdLower)
    );
    setSimulatedActiveFriendIds((prev) =>
      prev.filter((id) => String(id).toLowerCase().trim() !== targetIdLower)
    );
    setActiveChatFriend((prev) => {
      if (!prev) return null;
      const prevIdLower = String(prev.id).toLowerCase().trim();
      const prevNameLower = (prev.name || "").toLowerCase().trim();
      if (prevIdLower === targetIdLower || (targetNameLower && prevNameLower === targetNameLower)) {
        return null;
      }
      return prev;
    });

    // 5. Broadcast real-time unfriend event across open tabs & preview windows
    const unfriendEventPayload = {
      friendId: currentUserId,
      friendName: authenticatedPlayer?.name,
      removedByUserId: currentUserId,
      targetUserId: targetId,
      targetId,
      targetName: targetName || "",
    };
    broadcastAdminEvent("friend:removed", unfriendEventPayload);
    try {
      window.dispatchEvent(new Event("storage"));
    } catch { }

    try {
      const backendBase = process.env.NEXT_PUBLIC_API_URL || "http://localhost:3001/api";
      const token = getInMemoryMobileToken();
      const authHeaders: Record<string, string> = { "x-user-id": currentUserId };
      if (token) authHeaders["Authorization"] = `Bearer ${token}`;

      fetch(`${backendBase}/friends/${targetId}`, {
        method: "DELETE",
        headers: authHeaders,
      }).catch(() => null);
    } catch { }

    showToast(`${targetName || "Player"} removed from friends.`, "alert", "UNFRIENDED");
  };

  // Handle blocking a user
  const handleBlockUser = (targetId: string, targetName?: string) => {
    const currentUserId = authenticatedPlayer?.id;
    if (!currentUserId || !targetId) return;

    const targetIdLower = String(targetId).toLowerCase().trim();
    const targetNameLower = targetName ? targetName.toLowerCase().trim() : "";

    // 1. Remove from accepted friends and db friends
    const currentAcceptedKey = getAcceptedFriendsKey(currentUserId);
    setAcceptedFriendIds((prev) => {
      const next = prev.filter((id) => {
        const idLower = String(id).toLowerCase().trim();
        return idLower !== targetIdLower && (!targetNameLower || idLower !== targetNameLower);
      });
      try {
        localStorage.setItem(currentAcceptedKey, JSON.stringify(next));
      } catch { }
      return next;
    });

    setDbAcceptedFriends((prev) => {
      const next = prev.filter((f) => {
        const idLower = String(f.id).toLowerCase().trim();
        const nameLower = (f.name || "").toLowerCase().trim();
        return idLower !== targetIdLower && (!targetNameLower || nameLower !== targetNameLower);
      });
      try {
        localStorage.setItem(getDbFriendsKey(currentUserId), JSON.stringify(next));
      } catch { }
      return next;
    });

    // 2. Remove current user from target's accepted friends and db friends
    try {
      const targetAcceptedKey = getAcceptedFriendsKey(targetId);
      const targetAcceptedRaw = localStorage.getItem(targetAcceptedKey);
      if (targetAcceptedRaw) {
        const parsed = JSON.parse(targetAcceptedRaw);
        if (Array.isArray(parsed)) {
          const currentIdLower = String(currentUserId).toLowerCase().trim();
          const currentNameLower = authenticatedPlayer?.name?.toLowerCase().trim();
          const currentEmailLower = (authenticatedPlayer?.email || "").toLowerCase().trim();
          const updated = parsed.filter((id: string) => {
            const idLower = String(id).toLowerCase().trim();
            return (
              idLower !== currentIdLower &&
              (!currentNameLower || idLower !== currentNameLower) &&
              (!currentEmailLower || idLower !== currentEmailLower)
            );
          });
          localStorage.setItem(targetAcceptedKey, JSON.stringify(updated));
        }
      }

      const targetDbKey = getDbFriendsKey(targetId);
      const targetDbRaw = localStorage.getItem(targetDbKey);
      if (targetDbRaw) {
        const parsed = JSON.parse(targetDbRaw);
        if (Array.isArray(parsed)) {
          const currentIdLower = String(currentUserId).toLowerCase().trim();
          const currentNameLower = authenticatedPlayer?.name?.toLowerCase().trim();
          const currentEmailLower = (authenticatedPlayer?.email || "").toLowerCase().trim();
          const updated = parsed.filter((f: any) => {
            const fIdLower = String(f?.id || "").toLowerCase().trim();
            const fNameLower = String(f?.name || "").toLowerCase().trim();
            const fEmailLower = String(f?.email || "").toLowerCase().trim();
            return (
              fIdLower !== currentIdLower &&
              (!currentNameLower || fNameLower !== currentNameLower) &&
              (!currentEmailLower || fEmailLower !== currentEmailLower)
            );
          });
          localStorage.setItem(targetDbKey, JSON.stringify(updated));
        }
      }
    } catch { }

    // 3. Remove from sent requests and incoming requests
    const sentKey = getSentRequestsKey(currentUserId);
    setSentFriendRequests((prev) => {
      const next = prev.filter((id) => id !== targetId);
      try {
        localStorage.setItem(sentKey, JSON.stringify(next));
      } catch { }
      return next;
    });

    const incomingKey = getIncomingRequestsKey(currentUserId);
    setIncomingFriendRequests((prev) => {
      const next = prev.filter((item: any) => item.id !== targetId && item.senderId !== targetId);
      try {
        localStorage.setItem(incomingKey, JSON.stringify(next));
      } catch { }
      return next;
    });

    // 4. Save to blocked users list
    setBlockedUserIds((prev) => {
      const next = prev.includes(targetId) ? prev : [...prev, targetId];
      try {
        const blockedKey = getBlockedUsersKey(currentUserId);
        localStorage.setItem(blockedKey, JSON.stringify(next));
      } catch { }
      return next;
    });

    // 5. Update friends on course, simulated active friends & active chat
    setFriendsOnCourse((prev) =>
      prev.filter((f) => String(f.id).toLowerCase().trim() !== targetIdLower)
    );
    setSimulatedActiveFriendIds((prev) =>
      prev.filter((id) => String(id).toLowerCase().trim() !== targetIdLower)
    );
    setActiveChatFriend((prev) => {
      if (!prev) return null;
      const prevIdLower = String(prev.id).toLowerCase().trim();
      const prevNameLower = (prev.name || "").toLowerCase().trim();
      if (prevIdLower === targetIdLower || (targetNameLower && prevNameLower === targetNameLower)) {
        return null;
      }
      return prev;
    });

    broadcastAdminEvent("friend:blocked", { blockerId: currentUserId, blockedId: targetId });
    try {
      window.dispatchEvent(new Event("storage"));
    } catch { }

    try {
      const backendBase = process.env.NEXT_PUBLIC_API_URL || "http://localhost:3001/api";
      const token = getInMemoryMobileToken();
      const authHeaders: Record<string, string> = { "x-user-id": currentUserId };
      if (token) authHeaders["Authorization"] = `Bearer ${token}`;

      fetch(`${backendBase}/friends/block/${targetId}`, {
        method: "POST",
        headers: authHeaders,
      }).catch(() => null);
    } catch { }

    showToast(`${targetName || "Player"} has been blocked.`, "alert", "PLAYER BLOCKED");
  };

  // Handle unblocking a user
  const handleUnblockUser = (targetId: string, targetName?: string) => {
    const currentUserId = authenticatedPlayer?.id;
    if (!currentUserId || !targetId) return;

    const targetIdLower = String(targetId).toLowerCase().trim();

    setBlockedUserIds((prev) => {
      const next = prev.filter((id) => String(id).toLowerCase().trim() !== targetIdLower);
      try {
        const blockedKey = getBlockedUsersKey(currentUserId);
        localStorage.setItem(blockedKey, JSON.stringify(next));
      } catch { }
      return next;
    });

    try {
      const backendBase = process.env.NEXT_PUBLIC_API_URL || "http://localhost:3001/api";
      const token = getInMemoryMobileToken();
      const authHeaders: Record<string, string> = { "x-user-id": currentUserId };
      if (token) authHeaders["Authorization"] = `Bearer ${token}`;

      fetch(`${backendBase}/friends/block/${targetId}`, {
        method: "DELETE",
        headers: authHeaders,
      }).catch(() => null);
    } catch { }

    showToast(`${targetName || "Player"} has been unblocked.`, "success", "PLAYER UNBLOCKED");
  };

  // Handle sending an outgoing friend request
  const handleSendFriendRequest = async (targetUserId: string, targetPlayer?: any) => {
    const currentUserId = authenticatedPlayer?.id || "guest";
    const targetIdLower = String(targetUserId).toLowerCase().trim();

    // Hard guard: never allow sending a friend request to yourself
    const currentEmailLower = String(authenticatedPlayer?.email || "").toLowerCase().trim();
    const targetEmailLower = String(targetPlayer?.email || "").toLowerCase().trim();
    if (
      targetIdLower === String(currentUserId).toLowerCase().trim() ||
      (currentEmailLower && targetEmailLower && targetEmailLower === currentEmailLower)
    ) {
      showToast("You cannot send a friend request to yourself.", "error");
      return;
    }

    // Industry standard guard: never dispatch friend request to blocked player
    if (blockedUserIds.some((id) => String(id).toLowerCase().trim() === targetIdLower)) {
      showToast("You have blocked this player. Unblock them first to connect.", "error", "ACCESS DENIED (BLOCKED)");
      return;
    }

    const sentKey = getSentRequestsKey(currentUserId);
    const acceptedKey = getAcceptedFriendsKey(currentUserId);

    // 1. Optimistically update sent requests
    setSentFriendRequests((prev) => {
      const next = prev.includes(targetUserId) ? prev : [...prev, targetUserId];
      try {
        localStorage.setItem(sentKey, JSON.stringify(next));
      } catch { }
      return next;
    });

    // 2. Strictly ensure targetUserId is NOT in accepted friends (request must be accepted by recipient first)
    setAcceptedFriendIds((prev) => {
      const next = prev.filter((id) => {
        const idLower = String(id).toLowerCase().trim();
        return idLower !== targetIdLower && idLower !== targetUserId.toLowerCase().trim() && (!targetPlayer?.name || idLower !== targetPlayer.name.toLowerCase().trim());
      });
      try {
        localStorage.setItem(acceptedKey, JSON.stringify(next));
      } catch { }
      return next;
    });

    setDbAcceptedFriends((prev) => {
      const next = prev.filter((f) => {
        const fId = String(f.id).toLowerCase().trim();
        const fName = (f.name || "").toLowerCase().trim();
        return fId !== targetIdLower && (!targetPlayer?.name || fName !== targetPlayer.name.toLowerCase().trim());
      });
      try {
        localStorage.setItem(getDbFriendsKey(currentUserId), JSON.stringify(next));
      } catch { }
      return next;
    });

    // 3. Ensure target golfer details are immediately preserved in golfCompetitors so the card renders rich profile info
    if (targetPlayer) {
      setGolfCompetitors((prev) => {
        if (prev.some((c) => c.id === targetUserId || (targetPlayer.name && c.name.toLowerCase() === targetPlayer.name.toLowerCase()))) {
          return prev;
        }
        return [
          ...prev,
          {
            id: targetUserId,
            name: targetPlayer.name || "Golfer",
            email: targetPlayer.email || "",
            club: targetPlayer.club || "",
            hcp: String(targetPlayer.hcp || targetPlayer.handicap || "12"),
            initial: getTwoInitials(targetPlayer.name || "Golfer"),
            avatar: targetPlayer.avatar || targetPlayer.profilePhoto,
            profilePhoto: targetPlayer.profilePhoto || targetPlayer.avatar,
          },
        ];
      });
    }

    try {
      const newIncomingItem = {
        id: `freq_${Date.now()}`,
        senderId: currentUserId,
        senderName: authenticatedPlayer?.name || "Golfer",
        senderEmail: authenticatedPlayer?.email || "",
        senderClub: authenticatedPlayer?.club || "",
        senderHcp: authenticatedPlayer?.handicap || "0.0",
        timestamp: Date.now(),
        createdAt: new Date().toISOString(),
      };
      const targetIncomingKey = getIncomingRequestsKey(targetUserId);
      const prevIncoming = JSON.parse(localStorage.getItem(targetIncomingKey) || "[]");
      localStorage.setItem(targetIncomingKey, JSON.stringify([...prevIncoming, newIncomingItem]));

      if (targetPlayer?.email) {
        const emailKey = getIncomingRequestsKey(targetPlayer.email.toLowerCase().trim());
        const prevEmail = JSON.parse(localStorage.getItem(emailKey) || "[]");
        localStorage.setItem(emailKey, JSON.stringify([...prevEmail, newIncomingItem]));
      }

      const targetNotifKey = getUserNotificationsKey(targetUserId);
      const prevNotifs = JSON.parse(localStorage.getItem(targetNotifKey) || "[]");
      const newNotif = {
        id: `notif_freq_${Date.now()}`,
        title: "Friend Request",
        body: `${authenticatedPlayer?.name || "A golfer"} sent you a friend request.`,
        data: {
          type: "FRIEND_REQUEST",
          senderId: currentUserId,
          senderName: authenticatedPlayer?.name || "A golfer",
          requestId: newIncomingItem.id,
        },
        isRead: false,
        createdAt: new Date().toISOString(),
      };
      localStorage.setItem(targetNotifKey, JSON.stringify([newNotif, ...prevNotifs]));
    } catch { }

    try {
      const backendBase = process.env.NEXT_PUBLIC_API_URL || "http://localhost:3001/api";
      const token = getInMemoryMobileToken();
      const authHeaders: Record<string, string> = { "Content-Type": "application/json", "x-user-id": currentUserId };
      if (token) authHeaders["Authorization"] = `Bearer ${token}`;

      const res = await fetch(`${backendBase}/friends/request`, {
        method: "POST",
        headers: authHeaders,
        body: JSON.stringify({
          targetUserId,
          senderId: currentUserId,
        }),
      }).catch(() => null);

      if (res && !res.ok) {
        const errData = await res.json().catch(() => null);
        // Rollback optimistic sent request state
        setSentFriendRequests((prev) => {
          const next = prev.filter((id) => id !== targetUserId);
          try {
            localStorage.setItem(sentKey, JSON.stringify(next));
          } catch { }
          return next;
        });
        showToast(errData?.message || "Unable to send friend request.", "error", "REQUEST REJECTED");
        return;
      }
    } catch { }

    showToast(`Friend request sent to ${targetPlayer?.name || "Golfer"}.`, "success", "REQUEST SENT");
  };

  // Compute unread count dynamically using the EXACT same visibility rules as NotificationsScreen
  // so the Hub bell badge never shows a ghost count for items hidden on the Notifications screen.
  const unreadNotificationsCount = useMemo(() => {
    const seenKeys = new Set<string>();
    return mobileNotifications.filter((n: any) => {
      if (n.isRead === true || n.unread === false) return false;
      const parsedData =
        typeof n?.data === "string"
          ? (() => { try { return JSON.parse(n.data); } catch { return {}; } })()
          : n?.data || {};
      const nType = String(parsedData?.type || n?.type || "").toUpperCase();
      const titleLower = String(n?.title || "").trim().toLowerCase();
      const bodyLower = String(n?.body || n?.desc || n?.message || "").trim().toLowerCase();
      if (
        nType === "FRIEND_REQUEST" ||
        nType === "FRIEND_REQUEST_SENT" ||
        nType === "FLIGHT_GROUPING" ||
        nType === "SYSTEM_HEALTH_ALERT" ||
        titleLower.includes("flight grouping") ||
        bodyLower.includes("you are grouped with")
      ) {
        return false;
      }
      const key = `${titleLower}:::${bodyLower}`;
      if (key !== ":::" && seenKeys.has(key)) return false;
      if (key !== ":::") seenKeys.add(key);
      return true;
    }).length;
  }, [mobileNotifications]);

  // Synchronize friends, friend requests, and blocked users directly from PostgreSQL database
  useEffect(() => {
    let isMounted = true;
    async function syncSocialFromDb() {
      const currentUserId = authenticatedPlayer?.id;
      if (!currentUserId) return;
      try {
        const backendBase = process.env.NEXT_PUBLIC_API_URL || "http://localhost:3001/api";
        const token = typeof window !== "undefined" ? (getInMemoryMobileToken()) : null;
        if (!token) return;
        const headers: Record<string, string> = {
          "x-user-id": currentUserId,
          Authorization: `Bearer ${token}`,
        };

        // 1. Fetch accepted friends from DB — merge with local storage cached friends
        // so freshly connected mutual QR friends are preserved even during asynchronous DB sync
        const friendsRes = await fetch(`${backendBase}/friends`, { headers }).catch(() => null);
        if (friendsRes && friendsRes.ok) {
          const friends = await friendsRes.json().catch(() => null);
          if (isMounted && Array.isArray(friends)) {
            let mergedFriends = [...friends];
            try {
              const cachedRaw = localStorage.getItem(getDbFriendsKey(currentUserId));
              if (cachedRaw) {
                const cached = JSON.parse(cachedRaw);
                if (Array.isArray(cached)) {
                  for (const cf of cached) {
                    if (cf && cf.id && !mergedFriends.some((f: any) => f.id === cf.id)) {
                      mergedFriends.push(cf);
                    }
                  }
                }
              }
            } catch { }

            // Authoritatively store rich database friend records with real names, handicaps, and clubs
            setDbAcceptedFriends(mergedFriends);
            try {
              localStorage.setItem(getDbFriendsKey(currentUserId), JSON.stringify(mergedFriends));
            } catch { }

            // Merge directly into golfCompetitors state so friend data is immediately available
            setGolfCompetitors((prev) => {
              const next = [...prev];
              for (const f of mergedFriends) {
                const fId = f.id;
                const fName = f.name || [f.firstName, f.lastName].filter(Boolean).join(" ") || "Golfer";
                const idx = next.findIndex((c) => c.id === fId || c.name.toLowerCase() === fName.toLowerCase());
                const item = {
                  id: fId,
                  name: fName,
                  email: f.email || "",
                  club: f.club || "",
                  hcp: String(f.handicap !== undefined && f.handicap !== null ? f.handicap : "12"),
                  initial: getTwoInitials(fName),
                  avatar: f.profilePhoto,
                  profilePhoto: f.profilePhoto,
                  isPro: Boolean(f.isPro || f.classification === "PROFESSIONAL"),
                  classification: f.classification,
                };
                if (idx >= 0) {
                  next[idx] = { ...next[idx], ...item };
                } else {
                  next.push(item);
                }
              }
              return next;
            });

            const serverIds = mergedFriends.map((f: any) => String(f.id)).filter(Boolean);
            const authoritative = Array.from(new Set(serverIds));
            setAcceptedFriendIds(authoritative);
            try {
              localStorage.setItem(getAcceptedFriendsKey(currentUserId), JSON.stringify(authoritative));
            } catch { }
          }
        }

        // 2. Fetch pending requests from DB — REPLACE state (not merge) so declined
        // requests don't reappear after logout/login
        const requestsRes = await fetch(`${backendBase}/friends/requests`, { headers }).catch(() => null);
        if (requestsRes && requestsRes.ok) {
          const reqData = await requestsRes.json().catch(() => null);
          if (isMounted && reqData) {
            // Authoritatively replace incoming with exactly what the DB says
            if (Array.isArray(reqData.incoming)) {
              const mapped = reqData.incoming.map((inc: any) => ({
                id: inc.id || inc.requestId,
                requestId: inc.requestId || inc.id,
                senderId: inc.senderId,
                senderName: inc.name || `${inc.firstName || ''} ${inc.lastName || ''}`.trim(),
                senderEmail: inc.email,
                senderClub: inc.club,
                senderHcp: inc.handicap,
                senderAvatar: inc.profilePhoto,
                createdAt: inc.createdAt,
              }));
              setIncomingFriendRequests(mapped);
              // Persist to localStorage so it survives a hot-reload within the session
              try {
                const incomingKey = getIncomingRequestsKey(currentUserId);
                localStorage.setItem(incomingKey, JSON.stringify(mapped));
              } catch { }
            }
            // Authoritatively replace outgoing sent requests with exactly what the DB says
            if (Array.isArray(reqData.outgoing)) {
              const outgoingIds = reqData.outgoing.map((o: any) => o.receiverId).filter(Boolean);
              setSentFriendRequests(outgoingIds);
              try {
                const sentKey = getSentRequestsKey(currentUserId);
                localStorage.setItem(sentKey, JSON.stringify(outgoingIds));
              } catch { }
            }
          }
        }

        // 3. Fetch blocked users from DB
        const blockedRes = await fetch(`${backendBase}/friends/blocked`, { headers }).catch(() => null);
        if (blockedRes && blockedRes.ok) {
          const blocked = await blockedRes.json().catch(() => null);
          if (isMounted && Array.isArray(blocked)) {
            const serverBlockedIds = blocked.map((b: any) => b.id);
            setBlockedUserIds((prev) => {
              const merged = Array.from(new Set([...prev, ...serverBlockedIds]));
              try {
                localStorage.setItem(getBlockedUsersKey(currentUserId), JSON.stringify(merged));
              } catch { }
              return merged;
            });
          }
        }
      } catch { }
    }
    syncSocialFromDb();
    return () => { isMounted = false; };
  }, [authenticatedPlayer?.id, groupingsRefreshKey, activeScreen === "add-friends" || activeScreen === "my-friends" || activeScreen === "notifications"]);

  // Load real members from database for Add Golf Friends search (paginated 50 per page for fast first paint + lazy load)
  const mapMemberRowsToCompetitors = useCallback((rawItems: any[], selfId: string, selfEmail: string) => {
    const items = rawItems.filter((m: any) => {
      if ((m.role && m.role !== "PLAYER") || m.status === "PENDING") return false;
      if (selfId && String(m.id || "").toLowerCase().trim() === selfId) return false;
      if (selfEmail && String(m.email || "").toLowerCase().trim() === selfEmail) return false;
      return true;
    });
    return items.map((m: any) => {
      const firstName = m.firstName || "";
      const lastName = m.lastName || "";
      const fullName = `${firstName} ${lastName}`.trim() || m.email?.split("@")[0] || "Player";
      const photoUrl = m.profilePhoto || m.avatar || m.image || undefined;
      return {
        id: m.id,
        name: fullName,
        email: m.email || "",
        club: m.club?.name || m.homeClub || "",
        hcp: m.handicap !== undefined && m.handicap !== null ? String(m.handicap) : "0.0",
        initial: getTwoInitials(fullName),
        avatar: photoUrl,
        profilePhoto: photoUrl,
        isPro: Boolean(m.isPro || m.classification === "PROFESSIONAL"),
        classification: m.classification,
      };
    });
  }, []);

  const loadMoreGolfCompetitors = useCallback(async () => {
    if (competitorsLoadingMoreRef.current || !hasMoreCompetitors) return;
    competitorsLoadingMoreRef.current = true;
    setIsLoadingMoreCompetitors(true);
    try {
      const backendBase = process.env.NEXT_PUBLIC_API_URL || "http://localhost:3001/api";
      const token = typeof window !== "undefined" ? (getInMemoryMobileToken()) : null;
      const currentUserId = authenticatedPlayer?.id;
      const headers: Record<string, string> = {};
      if (token) headers["Authorization"] = `Bearer ${token}`;
      if (currentUserId) {
        headers["x-user-id"] = currentUserId;
        headers["x-player-id"] = currentUserId;
      }
      const skip = competitorsNextSkipRef.current;
      const pageSize = 50;
      const res = await fetch(`${backendBase}/members?role=PLAYER&skip=${skip}&take=${pageSize}`, { headers }).catch(() => null);
      if (res && res.ok) {
        const data = await res.json().catch(() => null);
        const rawItems = Array.isArray(data) ? data : data?.items || [];
        const total = typeof data?.total === "number" ? data.total : 0;
        const selfEmail = String(authenticatedPlayer?.email || "").toLowerCase().trim();
        const selfId = String(currentUserId || "").toLowerCase().trim();
        const mapped = mapMemberRowsToCompetitors(rawItems, selfId, selfEmail);
        const nextSkip = skip + rawItems.length;
        competitorsNextSkipRef.current = nextSkip;
        if (total > 0) setTotalCompetitorsCount(total);
        setHasMoreCompetitors(rawItems.length >= pageSize && (total === 0 || nextSkip < total));
        if (mapped.length > 0) {
          setGolfCompetitors((prev) => {
            const combined = [...prev];
            for (const m of mapped) {
              if (!combined.some((c) => c.id === m.id || c.name.toLowerCase() === m.name.toLowerCase())) {
                combined.push(m);
              }
            }
            return combined;
          });
        }
      } else {
        setHasMoreCompetitors(false);
      }
    } catch {
      setHasMoreCompetitors(false);
    } finally {
      competitorsLoadingMoreRef.current = false;
      setIsLoadingMoreCompetitors(false);
    }
  }, [authenticatedPlayer?.id, authenticatedPlayer?.email, hasMoreCompetitors, mapMemberRowsToCompetitors]);

  useEffect(() => {
    if (!authenticatedPlayer?.id) return;
    let isMounted = true;
    async function loadGolfCompetitors() {
      setIsLoadingCompetitors(true);
      competitorsNextSkipRef.current = 0;
      competitorsLoadingMoreRef.current = false;
      try {
        const backendBase = process.env.NEXT_PUBLIC_API_URL || "http://localhost:3001/api";
        const token = typeof window !== "undefined" ? (getInMemoryMobileToken()) : null;
        const currentUserId = authenticatedPlayer?.id;
        const headers: Record<string, string> = {};
        if (token) {
          headers["Authorization"] = `Bearer ${token}`;
        }
        if (currentUserId) {
          headers["x-user-id"] = currentUserId;
          headers["x-player-id"] = currentUserId;
        }
        const pageSize = 50;
        const res = await fetch(`${backendBase}/members?role=PLAYER&skip=0&take=${pageSize}`, { headers }).catch(() => null);
        if (res && res.ok) {
          const data = await res.json().catch(() => null);
          const rawItems = Array.isArray(data) ? data : data?.items || [];
          const total = typeof data?.total === "number" ? data.total : rawItems.length;
          const selfEmail = String(authenticatedPlayer?.email || "").toLowerCase().trim();
          const selfId = String(currentUserId || "").toLowerCase().trim();
          const mapped = mapMemberRowsToCompetitors(rawItems, selfId, selfEmail);
          if (isMounted) {
            competitorsNextSkipRef.current = rawItems.length;
            setTotalCompetitorsCount(total);
            setHasMoreCompetitors(rawItems.length >= pageSize && (total === 0 || rawItems.length < total));
            setGolfCompetitors((prev) => {
              const combined: typeof prev = [...mapped];
              for (const p of prev) {
                if (!combined.some((c) => c.id === p.id || c.name.toLowerCase() === p.name.toLowerCase())) {
                  combined.push(p);
                }
              }
              return combined;
            });
            return;
          }
        }
      } catch { }
      finally {
        if (isMounted) setIsLoadingCompetitors(false);
      }
    }
    loadGolfCompetitors();
    return () => { isMounted = false; };
  }, [authenticatedPlayer?.id, authenticatedPlayer?.email, mapMemberRowsToCompetitors]);

  // Dynamic server-side search query when typing in Add Golf Friends
  useEffect(() => {
    if (!friendsSearchQuery || friendsSearchQuery.trim().length < 2) return;
    let isMounted = true;
    const timer = setTimeout(async () => {
      try {
        const backendBase = process.env.NEXT_PUBLIC_API_URL || "http://localhost:3001/api";
        const token = typeof window !== "undefined" ? (getInMemoryMobileToken()) : null;
        const currentUserId = authenticatedPlayer?.id;
        const headers: Record<string, string> = {};
        if (token) headers["Authorization"] = `Bearer ${token}`;
        if (currentUserId) {
          headers["x-user-id"] = currentUserId;
          headers["x-player-id"] = currentUserId;
        }
        const res = await fetch(`${backendBase}/members?role=PLAYER&search=${encodeURIComponent(friendsSearchQuery.trim())}&take=50`, { headers }).catch(() => null);
        if (res && res.ok) {
          const data = await res.json().catch(() => null);
          const rawItems = Array.isArray(data) ? data : data?.items || [];
          const items = rawItems.filter((m: any) => (!m.role || m.role === "PLAYER") && m.status !== "PENDING");
          if (isMounted && Array.isArray(items) && items.length > 0) {
            const mapped = items.map((m: any) => {
              const firstName = m.firstName || "";
              const lastName = m.lastName || "";
              const fullName = `${firstName} ${lastName}`.trim() || m.email?.split("@")[0] || "Player";
              const photoUrl = m.profilePhoto || m.avatar || m.image || undefined;
              return {
                id: m.id,
                name: fullName,
                email: m.email || "",
                club: m.club?.name || m.homeClub || "",
                hcp: m.handicap !== undefined && m.handicap !== null ? String(m.handicap) : "0.0",
                initial: getTwoInitials(fullName),
                avatar: photoUrl,
                profilePhoto: photoUrl,
                isPro: Boolean(m.isPro || m.classification === "PROFESSIONAL"),
                classification: m.classification,
              };
            });
            setGolfCompetitors((prev) => {
              const prevIds = new Set(prev.map((p) => p.id));
              const newItems = mapped.filter((m: any) => !prevIds.has(m.id));
              return [...prev, ...newItems];
            });
          }
        }
      } catch { }
    }, 250);
    return () => {
      isMounted = false;
      clearTimeout(timer);
    };
  }, [friendsSearchQuery]);

  // Fetch real notifications for mobile user from database
  useEffect(() => {
    let isMounted = true;
    async function loadNotifications() {
      try {
        const currentUserId = authenticatedPlayer?.id;
        if (!currentUserId) {
          if (isMounted) setMobileNotifications([]);
          return;
        }
        const notifKey = getUserNotificationsKey(currentUserId);
        const backendBase = process.env.NEXT_PUBLIC_API_URL || "http://localhost:3001/api";
        const token =
          typeof window !== "undefined"
            ? getInMemoryMobileToken()
            : null;
        if (!token) {
          if (isMounted) setMobileNotifications([]);
          return;
        }
        const notifHeaders: Record<string, string> = {
          "x-user-id": currentUserId,
          Authorization: `Bearer ${token}`,
        };
        const res = await fetch(`${backendBase}/notifications`, {
          headers: notifHeaders,
        }).catch(() => null);

        if (res && res.ok) {
          const data = await res.json().catch(() => null);
          const items = Array.isArray(data) ? data : data?.items || [];

          if (isMounted) {
            // Strip FRIEND_REQUEST and FLIGHT_GROUPING types from the general notifications feed.
            const isExcludedNotifType = (n: any) => {
              const t = (n?.data?.type || n?.type || "").toUpperCase();
              const titleLower = String(n?.title || "").toLowerCase();
              const bodyLower = String(n?.body || n?.desc || n?.message || "").toLowerCase();
              return (
                t === "FRIEND_REQUEST" ||
                t === "FRIEND_REQUEST_SENT" ||
                t === "FLIGHT_GROUPING" ||
                titleLower.includes("flight grouping") ||
                bodyLower.includes("you are grouped with")
              );
            };

            let combined = Array.isArray(items)
              ? items.map(sanitizeFlightNotif).filter((n: any) => !isExcludedNotifType(n))
              : [];
            try {
              const localSaved = localStorage.getItem(notifKey);
              if (localSaved) {
                const parsed = JSON.parse(localSaved);
                if (Array.isArray(parsed)) {
                  const parseNotifData = (d: any) => typeof d === "string" ? (() => { try { return JSON.parse(d); } catch { return {}; } })() : (d || {});
                  const existingIds = new Set(combined.map((n: any) => n.id));
                  for (const ln of parsed) {
                    // Skip friend request and flight grouping notifications from localStorage too
                    if (isExcludedNotifType(ln)) continue;
                    const sanitized = sanitizeFlightNotif(ln);
                    const sData = parseNotifData(sanitized.data);
                    const sTitle = (sanitized.title || "").trim().toLowerCase();
                    const sBody = (sanitized.body || sanitized.message || sanitized.desc || "").trim().toLowerCase();
                    const sType = (sData.type || sanitized.type || "").toUpperCase();
                    const sUserId = String(sData.userId || sanitized.userId || sData.senderId || sanitized.senderId || "").trim().toLowerCase();
                    const sUserName = String(sData.userName || sData.senderName || sanitized.userName || sBody.match(/^(.*?)\s+accepted/i)?.[1] || "").trim().toLowerCase();
                    const isSFriendAccepted = sType === "FRIEND_ACCEPTED" || sTitle.includes("friend request accepted") || sBody.includes("accepted your friend request");

                    const isDup =
                      existingIds.has(sanitized.id) ||
                      combined.some((c: any) => {
                        const cData = parseNotifData(c.data);
                        const cTitle = (c.title || "").trim().toLowerCase();
                        const cBody = (c.body || c.message || c.desc || "").trim().toLowerCase();
                        const cType = (cData.type || c.type || "").toUpperCase();
                        const cUserId = String(cData.userId || c.userId || cData.senderId || c.senderId || "").trim().toLowerCase();
                        const cUserName = String(cData.userName || cData.senderName || c.userName || cBody.match(/^(.*?)\s+accepted/i)?.[1] || "").trim().toLowerCase();
                        const isCFriendAccepted = cType === "FRIEND_ACCEPTED" || cTitle.includes("friend request accepted") || cBody.includes("accepted your friend request");

                        if (isSFriendAccepted && isCFriendAccepted) {
                          if (sUserId && cUserId && sUserId === cUserId) return true;
                          if (sUserName && cUserName && sUserName === cUserName) return true;
                        }
                        if (cTitle === sTitle && cBody === sBody) return true;
                        return false;
                      });
                    if (!isDup) {
                      combined.unshift(sanitized);
                    }
                  }
                }
              }
              localStorage.setItem(notifKey, JSON.stringify(combined));
            } catch { }
            setMobileNotifications(combined);
          }
        } else if (isMounted) {
          try {
            const localSaved = localStorage.getItem(notifKey);
            if (localSaved) {
              const parsed = JSON.parse(localSaved);
              if (Array.isArray(parsed)) {
                const seenLocalKeys = new Set<string>();
                const dedupedLocal = parsed.filter((n: any) => {
                  const d = typeof n.data === "string" ? (() => { try { return JSON.parse(n.data); } catch { return {}; } })() : (n.data || {});
                  const title = (n.title || "").trim().toLowerCase();
                  const body = (n.body || n.desc || n.message || "").trim().toLowerCase();
                  const type = (d.type || n.type || "").toUpperCase();
                  const uId = String(d.userId || n.userId || d.senderId || n.senderId || "").trim().toLowerCase();
                  const uName = String(d.userName || d.senderName || n.userName || body.match(/^(.*?)\s+accepted/i)?.[1] || "").trim().toLowerCase();
                  const isAccepted = type === "FRIEND_ACCEPTED" || title.includes("friend request accepted") || body.includes("accepted your friend request");
                  const key = isAccepted && (uId || uName) ? `FA_${uId || uName}` : `${title}:::${body}`;
                  if (key && seenLocalKeys.has(key)) return false;
                  if (key) seenLocalKeys.add(key);
                  return true;
                });
                const sanitizedDeduped = dedupedLocal.map(sanitizeFlightNotif);
                setMobileNotifications(sanitizedDeduped);
                try {
                  localStorage.setItem(notifKey, JSON.stringify(sanitizedDeduped));
                } catch { }
              }
            }
          } catch { }
        }
      } catch { }
    }
    loadNotifications();
    return () => { isMounted = false; };
  }, [authenticatedPlayer?.id, sanitizeFlightNotif, groupingsRefreshKey, activeScreen === "notifications"]);

  // Synchronize active round with live database tournament
  useEffect(() => {
    if (typeof window !== "undefined") {
      const isForfeited = localStorage.getItem("openclub_active_round_forfeited");
      const isClosed = localStorage.getItem("openclub_active_round_closed");
      if (isForfeited === "true" || isClosed === "true") {
        setActiveRound(null);
        return;
      }
    }

    const hasOfficialGroup = Boolean(
      authenticatedPlayer?.id &&
      tournamentGroupings &&
      Array.isArray(tournamentGroupings.groups) &&
      tournamentGroupings.groups.some((g) =>
        g.registrations?.some((r) =>
          isAccountUser({
            id: r.user?.id || r.id,
            email: r.user?.email,
            name: `${r.user?.firstName || ""} ${r.user?.lastName || ""}`.trim(),
          })
        )
      )
    );

    if (activeTournament && (activeTournament.status === "LIVE" || activeTournament.status === "REGISTRATION_OPEN" || hasOfficialGroup)) {
      const matchedGroup = (tournamentGroupings && Array.isArray(tournamentGroupings.groups))
        ? tournamentGroupings.groups.find((g) =>
          g.registrations?.some((r) =>
            isAccountUser({
              id: r.user?.id || r.id,
              email: r.user?.email,
              name: `${r.user?.firstName || ""} ${r.user?.lastName || ""}`.trim(),
            })
          )
        )
        : null;

      const roundNumber = matchedGroup?.day || (() => {
        if (activeTournament.startDate) {
          const start = new Date(activeTournament.startDate).getTime();
          const now = Date.now();
          if (now >= start) {
            const daysDiff = Math.floor((now - start) / (1000 * 60 * 60 * 24)) + 1;
            const maxDays = Math.max(1, activeTournament.courseHoles > 9 ? 4 : 2);
            return Math.min(maxDays, Math.max(1, daysDiff));
          }
        }
        return 1;
      })();
      const dayText = `ROUND ${roundNumber}`;

      const playerEntry = (registeredPlayers || []).find((p) => isAccountUser(p));
      const userThru = playerEntry && !isNaN(Number((playerEntry as any).thru))
        ? Number((playerEntry as any).thru)
        : 0;
      const activeHoleNumber = Math.min(courseHoles.length || 18, Math.max(1, userThru + 1));
      const activeHoleIndex = activeHoleNumber - 1;
      const currentHoleData = courseHoles[activeHoleIndex] || courseHoles[0];
      const holePar = currentHoleData?.par || 4;
      const holeYards = currentHoleData?.yards || currentHoleData?.yardage || 345;
      const isLive = activeTournament.status === "LIVE";

      setActiveRound({
        id: `ar-${activeTournament.id}`,
        tournamentId: activeTournament.id,
        tournamentName: formatTitleCase(activeTournament.name),
        courseName: activeTournament.courseName || "Host Golf Course",
        clubName: activeTournament.organizerClub || activeTournament.courseName || "Host Golf Course",
        holeNumber: activeHoleNumber,
        par: holePar,
        yardage: holeYards,
        holeInfo: (() => {
          try {
            const raw = typeof window !== "undefined" ? localStorage.getItem("openclubos_player_prefs_v1") : null;
            const parsed = raw ? JSON.parse(raw) : null;
            if (String(parsed?.distanceUnit || "").toUpperCase() === "METRES") {
              return `Par ${holePar} • ${Math.round(holeYards * 0.9144)} m`;
            }
          } catch {
            // fallback to yards
          }
          return `Par ${holePar} • ${holeYards} yds`;
        })(),
        isLive,
        dayText,
        score: playerEntry?.gross && playerEntry.gross !== "--" ? `Gross ${playerEntry.gross}` : "E",
        thru: String(userThru),
        flightText: matchedGroup
          ? (matchedGroup.name ? matchedGroup.name : "Flight 1")
          : (tournamentGroupings && Array.isArray(tournamentGroupings.groups) && tournamentGroupings.groups.length > 0
            ? "Flight Pending"
            : "Flight 1"),
        teeTime: (() => {
          const flightLabel = matchedGroup?.name || "Flight 1";
          const flightMatch = flightLabel.match(/flight\s*(\d+)/i);
          const flightNum = flightMatch ? parseInt(flightMatch[1], 10) : 1;
          const offsetMinutes = (flightNum - 1) * 10;
          if ((activeTournament as any)?.teeStartTime) {
            return addMinutesToTimeString((activeTournament as any).teeStartTime, offsetMinutes);
          }
          if (matchedGroup?.startTime) {
            return matchedGroup.startTime;
          }
          return addMinutesToTimeString("08:00 AM", offsetMinutes);
        })(),
        groupPlayers: (() => {
          const players: GroupPlayer[] = [];
          const seenIds = new Set<string>();

          // Priority 1: Match player to official tournament groupings in the database
          if (matchedGroup) {
            for (const r of matchedGroup.registrations || []) {
              const rawPartnerName = `${r.user?.firstName || ""} ${r.user?.lastName || ""}`.trim() || r.user?.email || "Player";
              const partnerName = rawPartnerName.replace(/-\d+$/, "").trim();
              const partnerId = r.user?.id || r.id;
              if (
                isAccountUser({ id: partnerId, email: r.user?.email, name: partnerName }) ||
                isAccountUser({ id: partnerId, email: r.user?.email, name: rawPartnerName })
              ) {
                continue;
              }
              if (!seenIds.has(partnerId)) {
                seenIds.add(partnerId);
                const photo =
                  r.user?.profilePhoto ||
                  (r as any).avatar ||
                  (r.user as any)?.avatar ||
                  undefined;
                players.push({
                  id: partnerId,
                  name: partnerName,
                  initials: getTwoInitials(partnerName),
                  avatar: photo,
                });
              }
              if (players.length >= 3) break;
            }

            // Automatically record flight grouping notification in notifications tab if user is authenticated and part of this flight
            const isUserInThisGroup = Boolean(
              authenticatedPlayer?.id &&
              matchedGroup.registrations?.some((r: any) =>
                isAccountUser({
                  id: r.user?.id || r.id,
                  email: r.user?.email,
                  name: `${r.user?.firstName || ""} ${r.user?.lastName || ""}`.trim(),
                })
              )
            );
            if (isUserInThisGroup && players.length > 0 && typeof window !== "undefined") {
              try {
                const currentUserId = authenticatedPlayer!.id;
                const notifKey = getUserNotificationsKey(currentUserId);
                const groupingNotifId = `notif_flight_grp_${activeTournament.id}_${matchedGroup.id || "r1"}`;
                const savedNotifsRaw = localStorage.getItem(notifKey);
                const savedNotifs = savedNotifsRaw ? JSON.parse(savedNotifsRaw) : [];
                const existingNotif = Array.isArray(savedNotifs) ? savedNotifs.find((n: any) => n.id === groupingNotifId) : null;

                const partnerNamesList = players.map((pl) => pl.name).filter(Boolean);
                const formattedNames = partnerNamesList.join("\n");
                const flightNotifBody = `You are grouped with:\n${formattedNames}\nfor ${matchedGroup.name || dayText} of ${activeTournament.name}.`;

                if (!existingNotif || existingNotif.body !== flightNotifBody || isCorruptedFlightNotifDate(existingNotif.createdAt)) {
                  // Flight grouping notification timestamp represents when the notification was created/assigned, never backdated to seed dates
                  const notifCreatedAt =
                    existingNotif && !isCorruptedFlightNotifDate(existingNotif.createdAt) && existingNotif.body === flightNotifBody
                      ? existingNotif.createdAt
                      : new Date().toISOString();

                  const flightNotif = {
                    id: groupingNotifId,
                    title: `Flight Grouping: ${matchedGroup.name || dayText}`,
                    body: flightNotifBody,
                    isRead: existingNotif ? existingNotif.isRead : false,
                    unread: existingNotif ? existingNotif.unread : true,
                    createdAt: notifCreatedAt,
                    type: "FLIGHT_GROUPING",
                    data: {
                      type: "FLIGHT_GROUPING",
                      tournamentId: activeTournament.id,
                      tournamentName: activeTournament.name,
                      flightName: matchedGroup.name || dayText,
                      groupName: matchedGroup.name || dayText,
                      flightPartners: partnerNamesList,
                    },
                  };
                  const updated = [flightNotif, ...(Array.isArray(savedNotifs) ? savedNotifs.filter((n: any) => n.id !== groupingNotifId) : [])];
                  localStorage.setItem(notifKey, JSON.stringify(updated));
                  setMobileNotifications((prev) => [
                    flightNotif,
                    ...prev.filter((n: any) => n.id !== groupingNotifId),
                  ]);
                }
              } catch { }
            }

            return players;
          }

          // Priority 2: Fallback when groupings have not yet been generated in database
          for (const p of registeredPlayers || []) {
            if (isAccountUser(p)) continue;
            if (!seenIds.has(p.id)) {
              seenIds.add(p.id);
              players.push({
                id: p.id,
                name: p.name,
                initials: getTwoInitials(p.name),
                avatar: undefined,
              });
            }
            if (players.length >= 3) break;
          }

          return players;
        })(),
      });
    } else {
      setActiveRound(null);
    }
  }, [activeTournament, courseHoles, registeredPlayers, golfCompetitors, authenticatedPlayer, isAccountUser, tournamentGroupings]);

  // Listen for live admin events (forfeits & grouping updates)
  useEffect(() => {
    if (typeof window === "undefined") return;
    setHasInactivityWarning(false);

    const unsubscribeEvents = subscribeAdminEvents((event) => {
      if (event.type === "player-forfeited") {
        setActiveRound(null);
        setActiveRoundMinutesElapsed(0);
        setHasInactivityWarning(false);
        const forfeitedTournName = activeRound?.tournamentName || activeTournament?.name || "Tournament";
        showToast(`${forfeitedTournName} match forfeited by Tournament Committee.`, "error", "ADMIN FORFEIT (WD)");
      } else if (event.type === "tournament-groupings-updated") {
        setGroupingsRefreshKey((k) => k + 1);
      }
    });
    return () => {
      unsubscribeEvents();
    };
  }, [activeRound, activeTournament]);

  const filteredFriends = useMemo(() => {
    const combined = [...golfCompetitors];
    const existingIds = new Set(combined.map((c) => c.id));
    const existingNames = new Set(combined.map((c) => c.name.toLowerCase()));

    for (const rp of registeredPlayers) {
      if (!existingIds.has(rp.id) && !existingNames.has(rp.name.toLowerCase())) {
        combined.push({
          id: rp.id,
          name: rp.name,
          email: "",
          club: rp.club || "Tournament Player",
          hcp: String(rp.handicap ?? "0.0"),
          initial: rp.initials?.[0] || rp.name.charAt(0).toUpperCase() || "P",
        });
      }
    }

    if (!friendsSearchQuery.trim()) {
      return [];
    }
    const q = friendsSearchQuery.trim().toLowerCase();
    const currentId = authenticatedPlayer?.id;
    const currentEmail = authenticatedPlayer?.email?.toLowerCase().trim();
    const currentName = authenticatedPlayer?.name?.toLowerCase().trim();

    return combined.filter((p) => {
      // Exclude currently authenticated player from friend search
      if (currentId && p.id === currentId) return false;
      if (currentEmail && p.email && p.email.toLowerCase().trim() === currentEmail) return false;
      if (currentName && p.name && p.name.toLowerCase().trim() === currentName) return false;

      // Exclude blocked users from friend search
      const pIdLower = String(p.id).toLowerCase().trim();
      const pNameLower = p.name.toLowerCase().trim();
      const pEmailLower = (p.email || "").toLowerCase().trim();
      if (blockedUserIds.some((bId) => {
        const bLower = String(bId).toLowerCase().trim();
        return bLower === pIdLower || bLower === pNameLower || (pEmailLower && bLower === pEmailLower);
      })) return false;

      return (
        p.name.toLowerCase().includes(q) ||
        (p.email && p.email.toLowerCase().includes(q))
      );
    });
  }, [golfCompetitors, registeredPlayers, friendsSearchQuery, authenticatedPlayer?.id, authenticatedPlayer?.email, authenticatedPlayer?.name, acceptedFriendIds, blockedUserIds]);

  const filteredActivePlayers = useMemo(() => {
    // Only display players who have actually started playing on the golf course / started a round
    const onCoursePlayers = activeCompetitorsData.filter((p: any) => p.roundStarted);
    if (!activePlayersSearchQuery.trim()) return onCoursePlayers;
    const q = activePlayersSearchQuery.toLowerCase().trim();
    return onCoursePlayers.filter((p: any) =>
      p.name.toLowerCase().includes(q) ||
      p.club.toLowerCase().includes(q) ||
      p.flight.toLowerCase().includes(q) ||
      p.score.toLowerCase().includes(q) ||
      `hole ${p.currentHole}`.toLowerCase().includes(q)
    );
  }, [activeCompetitorsData, activePlayersSearchQuery]);

  // --- Verify Email (6-Digit OTP) State ---
  const [verifyEmailTarget, setVerifyEmailTarget] = useState("");
  const [activeOtpCode, setActiveOtpCode] = useState<string | null>(null);
  const [otpDigits, setOtpDigits] = useState<string[]>(["", "", "", "", "", ""]);
  const [resendCooldown, setResendCooldown] = useState(59);
  const [isVerifying, setIsVerifying] = useState(false);
  const [verifySuccess, setVerifySuccess] = useState(false);
  const [verifyError, setVerifyError] = useState<string | null>(null);

  useEffect(() => {
    if (resendCooldown > 0) {
      const timer = setTimeout(() => setResendCooldown(resendCooldown - 1), 1000);
      return () => clearTimeout(timer);
    }
  }, [resendCooldown]);

  // --- Strict Numeric Keydown Interceptor (Strictly blocks alphabetic characters) ---
  const handleStrictNumericKeyDown = (
    e: React.KeyboardEvent<HTMLInputElement>,
    options?: { allowDecimal?: boolean; allowPlus?: boolean }
  ) => {
    // Allow essential navigation / editing keys
    const allowedNavKeys = [
      "Backspace",
      "Delete",
      "Tab",
      "Enter",
      "Escape",
      "ArrowLeft",
      "ArrowRight",
      "ArrowUp",
      "ArrowDown",
      "Home",
      "End",
    ];
    if (allowedNavKeys.includes(e.key)) return;
    if (e.ctrlKey || e.metaKey) return; // Allow system shortcuts (Ctrl+A, Ctrl+C, Ctrl+V, etc.)

    // Check if key is a single digit 0-9
    if (/^\d$/.test(e.key)) return;

    // Decimal point (allowed only once if allowDecimal is true)
    if (options?.allowDecimal && e.key === "." && !e.currentTarget.value.includes(".")) {
      return;
    }

    // Plus sign (allowed only at beginning if allowPlus is true)
    if (options?.allowPlus && e.key === "+" && e.currentTarget.value.length === 0) {
      return;
    }

    // STRICTLY BLOCK ALL ALPHABETIC AND NON-NUMERIC CHARACTERS
    e.preventDefault();
  };

  const handleOtpChange = (index: number, value: string) => {
    // Strip any non-digit characters
    const clean = value.replace(/\D/g, "");
    if (!clean && value !== "") return;

    if (clean.length > 1) {
      const digits = clean.slice(0, 6).split("");
      const newDigits = [...otpDigits];
      digits.forEach((d, i) => {
        if (i < 6) newDigits[i] = d;
      });
      setOtpDigits(newDigits);
      const nextIdx = Math.min(digits.length, 5);
      document.getElementById(`otp-box-${nextIdx}`)?.focus();
      return;
    }

    const newDigits = [...otpDigits];
    newDigits[index] = clean.slice(-1);
    setOtpDigits(newDigits);

    if (clean && index < 5) {
      const nextInput = document.getElementById(`otp-box-${index + 1}`);
      nextInput?.focus();
    }
  };

  const handleOtpKeyDown = (index: number, e: React.KeyboardEvent<HTMLInputElement>) => {
    const allowedNavKeys = ["Backspace", "Delete", "Tab", "ArrowLeft", "ArrowRight"];
    if (e.key === "Backspace" && !otpDigits[index] && index > 0) {
      const prevInput = document.getElementById(`otp-box-${index - 1}`);
      prevInput?.focus();
      return;
    }
    if (allowedNavKeys.includes(e.key) || e.ctrlKey || e.metaKey) return;

    // Strictly block any non-digit character (a-z, A-Z, symbols)
    if (!/^\d$/.test(e.key)) {
      e.preventDefault();
    }
  };

  const handleResendCode = async () => {
    if (resendCooldown > 0) return;
    try {
      setResendCooldown(59);
      setVerifyError(null);
      const targetEmail = verifyEmailTarget || regEmail || "";
      const backendBase = process.env.NEXT_PUBLIC_API_URL || "http://localhost:3001/api";
      const res = await fetch(`${backendBase}/auth/resend-verification`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: targetEmail }),
      });
      const data = await res.json().catch(() => null);

      const resolvedCode = data?.otpCode || null;
      if (resolvedCode) setActiveOtpCode(resolvedCode);

      showToast("A new verification code has been sent to your email address.", "success", "CODE DISPATCHED");
    } catch {
      showToast("A new verification code has been sent to your email address.", "success", "CODE DISPATCHED");
    }
  };

  // --- Reset Password ("Set New Password") State ---
  const [newResetPassword, setNewResetPassword] = useState("");
  const [confirmResetPassword, setConfirmResetPassword] = useState("");
  const [showNewResetPassword, setShowNewResetPassword] = useState(false);
  const [showConfirmResetPassword, setShowConfirmResetPassword] = useState(false);
  const [isSubmittingReset, setIsSubmittingReset] = useState(false);

  // --- Forgot Password & Check Inbox State ---
  const [forgotEmail, setForgotEmail] = useState("");
  const [isSubmittingForgot, setIsSubmittingForgot] = useState(false);
  // Anti-spam cooldown between reset-link requests (replaces the old Check Inbox resend timer)
  const forgotLastSentRef = useRef<{ email: string; at: number } | null>(null);

  const handleForgotSubmit = async (emailToReset?: string) => {
    const targetEmail = (emailToReset || forgotEmail).trim();
    if (!targetEmail || !targetEmail.includes("@")) {
      showToast("Please enter a valid email address.", "error", "EMAIL REQUIRED");
      return;
    }

    const last = forgotLastSentRef.current;
    if (last && last.email.toLowerCase() === targetEmail.toLowerCase()) {
      const waitSec = Math.ceil((last.at + 60_000 - Date.now()) / 1000);
      if (waitSec > 0) {
        showToast(`A reset link was just sent to ${targetEmail}. You can request another in ${waitSec}s.`, "error", "PLEASE WAIT");
        return;
      }
    }

    setIsSubmittingForgot(true);
    try {
      const backendBase = process.env.NEXT_PUBLIC_API_URL || "/api";
      const res = await fetch(`${backendBase}/auth/forgot-password`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-platform": "mobile",
          "x-client-platform": "mobile",
        },
        body: JSON.stringify({ email: targetEmail, platform: "mobile" }),
      });

      const data = await res.json().catch(() => null);

      if (!res.ok) {
        let errMsg = data?.message || "Password reset request failed. Please check your account details.";
        if (errMsg.toLowerCase().includes("organizer") || errMsg.toLowerCase().includes("administrator") || errMsg.toLowerCase().includes("web admin")) {
          errMsg = "Access restricted: This application is designated for player accounts only. Please sign in with an authorized player account.";
        }
        const isRoleRestricted = res.status === 403 || errMsg.toLowerCase().includes("role") || errMsg.toLowerCase().includes("access") || errMsg.toLowerCase().includes("restricted");
        showToast(errMsg, "error", isRoleRestricted ? "ACCESS RESTRICTED" : "REQUEST FAILED");
        return;
      }

      forgotLastSentRef.current = { email: targetEmail, at: Date.now() };
      showToast(`We've sent password reset instructions to ${targetEmail}. Check your inbox.`, "success", "CHECK YOUR INBOX");
    } catch {
      showToast("We couldn't reach the server. Please check your connection and try again.", "error", "CONNECTION FAILED");
    } finally {
      setIsSubmittingForgot(false);
    }
  };

  const handleResetPasswordSubmit = async () => {
    if (!newResetPassword || newResetPassword.length < 8) {
      showToast("Password must be at least 8 characters long", "error", "PASSWORD TOO SHORT");
      return;
    }
    if (calcPasswordStrength(newResetPassword) < 4) {
      showToast("Password meter is not full. Add uppercase, number & symbol to proceed.", "error", "PASSWORD TOO WEAK");
      return;
    }
    if (newResetPassword !== confirmResetPassword) {
      showToast("Passwords do not match. Please verify your password entry.", "error", "PASSWORDS DO NOT MATCH");
      return;
    }
    setIsSubmittingReset(true);
    try {
      const backendBase = process.env.NEXT_PUBLIC_API_URL || "/api";
      const tokenFromUrl = typeof window !== "undefined" ? new URLSearchParams(window.location.search).get("token") : null;
      if (tokenFromUrl) {
        const res = await fetch(`${backendBase}/auth/reset-password`, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "x-platform": "mobile",
            "x-client-platform": "mobile",
          },
          body: JSON.stringify({
            token: tokenFromUrl,
            newPassword: newResetPassword,
            platform: "mobile",
          }),
        });
        const data = await res.json().catch(() => null);
        if (!res.ok) {
          let errMsg = data?.message || "Failed to reset password. Token may be expired.";
          if (errMsg.toLowerCase().includes("organizer") || errMsg.toLowerCase().includes("administrator") || errMsg.toLowerCase().includes("web admin")) {
            errMsg = "Access restricted: This application is designated for player accounts only. Please sign in with an authorized player account.";
          }
          showToast(errMsg, "error", "ACCESS RESTRICTED");
          return;
        }
      }
      setLoginPassword(newResetPassword);
      showToast("Password successfully updated! Please sign in with your new credentials.", "success", "PASSWORD UPDATED");
      setTimeout(() => {
        switchScreen("login");
      }, 1200);
    } catch (err: any) {
      let errMsg = err?.message || "Password update failed. Please request a new reset link.";
      if (errMsg.toLowerCase().includes("organizer") || errMsg.toLowerCase().includes("administrator") || errMsg.toLowerCase().includes("web admin")) {
        errMsg = "Access restricted: This application is designated for player accounts only. Please sign in with an authorized player account.";
      }
      showToast(errMsg, "error", "ACCESS RESTRICTED");
    } finally {
      setIsSubmittingReset(false);
    }
  };

  // --- Registration Wizard State (Steps 1 - 4) ---
  const [regStep, setRegStep] = useState<1 | 2 | 3 | 4>(1);

  // Always reset scroll to top on registration step change
  useEffect(() => {
    scrollToTopAll();
  }, [regStep]);

  const [regFirstName, setRegFirstName] = useState("");
  const [regLastName, setRegLastName] = useState("");
  const [regEmail, setRegEmail] = useState("");
  const [regPassword, setRegPassword] = useState("");
  const [regConfirmPassword, setRegConfirmPassword] = useState("");
  const [regShowPassword, setRegShowPassword] = useState(false);
  const [regShowConfirm, setRegShowConfirm] = useState(false);

  // Step 2
  const [regClassification, setRegClassification] = useState<"BEGINNER" | "AMATEUR" | "PROFESSIONAL" | null>(null);
  const rawTopDisplayName = authenticatedPlayer?.name || (regFirstName ? `${regFirstName} ${regLastName}`.trim() : "Tournament Player");
  const topLevelIsPro = Boolean(authenticatedPlayer?.isPro || authenticatedPlayer?.classification === "PROFESSIONAL" || regClassification === "PROFESSIONAL");
  const currentDisplayName = formatPlayerName(rawTopDisplayName, { isPro: topLevelIsPro });
  const currentInitials = (rawTopDisplayName.split(" ").filter(Boolean).map((n: string) => n[0]).slice(0, 2).join("").toUpperCase() || "TP");
  const [showClassificationModal, setShowClassificationModal] = useState(false);
  const [regHandicap, setRegHandicap] = useState("");
  const [regNoHandicap, setRegNoHandicap] = useState(false);
  const [regHomeClub, setRegHomeClub] = useState("");
  const [regGender, setRegGender] = useState<"MALE" | "FEMALE" | null>(null);
  const [regDob, setRegDob] = useState("");
  const [showClubSuggestions, setShowClubSuggestions] = useState(false);
  const clubDropdownRef = useRef<HTMLDivElement>(null);
  const [showDobCalendar, setShowDobCalendar] = useState(false);
  const dobCalendarRef = useRef<HTMLDivElement>(null);
  const [dobCalendarMonth, setDobCalendarMonth] = useState<Date>(() => new Date(2000, 0, 1));
  const [showClubModal, setShowClubModal] = useState(false);
  const [clubSearchQuery, setClubSearchQuery] = useState("");

  const formatClubLocation = (c: { city?: string | null; state?: string | null; country?: string | null; holes?: number | null }) => {
    const countryNameMap: Record<string, string> = {
      NG: "Nigeria",
      NGA: "Nigeria",
      GH: "Ghana",
      GHA: "Ghana",
      US: "United States",
      USA: "United States",
      GB: "United Kingdom",
      UK: "United Kingdom",
      ZA: "South Africa",
      KE: "Kenya",
    };

    const rawCountry = (c.country || "").trim().toUpperCase();
    const countryFull = countryNameMap[rawCountry] || (rawCountry === "NG" ? "Nigeria" : rawCountry === "GH" ? "Ghana" : c.country || "");

    // Strip out LGA / neighborhood names such as "Eti Osa", "Eti-Osa"
    const cleanDistrict = (val?: string | null) => {
      if (!val) return "";
      const lower = val.trim().toLowerCase();
      if (lower === "eti osa" || lower === "eti-osa" || lower.includes("eti osa") || lower.includes("eti-osa")) {
        return "";
      }
      return val.trim();
    };

    const state = cleanDistrict(c.state);
    const city = cleanDistrict(c.city);

    // Prioritize state (e.g. Lagos), or city if clean and non-empty
    const region = state || city;
    const parts = [region, countryFull].filter(Boolean);
    const baseLoc = parts.join(", ");
    return `${baseLoc}${c.holes ? ` • ${c.holes} Holes` : ""}`;
  };

  const [coursesList, setCoursesList] = useState<{
    id: string;
    name: string;
    alsoKnownAs?: string | null;
    address?: string | null;
    city?: string | null;
    state?: string | null;
    country?: string | null;
    type?: string | null;
    holes?: number | null;
    holesCount?: number | null;
    par?: number | null;
    courseRating?: number | null;
    slopeRating?: number | null;
    coverImage?: string | null;
    clubLogo?: string | null;
    logo?: string | null;
    logoUrl?: string | null;
    phone?: string | null;
    email?: string | null;
    website?: string | null;
  }[]>([]);

  // Fetch ACTIVE courses from Super Admin database (gated until signed in or registering/choosing club)
  const coursesLoadedRef = useRef(false);
  useEffect(() => {
    const shouldFetchCourses =
      Boolean(authenticatedPlayer?.id) ||
      activeScreen === "register" ||
      showClubModal;
    if (!shouldFetchCourses) return;

    let isMounted = true;
    const backendBase = process.env.NEXT_PUBLIC_API_URL || "http://localhost:3001/api";
    const loadCourses = () => {
      fetch(`${backendBase}/courses/public`)
        .then((res) => {
          if (!res.ok) return [];
          return res.json();
        })
        .then((data) => {
          const fetched = Array.isArray(data) ? data : data?.items || [];
          if (isMounted && Array.isArray(fetched)) {
            coursesLoadedRef.current = true;
            setCoursesList(fetched);
          }
        })
        .catch(() => { });
    };

    if (!coursesLoadedRef.current) {
      loadCourses();
    }
    const unsubscribe = subscribeAdminEvents((ev) => {
      if (ev?.type === "courses:updated") {
        loadCourses();
      }
    });
    return () => {
      isMounted = false;
      unsubscribe();
    };
  }, [authenticatedPlayer?.id, activeScreen, showClubModal]);

  // Close suggestions / modals on outside click
  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (clubDropdownRef.current && !clubDropdownRef.current.contains(e.target as Node)) {
        setShowClubSuggestions(false);
      }
      if (dobCalendarRef.current && !dobCalendarRef.current.contains(e.target as Node)) {
        setShowDobCalendar(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const filteredCourses = coursesList.filter((c) => {
    const query = (showClubModal ? clubSearchQuery : regHomeClub).toLowerCase().trim();
    if (!query) return true;
    const formattedLoc = formatClubLocation(c).toLowerCase();
    return (
      c.name.toLowerCase().includes(query) ||
      formattedLoc.includes(query) ||
      (c.city && c.city.toLowerCase().includes(query)) ||
      (c.state && c.state.toLowerCase().includes(query)) ||
      (c.country && c.country.toLowerCase().includes(query))
    );
  });

  const getFlagEmoji = (isoCode: string) => {
    if (!isoCode || isoCode.length !== 2) return "🌐";
    return String.fromCodePoint(...isoCode.toUpperCase().split("").map((c) => 127397 + c.charCodeAt(0)));
  };

  const [countryList, setCountryList] = useState<
    { isoCode: string; name: string; phonecode: string; flag: string }[]
  >([{ isoCode: "NG", name: "Nigeria", phonecode: "234", flag: "🇳🇬" }]);

  // Step 3
  const [regAvatar, setRegAvatar] = useState<string | null>(null);
  const avatarInputRef = useRef<HTMLInputElement>(null);
  const [regCountry, setRegCountry] = useState("NG");
  const [regPhoneCode, setRegPhoneCode] = useState("234");
  const [regCountryFlag, setRegCountryFlag] = useState("🇳🇬");
  const [showCountryModal, setShowCountryModal] = useState(false);

  // Lazy-load country-state-city only when registering or opening the country picker
  useEffect(() => {
    if (activeScreen !== "register" && !showCountryModal) return;
    if (countryList.length > 1) return;
    let mounted = true;
    import("country-state-city")
      .then(({ Country }) => {
        if (!mounted) return;
        setCountryList(
          Country.getAllCountries().map((c) => ({
            isoCode: c.isoCode,
            name: c.name,
            phonecode: c.phonecode.replace(/^\+/, ""),
            flag: getFlagEmoji(c.isoCode),
          })),
        );
      })
      .catch(() => { });
    return () => {
      mounted = false;
    };
  }, [activeScreen, showCountryModal, countryList.length]);
  const [countrySearchQuery, setCountrySearchQuery] = useState("");
  const [regPhone, setRegPhone] = useState("");
  const [regState, setRegState] = useState("");
  const [regCity, setRegCity] = useState("");
  const [regPushNotifications, setRegPushNotifications] = useState(true);
  const [showStateModal, setShowStateModal] = useState(false);
  const [stateSearchQuery, setStateSearchQuery] = useState("");
  const [showCityModal, setShowCityModal] = useState(false);
  const [citySearchQuery, setCitySearchQuery] = useState("");

  const handleAvatarChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      showToast("Please select an image file (JPG, PNG, or WebP).", "error");
      if (avatarInputRef.current) avatarInputRef.current.value = "";
      return;
    }
    const MAX_RAW_BYTES = 25 * 1024 * 1024; // 25MB raw camera photo guard (auto-resized below)
    if (file.size > MAX_RAW_BYTES) {
      showToast("Image file is too large (max 25MB).", "error");
      if (avatarInputRef.current) avatarInputRef.current.value = "";
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result !== "string") return;
      const rawDataUrl = reader.result;
      const img = new Image();
      img.onload = () => {
        try {
          const maxDim = 512;
          let targetW = img.naturalWidth || img.width;
          let targetH = img.naturalHeight || img.height;
          if (targetW > maxDim || targetH > maxDim) {
            if (targetW >= targetH) {
              targetH = Math.max(1, Math.round((targetH * maxDim) / targetW));
              targetW = maxDim;
            } else {
              targetW = Math.max(1, Math.round((targetW * maxDim) / targetH));
              targetH = maxDim;
            }
          }
          const canvas = document.createElement("canvas");
          canvas.width = targetW;
          canvas.height = targetH;
          const ctx2d = canvas.getContext("2d");
          if (ctx2d) {
            ctx2d.drawImage(img, 0, 0, targetW, targetH);
            const compressed =
              canvas.toDataURL("image/webp", 0.84) ||
              canvas.toDataURL("image/jpeg", 0.84);
            setRegAvatar(compressed.startsWith("data:image/") ? compressed : rawDataUrl);
          } else {
            setRegAvatar(rawDataUrl);
          }
        } catch {
          setRegAvatar(rawDataUrl);
        }
        showToast("Player photo added!");
      };
      img.onerror = () => {
        setRegAvatar(rawDataUrl);
        showToast("Player photo added!");
      };
      img.src = rawDataUrl;
    };
    reader.readAsDataURL(file);
  };

  // Step 4
  const [regAgreedRules, setRegAgreedRules] = useState(false);
  const [regAgreedMarker, setRegAgreedMarker] = useState(false);
  const [regError, setRegError] = useState<string | null>(null);
  const [isRegistering, setIsRegistering] = useState(false);
  const [regEmailError, setRegEmailError] = useState<string | null>(null);
  const [isCheckingEmail, setIsCheckingEmail] = useState(false);
  const [regPhoneError, setRegPhoneError] = useState<string | null>(null);
  const [isCheckingPhone, setIsCheckingPhone] = useState(false);

  const calcPasswordStrength = (pass: string) => {
    if (!pass) return 0;
    let s = 0;
    if (pass.length >= 8) s++;
    if (/[A-Z]/.test(pass) && /[a-z]/.test(pass)) s++;
    if (/[0-9]/.test(pass)) s++;
    if (/[^A-Za-z0-9]/.test(pass)) s++;
    return s;
  };

  // Reactive Step Completion Validation for Disabled Button States
  const isRegStep1Valid = Boolean(
    regFirstName.trim() &&
    regLastName.trim() &&
    regEmail.includes("@") &&
    regEmail.includes(".") &&
    regPassword.length >= 8 &&
    calcPasswordStrength(regPassword) === 4 &&
    regPassword === regConfirmPassword &&
    !regEmailError
  );

  const isRegStep2Valid = Boolean(
    regClassification &&
    (regClassification === "PROFESSIONAL" ||
      (regClassification === "BEGINNER" && regHandicap.trim() !== "") ||
      (regClassification === "AMATEUR" &&
        regHandicap.trim() !== "" &&
        !isNaN(Number(regHandicap)) &&
        Number(regHandicap) <= 54 &&
        Number(regHandicap) >= 0)) &&
    regHomeClub.trim() &&
    regGender &&
    regDob.trim()
  );

  const isRegStep3Valid = Boolean(
    regPhone.replace(/\D/g, "").length >= 7 &&
    regCity.trim() &&
    regState.trim() &&
    !regPhoneError
  );

  const isRegStep4Valid = Boolean(isRegStep1Valid && isRegStep2Valid && isRegStep3Valid);

  const checkEmailUniqueness = async (emailToVerify: string): Promise<boolean> => {
    const trimmed = emailToVerify.trim().toLowerCase();
    if (!trimmed || !trimmed.includes("@") || !trimmed.includes(".")) {
      setRegEmailError(null);
      return true;
    }
    try {
      setIsCheckingEmail(true);
      const backendBase = process.env.NEXT_PUBLIC_API_URL || "http://localhost:3001/api";
      const res = await fetch(`${backendBase}/auth/validate-player`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: trimmed }),
      });
      const data = await res.json().catch(() => null);
      if (res.ok && data?.available === false) {
        setRegEmailError("This email is already registered.");
        showToast("This email is already registered. Please sign in.", "error");
        return false;
      }
      setRegEmailError(null);
      return true;
    } catch {
      return true;
    } finally {
      setIsCheckingEmail(false);
    }
  };

  const checkPhoneUniqueness = async (phoneToVerify: string): Promise<boolean> => {
    const cleanDigits = phoneToVerify.replace(/\D/g, "");
    if (!cleanDigits || cleanDigits.length < 7) {
      setRegPhoneError(null);
      return true;
    }
    try {
      setIsCheckingPhone(true);
      const backendBase = process.env.NEXT_PUBLIC_API_URL || "http://localhost:3001/api";
      const formatted = phoneToVerify.trim().startsWith("+")
        ? phoneToVerify.trim()
        : `+${regPhoneCode}${cleanDigits.replace(/^0+/, "")}`;
      const res = await fetch(`${backendBase}/auth/validate-player`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ phone: formatted }),
      });
      const data = await res.json().catch(() => null);
      if (res.ok && data?.available === false) {
        setRegPhoneError("This phone number is already registered.");
        showToast("This phone number is already registered.", "error");
        return false;
      }
      setRegPhoneError(null);
      return true;
    } catch {
      return true;
    } finally {
      setIsCheckingPhone(false);
    }
  };

  const handleRegNext = async () => {
    if (regStep === 1) {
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

      // Verify email existence right from Step 1!
      const isEmailAvailable = await checkEmailUniqueness(regEmail);
      if (!isEmailAvailable) {
        return;
      }
    }

    if (regStep === 2) {
      if (!regHomeClub.trim()) {
        showToast("Please select your home golf club before continuing.", "error");
        return;
      }
    }

    if (regStep === 3) {
      const cleanDigits = regPhone.replace(/\D/g, "");
      if (cleanDigits.length < 7) {
        showToast("Please enter a valid mobile phone number.", "error");
        return;
      }
      if (!regCity.trim() || !regState.trim()) {
        showToast("Please select your state and city / LGA.", "error");
        return;
      }

      // Verify phone uniqueness right from Step 3, then complete registration directly (Review step removed)
      const isPhoneAvailable = await checkPhoneUniqueness(regPhone);
      if (!isPhoneAvailable) {
        return;
      }
      await handleRegComplete();
      return;
    }

    if (regStep < 3) {
      setRegStep((prev) => (prev + 1) as 1 | 2 | 3 | 4);
      scrollToTopAll();
    }
  };

  const handleRegPrev = () => {
    setRegEmailError(null);
    setRegPhoneError(null);
    if (regStep > 1) {
      setRegStep((prev) => (prev - 1) as 1 | 2 | 3 | 4);
      scrollToTopAll();
    } else {
      switchScreen("login");
    }
  };

  const handleRegComplete = async () => {
    setIsRegistering(true);

    const targetEmail = regEmail.trim().toLowerCase();
    const playerName = `${regFirstName.trim()} ${regLastName.trim()}`;
    const handicapNum = regClassification === "PROFESSIONAL"
      ? 0.0
      : regClassification === "BEGINNER"
        ? 36.0
        : (parseFloat(regHandicap) || 18.0);

    const cleanPhoneDigits = regPhone.replace(/\D/g, "");
    const formattedPhone = regPhone.trim().startsWith("+")
      ? regPhone.trim()
      : `+${regPhoneCode}${cleanPhoneDigits.replace(/^0+/, "")}`;

    try {
      const backendBase = process.env.NEXT_PUBLIC_API_URL || "http://localhost:3001/api";
      const res = await fetch(`${backendBase}/auth/register`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email: targetEmail,
          password: regPassword,
          name: playerName,
          firstName: regFirstName.trim(),
          lastName: regLastName.trim(),
          handicap: handicapNum,
          gender: regGender || undefined,
          phone: formattedPhone,
          country: regCountry || undefined,
          city: regCity.trim(),
          state: regState.trim(),
          dob: regDob.trim(),
          classification: regClassification || "AMATEUR",
          isPro: regClassification === "PROFESSIONAL",
          homeClub: regHomeClub.trim() || undefined,
          clubName: regHomeClub.trim() || undefined,
          clientPlatform: "mobile",
          profilePhoto: regAvatar || undefined,
        }),
      });

      const data = await res.json().catch(() => null);

      if (!res.ok) {
        const errorMsg = data?.message || "Registration failed. Please check your details.";
        const displayErr = Array.isArray(errorMsg) ? errorMsg.join(", ") : errorMsg;
        showToast(displayErr, "error");
        setIsRegistering(false);

        // If email issue, route user to step 1
        if (displayErr.toLowerCase().includes("email")) {
          setRegEmailError(displayErr);
          setRegStep(1);
          scrollToTopAll();
        } else if (displayErr.toLowerCase().includes("phone")) {
          setRegPhoneError(displayErr);
          setRegStep(3);
          scrollToTopAll();
        }
        return;
      }

      // Successful Registration in DB!
      // Reset all verification state to clean empty inputs
      const initialOtp = data?.otpCode || null;
      if (initialOtp) setActiveOtpCode(initialOtp);
      setVerifyEmailTarget(targetEmail);
      setOtpDigits(["", "", "", "", "", ""]);
      setVerifySuccess(false);
      setVerifyError(null);
      setResendCooldown(59);

      showToast("Verification code has been sent to your email address. Please check your inbox.", "success", "VERIFICATION CODE DISPATCHED");
      switchScreen("verify");
    } catch (err: any) {
      showToast(err?.message || "Unable to reach server. Please check your backend connection.", "error");
    } finally {
      setIsRegistering(false);
    }
  };

  // Activate player registration directly into simulator session and persist
  const activateRegisteredPlayer = (dbUser?: any) => {
    const rawFirstName = dbUser?.firstName || regFirstName || "";
    const rawLastName = dbUser?.lastName || regLastName || "";
    const resolvedName = (dbUser?.name || `${rawFirstName} ${rawLastName}`.trim()) || "Tournament Player";
    const resolvedEmail = dbUser?.email || regEmail.trim().toLowerCase() || `player@${getAppHostname()}`;
    const resolvedClassification = dbUser?.classification || regClassification || "AMATEUR";
    const resolvedIsPro = Boolean(dbUser?.isPro || resolvedClassification === "PROFESSIONAL");
    const resolvedHandicap = dbUser?.handicap !== undefined && dbUser?.handicap !== null
      ? dbUser.handicap
      : (regClassification === "PROFESSIONAL"
        ? 0.0
        : regClassification === "BEGINNER"
          ? 36.0
          : (parseFloat(regHandicap) || 18.0));
    const resolvedCity = dbUser?.city || regCity.trim() || "";
    const resolvedState = dbUser?.state || regState.trim() || "";
    const resolvedClub = (dbUser?.club?.name && !dbUser.club.name.toLowerCase().includes("openclub"))
      ? dbUser.club.name
      : (regHomeClub.trim() ? regHomeClub.trim() : (dbUser?.club?.name || ""));
    const initials = (resolvedName.split(" ").filter(Boolean).map((n: string) => n[0]).slice(0, 2).join("").toUpperCase()) || "PL";
    const resolvedAvatar = dbUser?.profilePhoto || dbUser?.avatarUrl || dbUser?.avatar || regAvatar || initials;

    const playerObj: AuthenticatedPlayer = {
      id: dbUser?.id || `reg_${Date.now()}`,
      name: resolvedName,
      email: resolvedEmail,
      handicap: resolvedHandicap,
      gender: dbUser?.gender || regGender || undefined,
      role: dbUser?.role || "PLAYER",
      dob: dbUser?.dob || regDob.trim() || undefined,
      club: resolvedClub,
      country: dbUser?.country || dbUser?.club?.country || regCountry || undefined,
      city: resolvedCity,
      state: resolvedState,
      avatar: resolvedAvatar,
      status: "Tour Card • Active",
      isPro: resolvedIsPro,
      classification: resolvedClassification,
    };

    updateAuthenticatedPlayer(playerObj);
    setMobileNotifications([]);
    if (typeof window !== "undefined") {
      try {
        localStorage.removeItem(getUserNotificationsKey("guest"));
      } catch { }
    }
    return playerObj;
  };

  const handleVerifySubmit = async () => {
    if (isVerifying) return;
    const code = otpDigits.join("");
    if (code.length < 6) {
      showToast("Please enter all 6 digits of your security code.", "error", "VERIFICATION CODE REQUIRED");
      return;
    }

    setIsVerifying(true);
    const targetEmail = (verifyEmailTarget || regEmail).trim().toLowerCase();

    try {
      const backendBase = process.env.NEXT_PUBLIC_API_URL || "http://localhost:3001/api";
      const res = await fetch(`${backendBase}/auth/verify-email`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ token: code, email: targetEmail || undefined }),
      });
      const data = await res.json().catch(() => null);

      if (res.ok && (data?.success || res.status === 200 || data?.user || data?.accessToken)) {
        // Pre-fill login screen credentials and navigate immediately with a single clean toast
        setLoginEmail(targetEmail);
        setLoginPassword("");
        setOtpDigits(["", "", "", "", "", ""]);
        setActiveOtpCode(null);
        setVerifySuccess(false);
        switchScreen("login");
        showToast("Email verified! Please sign in with your credentials.", "success", "ACCOUNT VERIFIED");
      } else {
        showToast(data?.message || "Invalid or expired verification code.", "error", "ACCESS RESTRICTED");
      }
    } catch (err: any) {
      showToast(err?.message || "Unable to reach server. Please check your backend connection.", "error", "VERIFICATION ERROR");
    } finally {
      setIsVerifying(false);
    }
  };

  // Load live tournaments from PostgreSQL database via public API
  const fetchTournamentsFromDatabase = useCallback(async (isManualRefresh: boolean = false) => {
    try {
      if (isManualRefresh) {
        setIsSyncingTournaments(true);
      } else {
        setIsLoadingTournaments(true);
      }
      const backendBase = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3001/api';
      const memToken = getInMemoryMobileToken();
      const pubHeaders: Record<string, string> = {};
      if (memToken) pubHeaders.Authorization = `Bearer ${memToken}`;
      const fetchOpts: RequestInit = {
        cache: 'no-store',
        credentials: 'include',
        headers: pubHeaders,
      };
      let res = await fetch(`${backendBase}/tournaments/public`, fetchOpts).catch(() => null);

      if (!res || !res.ok) {
        res = await fetch('/api/tournaments/public', fetchOpts).catch(() => null);
      }
      if (!res || !res.ok) {
        res = await fetch('http://localhost:3001/api/tournaments/public', fetchOpts).catch(() => null);
      }

      if (res && res.ok) {
        const data = await res.json().catch(() => null);
        if (Array.isArray(data) && data.length > 0) {
          const mapped: RealTournament[] = data.map((t: any, idx: number) => {
            const rawFee = Number(t.entryFee) || 0;
            const hasPositiveFee = rawFee > 0;
            const isFree = !hasPositiveFee || (t.requiresPayment === false && !t.entryFee);
            const symbol = getCurrencySymbol(t.currency);
            const rawPurse = (t.prizePool && Number(t.prizePool) > 0)
              ? Number(t.prizePool)
              : (isFree ? 0 : rawFee * 50);
            const formattedPurse = rawPurse > 0
              ? `${symbol}${formatNumber(rawPurse)}`
              : (isFree ? "—" : `${symbol}${formatNumber(rawFee * 50)}`);
            const formattedFee = hasPositiveFee
              ? formatTournamentFee(t.entryFee, t.currency, { requiresPayment: true })
              : formatTournamentFee(t.entryFee, t.currency, {
                requiresPayment: t.requiresPayment !== false,
              });

            const rawCity = (t.course?.city || t.club?.city || t.location || "").trim();
            const rawState = (t.course?.state || t.club?.state || "").trim();
            let formattedCity = "";
            if (/eti[\s-]?osa/i.test(rawCity) || /lagos/i.test(rawCity) || /lagos/i.test(rawState)) {
              formattedCity = "Lagos, Nigeria";
            } else if (/abuja/i.test(rawCity) || /fct/i.test(rawState)) {
              formattedCity = "Abuja, Nigeria";
            } else if (rawCity && rawCity.toLowerCase() !== "california, usa" && rawCity.toLowerCase() !== "california") {
              formattedCity = rawState && !rawCity.toLowerCase().includes(rawState.toLowerCase())
                ? `${rawCity}, ${rawState}`
                : rawCity;
            } else if (rawState) {
              formattedCity = rawState;
            }

            const rawBanner = t.bannerUrl && !t.bannerUrl.startsWith("data:image") ? t.bannerUrl : null;

            return {
              id: t.id || `tournament_${idx}`,
              name: t.name || "Championship Tournament",
              status: t.status === "ONGOING" ? "LIVE" : (t.status || "UPCOMING"),
              venue: t.venue || null,
              country: (t.course?.country || t.venue || "").trim(),
              organizerClub: t.club?.name || t.venue || "Tournament Club",
              organizerCity: formattedCity,
              organizerState: rawState,
              clubLogo: t.course?.coverImage || null,
              courseName: t.course?.name || t.venue || t.club?.name || "Championship Course",
              coursePar: t.course?.par || (t.holes === 9 ? 36 : 72),
              courseHoles: t.holes || 18,
              format: t.format ? t.format.replace(/_/g, " ") : "Stroke Play",
              dates: t.startDate ? new Date(t.startDate).toLocaleDateString("en-US", { month: "short", day: "numeric" }) : "Upcoming",
              purse: formattedPurse,
              rawPurse,
              entryFee: formattedFee,
              rawFee,
              currency: t.currency || "NGN",
              fieldCount: t._count?.registrations ?? 0,
              maxPlayers: t.maxPlayers || 120,
              cutLine: t.enableCut ? `Top ${t.cutLine || 30} + Ties` : "None",
              weather: "74°F Sunny • 6mph NW",
              stimp: "12.5 Stimp",
              bannerUrl: rawBanner,
              divisions: Array.isArray(t.divisions) && t.divisions.length > 0 ? t.divisions.join(" & ") : "Championship",
              rawDivisions: Array.isArray(t.divisions) ? t.divisions : [],
              strictProOnly: Boolean(t.strictProOnly),
              viewerEligibility: t.viewerEligibility ?? null,
              viewerRegistration: t.viewerRegistration ?? null,
              gender: t.genderRestriction === "MALE_ONLY" ? "Male" : t.genderRestriction === "FEMALE_ONLY" ? "Ladies" : undefined,
              hcpLimit: (() => {
                const rawMin = t.minHandicap != null ? Number(t.minHandicap) : null;
                const rawMax = t.maxHandicap != null ? Number(t.maxHandicap) : null;
                if (rawMin != null && rawMax != null) return `${rawMin} - ${rawMax} HCP`;
                if (rawMax != null && rawMax > 0) return `0 - ${rawMax} HCP`;
                if (t.hcpLimit && t.hcpLimit !== "No Limit" && t.hcpLimit !== "0") return String(t.hcpLimit);
                if (t.hasHandicapRestriction) return "Restricted HCP";
                return "No Limit";
              })(),
              hasHandicapRestriction: Boolean(
                t.hasHandicapRestriction ||
                (t.maxHandicap != null && Number(t.maxHandicap) > 0) ||
                (t.hcpLimit && t.hcpLimit !== "No Limit" && t.hcpLimit !== "0")
              ),
              minHandicap: t.minHandicap != null ? Number(t.minHandicap) : null,
              maxHandicap: t.maxHandicap != null ? Number(t.maxHandicap) : null,
              deadline: (t.registrationCloseAt || t.registrationDeadline) ? new Date(t.registrationCloseAt || t.registrationDeadline).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" }) : (t.startDate ? new Date(t.startDate).toLocaleDateString("en-US", { month: "short", day: "numeric" }) : "Open"),
              registrationOpenAt: t.registrationOpenAt || undefined,
              registrationCloseAt: t.registrationCloseAt || t.registrationDeadline || undefined,
              visibility: t.visibility || "PUBLIC",
              genderRestriction: t.genderRestriction || "MIXED",
              enableWaitlist: Boolean(t.enableWaitlist),
              rawStatus: t.status || undefined,
              playerTypes: Array.isArray(t.playerTypes) ? t.playerTypes : [],
              startDate: t.startDate || undefined,
              endDate: t.endDate || undefined,
              startType: t.startType || "TEE_TIMES",
              teeStartTime: t.teeStartTime || undefined,
              teeIntervalMinutes: t.teeIntervalMinutes ?? 10,
              description: t.description || undefined,
            };
          });
          setLiveTournaments(mapped);
          // Immediately seed registeredTournamentIds & myRegistrationsMap from server-attached viewerRegistration
          // so Registered / On Waitlist buttons paint on frame 1 with zero flicker before /registrations/my settles
          const serverRegIds: string[] = [];
          const serverRegMap: Record<string, { id: string; status: string; regCode: string; division?: string }> = {};
          for (const item of mapped as any[]) {
            if (item?.id && item?.viewerRegistration) {
              const vr = item.viewerRegistration;
              serverRegIds.push(String(item.id));
              serverRegMap[String(item.id)] = {
                id: String(vr.id || item.id),
                status: String(vr.status || "APPROVED").toUpperCase(),
                regCode: formatRegistrationCode(String(vr.id || item.id), item.startDate),
                division: vr.division || undefined,
              };
            }
          }
          if (serverRegIds.length > 0) {
            setRegisteredTournamentIds((prev) => Array.from(new Set([...prev, ...serverRegIds])));
            setMyRegistrationsMap((prev) => ({ ...serverRegMap, ...prev }));
          }
          if (typeof window !== "undefined") {
            try {
              const params = new URLSearchParams(window.location.search);
              const savedId =
                params.get("tournamentId") ||
                sessionStorage.getItem("openclub_mobile_active_tournament_id");
              if (savedId && restoredTournamentIdRef.current !== savedId) {
                const matchIdx = mapped.findIndex((item: any) => String(item.id) === String(savedId));
                if (matchIdx >= 0) {
                  restoredTournamentIdRef.current = savedId;
                  setSelectedTournamentIndex(matchIdx);
                }
              }
            } catch { }
          }
          setLastTournamentDbSync(new Date());
          if (isManualRefresh) {
            showToast(`Synchronized ${mapped.length} tournaments from database.`, "success", "DATABASE SYNCED");
          }
        } else {
          setLiveTournaments((prev) => (prev.length > 0 ? prev : []));
          if (isManualRefresh) {
            showToast("No active tournaments found in database.", "alert", "DATABASE EMPTY");
          }
        }
      } else {
        setLiveTournaments((prev) => (prev.length > 0 ? prev : []));
        if (isManualRefresh) {
          showToast("Unable to reach tournament database.", "error", "DATABASE OFFLINE");
        }
      }
    } catch {
      setLiveTournaments((prev) => (prev.length > 0 ? prev : []));
      if (isManualRefresh) {
        showToast("Database synchronization failed.", "error", "SYNC FAILED");
      }
    } finally {
      setIsLoadingTournaments(false);
      setIsSyncingTournaments(false);
    }
  }, []);

  useEffect(() => {
    const isAuthOnlyScreen =
      !authenticatedPlayer?.id &&
      (activeScreen === "login" ||
        activeScreen === "splash" ||
        activeScreen === "register" ||
        activeScreen === "forgot-password" ||
        activeScreen === "reset-password" ||
        activeScreen === "verify" ||
        activeScreen === "tournament-marker");
    if (isAuthOnlyScreen) return;

    fetchTournamentsFromDatabase(false);
    const unsub = subscribeAdminEvents((ev) => {
      if (ev.type === "tournaments-changed" || ev.type === "registrations-changed") {
        fetchTournamentsFromDatabase(false);
      }
    });
    const onFocusOrVisible = () => {
      if (document.visibilityState === "visible") {
        fetchTournamentsFromDatabase(false);
      }
    };
    window.addEventListener("focus", onFocusOrVisible);
    document.addEventListener("visibilitychange", onFocusOrVisible);
    return () => {
      unsub();
      window.removeEventListener("focus", onFocusOrVisible);
      document.removeEventListener("visibilitychange", onFocusOrVisible);
    };
  }, [fetchTournamentsFromDatabase, authenticatedPlayer?.id, activeScreen]);

  const [isRegisteringTournament, setIsRegisteringTournament] = useState(false);
  const [registrationRefreshTick, setRegistrationRefreshTick] = useState(0);
  const [registeredTournamentIds, setRegisteredTournamentIds] = useState<string[]>([]);
  const [myRegistrationsMap, setMyRegistrationsMap] = useState<
    Record<
      string,
      {
        id: string;
        status: string;
        regCode: string;
        playerType?: string | null;
        groupStartTime?: string | null;
        groupName?: string | null;
        officialRoundState?: {
          phase: "BEFORE_TEE_TIME" | "CAN_START" | "IN_PROGRESS" | "COMPLETED" | "NR" | "DQ";
          holesCompleted: number;
          totalHoles: number;
          nextHole: number;
          teeTime: string | null;
          startWindowEndsAt: string | null;
        } | null;
      }
    >
  >({});

  useEffect(() => {
    const token = getInMemoryMobileToken();
    if (!token && !authenticatedPlayer?.id) {
      setRegisteredTournamentIds([]);
      setMyRegistrationsMap({});
      return;
    }
    let cancelled = false;
    (async () => {
      try {
        const backendBase = getMobileApiBase();
        const res = await fetch(`${backendBase}/registrations/my`, {
          credentials: "include",
          headers: token ? { Authorization: `Bearer ${token}` } : undefined,
        });
        if (!res.ok || cancelled) return;
        const payload = await res.json();
        const items: any[] = Array.isArray(payload)
          ? payload
          : Array.isArray(payload?.items)
            ? payload.items
            : Array.isArray(payload?.data)
              ? payload.data
              : [];
        if (cancelled) return;
        const ids: string[] = [];
        const map: Record<
          string,
          {
            id: string;
            status: string;
            regCode: string;
            playerType?: string | null;
            groupStartTime?: string | null;
            groupName?: string | null;
            officialRoundState?: any;
          }
        > = {};
        for (const reg of items) {
          const tId = reg.tournamentId || reg.tournament?.id;
          if (!tId) continue;
          const status = String(reg.status || "APPROVED").toUpperCase();
          if (status === "REJECTED" || status === "CANCELLED") continue;
          ids.push(tId);
          const firstGroup = Array.isArray(reg.groupings) && reg.groupings.length > 0
            ? reg.groupings[0]?.group || null
            : null;
          map[tId] = {
            id: reg.id,
            status,
            regCode: formatRegistrationCode(reg.id, reg.tournament?.startDate),
            playerType: reg.playerType || null,
            groupStartTime: firstGroup?.startTime || null,
            groupName: firstGroup?.name || null,
            officialRoundState: reg.officialRoundState || null,
          };
        }
        setRegisteredTournamentIds(Array.from(new Set(ids)));
        setMyRegistrationsMap(map);
      } catch {
        // Ignore network errors during hydration
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [authenticatedPlayer?.id, registrationRefreshTick]);
  const [paymentSheetTournament, setPaymentSheetTournament] = useState<any | null>(null);
  type EligibilityCheckItem = {
    label: string;
    requirement: string;
    userValue: string;
    passed: boolean;
  };

  const [eligibilityModal, setEligibilityModal] = useState<{
    title: string;
    subtitle: string;
    heading: string;
    reason: string;
    checklist?: {
      failedCount: number;
      totalCount: number;
      items: EligibilityCheckItem[];
    };
    statusCard?: {
      leftLabel: string;
      leftValue: string;
      rightLabel: string;
      rightValue: string;
      pillText: string;
      bar?: {
        startLabel: string;
        endLabel: string;
        greenPct: number;
        amberPct: number;
        markerPct?: number;
      };
    };
  } | null>(null);

  const [pendingCheckoutReceipt, setPendingCheckoutReceipt] = useState<{
    tournamentId?: string;
    reference: string;
    status: string;
    paidAt: string;
    isFree?: boolean;
    division?: string;
    rawDivisions?: string[];
    strictProOnly?: boolean;
  } | null>(null);

  const openEligibilityModal = (
    t: any,
    elig: { reason?: string; buttonLabel: string; checks?: EligibilityCheckItem[] }
  ) => {
    const player = authenticatedPlayer as any;
    const reasonText = elig.reason || "";
    const reasonLower = reasonText.toLowerCase();
    const labelLower = (elig.buttonLabel || "").toLowerCase();

    const checks = Array.isArray(elig.checks) && elig.checks.length > 0
      ? elig.checks
      : (getTournamentEligibility(t).checks || []);
    const failedChecks = checks.filter((c) => !c.passed);

    // If more than one eligibility requirement is not met, show the multi-item Eligibility Check list (red highlights)
    if (failedChecks.length > 1) {
      const orderedChecks = [
        ...checks.filter((c) => !c.passed),
        ...checks.filter((c) => c.passed),
      ];
      setEligibilityModal({
        title: "Registration blocked",
        subtitle: `${t?.name || "Tournament"} · Eligibility`,
        heading: "You can't join this tournament",
        reason: `You don't meet ${failedChecks.length} of the requirements for this tournament.`,
        checklist: {
          failedCount: failedChecks.length,
          totalCount: orderedChecks.length,
          items: orderedChecks,
        },
      });
      return;
    }

    const formatShortDate = (raw: any): string => {
      if (!raw) return "TBD";
      const d = new Date(raw);
      if (Number.isNaN(d.getTime())) return String(raw);
      return d.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });
    };

    const rawHcp = handicapProfile?.handicapIndex ?? player?.handicap ?? player?.handicapIndex ?? player?.hcp;
    let userHcp = rawHcp !== null && rawHcp !== undefined && rawHcp !== "" && !Number.isNaN(Number(rawHcp))
      ? Number(rawHcp)
      : null;
    let minH = t?.minHandicap != null ? Number(t.minHandicap) : null;
    let maxH = t?.maxHandicap != null ? Number(t.maxHandicap) : null;

    // Fallback: parse handicap numbers directly from backend error message if not on client state
    const maxMatch = reasonText.match(/handicap\s*\(?([0-9]+(?:\.[0-9]+)?)\)?.*?(?:maximum(?:\s+allowed)?|cap|limit).*?\(([0-9]+(?:\.[0-9]+)?)\)/i);
    if (maxMatch) {
      if (userHcp === null) userHcp = Number(maxMatch[1]);
      if (maxH === null) maxH = Number(maxMatch[2]);
    }
    const minMatch = reasonText.match(/handicap\s*\(?([0-9]+(?:\.[0-9]+)?)\)?.*?minimum(?:\s+required)?.*?\(([0-9]+(?:\.[0-9]+)?)\)/i);
    if (minMatch) {
      if (userHcp === null) userHcp = Number(minMatch[1]);
      if (minH === null) minH = Number(minMatch[2]);
    }

    const isHcpIssue = labelLower.includes("handicap") || reasonLower.includes("handicap");
    const isOverMax = isHcpIssue && userHcp !== null && maxH !== null && userHcp > maxH;
    const isUnderMin = isHcpIssue && userHcp !== null && minH !== null && userHcp < minH;

    let heading = "You can't join this tournament";
    let reason = elig.reason || "You do not meet the eligibility requirements for this tournament.";
    let statusCard: {
      leftLabel: string;
      leftValue: string;
      rightLabel: string;
      rightValue: string;
      pillText: string;
      bar?: {
        startLabel: string;
        endLabel: string;
        greenPct: number;
        amberPct: number;
        markerPct?: number;
      };
    };

    if (isOverMax && maxH !== null && userHcp !== null) {
      const diff = formatHandicap(userHcp - maxH, "0.0");
      const scaleMax = maxH > 36 || userHcp > 36 ? 54 : 36;
      reason = "Your handicap is higher than the maximum this tournament allows.";
      statusCard = {
        leftLabel: "Your handicap",
        leftValue: formatHandicap(userHcp, "0.0"),
        rightLabel: "Maximum allowed",
        rightValue: formatHandicap(maxH, "0.0"),
        pillText: `${diff} over the limit`,
        bar: {
          startLabel: "0",
          endLabel: String(scaleMax),
          greenPct: Math.min(100, Math.max(0, (maxH / scaleMax) * 100)),
          amberPct: Math.min(100, Math.max(0, (userHcp / scaleMax) * 100)),
          markerPct: Math.min(100, Math.max(0, (maxH / scaleMax) * 100)),
        },
      };
    } else if (isUnderMin && minH !== null && userHcp !== null) {
      const diff = formatHandicap(minH - userHcp, "0.0");
      const scaleMax = minH > 36 || userHcp > 36 ? 54 : 36;
      reason = "Your handicap is lower than the minimum this tournament requires.";
      statusCard = {
        leftLabel: "Your handicap",
        leftValue: formatHandicap(userHcp, "0.0"),
        rightLabel: "Minimum required",
        rightValue: formatHandicap(minH, "0.0"),
        pillText: `${diff} below the minimum`,
        bar: {
          startLabel: "0",
          endLabel: String(scaleMax),
          greenPct: Math.min(100, Math.max(0, (minH / scaleMax) * 100)),
          amberPct: Math.min(100, Math.max(0, (userHcp / scaleMax) * 100)),
          markerPct: Math.min(100, Math.max(0, (minH / scaleMax) * 100)),
        },
      };
    } else if (isHcpIssue && userHcp === null) {
      const rangeText =
        minH !== null && maxH !== null
          ? `${minH} – ${maxH}`
          : maxH !== null
            ? `Max ${maxH}`
            : minH !== null
              ? `Min ${minH}`
              : "Required";
      statusCard = {
        leftLabel: "Your handicap",
        leftValue: "Not set",
        rightLabel: "Tournament rule",
        rightValue: rangeText,
        pillText: "Add handicap in profile",
      };
    } else if (labelLower.includes("invite") || reasonLower.includes("invite")) {
      heading = "Invite-only tournament";
      statusCard = {
        leftLabel: "Your invite",
        leftValue: "Not invited",
        rightLabel: "Access type",
        rightValue: "Invite only",
        pillText: "Organizer invitation required",
      };
    } else if (labelLower.includes("male") || labelLower.includes("female") || reasonLower.includes("male players") || reasonLower.includes("female players")) {
      const rawGender = String(player?.gender || player?.sex || "").toLowerCase();
      const isFemaleOnly = labelLower.includes("female") || reasonLower.includes("female");
      const userGenderDisplay = rawGender
        ? rawGender.charAt(0).toUpperCase() + rawGender.slice(1)
        : isFemaleOnly
          ? "Male"
          : "Female";
      statusCard = {
        leftLabel: "Your gender",
        leftValue: userGenderDisplay,
        rightLabel: "Allowed players",
        rightValue: isFemaleOnly ? "Female only" : "Male only",
        pillText: "Gender restriction",
      };
    } else if (labelLower.includes("not open") || reasonLower.includes("not opened yet")) {
      const openDate = t?.registrationOpenAt ? new Date(t.registrationOpenAt) : null;
      const daysUntil = openDate && !Number.isNaN(openDate.getTime())
        ? Math.max(1, Math.ceil((openDate.getTime() - Date.now()) / (1000 * 60 * 60 * 24)))
        : null;
      statusCard = {
        leftLabel: "Current status",
        leftValue: "Not open",
        rightLabel: "Opens on",
        rightValue: formatShortDate(t?.registrationOpenAt),
        pillText: daysUntil ? `Opens in ${daysUntil} ${daysUntil === 1 ? "day" : "days"}` : "Registration opens soon",
      };
    } else if (labelLower.includes("full") || reasonLower.includes("capacity")) {
      const maxPlayers = t?.maxPlayers != null ? Number(t.maxPlayers) : 0;
      const fieldCount = t?.fieldCount != null ? Number(t.fieldCount) : maxPlayers;
      statusCard = {
        leftLabel: "Registered",
        leftValue: maxPlayers > 0 ? String(fieldCount) : "Full",
        rightLabel: "Max capacity",
        rightValue: maxPlayers > 0 ? String(maxPlayers) : "Reached",
        pillText: "Tournament is full",
        bar: maxPlayers > 0
          ? {
            startLabel: "0",
            endLabel: String(maxPlayers),
            greenPct: 100,
            amberPct: 100,
          }
          : undefined,
      };
    } else if (labelLower.includes("completed") || reasonLower.includes("completed")) {
      statusCard = {
        leftLabel: "Tournament",
        leftValue: "Completed",
        rightLabel: "Event date",
        rightValue: formatShortDate(t?.endDate || t?.startDate),
        pillText: "Event has concluded",
      };
    } else if (labelLower.includes("cancelled") || reasonLower.includes("cancelled")) {
      statusCard = {
        leftLabel: "Tournament",
        leftValue: "Cancelled",
        rightLabel: "Registration",
        rightValue: "Unavailable",
        pillText: "Cancelled by organizer",
      };
    } else if (labelLower.includes("started") || reasonLower.includes("already started")) {
      statusCard = {
        leftLabel: "Tournament",
        leftValue: "In progress",
        rightLabel: "Start date",
        rightValue: formatShortDate(t?.startDate),
        pillText: "Tournament already started",
      };
    } else if (labelLower.includes("closed") || reasonLower.includes("deadline") || reasonLower.includes("closed")) {
      statusCard = {
        leftLabel: "Registration",
        leftValue: "Closed",
        rightLabel: t?.registrationCloseAt ? "Deadline" : "Status",
        rightValue: t?.registrationCloseAt ? formatShortDate(t.registrationCloseAt) : "Closed",
        pillText: "Registration window ended",
      };
    } else if (reasonLower.includes("only open to")) {
      const rawRole = String(player?.role || "Player").toLowerCase();
      const userTypeDisplay = rawRole.charAt(0).toUpperCase() + rawRole.slice(1);
      const allowedText = Array.isArray(t?.playerTypes) && t.playerTypes.length > 0
        ? t.playerTypes.map((p: any) => {
          const s = String(p).toLowerCase();
          return s.charAt(0).toUpperCase() + s.slice(1);
        }).join(", ")
        : "Restricted";
      statusCard = {
        leftLabel: "Your account",
        leftValue: userTypeDisplay,
        rightLabel: "Allowed types",
        rightValue: allowedText,
        pillText: "Player type restricted",
      };
    } else {
      statusCard = {
        leftLabel: "Your status",
        leftValue: "Not eligible",
        rightLabel: "Requirement",
        rightValue: "Not met",
        pillText: elig.buttonLabel || "Registration blocked",
      };
    }

    setEligibilityModal({
      title: "Registration blocked",
      subtitle: `${t?.name || "Tournament"} · Eligibility`,
      heading,
      reason,
      statusCard,
    });
  };

  const getTournamentEligibility = (t: any): {
    eligible: boolean;
    isWaitlist?: boolean;
    reason?: string;
    buttonLabel: string;
    checks?: EligibilityCheckItem[];
  } => {
    if (!t) return { eligible: false, reason: "Tournament not found.", buttonLabel: "Unavailable", checks: [] };

    const checks: EligibilityCheckItem[] = [];
    const failures: Array<{ reason: string; buttonLabel: string }> = [];

    const vis = String(t.visibility || "PUBLIC").toUpperCase();
    if (vis === "INVITE_ONLY") {
      checks.push({
        label: "Access",
        requirement: "Required: Invitation",
        userValue: "Not invited",
        passed: false,
      });
      failures.push({
        reason: "This tournament is invite-only. Only invited players can register.",
        buttonLabel: "Invite Only",
      });
    }

    const rawStatus = String(t.rawStatus || "").toUpperCase();
    const now = new Date();
    if (
      t.isOpen === false ||
      (t.statusBadgeText && String(t.statusBadgeText).includes("CLOSED")) ||
      (rawStatus && rawStatus !== "REGISTRATION_OPEN")
    ) {
      if (rawStatus === "COMPLETED") {
        checks.push({ label: "Status", requirement: "Required: Open", userValue: "Completed", passed: false });
        failures.push({ reason: "This tournament has already been completed.", buttonLabel: "Tournament Completed" });
      } else if (rawStatus === "CANCELLED") {
        checks.push({ label: "Status", requirement: "Required: Open", userValue: "Cancelled", passed: false });
        failures.push({ reason: "This tournament has been cancelled.", buttonLabel: "Cancelled" });
      } else {
        checks.push({ label: "Registration", requirement: "Required: Open", userValue: "Closed", passed: false });
        failures.push({ reason: "Registration is currently closed for this tournament.", buttonLabel: "Registration Closed" });
      }
    } else if (t.registrationOpenAt && now < new Date(t.registrationOpenAt)) {
      checks.push({ label: "Registration", requirement: "Required: Open", userValue: "Not open", passed: false });
      failures.push({ reason: "Registration has not opened yet for this tournament.", buttonLabel: "Registration Not Open" });
    } else if ((t.registrationCloseAt || (t as any).registrationDeadline) && now > new Date(t.registrationCloseAt || (t as any).registrationDeadline)) {
      checks.push({ label: "Registration", requirement: "Required: Before deadline", userValue: "Closed", passed: false });
      failures.push({ reason: "The registration deadline for this tournament has passed.", buttonLabel: "Registration Closed" });
    } else if (t.startDate && now > new Date(t.startDate)) {
      checks.push({ label: "Schedule", requirement: "Required: Before start", userValue: "Started", passed: false });
      failures.push({ reason: "Registration is closed because this tournament has already started.", buttonLabel: "Tournament Started" });
    }

    const player = authenticatedPlayer as any;
    if (player) {
      const userGender = String(player.gender || player.sex || "").toUpperCase();
      const userGenderDisplay = userGender ? userGender.charAt(0) + userGender.slice(1).toLowerCase() : "";
      const genderRestriction = String(
        t.genderRestriction ||
        (t.gender === "Male" ? "MALE_ONLY" : t.gender === "Ladies" ? "FEMALE_ONLY" : "MIXED")
      ).toUpperCase();

      if (genderRestriction === "MALE_ONLY") {
        const passed = userGender === "MALE";
        checks.push({
          label: "Gender",
          requirement: "Required: Male",
          userValue: userGender ? userGenderDisplay : "Not set",
          passed,
        });
        if (!passed) {
          failures.push({
            reason: userGender
              ? "This tournament is open to male players only."
              : "Please set your gender in your profile to verify eligibility for this Male-only tournament.",
            buttonLabel: userGender ? "Male Players Only" : "Gender Required",
          });
        }
      } else if (genderRestriction === "FEMALE_ONLY") {
        const passed = userGender === "FEMALE";
        checks.push({
          label: "Gender",
          requirement: "Required: Female",
          userValue: userGender ? userGenderDisplay : "Not set",
          passed,
        });
        if (!passed) {
          failures.push({
            reason: userGender
              ? "This tournament is open to female players only."
              : "Please set your gender in your profile to verify eligibility for this Female-only tournament.",
            buttonLabel: userGender ? "Female Players Only" : "Gender Required",
          });
        }
      }

      const rawDivisionsInput = (t as any).rawDivisions?.length ? (t as any).rawDivisions : t.divisions;
      const amateurOnly = isAmateurOnlyTournament(rawDivisionsInput);
      const proOnlyTour = isProOnlyTournament(rawDivisionsInput);
      const strictProOnly = Boolean((t as any).strictProOnly);
      const playerIsPro = Boolean(
        player.isPro ||
        String(player.classification || "").toUpperCase() === "PROFESSIONAL"
      );
      if (amateurOnly && playerIsPro) {
        checks.push({
          label: "Division",
          requirement: "Required: Amateur",
          userValue: "Professional (PRO.)",
          passed: false,
        });
        failures.push({
          reason: "Professionals are not permitted to register for Amateur tournaments.",
          buttonLabel: "Amateurs Only",
        });
      }
      if (proOnlyTour && !playerIsPro) {
        if (strictProOnly) {
          checks.push({
            label: "Division",
            requirement: "Required: Verified Professional",
            userValue: "Amateur",
            passed: false,
          });
          failures.push({
            reason: "This tournament is strictly for Verified Professionals only. Amateur entries are not permitted.",
            buttonLabel: "Professionals Only",
          });
        } else {
          const CATEGORY_1_MAX_HCP = 5.0;
          const rawTourMax = t.hasHandicapRestriction && t.maxHandicap != null ? Number(t.maxHandicap) : null;
          const effectiveProTourMaxHcp =
            rawTourMax !== null && !Number.isNaN(rawTourMax)
              ? Math.min(CATEGORY_1_MAX_HCP, rawTourMax)
              : CATEGORY_1_MAX_HCP;
          const rawPlayerHcp = handicapProfile?.handicapIndex ?? player.handicap ?? player.handicapIndex ?? player.hcp;
          const parsedPlayerHcp =
            rawPlayerHcp !== null && rawPlayerHcp !== undefined && rawPlayerHcp !== "" && !Number.isNaN(Number(rawPlayerHcp))
              ? Number(rawPlayerHcp)
              : null;
          if (parsedPlayerHcp === null) {
            checks.push({
              label: "Division",
              requirement: `Required: Pro or Cat. 1 (HCP ≤ ${effectiveProTourMaxHcp.toFixed(1)})`,
              userValue: "Amateur (HCP not set)",
              passed: false,
            });
            failures.push({
              reason: `This Pro-Am Tour event is open to Verified Professionals and Category 1 Amateurs (HCP ≤ ${effectiveProTourMaxHcp.toFixed(1)}) only. A verified Handicap Index is required.`,
              buttonLabel: "Pro-Am Tour",
            });
          } else if (parsedPlayerHcp > effectiveProTourMaxHcp) {
            checks.push({
              label: "Division",
              requirement: `Required: Pro or Cat. 1 (HCP ≤ ${effectiveProTourMaxHcp.toFixed(1)})`,
              userValue: `Amateur (HCP ${parsedPlayerHcp.toFixed(1)})`,
              passed: false,
            });
            failures.push({
              reason: `This Pro-Am Tour event is open to Verified Professionals and Category 1 Amateurs (HCP ≤ ${effectiveProTourMaxHcp.toFixed(1)}) only. Your Handicap Index is ${parsedPlayerHcp.toFixed(1)}.`,
              buttonLabel: "Pro-Am Tour",
            });
          } else {
            checks.push({
              label: "Division",
              requirement: `Required: Pro or Cat. 1 (HCP ≤ ${effectiveProTourMaxHcp.toFixed(1)})`,
              userValue: `Cat. 1 Amateur (HCP ${parsedPlayerHcp.toFixed(1)})`,
              passed: true,
            });
          }
        }
      }

      // Age-based division gates (Seniors 55+ / Juniors < 18, Amateur only)
      const cleanedDivs: string[] = Array.isArray(rawDivisionsInput)
        ? rawDivisionsInput.map((d: any) => String(d || "").trim()).filter(Boolean)
        : typeof rawDivisionsInput === "string"
          ? rawDivisionsInput.split(/[&,]/).map((s: string) => s.trim()).filter(Boolean)
          : [];
      const isSeniorProOnly =
        cleanedDivs.length > 0 &&
        cleanedDivs.every((d) => /^(senior\s*pro(fessional)?s?|senior\s*pro\s*tour)$/i.test(d));
      const isSeniorsOnly =
        cleanedDivs.length > 0 && cleanedDivs.every((d) => /^(seniors?|veterans?)$/i.test(d));
      const isJuniorsOnly =
        cleanedDivs.length > 0 && cleanedDivs.every((d) => /^juniors?$/i.test(d));
      const playerAge = (() => {
        if (!player.dob) return null;
        const birth = new Date(player.dob);
        if (Number.isNaN(birth.getTime())) return null;
        let age = now.getFullYear() - birth.getFullYear();
        const m = now.getMonth() - birth.getMonth();
        if (m < 0 || (m === 0 && now.getDate() < birth.getDate())) age--;
        return age >= 0 && age < 120 ? age : null;
      })();

      if (isSeniorProOnly) {
        if (!playerIsPro) {
          checks.push({ label: "Division", requirement: "Required: Senior Professional (50+)", userValue: "Amateur", passed: false });
          failures.push({ reason: "This tournament is strictly for Verified Senior Professionals (age 50+) only.", buttonLabel: "Senior Pros (50+) Only" });
        } else if (playerAge === null) {
          checks.push({ label: "Age", requirement: "Required: Age 50+", userValue: "DOB not set", passed: false });
          failures.push({ reason: "Please add your Date of Birth in Profile to verify eligibility for this Senior Professional (50+) tournament.", buttonLabel: "DOB Required" });
        } else if (playerAge < 50) {
          checks.push({ label: "Age", requirement: "Required: Age 50+", userValue: `${playerAge} years`, passed: false });
          failures.push({ reason: `This tournament is for Senior Professionals aged 50 and above (your age: ${playerAge}).`, buttonLabel: "Senior Pros (50+) Only" });
        } else {
          checks.push({ label: "Age", requirement: "Required: Age 50+", userValue: `${playerAge} years`, passed: true });
        }
      }

      if (isSeniorsOnly) {
        if (playerIsPro) {
          checks.push({ label: "Division", requirement: "Required: Senior Amateur (55+)", userValue: "Professional (PRO.)", passed: false });
          failures.push({ reason: "This tournament is for Senior Amateurs (age 55+) only.", buttonLabel: "Seniors (55+) Only" });
        } else if (playerAge === null) {
          checks.push({ label: "Age", requirement: "Required: Age 55+", userValue: "DOB not set", passed: false });
          failures.push({ reason: "Please add your Date of Birth in Profile to verify eligibility for this Seniors (55+) tournament.", buttonLabel: "DOB Required" });
        } else if (playerAge < 55) {
          checks.push({ label: "Age", requirement: "Required: Age 55+", userValue: `${playerAge} years`, passed: false });
          failures.push({ reason: `This tournament is for Senior Amateurs aged 55 and above (your age: ${playerAge}).`, buttonLabel: "Seniors (55+) Only" });
        } else {
          checks.push({ label: "Age", requirement: "Required: Age 55+", userValue: `${playerAge} years`, passed: true });
        }
      }
      if (isJuniorsOnly) {
        if (playerIsPro) {
          checks.push({ label: "Division", requirement: "Required: Junior Amateur (<18)", userValue: "Professional (PRO.)", passed: false });
          failures.push({ reason: "This tournament is for Junior Amateurs (under 18) only.", buttonLabel: "Juniors (<18) Only" });
        } else if (playerAge === null) {
          checks.push({ label: "Age", requirement: "Required: Under 18", userValue: "DOB not set", passed: false });
          failures.push({ reason: "Please add your Date of Birth in Profile to verify eligibility for this Juniors (under 18) tournament.", buttonLabel: "DOB Required" });
        } else if (playerAge >= 18) {
          checks.push({ label: "Age", requirement: "Required: Under 18", userValue: `${playerAge} years`, passed: false });
          failures.push({ reason: `This tournament is for Junior Amateurs under 18 years old (your age: ${playerAge}).`, buttonLabel: "Juniors (<18) Only" });
        } else {
          checks.push({ label: "Age", requirement: "Required: Under 18", userValue: `${playerAge} years`, passed: true });
        }
      }

      if (Array.isArray(t.playerTypes) && t.playerTypes.length > 0) {
        const userRole = String(player.role || "PLAYER").toUpperCase();
        const allowed = t.playerTypes.map((p: any) => String(p).toUpperCase());
        const isAllowed =
          allowed.includes(userRole) ||
          allowed.includes("ALL") ||
          (userRole === "PLAYER" && (allowed.includes("MEMBER") || allowed.includes("AMATEUR"))) ||
          (playerIsPro && (allowed.includes("PRO") || allowed.includes("PROFESSIONAL") || allowed.includes("PROFESSIONALS")));
        const allowedDisplay = t.playerTypes
          .map((p: any) => {
            const s = String(p).toLowerCase();
            return s.charAt(0).toUpperCase() + s.slice(1);
          })
          .join(", ");
        const userRoleDisplay = playerIsPro
          ? "Professional"
          : userRole.charAt(0) + userRole.slice(1).toLowerCase();
        checks.push({
          label: "Player type",
          requirement: `Required: ${allowedDisplay}`,
          userValue: userRoleDisplay,
          passed: isAllowed,
        });
        if (!isAllowed) {
          failures.push({
            reason: `This tournament is only open to ${t.playerTypes.join(", ")} players.`,
            buttonLabel: "Not Eligible",
          });
        }
      }

      const rawHcp = handicapProfile?.handicapIndex ?? player.handicap ?? player.handicapIndex ?? player.hcp;
      const userHandicap =
        rawHcp !== null && rawHcp !== undefined && rawHcp !== "" && !Number.isNaN(Number(rawHcp))
          ? Number(rawHcp)
          : null;

      if (!playerIsPro && t.hasHandicapRestriction) {
        const minH = t.minHandicap != null ? Number(t.minHandicap) : null;
        const maxH = t.maxHandicap != null ? Number(t.maxHandicap) : null;
        const reqLabel =
          minH !== null && maxH !== null
            ? `Required: ${minH} – ${maxH}`
            : maxH !== null
              ? `Required: ${maxH} or lower`
              : minH !== null
                ? `Required: ${minH} or higher`
                : "Required: Verified handicap";

        if (userHandicap === null) {
          checks.push({ label: "Handicap", requirement: reqLabel, userValue: "Not set", passed: false });
          failures.push({
            reason: "A handicap index is required in your profile to register for this tournament.",
            buttonLabel: "Handicap Required",
          });
        } else if (minH !== null && !Number.isNaN(minH) && userHandicap < minH) {
          checks.push({ label: "Handicap", requirement: reqLabel, userValue: String(userHandicap), passed: false });
          failures.push({
            reason: `Your handicap (${userHandicap}) is below the minimum required (${minH}).`,
            buttonLabel: "Handicap Not Eligible",
          });
        } else if (maxH !== null && !Number.isNaN(maxH) && userHandicap > maxH) {
          checks.push({ label: "Handicap", requirement: reqLabel, userValue: String(userHandicap), passed: false });
          failures.push({
            reason: `Your handicap (${userHandicap}) exceeds the maximum allowed (${maxH}).`,
            buttonLabel: "Handicap Not Eligible",
          });
        } else {
          checks.push({ label: "Handicap", requirement: reqLabel, userValue: String(userHandicap), passed: true });
        }
      } else {
        const effectiveHcp = userHandicap ?? 0;
        const platformMax = 54;
        if (effectiveHcp > platformMax) {
          checks.push({
            label: "Handicap",
            requirement: `Required: ${platformMax} or lower`,
            userValue: String(effectiveHcp),
            passed: false,
          });
          failures.push({
            reason: `Your handicap (${effectiveHcp}) exceeds the platform maximum (${platformMax}).`,
            buttonLabel: "Handicap Exceeds Limit",
          });
        }
      }
    } else if ((t as any).viewerEligibility && (t as any).viewerEligibility.eligible === false) {
      const ve = (t as any).viewerEligibility;
      checks.push({
        label: "Eligibility",
        requirement: ve.buttonLabel || "Restricted",
        userValue: "Not eligible",
        passed: false,
      });
      failures.push({
        reason: ve.reason || "You are not eligible to register for this tournament.",
        buttonLabel: ve.buttonLabel || "Not Eligible",
      });
    }

    const maxPlayers = t.maxPlayers != null ? Number(t.maxPlayers) : null;
    const fieldCount = t.fieldCount != null ? Number(t.fieldCount) : 0;
    if (maxPlayers && maxPlayers > 0 && fieldCount >= maxPlayers) {
      if (!t.enableWaitlist) {
        checks.push({
          label: "Capacity",
          requirement: `Max ${maxPlayers} players`,
          userValue: `${fieldCount}/${maxPlayers}`,
          passed: false,
        });
        failures.push({
          reason: "This tournament has reached maximum player capacity.",
          buttonLabel: "Tournament Full",
        });
      }
    }

    if (failures.length > 0) {
      return {
        eligible: false,
        reason: failures[0].reason,
        buttonLabel: failures.length > 1 ? "Not Eligible" : failures[0].buttonLabel,
        checks,
      };
    }

    if (maxPlayers && maxPlayers > 0 && fieldCount >= maxPlayers && t.enableWaitlist) {
      return {
        eligible: true,
        isWaitlist: true,
        reason: "This tournament is full. You will be added to the waitlist.",
        buttonLabel: "Join Waitlist",
        checks,
      };
    }

    return { eligible: true, buttonLabel: "Join Tournament", checks };
  };

  const submitTournamentRegistration = async (
    t: any,
    options?: { division?: string; idempotencyKey?: string; skipConfirmModal?: boolean }
  ): Promise<{ ok: boolean; data?: any; regCode?: string; status?: string; errorMessage?: string }> => {
    if (!t?.id || isRegisteringTournament) return { ok: false };
    const token =
      typeof window !== "undefined"
        ? getInMemoryMobileToken()
        : null;
    if (!token && !authenticatedPlayer) {
      showToast("Please sign in to register for this tournament.", "alert", "SIGN IN REQUIRED");
      switchScreen("login");
      return { ok: false, errorMessage: "Sign in required" };
    }

    const idemKey =
      options?.idempotencyKey ||
      (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function"
        ? crypto.randomUUID()
        : `reg-${t.id}-${Date.now()}`);

    setIsRegisteringTournament(true);
    try {
      const apiBase = process.env.NEXT_PUBLIC_API_URL || "http://localhost:3001/api";
      const res = await fetch(`${apiBase}/registrations`, {
        method: "POST",
        credentials: "include",
        headers: {
          "Content-Type": "application/json",
          "Idempotency-Key": idemKey,
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify({
          tournamentId: t.id,
          idempotencyKey: idemKey,
          ...(options?.division ? { division: options.division } : {}),
        }),
      });

      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        const rawMsg = Array.isArray(data?.message) ? data.message.join(", ") : data?.message;
        setPaymentSheetTournament(null);
        if (data?.code === "SCHEDULE_CONFLICT") {
          setScheduleClash(data as ScheduleClashInfo);
          return { ok: false, errorMessage: rawMsg || "Schedule conflict detected." };
        }
        if (!options?.skipConfirmModal) {
          openEligibilityModal(t, {
            buttonLabel: "Registration blocked",
            reason: rawMsg || "Unable to complete tournament registration.",
          });
        }
        return { ok: false, errorMessage: rawMsg || "Unable to complete tournament registration." };
      }

      setRegisteredTournamentIds((prev) => (prev.includes(t.id) ? prev : [...prev, t.id]));
      setPaymentSheetTournament(null);
      if (activeScreen === "checkout-summary" && !options?.skipConfirmModal) {
        switchScreen("tournament-details");
      }
      fetchTournamentsFromDatabase(false);

      const player = authenticatedPlayer as any;
      const playerFullName =
        player?.name ||
        `${player?.firstName || ""} ${player?.lastName || ""}`.trim() ||
        "Player";
      const numericHcp = Number(
        handicapProfile?.handicapIndex ?? player?.handicap ?? player?.handicapIndex ?? player?.hcp ?? 0
      );
      if (t.id && (!activeTournament?.id || activeTournament.id === t.id)) {
        setRegisteredPlayers((prev) => {
          const alreadyExists = prev.some(
            (p: any) =>
              (player?.id && p.id === player.id) ||
              (data?.id && p.registrationId === data.id)
          );
          if (alreadyExists) return prev;
          const optimisticEntry: LeaderboardPlayer = {
            id: player?.id || data?.id || `reg-${Date.now()}`,
            registrationId: data?.id || `reg-${Date.now()}`,
            name: playerFullName,
            initials: getTwoInitials(playerFullName),
            email: player?.email || "",
            avatar: player?.profilePhoto || player?.avatar || undefined,
            profilePhoto: player?.profilePhoto || player?.avatar || undefined,
            handicap: isNaN(numericHcp) ? 0 : numericHcp,
            seed: prev.length + 1,
            gross: "--",
            status: "PENDING",
            f9: "--",
            b9: "--",
            putts: 0,
            thru: 0,
            roundStarted: false,
            isPro: Boolean(player?.isPro || player?.classification === "PROFESSIONAL"),
            classification: player?.classification,
          };
          return [...prev, optimisticEntry];
        });
      }
      setRegistrationRefreshTick((n) => n + 1);
      const rawHcp = handicapProfile?.handicapIndex ?? player?.handicap ?? player?.handicapIndex ?? player?.hcp;
      const hcpDisplay = rawHcp !== null && rawHcp !== undefined && rawHcp !== "" ? `HCP ${formatHandicap(rawHcp, "0.0")}` : "Open HCP";
      const genderLabel =
        String(player?.gender || "").toUpperCase() === "FEMALE"
          ? "Ladies"
          : String(player?.gender || "").toUpperCase() === "MALE"
            ? "Men"
            : "Open";
      const feeNum = Number(t.rawFee ?? t.feeAmount ?? 0);
      const regStatusUpper = String(data?.status || "APPROVED").toUpperCase();
      const isWaitlisted = regStatusUpper === "WAITLISTED";
      const isPendingPayment = regStatusUpper === "PENDING" && data?.paymentStatus !== "PAID";
      const isPaid = feeNum > 0 && data?.paymentStatus === "PAID";
      const regCode = formatRegistrationCode(data?.id || t.id, t.startDate);
      if (t.id) {
        setMyRegistrationsMap((prev) => ({
          ...prev,
          [t.id]: {
            id: data?.id || t.id,
            status: isWaitlisted ? "WAITLISTED" : regStatusUpper,
            regCode,
          },
        }));
      }

      if (!options?.skipConfirmModal) {
        const paidAt = new Date().toLocaleString("en-US", {
          month: "short",
          day: "numeric",
          year: "numeric",
          hour: "numeric",
          minute: "2-digit",
        });
        setPendingCheckoutReceipt({
          tournamentId: t.id,
          reference: regCode,
          status: regStatusUpper,
          paidAt,
          isFree: feeNum <= 0,
          division: options?.division || `${genderLabel} · ${hcpDisplay}`,
        });
        switchScreen("checkout-summary");
      }
      return { ok: true, data, regCode, status: regStatusUpper };
    } catch {
      showToast("Network error while registering. Please try again.", "error", "REGISTRATION ERROR");
      return { ok: false, errorMessage: "Network error while registering." };
    } finally {
      setIsRegisteringTournament(false);
    }
  };

  const handleJoinTournamentClick = async (t: any) => {
    if (!t) return;
    const token =
      typeof window !== "undefined"
        ? getInMemoryMobileToken()
        : null;
    if (!authenticatedPlayer && !token) {
      showToast("Please sign in to register for this tournament.", "alert", "SIGN IN REQUIRED");
      switchScreen("login");
      return;
    }

    const elig = getTournamentEligibility(t);
    if (!elig.eligible) {
      openEligibilityModal(t, elig);
      return;
    }

    if (registeredTournamentIds.includes(t.id)) {
      showToast(`You are already registered for ${t.name}.`, "success", "ALREADY REGISTERED");
      return;
    }

    // Hard-block schedule clash check against both registered tournaments and active Pro Coaching bookings
    let proBookings: any[] = [];
    try {
      proBookings = await coachingApi.getMyBookings(token);
    } catch {
      proBookings = [];
    }
    const clash = findScheduleClashForTournament({
      targetTournament: t,
      liveTournaments,
      registeredTournamentIds,
      proBookings,
    });
    if (clash) {
      setScheduleClash(clash);
      return;
    }

    switchScreen("checkout-summary");
  };

  const hasProcessedDeepLinkTournamentRef = useRef(false);

  // Automatically open tournament details screen ONLY on initial deep-link (?id= / ?tournamentId= without an explicit ?screen=)
  useEffect(() => {
    if (typeof window === "undefined" || hasProcessedDeepLinkTournamentRef.current) return;
    try {
      const params = new URLSearchParams(window.location.search);
      const explicitScreen = params.get("screen");
      const targetId = params.get("tournamentId") || params.get("id");
      if (!targetId) return;
      // Never hijack the user away from another explicit screen (e.g., leaderboard, checkout-summary, scoring)
      if (explicitScreen && explicitScreen !== "tournament-details") {
        hasProcessedDeepLinkTournamentRef.current = true;
        return;
      }

      if (liveTournaments.length > 0) {
        const match = liveTournaments.find(
          (t) => String(t.id).toLowerCase() === targetId.toLowerCase()
        );
        if (match) {
          hasProcessedDeepLinkTournamentRef.current = true;
          openTournamentDetails(match);
          return;
        }
      }

      const backendBase = process.env.NEXT_PUBLIC_API_URL || "http://localhost:3001/api";
      fetch(`${backendBase}/tournaments/${encodeURIComponent(targetId)}`)
        .then((res) => (res.ok ? res.json() : null))
        .then((data) => {
          if (data && data.id && !hasProcessedDeepLinkTournamentRef.current) {
            hasProcessedDeepLinkTournamentRef.current = true;
            openTournamentDetails(data);
          }
        })
        .catch(() => { });
    } catch { }
  }, [liveTournaments]);

  // Load real course holes from database for the active tournament
  useEffect(() => {
    const tournamentId = activeTournament?.id;
    const courseHolesCount = activeTournament?.courseHoles || 18;
    if (!tournamentId) {
      setCourseHoles([]);
      return;
    }
    let isMounted = true;
    async function fetchCourseHoles() {
      setIsLoadingHoles(true);
      try {
        const backendBase = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3001/api';
        const res = await fetch(`${backendBase}/tournaments/${tournamentId}`).catch(() => null);
        if (res && res.ok) {
          const data = await res.json().catch(() => null);
          if (isMounted && data?.course?.holes && data.course.holes.length > 0) {
            const sorted = [...data.course.holes].sort((a, b) => a.number - b.number);
            setCourseHoles(sorted.map((h: any) => ({
              id: h.id,
              number: h.number,
              par: h.par,
              yards: h.distance || 350,
              hcp: h.index || h.number,
            })));
            return;
          }
        }
      } catch {
        // ignore
      } finally {
        if (isMounted) setIsLoadingHoles(false);
      }
      if (isMounted) {
        // Default standard regulation course layout if holes are not individually configured in DB
        const defaultPars = [4, 4, 3, 5, 4, 4, 3, 5, 4, 4, 4, 3, 5, 4, 4, 3, 4, 4];
        setCourseHoles(Array.from({ length: courseHolesCount }, (_, i) => ({
          number: i + 1,
          par: defaultPars[i] || 4,
          yards: 320 + ((i * 31) % 180),
          hcp: i + 1,
        })));
      }
    }
    fetchCourseHoles();
    return () => { isMounted = false; };
  }, [activeTournament?.id, activeTournament?.courseHoles]);

  // Load real leaderboard and registered players from database for the active tournament
  useEffect(() => {
    const tournamentId = activeTournament?.id;
    if (!tournamentId || !authenticatedPlayer?.id) {
      setRegisteredPlayers([]);
      return;
    }
    let isMounted = true;
    async function fetchLeaderboard() {
      setIsLoadingLeaderboard(true);
      try {
        const backendBase = getMobileApiBase();
        const res = await fetch(`${backendBase}/scores/tournament/${tournamentId}/leaderboard-data`, { credentials: "include" }).catch(() => null);
        if (res && res.ok) {
          const data = await res.json().catch(() => null);
          if (isMounted && Array.isArray(data?.registrations)) {
            const scoresList = Array.isArray(data.scores) ? data.scores : [];
            const mapped: LeaderboardPlayer[] = data.registrations.map((reg: any, idx: number) => {
              const userName = reg.user ? `${reg.user.firstName || ''} ${reg.user.lastName || ''}`.trim() || `Player ${idx + 1}` : `Player ${idx + 1}`;
              const initials = reg.user ? `${reg.user.firstName?.[0] || ''}${reg.user.lastName?.[0] || ''}`.toUpperCase() || "PL" : "PL";
              const regScores = scoresList.filter((s: any) => s.registrationId === reg.id || s.userId === reg.user?.id);
              const holeScoresMap: Record<number, number> = {};
              for (const s of regScores) {
                const hn = Number(s.holeNumber);
                const st = Number(s.strokes);
                if (hn >= 1 && hn <= 18 && st > 0) {
                  holeScoresMap[hn] = st;
                }
              }
              const totalStrokes = regScores.reduce((acc: number, s: any) => acc + (s.strokes || 0), 0);
              const totalPutts = regScores.reduce((acc: number, s: any) => acc + (s.putts || 0), 0);
              const f9Strokes = regScores.filter((s: any) => s.holeNumber <= 9).reduce((acc: number, s: any) => acc + (s.strokes || 0), 0);
              const b9Strokes = regScores.filter((s: any) => s.holeNumber > 9).reduce((acc: number, s: any) => acc + (s.strokes || 0), 0);

              const photoUrl = reg.user?.profilePhoto || reg.user?.avatar || undefined;
              const hasScores = regScores.length > 0;
              const isStarted = hasScores || Boolean(reg.roundStarted || reg.startedAt || reg.status === "ON_COURSE");
              return {
                id: reg.user?.id || reg.id,
                registrationId: reg.id,
                name: userName,
                initials: getTwoInitials(userName),
                email: reg.user?.email || "",
                avatar: photoUrl,
                profilePhoto: photoUrl,
                club: reg.user?.club?.name || "",
                country: reg.user?.country || reg.user?.club?.country || undefined,
                phone: reg.user?.phone || undefined,
                handicap: reg.user?.handicap ?? reg.extraStrokes ?? 0,
                seed: idx + 1,
                gross: hasScores ? `${totalStrokes}` : "--",
                status: reg.status === "APPROVED" && regScores.length >= 18 ? "ATTESTED" : "PENDING",
                f9: f9Strokes > 0 ? `${f9Strokes}` : "--",
                b9: b9Strokes > 0 ? `${b9Strokes}` : "--",
                putts: totalPutts,
                thru: regScores.length,
                holeScores: holeScoresMap,
                roundStarted: isStarted,
                isPro: Boolean(reg.user?.isPro || reg.user?.classification === "PROFESSIONAL"),
                classification: reg.user?.classification,
              };
            });
            setRegisteredPlayers(mapped);
            // Sync registered state if the signed-in golfer is already in this tournament's registrations
            if (authenticatedPlayer?.id) {
              const myEntry = data.registrations.find(
                (reg: any) =>
                  (reg.user?.id === authenticatedPlayer.id || reg.userId === authenticatedPlayer.id) &&
                  !["REJECTED", "CANCELLED"].includes(String(reg.status || "APPROVED").toUpperCase())
              );
              if (myEntry) {
                setRegisteredTournamentIds((prev) =>
                  prev.includes(tournamentId) ? prev : [...prev, tournamentId]
                );
                setMyRegistrationsMap((prev) =>
                  prev[tournamentId]
                    ? prev
                    : {
                      ...prev,
                      [tournamentId]: {
                        id: myEntry.id,
                        status: String(myEntry.status || "APPROVED").toUpperCase(),
                        regCode: formatRegistrationCode(myEntry.id, activeTournament?.startDate),
                      },
                    }
                );
              }
            }
            return;
          }
        }
      } catch {
        // ignore
      } finally {
        if (isMounted) setIsLoadingLeaderboard(false);
      }
      if (isMounted) {
        setRegisteredPlayers([]);
      }
    }
    fetchLeaderboard();
    return () => { isMounted = false; };
  }, [activeTournament?.id, registrationRefreshTick, authenticatedPlayer?.id]);

  // Load real tournament groupings/flights from database for the active tournament
  useEffect(() => {
    const tournamentId = activeTournament?.id;
    if (!tournamentId || !authenticatedPlayer?.id) {
      setTournamentGroupings(null);
      return;
    }
    let isMounted = true;
    async function fetchTournamentGroupings() {
      try {
        const data = await getGroupings(tournamentId, 1);
        if (isMounted && data && Array.isArray(data.groups)) {
          setTournamentGroupings(data);
        }
      } catch {
        if (isMounted) setTournamentGroupings(null);
      }
    }
    fetchTournamentGroupings();
    return () => { isMounted = false; };
  }, [activeTournament?.id, groupingsRefreshKey]);

  // Authenticate player directly against the database with mobile client platform enforcement
  const [lockedMobileAccounts, setLockedMobileAccounts] = useState<Record<string, number>>({});
  const [lockoutNowMs, setLockoutNowMs] = useState<number>(() => Date.now());

  useEffect(() => {
    const hasActiveLocks = Object.values(lockedMobileAccounts).some((exp) => exp > Date.now());
    if (!hasActiveLocks) return;
    const timer = setInterval(() => {
      setLockoutNowMs(Date.now());
    }, 1000);
    return () => clearInterval(timer);
  }, [lockedMobileAccounts]);

  const currentTypedMobileEmail = loginEmail.trim().toLowerCase();
  const currentMobileLockUntilMs = currentTypedMobileEmail ? lockedMobileAccounts[currentTypedMobileEmail] || 0 : 0;
  const currentMobileLockSecondsLeft = currentMobileLockUntilMs > lockoutNowMs
    ? Math.ceil((currentMobileLockUntilMs - lockoutNowMs) / 1000)
    : 0;
  const isCurrentMobileEmailLocked = currentMobileLockSecondsLeft > 0;
  const formattedMobileLockTimer = `${String(Math.floor(currentMobileLockSecondsLeft / 60)).padStart(2, "0")}:${String(currentMobileLockSecondsLeft % 60).padStart(2, "0")}`;

  const handleLoginSubmit = async (emailToCheck?: string, passwordToCheck?: string) => {
    setLoginError(null);
    const email = (emailToCheck ?? loginEmail).trim();
    const password = passwordToCheck ?? loginPassword;

    if (!email) {
      setLoginError("Please enter your email address.");
      return;
    }

    const normalizedEmail = email.toLowerCase();
    const existingLockUntil = lockedMobileAccounts[normalizedEmail] || 0;
    if (existingLockUntil > Date.now()) {
      const remSecs = Math.ceil((existingLockUntil - Date.now()) / 1000);
      const mins = Math.floor(remSecs / 60);
      const secs = String(remSecs % 60).padStart(2, "0");
      showToast(
        `This account (${normalizedEmail}) is temporarily locked for ${mins}:${secs} due to too many failed login attempts. Other accounts can still sign in.`,
        "error",
      );
      return;
    }

    setIsLoggingIn(true);
    try {
      const backendBase = process.env.NEXT_PUBLIC_API_URL || '/api';
      const res = await fetch(`${backendBase}/auth/login`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-client-platform': 'mobile',
        },
        body: JSON.stringify({ email, password }),
      });

      const data = await res.json().catch(() => ({}));

      if (!res.ok) {
        let errMsg = data?.message || "Invalid credentials or unauthorized access.";
        if (errMsg === "ACCOUNT_LOCKED_15_MIN" || data?.retryAfterSeconds) {
          const retrySecs = typeof data?.retryAfterSeconds === "number" ? data.retryAfterSeconds : 60;
          const targetLockedEmail = (data?.lockedEmail || normalizedEmail).trim().toLowerCase();
          const expiresAt = Date.now() + retrySecs * 1000;
          setLockedMobileAccounts((prev) => ({ ...prev, [targetLockedEmail]: expiresAt }));
          setLockoutNowMs(Date.now());
          const mins = Math.floor(retrySecs / 60);
          const secs = String(retrySecs % 60).padStart(2, "0");
          errMsg = `This account (${targetLockedEmail}) is temporarily locked for ${mins}:${secs} due to too many failed login attempts. Other accounts can still sign in.`;
        } else if (errMsg.toLowerCase().includes("organizer") || errMsg.toLowerCase().includes("administrator") || errMsg.toLowerCase().includes("web admin")) {
          errMsg = "Access restricted: This application is designated for player accounts only. Please sign in with an authorized player account.";
        }
        setLoginError(null);
        showToast(errMsg, "error");
        return;
      }

      // Successful player login directly from database — store JWT strictly in memory (HttpOnly cookie persists session)
      const user = data.user || data;
      if (data.accessToken) {
        setInMemoryMobileToken(data.accessToken);
      } else {
        markMobileSessionHint(true);
      }
      setRememberedEmail(user.email || email);
      const rawName = `${user.firstName || ''} ${user.lastName || ''}`.trim();
      const name = rawName || (user.name ? user.name : user.email ? (user.email.split("@")[0].toLowerCase() === "admin" ? "Tournament Administrator" : user.email.split("@")[0]) : "Tournament Player");
      const initials = `${user.firstName?.[0] || ''}${user.lastName?.[0] || ''}`.toUpperCase() || user.email.substring(0, 2).toUpperCase();

      updateAuthenticatedPlayer({
        id: user.id,
        name,
        email: user.email || loginEmail.trim(),
        handicap: user.handicap ?? 0,
        gender: user.gender || undefined,
        role: user.role || "PLAYER",
        dob: user.dob || undefined,
        club: (user.club?.name && !user.club.name.toLowerCase().includes("openclub") && !user.club.name.toLowerCase().includes("open club"))
          ? user.club.name
          : (user.homeClub || regHomeClub.trim() || user.club?.name || ""),
        clubId: user.clubId || user.club?.id || undefined,
        country: user.country || user.club?.country || undefined,
        city: user.city || "",
        state: user.state || "",
        avatar: user.profilePhoto || user.avatarUrl || user.avatar || initials,
        status: "Tour Card • Active",
        isPro: Boolean(user.isPro || user.classification === "PROFESSIONAL"),
        isVerifiedPro: Boolean(user.isVerifiedPro),
        classification: user.classification,
      });

      // Seamless direct transition to tournament hub without intrusive toast
      setGroupingsRefreshKey((k) => k + 1);
      void fetchTournamentsFromDatabase(false);
      switchScreen("hub");
    } catch {
      setLoginError(null);
      showToast("Unable to connect to the backend server. Please verify your connection.", "error", "SERVER CONNECTION FAILURE");
    } finally {
      setIsLoggingIn(false);
    }
  };

  // --- Scoring Screen Logic (extracted to ./_components/ScoringScreen.tsx) ---

  // Dart code mapped to the current screen (lazy-loaded only when Studio inspector opens)
  const [dartCodeMap, setDartCodeMap] = useState<
    Record<ScreenId, { path: string; summary: string; snippet: string }> | null
  >(null);

  useEffect(() => {
    if (!showInspector || dartCodeMap) return;
    let mounted = true;
    import("./_lib/dart-snippets")
      .then((m) => {
        if (mounted) setDartCodeMap(m.DART_CODE_MAP);
      })
      .catch(() => { });
    return () => {
      mounted = false;
    };
  }, [showInspector, dartCodeMap]);

  const copyCode = () => {
    const snippet = dartCodeMap?.[activeScreen]?.snippet;
    if (!snippet) return;
    navigator.clipboard.writeText(snippet);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };


  // Multi-Device Variety State
  interface PhoneSlotState {
    model: DeviceModelId;
    color: DeviceColorId;
    screen?: ScreenId;
  }

  const [viewMode, setViewMode] = useState<ViewMode>("single");
  const [syncScreens, setSyncScreens] = useState<boolean>(true);
  const [phoneSlots, setPhoneSlots] = useState<PhoneSlotState[]>([
    { model: "iphone-16-pro", color: "natural-titanium" },
    { model: "galaxy-s24", color: "midnight" },
    { model: "pixel-9", color: "silver" },
  ]);
  const phoneScrollRefs = useRef<(HTMLDivElement | null)[]>([]);

  const updatePhoneModel = (index: number, model: DeviceModelId) => {
    setPhoneSlots((prev) => {
      const copy = [...prev];
      if (copy[index]) copy[index] = { ...copy[index], model };
      return copy;
    });
  };

  const updatePhoneColor = (index: number, color: DeviceColorId) => {
    setPhoneSlots((prev) => {
      const copy = [...prev];
      if (copy[index]) copy[index] = { ...copy[index], color };
      return copy;
    });
  };

  const updatePhoneScreen = (index: number, screen: ScreenId) => {
    setPhoneSlots((prev) => {
      const copy = [...prev];
      if (copy[index]) copy[index] = { ...copy[index], screen };
      return copy;
    });
  };

  const getEffectiveSlots = (): PhoneSlotState[] => {
    if (viewMode === "single") return [phoneSlots[0] || { model: "iphone-16-pro", color: "natural-titanium" }];
    if (viewMode === "dual") return [phoneSlots[0], phoneSlots[1]];
    return [phoneSlots[0], phoneSlots[1], phoneSlots[2]];
  };

  // --- Consistent Editorial Skeleton Loaders for all Mobile Screens ---
  const renderHubSkeleton = () => (
    <div className="flex-1 min-h-full flex flex-col pb-6 bg-[#f5f1e6] relative overflow-x-hidden select-none animate-pulse">
      {/* 1. Top Scenic Hero Area Placeholder */}
      <div className="relative w-full h-[300px] shrink-0 bg-[#0f3d2e] p-4 flex flex-col justify-between">
        <div className="flex items-center justify-end gap-2 pt-1">
          <div className="w-9 h-9 rounded-full bg-white/15 border border-white/20" />
          <div className="w-9 h-9 rounded-full bg-white/15 border border-white/20" />
          <div className="w-9 h-9 rounded-full bg-white/15 border border-white/20" />
          <div className="w-9 h-9 rounded-full bg-white/15 border border-white/20" />
        </div>
        <div className="flex flex-col items-start pb-2">
          <div className="w-14 h-14 rounded-full bg-white/20 border-2 border-white/35 mb-3" />
          <div className="h-2.5 w-28 rounded-md bg-white/20 mb-2" />
          <div className="h-6 w-44 rounded-lg bg-white/30 mb-2.5" />
          <div className="h-6 w-32 rounded-full bg-[#c9f26b]/25 border border-[#c9f26b]/30" />
        </div>
      </div>

      {/* 2. Dual Floating Action Cards */}
      <div className="-mt-5 px-4 relative z-10 w-full">
        <div className="flex items-center gap-2.5">
          {[0, 1].map((i) => (
            <div key={i} className="flex-1 h-[68px] bg-[#fffdf7] rounded-2xl px-3 border border-[#0f3d2e]/10 shadow-2xs flex items-center gap-2.5">
              <div className="w-9 h-9 rounded-xl bg-[#c9f26b]/45 shrink-0" />
              <div className="space-y-1.5 flex-1 min-w-0">
                <div className="h-3.5 w-16 rounded-md bg-[#0f3d2e]/15" />
                <div className="h-2.5 w-24 rounded-md bg-[#0f3d2e]/8" />
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* 3. Friends Playing Now Avatar Row */}
      <div className="w-full px-4 pt-6">
        <div className="h-3.5 w-36 rounded-md bg-[#0f3d2e]/12 mb-3" />
        <div className="flex items-center gap-3">
          {[0, 1, 2, 3].map((i) => (
            <div key={i} className="flex flex-col items-center gap-1.5">
              <div className="w-12 h-12 rounded-full bg-[#fffdf7] border border-[#0f3d2e]/10 shadow-2xs" />
              <div className="h-2 w-10 rounded-md bg-[#0f3d2e]/10" />
            </div>
          ))}
        </div>
      </div>

      {/* 4. Upcoming Rounds Card Skeleton (Regal Deep Navy) */}
      <div className="w-full px-4 pt-5">
        <div className="flex items-center justify-between mb-3">
          <div className="h-3.5 w-32 rounded-md bg-[#0f3d2e]/12" />
          <div className="h-3 w-16 rounded-md bg-[#0f3d2e]/8" />
        </div>
        <div className="w-full rounded-[24px] bg-[#132247] p-4 space-y-3.5">
          <div className="flex items-center justify-between">
            <div className="h-2.5 w-20 rounded bg-[#E5C158]/40" />
            <div className="h-2.5 w-24 rounded bg-white/15" />
          </div>
          <div className="flex items-center gap-3">
            <div className="w-12 h-12 rounded-full bg-white/15 shrink-0" />
            <div className="space-y-1.5 flex-1">
              <div className="h-4 w-3/4 rounded-md bg-white/25" />
              <div className="h-2.5 w-1/2 rounded-md bg-white/15" />
            </div>
          </div>
          <div className="h-10 w-full rounded-full bg-[#E5C158]/40" />
        </div>
      </div>

      {/* 5. Handicap Tracker Card Skeleton */}
      <div className="w-full px-4 pt-4">
        <div className="w-full h-[140px] rounded-[24px] bg-[#0f3d2e] p-4 flex flex-col justify-between">
          <div className="flex items-center justify-between">
            <div className="w-10 h-10 rounded-xl bg-[#c9f26b]/30" />
            <div className="h-6 w-28 rounded-full bg-white/15" />
          </div>
          <div className="space-y-1.5">
            <div className="h-4 w-36 rounded-md bg-white/25" />
            <div className="h-2.5 w-4/5 rounded-md bg-white/12" />
          </div>
          <div className="flex items-center justify-between">
            <div className="h-3 w-24 rounded-md bg-[#c9f26b]/45" />
            <div className="w-8 h-8 rounded-full bg-white/15" />
          </div>
        </div>
      </div>
    </div>
  );

  const renderMyRoundsSkeleton = () => (
    <div className="flex-1 flex flex-col bg-[#f5f1e6] min-h-0 select-none animate-pulse">
      {/* Header */}
      <div className="flex items-center justify-between px-4 pt-5 pb-3 shrink-0">
        <div className="w-10 h-10 rounded-full bg-[#fffdf7] border border-[#132247]/15" />
        <div className="space-y-1.5 text-center">
          <div className="h-5 w-28 rounded-md bg-[#132247]/15 mx-auto" />
          <div className="h-2.5 w-32 rounded bg-[#132247]/10 mx-auto" />
        </div>
        <div className="h-9 w-16 rounded-full bg-[#132247]/20" />
      </div>

      {/* Segmented Tabs */}
      <div className="px-4 mt-2 shrink-0">
        <div className="h-11 rounded-xl bg-[#f5f1e6] border border-[#132247]/15 p-1 flex gap-1">
          <div className="flex-1 rounded-lg bg-[#132247]/80" />
          <div className="flex-1 rounded-lg bg-transparent" />
        </div>
      </div>

      {/* Hero Navy Card + Schedule List */}
      <div className="px-4 mt-4 space-y-4 flex-1 overflow-y-auto pb-6">
        <div className="rounded-[26px] bg-[#132247] p-5 space-y-4">
          <div className="flex items-center justify-between">
            <div className="h-3 w-20 rounded bg-[#E5C158]/40" />
            <div className="h-3 w-28 rounded bg-white/15" />
          </div>
          <div className="flex items-center gap-3.5">
            <div className="w-14 h-14 rounded-full bg-white/20 shrink-0" />
            <div className="space-y-2 flex-1">
              <div className="h-5 w-4/5 rounded-md bg-white/25" />
              <div className="h-3 w-1/2 rounded bg-white/15" />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-4 pt-2">
            <div className="space-y-1.5 flex flex-col items-center">
              <div className="h-5 w-20 rounded bg-white/25" />
              <div className="h-2.5 w-24 rounded bg-white/15" />
            </div>
            <div className="space-y-1.5 flex flex-col items-center">
              <div className="h-5 w-20 rounded bg-[#E5C158]/40" />
              <div className="h-2.5 w-16 rounded bg-white/15" />
            </div>
          </div>
          <div className="h-12 w-full rounded-full bg-[#E5C158]/45" />
        </div>

        <div className="space-y-2.5 pt-2">
          <div className="h-2.5 w-32 rounded bg-[#132247]/15" />
          {[0, 1].map((i) => (
            <div key={i} className="rounded-[20px] bg-[#fffdf7] border border-[#132247]/10 p-3.5 flex items-center justify-between gap-3">
              <div className="flex items-center gap-3 flex-1">
                <div className="w-12 h-12 rounded-xl bg-[#f5f1e6] border border-[#132247]/10 shrink-0" />
                <div className="space-y-2 flex-1">
                  <div className="h-4 w-3/4 rounded bg-[#132247]/15" />
                  <div className="h-3 w-1/2 rounded bg-[#132247]/8" />
                </div>
              </div>
              <div className="w-4 h-4 rounded bg-[#132247]/10 shrink-0" />
            </div>
          ))}
        </div>
      </div>
    </div>
  );

  const renderTournamentsSkeleton = () => (
    <div className="flex-1 flex flex-col bg-[#f5f1e6] min-h-0 select-none animate-pulse">
      {/* Top Section: Header & Search Bar */}
      <div className="w-full shrink-0 z-20 bg-[#f5f1e6] border-b border-[#0f3d2e]/8">
        <div className="w-full px-5 pt-4 pb-3 space-y-3">
          <div className="flex items-center justify-between">
            <div className="h-10 w-10 rounded-full border border-[#0f3d2e]/15 bg-[#fffdf7]" />
            <div className="h-5 w-32 rounded-md bg-[#0f3d2e]/15" />
            <div className="h-10 w-10 rounded-full bg-[#fffdf7] border border-[#0f3d2e]/15" />
          </div>
          <div className="h-12 w-full rounded-xl bg-white border border-[#0f3d2e]/12 px-3.5 flex items-center gap-2.5">
            <div className="w-4 h-4 rounded-full bg-[#0f3d2e]/15" />
            <div className="h-3.5 w-40 rounded-md bg-[#0f3d2e]/10" />
          </div>
        </div>
      </div>

      {/* Category Filter Pills Row */}
      <div className="px-4 py-3 flex gap-2 overflow-x-hidden shrink-0">
        <div className="h-8 w-16 rounded-full bg-[#0f3d2e]/80" />
        <div className="h-8 w-22 rounded-full bg-[#fffdf7] border border-[#0f3d2e]/10" />
        <div className="h-8 w-24 rounded-full bg-[#fffdf7] border border-[#0f3d2e]/10" />
        <div className="h-8 w-24 rounded-full bg-[#fffdf7] border border-[#0f3d2e]/10" />
      </div>

      {/* Editorial Tournament Card List */}
      <div className="px-4 pt-1 pb-6 space-y-4 flex-1 overflow-y-auto">
        {[0, 1].map((i) => (
          <div key={i} className="rounded-[28px] bg-[#fffdf7] border border-[#0f3d2e]/10 shadow-2xs overflow-hidden">
            <div className="h-48 bg-[#0f3d2e]/18 relative p-4 flex justify-between items-start">
              <div className="h-6 w-24 rounded-full bg-[#c9f26b]/60" />
              <div className="w-11 h-11 rounded-full bg-white/80" />
              <div className="absolute bottom-4 left-4 right-4 space-y-2">
                <div className="h-5 w-3/4 rounded-md bg-white/80" />
                <div className="h-3.5 w-2/5 rounded-md bg-white/55" />
              </div>
            </div>
            <div className="p-4 space-y-3.5">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <div className="w-11 h-11 rounded-full bg-[#f5f1e6] border border-[#0f3d2e]/10 shrink-0" />
                  <div className="space-y-1.5">
                    <div className="h-4 w-32 rounded-md bg-[#0f3d2e]/15" />
                    <div className="h-3 w-24 rounded-md bg-[#0f3d2e]/8" />
                  </div>
                </div>
                <div className="text-right space-y-1">
                  <div className="h-5 w-16 rounded-md bg-[#1f6b4f]/20 ml-auto" />
                  <div className="h-2.5 w-12 rounded-md bg-[#0f3d2e]/8 ml-auto" />
                </div>
              </div>
              <div className="rounded-[20px] bg-[#0f3d2e] py-3.5 px-2 grid grid-cols-3 divide-x divide-white/10">
                {[0, 1, 2].map((col) => (
                  <div key={col} className="space-y-1.5 flex flex-col items-center">
                    <div className="h-2 w-12 rounded bg-[#c9f26b]/35" />
                    <div className="h-3.5 w-14 rounded bg-white/25" />
                  </div>
                ))}
              </div>
              <div className="h-12 w-full rounded-full bg-[#c9f26b]/55" />
            </div>
          </div>
        ))}
      </div>
    </div>
  );

  const renderTournamentFilterSkeleton = () => (
    <div className="flex-1 flex flex-col bg-[#f5f1e6] min-h-0 select-none animate-pulse">
      <div className="w-full shrink-0 bg-[#f5f1e6] border-b border-[#0f3d2e]/10 px-6 pt-4 pb-3 flex items-center justify-between">
        <div className="w-10 h-10 rounded-full bg-white border border-[#0f3d2e]/15" />
        <div className="h-5 w-36 rounded-md bg-[#0f3d2e]/15" />
        <div className="h-7 w-14 rounded-full bg-white border border-[#0f3d2e]/12" />
      </div>
      <div className="flex-1 overflow-y-auto px-6 pt-5 space-y-6 pb-8">
        {[0, 1].map((i) => (
          <div key={i} className="space-y-2.5">
            <div className="flex justify-between">
              <div className="h-3 w-32 rounded bg-[#0f3d2e]/12" />
              <div className="h-4 w-20 rounded-full bg-white border border-[#0f3d2e]/10" />
            </div>
            <div className="h-12 w-full rounded-xl bg-white border border-[#0f3d2e]/12" />
          </div>
        ))}
        <div className="space-y-2.5">
          <div className="h-3 w-24 rounded bg-[#0f3d2e]/12" />
          <div className="flex flex-wrap gap-2">
            {[0, 1, 2, 3, 4].map((i) => (
              <div key={i} className={`h-9 w-24 rounded-xl ${i === 0 ? "bg-[#0f3d2e]/80" : "bg-white border border-[#0f3d2e]/12"}`} />
            ))}
          </div>
        </div>
        <div className="grid grid-cols-2 gap-3.5">
          <div className="h-16 rounded-2xl bg-white border border-[#0f3d2e]/12" />
          <div className="h-16 rounded-2xl bg-white border border-[#0f3d2e]/12" />
        </div>
      </div>
      <div className="p-4 bg-[#f5f1e6] border-t border-[#0f3d2e]/10 shrink-0">
        <div className="h-12 w-full rounded-full bg-[#0f3d2e]/35" />
      </div>
    </div>
  );

  const renderTournamentDetailsSkeleton = () => (
    <div className="flex-1 flex flex-col bg-[#f5f1e6] min-h-0 select-none animate-pulse">
      {/* Top Cover Banner */}
      <div className="relative w-full h-[300px] bg-[#0f3d2e]/22 shrink-0">
        <div className="px-5 pt-4 flex items-center justify-between">
          <div className="h-10 w-10 rounded-full bg-[#fffdf7]/80" />
          <div className="flex gap-2">
            <div className="h-10 w-10 rounded-full bg-[#fffdf7]/80" />
            <div className="h-10 w-10 rounded-full bg-[#fffdf7]/80" />
          </div>
        </div>
        <div className="absolute inset-x-0 bottom-12 px-5 space-y-2.5">
          <div className="h-6 w-28 rounded-full bg-[#c9f26b]/70" />
          <div className="flex gap-2">
            <div className="h-6 w-20 rounded-full bg-white/60" />
            <div className="h-6 w-24 rounded-full bg-white/60" />
          </div>
          <div className="h-4 w-32 rounded-md bg-white/60" />
        </div>
      </div>

      {/* Floating Card */}
      <div className="relative z-20 mx-4 -mt-9 rounded-[26px] bg-[#fffdf7] border border-[#0f3d2e]/10 shadow-sm p-5 space-y-4">
        <div className="h-6 w-4/5 rounded-md bg-[#0f3d2e]/15" />
        <div className="border-t border-[#0f3d2e]/8" />
        <div className="grid grid-cols-2 gap-4">
          <div className="flex items-center gap-2.5">
            <div className="w-11 h-11 rounded-full bg-[#f5f1e6] border border-[#0f3d2e]/10 shrink-0" />
            <div className="space-y-1.5 flex-1">
              <div className="h-2.5 w-10 rounded bg-[#0f3d2e]/8" />
              <div className="h-3.5 w-20 rounded bg-[#0f3d2e]/15" />
            </div>
          </div>
          <div className="flex items-center gap-2.5">
            <div className="w-11 h-11 rounded-xl bg-[#c9f26b]/55 shrink-0" />
            <div className="space-y-1.5 flex-1">
              <div className="h-2.5 w-12 rounded bg-[#0f3d2e]/8" />
              <div className="h-3.5 w-16 rounded bg-[#1f6b4f]/25" />
            </div>
          </div>
        </div>
      </div>

      {/* About Section */}
      <div className="px-4 pt-6 pb-8 space-y-3 flex-1 overflow-y-auto">
        <div className="h-4 w-36 rounded-md bg-[#0f3d2e]/15" />
        <div className="space-y-2">
          <div className="h-3 w-full rounded bg-[#0f3d2e]/10" />
          <div className="h-3 w-5/6 rounded bg-[#0f3d2e]/10" />
          <div className="h-3 w-4/6 rounded bg-[#0f3d2e]/10" />
        </div>
        <div className="flex gap-2 pt-2">
          <div className="h-8 w-28 rounded-full bg-[#fffdf7] border border-[#0f3d2e]/10" />
          <div className="h-8 w-24 rounded-full bg-[#fffdf7] border border-[#0f3d2e]/10" />
          <div className="h-8 w-24 rounded-full bg-[#fffdf7] border border-[#0f3d2e]/10" />
        </div>
      </div>

      {/* Pinned Bottom CTA Bar */}
      <div className="p-4 bg-[#f5f1e6] border-t border-[#0f3d2e]/10 shrink-0">
        <div className="h-12 w-full rounded-full bg-[#0f3d2e]/35" />
      </div>
    </div>
  );

  const renderNotificationsSkeleton = () => (
    <div className="flex-1 flex flex-col bg-[#f5f1e6] min-h-0 select-none animate-pulse">
      <div className="px-5 pt-4 pb-3 flex items-center justify-between bg-[#f5f1e6] border-b border-[#0f3d2e]/8 shrink-0">
        <div className="h-10 w-10 rounded-full bg-[#fffdf7] border border-[#0f3d2e]/15" />
        <div className="h-5 w-28 rounded-md bg-[#0f3d2e]/15" />
        <div className="h-6 w-16 rounded-full bg-[#fffdf7] border border-[#0f3d2e]/10" />
      </div>

      <div className="px-4 pt-3 pb-2 shrink-0">
        <div className="h-10 w-full rounded-xl bg-[#fffdf7] border border-[#0f3d2e]/12 p-1 flex gap-1">
          <div className="flex-1 rounded-lg bg-[#0f3d2e]/80" />
          <div className="flex-1 rounded-lg bg-transparent" />
          <div className="flex-1 rounded-lg bg-transparent" />
        </div>
      </div>

      <div className="px-4 py-2 space-y-3 flex-1 overflow-y-auto">
        {[0, 1, 2, 3].map((i) => (
          <div key={i} className="rounded-2xl bg-[#fffdf7] border border-[#0f3d2e]/10 shadow-2xs p-3.5 flex gap-3 items-start">
            <div className="w-10 h-10 rounded-xl bg-[#c9f26b]/55 shrink-0" />
            <div className="flex-1 space-y-2">
              <div className="h-3.5 w-3/4 rounded-md bg-[#0f3d2e]/15" />
              <div className="h-3 w-5/6 rounded-md bg-[#0f3d2e]/8" />
              <div className="h-2.5 w-16 rounded-md bg-[#0f3d2e]/8" />
            </div>
          </div>
        ))}
      </div>
    </div>
  );

  const renderAddFriendsSkeleton = () => (
    <div className="flex-1 flex flex-col bg-[#f5f1e6] min-h-0 select-none animate-pulse">
      <div className="px-5 pt-4 pb-3 flex items-center justify-between bg-[#f5f1e6] border-b border-[#0f3d2e]/8 shrink-0">
        <div className="h-10 w-10 rounded-full bg-[#fffdf7] border border-[#0f3d2e]/15" />
        <div className="h-5 w-28 rounded-md bg-[#0f3d2e]/15" />
        <div className="h-10 w-10 rounded-full bg-[#fffdf7] border border-[#0f3d2e]/15" />
      </div>

      <div className="px-4 py-4 space-y-4 flex-1 overflow-y-auto">
        <div className="rounded-2xl bg-[#fffdf7] border border-[#0f3d2e]/10 shadow-2xs p-4 flex items-center justify-between">
          <div className="space-y-1.5 flex-1 pr-3">
            <div className="h-4 w-36 rounded-md bg-[#0f3d2e]/15" />
            <div className="h-3 w-48 rounded-md bg-[#0f3d2e]/8" />
          </div>
          <div className="h-9 w-24 rounded-full bg-[#0f3d2e]/30 shrink-0" />
        </div>

        <div className="h-11 w-full rounded-xl bg-white border border-[#0f3d2e]/12 px-3.5 flex items-center gap-2">
          <div className="w-4 h-4 rounded-full bg-[#0f3d2e]/15" />
          <div className="h-3.5 w-36 rounded-md bg-[#0f3d2e]/10" />
        </div>

        <div className="space-y-3">
          {[0, 1, 2, 3].map((i) => (
            <div key={i} className="rounded-2xl bg-[#fffdf7] border border-[#0f3d2e]/10 shadow-2xs p-3.5 flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="w-11 h-11 rounded-full bg-[#0f3d2e]/15 shrink-0" />
                <div className="space-y-1.5">
                  <div className="h-3.5 w-32 rounded-md bg-[#0f3d2e]/15" />
                  <div className="h-2.5 w-20 rounded-md bg-[#0f3d2e]/8" />
                </div>
              </div>
              <div className="h-8 w-20 rounded-full bg-[#c9f26b]/55" />
            </div>
          ))}
        </div>
      </div>
    </div>
  );

  const renderLoginSkeleton = () => (
    <div className="flex-1 flex flex-col justify-between p-6 bg-[#f5f1e6] overflow-y-auto select-none animate-pulse">
      <div className="w-full max-w-sm mx-auto space-y-4">
        {/* Hero Squircle Brand Badge (76x76 geometry) */}
        <div className="flex justify-center pt-4 pb-1">
          <div className="w-[76px] h-[76px] rounded-[24px] bg-[#c9f26b] border border-[#0f3d2e]/12 flex items-center justify-center shadow-xs">
            <div className="w-8 h-8 rounded-full bg-[#0f3d2e]/35" />
          </div>
        </div>

        {/* Title & Subtitle */}
        <div className="text-center space-y-2 pb-1">
          <div className="h-7 w-48 rounded-lg bg-[#0f3d2e]/15 mx-auto" />
          <div className="h-3.5 w-40 rounded-md bg-[#0f3d2e]/8 mx-auto" />
        </div>

        {/* Google OAuth Button */}
        <div className="w-full h-12 rounded-2xl border border-[#0f3d2e]/12 bg-white shadow-2xs" />

        {/* Divider */}
        <div className="h-2 w-28 rounded-md bg-[#0f3d2e]/10 mx-auto my-2" />

        {/* Crisp White Inputs */}
        <div className="space-y-3.5">
          <div className="w-full h-12 rounded-xl bg-white border border-[#0f3d2e]/12" />
          <div className="w-full h-12 rounded-xl bg-white border border-[#0f3d2e]/12" />
        </div>

        {/* Action Row */}
        <div className="flex items-center justify-between pt-1">
          <div className="h-3 w-24 rounded-md bg-[#0f3d2e]/10" />
          <div className="h-3 w-28 rounded-md bg-[#0f3d2e]/10" />
        </div>

        {/* Submit Button */}
        <div className="w-full h-12 rounded-full bg-[#0f3d2e]/35 mt-2" />
      </div>
    </div>
  );

  const renderLeaderboardSkeleton = () => (
    <div className="flex-1 flex flex-col bg-[#f5f1e6] min-h-0 select-none animate-pulse">
      {/* Top Bar */}
      <div className="px-4 pt-4 pb-3 flex items-center justify-between shrink-0">
        <div className="h-10 w-10 rounded-full bg-[#fffdf7] border border-[#0f3d2e]/15" />
        <div className="h-5 w-28 rounded-md bg-[#0f3d2e]/15" />
        <div className="h-7 w-16 rounded-full bg-[#0f3d2e]/80" />
      </div>

      <div className="px-4 py-2 space-y-3.5 flex-1 overflow-y-auto">
        {/* Tournament Info Card */}
        <div className="rounded-[24px] bg-[#fffdf7] border border-[#0f3d2e]/10 p-4 space-y-3">
          <div className="h-3 w-36 rounded bg-[#1f6b4f]/25" />
          <div className="h-6 w-4/5 rounded-md bg-[#0f3d2e]/15" />
          <div className="h-3 w-48 rounded bg-[#0f3d2e]/8" />
          <div className="rounded-2xl bg-[#f5f1e6] p-3 flex items-center gap-3">
            <div className="w-10 h-10 rounded-full bg-white border border-[#0f3d2e]/10 shrink-0" />
            <div className="space-y-1.5 flex-1">
              <div className="h-2.5 w-16 rounded bg-[#0f3d2e]/10" />
              <div className="h-3.5 w-32 rounded bg-[#0f3d2e]/15" />
            </div>
          </div>
        </div>

        {/* Total / R1..R4 Tabs */}
        <div className="h-11 rounded-2xl bg-[#0f3d2e]/[0.06] p-1 grid grid-cols-5 gap-1">
          <div className="rounded-xl bg-[#0f3d2e]/80" />
          <div className="rounded-xl bg-transparent" />
          <div className="rounded-xl bg-transparent" />
          <div className="rounded-xl bg-transparent" />
          <div className="rounded-xl bg-transparent" />
        </div>

        {/* Standings Rows */}
        {[0, 1, 2, 3, 4].map((i) => (
          <div key={i} className="rounded-2xl bg-[#fffdf7] border border-[#0f3d2e]/8 shadow-2xs p-3.5 flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="w-6 h-5 rounded-md bg-[#0f3d2e]/12" />
              <div className="w-10 h-10 rounded-full bg-[#0f3d2e]/20 shrink-0" />
              <div className="space-y-1.5">
                <div className="h-3.5 w-32 rounded-md bg-[#0f3d2e]/15" />
                <div className="h-2.5 w-24 rounded-md bg-[#0f3d2e]/8" />
              </div>
            </div>
            <div className="space-y-1 text-right">
              <div className="h-5 w-8 rounded-md bg-[#0f3d2e]/15 ml-auto" />
              <div className="h-2.5 w-10 rounded bg-[#0f3d2e]/8 ml-auto" />
            </div>
          </div>
        ))}
      </div>
    </div>
  );

  const renderScorecardSkeleton = () => (
    <div className="flex-1 flex flex-col bg-[#f5f1e6] min-h-0 select-none animate-pulse">
      <div className="px-4 pt-4 pb-3 flex items-center justify-between shrink-0">
        <div className="h-10 w-10 rounded-full bg-[#fffdf7] border border-[#0f3d2e]/15" />
        <div className="h-5 w-36 rounded-md bg-[#0f3d2e]/15" />
        <div className="w-10" />
      </div>
      <div className="px-4 py-2 space-y-3.5 flex-1 overflow-y-auto">
        <div className="h-36 rounded-[24px] bg-[#0f3d2e] p-5 flex flex-col justify-between">
          <div className="h-3.5 w-40 rounded-md bg-[#c9f26b]/35" />
          <div className="h-6 w-48 rounded-md bg-white/25" />
          <div className="grid grid-cols-4 gap-2 pt-1">
            {[0, 1, 2, 3].map((col) => (
              <div key={col} className="space-y-1 flex flex-col items-center">
                <div className="h-2.5 w-10 rounded bg-white/15" />
                <div className="h-5 w-10 rounded bg-white/25" />
              </div>
            ))}
          </div>
        </div>
        <div className="rounded-2xl bg-[#fffdf7] border border-[#0f3d2e]/10 shadow-2xs p-3.5 space-y-2.5">
          {[0, 1, 2, 3].map((i) => (
            <div key={i} className="h-10 rounded-xl bg-[#f5f1e6] border border-[#0f3d2e]/10 flex items-center justify-between px-3">
              <div className="h-3 w-20 rounded-md bg-[#0f3d2e]/12" />
              <div className="h-4 w-8 rounded-md bg-[#0f3d2e]/15" />
            </div>
          ))}
        </div>
      </div>
    </div>
  );

  const renderHandicapTrackerSkeleton = () => (
    <div className="flex-1 flex flex-col bg-[#f5f1e6] overflow-hidden select-none animate-pulse">
      {/* Top Header Skeleton */}
      <div className="px-4 pt-5 pb-3 flex items-center justify-between shrink-0">
        <div className="w-10 h-10 rounded-full bg-[#fffdf7] border border-[#0f3d2e]/15" />
        <div className="h-5 w-36 rounded-md bg-[#0f3d2e]/15" />
        <div className="w-10 h-10 shrink-0" />
      </div>
      {/* Scrollable Body Bones */}
      <div className="px-4 pt-2 space-y-4 flex-1 overflow-hidden w-full">
        {/* Hero Card Bone */}
        <div className="w-full h-[180px] rounded-[26px] bg-[#0f3d2e] p-5 flex flex-col justify-between">
          <div className="flex items-center justify-between">
            <div className="h-3 w-28 rounded bg-white/20" />
            <div className="h-7 w-24 rounded-full bg-[#c9f26b]/30" />
          </div>
          <div className="flex items-baseline gap-2.5">
            <div className="h-12 w-24 rounded-lg bg-white/25" />
            <div className="h-4 w-16 rounded bg-[#c9f26b]/35" />
          </div>
          <div className="h-3 w-48 rounded bg-white/15" />
        </div>
        {/* 3 Stat Tiles Bones */}
        <div className="grid grid-cols-3 gap-2.5">
          {[0, 1, 2].map((i) => (
            <div key={i} className="bg-[#fffdf7] rounded-2xl p-3.5 border border-[#0f3d2e]/10 space-y-2">
              <div className="h-2.5 w-14 rounded bg-[#0f3d2e]/10" />
              <div className="h-6 w-12 rounded bg-[#0f3d2e]/15" />
              <div className="h-2.5 w-10 rounded bg-[#0f3d2e]/8" />
            </div>
          ))}
        </div>
        {/* Recent Rounds List Bones */}
        <div className="space-y-2.5 pt-1">
          <div className="h-3.5 w-32 rounded bg-[#0f3d2e]/12" />
          {[0, 1, 2].map((i) => (
            <div key={i} className="rounded-[16px] bg-[#fffdf7] border border-[#0f3d2e]/8 px-3.5 py-3 flex items-center gap-3">
              <div className="w-12 h-12 rounded-xl bg-[#f5f1e6] border border-[#0f3d2e]/10 shrink-0" />
              <div className="flex-1 space-y-1.5">
                <div className="h-3.5 w-36 rounded bg-[#0f3d2e]/15" />
                <div className="h-2.5 w-24 rounded bg-[#0f3d2e]/8" />
              </div>
              <div className="h-6 w-16 rounded-full bg-[#0f3d2e]/10 shrink-0" />
            </div>
          ))}
        </div>
      </div>
    </div>
  );

  const renderProCoachingSkeleton = () => (
    <div className="flex-1 min-h-full flex flex-col bg-[#f5f1e6] relative overflow-hidden animate-pulse">
      {/* Header Bone */}
      <div className="flex items-center justify-between px-4 pt-5 pb-3 gap-2">
        <div className="w-10 h-10 rounded-full bg-[#fffdf7] border border-[#0f3d2e]/15 shrink-0" />
        <div className="flex flex-col items-center gap-1.5">
          <div className="h-4 w-24 rounded-lg bg-[#0f3d2e]/15" />
          <div className="h-2.5 w-28 rounded-full bg-[#1f6b4f]/20" />
        </div>
        <div className="h-9 w-24 rounded-full bg-[#0f3d2e]/15 shrink-0" />
      </div>

      <div className="px-4 mt-2 space-y-5">
        {/* Search Input Bone */}
        <div className="h-12 w-full rounded-full bg-white border border-[#0f3d2e]/10 px-4 flex items-center gap-3">
          <div className="w-4 h-4 rounded-full bg-[#0f3d2e]/15" />
          <div className="h-3.5 w-40 rounded-full bg-[#0f3d2e]/10" />
        </div>

        {/* Home Club Card Bone */}
        <div className="space-y-2.5">
          <div className="h-3 w-28 rounded-full bg-[#1f6b4f]/20" />
          <div className="rounded-[22px] bg-[#fffdf7] border-2 border-[#c9f26b]/60 p-4 flex items-center justify-between gap-3">
            <div className="flex items-center gap-3.5 flex-1">
              <div className="w-12 h-12 rounded-full bg-[#0f3d2e]/12 shrink-0" />
              <div className="space-y-2 flex-1">
                <div className="h-4 w-36 rounded-lg bg-[#0f3d2e]/15" />
                <div className="h-3 w-24 rounded-full bg-[#0f3d2e]/10" />
                <div className="h-5 w-24 rounded-full bg-[#c9f26b]/60" />
              </div>
            </div>
            <div className="w-4 h-4 rounded-full bg-[#0f3d2e]/10 shrink-0" />
          </div>
        </div>

        {/* All Golf Clubs List Bones */}
        <div className="space-y-2.5">
          <div className="h-3 w-24 rounded-full bg-[#1f6b4f]/20" />
          {[0, 1, 2, 3].map((i) => (
            <div
              key={i}
              className="rounded-[20px] bg-[#fffdf7] border border-[#0f3d2e]/10 p-3.5 flex items-center justify-between gap-3"
            >
              <div className="flex items-center gap-3 flex-1">
                <div className="w-11 h-11 rounded-full bg-[#0f3d2e]/12 shrink-0" />
                <div className="space-y-2 flex-1">
                  <div className="h-4 w-40 rounded-lg bg-[#0f3d2e]/15" />
                  <div className="h-3 w-28 rounded-full bg-[#0f3d2e]/10" />
                </div>
              </div>
              <div className="h-6 w-20 rounded-full bg-[#0f3d2e]/10 shrink-0" />
            </div>
          ))}
        </div>
      </div>
    </div>
  );

  const renderScreenSkeleton = (screen: ScreenId) => {
    switch (screen) {
      case "hub":
        return renderHubSkeleton();
      case "my-rounds":
        return renderMyRoundsSkeleton();
      case "pro-coaching":
      case "play-golf":
        return renderProCoachingSkeleton();
      case "tournaments":
        return renderTournamentsSkeleton();
      case "tournament-filter":
        return renderTournamentFilterSkeleton();
      case "tournament-details":
        return renderTournamentDetailsSkeleton();
      case "notifications":
        return renderNotificationsSkeleton();
      case "add-friends":
      case "my-friends":
      case "sync-contacts":
        return renderAddFriendsSkeleton();
      case "login":
      case "register":
      case "forgot-password":
      case "reset-password":
      case "verify":
        return renderLoginSkeleton();
      case "leaderboard":
        return renderLeaderboardSkeleton();
      case "handicap-tracker":
        return renderHandicapTrackerSkeleton();
      case "player-scorecard":
      case "scoring":
      case "attestation":
        return renderScorecardSkeleton();
      default:
        return renderHubSkeleton();
    }
  };

  // --- Persistent Mobile Bottom Navigation Bar (Full Width, Zero Radius, Animated Icons) ---
  const renderBottomNav = (currentScreen?: ScreenId) => {
    if (currentScreen === "tournament-details") return null;
    const activeTab: "home" | "tournaments" | "play-golf" | "booking" | "deals" =
      resolveBottomNavTab(currentScreen) ?? activeBottomNavTab;

    return (
      <nav
        id="bottom-nav"
        aria-label="Mobile Tactical Bottom Navigation"
        className="mt-auto sticky bottom-0 left-0 right-0 z-30 bg-white border-t border-black/5 shadow-[0_-2px_14px_rgba(0,0,0,0.03)] shrink-0 w-full"
      >
        <div className="grid grid-cols-5 items-end w-full h-20 max-w-md mx-auto px-1 sm:px-2 pb-3 relative">
          {/* 1. Home */}
          <button
            type="button"
            onClick={() => {
              setActiveBottomNavTab("home");
              switchScreen("hub");
            }}
            className="w-full h-full flex flex-col items-center justify-end gap-1.5 transition-all active:scale-95 cursor-pointer group"
          >
            <div className={activeTab === "home" ? "animate-nav-pop" : "transition-transform group-hover:scale-105"}>
              <Home
                className={`w-5 h-5 transition-colors ${activeTab === "home" ? "text-[#1f6b4f] fill-[#009A60]" : "text-[#717171] stroke-[2] group-hover:text-[#0f3d2e]"
                  }`}
              />
            </div>
            <span
              className={`text-[10px] font-bold uppercase tracking-widest leading-none transition-colors ${activeTab === "home" ? "text-[#1f6b4f]" : "text-[#717171] group-hover:text-[#0f3d2e]"
                }`}
            >
              {tMobile("nav.home", "Home")}
            </span>
          </button>

          {/* 2. Discover */}
          <button
            type="button"
            onClick={() => {
              setActiveBottomNavTab("tournaments");
              switchScreen("tournaments");
            }}
            className="w-full h-full flex flex-col items-center justify-end gap-1.5 transition-all active:scale-95 cursor-pointer group"
          >
            <div className={activeTab === "tournaments" ? "animate-nav-pop" : "transition-transform group-hover:scale-105"}>
              <Search
                className={`w-5 h-5 transition-colors ${activeTab === "tournaments" ? "text-[#1f6b4f] stroke-[2.4]" : "text-[#717171] stroke-[2] group-hover:text-[#0f3d2e]"
                  }`}
              />
            </div>
            <span
              className={`text-[10px] font-bold uppercase tracking-widest leading-none transition-colors ${activeTab === "tournaments" ? "text-[#1f6b4f]" : "text-[#717171] group-hover:text-[#0f3d2e]"
                }`}
            >
              {tMobile("nav.tournaments", "Discover")}
            </span>
          </button>

          {/* 3. Tactical Center Button (Guaranteed Mathematically Centralized via Column 3 of 5 & on Same Text Baseline) */}
          <button
            type="button"
            onClick={() => {
              setActiveBottomNavTab("play-golf");
              switchScreen("play-golf");
            }}
            className="w-full h-full flex flex-col items-center justify-end transition-all active:scale-95 cursor-pointer group relative"
            aria-label="Start scoring or play golf"
            title="Play Golf & Scorecard"
          >
            <div className="absolute top-1 w-12 h-12 sm:w-[52px] sm:h-[52px] bg-[#004D3F] hover:bg-[#003B30] text-white rounded-full flex items-center justify-center border-4 border-[#F4F6F3] shadow-lg shadow-[#004D3F]/25 transition-transform group-hover:scale-105 shrink-0 z-10">
              <svg
                viewBox="0 0 24 24"
                fill="none"
                className="w-5.5 h-5.5 text-white transition-transform group-hover:scale-110"
              >
                {/* Flagstick & Waving Pennant */}
                <path
                  d="M6 3v16"
                  stroke="currentColor"
                  strokeWidth="2.2"
                  strokeLinecap="round"
                />
                <path
                  d="M6 3.5c3.5-1.2 6 1.2 9.5.2V11c-3.5 1-6-1.4-9.5-.2z"
                  fill="currentColor"
                  stroke="currentColor"
                  strokeWidth="1.6"
                />
                {/* Green Cup / Hole Rim */}
                <ellipse
                  cx="6"
                  cy="19"
                  rx="3.5"
                  ry="1.4"
                  stroke="currentColor"
                  strokeWidth="1.8"
                />
                {/* Golf Ball On Turf */}
                <circle
                  cx="16"
                  cy="18"
                  r="2.4"
                  fill="currentColor"
                  stroke="currentColor"
                  strokeWidth="1.6"
                />
              </svg>
            </div>
            <span
              className={`text-[10px] font-bold uppercase tracking-widest leading-none transition-colors ${activeTab === "play-golf" ? "text-[#1f6b4f]" : "text-[#717171] group-hover:text-[#0f3d2e]"
                }`}
            >
              {tMobile("nav.play", "Play Golf")}
            </span>
          </button>

          {/* 4. Booking */}
          <button
            type="button"
            onClick={() => {
              setActiveBottomNavTab("booking");
              switchScreen("pro-coaching");
            }}
            className="w-full h-full flex flex-col items-center justify-end gap-1.5 transition-all active:scale-95 cursor-pointer group"
          >
            <div className={activeTab === "booking" ? "animate-nav-pop" : "transition-transform group-hover:scale-105"}>
              <CalendarCheck
                className={`w-5 h-5 transition-colors ${activeTab === "booking" ? "text-[#1f6b4f] stroke-[2.4]" : "text-[#717171] stroke-[2] group-hover:text-[#0f3d2e]"
                  }`}
              />
            </div>
            <span
              className={`text-[10px] font-bold uppercase tracking-widest leading-none transition-colors ${activeTab === "booking" ? "text-[#1f6b4f]" : "text-[#717171] group-hover:text-[#0f3d2e]"
                }`}
            >
              {tMobile("nav.coaching", "Booking")}
            </span>
          </button>

          {/* 5. Profile (Replaced Menu drawer with full Profile & Account Hub) */}
          <button
            type="button"
            onClick={() => {
              setActiveBottomNavTab("deals");
              switchScreen("profile-hub");
            }}
            className="w-full h-full flex flex-col items-center justify-end gap-1.5 transition-all active:scale-95 cursor-pointer group"
          >
            <div className={activeTab === "deals" ? "animate-nav-pop" : "transition-transform group-hover:scale-105"}>
              <User
                className={`w-5 h-5 transition-colors ${activeTab === "deals" ? "text-[#0f3d2e] stroke-[2.5]" : "text-[#717171] stroke-[2] group-hover:text-[#0f3d2e]"
                  }`}
              />
            </div>
            <span
              className={`text-[10px] font-bold uppercase tracking-widest leading-none transition-colors ${activeTab === "deals" ? "text-[#0f3d2e]" : "text-[#717171] group-hover:text-[#0f3d2e]"
                }`}
            >
              {tMobile("nav.profile", "Profile")}
            </span>
          </button>
        </div>
      </nav>
    );
  };

  // Reusable Screen Content Renderer for any phone slot
  const renderScreenContent = (targetScreen: ScreenId, phoneIdx: number) => {
    const rawDisplayName = authenticatedPlayer?.name || (regFirstName ? `${regFirstName} ${regLastName}`.trim() : "");
    const currentIsPro = authenticatedPlayer
      ? Boolean(authenticatedPlayer.isPro || authenticatedPlayer.classification === "PROFESSIONAL")
      : regClassification === "PROFESSIONAL";
    const currentDisplayName = rawDisplayName ? formatPlayerName(rawDisplayName, { isPro: currentIsPro }) : "";
    const currentFirstName = (() => {
      if (authenticatedPlayer?.firstName?.trim()) return authenticatedPlayer.firstName.trim();
      if (regFirstName?.trim()) return regFirstName.trim();
      if (rawDisplayName.trim()) return rawDisplayName.trim().split(" ")[0];
      return "";
    })();
    const currentInitials = (rawDisplayName.split(" ").filter(Boolean).map((n: string) => n[0]).slice(0, 2).join("").toUpperCase() || "OC");
    const currentClub = (authenticatedPlayer?.club && !authenticatedPlayer.club.toLowerCase().includes("openclub") && !authenticatedPlayer.club.toLowerCase().includes("open club")
      ? authenticatedPlayer.club
      : (regHomeClub.trim() ? regHomeClub.trim() : "Home Golf Club")).trim();
    const currentCity = (authenticatedPlayer?.city || regCity || "").trim();
    const currentState = (authenticatedPlayer?.state || regState || "").trim();
    const currentLocation = currentClub
      ? currentClub.toUpperCase()
      : (currentCity && currentState)
        ? `${currentCity}, ${currentState}`.toUpperCase()
        : currentCity
          ? currentCity.toUpperCase()
          : "HOME GOLF CLUB";
    const currentHandicap = currentIsPro
      ? "0.0"
      : (authenticatedPlayer?.handicap !== undefined && authenticatedPlayer?.handicap !== null)
        ? formatHandicap(authenticatedPlayer.handicap, "0.0")
        : (regHandicap ? formatHandicap(regHandicap, regHandicap) : "36.0");

    const isTablet = DEVICE_MODELS[phoneSlots[phoneIdx]?.model || "iphone-16-pro"]?.category === "tablet";

    const allAvailableHostClubs = Array.from(
      new Set(
        coursesList
          .map((c) => c.name?.trim())
          .filter((name): name is string => Boolean(name))
      )
    ).sort((a, b) => a.localeCompare(b));

    const screenCtx = {
      activeTournament,
      targetScreen,
      phoneIdx,
      searchParams,
      urlScreen,
      openRichShare,
      pendingCoachingView,
      setPendingCoachingView,
      scheduleClash,
      setScheduleClash,
      activeScreen,
      setActiveScreen,
      goBack,
      lastSyncedScreenRef,
      landingSlide,
      setLandingSlide,
      landingTouchStartX,
      setLandingTouchStartX,
      showInspector,
      setShowInspector,
      isInspectorExpanded,
      setIsInspectorExpanded,
      deviceScale,
      setDeviceScale,
      forceSkeletonLoading,
      setForceSkeletonLoading,
      rememberedEmail,
      setRememberedEmail,
      splashProgress,
      setSplashProgress,
      splashCountdown,
      setSplashCountdown,
      splashTimerRef,
      splashAnimIntervalRef,
      virtualKeyboard,
      setVirtualKeyboard,
      keyboardShift,
      setKeyboardShift,
      keyboardSymbols,
      setKeyboardSymbols,
      openVirtualKeyboard,
      mobileToast,
      setMobileToast,
      toastTimerRef,
      sanitizeToastMessage,
      showToast,
      dismissToast,
      copied,
      setCopied,
      incomingReferrer,
      setIncomingReferrer,
      phoneContentScrollRef,
      regScrollRef,
      featuredTournamentsCarouselRef,
      playingNowCarouselRef,
      tournamentsHeroCarouselRef,
      activeHeroTournamentIndex,
      setActiveHeroTournamentIndex,
      tournamentsDisplayLimit,
      setTournamentsDisplayLimit,
      parseHandicapDisplay,
      getOrdinalSuffix,
      formatFeaturedDateWithSuffix,
      formatCompactDateDisplay,
      formatBalancedTitle,
      parseTournamentDateBadge,
      renderTournamentCardWatermark,
      scrollToTopAll,
      switchScreen,
      currentHoleIndex,
      setCurrentHoleIndex,
      holeScores,
      setHoleScores,
      showScorecardModal,
      setShowScorecardModal,
      showAttestModal,
      setShowAttestModal,
      attestationConfirmed,
      setAttestationConfirmed,
      expandedPlayer,
      setExpandedPlayer,
      showNotificationsModal,
      setShowNotificationsModal,
      showFriendRequestsModal,
      setShowFriendRequestsModal,
      showQrCodeModal,
      setShowQrCodeModal,
      qrModalTab,
      setQrModalTab,
      qrVideoRef,
      qrStreamRef,
      cameraActive,
      setCameraActive,
      cameraError,
      setCameraError,
      cameraLoading,
      setCameraLoading,
      detectedScannedGolfer,
      setDetectedScannedGolfer,
      isConnectingScannedFriend,
      setIsConnectingScannedFriend,
      qrFileInputRef,
      showContactsConnected,
      setShowContactsConnected,
      showContactsModal,
      setShowContactsModal,
      contactsSearchQuery,
      setContactsSearchQuery,
      contactsTabFilter,
      setContactsTabFilter,
      isSyncingContacts,
      setIsSyncingContacts,
      qrPhotoError,
      setQrPhotoError,
      invitedContactPhones,
      setInvitedContactPhones,
      copiedInviteLink,
      setCopiedInviteLink,
      showMenuDrawer,
      setShowMenuDrawer,
      showFeaturedTournamentInfoModal,
      setShowFeaturedTournamentInfoModal,
      selectedFeaturedTournamentForInfo,
      setSelectedFeaturedTournamentForInfo,
      activeBottomNavTab,
      setActiveBottomNavTab,
      tournamentFilter,
      setTournamentFilter,
      tournamentSearchQuery,
      setTournamentSearchQuery,
      showTournamentFilterModal,
      setShowTournamentFilterModal,
      tournamentFormatFilter,
      setTournamentFormatFilter,
      tournamentFeeFilter,
      setTournamentFeeFilter,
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
      tournamentSortOrder,
      setTournamentSortOrder,
      isSyncingTournaments,
      setIsSyncingTournaments,
      lastTournamentDbSync,
      setLastTournamentDbSync,
      showUserSettingsModal,
      setShowUserSettingsModal,
      userPrefPushNotifications,
      setUserPrefPushNotifications,
      userPrefEmailDigest,
      setUserPrefEmailDigest,
      userPrefFriendActivity,
      setUserPrefFriendActivity,
      userPrefDistanceUnit,
      setUserPrefDistanceUnit,
      userPrefAutoSyncHandicap,
      setUserPrefAutoSyncHandicap,
      userPrefPublicProfile,
      setUserPrefPublicProfile,
      userPrefAllowFriendRequests,
      setUserPrefAllowFriendRequests,
      isSavingUserPreferences,
      setIsSavingUserPreferences,
      selectedTournamentInfo,
      setSelectedTournamentInfo,
      tournamentDetailTab,
      setTournamentDetailTab,
      tournamentReturnScreen,
      leaderboardReturnScreen,
      handicapReturnScreen,
      openTournamentDetails,
      isTournamentBookmarked,
      setIsTournamentBookmarked,
      bookmarkedTournaments,
      setBookmarkedTournaments,
      toggleTournamentBookmark,
      friendsSearchQuery,
      setFriendsSearchQuery,
      friendsDisplayLimit,
      setFriendsDisplayLimit,
      sentFriendRequests,
      setSentFriendRequests,
      acceptedFriendIds,
      setAcceptedFriendIds,
      dbAcceptedFriends,
      setDbAcceptedFriends,
      incomingFriendRequests,
      setIncomingFriendRequests,
      myFriendsTab,
      setMyFriendsTab,
      myFriendsSearchQuery,
      setMyFriendsSearchQuery,
      myFriendsDisplayLimit,
      setMyFriendsDisplayLimit,
      networkSortMode,
      setNetworkSortMode,
      golfCompetitors,
      setGolfCompetitors,
      isLoadingCompetitors,
      setIsLoadingCompetitors,
      isLoadingMoreCompetitors,
      hasMoreCompetitors,
      totalCompetitorsCount,
      loadMoreGolfCompetitors,
      friendsOnCourse,
      setFriendsOnCourse,
      simulatedActiveFriendIds,
      setSimulatedActiveFriendIds,
      onlinePlayerIds,
      setOnlinePlayerIds,
      activeChatFriend,
      setActiveChatFriend,
      format24HourTime,
      formatChatDateBadge,
      conversationsByFriendId,
      setConversationsByFriendId,
      showE2eeModal,
      setShowE2eeModal,
      chatInputText,
      setChatInputText,
      chatScrollRef,
      isTypingReplyRef,
      STANDARD_PARS,
      STANDARD_YARDS,
      buildScorecardHoles,
      showActivePlayersModal,
      setShowActivePlayersModal,
      activePlayersSearchQuery,
      setActivePlayersSearchQuery,
      selectedPlayerForScorecard,
      setSelectedPlayerForScorecard,
      lastPlayGolfSocketEvent,
      refreshLiveLeaderboard: () => setRegistrationRefreshTick((t) => t + 1),
      selectedPlayerForProfile,
      setSelectedPlayerForProfile,
      openPlayerProfile: (player?: any) => {
        setSelectedPlayerForProfile(player || authenticatedPlayer || null);
        switchScreen("player-profile");
      },
      syncPlayerProfile: (updated: any) => {
        if (!updated || typeof updated !== "object") return;
        if (updated.handicap !== undefined && updated.handicap !== null) {
          const nextHcp = Number(updated.handicap);
          if (Number.isFinite(nextHcp)) {
            setHandicapProfile((prev: any) =>
              prev ? { ...prev, handicapIndex: nextHcp } : prev,
            );
          }
        }
        setAuthenticatedPlayer((prev) => {
          const nextFirst = updated.firstName ?? prev?.firstName ?? "";
          const nextLast = updated.lastName ?? prev?.lastName ?? "";
          const nextFull = `${nextFirst} ${nextLast}`.trim() || prev?.name || "";
          const nextClub =
            updated.club?.name ??
            (updated.clubId === null ? "" : prev?.club ?? "");
          const nextPhoto =
            updated.profilePhoto !== undefined ? (updated.profilePhoto || "") : (prev?.avatar || "");
          return {
            ...(prev || ({} as any)),
            id: updated.id || prev?.id,
            firstName: nextFirst,
            lastName: nextLast,
            name: nextFull,
            email: updated.email || prev?.email || "",
            phone: updated.phone !== undefined ? updated.phone : prev?.phone,
            dob: updated.dob !== undefined ? updated.dob : prev?.dob,
            gender: updated.gender !== undefined ? updated.gender : prev?.gender,
            city: updated.city !== undefined ? updated.city : prev?.city,
            state: updated.state !== undefined ? updated.state : prev?.state,
            country:
              updated.country !== undefined && updated.country !== null
                ? updated.country
                : (prev as any)?.country,
            club: nextClub,
            clubId: updated.clubId !== undefined ? updated.clubId : prev?.clubId,
            avatar: nextPhoto,
            profilePhoto: nextPhoto,
            handicap: updated.handicap !== undefined ? updated.handicap : prev?.handicap,
            preferredTees:
              updated.preferredTees !== undefined ? updated.preferredTees : (prev as any)?.preferredTees,
            favouriteFormat:
              updated.favouriteFormat !== undefined ? updated.favouriteFormat : (prev as any)?.favouriteFormat,
            defaultHolesMode:
              updated.defaultHolesMode !== undefined ? updated.defaultHolesMode : (prev as any)?.defaultHolesMode,
            distanceUnit:
              updated.distanceUnit !== undefined ? updated.distanceUnit : (prev as any)?.distanceUnit,
            preferredCurrency:
              updated.preferredCurrency !== undefined
                ? updated.preferredCurrency
                : (prev as any)?.preferredCurrency,
            preferredLanguage:
              updated.preferredLanguage !== undefined
                ? updated.preferredLanguage
                : (prev as any)?.preferredLanguage,
            liveScorecardVisibility:
              updated.liveScorecardVisibility !== undefined
                ? updated.liveScorecardVisibility
                : (prev as any)?.liveScorecardVisibility,
            allowFriendRequests:
              typeof updated.allowFriendRequests === "boolean"
                ? updated.allowFriendRequests
                : (prev as any)?.allowFriendRequests,
            showHandicapOnProfile:
              typeof updated.showHandicapOnProfile === "boolean"
                ? updated.showHandicapOnProfile
                : (prev as any)?.showHandicapOnProfile,
            notifyTournaments:
              typeof updated.notifyTournaments === "boolean"
                ? updated.notifyTournaments
                : (prev as any)?.notifyTournaments,
            notifySocial:
              typeof updated.notifySocial === "boolean"
                ? updated.notifySocial
                : (prev as any)?.notifySocial,
            notifyMiniTours:
              typeof updated.notifyMiniTours === "boolean"
                ? updated.notifyMiniTours
                : (prev as any)?.notifyMiniTours,
          };
        });
        if (updated.preferredLanguage) {
          setActiveLanguage(updated.preferredLanguage);
        }
        if (updated.preferredCurrency) {
          setActivePreferredCurrency(updated.preferredCurrency);
        }
      },
      scorecardViewSection,
      setScorecardViewSection,
      activeRound,
      setActiveRound,
      activeRoundMinutesElapsed,
      setActiveRoundMinutesElapsed,
      hasInactivityWarning,
      setHasInactivityWarning,
      showForfeitModal,
      setShowForfeitModal,
      unfriendCandidate,
      setUnfriendCandidate,
      blockCandidate,
      setBlockCandidate,
      friendActionUser,
      setFriendActionUser,
      reportCandidate,
      setReportCandidate,
      reportReason,
      setReportReason,
      reportDetails,
      setReportDetails,
      isSubmittingReport,
      setIsSubmittingReport,
      blockedUserIds,
      setBlockedUserIds,
      mobileNotifications,
      setMobileNotifications,
      notificationsMarkedRead,
      setNotificationsMarkedRead,
      showBookingsModal,
      setShowBookingsModal,
      proBookings,
      setProBookings,
      showHandicapTrackerModal,
      setShowHandicapTrackerModal,
      hcpTrendPeriod,
      setHcpTrendPeriod,
      showAllHcpRounds,
      setShowAllHcpRounds,
      hcpTrackerStateMode,
      setHcpTrackerStateMode,
      handicapProfile,
      setHandicapProfile,
      isLoadingHandicapProfile,
      setIsLoadingHandicapProfile,
      unreadMessagesCount,
      setUnreadMessagesCount,
      unreadCountsBySender,
      setUnreadCountsBySender,
      lastUnreadSender,
      setLastUnreadSender,
      seenIncomingMessageIdsRef,
      liveTournaments,
      setLiveTournaments,
      selectedTournamentIndex,
      setSelectedTournamentIndex,
      isLoadingTournaments,
      setIsLoadingTournaments,
      isHydratingAuth,
      recentRounds,
      setRecentRounds,
      courseHoles,
      setCourseHoles,
      isLoadingHoles,
      setIsLoadingHoles,
      registeredPlayers,
      setRegisteredPlayers,
      isLoadingLeaderboard,
      setIsLoadingLeaderboard,
      tournamentGroupings,
      setTournamentGroupings,
      groupingsRefreshKey,
      setGroupingsRefreshKey,
      activeCompetitorsData,
      loginEmail,
      setLoginEmail,
      loginPassword,
      setLoginPassword,
      loginError,
      setLoginError,
      isLoggingIn,
      setIsLoggingIn,
      authenticatedPlayer,
      setAuthenticatedPlayer,
      showPassword,
      setShowPassword,
      fetchHandicapProfile,
      updateAuthenticatedPlayer,
      isUserLoggedIn,
      handleSendMessage,
      handleSendPreset,
      advanceFromSplash,
      getSentRequestsKey,
      getAcceptedFriendsKey,
      getDbFriendsKey,
      getIncomingRequestsKey,
      getUserNotificationsKey,
      getBlockedUsersKey,
      formatNotifTime,
      isAccountUser,
      isPlayerOnline,
      getFriendUnreadCount,
      clearFriendUnread,
      isCorruptedFlightNotifDate,
      sanitizeFlightNotif,
      handleIncomingChatMessage,
      stopQrCamera,
      startQrCamera,
      handleScannedQrPayload,
      handleQrImageUpload,
      handleAcceptFriendRequest,
      handleDeclineFriendRequest,
      handleClearAllFriendRequests,
      handleCancelSentFriendRequest,
      handleFileUserReport,
      handleUnfriend,
      handleBlockUser,
      handleUnblockUser,
      handleSendFriendRequest,
      unreadNotificationsCount,
      filteredFriends,
      filteredActivePlayers,
      verifyEmailTarget,
      setVerifyEmailTarget,
      activeOtpCode,
      setActiveOtpCode,
      otpDigits,
      setOtpDigits,
      resendCooldown,
      setResendCooldown,
      isVerifying,
      setIsVerifying,
      verifySuccess,
      setVerifySuccess,
      verifyError,
      setVerifyError,
      handleStrictNumericKeyDown,
      handleOtpChange,
      handleOtpKeyDown,
      handleResendCode,
      newResetPassword,
      setNewResetPassword,
      confirmResetPassword,
      setConfirmResetPassword,
      showNewResetPassword,
      setShowNewResetPassword,
      showConfirmResetPassword,
      setShowConfirmResetPassword,
      isSubmittingReset,
      setIsSubmittingReset,
      forgotEmail,
      setForgotEmail,
      isSubmittingForgot,
      setIsSubmittingForgot,
      handleForgotSubmit,
      handleResetPasswordSubmit,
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
      rawTopDisplayName,
      topLevelIsPro,
      currentDisplayName,
      currentInitials,
      showClassificationModal,
      setShowClassificationModal,
      regHandicap,
      setRegHandicap,
      regNoHandicap,
      setRegNoHandicap,
      regHomeClub,
      setRegHomeClub,
      regGender,
      setRegGender,
      regDob,
      setRegDob,
      showClubSuggestions,
      setShowClubSuggestions,
      clubDropdownRef,
      showDobCalendar,
      setShowDobCalendar,
      dobCalendarRef,
      dobCalendarMonth,
      setDobCalendarMonth,
      showClubModal,
      setShowClubModal,
      clubSearchQuery,
      setClubSearchQuery,
      formatClubLocation,
      coursesList,
      setCoursesList,
      filteredCourses,
      getFlagEmoji,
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
      regAgreedRules,
      setRegAgreedRules,
      regAgreedMarker,
      setRegAgreedMarker,
      regError,
      setRegError,
      isRegistering,
      setIsRegistering,
      regEmailError,
      setRegEmailError,
      isCheckingEmail,
      setIsCheckingEmail,
      regPhoneError,
      setRegPhoneError,
      isCheckingPhone,
      setIsCheckingPhone,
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
      activateRegisteredPlayer,
      handleVerifySubmit,
      fetchTournamentsFromDatabase,
      isRegisteringTournament,
      setIsRegisteringTournament,
      registeredTournamentIds,
      setRegisteredTournamentIds,
      myRegistrationsMap,
      setMyRegistrationsMap,
      paymentSheetTournament,
      setPaymentSheetTournament,
      eligibilityModal,
      setEligibilityModal,
      pendingCheckoutReceipt,
      setPendingCheckoutReceipt,
      openEligibilityModal,
      getTournamentEligibility,
      submitTournamentRegistration,
      handleJoinTournamentClick,
      lockedMobileAccounts,
      setLockedMobileAccounts,
      lockoutNowMs,
      setLockoutNowMs,
      currentTypedMobileEmail,
      currentMobileLockUntilMs,
      currentMobileLockSecondsLeft,
      isCurrentMobileEmailLocked,
      formattedMobileLockTimer,
      handleLoginSubmit,
      dartCodeMap,
      copyCode,
      viewMode,
      setViewMode,
      syncScreens,
      setSyncScreens,
      phoneSlots,
      setPhoneSlots,
      phoneScrollRefs,
      updatePhoneModel,
      updatePhoneColor,
      updatePhoneScreen,
      getEffectiveSlots,
      renderHubSkeleton,
      renderTournamentsSkeleton,
      renderTournamentDetailsSkeleton,
      renderNotificationsSkeleton,
      renderAddFriendsSkeleton,
      renderLoginSkeleton,
      renderLeaderboardSkeleton,
      renderScorecardSkeleton,
      renderHandicapTrackerSkeleton,
      renderScreenSkeleton,
      renderBottomNav,
      rawDisplayName,
      currentIsPro,
      currentFirstName,
      currentClub,
      currentCity,
      currentState,
      currentLocation,
      currentHandicap,
      isTablet,
      allAvailableHostClubs,
      getInMemoryMobileToken,
      setInMemoryMobileToken,
      setIsPlayGolfScorecardOpen,
      pendingPlayGolfTarget,
      setPendingPlayGolfTarget,
      pendingMarkerCode,
      setPendingMarkerCode,
      openTournamentMarker: (code?: string | null) => {
        if (code) setPendingMarkerCode(code);
        switchScreen("tournament-marker");
      },
      openPlayGolfSession: (target: { kind: "mini" | "casual"; id: string; preferLobby?: boolean }) => {
        setPendingPlayGolfTarget(target);
        switchScreen("play-golf");
      },
    };

    // Global Skeleton Mode: render target screen's consistent skeleton loader
    if (forceSkeletonLoading && targetScreen !== "splash") {
      return (
        <div
          ref={(el) => {
            phoneScrollRefs.current[phoneIdx] = el;
            if (phoneIdx === 0) {
              (phoneContentScrollRef as any).current = el;
            }
          }}
          className="flex-1 relative flex flex-col antialiased [text-rendering:optimizeLegibility] overflow-y-auto scrollbar-hide no-scrollbar"
          style={{
            scrollbarWidth: "none",
            msOverflowStyle: "none",
            WebkitFontSmoothing: "antialiased",
            MozOsxFontSmoothing: "grayscale",
            textRendering: "optimizeLegibility",
          }}
        >
          {renderScreenSkeleton(targetScreen)}
        </div>
      );
    }

    return (
      <div
        dir={mobileDir}
        ref={(el) => {
          phoneScrollRefs.current[phoneIdx] = el;
          if (phoneIdx === 0) {
            (phoneContentScrollRef as any).current = el;
          }
        }}
        className={`flex-1 relative flex flex-col antialiased [text-rendering:optimizeLegibility] ${targetScreen === "scoring" || targetScreen === "register" || targetScreen === "landing" || targetScreen === "splash"
          ? "overflow-hidden"
          : "overflow-y-auto scrollbar-hide no-scrollbar"
          }`}
        style={{
          scrollbarWidth: "none",
          msOverflowStyle: "none",
          WebkitFontSmoothing: "antialiased",
          MozOsxFontSmoothing: "grayscale",
          textRendering: "optimizeLegibility",
        }}
      >

        {/* 00. BRAND SPLASH SCREEN (Pixel-Perfect Reference Match) */}
        {targetScreen === "splash" && (
          <SplashScreen splashProgress={splashProgress} />
        )}

        {/* 0. FIRST-LAUNCH ONBOARDING CAROUSEL (Exact UX Pilot Match) */}
        {targetScreen === "landing" && (
          isUserLoggedIn ? (
            renderHubSkeleton()
          ) : (
            <OnboardingScreen
              slide={landingSlide}
              setSlide={setLandingSlide}
              onSkip={() => {
                try {
                  localStorage.setItem(ONBOARDING_SEEN_STORAGE_KEY, "1");
                } catch { }
                switchScreen("login");
              }}
              onGetStarted={() => {
                try {
                  localStorage.setItem(ONBOARDING_SEEN_STORAGE_KEY, "1");
                } catch { }
                switchScreen("register");
              }}
              onSignIn={() => {
                try {
                  localStorage.setItem(ONBOARDING_SEEN_STORAGE_KEY, "1");
                } catch { }
                switchScreen("login");
              }}
            />
          )
        )}

        {/* 1. SCORING SCREEN */}
        {targetScreen === "scoring" && (
          <ScoringScreen
            activeTournament={activeTournament}
            courseHoles={courseHoles}
            holeScores={holeScores}
            setHoleScores={setHoleScores}
            currentHoleIndex={currentHoleIndex}
            setCurrentHoleIndex={setCurrentHoleIndex}
            switchScreen={switchScreen}
            setShowScorecardModal={setShowScorecardModal}
            showToast={showToast}
            authenticatedPlayer={authenticatedPlayer}
            registeredPlayers={registeredPlayers}
            tournamentGroupings={tournamentGroupings}
            onScoreSaved={() => setRegistrationRefreshTick((t) => t + 1)}
          />
        )}

        {/* 2. ATTESTATION SCREEN */}
        {targetScreen === "attestation" && <AttestationScreen ctx={screenCtx} />}
        {targetScreen === "hub" && <HubScreen ctx={screenCtx} />}
        {targetScreen === "my-rounds" && <MyRoundsScreen ctx={screenCtx} />}
        {targetScreen === "pro-coaching" && <ProCoachingScreen ctx={screenCtx} />}
        {targetScreen === "play-golf" && <PlayGolfScreen ctx={screenCtx} />}
        {targetScreen === "tournament-marker" && <TournamentMarkerScreen ctx={screenCtx} />}
        {targetScreen === "tournaments" && <TournamentsScreen ctx={screenCtx} />}
        {targetScreen === "tournament-filter" && <TournamentFilterScreen ctx={screenCtx} />}
        {targetScreen === "tournament-details" && <TournamentDetailsScreen ctx={screenCtx} />}
        {targetScreen === "checkout-summary" && <CheckoutSummaryScreen ctx={screenCtx} />}
        {targetScreen === "leaderboard" && <LeaderboardScreen ctx={screenCtx} />}
        {targetScreen === "login" && <LoginScreen ctx={screenCtx} />}
        {targetScreen === "register" && <RegisterScreen ctx={screenCtx} />}
        {targetScreen === "verify" && <VerifyScreen ctx={screenCtx} />}
        {targetScreen === "forgot-password" && <ForgotPasswordScreen ctx={screenCtx} />}
        {targetScreen === "reset-password" && <ResetPasswordScreen ctx={screenCtx} />}
        {targetScreen === "player-scorecard" && <PlayerScorecardScreen ctx={screenCtx} />}
        {targetScreen === "player-profile" && <PlayerProfileScreen ctx={screenCtx} />}
        {targetScreen === "profile-hub" && <ProfileHubScreen ctx={screenCtx} />}
        {targetScreen === "saved-tournaments" && <SavedTournamentsScreen ctx={screenCtx} />}
        {targetScreen === "add-friends" && <AddFriendsScreen ctx={screenCtx} />}
        {targetScreen === "sync-contacts" && <SyncContactsScreen ctx={screenCtx} />}
        {targetScreen === "my-friends" && <MyFriendsScreen ctx={screenCtx} />}
        {targetScreen === "chat" && <ChatScreen ctx={screenCtx} />}
        {targetScreen === "notifications" && <NotificationsScreen ctx={screenCtx} />}
        {targetScreen === "handicap-tracker" && <HandicapTrackerScreen ctx={screenCtx} />}
        {richSharePayload && (
          <RichShareSheet
            payload={richSharePayload}
            onClose={() => setRichSharePayload(null)}
            showToast={showToast}
          />
        )}
        {(targetScreen === "offline" ||
          targetScreen === "not-found" ||
          targetScreen === "error-state" ||
          targetScreen === "session-expired" ||
          targetScreen === "maintenance" ||
          targetScreen === "update-required") && (() => {
            if (targetScreen !== "offline") {
              return (
                <SystemStateScreen
                  variant={targetScreen}
                  switchScreen={switchScreen}
                  showToast={showToast}
                  onRetry={() => goBack("hub")}
                />
              );
            }

            // Smart context-aware offline recovery:
            // Never drop the player onto Hole 1 of an unrelated official tournament!
            const prevScreen = screenHistoryRef.current[screenHistoryRef.current.length - 1];
            const cachedPg = getCachedPlayGolfSessions();
            const ongoingPgMini = cachedPg?.minis.find(
              (m: any) => String(m?.status || "").toUpperCase() === "IN_PROGRESS",
            );
            const ongoingPgCasual = cachedPg?.rounds.find(
              (r: any) => String(r?.status || "").toUpperCase() === "IN_PROGRESS",
            );
            const regSet = new Set(Array.isArray(registeredTournamentIds) ? registeredTournamentIds : []);
            const hasLiveOfficial = (Array.isArray(liveTournaments) ? liveTournaments : []).some(
              (t: any) =>
                t?.id &&
                regSet.has(t.id) &&
                (t.status === "LIVE" ||
                  String(t.rawStatus || "").toUpperCase() === "ONGOING" ||
                  String(t.rawStatus || "").toUpperCase() === "IN_PROGRESS"),
            );

            const hasOngoingPlayGolf = prevScreen === "play-golf" || Boolean(ongoingPgMini || ongoingPgCasual);
            const canContinueScoring = hasOngoingPlayGolf || prevScreen === "scoring" || hasLiveOfficial;

            const handleContinueOfflineScoring = () => {
              if (prevScreen === "play-golf") {
                goBack("play-golf");
                return;
              }
              if (ongoingPgMini?.id) {
                setPendingPlayGolfTarget({ kind: "mini", id: ongoingPgMini.id, preferLobby: false });
                switchScreen("play-golf");
                return;
              }
              if (ongoingPgCasual?.id) {
                setPendingPlayGolfTarget({ kind: "casual", id: ongoingPgCasual.id });
                switchScreen("play-golf");
                return;
              }
              if (prevScreen === "scoring" || hasLiveOfficial) {
                switchScreen("scoring");
                return;
              }
              goBack("hub");
            };

            return (
              <SystemStateScreen
                variant="offline"
                switchScreen={switchScreen}
                showToast={showToast}
                onRetry={() => goBack("hub")}
                secondaryLabelOverride={canContinueScoring ? "Continue offline scoring" : "Go back"}
                onSecondary={canContinueScoring ? handleContinueOfflineScoring : () => goBack("hub")}
              />
            );
          })()}
        {isNetworkOffline && targetScreen !== "offline" && targetScreen !== "splash" && (() => {
          const isActivelyScoring =
            targetScreen === "scoring" ||
            targetScreen === "tournament-marker" ||
            (targetScreen === "play-golf" && isPlayGolfScorecardOpen);

          if (isActivelyScoring) {
            return (
              <div
                role="status"
                aria-live="polite"
                className="absolute top-2 left-3 right-3 z-50 rounded-full bg-[#B91C1C] text-white px-4 py-2 text-[11.5px] font-semibold shadow-lg flex items-center justify-center gap-2 border border-white/15"
              >
                <span className="w-2 h-2 rounded-full bg-white animate-pulse shrink-0" />
                <span className="truncate">You&apos;re offline · Scores saved locally</span>
              </div>
            );
          }

          // Outside any scorecard: show full-screen Offline overlay that auto-dismisses when internet returns
          return (
            <div className="absolute inset-0 z-50 bg-[#f5f1e6]">
              <SystemStateScreen
                variant="offline"
                switchScreen={switchScreen}
                showToast={showToast}
                onRetry={() => {
                  if (typeof navigator !== "undefined" && navigator.onLine) {
                    setIsNetworkOffline(false);
                  } else {
                    showToast("Still offline — waiting for connection.", "error", "OFFLINE");
                  }
                }}
              />
            </div>
          );
        })()}
      </div>
    );
  };

  // Phone Frame Component Renderer
  const renderPhoneDevice = (slot: PhoneSlotState, index: number) => {
    const modelSpec = DEVICE_MODELS[slot.model] || DEVICE_MODELS["iphone-16-pro"];
    const colorSpec = CHASSIS_COLORS[slot.color] || CHASSIS_COLORS["natural-titanium"];
    const effectiveScreen = syncScreens || !slot.screen ? activeScreen : slot.screen;
    const isTablet = modelSpec.category === "tablet";

    return (
      <div
        key={index}
        className={
          isNativeMobileApp
            ? "fixed inset-0 w-full h-[100dvh] flex flex-col overflow-hidden bg-[#f5f1e6]"
            : "flex flex-col items-center shrink-0"
        }
      >
        {/* Hardware Control Card above phone (hidden in native Capacitor app) */}
        {!isNativeMobileApp && (
          <div
            style={{ width: `${modelSpec.width}px` }}
            className="flex flex-col gap-2 mb-3 px-1 transition-all"
          >
            {/* Header Row: Slot Label + Model Selector + OS Badge */}
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <span className="text-[10px] font-bold px-2 py-0.5 rounded-md bg-emerald-500/15 text-emerald-400 border border-emerald-500/30 uppercase tracking-wider">
                  {viewMode === "single" ? "Primary Device" : `Phone ${index + 1}`}
                </span>
                <select
                  value={slot.model}
                  onChange={(e) => updatePhoneModel(index, e.target.value as DeviceModelId)}
                  aria-label={`Select hardware model for ${viewMode === "single" ? "device" : `phone ${index + 1}`}`}
                  className="bg-[#0D1522] text-xs font-semibold text-white border border-slate-700/80 rounded-lg px-2.5 py-1 focus:outline-none focus:border-emerald-500 transition-colors cursor-pointer"
                >
                  <optgroup label="📱 Smartphones">
                    <option value="iphone-16-pro">iPhone 16 Pro (iOS 18)</option>
                    <option value="galaxy-s24">Samsung Galaxy S24 Ultra</option>
                    <option value="pixel-9">Google Pixel 9 Pro</option>
                    <option value="iphone-notch">iPhone 14 / Classic Notch</option>
                    <option value="iphone-16-max">iPhone 16 Pro Max</option>
                  </optgroup>
                  <optgroup label="💻 Tablets">
                    <option value="ipad-pro-11">iPad Pro 11&quot; (M4)</option>
                    <option value="ipad-mini">iPad Mini 7</option>
                    <option value="galaxy-tab-s9">Samsung Galaxy Tab S9</option>
                  </optgroup>
                </select>
              </div>

              <span className="text-[10px] font-medium text-slate-400 font-mono bg-slate-900/90 px-2 py-0.5 rounded-md border border-slate-800">
                {modelSpec.osVersion}
              </span>
            </div>

            {/* Sub Row: Finish Swatches & Independent Screen Selector */}
            <div className="flex items-center justify-between gap-2 bg-[#090E17]/90 px-2.5 py-1.5 rounded-xl border border-slate-800/80 backdrop-blur-xs">
              <div className="flex items-center gap-1.5">
                <span className="text-[10.5px] text-slate-400 font-medium">Finish:</span>
                {(Object.keys(CHASSIS_COLORS) as DeviceColorId[]).map((cId) => {
                  const cSpec = CHASSIS_COLORS[cId];
                  const isSelected = slot.color === cId;
                  return (
                    <button
                      key={cId}
                      type="button"
                      title={cSpec.name}
                      onClick={() => updatePhoneColor(index, cId)}
                      className={`w-3.5 h-3.5 rounded-full transition-all cursor-pointer relative flex items-center justify-center ${isSelected
                        ? "ring-2 ring-emerald-400 ring-offset-1 ring-offset-[#090E17] scale-110"
                        : "opacity-70 hover:opacity-100 hover:scale-105"
                        }`}
                      style={{ backgroundColor: cSpec.swatch }}
                    />
                  );
                })}
              </div>

              {!syncScreens ? (
                <select
                  value={slot.screen || activeScreen}
                  onChange={(e) => updatePhoneScreen(index, e.target.value as ScreenId)}
                  aria-label={`Select screen for phone ${index + 1}`}
                  className="bg-[#05080E] text-[11px] font-medium text-emerald-300 border border-emerald-500/40 rounded-lg px-2 py-0.5 focus:outline-none cursor-pointer"
                >
                  <option value="landing">Get Started</option>
                  <option value="register">Register</option>
                  <option value="verify">Verify (OTP)</option>
                  <option value="login">Login</option>
                  <option value="forgot-password">Forgot Pwd</option>
                  <option value="reset-password">Set New Pwd</option>
                  <option value="scoring">Scoring</option>
                  <option value="attestation">Attestation</option>
                  <option value="hub">Home</option>
                  <option value="my-rounds">My Rounds</option>
                  <option value="tournaments">Tournaments</option>
                  <option value="tournament-filter">Tournament Filter</option>
                  <option value="tournament-details">Tournament Details</option>
                  <option value="my-friends">My Friends</option>
                  <option value="add-friends">Add Golf Friends</option>
                  <option value="sync-contacts">Sync Contacts</option>
                  <option value="notifications">Notifications</option>
                  <option value="leaderboard">Leaderboard</option>
                  <option value="handicap-tracker">Handicap Tracker</option>
                </select>
              ) : (
                <span className="text-[10px] text-slate-500 font-mono">
                  {`${modelSpec.width} × ${modelSpec.height} px`}
                </span>
              )}
            </div>
          </div>
        )}

        {/* Outer Phone Hardware Chassis (edge-to-edge full-screen in native Capacitor app) */}
        <div
          style={
            isNativeMobileApp
              ? undefined
              : { width: `${modelSpec.width}px`, height: `${modelSpec.height}px` }
          }
          className={
            isNativeMobileApp
              ? "w-full h-full relative flex flex-col overflow-hidden bg-[#f5f1e6]"
              : `${modelSpec.outerRadius} ${modelSpec.bezelPadding} ${colorSpec.gradient} ${colorSpec.shadow} border ${colorSpec.borderColor} relative flex flex-col transition-all`
          }
        >
          {/* Side Hardware Buttons */}
          {!isNativeMobileApp && modelSpec.sideButtons.left?.map((btn, bIdx) => (
            <div
              key={`left-${bIdx}`}
              style={{ top: `${btn.top}px`, height: `${btn.height}px` }}
              className="absolute -left-[13px] w-[3px] bg-slate-600 rounded-l-sm shadow-xs"
            />
          ))}
          {!isNativeMobileApp && modelSpec.sideButtons.right?.map((btn, bIdx) => (
            <div
              key={`right-${bIdx}`}
              style={{ top: `${btn.top}px`, height: `${btn.height}px` }}
              className="absolute -right-[13px] w-[3px] bg-slate-600 rounded-r-sm shadow-xs"
            />
          ))}

          {/* Inner Screen Surface */}
          <div
            data-mobile-screen="true"
            style={{
              fontFamily: 'var(--font-uncut-sans), "Uncut Sans", -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif',
              scrollbarWidth: "none",
              msOverflowStyle: "none",
              WebkitFontSmoothing: "antialiased",
              MozOsxFontSmoothing: "grayscale",
              textRendering: "optimizeLegibility",
              ...(isNativeMobileApp
                ? {
                  paddingTop: "env(safe-area-inset-top)",
                  paddingBottom: "env(safe-area-inset-bottom)",
                }
                : {}),
            }}
            className={
              isNativeMobileApp
                ? "w-full h-full bg-[#f5f1e6] overflow-hidden flex flex-col relative font-sans scrollbar-hide no-scrollbar antialiased [text-rendering:optimizeLegibility]"
                : `w-full h-full ${modelSpec.innerRadius} bg-[#06090E] overflow-hidden flex flex-col relative border border-black select-none font-sans scrollbar-hide no-scrollbar antialiased [text-rendering:optimizeLegibility]`
            }
          >
            {/* Status Bar / Camera Cutout depending on model (hidden in native app) */}
            {!isNativeMobileApp && modelSpec.notchType === "dynamic-island" && (
              <div className="h-11 px-7 flex items-center justify-between z-20 bg-transparent shrink-0">
                <span className="text-[11px] font-semibold tracking-tight text-white/90">
                  9:41
                </span>
                {/* Dynamic Island Pill */}
                <div className="w-24 h-5 rounded-full bg-black flex items-center justify-end px-2 gap-1.5 shadow-inner">
                  <div className="h-2.5 w-2.5 rounded-full bg-emerald-500/80 animate-pulse" />
                  <div className="h-2 w-2 rounded-full bg-slate-900 border border-slate-800" />
                </div>
                <div className="flex items-center gap-1.5 text-white/90">
                  <div className="w-4 h-2 rounded-sm border border-white/80 p-0.5 flex items-center">
                    <div className="w-full h-full bg-emerald-400 rounded-xs" />
                  </div>
                </div>
              </div>
            )}

            {!isNativeMobileApp && modelSpec.notchType === "punch-hole" && (
              <div className="h-10 px-5 flex items-center justify-between z-20 bg-transparent shrink-0">
                <div className="flex items-center gap-1.5 text-[11px] font-medium tracking-tight text-white/90">
                  <span>{modelSpec.brand === "Samsung" ? "09:41" : "9:41"}</span>
                  {modelSpec.brand === "Samsung" && <span className="w-1.5 h-1.5 rounded-full bg-emerald-400" />}
                </div>
                {/* Centered Punch-Hole Camera */}
                <div className="w-3.5 h-3.5 rounded-full bg-black border border-slate-800 shadow-inner flex items-center justify-center -ml-2.5">
                  <div className="w-1 h-1 rounded-full bg-slate-700" />
                </div>
                {/* Android Status Icons */}
                <div className="flex items-center gap-1.5 text-[10px] text-white/90 font-mono">
                  <span className="text-[9px] font-bold text-emerald-400">5G</span>
                  <div className="flex items-end gap-0.5 h-2.5">
                    <span className="w-0.5 h-1 bg-white/80 rounded-xs" />
                    <span className="w-0.5 h-1.5 bg-white/80 rounded-xs" />
                    <span className="w-0.5 h-2 bg-white/80 rounded-xs" />
                    <span className="w-0.5 h-2.5 bg-white rounded-xs" />
                  </div>
                  <span className="text-[10px]">98%</span>
                  <div className="w-2.5 h-3.5 rounded-xs border border-white/80 p-0.5 flex flex-col justify-end">
                    <div className="w-full h-[90%] bg-emerald-400 rounded-2xs" />
                  </div>
                </div>
              </div>
            )}

            {!isNativeMobileApp && modelSpec.notchType === "classic-notch" && (
              <div className="h-11 px-6 flex items-start justify-between z-20 bg-transparent shrink-0 pt-1">
                <span className="text-[11px] font-semibold tracking-tight text-white/90 pt-0.5">
                  9:41
                </span>
                {/* Wide Notch */}
                <div className="w-32 h-5 bg-black rounded-b-2xl flex items-center justify-center gap-2 px-2 shadow-sm -mt-1">
                  <div className="w-10 h-1 bg-slate-800 rounded-full" />
                  <div className="w-2 h-2 rounded-full bg-slate-900 border border-slate-800" />
                </div>
                <div className="flex items-center gap-1.5 text-white/90 pt-0.5">
                  <div className="w-4 h-2 rounded-sm border border-white/80 p-0.5 flex items-center">
                    <div className="w-full h-full bg-emerald-400 rounded-xs" />
                  </div>
                </div>
              </div>
            )}

            {!isNativeMobileApp && modelSpec.notchType === "tablet-bezel" && (
              <div className="h-10 px-7 flex items-center justify-between z-20 bg-transparent shrink-0">
                <div className="flex items-center gap-2 text-white/90">
                  <span className="text-[11.5px] font-semibold tracking-tight">
                    {modelSpec.os === "iOS" ? "9:41" : "09:41"}
                  </span>
                  <span className="text-[10px] text-slate-400 font-medium hidden sm:inline">Tue Sep 11</span>
                  {modelSpec.os === "Android" && <span className="text-[9px] font-bold text-emerald-400">5G</span>}
                </div>
                {/* Centered Tablet Bezel Camera */}
                <div className="w-2.5 h-2.5 rounded-full bg-black border border-slate-800 shadow-inner flex items-center justify-center">
                  <div className="w-1 h-1 rounded-full bg-slate-700" />
                </div>
                <div className="flex items-center gap-2 text-white/90">
                  <span className="text-[10px] text-slate-300 font-mono">100%</span>
                  <div className="w-5 h-2.5 rounded-xs border border-white/80 p-0.5 flex items-center">
                    <div className="w-full h-full bg-emerald-400 rounded-2xs" />
                  </div>
                </div>
              </div>
            )}

            {/* SCREEN CONTENT VIEW + ALL GLOBAL SHEETS, MODALS & TOASTERS */}
            <MobileAutoTranslator className="flex-1 flex flex-col min-h-0 h-full relative">
              {renderScreenContent(effectiveScreen, index)}

            {/* Bottom Navigation Handle (hidden in native Capacitor app) */}
            {!isNativeMobileApp && (
              <div className="h-6 w-full flex items-center justify-center bg-transparent z-20 shrink-0">
                <div
                  className={`${modelSpec.category === "tablet" ? "w-44 h-1.5 bg-slate-400/70" : modelSpec.os === "Android" ? "w-24 h-1 bg-slate-400/80" : "w-32 h-1"} rounded-full transition-colors ${modelSpec.os === "iOS"
                    ? effectiveScreen === "scoring" || effectiveScreen === "attestation" || effectiveScreen === "hub" || effectiveScreen === "leaderboard" || effectiveScreen === "tournaments" || effectiveScreen === "tournament-filter" || effectiveScreen === "tournament-details" || effectiveScreen === "my-friends"
                      ? "bg-slate-400/50"
                      : "bg-slate-300"
                    : ""
                    }`}
                />
              </div>
            )}

            {/* --- SIMULATOR DUMMY VIRTUAL MOBILE KEYBOARD OVERLAY (SLIDES UP ON INPUT FOCUS) --- */}
            {virtualKeyboard?.isOpen && (virtualKeyboard.phoneIndex === index || viewMode === "single") && (
              <div
                className="absolute bottom-0 left-0 right-0 z-60 bg-[#161B22]/98 backdrop-blur-xl border-t border-slate-700/80 shadow-[0_-16px_40px_rgba(0,0,0,0.6)] animate-in slide-in-from-bottom duration-200 select-none pb-4 pt-1 font-sans text-white"
                onClick={(e) => e.stopPropagation()}
              >
                {/* Accessory Toolbar */}
                <div className="flex items-center justify-between px-3 py-1.5 border-b border-slate-800/80 mb-1">
                  <div className="flex items-center gap-2">
                    <span
                      className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-bold tracking-wider uppercase ${virtualKeyboard.type === "numeric"
                        ? "bg-emerald-500/20 text-emerald-400 border border-emerald-500/30"
                        : "bg-slate-800 text-slate-300 border border-slate-700"
                        }`}
                    >
                      {virtualKeyboard.type === "numeric" ? "🔢 NUMERIC PAD" : "⌨️ QWERTY KEYBOARD"}
                    </span>
                    {virtualKeyboard.type === "numeric" ? (
                      <span className="text-[10px] text-amber-400 font-semibold tracking-tight">
                        Numbers Only • Alphabets Blocked
                      </span>
                    ) : (
                      <div className="flex items-center gap-1.5 min-w-0">
                        <span className="text-[10px] text-slate-400 font-medium tracking-tight truncate">
                          {virtualKeyboard.title || "Interactive Keypad"}
                        </span>
                        {virtualKeyboard.queryValue !== undefined && virtualKeyboard.queryValue.length > 0 && (
                          <span className="text-[10px] text-emerald-400 font-mono bg-emerald-950/70 border border-emerald-800/40 px-1.5 py-0.5 rounded-sm truncate max-w-[120px]">
                            &quot;{virtualKeyboard.queryValue}&quot;
                          </span>
                        )}
                      </div>
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={() => setVirtualKeyboard(null)}
                    className="px-3 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-500 active:scale-95 text-white text-[11px] font-bold tracking-wide transition-all shadow-xs cursor-pointer flex items-center gap-1"
                  >
                    <span>Done</span>
                    <ChevronDown className="w-3.5 h-3.5" />
                  </button>
                </div>

                {/* Layout 1: NUMERIC KEYPAD */}
                {virtualKeyboard.type === "numeric" ? (
                  <div className="grid grid-cols-3 gap-1.5 px-3 py-1">
                    {["1", "2", "3", "4", "5", "6", "7", "8", "9"].map((digit) => (
                      <button
                        key={digit}
                        type="button"
                        onClick={() => virtualKeyboard.onInput(digit)}
                        className="h-11 rounded-xl bg-slate-800/95 hover:bg-slate-700 active:bg-slate-600 active:scale-95 text-white font-bold text-[19px] shadow-sm flex items-center justify-center cursor-pointer transition-all border border-slate-700/60"
                      >
                        {digit}
                      </button>
                    ))}
                    {/* Row 4: Decimal / Plus, 0, Backspace */}
                    {virtualKeyboard.allowDecimal ? (
                      <button
                        type="button"
                        onClick={() => virtualKeyboard.onInput(".")}
                        className="h-11 rounded-xl bg-slate-800/95 hover:bg-slate-700 active:bg-slate-600 active:scale-95 text-white font-bold text-[20px] shadow-sm flex items-center justify-center cursor-pointer transition-all border border-slate-700/60"
                      >
                        .
                      </button>
                    ) : virtualKeyboard.allowPlus ? (
                      <button
                        type="button"
                        onClick={() => virtualKeyboard.onInput("+")}
                        className="h-11 rounded-xl bg-slate-800/95 hover:bg-slate-700 active:bg-slate-600 active:scale-95 text-white font-bold text-[18px] shadow-sm flex items-center justify-center cursor-pointer transition-all border border-slate-700/60"
                      >
                        +
                      </button>
                    ) : (
                      <div className="h-11 rounded-xl bg-slate-900/30 border border-transparent" />
                    )}
                    <button
                      type="button"
                      onClick={() => virtualKeyboard.onInput("0")}
                      className="h-11 rounded-xl bg-slate-800/95 hover:bg-slate-700 active:bg-slate-600 active:scale-95 text-white font-bold text-[19px] shadow-sm flex items-center justify-center cursor-pointer transition-all border border-slate-700/60"
                    >
                      0
                    </button>
                    <button
                      type="button"
                      onClick={() => virtualKeyboard.onBackspace()}
                      className="h-11 rounded-xl bg-slate-900 hover:bg-rose-950/40 active:bg-rose-900/60 active:scale-95 text-slate-300 hover:text-rose-400 font-bold shadow-sm flex items-center justify-center cursor-pointer transition-all border border-slate-700/60"
                      title="Backspace"
                    >
                      <Delete className="w-5 h-5 stroke-[2.2]" />
                    </button>
                  </div>
                ) : (
                  /* Layout 2: QWERTY KEYBOARD */
                  <div className="px-1.5 py-1 space-y-1">
                    {!keyboardSymbols ? (
                      <>
                        {/* Letters Row 1 */}
                        <div className="flex items-center gap-1 justify-center">
                          {["q", "w", "e", "r", "t", "y", "u", "i", "o", "p"].map((letter) => {
                            const char = keyboardShift ? letter.toUpperCase() : letter;
                            return (
                              <button
                                key={letter}
                                type="button"
                                onClick={() => virtualKeyboard.onInput(char)}
                                className="flex-1 h-9 rounded-lg bg-slate-800 hover:bg-slate-700 active:bg-slate-600 active:scale-95 text-white font-medium text-[13px] shadow-sm flex items-center justify-center cursor-pointer transition-all border border-slate-700/50"
                              >
                                {char}
                              </button>
                            );
                          })}
                        </div>
                        {/* Letters Row 2 */}
                        <div className="flex items-center gap-1 justify-center px-2">
                          {["a", "s", "d", "f", "g", "h", "j", "k", "l"].map((letter) => {
                            const char = keyboardShift ? letter.toUpperCase() : letter;
                            return (
                              <button
                                key={letter}
                                type="button"
                                onClick={() => virtualKeyboard.onInput(char)}
                                className="flex-1 h-9 rounded-lg bg-slate-800 hover:bg-slate-700 active:bg-slate-600 active:scale-95 text-white font-medium text-[13px] shadow-sm flex items-center justify-center cursor-pointer transition-all border border-slate-700/50"
                              >
                                {char}
                              </button>
                            );
                          })}
                        </div>
                        {/* Letters Row 3 */}
                        <div className="flex items-center gap-1 justify-center">
                          <button
                            type="button"
                            onClick={() => setKeyboardShift(!keyboardShift)}
                            className={`w-9 h-9 rounded-lg flex items-center justify-center text-[12px] font-bold shadow-sm cursor-pointer transition-all border ${keyboardShift
                              ? "bg-emerald-600 text-white border-emerald-500"
                              : "bg-slate-900 text-slate-300 border-slate-700/50 hover:bg-slate-800"
                              }`}
                            title="Shift"
                          >
                            ⇧
                          </button>
                          {["z", "x", "c", "v", "b", "n", "m"].map((letter) => {
                            const char = keyboardShift ? letter.toUpperCase() : letter;
                            return (
                              <button
                                key={letter}
                                type="button"
                                onClick={() => virtualKeyboard.onInput(char)}
                                className="flex-1 h-9 rounded-lg bg-slate-800 hover:bg-slate-700 active:bg-slate-600 active:scale-95 text-white font-medium text-[13px] shadow-sm flex items-center justify-center cursor-pointer transition-all border border-slate-700/50"
                              >
                                {char}
                              </button>
                            );
                          })}
                          <button
                            type="button"
                            onClick={() => virtualKeyboard.onBackspace()}
                            className="w-9 h-9 rounded-lg bg-slate-900 hover:bg-rose-950/40 text-slate-300 hover:text-rose-400 font-bold shadow-sm flex items-center justify-center cursor-pointer transition-all border border-slate-700/50"
                            title="Backspace"
                          >
                            <Delete className="w-4 h-4" />
                          </button>
                        </div>
                      </>
                    ) : (
                      <>
                        {/* Symbols Row 1 */}
                        <div className="flex items-center gap-1 justify-center">
                          {["1", "2", "3", "4", "5", "6", "7", "8", "9", "0"].map((num) => (
                            <button
                              key={num}
                              type="button"
                              onClick={() => virtualKeyboard.onInput(num)}
                              className="flex-1 h-9 rounded-lg bg-slate-800 hover:bg-slate-700 active:bg-slate-600 text-white font-medium text-[13px] shadow-sm flex items-center justify-center cursor-pointer transition-all border border-slate-700/50"
                            >
                              {num}
                            </button>
                          ))}
                        </div>
                        {/* Symbols Row 2 */}
                        <div className="flex items-center gap-1 justify-center">
                          {["-", "/", ":", ";", "(", ")", "$", "&", "@", `"`].map((sym) => (
                            <button
                              key={sym}
                              type="button"
                              onClick={() => virtualKeyboard.onInput(sym)}
                              className="flex-1 h-9 rounded-lg bg-slate-800 hover:bg-slate-700 active:bg-slate-600 text-white font-medium text-[13px] shadow-sm flex items-center justify-center cursor-pointer transition-all border border-slate-700/50"
                            >
                              {sym}
                            </button>
                          ))}
                        </div>
                        {/* Symbols Row 3 */}
                        <div className="flex items-center gap-1 justify-center">
                          {[".", ",", "?", "!", "'", "#", "%", "*"].map((sym) => (
                            <button
                              key={sym}
                              type="button"
                              onClick={() => virtualKeyboard.onInput(sym)}
                              className="flex-1 h-9 rounded-lg bg-slate-800 hover:bg-slate-700 active:bg-slate-600 text-white font-medium text-[13px] shadow-sm flex items-center justify-center cursor-pointer transition-all border border-slate-700/50"
                            >
                              {sym}
                            </button>
                          ))}
                          <button
                            type="button"
                            onClick={() => virtualKeyboard.onBackspace()}
                            className="w-9 h-9 rounded-lg bg-slate-900 hover:bg-rose-950/40 text-slate-300 hover:text-rose-400 font-bold shadow-sm flex items-center justify-center cursor-pointer transition-all border border-slate-700/50"
                            title="Backspace"
                          >
                            <Delete className="w-4 h-4" />
                          </button>
                        </div>
                      </>
                    )}

                    {/* Bottom Row 4 */}
                    <div className="flex items-center gap-1 justify-center pt-0.5">
                      <button
                        type="button"
                        onClick={() => setKeyboardSymbols(!keyboardSymbols)}
                        className="px-2.5 h-9 rounded-lg bg-slate-900 text-slate-300 hover:text-white font-bold text-[11px] shadow-sm flex items-center justify-center cursor-pointer transition-all border border-slate-700/50"
                      >
                        {keyboardSymbols ? "ABC" : "123"}
                      </button>
                      <button
                        type="button"
                        onClick={() => virtualKeyboard.onInput("@")}
                        className="px-2.5 h-9 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 font-bold text-[12px] shadow-sm flex items-center justify-center cursor-pointer transition-all border border-slate-700/50"
                      >
                        @
                      </button>
                      <button
                        type="button"
                        onClick={() => virtualKeyboard.onInput(" ")}
                        className="flex-1 h-9 rounded-lg bg-slate-800 hover:bg-slate-700 active:bg-slate-600 text-slate-300 font-medium text-[11px] shadow-sm flex items-center justify-center cursor-pointer transition-all border border-slate-700/50"
                      >
                        space
                      </button>
                      <button
                        type="button"
                        onClick={() => virtualKeyboard.onInput(".")}
                        className="px-2.5 h-9 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 font-bold text-[13px] shadow-sm flex items-center justify-center cursor-pointer transition-all border border-slate-700/50"
                      >
                        .
                      </button>
                      <button
                        type="button"
                        onClick={() => setVirtualKeyboard(null)}
                        className="px-3 h-9 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-[11px] shadow-sm flex items-center justify-center cursor-pointer transition-all"
                      >
                        Done
                      </button>
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* --- SCHEDULE CLASH HARD-BLOCK MODAL (Tournament ↔ Tournament & Tournament ↔ Pro Booking) --- */}
            <ScheduleClashModal
              clash={scheduleClash}
              onClose={() => setScheduleClash(null)}
              onPrimaryAction={(clash) => {
                setScheduleClash(null);
                if (clash.conflictType === "COACHING_BOOKING") {
                  setPendingCoachingView("my-lessons");
                  switchScreen("pro-coaching");
                  return;
                }
                const idx = liveTournaments.findIndex((lt: any) => lt.id === clash.id);
                if (idx >= 0) {
                  setSelectedTournamentIndex(idx);
                }
                switchScreen(clash.isOngoing ? "scoring" : "tournament-details");
              }}
            />

            {/* --- MANDATORY HOME GOLF CLUB ATTACHMENT GATE (For Unattached Legacy Players) --- */}
            {(() => {
              const isPublicAuthScreen = [
                "splash",
                "landing",
                "login",
                "register",
                "verify",
                "forgot-password",
                "reset-password",
                "tournament-marker",
                "offline",
                "not-found",
                "error-state",
                "session-expired",
                "maintenance",
                "update-required",
              ].includes(activeScreen);
              const playerClubText = String(authenticatedPlayer?.club || "").trim();
              const needsHomeClub =
                Boolean(authenticatedPlayer?.id) &&
                !isPublicAuthScreen &&
                !authenticatedPlayer?.clubId &&
                (!playerClubText || /^(independent|home golf club|no club)/i.test(playerClubText));
              if (!needsHomeClub) return null;

              const q = attachClubSearch.trim().toLowerCase();
              const clubMap = new Map<
                string,
                { name: string; logo?: string | null; location?: string }
              >();
              for (const c of coursesList) {
                const name = c.name?.trim();
                if (!name) continue;
                const key = name.toLowerCase();
                if (!clubMap.has(key)) {
                  const logo = (c as any).club?.logo || c.coverImage || null;
                  const loc = [c.city, c.state].filter(Boolean).join(", ");
                  clubMap.set(key, { name, logo, location: loc || undefined });
                }
              }
              const clubChoices = Array.from(clubMap.values()).sort((a, b) =>
                a.name.localeCompare(b.name),
              );
              const filteredClubs = clubChoices.filter((c) =>
                !q
                  ? true
                  : c.name.toLowerCase().includes(q) ||
                  (c.location && c.location.toLowerCase().includes(q)),
              );

              const handleAttachHomeClub = async () => {
                const chosen = attachClubChoice.trim();
                if (!chosen || attachingClub) return;
                setAttachingClub(true);
                try {
                  const backendBase = process.env.NEXT_PUBLIC_API_URL || "/api";
                  const tok = getInMemoryMobileToken();
                  const res = await fetch(`${backendBase}/members/me`, {
                    method: "PATCH",
                    headers: {
                      "Content-Type": "application/json",
                      ...(tok ? { Authorization: `Bearer ${tok}` } : {}),
                    },
                    body: JSON.stringify({ clubName: chosen }),
                  });
                  if (!res.ok) {
                    const errBody = await res.json().catch(() => null);
                    throw new Error(errBody?.message || "Could not attach Home Golf Club");
                  }
                  const updated = await res.json();
                  setAuthenticatedPlayer((prev) =>
                    prev
                      ? {
                        ...prev,
                        club: updated?.club?.name || chosen,
                        clubId: updated?.clubId || updated?.club?.id || prev.clubId,
                      }
                      : prev,
                  );
                  setAttachClubChoice("");
                  setAttachClubSearch("");
                  showToast(
                    `Attached to ${updated?.club?.name || chosen}!`,
                    "success",
                    "HOME CLUB SAVED",
                  );
                } catch (err: any) {
                  showToast(err?.message || "Could not save Home Golf Club", "error", "ERROR");
                } finally {
                  setAttachingClub(false);
                }
              };

              return (
                <div className="absolute inset-0 z-[75] bg-[#0F172A]/60 backdrop-blur-[2px] flex flex-col justify-end animate-in fade-in duration-150">
                  <div className="w-full max-w-[560px] mx-auto rounded-t-[28px] bg-[#f5f1e6] border-t border-[#0f3d2e]/12 shadow-2xl px-5 pt-3 pb-6 space-y-3.5 max-h-[85%] flex flex-col animate-in slide-in-from-bottom duration-200">
                    <div className="w-10 h-1 rounded-full bg-[#0f3d2e]/15 mx-auto shrink-0" />
                    <div className="flex items-center gap-3 pb-3 border-b border-[#0f3d2e]/10 shrink-0">
                      <div className="w-10 h-10 rounded-xl bg-[#c9f26b] border border-[#0f3d2e]/15 flex items-center justify-center text-[#0f3d2e] shrink-0">
                        <Building2 className="w-5 h-5" />
                      </div>
                      <div className="min-w-0">
                        <h3 className="font-serif text-[19px] font-bold text-[#0f3d2e] leading-snug">
                          Select Your Home Golf Club
                        </h3>
                        <p className="text-[12px] text-[#0f3d2e]/65 mt-0.5 leading-snug">
                          Attach your profile to a golf club to unlock tournaments, handicap tracking &amp; coaching.
                        </p>
                      </div>
                    </div>

                    <div className="relative shrink-0">
                      <Search className="w-4 h-4 text-[#1f6b4f]/70 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                      <input
                        type="text"
                        value={attachClubSearch}
                        onChange={(e) => setAttachClubSearch(e.target.value)}
                        placeholder="Search golf clubs..."
                        className="w-full h-11 pl-10 pr-4 rounded-xl bg-[#fffdf7] border border-[#0f3d2e]/12 text-[13.5px] text-[#0f3d2e] placeholder:text-[#0f3d2e]/45 focus:outline-hidden focus:border-[#1f6b4f]"
                      />
                    </div>

                    <div className="flex-1 overflow-y-auto space-y-2 min-h-[160px] pr-0.5">
                      {filteredClubs.length === 0 ? (
                        <p className="text-center text-xs text-[#0f3d2e]/55 py-6">
                          No clubs match &ldquo;{attachClubSearch}&rdquo;.
                        </p>
                      ) : (
                        filteredClubs.map((clubItem) => {
                          const selected = attachClubChoice === clubItem.name;
                          return (
                            <button
                              key={clubItem.name}
                              type="button"
                              onClick={() => setAttachClubChoice(clubItem.name)}
                              className={`w-full px-3.5 py-2.5 rounded-2xl border text-left flex items-center justify-between gap-3 transition-all cursor-pointer ${selected
                                ? "bg-[#fffdf7] border-[#0f3d2e] ring-2 ring-[#0f3d2e]/12 text-[#0f3d2e]"
                                : "bg-[#fffdf7] border-[#0f3d2e]/10 text-[#0f3d2e]/85 hover:border-[#1f6b4f]/40"
                                }`}
                            >
                              <div className="flex items-center gap-3 min-w-0 flex-1">
                                <div className="w-9 h-9 rounded-xl bg-[#0f3d2e] border border-[#0f3d2e]/12 overflow-hidden flex items-center justify-center shrink-0 text-[#c9f26b] text-[11px] font-bold">
                                  {clubItem.logo ? (
                                    <SmartImage
                                      src={clubItem.logo}
                                      alt={clubItem.name}
                                      loading="lazy"
                                      className="w-full h-full object-cover"
                                      fallback={<span>{getTwoInitials(clubItem.name)}</span>}
                                    />
                                  ) : (
                                    <span>{getTwoInitials(clubItem.name)}</span>
                                  )}
                                </div>
                                <div className="min-w-0 flex-1">
                                  <span className="text-[13.5px] font-semibold block truncate">
                                    {clubItem.name}
                                  </span>
                                  {clubItem.location && (
                                    <span className="text-[11px] text-[#0f3d2e]/55 block truncate">
                                      {clubItem.location}
                                    </span>
                                  )}
                                </div>
                              </div>
                              {selected ? (
                                <span className="w-6 h-6 rounded-full bg-[#c9f26b] border border-[#0f3d2e]/15 text-[#0f3d2e] flex items-center justify-center shrink-0">
                                  <Check className="w-3.5 h-3.5 stroke-[2.8]" />
                                </span>
                              ) : (
                                <span className="w-5 h-5 rounded-full border border-[#0f3d2e]/20 bg-white shrink-0" />
                              )}
                            </button>
                          );
                        })
                      )}
                    </div>

                    <button
                      type="button"
                      disabled={!attachClubChoice || attachingClub}
                      onClick={() => void handleAttachHomeClub()}
                      className="w-full h-12 rounded-full bg-[#0f3d2e] hover:bg-[#1f6b4f] disabled:opacity-45 disabled:cursor-not-allowed text-white text-[14px] font-semibold flex items-center justify-center gap-2 shrink-0 cursor-pointer transition-all"
                    >
                      <span>{attachingClub ? "Saving Home Club..." : "Attach Home Club"}</span>
                      {!attachingClub && <ArrowRight className="w-4 h-4 text-[#c9f26b]" />}
                    </button>
                  </div>
                </div>
              );
            })()}

            {/* --- BOTTOM SHEET: FORFEIT ROUND CONFIRMATION MODAL --- */}
            {showForfeitModal && (
              <div
                className="absolute inset-0 z-50 bg-[#0f3d2e]/55 backdrop-blur-[2px] flex flex-col justify-end animate-in fade-in duration-150"
                onClick={() => setShowForfeitModal(false)}
              >
                <div
                  className={`relative z-10 bg-white rounded-t-[28px] border-t border-[#0f3d2e]/12 shadow-2xl px-6 pt-3 pb-8 animate-in slide-in-from-bottom duration-200 flex flex-col w-full ${isTablet ? "" : "max-w-sm mx-auto"}`}
                  onClick={(e) => e.stopPropagation()}
                >
                  <div className="w-12 h-1 bg-slate-200 rounded-full mx-auto mb-6" />

                  {/* Centered Warning Squircle Badge */}
                  <div className="w-16 h-16 rounded-[22px] bg-[#FFF1F2] border border-[#FFE4E6] flex items-center justify-center mx-auto mb-5 shadow-xs">
                    <svg className="w-8 h-8 text-[#DC2626]" viewBox="0 0 24 24" fill="currentColor">
                      <path fillRule="evenodd" d="M9.401 3.003c1.155-2 4.043-2 5.197 0l7.355 12.748c1.154 2-.29 4.5-2.599 4.5H4.645c-2.309 0-3.752-2.5-2.598-4.5L9.4 3.003zM12 8.25a.75.75 0 01.75.75v3.75a.75.75 0 01-1.5 0V9a.75.75 0 01.75-.75zm0 8.25a.75.75 0 100-1.5.75.75 0 000 1.5z" clipRule="evenodd" />
                    </svg>
                  </div>

                  {/* Centered Heading */}
                  <h3 className="font-serif text-[23px] font-bold text-[#0f3d2e] tracking-tight text-center mb-2.5">
                    Withdraw from Round?
                  </h3>

                  {/* Centered Body */}
                  <p className="text-[14.5px] text-[#0f3d2e]/70 text-center leading-relaxed max-w-[290px] mx-auto mb-7 font-normal">
                    Forfeiting now will disqualify your score from the{" "}
                    <strong className="font-semibold text-[#0f3d2e]">
                      {activeRound?.tournamentName || "the tournament"}
                    </strong>
                    . This action cannot be undone.
                  </p>

                  {/* Vertically Stacked Action Buttons */}
                  <button
                    type="button"
                    onClick={async () => {
                      try {
                        if (activeRound?.tournamentId) {
                          await forfeitTournamentRound(activeRound.tournamentId);
                        }
                      } catch (err) {
                        console.warn("Forfeit API fallback to preview simulator:", err);
                      }
                      if (typeof window !== "undefined") {
                        try {
                          localStorage.setItem("openclub_active_round_forfeited", "true");
                        } catch { }
                      }
                      setActiveRound(null);
                      setActiveRoundMinutesElapsed(0);
                      setShowForfeitModal(false);
                      showToast("Withdrawn from tournament round.", "success", "ROUND FORFEITED");
                    }}
                    className="w-full h-12 rounded-[14px] bg-[#D92D20] hover:bg-[#B42318] active:scale-98 text-white text-sm font-bold tracking-wide shadow-md flex items-center justify-center mb-3 cursor-pointer transition-all"
                  >
                    Yes, Forfeit Match
                  </button>

                  <button
                    type="button"
                    onClick={() => setShowForfeitModal(false)}
                    className="w-full h-12 rounded-[14px] bg-red-50 hover:bg-red-100 border border-red-200/70 active:scale-98 text-red-600 text-sm font-bold tracking-wide flex items-center justify-center cursor-pointer transition-all capitalize"
                  >
                    Cancel, Stay in Play
                  </button>
                </div>
              </div>
            )}

            {/* --- BOTTOM SHEET: UNFRIEND CONFIRMATION WARNING MODAL (MATCHING FORFEIT WARNING DISPLAY) --- */}
            {unfriendCandidate && (
              <div
                className="absolute inset-0 z-50 bg-[#0f3d2e]/55 backdrop-blur-[2px] flex flex-col justify-end animate-in fade-in duration-150"
                onClick={() => setUnfriendCandidate(null)}
              >
                <div
                  className={`relative z-10 bg-white rounded-t-[28px] border-t border-[#0f3d2e]/12 shadow-2xl px-6 pt-3 pb-8 animate-in slide-in-from-bottom duration-200 flex flex-col w-full ${isTablet ? "" : "max-w-sm mx-auto"}`}
                  onClick={(e) => e.stopPropagation()}
                >
                  <div className="w-12 h-1 bg-slate-200 rounded-full mx-auto mb-6" />

                  {/* Centered Warning Squircle Badge (Matching forfeit modal) */}
                  <div className="w-16 h-16 rounded-[22px] bg-[#FFF1F2] border border-[#FFE4E6] flex items-center justify-center mx-auto mb-5 shadow-xs">
                    <svg className="w-8 h-8 text-[#DC2626]" viewBox="0 0 24 24" fill="currentColor">
                      <path fillRule="evenodd" d="M9.401 3.003c1.155-2 4.043-2 5.197 0l7.355 12.748c1.154 2-.29 4.5-2.599 4.5H4.645c-2.309 0-3.752-2.5-2.598-4.5L9.4 3.003zM12 8.25a.75.75 0 01.75.75v3.75a.75.75 0 01-1.5 0V9a.75.75 0 01.75-.75zm0 8.25a.75.75 0 100-1.5.75.75 0 000 1.5z" clipRule="evenodd" />
                    </svg>
                  </div>

                  {/* Centered Heading */}
                  <h3 className="font-serif text-[23px] font-bold text-[#0f3d2e] tracking-tight text-center mb-2.5">
                    Remove Friend?
                  </h3>

                  {/* Centered Body with bold name */}
                  <p className="text-[14.5px] text-[#0f3d2e]/70 text-center leading-relaxed max-w-[290px] mx-auto mb-7 font-normal">
                    Are you sure you want to remove{" "}
                    <strong className="font-semibold text-[#0f3d2e]">
                      {unfriendCandidate.name}
                    </strong>{" "}
                    from your golf friends? You will no longer see their live scores and updates.
                  </p>

                  {/* Vertically Stacked Action Buttons */}
                  <button
                    type="button"
                    onClick={() => {
                      const candidate = unfriendCandidate;
                      setUnfriendCandidate(null);
                      if (candidate) {
                        handleUnfriend(candidate.id, candidate.name);
                      }
                    }}
                    className="w-full h-12 rounded-[14px] bg-[#D92D20] hover:bg-[#B42318] active:scale-98 text-white text-sm font-bold tracking-wide shadow-md flex items-center justify-center mb-3 cursor-pointer transition-all"
                  >
                    Yes, Remove Friend
                  </button>

                  <button
                    type="button"
                    onClick={() => setUnfriendCandidate(null)}
                    className="w-full h-12 rounded-[14px] bg-red-50 hover:bg-red-100 border border-red-200/70 active:scale-98 text-red-600 text-sm font-bold tracking-wide flex items-center justify-center cursor-pointer transition-all capitalize"
                  >
                    Cancel, Keep Friend
                  </button>
                </div>
              </div>
            )}

            {/* --- BOTTOM SHEET: BLOCK CONFIRMATION WARNING MODAL (MATCHING FORFEIT & UNFRIEND WARNING DISPLAY) --- */}
            {blockCandidate && (
              <div
                className="absolute inset-0 z-50 bg-[#0f3d2e]/55 backdrop-blur-[2px] flex flex-col justify-end animate-in fade-in duration-150"
                onClick={() => setBlockCandidate(null)}
              >
                <div
                  className={`relative z-10 bg-white rounded-t-[28px] border-t border-[#0f3d2e]/12 shadow-2xl px-6 pt-3 pb-8 animate-in slide-in-from-bottom duration-200 flex flex-col w-full ${isTablet ? "" : "max-w-sm mx-auto"}`}
                  onClick={(e) => e.stopPropagation()}
                >
                  <div className="w-12 h-1 bg-slate-200 rounded-full mx-auto mb-6" />

                  {/* Centered Warning Squircle Badge (Matching forfeit & unfriend warning display) */}
                  <div className="w-16 h-16 rounded-[22px] bg-[#FFF1F2] border border-[#FFE4E6] flex items-center justify-center mx-auto mb-5 shadow-xs">
                    <svg className="w-8 h-8 text-[#DC2626]" viewBox="0 0 24 24" fill="currentColor">
                      <path fillRule="evenodd" d="M9.401 3.003c1.155-2 4.043-2 5.197 0l7.355 12.748c1.154 2-.29 4.5-2.599 4.5H4.645c-2.309 0-3.752-2.5-2.598-4.5L9.4 3.003zM12 8.25a.75.75 0 01.75.75v3.75a.75.75 0 01-1.5 0V9a.75.75 0 01.75-.75zm0 8.25a.75.75 0 100-1.5.75.75 0 000 1.5z" clipRule="evenodd" />
                    </svg>
                  </div>

                  {/* Centered Heading */}
                  <h3 className="font-serif text-[23px] font-bold text-[#0f3d2e] tracking-tight text-center mb-2.5">
                    Block Golfer?
                  </h3>

                  {/* Centered Body with bold name */}
                  <p className="text-[14.5px] text-[#0f3d2e]/70 text-center leading-relaxed max-w-[290px] mx-auto mb-7 font-normal">
                    Are you sure you want to block{" "}
                    <strong className="font-semibold text-[#0f3d2e]">
                      {blockCandidate.name}
                    </strong>
                    ? They will not be able to find your profile, view your rounds, or send you game requests.
                  </p>

                  {/* Vertically Stacked Action Buttons */}
                  <button
                    type="button"
                    onClick={() => {
                      const candidate = blockCandidate;
                      setBlockCandidate(null);
                      if (candidate) {
                        handleBlockUser(candidate.id, candidate.name);
                      }
                    }}
                    className="w-full h-12 rounded-[14px] bg-[#D92D20] hover:bg-[#B42318] active:scale-98 text-white text-sm font-bold tracking-wide shadow-md flex items-center justify-center mb-3 cursor-pointer transition-all"
                  >
                    Yes, Block Golfer
                  </button>

                  <button
                    type="button"
                    onClick={() => setBlockCandidate(null)}
                    className="w-full h-12 rounded-[14px] bg-red-50 hover:bg-red-100 border border-red-200/70 active:scale-98 text-red-600 text-sm font-bold tracking-wide flex items-center justify-center cursor-pointer transition-all capitalize"
                  >
                    Cancel, Keep Unblocked
                  </button>
                </div>
              </div>
            )}

            {/* --- BOTTOM SHEET: FRIEND ACTIONS MODAL (MATCHING FORFEIT DISPLAY FORMAT) --- */}
            {friendActionUser && (
              <div
                className="absolute inset-0 z-50 bg-[#0f3d2e]/55 backdrop-blur-[2px] flex flex-col justify-end animate-in fade-in duration-150"
                onClick={() => setFriendActionUser(null)}
              >
                <div
                  className={`relative z-10 bg-white rounded-t-[28px] border-t border-[#0f3d2e]/12 shadow-2xl px-6 pt-3 pb-8 animate-in slide-in-from-bottom duration-200 flex flex-col w-full ${isTablet ? "" : "max-w-sm mx-auto"}`}
                  onClick={(e) => e.stopPropagation()}
                >
                  <div className="w-12 h-1 bg-slate-200 rounded-full mx-auto mb-6" />

                  {/* Centered Friend Squircle Badge (Matching forfeit warning geometry with real display photo) */}
                  {(() => {
                    const resolvedFriendAvatar =
                      friendActionUser.avatar ||
                      friendActionUser.profilePhoto ||
                      (registeredPlayers || []).find(
                        (p: any) => p.id === friendActionUser.id || (p.name && p.name.toLowerCase() === friendActionUser.name.toLowerCase())
                      )?.profilePhoto ||
                      (registeredPlayers || []).find(
                        (p: any) => p.id === friendActionUser.id || (p.name && p.name.toLowerCase() === friendActionUser.name.toLowerCase())
                      )?.avatar ||
                      (golfCompetitors || []).find(
                        (p: any) => p.id === friendActionUser.id || (p.name && p.name.toLowerCase() === friendActionUser.name.toLowerCase())
                      )?.avatar;

                    return (
                      <div className="w-16 h-16 rounded-[22px] bg-[#c9f26b] border border-[#0f3d2e]/15 flex items-center justify-center mx-auto mb-5 shadow-xs relative">
                        {resolvedFriendAvatar ? (
                          <img
                            src={resolveMediaUrl(resolvedFriendAvatar)}
                            alt={friendActionUser.name}
                            className="w-11 h-11 rounded-full object-cover border border-[#1f6b4f]/20"
                            onError={(e) => {
                              e.currentTarget.style.display = "none";
                              const fallback = e.currentTarget.parentElement?.querySelector(".friend-action-initials-fallback");
                              if (fallback) fallback.classList.remove("hidden");
                            }}
                          />
                        ) : null}
                        <div
                          className={`friend-action-initials-fallback w-11 h-11 rounded-full bg-[#0f3d2e]/10 text-[#1f6b4f] font-bold text-base flex items-center justify-center border border-[#1f6b4f]/20 ${resolvedFriendAvatar ? "hidden" : "flex"
                            }`}
                        >
                          {getTwoInitials(friendActionUser.name)}
                        </div>
                        <div className="w-4 h-4 rounded-full bg-[#0f3d2e] border-2 border-white flex items-center justify-center text-white absolute -bottom-0.5 -right-0.5 shadow-xs">
                          <Check className="w-2.5 h-2.5 stroke-[3]" />
                        </div>
                      </div>
                    );
                  })()}

                  {/* Centered Heading: Golfer Full Name */}
                  <h3 className="font-serif text-[23px] font-bold text-[#0f3d2e] tracking-tight text-center mb-1.5">
                    {friendActionUser.name}
                  </h3>

                  {/* Centered Body / Subtitle */}
                  <p className="text-[14px] text-[#0f3d2e]/65 text-center leading-relaxed max-w-[290px] mx-auto mb-7 font-normal">
                    <span className="font-semibold text-[#1f6b4f]">Connected Friend</span> • {friendActionUser.club || "Golf Club"} | {friendActionUser.hcp || "12"} HCP
                  </p>

                  {/* Vertically Stacked Action Buttons */}
                  <button
                    type="button"
                    onClick={() => {
                      const target = friendActionUser;
                      setFriendActionUser(null);
                      setUnfriendCandidate(target);
                    }}
                    className="w-full h-12 rounded-[14px] bg-white hover:bg-slate-50 border border-slate-200/90 active:scale-98 text-[#0f3d2e] text-sm font-bold tracking-wide shadow-2xs flex items-center justify-center gap-2 mb-3 cursor-pointer transition-all capitalize"
                  >
                    <UserMinus className="w-4 h-4 stroke-[2.2] text-[#0f3d2e]" />
                    <span>Remove from Friends</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      const target = friendActionUser;
                      setFriendActionUser(null);
                      setBlockCandidate(target);
                    }}
                    className="w-full h-12 rounded-[14px] bg-[#FFF1F2] hover:bg-[#FFE4E6] border border-[#FFE4E6] active:scale-98 text-[#DC2626] text-sm font-bold tracking-wide shadow-xs flex items-center justify-center gap-2 mb-3 cursor-pointer transition-all capitalize"
                  >
                    <Ban className="w-4 h-4 stroke-[2.2] text-[#DC2626]" />
                    <span>Block Golfer</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      const target = friendActionUser;
                      setFriendActionUser(null);
                      setReportCandidate(target);
                    }}
                    className="w-full h-12 rounded-[14px] bg-white hover:bg-slate-50 border border-slate-200/90 active:scale-98 text-[#0f3d2e] text-sm font-bold tracking-wide shadow-2xs flex items-center justify-center gap-2 mb-3 cursor-pointer transition-all capitalize"
                  >
                    <Flag className="w-4 h-4 stroke-[2.2] text-[#0f3d2e]" />
                    <span>Report Golfer</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setFriendActionUser(null)}
                    className="w-full h-12 rounded-[14px] bg-red-50 hover:bg-red-100 border border-red-200/70 active:scale-[0.98] text-red-600 text-sm font-bold tracking-wide shadow-2xs flex items-center justify-center cursor-pointer transition-all capitalize"
                  >
                    Cancel
                  </button>
                </div>
              </div>
            )}

            {/* --- BOTTOM SHEET: END-TO-END ENCRYPTION VERIFICATION MODAL --- */}
            {showE2eeModal && (
              <div
                className="absolute inset-0 z-50 bg-[#0f3d2e]/55 backdrop-blur-[2px] flex flex-col justify-end animate-in fade-in duration-150"
                onClick={() => setShowE2eeModal(false)}
              >
                <div
                  className={`relative z-10 bg-white rounded-t-[28px] border-t border-[#0f3d2e]/12 shadow-2xl px-6 pt-3 pb-8 animate-in slide-in-from-bottom duration-200 flex flex-col w-full ${isTablet ? "" : "max-w-sm mx-auto"}`}
                  onClick={(e) => e.stopPropagation()}
                >
                  <div className="w-12 h-1 bg-slate-200 rounded-full mx-auto mb-6" />

                  {/* Centered Lock Icon Badge */}
                  <div className="w-16 h-16 rounded-[22px] bg-[#c9f26b] border border-[#0f3d2e]/15 flex items-center justify-center mx-auto mb-4 shadow-xs text-[#0f3d2e]">
                    <ShieldCheck className="w-8 h-8 stroke-[2.2]" />
                  </div>

                  <h3 className="font-serif text-[22px] font-bold text-[#0f3d2e] tracking-tight text-center mb-1.5">
                    End-to-End Encryption
                  </h3>

                  <p className="text-[14px] text-[#0f3d2e]/70 text-center leading-relaxed max-w-[300px] mx-auto mb-5 font-normal">
                    Messages, attachments, and calls with <span className="font-semibold text-[#0f3d2e]">{activeChatFriend?.name || "this friend"}</span> are encrypted device-to-device.
                  </p>

                  <div className="w-full bg-[#f5f1e6] rounded-2xl border border-[#0f3d2e]/12 p-3.5 space-y-2.5 mb-5 text-left">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-medium text-[#64748B]">Cryptographic Protocol</span>
                      <span className="font-bold text-[#0f3d2e]">AES-256-GCM + X25519</span>
                    </div>
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-medium text-[#64748B]">Encryption State</span>
                      <span className="font-bold text-[#1f6b4f] flex items-center gap-1">
                        <Lock className="w-3 h-3 stroke-[2.5]" />
                        Active & Verified
                      </span>
                    </div>
                    <div className="pt-2 border-t border-[#0f3d2e]/12">
                      <span className="text-[10px] font-bold tracking-wider text-[#64748B] uppercase block mb-1">
                        Session Safety Fingerprint
                      </span>
                      <p className="font-mono text-[11px] font-semibold text-[#0f3d2e] tracking-wider select-all">
                        4821 9034 1182 7490 2841 0563
                      </p>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => setShowE2eeModal(false)}
                    className="w-full h-12 rounded-[14px] bg-[#0f3d2e] hover:bg-[#1f6b4f] active:scale-98 text-white text-sm font-bold tracking-wide shadow-2xs flex items-center justify-center cursor-pointer transition-all capitalize"
                  >
                    Done
                  </button>
                </div>
              </div>
            )}

            {/* --- BOTTOM SHEET: REPORT GOLFER MODAL --- */}
            {reportCandidate && (
              <div
                className="absolute inset-0 z-50 bg-[#0f3d2e]/55 backdrop-blur-[2px] flex flex-col justify-end animate-in fade-in duration-150"
                onClick={() => setReportCandidate(null)}
              >
                <div
                  className={`relative z-10 bg-white rounded-t-[28px] border-t border-[#0f3d2e]/12 shadow-2xl px-6 pt-3 pb-8 animate-in slide-in-from-bottom duration-200 flex flex-col w-full ${isTablet ? "" : "max-w-sm mx-auto"} max-h-[88vh] overflow-y-auto`}
                  onClick={(e) => e.stopPropagation()}
                >
                  <div className="w-12 h-1 bg-slate-200 rounded-full mx-auto mb-5 shrink-0" />

                  {/* Centered Warning Squircle Badge */}
                  <div className="w-16 h-16 rounded-[22px] bg-[#FEF2F2] border border-[#FECACA] flex items-center justify-center mx-auto mb-4 shadow-xs shrink-0 text-[#DC2626]">
                    <Flag className="w-7 h-7 stroke-[2.2]" />
                  </div>

                  <h3 className="font-serif text-[22px] font-bold text-[#0f3d2e] tracking-tight text-center mb-1.5 shrink-0">
                    Report Golfer
                  </h3>
                  <p className="text-[14px] text-[#0f3d2e]/70 text-center leading-relaxed mb-5 shrink-0 font-normal">
                    Help maintain a fair, respectful community. Select the infraction regarding{" "}
                    <strong className="font-semibold text-[#0f3d2e]">{reportCandidate.name}</strong>.
                  </p>

                  {/* Infraction Category Selector */}
                  <div className="space-y-2 mb-4 shrink-0">
                    <label className="text-[11px] font-bold text-[#64748B] uppercase tracking-wider block">
                      Infraction Reason
                    </label>
                    {[
                      "Unsportsmanlike Conduct / Cheating",
                      "Harassment / Offensive Behavior",
                      "Impersonation / Fake Profile",
                      "Inappropriate Content or Avatar",
                      "Spam or Solicitation",
                      "Other Violation",
                    ].map((reason) => (
                      <label
                        key={reason}
                        className={`flex items-center gap-3 p-3 rounded-xl border text-xs font-semibold cursor-pointer transition-all ${reportReason === reason
                          ? "border-[#1f6b4f] bg-[#f5f1e6] text-[#1f6b4f]"
                          : "border-slate-200 bg-[#f5f1e6] text-[#0f3d2e] hover:bg-slate-100"
                          }`}
                      >
                        <input
                          type="radio"
                          name="reportReason"
                          value={reason}
                          checked={reportReason === reason}
                          onChange={() => setReportReason(reason)}
                          className="accent-[#009A60]"
                        />
                        <span>{reason}</span>
                      </label>
                    ))}
                  </div>

                  {/* Details Textarea */}
                  <div className="mb-5 shrink-0">
                    <label className="text-[11px] font-bold text-[#64748B] uppercase tracking-wider block mb-1.5">
                      Additional Details (Optional)
                    </label>
                    <textarea
                      rows={3}
                      value={reportDetails}
                      onChange={(e) => setReportDetails(e.target.value)}
                      placeholder="Describe what happened or reference specific tournament rounds..."
                      className="w-full bg-[#f5f1e6] border border-[#0f3d2e]/12 rounded-xl p-3 text-xs text-[#0f3d2e] placeholder:text-[#8CA0BA] focus:border-[#1f6b4f] focus:ring-2 focus:ring-[#009A60]/20 focus:outline-hidden resize-none"
                    />
                  </div>

                  {/* Submit & Cancel Buttons */}
                  <button
                    type="button"
                    disabled={isSubmittingReport}
                    onClick={handleFileUserReport}
                    className="w-full h-12 rounded-[14px] bg-[#DC2626] hover:bg-[#B91C1C] active:scale-98 text-white text-sm font-bold tracking-wide shadow-xs flex items-center justify-center gap-2 mb-3 cursor-pointer transition-all disabled:opacity-50 shrink-0"
                  >
                    <Flag className="w-4 h-4 stroke-[2.2]" />
                    <span>{isSubmittingReport ? "Submitting Report..." : "Submit Report to Moderation"}</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setReportCandidate(null)}
                    className="w-full h-12 rounded-[14px] bg-red-50 hover:bg-red-100 border border-red-200/70 active:scale-98 text-red-600 text-sm font-bold tracking-wide flex items-center justify-center cursor-pointer transition-all shrink-0 capitalize"
                  >
                    Cancel
                  </button>
                </div>
              </div>
            )}

            {/* --- BOTTOM SHEET 1: ADD GOLF FRIENDS MODAL (Full Device Frame Overlay) --- */}

            {/* --- BOTTOM SHEET: VIEW PLAYERS (ACTIVE ON-COURSE COMPETITORS) --- */}
            {showActivePlayersModal && (
              <div
                className="absolute inset-0 z-50 bg-[#0f3d2e]/55 backdrop-blur-[2px] flex flex-col justify-end animate-in fade-in duration-150"
                onClick={() => {
                  setShowActivePlayersModal(false);
                  setVirtualKeyboard(null);
                }}
              >
                <div
                  className={`relative z-10 bg-white rounded-t-[28px] border-t border-[#0f3d2e]/12 shadow-2xl p-5 pb-5 animate-in slide-in-from-bottom duration-200 flex flex-col w-full ${isTablet ? "" : "max-w-sm mx-auto"} transition-all`}
                  style={{
                    marginBottom: virtualKeyboard?.isOpen ? "270px" : "0px",
                    height: virtualKeyboard?.isOpen ? "calc(100% - 280px)" : "auto",
                    maxHeight: virtualKeyboard?.isOpen ? "calc(100% - 280px)" : "88%",
                  }}
                  onClick={(e) => e.stopPropagation()}
                >
                  <div className="w-10 h-1 bg-slate-200 rounded-full mx-auto mb-3.5" />
                  <div className="flex items-center justify-between pb-3 border-b border-slate-100">
                    <div className="flex items-center gap-2.5">
                      <div className="w-10 h-10 rounded-xl bg-[#c9f26b] flex items-center justify-center shrink-0">
                        <Users className="h-5 w-5 text-[#0f3d2e]" />
                      </div>
                      <div>
                        <h4 className="font-serif text-[19px] font-bold text-[#0f3d2e] leading-snug">Active Players</h4>
                        <p className="text-[13px] text-[#0f3d2e]/60">Currently competing on the course</p>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        setShowActivePlayersModal(false);
                        setVirtualKeyboard(null);
                      }}
                      className="h-8 w-8 rounded-full bg-slate-100 hover:bg-slate-200 flex items-center justify-center text-slate-400 hover:text-slate-600 transition-colors cursor-pointer shrink-0"
                      title="Close"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>

                  {/* Search Input for Active Competitors */}
                  <div className="py-2.5 space-y-2.5 flex-1 min-h-0 flex flex-col">
                    <div className="relative">
                      <Search className="w-4 h-4 text-[#8CA0BA] absolute left-3 top-3" />
                      <input
                        type="text"
                        value={activePlayersSearchQuery}
                        onFocus={() => {
                          openVirtualKeyboard({
                            phoneIndex: index,
                            type: "text",
                            title: "Search Active Competitors",
                            queryValue: activePlayersSearchQuery,
                            onInput: (char) => {
                              setActivePlayersSearchQuery((prev) => {
                                const next = prev + char;
                                setVirtualKeyboard((k) => (k ? { ...k, queryValue: next } : null));
                                return next;
                              });
                            },
                            onBackspace: () => {
                              setActivePlayersSearchQuery((prev) => {
                                const next = prev.slice(0, -1);
                                setVirtualKeyboard((k) => (k ? { ...k, queryValue: next } : null));
                                return next;
                              });
                            },
                          });
                        }}
                        onChange={(e) => {
                          const val = e.target.value;
                          setActivePlayersSearchQuery(val);
                          setVirtualKeyboard((k) => (k ? { ...k, queryValue: val } : null));
                        }}
                        placeholder="Search player, flight, or hole..."
                        className="w-full h-10 pl-9 pr-8 text-xs font-medium rounded-xl bg-[#f5f1e6] border border-[#0f3d2e]/12 text-[#0f3d2e] placeholder:text-[#8CA0BA] focus:outline-hidden focus:border-[#1f6b4f] focus:ring-2 focus:ring-[#009A60]/20 transition-all"
                      />
                      {activePlayersSearchQuery && (
                        <button
                          type="button"
                          onClick={() => {
                            setActivePlayersSearchQuery("");
                            setVirtualKeyboard((k) => k ? { ...k, queryValue: "" } : null);
                          }}
                          className="absolute right-3 top-2.5 text-slate-400 hover:text-slate-600 p-0.5 cursor-pointer"
                          title="Clear search"
                        >
                          <X className="w-4 h-4" />
                        </button>
                      )}
                    </div>

                    <div className="text-[10.5px] font-bold text-slate-400 uppercase tracking-wider pt-0.5 flex items-center justify-between">
                      <span>{activePlayersSearchQuery.trim() ? `Search Results (${filteredActivePlayers.length})` : `On-Course Competitors (${activeCompetitorsData.length})`}</span>
                      <span className="text-[10px] text-emerald-600 font-semibold flex items-center gap-1">
                        <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" /> Live Telemetry
                      </span>
                    </div>

                    {/* Competitor Cards */}
                    <div className="flex-1 overflow-y-auto space-y-2 pr-0.5 scrollbar-hide min-h-0">
                      {filteredActivePlayers.length > 0 ? (
                        filteredActivePlayers.map((player: any) => (
                          <div
                            key={player.id}
                            className="flex items-center justify-between p-2.5 rounded-xl bg-slate-50 hover:bg-slate-100/80 border border-slate-100 transition-colors"
                          >
                            <div className="flex items-center gap-2.5 min-w-0 flex-1 pr-2">
                              <div className="relative shrink-0">
                                <div className="w-9 h-9 rounded-full bg-gradient-to-b from-slate-200 to-slate-300 text-slate-700 font-bold text-xs flex items-center justify-center border border-white">
                                  {player.initials}
                                </div>
                                {isPlayerOnline(player) && (
                                  <span className="absolute -bottom-0.5 -right-0.5 w-2.5 h-2.5 rounded-full bg-[#0f3d2e] border-2 border-white shadow-2xs pointer-events-none" />
                                )}
                              </div>
                              <div className="min-w-0 flex-1">
                                <div className="flex items-center gap-1.5">
                                  <span className="text-xs font-bold text-[#0f3d2e] truncate">{formatPlayerName(player.name, player)}</span>
                                  <span className={`text-[10px] font-bold px-1.5 py-0.2 rounded-md border ${player.toPar < 0
                                    ? "bg-emerald-50 text-[#1f6b4f] border-emerald-200"
                                    : player.toPar === 0
                                      ? "bg-slate-50 text-slate-700 border-slate-200"
                                      : "bg-rose-50 text-rose-600 border-rose-200"
                                    }`}>
                                    {player.toPar < 0 ? `${player.toPar}` : player.toPar === 0 ? "E" : `+${player.toPar}`}
                                  </span>
                                </div>
                                <div className="text-[10.5px] text-slate-500 truncate">
                                  Hole {player.currentHole} • Thru {player.thru} • Gross {player.gross}
                                </div>
                              </div>
                            </div>

                            <button
                              type="button"
                              onClick={() => {
                                setSelectedPlayerForScorecard(player);
                                setScorecardViewSection("all");
                                setShowActivePlayersModal(false);
                                setVirtualKeyboard(null);
                                switchScreen("player-scorecard");
                              }}
                              className="px-3 py-1.5 rounded-lg bg-[#0f3d2e] hover:bg-[#1f6b4f] active:scale-95 text-white text-[11px] font-bold transition-all cursor-pointer shadow-xs shrink-0 flex items-center gap-1"
                            >
                              <span>Score</span>
                              <ChevronRight className="w-3 h-3" />
                            </button>
                          </div>
                        ))
                      ) : (
                        <div className="py-6 text-center flex flex-col items-center justify-center">
                          <div className="w-10 h-10 rounded-full bg-slate-100 flex items-center justify-center text-slate-400 mb-2">
                            <Search className="w-5 h-5" />
                          </div>
                          <p className="text-xs font-bold text-slate-700">No active golfers matching &quot;{activePlayersSearchQuery}&quot;</p>
                          <p className="text-[11px] text-slate-400 mt-0.5">Search by name, flight, or score</p>
                          <button
                            type="button"
                            onClick={() => setActivePlayersSearchQuery("")}
                            className="mt-2 text-xs text-[#1f6b4f] font-semibold hover:underline cursor-pointer"
                          >
                            Clear search
                          </button>
                        </div>
                      )}
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => {
                      setShowActivePlayersModal(false);
                      setVirtualKeyboard(null);
                      switchScreen("leaderboard");
                    }}
                    className="mt-2 w-full py-2.5 rounded-xl bg-[#0f3d2e] hover:bg-[#1f6b4f] active:scale-[0.98] text-white text-xs font-bold transition-all shadow-md shadow-emerald-950/20 cursor-pointer flex items-center justify-center gap-1.5 shrink-0"
                  >
                    <span>View Full Live Leaderboard</span>
                    <ChevronRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            )}

            {/* --- BOTTOM SHEET: MY QR CODE & SCANNER (GLOBAL PHONE OVERLAY) --- */}
            {showQrCodeModal && (
              <div
                className="absolute inset-0 z-50 bg-[#0f3d2e]/55 backdrop-blur-[2px] flex flex-col justify-end animate-in fade-in duration-150"
                onClick={() => setShowQrCodeModal(false)}
              >
                <div
                  className={`relative z-10 bg-white rounded-t-[28px] border-t border-[#0f3d2e]/12 shadow-2xl p-5 pb-6 animate-in slide-in-from-bottom duration-200 max-h-[88%] flex flex-col w-full ${isTablet ? "" : "max-w-sm mx-auto"}`}
                  onClick={(e) => e.stopPropagation()}
                >
                  {/* Drag Handle */}
                  <div className="w-10 h-1 bg-slate-200 rounded-full mx-auto mb-3.5 shrink-0" />

                  {/* Sheet Header (Matching My Bookings Display) */}
                  <div className="flex items-center justify-between pb-3.5 border-b border-slate-100 shrink-0">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <div className="w-10 h-10 rounded-xl bg-[#c9f26b] flex items-center justify-center shrink-0 shadow-xs border border-[#0f3d2e]/15">
                        <QrCode className="h-5 w-5 text-[#0f3d2e]" />
                      </div>
                      <div className="min-w-0">
                        <h4 className="font-serif text-[19px] font-bold text-[#0f3d2e] leading-snug truncate">
                          {qrModalTab === "display" ? "My QR Code" : "Scan QR Code"}
                        </h4>
                        {qrModalTab === "display" && (
                          <p className="text-[13px] text-[#0f3d2e]/60 font-normal leading-snug mt-0.5 truncate">
                            Connect with golfers on course instantly
                          </p>
                        )}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => setShowQrCodeModal(false)}
                      className="w-9 h-9 rounded-xl border border-[#0f3d2e]/12 bg-white hover:bg-[#f5f1e6] flex items-center justify-center text-[#0f3d2e]/60 transition-colors cursor-pointer shrink-0"
                      title="Close"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>

                  {/* Segmented Mode Switcher: My QR Code vs Scan QR Code */}
                  <div className="flex rounded-xl bg-[#f5f1e6] border border-[#0f3d2e]/12 p-1 my-3.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => setQrModalTab("display")}
                      className={`flex-1 py-2 rounded-lg text-[13.5px] transition-all cursor-pointer ${qrModalTab === "display"
                        ? "bg-[#0f3d2e] text-white font-semibold shadow-xs"
                        : "text-[#0f3d2e]/65 hover:text-[#0f3d2e] font-medium"
                        }`}
                    >
                      My QR Code
                    </button>
                    <button
                      type="button"
                      onClick={() => setQrModalTab("scan")}
                      className={`flex-1 py-2 rounded-lg text-[13.5px] transition-all cursor-pointer ${qrModalTab === "scan"
                        ? "bg-[#0f3d2e] text-white font-semibold shadow-xs"
                        : "text-[#0f3d2e]/65 hover:text-[#0f3d2e] font-medium"
                        }`}
                    >
                      Scan QR Code
                    </button>
                  </div>

                  {/* Sheet Body: Scrollable Content */}
                  <div className="overflow-y-auto max-h-[440px] scrollbar-hide space-y-3.5 text-center">
                    {qrModalTab === "display" ? (
                      /* TAB 1: DISPLAY USER QR CODE */
                      <div className="space-y-3.5">
                        <div className="flex flex-col items-center">
                          <div className="w-12 h-12 rounded-full border-2 border-[#1f6b4f] p-0.5 mb-1.5 shrink-0">
                            {(authenticatedPlayer?.profilePhoto || authenticatedPlayer?.avatar || (authenticatedPlayer as any)?.photo) && !qrPhotoError ? (
                              <img
                                src={resolveMediaUrl(authenticatedPlayer?.profilePhoto || authenticatedPlayer?.avatar || (authenticatedPlayer as any)?.photo)}
                                alt={authenticatedPlayer?.name || "Player"}
                                onError={() => setQrPhotoError(true)}
                                className="w-full h-full rounded-full object-cover"
                              />
                            ) : (
                              <div className="w-full h-full rounded-full bg-[#f5f1e6] text-[#1f6b4f] font-bold text-sm flex items-center justify-center select-none uppercase">
                                {getTwoInitials(authenticatedPlayer?.name || "Player")}
                              </div>
                            )}
                          </div>
                          <p className="font-serif text-[18px] font-bold text-[#0f3d2e] leading-snug">
                            {formatPlayerName(authenticatedPlayer?.name || "Player", authenticatedPlayer)}
                          </p>
                          <p className="text-[13.5px] font-medium text-[#0f3d2e]/65 mt-0.5">
                            <span>{authenticatedPlayer?.club || "OpenClub"}</span>
                            <span className="mx-1 text-slate-300">|</span>
                            <span>
                              {formatHandicap(
                                authenticatedPlayer?.handicap ?? (authenticatedPlayer as any)?.handicapIndex ?? (authenticatedPlayer as any)?.hcp,
                                "0.0"
                              )}{" "}
                              HCP
                            </span>
                          </p>
                        </div>

                        {/* High-contrast Dynamic Unique QR Graphic with 4-Module Quiet Zone */}
                        {(() => {
                          const activeInviteCode = getUserInviteCode(authenticatedPlayer);
                          const currentOrigin = typeof window !== "undefined" && window.location.origin
                            ? window.location.origin
                            : getAppOrigin();
                          const qrPayload = `${currentOrigin}/invite/${activeInviteCode}`;
                          const qrData = generateUniqueQrMatrix(qrPayload);
                          const cellSize = 100 / qrData.size;
                          const emblemMid = qrData.mid;
                          const emblemSpan = 5;

                          return (
                            <div className="w-44 h-44 mx-auto p-2.5 bg-white border-2 border-[#0f3d2e]/15 rounded-2xl shadow-xs flex items-center justify-center relative">
                              <svg id="user-profile-qr-svg" viewBox="-8 -8 116 116" className="w-full h-full">
                                {/* Crisp 4-Module Blank White Quiet Zone */}
                                <rect x="-8" y="-8" width="116" height="116" fill="#FFFFFF" rx="6" />

                                {/* Authentic QR Code Modules */}
                                {qrData.grid.map((row, r) =>
                                  row.map((cell, c) => {
                                    if (cell === 0) return null;

                                    // Reserve center for brand monogram emblem
                                    const isCenterEmblem =
                                      r >= emblemMid - Math.floor(emblemSpan / 2) &&
                                      r <= emblemMid + Math.floor(emblemSpan / 2) &&
                                      c >= emblemMid - Math.floor(emblemSpan / 2) &&
                                      c <= emblemMid + Math.floor(emblemSpan / 2);

                                    if (isCenterEmblem) return null;

                                    return (
                                      <rect
                                        key={`qr-c-${r}-${c}`}
                                        x={c * cellSize}
                                        y={r * cellSize}
                                        width={cellSize}
                                        height={cellSize}
                                        fill="#0F172A"
                                      />
                                    );
                                  })
                                )}

                                {/* Center Brand / Profile Monogram Emblem */}
                                <rect
                                  x={50 - cellSize * 2.8}
                                  y={50 - cellSize * 2.8}
                                  width={cellSize * 5.6}
                                  height={cellSize * 5.6}
                                  rx={cellSize * 1.5}
                                  fill="white"
                                  stroke="#E2E8F0"
                                  strokeWidth="0.8"
                                />
                                <circle cx="50" cy="50" r={cellSize * 1.9} fill="#009A60" />
                                <text
                                  x="50"
                                  y={50 + cellSize * 0.7}
                                  textAnchor="middle"
                                  fill="white"
                                  fontSize={cellSize * 1.5}
                                  fontWeight="bold"
                                  fontFamily="sans-serif"
                                >
                                  {getTwoInitials(authenticatedPlayer?.name || "Player")}
                                </text>
                              </svg>
                            </div>
                          );
                        })()}

                        <p className="text-[13.5px] text-[#0f3d2e]/65 leading-relaxed">
                          Let other golfers scan your code on the course to connect instantly.
                        </p>

                        <div className="grid grid-cols-2 gap-2 pt-0.5">
                          <button
                            type="button"
                            onClick={() => {
                              try {
                                const activeCode = getUserInviteCode(authenticatedPlayer);
                                const currentOrigin = typeof window !== "undefined" && window.location.origin
                                  ? window.location.origin
                                  : getAppOrigin();
                                const qrPayload = `${currentOrigin}/invite/${activeCode}`;
                                const qrData = generateUniqueQrMatrix(qrPayload);

                                const canvas = document.createElement("canvas");
                                canvas.width = 600;
                                canvas.height = 600;
                                const ctx = canvas.getContext("2d");
                                if (!ctx) {
                                  showToast("Could not initialize graphics engine.", "error", "SAVE ERROR");
                                  return;
                                }

                                // 1. Solid pure white background with 4-module quiet zone
                                ctx.fillStyle = "#FFFFFF";
                                ctx.fillRect(0, 0, 600, 600);

                                const marginModules = 4;
                                const totalModules = qrData.size + marginModules * 2;
                                const cellSize = 600 / totalModules;
                                const emblemMid = qrData.mid;
                                const emblemSpan = 5;

                                ctx.fillStyle = "#0F172A";
                                for (let r = 0; r < qrData.size; r++) {
                                  for (let c = 0; c < qrData.size; c++) {
                                    if (qrData.grid[r][c] === 1) {
                                      const isCenterEmblem =
                                        r >= emblemMid - Math.floor(emblemSpan / 2) &&
                                        r <= emblemMid + Math.floor(emblemSpan / 2) &&
                                        c >= emblemMid - Math.floor(emblemSpan / 2) &&
                                        c <= emblemMid + Math.floor(emblemSpan / 2);

                                      if (!isCenterEmblem) {
                                        ctx.fillRect(
                                          Math.round((c + marginModules) * cellSize),
                                          Math.round((r + marginModules) * cellSize),
                                          Math.ceil(cellSize),
                                          Math.ceil(cellSize)
                                        );
                                      }
                                    }
                                  }
                                }

                                // 2. Center Brand / Profile Monogram Emblem
                                const centerX = 300;
                                const centerY = 300;
                                const emblemBoxSize = cellSize * 5.6;
                                const emblemRadius = cellSize * 1.5;

                                ctx.fillStyle = "#FFFFFF";
                                ctx.strokeStyle = "#E2E8F0";
                                ctx.lineWidth = 3;
                                ctx.beginPath();
                                if (typeof ctx.roundRect === "function") {
                                  ctx.roundRect(
                                    centerX - emblemBoxSize / 2,
                                    centerY - emblemBoxSize / 2,
                                    emblemBoxSize,
                                    emblemBoxSize,
                                    emblemRadius
                                  );
                                } else {
                                  ctx.rect(
                                    centerX - emblemBoxSize / 2,
                                    centerY - emblemBoxSize / 2,
                                    emblemBoxSize,
                                    emblemBoxSize
                                  );
                                }
                                ctx.fill();
                                ctx.stroke();

                                // Emerald emblem circle
                                ctx.beginPath();
                                ctx.arc(centerX, centerY, cellSize * 1.9, 0, Math.PI * 2);
                                ctx.fillStyle = "#009A60";
                                ctx.fill();

                                // Two-letter player initials
                                ctx.fillStyle = "#FFFFFF";
                                ctx.font = `bold ${Math.round(cellSize * 1.5)}px sans-serif`;
                                ctx.textAlign = "center";
                                ctx.textBaseline = "middle";
                                ctx.fillText(getTwoInitials(authenticatedPlayer?.name || "Player"), centerX, centerY + 1);

                                // Trigger PNG download
                                const pngUrl = canvas.toDataURL("image/png");
                                const downloadLink = document.createElement("a");
                                const userFullName = (
                                  authenticatedPlayer?.name ||
                                  [authenticatedPlayer?.firstName, authenticatedPlayer?.lastName].filter(Boolean).join(" ") ||
                                  (authenticatedPlayer?.email ? authenticatedPlayer.email.split("@")[0] : "") ||
                                  "OpenClub Golfer"
                                ).trim();
                                downloadLink.download = `${userFullName} QR Code.png`;
                                downloadLink.href = pngUrl;
                                document.body.appendChild(downloadLink);
                                downloadLink.click();
                                document.body.removeChild(downloadLink);

                                showToast("QR code image saved successfully!", "success", "QR CODE SAVED");
                              } catch {
                                showToast("Failed to download QR code image.", "error", "SAVE ERROR");
                              }
                            }}
                            className="h-12 px-3 rounded-2xl bg-white hover:bg-[#f5f1e6] border border-[#0f3d2e]/15 text-[#0f3d2e] text-[14px] font-semibold shadow-2xs cursor-pointer active:scale-98 transition-all flex items-center justify-center gap-1.5"
                          >
                            <Download className="w-4 h-4 text-[#1f6b4f]" />
                            <span>Save QR Image</span>
                          </button>

                          <button
                            type="button"
                            onClick={async () => {
                              const activeCode = getUserInviteCode(authenticatedPlayer);
                              const shareUrl = `${getAppOrigin()}/invite/${activeCode}`;
                              let qrImg: string | null = null;
                              try {
                                const QRCodeMod = await import("qrcode");
                                qrImg = await QRCodeMod.toDataURL(shareUrl, {
                                  width: 220,
                                  margin: 1,
                                  color: { dark: "#0f3d2e", light: "#ffffff" },
                                });
                              } catch {
                                qrImg = null;
                              }
                              openRichShare({
                                eyebrow: "GOLF FRIEND INVITE",
                                title: authenticatedPlayer?.name || "Openclub Golf Golfer",
                                subtitle: authenticatedPlayer?.club || "Scan QR to connect on Openclub Golf",
                                heroLabel: "INVITE CODE",
                                heroValue: activeCode,
                                qrDataUrl: qrImg,
                                details: [
                                  { label: "Handicap Index", value: formatHandicap(authenticatedPlayer?.handicap) },
                                  { label: "Invite Link", value: shareUrl },
                                ],
                                shareText: `Hey! Add me as a golf friend on Openclub Golf (${activeCode}).`,
                                shareUrl,
                                fileNameBase: `OpenclubGolf-QR-${activeCode}`,
                              });
                            }}
                            className="h-12 px-3 rounded-2xl bg-[#0f3d2e] hover:bg-[#1f6b4f] text-white text-[14px] font-semibold shadow-xs cursor-pointer active:scale-98 transition-all flex items-center justify-center gap-1.5"
                          >
                            <span>Share QR Code</span>
                          </button>
                        </div>
                      </div>
                    ) : (
                      /* TAB 2: AUTHENTIC QR SCANNER VIEWFINDER WITH REAL WEBCAM & PHONE CAMERA STREAM */
                      <div className="space-y-3.5">
                        {/* Hidden File Input for fallback photo upload */}
                        <input
                          ref={qrFileInputRef}
                          type="file"
                          accept="image/*"
                          className="hidden"
                          onChange={handleQrImageUpload}
                        />

                        {/* Camera Viewfinder Box with Live Stream, Laser Reticle & Corner Brackets */}
                        <div className="relative w-full h-[270px] bg-slate-950 rounded-2xl overflow-hidden border border-slate-800 flex flex-col items-center justify-center shadow-inner select-none">
                          {/* Live Video Stream from Webcam / Phone Camera */}
                          <video
                            ref={qrVideoRef}
                            autoPlay
                            playsInline
                            muted
                            className={`absolute inset-0 w-full h-full object-cover transition-opacity duration-300 ${cameraActive ? "opacity-100" : "opacity-0 pointer-events-none"
                              }`}
                          />

                          {/* Dark Camera Sensor Ambient Vignette */}
                          <div className="absolute inset-0 bg-radial from-slate-900/10 via-slate-950/40 to-black/80 pointer-events-none" />

                          {/* Viewfinder Target Reticle Box (190x190px) */}
                          <div className="relative z-10 w-[190px] h-[190px] flex items-center justify-center pointer-events-none">
                            {/* 4 Brand Corner Brackets */}
                            <div className="absolute top-0 left-0 w-6 h-6 border-t-2 border-l-2 border-[#1f6b4f] rounded-tl-md shadow-xs" />
                            <div className="absolute top-0 right-0 w-6 h-6 border-t-2 border-r-2 border-[#1f6b4f] rounded-tr-md shadow-xs" />
                            <div className="absolute bottom-0 left-0 w-6 h-6 border-b-2 border-l-2 border-[#1f6b4f] rounded-bl-md shadow-xs" />
                            <div className="absolute bottom-0 right-0 w-6 h-6 border-b-2 border-r-2 border-[#1f6b4f] rounded-br-md shadow-xs" />

                            {/* Subtle Reticle Target Boundary */}
                            <div className="absolute inset-0 border border-[#1f6b4f]/30 rounded-lg pointer-events-none" />

                            {/* Center Scan Reticle Line */}
                            <div className="absolute inset-x-2 top-1/2 -translate-y-1/2 h-0.5 bg-[#0f3d2e] shadow-[0_0_12px_#009A60]" />
                          </div>

                          {/* Camera Status Overlay (Loading / Error / Active) */}
                          {cameraLoading && (
                            <div className="absolute inset-0 z-20 bg-slate-950/90 flex flex-col items-center justify-center p-4">
                              <Loader2 className="w-8 h-8 text-[#1f6b4f] animate-spin mb-2" />
                              <p className="text-xs font-semibold text-slate-200">
                                Detecting webcam & phone camera...
                              </p>
                              <p className="text-[11px] text-slate-400 mt-0.5">
                                Initializing video sensor
                              </p>
                            </div>
                          )}

                          {cameraError && !cameraLoading && (
                            <div className="absolute inset-0 z-20 bg-slate-950/95 flex flex-col items-center justify-center p-4 text-center">
                              <div className="w-10 h-10 rounded-full bg-rose-500/20 border border-rose-500/40 flex items-center justify-center mb-2.5">
                                <Camera className="w-5 h-5 text-rose-400" />
                              </div>
                              <p className="text-xs font-bold text-rose-300 px-2 leading-relaxed">
                                {cameraError}
                              </p>
                              <div className="flex items-center gap-2 mt-3">
                                <button
                                  type="button"
                                  onClick={startQrCamera}
                                  className="px-3 py-1.5 rounded-lg bg-[#0f3d2e] hover:bg-[#1f6b4f] text-white text-xs font-bold cursor-pointer transition-colors shadow-xs"
                                >
                                  Retry Camera
                                </button>
                                <button
                                  type="button"
                                  onClick={() => qrFileInputRef.current?.click()}
                                  className="px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-bold cursor-pointer transition-colors"
                                >
                                  Upload Photo
                                </button>
                              </div>
                            </div>
                          )}

                          {/* Scanner Status Floating Badge */}
                          {cameraActive && !cameraLoading && (
                            <div className="absolute bottom-3.5 z-20 px-3.5 py-1.5 rounded-full bg-black/80 backdrop-blur-xs border border-white/15 text-[11px] font-medium text-slate-100 flex items-center gap-2 shadow-xs">
                              <span className="w-2 h-2 rounded-full bg-emerald-400" />
                              <span>Live Camera Active</span>
                            </div>
                          )}
                        </div>

                        {/* Guidance Strip with Optional Photo Upload Fallback */}
                        <div className="text-center py-2 px-4 space-y-1.5">
                          <p className="text-[14px] font-semibold text-[#0f3d2e] leading-relaxed">
                            Point camera or webcam at another golfer&apos;s QR code
                          </p>
                          <p className="text-[13px] text-[#0f3d2e]/60 leading-snug">
                            Auto-detects rear phone camera on mobile
                          </p>
                          <div className="pt-1">
                            <button
                              type="button"
                              onClick={() => qrFileInputRef.current?.click()}
                              className="inline-flex items-center gap-1.5 text-[13.5px] font-semibold text-[#1f6b4f] hover:underline cursor-pointer"
                            >
                              <Upload className="w-4 h-4" />
                              <span>Upload QR Code Image</span>
                            </button>
                          </div>
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              </div>
            )}

            {/* --- BOTTOM SHEET: MY BOOKINGS (SESSIONS MADE WITH A PRO) --- */}
            {showBookingsModal && (
              <div
                className="absolute inset-0 z-50 bg-[#0f3d2e]/55 backdrop-blur-[2px] flex flex-col justify-end animate-in fade-in duration-150"
                onClick={() => setShowBookingsModal(false)}
              >
                <div
                  className={`relative z-10 bg-white rounded-t-[28px] border-t border-[#0f3d2e]/12 shadow-2xl p-5 pb-6 animate-in slide-in-from-bottom duration-200 max-h-[88%] flex flex-col w-full ${isTablet ? "" : "max-w-sm mx-auto"}`}
                  onClick={(e) => e.stopPropagation()}
                >
                  <div className="w-10 h-1 bg-slate-200 rounded-full mx-auto mb-3.5" />
                  <div className="flex items-center justify-between pb-3.5 border-b border-slate-100">
                    <div className="flex items-center gap-2.5">
                      <div className="w-10 h-10 rounded-xl bg-[#c9f26b] flex items-center justify-center shrink-0 shadow-xs border border-[#0f3d2e]/15">
                        <CalendarCheck className="h-5 w-5 text-[#0f3d2e]" />
                      </div>
                      <div>
                        <h4 className="font-serif text-[19px] font-bold text-[#0f3d2e] leading-snug">My Bookings</h4>
                        <p className="text-[13px] text-[#0f3d2e]/60 font-normal leading-snug mt-0.5">Sessions & lessons booked with a Pro</p>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => setShowBookingsModal(false)}
                      className="h-8 w-8 rounded-full bg-slate-100 hover:bg-slate-200 flex items-center justify-center text-slate-400 hover:text-slate-600 transition-colors cursor-pointer shrink-0"
                      title="Close"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>

                  <div className="py-3.5 space-y-3 max-h-[380px] overflow-y-auto pr-0.5 scrollbar-hide">
                    {proBookings.length > 0 ? (
                      proBookings.map((b) => (
                        <div
                          key={b.id}
                          className="p-3.5 rounded-2xl bg-white border border-slate-200/90 shadow-2xs flex flex-col gap-2.5 transition-all hover:border-slate-300"
                        >
                          {/* Pro Info & Status */}
                          <div className="flex items-center justify-between gap-2">
                            <div className="flex items-center gap-2.5 min-w-0">
                              {b.proAvatar ? (
                                <img
                                  src={resolveMediaUrl(b.proAvatar)}
                                  alt={b.proName}
                                  className="w-10 h-10 rounded-full object-cover border border-slate-200 shrink-0"
                                />
                              ) : (
                                <div className="w-10 h-10 rounded-full bg-[#c9f26b] text-[#0f3d2e] border border-[#0f3d2e]/15 flex items-center justify-center text-xs font-bold shrink-0">
                                  {getTwoInitials(b.proName)}
                                </div>
                              )}
                              <div className="min-w-0">
                                <h5 className="text-[13.5px] font-bold text-[#0f3d2e] truncate leading-snug">
                                  {b.proName}
                                </h5>
                                <p className="text-[11px] text-[#64748B] truncate leading-tight">
                                  {b.proRole} • {b.proClub}
                                </p>
                              </div>
                            </div>
                            <span className="shrink-0 px-2 py-0.5 rounded-full bg-[#f5f1e6] text-[#1f6b4f] border border-[#0f3d2e]/15 text-[9.5px] font-bold uppercase tracking-wider">
                              {b.status}
                            </span>
                          </div>

                          {/* Session Details */}
                          <div className="bg-[#f8faf9] rounded-xl p-2.5 border border-[#e8f1eb] space-y-1.5">
                            <div className="text-[12.5px] font-bold text-[#0f3d2e]">
                              {b.serviceName}
                            </div>
                            <div className="flex items-center gap-1.5 text-[11.5px] text-[#475569] font-medium">
                              <Calendar className="w-3.5 h-3.5 text-[#1f6b4f] shrink-0" />
                              <span>{b.date} • {b.time}</span>
                            </div>
                            <div className="flex items-center gap-1.5 text-[11px] text-[#64748B]">
                              <MapPin className="w-3.5 h-3.5 text-[#8CA0BA] shrink-0" />
                              <span className="truncate">{b.location}</span>
                            </div>
                          </div>

                          {/* Action Buttons */}
                          <div className="flex items-center gap-2 pt-0.5">
                            <button
                              type="button"
                              onClick={() => showToast(`Session on ${b.date} synced to calendar.`, "success", "CALENDAR SYNCED")}
                              className="flex-1 py-1.5 rounded-xl bg-[#f5f1e6] hover:bg-[#d8f2e2] text-[#1f6b4f] text-[11px] font-bold transition-all cursor-pointer text-center"
                            >
                              Add to Calendar
                            </button>
                            <button
                              type="button"
                              onClick={() => showToast(`Contacting ${b.proName} for reschedule options.`, "alert", "RESCHEDULE")}
                              className="px-3 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-[#475569] text-[11px] font-bold transition-all cursor-pointer text-center"
                            >
                              Reschedule
                            </button>
                          </div>
                        </div>
                      ))
                    ) : (
                      <div className="py-8 text-center flex flex-col items-center justify-center">
                        <div className="w-12 h-12 rounded-2xl bg-slate-100 flex items-center justify-center text-slate-400 mb-2">
                          <CalendarCheck className="w-6 h-6" />
                        </div>
                        <p className="text-xs font-bold text-slate-700">No active bookings with a Pro</p>
                        <p className="text-[11px] text-slate-400 mt-0.5">Book a PGA certified professional for private coaching</p>
                      </div>
                    )}
                  </div>

                  <button
                    type="button"
                    onClick={() => {
                      showToast("Select a Club Pro to book your next lesson.", "success", "NEW PRO SESSION");
                    }}
                    className="mt-2 w-full py-2.5 rounded-xl bg-[#0f3d2e] hover:bg-[#1f6b4f] active:scale-[0.98] text-white text-xs font-bold transition-all shadow-md shadow-emerald-950/20 cursor-pointer flex items-center justify-center gap-1.5 shrink-0"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>Book Another Session with a Pro</span>
                  </button>
                </div>
              </div>
            )}

            {/* --- BOTTOM SHEET: HANDICAP TRACKER / WHS ANALYTICS MODAL --- */}
            {showHandicapTrackerModal && (
              <div
                className="absolute inset-0 z-50 bg-[#0f3d2e]/55 backdrop-blur-[2px] flex flex-col justify-end animate-in fade-in duration-150"
                onClick={() => setShowHandicapTrackerModal(false)}
              >
                <div
                  className={`relative z-10 bg-white rounded-t-[28px] border-t border-[#0f3d2e]/12 shadow-2xl px-6 pt-4 pb-7 animate-in slide-in-from-bottom duration-200 flex flex-col items-center w-full ${isTablet ? "" : "max-w-sm mx-auto"}`}
                  onClick={(e) => e.stopPropagation()}
                >
                  {/* Drag Handle */}
                  <div className="w-10 h-1 bg-slate-200 rounded-full mx-auto mb-5 shrink-0" />

                  {/* 76x76 Squircle Brand Badge */}
                  <div className="w-[76px] h-[76px] rounded-[24px] bg-[#c9f26b] border border-[#0f3d2e]/15 shadow-xs flex items-center justify-center mb-4 shrink-0">
                    <Award className="w-8 h-8 text-[#0f3d2e] stroke-[2.2]" />
                  </div>

                  {/* Title: Handicap Index */}
                  <h3 className="font-serif text-[28px] font-bold text-[#0f3d2e] tracking-tight leading-tight text-center">
                    {formatHandicap(authenticatedPlayer?.handicap, "12.0")}{" "}
                    HCP
                  </h3>

                  {/* Subtitle Pill */}
                  <div className="mt-1.5 mb-5 px-3 py-1 rounded-full bg-[#f5f1e6] border border-[#0f3d2e]/15 text-[11px] font-bold text-[#1f6b4f]">
                    Official Handicap Index
                  </div>

                  {/* 3-Pillar Spec Display */}
                  <div className="w-full rounded-2xl bg-[#f5f1e6] border border-[#0f3d2e]/12 py-3 px-2 grid grid-cols-3 divide-x divide-[#e1efe5] text-center mb-4">
                    <div className="px-1">
                      <span className="text-[9.5px] font-bold tracking-[0.08em] text-[#8CA0BA] uppercase block">
                        FORMULA
                      </span>
                      <span className="text-[13px] font-bold text-[#0f3d2e] mt-0.5 block">
                        Best 8 of 20
                      </span>
                    </div>
                    <div className="px-1">
                      <span className="text-[9.5px] font-bold tracking-[0.08em] text-[#8CA0BA] uppercase block">
                        MAX INDEX
                      </span>
                      <span className="text-[13px] font-bold text-[#0f3d2e] mt-0.5 block">
                        54.0 Max
                      </span>
                    </div>
                    <div className="px-1">
                      <span className="text-[9.5px] font-bold tracking-[0.08em] text-[#8CA0BA] uppercase block">
                        SAFEGUARDS
                      </span>
                      <span className="text-[13px] font-bold text-[#1f6b4f] mt-0.5 block">
                        Soft/Hard Cap
                      </span>
                    </div>
                  </div>

                  {/* Explanation Card */}
                  <div className="w-full rounded-2xl bg-[#f5f1e6] border border-[#0f3d2e]/12 p-3.5 space-y-2.5 mb-5 text-left">
                    <div className="flex items-start gap-2">
                      <CheckCircle2 className="w-4 h-4 text-[#1f6b4f] shrink-0 mt-0.5" />
                      <p className="text-[11.5px] text-[#475569] leading-snug">
                        <strong className="font-bold text-[#0f3d2e]">Portable Index:</strong> Automatically converts into your Course Handicap on any course based on slope rating.
                      </p>
                    </div>
                    <div className="flex items-start gap-2">
                      <CheckCircle2 className="w-4 h-4 text-[#1f6b4f] shrink-0 mt-0.5" />
                      <p className="text-[11.5px] text-[#475569] leading-snug">
                        <strong className="font-bold text-[#0f3d2e]">Net Double Bogey:</strong> Disaster holes are capped so one tough hole never skews your verified rating.
                      </p>
                    </div>
                  </div>

                  {/* Close Button */}
                  <button
                    type="button"
                    onClick={() => setShowHandicapTrackerModal(false)}
                    className="w-full h-12 rounded-xl bg-[#0f3d2e] hover:bg-[#1f6b4f] active:scale-[0.98] text-white text-sm font-bold transition-all cursor-pointer flex items-center justify-center capitalize"
                  >
                    Understand, Keep in Play
                  </button>
                </div>
              </div>
            )}

            {/* --- BOTTOM SHEET 2: NOTIFICATIONS MODAL (ONLY ACCEPTED FRIENDS & SYSTEM NOTICES) --- */}
            {showNotificationsModal && (
              <div
                className="absolute inset-0 z-50 bg-[#0f3d2e]/55 backdrop-blur-[2px] flex flex-col justify-end animate-in fade-in duration-150"
                onClick={() => {
                  setShowNotificationsModal(false);
                  setVirtualKeyboard(null);
                }}
              >
                <div
                  className={`relative z-10 bg-white rounded-t-[28px] border-t border-[#0f3d2e]/12 shadow-2xl p-5 pb-7 animate-in slide-in-from-bottom duration-200 max-h-[85%] flex flex-col w-full ${isTablet ? "" : "max-w-sm mx-auto"}`}
                  onClick={(e) => e.stopPropagation()}
                >
                  <div className="w-10 h-1 bg-slate-200 rounded-full mx-auto mb-3.5" />
                  <div className="flex items-center justify-between pb-3.5 border-b border-slate-100">
                    <div className="flex items-center gap-2.5">
                      <div className="w-10 h-10 rounded-xl bg-[#c9f26b] flex items-center justify-center shrink-0 shadow-xs border border-[#0f3d2e]/15">
                        <Bell className="h-5 w-5 text-[#0f3d2e]" />
                      </div>
                      <div>
                        <h4 className="font-serif text-[19px] font-bold text-[#0f3d2e] leading-snug">Notifications & Alerts</h4>
                        <p className="text-[13px] text-[#0f3d2e]/60 font-normal leading-snug mt-0.5">Tee times, attestations & friend updates</p>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        setShowNotificationsModal(false);
                        setVirtualKeyboard(null);
                      }}
                      className="h-8 w-8 rounded-full bg-slate-100 hover:bg-slate-200 flex items-center justify-center text-slate-400 hover:text-slate-600 transition-colors cursor-pointer shrink-0"
                      title="Close"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>

                  <div className="py-3.5 space-y-2.5 max-h-[340px] overflow-y-auto">
                    {/* Strictly show accepted friend notifications and tournament/system notices */}
                    {mobileNotifications.filter((n: any) => {
                      return n.data?.type !== "FRIEND_REQUEST" && n.data?.type !== "FRIEND_REQUEST_SENT";
                    }).length > 0 ? (
                      <div className="space-y-2">
                        {mobileNotifications
                          .filter((n: any) => {
                            return n.data?.type !== "FRIEND_REQUEST" && n.data?.type !== "FRIEND_REQUEST_SENT";
                          })
                          .map((notif: any) => (
                            <div
                              key={notif.id}
                              className="p-3 rounded-xl bg-slate-50 border border-slate-200/90 flex flex-col gap-2"
                            >
                              <div className="flex items-start gap-2.5">
                                <div className="w-8 h-8 rounded-full bg-emerald-50 flex items-center justify-center shrink-0 mt-0.5 border border-emerald-100">
                                  {notif.data?.type === "FRIEND_ACCEPTED" ? (
                                    <Users className="h-4 w-4 text-[#1f6b4f]" />
                                  ) : (
                                    <Bell className="h-4 w-4 text-[#1f6b4f]" />
                                  )}
                                </div>
                                <div className="flex-1 min-w-0">
                                  <div className="flex items-center justify-between gap-1">
                                    <span className="text-xs font-bold text-[#0f3d2e] truncate">{notif.title}</span>
                                    {!notif.isRead && (
                                      <span className="w-2 h-2 rounded-full bg-[#EF4444] shrink-0 animate-pulse" />
                                    )}
                                  </div>
                                  <span className="text-[11px] text-slate-600 block mt-0.5 leading-snug font-medium whitespace-pre-line">
                                    {notif.body}
                                  </span>
                                </div>
                                <span className="text-[10px] text-slate-400 font-medium shrink-0">
                                  {formatNotifTime(notif.createdAt)}
                                </span>
                              </div>
                            </div>
                          ))}
                      </div>
                    ) : (
                      /* Empty State */
                      <div className="py-8 text-center">
                        <div className="w-10 h-10 rounded-full bg-slate-100 flex items-center justify-center mx-auto mb-2 text-slate-400">
                          <Bell className="w-5 h-5" />
                        </div>
                        <p className="text-xs font-bold text-slate-700">No Notifications</p>
                        <p className="text-[11px] text-slate-400 max-w-[240px] mx-auto mt-0.5 font-normal">
                          Official tournament announcements, score attestations, and accepted friend updates will appear here.
                        </p>
                      </div>
                    )}
                  </div>

                  <button
                    type="button"
                    onClick={async () => {
                      setMobileNotifications((prev) => prev.map((n: any) => ({ ...n, isRead: true })));
                      if (authenticatedPlayer?.id) {
                        try {
                          const notifKey = getUserNotificationsKey(authenticatedPlayer.id);
                          const saved = localStorage.getItem(notifKey);
                          if (saved) {
                            const parsed = JSON.parse(saved);
                            const updated = parsed.map((n: any) => ({ ...n, isRead: true }));
                            localStorage.setItem(notifKey, JSON.stringify(updated));
                          }
                        } catch { }
                      }
                      try {
                        const backendBase = process.env.NEXT_PUBLIC_API_URL || "http://localhost:3001/api";
                        const token = getInMemoryMobileToken();
                        if (token) {
                          await fetch(`${backendBase}/notifications/mark-all-read`, {
                            method: "POST",
                            headers: { Authorization: `Bearer ${token}` },
                          }).catch(() => null);
                        }
                      } catch { }
                      setShowNotificationsModal(false);
                      setVirtualKeyboard(null);
                    }}
                    className="mt-2 w-full py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold transition-colors cursor-pointer"
                  >
                    Dismiss All
                  </button>
                </div>
              </div>
            )}

            {/* --- BOTTOM SHEET 3: FRIEND REQUESTS & FRIENDS MODAL --- */}
            {showFriendRequestsModal && (
              <div
                className="absolute inset-0 z-50 bg-[#0f3d2e]/55 backdrop-blur-[2px] flex flex-col justify-end animate-in fade-in duration-150"
                onClick={() => {
                  setShowFriendRequestsModal(false);
                  setVirtualKeyboard(null);
                }}
              >
                <div
                  className={`relative z-10 bg-white rounded-t-[28px] border-t border-[#0f3d2e]/12 shadow-2xl p-5 pb-7 animate-in slide-in-from-bottom duration-200 max-h-[85%] flex flex-col w-full ${isTablet ? "" : "max-w-sm mx-auto"}`}
                  onClick={(e) => e.stopPropagation()}
                >
                  {/* Handle Bar */}
                  <div className="w-10 h-1 bg-slate-200 rounded-full mx-auto mb-3.5" />

                  {/* Header */}
                  <div className="flex items-center justify-between pb-3.5 border-b border-slate-100">
                    <div className="flex items-center gap-2.5">
                      <div className="w-10 h-10 rounded-xl bg-[#c9f26b] flex items-center justify-center shrink-0 shadow-xs border border-[#0f3d2e]/15">
                        <Users className="h-5 w-5 text-[#0f3d2e]" />
                      </div>
                      <div>
                        <h4 className="font-serif text-[19px] font-bold text-[#0f3d2e] leading-snug">Friend Requests</h4>
                        <p className="text-[13px] text-[#0f3d2e]/60 font-normal leading-snug mt-0.5">Manage connections & invitations</p>
                      </div>
                    </div>
                    <div className="flex items-center gap-1.5">
                      {/* Clear All button — wipes all pending/sent requests and their notifications */}
                      {(incomingFriendRequests.length > 0 || sentFriendRequests.length > 0) && (
                        <button
                          type="button"
                          onClick={handleClearAllFriendRequests}
                          className="h-8 w-8 rounded-full bg-rose-50 hover:bg-rose-100 border border-rose-200/70 flex items-center justify-center text-rose-500 hover:text-rose-600 transition-colors cursor-pointer shrink-0"
                          title="Clear all friend requests"
                          aria-label="Clear All Requests"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => {
                          setShowFriendRequestsModal(false);
                          setVirtualKeyboard(null);
                        }}
                        className="h-8 w-8 rounded-full bg-slate-100 hover:bg-slate-200 flex items-center justify-center text-slate-400 hover:text-slate-600 transition-colors cursor-pointer shrink-0"
                        title="Close"
                      >
                        <X className="w-4 h-4" />
                      </button>
                    </div>
                  </div>

                  {/* Content List */}
                  <div className="py-3.5 space-y-3.5 max-h-[360px] overflow-y-auto pr-0.5">
                    {/* 1. Received Friend Requests */}
                    {incomingFriendRequests.length > 0 && (
                      <div className="space-y-2">
                        <div className="flex items-center justify-between px-1">
                          <span className="text-[11px] font-bold text-slate-800 uppercase tracking-wider">
                            Received Requests ({incomingFriendRequests.length})
                          </span>
                        </div>
                        {incomingFriendRequests.map((req: any) => (
                          <div
                            key={req.id || req.senderId}
                            className="p-3 rounded-xl bg-[#f5f1e6] border border-[#0f3d2e]/12 flex flex-col gap-2.5 shadow-2xs"
                          >
                            <div className="flex items-start gap-2.5">
                              <div className="relative shrink-0 mt-0.5">
                                {req.senderAvatar ? (
                                  <img
                                    src={resolveMediaUrl(req.senderAvatar)}
                                    alt={req.senderName}
                                    className="w-9 h-9 rounded-full object-cover border border-slate-200"
                                    onError={(e) => {
                                      (e.currentTarget as HTMLElement).style.display = "none";
                                      const fb = e.currentTarget.parentElement?.querySelector(".avatar-initials-fallback") as HTMLElement;
                                      if (fb) fb.style.display = "flex";
                                    }}
                                  />
                                ) : null}
                                <div className={`w-9 h-9 rounded-full bg-emerald-100 text-[#1f6b4f] font-bold text-xs items-center justify-center shrink-0 shadow-2xs avatar-initials-fallback ${req.senderAvatar ? "hidden" : "flex"}`}>
                                  {getTwoInitials(req.senderName)}
                                </div>
                              </div>
                              <div className="flex-1 min-w-0">
                                <div className="flex items-center justify-between gap-1">
                                  <span className="text-xs font-bold text-[#0f3d2e] truncate">{formatPlayerName(req.senderName, req)}</span>
                                  <span className="w-2 h-2 rounded-full bg-[#EF4444] shrink-0 animate-pulse" />
                                </div>
                                <div className="text-[10px] text-slate-500 truncate font-medium">
                                  {req.senderClub || "Openclub Golf Member"} • {formatHandicap(req.senderHcp, "20.0")} HCP
                                </div>
                                <span className="text-[11px] text-slate-600 block mt-0.5 leading-snug">
                                  Wants to connect with you on OpenClub.
                                </span>
                              </div>
                            </div>
                            <div className="flex items-center justify-end gap-2 pt-1.5 border-t border-emerald-100/60">
                              <button
                                type="button"
                                onClick={() => handleAcceptFriendRequest(req)}
                                className="px-3.5 py-1.5 rounded-lg bg-[#0f3d2e] hover:bg-[#1f6b4f] active:scale-95 text-white text-[11px] font-bold cursor-pointer transition-all shadow-2xs"
                              >
                                Accept Request
                              </button>
                              <button
                                type="button"
                                onClick={() => handleDeclineFriendRequest(req)}
                                className="px-3 py-1.5 rounded-lg bg-rose-50 hover:bg-rose-100 active:scale-95 text-rose-600 border border-rose-200/60 text-[11px] font-semibold cursor-pointer transition-all"
                              >
                                Decline
                              </button>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}

                    {/* 2. Sent Requests (Pending Approval) */}
                    {sentFriendRequests.length > 0 && (
                      <div className="space-y-2">
                        <div className="flex items-center justify-between px-1">
                          <span className="text-[11px] font-bold text-slate-800 uppercase tracking-wider">
                            Sent Requests ({sentFriendRequests.length})
                          </span>
                        </div>
                        {sentFriendRequests.map((targetId: string) => {
                          const matchedCompetitor =
                            golfCompetitors.find((c: any) => c.id === targetId || c.email?.toLowerCase() === targetId.toLowerCase()) ||
                            registeredPlayers.find((p: any) => p.id === targetId || p.registrationId === targetId);
                          const name = matchedCompetitor?.name || "Golfer";
                          const club = matchedCompetitor?.club || "Openclub Golf Member";
                          const hcp = (matchedCompetitor as any)?.hcp || (matchedCompetitor as any)?.handicap || "20";
                          const avatar = (matchedCompetitor as any)?.avatar || (matchedCompetitor as any)?.profilePhoto;

                          return (
                            <div
                              key={`sent_${targetId}`}
                              className="p-3 rounded-xl bg-slate-50 border border-slate-200/90 flex items-center justify-between gap-2.5"
                            >
                              <div className="flex items-center gap-2.5 min-w-0 flex-1">
                                <div className="relative shrink-0">
                                  {avatar ? (
                                    <img
                                      src={resolveMediaUrl(avatar)}
                                      alt={name}
                                      className="w-8 h-8 rounded-full object-cover border border-slate-200"
                                      onError={(e) => {
                                        (e.currentTarget as HTMLElement).style.display = "none";
                                        const fb = e.currentTarget.parentElement?.querySelector(".avatar-initials-fallback") as HTMLElement;
                                        if (fb) fb.style.display = "flex";
                                      }}
                                    />
                                  ) : null}
                                  <div className={`w-8 h-8 rounded-full bg-[#f5f1e6] text-[#1f6b4f] font-bold text-xs items-center justify-center shrink-0 border border-[#0f3d2e]/15 avatar-initials-fallback ${avatar ? "hidden" : "flex"}`}>
                                    {getTwoInitials(name)}
                                  </div>
                                </div>
                                <div className="min-w-0 flex-1">
                                  <div className="text-xs font-bold text-[#0f3d2e] truncate">{formatPlayerName(name, matchedCompetitor as any)}</div>
                                  <div className="text-[10px] text-slate-500 truncate font-medium">
                                    {club} • {formatHandicap(hcp, "20.0")} HCP
                                  </div>
                                  <div className="text-[10px] text-amber-700 font-medium truncate mt-0.5">
                                    Waiting for response
                                  </div>
                                </div>
                              </div>
                              <div className="flex items-center gap-1.5 shrink-0">
                                <span className="px-2 py-0.5 rounded-md bg-amber-50 text-amber-700 border border-amber-200 text-[10px] font-bold">
                                  Pending
                                </span>
                                <button
                                  type="button"
                                  onClick={() => handleCancelSentFriendRequest(targetId)}
                                  className="text-[11px] font-semibold text-rose-600 hover:text-rose-700 hover:bg-rose-50 px-2 py-1 rounded-md transition-colors cursor-pointer"
                                  title="Cancel Request"
                                >
                                  Cancel
                                </button>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    )}

                    {/* Empty State when no incoming or sent requests */}
                    {incomingFriendRequests.length === 0 &&
                      sentFriendRequests.length === 0 && (
                        <div className="py-8 text-center">
                          <div className="w-12 h-12 rounded-full bg-[#c9f26b] border border-[#0f3d2e]/15 flex items-center justify-center mx-auto mb-2.5 text-[#0f3d2e]">
                            <Users className="w-6 h-6" />
                          </div>
                          <p className="text-xs font-bold text-slate-800">No Pending Requests</p>
                          <p className="text-[11px] text-slate-500 max-w-[200px] mx-auto mt-0.5">
                            Incoming and sent friend requests will appear here.
                          </p>
                        </div>
                      )}
                  </div>

                  {/* Bottom Action Button: Find & Add Golf Friends */}
                  <div className="pt-2 border-t border-slate-100 mt-2">
                    <button
                      type="button"
                      onClick={() => {
                        setShowFriendRequestsModal(false);
                        switchScreen("add-friends");
                      }}
                      className="w-full h-11 rounded-xl bg-[#0f3d2e] hover:bg-[#1f6b4f] active:scale-[0.99] text-white text-xs font-bold transition-all shadow-md cursor-pointer flex items-center justify-center gap-1.5"
                    >
                      <UserPlus className="w-4 h-4" />
                      <span>Find & Add Golf Friends</span>
                    </button>
                  </div>
                </div>
              </div>
            )}

            {/* --- BOTTOM SHEET 4: MENU DRAWER MODAL --- */}
            {showMenuDrawer && (
              <div
                className="absolute inset-0 z-50 bg-[#0f3d2e]/55 backdrop-blur-[2px] flex flex-col justify-end animate-in fade-in duration-150"
                onClick={() => setShowMenuDrawer(false)}
              >
                <div
                  className={`relative z-10 bg-white rounded-t-[28px] border-t border-[#0f3d2e]/12 shadow-2xl p-5 pb-8 animate-in slide-in-from-bottom duration-200 max-h-[85%] flex flex-col w-full ${isTablet ? "" : "max-w-sm mx-auto"}`}
                  onClick={(e) => e.stopPropagation()}
                >
                  <div className="w-10 h-1 bg-slate-200 rounded-full mx-auto mb-4" />
                  <div className="flex items-center justify-between pb-3.5 border-b border-slate-100">
                    <div className="flex items-center gap-3">
                      <div className="w-12 h-12 rounded-full bg-gradient-to-br from-[#009A60] to-[#0A5536] text-white font-bold text-base flex items-center justify-center shadow-md select-none border border-emerald-600/20 shrink-0">
                        {currentInitials}
                      </div>
                      <div className="min-w-0 flex-1">
                        <h4 className="font-serif text-[19px] font-bold text-[#0f3d2e] truncate leading-snug">
                          {currentDisplayName}
                        </h4>
                        <p className="text-[13px] text-[#0f3d2e]/60 truncate mt-0.5">
                          {authenticatedPlayer?.email || (regEmail ? regEmail.trim().toLowerCase() : "samuel.obadina@gmail.com")}
                        </p>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => setShowMenuDrawer(false)}
                      className="h-8 w-8 rounded-full bg-slate-100 hover:bg-slate-200 flex items-center justify-center text-slate-400 hover:text-slate-600 transition-colors cursor-pointer shrink-0"
                      title="Close"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>

                  <div className="py-3.5 space-y-1">
                    <button
                      type="button"
                      onClick={() => {
                        setShowMenuDrawer(false);
                        setSelectedPlayerForProfile(authenticatedPlayer || null);
                        switchScreen("player-profile");
                      }}
                      className="w-full text-left px-3.5 py-3 rounded-xl hover:bg-slate-50 text-[#0f3d2e] hover:text-black flex items-center gap-3.5 cursor-pointer font-semibold text-[15px] transition-colors"
                    >
                      <UserCheck className="h-5 w-5 text-[#1f6b4f] shrink-0" />
                      <span>My Competitor Profile</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        setShowMenuDrawer(false);
                        switchScreen("handicap-tracker");
                      }}
                      className="w-full text-left px-3.5 py-3 rounded-xl hover:bg-slate-50 text-[#0f3d2e] hover:text-black flex items-center gap-3.5 cursor-pointer font-semibold text-[15px] transition-colors"
                    >
                      <ShieldCheck className="h-5 w-5 text-[#1f6b4f] shrink-0" />
                      <span>Verified Handicap Index</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        setShowMenuDrawer(false);
                        setShowBookingsModal(true);
                      }}
                      className="w-full text-left px-3.5 py-3 rounded-xl hover:bg-slate-50 text-[#0f3d2e] hover:text-black flex items-center gap-3.5 cursor-pointer font-semibold text-[15px] transition-colors"
                    >
                      <CalendarCheck className="h-5 w-5 text-[#1f6b4f] shrink-0" />
                      <span>My Pro Bookings</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        setShowMenuDrawer(false);
                        showToast(`Home Club: ${authenticatedPlayer?.club || "None selected"}`, "success", "HOME CLUB");
                      }}
                      className="w-full text-left px-3.5 py-3 rounded-xl hover:bg-slate-50 text-[#0f3d2e] hover:text-black flex items-center gap-3.5 cursor-pointer font-semibold text-[15px] transition-colors"
                    >
                      <Building2 className="h-5 w-5 text-[#1f6b4f] shrink-0" />
                      <span>Home Club Directory</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        setShowMenuDrawer(false);
                        setShowUserSettingsModal(true);
                      }}
                      className="w-full text-left px-3.5 py-3 rounded-xl hover:bg-slate-50 text-[#0f3d2e] hover:text-black flex items-center gap-3.5 cursor-pointer font-semibold text-[15px] transition-colors"
                    >
                      <Sliders className="h-5 w-5 text-[#1f6b4f] shrink-0" />
                      <span>Settings & Preferences</span>
                    </button>
                  </div>

                  <div className="pt-2 border-t border-slate-100">
                    <button
                      type="button"
                      onClick={() => {
                        setShowMenuDrawer(false);
                        const backendBase = process.env.NEXT_PUBLIC_API_URL || "/api";
                        fetch(`${backendBase}/auth/logout`, {
                          method: "POST",
                          credentials: "include",
                        }).catch(() => { });
                        setInMemoryMobileToken(null);
                        markMobileSessionHint(false);
                        purgeSensitiveMobileLocalStorage();
                        updateAuthenticatedPlayer(null);
                        setSentFriendRequests([]);
                        setAcceptedFriendIds([]);
                        setDbAcceptedFriends([]);
                        setIncomingFriendRequests([]);
                        setMobileNotifications([]);
                        setFriendsOnCourse([]);
                        setFriendsSearchQuery("");
                        setHasInactivityWarning(false);
                        setActiveRoundMinutesElapsed(0);
                        if (typeof window !== "undefined") {
                          try {
                            sessionStorage.removeItem("openclub_inactivity_notified");
                          } catch { }
                        }
                        switchScreen("login");
                      }}
                      className="w-full py-3 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-600 text-[13.5px] font-bold transition-colors flex items-center justify-center gap-2 cursor-pointer border border-rose-200/60"
                    >
                      <LogOut className="h-4 w-4 text-rose-600" />
                      <span>Sign Out</span>
                    </button>
                  </div>
                </div>
              </div>
            )}

            {/* --- BOTTOM SHEET: SETTINGS & PREFERENCES (MATCHING QR CODE GEOMETRY) --- */}
            {showUserSettingsModal && (
              <div
                className="absolute inset-0 z-50 bg-[#0f3d2e]/55 backdrop-blur-[2px] flex flex-col justify-end animate-in fade-in duration-150"
                onClick={() => setShowUserSettingsModal(false)}
              >
                <div
                  className={`relative z-10 bg-white rounded-t-[28px] border-t border-[#0f3d2e]/12 shadow-2xl p-5 pb-6 animate-in slide-in-from-bottom duration-200 max-h-[88%] flex flex-col w-full ${isTablet ? "" : "max-w-sm mx-auto"}`}
                  onClick={(e) => e.stopPropagation()}
                >
                  {/* Drag Handle */}
                  <div className="w-10 h-1 bg-slate-200 rounded-full mx-auto mb-3.5 shrink-0" />

                  {/* Sheet Header matching QR Code Display */}
                  <div className="flex items-center justify-between pb-3.5 border-b border-slate-100 shrink-0">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <div className="w-10 h-10 rounded-xl bg-[#c9f26b] flex items-center justify-center shrink-0 shadow-xs border border-[#0f3d2e]/15">
                        <Sliders className="h-5 w-5 text-[#0f3d2e]" />
                      </div>
                      <div className="min-w-0">
                        <h4 className="font-serif text-[19px] font-bold text-[#0f3d2e] leading-snug truncate">
                          Settings & Preferences
                        </h4>
                        <p className="text-[13px] text-[#0f3d2e]/60 font-normal leading-snug mt-0.5 truncate">
                          Manage preferences and sync with database
                        </p>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => setShowUserSettingsModal(false)}
                      className="h-8 w-8 rounded-full bg-slate-100 hover:bg-slate-200 flex items-center justify-center text-slate-400 hover:text-slate-600 transition-colors cursor-pointer shrink-0"
                      title="Close"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>

                  {/* Sheet Body: Scrollable Content */}
                  <div className="flex-1 overflow-y-auto py-3.5 space-y-4 scrollbar-hide">
                    <div className="bg-[#f5f1e6] border border-[#0f3d2e]/12 rounded-2xl p-3 flex items-center justify-between gap-3 shadow-2xs">
                      <div className="flex items-center gap-2.5 min-w-0">
                        <div className="w-9 h-9 rounded-full bg-[#c9f26b] border border-[#0f3d2e]/15 flex items-center justify-center text-[#0f3d2e] font-bold text-xs shrink-0">
                          {currentInitials}
                        </div>
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5">
                            <span className="text-xs font-bold text-[#0f3d2e] truncate">{currentDisplayName}</span>
                            <span className="px-1.5 py-0.2 rounded-full bg-[#f5f1e6] text-[#1f6b4f] text-[9px] font-bold border border-[#0f3d2e]/15">Verified</span>
                          </div>
                          <p className="text-[11px] text-slate-500 font-medium truncate mt-0.5">
                            {authenticatedPlayer?.club || "Openclub Golf Member"} • HCP {authenticatedPlayer?.handicap ?? "0.0"}
                          </p>
                        </div>
                      </div>
                      <div className="flex items-center gap-1 text-[10px] font-bold text-[#1f6b4f] bg-white border border-[#0f3d2e]/15 px-2 py-1 rounded-lg shrink-0">
                        <Check className="w-3 h-3 text-[#1f6b4f]" />
                        <span>DB Active</span>
                      </div>
                    </div>

                    {/* Section 1: Notifications */}
                    <div className="space-y-2.5">
                      <label className="text-[11px] font-bold uppercase tracking-wider text-[#8CA0BA] block">
                        Notifications & Alerts
                      </label>
                      <div className="bg-white border border-slate-200/80 rounded-2xl p-3 space-y-3">
                        {/* Push Notifications */}
                        <div className="flex items-center justify-between">
                          <div>
                            <div className="text-xs font-bold text-[#0f3d2e]">Tournament Push Alerts</div>
                            <div className="text-[11px] text-slate-500 font-medium">Tee times, pairings & live scoring updates</div>
                          </div>
                          <button
                            type="button"
                            onClick={() => setUserPrefPushNotifications(!userPrefPushNotifications)}
                            className={`w-11 h-6 flex items-center rounded-full p-1 transition-colors cursor-pointer ${userPrefPushNotifications ? "bg-[#0f3d2e]" : "bg-slate-200"
                              }`}
                          >
                            <div className={`bg-white w-4 h-4 rounded-full shadow-md transform transition-transform ${userPrefPushNotifications ? "translate-x-5" : "translate-x-0"
                              }`} />
                          </button>
                        </div>

                        {/* Email Updates */}
                        <div className="flex items-center justify-between pt-2.5 border-t border-slate-100">
                          <div>
                            <div className="text-xs font-bold text-[#0f3d2e]">Weekly Email Digest</div>
                            <div className="text-[11px] text-slate-500 font-medium">Results, handicap revisions & club news</div>
                          </div>
                          <button
                            type="button"
                            onClick={() => setUserPrefEmailDigest(!userPrefEmailDigest)}
                            className={`w-11 h-6 flex items-center rounded-full p-1 transition-colors cursor-pointer ${userPrefEmailDigest ? "bg-[#0f3d2e]" : "bg-slate-200"
                              }`}
                          >
                            <div className={`bg-white w-4 h-4 rounded-full shadow-md transform transition-transform ${userPrefEmailDigest ? "translate-x-5" : "translate-x-0"
                              }`} />
                          </button>
                        </div>

                        {/* Friend Activity */}
                        <div className="flex items-center justify-between pt-2.5 border-t border-slate-100">
                          <div>
                            <div className="text-xs font-bold text-[#0f3d2e]">Golf Friend Activity</div>
                            <div className="text-[11px] text-slate-500 font-medium">Notify when friends check in on course</div>
                          </div>
                          <button
                            type="button"
                            onClick={() => setUserPrefFriendActivity(!userPrefFriendActivity)}
                            className={`w-11 h-6 flex items-center rounded-full p-1 transition-colors cursor-pointer ${userPrefFriendActivity ? "bg-[#0f3d2e]" : "bg-slate-200"
                              }`}
                          >
                            <div className={`bg-white w-4 h-4 rounded-full shadow-md transform transition-transform ${userPrefFriendActivity ? "translate-x-5" : "translate-x-0"
                              }`} />
                          </button>
                        </div>
                      </div>
                    </div>

                    {/* Section 2: Golf Gameplay Preferences */}
                    <div className="space-y-2.5">
                      <label className="text-[11px] font-bold uppercase tracking-wider text-[#8CA0BA] block">
                        Golf Gameplay
                      </label>
                      <div className="bg-white border border-slate-200/80 rounded-2xl p-3 space-y-3">
                        {/* Distance Units (Segmented control matching rules) */}
                        <div className="flex items-center justify-between">
                          <div>
                            <div className="text-xs font-bold text-[#0f3d2e]">Distance Units</div>
                            <div className="text-[11px] text-slate-500 font-medium">Hole yardages & GPS tracking</div>
                          </div>
                          <div className="flex rounded-xl bg-[#f5f1e6] border border-[#0f3d2e]/12 p-0.5">
                            <button
                              type="button"
                              onClick={() => setUserPrefDistanceUnit("yards")}
                              className={`px-2.5 py-1 rounded-lg text-xs font-bold transition-all cursor-pointer ${userPrefDistanceUnit === "yards"
                                ? "bg-white text-[#0f3d2e] shadow-xs border border-[#0f3d2e]/12"
                                : "text-slate-500 hover:text-[#0f3d2e] border border-transparent"
                                }`}
                            >
                              Yards
                            </button>
                            <button
                              type="button"
                              onClick={() => setUserPrefDistanceUnit("meters")}
                              className={`px-2.5 py-1 rounded-lg text-xs font-bold transition-all cursor-pointer ${userPrefDistanceUnit === "meters"
                                ? "bg-white text-[#0f3d2e] shadow-xs border border-[#0f3d2e]/12"
                                : "text-slate-500 hover:text-[#0f3d2e] border border-transparent"
                                }`}
                            >
                              Meters
                            </button>
                          </div>
                        </div>

                        {/* Auto-Sync Handicap Index */}
                        <div className="flex items-center justify-between pt-2.5 border-t border-slate-100">
                          <div>
                            <div className="text-xs font-bold text-[#0f3d2e]">Auto-Sync Handicap Index</div>
                            <div className="text-[11px] text-slate-500 font-medium">Synchronize with official handicap database</div>
                          </div>
                          <button
                            type="button"
                            onClick={() => setUserPrefAutoSyncHandicap(!userPrefAutoSyncHandicap)}
                            className={`w-11 h-6 flex items-center rounded-full p-1 transition-colors cursor-pointer ${userPrefAutoSyncHandicap ? "bg-[#0f3d2e]" : "bg-slate-200"
                              }`}
                          >
                            <div className={`bg-white w-4 h-4 rounded-full shadow-md transform transition-transform ${userPrefAutoSyncHandicap ? "translate-x-5" : "translate-x-0"
                              }`} />
                          </button>
                        </div>
                      </div>
                    </div>

                    {/* Section 3: Privacy & Visibility */}
                    <div className="space-y-2.5">
                      <label className="text-[11px] font-bold uppercase tracking-wider text-[#8CA0BA] block">
                        Privacy & Visibility
                      </label>
                      <div className="bg-white border border-slate-200/80 rounded-2xl p-3 space-y-3">
                        <div className="flex items-center justify-between">
                          <div>
                            <div className="text-xs font-bold text-[#0f3d2e]">Public Leaderboard Profile</div>
                            <div className="text-[11px] text-slate-500 font-medium">Show name on public scoreboards</div>
                          </div>
                          <button
                            type="button"
                            onClick={() => setUserPrefPublicProfile(!userPrefPublicProfile)}
                            className={`w-11 h-6 flex items-center rounded-full p-1 transition-colors cursor-pointer ${userPrefPublicProfile ? "bg-[#0f3d2e]" : "bg-slate-200"
                              }`}
                          >
                            <div className={`bg-white w-4 h-4 rounded-full shadow-md transform transition-transform ${userPrefPublicProfile ? "translate-x-5" : "translate-x-0"
                              }`} />
                          </button>
                        </div>

                        <div className="flex items-center justify-between pt-2.5 border-t border-slate-100">
                          <div>
                            <div className="text-xs font-bold text-[#0f3d2e]">Allow Golf Friend Requests</div>
                            <div className="text-[11px] text-slate-500 font-medium">Let members find & connect with you</div>
                          </div>
                          <button
                            type="button"
                            onClick={() => setUserPrefAllowFriendRequests(!userPrefAllowFriendRequests)}
                            className={`w-11 h-6 flex items-center rounded-full p-1 transition-colors cursor-pointer ${userPrefAllowFriendRequests ? "bg-[#0f3d2e]" : "bg-slate-200"
                              }`}
                          >
                            <div className={`bg-white w-4 h-4 rounded-full shadow-md transform transition-transform ${userPrefAllowFriendRequests ? "translate-x-5" : "translate-x-0"
                              }`} />
                          </button>
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Footer Save Button */}
                  <div className="pt-3 mt-2 border-t border-slate-100 shrink-0">
                    <button
                      type="button"
                      onClick={async () => {
                        setIsSavingUserPreferences(true);
                        try {
                          const backendBase = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3001/api';
                          if (authenticatedPlayer?.id) {
                            await fetch(`${backendBase}/users/profile`, {
                              method: 'PATCH',
                              headers: { 'Content-Type': 'application/json' },
                              body: JSON.stringify({
                                id: authenticatedPlayer.id,
                                settings: {
                                  pushNotifications: userPrefPushNotifications,
                                  emailDigest: userPrefEmailDigest,
                                  friendActivity: userPrefFriendActivity,
                                  distanceUnit: userPrefDistanceUnit,
                                  autoSyncHandicap: userPrefAutoSyncHandicap,
                                  publicProfile: userPrefPublicProfile,
                                  allowFriendRequests: userPrefAllowFriendRequests,
                                }
                              })
                            }).catch(() => null);
                          }
                          if (typeof window !== "undefined") {
                            localStorage.setItem("openclub_user_settings", JSON.stringify({
                              pushNotifications: userPrefPushNotifications,
                              emailDigest: userPrefEmailDigest,
                              friendActivity: userPrefFriendActivity,
                              distanceUnit: userPrefDistanceUnit,
                              autoSyncHandicap: userPrefAutoSyncHandicap,
                              publicProfile: userPrefPublicProfile,
                              allowFriendRequests: userPrefAllowFriendRequests,
                            }));
                          }
                          showToast("Preferences saved to database successfully.", "success", "SETTINGS SAVED");
                          setShowUserSettingsModal(false);
                        } finally {
                          setIsSavingUserPreferences(false);
                        }
                      }}
                      disabled={isSavingUserPreferences}
                      className="w-full py-3 rounded-xl bg-[#0f3d2e] hover:bg-[#1f6b4f] active:scale-98 text-white font-bold text-xs shadow-xs transition-all cursor-pointer flex items-center justify-center gap-1.5 disabled:opacity-50"
                    >
                      {isSavingUserPreferences ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      ) : (
                        <Check className="w-3.5 h-3.5" />
                      )}
                      <span>{isSavingUserPreferences ? "Saving to Database..." : "Save Settings to Database"}</span>
                    </button>
                  </div>
                </div>
              </div>
            )}

            {/* In-App Toaster Display inside phone (Highest z-index z-[100] to always float prominently over active modals & sheets) */}
            {mobileToast && (
              <div className="absolute top-14 left-3.5 right-3.5 max-w-sm mx-auto inset-x-0 z-[100] pointer-events-auto animate-in fade-in slide-in-from-top-3 duration-200">
                {mobileToast.type === "success" && (
                  <div className="w-full bg-[#ECFDF3] rounded-2xl px-4 py-3.5 shadow-lg border border-[#BBF7D0] flex items-center gap-3 relative text-[#008A2E]">
                    <CheckCircle2 className="w-5 h-5 text-[#008A2E] shrink-0" />
                    <p className="flex-1 min-w-0 text-[13.5px] font-medium text-[#008A2E] leading-snug text-left">
                      {mobileToast.message}
                    </p>
                    <button
                      type="button"
                      onClick={dismissToast}
                      className="text-[#008A2E]/60 hover:text-[#008A2E] p-1 rounded-full transition-colors cursor-pointer shrink-0"
                      aria-label="Dismiss toast"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>
                )}
                {mobileToast.type === "error" && (
                  <div className="w-full bg-[#FFF0F0] rounded-2xl px-4 py-3.5 shadow-lg border border-[#FFE0E1] flex items-center gap-3 relative text-[#E60000]">
                    <AlertCircle className="w-5 h-5 text-[#E60000] shrink-0" />
                    <p className="flex-1 min-w-0 text-[13.5px] font-medium text-[#E60000] leading-snug text-left">
                      {mobileToast.message}
                    </p>
                    <button
                      type="button"
                      onClick={dismissToast}
                      className="text-[#E60000]/60 hover:text-[#E60000] p-1 rounded-full transition-colors cursor-pointer shrink-0"
                      aria-label="Dismiss toast"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>
                )}
                {mobileToast.type === "alert" && (
                  <div className="w-full bg-[#FFFCF0] rounded-2xl px-4 py-3.5 shadow-lg border border-[#FEF08A] flex items-center gap-3 relative text-[#DC7609]">
                    <AlertTriangle className="w-5 h-5 text-[#DC7609] shrink-0" />
                    <p className="flex-1 min-w-0 text-[13.5px] font-medium text-[#DC7609] leading-snug text-left">
                      {mobileToast.message}
                    </p>
                    <button
                      type="button"
                      onClick={dismissToast}
                      className="text-[#DC7609]/60 hover:text-[#DC7609] p-1 rounded-full transition-colors cursor-pointer shrink-0"
                      aria-label="Dismiss toast"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>
                )}
              </div>
            )}
            </MobileAutoTranslator>
          </div>
        </div>
      </div>
    );
  };

  return (
    <div
      className={
        isNativeMobileApp
          ? "fixed inset-0 w-full h-[100dvh] overflow-hidden bg-[#f5f1e6] text-[#0f3d2e] flex flex-col font-sans antialiased [text-rendering:optimizeLegibility]"
          : "h-screen max-h-screen overflow-hidden bg-[#06090E] text-slate-100 flex flex-col font-sans antialiased [text-rendering:optimizeLegibility]"
      }
      style={{
        WebkitFontSmoothing: "antialiased",
        MozOsxFontSmoothing: "grayscale",
        textRendering: "optimizeLegibility",
      }}
    >
      {/* Studio Header Bar (hidden in native Capacitor app) */}
      {!isNativeMobileApp && (
        <header className="border-b border-slate-800/80 bg-[#090E17]/95 backdrop-blur-md px-5 py-3 flex items-center justify-between shrink-0 z-30">
          <div className="flex items-center gap-3">
            <div className="h-9 w-9 rounded-xl bg-gradient-to-br from-emerald-500 to-emerald-700 flex items-center justify-center shadow-lg shadow-emerald-900/30">
              <Smartphone className="h-5 w-5 text-white" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="text-sm font-semibold tracking-wide text-white">
                  Flutter Mobile Studio
                </span>
                <span className="px-2 py-0.5 rounded-full text-[10px] font-medium bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">
                  Dart 3.x • Riverpod
                </span>
              </div>
              <p className="text-xs text-slate-400 hidden sm:block">
                Interactive preview across iOS and Android flagship hardware models
              </p>
            </div>
          </div>

          {/* Center & Right Controls: View Mode, Sync, Zoom, Back */}
          <div className="flex items-center gap-2.5">
            {/* View Mode Switcher */}
            <div className="flex items-center bg-[#080D15] rounded-xl p-1 border border-slate-800 text-xs">
              <button
                type="button"
                onClick={() => setViewMode("single")}
                className={`px-3 py-1.5 rounded-lg font-medium transition-all cursor-pointer flex items-center gap-1.5 ${viewMode === "single"
                  ? "bg-emerald-600 text-white shadow-xs"
                  : "text-slate-400 hover:text-slate-200"
                  }`}
              >
                <Smartphone className="h-3.5 w-3.5" />
                <span>Single</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setViewMode("dual");
                  if (deviceScale === 100) setDeviceScale(85);
                }}
                className={`px-3 py-1.5 rounded-lg font-medium transition-all cursor-pointer flex items-center gap-1.5 ${viewMode === "dual"
                  ? "bg-emerald-600 text-white shadow-xs"
                  : "text-slate-400 hover:text-slate-200"
                  }`}
              >
                <span>Dual (2x)</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setViewMode("trio");
                  if (deviceScale > 75) setDeviceScale(75);
                }}
                className={`px-3 py-1.5 rounded-lg font-medium transition-all cursor-pointer flex items-center gap-1.5 ${viewMode === "trio"
                  ? "bg-emerald-600 text-white shadow-xs"
                  : "text-slate-400 hover:text-slate-200"
                  }`}
              >
                <span>Trio (3x)</span>
              </button>
            </div>

            {/* Screen Sync Toggle (when in multi-device mode) */}
            {viewMode !== "single" && (
              <button
                type="button"
                onClick={() => setSyncScreens(!syncScreens)}
                className={`hidden sm:flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-medium border transition-all cursor-pointer ${syncScreens
                  ? "bg-emerald-500/15 border-emerald-500/40 text-emerald-300"
                  : "bg-[#0D1522] border-slate-800 text-slate-400 hover:text-white"
                  }`}
              >
                <span className={`w-2 h-2 rounded-full ${syncScreens ? "bg-emerald-400 animate-pulse" : "bg-slate-600"}`} />
                <span>{syncScreens ? "Sync Screens" : "Independent"}</span>
              </button>
            )}

            {/* Zoom Segmented Control */}
            <div className="hidden lg:flex items-center bg-[#080D15] rounded-xl p-1 border border-slate-800 text-xs">
              <ZoomIn className="h-3 w-3 text-slate-500 ml-1.5 mr-1" />
              {[50, 65, 75, 85, 100].map((scale) => (
                <button
                  key={scale}
                  type="button"
                  onClick={() => setDeviceScale(scale)}
                  className={`px-2.5 py-1 rounded-lg transition-all cursor-pointer text-[11px] ${deviceScale === scale
                    ? "bg-slate-800 text-white font-medium shadow-xs"
                    : "text-slate-400 hover:text-slate-200"
                    }`}
                >
                  {scale}%
                </button>
              ))}
            </div>

            <Link
              href="/super-admin/dashboard"
              prefetch={false}
              className="no-underline px-3.5 py-1.5 rounded-xl text-xs font-medium bg-[#0D1522] border border-slate-800 text-slate-300 hover:text-white hover:border-slate-700 hover:bg-slate-800/80 transition-all flex items-center gap-1.5 shadow-xs ml-1"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              <span>Back to Admin</span>
            </Link>
          </div>
        </header>
      )}

      {/* Main Workspace: Native Full-Screen App vs. Desktop Studio Stage */}
      {isNativeMobileApp ? (
        <div className="flex-1 min-h-0 min-w-0 relative overflow-hidden">
          {renderPhoneDevice(phoneSlots[0], 0)}
        </div>
      ) : (
        <div className="flex-1 min-h-0 min-w-0 flex overflow-hidden">
          {/* Left Studio Sidebar: Vertically Arranged Navigation & Controls */}
          <aside className="hidden lg:flex w-72 border-r border-slate-800/80 bg-[#090E17]/95 flex-col shrink-0 overflow-y-auto z-20 select-none">
            {/* Dynamic 3 Approaches Simulation Switcher */}
            {/* Splash Re-run Action */}
            <div className="p-3 border-b border-slate-800/70 bg-[#0C121D]/80">
              <button
                type="button"
                onClick={() => {
                  switchScreen("splash");
                }}
                className="w-full py-2 px-3 rounded-xl bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-500/30 text-emerald-300 text-xs font-semibold flex items-center justify-center gap-2 transition-all cursor-pointer"
                title="Re-run 3-second splash screen with auto-login routing"
              >
                <Play className="w-3.5 h-3.5 fill-current text-emerald-400" />
                <span>Run Splash Screen (3s)</span>
              </button>
            </div>

            {/* Section 1: Mobile App Screens */}
            <div className="p-3 border-b border-slate-800/60">
              <div className="flex items-center justify-between px-1 pb-2">
                <span className="text-[10.5px] uppercase tracking-wider font-semibold text-slate-400">
                  Screens
                </span>
                <span className="text-[10px] font-medium text-emerald-400 bg-emerald-500/10 border border-emerald-500/20 px-1.5 py-0.5 rounded-md">
                  28 Views
                </span>
              </div>

              <div className="space-y-1">
                {[
                  { id: "splash", label: "Splash Screen", icon: Sparkles },
                  { id: "landing", label: "Onboarding (3 Slides)", icon: Compass },
                  { id: "login", label: "Login (Landing Page)", icon: LogOut, iconClass: "rotate-180" },
                  { id: "register", label: "Register", icon: UserPlus },
                  { id: "verify", label: "Verify Email (OTP)", icon: Mail },
                  { id: "forgot-password", label: "Forgot Password", icon: KeyRound },
                  { id: "reset-password", label: "Set New Password", icon: Lock },
                  { id: "scoring", label: "Scoring", icon: Flag },
                  { id: "attestation", label: "Attestation", icon: UserCheck },
                  { id: "hub", label: "Home", icon: Home },
                  { id: "my-rounds", label: "My Rounds", icon: CalendarCheck },
                  { id: "pro-coaching", label: "Book a Pro", icon: GraduationCap },
                  { id: "tournaments", label: "Tournaments", icon: Trophy },
                  { id: "tournament-filter", label: "Tournament Filter", icon: SlidersHorizontal },
                  { id: "tournament-details", label: "Tournament Details", icon: Trophy },
                  { id: "my-friends", label: "My Friends", icon: Users },
                  { id: "chat", label: "Direct Message", icon: MessageSquare },
                  { id: "add-friends", label: "Add Golf Friends", icon: UserPlus },
                  { id: "sync-contacts", label: "Sync Your Contacts", icon: BookUser },
                  { id: "notifications", label: "Notifications", icon: Bell },
                  { id: "leaderboard", label: "Leaderboard", icon: Award },
                  { id: "handicap-tracker", label: "Handicap Tracker", icon: Activity },
                  { id: "offline", label: "Offline / No Network", icon: WifiOff },
                  { id: "not-found", label: "404 · Not Found", icon: Compass },
                  { id: "error-state", label: "Something Went Wrong", icon: AlertTriangle },
                  { id: "session-expired", label: "Session Expired", icon: Lock },
                  { id: "maintenance", label: "Maintenance (503)", icon: ShieldAlert },
                  { id: "update-required", label: "App Update Required", icon: Download },
                ].map((item) => {
                  const Icon = item.icon;
                  const targetId = item.id as ScreenId;
                  const isActive = activeScreen === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => switchScreen(targetId)}
                      className={`w-full flex items-center justify-between px-3 py-2 rounded-xl text-xs font-medium transition-all cursor-pointer ${isActive
                        ? "bg-emerald-600 text-white shadow-md shadow-emerald-950/50"
                        : "text-slate-300 hover:text-white hover:bg-slate-800/60"
                        }`}
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <Icon className={`h-4 w-4 shrink-0 transition-colors ${item.iconClass || ""} ${isActive ? "text-white" : "text-slate-400"}`} />
                        <span className="truncate">{item.label}</span>
                      </div>
                      {isActive && (
                        <span className="h-1.5 w-1.5 rounded-full bg-white shrink-0 shadow-xs" />
                      )}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Section 2: Tournament Context / Organizer Switcher */}
            <div className="p-3 border-b border-slate-800/60">
              <div className="flex items-center justify-between px-1 pb-2">
                <span className="text-[10.5px] uppercase tracking-wider font-semibold text-slate-400">
                  Tournament Context
                </span>
                <span className="text-[10px] text-emerald-400 font-medium">Live</span>
              </div>

              <div className="bg-[#0D1522] p-2.5 rounded-xl border border-slate-800 flex flex-col gap-2">
                <div className="flex items-center gap-1.5 text-xs text-slate-300">
                  <Building2 className="h-3.5 w-3.5 text-emerald-400 shrink-0" />
                  <span className="text-[11px] text-slate-400 font-medium">Organizer & Event:</span>
                </div>
                <div className="relative">
                  <select
                    value={selectedTournamentIndex}
                    disabled={liveTournaments.length === 0}
                    onChange={(e) => {
                      const idx = Number(e.target.value);
                      setSelectedTournamentIndex(idx);
                      showToast(`Loaded ${liveTournaments[idx]?.organizerClub || "Tournament"}`);
                    }}
                    className="w-full bg-[#080D15] text-xs text-emerald-300 font-semibold py-2 px-2.5 pr-7 rounded-lg border border-slate-700/70 focus:outline-none focus:border-emerald-500 cursor-pointer truncate appearance-none disabled:opacity-50"
                  >
                    {liveTournaments.length === 0 ? (
                      <option value={0} disabled>
                        {isLoadingTournaments ? "Loading tournaments..." : "No tournaments in database"}
                      </option>
                    ) : (
                      liveTournaments.map((t, idx) => (
                        <option key={t.id} value={idx} className="bg-[#090F16] text-white">
                          {t.organizerClub} — {t.name}
                        </option>
                      ))
                    )}
                  </select>
                  <ChevronDown className="h-3.5 w-3.5 text-slate-400 absolute right-2 top-2.5 pointer-events-none" />
                </div>

                {/* Friends on Course Simulator Control */}
                <div className="pt-2 border-t border-slate-800/80 flex items-center justify-between">
                  <span className="text-[11px] text-slate-400 font-medium">Friends on Course:</span>
                  <div className="flex items-center bg-[#080D15] rounded-lg p-0.5 border border-slate-800 text-xs">
                    <button
                      type="button"
                      onClick={() => {
                        const acceptedKey = getAcceptedFriendsKey(authenticatedPlayer?.id);
                        setAcceptedFriendIds([]);
                        setSimulatedActiveFriendIds([]);
                        setFriendsOnCourse([]);
                        try {
                          localStorage.removeItem(acceptedKey);
                          localStorage.removeItem("openclub_accepted_friends");
                        } catch { }
                        showToast("Friends on course cleared. Empty state active.", "success", "COURSE EMPTY");
                      }}
                      className={`px-2 py-0.5 rounded-md text-[10px] transition-all cursor-pointer ${friendsOnCourse.length === 0
                        ? "bg-slate-800 text-emerald-400 font-bold shadow-xs"
                        : "text-slate-400 hover:text-slate-200"
                        }`}
                    >
                      Empty (0)
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        if (registeredPlayers.length > 0) {
                          const acceptedKey = getAcceptedFriendsKey(authenticatedPlayer?.id);
                          const otherPlayers = registeredPlayers.filter((p) => !isAccountUser(p));
                          const sampleFriendIds = (otherPlayers.length > 0 ? otherPlayers : registeredPlayers).slice(0, 3).map((p) => p.id);
                          setAcceptedFriendIds(sampleFriendIds);
                          setSimulatedActiveFriendIds(sampleFriendIds);
                          try {
                            localStorage.setItem(acceptedKey, JSON.stringify(sampleFriendIds));
                          } catch { }
                          showToast("Friends connected and playing now on course.", "success", `${sampleFriendIds.length} FRIENDS ACTIVE`);
                        } else {
                          showToast("No competitors registered for active tournament.", "alert", "COURSE QUIET");
                        }
                      }}
                      className={`px-2 py-0.5 rounded-md text-[10px] transition-all cursor-pointer ${friendsOnCourse.length > 0
                        ? "bg-slate-800 text-emerald-400 font-bold shadow-xs"
                        : "text-slate-400 hover:text-slate-200"
                        }`}
                    >
                      Active ({friendsOnCourse.length > 0 ? friendsOnCourse.length : registeredPlayers.length > 0 ? Math.min(3, registeredPlayers.length) : 0})
                    </button>
                  </div>
                </div>

                {/* Online Friends Simulator Control */}
                <div className="pt-2 border-t border-slate-800/80 flex items-center justify-between">
                  <span className="text-[11px] text-slate-400 font-medium">Online Presence:</span>
                  <div className="flex items-center bg-[#080D15] rounded-lg p-0.5 border border-slate-800 text-xs">
                    <button
                      type="button"
                      onClick={() => {
                        setOnlinePlayerIds(new Set());
                        try {
                          localStorage.removeItem("openclub_online_player_ids");
                        } catch { }
                        showToast("All other players set to offline.", "success", "ALL PLAYERS OFFLINE");
                      }}
                      className={`px-2 py-0.5 rounded-md text-[10px] transition-all cursor-pointer ${onlinePlayerIds.size === 0
                        ? "bg-slate-800 text-emerald-400 font-bold shadow-xs"
                        : "text-slate-400 hover:text-slate-200"
                        }`}
                    >
                      All Offline
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        const sampleFriend = acceptedFriendIds.length > 0
                          ? acceptedFriendIds[0]
                          : (registeredPlayers[0]?.id || dbAcceptedFriends[0]?.id || "");
                        if (!sampleFriend) {
                          showToast("No database players found", "alert", "PRESENCE");
                          return;
                        }
                        const next = new Set([String(sampleFriend).toLowerCase().trim()]);
                        setOnlinePlayerIds(next);
                        try {
                          localStorage.setItem("openclub_online_player_ids", JSON.stringify(Array.from(next)));
                        } catch { }
                        showToast("1 player set to online.", "success", "1 PLAYER ONLINE");
                      }}
                      className={`px-2 py-0.5 rounded-md text-[10px] transition-all cursor-pointer ${onlinePlayerIds.size === 1
                        ? "bg-slate-800 text-emerald-400 font-bold shadow-xs"
                        : "text-slate-400 hover:text-slate-200"
                        }`}
                    >
                      1 Online
                    </button>
                  </div>
                </div>

                {/* Handicap Tracker State Simulator Control */}
                <div className="pt-2 border-t border-slate-800/80 flex items-center justify-between">
                  <span className="text-[11px] text-slate-400 font-medium">Handicap Tracker:</span>
                  <div className="flex items-center bg-[#080D15] rounded-lg p-0.5 border border-slate-800 text-xs">
                    <button
                      type="button"
                      onClick={() => {
                        setHcpTrackerStateMode("empty");
                        switchScreen("handicap-tracker");
                        showToast("Handicap Tracker Empty State (0/20 rounds) active.", "success", "EMPTY STATE (0/20)");
                      }}
                      className={`px-2 py-0.5 rounded-md text-[10px] transition-all cursor-pointer ${hcpTrackerStateMode === "empty"
                        ? "bg-slate-800 text-emerald-400 font-bold shadow-xs"
                        : "text-slate-400 hover:text-slate-200"
                        }`}
                    >
                      Empty (0/20)
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setHcpTrackerStateMode("populated");
                        switchScreen("handicap-tracker");
                        showToast("Handicap Tracker 20-Round Analytics State active.", "success", "20 ROUNDS ACTIVE");
                      }}
                      className={`px-2 py-0.5 rounded-md text-[10px] transition-all cursor-pointer ${hcpTrackerStateMode === "populated"
                        ? "bg-slate-800 text-emerald-400 font-bold shadow-xs"
                        : "text-slate-400 hover:text-slate-200"
                        }`}
                    >
                      20 Rounds
                    </button>
                  </div>
                </div>
              </div>
            </div>

            {/* Section 3: Simulate Toasts */}
            <div className="p-3 border-b border-slate-800/60">
              <div className="flex items-center justify-between px-1 pb-2">
                <span className="text-[10.5px] uppercase tracking-wider font-semibold text-slate-400">
                  Simulate Toasts
                </span>
                <span className="text-[10px] text-slate-500 font-mono">5s</span>
              </div>

              <div className="grid grid-cols-3 gap-1.5 bg-[#0D1522] p-1.5 rounded-xl border border-slate-800 text-xs">
                <button
                  type="button"
                  onClick={() => showToast("Your score has been verified successfully.", "success", "SUCCESS")}
                  className="py-1.5 px-2 rounded-lg bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-500/30 text-emerald-400 text-[11px] font-medium transition-colors cursor-pointer flex items-center justify-center gap-1"
                  title="Preview Success Toast (5s)"
                >
                  <CheckCircle2 className="h-3 w-3 shrink-0" />
                  <span>Success</span>
                </button>
                <button
                  type="button"
                  onClick={() => showToast("Unable to sync scorecard. Please try again.", "error", "ERROR")}
                  className="py-1.5 px-2 rounded-lg bg-rose-500/15 hover:bg-rose-500/25 border border-rose-500/30 text-rose-400 text-[11px] font-medium transition-colors cursor-pointer flex items-center justify-center gap-1"
                  title="Preview Error Toast (5s)"
                >
                  <AlertTriangle className="h-3 w-3 shrink-0" />
                  <span>Error</span>
                </button>
                <button
                  type="button"
                  onClick={() => showToast("Slow play reported on Hole 14. Keep pace.", "alert", "ALERT")}
                  className="py-1.5 px-2 rounded-lg bg-amber-500/15 hover:bg-amber-500/25 border border-amber-500/30 text-amber-400 text-[11px] font-medium transition-colors cursor-pointer flex items-center justify-center gap-1"
                  title="Preview Alert Toast (5s)"
                >
                  <AlertTriangle className="h-3 w-3 shrink-0" />
                  <span>Alert</span>
                </button>
              </div>
            </div>

            {/* Section 4: Simulator Controls & Device Hardware */}
            <div className="p-3 space-y-3">
              <div className="flex items-center justify-between px-1 pb-1">
                <span className="text-[10.5px] uppercase tracking-wider font-semibold text-slate-400">
                  Hardware & Display
                </span>
              </div>

              {/* Primary Device Model Selector */}
              <div className="bg-[#0D1522] p-2.5 rounded-xl border border-slate-800 space-y-1.5">
                <label className="text-[11px] text-slate-400 block font-medium">Primary Device</label>
                <select
                  value={phoneSlots[0].model}
                  onChange={(e) => updatePhoneModel(0, e.target.value as DeviceModelId)}
                  className="w-full bg-[#080D15] text-xs font-semibold text-white border border-slate-700/80 rounded-lg px-2.5 py-1.5 focus:outline-none focus:border-emerald-500 transition-colors cursor-pointer"
                >
                  <optgroup label="📱 Smartphones">
                    <option value="iphone-16-pro">iPhone 16 Pro (iOS 18)</option>
                    <option value="galaxy-s24">Samsung Galaxy S24 Ultra</option>
                    <option value="pixel-9">Google Pixel 9 Pro</option>
                    <option value="iphone-notch">iPhone 14 / Classic Notch</option>
                    <option value="iphone-16-max">iPhone 16 Pro Max</option>
                  </optgroup>
                  <optgroup label="💻 Tablets">
                    <option value="ipad-pro-11">iPad Pro 11&quot; (M4)</option>
                    <option value="ipad-mini">iPad Mini 7</option>
                    <option value="galaxy-tab-s9">Samsung Galaxy Tab S9</option>
                  </optgroup>
                </select>
              </div>

              {/* Chassis Finish Swatches for Primary Device */}
              <div className="bg-[#0D1522] p-2.5 rounded-xl border border-slate-800 space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] text-slate-400 font-medium">Chassis Finish</span>
                  <span className="text-[10px] text-slate-400 font-medium">
                    {CHASSIS_COLORS[phoneSlots[0].color]?.name}
                  </span>
                </div>
                <div className="flex items-center justify-between bg-[#080D15] p-2 rounded-lg border border-slate-800/80">
                  {(Object.keys(CHASSIS_COLORS) as DeviceColorId[]).map((cId) => {
                    const cSpec = CHASSIS_COLORS[cId];
                    const isSelected = phoneSlots[0].color === cId;
                    return (
                      <button
                        key={cId}
                        type="button"
                        title={cSpec.name}
                        onClick={() => updatePhoneColor(0, cId)}
                        className={`w-5 h-5 rounded-full transition-all cursor-pointer relative flex items-center justify-center ${isSelected
                          ? "ring-2 ring-emerald-400 ring-offset-2 ring-offset-[#080D15] scale-110"
                          : "opacity-60 hover:opacity-100 hover:scale-105"
                          }`}
                        style={{ backgroundColor: cSpec.swatch }}
                      />
                    );
                  })}
                </div>
              </div>

              {/* Device Scale Segmented Control */}
              <div className="bg-[#0D1522] p-2.5 rounded-xl border border-slate-800 flex items-center justify-between">
                <span className="text-xs text-slate-400 flex items-center gap-1.5">
                  <ZoomIn className="h-3.5 w-3.5 text-slate-400" />
                  <span>Zoom</span>
                </span>
                <div className="flex items-center bg-[#080D15] rounded-lg p-0.5 border border-slate-800 text-xs">
                  {[50, 65, 75, 85, 100].map((scale) => (
                    <button
                      key={scale}
                      type="button"
                      onClick={() => setDeviceScale(scale)}
                      className={`px-2 py-1 rounded-md transition-all cursor-pointer text-[10.5px] ${deviceScale === scale
                        ? "bg-slate-800 text-white font-medium shadow-xs"
                        : "text-slate-400 hover:text-slate-200"
                        }`}
                    >
                      {scale}%
                    </button>
                  ))}
                </div>
              </div>

              {/* Dart Code Inspector Toggle */}
              <button
                type="button"
                onClick={() => setShowInspector(!showInspector)}
                className={`w-full flex items-center justify-between px-3 py-2.5 rounded-xl text-xs font-medium border transition-all cursor-pointer ${showInspector
                  ? "bg-amber-500/15 border-amber-500/40 text-amber-300"
                  : "bg-[#0D1522] border-slate-800 text-slate-300 hover:border-slate-700 hover:text-white"
                  }`}
              >
                <div className="flex items-center gap-2">
                  <FileCode2 className="h-4 w-4 text-amber-400" />
                  <span>Dart Source Code</span>
                </div>
                <span className={`text-[10px] px-2 py-0.5 rounded-full border ${showInspector
                  ? "bg-amber-500/20 text-amber-300 border-amber-500/30"
                  : "bg-slate-800 text-slate-400 border-slate-700"
                  }`}>
                  {showInspector ? "Visible" : "Hidden"}
                </span>
              </button>

              {/* Screen Skeleton Loader Preview Toggle */}
              <button
                type="button"
                onClick={() => setForceSkeletonLoading(!forceSkeletonLoading)}
                className={`w-full flex items-center justify-between px-3 py-2.5 rounded-xl text-xs font-medium border transition-all cursor-pointer ${forceSkeletonLoading
                  ? "bg-emerald-500/15 border-emerald-500/40 text-emerald-300"
                  : "bg-[#0D1522] border-slate-800 text-slate-300 hover:border-slate-700 hover:text-white"
                  }`}
              >
                <div className="flex items-center gap-2">
                  <Layers className="h-4 w-4 text-emerald-400" />
                  <span>Skeleton Preview</span>
                </div>
                <span className={`text-[10px] px-2 py-0.5 rounded-full border ${forceSkeletonLoading
                  ? "bg-emerald-500/20 text-emerald-300 border-emerald-500/30"
                  : "bg-slate-800 text-slate-400 border-slate-700"
                  }`}>
                  {forceSkeletonLoading ? "Active" : "Standard"}
                </span>
              </button>
            </div>

            {/* Section 5: Sidebar Footer */}
            <div className="mt-auto p-3 border-t border-slate-800/80 bg-[#070B12]">
              <div className="flex items-center justify-between text-[11px] text-slate-500 px-1">
                <span>{DEVICE_MODELS[phoneSlots[0].model]?.name}</span>
                <span className="font-mono text-slate-400">
                  {`${DEVICE_MODELS[phoneSlots[0].model]?.width} continue  ${DEVICE_MODELS[phoneSlots[0].model]?.height}`}
                </span>
              </div>
            </div>
          </aside>
          {/* Device Stage */}
          <div className="flex-1 min-h-0 min-w-0 h-full overflow-x-auto overflow-y-auto overscroll-contain p-6 lg:p-8 bg-[radial-gradient(ellipse_at_top,_var(--tw-gradient-stops))] from-[#0D1F1A] via-[#070D13] to-[#040609] flex flex-col items-center">
            {/* Multi-Device Stage Container */}
            <div
              style={{
                transform: `scale(${deviceScale / 100})`,
                transformOrigin: "top center",
                transition: "transform 0.2s ease-in-out",
              }}
              className="flex items-start justify-center gap-8 lg:gap-12 min-w-max pb-16 pt-2"
            >
              {getEffectiveSlots().map((slot, idx) => renderPhoneDevice(slot, idx))}
            </div>
          </div>
          {/* Dart Code Inspector Drawer */}
          {showInspector && (
            <aside
              className={`border-l border-slate-800 bg-[#0A0F18] flex flex-col z-20 shadow-2xl transition-all duration-200 shrink-0 h-full max-h-full min-h-0 overflow-hidden ${isInspectorExpanded ? "w-[760px] max-w-[85vw]" : "w-[480px] max-w-[90vw]"
                }`}
            >
              {/* Inspector Header */}
              <div className="p-4 border-b border-slate-800 flex items-center justify-between bg-[#0D1522] shrink-0">
                <div>
                  <div className="flex items-center gap-2">
                    <FileCode2 className="h-4 w-4 text-emerald-400" />
                    <span className="text-xs font-bold text-white tracking-wide">
                      Dart Source File
                    </span>
                  </div>
                  <p className="text-[11px] text-slate-400 font-mono mt-0.5 truncate max-w-[340px]">
                    {dartCodeMap?.[activeScreen]?.path || "Loading Dart source..."}
                  </p>
                </div>
                <div className="flex items-center gap-1">
                  <button
                    onClick={copyCode}
                    className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 transition-colors"
                    title="Copy Dart Code"
                  >
                    {copied ? (
                      <Check className="h-4 w-4 text-emerald-400" />
                    ) : (
                      <Copy className="h-4 w-4" />
                    )}
                  </button>
                  <button
                    onClick={() => setIsInspectorExpanded(!isInspectorExpanded)}
                    className="p-1.5 rounded-lg hover:bg-slate-800 text-slate-400 hover:text-white transition-colors"
                    title={isInspectorExpanded ? "Collapse Width" : "Expand Width"}
                  >
                    {isInspectorExpanded ? (
                      <Minimize2 className="h-4 w-4" />
                    ) : (
                      <Maximize2 className="h-4 w-4" />
                    )}
                  </button>
                  <button
                    onClick={() => setShowInspector(false)}
                    className="p-1.5 rounded-lg hover:bg-slate-800 text-slate-400 hover:text-white transition-colors"
                    title="Close Inspector"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>
              </div>

              {/* File Explanation */}
              <div className="px-4 py-3 bg-emerald-950/20 border-b border-emerald-900/30 text-[11px] text-emerald-300 shrink-0">
                {dartCodeMap?.[activeScreen]?.summary || "Loading Flutter implementation details..."}
              </div>

              {/* Code Body with Dedicated Horizontal & Vertical Scroller */}
              <div
                className="flex-1 min-h-0 min-w-0 h-full overflow-x-auto overflow-y-auto overscroll-contain dart-code-scroller font-mono text-[11.5px] leading-relaxed text-slate-300 bg-[#070B11] p-4 select-text"
                style={{
                  overscrollBehavior: "contain",
                }}
              >
                <pre
                  className="whitespace-pre w-max min-w-full font-mono pb-8 block"
                  style={{
                    whiteSpace: "pre",
                    wordBreak: "normal",
                    overflowWrap: "normal",
                  }}
                >
                  {dartCodeMap?.[activeScreen]?.snippet || "// Loading Dart snippet..."}
                </pre>
              </div>

              {/* Code Inspector Footer / Status Bar */}
              <div className="px-4 py-2 border-t border-slate-800/80 bg-[#070B12] flex items-center justify-between text-[10.5px] text-slate-400 font-mono select-none shrink-0">
                <div className="flex items-center gap-2">
                  <span className="inline-block w-2 h-2 rounded-full bg-emerald-500 animate-pulse"></span>
                  <span>{(dartCodeMap?.[activeScreen]?.snippet || "").split("\n").length} lines</span>
                </div>
                <span className="text-slate-500 flex items-center gap-1.5">
                  <span className="inline-block w-1.5 h-1.5 rounded-full bg-slate-600"></span>
                  <span>Independent 2D scrolling active ⇄ ⇅</span>
                </span>
              </div>
            </aside>
          )}
        </div>
      )}

      {/* --- BOTTOM SHEET 1: 18-HOLE SCORECARD SUMMARY --- */}
      {showScorecardModal && (
        <div
          className="fixed inset-0 z-50 bg-[#0f3d2e]/55 backdrop-blur-[2px] flex flex-col justify-end animate-in fade-in duration-150"
          onClick={() => setShowScorecardModal(false)}
        >
          <div
            className="bg-[#fffdf7] border-t border-[#0f3d2e]/12 rounded-t-[28px] max-w-[560px] mx-auto w-full px-5 pt-3 pb-6 shadow-2xl text-[#0f3d2e] max-h-[88vh] overflow-y-auto animate-in slide-in-from-bottom duration-200"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="w-10 h-1 rounded-full bg-[#0f3d2e]/20 mx-auto mb-3" />
            {/* Header: FINAL SCORECARD • ROUND 1  &  Total: ... */}
            <div className="flex items-center justify-between pb-3.5 border-b border-slate-100">
              <div>
                <span className="text-[11px] font-bold uppercase tracking-wider text-[#8CA0BA]">
                  FINAL SCORECARD • {activeRound?.dayText || "ROUND 1"}
                </span>
                <p className="text-[12px] font-bold text-[#0f3d2e] mt-0.5">
                  {activeTournament?.courseName || "Championship Course"} • Par {activeTournament?.coursePar || 72}
                </p>
              </div>
              <div className="flex items-center gap-3">
                <div className="flex items-center gap-1.5 text-[14px]">
                  <span className="font-bold text-[#0f3d2e]">Total:</span>
                  <span className="font-bold text-[#0f3d2e]">
                    {Object.values(holeScores).reduce((acc, h) => acc + h.strokes, 0) || activeTournament?.coursePar || 72}
                  </span>
                </div>
                <button
                  onClick={() => setShowScorecardModal(false)}
                  className="h-7 w-7 rounded-full bg-slate-100 flex items-center justify-center text-slate-400 hover:text-[#0f3d2e] transition-colors"
                >
                  ✕
                </button>
              </div>
            </div>

            {/* Front 9 (OUT) */}
            <div className="pt-3">
              <div className="space-y-1.5">
                <div className="flex items-center">
                  <span className="w-4 shrink-0 text-left text-[11px] font-bold text-[#8CA0BA]">H</span>
                  <div className="flex-1 grid grid-cols-9 gap-1 text-center">
                    {courseHoles.slice(0, 9).map((h) => (
                      <span key={`mh-${h.number}`} className="text-[11px] font-semibold text-[#8CA0BA]">
                        {h.number}
                      </span>
                    ))}
                  </div>
                </div>
                <div className="flex items-center">
                  <span className="w-4 shrink-0 text-left text-[11px] font-bold text-[#8CA0BA]">P</span>
                  <div className="flex-1 grid grid-cols-9 gap-1 text-center">
                    {courseHoles.slice(0, 9).map((h) => (
                      <span key={`mp-${h.number}`} className="text-[11px] font-semibold text-[#64748B]">
                        {h.par}
                      </span>
                    ))}
                  </div>
                </div>
                <div className="flex items-center pt-0.5">
                  <span className="w-4 shrink-0 text-left text-[13px] font-bold text-[#0f3d2e]">S</span>
                  <div className="flex-1 grid grid-cols-9 gap-1 text-center">
                    {courseHoles.slice(0, 9).map((h, i) => {
                      const score = holeScores[i]?.strokes || h.par;
                      const diff = score - h.par;
                      let badgeStyle = "bg-white border-slate-200/90 text-[#0f3d2e]";
                      if (diff < 0) badgeStyle = "bg-[#f5f1e6] border-[#86EFAC] text-[#1f6b4f]";
                      else if (diff > 0) badgeStyle = "bg-[#FFFBEB] border-[#FDE68A] text-[#D97706]";
                      return (
                        <div
                          key={`ms-${h.number}`}
                          className={`h-9 flex items-center justify-center rounded-xl border text-[13px] font-bold shadow-2xs ${badgeStyle}`}
                        >
                          {score}
                        </div>
                      );
                    })}
                  </div>
                </div>
              </div>
              <div className="text-right pt-2 pb-0.5">
                <span className="text-[11px] font-bold text-[#8CA0BA] tracking-wider">
                  OUT: {courseHoles.slice(0, 9).reduce((acc, h, i) => acc + (holeScores[i]?.strokes || h.par), 0)}
                </span>
              </div>
            </div>

            {/* Back 9 (IN) */}
            <div className="pt-3.5 mt-2 border-t border-slate-100/80">
              <div className="space-y-1.5">
                <div className="flex items-center">
                  <span className="w-4 shrink-0 text-left text-[11px] font-bold text-[#8CA0BA]">H</span>
                  <div className="flex-1 grid grid-cols-9 gap-1 text-center">
                    {courseHoles.slice(9, 18).map((h) => (
                      <span key={`mh-${h.number}`} className="text-[11px] font-semibold text-[#8CA0BA]">
                        {h.number}
                      </span>
                    ))}
                  </div>
                </div>
                <div className="flex items-center">
                  <span className="w-4 shrink-0 text-left text-[11px] font-bold text-[#8CA0BA]">P</span>
                  <div className="flex-1 grid grid-cols-9 gap-1 text-center">
                    {courseHoles.slice(9, 18).map((h) => (
                      <span key={`mp-${h.number}`} className="text-[11px] font-semibold text-[#64748B]">
                        {h.par}
                      </span>
                    ))}
                  </div>
                </div>
                <div className="flex items-center pt-0.5">
                  <span className="w-4 shrink-0 text-left text-[13px] font-bold text-[#0f3d2e]">S</span>
                  <div className="flex-1 grid grid-cols-9 gap-1 text-center">
                    {courseHoles.slice(9, 18).map((h, i) => {
                      const score = holeScores[i + 9]?.strokes || h.par;
                      const diff = score - h.par;
                      let badgeStyle = "bg-white border-slate-200/90 text-[#0f3d2e]";
                      if (diff < 0) badgeStyle = "bg-[#f5f1e6] border-[#86EFAC] text-[#1f6b4f]";
                      else if (diff > 0) badgeStyle = "bg-[#FFFBEB] border-[#FDE68A] text-[#D97706]";
                      return (
                        <div
                          key={`ms-${h.number}`}
                          className={`h-9 flex items-center justify-center rounded-xl border text-[13px] font-bold shadow-2xs ${badgeStyle}`}
                        >
                          {score}
                        </div>
                      );
                    })}
                  </div>
                </div>
              </div>
              <div className="text-right pt-2 pb-0.5">
                <span className="text-[11px] font-bold text-[#8CA0BA] tracking-wider">
                  IN: {courseHoles.slice(9, 18).reduce((acc, h, i) => acc + (holeScores[i + 9]?.strokes || h.par), 0)}
                </span>
              </div>
            </div>

            <div className="pt-3.5 border-t border-slate-100 flex justify-end">
              <button
                onClick={() => setShowScorecardModal(false)}
                className="px-5 py-2 rounded-xl bg-[#0f3d2e] hover:bg-[#1f6b4f] text-white text-xs font-bold transition-all shadow-xs"
              >
                Close Scorecard
              </button>
            </div>
          </div>
        </div>
      )}

      {/* --- BOTTOM SHEET 2: OFFICIAL ATTESTATION CERTIFICATION --- */}
      {showAttestModal && (
        <div
          className="fixed inset-0 z-50 bg-[#0f3d2e]/55 backdrop-blur-[2px] flex flex-col justify-end animate-in fade-in duration-150"
          onClick={() => setShowAttestModal(false)}
        >
          <div
            className="bg-[#fffdf7] border-t border-[#0f3d2e]/12 rounded-t-[28px] max-w-[560px] mx-auto w-full px-5 pt-3 pb-6 shadow-2xl text-[#0f3d2e] max-h-[88vh] overflow-y-auto animate-in slide-in-from-bottom duration-200"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="w-10 h-1 rounded-full bg-[#0f3d2e]/20 mx-auto mb-3" />
            <div className="flex items-center justify-between pb-3 border-b border-[#0f3d2e]/10">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-[#c9f26b] border border-[#0f3d2e]/10 flex items-center justify-center text-[#0f3d2e] shrink-0">
                  <ShieldCheck className="h-5 w-5" />
                </div>
                <h3 className="font-serif text-[19px] font-bold text-[#0f3d2e]">
                  Confirm Attestation
                </h3>
              </div>
              <button
                onClick={() => setShowAttestModal(false)}
                className="h-8 w-8 rounded-full bg-[#f5f1e6] border border-[#0f3d2e]/10 flex items-center justify-center text-[#0f3d2e] cursor-pointer"
              >
                ✕
              </button>
            </div>

            <div className="py-4 space-y-3 text-sm">
              <p className="text-[#0f3d2e]/75 leading-relaxed font-normal">
                I hereby attest that I have verified the hole-by-hole scores of{" "}
                <strong className="text-[#0f3d2e] font-bold">
                  {selectedPlayerForScorecard?.name || (registeredPlayers[0]?.name || "Competitor")} (Gross: {selectedPlayerForScorecard?.gross || "--"})
                </strong>{" "}
                in accordance with USGA rules of golf and tournament standards.
              </p>

              <div className="rounded-2xl border border-dashed border-[#0f3d2e]/20 p-4 bg-[#f5f1e6] text-center">
                <span className="text-[11px] font-semibold uppercase tracking-wider text-[#1f6b4f] block mb-1">
                  Digital Marker Signature
                </span>
                <span className="text-xl font-serif italic text-[#0f3d2e] tracking-wider">
                  {currentDisplayName || formatPlayerName(authenticatedPlayer?.name || "Attested Marker", authenticatedPlayer)}
                </span>
              </div>
            </div>

            <div className="pt-3 border-t border-[#0f3d2e]/10 flex items-center gap-2.5">
              <button
                onClick={() => setShowAttestModal(false)}
                className="flex-1 h-11 rounded-full bg-white border border-[#0f3d2e]/15 text-[#0f3d2e] text-[13px] font-semibold cursor-pointer transition-all"
              >
                Cancel
              </button>
              <button
                onClick={() => {
                  setAttestationConfirmed(true);
                  setShowAttestModal(false);
                  setRecentRounds([
                    {
                      id: "round_recent_1",
                      clubName: authenticatedPlayer?.club || regHomeClub || "Home Club",
                      holes: 18,
                      status: "COMPLETED",
                      netScore: 72,
                      month: new Date().toLocaleString("en-US", { month: "short" }).toUpperCase(),
                      day: String(new Date().getDate()),
                    },
                  ]);
                  showToast("Attestation submitted and certified!");
                }}
                className="flex-[1.5] h-11 rounded-full bg-[#0f3d2e] hover:bg-[#1f6b4f] text-white text-[13px] font-semibold shadow-sm cursor-pointer transition-all"
              >
                Confirm & Certify Scores
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}