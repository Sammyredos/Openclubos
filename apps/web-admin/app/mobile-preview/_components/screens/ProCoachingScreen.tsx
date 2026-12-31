"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { formatConvertedMoney, usePreferredCurrency } from "../../_lib/currency";
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  Award,
  Calendar,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Clock,
  Copy,
  CreditCard,
  Download,
  FileText,
  Flag,
  Hash,
  Image as ImageIcon,
  Info,
  Landmark,
  Lock,
  MessageCircle,
  Minus,
  Pencil,
  Plus,
  RefreshCw,
  RotateCcw,
  Search,
  Share2,
  Star,
  Ticket,
  Trash2,
  Wallet,
  X,
} from "lucide-react";
import {
  buildReceiptPdfBlob,
  buildReceiptPngBlob,
  type ReceiptExportData,
} from "../receiptExport";
import { ConventionalCalendarModal } from "../ConventionalCalendarModal";
import {
  coachingApi,
  type CoachingBookingItem,
  type CoachingClubItem,
  type CoachingPackItem,
  type CoachingProSummary,
  type CoachingServiceItem,
  type CoachingSlot,
} from "@/lib/api/coaching";
import { SmartImage } from "@/components/ui/smart-image";
import { TranslatableText } from "../TranslatableText";
import { CalendarDaysIcon, PlusIcon as SolidPlusIcon } from "@heroicons/react/24/solid";
import { getCurrencySymbol, subscribeAdminEvents } from "@/lib/utils";
import { getTwoInitials, nativeShare } from "../../_lib/helpers";
import { findTournamentClashForDate } from "../ScheduleClashModal";

type CoachingStep =
  | "clubs"
  | "club-pros"
  | "pro-profile"
  | "select-time"
  | "confirm-pay"
  | "confirmed"
  | "my-lessons"
  | "my-coaching";

type BookingPaymentMethodOption = {
  id: string;
  name: string;
  subtitle: string;
  group: "gateway" | "other";
  badge?: string;
  logoSrc?: string;
  icon?: "bank" | "card";
};

function formatCommaAmount(raw: string | number | null | undefined): string {
  const digits = String(raw ?? "").replace(/\D/g, "");
  if (!digits) return "";
  return Number(digits).toLocaleString("en-US");
}

function parseCommaAmount(raw: string | number | null | undefined): number {
  const cleaned = String(raw ?? "").replace(/,/g, "").trim();
  if (!cleaned) return NaN;
  return Number(cleaned);
}

const BOOKING_PAYMENT_METHODS: BookingPaymentMethodOption[] = [
  {
    id: "paystack",
    name: "Paystack",
    subtitle: "Card, bank & USSD",
    group: "gateway",
    badge: "POPULAR",
    logoSrc: "/images/payments/paystack.png",
  },
  {
    id: "flutterwave",
    name: "Flutterwave",
    subtitle: "Card, bank & mobile money",
    group: "gateway",
    logoSrc: "/images/payments/flutterwave.png",
  },
  {
    id: "opay",
    name: "OPay",
    subtitle: "Pay from your OPay wallet",
    group: "gateway",
    logoSrc: "/images/payments/opay.png",
  },
  {
    id: "moniepoint",
    name: "Moniepoint",
    subtitle: "Pay with your Moniepoint account",
    group: "gateway",
    logoSrc: "/images/payments/moniepoint.png",
  },
  {
    id: "palmpay",
    name: "PalmPay",
    subtitle: "Pay from your PalmPay wallet",
    group: "gateway",
    logoSrc: "/images/payments/palmpay.png",
  },
  {
    id: "bank-transfer",
    name: "Bank Transfer",
    subtitle: "Transfer to a one-time account",
    group: "other",
    icon: "bank",
  },
  {
    id: "card",
    name: "Debit / Credit Card",
    subtitle: "Visa, Mastercard, Verve",
    group: "other",
    icon: "card",
  },
];

const BOOKING_USSD_BANKS = [
  { name: "GTBank", codePrefix: "*737*000*" },
  { name: "Access Bank", codePrefix: "*901*000*" },
  { name: "Zenith Bank", codePrefix: "*966*000*" },
  { name: "First Bank", codePrefix: "*894*000*" },
  { name: "UBA", codePrefix: "*919*000*" },
  { name: "Fidelity Bank", codePrefix: "*770*000*" },
];

const SPECIALTY_FILTERS = [
  "All",
  "Full Swing",
  "Short Game",
  "Putting",
  "Bunker Play",
  "Playing Lesson",
  "Course Management",
  "Swing Analysis",
  "Beginners",
  "Juniors",
  "Mental Game",
  "Golf Fitness",
  "Club Fitting",
];

function HorizontalScrollRow({
  children,
  className = "",
  scrollStep = 160,
  onScroll,
  fadeFrom = "from-[#f5f1e6] via-[#f5f1e6]/85",
  ariaLabel = "Scrollable options",
}: {
  children: React.ReactNode;
  className?: string;
  scrollStep?: number;
  onScroll?: (e: React.UIEvent<HTMLDivElement>) => void;
  fadeFrom?: string;
  ariaLabel?: string;
}) {
  const scrollRef = useRef<HTMLDivElement | null>(null);
  const [canScrollLeft, setCanScrollLeft] = useState(false);
  const [canScrollRight, setCanScrollRight] = useState(false);

  const updateScrollState = useCallback(() => {
    const el = scrollRef.current;
    if (!el) return;
    const maxScroll = el.scrollWidth - el.clientWidth;
    setCanScrollLeft(el.scrollLeft > 4);
    setCanScrollRight(maxScroll - el.scrollLeft > 4);
  }, []);

  useEffect(() => {
    const raf = requestAnimationFrame(updateScrollState);
    const el = scrollRef.current;
    if (!el) return () => cancelAnimationFrame(raf);
    let ro: ResizeObserver | null = null;
    if (typeof ResizeObserver !== "undefined") {
      ro = new ResizeObserver(updateScrollState);
      ro.observe(el);
    }
    window.addEventListener("resize", updateScrollState);
    return () => {
      cancelAnimationFrame(raf);
      ro?.disconnect();
      window.removeEventListener("resize", updateScrollState);
    };
  }, [updateScrollState]);

  const scrollByAmount = (delta: number) => {
    const el = scrollRef.current;
    if (!el) return;
    el.scrollBy({ left: delta, behavior: "smooth" });
  };

  return (
    <div className="relative -mx-4">
      <div
        ref={scrollRef}
        aria-label={ariaLabel}
        onScroll={(e) => {
          updateScrollState();
          onScroll?.(e);
        }}
        className={`flex overflow-x-auto scrollbar-hide px-4 ${className}`}
      >
        {children}
      </div>

      {canScrollLeft && (
        <div
          className={`pointer-events-none absolute inset-y-0 left-0 w-12 bg-gradient-to-r ${fadeFrom} to-transparent flex items-center justify-start pl-2`}
        >
          <button
            type="button"
            onClick={() => scrollByAmount(-scrollStep)}
            aria-label="Scroll left"
            className="pointer-events-auto w-7 h-7 rounded-full bg-[#fffdf7] border border-[#0f3d2e]/15 shadow-sm text-[#0f3d2e] hover:bg-[#c9f26b] active:scale-95 grid place-items-center cursor-pointer transition-colors"
          >
            <ChevronLeft className="w-3.5 h-3.5 stroke-[2.5] animate-scroll-breathe-left" />
          </button>
        </div>
      )}

      {canScrollRight && (
        <div
          className={`pointer-events-none absolute inset-y-0 right-0 w-12 bg-gradient-to-l ${fadeFrom} to-transparent flex items-center justify-end pr-2`}
        >
          <button
            type="button"
            onClick={() => scrollByAmount(scrollStep)}
            aria-label="Scroll right"
            className="pointer-events-auto w-7 h-7 rounded-full bg-[#fffdf7] border border-[#0f3d2e]/15 shadow-sm text-[#0f3d2e] hover:bg-[#c9f26b] active:scale-95 grid place-items-center cursor-pointer transition-colors"
          >
            <ChevronRight className="w-3.5 h-3.5 stroke-[2.5] animate-scroll-breathe-right" />
          </button>
        </div>
      )}
    </div>
  );
}

const SERVICE_CATEGORIES = [
  "Full Swing",
  "Short Game",
  "Putting",
  "Bunker Play",
  "Playing Lesson",
  "Course Management",
  "Swing Analysis",
  "Beginners",
  "Juniors",
  "Mental Game",
  "Golf Fitness",
  "Club Fitting",
];

function normalizeServiceCategory(raw?: string | null): string {
  const v = String(raw || "").trim();
  if (!v) return "Full Swing";
  const lower = v.toLowerCase();
  if (lower === "swing" || lower === "full swing" || lower === "full_swing") return "Full Swing";
  if (lower === "short game" || lower === "short_game") return "Short Game";
  if (lower === "putting") return "Putting";
  if (lower === "bunker" || lower === "bunker play" || lower === "bunker_play") return "Bunker Play";
  if (lower === "playing lesson" || lower === "playing_lesson") return "Playing Lesson";
  if (lower === "course management" || lower === "course_management") return "Course Management";
  if (lower === "swing analysis" || lower === "swing_analysis") return "Swing Analysis";
  if (lower === "beginner" || lower === "beginners" || lower === "get into golf") return "Beginners";
  if (lower === "juniors" || lower === "junior") return "Juniors";
  if (lower === "mental" || lower === "mental game" || lower === "mental_game") return "Mental Game";
  if (lower === "fitness" || lower === "golf fitness" || lower === "golf_fitness") return "Golf Fitness";
  if (lower === "club fitting" || lower === "club_fitting" || lower === "fitting") return "Club Fitting";
  return v;
}

const DAY_NAMES = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

// Module-level stale-while-revalidate caches for instant re-entry across Book a Pro
let cachedCoachingClubs: CoachingClubItem[] | null = null;
const cachedClubProsByKey = new Map<string, CoachingProSummary[]>();
const cachedProProfileById = new Map<string, any>();
const cachedUnavailableDatesByProId = new Map<string, string[]>();
let cachedProDashboard: any | null = null;
let cachedMyLessonsUserId: string | null = null;
let cachedMyLessons: CoachingBookingItem[] | null = null;
let cachedMyPacks: CoachingPackItem[] | null = null;
const MONTH_SHORT = [
  "JAN",
  "FEB",
  "MAR",
  "APR",
  "MAY",
  "JUN",
  "JUL",
  "AUG",
  "SEP",
  "OCT",
  "NOV",
  "DEC",
];

const MONTH_FULL = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
];

function formatMoney(amount: number, currency = "NGN") {
  return formatConvertedMoney(amount, currency).display;
}

function formatDurationHuman(raw: number | string): string {
  const mins = Math.round(Number(raw));
  if (!Number.isFinite(mins) || mins <= 0) return "";
  if (mins < 60) {
    const hrs = +(mins / 60).toFixed(2);
    return `${mins} min${mins === 1 ? "" : "s"} (${hrs} hr)`;
  }
  const h = Math.floor(mins / 60);
  const rem = mins % 60;
  if (rem === 0) return `${h} ${h === 1 ? "hour" : "hours"}`;
  return `${h} ${h === 1 ? "hr" : "hrs"} ${rem} min${rem === 1 ? "" : "s"}`;
}

function formatDayHoursWindow(startTime: string, endTime: string): string {
  const [sh, sm] = String(startTime || "08:00").split(":").map(Number);
  const [eh, em] = String(endTime || "17:00").split(":").map(Number);
  const diff = (eh * 60 + em) - (sh * 60 + sm);
  if (!Number.isFinite(diff) || diff <= 0) return "";
  const hrs = +(diff / 60).toFixed(1);
  return `${hrs} ${hrs === 1 ? "hr" : "hrs"}`;
}

function getNext30Dates() {
  const list: Array<{
    iso: string;
    weekday: string;
    dayNum: string;
    monthShort: string;
    monthYearLabel: string;
    label: string;
  }> = [];
  const base = new Date();
  for (let i = 1; i <= 30; i++) {
    const d = new Date(base.getTime() + i * 86400000);
    const yyyy = d.getFullYear();
    const mm = String(d.getMonth() + 1).padStart(2, "0");
    const dd = String(d.getDate()).padStart(2, "0");
    list.push({
      iso: `${yyyy}-${mm}-${dd}`,
      weekday: DAY_NAMES[d.getDay()].toUpperCase(),
      dayNum: dd,
      monthShort: MONTH_SHORT[d.getMonth()],
      monthYearLabel: `${MONTH_FULL[d.getMonth()]} ${yyyy}`,
      label: `${DAY_NAMES[d.getDay()]}, ${MONTH_SHORT[d.getMonth()]} ${dd}`,
    });
  }
  return list;
}

export function ProCoachingScreen({ ctx }: { ctx: any }) {
  usePreferredCurrency();
  const {
    targetScreen,
    switchScreen,
    goBack,
    authenticatedPlayer,
    showToast,
    getInMemoryMobileToken,
    renderBottomNav,
  } = ctx;

  const token = typeof getInMemoryMobileToken === "function" ? getInMemoryMobileToken() : null;
  const isVerifiedPro = Boolean(
    authenticatedPlayer?.isVerifiedPro &&
      (authenticatedPlayer?.isPro ||
        String(authenticatedPlayer?.classification || "").toUpperCase() === "PROFESSIONAL"),
  );

  const initialPendingCoachingView = ctx?.pendingCoachingView as
    | "my-lessons"
    | "my-coaching"
    | null
    | undefined;
  const [view, setView] = useState<CoachingStep>(() => {
    if (initialPendingCoachingView === "my-lessons") return "my-lessons";
    if (initialPendingCoachingView === "my-coaching" && isVerifiedPro) return "my-coaching";
    return "clubs";
  });
  const [myLessonsReturnView, setMyLessonsReturnView] = useState<CoachingStep | "external">(() =>
    initialPendingCoachingView === "my-lessons" ? "external" : "clubs",
  );
  const [clubSearch, setClubSearch] = useState("");
  const [clubs, setClubs] = useState<CoachingClubItem[]>(() => cachedCoachingClubs || []);
  const [loadingClubs, setLoadingClubs] = useState<boolean>(() => !cachedCoachingClubs);

  const [selectedClub, setSelectedClub] = useState<CoachingClubItem | null>(null);
  const [clubPros, setClubPros] = useState<CoachingProSummary[]>([]);
  const [proSearch, setProSearch] = useState("");
  const [specialtyFilter, setSpecialtyFilter] = useState("All");
  const [loadingPros, setLoadingPros] = useState(false);

  const [proProfile, setProProfile] = useState<any | null>(null);
  const [loadingProfile, setLoadingProfile] = useState(false);

  const [selectedService, setSelectedService] = useState<CoachingServiceItem | null>(null);
  const dateOptions = useMemo(() => getNext30Dates(), []);
  const [selectedDateIso, setSelectedDateIso] = useState(dateOptions[0]?.iso || "");
  const [visibleMonthLabel, setVisibleMonthLabel] = useState(
    dateOptions[0]?.monthYearLabel || "",
  );
  const [unavailableDates, setUnavailableDates] = useState<Set<string>>(() => new Set());
  const [slots, setSlots] = useState<CoachingSlot[]>([]);
  const [loadingSlots, setLoadingSlots] = useState(false);
  const [selectedSlot, setSelectedSlot] = useState<CoachingSlot | null>(null);
  const [proProfileTab, setProProfileTab] = useState<"services" | "reviews">("services");

  // Reschedule mode
  const [reschedulingBooking, setReschedulingBooking] = useState<CoachingBookingItem | null>(null);

  // Checkout & receipt (Matches Tournament Checkout 5-Step Flow)
  const [paying, setPaying] = useState(false);
  const [confirmedBooking, setConfirmedBooking] = useState<CoachingBookingItem | null>(null);
  const [bookingCheckoutStep, setBookingCheckoutStep] = useState<
    "review" | "method" | "details" | "confirming" | "failed"
  >("review");
  const [agreedBookingTerms, setAgreedBookingTerms] = useState(true);
  const [selectedBookingMethod, setSelectedBookingMethod] = useState<string>("paystack");
  const [bookingDetailTab, setBookingDetailTab] = useState<"transfer" | "ussd" | "card">("transfer");
  const [bookingTransferSeconds, setBookingTransferSeconds] = useState(29 * 60 + 41);
  const [bookingUssdBank, setBookingUssdBank] = useState(BOOKING_USSD_BANKS[0].name);
  const [bookingCardNumber, setBookingCardNumber] = useState("");
  const [bookingCardExpiry, setBookingCardExpiry] = useState("");
  const [bookingCardCvv, setBookingCardCvv] = useState("");
  const [bookingSaveCard, setBookingSaveCard] = useState(false);
  const [bookingFailureInfo, setBookingFailureInfo] = useState<{
    title: string;
    message: string;
  } | null>(null);
  const [showBookingReceiptSheet, setShowBookingReceiptSheet] = useState(false);
  const [bookingReceiptFormat, setBookingReceiptFormat] = useState<"pdf" | "image">("pdf");
  const [exportingBookingReceipt, setExportingBookingReceipt] = useState(false);

  // Countdown timer for virtual account transfer on Step 3
  useEffect(() => {
    if (
      view !== "confirm-pay" ||
      bookingCheckoutStep !== "details" ||
      bookingDetailTab !== "transfer"
    ) {
      return;
    }
    const timer = window.setInterval(() => {
      setBookingTransferSeconds((prev) => (prev > 0 ? prev - 1 : 0));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [view, bookingCheckoutStep, bookingDetailTab]);

  // My Lessons (Unified: Student Bookings + Pro Teaching Bookings)
  const hasWarmLessonsCache =
    Boolean(authenticatedPlayer?.id) &&
    cachedMyLessonsUserId === authenticatedPlayer?.id &&
    cachedMyLessons !== null;
  const [myBookings, setMyBookings] = useState<CoachingBookingItem[]>(() =>
    hasWarmLessonsCache ? cachedMyLessons || [] : [],
  );
  const [loadingMyBookings, setLoadingMyBookings] = useState<boolean>(
    () => initialPendingCoachingView === "my-lessons" && !hasWarmLessonsCache,
  );
  const [lessonsTab, setLessonsTab] = useState<"upcoming" | "completed">("upcoming");
  const [lessonsRoleFilter, setLessonsRoleFilter] = useState<"all" | "teaching" | "booked">("all");

  // My Coaching (Pro Studio — Services, Availability & Payouts)
  const [proDashboard, setProDashboard] = useState<any | null>(null);
  const [loadingProDash, setLoadingProDash] = useState(false);
  const [proTab, setProTab] = useState<"services" | "availability" | "payouts">("services");
  const [payoutSubTab, setPayoutSubTab] = useState<"requests" | "transactions">("requests");
  const [proPayoutLedger, setProPayoutLedger] = useState<any | null>(null);
  const [loadingPayouts, setLoadingPayouts] = useState(false);
  const [showPayoutModal, setShowPayoutModal] = useState(false);
  const [payoutCountry, setPayoutCountry] = useState<string>(() => {
    const raw = String(authenticatedPlayer?.country || "").trim().toUpperCase();
    if (!raw || raw === "NG" || raw.includes("NIGERIA")) return "NG";
    if (raw === "GH" || raw.includes("GHANA")) return "GH";
    if (raw === "ZA" || raw.includes("SOUTH AFRICA")) return "ZA";
    if (raw === "KE" || raw.includes("KENYA")) return "KE";
    if (raw === "GB" || raw === "UK" || raw.includes("UNITED KINGDOM") || raw.includes("BRITAIN")) return "GB";
    if (raw === "US" || raw === "USA" || raw.includes("UNITED STATES")) return "US";
    if (raw === "CA" || raw.includes("CANADA")) return "CA";
    if (raw === "AE" || raw === "UAE" || raw.includes("EMIRATES")) return "AE";
    if (raw === "EU" || raw.includes("FRANCE") || raw.includes("GERMANY") || raw.includes("SPAIN") || raw.includes("ITALY") || raw.includes("PORTUGAL") || raw.includes("IRELAND") || raw.includes("NETHERLANDS")) return "EU";
    return "NG";
  });
  const [payoutAmount, setPayoutAmount] = useState("");
  const [payoutBankCode, setPayoutBankCode] = useState("");
  const [payoutBankName, setPayoutBankName] = useState("");
  const [payoutRoutingCode, setPayoutRoutingCode] = useState("");
  const [payoutAccountNumber, setPayoutAccountNumber] = useState("");
  const [payoutAccountName, setPayoutAccountName] = useState("");
  const [payoutIdempotencyKey, setPayoutIdempotencyKey] = useState("");
  const [countryBanks, setCountryBanks] = useState<Array<{ name: string; code: string }>>([]);
  const [loadingBanks, setLoadingBanks] = useState(false);
  const [resolvingAccount, setResolvingAccount] = useState(false);
  const [accountVerified, setAccountVerified] = useState(false);
  const [accountResolveError, setAccountResolveError] = useState<string | null>(null);
  const [submittingPayout, setSubmittingPayout] = useState(false);
  const payoutSubmitLockRef = useRef(false);
  const [showServiceModal, setShowServiceModal] = useState(false);
  const [showEditBioModal, setShowEditBioModal] = useState(false);
  const [shareSheetData, setShareSheetData] = useState<{
    title: string;
    text: string;
    url: string;
  } | null>(null);
  const [showUpgradePlanModal, setShowUpgradePlanModal] = useState(false);
  const [couponCodeInput, setCouponCodeInput] = useState("");
  const [redeemingCoupon, setRedeemingCoupon] = useState(false);
  // Book-on-behalf-of-player state (Coach Studio)
  const [showBookForPlayerScreen, setShowBookForPlayerScreen] = useState(false);
  const [bfpPlayerMode, setBfpPlayerMode] = useState<"existing" | "new">("existing");
  const [bfpStudents, setBfpStudents] = useState<
    Array<{
      id: string;
      name: string;
      email: string;
      phone: string | null;
      clubName: string | null;
      bookingsCount: number;
      source: "PREVIOUS_STUDENT" | "CLUB_MEMBER";
    }>
  >([]);
  const [bfpLoadingStudents, setBfpLoadingStudents] = useState(false);
  const [bfpSearch, setBfpSearch] = useState("");
  const [bfpSelectedPlayerId, setBfpSelectedPlayerId] = useState<string>("");
  const [bfpNewFirstName, setBfpNewFirstName] = useState("");
  const [bfpNewLastName, setBfpNewLastName] = useState("");
  const [bfpNewEmail, setBfpNewEmail] = useState("");
  const [bfpNewPhone, setBfpNewPhone] = useState("");
  const [bfpNewGender, setBfpNewGender] = useState<"" | "MALE" | "FEMALE">("");
  const [bfpNewClub, setBfpNewClub] = useState("");
  const [bfpAllClubs, setBfpAllClubs] = useState<Array<{ id: string; name: string; location?: string }>>([]);
  const [bfpClubDropdownOpen, setBfpClubDropdownOpen] = useState(false);
  const [bfpClubSearch, setBfpClubSearch] = useState("");
  const [bfpServiceId, setBfpServiceId] = useState("");
  const [bfpDate, setBfpDate] = useState(() => {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
  });
  const [showBfpCalendar, setShowBfpCalendar] = useState(false);
  const [bfpSlots, setBfpSlots] = useState<CoachingSlot[]>([]);
  const [bfpLoadingSlots, setBfpLoadingSlots] = useState(false);
  const [bfpSelectedSlot, setBfpSelectedSlot] = useState<CoachingSlot | null>(null);
  const [bfpNotes, setBfpNotes] = useState("");
  const [bfpSubmitting, setBfpSubmitting] = useState(false);

  // Load live slots when Coach opens "Book for Player" and picks service/date
  useEffect(() => {
    if (!showBookForPlayerScreen || !bfpServiceId || !bfpDate) return;
    const myProId = proDashboard?.pro?.id || authenticatedPlayer?.id;
    if (!myProId) return;
    let active = true;
    setBfpLoadingSlots(true);
    setBfpSelectedSlot(null);
    coachingApi
      .getAvailableSlots(myProId, bfpServiceId, bfpDate)
      .then((res) => {
        if (!active) return;
        const list = Array.isArray(res?.slots) ? res.slots.filter((s) => s.available) : [];
        setBfpSlots(list);
        if (list.length > 0) setBfpSelectedSlot(list[0]);
      })
      .catch(() => {
        if (active) setBfpSlots([]);
      })
      .finally(() => {
        if (active) setBfpLoadingSlots(false);
      });
    return () => {
      active = false;
    };
  }, [showBookForPlayerScreen, bfpServiceId, bfpDate, proDashboard?.pro?.id, authenticatedPlayer?.id]);
  const [draftProBio, setDraftProBio] = useState("");
  const [draftProSpecialties, setDraftProSpecialties] = useState<string[]>([]);
  const [savingProBio, setSavingProBio] = useState(false);
  const [editingService, setEditingService] = useState<CoachingServiceItem | null>(null);
  const [svcTitle, setSvcTitle] = useState("");
  const [svcCategory, setSvcCategory] = useState("Full Swing");
  const [svcCategoryOpen, setSvcCategoryOpen] = useState(false);
  const [svcDesc, setSvcDesc] = useState("");
  const [svcDuration, setSvcDuration] = useState("60");
  const [svcBufferMinutes, setSvcBufferMinutes] = useState("0");
  const [svcMaxPlayers, setSvcMaxPlayers] = useState("1");
  const [svcSessionCount, setSvcSessionCount] = useState("1");
  const [svcPackValidityDays, setSvcPackValidityDays] = useState<number | null>(90);
  const [svcPrice, setSvcPrice] = useState("45,000");
  const [svcPaymentMode, setSvcPaymentMode] = useState<"ADVANCE" | "ONSITE">("ADVANCE");
  const [subscribingPlan, setSubscribingPlan] = useState<"MONTHLY" | "MID_YEARLY" | "YEARLY" | null>(null);
  const [selectedPlanChoice, setSelectedPlanChoice] = useState<"MONTHLY" | "MID_YEARLY" | "YEARLY">("YEARLY");
  const [planCheckout, setPlanCheckout] = useState<{
    planType: "MONTHLY" | "MID_YEARLY" | "YEARLY";
    amount: number;
    paymentReference: string;
    paystackAuthorizationUrl: string | null;
    mode: "PAYSTACK" | "SANDBOX";
    method: "card" | "transfer" | "ussd";
  } | null>(null);
  const [verifyingPlanPayment, setVerifyingPlanPayment] = useState(false);
  const [myPacks, setMyPacks] = useState<CoachingPackItem[]>([]);
  const [redeemingPack, setRedeemingPack] = useState<CoachingPackItem | null>(null);
  const [reviewModalBooking, setReviewModalBooking] = useState<CoachingBookingItem | null>(null);
  const [reviewRating, setReviewRating] = useState<number>(5);
  const [reviewComment, setReviewComment] = useState<string>("");
  const [submittingReview, setSubmittingReview] = useState(false);
  const [notesModalBooking, setNotesModalBooking] = useState<CoachingBookingItem | null>(null);
  const [coachNotesDraft, setCoachNotesDraft] = useState<string>("");
  const [savingCoachNotes, setSavingCoachNotes] = useState(false);
  const [disputeModalBooking, setDisputeModalBooking] = useState<CoachingBookingItem | null>(null);
  const [disputeReasonDraft, setDisputeReasonDraft] = useState<string>("");
  const [submittingDispute, setSubmittingDispute] = useState(false);
  const [savingService, setSavingService] = useState(false);
  const [availDraft, setAvailDraft] = useState<
    Array<{ dayOfWeek: number; startTime: string; endTime: string; isActive: boolean }>
  >([]);
  const [savingAvail, setSavingAvail] = useState(false);

  // Blocked Dates / Days Off (Pro Studio)
  const [availSubTab, setAvailSubTab] = useState<"weekly" | "days-off">("weekly");
  const [showBlockModal, setShowBlockModal] = useState(false);
  const [editingBlockId, setEditingBlockId] = useState<string | null>(null);
  const [blockMode, setBlockMode] = useState<"single" | "multiple">("single");
  const [blockPickingField, setBlockPickingField] = useState<"start" | "end">("start");
  const [blockCalMonth, setBlockCalMonth] = useState<Date>(() => {
    const now = new Date();
    return new Date(now.getFullYear(), now.getMonth(), 1);
  });
  const [blockStartDate, setBlockStartDate] = useState(() => getNext30Dates()[0]?.iso || "");
  const [blockEndDate, setBlockEndDate] = useState(() => getNext30Dates()[0]?.iso || "");
  const [blockFullDay, setBlockFullDay] = useState(true);
  const [blockStartTime, setBlockStartTime] = useState("09:00");
  const [blockEndTime, setBlockEndTime] = useState("17:00");
  const [blockReason, setBlockReason] = useState("");
  const [savingBlock, setSavingBlock] = useState(false);

  // Reusable Editorial Confirmation Bottom Sheet for all create/edit/delete/toggle actions
  const [confirmSheet, setConfirmSheet] = useState<{
    tone: "primary" | "danger";
    title: string;
    description: string;
    summary?: string;
    confirmLabel: string;
    onConfirm: () => Promise<void>;
  } | null>(null);
  const [confirmingSheet, setConfirmingSheet] = useState(false);

  const runConfirmedAction = async () => {
    if (!confirmSheet) return;
    setConfirmingSheet(true);
    try {
      await confirmSheet.onConfirm();
      setConfirmSheet(null);
    } finally {
      setConfirmingSheet(false);
    }
  };

  const loadClubs = useCallback(async (q?: string, silent = false) => {
    if (!silent) setLoadingClubs(true);
    try {
      const list = await coachingApi.listClubs(q);
      const next = Array.isArray(list) ? list : [];
      if (!q) {
        cachedCoachingClubs = next;
      }
      setClubs(next);
    } catch {
      if (!silent) setClubs([]);
    } finally {
      if (!silent) setLoadingClubs(false);
    }
  }, []);

  useEffect(() => {
    if (targetScreen !== "pro-coaching") return;
    const trimmed = clubSearch.trim();
    if (!trimmed) {
      // Immediate fetch on open (zero debounce delay); silent refresh if cached
      void loadClubs(undefined, Boolean(cachedCoachingClubs && cachedCoachingClubs.length > 0));
      return;
    }
    const t = setTimeout(() => {
      void loadClubs(trimmed, false);
    }, 180);
    return () => clearTimeout(t);
  }, [targetScreen, clubSearch, loadClubs]);

  // Keep Book a Pro club logos & locations synced immediately when Super Admin updates Golf Courses
  useEffect(() => {
    const unsubscribe = subscribeAdminEvents((ev) => {
      if (ev?.type === "courses:updated") {
        cachedCoachingClubs = null;
        cachedClubProsByKey.clear();
        if (targetScreen === "pro-coaching") {
          void loadClubs(clubSearch.trim() || undefined, true);
        }
      }
    });
    return () => unsubscribe();
  }, [targetScreen, clubSearch, loadClubs]);

  const openClubPros = (club: CoachingClubItem) => {
    const cacheKey = `${club.id}::All`;
    const cached = cachedClubProsByKey.get(cacheKey);
    setSelectedClub(club);
    setProSearch("");
    setSpecialtyFilter("All");
    if (cached) {
      setClubPros(cached);
      setLoadingPros(false);
    } else {
      setClubPros([]);
      setLoadingPros(true);
    }
    setView("club-pros");
  };

  useEffect(() => {
    if (view !== "club-pros" || !selectedClub) return;
    let cancelled = false;
    const cacheKey = `${selectedClub.id}::${specialtyFilter}`;
    const cached = cachedClubProsByKey.get(cacheKey);
    if (cached) {
      setClubPros(cached);
      setLoadingPros(false);
    } else {
      setLoadingPros(true);
    }
    coachingApi
      .listClubPros(selectedClub.id, specialtyFilter)
      .then((res) => {
        if (cancelled) return;
        const list = Array.isArray(res?.pros) ? res.pros : [];
        cachedClubProsByKey.set(cacheKey, list);
        setClubPros(list);
      })
      .catch(() => {
        if (!cancelled && !cached) setClubPros([]);
      })
      .finally(() => {
        if (!cancelled) setLoadingPros(false);
      });
    return () => {
      cancelled = true;
    };
  }, [view, selectedClub, specialtyFilter]);

  const openProProfile = async (proId: string) => {
    const cached = cachedProProfileById.get(proId);
    setView("pro-profile");
    if (cached) {
      setProProfile(cached);
      setLoadingProfile(false);
    } else {
      setLoadingProfile(true);
    }
    try {
      const data = await coachingApi.getProProfile(proId);
      cachedProProfileById.set(proId, data);
      setProProfile(data);
    } catch (e: any) {
      if (!cached) {
        showToast?.(e?.message || "Could not load Pro profile", "error", "ERROR");
        setView("club-pros");
      }
    } finally {
      setLoadingProfile(false);
    }
  };

  const openSelectTime = (service: CoachingServiceItem, rescheduleTarget?: CoachingBookingItem) => {
    const proId = rescheduleTarget?.proId || proProfile?.id || service.proId;
    // Prevent a Pro from entering the booking flow for their own service (rescheduling a student's booking is still allowed).
    if (!rescheduleTarget && authenticatedPlayer?.id && proId === authenticatedPlayer.id) {
      showToast?.(
        "You can't book your own session. Manage your services in Pro Studio.",
        "info",
        "YOUR PROFILE",
      );
      setProTab("services");
      openProStudio();
      return;
    }
    const cachedUnavailable = proId ? cachedUnavailableDatesByProId.get(proId) : undefined;
    setSelectedService(service);
    setReschedulingBooking(rescheduleTarget || null);
    setSelectedSlot(null);
    setSlots([]);
    setLoadingSlots(true);

    // Auto-detect an active, non-expired pack for this service when booking directly via Book a Pro
    if (!rescheduleTarget && !redeemingPack) {
      const matchExisting = myPacks.find(
        (p) =>
          p.serviceId === service.id &&
          p.proId === proId &&
          !p.isExpired &&
          p.totalSessions - p.usedSessions > 0,
      );
      if (matchExisting) {
        setRedeemingPack(matchExisting);
      } else if (token) {
        coachingApi
          .getMyPacks(token)
          .then((list) => {
            if (!Array.isArray(list)) return;
            cachedMyPacks = list;
            setMyPacks(list);
            const found = list.find(
              (p) =>
                p.serviceId === service.id &&
                p.proId === proId &&
                !p.isExpired &&
                p.totalSessions - p.usedSessions > 0,
            );
            if (found) setRedeemingPack(found);
          })
          .catch(() => null);
      }
    }

    if (cachedUnavailable) {
      const disabledSet = new Set(cachedUnavailable);
      setUnavailableDates(disabledSet);
      const firstOpen = dateOptions.find((d) => !disabledSet.has(d.iso)) || dateOptions[0];
      setSelectedDateIso(firstOpen?.iso || "");
      setVisibleMonthLabel(firstOpen?.monthYearLabel || "");
    } else {
      setUnavailableDates(new Set());
      // Hold off slot fetch until unavailableDates resolves so we only fetch slots ONCE
      setSelectedDateIso("");
      setVisibleMonthLabel(dateOptions[0]?.monthYearLabel || "");
    }
    setView("select-time");

    if (proId) {
      coachingApi
        .getUnavailableDates(proId, 30)
        .then((res) => {
          const list = Array.isArray(res?.unavailableDates) ? res.unavailableDates : [];
          cachedUnavailableDatesByProId.set(proId, list);
          const disabledSet = new Set(list);
          setUnavailableDates(disabledSet);
          if (!cachedUnavailable) {
            const firstOpen = dateOptions.find((d) => !disabledSet.has(d.iso)) || dateOptions[0];
            if (firstOpen) {
              setSelectedDateIso(firstOpen.iso);
              setVisibleMonthLabel(firstOpen.monthYearLabel);
            }
          }
        })
        .catch(() => {
          setUnavailableDates(new Set());
          if (!cachedUnavailable) {
            setSelectedDateIso(dateOptions[0]?.iso || "");
          }
        });
    } else {
      setSelectedDateIso(dateOptions[0]?.iso || "");
    }
  };

  useEffect(() => {
    if (view !== "select-time" || !selectedService || !selectedDateIso) return;
    let cancelled = false;
    const proId = reschedulingBooking?.proId || proProfile?.id || selectedService.proId;
    if (!proId) return;
    setLoadingSlots(true);
    coachingApi
      .getAvailableSlots(proId, selectedService.id, selectedDateIso)
      .then((res) => {
        if (!cancelled) setSlots(Array.isArray(res?.slots) ? res.slots : []);
      })
      .catch(() => {
        if (!cancelled) setSlots([]);
      })
      .finally(() => {
        if (!cancelled) setLoadingSlots(false);
      });
    return () => {
      cancelled = true;
    };
  }, [view, selectedService, selectedDateIso, proProfile?.id, reschedulingBooking?.proId]);

  const loadMyLessons = useCallback(async (silent = false) => {
    if (!authenticatedPlayer?.id) {
      setMyBookings([]);
      setLoadingMyBookings(false);
      return;
    }
    if (!silent) setLoadingMyBookings(true);
    try {
      const [list, packs] = await Promise.all([
        coachingApi.getMyBookings(token),
        coachingApi.getMyPacks(token).catch(() => []),
      ]);
      const nextList = Array.isArray(list) ? list : [];
      const nextPacks = Array.isArray(packs) ? packs : [];
      cachedMyLessonsUserId = authenticatedPlayer.id;
      cachedMyLessons = nextList;
      cachedMyPacks = nextPacks;
      setMyBookings(nextList);
      setMyPacks(nextPacks);
    } catch {
      if (!silent) setMyBookings([]);
    } finally {
      if (!silent) setLoadingMyBookings(false);
    }
  }, [authenticatedPlayer?.id, token]);

  const openMyLessons = (explicitReturn?: CoachingStep | "external") => {
    if (explicitReturn) {
      setMyLessonsReturnView(explicitReturn);
    } else if (
      view !== "my-lessons" &&
      view !== "select-time" &&
      view !== "confirm-pay"
    ) {
      setMyLessonsReturnView(view);
    }
    const hasWarmCache =
      Boolean(authenticatedPlayer?.id) &&
      cachedMyLessonsUserId === authenticatedPlayer?.id &&
      cachedMyLessons !== null;
    if (hasWarmCache) {
      setMyBookings(cachedMyLessons || []);
      setMyPacks(cachedMyPacks || []);
      setLoadingMyBookings(false);
      setView("my-lessons");
      void loadMyLessons(true);
    } else {
      setLoadingMyBookings(true);
      setView("my-lessons");
      void loadMyLessons(false);
    }
  };

  // Deep-link from Notifications straight into My Lessons (or Pro Studio)
  useEffect(() => {
    if (targetScreen !== "pro-coaching") return;
    const pending = ctx?.pendingCoachingView as "my-lessons" | "my-coaching" | null | undefined;
    if (!pending) return;
    ctx?.setPendingCoachingView?.(null);
    if (pending === "my-coaching" && isVerifiedPro) {
      setProTab("services");
      openProStudio();
    } else {
      openMyLessons("external");
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [targetScreen, ctx?.pendingCoachingView]);

  const [respondingProposalId, setRespondingProposalId] = useState<string | null>(null);
  const isProposalPending = (b: CoachingBookingItem) => {
    if (typeof b.hasPendingProposal === "boolean") return b.hasPendingProposal;
    if (!b.proposedStart || !b.proposedAt) return false;
    const now = Date.now();
    return (
      new Date(b.proposedStart).getTime() > now &&
      now - new Date(b.proposedAt).getTime() < 48 * 60 * 60 * 1000
    );
  };
  const formatProposalWhen = (iso?: string | null) =>
    iso
      ? new Date(iso).toLocaleString("en-US", {
          weekday: "short",
          month: "short",
          day: "numeric",
          hour: "numeric",
          minute: "2-digit",
        })
      : "";
  const handleRespondToProposal = async (b: CoachingBookingItem, accept: boolean) => {
    if (respondingProposalId) return;
    setRespondingProposalId(b.id);
    try {
      await coachingApi.respondToReschedule(b.id, accept, token);
      const isPro = b.proId === authenticatedPlayer?.id;
      showToast?.(
        accept
          ? `Lesson moved to ${formatProposalWhen(b.proposedStart)}`
          : isPro
            ? "Proposed time withdrawn"
            : "Proposed time declined · original time kept",
        "success",
        accept ? "RESCHEDULED" : isPro ? "WITHDRAWN" : "DECLINED",
      );
      await loadMyLessons(true);
    } catch (e: any) {
      showToast?.(e?.message || "Could not update this lesson", "error", "ERROR");
      await loadMyLessons(true);
    } finally {
      setRespondingProposalId(null);
    }
  };

  const loadProDashboard = useCallback(async (silent = false) => {
    if (!isVerifiedPro) return;
    if (!silent) setLoadingProDash(true);
    try {
      const d = await coachingApi.getProDashboard(token);
      cachedProDashboard = d;
      setProDashboard(d);
      setAvailDraft(Array.isArray(d?.availability) ? d.availability : []);
    } catch (e: any) {
      if (!silent) {
        showToast?.(e?.message || "Failed to load coaching studio", "error", "ERROR");
      }
    } finally {
      if (!silent) setLoadingProDash(false);
    }
  }, [isVerifiedPro, token, showToast]);

  const openProStudio = () => {
    setView("my-coaching");
    if (cachedProDashboard) {
      setProDashboard(cachedProDashboard);
      setAvailDraft(Array.isArray(cachedProDashboard?.availability) ? cachedProDashboard.availability : []);
      setLoadingProDash(false);
      void loadProDashboard(true);
    } else {
      void loadProDashboard(false);
    }
  };

  const handleConfirmAndPay = async () => {
    if (!authenticatedPlayer?.id) {
      showToast?.("Please sign in to book a lesson", "error", "SIGN IN REQUIRED");
      switchScreen("login");
      return;
    }
    if (!selectedService || !selectedSlot) return;

    if (reschedulingBooking) {
      setPaying(true);
      try {
        await coachingApi.rescheduleBooking(reschedulingBooking.id, selectedSlot.startIso, token);
        const isProProposal = reschedulingBooking.proId === authenticatedPlayer.id;
        showToast?.(
          isProProposal
            ? "New time sent to the player for approval"
            : "Lesson rescheduled successfully",
          "success",
          isProProposal ? "AWAITING APPROVAL" : "RESCHEDULED",
        );
        setReschedulingBooking(null);
        openMyLessons();
      } catch (e: any) {
        if (e?.conflict?.code === "SCHEDULE_CONFLICT") {
          ctx?.setScheduleClash?.(e.conflict);
          return;
        }
        showToast?.(e?.message || "Could not reschedule lesson", "error", "ERROR");
      } finally {
        setPaying(false);
      }
      return;
    }

    if (bookingDetailTab === "card" && bookingCheckoutStep === "details") {
      const digits = bookingCardNumber.replace(/\D/g, "");
      if (digits.length < 12) {
        showToast?.("Please enter a valid card number", "error", "INVALID CARD");
        return;
      }
      if (!/^\d{2}\/\d{2}$/.test(bookingCardExpiry.trim())) {
        showToast?.("Please enter expiry date as MM/YY", "error", "INVALID EXPIRY");
        return;
      }
      if (bookingCardCvv.replace(/\D/g, "").length < 3) {
        showToast?.("Please enter a 3-digit CVV", "error", "INVALID CVV");
        return;
      }
    }

    setPaying(true);
    setBookingFailureInfo(null);
    setBookingCheckoutStep("confirming");
    let payWin: Window | null = null;
    try {
      const created = await coachingApi.createBooking(
        {
          serviceId: selectedService.id,
          scheduledStart: selectedSlot.startIso,
          ...(redeemingPack ? { packId: redeemingPack.id } : {}),
        },
        token,
      );
      if (created.redeemedFromPack) {
        setRedeemingPack(null);
        setConfirmedBooking(created.booking);
        setBookingCheckoutStep("review");
        setView("confirmed");
        showToast?.("Lesson booked using your pack credit!", "success", "PACK REDEEMED");
        return;
      }
      const refToVerify = created.paymentReference || `OC_SIM_${Date.now()}`;

      // Real Paystack checkout: only open external checkout when a real Paystack URL is returned.
      if (created.paystackAuthorizationUrl && typeof window !== "undefined") {
        payWin = window.open(created.paystackAuthorizationUrl, "_blank");
      }

      // Poll verification while the player completes payment (slot hold lasts 15 minutes).
      const deadline = Date.now() + 14 * 60 * 1000;
      let closedChecks = 0;
      let confirmed: Awaited<ReturnType<typeof coachingApi.verifyBookingPayment>>;
      for (;;) {
        try {
          confirmed = await coachingApi.verifyBookingPayment(
            created.booking.id,
            refToVerify,
            token,
          );
          break;
        } catch (err: any) {
          const m = String(err?.message || "");
          const stillPending =
            Boolean(created.paystackAuthorizationUrl) &&
            /not completed|could not verify/i.test(m);
          if (payWin?.closed) closedChecks += 1;
          if (!stillPending || Date.now() > deadline || closedChecks > 2) {
            throw stillPending
              ? new Error("Payment was not completed. Your time slot has been released.")
              : err;
          }
          await new Promise((r) => setTimeout(r, 3000));
        }
      }
      try {
        payWin?.close();
      } catch {
        /* ignore */
      }
      setConfirmedBooking(confirmed);
      setBookingCheckoutStep("review");
      setView("confirmed");
      showToast?.("Lesson payment verified & confirmed!", "success", "BOOKING CONFIRMED");
    } catch (e: any) {
      try {
        payWin?.close();
      } catch {
        /* ignore */
      }
      if (e?.conflict?.code === "SCHEDULE_CONFLICT") {
        setBookingCheckoutStep("review");
        ctx?.setScheduleClash?.(e.conflict);
        return;
      }
      const msg = e?.message || "We could not complete your coaching payment. Please try again.";
      setBookingFailureInfo({
        title: "Payment could not be confirmed",
        message: msg,
      });
      setBookingCheckoutStep("failed");
      showToast?.(msg, "error", "PAYMENT FAILED");
    } finally {
      setPaying(false);
    }
  };

  const handleExportBookingReceipt = async (format: "pdf" | "image") => {
    if (!confirmedBooking || exportingBookingReceipt) return;
    setExportingBookingReceipt(true);
    try {
      const proName =
        `${confirmedBooking.pro?.firstName || ""} ${confirmedBooking.pro?.lastName || ""}`.trim() ||
        "Club Pro";
      const dt = new Date(confirmedBooking.scheduledStart);
      const dtLabel = dt.toLocaleString("en-US", {
        weekday: "short",
        month: "short",
        day: "numeric",
        hour: "numeric",
        minute: "2-digit",
      });
      const receiptData: ReceiptExportData = {
        reference: confirmedBooking.bookingCode || confirmedBooking.id,
        tournamentName: `${confirmedBooking.service?.title || "Coaching Lesson"} · Pro ${proName}`,
        dateDisplay: dtLabel,
        venueDisplay: confirmedBooking.club?.name || "Golf Club",
        playerName: authenticatedPlayer?.name || "Player",
        playerEmail: authenticatedPlayer?.email || "",
        division: "Pro Coaching",
        handicap: confirmedBooking.service?.category || "Lesson",
        amountDisplay: formatMoney(confirmedBooking.totalPaidAmount, confirmedBooking.currency),
        entryTypeDisplay: `Paid via ${
          BOOKING_PAYMENT_METHODS.find((m) => m.id === selectedBookingMethod)?.name || "Paystack"
        }`,
        timestamp: new Date().toLocaleString("en-US", {
          month: "short",
          day: "numeric",
          year: "numeric",
          hour: "numeric",
          minute: "2-digit",
        }),
        statusLabel: "REGISTERED",
      };
      const blob =
        format === "pdf"
          ? await buildReceiptPdfBlob(receiptData)
          : await buildReceiptPngBlob(receiptData);
      const ext = format === "pdf" ? "pdf" : "png";
      const mime = format === "pdf" ? "application/pdf" : "image/png";
      const fileName = `OpenclubGolf-Coaching-${confirmedBooking.bookingCode || "Receipt"}.${ext}`;
      const file = new File([blob], fileName, { type: mime });
      const isNative = Boolean((window as any)?.Capacitor?.isNativePlatform?.());
      const canWebShareFile =
        typeof navigator !== "undefined" &&
        typeof navigator.share === "function" &&
        typeof navigator.canShare === "function" &&
        navigator.canShare({ files: [file] });

      if (isNative || canWebShareFile) {
        const res = await nativeShare({
          title: `Coaching Receipt · ${confirmedBooking.bookingCode || "Openclub Golf"}`,
          text: `${receiptData.tournamentName} · ${receiptData.amountDisplay}`,
          dialogTitle: "Share Coaching Receipt",
          files: [file],
        });
        if (res === "shared") {
          setShowBookingReceiptSheet(false);
          showToast?.(`Shared ${ext.toUpperCase()} receipt!`, "success", "RECEIPT SHARED");
          return;
        }
        if (res === "cancelled") return;
      }

      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = fileName;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      setTimeout(() => URL.revokeObjectURL(url), 1500);
      setShowBookingReceiptSheet(false);
      showToast?.(
        `Receipt saved as ${format === "pdf" ? "PDF" : "Image"}`,
        "success",
        "RECEIPT DOWNLOADED",
      );
    } catch {
      showToast?.("Could not export receipt right now", "error", "EXPORT FAILED");
    } finally {
      setExportingBookingReceipt(false);
    }
  };

  const handleSaveService = async () => {
    const parsedPrice = parseCommaAmount(svcPrice);
    if (!svcTitle.trim() || !Number.isFinite(parsedPrice) || parsedPrice <= 0) return;
    setSavingService(true);
    try {
      if (editingService) {
        await coachingApi.updateService(
          editingService.id,
          {
            title: svcTitle.trim(),
            category: svcCategory,
            description: svcDesc.trim(),
            durationMinutes: Number(svcDuration || 60),
            bufferMinutes: Number(svcBufferMinutes || 0),
            maxPlayers: Number(svcMaxPlayers || 1),
            sessionCount: Number(svcSessionCount || 1),
            packValidityDays: Number(svcSessionCount || 1) > 1 ? svcPackValidityDays : null,
            price: parsedPrice,
            paymentMode: svcPaymentMode,
          },
          token,
        );
        showToast?.("Service updated", "success", "SAVED");
      } else {
        await coachingApi.createService(
          {
            title: svcTitle.trim(),
            category: svcCategory,
            description: svcDesc.trim(),
            durationMinutes: Number(svcDuration || 60),
            bufferMinutes: Number(svcBufferMinutes || 0),
            maxPlayers: Number(svcMaxPlayers || 1),
            sessionCount: Number(svcSessionCount || 1),
            packValidityDays: Number(svcSessionCount || 1) > 1 ? svcPackValidityDays : null,
            price: parsedPrice,
            paymentMode: svcPaymentMode,
          },
          token,
        );
        showToast?.("New coaching service published", "success", "CREATED");
      }
      setShowServiceModal(false);
      setEditingService(null);
      await loadProDashboard();
    } catch (e: any) {
      showToast?.(e?.message || "Failed to save service", "error", "ERROR");
    } finally {
      setSavingService(false);
    }
  };

  const handleToggleServiceActive = async (svc: CoachingServiceItem) => {
    try {
      await coachingApi.updateService(svc.id, { isActive: !svc.isActive }, token);
      await loadProDashboard();
    } catch (e: any) {
      showToast?.(e?.message || "Failed to update service", "error", "ERROR");
    }
  };

  const loadProPayouts = useCallback(async () => {
    setLoadingPayouts(true);
    try {
      const res = await coachingApi.getProPayouts(token);
      setProPayoutLedger(res);
    } catch {
      setProPayoutLedger(null);
    } finally {
      setLoadingPayouts(false);
    }
  }, [token]);

  // Load bank list for the selected payout country whenever the Withdraw sheet is open or country changes
  useEffect(() => {
    if (!showPayoutModal) return;
    if (payoutCountry === "EU" || payoutCountry === "OTHER") {
      setCountryBanks([]);
      setLoadingBanks(false);
      return;
    }
    let cancelled = false;
    setLoadingBanks(true);
    coachingApi
      .getNigerianBanks(token, payoutCountry)
      .then((list) => {
        if (!cancelled && Array.isArray(list)) {
          setCountryBanks(list);
        }
      })
      .catch(() => {
        if (!cancelled) setCountryBanks([]);
      })
      .finally(() => {
        if (!cancelled) setLoadingBanks(false);
      });
    return () => {
      cancelled = true;
    };
  }, [showPayoutModal, payoutCountry, token]);

  // Live NUBAN 10-digit account resolution (Nigeria only — same Paystack resolver used by Organizers)
  useEffect(() => {
    if (!showPayoutModal || payoutCountry !== "NG") {
      setResolvingAccount(false);
      setAccountVerified(false);
      setAccountResolveError(null);
      return;
    }
    const cleanNum = payoutAccountNumber.replace(/\D/g, "");
    if (!payoutBankCode || cleanNum.length !== 10) {
      setAccountVerified(false);
      setAccountResolveError(null);
      return;
    }
    let cancelled = false;
    setResolvingAccount(true);
    setAccountResolveError(null);
    coachingApi
      .resolveBankAccount({ bankCode: payoutBankCode, accountNumber: cleanNum }, token)
      .then((res) => {
        if (cancelled) return;
        if (res?.accountName) {
          setPayoutAccountName(res.accountName);
          setAccountVerified(true);
          setAccountResolveError(null);
        } else {
          setAccountVerified(false);
          setAccountResolveError(
            "Enter your bank account name exactly as registered on your bank account.",
          );
        }
      })
      .catch((err: any) => {
        if (cancelled) return;
        setAccountVerified(false);
        setAccountResolveError(
          err?.message || "Could not verify account number. Double-check bank & 10-digit NUBAN.",
        );
      })
      .finally(() => {
        if (!cancelled) setResolvingAccount(false);
      });
    return () => {
      cancelled = true;
    };
  }, [showPayoutModal, payoutCountry, payoutBankCode, payoutAccountNumber, token]);

  const handleSaveProBio = async () => {
    const cleanedBio = draftProBio.trim();
    if (cleanedBio.length < 15) {
      showToast?.("Coaching bio must be at least 15 characters.", "error", "BIO REQUIRED");
      return;
    }
    setSavingProBio(true);
    try {
      const updated = await coachingApi.updateOwnProProfile(
        {
          proBio: cleanedBio,
          proSpecialties: draftProSpecialties,
        },
        token,
      );
      setProDashboard((prev: any) =>
        prev
          ? {
              ...prev,
              pro: {
                ...(prev.pro || {}),
                proBio: updated.proBio ?? cleanedBio,
                proSpecialties: updated.proSpecialties ?? draftProSpecialties,
              },
            }
          : prev,
      );
      showToast?.("Coaching profile updated.", "success", "SAVED");
      setShowEditBioModal(false);
    } catch (e: any) {
      showToast?.(e?.message || "Failed to update coaching profile", "error", "ERROR");
    } finally {
      setSavingProBio(false);
    }
  };

  const handleRequestPayout = async () => {
    if (payoutSubmitLockRef.current) return;
    const amt = parseCommaAmount(payoutAmount);
    const liveAvailable =
      proPayoutLedger?.summary?.availableBalance ??
      proDashboard?.earnings?.availableEarnings ??
      0;
    const walletCurrency = proDashboard?.earnings?.currency || "NGN";
    const walletSym = getCurrencySymbol(walletCurrency);
    if (!Number.isFinite(amt) || amt < 10000) {
      showToast?.(`Minimum payout amount is ${walletSym}10,000`, "error", "INVALID AMOUNT");
      return;
    }
    if (amt > liveAvailable) {
      showToast?.(
        `Amount exceeds your available balance (${walletSym}${Math.floor(liveAvailable).toLocaleString()})`,
        "error",
        "INSUFFICIENT BALANCE",
      );
      return;
    }
    const isNigeria = payoutCountry === "NG";
    const cleanAcct = isNigeria
      ? payoutAccountNumber.replace(/\D/g, "")
      : payoutAccountNumber.replace(/[^a-zA-Z0-9]/g, "").toUpperCase();
    const isAcctValid = isNigeria
      ? /^\d{10}$/.test(cleanAcct)
      : cleanAcct.length >= 6 && cleanAcct.length <= 34;
    if (!payoutBankName.trim() || !isAcctValid || !payoutAccountName.trim()) {
      showToast?.(
        isNigeria
          ? "Please select a bank, enter a 10-digit account number, and verify account name"
          : "Please enter your bank name, valid account/IBAN number, and account holder name",
        "error",
        "MISSING DETAILS",
      );
      return;
    }
    payoutSubmitLockRef.current = true;
    setSubmittingPayout(true);
    try {
      await coachingApi.requestProPayout(
        {
          amount: amt,
          bankName: payoutBankName.trim(),
          accountNumber: cleanAcct,
          accountName: payoutAccountName.trim(),
          countryCode: payoutCountry,
          routingCode: payoutRoutingCode.trim() || undefined,
          idempotencyKey:
            payoutIdempotencyKey ||
            `pro-pay-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
        },
        token,
      );
      showToast?.("Payout request submitted for processing", "success", "REQUEST SENT");
      setShowPayoutModal(false);
      setPayoutAmount("");
      setPayoutRoutingCode("");
      setPayoutIdempotencyKey("");
      await Promise.all([loadProDashboard(), loadProPayouts()]);
    } catch (e: any) {
      showToast?.(e?.message || "Failed to request payout", "error", "ERROR");
    } finally {
      payoutSubmitLockRef.current = false;
      setSubmittingPayout(false);
    }
  };

  const handleCreateBlockedSlot = async () => {
    if (!blockStartDate) {
      showToast?.("Please select a start date", "error", "MISSING DATE");
      return;
    }
    setSavingBlock(true);
    try {
      const res = await coachingApi.createBlockedSlot(
        {
          startDate: blockStartDate,
          endDate: blockMode === "multiple" ? blockEndDate || blockStartDate : blockStartDate,
          fullDay: blockFullDay,
          startTime: blockFullDay ? undefined : blockStartTime,
          endTime: blockFullDay ? undefined : blockEndTime,
          reason: blockReason.trim() || undefined,
        },
        token,
      );
      const wasEditingId = editingBlockId;
      if (wasEditingId) {
        await coachingApi.deleteBlockedSlot(wasEditingId, token).catch(() => null);
      }
      setShowBlockModal(false);
      setEditingBlockId(null);
      setBlockReason("");
      cachedUnavailableDatesByProId.clear();
      if (res?.confirmedOverlapCount > 0) {
        showToast?.(
          `Date ${wasEditingId ? "updated" : "blocked"}. Note: you have ${res.confirmedOverlapCount} existing confirmed lesson(s) in this window.`,
          "info",
          wasEditingId ? "DATE UPDATED" : "DATE BLOCKED",
        );
      } else {
        showToast?.(
          wasEditingId ? "Unavailable date updated" : "Unavailable date saved",
          "success",
          wasEditingId ? "UPDATED" : "BLOCKED",
        );
      }
      await loadProDashboard();
    } catch (e: any) {
      showToast?.(e?.message || "Failed to block date", "error", "ERROR");
    } finally {
      setSavingBlock(false);
    }
  };

  const handleDeleteBlockedSlot = async (slotId: string) => {
    try {
      await coachingApi.deleteBlockedSlot(slotId, token);
      cachedUnavailableDatesByProId.clear();
      showToast?.("Date unblocked", "success", "REMOVED");
      await loadProDashboard();
    } catch (e: any) {
      showToast?.(e?.message || "Failed to remove blocked date", "error", "ERROR");
    }
  };

  const handleSaveAvailability = async () => {
    setSavingAvail(true);
    try {
      await coachingApi.upsertAvailability(availDraft, token);
      cachedUnavailableDatesByProId.clear();
      showToast?.("Weekly availability saved", "success", "UPDATED");
      await loadProDashboard();
    } catch (e: any) {
      showToast?.(e?.message || "Failed to save availability", "error", "ERROR");
    } finally {
      setSavingAvail(false);
    }
  };

  if (targetScreen !== "pro-coaching") return null;

  const homeClubName = String(authenticatedPlayer?.club || "").trim().toLowerCase();
  const homeClub =
    clubs.find(
      (c) =>
        (authenticatedPlayer?.clubId && c.id === authenticatedPlayer.clubId) ||
        (homeClubName && c.name.toLowerCase().includes(homeClubName)),
    ) || null;
  const otherClubs = homeClub ? clubs.filter((c) => c.id !== homeClub.id) : clubs;

  const isOnsiteService = selectedService?.paymentMode === "ONSITE";
  const lessonFee = Number(selectedService?.price ?? 0);
  const platformFee = isOnsiteService
    ? 0
    : Math.max(0, Math.round(Number((proProfile?.platformConfig as any)?.flatBookingFee ?? 500)));
  const totalDue = isOnsiteService ? 0 : lessonFee + platformFee;

  // ── SCREEN 6: LESSON CONFIRMED RECEIPT ──
  if (view === "confirmed" && confirmedBooking) {
    const proName =
      `${confirmedBooking.pro?.firstName || ""} ${confirmedBooking.pro?.lastName || ""}`.trim() ||
      "Club Pro";
    const dt = new Date(confirmedBooking.scheduledStart);
    const dtLabel = dt.toLocaleString("en-US", {
      weekday: "short",
      month: "short",
      day: "numeric",
      hour: "numeric",
      minute: "2-digit",
    });

    return (
      <div className="flex-1 flex flex-col bg-[#f5f1e6] text-[#0f3d2e] h-full overflow-y-auto scrollbar-hide px-5 py-8 justify-between">
        <div className="space-y-6">
          <div className="text-center pt-4">
            <div className="w-[100px] h-[100px] rounded-[32px] bg-[#c9f26b]/35 grid place-items-center mx-auto mb-5">
              <div className="w-[76px] h-[76px] rounded-[24px] bg-[#c9f26b] border border-[#0f3d2e]/10 grid place-items-center text-[#0f3d2e]">
                <Check className="w-9 h-9 stroke-[2.8]" />
              </div>
            </div>
            <h1
              className="font-serif text-[26px] font-bold text-[#0f3d2e]"
              style={{ fontFamily: "'Fraunces', Georgia, Cambria, serif" }}
            >
              Lesson Confirmed!
            </h1>
            <p className="text-[14px] text-[#0f3d2e]/65 mt-1.5">
              Your session with Pro {proName} is booked.
            </p>
          </div>

          <div className="rounded-[24px] bg-[#fffdf7] border border-[#0f3d2e]/10 p-5 shadow-2xs space-y-4">
            <div className="flex items-center justify-between">
              <span className="text-[10px] font-bold uppercase tracking-[0.16em] text-[#1f6b4f]">
                BOOKING CODE
              </span>
              <span
                className="font-serif text-[16px] font-bold text-[#0f3d2e]"
                style={{ fontFamily: "'Fraunces', Georgia, Cambria, serif" }}
              >
                {confirmedBooking.bookingCode}
              </span>
            </div>
            <div className="border-t border-dashed border-[#0f3d2e]/15" />
            <div className="space-y-3 text-[13.5px]">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[#0f3d2e]/55">Service</span>
                <span className="font-semibold text-[#0f3d2e] text-right">
                  {confirmedBooking.service?.title}
                </span>
              </div>
              <div className="flex items-center justify-between gap-2">
                <span className="text-[#0f3d2e]/55">Club</span>
                <span className="inline-flex items-center gap-1.5 font-semibold text-[#0f3d2e]">
                  <span className="w-5 h-5 rounded-full bg-[#f5f1e6] border border-[#0f3d2e]/12 text-[8.5px] font-bold grid place-items-center overflow-hidden">
                    <SmartImage
                      src={confirmedBooking.club?.logo || undefined}
                      alt={confirmedBooking.club?.name || "Club"}
                      className="w-full h-full object-cover"
                      fallback={<span>{getTwoInitials(confirmedBooking.club?.name)}</span>}
                    />
                  </span>
                  {confirmedBooking.club?.name}
                </span>
              </div>
              <div className="flex items-center justify-between gap-2">
                <span className="text-[#0f3d2e]/55">Date &amp; Time</span>
                <span className="font-semibold text-[#0f3d2e]">{dtLabel}</span>
              </div>
            </div>
            <div className="border-t border-[#0f3d2e]/10 pt-3.5 flex items-center justify-between">
              <span className="text-[13.5px] font-medium text-[#0f3d2e]/70">Paid Amount</span>
              <div className="flex items-center gap-2">
                <span
                  className="font-serif text-[20px] font-bold text-[#0f3d2e]"
                  style={{ fontFamily: "'Fraunces', Georgia, Cambria, serif" }}
                >
                  {formatMoney(confirmedBooking.totalPaidAmount, confirmedBooking.currency)}
                </span>
                <span className="px-2.5 py-0.5 rounded-full bg-[#c9f26b] text-[#0f3d2e] text-[10px] font-bold uppercase tracking-wider">
                  PAID
                </span>
              </div>
            </div>
          </div>
        </div>

        <div className="space-y-2.5 pt-6">
          <button
            type="button"
            onClick={() => setShowBookingReceiptSheet(true)}
            className="w-full h-12 rounded-full bg-[#fffdf7] hover:bg-white border border-[#0f3d2e]/15 text-[#0f3d2e] font-semibold text-[14px] flex items-center justify-center gap-2 cursor-pointer transition-all"
          >
            <Download className="w-4 h-4 text-[#1f6b4f]" />
            <span>Download Receipt</span>
          </button>
          <button
            type="button"
            onClick={() => openMyLessons()}
            className="w-full h-12 rounded-full bg-[#0f3d2e] hover:bg-[#1f6b4f] text-white font-semibold text-[14px] cursor-pointer transition-all"
          >
            View My Lessons
          </button>
          <button
            type="button"
            onClick={() => (typeof goBack === "function" ? goBack("hub") : switchScreen("hub"))}
            className="w-full h-12 rounded-full bg-[#f5f1e6] border border-[#0f3d2e]/20 text-[#0f3d2e] font-semibold text-[14px] cursor-pointer transition-all"
          >
            Back to Home
          </button>
        </div>

        {/* Receipt Export Bottom Sheet (Matching Tournament Receipt Exporter) */}
        {showBookingReceiptSheet && (
          <div
            className="absolute inset-0 z-50 bg-[#0F172A]/50 backdrop-blur-[2px] flex flex-col justify-end"
            onClick={() => setShowBookingReceiptSheet(false)}
          >
            <div
              className="w-full max-w-[560px] mx-auto rounded-t-[28px] bg-[#f5f1e6] border-t border-[#0f3d2e]/12 p-5 space-y-4 shadow-2xl"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="w-10 h-1 rounded-full bg-[#0f3d2e]/15 mx-auto" />
              <div className="flex items-center justify-between">
                <h3
                  className="font-serif text-[20px] font-bold text-[#0f3d2e]"
                  style={{ fontFamily: "'Fraunces', Georgia, Cambria, serif" }}
                >
                  Download Receipt
                </h3>
                <button
                  type="button"
                  onClick={() => setShowBookingReceiptSheet(false)}
                  className="w-8 h-8 rounded-full bg-[#fffdf7] border border-[#0f3d2e]/15 grid place-items-center text-[#0f3d2e] cursor-pointer"
                  aria-label="Close"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <div className="grid grid-cols-2 gap-2.5">
                <button
                  type="button"
                  onClick={() => setBookingReceiptFormat("pdf")}
                  className={`rounded-2xl border-2 p-3.5 flex flex-col items-center gap-2 cursor-pointer transition-all ${
                    bookingReceiptFormat === "pdf"
                      ? "border-[#0f3d2e] bg-[#fffdf7] text-[#0f3d2e]"
                      : "border-[#0f3d2e]/10 bg-[#fffdf7]/60 text-[#0f3d2e]/60"
                  }`}
                >
                  <FileText className="w-5 h-5" />
                  <span className="text-[13px] font-bold">PDF Document</span>
                </button>
                <button
                  type="button"
                  onClick={() => setBookingReceiptFormat("image")}
                  className={`rounded-2xl border-2 p-3.5 flex flex-col items-center gap-2 cursor-pointer transition-all ${
                    bookingReceiptFormat === "image"
                      ? "border-[#0f3d2e] bg-[#fffdf7] text-[#0f3d2e]"
                      : "border-[#0f3d2e]/10 bg-[#fffdf7]/60 text-[#0f3d2e]/60"
                  }`}
                >
                  <ImageIcon className="w-5 h-5" />
                  <span className="text-[13px] font-bold">PNG Image</span>
                </button>
              </div>
              <button
                type="button"
                disabled={exportingBookingReceipt}
                onClick={() => void handleExportBookingReceipt(bookingReceiptFormat)}
                className="w-full h-12 rounded-full bg-[#0f3d2e] hover:bg-[#1f6b4f] disabled:opacity-60 text-white font-semibold text-[14px] flex items-center justify-center gap-2 cursor-pointer transition-all"
              >
                <Download className="w-4 h-4 text-[#c9f26b]" />
                <span>
                  {exportingBookingReceipt
                    ? "Generating..."
                    : `Save as ${bookingReceiptFormat === "pdf" ? "PDF" : "PNG"}`}
                </span>
              </button>
            </div>
          </div>
        )}
      </div>
    );
  }

  // ── SCREEN 5: MULTI-STEP CHECKOUT (MATCHING TOURNAMENT PAYMENT FLOW) ──
  if (view === "confirm-pay" && selectedService && selectedSlot) {
    const proName = proProfile?.name || "Club Pro";
    const clubName = proProfile?.club?.name || selectedClub?.name || "Golf Club";
    const chosenDateObj = dateOptions.find((d) => d.iso === selectedDateIso);
    const formattedTotal = formatMoney(totalDue, selectedService.currency);
    const gatewayOptions = BOOKING_PAYMENT_METHODS.filter((m) => m.group === "gateway");
    const otherOptions = BOOKING_PAYMENT_METHODS.filter((m) => m.group === "other");
    const activeProvider =
      BOOKING_PAYMENT_METHODS.find((m) => m.id === selectedBookingMethod) ||
      BOOKING_PAYMENT_METHODS[0];
    const activeUssdBankObj =
      BOOKING_USSD_BANKS.find((b) => b.name === bookingUssdBank) || BOOKING_USSD_BANKS[0];
    const ussdDialCode = `${activeUssdBankObj.codePrefix}${Math.round(totalDue)}#`;
    const virtualAccountNumber = `8104${String(selectedService.id || "2026")
      .replace(/[^0-9]/g, "")
      .padEnd(6, "482910")
      .slice(0, 6)}`;
    const countdownMin = String(Math.floor(bookingTransferSeconds / 60)).padStart(2, "0");
    const countdownSec = String(bookingTransferSeconds % 60).padStart(2, "0");
    const paidWithDisplay =
      bookingDetailTab === "transfer"
        ? `${activeProvider.name} · Bank Transfer`
        : bookingDetailTab === "ussd"
          ? `${activeUssdBankObj.name} · USSD`
          : `${activeProvider.name} · Card`;

    const handleCardNumInput = (val: string) => {
      const digits = val.replace(/\D/g, "").slice(0, 16);
      setBookingCardNumber(digits.replace(/(.{4})/g, "$1 ").trim());
    };
    const handleCardExpInput = (val: string) => {
      const digits = val.replace(/\D/g, "").slice(0, 4);
      setBookingCardExpiry(
        digits.length > 2 ? `${digits.slice(0, 2)}/${digits.slice(2)}` : digits,
      );
    };

    const renderBookingMethodCard = (method: BookingPaymentMethodOption) => {
      const isSelected = selectedBookingMethod === method.id;
      return (
        <button
          key={method.id}
          type="button"
          onClick={() => setSelectedBookingMethod(method.id)}
          className={`w-full rounded-[20px] border-2 bg-[#fffdf7] px-4 py-3.5 flex items-center gap-3.5 text-left transition-all cursor-pointer ${
            isSelected
              ? "border-[#0f3d2e] shadow-sm"
              : "border-transparent hover:border-[#0f3d2e]/15"
          }`}
        >
          {method.logoSrc ? (
            <div className="w-11 h-11 rounded-2xl bg-white border border-[#0f3d2e]/10 grid place-items-center p-2 shrink-0 overflow-hidden">
              <img src={method.logoSrc} alt={method.name} className="w-full h-full object-contain" />
            </div>
          ) : (
            <div className="w-11 h-11 rounded-2xl bg-[#c9f26b] border border-[#0f3d2e]/10 grid place-items-center text-[#0f3d2e] shrink-0">
              {method.icon === "bank" ? (
                <Landmark className="w-5 h-5 stroke-[2.2]" />
              ) : (
                <CreditCard className="w-5 h-5 stroke-[2.2]" />
              )}
            </div>
          )}

          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-2">
              <span className="text-[14.5px] font-bold text-[#0f3d2e] leading-snug truncate">
                {method.name}
              </span>
              {method.badge && (
                <span className="text-[9.5px] font-bold tracking-wider uppercase bg-[#c9f26b]/45 text-[#0f3d2e] px-2 py-0.5 rounded-md shrink-0">
                  {method.badge}
                </span>
              )}
            </div>
            <p className="text-[12.5px] text-[#0f3d2e]/60 leading-snug mt-0.5 truncate">
              {method.subtitle}
            </p>
          </div>

          <div
            className={`w-5 h-5 rounded-full flex items-center justify-center shrink-0 transition-all ${
              isSelected
                ? "bg-[#0f3d2e] border-2 border-[#0f3d2e]"
                : "border-2 border-[#0f3d2e]/25 bg-transparent"
            }`}
          >
            {isSelected && <Check className="w-3 h-3 text-[#c9f26b] stroke-[3]" />}
          </div>
        </button>
      );
    };

    return (
      <div className="flex-1 flex flex-col bg-[#f5f1e6] text-[#0f3d2e] h-full overflow-hidden">
        <div className="flex-1 overflow-y-auto scrollbar-hide px-4 pt-4 pb-8">
          {/* Top Header (Hidden on Confirming & Failed screens) */}
          {bookingCheckoutStep !== "confirming" && bookingCheckoutStep !== "failed" && (
            <header className="flex items-center justify-between">
              <button
                type="button"
                onClick={() => {
                  if (bookingCheckoutStep === "details") {
                    setBookingCheckoutStep("method");
                  } else if (bookingCheckoutStep === "method") {
                    setBookingCheckoutStep("review");
                  } else {
                    setView("select-time");
                  }
                }}
                className="w-10 h-10 rounded-full bg-[#fffdf7] border border-[#0f3d2e]/20 shadow-xs hover:bg-white active:scale-95 grid place-items-center text-[#0f3d2e] transition-all cursor-pointer shrink-0"
                aria-label="Go back"
              >
                <ArrowLeft className="w-4 h-4 stroke-[2.2]" />
              </button>
              <span className="text-[12px] font-bold tracking-[0.2em] text-[#1f6b4f] uppercase">
                {bookingCheckoutStep === "details" ? "SECURE CHECKOUT" : "CHECKOUT"}
              </span>
              <div className="w-10 shrink-0" />
            </header>
          )}

          {bookingCheckoutStep === "review" ? (
            <div className="mt-5 space-y-4">
              <div className="px-1">
                <h1
                  className="font-serif text-[28px] font-bold text-[#0f3d2e] leading-tight"
                  style={{ fontFamily: "'Fraunces', Georgia, Cambria, serif" }}
                >
                  Confirm booking
                </h1>
                <p className="text-[13.5px] text-[#0f3d2e]/60 mt-1">
                  Review your coaching session before payment
                </p>
              </div>

              {/* Dark Forest Session Card */}
              <div className="rounded-[24px] bg-[#0f3d2e] text-[#f5f1e6] p-5 shadow-lg shadow-[#0f3d2e]/15">
                <span className="text-[10px] font-bold uppercase tracking-[0.16em] text-[#c9f26b]">
                  COACHING SESSION
                </span>
                <h2
                  className="font-serif text-[21px] font-bold text-white mt-1 leading-snug"
                  style={{ fontFamily: "'Fraunces', Georgia, Cambria, serif" }}
                >
                  {selectedService.title}
                </h2>
                <div className="flex items-center gap-3 mt-3.5">
                  <div className="w-10 h-10 rounded-full ring-2 ring-[#c9f26b] overflow-hidden bg-white/15 grid place-items-center text-[12px] font-bold shrink-0">
                    <SmartImage
                      src={proProfile?.profilePhoto || undefined}
                      alt={proName}
                      className="w-full h-full object-cover"
                      fallback={<span>{getTwoInitials(proName)}</span>}
                    />
                  </div>
                  <div className="min-w-0">
                    <div className="text-[14px] font-semibold text-white truncate">{proName}</div>
                    <div className="text-[12px] text-white/70 truncate">{clubName}</div>
                  </div>
                </div>
                <div className="border-t border-white/15 mt-4 pt-3.5 grid grid-cols-2 gap-3">
                  <div>
                    <span className="text-[9.5px] font-bold uppercase tracking-[0.14em] text-white/55 block">
                      DATE &amp; TIME
                    </span>
                    <span className="text-[13px] font-semibold text-white mt-0.5 block">
                      {chosenDateObj?.label || selectedDateIso} · {selectedSlot.label}
                    </span>
                  </div>
                  <div>
                    <span className="text-[9.5px] font-bold uppercase tracking-[0.14em] text-white/55 block">
                      DURATION
                    </span>
                    <span className="text-[13px] font-semibold text-white mt-0.5 block">
                      {selectedService.durationMinutes} Minutes
                    </span>
                  </div>
                </div>
              </div>

              {/* Price Breakdown Card */}
              <div className="rounded-[22px] bg-[#fffdf7] border border-[#0f3d2e]/10 p-4 space-y-3">
                <span className="text-[10px] font-bold uppercase tracking-[0.16em] text-[#1f6b4f] block">
                  PRICE BREAKDOWN
                </span>
                <div className="flex justify-between text-[13.5px]">
                  <span className="text-[#0f3d2e]/65">
                    Lesson Fee {isOnsiteService ? "(Pay Onsite at Club)" : "(0% Commission)"}
                  </span>
                  <span className="font-semibold text-[#0f3d2e]">
                    {formatMoney(lessonFee, selectedService.currency)}
                  </span>
                </div>
                {platformFee > 0 && (
                  <div className="flex justify-between text-[13.5px]">
                    <span className="text-[#0f3d2e]/65">
                      {isOnsiteService ? "Slot-Lock Booking Fee" : "Flat Booking Fee"}
                    </span>
                    <span className="font-semibold text-[#0f3d2e]">
                      {formatMoney(platformFee, selectedService.currency)}
                    </span>
                  </div>
                )}
                <div className="border-t border-[#0f3d2e]/10 pt-3 flex items-center justify-between">
                  <span className="text-[14px] font-bold text-[#0f3d2e]">
                    {isOnsiteService ? "Due Online Now" : "Total Due"}
                  </span>
                  <span
                    className="font-serif text-[22px] font-bold text-[#0f3d2e]"
                    style={{ fontFamily: "'Fraunces', Georgia, Cambria, serif" }}
                  >
                    {isOnsiteService && totalDue === 0 ? "₦0 (Pay Onsite)" : formattedTotal}
                  </span>
                </div>
              </div>

              {/* Policy Notice Card */}
              <div className="rounded-[20px] bg-[#fffdf7] border border-[#0f3d2e]/10 p-3.5 flex items-start gap-3">
                <div className="w-8 h-8 rounded-xl bg-[#c9f26b] border border-[#0f3d2e]/10 grid place-items-center text-[#0f3d2e] shrink-0">
                  <Info className="w-4 h-4" />
                </div>
                <p className="text-[12.5px] text-[#0f3d2e]/70 leading-relaxed">
                  {isOnsiteService
                    ? "You will pay your coach directly onsite at the club. Both coach and player can reschedule anytime before the session."
                    : "Pros keep 100% of your lesson fee. Both coach and player can reschedule anytime before the session."}
                </p>
              </div>

              {/* Terms Checkbox (Matching Tournament Checkout) */}
              <label className="flex items-start gap-3 px-1 pt-1 text-[13px] text-[#0f3d2e]/75 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={agreedBookingTerms}
                  onChange={(e) => setAgreedBookingTerms(e.target.checked)}
                  className="mt-0.5 w-4 h-4 accent-[#0f3d2e] rounded cursor-pointer shrink-0"
                />
                <span>I agree to the coaching booking and rescheduling policy.</span>
              </label>
            </div>
          ) : bookingCheckoutStep === "method" ? (
            <>
              <div className="mt-5 px-1">
                <h1
                  className="font-serif text-[30px] font-bold text-[#0f3d2e] leading-tight"
                  style={{ fontFamily: "'Fraunces', Georgia, Cambria, serif" }}
                >
                  Payment method
                </h1>
                <p className="text-[14px] text-[#0f3d2e]/60 mt-1">
                  Choose how you&apos;d like to pay
                </p>
              </div>

              {/* Amount Due Summary Card */}
              <section className="mt-5 rounded-[20px] bg-[#0f3d2e] text-white px-5 py-4 flex items-center justify-between gap-4 shadow-lg shadow-[#0f3d2e]/15">
                <div className="shrink-0">
                  <span className="text-[10px] font-bold tracking-[0.16em] text-[#c9f26b] uppercase block">
                    AMOUNT DUE
                  </span>
                  <span
                    className="font-serif text-[26px] font-bold text-white leading-tight mt-0.5 block tabular-nums"
                    style={{ fontFamily: "'Fraunces', Georgia, Cambria, serif" }}
                  >
                    {formattedTotal}
                  </span>
                </div>
                <p className="text-right text-[12.5px] text-white/75 leading-snug line-clamp-2 max-w-[165px]">
                  {selectedService.title}
                </p>
              </section>

              {/* Section 1: Pay with a Gateway */}
              <section className="mt-6">
                <p className="px-1 text-[11px] font-bold tracking-[0.2em] text-[#1f6b4f] uppercase">
                  PAY WITH A GATEWAY
                </p>
                <div className="mt-2.5 space-y-2.5">{gatewayOptions.map(renderBookingMethodCard)}</div>
              </section>

              {/* Section 2: Other Options */}
              <section className="mt-6">
                <p className="px-1 text-[11px] font-bold tracking-[0.2em] text-[#1f6b4f] uppercase">
                  OTHER OPTIONS
                </p>
                <div className="mt-2.5 space-y-2.5">{otherOptions.map(renderBookingMethodCard)}</div>
              </section>

              <p className="mt-5 text-[12.5px] text-[#0f3d2e]/60 flex items-center justify-center gap-2.5">
                <Lock className="w-3.5 h-3.5 text-[#1f6b4f] shrink-0" />
                <span>Payments are encrypted and secured</span>
              </p>
            </>
          ) : bookingCheckoutStep === "details" ? (
            <>
              {/* Step 3: Order Summary Hero Card */}
              <section className="mt-5 rounded-[22px] bg-gradient-to-br from-[#0f3d2e] via-[#0d4a36] to-[#06241a] text-white p-4 flex items-center gap-3.5 shadow-xl shadow-[#0f3d2e]/20 border border-white/10">
                <div className="w-12 h-12 shrink-0 rounded-2xl bg-white/10 border border-white/15 grid place-items-center text-[#c9f26b]">
                  <CalendarDaysIcon className="w-5 h-5" />
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-[11px] text-white/65 truncate">{selectedService.title}</p>
                  <p
                    className="font-serif text-[24px] font-bold text-white leading-tight mt-0.5 tabular-nums"
                    style={{ fontFamily: "'Fraunces', Georgia, Cambria, serif" }}
                  >
                    {formattedTotal}
                  </p>
                </div>
                <div className="text-right shrink-0">
                  <span className="text-[10px] text-white/60 block">Pay with</span>
                  <div className="mt-1 inline-flex items-center gap-1.5 bg-white rounded-lg px-2 py-1 text-[#0f3d2e] font-bold text-[11px]">
                    {activeProvider.logoSrc && (
                      <img
                        src={activeProvider.logoSrc}
                        alt={activeProvider.name}
                        className="w-4 h-4 object-contain shrink-0"
                      />
                    )}
                    <span>{activeProvider.name}</span>
                  </div>
                </div>
              </section>

              {/* Step 3: Payment Method Tabs (Transfer FIRST, USSD second, Card LAST) */}
              <section className="mt-6">
                <p className="mb-2.5 px-1 text-[11px] font-bold tracking-[0.2em] text-[#1f6b4f] uppercase">
                  PAY WITH
                </p>
                <div className="grid grid-cols-3 gap-2.5">
                  {[
                    { id: "transfer" as const, label: "Transfer", Icon: Landmark },
                    { id: "ussd" as const, label: "USSD", Icon: Hash },
                    { id: "card" as const, label: "Card", Icon: CreditCard },
                  ].map(({ id, label, Icon }) => {
                    const active = bookingDetailTab === id;
                    return (
                      <button
                        key={id}
                        type="button"
                        onClick={() => setBookingDetailTab(id)}
                        className={`rounded-2xl border-2 bg-[#fffdf7] py-3.5 px-2 flex flex-col items-center gap-2 transition-all cursor-pointer ${
                          active
                            ? "border-[#0f3d2e] text-[#0f3d2e] shadow-sm"
                            : "border-transparent text-[#0f3d2e]/55 hover:border-[#0f3d2e]/15"
                        }`}
                      >
                        <Icon className="w-5 h-5 stroke-[2.1]" />
                        <span className="text-[12.5px] font-bold">{label}</span>
                      </button>
                    );
                  })}
                </div>
              </section>

              {/* Step 3: Active Payment Panel */}
              <section className="mt-4 bg-[#fffdf7] rounded-[24px] border border-[#0f3d2e]/8 shadow-sm p-5">
                {bookingDetailTab === "transfer" && (
                  <div>
                    <p className="text-[14px] text-[#0f3d2e]/70 leading-relaxed">
                      Transfer exactly{" "}
                      <strong className="font-bold text-[#0f3d2e] mr-1">{formattedTotal}</strong>
                      to this account. It&apos;s valid for this booking only.
                    </p>
                    <div className="mt-4 rounded-2xl bg-[#0f3d2e] text-white p-5">
                      <span className="text-[10px] font-bold tracking-[0.16em] text-[#c9f26b] uppercase block">
                        TITAN {activeProvider.name.toUpperCase()} MFB
                      </span>
                      <div className="flex items-center justify-between gap-3 mt-2">
                        <span
                          className="font-serif text-[24px] font-bold tracking-wide leading-none tabular-nums"
                          style={{ fontFamily: "'Fraunces', Georgia, Cambria, serif" }}
                        >
                          {virtualAccountNumber}
                        </span>
                        <button
                          type="button"
                          onClick={() => {
                            navigator.clipboard?.writeText(virtualAccountNumber);
                            showToast?.(
                              `Account number ${virtualAccountNumber} copied`,
                              "success",
                              "COPIED",
                            );
                          }}
                          className="w-10 h-10 rounded-full bg-white/10 hover:bg-white/20 border border-white/20 grid place-items-center text-white cursor-pointer transition-colors shrink-0"
                          aria-label="Copy account number"
                        >
                          <Copy className="w-4 h-4" />
                        </button>
                      </div>
                      <p className="text-[12px] text-white/65 mt-2">
                        Openclub Golf · Pro Coaching Booking
                      </p>
                    </div>
                    <div className="mt-4 flex items-center justify-between rounded-xl bg-[#f5f1e6] px-4 py-3 text-[13.5px]">
                      <span className="flex items-center gap-2.5 text-[#0f3d2e]/65">
                        <Clock className="w-4 h-4 text-[#1f6b4f] shrink-0" />
                        <span>Expires in</span>
                      </span>
                      <span className="font-bold text-orange-500 tabular-nums">
                        {countdownMin}:{countdownSec}
                      </span>
                    </div>
                  </div>
                )}

                {bookingDetailTab === "ussd" && (
                  <div className="space-y-3.5">
                    <p className="text-[14px] text-[#0f3d2e]/70 leading-relaxed">
                      Select your bank, then dial the code on your phone.
                    </p>
                    <div className="relative">
                      <select
                        value={bookingUssdBank}
                        onChange={(e) => setBookingUssdBank(e.target.value)}
                        className="w-full h-12 appearance-none rounded-xl border border-[#0f3d2e]/15 bg-white px-4 pr-10 text-[14px] font-medium text-[#0f3d2e] focus:outline-none focus:border-[#0f3d2e] cursor-pointer"
                      >
                        {BOOKING_USSD_BANKS.map((bank) => (
                          <option key={bank.name} value={bank.name}>
                            {bank.name}
                          </option>
                        ))}
                      </select>
                      <ChevronDown className="w-4 h-4 text-[#0f3d2e]/45 absolute right-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                    </div>
                    <div className="rounded-2xl bg-[#0f3d2e] text-white p-5">
                      <span className="text-[10px] font-bold tracking-[0.16em] text-[#c9f26b] uppercase block">
                        DIAL · {activeUssdBankObj.name.toUpperCase()}
                      </span>
                      <div className="flex items-center justify-between gap-3 mt-2.5">
                        <span
                          className="font-serif text-[20px] sm:text-[22px] font-bold leading-tight tabular-nums break-all min-w-0"
                          style={{ fontFamily: "'Fraunces', Georgia, Cambria, serif" }}
                        >
                          {ussdDialCode}
                        </span>
                        <button
                          type="button"
                          onClick={() => {
                            navigator.clipboard?.writeText(ussdDialCode);
                            showToast?.(`USSD code ${ussdDialCode} copied`, "success", "COPIED");
                          }}
                          className="w-10 h-10 rounded-full bg-white/10 hover:bg-white/20 border border-white/20 grid place-items-center text-white cursor-pointer transition-colors shrink-0"
                          aria-label="Copy USSD code"
                        >
                          <Copy className="w-4 h-4" />
                        </button>
                      </div>
                      <p className="text-[12px] text-white/65 mt-2">
                        Openclub Golf · Pro Coaching Booking
                      </p>
                    </div>
                    <p className="text-[12.5px] text-[#0f3d2e]/60 text-center leading-relaxed">
                      We&apos;ll confirm automatically once you complete the prompt.
                    </p>
                  </div>
                )}

                {bookingDetailTab === "card" && (
                  <div className="space-y-4">
                    <label className="block">
                      <span className="text-[12.5px] font-semibold text-[#0f3d2e]/75 block">
                        Card number
                      </span>
                      <div className="relative mt-1.5">
                        <input
                          type="text"
                          inputMode="numeric"
                          maxLength={19}
                          value={bookingCardNumber}
                          onChange={(e) => handleCardNumInput(e.target.value)}
                          placeholder="0000 0000 0000 0000"
                          className="w-full h-12 py-3 pl-4 pr-11 rounded-xl border border-[#0f3d2e]/15 bg-white outline-none focus:border-[#0f3d2e] text-[14px] tracking-wider text-[#0f3d2e] placeholder:text-[#0f3d2e]/35"
                        />
                        <CreditCard className="w-4 h-4 text-[#0f3d2e]/35 absolute right-4 top-1/2 -translate-y-1/2 pointer-events-none" />
                      </div>
                    </label>
                    <div className="grid grid-cols-2 gap-3">
                      <label className="block">
                        <span className="text-[12.5px] font-semibold text-[#0f3d2e]/75 block">
                          Expiry date
                        </span>
                        <input
                          type="text"
                          inputMode="numeric"
                          maxLength={5}
                          value={bookingCardExpiry}
                          onChange={(e) => handleCardExpInput(e.target.value)}
                          placeholder="MM/YY"
                          className="mt-1.5 w-full h-12 py-3 px-4 rounded-xl border border-[#0f3d2e]/15 bg-white outline-none focus:border-[#0f3d2e] text-[14px] text-[#0f3d2e] placeholder:text-[#0f3d2e]/35"
                        />
                      </label>
                      <label className="block">
                        <span className="text-[12.5px] font-semibold text-[#0f3d2e]/75 block">
                          CVV
                        </span>
                        <input
                          type="password"
                          inputMode="numeric"
                          maxLength={3}
                          value={bookingCardCvv}
                          onChange={(e) =>
                            setBookingCardCvv(e.target.value.replace(/\D/g, "").slice(0, 3))
                          }
                          placeholder="123"
                          className="mt-1.5 w-full h-12 py-3 px-4 rounded-xl border border-[#0f3d2e]/15 bg-white outline-none focus:border-[#0f3d2e] text-[14px] text-[#0f3d2e] placeholder:text-[#0f3d2e]/35"
                        />
                      </label>
                    </div>
                    <label className="flex items-center gap-2.5 text-[13px] text-[#0f3d2e]/70 cursor-pointer select-none">
                      <input
                        type="checkbox"
                        checked={bookingSaveCard}
                        onChange={(e) => setBookingSaveCard(e.target.checked)}
                        className="w-4 h-4 accent-[#0f3d2e] rounded cursor-pointer"
                      />
                      <span>Save card for faster bookings</span>
                    </label>
                  </div>
                )}
              </section>
            </>
          ) : bookingCheckoutStep === "confirming" ? (
            <div className="min-h-[72vh] flex flex-col items-center justify-center text-center px-3">
              <div className="relative w-24 h-24 mx-auto">
                <div className="absolute inset-0 rounded-full border-4 border-[#0f3d2e]/10" />
                <div className="absolute inset-0 rounded-full border-4 border-t-[#0f3d2e] border-r-[#1f6b4f] border-b-transparent border-l-transparent animate-spin" />
                <div className="absolute inset-3 rounded-full bg-[#c9f26b] text-[#0f3d2e] grid place-items-center">
                  <Lock className="w-7 h-7 stroke-[2.2]" />
                </div>
              </div>
              <h1
                className="font-serif text-[26px] font-bold text-[#0f3d2e] mt-6 leading-tight"
                style={{ fontFamily: "'Fraunces', Georgia, Cambria, serif" }}
              >
                Confirming payment
              </h1>
              <p className="text-[14px] text-[#0f3d2e]/65 mt-2 max-w-[280px] leading-relaxed">
                Verifying your {formattedTotal} payment with {activeProvider.name} and reserving
                your slot with Pro {proName}...
              </p>
            </div>
          ) : (
            /* Payment Failed Screen (Matching Tournament Checkout) */
            <div className="pb-4">
              <header className="flex items-center justify-between">
                <button
                  type="button"
                  onClick={() => {
                    setBookingCheckoutStep("review");
                    setView("select-time");
                  }}
                  className="w-10 h-10 rounded-full bg-[#fffdf7] border border-[#0f3d2e]/20 shadow-xs hover:bg-white active:scale-95 grid place-items-center text-[#0f3d2e] transition-all cursor-pointer shrink-0"
                  aria-label="Close checkout"
                >
                  <X className="w-4 h-4 stroke-[2.2]" />
                </button>
                <span className="text-[12px] font-bold tracking-[0.2em] text-[#1f6b4f] uppercase">
                  CHECKOUT
                </span>
                <div className="w-10 shrink-0" />
              </header>

              <section className="text-center mt-6">
                <div className="w-24 h-24 mx-auto rounded-full bg-rose-500/12 flex items-center justify-center">
                  <div className="w-16 h-16 rounded-full bg-[#EF4444] text-white grid place-items-center shadow-md shadow-rose-500/20">
                    <X className="w-7 h-7 stroke-[2.8]" />
                  </div>
                </div>
                <h1
                  className="font-serif text-[30px] font-bold text-[#0f3d2e] mt-6 leading-tight"
                  style={{ fontFamily: "'Fraunces', Georgia, Cambria, serif" }}
                >
                  Payment failed
                </h1>
                <p className="text-[14px] text-[#0f3d2e]/60 mt-2 max-w-[300px] mx-auto leading-relaxed">
                  We couldn&apos;t complete your payment. You have not been charged.
                </p>
              </section>

              <section className="mt-6 bg-[#fffdf7] rounded-[24px] border border-rose-200/75 shadow-sm p-5 text-left">
                <div className="flex items-start gap-3 pb-4 border-b border-[#0f3d2e]/10">
                  <span className="w-6 h-6 rounded-full bg-[#EF4444] text-white grid place-items-center shrink-0 mt-0.5">
                    <AlertCircle className="w-3.5 h-3.5 stroke-[2.5]" />
                  </span>
                  <div className="min-w-0">
                    <p className="text-[14.5px] font-bold text-[#0f3d2e] leading-snug">
                      {bookingFailureInfo?.title || "Payment declined"}
                    </p>
                    <p className="text-[13px] text-[#0f3d2e]/60 leading-relaxed mt-1">
                      {bookingFailureInfo?.message ||
                        "Please try again or choose another payment method."}
                    </p>
                  </div>
                </div>
                <dl className="pt-3.5 space-y-2.5 text-[14px]">
                  <div className="flex items-center justify-between gap-3">
                    <dt className="text-[#0f3d2e]/60">Amount</dt>
                    <dd className="font-bold text-[#0f3d2e] tabular-nums">{formattedTotal}</dd>
                  </div>
                  <div className="flex items-center justify-between gap-3">
                    <dt className="text-[#0f3d2e]/60">Method</dt>
                    <dd className="font-semibold text-[#0f3d2e] truncate text-right">
                      {paidWithDisplay}
                    </dd>
                  </div>
                </dl>
              </section>

              <div className="mt-6 space-y-3">
                <button
                  type="button"
                  onClick={() => void handleConfirmAndPay()}
                  className="w-full h-14 rounded-full bg-[#0f3d2e] hover:bg-[#1f6b4f] active:scale-[0.99] text-white font-semibold text-[15px] shadow-xl shadow-[#0f3d2e]/20 flex items-center justify-center gap-2.5 cursor-pointer transition-all"
                >
                  <RotateCcw className="w-4 h-4 text-[#c9f26b] stroke-[2.4]" />
                  <span>Try again</span>
                </button>
                <button
                  type="button"
                  onClick={() => setBookingCheckoutStep("method")}
                  className="w-full h-13 rounded-full bg-[#fffdf7] hover:bg-white border border-[#0f3d2e]/12 text-[14.5px] font-semibold text-[#0f3d2e] flex items-center justify-center cursor-pointer transition-colors"
                >
                  Change payment method
                </button>
              </div>

              <div className="mt-5 rounded-[20px] bg-[#FEFCE8] border border-amber-200/80 p-4 flex items-start gap-3 text-left">
                <Clock className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                <div className="min-w-0">
                  <p className="text-[13.5px] font-bold text-[#78350F] leading-snug">
                    Money debited but no confirmation?
                  </p>
                  <p className="text-[12.5px] text-[#92400E]/85 leading-relaxed mt-1">
                    Some payments take up to 10 minutes to confirm. We&apos;ll update your booking
                    automatically and notify you.
                  </p>
                </div>
              </div>

              <div className="mt-5 text-center">
                <button
                  type="button"
                  onClick={() =>
                    showToast?.("Support notified for your coaching booking.", "success", "SUPPORT")
                  }
                  className="inline-flex items-center justify-center gap-2 text-[13.5px] font-semibold text-[#1f6b4f] hover:text-[#0f3d2e] cursor-pointer py-1 transition-colors"
                >
                  <MessageCircle className="w-4 h-4 shrink-0" />
                  <span>Contact support</span>
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Sticky Bottom CTA (for Review, Method & Details steps) */}
        {(bookingCheckoutStep === "review" ||
          bookingCheckoutStep === "method" ||
          bookingCheckoutStep === "details") && (
          <div className="px-4 py-3.5 bg-[#f5f1e6] border-t border-[#0f3d2e]/10 shrink-0">
            {bookingCheckoutStep === "review" ? (
              <button
                type="button"
                disabled={!agreedBookingTerms || paying}
                onClick={() => {
                  // Pay Onsite or ₦0 lessons skip Payment Method & Details and confirm immediately
                  if (isOnsiteService || totalDue <= 0) {
                    void handleConfirmAndPay();
                  } else {
                    setBookingCheckoutStep("method");
                  }
                }}
                className="w-full h-13 rounded-full bg-[#0f3d2e] hover:bg-[#1f6b4f] disabled:opacity-50 text-white font-semibold text-[14.5px] flex items-center justify-center gap-2 cursor-pointer transition-all shadow-lg shadow-[#0f3d2e]/15"
              >
                <span>
                  {isOnsiteService
                    ? "Confirm Lesson (Pay Onsite)"
                    : totalDue <= 0
                      ? "Confirm Lesson"
                      : "Continue to Payment"}
                </span>
                <ArrowRight className="w-4 h-4 text-[#c9f26b]" />
              </button>
            ) : bookingCheckoutStep === "method" ? (
              <button
                type="button"
                onClick={() => {
                  if (selectedBookingMethod === "card") {
                    setBookingDetailTab("card");
                  } else {
                    setBookingDetailTab("transfer");
                  }
                  setBookingTransferSeconds(29 * 60 + 41);
                  setBookingCheckoutStep("details");
                }}
                className="w-full h-13 rounded-full bg-[#0f3d2e] hover:bg-[#1f6b4f] text-white font-semibold text-[14.5px] flex items-center justify-center gap-2 cursor-pointer transition-all shadow-lg shadow-[#0f3d2e]/15"
              >
                <span>Continue with {activeProvider.name}</span>
                <ArrowRight className="w-4 h-4 text-[#c9f26b]" />
              </button>
            ) : (
              <button
                type="button"
                disabled={paying}
                onClick={() => void handleConfirmAndPay()}
                className="w-full h-13 rounded-full bg-[#0f3d2e] hover:bg-[#1f6b4f] disabled:opacity-60 text-white font-semibold text-[14.5px] flex items-center justify-center gap-2 cursor-pointer transition-all shadow-lg shadow-[#0f3d2e]/15"
              >
                <span>
                  {bookingDetailTab === "transfer"
                    ? "I've sent the transfer"
                    : bookingDetailTab === "ussd"
                      ? "I've completed USSD payment"
                      : `Pay ${formattedTotal}`}
                </span>
                <ArrowRight className="w-4 h-4 text-[#c9f26b]" />
              </button>
            )}
          </div>
        )}
      </div>
    );
  }

  // ── SCREEN 4: SELECT DATE & TIME ──
  if (view === "select-time" && selectedService) {
    const proName =
      (reschedulingBooking
        ? `${reschedulingBooking.pro?.firstName || ""} ${reschedulingBooking.pro?.lastName || ""}`.trim()
        : "") ||
      (redeemingPack
        ? `${redeemingPack.pro?.firstName || ""} ${redeemingPack.pro?.lastName || ""}`.trim()
        : "") ||
      proProfile?.name ||
      `${proProfile?.firstName || ""} ${proProfile?.lastName || ""}`.trim() ||
      "Club Pro";
    const clubName =
      reschedulingBooking?.club?.name ||
      redeemingPack?.club?.name ||
      proProfile?.club?.name ||
      selectedClub?.name ||
      "";
    const proPhoto =
      proProfile?.profilePhoto ||
      reschedulingBooking?.pro?.profilePhoto ||
      redeemingPack?.pro?.profilePhoto ||
      undefined;

    return (
      <div className="flex-1 flex flex-col bg-[#f5f1e6] text-[#0f3d2e] h-full overflow-hidden">
        <div className="flex-1 overflow-y-auto scrollbar-hide pb-8">
          <header className="flex items-center justify-between px-4 pt-5 pb-3">
            <button
              type="button"
              onClick={() => {
                if (reschedulingBooking || (redeemingPack && !proProfile)) {
                  setRedeemingPack(null);
                  setView("my-lessons");
                } else {
                  setView("pro-profile");
                }
              }}
              className="w-11 h-11 shrink-0 aspect-square rounded-full bg-[#fffdf7] hover:bg-white border border-[#0f3d2e]/15 shadow-2xs grid place-items-center text-[#0f3d2e] active:scale-95 transition-all cursor-pointer"
              aria-label="Back"
            >
              <ArrowLeft className="w-5 h-5 stroke-[2.2]" />
            </button>
            <div className="text-center min-w-0 px-2">
              <h1
                className="font-serif text-[19px] font-bold text-[#0f3d2e]"
                style={{ fontFamily: "'Fraunces', Georgia, Cambria, serif" }}
              >
                {reschedulingBooking ? "Reschedule Lesson" : "Select Time"}
              </h1>
              <p className="text-[11.5px] text-[#0f3d2e]/60 truncate">
                {selectedService.title} · {selectedService.durationMinutes} min
              </p>
            </div>
            <div className="w-10" />
          </header>

          <div className="px-4 mt-2 space-y-5">
            {/* Compact Pro Strip */}
            <div className="rounded-full bg-[#fffdf7] border border-[#0f3d2e]/10 px-3.5 py-2.5 flex items-center justify-between gap-3">
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="w-9 h-9 rounded-full bg-[#0f3d2e] text-white text-[11px] font-bold grid place-items-center overflow-hidden shrink-0">
                  <SmartImage
                    src={proPhoto}
                    alt={proName}
                    className="w-full h-full object-cover"
                    fallback={<span>{getTwoInitials(proName)}</span>}
                  />
                </div>
                <div className="min-w-0">
                  <div className="text-[13.5px] font-bold text-[#0f3d2e] truncate">{proName}</div>
                  <div className="text-[11.5px] text-[#0f3d2e]/55 truncate">{clubName}</div>
                </div>
              </div>
              <span
                className="font-serif text-[16px] font-bold text-[#1f6b4f] shrink-0"
                style={{ fontFamily: "'Fraunces', Georgia, Cambria, serif" }}
              >
                {formatMoney(selectedService.price, selectedService.currency)}
              </span>
            </div>

            {/* 30-Day Date Strip with Smart Scroll Month Header (Inter) & Disabled Unavailable Days */}
            <div>
              <div className="flex items-center justify-between mb-2.5">
                <span className="text-[10.5px] font-bold uppercase tracking-[0.16em] text-[#1f6b4f]">
                  CHOOSE DATE
                </span>
                <span
                  className="font-sans text-[13px] font-semibold text-[#0f3d2e] transition-all"
                  style={{ fontFamily: "'Inter', -apple-system, BlinkMacSystemFont, sans-serif" }}
                >
                  {visibleMonthLabel ||
                    dateOptions.find((d) => d.iso === selectedDateIso)?.monthYearLabel ||
                    dateOptions[0]?.monthYearLabel}
                </span>
              </div>
              <HorizontalScrollRow
                ariaLabel="Choose coaching date"
                scrollStep={216}
                className="gap-2 pb-1"
                onScroll={(e) => {
                  const el = e.currentTarget;
                  // Each card is 64px wide + 8px gap = 72px; detect the leading visible card
                  const idx = Math.max(
                    0,
                    Math.min(dateOptions.length - 1, Math.floor((el.scrollLeft + 28) / 72)),
                  );
                  const nextMonth = dateOptions[idx]?.monthYearLabel;
                  if (nextMonth && nextMonth !== visibleMonthLabel) {
                    setVisibleMonthLabel(nextMonth);
                  }
                }}
              >
                {dateOptions.map((d) => {
                  const isUnavailable = unavailableDates.has(d.iso);
                  const active = !isUnavailable && selectedDateIso === d.iso;
                  return (
                    <button
                      key={d.iso}
                      type="button"
                      disabled={isUnavailable}
                      onClick={() => {
                        if (isUnavailable) return;
                        setSelectedDateIso(d.iso);
                        setVisibleMonthLabel(d.monthYearLabel);
                        setSelectedSlot(null);
                      }}
                      className={`w-[64px] py-2.5 rounded-2xl border flex flex-col items-center justify-center shrink-0 transition-all ${
                        isUnavailable
                          ? "bg-[#ebe6da]/75 border-transparent text-[#0f3d2e]/30 cursor-not-allowed"
                          : active
                            ? "bg-[#0f3d2e] border-[#0f3d2e] text-white shadow-sm cursor-pointer"
                            : "bg-[#fffdf7] border-[#0f3d2e]/10 text-[#0f3d2e] hover:bg-white cursor-pointer"
                      }`}
                    >
                      <span
                        className={`text-[9.5px] font-bold tracking-wider ${
                          isUnavailable
                            ? "text-[#0f3d2e]/30"
                            : active
                              ? "text-[#c9f26b]"
                              : "text-[#0f3d2e]/50"
                        }`}
                      >
                        {d.weekday}
                      </span>
                      <span
                        className={`font-serif text-[18px] font-bold mt-0.5 leading-none ${
                          isUnavailable ? "line-through" : ""
                        }`}
                        style={{ fontFamily: "'Fraunces', Georgia, Cambria, serif" }}
                      >
                        {d.dayNum}
                      </span>
                      <span
                        className={`text-[9px] font-bold tracking-wider mt-1 uppercase ${
                          isUnavailable
                            ? "text-[#0f3d2e]/35"
                            : active
                              ? "text-white/80"
                              : "text-[#1f6b4f]/75"
                        }`}
                      >
                        {isUnavailable ? "OFF" : d.monthShort}
                      </span>
                    </button>
                  );
                })}
              </HorizontalScrollRow>
            </div>

            {/* Available Time Slots */}
            <div>
              <span className="text-[10.5px] font-bold uppercase tracking-[0.16em] text-[#1f6b4f] block mb-2.5">
                AVAILABLE TIME SLOTS
              </span>
              {loadingSlots ? (
                <div className="grid grid-cols-3 gap-2.5 animate-pulse">
                  {[0, 1, 2, 3, 4, 5, 6, 7, 8].map((i) => (
                    <div
                      key={i}
                      className="h-11 rounded-xl bg-[#fffdf7] border border-[#0f3d2e]/10 flex items-center justify-center"
                    >
                      <div className="h-3 w-12 rounded-full bg-[#0f3d2e]/12" />
                    </div>
                  ))}
                </div>
              ) : slots.length === 0 ? (
                <div className="rounded-2xl bg-[#fffdf7] border border-dashed border-[#0f3d2e]/15 p-5 text-center text-[13px] text-[#0f3d2e]/60">
                  No coaching slots available on this date. Try another day.
                </div>
              ) : (
                <div className="grid grid-cols-3 gap-2.5">
                  {slots.map((slot) => {
                    const isSelected = selectedSlot?.startIso === slot.startIso;
                    return (
                      <button
                        key={slot.startIso}
                        type="button"
                        disabled={!slot.available}
                        onClick={() => setSelectedSlot(slot)}
                        className={`h-11 rounded-xl text-[12.5px] font-semibold border transition-all ${
                          !slot.available
                            ? "bg-[#ebe6da] border-transparent text-[#0f3d2e]/35 line-through cursor-not-allowed"
                            : isSelected
                              ? "bg-[#0f3d2e] border-[#0f3d2e] text-white shadow-xs cursor-pointer"
                              : "bg-[#fffdf7] border-[#0f3d2e]/15 text-[#0f3d2e] hover:border-[#0f3d2e]/40 cursor-pointer"
                        }`}
                      >
                        {slot.label}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        </div>

        <div className="px-4 py-3.5 bg-[#f5f1e6] border-t border-[#0f3d2e]/10 shrink-0">
          <button
            type="button"
            disabled={!selectedSlot || paying}
            onClick={() => {
              if (selectedSlot) {
                const isProProposal =
                  Boolean(reschedulingBooking) &&
                  reschedulingBooking?.proId === authenticatedPlayer?.id;
                if (!isProProposal) {
                  const clash = findTournamentClashForDate({
                    lessonDateIso: selectedSlot.startIso,
                    liveTournaments: ctx?.liveTournaments || [],
                    registeredTournamentIds: ctx?.registeredTournamentIds || [],
                  });
                  if (clash) {
                    ctx?.setScheduleClash?.(clash);
                    return;
                  }
                }
              }
              if (reschedulingBooking || redeemingPack) {
                void handleConfirmAndPay();
              } else {
                setBookingCheckoutStep("review");
                setBookingFailureInfo(null);
                setView("confirm-pay");
              }
            }}
            className="w-full h-12 rounded-full bg-[#c9f26b] hover:bg-[#bdf052] disabled:opacity-45 text-[#0f3d2e] font-semibold text-[14px] flex items-center justify-center gap-2 cursor-pointer transition-all"
          >
            <span>
              {reschedulingBooking
                ? paying
                  ? "Rescheduling..."
                  : "Confirm New Time"
                : redeemingPack
                  ? paying
                    ? "Booking Pack Session..."
                    : "Confirm Using Pack Credit"
                  : "Continue to Payment"}
            </span>
            <ArrowRight className="w-4 h-4 stroke-[2.4]" />
          </button>
        </div>
      </div>
    );
  }

  // ── SCREEN 3: PRO PROFILE & SERVICES OFFERED ──
  if (view === "pro-profile") {
    return (
      <div className="flex-1 flex flex-col bg-[#f5f1e6] text-[#0f3d2e] h-full overflow-y-auto scrollbar-hide pb-8">
        <header className="flex items-center justify-between px-4 pt-5 pb-3">
          <button
            type="button"
            onClick={() => setView("club-pros")}
            className="w-11 h-11 shrink-0 aspect-square rounded-full bg-[#fffdf7] hover:bg-white border border-[#0f3d2e]/15 shadow-2xs grid place-items-center text-[#0f3d2e] active:scale-95 transition-all cursor-pointer"
            aria-label="Back"
          >
            <ArrowLeft className="w-5 h-5 stroke-[2.2]" />
          </button>
          <h1
            className="font-serif text-[19px] font-bold text-[#0f3d2e]"
            style={{ fontFamily: "'Fraunces', Georgia, Cambria, serif" }}
          >
            Pro Profile
          </h1>
          <div className="w-10" />
        </header>

        {loadingProfile || !proProfile ? (
          <div className="px-4 mt-3 space-y-5 animate-pulse">
            {/* Dark Forest Pro Hero Skeleton */}
            <div className="rounded-[26px] bg-[#0f3d2e] p-5 space-y-4">
              <div className="flex items-center gap-3.5">
                <div className="w-16 h-16 rounded-full bg-white/15 shrink-0" />
                <div className="flex-1 space-y-2">
                  <div className="h-4 w-24 rounded-full bg-[#c9f26b]/35" />
                  <div className="h-5 w-40 rounded-lg bg-white/25" />
                  <div className="h-3 w-32 rounded-full bg-white/15" />
                </div>
              </div>
              <div className="space-y-1.5">
                <div className="h-3 w-full rounded-full bg-white/15" />
                <div className="h-3 w-4/5 rounded-full bg-white/15" />
              </div>
              <div className="flex gap-2">
                <div className="h-6 w-20 rounded-full bg-white/15" />
                <div className="h-6 w-24 rounded-full bg-white/15" />
                <div className="h-6 w-16 rounded-full bg-white/15" />
              </div>
            </div>
            {/* Services Offered Skeleton */}
            <div className="space-y-3">
              <div className="h-3 w-28 rounded-full bg-[#0f3d2e]/12 ml-1" />
              {[0, 1].map((i) => (
                <div
                  key={i}
                  className="rounded-[22px] bg-[#fffdf7] border border-[#0f3d2e]/10 p-4 space-y-3"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="space-y-2 flex-1">
                      <div className="h-4 w-20 rounded-full bg-[#0f3d2e]/10" />
                      <div className="h-4 w-44 rounded-lg bg-[#0f3d2e]/15" />
                    </div>
                    <div className="h-6 w-16 rounded-full bg-[#0f3d2e]/10" />
                  </div>
                  <div className="h-3 w-5/6 rounded-full bg-[#0f3d2e]/10" />
                  <div className="pt-1 flex items-center justify-between">
                    <div className="h-6 w-24 rounded-lg bg-[#0f3d2e]/15" />
                    <div className="h-9 w-24 rounded-full bg-[#c9f26b]/60" />
                  </div>
                </div>
              ))}
            </div>
          </div>
        ) : (
          <div className="px-4 mt-2 space-y-5">
            {/* Dark Forest Pro Hero Card */}
            <div className="rounded-[26px] bg-[#0f3d2e] text-[#f5f1e6] p-5 shadow-lg shadow-[#0f3d2e]/15">
              <div className="flex items-center gap-3.5">
                <div className="w-16 h-16 rounded-full ring-2 ring-[#c9f26b] overflow-hidden bg-white/15 grid place-items-center font-bold text-[18px] shrink-0">
                  <SmartImage
                    src={proProfile.profilePhoto || undefined}
                    alt={proProfile.name}
                    className="w-full h-full object-cover"
                    fallback={<span>{getTwoInitials(proProfile.name)}</span>}
                  />
                </div>
                <div className="min-w-0">
                  <span className="inline-block px-2.5 py-0.5 rounded-full bg-[#c9f26b] text-[#0f3d2e] text-[9.5px] font-bold uppercase tracking-wider">
                    VERIFIED CLUB PRO
                  </span>
                  <h2
                    className="font-serif text-[21px] font-bold text-white leading-tight mt-1 truncate"
                    style={{ fontFamily: "'Fraunces', Georgia, Cambria, serif" }}
                  >
                    {proProfile.name}
                  </h2>
                  {proProfile.club && (
                    <div className="flex items-center gap-1.5 mt-1 text-[12px] text-white/75">
                      <span className="w-4 h-4 rounded-full bg-white text-[#0f3d2e] text-[8px] font-bold grid place-items-center overflow-hidden shrink-0 p-0.5">
                        <SmartImage
                          src={proProfile.club.logo || undefined}
                          alt={proProfile.club.name}
                          className="w-full h-full object-contain"
                          fallback={<span>{getTwoInitials(proProfile.club.name)}</span>}
                        />
                      </span>
                      <span className="truncate">{proProfile.club.name}</span>
                    </div>
                  )}
                </div>
              </div>

              <TranslatableText
                text={proProfile.proBio}
                className="text-[13px] text-white/75 mt-3.5 leading-relaxed"
                tone="light"
              />

              <div className="border-t border-white/15 mt-4 pt-3.5 grid grid-cols-3 divide-x divide-white/15 text-center">
                <div className="min-w-0 px-1">
                  <div
                    className="font-serif text-[18px] font-bold text-white truncate"
                    style={{ fontFamily: "'Fraunces', Georgia, Cambria, serif" }}
                  >
                    {proProfile.proExperienceYears || 5} yrs
                  </div>
                  <div className="text-[9.5px] font-bold uppercase tracking-wider text-white/55 mt-0.5 truncate">
                    EXPERIENCE
                  </div>
                </div>
                <div className="min-w-0 px-1">
                  <div
                    className="font-serif text-[18px] font-bold text-white truncate"
                    style={{ fontFamily: "'Fraunces', Georgia, Cambria, serif" }}
                  >
                    {proProfile.completedLessonsCount ?? 0}
                  </div>
                  <div className="text-[9.5px] font-bold uppercase tracking-wider text-white/55 mt-0.5 truncate">
                    LESSONS
                  </div>
                </div>
                <div className="min-w-0 px-1">
                  <div
                    className="font-serif text-[18px] font-bold text-white inline-flex items-center justify-center gap-1 max-w-full"
                    style={{ fontFamily: "'Fraunces', Georgia, Cambria, serif" }}
                  >
                    <span className="truncate">
                      {proProfile.reviewCount > 0 && proProfile.averageRating != null
                        ? proProfile.averageRating.toFixed(1)
                        : "Pro"}
                    </span>
                    <Star className="w-3.5 h-3.5 fill-[#c9f26b] text-[#c9f26b] shrink-0" />
                  </div>
                  <div className="text-[9.5px] font-bold uppercase tracking-wider text-white/55 mt-0.5 truncate">
                    {proProfile.reviewCount > 0
                      ? `${proProfile.reviewCount} ${proProfile.reviewCount === 1 ? "REVIEW" : "REVIEWS"}`
                      : "VERIFIED"}
                  </div>
                </div>
              </div>
            </div>

            {/* Self-profile preview notice */}
            {Boolean(authenticatedPlayer?.id && proProfile.id === authenticatedPlayer.id) && (
              <div className="rounded-[18px] bg-[#c9f26b]/35 border border-[#0f3d2e]/12 px-4 py-3 flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <p className="text-[12.5px] font-semibold text-[#0f3d2e]">
                    Previewing your public profile
                  </p>
                  <p className="text-[11.5px] text-[#0f3d2e]/70 mt-0.5">
                    Self-booking is disabled. Players see Select to book.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setProTab("services");
                    openProStudio();
                  }}
                  className="px-3.5 py-1.5 rounded-full bg-[#0f3d2e] hover:bg-[#1f6b4f] text-white text-[11.5px] font-semibold shrink-0 cursor-pointer transition-colors"
                >
                  Pro Studio
                </button>
              </div>
            )}

            {/* 2-Way Segmented Tabs: Services Offered | Student Reviews */}
            <div className="flex rounded-xl bg-[#e8e4d8] border border-[#0f3d2e]/12 p-1 shrink-0">
              <button
                type="button"
                onClick={() => setProProfileTab("services")}
                className={`flex-1 py-2 rounded-lg text-[12.5px] inline-flex items-center justify-center gap-1.5 transition-all cursor-pointer ${
                  proProfileTab === "services"
                    ? "bg-[#0f3d2e] text-white font-semibold shadow-xs"
                    : "text-[#0f3d2e]/65 hover:text-[#0f3d2e] font-medium"
                }`}
              >
                <span>Services Offered</span>
                <span
                  className={`px-1.5 py-0.5 rounded-full text-[10px] font-bold leading-none ${
                    proProfileTab === "services"
                      ? "bg-[#c9f26b] text-[#0f3d2e]"
                      : "bg-[#f5f1e6] text-[#0f3d2e]"
                  }`}
                >
                  {Array.isArray(proProfile.services) ? proProfile.services.length : 0}
                </span>
              </button>
              <button
                type="button"
                onClick={() => setProProfileTab("reviews")}
                className={`flex-1 py-2 rounded-lg text-[12.5px] inline-flex items-center justify-center gap-1.5 transition-all cursor-pointer ${
                  proProfileTab === "reviews"
                    ? "bg-[#0f3d2e] text-white font-semibold shadow-xs"
                    : "text-[#0f3d2e]/65 hover:text-[#0f3d2e] font-medium"
                }`}
              >
                <span>Student Reviews</span>
                <span
                  className={`px-1.5 py-0.5 rounded-full text-[10px] font-bold leading-none ${
                    proProfileTab === "reviews"
                      ? "bg-[#c9f26b] text-[#0f3d2e]"
                      : "bg-[#f5f1e6] text-[#0f3d2e]"
                  }`}
                >
                  {proProfile.reviewCount || (Array.isArray(proProfile.reviews) ? proProfile.reviews.length : 0)}
                </span>
              </button>
            </div>

            {proProfileTab === "services" ? (
            /* Services Offered */
            <div className="space-y-3">
              {Array.isArray(proProfile.services) && proProfile.services.length > 0 ? (
                proProfile.services.map((svc: CoachingServiceItem) => (
                  <div
                    key={svc.id}
                    className="rounded-[22px] bg-[#fffdf7] border border-[#0f3d2e]/10 p-4 shadow-2xs space-y-2.5"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-1 mb-1">
                          <span className="inline-block px-2 py-0.5 rounded-full bg-[#f5f1e6] text-[#1f6b4f] text-[10px] font-semibold">
                            {normalizeServiceCategory(svc.category)}
                          </span>
                          {(svc.sessionCount ?? 1) > 1 && (
                            <span className="inline-block px-2 py-0.5 rounded-full bg-[#c9f26b] text-[#0f3d2e] text-[10px] font-bold">
                              {svc.sessionCount}-Session Pack
                              {svc.packValidityDays === null
                                ? " · No expiry"
                                : svc.packValidityDays
                                  ? ` · Use within ${svc.packValidityDays === 180 ? "6 months" : svc.packValidityDays === 365 ? "1 year" : `${svc.packValidityDays} days`}`
                                  : ""}
                            </span>
                          )}
                          {(svc.maxPlayers ?? 1) > 1 && (
                            <span className="inline-block px-2 py-0.5 rounded-full bg-[#0f3d2e]/10 text-[#0f3d2e] text-[10px] font-semibold">
                              Group · Up to {svc.maxPlayers}
                            </span>
                          )}
                        </div>
                        <TranslatableText
                          text={svc.title}
                          className="font-sans text-[15px] font-semibold text-[#0f3d2e] leading-snug"
                        />
                      </div>
                      <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#f5f1e6] text-[#0f3d2e]/70 text-[11px] font-semibold shrink-0">
                        <Clock className="w-3 h-3" />
                        {svc.durationMinutes} min
                      </span>
                    </div>
                    {svc.description && (
                      <TranslatableText
                        text={svc.description}
                        className="text-[13px] text-[#0f3d2e]/65 leading-relaxed"
                      />
                    )}
                    <div className="pt-1 flex items-center justify-between gap-2">
                      <span
                        className="font-serif text-[20px] font-bold text-[#0f3d2e]"
                        style={{ fontFamily: "'Fraunces', Georgia, Cambria, serif" }}
                      >
                        {formatMoney(svc.price, svc.currency)}
                      </span>
                      {authenticatedPlayer?.id && proProfile.id === authenticatedPlayer.id ? (
                        <button
                          type="button"
                          onClick={() => {
                            setProTab("services");
                            openProStudio();
                          }}
                          className="px-4 py-2 rounded-full bg-[#f5f1e6] hover:bg-[#ebe5d5] border border-[#0f3d2e]/15 text-[#0f3d2e] text-[12.5px] font-semibold inline-flex items-center gap-1.5 cursor-pointer transition-all"
                        >
                          <span>Manage</span>
                          <ArrowRight className="w-3.5 h-3.5 stroke-[2.5]" />
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={() => openSelectTime(svc)}
                          className="px-4 py-2 rounded-full bg-[#c9f26b] hover:bg-[#bdf052] text-[#0f3d2e] text-[12.5px] font-semibold inline-flex items-center gap-1.5 cursor-pointer transition-all"
                        >
                          <span>Select</span>
                          <ArrowRight className="w-3.5 h-3.5 stroke-[2.5]" />
                        </button>
                      )}
                    </div>
                  </div>
                ))
              ) : (
                <div className="rounded-2xl bg-[#fffdf7] border border-dashed border-[#0f3d2e]/15 p-6 text-center text-[13px] text-[#0f3d2e]/60">
                  This Pro has not published any active coaching services yet.
                </div>
              )}
            </div>
            ) : (
            /* Verified Student Reviews */
            <div className="space-y-2.5">
              {Array.isArray(proProfile.reviews) && proProfile.reviews.length > 0 ? (
                proProfile.reviews.map((rev: any) => (
                  <div
                    key={rev.id}
                    className="rounded-[20px] bg-[#fffdf7] border border-[#0f3d2e]/10 p-3.5 space-y-1.5"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[13px] font-bold text-[#0f3d2e] truncate">
                        {rev.playerName}
                      </span>
                      <span className="inline-flex items-center gap-0.5 text-[11.5px] font-bold text-[#0f3d2e]">
                        <Star className="w-3.5 h-3.5 fill-[#c9f26b] text-[#0f3d2e]" />
                        {rev.rating}.0
                      </span>
                    </div>
                    {rev.comment && (
                      <TranslatableText
                        text={rev.comment}
                        className="text-[12.5px] text-[#0f3d2e]/70 leading-relaxed"
                      />
                    )}
                  </div>
                ))
              ) : (
                <div className="rounded-2xl bg-[#fffdf7] border border-dashed border-[#0f3d2e]/15 p-6 text-center text-[13px] text-[#0f3d2e]/60">
                  No verified student reviews yet.
                </div>
              )}
            </div>
            )}
          </div>
        )}
      </div>
    );
  }

  // ── SCREEN 2: CLUB PROFESSIONALS DIRECTORY ──
  if (view === "club-pros" && selectedClub) {
    return (
      <div className="flex-1 flex flex-col bg-[#f5f1e6] text-[#0f3d2e] h-full overflow-y-auto scrollbar-hide pb-8">
        <header className="flex items-center justify-between px-4 pt-5 pb-3">
          <button
            type="button"
            onClick={() => {
              if (myLessonsReturnView === "external") {
                if (typeof goBack === "function") goBack("hub");
                else switchScreen("hub");
              } else {
                setView(myLessonsReturnView || "clubs");
              }
            }}
            className="w-11 h-11 shrink-0 aspect-square rounded-full bg-[#fffdf7] hover:bg-white border border-[#0f3d2e]/15 shadow-2xs grid place-items-center text-[#0f3d2e] active:scale-95 transition-all cursor-pointer"
            aria-label="Back"
          >
            <ArrowLeft className="w-5 h-5 stroke-[2.2]" />
          </button>
          <div className="text-center min-w-0 px-2">
            <h1
              className="font-serif text-[19px] font-bold text-[#0f3d2e] leading-tight"
              style={{ fontFamily: "'Fraunces', Georgia, Cambria, serif" }}
            >
              Club Professionals
            </h1>
            <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-[#1f6b4f] truncate mt-0.5">
              {selectedClub.name}
            </p>
          </div>
          <div className="w-10" />
        </header>

        <div className="px-4 mt-2 space-y-4">
          {/* Selected Club Summary Strip */}
          <div className="rounded-[20px] bg-[#fffdf7] border border-[#0f3d2e]/10 p-3.5 flex items-center gap-3">
            <div className="w-11 h-11 rounded-full bg-white border border-[#0f3d2e]/12 overflow-hidden grid place-items-center font-serif font-bold text-[#0f3d2e] shrink-0 p-1">
              <SmartImage
                src={selectedClub.logo || undefined}
                alt={selectedClub.name}
                className="w-full h-full object-contain"
                fallback={<span>{getTwoInitials(selectedClub.name)}</span>}
              />
            </div>
            <div className="min-w-0">
              <div
                className="font-serif text-[15.5px] font-bold text-[#0f3d2e] truncate"
                style={{ fontFamily: "'Fraunces', Georgia, Cambria, serif" }}
              >
                {selectedClub.name}
              </div>
              <div className="text-[12px] font-medium text-[#1f6b4f]">
                {clubPros.length} Verified {clubPros.length === 1 ? "Pro" : "Pros"} Available
              </div>
            </div>
          </div>

          {/* Coach Search Input */}
          <div className="relative">
            <Search className="w-4 h-4 text-[#0f3d2e]/40 absolute left-4 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={proSearch}
              onChange={(e) => setProSearch(e.target.value)}
              placeholder="Search coaches by name or specialty..."
              className="w-full h-11 pl-11 pr-10 rounded-full bg-white border border-[#0f3d2e]/10 text-[13.5px] text-[#0f3d2e] placeholder:text-[#0f3d2e]/40 focus:outline-none focus:border-[#1f6b4f]"
            />
            {proSearch && (
              <button
                type="button"
                onClick={() => setProSearch("")}
                aria-label="Clear coach search"
                className="w-6 h-6 rounded-full bg-[#f5f1e6] hover:bg-[#ebe6da] text-[#0f3d2e]/70 grid place-items-center absolute right-3 top-1/2 -translate-y-1/2 cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          {/* Specialty Filter Pills (Smart Edge Fade + Breathable Chevron Cue + Peek) */}
          <HorizontalScrollRow
            ariaLabel="Filter pros by specialty"
            scrollStep={150}
            className="gap-1.5 pb-0.5"
          >
            {SPECIALTY_FILTERS.map((spec) => {
              const active = specialtyFilter === spec;
              return (
                <button
                  key={spec}
                  type="button"
                  onClick={() => setSpecialtyFilter(spec)}
                  className={`px-3 py-1.5 rounded-full text-[12px] font-semibold shrink-0 border transition-all cursor-pointer ${
                    active
                      ? "bg-[#0f3d2e] border-[#0f3d2e] text-white"
                      : "bg-[#fffdf7] border-[#0f3d2e]/12 text-[#0f3d2e]/75 hover:bg-white"
                  }`}
                >
                  {spec}
                </button>
              );
            })}
          </HorizontalScrollRow>

          {/* Pro Cards */}
          {(() => {
            const q = proSearch.trim().toLowerCase();
            const filteredClubPros = q
              ? clubPros.filter((p) => {
                  const specs = Array.isArray(p.proSpecialties)
                    ? p.proSpecialties.join(" ").toLowerCase()
                    : "";
                  return (
                    String(p.name || "").toLowerCase().includes(q) ||
                    String(p.proBio || "").toLowerCase().includes(q) ||
                    specs.includes(q)
                  );
                })
              : clubPros;
            if (loadingPros) {
              return (
                <div className="space-y-3 animate-pulse">
                  {[0, 1, 2].map((i) => (
                    <div
                      key={i}
                      className="rounded-[24px] bg-[#fffdf7] border border-[#0f3d2e]/10 p-4 space-y-3"
                    >
                      <div className="flex items-start gap-3">
                        <div className="w-14 h-14 rounded-full bg-[#0f3d2e]/12 shrink-0" />
                        <div className="flex-1 space-y-2 pt-0.5">
                          <div className="flex items-center gap-2">
                            <div className="h-4 w-32 rounded-lg bg-[#0f3d2e]/15" />
                            <div className="h-4 w-20 rounded-full bg-[#c9f26b]/60" />
                          </div>
                          <div className="h-3 w-40 rounded-full bg-[#0f3d2e]/10" />
                          <div className="flex gap-1.5 pt-0.5">
                            <div className="h-5 w-16 rounded-full bg-[#0f3d2e]/8" />
                            <div className="h-5 w-20 rounded-full bg-[#0f3d2e]/8" />
                          </div>
                        </div>
                      </div>
                      <div className="border-t border-[#0f3d2e]/8 pt-3 flex items-center justify-between">
                        <div className="h-5 w-28 rounded-lg bg-[#0f3d2e]/12" />
                        <div className="h-9 w-20 rounded-full bg-[#0f3d2e]/18" />
                      </div>
                    </div>
                  ))}
                </div>
              );
            }
            if (filteredClubPros.length === 0) {
              return (
                <div className="py-10 text-center">
                  <div className="w-[100px] h-[100px] rounded-[32px] bg-[#c9f26b]/35 grid place-items-center mx-auto mb-4">
                    <div className="w-[76px] h-[76px] rounded-[24px] bg-[#c9f26b] border border-[#0f3d2e]/10 grid place-items-center text-[#0f3d2e]">
                      <Star className="w-8 h-8" />
                    </div>
                  </div>
                  <h3
                    className="font-serif text-[20px] font-bold text-[#0f3d2e]"
                    style={{ fontFamily: "'Fraunces', Georgia, Cambria, serif" }}
                  >
                    No verified pros found
                  </h3>
                  <p className="text-[13px] text-[#0f3d2e]/60 mt-1.5 max-w-[250px] mx-auto">
                    {q
                      ? `No coaches matching "${proSearch.trim()}" at ${selectedClub.name}.`
                      : `No verified club professionals match this filter at ${selectedClub.name} yet.`}
                  </p>
                  {q && (
                    <button
                      type="button"
                      onClick={() => setProSearch("")}
                      className="mt-4 px-4 py-2 rounded-full bg-[#0f3d2e] text-white text-[12px] font-semibold cursor-pointer hover:bg-[#1f6b4f] transition-colors"
                    >
                      Clear Search
                    </button>
                  )}
                </div>
              );
            }
            return (
              <div className="space-y-3">
                {filteredClubPros.map((pro) => (
                <div
                  key={pro.id}
                  className="rounded-[24px] bg-[#fffdf7] border border-[#0f3d2e]/10 p-4 shadow-2xs space-y-3"
                >
                  <div className="flex items-start gap-3">
                    <div className="relative shrink-0">
                      <div className="w-14 h-14 rounded-full bg-[#0f3d2e] text-white font-bold text-[15px] grid place-items-center overflow-hidden">
                        <SmartImage
                          src={pro.profilePhoto || undefined}
                          alt={pro.name}
                          className="w-full h-full object-cover"
                          fallback={<span>{getTwoInitials(pro.name)}</span>}
                        />
                      </div>
                      <span className="absolute -bottom-0.5 -right-0.5 w-5 h-5 rounded-full bg-[#c9f26b] border-2 border-[#fffdf7] grid place-items-center text-[#0f3d2e]">
                        <Check className="w-3 h-3 stroke-[3]" />
                      </span>
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2 flex-wrap">
                        <h3
                          className="font-serif text-[17px] font-bold text-[#0f3d2e] truncate"
                          style={{ fontFamily: "'Fraunces', Georgia, Cambria, serif" }}
                        >
                          {pro.name}
                        </h3>
                        {pro.isFeaturedPro && (
                          <span className="px-2 py-0.5 rounded-full bg-[#0f3d2e] text-[#c9f26b] text-[9.5px] font-bold uppercase tracking-wider inline-flex items-center gap-1">
                            ★ FEATURED PRO
                          </span>
                        )}
                        <span className="px-2 py-0.5 rounded-full bg-[#c9f26b] text-[#0f3d2e] text-[9.5px] font-bold uppercase tracking-wider">
                          VERIFIED PRO
                        </span>
                        {authenticatedPlayer?.id === pro.id && (
                          <span className="px-2 py-0.5 rounded-full bg-[#0f3d2e] text-[#c9f26b] text-[9.5px] font-bold uppercase tracking-wider">
                            YOU
                          </span>
                        )}
                      </div>
                      <p className="text-[12px] text-[#0f3d2e]/60 mt-0.5 truncate">
                        {pro.proTourId ? `${pro.proTourId} · ` : ""}
                        {pro.proExperienceYears ? `${pro.proExperienceYears} yrs · ` : ""}
                        {pro.clubName}
                      </p>
                      {pro.proSpecialties.length > 0 && (
                        <div className="flex flex-wrap gap-1.5 mt-2">
                          {pro.proSpecialties.slice(0, 3).map((tag) => (
                            <span
                              key={tag}
                              className="px-2.5 py-0.5 rounded-full bg-[#f5f1e6] text-[#0f3d2e]/75 text-[11px] font-medium"
                            >
                              {tag}
                            </span>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>

                  <div className="border-t border-[#0f3d2e]/8 pt-3 flex items-center justify-between gap-2">
                    <span
                      className="font-serif text-[16px] font-bold text-[#1f6b4f] whitespace-nowrap"
                      style={{ fontFamily: "'Fraunces', Georgia, Cambria, serif" }}
                    >
                      {pro.startingPrice !== null
                        ? `From ${formatMoney(pro.startingPrice, pro.currency)}`
                        : "Contact for rates"}
                    </span>
                    <button
                      type="button"
                      onClick={() => openProProfile(pro.id)}
                      className="px-4 py-2 rounded-full bg-[#0f3d2e] hover:bg-[#1f6b4f] text-white text-[12px] font-semibold inline-flex items-center gap-1.5 cursor-pointer transition-all shrink-0"
                    >
                      <span>{authenticatedPlayer?.id === pro.id ? "Preview" : "View"}</span>
                      <ArrowRight className="w-3.5 h-3.5 text-[#c9f26b]" />
                    </button>
                  </div>
                </div>
              ))}
              </div>
            );
          })()}
        </div>
      </div>
    );
  }

  // ── SCREEN 7: MY LESSONS (UNIFIED: STUDENT BOOKINGS + PRO TEACHING BOOKINGS) ──
  if (view === "my-lessons") {
    const isTeachingBooking = (b: CoachingBookingItem) =>
      Boolean(b.isTeaching || (authenticatedPlayer?.id && b.proId === authenticatedPlayer.id));
    const hasTeachingAny = isVerifiedPro || myBookings.some(isTeachingBooking);
    const roleFiltered = myBookings.filter((b) => {
      if (lessonsRoleFilter === "teaching") return isTeachingBooking(b);
      if (lessonsRoleFilter === "booked") return !isTeachingBooking(b);
      return true;
    });
    const upcoming = roleFiltered
      .filter((b) => b.status === "CONFIRMED")
      .sort(
        (a, b) =>
          new Date(a.scheduledStart).getTime() - new Date(b.scheduledStart).getTime(),
      );
    const completed = roleFiltered
      .filter((b) => b.status !== "CONFIRMED")
      .sort(
        (a, b) =>
          new Date(b.scheduledStart).getTime() - new Date(a.scheduledStart).getTime(),
      );
    const list = lessonsTab === "upcoming" ? upcoming : completed;

    return (
      <div className="flex-1 flex flex-col bg-[#f5f1e6] text-[#0f3d2e] h-full overflow-hidden">
        {/* Static Header (UX Pilot) */}
        <header className="shrink-0 px-4 pt-3 pb-3 flex items-center gap-3">
          <button
            type="button"
            onClick={() => {
              if (myLessonsReturnView === "external") {
                if (typeof goBack === "function") goBack("hub");
                else switchScreen("hub");
              } else {
                setView(myLessonsReturnView || "clubs");
              }
            }}
            className="w-9 h-9 shrink-0 aspect-square rounded-full bg-[#fffdf7] hover:bg-white border border-[#0f3d2e]/10 flex items-center justify-center text-[#0f3d2e] active:scale-95 transition-all cursor-pointer"
            aria-label="Back"
          >
            <ArrowLeft className="w-4 h-4 stroke-[2.2]" />
          </button>
          <h1 className="flex-1 text-center font-sans text-[16px] font-bold text-[#0f3d2e] truncate">
            My Lessons
          </h1>
          <button
            type="button"
            onClick={() => setView("clubs")}
            className="inline-flex items-center gap-1.5 h-9 bg-[#0f3d2e] hover:bg-[#1f6b4f] text-white text-[12px] font-medium pl-2 pr-3 rounded-full cursor-pointer active:scale-95 transition-all shrink-0"
          >
            <span className="w-[18px] h-[18px] rounded-full bg-[#c9f26b] grid place-items-center shrink-0">
              <SolidPlusIcon className="w-3 h-3 text-[#0f3d2e]" />
            </span>
            <span>Book</span>
          </button>
        </header>

        {/* Static Segmented Tabs (UX Pilot) */}
        <nav className="shrink-0 px-4 pb-3" role="tablist" aria-label="Lessons filter">
          <div className="grid grid-cols-2 gap-1 p-1 rounded-xl bg-[#fffdf7] border border-[#0f3d2e]/10">
            <button
              type="button"
              role="tab"
              aria-selected={lessonsTab === "upcoming"}
              onClick={() => setLessonsTab("upcoming")}
              className={`h-8 rounded-lg text-[12.5px] font-semibold flex items-center justify-center transition-all cursor-pointer ${
                lessonsTab === "upcoming"
                  ? "bg-[#0f3d2e] text-white shadow-sm"
                  : "text-[#0f3d2e]/65 hover:text-[#0f3d2e]"
              }`}
            >
              Upcoming{upcoming.length > 0 ? ` (${upcoming.length})` : ""}
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={lessonsTab === "completed"}
              onClick={() => setLessonsTab("completed")}
              className={`h-8 rounded-lg text-[12.5px] font-semibold flex items-center justify-center transition-all cursor-pointer ${
                lessonsTab === "completed"
                  ? "bg-[#0f3d2e] text-white shadow-sm"
                  : "text-[#0f3d2e]/65 hover:text-[#0f3d2e]"
              }`}
            >
              Completed{completed.length > 0 ? ` (${completed.length})` : ""}
            </button>
          </div>
        </nav>

        <div className="flex-1 min-h-0 overflow-y-auto scrollbar-hide px-4 pb-6 space-y-2.5">
          {/* Role Filter Pill for Verified Pros (All · Coaching · Booked) */}
          {hasTeachingAny && (
            <div className="flex items-center gap-1.5">
              {(
                [
                  { id: "all", label: "All" },
                  { id: "teaching", label: "Coaching" },
                  { id: "booked", label: "Booked" },
                ] as const
              ).map((rf) => {
                const active = lessonsRoleFilter === rf.id;
                return (
                  <button
                    key={rf.id}
                    type="button"
                    onClick={() => setLessonsRoleFilter(rf.id)}
                    className={`px-3.5 py-1.5 rounded-full text-[12px] font-semibold transition-all cursor-pointer ${
                      active
                        ? "bg-[#c9f26b] text-[#0f3d2e] border border-[#0f3d2e]/12"
                        : "bg-[#fffdf7] text-[#0f3d2e]/65 border border-[#0f3d2e]/10 hover:text-[#0f3d2e]"
                    }`}
                  >
                    {rf.label}
                  </button>
                );
              })}
            </div>
          )}

          {/* Active Multi-Session Lesson Packs */}
          {myPacks.filter((p) => !p.isExpired && p.remainingSessions > 0).length > 0 && (
            <div className="space-y-2">
              <span className="text-[10.5px] font-bold uppercase tracking-[0.16em] text-[#1f6b4f] block px-1">
                ACTIVE LESSON PACKS
              </span>
              {myPacks
                .filter((p) => !p.isExpired && p.remainingSessions > 0)
                .map((pack) => (
                  <div
                    key={pack.id}
                    className="rounded-[20px] bg-[#0f3d2e] text-white p-3.5 flex items-center justify-between gap-3"
                  >
                    <div className="min-w-0">
                      <p className="text-[13px] font-bold truncate">{pack.service.title}</p>
                      <p className="text-[11.5px] text-[#c9f26b] font-semibold mt-0.5">
                        {pack.remainingSessions} of {pack.totalSessions} sessions left · Pro{" "}
                        {pack.pro.firstName || "Coach"}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        setRedeemingPack(pack);
                        openSelectTime({
                          id: pack.service.id,
                          proId: pack.proId,
                          clubId: pack.clubId,
                          title: pack.service.title,
                          category: pack.service.category || "Full Swing",
                          durationMinutes: pack.service.durationMinutes,
                          price: 0,
                          currency: pack.service.currency || "NGN",
                          isActive: true,
                        });
                      }}
                      className="px-3.5 py-2 rounded-full bg-[#c9f26b] hover:bg-[#bdf052] text-[#0f3d2e] text-[11.5px] font-bold shrink-0 cursor-pointer"
                    >
                      Book Next
                    </button>
                  </div>
                ))}
            </div>
          )}

          {loadingMyBookings ? (
            <div className="space-y-2.5 animate-pulse">
              {[0, 1, 2].map((i) => (
                <div
                  key={i}
                  className="rounded-[18px] bg-[#fffdf7] border border-[#0f3d2e]/10 p-3.5 space-y-3"
                >
                  <div className="flex items-start gap-3">
                    <div className="w-11 h-11 rounded-xl bg-[#0f3d2e]/10 shrink-0" />
                    <div className="space-y-2 flex-1">
                      <div className="h-3.5 w-32 rounded-lg bg-[#0f3d2e]/15" />
                      <div className="h-3 w-24 rounded-full bg-[#0f3d2e]/10" />
                    </div>
                  </div>
                  <div className="h-9 w-full rounded-xl bg-[#0f3d2e]/8" />
                </div>
              ))}
            </div>
          ) : list.length === 0 ? (
            <div className="py-10 text-center">
              <div className="w-[100px] h-[100px] rounded-[32px] bg-[#c9f26b]/35 grid place-items-center mx-auto mb-4">
                <div className="w-[76px] h-[76px] rounded-[24px] bg-[#c9f26b] border border-[#0f3d2e]/10 grid place-items-center text-[#0f3d2e]">
                  <Clock className="w-8 h-8" />
                </div>
              </div>
              <h3 className="font-sans text-[18px] font-bold text-[#0f3d2e]">
                No {lessonsTab} lessons yet
              </h3>
              <p className="text-[13px] text-[#0f3d2e]/60 mt-1.5">
                Book a session with a verified Club Pro to see it here.
              </p>
            </div>
          ) : (
            <div className="space-y-2.5">
              {list.map((b) => {
                const isTeaching = isTeachingBooking(b);
                const dt = new Date(b.scheduledStart);
                const month = MONTH_SHORT[dt.getMonth()];
                const day = String(dt.getDate()).padStart(2, "0");
                const time = dt.toLocaleTimeString("en-US", {
                  hour: "numeric",
                  minute: "2-digit",
                });
                const proName =
                  `${b.pro?.firstName || ""} ${b.pro?.lastName || ""}`.trim() || "Club Pro";

                if (isTeaching) {
                  const playerName =
                    `${b.player?.firstName || ""} ${b.player?.lastName || ""}`.trim() || "Player";
                  const datePart = dt.toLocaleDateString("en-US", {
                    weekday: "short",
                    month: "short",
                    day: "numeric",
                  });
                  const dtSummary = `${datePart} · ${time}`;
                  const isCancelledStatus =
                    b.status === "CANCELLED" || b.status === "NO_SHOW";
                  return (
                    <article
                      key={b.id}
                      className="rounded-[18px] bg-[#fffdf7] border border-[#0f3d2e]/10 p-3.5 space-y-3"
                    >
                      {/* Compact Top Row (UX Pilot) */}
                      <div className="flex items-start gap-3">
                        <div className="w-11 h-11 shrink-0 rounded-xl bg-[#0f3d2e] text-[#c9f26b] text-[13px] font-bold flex items-center justify-center overflow-hidden">
                          <SmartImage
                            src={b.player?.profilePhoto || undefined}
                            alt={playerName}
                            className="w-full h-full object-cover"
                            fallback={<span>{getTwoInitials(playerName)}</span>}
                          />
                        </div>
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center justify-between gap-2">
                            <span className="px-1.5 py-0.5 rounded-md bg-[#0f3d2e] text-white text-[9px] font-bold tracking-wider">
                              COACHING
                            </span>
                            <span
                              className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[9.5px] font-bold tracking-wide whitespace-nowrap ${
                                isCancelledStatus
                                  ? "bg-rose-50 text-rose-600"
                                  : "bg-[#c9f26b] text-[#0f3d2e]"
                              }`}
                            >
                              {b.status === "CONFIRMED" && (
                                <CheckCircle2 className="w-2.5 h-2.5 shrink-0" />
                              )}
                              <span>{String(b.status || "").replace(/_/g, " ")}</span>
                            </span>
                          </div>
                          <p className="mt-1 font-sans text-[15px] font-semibold leading-tight text-[#0f3d2e] truncate">
                            {playerName}
                          </p>
                          <p className="text-[12px] text-[#0f3d2e]/60 truncate">
                            {b.service?.title} · {b.durationMinutes || b.service?.durationMinutes || 60} min
                          </p>
                        </div>
                      </div>

                      {b.status === "CONFIRMED" ? (
                        <>
                          {/* Full-width Date/Time Row (UX Pilot Upcoming) */}
                          <div className="flex items-center gap-2 rounded-xl bg-[#f5f1e6] px-3 py-2 text-[12.5px] font-semibold text-[#0f3d2e]">
                            <Calendar className="w-3.5 h-3.5 text-[#1f6b4f] shrink-0" />
                            <span className="truncate">{dtSummary}</span>
                          </div>

                          {(() => {
                            const hasStarted = Date.now() >= dt.getTime();
                            if (!hasStarted) {
                              return (
                                <div className="grid grid-cols-2 gap-2">
                                  <button
                                    type="button"
                                    onClick={() =>
                                      openSelectTime(
                                        {
                                          id: b.service.id,
                                          proId: b.proId,
                                          clubId: b.clubId,
                                          title: b.service.title,
                                          category: b.service.category || "SWING",
                                          durationMinutes: b.durationMinutes,
                                          price: b.grossAmount,
                                          currency: b.currency,
                                          isActive: true,
                                        },
                                        b,
                                      )
                                    }
                                    className="h-9 rounded-full bg-[#0f3d2e] hover:bg-[#0b3024] text-white text-[12.5px] font-semibold flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
                                  >
                                    <CalendarDaysIcon className="w-3.5 h-3.5 text-[#c9f26b] shrink-0" />
                                    <span>Reschedule</span>
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setConfirmSheet({
                                        tone: "danger",
                                        title: "Cancel & Refund Lesson?",
                                        description: `Cancel "${b.service?.title}" with ${playerName}? The player will be notified and their payment marked for refund.`,
                                        summary: `${playerName} · ${dtSummary}`,
                                        confirmLabel: "Cancel & Refund",
                                        onConfirm: async () => {
                                          await coachingApi.cancelBooking(
                                            b.id,
                                            "Cancelled by Pro",
                                            token,
                                          );
                                          showToast?.(
                                            "Lesson cancelled & player notified",
                                            "success",
                                            "CANCELLED",
                                          );
                                          await loadMyLessons(true);
                                        },
                                      });
                                    }}
                                    className="h-9 rounded-full bg-rose-50 hover:bg-rose-100 text-rose-600 text-[12.5px] font-semibold cursor-pointer transition-colors"
                                  >
                                    Cancel &amp; Refund
                                  </button>
                                </div>
                              );
                            }
                            return (
                              <div className="grid grid-cols-2 gap-2">
                                <button
                                  type="button"
                                  onClick={() => {
                                    setConfirmSheet({
                                      tone: "primary",
                                      title: "Mark Lesson Completed?",
                                      description: `Confirm that your session "${b.service?.title}" with ${playerName} has been completed. Your net earnings will move to Available Balance for payout.`,
                                      summary: `${playerName} · ${dtSummary}`,
                                      confirmLabel: "Confirm Completed",
                                      onConfirm: async () => {
                                        await coachingApi.markBookingCompleted(b.id, token);
                                        showToast?.("Lesson marked completed", "success", "COMPLETED");
                                        await Promise.all([loadMyLessons(true), loadProPayouts()]);
                                      },
                                    });
                                  }}
                                  className="h-9 rounded-full bg-[#0f3d2e] hover:bg-[#0b3024] text-white text-[12.5px] font-semibold cursor-pointer transition-colors"
                                >
                                  Mark Completed
                                </button>
                                <button
                                  type="button"
                                  onClick={() => {
                                    setConfirmSheet({
                                      tone: "danger",
                                      title: "Mark Student No-Show?",
                                      description: `Confirm that ${playerName} did not attend "${b.service?.title}". Your net earnings will still move to Available Balance.`,
                                      summary: `${playerName} · ${dtSummary}`,
                                      confirmLabel: "Confirm No-Show",
                                      onConfirm: async () => {
                                        await coachingApi.markBookingNoShow(b.id, undefined, token);
                                        showToast?.("Marked as No-Show", "success", "NO-SHOW");
                                        await Promise.all([loadMyLessons(true), loadProPayouts()]);
                                      },
                                    });
                                  }}
                                  className="h-9 rounded-full bg-amber-50 hover:bg-amber-100 text-amber-800 border border-amber-200 text-[12.5px] font-semibold cursor-pointer"
                                >
                                  No-Show
                                </button>
                              </div>
                            );
                          })()}

                          <button
                            type="button"
                            onClick={() => {
                              setNotesModalBooking(b);
                              setCoachNotesDraft(b.coachNotes || "");
                            }}
                            className="w-full h-7 text-[11.5px] font-semibold text-[#1f6b4f] hover:text-[#0f3d2e] transition-colors cursor-pointer"
                          >
                            {b.coachNotes ? "Edit lesson notes & drills" : "+ Lesson notes & drills"}
                          </button>
                        </>
                      ) : (
                        /* Compact Completed / Past Bottom Row (UX Pilot Completed) */
                        <div className="flex items-center gap-2">
                          <div className="flex-1 min-w-0 flex items-center gap-2 rounded-xl bg-[#f5f1e6] px-3 py-2 text-[12.5px] font-semibold text-[#0f3d2e]">
                            <Calendar className="w-3.5 h-3.5 text-[#1f6b4f] shrink-0" />
                            <span className="truncate">{dtSummary}</span>
                          </div>
                          {b.status === "COMPLETED" && (
                            <button
                              type="button"
                              onClick={() => {
                                setNotesModalBooking(b);
                                setCoachNotesDraft(b.coachNotes || "");
                              }}
                              className="h-9 shrink-0 px-3.5 rounded-xl bg-white border border-[#0f3d2e]/15 text-[12px] font-semibold text-[#0f3d2e] flex items-center gap-1.5 hover:border-[#1f6b4f] transition-colors cursor-pointer"
                            >
                              <Pencil className="w-3 h-3 text-[#1f6b4f] shrink-0" />
                              <span>Notes &amp; drills</span>
                            </button>
                          )}
                        </div>
                      )}
                    </article>
                  );
                }

                return (
                  <div
                    key={b.id}
                    className="rounded-[22px] bg-[#fffdf7] border border-[#0f3d2e]/10 p-4 shadow-2xs space-y-3"
                  >
                    <div className="flex gap-3">
                      <div className="w-14 rounded-2xl bg-[#0f3d2e] text-white flex flex-col items-center justify-center py-2.5 shrink-0">
                        <span className="text-[9.5px] font-bold tracking-wider text-[#c9f26b]">
                          {month}
                        </span>
                        <span
                          className="font-serif text-[22px] font-bold leading-none mt-1"
                          style={{ fontFamily: "'Fraunces', Georgia, Cambria, serif" }}
                        >
                          {day}
                        </span>
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="flex items-start justify-between gap-2">
                          <h3
                            className="font-serif text-[16px] font-bold text-[#0f3d2e] leading-snug truncate"
                            style={{ fontFamily: "'Fraunces', Georgia, Cambria, serif" }}
                          >
                            {b.service?.title}
                          </h3>
                          <span className="px-2 py-0.5 rounded-full bg-[#c9f26b] text-[#0f3d2e] text-[9.5px] font-bold uppercase shrink-0">
                            {String(b.status || "").replace(/_/g, " ")}
                          </span>
                        </div>
                        <p className="text-[12.5px] text-[#0f3d2e]/65 truncate mt-1">
                          {proName} · {b.club?.name}
                        </p>
                        <p className="text-[12px] text-[#1f6b4f] font-medium mt-1 inline-flex items-center gap-1">
                          <Clock className="w-3.5 h-3.5" />
                          {time} · {b.durationMinutes} min
                        </p>
                      </div>
                    </div>

                    {b.coachNotes && (
                      <div className="rounded-[16px] bg-[#f5f1e6] border border-[#0f3d2e]/10 px-3.5 py-2.5 space-y-1">
                        <span className="text-[10px] font-bold uppercase tracking-[0.12em] text-[#1f6b4f] block">
                          COACH NOTES &amp; DRILLS
                        </span>
                        <TranslatableText
                          text={b.coachNotes}
                          className="text-[12.5px] text-[#0f3d2e]/80 leading-relaxed whitespace-pre-line"
                        />
                      </div>
                    )}

                    <div className="border-t border-[#0f3d2e]/8 pt-3 grid grid-cols-2 gap-2.5">
                      {b.canReschedule ? (
                        <button
                          type="button"
                          onClick={() =>
                            openSelectTime(
                              {
                                id: b.service.id,
                                proId: b.proId,
                                clubId: b.clubId,
                                title: b.service.title,
                                category: b.service.category || "SWING",
                                durationMinutes: b.durationMinutes,
                                price: b.grossAmount,
                                currency: b.currency,
                                isActive: true,
                              },
                              b,
                            )
                          }
                          className="h-9 rounded-full bg-[#f5f1e6] hover:bg-[#ebe5d5] text-[#0f3d2e] text-[12px] font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer"
                        >
                          <RefreshCw className="w-3.5 h-3.5" />
                          <span>Reschedule</span>
                        </button>
                      ) : (
                        <div className="h-9 rounded-full bg-[#f5f1e6]/70 text-[#0f3d2e]/45 text-[11.5px] font-semibold inline-flex items-center justify-center gap-1">
                          <Lock className="w-3 h-3" />
                          <span>Locked (&lt;{b.rescheduleCutoffHours ?? 24}h)</span>
                        </div>
                      )}
                      <button
                        type="button"
                        onClick={() => {
                          setConfirmedBooking(b);
                          setView("confirmed");
                        }}
                        className="h-9 px-3 min-w-0 overflow-hidden rounded-full bg-white border border-[#0f3d2e]/15 text-[#0f3d2e] text-[12px] font-semibold cursor-pointer hover:bg-[#f5f1e6] truncate"
                      >
                        View Receipt
                      </button>
                      {b.status === "COMPLETED" && !b.review && (
                        <button
                          type="button"
                          onClick={() => {
                            setReviewModalBooking(b);
                            setReviewRating(5);
                            setReviewComment("");
                          }}
                          className="h-9 px-3 min-w-0 overflow-hidden rounded-full bg-[#c9f26b] hover:bg-[#bdf052] text-[#0f3d2e] text-[12px] font-bold inline-flex items-center justify-center gap-1 cursor-pointer"
                        >
                          <Star className="w-3.5 h-3.5 shrink-0 fill-[#0f3d2e]" />
                          <span className="truncate">Rate Lesson</span>
                        </button>
                      )}
                      {b.status === "COMPLETED" && b.review && (
                        <div className="h-9 px-3 min-w-0 overflow-hidden rounded-full bg-[#f5f1e6] text-[#0f3d2e] text-[11.5px] font-semibold inline-flex items-center justify-center gap-1">
                          <Star className="w-3.5 h-3.5 shrink-0 fill-[#c9f26b] text-[#0f3d2e]" />
                          <span className="truncate">Rated {b.review.rating}/5</span>
                        </div>
                      )}
                      {b.canDispute && (
                        <button
                          type="button"
                          onClick={() => {
                            setDisputeModalBooking(b);
                            setDisputeReasonDraft("");
                          }}
                          className="h-9 rounded-full bg-rose-50 hover:bg-rose-100 text-rose-700 text-[12px] font-semibold cursor-pointer"
                        >
                          Report Issue
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Coach Post-Lesson Notes & Drills Sheet (for Teaching cards in My Lessons) */}
        {notesModalBooking && (
          <div
            className="absolute inset-0 z-50 bg-[#0F172A]/50 backdrop-blur-[2px] flex flex-col justify-end"
            onClick={() => setNotesModalBooking(null)}
          >
            <div
              className="w-full max-w-[560px] mx-auto rounded-t-[28px] bg-[#f5f1e6] border-t border-[#0f3d2e]/12 p-5 space-y-4 shadow-2xl"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="w-10 h-1 rounded-full bg-[#0f3d2e]/15 mx-auto" />
              <div className="flex items-center justify-between">
                <h3
                  className="font-serif text-[20px] font-bold text-[#0f3d2e]"
                  style={{ fontFamily: "'Fraunces', Georgia, Cambria, serif" }}
                >
                  Lesson Notes &amp; Drills
                </h3>
                <button
                  type="button"
                  onClick={() => setNotesModalBooking(null)}
                  className="w-8 h-8 rounded-full bg-white border border-[#0f3d2e]/12 grid place-items-center text-[#0f3d2e] cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <textarea
                rows={4}
                value={coachNotesDraft}
                onChange={(e) => setCoachNotesDraft(e.target.value)}
                placeholder="Write swing thoughts, drills, or practice plan for your student..."
                className="w-full rounded-2xl bg-white border border-[#0f3d2e]/12 p-3 text-[13.5px] text-[#0f3d2e] focus:outline-none focus:border-[#1f6b4f]"
              />
              <button
                type="button"
                disabled={savingCoachNotes}
                onClick={async () => {
                  setSavingCoachNotes(true);
                  try {
                    await coachingApi.saveCoachNotes(
                      notesModalBooking.id,
                      coachNotesDraft.trim(),
                      token,
                    );
                    showToast?.("Lesson notes shared with student", "success", "NOTES SAVED");
                    setNotesModalBooking(null);
                    await loadMyLessons(true);
                  } catch (e: any) {
                    showToast?.(e?.message || "Could not save notes", "error", "ERROR");
                  } finally {
                    setSavingCoachNotes(false);
                  }
                }}
                className="w-full h-12 rounded-full bg-[#0f3d2e] hover:bg-[#1f6b4f] text-white font-semibold text-[14px] cursor-pointer disabled:opacity-50"
              >
                {savingCoachNotes ? "Saving..." : "Save & Share Notes"}
              </button>
            </div>
          </div>
        )}

        {/* Confirmation Sheet (for Cancel & Refund / Complete / No-Show inside My Lessons) */}
        {confirmSheet && (
          <div
            className="absolute inset-0 z-[60] bg-[#0f3d2e]/55 backdrop-blur-[2px] flex flex-col justify-end"
            onClick={() => !confirmingSheet && setConfirmSheet(null)}
          >
            <div
              className="w-full max-w-[560px] mx-auto bg-[#f5f1e6] rounded-t-[28px] px-5 pt-3 pb-6 space-y-4 border-t border-[#0f3d2e]/15 animate-in slide-in-from-bottom duration-200"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="w-10 h-1 rounded-full bg-[#0f3d2e]/20 mx-auto" />
              <div className="text-center pt-1">
                <div
                  className={`w-[72px] h-[72px] rounded-[24px] grid place-items-center mx-auto mb-3.5 ${
                    confirmSheet.tone === "danger" ? "bg-rose-100" : "bg-[#c9f26b]/35"
                  }`}
                >
                  <div
                    className={`w-[54px] h-[54px] rounded-[18px] border grid place-items-center ${
                      confirmSheet.tone === "danger"
                        ? "bg-rose-500 border-rose-600/20 text-white"
                        : "bg-[#c9f26b] border-[#0f3d2e]/10 text-[#0f3d2e]"
                    }`}
                  >
                    {confirmSheet.tone === "danger" ? (
                      <Trash2 className="w-6 h-6" />
                    ) : (
                      <Check className="w-6 h-6 stroke-[2.6]" />
                    )}
                  </div>
                </div>
                <h3
                  className="font-serif text-[20px] font-bold text-[#0f3d2e] leading-snug"
                  style={{ fontFamily: "'Fraunces', Georgia, Cambria, serif" }}
                >
                  {confirmSheet.title}
                </h3>
                <p className="text-[13px] text-[#0f3d2e]/65 leading-relaxed mt-1.5 max-w-[300px] mx-auto">
                  {confirmSheet.description}
                </p>
              </div>
              {confirmSheet.summary && (
                <div className="rounded-2xl bg-[#fffdf7] border border-[#0f3d2e]/10 px-4 py-3 text-center text-[12.5px] font-semibold text-[#0f3d2e]">
                  {confirmSheet.summary}
                </div>
              )}
              <div className="grid grid-cols-2 gap-3 pt-1">
                <button
                  type="button"
                  disabled={confirmingSheet}
                  onClick={() => setConfirmSheet(null)}
                  className="h-12 rounded-full bg-white border border-[#0f3d2e]/15 text-[#0f3d2e] text-[13.5px] font-semibold cursor-pointer hover:bg-[#fffdf7] disabled:opacity-50"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  disabled={confirmingSheet}
                  onClick={() => void runConfirmedAction()}
                  className={`h-12 rounded-full text-white text-[13.5px] font-semibold cursor-pointer disabled:opacity-50 ${
                    confirmSheet.tone === "danger"
                      ? "bg-rose-600 hover:bg-rose-700"
                      : "bg-[#0f3d2e] hover:bg-[#1f6b4f]"
                  }`}
                >
                  {confirmingSheet ? "Please wait..." : confirmSheet.confirmLabel}
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Review Modal */}
        {reviewModalBooking && (
          <div
            className="absolute inset-0 z-50 bg-[#0F172A]/50 backdrop-blur-[2px] flex flex-col justify-end"
            onClick={() => setReviewModalBooking(null)}
          >
            <div
              className="w-full max-w-[560px] mx-auto rounded-t-[28px] bg-[#f5f1e6] border-t border-[#0f3d2e]/12 p-5 space-y-4 shadow-2xl"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="w-10 h-1 rounded-full bg-[#0f3d2e]/15 mx-auto" />
              <div className="flex items-center justify-between">
                <h3
                  className="font-serif text-[20px] font-bold text-[#0f3d2e]"
                  style={{ fontFamily: "'Fraunces', Georgia, Cambria, serif" }}
                >
                  Rate Your Lesson
                </h3>
                <button
                  type="button"
                  onClick={() => setReviewModalBooking(null)}
                  className="w-8 h-8 rounded-full bg-white border border-[#0f3d2e]/12 grid place-items-center text-[#0f3d2e] cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <div className="flex items-center justify-center gap-2 py-1">
                {[1, 2, 3, 4, 5].map((star) => (
                  <button
                    key={star}
                    type="button"
                    onClick={() => setReviewRating(star)}
                    className="p-1.5 cursor-pointer transition-transform active:scale-90"
                  >
                    <Star
                      className={`w-8 h-8 ${
                        star <= reviewRating
                          ? "fill-[#c9f26b] text-[#0f3d2e]"
                          : "text-[#0f3d2e]/25"
                      }`}
                    />
                  </button>
                ))}
              </div>
              <textarea
                rows={3}
                value={reviewComment}
                onChange={(e) => setReviewComment(e.target.value)}
                placeholder="Share what helped your game most (optional)..."
                className="w-full rounded-2xl bg-white border border-[#0f3d2e]/12 p-3 text-[13.5px] text-[#0f3d2e] focus:outline-none focus:border-[#1f6b4f]"
              />
              <button
                type="button"
                disabled={submittingReview}
                onClick={async () => {
                  setSubmittingReview(true);
                  try {
                    await coachingApi.submitReview(
                      reviewModalBooking.id,
                      { rating: reviewRating, comment: reviewComment.trim() || undefined },
                      token,
                    );
                    showToast?.("Thanks for rating your Pro!", "success", "REVIEW SAVED");
                    setReviewModalBooking(null);
                    await loadMyLessons();
                  } catch (e: any) {
                    showToast?.(e?.message || "Could not submit review", "error", "ERROR");
                  } finally {
                    setSubmittingReview(false);
                  }
                }}
                className="w-full h-12 rounded-full bg-[#0f3d2e] hover:bg-[#1f6b4f] text-white font-semibold text-[14px] cursor-pointer disabled:opacity-50"
              >
                {submittingReview ? "Submitting..." : "Submit Review"}
              </button>
            </div>
          </div>
        )}

        {/* 48h Dispute Modal */}
        {disputeModalBooking && (
          <div
            className="absolute inset-0 z-50 bg-[#0F172A]/50 backdrop-blur-[2px] flex flex-col justify-end"
            onClick={() => setDisputeModalBooking(null)}
          >
            <div
              className="w-full max-w-[560px] mx-auto rounded-t-[28px] bg-[#f5f1e6] border-t border-[#0f3d2e]/12 p-5 space-y-4 shadow-2xl"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="w-10 h-1 rounded-full bg-[#0f3d2e]/15 mx-auto" />
              <div className="flex items-center justify-between">
                <h3
                  className="font-serif text-[20px] font-bold text-[#0f3d2e]"
                  style={{ fontFamily: "'Fraunces', Georgia, Cambria, serif" }}
                >
                  Report a Lesson Issue
                </h3>
                <button
                  type="button"
                  onClick={() => setDisputeModalBooking(null)}
                  className="w-8 h-8 rounded-full bg-white border border-[#0f3d2e]/12 grid place-items-center text-[#0f3d2e] cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <p className="text-[12.5px] text-[#0f3d2e]/70 leading-relaxed">
                Tell us what went wrong. Payout for this session will be held while our team reviews.
              </p>
              <textarea
                rows={3}
                value={disputeReasonDraft}
                onChange={(e) => setDisputeReasonDraft(e.target.value)}
                placeholder="Describe the issue (e.g. lesson did not take place)..."
                className="w-full rounded-2xl bg-white border border-[#0f3d2e]/12 p-3 text-[13.5px] text-[#0f3d2e] focus:outline-none focus:border-[#1f6b4f]"
              />
              <button
                type="button"
                disabled={submittingDispute || disputeReasonDraft.trim().length < 5}
                onClick={async () => {
                  setSubmittingDispute(true);
                  try {
                    await coachingApi.disputeBooking(
                      disputeModalBooking.id,
                      disputeReasonDraft.trim(),
                      token,
                    );
                    showToast?.("Issue submitted. Payout held pending review.", "success", "UNDER REVIEW");
                    setDisputeModalBooking(null);
                    await loadMyLessons();
                  } catch (e: any) {
                    showToast?.(e?.message || "Could not submit dispute", "error", "ERROR");
                  } finally {
                    setSubmittingDispute(false);
                  }
                }}
                className="w-full h-12 rounded-full bg-rose-600 hover:bg-rose-700 text-white font-semibold text-[14px] cursor-pointer disabled:opacity-50"
              >
                {submittingDispute ? "Submitting..." : "Submit Dispute"}
              </button>
            </div>
          </div>
        )}
      </div>
    );
  }

  // ── SCREEN 8: MY COACHING (PRO STUDIO — VERIFIED PROS ONLY) ──
  if (view === "my-coaching" && isVerifiedPro) {
    const earnings = proDashboard?.earnings || {
      availableEarnings: 0,
      completedLessonsCount: 0,
      platformFeePercent: 10,
      currency: "NGN",
    };
    const services: CoachingServiceItem[] = Array.isArray(proDashboard?.services)
      ? proDashboard.services
      : [];
    const proBookings: CoachingBookingItem[] = Array.isArray(proDashboard?.bookings)
      ? proDashboard.bookings
      : [];

    const activePlan = proDashboard?.pro?.proPlanType as "MONTHLY" | "MID_YEARLY" | "YEARLY" | null;
    const hasActivePlan = Boolean(proDashboard?.pro?.hasActivePlan);
    const planDaysLeft = proDashboard?.pro?.proPlanExpiresAt
      ? Math.max(
          0,
          Math.ceil(
            (new Date(proDashboard.pro.proPlanExpiresAt).getTime() - Date.now()) /
              (24 * 60 * 60 * 1000),
          ),
        )
      : null;
    const activePlanTierLabel =
      activePlan === "YEARLY"
        ? "Yearly"
        : activePlan === "MID_YEARLY"
          ? "6-Month"
          : "Monthly";
    const planExpiresLabel = proDashboard?.pro?.proPlanExpiresAt
      ? new Date(proDashboard.pro.proPlanExpiresAt).toLocaleDateString("en-US", {
          month: "short",
          day: "numeric",
          year: "numeric",
        })
      : null;
    const monthlyAmt = Number(proDashboard?.pricing?.monthlyPlanPrice ?? 10000);
    const midYearlyAmt = Number(proDashboard?.pricing?.midYearlyPlanPrice ?? 55000);
    const yearlyAmt = Number(proDashboard?.pricing?.yearlyPlanPrice ?? 100000);
    const midYearlySavingsPct =
      monthlyAmt > 0
        ? Math.max(0, Math.round((1 - midYearlyAmt / (monthlyAmt * 6)) * 100))
        : 0;
    const yearlySavingsPct =
      monthlyAmt > 0
        ? Math.max(0, Math.round((1 - yearlyAmt / (monthlyAmt * 12)) * 100))
        : 0;

    const handleActivatePlan = async (planType: "MONTHLY" | "MID_YEARLY" | "YEARLY") => {
      setSubscribingPlan(planType);
      try {
        const freshToken = (typeof getInMemoryMobileToken === "function" ? getInMemoryMobileToken() : null) || token;
        const init = await coachingApi.initializeProPlanPayment(planType, freshToken);
        setPlanCheckout({
          planType: init.planType,
          amount: init.amount,
          paymentReference: init.paymentReference,
          paystackAuthorizationUrl: init.paystackAuthorizationUrl,
          mode: init.mode,
          method: "card",
        });
      } catch (err: any) {
        showToast?.(err?.message || "Could not initialize plan payment", "error", "PAYMENT ERROR");
      } finally {
        setSubscribingPlan(null);
      }
    };

    const handleVerifyPlanCheckout = async () => {
      if (!planCheckout || verifyingPlanPayment) return;
      setVerifyingPlanPayment(true);
      try {
        const freshToken = (typeof getInMemoryMobileToken === "function" ? getInMemoryMobileToken() : null) || token;
        await coachingApi.verifyProPlanPayment(planCheckout.paymentReference, freshToken);
        showToast?.(
          planCheckout.planType === "YEARLY"
            ? "Yearly Pro Coaching Plan activated for 12 months!"
            : planCheckout.planType === "MID_YEARLY"
              ? "Mid-Yearly Pro Coaching Plan activated for 6 months!"
              : "Monthly Pro Coaching Plan activated for 30 days!",
          "success",
          "STUDIO UNLOCKED",
        );
        setPlanCheckout(null);
        await loadProDashboard();
      } catch (err: any) {
        showToast?.(
          err?.message || "Payment not yet verified. Complete Paystack checkout first.",
          "error",
          "VERIFICATION PENDING",
        );
      } finally {
        setVerifyingPlanPayment(false);
      }
    };

    const renderPlanCheckoutModal = () => {
      if (!planCheckout) return null;
      const isLivePaystack = Boolean(planCheckout.paystackAuthorizationUrl);
      return (
        <div
          className="absolute inset-0 z-50 bg-[#0F3D2E]/55 backdrop-blur-[2px] flex flex-col justify-end animate-in fade-in duration-150"
          onClick={() => !verifyingPlanPayment && setPlanCheckout(null)}
        >
          <div
            className="w-full max-w-[560px] mx-auto rounded-t-[28px] bg-[#FFFDF7] border-t border-[#0F3D2E]/15 px-5 pt-3 pb-6 shadow-2xl space-y-4 max-h-[88%] overflow-y-auto animate-in slide-in-from-bottom duration-200"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="w-10 h-1 rounded-full bg-[#0F3D2E]/20 mx-auto" />
            <div className="flex items-start justify-between gap-3">
              <div>
                <span className="text-[10px] font-bold uppercase tracking-[0.14em] text-[#1F6B4F] block">
                  PAYSTACK CHECKOUT
                </span>
                <h3
                  className="font-serif text-[20px] font-bold text-[#0F3D2E] mt-0.5"
                  style={{ fontFamily: "'Fraunces', Georgia, Cambria, serif" }}
                >
                  {planCheckout.planType === "YEARLY"
                    ? "Yearly Coaching Plan"
                    : planCheckout.planType === "MID_YEARLY"
                      ? "Mid-Yearly Coaching Plan"
                      : "Monthly Coaching Plan"}
                </h3>
              </div>
              <button
                type="button"
                disabled={verifyingPlanPayment}
                onClick={() => setPlanCheckout(null)}
                className="w-8 h-8 rounded-full bg-[#F5F1E6] text-[#0F3D2E] grid place-items-center cursor-pointer"
                aria-label="Close payment sheet"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="rounded-[18px] bg-[#0F3D2E] text-white p-4 flex items-center justify-between">
              <div>
                <span className="text-[10px] font-bold uppercase tracking-[0.14em] text-[#C9F26B] block">
                  AMOUNT DUE
                </span>
                <span
                  className="font-serif text-[24px] font-bold text-white leading-none block mt-1"
                  style={{ fontFamily: "'Fraunces', Georgia, Cambria, serif" }}
                >
                  {formatMoney(planCheckout.amount, "NGN")}
                </span>
              </div>
              <div className="text-right">
                <span className="text-[10px] uppercase tracking-wider text-white/60 block">
                  {planCheckout.planType === "YEARLY"
                    ? "365 Days"
                    : planCheckout.planType === "MID_YEARLY"
                      ? "180 Days"
                      : "30 Days"}
                </span>
                <span className="text-[11px] font-mono text-[#C9F26B] block mt-0.5">
                  {planCheckout.paymentReference.slice(-10)}
                </span>
              </div>
            </div>

            {/* Payment Method Selector */}
            <div className="space-y-2">
              <span className="text-[10.5px] font-bold uppercase tracking-[0.14em] text-[#1F6B4F] block">
                PAYMENT METHOD
              </span>
              <div className="grid grid-cols-3 gap-2">
                {(
                  [
                    { id: "card", label: "Card" },
                    { id: "transfer", label: "Transfer" },
                    { id: "ussd", label: "USSD" },
                  ] as const
                ).map((m) => (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => setPlanCheckout((prev) => (prev ? { ...prev, method: m.id } : null))}
                    className={`h-10 rounded-xl border text-[12px] font-semibold transition-all cursor-pointer ${
                      planCheckout.method === m.id
                        ? "border-[#0F3D2E] bg-[#0F3D2E] text-white"
                        : "border-[#0F3D2E]/15 bg-white text-[#0F3D2E]"
                    }`}
                  >
                    {m.label}
                  </button>
                ))}
              </div>
            </div>

            {isLivePaystack ? (
              <div className="space-y-2.5">
                <button
                  type="button"
                  onClick={() => {
                    if (planCheckout.paystackAuthorizationUrl) {
                      window.open(planCheckout.paystackAuthorizationUrl, "_blank", "noopener,noreferrer");
                    }
                  }}
                  className="flex h-12 w-full items-center justify-center gap-2 rounded-full bg-[#0F3D2E] hover:bg-[#1F6B4F] text-[13.5px] font-semibold text-white cursor-pointer"
                >
                  <span>Pay with Paystack · {formatMoney(planCheckout.amount, "NGN")}</span>
                  <ArrowRight className="w-4 h-4 text-[#C9F26B]" />
                </button>
                <button
                  type="button"
                  disabled={verifyingPlanPayment}
                  onClick={() => void handleVerifyPlanCheckout()}
                  className="flex h-11 w-full items-center justify-center gap-2 rounded-full bg-[#C9F26B] text-[#0F3D2E] text-[13px] font-bold cursor-pointer disabled:opacity-60"
                >
                  {verifyingPlanPayment ? "Verifying with Paystack..." : "I've Paid · Verify & Unlock Studio"}
                </button>
              </div>
            ) : (
              <div className="space-y-2.5">
                <button
                  type="button"
                  disabled={verifyingPlanPayment}
                  onClick={() => void handleVerifyPlanCheckout()}
                  className="flex h-12 w-full items-center justify-center gap-2 rounded-full bg-[#0F3D2E] hover:bg-[#1F6B4F] text-[13.5px] font-semibold text-white cursor-pointer disabled:opacity-60"
                >
                  <span>
                    {verifyingPlanPayment
                      ? "Confirming Payment..."
                      : `Pay ${formatMoney(planCheckout.amount, "NGN")} & Unlock Studio`}
                  </span>
                  <ArrowRight className="w-4 h-4 text-[#C9F26B]" />
                </button>
                <p className="text-[11px] text-center text-[#0F3D2E]/55">
                  Test mode active · Add PAYSTACK_SECRET_KEY in .env to switch to live Paystack automatically.
                </p>
              </div>
            )}
          </div>
        </div>
      );
    };

    const handleRedeemCoupon = async () => {
      const code = couponCodeInput.trim().toUpperCase();
      if (!code) {
        showToast?.("Enter a coupon code first.", "error", "COUPON REQUIRED");
        return;
      }
      setRedeemingCoupon(true);
      try {
        const res = await coachingApi.redeemProPlanCoupon(code, token);
        setCouponCodeInput("");
        setShowUpgradePlanModal(false);
        await loadProDashboard(true);
        showToast?.(
          `Coupon ${res.couponCode} applied! Active for ${res.validityMonths} ${res.validityMonths === 1 ? "month" : "months"}.`,
          "success",
          "PLAN ACTIVATED",
        );
      } catch (e: any) {
        showToast?.(e?.message || "Invalid or expired coupon code.", "error", "COUPON ERROR");
      } finally {
        setRedeemingCoupon(false);
      }
    };

    // Prevent My Coaching Studio from flashing before plan status is known
    if (!proDashboard) {
      return (
        <div className="flex-1 flex flex-col bg-[#F5F1E6] text-[#0F3D2E] h-full overflow-hidden">
          <header className="flex items-center justify-between px-5 pt-5 pb-3 bg-[#F5F1E6] border-b border-[#0F3D2E]/8 shrink-0">
            <button
              type="button"
              onClick={() => {
                if (myLessonsReturnView === "external") {
                  if (typeof goBack === "function") goBack("hub");
                  else switchScreen("hub");
                } else {
                  setView(myLessonsReturnView || "clubs");
                }
              }}
              className="h-11 w-11 shrink-0 aspect-square rounded-full bg-[#FFFDF7] border border-[#0F3D2E]/15 grid place-items-center text-[#0F3D2E] cursor-pointer"
              aria-label="Back"
            >
              <ArrowLeft className="w-4 h-4 stroke-[2.2]" />
            </button>
            <div className="h-5 w-36 rounded-lg bg-[#0F3D2E]/12 animate-pulse" />
            <div className="h-11 w-11 shrink-0" />
          </header>
          <div className="flex-1 px-5 pt-4 space-y-4 animate-pulse">
            <div className="h-44 rounded-[26px] bg-[#0F3D2E]/12" />
            <div className="h-28 rounded-[20px] bg-white/80 border border-[#0F3D2E]/8" />
            <div className="h-24 rounded-[20px] bg-white/80 border border-[#0F3D2E]/8" />
          </div>
        </div>
      );
    }

    // Paywall Gate: Exact UX Pilot Pro Coaching Plan UI (shown exclusively until a Coaching Plan is active)
    if (!hasActivePlan) {
      const monthlyEquiv = Math.round(yearlyAmt / 12);
      const midYearlyMonthlyEquiv = Math.round(midYearlyAmt / 6);
      const waitingProBookings = proBookings
        .filter((b) => b.status === "CONFIRMED")
        .sort(
          (a, b) =>
            new Date(a.scheduledStart).getTime() - new Date(b.scheduledStart).getTime(),
        );
      return (
        <div className="flex-1 flex flex-col bg-[#F5F1E6] text-[#0F3D2E] h-full relative overflow-hidden">
          {/* 1. Static Top Navigation */}
          <header className="flex items-center justify-between px-5 pt-5 pb-3 bg-[#F5F1E6] border-b border-[#0F3D2E]/8 shrink-0 z-10">
            <button
              type="button"
              onClick={() => {
                if (myLessonsReturnView === "external") {
                  if (typeof goBack === "function") goBack("hub");
                  else switchScreen("hub");
                } else {
                  setView(myLessonsReturnView || "clubs");
                }
              }}
              className="h-11 w-11 shrink-0 aspect-square rounded-full bg-[#FFFDF7] hover:bg-white border border-[#0F3D2E]/15 grid place-items-center text-[#0F3D2E] active:scale-95 transition-all cursor-pointer"
              aria-label="Back"
            >
              <ArrowLeft className="w-4 h-4 stroke-[2.2]" />
            </button>
            <h1
              className="font-serif text-[19px] font-bold text-[#0F3D2E] truncate px-2"
              style={{ fontFamily: "'Fraunces', Georgia, Cambria, serif" }}
            >
              Pro Coaching Plan
            </h1>
            <div className="h-11 w-11 shrink-0" />
          </header>

          <div className="flex-1 overflow-y-auto scrollbar-hide flex flex-col">
            {/* 2. Main Scrollable Content */}
            <main className="flex-1 space-y-3 px-5 pt-3 pb-6">
              {/* 3. Hero Card */}
              <div className="rounded-[26px] bg-[#0F3D2E] px-5 pt-7 pb-6 text-center text-white">
                <div className="mx-auto flex h-[78px] w-[78px] items-center justify-center rounded-[24px] bg-[#C9F26B]/25">
                  <div className="flex h-14 w-14 items-center justify-center rounded-[18px] bg-[#C9F26B] text-[#0B3B2B]">
                    <svg
                      viewBox="0 0 384 512"
                      className="h-6 w-6 fill-current"
                      aria-hidden="true"
                    >
                      <path d="M173.8 5.5c11-7.3 25.4-7.3 36.4 0L228 17.2c6 3.9 13 5.8 20.1 5.4l21.3-1.3c13.2-.8 25.6 6.4 31.5 18.2l9.6 19.1c3.2 6.4 8.4 11.5 14.7 14.7L344.5 83c11.8 5.9 19 18.3 18.2 31.5l-1.3 21.3c-.4 7.1 1.5 14.2 5.4 20.1l11.8 17.8c7.3 11 7.3 25.4 0 36.4L366.8 228c-3.9 6-5.8 13-5.4 20.1l1.3 21.3c.8 13.2-6.4 25.6-18.2 31.5l-19.1 9.6c-6.4 3.2-11.5 8.4-14.7 14.7L301 344.5c-5.9 11.8-18.3 19-31.5 18.2l-21.3-1.3c-7.1-.4-14.2 1.5-20.1 5.4l-17.8 11.8c-11 7.3-25.4 7.3-36.4 0L156 366.8c-6-3.9-13-5.8-20.1-5.4l-21.3 1.3c-13.2 .8-25.6-6.4-31.5-18.2l-9.6-19.1c-3.2-6.4-8.4-11.5-14.7-14.7L39.5 301c-11.8-5.9-19-18.3-18.2-31.5l1.3-21.3c.4-7.1-1.5-14.2-5.4-20.1L5.5 210.2c-7.3-11-7.3-25.4 0-36.4L17.2 156c3.9-6 5.8-13 5.4-20.1l-1.3-21.3c-.8-13.2 6.4-25.6 18.2-31.5l19.1-9.6C65 70.2 70.2 65 73.4 58.6L83 39.5c5.9-11.8 18.3-19 31.5-18.2l21.3 1.3c7.1 .4 14.2-1.5 20.1-5.4L173.8 5.5zM192 272a80 80 0 1 0 0-160 80 80 0 1 0 0 160zm-88 128.4l15.9-1c13.3-.8 26.5 2.7 37.6 10.1l17.8 11.8c10.1 6.7 23.3 6.7 33.4 0l17.8-11.8c11.1-7.4 24.3-10.9 37.6-10.1l15.9 1V488c0 9.5-5.6 18.1-14.2 21.9s-18.8 2.3-25.8-4.1l-48-44-48 44c-7 6.4-17.2 7.9-25.8 4.1s-14.2-12.4-14.2-21.9V400.4z" />
                    </svg>
                  </div>
                </div>
                <div className="mt-5">
                  <span className="inline-flex rounded-full bg-[#C9F26B] px-3 py-1 text-[10px] font-bold uppercase tracking-[0.14em] text-[#0F3D2E]">
                    0% commission · Keep 100%
                  </span>
                </div>
                <h2
                  className="mt-4 font-serif text-[23px] font-bold leading-tight text-white"
                  style={{ fontFamily: "'Fraunces', Georgia, Cambria, serif" }}
                >
                  Unlock your coaching studio
                </h2>
                <p className="mx-auto mt-2 max-w-[300px] text-[12.5px] leading-relaxed text-white/75">
                  Publish lessons, accept Pay in Advance or Pay Onsite bookings, and keep 100% of every session.
                </p>
              </div>

              {/* Blurred Waiting Bookings Teaser (when golfers booked while Pro Plan expired) */}
              {waitingProBookings.length > 0 && (
                <div className="rounded-[20px] border border-[#0F3D2E]/15 bg-[#FFFDF7] p-4 space-y-3 shadow-2xs">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2 min-w-0">
                      <span className="w-7 h-7 rounded-lg bg-[#C9F26B] text-[#0F3D2E] grid place-items-center shrink-0">
                        <Lock className="w-3.5 h-3.5" />
                      </span>
                      <div className="min-w-0">
                        <p className="text-[12.5px] font-bold text-[#0F3D2E] truncate">
                          {waitingProBookings.length}{" "}
                          {waitingProBookings.length === 1
                            ? "Upcoming Booking Waiting"
                            : "Upcoming Bookings Waiting"}
                        </p>
                        <p className="text-[11px] text-[#1F6B4F] font-medium leading-snug">
                          Renew your Pro Plan or redeem a coupon to view Golfer&apos;s Details
                        </p>
                      </div>
                    </div>
                  </div>

                  <div className="space-y-2 relative">
                    {waitingProBookings.slice(0, 3).map((wb) => (
                      <div
                        key={wb.id}
                        aria-hidden="true"
                        className="rounded-xl bg-[#F5F1E6] border border-[#0F3D2E]/8 px-3 py-2.5 flex items-center justify-between gap-2 select-none pointer-events-none"
                      >
                        <div className="min-w-0 space-y-0.5 blur-[5px]">
                          <p className="text-[12.5px] font-bold text-[#0F3D2E] truncate">
                            {`${wb.player?.firstName || "Golfer"} ${wb.player?.lastName || "Booking"}`.trim()}
                          </p>
                          <p className="text-[11px] text-[#0F3D2E]/65 truncate">
                            {wb.service?.title || "Golf Coaching"} ·{" "}
                            {new Date(wb.scheduledStart).toLocaleDateString("en-US", {
                              weekday: "short",
                              month: "short",
                              day: "numeric",
                            })}
                          </p>
                        </div>
                        <span className="text-[12.5px] font-bold text-[#1F6B4F] blur-[5px] shrink-0">
                          {formatMoney(wb.grossAmount, wb.currency)}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* 4. Plan Selector (Yearly & Monthly Only) */}
              <div role="radiogroup" aria-label="Coaching subscription plans" className="space-y-3">
                {/* Yearly Plan Card */}
                <button
                  type="button"
                  role="radio"
                  aria-checked={selectedPlanChoice === "YEARLY"}
                  onClick={() => setSelectedPlanChoice("YEARLY")}
                  className={`relative block w-full rounded-[20px] bg-white p-5 text-left transition-all cursor-pointer ${
                    selectedPlanChoice === "YEARLY"
                      ? "border-2 border-[#0F3D2E] shadow-[0_10px_24px_-14px_rgba(15,61,46,0.35)]"
                      : "border border-[#E6E2D8]"
                  }`}
                >
                  <span
                    className={`absolute right-4 top-4 flex h-6 w-6 items-center justify-center rounded-full transition-colors ${
                      selectedPlanChoice === "YEARLY"
                        ? "bg-[#0F3D2E] text-[#C9F26B]"
                        : "border-2 border-[#0F3D2E]/25 bg-transparent"
                    }`}
                  >
                    {selectedPlanChoice === "YEARLY" && <Check className="h-3 w-3 stroke-[3]" />}
                  </span>

                  <div className="flex flex-wrap items-center gap-2 pr-8">
                    <span className="text-[10.5px] font-bold uppercase tracking-[0.14em] text-[#1F6B4F]">
                      Yearly plan
                    </span>
                    <span className="rounded-full bg-[#C9F26B] px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wide text-[#0F3D2E]">
                      {yearlySavingsPct > 0 ? `Save ${yearlySavingsPct}% · Best value` : "Best value"}
                    </span>
                  </div>

                  <div className="mt-3 flex items-baseline gap-1.5">
                    <span
                      className="font-serif text-[26px] font-bold leading-none text-[#0F3D2E]"
                      style={{ fontFamily: "'Fraunces', Georgia, Cambria, serif" }}
                    >
                      {formatMoney(yearlyAmt, "NGN")}
                    </span>
                    <span className="text-[12px] text-[#0F3D2E]/60">/ year</span>
                  </div>

                  <p className="mt-2 text-[12px] text-[#0F3D2E]/65">
                    {formatMoney(monthlyEquiv, "NGN")}/mo billed annually · Priority pro ranking &amp; unlimited services
                  </p>
                </button>

                {/* Mid-Yearly Plan Card (6 Months) */}
                <button
                  type="button"
                  role="radio"
                  aria-checked={selectedPlanChoice === "MID_YEARLY"}
                  onClick={() => setSelectedPlanChoice("MID_YEARLY")}
                  className={`relative block w-full rounded-[20px] bg-white p-5 text-left transition-all cursor-pointer ${
                    selectedPlanChoice === "MID_YEARLY"
                      ? "border-2 border-[#0F3D2E] shadow-[0_10px_24px_-14px_rgba(15,61,46,0.35)]"
                      : "border border-[#E6E2D8]"
                  }`}
                >
                  <span
                    className={`absolute right-4 top-4 flex h-6 w-6 items-center justify-center rounded-full transition-colors ${
                      selectedPlanChoice === "MID_YEARLY"
                        ? "bg-[#0F3D2E] text-[#C9F26B]"
                        : "border-2 border-[#0F3D2E]/25 bg-transparent"
                    }`}
                  >
                    {selectedPlanChoice === "MID_YEARLY" && <Check className="h-3 w-3 stroke-[3]" />}
                  </span>

                  <div className="flex flex-wrap items-center gap-2 pr-8">
                    <span className="text-[10.5px] font-bold uppercase tracking-[0.14em] text-[#1F6B4F]">
                      Mid-yearly plan
                    </span>
                    <span className="rounded-full bg-[#E8F5ED] px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wide text-[#0F3D2E]">
                      {midYearlySavingsPct > 0 ? `Save ${midYearlySavingsPct}% · 6 months` : "6 months"}
                    </span>
                  </div>

                  <div className="mt-3 flex items-baseline gap-1.5">
                    <span
                      className="font-serif text-[26px] font-bold leading-none text-[#0F3D2E]"
                      style={{ fontFamily: "'Fraunces', Georgia, Cambria, serif" }}
                    >
                      {formatMoney(midYearlyAmt, "NGN")}
                    </span>
                    <span className="text-[12px] text-[#0F3D2E]/60">/ 6 months</span>
                  </div>

                  <p className="mt-2 text-[12px] text-[#0F3D2E]/65">
                    {formatMoney(midYearlyMonthlyEquiv, "NGN")}/mo billed semi-annually · Unlimited lessons &amp; calendar
                  </p>
                </button>

                {/* Monthly Plan Card */}
                <button
                  type="button"
                  role="radio"
                  aria-checked={selectedPlanChoice === "MONTHLY"}
                  onClick={() => setSelectedPlanChoice("MONTHLY")}
                  className={`relative block w-full rounded-[20px] bg-white p-5 text-left transition-all cursor-pointer ${
                    selectedPlanChoice === "MONTHLY"
                      ? "border-2 border-[#0F3D2E] shadow-[0_10px_24px_-14px_rgba(15,61,46,0.35)]"
                      : "border border-[#E6E2D8]"
                  }`}
                >
                  <span
                    className={`absolute right-4 top-4 flex h-6 w-6 items-center justify-center rounded-full transition-colors ${
                      selectedPlanChoice === "MONTHLY"
                        ? "bg-[#0F3D2E] text-[#C9F26B]"
                        : "border-2 border-[#0F3D2E]/25 bg-transparent"
                    }`}
                  >
                    {selectedPlanChoice === "MONTHLY" && <Check className="h-3 w-3 stroke-[3]" />}
                  </span>

                  <span className="block pr-8 text-[10.5px] font-bold uppercase tracking-[0.14em] text-[#1F6B4F]">
                    Monthly plan
                  </span>

                  <div className="mt-3 flex items-baseline gap-1.5">
                    <span
                      className="font-serif text-[26px] font-bold leading-none text-[#0F3D2E]"
                      style={{ fontFamily: "'Fraunces', Georgia, Cambria, serif" }}
                    >
                      {formatMoney(monthlyAmt, "NGN")}
                    </span>
                    <span className="text-[12px] text-[#0F3D2E]/60">/ month</span>
                  </div>

                  <p className="mt-2 text-[12px] text-[#0F3D2E]/65">
                    Flexible 30-day access · Upgrade to Yearly anytime
                  </p>
                </button>
              </div>

              {/* Redeem SuperAdmin Coupon Card */}
              <div className="rounded-[20px] border border-[#0F3D2E]/12 bg-[#FFFDF7] p-4 space-y-2.5">
                <div className="flex items-center gap-2">
                  <span className="w-7 h-7 rounded-lg bg-[#C9F26B] text-[#0F3D2E] grid place-items-center shrink-0">
                    <Ticket className="w-4 h-4" />
                  </span>
                  <div>
                    <p className="text-[12px] font-bold text-[#0F3D2E] leading-tight">
                      Have a Coupon Code?
                    </p>
                    <p className="text-[11px] text-[#0F3D2E]/60">
                      Redeem a SuperAdmin coupon to unlock months free
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <input
                    type="text"
                    value={couponCodeInput}
                    onChange={(e) => setCouponCodeInput(e.target.value.toUpperCase())}
                    placeholder="Enter coupon code"
                    className="flex-1 h-10 px-3 rounded-xl bg-white border border-[#0F3D2E]/15 text-[13px] font-mono font-semibold text-[#0F3D2E] placeholder:font-sans placeholder:font-normal placeholder:text-[#0F3D2E]/40 uppercase focus:outline-none focus:border-[#0F3D2E]"
                  />
                  <button
                    type="button"
                    disabled={redeemingCoupon || !couponCodeInput.trim()}
                    onClick={() => void handleRedeemCoupon()}
                    className="h-10 px-4 rounded-xl bg-[#0F3D2E] hover:bg-[#1F6B4F] text-[#C9F26B] text-[12.5px] font-bold shrink-0 cursor-pointer disabled:opacity-45 transition-colors"
                  >
                    {redeemingCoupon ? "..." : "Redeem"}
                  </button>
                </div>
              </div>

              {/* 5. Included Benefits Card */}
              <div className="rounded-[20px] border border-[#E6E2D8] bg-white p-5">
                <p className="px-1 text-[10.5px] font-bold uppercase tracking-[0.14em] text-[#1F6B4F]">
                  Included in your studio
                </p>
                <div className="mt-3 space-y-3.5">
                  {[
                    "Keep 100% of every lesson fee (0% platform commission)",
                    "Pay in Advance or Pay Onsite. Let players pay online or cash/POS at the club",
                    "Instant rescheduling and a live calendar. Set weekly hours and block days off",
                    "Verified Club Pro badge and payouts. Withdraw online earnings to your bank",
                  ].map((item) => (
                    <div key={item} className="flex items-start gap-3">
                      <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[#C9F26B] text-[#0F3D2E]">
                        <Check className="h-2.5 w-2.5 stroke-[3]" />
                      </span>
                      <span className="text-[13px] leading-snug text-[#0F3D2E]">{item}</span>
                    </div>
                  ))}
                </div>
              </div>
            </main>
          </div>

          {/* 6. Sticky Bottom CTA Area */}
          <div className="shrink-0 border-t border-[#0F3D2E]/10 bg-[#F5F1E6] px-5 pt-4 pb-7">
            <button
              type="button"
              disabled={subscribingPlan !== null}
              onClick={() => void handleActivatePlan(selectedPlanChoice)}
              className="flex h-[52px] w-full items-center justify-center gap-2 rounded-full bg-[#0F3D2E] hover:bg-[#1F6B4F] text-[14px] font-semibold text-white transition-colors cursor-pointer disabled:opacity-60"
            >
              <span>
                {subscribingPlan
                  ? "Activating Plan..."
                  : selectedPlanChoice === "YEARLY"
                    ? `Subscribe yearly · ${formatMoney(yearlyAmt, "NGN")}`
                    : selectedPlanChoice === "MID_YEARLY"
                      ? `Subscribe mid-yearly · ${formatMoney(midYearlyAmt, "NGN")}`
                      : `Subscribe monthly · ${formatMoney(monthlyAmt, "NGN")}`}
              </span>
              <ArrowRight className="h-3.5 w-3.5 text-[#C9F26B]" />
            </button>
            <p className="mt-3 text-center text-[11px] text-[#0F3D2E]/55">
              Secured by Paystack · Instant studio activation · Cancel anytime
            </p>
          </div>
          {renderPlanCheckoutModal()}
        </div>
      );
    }

    return (
      <div className="flex-1 flex flex-col bg-[#f5f1e6] text-[#0f3d2e] h-full relative overflow-hidden">
        {/* Static Sticky Top Header (UX Pilot) */}
        <header className="shrink-0 bg-[#f5f1e6] border-b border-[#0f3d2e]/10 flex items-center justify-between px-4 pt-4 pb-3 z-20">
          <button
            type="button"
            onClick={() => {
              if (myLessonsReturnView === "external") {
                if (typeof goBack === "function") goBack("hub");
                else switchScreen("hub");
              } else {
                setView(myLessonsReturnView || "clubs");
              }
            }}
            className="w-10 h-10 shrink-0 aspect-square rounded-full bg-[#fffdf7] hover:bg-white border border-[#0f3d2e]/12 shadow-2xs grid place-items-center text-[#0f3d2e] active:scale-95 transition-all cursor-pointer"
            aria-label="Back"
          >
            <ArrowLeft className="w-4 h-4 stroke-[2.2]" />
          </button>
          <h1
            className="font-serif text-[19px] font-bold text-[#0f3d2e] truncate px-2"
            style={{ fontFamily: "'Fraunces', Georgia, Cambria, serif" }}
          >
            My Coaching
          </h1>
          <button
            type="button"
            onClick={() => {
              setEditingService(null);
              setSvcTitle("");
              setSvcCategory("Full Swing");
              setSvcCategoryOpen(false);
              setSvcDesc("");
              setSvcDuration("60");
              setSvcBufferMinutes("0");
              setSvcMaxPlayers("1");
              setSvcSessionCount("1");
              setSvcPackValidityDays(90);
              setSvcPrice("45,000");
              setSvcPaymentMode("ADVANCE");
              setShowServiceModal(true);
            }}
            className="h-9 px-3.5 rounded-full bg-[#c9f26b] hover:bg-[#bdf052] text-[#0f3d2e] text-[12px] font-semibold inline-flex items-center gap-1 shrink-0 cursor-pointer transition-colors"
          >
            <Plus className="w-3.5 h-3.5 stroke-[2.5]" />
            <span>Add Service</span>
          </button>
        </header>

        <div className="flex-1 overflow-y-auto scrollbar-hide pb-8">
        <div className="px-4 mt-3.5 space-y-3.5">
          {/* Dark Forest Earnings Card */}
          <div className="rounded-[24px] bg-[#0f3d2e] text-[#f5f1e6] p-5 shadow-lg shadow-[#0f3d2e]/15">
            <span className="text-[10px] font-bold uppercase tracking-[0.16em] text-[#c9f26b]">
              AVAILABLE EARNINGS
            </span>
            <div className="flex items-center justify-between gap-3 mt-1.5">
              <span
                className="font-serif text-[28px] font-bold text-white leading-none"
                style={{ fontFamily: "'Fraunces', Georgia, Cambria, serif" }}
              >
                {formatMoney(earnings.availableEarnings, earnings.currency)}
              </span>
              <button
                type="button"
                disabled={submittingPayout}
                onClick={() => {
                  const avail =
                    proPayoutLedger?.summary?.availableBalance ?? earnings.availableEarnings ?? 0;
                  if (avail < 10000) {
                    showToast?.(
                      "Minimum withdrawable balance is ₦10,000 from completed lessons.",
                      "error",
                      "NOT ELIGIBLE YET",
                    );
                    return;
                  }
                  setPayoutAmount(formatCommaAmount(Math.floor(avail)));
                  setPayoutIdempotencyKey(
                    `pro-pay-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
                  );
                  setShowPayoutModal(true);
                  if (!proPayoutLedger) void loadProPayouts();
                }}
                className={`px-4 py-2 rounded-full text-[12px] font-semibold inline-flex items-center gap-1 shrink-0 transition-all ${
                  (proPayoutLedger?.summary?.availableBalance ?? earnings.availableEarnings ?? 0) >=
                  10000
                    ? "bg-[#c9f26b] text-[#0f3d2e] cursor-pointer hover:brightness-95"
                    : "bg-white/15 text-white/60 cursor-not-allowed"
                }`}
              >
                <span>Withdraw</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>
            <p className="text-[11.5px] text-white/65 mt-2.5">
              {earnings.completedLessonsCount} completed lessons · 0% commission (keep 100%)
            </p>

            {/* Demarcated Active Plan Footer inside Dark Forest Earnings Card */}
            <div className="border-t border-white/15 mt-4 pt-3.5 flex items-center justify-between gap-3">
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="text-[10px] font-bold uppercase tracking-[0.14em] text-[#c9f26b]">
                    ACTIVE PLAN
                  </span>
                  {planDaysLeft !== null && (
                    <span
                      className={`px-2 py-0.5 rounded-full text-[10px] font-bold tabular-nums ${
                        planDaysLeft <= 7
                          ? "bg-amber-400/20 text-amber-200"
                          : "bg-white/12 text-[#c9f26b]"
                      }`}
                    >
                      {`${planDaysLeft} ${planDaysLeft === 1 ? "day left" : "days left"}`}
                    </span>
                  )}
                </div>
                <p className="text-[12px] font-medium text-white/85 truncate mt-0.5">
                  {`${activePlanTierLabel}${planExpiresLabel ? ` · Valid through ${planExpiresLabel}` : " · 0% commission studio active"}`}
                </p>
              </div>
              {activePlan !== "YEARLY" ? (
                <button
                  type="button"
                  disabled={subscribingPlan !== null}
                  onClick={() => setShowUpgradePlanModal(true)}
                  className="h-8 px-3.5 rounded-full bg-white/12 hover:bg-white/20 border border-white/20 text-white text-[11.5px] font-semibold shrink-0 cursor-pointer transition-colors disabled:opacity-50"
                >
                  {subscribingPlan ? "Upgrading..." : "Upgrade"}
                </button>
              ) : planDaysLeft !== null && planDaysLeft <= 30 ? (
                <button
                  type="button"
                  disabled={subscribingPlan !== null}
                  onClick={() => setShowUpgradePlanModal(true)}
                  className="h-8 px-3.5 rounded-full bg-white/12 hover:bg-white/20 border border-white/20 text-white text-[11.5px] font-semibold shrink-0 cursor-pointer transition-colors disabled:opacity-50"
                >
                  {subscribingPlan ? "Upgrading..." : "Renew"}
                </button>
              ) : (
                <span className="px-2.5 py-1 rounded-full bg-[#c9f26b]/15 border border-[#c9f26b]/35 text-[#c9f26b] text-[10px] font-bold uppercase tracking-wide shrink-0">
                  Top Plan
                </span>
              )}
            </div>
          </div>

          {renderPlanCheckoutModal()}

          {/* Coaching Profile & Bio Card */}
          <div className="rounded-[20px] bg-[#fffdf7] border border-[#0f3d2e]/10 px-4 py-3 flex items-center justify-between gap-3">
            <div className="min-w-0 flex-1">
              <span className="text-[10px] font-bold uppercase tracking-[0.14em] text-[#1f6b4f] block">
                COACHING BIO
              </span>
              {proDashboard?.pro?.proBio ? (
                <TranslatableText
                  text={proDashboard.pro.proBio}
                  className="text-[12px] text-[#0f3d2e]/75 line-clamp-2 mt-0.5 leading-snug"
                />
              ) : (
                <p className="text-[12px] text-[#0f3d2e]/75 line-clamp-2 mt-0.5 leading-snug">
                  Add a short bio so golfers know your coaching style.
                </p>
              )}
            </div>
            <div className="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                onClick={() => {
                  const proIdToShare = proDashboard?.pro?.id || authenticatedPlayer?.id;
                  if (!proIdToShare || typeof window === "undefined") return;
                  const publicOrigin =
                    window.location.origin.startsWith("http") &&
                    !window.location.origin.includes("localhost")
                      ? window.location.origin
                      : window.location.origin;
                  const shareUrl = `${publicOrigin}/coach/${proIdToShare}`;
                  const coachDisplayName =
                    proDashboard?.pro?.name ||
                    `${proDashboard?.pro?.firstName || ""} ${proDashboard?.pro?.lastName || ""}`.trim() ||
                    "me";
                  setShareSheetData({
                    title: `Book a golf lesson with ${coachDisplayName} on OpenClub Golf`,
                    text: `Book a golf coaching lesson online with ${coachDisplayName} on OpenClub Golf:`,
                    url: shareUrl,
                  });
                }}
                aria-label="Share booking link"
                title="Share public web booking link"
                className="h-9 w-9 rounded-full bg-[#c9f26b] hover:bg-[#bdf052] text-[#0f3d2e] grid place-items-center shrink-0 cursor-pointer transition-colors"
              >
                <Share2 className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => {
                  setDraftProBio(String(proDashboard?.pro?.proBio || ""));
                  setDraftProSpecialties(
                    Array.isArray(proDashboard?.pro?.proSpecialties)
                      ? proDashboard.pro.proSpecialties
                      : [],
                  );
                  setShowEditBioModal(true);
                }}
                className="h-9 px-3 min-w-0 rounded-full bg-[#0f3d2e] hover:bg-[#1f6b4f] text-white text-[11.5px] font-semibold inline-flex items-center gap-1.5 shrink-0 cursor-pointer transition-colors"
              >
                <Pencil className="w-3 h-3 text-[#c9f26b] shrink-0" />
                <span className="truncate">Edit Bio</span>
              </button>
            </div>
          </div>

          {/* Book Lesson on Behalf of a Busy Player Quick Action */}
          <button
            type="button"
            onClick={() => {
              const activeSvcs = services.filter((s) => s.isActive);
              if (activeSvcs.length === 0) {
                showToast?.("Add and activate at least one service first.", "error", "NO ACTIVE SERVICE");
                return;
              }
              setBfpServiceId(activeSvcs[0].id);
              setBfpPlayerMode("existing");
              setBfpSearch("");
              setBfpSelectedPlayerId("");
              setBfpNewFirstName("");
              setBfpNewLastName("");
              setBfpNewEmail("");
              setBfpNewPhone("");
              setBfpNewGender("");
              setBfpNewClub(proDashboard?.club?.name || "");
              setBfpClubDropdownOpen(false);
              setBfpClubSearch("");
              setBfpNotes("");
              setShowBookForPlayerScreen(true);
              setBfpLoadingStudents(true);
              const apiBase = process.env.NEXT_PUBLIC_API_URL || "/api";
              Promise.all([
                coachingApi.listProStudents(undefined, token).catch(() => []),
                fetch(`${apiBase}/courses/public?take=500`)
                  .then((r) => (r.ok ? r.json() : []))
                  .catch(() => []),
              ])
                .then(([list, publicCourses]) => {
                  setBfpStudents(Array.isArray(list) ? list : []);
                  const clubMap = new Map<string, { id: string; name: string; location?: string }>();
                  const courseArr = Array.isArray(publicCourses)
                    ? publicCourses
                    : Array.isArray(publicCourses?.data)
                      ? publicCourses.data
                      : [];
                  for (const c of courseArr) {
                    const cname = String(c?.club?.name || c?.clubName || c?.name || "").trim();
                    if (!cname) continue;
                    const key = cname.toLowerCase();
                    if (!clubMap.has(key)) {
                      const loc =
                        [c?.club?.city || c?.city, c?.club?.state || c?.state]
                          .filter(Boolean)
                          .join(", ") ||
                        c?.location ||
                        "";
                      clubMap.set(key, {
                        id: c?.club?.id || c?.id || key,
                        name: cname,
                        location: loc || undefined,
                      });
                    }
                  }
                  if (proDashboard?.club?.name) {
                    const cname = String(proDashboard.club.name).trim();
                    if (cname && !clubMap.has(cname.toLowerCase())) {
                      clubMap.set(cname.toLowerCase(), {
                        id: proDashboard.club.id || "pro-club",
                        name: cname,
                      });
                    }
                  }
                  setBfpAllClubs(
                    Array.from(clubMap.values()).sort((a, b) => a.name.localeCompare(b.name)),
                  );
                })
                .finally(() => setBfpLoadingStudents(false));
            }}
            className="w-full rounded-[20px] bg-[#fffdf7] hover:bg-white border border-[#0f3d2e]/12 px-4 py-3 flex items-center justify-between gap-3 cursor-pointer transition-colors shadow-2xs"
          >
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-10 h-10 rounded-[14px] bg-[#c9f26b] border border-[#0f3d2e]/10 flex items-center justify-center text-[#0f3d2e] shrink-0">
                <Calendar className="w-4 h-4" />
              </div>
              <div className="text-left min-w-0">
                <span className="block text-[13.5px] font-bold text-[#0f3d2e] truncate">
                  Book for a Player
                </span>
                <span className="block text-[11.5px] text-[#0f3d2e]/60 truncate">
                  Schedule on behalf of a golfer &amp; notify via email
                </span>
              </div>
            </div>
            <span className="w-8 h-8 rounded-full bg-[#0f3d2e] text-[#c9f26b] flex items-center justify-center shrink-0">
              <ArrowRight className="w-3.5 h-3.5" />
            </span>
          </button>

          {/* 3-Way Segmented Control (Services · Availability · Payouts — Bookings unified in My Lessons) */}
          <div>
            <div className="flex rounded-[14px] bg-[#e8e4d8] border border-[#0f3d2e]/12 p-1 shrink-0">
              {(["services", "availability", "payouts"] as const).map((t) => (
                <button
                  key={t}
                  type="button"
                  onClick={() => {
                    setProTab(t);
                    if (t === "payouts") void loadProPayouts();
                  }}
                  className={`flex-1 py-2 rounded-[10px] text-[12.5px] capitalize transition-all cursor-pointer ${
                    proTab === t
                      ? "bg-[#0f3d2e] text-white font-semibold shadow-xs"
                      : "text-[#0f3d2e]/65 hover:text-[#0f3d2e] font-medium"
                  }`}
                >
                  {t}
                </button>
              ))}
            </div>
            <p className="text-center text-[11px] text-[#0f3d2e]/50 mt-2">
              Lesson bookings are managed in your My Lessons hub.
            </p>
          </div>

          {loadingProDash ? (
            <div className="space-y-3 animate-pulse">
              {[0, 1, 2].map((i) => (
                <div
                  key={i}
                  className="rounded-[22px] bg-[#fffdf7] border border-[#0f3d2e]/10 p-4 space-y-3"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="space-y-2 flex-1">
                      <div className="h-4 w-40 rounded-lg bg-[#0f3d2e]/15" />
                      <div className="h-3 w-24 rounded-full bg-[#0f3d2e]/10" />
                    </div>
                    <div className="h-6 w-16 rounded-full bg-[#c9f26b]/55" />
                  </div>
                  <div className="flex items-center justify-between pt-1">
                    <div className="h-5 w-24 rounded-lg bg-[#0f3d2e]/12" />
                    <div className="w-9 h-9 rounded-full bg-[#0f3d2e]/10" />
                  </div>
                </div>
              ))}
            </div>
          ) : proTab === "services" ? (
            <div className="space-y-1.5">
              {services.length > 0 && (
                <p className="text-[10.5px] font-bold uppercase tracking-[0.14em] text-[#0f3d2e] px-0.5 pb-0.5">
                  {`YOUR SERVICES · ${services.length}`}
                </p>
              )}
              {services.length === 0 ? (
                <div className="rounded-2xl bg-[#fffdf7] border border-dashed border-[#0f3d2e]/15 p-6 text-center text-[13px] text-[#0f3d2e]/65">
                  Tap <strong>+ Add Service</strong> above to publish your first coaching package.
                </div>
              ) : (
                services.map((svc) => (
                  <div
                    key={svc.id}
                    className="rounded-[15px] bg-[#fffdf7] border border-[#0f3d2e]/10 px-3.5 py-2 shadow-2xs space-y-1"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <TranslatableText
                          text={svc.title}
                          className="font-sans text-[13.5px] font-bold text-[#0f3d2e] leading-tight"
                        />
                        <p className="font-sans text-[11px] text-[#0f3d2e]/55 mt-0.5">
                          {normalizeServiceCategory(svc.category)} · {svc.durationMinutes} min
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          const willActivate = !svc.isActive;
                          setConfirmSheet({
                            tone: willActivate ? "primary" : "danger",
                            title: willActivate ? "Activate Coaching Service?" : "Pause Coaching Service?",
                            description: willActivate
                              ? `"${svc.title}" will be visible to players for new bookings immediately.`
                              : `"${svc.title}" will be hidden from new player bookings. Existing confirmed lessons remain intact.`,
                            summary: `${svc.title} · ${formatMoney(svc.price, svc.currency)}`,
                            confirmLabel: willActivate ? "Activate Service" : "Pause Service",
                            onConfirm: () => handleToggleServiceActive(svc),
                          });
                        }}
                        className="inline-flex items-center gap-1.5 cursor-pointer shrink-0 pt-0.5"
                      >
                        <span
                          className={`text-[10.5px] ${
                            svc.isActive
                              ? "font-semibold text-[#1f6b4f]"
                              : "font-medium text-[#0f3d2e]/45"
                          }`}
                        >
                          {svc.isActive ? "Active" : "Paused"}
                        </span>
                        <div
                          className={`w-8 h-[18px] rounded-full relative transition-colors ${
                            svc.isActive ? "bg-[#c9f26b]" : "bg-[#e3ded2]"
                          }`}
                        >
                          <div
                            className={`absolute top-[2px] w-[14px] h-[14px] rounded-full transition-all ${
                              svc.isActive ? "left-[16px] bg-[#0f3d2e]" : "left-[2px] bg-white"
                            }`}
                          />
                        </div>
                      </button>
                    </div>
                    <div className="flex items-center justify-between">
                      <span className="font-sans text-[13.5px] font-bold text-[#0f3d2e] tabular-nums">
                        {formatMoney(svc.price, svc.currency)}
                      </span>
                      <button
                        type="button"
                        onClick={() => {
                          setEditingService(svc);
                          setSvcTitle(svc.title);
                          setSvcCategory(normalizeServiceCategory(svc.category));
                          setSvcCategoryOpen(false);
                          setSvcDesc(svc.description || "");
                          setSvcDuration(String(svc.durationMinutes));
                          setSvcBufferMinutes(String(svc.bufferMinutes ?? 0));
                          setSvcMaxPlayers(String(svc.maxPlayers ?? 1));
                          setSvcSessionCount(String(svc.sessionCount ?? 1));
                          setSvcPackValidityDays(
                            svc.packValidityDays === undefined ? 180 : svc.packValidityDays,
                          );
                          setSvcPrice(formatCommaAmount(svc.price));
                          setSvcPaymentMode(svc.paymentMode === "ONSITE" ? "ONSITE" : "ADVANCE");
                          setShowServiceModal(true);
                        }}
                        className="w-7 h-7 rounded-full bg-[#f5f1e6] grid place-items-center text-[#0f3d2e] cursor-pointer"
                        aria-label="Edit service"
                      >
                        <Pencil className="w-3 h-3" />
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>
          ) : proTab === "availability" ? (
            <div className="space-y-3.5">
              {/* Availability Sub-Tabs: Weekly Availability | Days Off (Level 2 — Crisp White Track + Lime Active Pill) */}
              <div className="flex rounded-xl bg-white border border-[#0f3d2e]/12 shadow-2xs p-1 shrink-0">
                <button
                  type="button"
                  onClick={() => setAvailSubTab("weekly")}
                  className={`flex-1 py-2 rounded-lg text-[13px] transition-all cursor-pointer inline-flex items-center justify-center ${
                    availSubTab === "weekly"
                      ? "bg-[#c9f26b] text-[#0f3d2e] font-bold shadow-2xs"
                      : "text-[#0f3d2e]/65 hover:text-[#0f3d2e] font-medium"
                  }`}
                >
                  Weekly Availability
                </button>
                <button
                  type="button"
                  onClick={() => setAvailSubTab("days-off")}
                  className={`flex-1 py-2 rounded-lg text-[13px] transition-all cursor-pointer inline-flex items-center justify-center gap-1.5 ${
                    availSubTab === "days-off"
                      ? "bg-[#c9f26b] text-[#0f3d2e] font-bold shadow-2xs"
                      : "text-[#0f3d2e]/65 hover:text-[#0f3d2e] font-medium"
                  }`}
                >
                  <span>Days Off</span>
                  {Array.isArray(proDashboard?.blockedSlots) &&
                    proDashboard.blockedSlots.length > 0 && (
                      <span
                        className={`px-1.5 py-0.5 rounded-full text-[10px] font-bold leading-none ${
                          availSubTab === "days-off"
                            ? "bg-[#0f3d2e] text-[#c9f26b]"
                            : "bg-[#f5f1e6] text-[#0f3d2e]"
                        }`}
                      >
                        {proDashboard.blockedSlots.length}
                      </span>
                    )}
                </button>
              </div>

              {availSubTab === "weekly" ? (
                <div className="space-y-2.5">
                  {availDraft.map((row, idx) => (
                    <div
                      key={row.dayOfWeek}
                      className="rounded-2xl bg-[#fffdf7] border border-[#0f3d2e]/10 px-3.5 py-3 flex flex-col gap-2.5 overflow-hidden"
                    >
                      <div className="flex items-center justify-between gap-2 min-w-0">
                        <button
                          type="button"
                          onClick={() =>
                            setAvailDraft((prev) =>
                              prev.map((r, i) => (i === idx ? { ...r, isActive: !r.isActive } : r)),
                            )
                          }
                          className="flex items-center gap-2.5 cursor-pointer shrink-0"
                        >
                          <div
                            className={`w-9 h-5 rounded-full relative transition-colors ${
                              row.isActive ? "bg-[#c9f26b]" : "bg-[#e3ded2]"
                            }`}
                          >
                            <div
                              className={`absolute top-0.5 w-4 h-4 rounded-full transition-all ${
                                row.isActive ? "left-4.5 bg-[#0f3d2e]" : "left-0.5 bg-white"
                              }`}
                            />
                          </div>
                          <span className="text-[13.5px] font-bold text-[#0f3d2e] text-left">
                            {DAY_NAMES[row.dayOfWeek]}
                          </span>
                        </button>
                        {row.isActive && formatDayHoursWindow(row.startTime, row.endTime) ? (
                          <span className="text-[11px] font-semibold text-[#1f6b4f] bg-[#f5f1e6] border border-[#0f3d2e]/10 px-2.5 py-0.5 rounded-full whitespace-nowrap shrink-0">
                            {formatDayHoursWindow(row.startTime, row.endTime)} open
                          </span>
                        ) : (
                          <span className="text-[11px] font-medium text-[#0f3d2e]/45 whitespace-nowrap shrink-0">
                            Unavailable
                          </span>
                        )}
                      </div>
                      <div className="grid grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-center gap-2 text-[12px]">
                        <input
                          type="time"
                          value={row.startTime}
                          disabled={!row.isActive}
                          onChange={(e) =>
                            setAvailDraft((prev) =>
                              prev.map((r, i) => (i === idx ? { ...r, startTime: e.target.value } : r)),
                            )
                          }
                          className="w-full min-w-0 rounded-xl bg-[#f5f1e6] border border-[#0f3d2e]/10 px-2.5 py-2 text-[#0f3d2e] font-semibold disabled:opacity-40"
                        />
                        <span className="text-[#0f3d2e]/45 font-semibold shrink-0">–</span>
                        <input
                          type="time"
                          value={row.endTime}
                          disabled={!row.isActive}
                          onChange={(e) =>
                            setAvailDraft((prev) =>
                              prev.map((r, i) => (i === idx ? { ...r, endTime: e.target.value } : r)),
                            )
                          }
                          className="w-full min-w-0 rounded-xl bg-[#f5f1e6] border border-[#0f3d2e]/10 px-2.5 py-2 text-[#0f3d2e] font-semibold disabled:opacity-40"
                        />
                      </div>
                    </div>
                  ))}
                  <button
                    type="button"
                    disabled={savingAvail}
                    onClick={() => {
                      const activeDays = availDraft.filter((r) => r.isActive).length;
                      setConfirmSheet({
                        tone: "primary",
                        title: "Save Weekly Availability?",
                        description:
                          "Players will see bookable slots based on this recurring weekly schedule (excluding any blocked Days Off).",
                        summary: `${activeDays} active ${activeDays === 1 ? "day" : "days"} · ${7 - activeDays} ${7 - activeDays === 1 ? "day" : "days"} off`,
                        confirmLabel: "Save Schedule",
                        onConfirm: handleSaveAvailability,
                      });
                    }}
                    className="w-full h-11 rounded-full bg-[#0f3d2e] text-white text-[13.5px] font-semibold mt-2 cursor-pointer"
                  >
                    {savingAvail ? "Saving..." : "Save Weekly Availability"}
                  </button>
                </div>
              ) : (
                <div className="space-y-3">
                  <div>
                    <span className="text-[10.5px] font-bold uppercase tracking-[0.16em] text-[#1f6b4f] block">
                      DAYS OFF / UNAVAILABLE DATES
                    </span>
                    <p className="text-[12px] text-[#0f3d2e]/60 mt-0.5">
                      Block specific dates when you&apos;re away or playing tournaments.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      const def = dateOptions[0]?.iso || "";
                      const now = new Date();
                      setEditingBlockId(null);
                      setBlockMode("single");
                      setBlockCalMonth(new Date(now.getFullYear(), now.getMonth(), 1));
                      setBlockStartDate(def);
                      setBlockEndDate(def);
                      setBlockFullDay(true);
                      setBlockReason("");
                      setShowBlockModal(true);
                    }}
                    className="w-full h-11 rounded-full bg-[#c9f26b] hover:bg-[#bdf052] text-[#0f3d2e] text-[13px] font-semibold flex items-center justify-center gap-1.5 cursor-pointer transition-colors shadow-2xs"
                  >
                    <Plus className="w-4 h-4 stroke-[2.5]" />
                    <span>Block Date</span>
                  </button>

                  {Array.isArray(proDashboard?.blockedSlots) &&
                  proDashboard.blockedSlots.length > 0 ? (
                    <div className="space-y-2">
                      {proDashboard.blockedSlots.map((bs: any) => {
                        const s = new Date(bs.startAt);
                        const e = new Date(bs.endAt);
                        const sameDay =
                          s.toISOString().slice(0, 10) === e.toISOString().slice(0, 10);
                        const rangeLabel = sameDay
                          ? s.toLocaleDateString("en-US", {
                              month: "short",
                              day: "numeric",
                              year: "numeric",
                            })
                          : `${s.toLocaleDateString("en-US", {
                              month: "short",
                              day: "numeric",
                            })} – ${e.toLocaleDateString("en-US", {
                              month: "short",
                              day: "numeric",
                              year: "numeric",
                            })}`;
                        return (
                          <div
                            key={bs.id}
                            className="rounded-2xl bg-[#fffdf7] border border-[#0f3d2e]/10 px-3.5 py-3 flex items-center justify-between gap-2"
                          >
                            <div className="min-w-0">
                              <div className="text-[13px] font-bold text-[#0f3d2e] truncate">
                                {rangeLabel}
                              </div>
                              <div className="text-[11.5px] text-[#0f3d2e]/55 truncate">
                                {bs.reason || "Marked unavailable"}
                              </div>
                            </div>
                            <div className="flex items-center gap-1.5 shrink-0">
                              <button
                                type="button"
                                onClick={() => {
                                  const startIso = s.toISOString().slice(0, 10);
                                  const endIso = e.toISOString().slice(0, 10);
                                  const pad2 = (n: number) => String(n).padStart(2, "0");
                                  const isFullDay =
                                    bs.fullDay !== false &&
                                    ((s.getHours() === 0 && s.getMinutes() === 0 && e.getHours() >= 23) ||
                                      !sameDay);
                                  setEditingBlockId(bs.id);
                                  setBlockMode(sameDay ? "single" : "multiple");
                                  setBlockCalMonth(new Date(s.getFullYear(), s.getMonth(), 1));
                                  setBlockStartDate(startIso);
                                  setBlockEndDate(endIso);
                                  setBlockFullDay(isFullDay);
                                  if (!isFullDay) {
                                    setBlockStartTime(`${pad2(s.getHours())}:${pad2(s.getMinutes())}`);
                                    setBlockEndTime(`${pad2(e.getHours())}:${pad2(e.getMinutes())}`);
                                  }
                                  setBlockReason(bs.reason || "");
                                  setShowBlockModal(true);
                                }}
                                className="w-8 h-8 rounded-full bg-[#c9f26b] border border-[#0f3d2e]/10 text-[#0f3d2e] grid place-items-center shrink-0 cursor-pointer hover:bg-[#bdf052] transition-colors"
                                aria-label="Edit blocked date"
                              >
                                <Pencil className="w-3.5 h-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  setConfirmSheet({
                                    tone: "danger",
                                    title: "Remove Blocked Date?",
                                    description: `Players will be able to book coaching slots on ${rangeLabel} again according to your weekly schedule.`,
                                    summary: `${rangeLabel}${bs.reason ? ` · ${bs.reason}` : ""}`,
                                    confirmLabel: "Remove Block",
                                    onConfirm: () => handleDeleteBlockedSlot(bs.id),
                                  });
                                }}
                                className="w-8 h-8 rounded-full bg-rose-50 text-rose-600 grid place-items-center shrink-0 cursor-pointer hover:bg-rose-100"
                                aria-label="Remove blocked date"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  ) : (
                    <div className="rounded-2xl bg-[#fffdf7] border border-dashed border-[#0f3d2e]/15 p-5 text-center text-[12.5px] text-[#0f3d2e]/60">
                      No blocked dates set. Your recurring weekly schedule applies to all upcoming
                      days.
                    </div>
                  )}
                </div>
              )}
            </div>
          ) : null}

          {!loadingProDash && proTab === "payouts" && (
            <div className="space-y-4">
              {loadingPayouts ? (
                <div className="space-y-3 animate-pulse">
                  {[0, 1, 2].map((i) => (
                    <div
                      key={i}
                      className="rounded-[20px] bg-[#fffdf7] border border-[#0f3d2e]/10 p-4 space-y-2"
                    >
                      <div className="h-4 w-36 rounded-lg bg-[#0f3d2e]/15" />
                      <div className="h-3 w-28 rounded-full bg-[#0f3d2e]/10" />
                    </div>
                  ))}
                </div>
              ) : (
                <>
                  {/* Payouts Sub-Tabs: Payout Requests | Transactions (Level 2 — Crisp White Track + Lime Active Pill) */}
                  <div className="flex rounded-xl bg-white border border-[#0f3d2e]/12 shadow-2xs p-1 shrink-0">
                    <button
                      type="button"
                      onClick={() => setPayoutSubTab("requests")}
                      className={`flex-1 py-2 rounded-lg text-[13px] transition-all cursor-pointer inline-flex items-center justify-center gap-1.5 whitespace-nowrap ${
                        payoutSubTab === "requests"
                          ? "bg-[#c9f26b] text-[#0f3d2e] font-bold shadow-2xs"
                          : "text-[#0f3d2e]/65 hover:text-[#0f3d2e] font-medium"
                      }`}
                    >
                      <span>Payout Requests</span>
                      {Array.isArray(proPayoutLedger?.payouts) && proPayoutLedger.payouts.length > 0 && (
                        <span
                          className={`px-1.5 py-0.5 rounded-full text-[10px] font-bold leading-none ${
                            payoutSubTab === "requests"
                              ? "bg-[#0f3d2e] text-[#c9f26b]"
                              : "bg-[#f5f1e6] text-[#0f3d2e]"
                          }`}
                        >
                          {proPayoutLedger.payouts.length}
                        </span>
                      )}
                    </button>
                    <button
                      type="button"
                      onClick={() => setPayoutSubTab("transactions")}
                      className={`flex-1 py-2 rounded-lg text-[13px] transition-all cursor-pointer inline-flex items-center justify-center gap-1.5 whitespace-nowrap ${
                        payoutSubTab === "transactions"
                          ? "bg-[#c9f26b] text-[#0f3d2e] font-bold shadow-2xs"
                          : "text-[#0f3d2e]/65 hover:text-[#0f3d2e] font-medium"
                      }`}
                    >
                      <span>Transactions</span>
                      {Array.isArray(proPayoutLedger?.transactions) &&
                        proPayoutLedger.transactions.length > 0 && (
                          <span
                            className={`px-1.5 py-0.5 rounded-full text-[10px] font-bold leading-none ${
                              payoutSubTab === "transactions"
                                ? "bg-[#0f3d2e] text-[#c9f26b]"
                                : "bg-[#f5f1e6] text-[#0f3d2e]"
                            }`}
                          >
                            {proPayoutLedger.transactions.length}
                          </span>
                        )}
                    </button>
                  </div>

                  {payoutSubTab === "requests" ? (
                    <div className="space-y-2">
                      {Array.isArray(proPayoutLedger?.payouts) && proPayoutLedger.payouts.length > 0 ? (
                        proPayoutLedger.payouts.map((p: any) => {
                          const statusBadgeClass =
                            p.status === "PAID"
                              ? "bg-[#c9f26b] text-[#0f3d2e]"
                              : p.status === "APPROVED"
                                ? "bg-[#e8f5ed] text-[#1f6b4f]"
                                : p.status === "REJECTED"
                                  ? "bg-rose-50 text-rose-600"
                                  : "bg-[#f5f1e6] text-[#0f3d2e] border border-[#0f3d2e]/15";
                          return (
                            <div
                              key={p.id}
                              className="rounded-[20px] bg-[#fffdf7] border border-[#0f3d2e]/10 p-3.5 flex items-center justify-between gap-2"
                            >
                              <div className="min-w-0">
                                <div className="text-[13.5px] font-bold text-[#0f3d2e] truncate">
                                  {p.bankName} · {p.accountNumber}
                                </div>
                                <div className="text-[11.5px] text-[#0f3d2e]/55">
                                  {p.reference} ·{" "}
                                  {new Date(p.createdAt).toLocaleDateString("en-US", {
                                    month: "short",
                                    day: "numeric",
                                  })}
                                </div>
                              </div>
                              <div className="text-right shrink-0">
                                <div className="font-serif text-[15px] font-bold text-[#0f3d2e] tabular-nums">
                                  {formatMoney(p.amount, p.currency)}
                                </div>
                                <span
                                  className={`inline-block px-2 py-0.5 rounded-full text-[9.5px] font-bold uppercase ${statusBadgeClass}`}
                                >
                                  {String(p.status || "").replace(/_/g, " ")}
                                </span>
                              </div>
                            </div>
                          );
                        })
                      ) : (
                        <div className="rounded-2xl bg-[#fffdf7] border border-dashed border-[#0f3d2e]/15 p-4 text-center text-[12.5px] text-[#0f3d2e]/60">
                          No payout requests yet. Tap <strong>Withdraw</strong> above once you have at least <strong>₦10,000</strong> available.
                        </div>
                      )}
                    </div>
                  ) : (
                    <div className="space-y-2">
                      {Array.isArray(proPayoutLedger?.transactions) &&
                      proPayoutLedger.transactions.length > 0 ? (
                        proPayoutLedger.transactions.map((t: any) => {
                          const playerName =
                            `${t.player?.firstName || ""} ${t.player?.lastName || ""}`.trim() ||
                            "Player";
                          return (
                            <div
                              key={t.id}
                              className="rounded-[20px] bg-[#fffdf7] border border-[#0f3d2e]/10 p-3.5 flex items-center justify-between gap-2"
                            >
                              <div className="min-w-0">
                                <div className="text-[13.5px] font-bold text-[#0f3d2e] truncate">
                                  {t.service?.title}
                                </div>
                                <div className="text-[11.5px] text-[#0f3d2e]/55 truncate">
                                  {playerName} · {t.bookingCode}
                                </div>
                              </div>
                              <div className="text-right shrink-0">
                                <div className="font-serif text-[15px] font-bold text-[#1f6b4f] tabular-nums">
                                  +{formatMoney(t.proNetAmount, t.currency)}
                                </div>
                                <div className="text-[10.5px] text-[#0f3d2e]/45">
                                  Net · {String(t.status || "").replace(/_/g, " ")}
                                </div>
                              </div>
                            </div>
                          );
                        })
                      ) : (
                        <div className="rounded-2xl bg-[#fffdf7] border border-dashed border-[#0f3d2e]/15 p-4 text-center text-[12.5px] text-[#0f3d2e]/60">
                          No paid lesson transactions yet.
                        </div>
                      )}
                    </div>
                  )}
                </>
              )}
            </div>
          )}
        </div>
        </div>

        {/* Upgrade / Renew Plan Bottom Sheet (Checks activePlan and shows only eligible upgrades) */}
        {showUpgradePlanModal && (() => {
          const upgradeOptions: Array<{
            planType: "MID_YEARLY" | "YEARLY";
            title: string;
            duration: string;
            amount: number;
            badge?: string;
          }> = [];
          if (activePlan === "MONTHLY" || !activePlan) {
            upgradeOptions.push({
              planType: "MID_YEARLY",
              title: "6-Month Plan",
              duration: "180 Days",
              amount: midYearlyAmt,
              badge: midYearlySavingsPct > 0 ? `Save ${midYearlySavingsPct}%` : undefined,
            });
            upgradeOptions.push({
              planType: "YEARLY",
              title: "Yearly Plan",
              duration: "365 Days",
              amount: yearlyAmt,
              badge: "Best value",
            });
          } else if (activePlan === "MID_YEARLY") {
            upgradeOptions.push({
              planType: "YEARLY",
              title: "Yearly Plan",
              duration: "365 Days",
              amount: yearlyAmt,
              badge: "Best value",
            });
          } else {
            upgradeOptions.push({
              planType: "YEARLY",
              title: "Renew Yearly Plan",
              duration: "365 Days",
              amount: yearlyAmt,
              badge: "Best value",
            });
          }

          return (
            <div
              className="absolute inset-0 z-50 bg-[#0F172A]/50 backdrop-blur-[2px] flex flex-col justify-end animate-in fade-in duration-150"
              onClick={() => !subscribingPlan && setShowUpgradePlanModal(false)}
            >
              <div
                className="w-full max-w-[560px] mx-auto bg-[#f5f1e6] rounded-t-[28px] px-5 pt-3 pb-6 space-y-4 border-t border-[#0f3d2e]/15 max-h-[88%] overflow-y-auto animate-in slide-in-from-bottom duration-200"
                onClick={(e) => e.stopPropagation()}
              >
                <div className="w-10 h-1 rounded-full bg-[#0f3d2e]/20 mx-auto" />
                <div className="flex items-center justify-between">
                  <div>
                    <h3
                      className="font-serif text-[19px] font-bold text-[#0f3d2e]"
                      style={{ fontFamily: "'Fraunces', Georgia, Cambria, serif" }}
                    >
                      {activePlan === "YEARLY" ? "Renew Plan" : "Upgrade Plan"}
                    </h3>
                    <p className="text-[11.5px] text-[#1f6b4f]">
                      Remaining days carry over automatically
                    </p>
                  </div>
                  <button
                    type="button"
                    disabled={subscribingPlan !== null}
                    onClick={() => setShowUpgradePlanModal(false)}
                    className="w-8 h-8 rounded-full bg-white grid place-items-center text-[#0f3d2e] cursor-pointer"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>

                {/* Current Active Plan Summary */}
                <div className="rounded-2xl bg-[#0f3d2e] text-white px-4 py-3 flex items-center justify-between gap-2">
                  <div className="min-w-0">
                    <span className="text-[10px] font-bold uppercase tracking-[0.14em] text-[#c9f26b] block">
                      ACTIVE PLAN
                    </span>
                    <p className="text-[13px] font-semibold text-white truncate mt-0.5">
                      {`${activePlanTierLabel}${planExpiresLabel ? ` · Valid through ${planExpiresLabel}` : ""}`}
                    </p>
                  </div>
                  {planDaysLeft !== null && (
                    <span className="px-2.5 py-1 rounded-full bg-[#c9f26b] text-[#0f3d2e] text-[10.5px] font-bold shrink-0 tabular-nums">
                      {`${planDaysLeft} ${planDaysLeft === 1 ? "day left" : "days left"}`}
                    </span>
                  )}
                </div>

                {/* Eligible Upgrade Plans */}
                <div className="space-y-2.5">
                  {upgradeOptions.map((opt) => (
                    <button
                      key={opt.planType}
                      type="button"
                      disabled={subscribingPlan !== null}
                      onClick={() => {
                        setShowUpgradePlanModal(false);
                        void handleActivatePlan(opt.planType);
                      }}
                      className="w-full rounded-2xl bg-white hover:bg-[#fffdf7] border border-[#0f3d2e]/12 hover:border-[#0f3d2e] p-4 flex items-center justify-between gap-3 text-left transition-all cursor-pointer disabled:opacity-50"
                    >
                      <div className="min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="text-[14px] font-bold text-[#0f3d2e]">
                            {opt.title}
                          </span>
                          {opt.badge && (
                            <span className="px-2 py-0.5 rounded-full bg-[#c9f26b] text-[#0f3d2e] text-[10px] font-bold uppercase tracking-wide">
                              {opt.badge}
                            </span>
                          )}
                        </div>
                        <p className="text-[11.5px] text-[#0f3d2e]/60 mt-0.5">
                          {`${opt.duration} · 0% lesson commission`}
                        </p>
                      </div>
                      <div className="text-right shrink-0">
                        <div
                          className="font-serif text-[17px] font-bold text-[#0f3d2e] tabular-nums"
                          style={{ fontFamily: "'Fraunces', Georgia, Cambria, serif" }}
                        >
                          {formatMoney(opt.amount, "NGN")}
                        </div>
                        <span className="text-[10.5px] font-semibold text-[#1f6b4f]">
                          Select →
                        </span>
                      </div>
                    </button>
                  ))}
                </div>

                {/* Redeem Coupon Option inside Upgrade/Renew Sheet */}
                <div className="pt-2 border-t border-[#0f3d2e]/10 space-y-2">
                  <p className="text-[11px] font-bold uppercase tracking-[0.12em] text-[#1f6b4f]">
                    Or Redeem a Coupon Code
                  </p>
                  <div className="flex items-center gap-2">
                    <input
                      type="text"
                      value={couponCodeInput}
                      onChange={(e) => setCouponCodeInput(e.target.value.toUpperCase())}
                      placeholder="Enter coupon code"
                      className="flex-1 h-10 px-3 rounded-xl bg-white border border-[#0f3d2e]/15 text-[13px] font-mono font-semibold text-[#0f3d2e] placeholder:font-sans placeholder:font-normal placeholder:text-[#0f3d2e]/40 uppercase focus:outline-none focus:border-[#0f3d2e]"
                    />
                    <button
                      type="button"
                      disabled={redeemingCoupon || !couponCodeInput.trim()}
                      onClick={() => void handleRedeemCoupon()}
                      className="h-10 px-4 rounded-xl bg-[#0f3d2e] hover:bg-[#1f6b4f] text-[#c9f26b] text-[12.5px] font-bold shrink-0 cursor-pointer disabled:opacity-45 transition-colors"
                    >
                      {redeemingCoupon ? "..." : "Redeem"}
                    </button>
                  </div>
                </div>
              </div>
            </div>
          );
        })()}

        {/* Share Booking Link Bottom Sheet (Social Platforms + Copy + Native Share) */}
        {shareSheetData && (
          <div
            className="absolute inset-0 z-50 bg-[#0F172A]/50 backdrop-blur-[2px] flex flex-col justify-end animate-in fade-in duration-150"
            onClick={() => setShareSheetData(null)}
          >
            <div
              className="w-full rounded-t-[28px] bg-[#fffdf7] border-t border-[#0f3d2e]/10 px-5 pt-3 pb-7 space-y-4 shadow-2xl animate-in slide-in-from-bottom duration-200"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="w-10 h-1 rounded-full bg-[#0f3d2e]/20 mx-auto" />
              <div className="flex items-center justify-between gap-2">
                <div>
                  <h3 className="font-sans text-[16px] font-bold text-[#0f3d2e]">
                    Share Booking Link
                  </h3>
                  <p className="text-[11.5px] text-[#0f3d2e]/60">
                    Send your public coaching page directly to golfers
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setShareSheetData(null)}
                  className="w-8 h-8 rounded-full bg-[#f5f1e6] grid place-items-center text-[#0f3d2e] cursor-pointer"
                  aria-label="Close share sheet"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              {/* URL Preview + Copy */}
              <div className="flex items-center gap-2 rounded-2xl bg-[#f5f1e6] border border-[#0f3d2e]/10 p-2 pl-3">
                <span className="text-[11.5px] font-mono text-[#0f3d2e]/80 truncate flex-1">
                  {shareSheetData.url}
                </span>
                <button
                  type="button"
                  onClick={async () => {
                    await navigator.clipboard.writeText(shareSheetData.url).catch(() => null);
                    showToast?.("Booking link copied!", "success", "LINK COPIED");
                  }}
                  className="h-8 px-3 rounded-xl bg-[#0f3d2e] text-white text-[11px] font-semibold inline-flex items-center gap-1.5 shrink-0 cursor-pointer"
                >
                  <Copy className="w-3 h-3" />
                  <span>Copy</span>
                </button>
              </div>

              {/* Social Media Platform Grid */}
              <div className="grid grid-cols-3 gap-2.5">
                {[
                  {
                    label: "WhatsApp",
                    bg: "bg-[#25D366]/15 text-[#128C7E]",
                    href: `https://wa.me/?text=${encodeURIComponent(`${shareSheetData.text} ${shareSheetData.url}`)}`,
                    icon: (
                      <svg viewBox="0 0 24 24" className="w-[18px] h-[18px] fill-current" aria-hidden="true">
                        <path d="M12.03 2C6.5 2 2.02 6.48 2.02 12c0 1.77.46 3.5 1.34 5.02L2 22l5.12-1.34A9.96 9.96 0 0 0 12.03 22C17.55 22 22 17.52 22 12S17.55 2 12.03 2zm5.82 14.12c-.25.7-1.45 1.34-2 1.42-.52.08-1.18.11-1.9-.12-.44-.14-1-.33-1.72-.64-3.03-1.31-5.01-4.38-5.16-4.58-.15-.2-1.23-1.64-1.23-3.13s.78-2.22 1.06-2.52c.28-.3.61-.38.81-.38.2 0 .41 0 .59.01.19.01.44-.07.69.53.25.61.86 2.11.94 2.26.08.15.13.33.03.53-.1.2-.15.33-.3.5-.15.18-.32.4-.46.53-.15.15-.31.32-.13.62.18.3.79 1.31 1.7 2.12 1.17 1.04 2.16 1.37 2.46 1.52.3.15.48.13.66-.08.18-.2.76-.89.96-1.19.2-.3.41-.25.69-.15.28.1 1.77.84 2.08.99.3.15.51.23.58.35.08.13.08.73-.17 1.43z" />
                      </svg>
                    ),
                  },
                  {
                    label: "X (Twitter)",
                    bg: "bg-[#0f3d2e]/10 text-[#0f3d2e]",
                    href: `https://twitter.com/intent/tweet?text=${encodeURIComponent(shareSheetData.text)}&url=${encodeURIComponent(shareSheetData.url)}`,
                    icon: (
                      <svg viewBox="0 0 24 24" className="w-[16px] h-[16px] fill-current" aria-hidden="true">
                        <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z" />
                      </svg>
                    ),
                  },
                  {
                    label: "Facebook",
                    bg: "bg-[#1877F2]/15 text-[#1877F2]",
                    href: `https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(shareSheetData.url)}`,
                    icon: (
                      <svg viewBox="0 0 24 24" className="w-[18px] h-[18px] fill-current" aria-hidden="true">
                        <path d="M22 12.06C22 6.5 17.52 2 12 2S2 6.5 2 12.06c0 5.02 3.66 9.18 8.44 9.94v-7.03H7.9v-2.91h2.54V9.85c0-2.52 1.49-3.91 3.78-3.91 1.09 0 2.24.2 2.24.2v2.47h-1.26c-1.24 0-1.63.78-1.63 1.57v1.88h2.78l-.44 2.91h-2.34V22c4.78-.76 8.43-4.92 8.43-9.94z" />
                      </svg>
                    ),
                  },
                  {
                    label: "LinkedIn",
                    bg: "bg-[#0A66C2]/15 text-[#0A66C2]",
                    href: `https://www.linkedin.com/sharing/share-offsite/?url=${encodeURIComponent(shareSheetData.url)}`,
                    icon: (
                      <svg viewBox="0 0 24 24" className="w-[17px] h-[17px] fill-current" aria-hidden="true">
                        <path d="M19 3a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h14m-.5 15.5v-5.3a3.26 3.26 0 0 0-3.26-3.26c-.85 0-1.84.52-2.28 1.3v-1.11h-2.79v8.37h2.79v-4.93c0-.77.62-1.4 1.39-1.4a1.4 1.4 0 0 1 1.4 1.4v4.93h2.75M6.88 8.56a1.68 1.68 0 0 0 1.68-1.68c0-.93-.75-1.69-1.68-1.69a1.69 1.69 0 0 0-1.69 1.69c0 .93.76 1.68 1.69 1.68m1.39 9.94v-8.37H5.5v8.37h2.77z" />
                      </svg>
                    ),
                  },
                  {
                    label: "Telegram",
                    bg: "bg-[#0088CC]/15 text-[#0088CC]",
                    href: `https://t.me/share/url?url=${encodeURIComponent(shareSheetData.url)}&text=${encodeURIComponent(shareSheetData.text)}`,
                    icon: (
                      <svg viewBox="0 0 24 24" className="w-[18px] h-[18px] fill-current" aria-hidden="true">
                        <path d="M9.78 18.65l.28-4.23 7.68-6.92c.34-.31-.07-.46-.52-.19L7.74 13.3 3.64 12c-.88-.25-.89-.86.2-1.3l15.97-6.16c.73-.33 1.43.18 1.15 1.3l-2.72 12.81c-.19.91-.74 1.13-1.5.71L12.6 16.3l-1.99 1.93c-.23.23-.42.42-.83.42z" />
                      </svg>
                    ),
                  },
                  {
                    label: "Email",
                    bg: "bg-[#c9f26b]/55 text-[#0f3d2e]",
                    href: `mailto:?subject=${encodeURIComponent(shareSheetData.title)}&body=${encodeURIComponent(`${shareSheetData.text}\n\n${shareSheetData.url}`)}`,
                    icon: (
                      <svg viewBox="0 0 24 24" className="w-[18px] h-[18px] fill-none stroke-current" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                        <rect width="20" height="16" x="2" y="4" rx="2" />
                        <path d="m22 7-8.97 5.7a1.94 1.94 0 0 1-2.06 0L2 7" />
                      </svg>
                    ),
                  },
                ].map((item) => (
                  <a
                    key={item.label}
                    href={item.href}
                    target="_blank"
                    rel="noopener noreferrer"
                    onClick={() => setShareSheetData(null)}
                    className="rounded-2xl border border-[#0f3d2e]/10 bg-white hover:bg-[#f5f1e6]/60 py-3 px-2 flex flex-col items-center justify-center gap-1.5 no-underline transition-colors"
                  >
                    <span className={`w-9 h-9 rounded-xl grid place-items-center ${item.bg}`}>
                      {item.icon}
                    </span>
                    <span className="text-[11px] font-semibold text-[#0f3d2e]">
                      {item.label}
                    </span>
                  </a>
                ))}
              </div>

              {/* Native Device Share Sheet Button */}
              <button
                type="button"
                onClick={async () => {
                  const res = await nativeShare({
                    title: shareSheetData.title,
                    text: shareSheetData.text,
                    url: shareSheetData.url,
                    dialogTitle: "Share Booking Link",
                  });
                  if (res === "copied") {
                    showToast?.("Booking link copied!", "success", "LINK COPIED");
                  } else if (res === "shared") {
                    showToast?.("Shared!", "success", "SHARED");
                  }
                  setShareSheetData(null);
                }}
                className="w-full h-11 rounded-full bg-[#c9f26b] hover:bg-[#bdf052] text-[#0f3d2e] text-[12.5px] font-bold inline-flex items-center justify-center gap-2 cursor-pointer transition-colors"
              >
                <Share2 className="w-3.5 h-3.5" />
                <span>More Apps (Device Share)</span>
              </button>
            </div>
          </div>
        )}

        {/* Edit Coaching Bio & Specialties Bottom Sheet */}
        {showEditBioModal && (
          <div
            className="absolute inset-0 z-50 bg-[#0F172A]/50 backdrop-blur-[2px] flex flex-col justify-end animate-in fade-in duration-150"
            onClick={() => !savingProBio && setShowEditBioModal(false)}
          >
            <div
              className="w-full max-w-[560px] mx-auto bg-[#f5f1e6] rounded-t-[28px] px-5 pt-3 pb-6 space-y-4 border-t border-[#0f3d2e]/15 max-h-[88%] overflow-y-auto animate-in slide-in-from-bottom duration-200"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="w-10 h-1 rounded-full bg-[#0f3d2e]/20 mx-auto" />
              <div className="flex items-center justify-between">
                <div>
                  <h3
                    className="font-serif text-[19px] font-bold text-[#0f3d2e]"
                    style={{ fontFamily: "'Fraunces', Georgia, Cambria, serif" }}
                  >
                    Edit Coaching Bio
                  </h3>
                  <p className="text-[11.5px] text-[#1f6b4f]">
                    Shown on your public coach profile
                  </p>
                </div>
                <button
                  type="button"
                  disabled={savingProBio}
                  onClick={() => setShowEditBioModal(false)}
                  className="w-8 h-8 rounded-full bg-white grid place-items-center text-[#0f3d2e] cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="space-y-3.5">
                <div>
                  <div className="flex items-center justify-between mb-1.5">
                    <label className="text-[11px] font-medium uppercase tracking-[0.12em] text-[#0f3d2e]/70">
                      Coaching Bio
                    </label>
                    <span className="text-[11px] text-[#0f3d2e]/50 tabular-nums">
                      {draftProBio.trim().length}/1000
                    </span>
                  </div>
                  <textarea
                    rows={4}
                    maxLength={1000}
                    value={draftProBio}
                    onChange={(e) => setDraftProBio(e.target.value)}
                    placeholder="Share your coaching philosophy, certifications, and teaching focus..."
                    className="w-full rounded-xl bg-white border border-[#0f3d2e]/12 px-3.5 py-2.5 text-[13.5px] text-[#0f3d2e] leading-relaxed focus:outline-none focus:border-[#0f3d2e] resize-none"
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-medium uppercase tracking-[0.12em] text-[#0f3d2e]/70 mb-1.5">
                    Specialties
                  </label>
                  <div className="flex flex-wrap gap-1.5">
                    {SERVICE_CATEGORIES.map((spec) => {
                      const active = draftProSpecialties.includes(spec);
                      return (
                        <button
                          key={spec}
                          type="button"
                          onClick={() =>
                            setDraftProSpecialties((prev) =>
                              prev.includes(spec)
                                ? prev.filter((s) => s !== spec)
                                : [...prev, spec],
                            )
                          }
                          className={`px-3 py-1.5 rounded-full text-[11.5px] font-semibold border transition-all cursor-pointer ${
                            active
                              ? "bg-[#0f3d2e] border-[#0f3d2e] text-[#c9f26b]"
                              : "bg-white border-[#0f3d2e]/12 text-[#0f3d2e]/75"
                          }`}
                        >
                          {spec}
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>

              <button
                type="button"
                disabled={savingProBio || draftProBio.trim().length < 15}
                onClick={() => void handleSaveProBio()}
                className="w-full h-12 rounded-full bg-[#0f3d2e] hover:bg-[#1f6b4f] text-white text-[13.5px] font-semibold cursor-pointer disabled:opacity-50 transition-all"
              >
                {savingProBio ? "Saving..." : "Save Changes"}
              </button>
            </div>
          </div>
        )}

        {/* Request Payout Bottom Sheet (Contained strictly within phone frame + Dynamic Multi-Country + Owner Name Match) */}
        {showPayoutModal && (() => {
          const PAYOUT_COUNTRIES: Array<{
            code: string;
            label: string;
            accountLabel: string;
            accountPlaceholder: string;
            routingLabel?: string;
            routingPlaceholder?: string;
            isNumericOnly?: boolean;
            maxLength?: number;
          }> = [
            {
              code: "NG",
              label: "Nigeria",
              accountLabel: "Account Number (10-Digit NUBAN)",
              accountPlaceholder: "0123456789",
              isNumericOnly: true,
              maxLength: 10,
            },
            {
              code: "GH",
              label: "Ghana",
              accountLabel: "Account Number",
              accountPlaceholder: "Enter account number",
              isNumericOnly: true,
              maxLength: 16,
            },
            {
              code: "ZA",
              label: "South Africa",
              accountLabel: "Account Number",
              accountPlaceholder: "Enter account number",
              routingLabel: "Branch Code (Optional)",
              routingPlaceholder: "e.g. 250655",
              isNumericOnly: true,
              maxLength: 16,
            },
            {
              code: "KE",
              label: "Kenya",
              accountLabel: "Account Number",
              accountPlaceholder: "Enter account number",
              isNumericOnly: true,
              maxLength: 16,
            },
            {
              code: "GB",
              label: "United Kingdom",
              accountLabel: "Account Number (8 Digits)",
              accountPlaceholder: "12345678",
              routingLabel: "Sort Code",
              routingPlaceholder: "e.g. 20-00-00",
              isNumericOnly: true,
              maxLength: 12,
            },
            {
              code: "US",
              label: "United States",
              accountLabel: "Account Number",
              accountPlaceholder: "Enter account number",
              routingLabel: "ABA Routing Number",
              routingPlaceholder: "9-digit routing number",
              isNumericOnly: true,
              maxLength: 17,
            },
            {
              code: "CA",
              label: "Canada",
              accountLabel: "Account Number",
              accountPlaceholder: "Enter account number",
              routingLabel: "Transit / Institution #",
              routingPlaceholder: "e.g. 00123-003",
              isNumericOnly: true,
              maxLength: 16,
            },
            {
              code: "AE",
              label: "United Arab Emirates",
              accountLabel: "IBAN / Account Number",
              accountPlaceholder: "AE07 0331 2345 6789 0123 456",
              routingLabel: "SWIFT / BIC (Optional)",
              routingPlaceholder: "e.g. EBILAEAD",
              isNumericOnly: false,
              maxLength: 34,
            },
            {
              code: "EU",
              label: "Europe (SEPA)",
              accountLabel: "IBAN",
              accountPlaceholder: "DE89 3704 0044 0532 0130 00",
              routingLabel: "SWIFT / BIC (Optional)",
              routingPlaceholder: "e.g. COBADEFFXXX",
              isNumericOnly: false,
              maxLength: 34,
            },
            {
              code: "OTHER",
              label: "Other Country",
              accountLabel: "IBAN / Account Number",
              accountPlaceholder: "Enter IBAN or account number",
              routingLabel: "SWIFT / BIC / Routing Code",
              routingPlaceholder: "e.g. SWIFT or routing code",
              isNumericOnly: false,
              maxLength: 34,
            },
          ];
          const countryMeta =
            PAYOUT_COUNTRIES.find((c) => c.code === payoutCountry) || PAYOUT_COUNTRIES[0];
          const isNigeria = payoutCountry === "NG";
          const walletSymbol = getCurrencySymbol(earnings.currency || "NGN");

          const liveAvail =
            proPayoutLedger?.summary?.availableBalance ?? earnings.availableEarnings ?? 0;
          const livePendingLessons = proPayoutLedger?.summary?.pendingLessonsNet ?? 0;
          const livePendingPayouts = proPayoutLedger?.summary?.pendingPayouts ?? 0;
          const cleanAcct = isNigeria
            ? payoutAccountNumber.replace(/\D/g, "")
            : payoutAccountNumber.replace(/[^a-zA-Z0-9]/g, "").toUpperCase();
          const isAcctValid = isNigeria
            ? /^\d{10}$/.test(cleanAcct)
            : cleanAcct.length >= 6 && cleanAcct.length <= 34;
          const parsedAmt = parseCommaAmount(payoutAmount);
          const isValidAmount =
            Number.isFinite(parsedAmt) && parsedAmt >= 10000 && parsedAmt <= liveAvail;

          const HONORIFICS = new Set([
            "PRO",
            "MR",
            "MRS",
            "MS",
            "MISS",
            "DR",
            "CHIEF",
            "ENGR",
            "ARC",
            "ALH",
            "ALHAJI",
            "PASTOR",
            "REV",
            "SIR",
            "LADY",
          ]);
          const tokenizeName = (raw: string) =>
            String(raw || "")
              .toUpperCase()
              .replace(/[^A-Z0-9\s]/g, " ")
              .split(/\s+/)
              .filter((t) => t.length >= 2 && !HONORIFICS.has(t));
          const ownerProfileName =
            String(
              authenticatedPlayer?.name ||
                [authenticatedPlayer?.firstName, authenticatedPlayer?.lastName]
                  .filter(Boolean)
                  .join(" "),
            ).trim();
          const ownerTokens = tokenizeName(ownerProfileName);
          const bankTokens = new Set(tokenizeName(payoutAccountName));
          const hasEnteredAcctName = Boolean(payoutAccountName.trim());
          const matchedOwnerTokens = ownerTokens.filter((t) => bankTokens.has(t)).length;
          const requiredMatches = Math.min(2, ownerTokens.length);
          const accountNameMatchesOwner =
            hasEnteredAcctName &&
            (ownerTokens.length === 0 || matchedOwnerTokens >= requiredMatches);
          const showNameMismatchError = hasEnteredAcctName && !resolvingAccount && !accountNameMatchesOwner;

          const canSubmit =
            !submittingPayout &&
            !resolvingAccount &&
            isValidAmount &&
            Boolean(payoutBankName.trim()) &&
            isAcctValid &&
            accountNameMatchesOwner;

          return (
            <div
              className="absolute inset-0 z-50 bg-[#0F172A]/50 backdrop-blur-[2px] flex flex-col justify-end animate-in fade-in duration-150"
              onClick={() => !submittingPayout && setShowPayoutModal(false)}
            >
              <div
                className="w-full max-w-[560px] mx-auto bg-[#f5f1e6] rounded-t-[28px] px-5 pt-3 pb-6 space-y-4 border-t border-[#0f3d2e]/15 max-h-[88%] overflow-y-auto animate-in slide-in-from-bottom duration-200"
                onClick={(e) => e.stopPropagation()}
              >
                <div className="w-10 h-1 rounded-full bg-[#0f3d2e]/20 mx-auto" />
                <div className="flex items-center justify-between">
                  <div>
                    <h3
                      className="font-serif text-[19px] font-bold text-[#0f3d2e]"
                      style={{ fontFamily: "'Fraunces', Georgia, Cambria, serif" }}
                    >
                      Request Payout
                    </h3>
                    <p className="text-[11.5px] text-[#1f6b4f]">
                      Withdraw directly to your bank account
                    </p>
                  </div>
                  <button
                    type="button"
                    disabled={submittingPayout}
                    onClick={() => setShowPayoutModal(false)}
                    className="w-8 h-8 rounded-full bg-white grid place-items-center text-[#0f3d2e] cursor-pointer"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>

                {/* Settlement Breakdown Strip */}
                <div className="rounded-2xl bg-[#0f3d2e] text-white p-3.5 grid grid-cols-3 divide-x divide-white/15 text-center">
                  <div className="min-w-0 px-1">
                    <span className="text-[9.5px] font-bold uppercase tracking-wider text-[#c9f26b] block truncate">
                      AVAILABLE
                    </span>
                    <span className="font-serif text-[14.5px] font-bold block mt-0.5 truncate tabular-nums">
                      {formatMoney(liveAvail, earnings.currency)}
                    </span>
                  </div>
                  <div className="min-w-0 px-1">
                    <span className="text-[9.5px] font-bold uppercase tracking-wider text-white/60 block truncate">
                      PENDING
                    </span>
                    <span className="font-serif text-[14.5px] font-bold block mt-0.5 truncate tabular-nums">
                      {formatMoney(livePendingLessons, earnings.currency)}
                    </span>
                  </div>
                  <div className="min-w-0 px-1">
                    <span className="text-[9.5px] font-bold uppercase tracking-wider text-white/60 block truncate">
                      LOCKED
                    </span>
                    <span className="font-serif text-[14.5px] font-bold block mt-0.5 truncate tabular-nums">
                      {formatMoney(livePendingPayouts, earnings.currency)}
                    </span>
                  </div>
                </div>

                <div className="space-y-3">
                  <div>
                    <div className="flex items-center justify-between mb-1.5">
                      <label className="text-[11px] font-medium uppercase tracking-[0.12em] text-[#0f3d2e]/70">
                        Payout Amount ({walletSymbol})
                      </label>
                      <button
                        type="button"
                        onClick={() => setPayoutAmount(formatCommaAmount(Math.floor(liveAvail)))}
                        className="text-[11px] font-bold text-[#1f6b4f] hover:text-[#0f3d2e] cursor-pointer"
                      >
                        Max: {formatMoney(liveAvail, earnings.currency)}
                      </button>
                    </div>
                    <input
                      type="text"
                      inputMode="numeric"
                      value={payoutAmount}
                      onChange={(e) => setPayoutAmount(formatCommaAmount(e.target.value))}
                      placeholder="Min 10,000"
                      className="w-full h-11 rounded-xl bg-white border border-[#0f3d2e]/12 px-3.5 text-[13.5px] text-[#0f3d2e] tabular-nums focus:outline-none focus:border-[#0f3d2e]"
                    />
                    {payoutAmount && parsedAmt > 0 && parsedAmt < 10000 && (
                      <p className="text-[11px] text-rose-600 mt-1">
                        Minimum withdrawable balance is {walletSymbol}10,000.
                      </p>
                    )}
                    {payoutAmount && parsedAmt > liveAvail && (
                      <p className="text-[11px] text-rose-600 mt-1">
                        Exceeds available balance. Upcoming lessons unlock once marked completed.
                      </p>
                    )}
                  </div>

                  {/* Country Selector */}
                  <div>
                    <label className="block text-[11px] font-medium uppercase tracking-[0.12em] text-[#0f3d2e]/70 mb-1.5">
                      Bank Country
                    </label>
                    <div className="relative">
                      <select
                        value={payoutCountry}
                        onChange={(e) => {
                          setPayoutCountry(e.target.value);
                          setPayoutBankCode("");
                          setPayoutBankName("");
                          setPayoutAccountNumber("");
                          setPayoutRoutingCode("");
                          setAccountVerified(false);
                          setAccountResolveError(null);
                        }}
                        className="w-full h-11 appearance-none rounded-xl bg-white border border-[#0f3d2e]/12 px-3.5 pr-9 text-[13.5px] text-[#0f3d2e] focus:outline-none focus:border-[#0f3d2e] cursor-pointer"
                      >
                        {PAYOUT_COUNTRIES.map((c) => (
                          <option key={c.code} value={c.code}>
                            {c.label}
                          </option>
                        ))}
                      </select>
                      <ChevronDown className="w-4 h-4 text-[#0f3d2e]/45 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                    </div>
                  </div>

                  {/* Dynamic Bank Selector / Input */}
                  <div>
                    <label className="block text-[11px] font-medium uppercase tracking-[0.12em] text-[#0f3d2e]/70 mb-1.5">
                      Bank Name
                    </label>
                    {countryBanks.length > 0 ? (
                      <div className="relative">
                        <select
                          value={payoutBankCode}
                          onChange={(e) => {
                            const code = e.target.value;
                            const found = countryBanks.find((b) => b.code === code);
                            setPayoutBankCode(code);
                            setPayoutBankName(found?.name || "");
                            setAccountVerified(false);
                          }}
                          className="w-full h-11 appearance-none rounded-xl bg-white border border-[#0f3d2e]/12 px-3.5 pr-9 text-[13.5px] text-[#0f3d2e] focus:outline-none focus:border-[#0f3d2e] cursor-pointer"
                        >
                          <option value="">Select your bank...</option>
                          {countryBanks.map((bank) => (
                            <option key={`${bank.code}-${bank.name}`} value={bank.code}>
                              {bank.name}
                            </option>
                          ))}
                        </select>
                        <ChevronDown className="w-4 h-4 text-[#0f3d2e]/45 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                      </div>
                    ) : (
                      <input
                        type="text"
                        value={payoutBankName}
                        onChange={(e) => setPayoutBankName(e.target.value)}
                        placeholder={loadingBanks ? "Loading banks..." : "Enter your bank name"}
                        className="w-full h-11 rounded-xl bg-white border border-[#0f3d2e]/12 px-3.5 text-[13.5px] text-[#0f3d2e]"
                      />
                    )}
                  </div>

                  {/* Country-Specific Routing / Sort Code / SWIFT (when applicable) */}
                  {countryMeta.routingLabel && (
                    <div>
                      <label className="block text-[11px] font-medium uppercase tracking-[0.12em] text-[#0f3d2e]/70 mb-1.5">
                        {countryMeta.routingLabel}
                      </label>
                      <input
                        type="text"
                        value={payoutRoutingCode}
                        onChange={(e) => setPayoutRoutingCode(e.target.value.slice(0, 24))}
                        placeholder={countryMeta.routingPlaceholder}
                        className="w-full h-11 rounded-xl bg-white border border-[#0f3d2e]/12 px-3.5 text-[13.5px] text-[#0f3d2e] tracking-wider focus:outline-none focus:border-[#0f3d2e]"
                      />
                    </div>
                  )}

                  {/* Dynamic Account Number / IBAN */}
                  <div>
                    <label className="block text-[11px] font-medium uppercase tracking-[0.12em] text-[#0f3d2e]/70 mb-1.5">
                      {countryMeta.accountLabel}
                    </label>
                    <input
                      type="text"
                      inputMode={countryMeta.isNumericOnly ? "numeric" : "text"}
                      maxLength={countryMeta.maxLength || 34}
                      value={payoutAccountNumber}
                      onChange={(e) => {
                        const raw = e.target.value;
                        const cleaned = countryMeta.isNumericOnly
                          ? raw.replace(/\D/g, "").slice(0, countryMeta.maxLength || 16)
                          : raw.toUpperCase().slice(0, countryMeta.maxLength || 34);
                        setPayoutAccountNumber(cleaned);
                        setAccountVerified(false);
                      }}
                      placeholder={countryMeta.accountPlaceholder}
                      className="w-full h-11 rounded-xl bg-white border border-[#0f3d2e]/12 px-3.5 text-[13.5px] text-[#0f3d2e] tracking-wider tabular-nums focus:outline-none focus:border-[#0f3d2e]"
                    />
                  </div>

                  {/* Account Holder Name (Auto-resolved in NG, manual entry everywhere else) */}
                  <div>
                    <div className="flex items-center justify-between mb-1.5">
                      <label className="text-[11px] font-medium uppercase tracking-[0.12em] text-[#0f3d2e]/70">
                        Account Name
                      </label>
                      {isNigeria && resolvingAccount && (
                        <span className="text-[11px] font-semibold text-[#1f6b4f]">
                          Verifying NUBAN...
                        </span>
                      )}
                      {isNigeria && accountVerified && !resolvingAccount && (
                        <span className="inline-flex items-center gap-1 text-[11px] font-bold text-[#1f6b4f]">
                          <Check className="w-3 h-3 stroke-[3]" />
                          Verified
                        </span>
                      )}
                    </div>
                    <input
                      type="text"
                      value={payoutAccountName}
                      readOnly={isNigeria && accountVerified && !showNameMismatchError}
                      onChange={(e) => {
                        setPayoutAccountName(e.target.value);
                        if (accountVerified) setAccountVerified(false);
                      }}
                      placeholder={
                        isNigeria
                          ? "Auto-fills or enter your account name"
                          : "Enter account holder full name"
                      }
                      className={`w-full h-11 rounded-xl border px-3.5 text-[13.5px] text-[#0f3d2e] ${
                        showNameMismatchError
                          ? "bg-rose-50 border-rose-300 font-semibold text-rose-800"
                          : isNigeria && accountVerified
                            ? "bg-[#e8f5ed] border-[#1f6b4f]/30 font-semibold"
                            : "bg-white border-[#0f3d2e]/12"
                      }`}
                    />
                    {showNameMismatchError && (
                      <p className="text-[11px] font-medium text-rose-600 mt-1.5 leading-snug">
                        Account name must match your profile name ({ownerProfileName}). Payouts can
                        only be sent to a bank account in your own name.
                      </p>
                    )}
                    {isNigeria && accountResolveError && !accountVerified && (
                      <p className="text-[11px] text-amber-700 mt-1">{accountResolveError}</p>
                    )}
                  </div>
                </div>

                <button
                  type="button"
                  disabled={!canSubmit}
                  onClick={() => {
                    if (!canSubmit) return;
                    setConfirmSheet({
                      tone: "primary",
                      title: "Submit Payout Request?",
                      description: `Request a payout of ${formatMoney(parsedAmt, earnings.currency)} to ${payoutBankName.trim()} (${cleanAcct} · ${payoutAccountName.trim()})? This amount will be held securely until your payout is processed.`,
                      summary: `${formatMoney(parsedAmt, earnings.currency)} → ${payoutBankName.trim()}`,
                      confirmLabel: "Confirm & Submit",
                      onConfirm: handleRequestPayout,
                    });
                  }}
                  className="w-full h-12 rounded-full bg-[#0f3d2e] hover:bg-[#1f6b4f] disabled:opacity-50 disabled:cursor-not-allowed text-white text-[14px] font-semibold cursor-pointer transition-all"
                >
                  {submittingPayout
                    ? "Submitting..."
                    : resolvingAccount
                      ? "Verifying Account..."
                      : "Submit Payout Request"}
                </button>
              </div>
            </div>
          );
        })()}

        {/* Book on Behalf of a Busy Player — Full-Screen Coach View */}
        {showBookForPlayerScreen && (() => {
          const activeSvcs = services.filter((s) => s.isActive);
          const filteredStudents = bfpStudents.filter((st) => {
            const q = bfpSearch.trim().toLowerCase();
            if (!q) return true;
            return (
              st.name.toLowerCase().includes(q) ||
              st.email.toLowerCase().includes(q) ||
              (st.phone || "").toLowerCase().includes(q)
            );
          });
          const chosenSvc = activeSvcs.find((s) => s.id === bfpServiceId) || activeSvcs[0] || null;

          const handleSubmitBookForPlayer = async () => {
            if (!chosenSvc || !bfpSelectedSlot) {
              showToast?.("Select a service and an available time slot.", "error", "MISSING DETAILS");
              return;
            }
            if (bfpPlayerMode === "existing" && !bfpSelectedPlayerId) {
              showToast?.("Select a player from the list or switch to New Golfer.", "error", "SELECT PLAYER");
              return;
            }
            if (bfpPlayerMode === "new") {
              if (!bfpNewFirstName.trim() || !bfpNewLastName.trim()) {
                showToast?.("Enter the golfer's first name and last name.", "error", "MISSING NAME");
                return;
              }
              if (!bfpNewEmail.trim() || !bfpNewEmail.includes("@")) {
                showToast?.("Enter a valid email address.", "error", "INVALID EMAIL");
                return;
              }
              if (!bfpNewPhone.trim()) {
                showToast?.("Enter the golfer's phone number.", "error", "MISSING PHONE");
                return;
              }
              if (!bfpNewGender) {
                showToast?.("Select the golfer's gender.", "error", "MISSING GENDER");
                return;
              }
              if (!bfpNewClub.trim()) {
                showToast?.("Select the golfer's home golf club (or None).", "error", "MISSING CLUB");
                return;
              }
            }
            setBfpSubmitting(true);
            try {
              const res = await coachingApi.bookOnBehalfOfPlayer(
                {
                  serviceId: chosenSvc.id,
                  scheduledStart: bfpSelectedSlot.startIso,
                  ...(bfpPlayerMode === "existing"
                    ? { playerId: bfpSelectedPlayerId }
                    : {
                        newPlayer: {
                          firstName: bfpNewFirstName.trim(),
                          lastName: bfpNewLastName.trim(),
                          email: bfpNewEmail.trim(),
                          phone: bfpNewPhone.trim() || undefined,
                          gender: bfpNewGender || undefined,
                          homeClub: bfpNewClub.trim() || undefined,
                        },
                      }),
                  notes: bfpNotes.trim() || undefined,
                },
                token,
              );
              setShowBookForPlayerScreen(false);
              showToast?.(
                `Booked (${res.booking.bookingCode}) & emailed player!`,
                "success",
                "LESSON BOOKED",
              );
              void loadProDashboard();
            } catch (err: any) {
              showToast?.(err?.message || "Could not book lesson on behalf of player.", "error", "BOOKING FAILED");
            } finally {
              setBfpSubmitting(false);
            }
          };

          return (
            <div className="absolute inset-0 z-50 bg-[#f5f1e6] text-[#0f3d2e] flex flex-col h-full overflow-hidden animate-in slide-in-from-right duration-200">
              <header className="shrink-0 bg-[#f5f1e6] border-b border-[#0f3d2e]/10 px-5 pt-5 pb-3.5 flex items-center gap-3 z-10">
                <button
                  type="button"
                  onClick={() => setShowBookForPlayerScreen(false)}
                  aria-label="Back"
                  className="h-10 w-10 shrink-0 aspect-square rounded-full bg-[#fffdf7] hover:bg-white border border-[#0f3d2e]/12 grid place-items-center text-[#0f3d2e] active:scale-95 transition-all cursor-pointer"
                >
                  <ArrowLeft className="w-4 h-4 stroke-[2.2]" />
                </button>
                <div className="min-w-0 flex-1">
                  <h1
                    className="font-serif text-[20px] font-bold text-[#0f3d2e] leading-tight truncate"
                    style={{ fontFamily: "'Fraunces', Georgia, Cambria, serif" }}
                  >
                    Book for a Player
                  </h1>
                  <p className="text-[11.5px] text-[#0f3d2e]/60 truncate mt-0.5">
                    Player receives an email &amp; app notification
                  </p>
                </div>
              </header>

              <main className="flex-1 overflow-y-auto scrollbar-hide px-4 py-4 space-y-3.5">
                {/* 1. Player Selection Card */}
                <section className="rounded-[20px] bg-white border border-[#0f3d2e]/10 p-4 space-y-3">
                  <div className="flex rounded-xl bg-[#f5f1e6] border border-[#0f3d2e]/10 p-1">
                    <button
                      type="button"
                      onClick={() => setBfpPlayerMode("existing")}
                      className={`flex-1 py-2 rounded-lg text-[12px] font-semibold cursor-pointer transition-all ${
                        bfpPlayerMode === "existing"
                          ? "bg-[#0f3d2e] text-white shadow-xs"
                          : "text-[#0f3d2e]/65"
                      }`}
                    >
                      Registered Players
                    </button>
                    <button
                      type="button"
                      onClick={() => setBfpPlayerMode("new")}
                      className={`flex-1 py-2 rounded-lg text-[12px] font-semibold cursor-pointer transition-all ${
                        bfpPlayerMode === "new"
                          ? "bg-[#0f3d2e] text-white shadow-xs"
                          : "text-[#0f3d2e]/65"
                      }`}
                    >
                      New Golfer
                    </button>
                  </div>

                  {bfpPlayerMode === "existing" ? (
                    <div className="space-y-2.5">
                      <div className="relative">
                        <Search className="w-4 h-4 text-[#0f3d2e]/45 absolute left-3 top-1/2 -translate-y-1/2" />
                        <input
                          type="text"
                          value={bfpSearch}
                          onChange={(e) => setBfpSearch(e.target.value)}
                          placeholder="Search by name, email or phone..."
                          className="w-full h-10 pl-9 pr-3 rounded-xl bg-[#f5f1e6]/70 border border-[#0f3d2e]/12 text-[13px] text-[#0f3d2e] focus:outline-none focus:border-[#1f6b4f]"
                        />
                      </div>

                      {bfpLoadingStudents ? (
                        <p className="text-[12px] text-[#0f3d2e]/55 text-center py-4">
                          Loading players...
                        </p>
                      ) : filteredStudents.length === 0 ? (
                        <div className="rounded-xl bg-[#f5f1e6]/60 border border-dashed border-[#0f3d2e]/15 p-4 text-center text-[12px] text-[#0f3d2e]/60">
                          No matching player found. Tap <strong>New Golfer</strong> above to add them.
                        </div>
                      ) : (
                        <div className="max-h-44 overflow-y-auto space-y-1.5 pr-0.5">
                          {filteredStudents.map((st) => {
                            const selected = bfpSelectedPlayerId === st.id;
                            return (
                              <button
                                key={st.id}
                                type="button"
                                onClick={() => setBfpSelectedPlayerId(st.id)}
                                className={`w-full rounded-xl border px-3 py-2.5 text-left flex items-center justify-between gap-2 transition-all cursor-pointer ${
                                  selected
                                    ? "border-[#0f3d2e] bg-[#0f3d2e] text-white"
                                    : "border-[#0f3d2e]/10 bg-[#f5f1e6]/55 text-[#0f3d2e]"
                                }`}
                              >
                                <div className="min-w-0">
                                  <span className="block text-[13px] font-bold truncate">
                                    {st.name}
                                  </span>
                                  <span
                                    className={`block text-[11px] truncate ${
                                      selected ? "text-[#c9f26b]" : "text-[#0f3d2e]/55"
                                    }`}
                                  >
                                    {st.email}
                                    {st.bookingsCount > 0 ? ` · ${st.bookingsCount} booked` : ""}
                                  </span>
                                </div>
                                {selected && <Check className="w-4 h-4 text-[#c9f26b] shrink-0" />}
                              </button>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  ) : (
                    <div className="space-y-3">
                      <div className="grid grid-cols-2 gap-2.5">
                        <div>
                          <label className="block text-[10px] font-bold uppercase tracking-[0.12em] text-[#1f6b4f] mb-1">
                            First Name *
                          </label>
                          <input
                            type="text"
                            value={bfpNewFirstName}
                            onChange={(e) => setBfpNewFirstName(e.target.value)}
                            placeholder="e.g. Ada"
                            className="w-full h-10 px-3 rounded-xl bg-[#f5f1e6]/70 border border-[#0f3d2e]/12 text-[13px] text-[#0f3d2e] focus:outline-none focus:border-[#1f6b4f]"
                          />
                        </div>
                        <div>
                          <label className="block text-[10px] font-bold uppercase tracking-[0.12em] text-[#1f6b4f] mb-1">
                            Last Name *
                          </label>
                          <input
                            type="text"
                            value={bfpNewLastName}
                            onChange={(e) => setBfpNewLastName(e.target.value)}
                            placeholder="e.g. Obi"
                            className="w-full h-10 px-3 rounded-xl bg-[#f5f1e6]/70 border border-[#0f3d2e]/12 text-[13px] text-[#0f3d2e] focus:outline-none focus:border-[#1f6b4f]"
                          />
                        </div>
                      </div>
                      <div>
                        <label className="block text-[10px] font-bold uppercase tracking-[0.12em] text-[#1f6b4f] mb-1">
                          Email Address *
                        </label>
                        <input
                          type="email"
                          value={bfpNewEmail}
                          onChange={(e) => setBfpNewEmail(e.target.value)}
                          placeholder="golfer@example.com"
                          className="w-full h-10 px-3 rounded-xl bg-[#f5f1e6]/70 border border-[#0f3d2e]/12 text-[13px] text-[#0f3d2e] focus:outline-none focus:border-[#1f6b4f]"
                        />
                      </div>
                      <div className="grid grid-cols-2 gap-2.5">
                        <div>
                          <label className="block text-[10px] font-bold uppercase tracking-[0.12em] text-[#1f6b4f] mb-1">
                            Phone Number *
                          </label>
                          <input
                            type="tel"
                            value={bfpNewPhone}
                            onChange={(e) => setBfpNewPhone(e.target.value)}
                            placeholder="0803 123 4567"
                            className="w-full h-10 px-3 rounded-xl bg-[#f5f1e6]/70 border border-[#0f3d2e]/12 text-[13px] text-[#0f3d2e] focus:outline-none focus:border-[#1f6b4f]"
                          />
                        </div>
                        <div>
                          <label className="block text-[10px] font-bold uppercase tracking-[0.12em] text-[#1f6b4f] mb-1">
                            Gender *
                          </label>
                          <select
                            value={bfpNewGender}
                            onChange={(e) => setBfpNewGender(e.target.value as "" | "MALE" | "FEMALE")}
                            className="w-full h-10 px-3 rounded-xl bg-[#f5f1e6]/70 border border-[#0f3d2e]/12 text-[13px] text-[#0f3d2e] focus:outline-none focus:border-[#1f6b4f]"
                          >
                            <option value="">Select gender</option>
                            <option value="MALE">Male</option>
                            <option value="FEMALE">Female</option>
                          </select>
                        </div>
                      </div>
                      <div className="relative">
                        <label className="block text-[10px] font-bold uppercase tracking-[0.12em] text-[#1f6b4f] mb-1">
                          Home Golf Club *
                        </label>
                        <button
                          type="button"
                          onClick={() => {
                            setBfpClubDropdownOpen((prev) => !prev);
                            setBfpClubSearch("");
                          }}
                          className="w-full h-10 px-3 rounded-xl bg-[#f5f1e6]/70 border border-[#0f3d2e]/12 text-[13px] text-left flex items-center justify-between gap-2 focus:outline-none focus:border-[#1f6b4f] cursor-pointer"
                        >
                          <span
                            className={`truncate ${
                              bfpNewClub ? "text-[#0f3d2e] font-medium" : "text-[#0f3d2e]/45"
                            }`}
                          >
                            {bfpNewClub || "Select home golf club"}
                          </span>
                          <ChevronDown
                            className={`w-4 h-4 text-[#0f3d2e]/55 shrink-0 transition-transform ${
                              bfpClubDropdownOpen ? "rotate-180" : ""
                            }`}
                          />
                        </button>
                        {bfpClubDropdownOpen && (
                          <div className="mt-1.5 rounded-xl border border-[#0f3d2e]/15 bg-white shadow-lg overflow-hidden z-20">
                            <div className="p-2 border-b border-[#0f3d2e]/10 bg-[#f5f1e6]/60">
                              <div className="relative">
                                <Search className="w-3.5 h-3.5 text-[#0f3d2e]/45 absolute left-2.5 top-1/2 -translate-y-1/2" />
                                <input
                                  type="text"
                                  value={bfpClubSearch}
                                  onChange={(e) => setBfpClubSearch(e.target.value)}
                                  placeholder="Search golf clubs..."
                                  className="w-full h-8 pl-8 pr-2.5 rounded-lg border border-[#0f3d2e]/12 bg-white text-[12.5px] text-[#0f3d2e] focus:outline-none focus:border-[#1f6b4f]"
                                />
                              </div>
                            </div>
                            <div className="max-h-44 overflow-y-auto divide-y divide-[#0f3d2e]/8">
                              <button
                                type="button"
                                onClick={() => {
                                  setBfpNewClub("None");
                                  setBfpClubDropdownOpen(false);
                                }}
                                className={`w-full px-3 py-2 text-left text-[12.5px] flex items-center justify-between gap-2 cursor-pointer ${
                                  bfpNewClub.toLowerCase() === "none"
                                    ? "bg-[#f5f1e6] font-semibold text-[#0f3d2e]"
                                    : "text-[#0f3d2e]/70 hover:bg-[#f5f1e6]/60"
                                }`}
                              >
                                <span>None (Not a member of a club)</span>
                                {bfpNewClub.toLowerCase() === "none" && (
                                  <Check className="w-3.5 h-3.5 text-[#1f6b4f] shrink-0" />
                                )}
                              </button>
                              {bfpAllClubs
                                .filter((c) => {
                                  const q = bfpClubSearch.trim().toLowerCase();
                                  if (!q) return true;
                                  return (
                                    c.name.toLowerCase().includes(q) ||
                                    (c.location || "").toLowerCase().includes(q)
                                  );
                                })
                                .map((c) => {
                                  const selected =
                                    bfpNewClub.trim().toLowerCase() === c.name.toLowerCase();
                                  return (
                                    <button
                                      key={c.id}
                                      type="button"
                                      onClick={() => {
                                        setBfpNewClub(c.name);
                                        setBfpClubDropdownOpen(false);
                                      }}
                                      className={`w-full px-3 py-2 text-left flex items-center justify-between gap-2 cursor-pointer ${
                                        selected
                                          ? "bg-[#f5f1e6]"
                                          : "hover:bg-[#f5f1e6]/60"
                                      }`}
                                    >
                                      <div className="min-w-0">
                                        <span
                                          className={`block text-[13px] truncate ${
                                            selected
                                              ? "font-semibold text-[#0f3d2e]"
                                              : "font-medium text-[#0f3d2e]"
                                          }`}
                                        >
                                          {c.name}
                                        </span>
                                        {c.location && (
                                          <span className="block text-[11px] text-[#0f3d2e]/55 truncate">
                                            {c.location}
                                          </span>
                                        )}
                                      </div>
                                      {selected && (
                                        <Check className="w-3.5 h-3.5 text-[#1f6b4f] shrink-0" />
                                      )}
                                    </button>
                                  );
                                })}
                            </div>
                          </div>
                        )}
                      </div>
                      <p className="text-[11px] text-[#1f6b4f] bg-[#f5f1e6] border border-[#0f3d2e]/10 rounded-xl px-3 py-2 leading-snug">
                        A 1-click <strong>Set Password &amp; Claim Account</strong> link (valid 7 days) will be emailed to this golfer with their booking pass.
                      </p>
                    </div>
                  )}
                </section>

                {/* 2. Coaching Service & Date/Time Card */}
                <section className="rounded-[20px] bg-white border border-[#0f3d2e]/10 p-4 space-y-3.5">
                  <div>
                    <label className="block text-[10.5px] font-bold uppercase tracking-[0.12em] text-[#1f6b4f] mb-1.5">
                      Coaching Service
                    </label>
                    <select
                      value={bfpServiceId}
                      onChange={(e) => setBfpServiceId(e.target.value)}
                      className="w-full h-11 px-3 rounded-xl bg-[#f5f1e6]/70 border border-[#0f3d2e]/12 text-[13.5px] font-semibold text-[#0f3d2e] focus:outline-none focus:border-[#1f6b4f]"
                    >
                      {activeSvcs.map((svc) => (
                        <option key={svc.id} value={svc.id}>
                          {svc.title} · {svc.durationMinutes} min ({formatMoney(svc.price, svc.currency)})
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="block text-[10.5px] font-bold uppercase tracking-[0.12em] text-[#1f6b4f] mb-1.5">
                      Lesson Date
                    </label>
                    <button
                      type="button"
                      onClick={() => setShowBfpCalendar(true)}
                      className="w-full h-11 px-3.5 rounded-xl bg-[#f5f1e6]/70 border border-[#0f3d2e]/12 text-[13.5px] font-semibold text-[#0f3d2e] flex items-center justify-between gap-2 hover:border-[#1f6b4f] transition-colors cursor-pointer"
                    >
                      <span className="truncate">
                        {(() => {
                          if (!bfpDate || !/^\d{4}-\d{2}-\d{2}$/.test(bfpDate)) return "Select lesson date";
                          const [yy, mm, dd] = bfpDate.split("-").map(Number);
                          return new Date(yy, mm - 1, dd).toLocaleDateString("en-US", {
                            weekday: "short",
                            month: "short",
                            day: "numeric",
                            year: "numeric",
                          });
                        })()}
                      </span>
                      <Calendar className="w-4 h-4 text-[#1f6b4f] shrink-0" />
                    </button>
                  </div>

                  <div>
                    <label className="block text-[10.5px] font-bold uppercase tracking-[0.12em] text-[#1f6b4f] mb-1.5">
                      Available Time Slots
                    </label>
                    {bfpLoadingSlots ? (
                      <p className="text-[12px] text-[#0f3d2e]/55 py-2">Loading slots...</p>
                    ) : bfpSlots.length === 0 ? (
                      <p className="text-[12px] text-[#0f3d2e]/55 py-2">
                        No open slots on this date. Try another day.
                      </p>
                    ) : (
                      <div className="grid grid-cols-3 gap-2">
                        {bfpSlots.map((slot) => {
                          const active = bfpSelectedSlot?.startIso === slot.startIso;
                          return (
                            <button
                              key={slot.startIso}
                              type="button"
                              onClick={() => setBfpSelectedSlot(slot)}
                              className={`h-9 rounded-xl border text-[12px] font-bold cursor-pointer transition-all ${
                                active
                                  ? "border-[#0f3d2e] bg-[#0f3d2e] text-white"
                                  : "border-[#0f3d2e]/12 bg-[#f5f1e6]/60 text-[#0f3d2e]"
                              }`}
                            >
                              {slot.label}
                            </button>
                          );
                        })}
                      </div>
                    )}
                  </div>

                  <div>
                    <label className="block text-[10.5px] font-bold uppercase tracking-[0.12em] text-[#1f6b4f] mb-1.5">
                      Coach Note (Optional)
                    </label>
                    <textarea
                      rows={2}
                      value={bfpNotes}
                      onChange={(e) => setBfpNotes(e.target.value)}
                      placeholder="e.g. Bring driver and 7-iron..."
                      className="w-full rounded-xl bg-[#f5f1e6]/70 border border-[#0f3d2e]/12 p-3 text-[13px] text-[#0f3d2e] focus:outline-none focus:border-[#1f6b4f] resize-none"
                    />
                  </div>
                </section>
              </main>

              <footer className="shrink-0 bg-[#f5f1e6] border-t border-[#0f3d2e]/10 px-5 pt-3 pb-6">
                <button
                  type="button"
                  disabled={bfpSubmitting || !bfpSelectedSlot}
                  onClick={() => void handleSubmitBookForPlayer()}
                  className="w-full h-12 rounded-full bg-[#0f3d2e] hover:bg-[#1f6b4f] text-white text-[14px] font-semibold flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50 transition-colors"
                >
                  <span>
                    {bfpSubmitting ? "Booking & Notifying..." : "Confirm Booking & Email Player"}
                  </span>
                  <ArrowRight className="w-4 h-4 text-[#c9f26b]" />
                </button>
              </footer>

              <ConventionalCalendarModal
                open={showBfpCalendar}
                valueIso={bfpDate}
                title="Select Lesson Date"
                subtitle="Choose an upcoming date for this coaching session"
                minDate={new Date()}
                maxDate={new Date(new Date().getFullYear() + 2, 11, 31)}
                minYear={new Date().getFullYear()}
                maxYear={new Date().getFullYear() + 2}
                onSelect={(iso) => setBfpDate(iso)}
                onClose={() => setShowBfpCalendar(false)}
              />
            </div>
          );
        })()}

        {/* Add / Edit Coaching Service — Full-Screen Editorial View (UX Pilot) */}
        {showServiceModal && (() => {
          const parsedDurationNum = Math.max(15, Math.min(360, parseInt(svcDuration || "60", 10) || 60));
          const parsedPlayersNum = Math.max(1, Math.min(20, parseInt(svcMaxPlayers || "1", 10) || 1));
          const parsedLessonsNum = Math.max(1, Math.min(20, parseInt(svcSessionCount || "1", 10) || 1));
          const parsedRestNum = Math.max(0, Math.min(60, parseInt(svcBufferMinutes || "0", 10) || 0));
          const parsedFeeVal = parseCommaAmount(svcPrice);
          const durationPresets = [
            { label: "30m", mins: 30 },
            { label: "45m", mins: 45 },
            { label: "1h", mins: 60 },
            { label: "90m", mins: 90 },
            { label: "2h", mins: 120 },
          ];
          const liveSummaryFee =
            Number.isFinite(parsedFeeVal) && parsedFeeVal > 0
              ? formatMoney(parsedFeeVal, "NGN")
              : formatMoney(0, "NGN");

          return (
            <div className="absolute inset-0 z-50 bg-[#f5f1e6] text-[#0f3d2e] flex flex-col h-full overflow-hidden animate-in slide-in-from-right duration-200">
              {/* 1. Static Sticky Top Header */}
              <header className="shrink-0 bg-[#f5f1e6] border-b border-[#0f3d2e]/10 px-5 pt-5 pb-3.5 flex items-center gap-3 z-10">
                <button
                  type="button"
                  onClick={() => setShowServiceModal(false)}
                  aria-label="Back"
                  className="h-10 w-10 shrink-0 aspect-square rounded-full bg-[#fffdf7] hover:bg-white border border-[#0f3d2e]/12 grid place-items-center text-[#0f3d2e] active:scale-95 transition-all cursor-pointer"
                >
                  <ArrowLeft className="w-4 h-4 stroke-[2.2]" />
                </button>
                <div className="min-w-0 flex-1">
                  <h1
                    className="font-serif text-[20px] font-bold text-[#0f3d2e] leading-tight truncate"
                    style={{ fontFamily: "'Fraunces', Georgia, Cambria, serif" }}
                  >
                    {editingService ? "Edit Service" : "New Coaching Service"}
                  </h1>
                  <p className="text-[11.5px] text-[#0f3d2e]/60 truncate mt-0.5">
                    Published to your club&apos;s Book a Pro directory
                  </p>
                </div>
              </header>

              {/* 2. Scrollable 4-Card Editorial Form Body */}
              <main className="flex-1 overflow-y-auto scrollbar-hide px-4 py-4 space-y-3.5">
                {/* Card 1 — Service Details */}
                <section className="rounded-[20px] bg-white border border-[#0f3d2e]/10 p-4 space-y-4">
                  {/* SERVICE TITLE */}
                  <div>
                    <label className="block text-[10.5px] font-bold uppercase tracking-[0.12em] text-[#1f6b4f] mb-1.5">
                      Service Title
                    </label>
                    <input
                      type="text"
                      value={svcTitle}
                      onChange={(e) => setSvcTitle(e.target.value)}
                      placeholder="1-on-1 Swing Assessment"
                      className="w-full h-11 rounded-xl bg-[#f5f1e6]/70 border border-[#0f3d2e]/12 px-3.5 text-[13.5px] font-medium text-[#0f3d2e] placeholder:text-[#0f3d2e]/40 focus:outline-none focus:border-[#1f6b4f] focus:ring-2 focus:ring-[#c9f26b]/50 transition-all"
                    />
                  </div>

                  {/* COACHING CATEGORY (Accordion + Inline 12-Category Chip Picker) */}
                  <div>
                    <label className="block text-[10.5px] font-bold uppercase tracking-[0.12em] text-[#1f6b4f] mb-1.5">
                      Coaching Category
                    </label>
                    <button
                      type="button"
                      onClick={() => setSvcCategoryOpen((prev) => !prev)}
                      className="w-full h-11 rounded-xl bg-[#f5f1e6]/70 border border-[#0f3d2e]/12 px-3 text-[13.5px] text-[#0f3d2e] flex items-center justify-between gap-2.5 cursor-pointer hover:border-[#1f6b4f] transition-colors"
                    >
                      <span className="flex items-center gap-2.5 min-w-0">
                        <span className="w-7 h-7 rounded-lg bg-[#c9f26b] border border-[#0f3d2e]/10 flex items-center justify-center text-[#0f3d2e] shrink-0">
                          <Flag className="w-3.5 h-3.5" />
                        </span>
                        <span className="font-semibold text-[#0f3d2e] truncate">{svcCategory}</span>
                      </span>
                      <ChevronDown
                        className={`w-4 h-4 text-[#0f3d2e]/55 shrink-0 transition-transform duration-200 ${
                          svcCategoryOpen ? "rotate-180" : ""
                        }`}
                      />
                    </button>
                    {svcCategoryOpen && (
                      <div className="mt-2.5 flex flex-wrap gap-1.5 pt-1 animate-in fade-in duration-150">
                        {SERVICE_CATEGORIES.map((cat) => {
                          const selected = svcCategory === cat;
                          return (
                            <button
                              key={cat}
                              type="button"
                              onClick={() => {
                                setSvcCategory(cat);
                                setSvcCategoryOpen(false);
                              }}
                              className={`px-3 py-1.5 rounded-full text-[12px] font-semibold transition-all cursor-pointer ${
                                selected
                                  ? "bg-[#0f3d2e] text-white shadow-xs"
                                  : "bg-[#f5f1e6] text-[#0f3d2e] border border-[#0f3d2e]/12 hover:border-[#1f6b4f]"
                              }`}
                            >
                              {cat}
                            </button>
                          );
                        })}
                      </div>
                    )}
                  </div>

                  {/* WHAT PLAYERS WILL LEARN */}
                  <div>
                    <div className="flex items-center justify-between mb-1.5">
                      <label className="text-[10.5px] font-bold uppercase tracking-[0.12em] text-[#1f6b4f]">
                        What Players Will Learn
                      </label>
                      <span className="text-[11px] font-medium text-[#0f3d2e]/45">Optional</span>
                    </div>
                    <textarea
                      rows={3}
                      value={svcDesc}
                      onChange={(e) => setSvcDesc(e.target.value)}
                      placeholder="Short description of drills, focus areas, or equipment needed..."
                      className="w-full rounded-xl bg-[#f5f1e6]/70 border border-[#0f3d2e]/12 p-3 text-[13px] text-[#0f3d2e] placeholder:text-[#0f3d2e]/40 focus:outline-none focus:border-[#1f6b4f] focus:ring-2 focus:ring-[#c9f26b]/50 transition-all resize-none"
                    />
                  </div>
                </section>

                {/* Card 2 — Pricing & Duration */}
                <section className="rounded-[20px] bg-white border border-[#0f3d2e]/10 p-4 space-y-3.5">
                  <div className="grid grid-cols-2 gap-3">
                    {/* LESSON FEE */}
                    <div>
                      <label className="block text-[10.5px] font-bold uppercase tracking-[0.12em] text-[#1f6b4f] mb-1.5">
                        Lesson Fee (₦)
                      </label>
                      <div className="h-12 rounded-xl bg-[#f5f1e6]/70 border border-[#0f3d2e]/12 px-3 flex items-center gap-1.5 focus-within:border-[#1f6b4f] focus-within:ring-2 focus-within:ring-[#c9f26b]/50 transition-all">
                        <span className="text-[14px] font-bold text-[#0f3d2e]/55 shrink-0">₦</span>
                        <input
                          type="text"
                          inputMode="numeric"
                          value={svcPrice}
                          onChange={(e) => setSvcPrice(formatCommaAmount(e.target.value))}
                          placeholder="45,000"
                          className="w-full min-w-0 bg-transparent font-serif text-[18px] font-bold text-[#0f3d2e] tabular-nums placeholder:text-[#0f3d2e]/35 focus:outline-none"
                          style={{ fontFamily: "'Fraunces', Georgia, Cambria, serif" }}
                        />
                      </div>
                      <div className="mt-2 rounded-lg bg-[#c9f26b]/35 px-2 py-1.5 flex items-center gap-1.5">
                        <CheckCircle2 className="w-3.5 h-3.5 text-[#0f3d2e] shrink-0" />
                        <span className="text-[10px] font-semibold text-[#0f3d2e] leading-tight">
                          You keep 100% · 0% commission
                        </span>
                      </div>
                    </div>

                    {/* DURATION (MINS) */}
                    <div>
                      <label className="block text-[10.5px] font-bold uppercase tracking-[0.12em] text-[#1f6b4f] mb-1.5">
                        Duration (Mins)
                      </label>
                      <div className="h-12 rounded-xl bg-[#f5f1e6]/70 border border-[#0f3d2e]/12 px-3 flex items-center justify-between gap-1.5 focus-within:border-[#1f6b4f] focus-within:ring-2 focus-within:ring-[#c9f26b]/50 transition-all">
                        <input
                          type="number"
                          min={15}
                          max={360}
                          value={svcDuration}
                          onChange={(e) => setSvcDuration(e.target.value)}
                          placeholder="60"
                          className="w-full min-w-0 bg-transparent font-serif text-[18px] font-bold text-[#0f3d2e] tabular-nums placeholder:text-[#0f3d2e]/35 focus:outline-none"
                          style={{ fontFamily: "'Fraunces', Georgia, Cambria, serif" }}
                        />
                        <span className="text-[11.5px] font-semibold text-[#0f3d2e]/50 shrink-0">
                          min
                        </span>
                      </div>
                      {formatDurationHuman(svcDuration) && (
                        <p className="text-[11px] font-semibold text-[#1f6b4f] mt-2">
                          ≈ {formatDurationHuman(svcDuration)}
                        </p>
                      )}
                    </div>
                  </div>

                  {/* Quick Duration Preset Chips */}
                  <div className="grid grid-cols-5 gap-1.5 pt-0.5">
                    {durationPresets.map((preset) => {
                      const active = parsedDurationNum === preset.mins;
                      return (
                        <button
                          key={preset.label}
                          type="button"
                          onClick={() => setSvcDuration(String(preset.mins))}
                          className={`h-8 rounded-full text-[11.5px] font-bold transition-all cursor-pointer flex items-center justify-center ${
                            active
                              ? "bg-[#0f3d2e] text-white shadow-xs"
                              : "bg-[#f5f1e6] text-[#0f3d2e] border border-[#0f3d2e]/12 hover:border-[#1f6b4f]"
                          }`}
                        >
                          {preset.label}
                        </button>
                      );
                    })}
                  </div>
                </section>

                {/* Card 3 — Players, Lessons & Rest Gap (3-Column Stepper Tiles) */}
                <section className="rounded-[20px] bg-white border border-[#0f3d2e]/10 p-3.5">
                  <div className="grid grid-cols-3 gap-2">
                    {/* PLAYERS */}
                    <div className="rounded-2xl bg-[#f5f1e6] px-2 py-3 flex flex-col items-center text-center">
                      <span className="text-[10px] font-bold uppercase tracking-[0.12em] text-[#1f6b4f]">
                        Players
                      </span>
                      <div className="mt-2 flex items-center justify-center gap-2">
                        <button
                          type="button"
                          aria-label="Fewer players"
                          disabled={parsedPlayersNum <= 1}
                          onClick={() => setSvcMaxPlayers(String(Math.max(1, parsedPlayersNum - 1)))}
                          className="w-7 h-7 rounded-full bg-white border border-[#0f3d2e]/12 flex items-center justify-center text-[#0f3d2e] disabled:opacity-35 cursor-pointer active:scale-95 transition-all"
                        >
                          <Minus className="w-3 h-3" />
                        </button>
                        <span
                          className="font-serif text-[18px] font-bold text-[#0f3d2e] tabular-nums min-w-[20px]"
                          style={{ fontFamily: "'Fraunces', Georgia, Cambria, serif" }}
                        >
                          {parsedPlayersNum}
                        </span>
                        <button
                          type="button"
                          aria-label="More players"
                          disabled={parsedPlayersNum >= 20}
                          onClick={() => setSvcMaxPlayers(String(Math.min(20, parsedPlayersNum + 1)))}
                          className="w-7 h-7 rounded-full bg-white border border-[#0f3d2e]/12 flex items-center justify-center text-[#0f3d2e] disabled:opacity-35 cursor-pointer active:scale-95 transition-all"
                        >
                          <Plus className="w-3 h-3" />
                        </button>
                      </div>
                      <span className="text-[11px] font-semibold text-[#1f6b4f] mt-1.5">
                        {parsedPlayersNum === 1 ? "Private" : "Group"}
                      </span>
                      <span className="text-[9.5px] text-[#0f3d2e]/50 mt-0.5 leading-tight">
                        1 = Private · 2+ = Group
                      </span>
                    </div>

                    {/* LESSONS */}
                    <div className="rounded-2xl bg-[#f5f1e6] px-2 py-3 flex flex-col items-center text-center">
                      <span className="text-[10px] font-bold uppercase tracking-[0.12em] text-[#1f6b4f]">
                        Lessons
                      </span>
                      <div className="mt-2 flex items-center justify-center gap-2">
                        <button
                          type="button"
                          aria-label="Fewer lessons"
                          disabled={parsedLessonsNum <= 1}
                          onClick={() => setSvcSessionCount(String(Math.max(1, parsedLessonsNum - 1)))}
                          className="w-7 h-7 rounded-full bg-white border border-[#0f3d2e]/12 flex items-center justify-center text-[#0f3d2e] disabled:opacity-35 cursor-pointer active:scale-95 transition-all"
                        >
                          <Minus className="w-3 h-3" />
                        </button>
                        <span
                          className="font-serif text-[18px] font-bold text-[#0f3d2e] tabular-nums min-w-[20px]"
                          style={{ fontFamily: "'Fraunces', Georgia, Cambria, serif" }}
                        >
                          {parsedLessonsNum}
                        </span>
                        <button
                          type="button"
                          aria-label="More lessons"
                          disabled={parsedLessonsNum >= 20}
                          onClick={() => setSvcSessionCount(String(Math.min(20, parsedLessonsNum + 1)))}
                          className="w-7 h-7 rounded-full bg-white border border-[#0f3d2e]/12 flex items-center justify-center text-[#0f3d2e] disabled:opacity-35 cursor-pointer active:scale-95 transition-all"
                        >
                          <Plus className="w-3 h-3" />
                        </button>
                      </div>
                      <span className="text-[11px] font-semibold text-[#1f6b4f] mt-1.5">
                        {parsedLessonsNum === 1 ? "Single" : "Pack"}
                      </span>
                      <span className="text-[9.5px] text-[#0f3d2e]/50 mt-0.5 leading-tight">
                        1 = Single · 2+ = Pack
                      </span>
                    </div>

                    {/* REST GAP */}
                    <div className="rounded-2xl bg-[#f5f1e6] px-2 py-3 flex flex-col items-center text-center">
                      <span className="text-[10px] font-bold uppercase tracking-[0.12em] text-[#1f6b4f]">
                        Rest Gap
                      </span>
                      <div className="mt-2 flex items-center justify-center gap-2">
                        <button
                          type="button"
                          aria-label="Shorter rest"
                          disabled={parsedRestNum <= 0}
                          onClick={() => setSvcBufferMinutes(String(Math.max(0, parsedRestNum - 5)))}
                          className="w-7 h-7 rounded-full bg-white border border-[#0f3d2e]/12 flex items-center justify-center text-[#0f3d2e] disabled:opacity-35 cursor-pointer active:scale-95 transition-all"
                        >
                          <Minus className="w-3 h-3" />
                        </button>
                        <span
                          className="font-serif text-[18px] font-bold text-[#0f3d2e] tabular-nums min-w-[20px]"
                          style={{ fontFamily: "'Fraunces', Georgia, Cambria, serif" }}
                        >
                          {parsedRestNum}
                        </span>
                        <button
                          type="button"
                          aria-label="Longer rest"
                          disabled={parsedRestNum >= 60}
                          onClick={() => setSvcBufferMinutes(String(Math.min(60, parsedRestNum + 5)))}
                          className="w-7 h-7 rounded-full bg-white border border-[#0f3d2e]/12 flex items-center justify-center text-[#0f3d2e] disabled:opacity-35 cursor-pointer active:scale-95 transition-all"
                        >
                          <Plus className="w-3 h-3" />
                        </button>
                      </div>
                      <span className="text-[11px] font-semibold text-[#1f6b4f] mt-1.5">
                        mins
                      </span>
                      <span className="text-[9.5px] text-[#0f3d2e]/50 mt-0.5 leading-tight">
                        Buffer after lesson
                      </span>
                    </div>
                  </div>

                  {/* Pack Expiry Selector — Shown ONLY when Lessons >= 2 (Multi-Lesson Pack) */}
                  {parsedLessonsNum > 1 && (
                    <div className="mt-3.5 pt-3.5 border-t border-[#0f3d2e]/10 space-y-2 animate-in fade-in duration-150">
                      <label className="block text-[10.5px] font-bold uppercase tracking-[0.12em] text-[#1f6b4f]">
                        Pack Expiry — Time to Finish All Lessons
                      </label>
                      <p className="text-[11.5px] text-[#0f3d2e]/65 leading-snug">
                        Choose how long a golfer has to use all {parsedLessonsNum} lessons after their first booking. Protects your rates and keeps students consistent.
                      </p>
                      <div className="grid grid-cols-3 gap-1.5 pt-0.5">
                        {(
                          [
                            { label: "30 days", value: 30 },
                            { label: "60 days", value: 60 },
                            { label: "90 days", value: 90 },
                            { label: "6 months", value: 180 },
                            { label: "1 year", value: 365 },
                            { label: "No expiry", value: null },
                          ] as const
                        ).map((opt) => {
                          const active = svcPackValidityDays === opt.value;
                          return (
                            <button
                              key={opt.label}
                              type="button"
                              onClick={() => setSvcPackValidityDays(opt.value)}
                              className={`h-8 rounded-full text-[11.5px] font-bold transition-all cursor-pointer flex items-center justify-center ${
                                active
                                  ? "bg-[#0f3d2e] text-white shadow-xs"
                                  : "bg-[#f5f1e6] text-[#0f3d2e] border border-[#0f3d2e]/12 hover:border-[#1f6b4f]"
                              }`}
                            >
                              {opt.label}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  )}
                </section>

                {/* Card 4 — Payment Method */}
                <section className="rounded-[20px] bg-white border border-[#0f3d2e]/10 p-4 space-y-3">
                  <label className="block text-[10.5px] font-bold uppercase tracking-[0.12em] text-[#1f6b4f]">
                    How Should Players Pay?
                  </label>
                  <div className="grid grid-cols-2 gap-2.5">
                    {/* Pay in Advance */}
                    <button
                      type="button"
                      onClick={() => setSvcPaymentMode("ADVANCE")}
                      className={`rounded-2xl border p-3.5 text-left transition-all cursor-pointer ${
                        svcPaymentMode === "ADVANCE"
                          ? "border-[#0f3d2e] bg-[#0f3d2e] text-white shadow-sm"
                          : "border-[#0f3d2e]/12 bg-[#fafaf7] text-[#0f3d2e] hover:border-[#1f6b4f]"
                      }`}
                    >
                      <div className="flex items-center justify-between mb-3">
                        <span className="w-8 h-8 rounded-lg bg-[#c9f26b] border border-[#0f3d2e]/10 flex items-center justify-center text-[#0f3d2e] shrink-0">
                          <CreditCard className="w-4 h-4" />
                        </span>
                        <span
                          className={`w-5 h-5 rounded-full flex items-center justify-center transition-colors ${
                            svcPaymentMode === "ADVANCE"
                              ? "bg-[#c9f26b] text-[#0f3d2e]"
                              : "border border-[#0f3d2e]/20 bg-white"
                          }`}
                        >
                          {svcPaymentMode === "ADVANCE" && <Check className="w-3 h-3 stroke-[3]" />}
                        </span>
                      </div>
                      <span className="block text-[13.5px] font-bold leading-snug">
                        Pay in Advance
                      </span>
                      <span
                        className={`block text-[11px] mt-0.5 ${
                          svcPaymentMode === "ADVANCE" ? "text-[#c9f26b]" : "text-[#0f3d2e]/60"
                        }`}
                      >
                        Online before lesson
                      </span>
                    </button>

                    {/* Pay Onsite */}
                    <button
                      type="button"
                      onClick={() => setSvcPaymentMode("ONSITE")}
                      className={`rounded-2xl border p-3.5 text-left transition-all cursor-pointer ${
                        svcPaymentMode === "ONSITE"
                          ? "border-[#0f3d2e] bg-[#0f3d2e] text-white shadow-sm"
                          : "border-[#0f3d2e]/12 bg-[#fafaf7] text-[#0f3d2e] hover:border-[#1f6b4f]"
                      }`}
                    >
                      <div className="flex items-center justify-between mb-3">
                        <span className="w-8 h-8 rounded-lg bg-[#c9f26b] border border-[#0f3d2e]/10 flex items-center justify-center text-[#0f3d2e] shrink-0">
                          <Wallet className="w-4 h-4" />
                        </span>
                        <span
                          className={`w-5 h-5 rounded-full flex items-center justify-center transition-colors ${
                            svcPaymentMode === "ONSITE"
                              ? "bg-[#c9f26b] text-[#0f3d2e]"
                              : "border border-[#0f3d2e]/20 bg-white"
                          }`}
                        >
                          {svcPaymentMode === "ONSITE" && <Check className="w-3 h-3 stroke-[3]" />}
                        </span>
                      </div>
                      <span className="block text-[13.5px] font-bold leading-snug">
                        Pay Onsite
                      </span>
                      <span
                        className={`block text-[11px] mt-0.5 ${
                          svcPaymentMode === "ONSITE" ? "text-[#c9f26b]" : "text-[#0f3d2e]/60"
                        }`}
                      >
                        Cash / POS at club
                      </span>
                    </button>
                  </div>
                </section>
              </main>

              {/* 3. Sticky Bottom Footer with Live Summary & CTA */}
              <footer className="shrink-0 bg-[#f5f1e6] border-t border-[#0f3d2e]/10 px-5 pt-3 pb-6 space-y-2.5">
                <p className="text-center text-[11.5px] font-medium text-[#0f3d2e]/65 truncate">
                  {`${svcTitle.trim() || "New Coaching Service"} · ${parsedDurationNum} min · ${liveSummaryFee}`}
                </p>
                <button
                  type="button"
                  disabled={savingService}
                  onClick={() => {
                    const parsedSvcPrice = parseCommaAmount(svcPrice);
                    if (!svcTitle.trim() || !Number.isFinite(parsedSvcPrice) || parsedSvcPrice <= 0) {
                      showToast?.("Please enter a valid title and price", "error", "MISSING FIELDS");
                      return;
                    }
                    setConfirmSheet({
                      tone: "primary",
                      title: editingService ? "Save Service Changes?" : "Publish New Service?",
                      description: editingService
                        ? `Update "${svcTitle.trim()}" (${svcCategory}) to ${formatMoney(parsedSvcPrice, "NGN")} for ${formatDurationHuman(svcDuration) || `${svcDuration} min`}?`
                        : `Publish "${svcTitle.trim()}" (${svcCategory}) so players at your club can book it for ${formatMoney(parsedSvcPrice, "NGN")}?`,
                      summary: `${svcTitle.trim()} · ${formatDurationHuman(svcDuration) || `${svcDuration} min`} · ${formatMoney(parsedSvcPrice, "NGN")}`,
                      confirmLabel: editingService ? "Confirm & Save" : "Confirm & Publish",
                      onConfirm: handleSaveService,
                    });
                  }}
                  className="w-full h-12 rounded-full bg-[#0f3d2e] hover:bg-[#1f6b4f] text-white text-[14px] font-semibold flex items-center justify-center gap-2 shadow-sm transition-colors cursor-pointer disabled:opacity-55"
                >
                  <span>
                    {savingService ? "Saving..." : editingService ? "Save Changes" : "Publish Service"}
                  </span>
                  <ArrowRight className="w-4 h-4 text-[#c9f26b]" />
                </button>
              </footer>
            </div>
          );
        })()}

        {/* Coach Post-Lesson Notes & Drills Bottom Sheet */}
        {notesModalBooking && (
          <div
            className="absolute inset-0 z-50 bg-[#0F172A]/50 backdrop-blur-[2px] flex flex-col justify-end"
            onClick={() => setNotesModalBooking(null)}
          >
            <div
              className="w-full max-w-[560px] mx-auto rounded-t-[28px] bg-[#f5f1e6] border-t border-[#0f3d2e]/12 p-5 space-y-4 shadow-2xl"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="w-10 h-1 rounded-full bg-[#0f3d2e]/15 mx-auto" />
              <div className="flex items-center justify-between">
                <h3
                  className="font-serif text-[20px] font-bold text-[#0f3d2e]"
                  style={{ fontFamily: "'Fraunces', Georgia, Cambria, serif" }}
                >
                  Lesson Notes &amp; Drills
                </h3>
                <button
                  type="button"
                  onClick={() => setNotesModalBooking(null)}
                  className="w-8 h-8 rounded-full bg-white border border-[#0f3d2e]/12 grid place-items-center text-[#0f3d2e] cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <textarea
                rows={4}
                value={coachNotesDraft}
                onChange={(e) => setCoachNotesDraft(e.target.value)}
                placeholder="Write swing thoughts, drills, or practice plan for your student..."
                className="w-full rounded-2xl bg-white border border-[#0f3d2e]/12 p-3 text-[13.5px] text-[#0f3d2e] focus:outline-none focus:border-[#1f6b4f]"
              />
              <button
                type="button"
                disabled={savingCoachNotes}
                onClick={async () => {
                  setSavingCoachNotes(true);
                  try {
                    await coachingApi.saveCoachNotes(
                      notesModalBooking.id,
                      coachNotesDraft.trim(),
                      token,
                    );
                    showToast?.("Lesson notes shared with student", "success", "NOTES SAVED");
                    setNotesModalBooking(null);
                    await loadProDashboard(true);
                  } catch (e: any) {
                    showToast?.(e?.message || "Could not save notes", "error", "ERROR");
                  } finally {
                    setSavingCoachNotes(false);
                  }
                }}
                className="w-full h-12 rounded-full bg-[#0f3d2e] hover:bg-[#1f6b4f] text-white font-semibold text-[14px] cursor-pointer disabled:opacity-50"
              >
                {savingCoachNotes ? "Saving..." : "Save & Share Notes"}
              </button>
            </div>
          </div>
        )}

        {/* Block Unavailable Date Bottom Sheet (A Day / Multiple Days + Conventional Calendar) */}
        {showBlockModal &&
          (() => {
            const today = new Date();
            const todayZero = new Date(today.getFullYear(), today.getMonth(), today.getDate());
            const calYear = blockCalMonth.getFullYear();
            const calMonth = blockCalMonth.getMonth();
            const firstDow = new Date(calYear, calMonth, 1).getDay();
            const daysInMonth = new Date(calYear, calMonth + 1, 0).getDate();
            const calCells: Array<number | null> = [
              ...Array.from({ length: firstDow }, () => null),
              ...Array.from({ length: daysInMonth }, (_, i) => i + 1),
            ];
            const isPastMonth =
              calYear < today.getFullYear() ||
              (calYear === today.getFullYear() && calMonth <= today.getMonth());

            const formatIsoLabel = (iso: string) => {
              if (!iso) return "";
              const [yr, mo, dy] = iso.split("-").map(Number);
              if (!yr || !mo || !dy) return iso;
              return `${MONTH_SHORT[mo - 1]} ${dy}, ${yr}`;
            };

            const handlePickCalDay = (iso: string) => {
              if (blockMode === "single") {
                setBlockStartDate(iso);
                setBlockEndDate(iso);
                return;
              }
              // Clean 2-step Start Date -> End Date picker for Multiple Days
              if (blockPickingField === "start") {
                setBlockStartDate(iso);
                if (blockEndDate && blockEndDate < iso) {
                  setBlockEndDate("");
                }
                setBlockPickingField("end");
                return;
              }
              // Picking End Date
              if (blockStartDate && iso < blockStartDate) {
                setBlockStartDate(iso);
                setBlockEndDate("");
                setBlockPickingField("end");
              } else {
                setBlockEndDate(iso);
              }
            };

            const selectedDaysCount = (() => {
              if (!blockStartDate || !blockEndDate) return 0;
              const s = new Date(`${blockStartDate}T00:00:00Z`).getTime();
              const e = new Date(`${blockEndDate}T00:00:00Z`).getTime();
              if (Number.isNaN(s) || Number.isNaN(e) || e < s) return 0;
              return Math.round((e - s) / 86400000) + 1;
            })();

            const isSaveDisabled =
              savingBlock ||
              (blockMode === "single"
                ? !blockStartDate
                : !blockStartDate || !blockEndDate || blockEndDate < blockStartDate);

            return (
              <div
                className="absolute inset-0 z-50 bg-[#0f3d2e]/55 backdrop-blur-[2px] flex flex-col justify-end"
                onClick={() => setShowBlockModal(false)}
              >
                <div
                  className="w-full max-w-[560px] mx-auto bg-[#f5f1e6] rounded-t-[28px] px-5 pt-3 pb-6 space-y-4 border-t border-[#0f3d2e]/15 max-h-[88%] overflow-y-auto scrollbar-hide animate-in slide-in-from-bottom duration-200"
                  onClick={(e) => e.stopPropagation()}
                >
                  <div className="w-10 h-1 rounded-full bg-[#0f3d2e]/20 mx-auto" />
                  <div className="flex items-center justify-between">
                    <div>
                      <h3
                        className="font-serif text-[18px] font-bold text-[#0f3d2e]"
                        style={{ fontFamily: "'Fraunces', Georgia, Cambria, serif" }}
                      >
                        {editingBlockId ? "Edit Unavailable Date" : "Block Unavailable Date"}
                      </h3>
                      <p className="text-[11.5px] text-[#0f3d2e]/65 mt-0.5">
                        {blockMode === "single"
                          ? blockStartDate
                            ? `Selected: ${formatIsoLabel(blockStartDate)}`
                            : "Tap a day on the calendar"
                          : blockStartDate && blockEndDate
                            ? `${formatIsoLabel(blockStartDate)} – ${formatIsoLabel(blockEndDate)} (${selectedDaysCount} ${selectedDaysCount === 1 ? "day" : "days"})`
                            : blockStartDate
                              ? `Start: ${formatIsoLabel(blockStartDate)} · Tap an end date`
                              : "Tap a start date, then an end date"}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setShowBlockModal(false)}
                      className="w-8 h-8 rounded-full bg-white border border-[#0f3d2e]/10 grid place-items-center text-[#0f3d2e] cursor-pointer"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>

                  {/* A Day (First) / Multiple Days Tab Switcher */}
                  <div className="flex p-1 rounded-full bg-[#ebe6da] border border-[#0f3d2e]/10">
                    <button
                      type="button"
                      onClick={() => {
                        setEditingBlockId(null);
                      setBlockMode("single");
                        const def = blockStartDate || dateOptions[0]?.iso || "";
                        setBlockStartDate(def);
                        setBlockEndDate(def);
                      }}
                      className={`flex-1 py-2 rounded-full text-[12.5px] font-semibold transition-all cursor-pointer ${
                        blockMode === "single"
                          ? "bg-[#0f3d2e] text-white shadow-xs"
                          : "text-[#0f3d2e]/65"
                      }`}
                    >
                      A Day
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setBlockMode("multiple");
                        // Clear pre-filled single date so Pro starts fresh picking Start Date -> End Date
                        setBlockStartDate("");
                        setBlockEndDate("");
                        setBlockPickingField("start");
                      }}
                      className={`flex-1 py-2 rounded-full text-[12.5px] font-semibold transition-all cursor-pointer ${
                        blockMode === "multiple"
                          ? "bg-[#0f3d2e] text-white shadow-xs"
                          : "text-[#0f3d2e]/65"
                      }`}
                    >
                      Multiple Days
                    </button>
                  </div>

                  {/* Tappable Start Date & End Date Boxes (Multiple Days Mode) */}
                  {blockMode === "multiple" && (
                    <div className="grid grid-cols-2 gap-2.5">
                      <button
                        type="button"
                        onClick={() => setBlockPickingField("start")}
                        className={`rounded-2xl p-3 text-left transition-all cursor-pointer border-2 ${
                          blockPickingField === "start"
                            ? "bg-white border-[#0f3d2e] shadow-2xs"
                            : "bg-[#fffdf7] border-[#0f3d2e]/10"
                        }`}
                      >
                        <span className="text-[10px] font-bold uppercase tracking-[0.12em] text-[#1f6b4f] block">
                          Start Date
                        </span>
                        <span
                          className={`text-[13px] font-semibold block mt-0.5 truncate ${
                            blockStartDate ? "text-[#0f3d2e]" : "text-[#0f3d2e]/40"
                          }`}
                        >
                          {blockStartDate ? formatIsoLabel(blockStartDate) : "Tap a start date"}
                        </span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setBlockPickingField("end")}
                        className={`rounded-2xl p-3 text-left transition-all cursor-pointer border-2 ${
                          blockPickingField === "end"
                            ? "bg-white border-[#0f3d2e] shadow-2xs"
                            : "bg-[#fffdf7] border-[#0f3d2e]/10"
                        }`}
                      >
                        <span className="text-[10px] font-bold uppercase tracking-[0.12em] text-[#1f6b4f] block">
                          End Date
                        </span>
                        <span
                          className={`text-[13px] font-semibold block mt-0.5 truncate ${
                            blockEndDate ? "text-[#0f3d2e]" : "text-[#0f3d2e]/40"
                          }`}
                        >
                          {blockEndDate ? formatIsoLabel(blockEndDate) : "Tap an end date"}
                        </span>
                      </button>
                    </div>
                  )}

                  {/* Conventional Calendar (Matches Register DOB Calendar) */}
                  <div className="rounded-2xl bg-white border border-[#0f3d2e]/12 p-3.5 shadow-2xs">
                    {/* Month & Year Controls */}
                    <div className="flex items-center justify-between gap-2 p-1.5 bg-[#f5f1e6] border border-[#0f3d2e]/10 rounded-xl mb-3">
                      <button
                        type="button"
                        disabled={isPastMonth}
                        onClick={() => setBlockCalMonth(new Date(calYear, calMonth - 1, 1))}
                        className={`h-9 w-9 rounded-lg bg-white border border-[#0f3d2e]/12 flex items-center justify-center shrink-0 transition-all ${
                          isPastMonth
                            ? "opacity-30 cursor-not-allowed text-slate-300"
                            : "text-[#0f3d2e] hover:border-[#1f6b4f] cursor-pointer"
                        }`}
                        aria-label="Previous Month"
                      >
                        <ChevronLeft className="h-4 w-4 stroke-[2.5]" />
                      </button>

                      <div className="flex items-center gap-1.5 flex-1 min-w-0">
                        <div className="relative flex-1 min-w-0">
                          <select
                            value={calMonth}
                            onChange={(e) =>
                              setBlockCalMonth(new Date(calYear, parseInt(e.target.value, 10), 1))
                            }
                            className="w-full h-9 bg-white border border-[#0f3d2e]/12 rounded-lg text-[13px] font-medium text-[#0f3d2e] px-2.5 pr-6 focus:outline-none focus:border-[#1f6b4f] cursor-pointer appearance-none truncate"
                          >
                            {MONTH_FULL.map((mName, idx) => (
                              <option key={mName} value={idx}>
                                {mName}
                              </option>
                            ))}
                          </select>
                          <ChevronDown className="w-3.5 h-3.5 text-[#0f3d2e]/45 absolute right-2 top-1/2 -translate-y-1/2 pointer-events-none" />
                        </div>

                        <div className="relative w-20 shrink-0">
                          <select
                            value={calYear}
                            onChange={(e) =>
                              setBlockCalMonth(new Date(parseInt(e.target.value, 10), calMonth, 1))
                            }
                            className="w-full h-9 bg-white border border-[#0f3d2e]/12 rounded-lg text-[13px] font-medium text-[#0f3d2e] px-2 pr-6 focus:outline-none focus:border-[#1f6b4f] cursor-pointer appearance-none"
                          >
                            {[today.getFullYear(), today.getFullYear() + 1, today.getFullYear() + 2].map(
                              (yr) => (
                                <option key={yr} value={yr}>
                                  {yr}
                                </option>
                              ),
                            )}
                          </select>
                          <ChevronDown className="w-3.5 h-3.5 text-[#0f3d2e]/45 absolute right-1.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                        </div>
                      </div>

                      <button
                        type="button"
                        onClick={() => setBlockCalMonth(new Date(calYear, calMonth + 1, 1))}
                        className="h-9 w-9 rounded-lg bg-white border border-[#0f3d2e]/12 flex items-center justify-center text-[#0f3d2e] hover:border-[#1f6b4f] shrink-0 cursor-pointer transition-all"
                        aria-label="Next Month"
                      >
                        <ChevronRight className="h-4 w-4 stroke-[2.5]" />
                      </button>
                    </div>

                    {/* Weekday Header */}
                    <div className="grid grid-cols-7 gap-1 mb-1 text-center">
                      {["Su", "Mo", "Tu", "We", "Th", "Fr", "Sa"].map((wd) => (
                        <div key={wd} className="text-[11px] font-medium text-[#8CA0BA] py-1">
                          {wd}
                        </div>
                      ))}
                    </div>

                    {/* Calendar Days Grid */}
                    <div className="grid grid-cols-7 gap-1">
                      {calCells.map((day, idx) => {
                        if (day === null) return <div key={`empty-${idx}`} className="h-9" />;
                        const cellDate = new Date(calYear, calMonth, day);
                        const isPast = cellDate <= todayZero;
                        const iso = `${calYear}-${String(calMonth + 1).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
                        const isStart = blockStartDate === iso;
                        const isEnd = blockMode === "multiple" && blockEndDate === iso;
                        const isInRange =
                          blockMode === "multiple" &&
                          Boolean(blockStartDate && blockEndDate) &&
                          iso > blockStartDate &&
                          iso < blockEndDate;

                        return (
                          <button
                            key={iso}
                            type="button"
                            disabled={isPast}
                            onClick={() => handlePickCalDay(iso)}
                            className={`h-9 rounded-xl text-[13px] font-medium flex items-center justify-center transition-all ${
                              isPast
                                ? "text-slate-300 opacity-40 cursor-not-allowed"
                                : isStart || isEnd
                                  ? "bg-[#0f3d2e] text-white font-semibold shadow-2xs cursor-pointer"
                                  : isInRange
                                    ? "bg-[#c9f26b]/55 text-[#0f3d2e] font-semibold cursor-pointer"
                                    : "text-[#0f3d2e] hover:bg-[#f5f1e6] cursor-pointer"
                            }`}
                          >
                            {day}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* Full Day Toggle */}
                  <button
                    type="button"
                    onClick={() => setBlockFullDay((prev) => !prev)}
                    className="w-full rounded-xl bg-white border border-[#0f3d2e]/12 px-3.5 py-2.5 flex items-center justify-between cursor-pointer"
                  >
                    <span className="text-[13px] font-semibold text-[#0f3d2e]">
                      Unavailable Full Day
                    </span>
                    <div
                      className={`w-9 h-5 rounded-full relative transition-colors ${
                        blockFullDay ? "bg-[#c9f26b]" : "bg-[#e3ded2]"
                      }`}
                    >
                      <div
                        className={`absolute top-0.5 w-4 h-4 rounded-full transition-all ${
                          blockFullDay ? "left-4.5 bg-[#0f3d2e]" : "left-0.5 bg-white"
                        }`}
                      />
                    </div>
                  </button>

                  {!blockFullDay && (
                    <div className="grid grid-cols-2 gap-3">
                      <div>
                        <label className="block text-[11px] font-medium uppercase tracking-[0.12em] text-[#0f3d2e]/70 mb-1.5">
                          From Time
                        </label>
                        <input
                          type="time"
                          value={blockStartTime}
                          onChange={(e) => setBlockStartTime(e.target.value)}
                          className="w-full h-11 rounded-xl bg-white border border-[#0f3d2e]/12 px-3 text-[13px] text-[#0f3d2e]"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] font-medium uppercase tracking-[0.12em] text-[#0f3d2e]/70 mb-1.5">
                          To Time
                        </label>
                        <input
                          type="time"
                          value={blockEndTime}
                          onChange={(e) => setBlockEndTime(e.target.value)}
                          className="w-full h-11 rounded-xl bg-white border border-[#0f3d2e]/12 px-3 text-[13px] text-[#0f3d2e]"
                        />
                      </div>
                    </div>
                  )}

                  <div>
                    <label className="block text-[11px] font-medium uppercase tracking-[0.12em] text-[#0f3d2e]/70 mb-1.5">
                      Reason (Optional)
                    </label>
                    <input
                      type="text"
                      value={blockReason}
                      onChange={(e) => setBlockReason(e.target.value)}
                      placeholder="e.g. Playing in Tour Event, Out of Town"
                      className="w-full h-11 rounded-xl bg-white border border-[#0f3d2e]/12 px-3.5 text-[13.5px] text-[#0f3d2e]"
                    />
                  </div>

                  <button
                    type="button"
                    disabled={isSaveDisabled}
                    onClick={() => {
                      const summaryText =
                        blockMode === "multiple" && blockStartDate && blockEndDate
                          ? `${formatIsoLabel(blockStartDate)} – ${formatIsoLabel(blockEndDate)} (${selectedDaysCount} ${selectedDaysCount === 1 ? "day" : "days"})`
                          : formatIsoLabel(blockStartDate);
                      setConfirmSheet({
                        tone: "primary",
                        title: editingBlockId ? "Update Unavailable Date?" : "Confirm Unavailable Date?",
                        description: `Players will not be able to book lessons during ${summaryText}${blockFullDay ? " (Full Day)" : ` (${blockStartTime} – ${blockEndTime})`}.`,
                        summary: `${summaryText}${blockReason.trim() ? ` · ${blockReason.trim()}` : ""}`,
                        confirmLabel: editingBlockId ? "Save Changes" : "Confirm & Block",
                        onConfirm: handleCreateBlockedSlot,
                      });
                    }}
                    className="w-full h-12 rounded-full bg-[#0f3d2e] disabled:opacity-45 disabled:cursor-not-allowed text-white text-[14px] font-semibold cursor-pointer transition-opacity"
                  >
                    {savingBlock
                      ? "Saving..."
                      : blockMode === "multiple" && selectedDaysCount > 0
                        ? `Save ${selectedDaysCount} Unavailable ${selectedDaysCount === 1 ? "Day" : "Days"}`
                        : "Save Unavailable Date"}
                  </button>
                </div>
              </div>
            );
          })()}

        {/* Unified Editorial Confirmation Bottom Sheet (z-[60]) */}
        {confirmSheet && (
          <div
            className="absolute inset-0 z-[60] bg-[#0f3d2e]/55 backdrop-blur-[2px] flex flex-col justify-end"
            onClick={() => !confirmingSheet && setConfirmSheet(null)}
          >
            <div
              className="w-full max-w-[560px] mx-auto bg-[#f5f1e6] rounded-t-[28px] px-5 pt-3 pb-6 space-y-4 border-t border-[#0f3d2e]/15 animate-in slide-in-from-bottom duration-200"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="w-10 h-1 rounded-full bg-[#0f3d2e]/20 mx-auto" />
              <div className="text-center pt-1">
                <div
                  className={`w-[72px] h-[72px] rounded-[24px] grid place-items-center mx-auto mb-3.5 ${
                    confirmSheet.tone === "danger" ? "bg-rose-100" : "bg-[#c9f26b]/35"
                  }`}
                >
                  <div
                    className={`w-[54px] h-[54px] rounded-[18px] border grid place-items-center ${
                      confirmSheet.tone === "danger"
                        ? "bg-rose-500 border-rose-600/20 text-white"
                        : "bg-[#c9f26b] border-[#0f3d2e]/10 text-[#0f3d2e]"
                    }`}
                  >
                    {confirmSheet.tone === "danger" ? (
                      <Trash2 className="w-6 h-6" />
                    ) : (
                      <Check className="w-6 h-6 stroke-[2.6]" />
                    )}
                  </div>
                </div>
                <h3
                  className="font-serif text-[20px] font-bold text-[#0f3d2e] leading-snug"
                  style={{ fontFamily: "'Fraunces', Georgia, Cambria, serif" }}
                >
                  {confirmSheet.title}
                </h3>
                <p className="text-[13px] text-[#0f3d2e]/65 leading-relaxed mt-1.5 max-w-[300px] mx-auto">
                  {confirmSheet.description}
                </p>
              </div>

              {confirmSheet.summary && (
                <div className="rounded-2xl bg-[#fffdf7] border border-[#0f3d2e]/10 px-4 py-3 text-center text-[12.5px] font-semibold text-[#0f3d2e]">
                  {confirmSheet.summary}
                </div>
              )}

              <div className="grid grid-cols-2 gap-3 pt-1">
                <button
                  type="button"
                  disabled={confirmingSheet}
                  onClick={() => setConfirmSheet(null)}
                  className="h-12 rounded-full bg-white border border-[#0f3d2e]/15 text-[#0f3d2e] text-[13.5px] font-semibold cursor-pointer hover:bg-[#fffdf7] disabled:opacity-50"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  disabled={confirmingSheet}
                  onClick={() => void runConfirmedAction()}
                  className={`h-12 rounded-full text-white text-[13.5px] font-semibold cursor-pointer disabled:opacity-50 ${
                    confirmSheet.tone === "danger"
                      ? "bg-rose-600 hover:bg-rose-700"
                      : "bg-[#0f3d2e] hover:bg-[#1f6b4f]"
                  }`}
                >
                  {confirmingSheet ? "Please wait..." : confirmSheet.confirmLabel}
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    );
  }

  // ── SCREEN 1: BOOK A PRO — SELECT GOLF CLUB (DEFAULT) ──
  return (
    <div className="flex-1 flex flex-col bg-[#f5f1e6] text-[#0f3d2e] h-full min-h-0 overflow-hidden font-sans">
      {/* Unified Pinned Top-Tab Header + Search Bar (no back button on root bottom-nav tab) */}
      <div className="w-full shrink-0 z-20 bg-[#f5f1e6]/95 backdrop-blur-md">
        <div className="w-full px-5 pt-5 pb-3 space-y-3.5">
          <div className="flex items-end justify-between gap-3">
            <div className="min-w-0">
              <span className="block text-[11px] font-semibold uppercase tracking-[0.2em] text-[#1f6b4f] mb-1">
                PRO COACHING
              </span>
              <h1
                className="font-serif text-[30px] font-bold text-[#0f3d2e] leading-none tracking-tight text-left"
                style={{ fontFamily: "'Fraunces', Georgia, Cambria, serif" }}
              >
                Book a Pro
              </h1>
            </div>
            <button
              type="button"
              onClick={() => openMyLessons()}
              className="inline-flex items-center gap-1.5 h-10 bg-[#0f3d2e] hover:bg-[#1f6b4f] text-white text-[12px] font-medium pl-2.5 pr-3.5 rounded-full cursor-pointer active:scale-95 transition-all shrink-0"
            >
              <span className="w-[18px] h-[18px] rounded-full bg-[#c9f26b] grid place-items-center shrink-0">
                <CalendarDaysIcon className="w-3 h-3 text-[#0f3d2e]" />
              </span>
              <span>My Lessons</span>
            </button>
          </div>

          {/* Unified Search Input Bar */}
          <div className="relative">
            <Search className="w-4 h-4 text-[#0f3d2e]/45 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={clubSearch}
              onChange={(e) => setClubSearch(e.target.value)}
              placeholder="Search golf clubs or cities..."
              className="w-full h-11 pl-10 pr-9 rounded-full bg-[#fffdf7] border border-[#0f3d2e]/12 text-[13.5px] font-medium text-[#0f3d2e] placeholder:text-[#0f3d2e]/45 focus:outline-none focus:border-[#1f6b4f] shadow-2xs transition-all"
            />
            {clubSearch && (
              <button
                type="button"
                onClick={() => setClubSearch("")}
                className="absolute right-3 top-1/2 -translate-y-1/2 w-5 h-5 rounded-full bg-[#EAE6DF] text-[#0f3d2e] flex items-center justify-center cursor-pointer"
                aria-label="Clear search"
              >
                <X className="w-3 h-3" />
              </button>
            )}
          </div>
        </div>
      </div>

      <div className="flex-1 min-h-0 overflow-y-auto scrollbar-hide pb-8">
      <div className="px-5 pt-2 space-y-5">
        {/* Verified Pro Studio Shortcut (ONLY shown to Verified Club Pros) */}
        {isVerifiedPro && (
          <button
            type="button"
            onClick={openProStudio}
            className="w-full min-h-[92px] rounded-[24px] bg-[#0f3d2e] hover:bg-[#164e3b] text-white px-5 py-5 flex items-center justify-between gap-3 cursor-pointer shadow-md shadow-[#0f3d2e]/15 transition-all active:scale-[0.99]"
          >
            <div className="text-left min-w-0">
              <span className="text-[10px] font-bold uppercase tracking-[0.16em] text-[#c9f26b] block">
                VERIFIED CLUB PRO
              </span>
              <span
                className="font-serif text-[17.5px] font-bold text-white block mt-1 leading-tight"
                style={{ fontFamily: "'Fraunces', Georgia, Cambria, serif" }}
              >
                Open My Coaching Studio
              </span>
              <span className="text-[12px] text-white/75 block mt-1 leading-snug">
                Manage services, schedule, bookings &amp; payouts
              </span>
            </div>
            <span className="px-3.5 py-2 rounded-full bg-[#c9f26b] text-[#0f3d2e] text-[12px] font-bold shrink-0">
              Manage →
            </span>
          </button>
        )}

        {/* Home Club Highlighted Card */}
        {homeClub && (
          <div>
            <span className="text-[10.5px] font-bold uppercase tracking-[0.16em] text-[#1f6b4f] block mb-2.5">
              YOUR HOME CLUB
            </span>
            <button
              type="button"
              onClick={() => openClubPros(homeClub)}
              className="w-full rounded-[22px] bg-[#fffdf7] border-2 border-[#c9f26b] p-4 flex items-center justify-between gap-3 text-left shadow-2xs hover:bg-white transition-all cursor-pointer"
            >
              <div className="flex items-center gap-3.5 min-w-0">
                <div className="w-12 h-12 rounded-full bg-white border border-[#0f3d2e]/12 overflow-hidden grid place-items-center font-serif font-bold text-[#0f3d2e] shrink-0 p-1">
                  <SmartImage
                    src={homeClub.logo || undefined}
                    alt={homeClub.name}
                    className="w-full h-full object-contain"
                    fallback={<span>{getTwoInitials(homeClub.name)}</span>}
                  />
                </div>
                <div className="min-w-0">
                  <h2
                    className="font-serif text-[16.5px] font-bold text-[#0f3d2e] truncate"
                    style={{ fontFamily: "'Fraunces', Georgia, Cambria, serif" }}
                  >
                    {homeClub.name}
                  </h2>
                  <p className="text-[12px] text-[#0f3d2e]/55 truncate mt-0.5">{homeClub.location}</p>
                  <span
                    className={`inline-block mt-2 px-3 py-0.5 rounded-full text-[11px] font-semibold ${
                      homeClub.verifiedProsCount > 0
                        ? "bg-[#c9f26b] text-[#0f3d2e]"
                        : "bg-[#ebe6da] text-[#0f3d2e]/55"
                    }`}
                  >
                    {homeClub.verifiedProsCount > 0
                      ? `${homeClub.verifiedProsCount} Verified ${homeClub.verifiedProsCount === 1 ? "Pro" : "Pros"}`
                      : "No Pros Available"}
                  </span>
                </div>
              </div>
              <ChevronRight className="w-4 h-4 text-[#0f3d2e]/40 shrink-0" />
            </button>
          </div>
        )}

        {/* All Golf Clubs */}
        <div>
          <span className="text-[10.5px] font-bold uppercase tracking-[0.16em] text-[#1f6b4f] block mb-2.5">
            ALL GOLF CLUBS
          </span>
          {loadingClubs ? (
            <div className="space-y-3 animate-pulse">
              {/* Home Club Skeleton */}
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
              {/* Club Rows Skeleton */}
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
          ) : otherClubs.length === 0 ? (
            <div className="rounded-2xl bg-[#fffdf7] border border-dashed border-[#0f3d2e]/15 p-6 text-center text-[13px] text-[#0f3d2e]/60">
              No golf clubs match your search.
            </div>
          ) : (
            <div className="space-y-2.5">
              {otherClubs.map((club) => {
                const hasPros = club.verifiedProsCount > 0;
                return (
                  <button
                    key={club.id}
                    type="button"
                    disabled={!hasPros}
                    onClick={() => openClubPros(club)}
                    className={`w-full rounded-[20px] bg-[#fffdf7] border border-[#0f3d2e]/10 p-3.5 flex items-center justify-between gap-3 text-left shadow-2xs transition-all ${
                      hasPros
                        ? "hover:bg-white cursor-pointer"
                        : "opacity-55 cursor-not-allowed"
                    }`}
                  >
                    <div className="flex items-center gap-3 min-w-0 flex-1">
                      <div className="w-11 h-11 rounded-full bg-white border border-[#0f3d2e]/12 overflow-hidden grid place-items-center font-serif font-bold text-[#0f3d2e] text-[13px] shrink-0 p-1">
                        <SmartImage
                          src={club.logo || undefined}
                          alt={club.name}
                          className="w-full h-full object-contain"
                          fallback={<span>{getTwoInitials(club.name)}</span>}
                        />
                      </div>
                      <div className="min-w-0 flex-1">
                        <h3
                          className="font-serif text-[15.5px] font-bold text-[#0f3d2e] leading-snug line-clamp-2"
                          style={{ fontFamily: "'Fraunces', Georgia, Cambria, serif" }}
                        >
                          {club.name}
                        </h3>
                        <p className="text-[12px] text-[#0f3d2e]/55 truncate mt-0.5">
                          {club.location}
                        </p>
                      </div>
                    </div>
                    <span
                      className={`px-3 py-1 rounded-full text-[11px] font-semibold shrink-0 ${
                        hasPros
                          ? "bg-[#c9f26b] text-[#0f3d2e]"
                          : "bg-[#ebe6da] text-[#0f3d2e]/60"
                      }`}
                    >
                      {hasPros
                        ? `${club.verifiedProsCount} ${club.verifiedProsCount === 1 ? "Pro" : "Pros"}`
                        : "No Pros Available"}
                    </span>
                  </button>
                );
              })}
            </div>
          )}
        </div>
      </div>
      </div>
      {typeof renderBottomNav === "function" && renderBottomNav("pro-coaching")}
    </div>
  );
}
