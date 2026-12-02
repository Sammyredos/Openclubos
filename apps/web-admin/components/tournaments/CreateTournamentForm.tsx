"use client";

import React, { useState, useEffect, useRef, useMemo } from "react";
import { Button } from "@/components/ui/button";
import { Input, SearchableSelect } from "@/components/ui/input";
import { Country, State } from "country-state-city";
import { getNigerianStates } from "@/lib/nigerian-states-lgas";
import { Label } from "@/components/ui/label";
import { Modal } from "@/components/ui/modal";
import { ActionModal } from "@/components/ui/action-modal";
import { createTournament, getTournament, getTournaments, updateTournament, checkTournamentName, UpdateTournamentPayload } from "@/lib/api/tournaments";
import { getOrganizers } from "@/lib/api/organizers";
import { getCourses, Course } from "@/lib/api/courses";
import { DatePicker } from "@/components/ui/date-picker";
import { TimePicker } from "@/components/ui/time-picker";
import { useAuth } from "@/lib/auth/AuthContext";
import { incrementAIUsage } from "@/lib/api/auth";
import { toast } from "sonner";
import { cn, formatTitleCase, getCurrencySymbol, GOLF_DIVISIONS, isProOnlyTournament, normalizeTournamentDivisions } from "@/lib/utils";
import { useRouter, usePathname } from "next/navigation";
import { getRandomCourseBanner } from "@/lib/tournament-banners";
import { InformationCircleIcon, ExclamationTriangleIcon, ShieldCheckIcon } from "@heroicons/react/24/solid";
import {
  Upload,
  X,
  ImageIcon,
  Trophy,
  Info,
  Users,
  Shield,
  CalendarDays,
  ListOrdered,
  CreditCard,
  LayoutGrid,
  Activity,
  Eye,
  Send,
  ArrowLeft,
  CheckCircle2,
  AlertTriangle,
  ChevronRight,
  Check,
  Sparkles,
  Loader2,
  Lock,
} from "lucide-react";

type FormProps = {
  redirectPath: string;
  tournamentId?: string;
};

const STEPS = [
  "Basic Details",
  "Schedule",
  "Format & Divisions",
  "Eligibility",
  "Payments",
  "Start Tee Times",
  "Publish",
];

const COMMON_CURRENCIES = [
  { value: "NGN", label: "NGN - Nigerian Naira (₦)" },
  { value: "USD", label: "USD - US Dollar ($)" },
  { value: "GBP", label: "GBP - British Pound (£)" },
  { value: "EUR", label: "EUR - Euro (€)" },
  { value: "ZAR", label: "ZAR - South African Rand (R)" },
  { value: "GHS", label: "GHS - Ghanaian Cedi (GH₵)" },
  { value: "KES", label: "KES - Kenyan Shilling (KSh)" },
  { value: "CAD", label: "CAD - Canadian Dollar (CA$)" },
  { value: "AUD", label: "AUD - Australian Dollar (A$)" },
  { value: "AED", label: "AED - UAE Dirham (AED)" },
  { value: "INR", label: "INR - Indian Rupee (₹)" },
  { value: "JPY", label: "JPY - Japanese Yen (¥)" },
  { value: "CNY", label: "CNY - Chinese Yuan (¥)" },
  { value: "CHF", label: "CHF - Swiss Franc (CHF)" },
];


function getErrorMessage(e: unknown) {
  if (e instanceof Error) return e.message;
  if (typeof e === "string") return e;
  if (e && typeof e === "object" && "message" in e && typeof (e as { message?: unknown }).message === "string") {
    return (e as { message: string }).message;
  }
  return null;
}

const DEFAULT_FORM = {
  name: "",
  clubId: "",
  courseId: "",
  bannerUrl: "",
  bannerPreview: "",
  description: "",
  venue: "NG",
  location: "",
  startDate: "",
  endDate: "",
  registrationOpenAt: "",
  registrationCloseAt: "",
  format: "STROKE_PLAY" as "STROKE_PLAY" | "MATCH_PLAY" | "STABLEFORD" | "SCRAMBLE" | "BEST_BALL",
  scoringType: "BOTH" as "GROSS" | "NET" | "BOTH",
  holes: 18,
  divisions: [] as string[],
  allowRegisteredPlayers: true,
  allowGuests: false,
  allowExternalPlayers: false,
  hasHandicapRestriction: false,
  minHandicap: "",
  maxHandicap: "",
  maxPlayers: "",
  maxPlayersPerGroup: 4,
  enableWaitlist: false,
  enableCut: false,
  cutMethod: "OVERALL" as "OVERALL" | "DIVISION" | "WITHIN_STROKES" | "TARGET_SCORE",
  cutAfterRound: "",
  cutLine: "",
  strokesFromLead: "10",
  targetCutScore: "8",
  splitAmateurCategories: false,
  divisionCutLines: {} as Record<string, string>,
  requiresPayment: false,
  entryFee: "",
  currency: "NGN",
  paymentDeadline: "",
  isRefundable: false,
  autoGrouping: true,
  startType: "TEE_TIMES" as "TEE_TIMES" | "SHOTGUN",
  teeStartTime: "08:00",
  teeIntervalMinutes: 10,



  publishImmediately: false,
  visibility: "PUBLIC" as const,
  genderRestriction: "MIXED" as "MIXED" | "MALE_ONLY" | "FEMALE_ONLY",
};

type FormData = typeof DEFAULT_FORM;

function validateStep(step: number, f: FormData, isMultiDay = false, originalStatus: string | null = null): string | null {
  if (step === 1) {
    if (!f.name.trim()) return "Tournament name is required.";
    if (!f.venue) return "Please select a country.";
    if (!f.clubId) return "Please select an organizer.";
    if (!f.courseId) return "Please select a golf course.";
    if (!f.description.trim()) return "Description is required.";
  }
  if (step === 2) {
    if (!f.startDate) return "Start date is required.";
    if (isMultiDay) {
      if (!f.endDate) return "End date is required for a multi-day tournament.";
      if (f.endDate <= f.startDate) return "End date must be at least one day after the start date.";
    }
    if (originalStatus !== "ONGOING") {
      if (!f.registrationOpenAt) return "Registration open date is required.";
      if (!f.registrationCloseAt) return "Registration close date is required.";
      if (f.registrationCloseAt < f.registrationOpenAt)
        return "Registration close date must be after the open date.";
      if (f.registrationCloseAt >= f.startDate)
        return "Registration must close before the tournament start date.";
    }
  }
  if (step === 3) {
    if (!f.format) return "Tournament format is required.";
    if (!f.scoringType) return "Scoring type is required.";
    if (!f.holes || f.holes < 1) return "Number of holes is required and must be at least 1.";
    if (!f.divisions || f.divisions.length === 0) return "Please select at least one division.";
  }
  if (step === 4) {
    if (f.maxPlayers && Number(f.maxPlayers) <= 0) return "Max total players must be greater than zero.";
    if (!f.maxPlayersPerGroup || Number(f.maxPlayersPerGroup) <= 0) return "Players per group is required.";
    if (f.hasHandicapRestriction) {
      if (f.minHandicap === "") return "Minimum handicap is required when restriction is enabled.";
      if (f.maxHandicap === "") return "Maximum handicap is required when restriction is enabled.";
      if (Number(f.minHandicap) < -10 || Number(f.minHandicap) > 54)
        return "Minimum handicap must be between -10.0 and 54.0 (WHS standard).";
      if (Number(f.maxHandicap) < -10 || Number(f.maxHandicap) > 54)
        return "Maximum handicap cannot exceed the WHS limit of 54.0.";
      if (Number(f.minHandicap) > Number(f.maxHandicap))
        return "Minimum handicap cannot exceed maximum handicap.";
    }
    if (f.enableCut) {
      if (!f.cutAfterRound || Number(f.cutAfterRound) <= 0) return "Cut Players after What Day is required and must be greater than 0.";
      if (f.cutMethod === "DIVISION") {
        const selectedDivs = normalizeTournamentDivisions(f.divisions);
        const activeDivs: string[] = [];
        for (const d of selectedDivs) {
          if (d === "Amateur" && f.splitAmateurCategories) {
            activeDivs.push("Category 1", "Category 2", "Category 3", "Category 4");
          } else {
            activeDivs.push(d);
          }
        }
        const activeGenders =
          f.genderRestriction === "MALE_ONLY"
            ? ["MALE"]
            : f.genderRestriction === "FEMALE_ONLY"
              ? ["FEMALE"]
              : ["MALE", "FEMALE"];
        let totalDivisionAdvancing = 0;
        for (const d of activeDivs) {
          for (const g of activeGenders) {
            const val = Math.floor(Number(f.divisionCutLines?.[`${d}:${g}`] || 0));
            if (Number.isFinite(val) && val > 0) totalDivisionAdvancing += val;
          }
        }
        if (totalDivisionAdvancing <= 0) {
          return "Enter at least one division cut-off position greater than 0.";
        }
        if (f.maxPlayers && Number(f.maxPlayers) > 0) {
          const maxPlayersNum = Number(f.maxPlayers);
          if (maxPlayersNum > 1 ? totalDivisionAdvancing >= maxPlayersNum : totalDivisionAdvancing > maxPlayersNum) {
            return `Total players to advance across divisions (${totalDivisionAdvancing}) must be less than Max Total Players (${maxPlayersNum}).`;
          }
        }
      } else if (f.cutMethod === "WITHIN_STROKES") {
        if (!f.strokesFromLead || Number(f.strokesFromLead) <= 0) {
          return "Strokes behind the leader must be greater than 0 (e.g. 10).";
        }
      } else if (f.cutMethod === "TARGET_SCORE") {
        if (f.targetCutScore === "" || isNaN(Number(f.targetCutScore))) {
          return f.format === "STABLEFORD"
            ? "Minimum Stableford points to advance is required."
            : "Cut score to par is required (e.g. 8 for +8, 0 for Even Par).";
        }
        if (f.format === "STABLEFORD" && Number(f.targetCutScore) <= 0) {
          return "Minimum Stableford points must be greater than 0.";
        }
      } else {
        if (!f.cutLine || Number(f.cutLine) <= 0) {
          return "Cut-off position is required and must be greater than 0.";
        }
        if (f.maxPlayers && Number(f.maxPlayers) > 0) {
          const maxPlayersNum = Number(f.maxPlayers);
          const cutLineNum = Number(f.cutLine);
          if (maxPlayersNum > 1 ? cutLineNum >= maxPlayersNum : cutLineNum > maxPlayersNum) {
            return `Cut-off position (${cutLineNum}) must be less than Max Total Players (${maxPlayersNum}).`;
          }
        }
      }

      const start = new Date(f.startDate);
      const end = f.endDate ? new Date(f.endDate) : start;
      const days = Math.round((end.getTime() - start.getTime()) / (1000 * 60 * 60 * 24)) + 1;

      if (Number(f.cutAfterRound) >= days) {
        return `Tournament ${f.name || ''} is scheduled for ${days} days so players make Cut must be set to at least one day before tournament ends`;
      }
    }
  }
  if (step === 5) {
    if (f.entryFee && Number(f.entryFee) < 0) return "Entry fee cannot be negative.";
  }
  if (step === 6) {
    if (f.autoGrouping) {
      if (!f.teeStartTime) return "Tee start time is required.";
      if (f.startType === "TEE_TIMES" && (!f.teeIntervalMinutes || Number(f.teeIntervalMinutes) <= 0)) {
        return "Tee interval must be greater than zero.";
      }
    }
  }
  return null;
}

const Toggle = ({ label, checked, onChange, disabled, onClickDisabled }: { label: string; checked: boolean; onChange: (v: boolean) => void, disabled?: boolean, onClickDisabled?: () => void }) => (
  <div
    onClick={() => {
      if (disabled) {
        if (onClickDisabled) onClickDisabled();
        return;
      }
      onChange(!checked);
    }}
    className={cn("flex items-center gap-3 select-none group", disabled ? "cursor-not-allowed opacity-60" : "cursor-pointer")}
  >
    <div
      className={cn("relative w-11 h-6 rounded-full transition-colors flex-shrink-0", checked ? (disabled ? "bg-emerald-400" : "bg-[#009A60]") : "bg-[#D1DDD6]")}
    >
      <div className={cn("absolute top-1 w-4 h-4 rounded-full bg-white shadow transition-all", checked ? "left-6" : "left-1")} />
    </div>
    <span className="text-[14px] font-normal text-[#334155] group-hover:text-[#0F172A]">{label}</span>
  </div>
);

const Field = ({ label, required, children, error, helperText, optional, className }: { label: string; required?: boolean; children: React.ReactNode; error?: string; helperText?: string; optional?: boolean; className?: string }) => (
  <div className={cn("space-y-1.5", className)}>
    <Label className="text-[11px] font-medium uppercase tracking-[0.14em] text-[#64748B]">
      {label}
      {required && <span className="text-red-500 ml-0.5">*</span>}
      {optional && <span className="text-[#94A3B8] font-normal ml-1 normal-case tracking-normal">(Optional)</span>}
    </Label>
    {children}
    {helperText && !error && <p className="text-[12px] text-[#64748B] font-normal">{helperText}</p>}
    {error && <p className="text-[12px] text-rose-500 font-medium">{error}</p>}
  </div>
);

export function CreateTournamentForm({ redirectPath, tournamentId }: FormProps) {
  const { user } = useAuth();
  const router = useRouter();
  const pathname = usePathname();
  const [step, setStep] = useState(1);
  const [showValidation, setShowValidation] = useState(false);
  const [showPublishConfirm, setShowPublishConfirm] = useState(false);
  const [ruleModal, setRuleModal] = useState<{
    title: string;
    subtitle: string;
    iconType?: "warning" | "danger" | "info";
    heading: string;
    description: React.ReactNode;
    metrics?: { label: string; value: React.ReactNode; highlight?: boolean }[];
    contextNote?: { left: React.ReactNode; right?: React.ReactNode };
    cancelLabel?: string;
    actionLabel?: string;
    hideAction?: boolean;
    onAction?: () => void;
  } | null>(null);
  const [loading, setLoading] = useState(false);
  const [initialLoading, setInitialLoading] = useState(Boolean(tournamentId));
  const [isMultiDay, setIsMultiDay] = useState(false);
  const [nameCheckLoading, setNameCheckLoading] = useState(false);
  const [nameError, setNameError] = useState<string | null>(null);
  const [organizers, setOrganizers] = useState<{ id: string; name: string; logo?: string }[]>([]);
  const [courses, setCourses] = useState<Course[]>([]);
  const [formData, setFormData] = useState<FormData>({ ...DEFAULT_FORM });
  const [originalStatus, setOriginalStatus] = useState<string | null>(null);
  const [isRedirecting, setIsRedirecting] = useState(false);
  const [isGeneratingDesc, setIsGeneratingDesc] = useState(false);
  const [aiUsageCount, setAiUsageCount] = useState(0);
  const [aiUsageResetAt, setAiUsageResetAt] = useState<Date | null>(null);

  useEffect(() => {
    if (!formData.name.trim()) {
      setNameError(null);
      return;
    }
    const timer = setTimeout(async () => {
      try {
        const res = await checkTournamentName(formData.name.trim(), formData.clubId, tournamentId || undefined);
        if (!res.isUnique) {
          setNameError("A tournament with this name already exists. Please choose a unique name (e.g. include year).");
        } else {
          setNameError(null);
        }
      } catch {
        // ignore
      }
    }, 400);
    return () => clearTimeout(timer);
  }, [formData.name, tournamentId]);

  useEffect(() => {
    if (user) {
      setAiUsageCount(user.aiTournamentDescCount || 0);
      setAiUsageResetAt(user.aiTournamentDescResetAt ? new Date(user.aiTournamentDescResetAt) : null);
    }
  }, [user]);

  const isAiLocked = useMemo(() => {
    if (user?.role === "SUPER_ADMIN") return false;
    if (aiUsageCount >= 2 && aiUsageResetAt) {
      if (new Date() < aiUsageResetAt) return true;
    }
    return false;
  }, [aiUsageCount, aiUsageResetAt, user?.role]);

  const isOrganizerDashboard = pathname?.includes("/organizer-admin") || redirectPath?.includes("/organizer-admin");
  const isSuperAdmin = user?.role === "SUPER_ADMIN" && !isOrganizerDashboard;
  const isLocationLocked = Boolean(tournamentId) && !isSuperAdmin;

  const remainingUses = user?.role === "SUPER_ADMIN" ? "Unlimited" : (isAiLocked ? 0 : 2 - (aiUsageCount >= 2 ? 0 : aiUsageCount));

  const generateAIDescription = async () => {
    if (isAiLocked) return;
    setIsGeneratingDesc(true);

    try {
      const res = await incrementAIUsage();
      setAiUsageCount(res.aiTournamentDescCount);
      if (res.aiTournamentDescResetAt) {
        setAiUsageResetAt(new Date(res.aiTournamentDescResetAt));
      }
    } catch (e) {
      toast.error("Failed to verify AI usage limit.");
      setIsGeneratingDesc(false);
      return;
    }

    setTimeout(() => {
      const eventName = formData.name.trim() || "this golf tournament";
      const hooks = [
        `Join us for a fun day of golf at ${eventName}.`,
        `Welcome to ${eventName}, an exciting golf event for everyone.`,
        `Get ready for a great day of golf at ${eventName}.`,
        `Come play with us at ${eventName} and enjoy a full round of golf.`,
        `We are happy to invite you to ${eventName}.`,
        `Save the date for ${eventName} and come enjoy a great game of golf.`,
        `Bring your clubs and join us on the course for ${eventName}.`,
        `It is time to tee off at ${eventName}.`,
        `Come out and be part of ${eventName}.`,
        `Join players from around the area for ${eventName}.`
      ];
      const atmospheres = [
        "Enjoy a clean, well-kept course with smooth greens and wide fairways.",
        "Play on a great golf course that is ready for a fun and fair round.",
        "Spend the day outdoors on a nice course with great views.",
        "Test your game on a well-prepared course suited for all skill levels.",
        "Relax and enjoy a smooth round on quality greens and fairways.",
        "Everything on the course is set up so you can focus on playing your best.",
        "Enjoy great course conditions from the first tee to the final hole.",
        "Play a steady, enjoyable round on a course built for good golf.",
        "Take in the fresh air while playing a fun and well-organized event.",
        "Expect a well-run day on a neat and welcoming golf course."
      ];
      const communities = [
        "Meet other golfers, make new friends, and enjoy friendly competition.",
        "Play alongside friends, club members, and fellow golf lovers.",
        "Share a great day with people who love the game as much as you do.",
        "Enjoy a friendly and welcoming group of players from start to finish.",
        "Have fun competing in a fair and relaxed setting.",
        "Connect with other players and enjoy good company on and off the course.",
        "Whether you play to win or just for fun, you will feel right at home.",
        "Spend quality time with friends and other golfers in a great atmosphere.",
        "Compete fairly, cheer each other on, and enjoy the day together.",
        "It is a great chance to play, chat, and enjoy the game with others."
      ];
      const closings = [
        "Sign up now to save your spot.",
        "Register today so you do not miss out.",
        "Book your spot early before spaces fill up.",
        "Join the player list today and get ready to tee off.",
        "Register now and we will see you on the course.",
        "Save your place today and come enjoy the game.",
        "Sign up early to make sure you have a spot.",
        "We look forward to seeing you there — register now.",
        "Reserve your spot today and get ready for a great round.",
        "Sign up now to be part of the event."
      ];

      const randomElement = (arr: string[]) => arr[Math.floor(Math.random() * arr.length)];

      const hook = randomElement(hooks);
      const atmosphere = randomElement(atmospheres);
      const community = randomElement(communities);
      const closing = randomElement(closings);

      const desc = `${hook} ${atmosphere} ${community} ${closing}`;
      set("description", desc);
      setIsGeneratingDesc(false);
    }, 1200);
  };

  const isSubmittingRef = useRef(false);

  const countryOptions = useMemo(() => Country.getAllCountries().map(c => ({ value: c.isoCode, label: c.name })), []);

  const currencyOptions = useMemo(() => {
    const options = [...COMMON_CURRENCIES];
    if (formData.currency && !options.some((o) => o.value === formData.currency)) {
      options.unshift({
        value: formData.currency,
        label: `${formData.currency} (${getCurrencySymbol(formData.currency)})`,
      });
    }
    return options;
  }, [formData.currency]);

  // Filter courses by selected country
  const filteredCourses = useMemo(() => {
    return courses.filter(c => {
      return !formData.venue || c.country?.toLowerCase() === formData.venue?.toLowerCase();
    });
  }, [courses, formData.venue]);

  const req = (val: any) => (showValidation && !val ? "!border-red-500" : "");

  // Date arithmetic helpers
  function shiftDate(ymd: string, days: number): string {
    if (!ymd) return "";
    const [y, m, d] = ymd.split("-").map(Number);
    const dt = new Date(y, m - 1, d + days);
    const pad = (n: number) => (n < 10 ? `0${n}` : String(n));
    return `${dt.getFullYear()}-${pad(dt.getMonth() + 1)}-${pad(dt.getDate())}`;
  }

  const formatFriendlyDate = (dateStr: string) => {
    if (!dateStr) return "Tournament Start Date";
    const [y, m, d] = dateStr.split("-").map(Number);
    const date = new Date(y, m - 1, d);
    const day = date.getDate();
    const month = date.toLocaleString("en-US", { month: "long" });
    const year = date.getFullYear();

    const getOrdinal = (n: number) => {
      const s = ["th", "st", "nd", "rd"];
      const v = n % 100;
      return n + (s[(v - 20) % 10] || s[v] || s[0]);
    };

    return `${getOrdinal(day)} of ${month}, ${year}`;
  };

  useEffect(() => {
    setStep(1);
    setShowValidation(false);
    setIsMultiDay(false);

    if (user?.role === "SUPER_ADMIN") {
      getOrganizers({ take: 100 })
        .then((d: any) => {
          const list = Array.isArray(d) ? d : (d.items || []);
          setOrganizers(list.map((o: any) => ({ id: o.id, name: o.name, logo: o.logo || `https://api.dicebear.com/7.x/initials/svg?seed=${encodeURIComponent(o.name)}&backgroundColor=10b981` })));
        })
        .catch(() => { });
    }

    if (tournamentId) {
      setInitialLoading(true);
    }

    const coursesPromise = getCourses()
      .then((d: any) => {
        const arr = Array.isArray(d) ? d : d.items || [];
        setCourses(arr);
        return arr;
      })
      .catch(() => []);

    if (tournamentId) {
      Promise.all([coursesPromise, getTournament(tournamentId)])
        .then(([, t]) => {
          setOriginalStatus(t.status);

          const loadedVenue = t.venue || "NG";
          let loadedLocation = t.location || "";
          if (loadedVenue === "NG" && loadedLocation) {
            const matchedState = getNigerianStates().find(
              s => s.value.toLowerCase() === loadedLocation.toLowerCase()
            );
            if (matchedState) {
              loadedLocation = matchedState.value;
            }
          } else if (loadedVenue && loadedLocation) {
            const matchedState = State.getStatesOfCountry(loadedVenue).find(
              s => s.isoCode.toLowerCase() === loadedLocation.toLowerCase() || s.name.toLowerCase() === loadedLocation.toLowerCase()
            );
            if (matchedState) {
              loadedLocation = matchedState.isoCode;
            }
          }

          setFormData({
            name: t.name || "",
            clubId: t.clubId || "",
            courseId: t.courseId || "",
            bannerUrl: t.bannerUrl || "",
            bannerPreview: t.bannerUrl || "",
            description: t.description || "",
            venue: loadedVenue,
            location: loadedLocation,
            startDate: t.startDate ? t.startDate.slice(0, 10) : "",
            endDate: t.endDate ? t.endDate.slice(0, 10) : "",
            registrationOpenAt: t.registrationOpenAt
              ? t.registrationOpenAt.slice(0, 10)
              : (t.startDate ? shiftDate(t.startDate.slice(0, 10), -14) : ""),
            registrationCloseAt: t.registrationCloseAt
              ? t.registrationCloseAt.slice(0, 10)
              : (t.startDate ? shiftDate(t.startDate.slice(0, 10), -1) : ""),
            format: t.format || "STROKE_PLAY",
            scoringType: t.scoringType || "GROSS",
            holes: t.holes || 18,
            divisions: normalizeTournamentDivisions(t.divisions || []),
            allowRegisteredPlayers: t.allowRegisteredPlayers ?? true,
            allowGuests: t.allowGuests ?? false,
            allowExternalPlayers: t.allowExternalPlayers ?? false,
            hasHandicapRestriction: t.hasHandicapRestriction ?? false,
            minHandicap: t.minHandicap != null ? String(t.minHandicap) : "",
            maxHandicap: t.maxHandicap != null ? String(t.maxHandicap) : "",
            maxPlayers: t.maxPlayers != null ? String(t.maxPlayers) : "",
            maxPlayersPerGroup: t.maxPlayersPerGroup || 4,
            enableWaitlist: t.enableWaitlist ?? false,
            enableCut: t.enableCut ?? false,
            cutMethod:
              t.divisionCutLines &&
                typeof t.divisionCutLines === "object" &&
                (typeof (t.divisionCutLines as Record<string, number>).__targetScoreToPar === "number" ||
                  typeof (t.divisionCutLines as Record<string, number>).__targetStablefordPoints === "number")
                ? "TARGET_SCORE"
                : t.divisionCutLines &&
                    typeof t.divisionCutLines === "object" &&
                    typeof (t.divisionCutLines as Record<string, number>).__withinStrokesOfLead === "number" &&
                    (t.divisionCutLines as Record<string, number>).__withinStrokesOfLead > 0
                  ? "WITHIN_STROKES"
                  : t.divisionCutLines &&
                      typeof t.divisionCutLines === "object" &&
                      Object.keys(t.divisionCutLines).some((k) => !k.startsWith("__"))
                    ? "DIVISION"
                    : "OVERALL",
            cutAfterRound: t.cutAfterRound != null ? String(t.cutAfterRound) : "",
            cutLine: t.cutLine != null ? String(Math.abs(t.cutLine)) : "",
            strokesFromLead:
              t.divisionCutLines &&
                typeof t.divisionCutLines === "object" &&
                typeof (t.divisionCutLines as Record<string, number>).__withinStrokesOfLead === "number"
                ? String((t.divisionCutLines as Record<string, number>).__withinStrokesOfLead)
                : "10",
            targetCutScore:
              t.divisionCutLines &&
                typeof t.divisionCutLines === "object" &&
                typeof (t.divisionCutLines as Record<string, number>).__targetScoreToPar === "number"
                ? String((t.divisionCutLines as Record<string, number>).__targetScoreToPar)
                : t.divisionCutLines &&
                    typeof t.divisionCutLines === "object" &&
                    typeof (t.divisionCutLines as Record<string, number>).__targetStablefordPoints === "number"
                  ? String((t.divisionCutLines as Record<string, number>).__targetStablefordPoints)
                  : "8",
            splitAmateurCategories: Boolean(
              t.divisionCutLines &&
              typeof t.divisionCutLines === "object" &&
              Object.keys(t.divisionCutLines).some((k) => /^category\s*[1-4]:/i.test(k))
            ),
            divisionCutLines:
              t.divisionCutLines && typeof t.divisionCutLines === "object"
                ? Object.fromEntries(
                  Object.entries(t.divisionCutLines).map(([k, v]) => [k, String(v)])
                )
                : {},
            requiresPayment: Boolean(t.entryFee && Number(t.entryFee) > 0),
            entryFee: t.entryFee != null && Number(t.entryFee) > 0 ? String(t.entryFee) : "",
            currency: t.currency || "NGN",
            paymentDeadline: t.paymentDeadline ? t.paymentDeadline.slice(0, 10) : "",
            isRefundable: t.isRefundable ?? false,
            autoGrouping: t.autoGrouping ?? true,
            startType: t.startType || "TEE_TIMES",
            teeStartTime: t.teeStartTime || "08:00",
            teeIntervalMinutes: t.teeIntervalMinutes || 10,



            publishImmediately: t.status !== "DRAFT" ? true : (t.publishImmediately ?? false),
            visibility: t.visibility || "PUBLIC",
            genderRestriction: t.genderRestriction || "MIXED",
          });
          if (t.endDate) setIsMultiDay(true);
          const loadedStatusUpper = String(t.status || "").toUpperCase();
          const loadedStartMs = t.startDate ? new Date(t.startDate).setHours(0, 0, 0, 0) : NaN;
          const todayStartMs = new Date().setHours(0, 0, 0, 0);
          const isLoadedStarted =
            loadedStatusUpper === "ONGOING" ||
            loadedStatusUpper === "IN_PROGRESS" ||
            loadedStatusUpper === "COMPLETED" ||
            (loadedStatusUpper !== "DRAFT" &&
              loadedStatusUpper !== "CANCELLED" &&
              !Number.isNaN(loadedStartMs) &&
              loadedStartMs < todayStartMs);
          if (isLoadedStarted && !isSuperAdmin) {
            setStep(6);
          }
        })
        .catch(() => { })
        .finally(() => setInitialLoading(false));
    } else {
      coursesPromise.then(() => {
        let orgId = "";
        if (typeof window !== "undefined") {
          orgId = new URLSearchParams(window.location.search).get("organizerId") || "";
        }
        setFormData({ ...DEFAULT_FORM, clubId: user?.role === "CLUB_ADMIN" ? (user.clubId || user.club?.id || "") : orgId });
      });
    }
  }, [tournamentId]);

  useEffect(() => {
    if (!tournamentId && user?.role === "CLUB_ADMIN" && (user.clubId || user.club?.id) && !formData.clubId) {
      setFormData(prev => ({ ...prev, clubId: (user.clubId || user.club?.id)! }));
    }
  }, [user, tournamentId, formData.clubId]);

  const isTournamentStarted = useMemo(() => {
    if (!tournamentId) return false;
    const statusUpper = String(originalStatus || "").toUpperCase();
    if (statusUpper === "ONGOING" || statusUpper === "IN_PROGRESS" || statusUpper === "COMPLETED") {
      return true;
    }
    if (statusUpper === "DRAFT" || statusUpper === "CANCELLED") {
      return false;
    }
    if (formData.startDate) {
      const startMs = new Date(formData.startDate).setHours(0, 0, 0, 0);
      const todayMs = new Date().setHours(0, 0, 0, 0);
      if (!Number.isNaN(startMs) && startMs < todayMs) return true;
    }
    return false;
  }, [tournamentId, originalStatus, formData.startDate]);

  const isStartLockedForRole = isTournamentStarted && !isSuperAdmin;
  const isStepLocked = isStartLockedForRole && step !== 6;

  const set = (field: string, value: any) => setFormData((p) => ({ ...p, [field]: value }));

  const handleClubChange = (id: string) => {
    set("clubId", id);
  };

  const handleCourseChange = (id: string) => {
    const course = courses.find(c => c.id === id);
    if (course) {
      setFormData(prev => ({
        ...prev,
        courseId: id,
        venue: course.country || prev.venue,
        location: course.state || prev.location
      }));
    } else {
      set("courseId", id);
    }
  };



  const openStepRuleModal = (targetStep: number, f: FormData): boolean => {
    if (targetStep === 4) {
      if (
        f.hasHandicapRestriction &&
        f.maxHandicap !== "" &&
        (Number(f.maxHandicap) > 54 || Number(f.maxHandicap) < -10)
      ) {
        const enteredMax = Number(f.maxHandicap);
        const clampedVal = enteredMax > 54 ? "54" : "-10";
        setRuleModal({
          title: "WHS Handicap Limit Exceeded",
          subtitle: `Eligibility & Capacity · ${f.name.trim() || "Tournament Setup"}`,
          iconType: "danger",
          heading: enteredMax > 54 ? "Maximum handicap exceeds 54.0" : "Maximum handicap is below -10.0",
          description: (
            <>
              Under the World Handicap System (WHS), the maximum allowed handicap index is{" "}
              <strong className="font-semibold text-[#0F172A]">54.0</strong> (and plus handicaps go down to{" "}
              <strong className="font-semibold text-[#0F172A]">-10.0</strong>).{" "}
              <strong className="font-semibold text-[#0F172A]">{f.maxHandicap}</strong> is not a valid golf handicap.
            </>
          ),
          metrics: [
            { label: "Entered Maximum", value: String(f.maxHandicap) },
            { label: "WHS Maximum", value: "54.0", highlight: true },
          ],
          contextNote: {
            left: (
              <>
                Allowed: <strong className="font-semibold text-[#0F172A]">-10.0 to 54.0</strong>
              </>
            ),
            right: "WHS STANDARD",
          },
          cancelLabel: "Close",
          actionLabel: `Set to ${clampedVal}.0`,
          onAction: () => {
            setFormData((prev) => ({ ...prev, maxHandicap: clampedVal }));
            setRuleModal(null);
          },
        });
        return true;
      }

      if (
        f.hasHandicapRestriction &&
        f.minHandicap !== "" &&
        (Number(f.minHandicap) > 54 || Number(f.minHandicap) < -10)
      ) {
        const enteredMin = Number(f.minHandicap);
        const clampedVal = enteredMin > 54 ? "54" : "0";
        setRuleModal({
          title: "WHS Handicap Limit Exceeded",
          subtitle: `Eligibility & Capacity · ${f.name.trim() || "Tournament Setup"}`,
          iconType: "danger",
          heading: "Minimum handicap is outside WHS range",
          description: (
            <>
              Under the World Handicap System (WHS), valid handicap indexes must be between{" "}
              <strong className="font-semibold text-[#0F172A]">-10.0</strong> and{" "}
              <strong className="font-semibold text-[#0F172A]">54.0</strong>.{" "}
              <strong className="font-semibold text-[#0F172A]">{f.minHandicap}</strong> is outside the valid range.
            </>
          ),
          metrics: [
            { label: "Entered Minimum", value: String(f.minHandicap) },
            { label: "WHS Range", value: "-10 to 54", highlight: true },
          ],
          contextNote: {
            left: (
              <>
                Allowed: <strong className="font-semibold text-[#0F172A]">-10.0 to 54.0</strong>
              </>
            ),
            right: "WHS STANDARD",
          },
          cancelLabel: "Close",
          actionLabel: `Set to ${clampedVal}.0`,
          onAction: () => {
            setFormData((prev) => ({ ...prev, minHandicap: clampedVal }));
            setRuleModal(null);
          },
        });
        return true;
      }

      if (
        f.hasHandicapRestriction &&
        f.minHandicap !== "" &&
        f.maxHandicap !== "" &&
        Number(f.minHandicap) > Number(f.maxHandicap)
      ) {
        const minVal = f.minHandicap;
        const maxVal = f.maxHandicap;
        setRuleModal({
          title: "Invalid Handicap Range",
          subtitle: `Eligibility & Capacity · ${f.name.trim() || "Tournament Setup"}`,
          iconType: "danger",
          heading: "Minimum handicap exceeds maximum",
          description: (
            <>
              Minimum handicap (<strong className="font-semibold text-[#0F172A]">{minVal}</strong>) cannot exceed maximum handicap (
              <strong className="font-semibold text-[#0F172A]">{maxVal}</strong>). Adjust the range so eligible players can register.
            </>
          ),
          metrics: [
            { label: "Minimum Handicap", value: minVal },
            { label: "Maximum Handicap", value: maxVal, highlight: true },
          ],
          contextNote: {
            left: (
              <>
                Required: <strong className="font-semibold text-[#0F172A]">Min handicap ≤ Max handicap</strong>
              </>
            ),
            right: "VALID RANGE",
          },
          cancelLabel: "Close",
          actionLabel: "Swap Values",
          onAction: () => {
            setFormData((prev) => ({
              ...prev,
              minHandicap: maxVal,
              maxHandicap: minVal,
            }));
            setRuleModal(null);
          },
        });
        return true;
      }

      if (
        f.enableCut &&
        f.cutMethod === "DIVISION" &&
        f.maxPlayers &&
        Number(f.maxPlayers) > 0
      ) {
        const selectedDivs = normalizeTournamentDivisions(f.divisions);
        const activeDivs: string[] = [];
        for (const d of selectedDivs) {
          if (d === "Amateur" && f.splitAmateurCategories) {
            activeDivs.push("Category 1", "Category 2", "Category 3", "Category 4");
          } else {
            activeDivs.push(d);
          }
        }
        const activeGenders =
          f.genderRestriction === "MALE_ONLY"
            ? ["MALE"]
            : f.genderRestriction === "FEMALE_ONLY"
              ? ["FEMALE"]
              : ["MALE", "FEMALE"];
        let totalAdvancing = 0;
        for (const d of activeDivs) {
          for (const g of activeGenders) {
            const val = Math.floor(Number(f.divisionCutLines?.[`${d}:${g}`] || 0));
            if (Number.isFinite(val) && val > 0) totalAdvancing += val;
          }
        }
        const maxPlayersNum = Number(f.maxPlayers);
        const isExceeding =
          totalAdvancing > 0 &&
          (maxPlayersNum > 1 ? totalAdvancing >= maxPlayersNum : totalAdvancing > maxPlayersNum);
        if (isExceeding) {
          const suggestedMax = totalAdvancing + 1;
          setRuleModal({
            title: "Division Cut Exceeds Max Players",
            subtitle: `Eligibility & Capacity · ${f.name.trim() || "Tournament Setup"}`,
            iconType: "warning",
            heading: "Total advancing players exceed tournament capacity",
            description: (
              <>
                Your combined division cut lines advance{" "}
                <strong className="font-semibold text-[#0F172A]">{totalAdvancing} players</strong>, which cannot equal or exceed your Max Total Players (
                <strong className="font-semibold text-[#0F172A]">{maxPlayersNum}</strong>). Lower your division cut numbers or increase Max Total Players.
              </>
            ),
            metrics: [
              { label: "Total Advancing", value: String(totalAdvancing) },
              { label: "Max Total Players", value: String(maxPlayersNum) },
              { label: "Max Allowed Cut", value: String(Math.max(1, maxPlayersNum - 1)), highlight: true },
            ],
            contextNote: {
              left: (
                <>
                  Required: <strong className="font-semibold text-[#0F172A]">Total advancing &lt; {maxPlayersNum}</strong>
                </>
              ),
              right: "DIVISION CUT LIMIT",
            },
            cancelLabel: "Adjust Cut Lines",
            actionLabel: `Set Max Players to ${suggestedMax}`,
            onAction: () => {
              set("maxPlayers", String(suggestedMax));
              setRuleModal(null);
            },
          });
          return true;
        }
      }

      if (
        f.enableCut &&
        f.cutMethod === "OVERALL" &&
        f.maxPlayers &&
        Number(f.maxPlayers) > 0 &&
        f.cutLine &&
        Number(f.cutLine) > 0
      ) {
        const maxPlayersNum = Number(f.maxPlayers);
        const enteredCutPlayers = Number(f.cutLine);
        const maxAllowedToAdvance = Math.max(1, maxPlayersNum - 1);
        const isInvalidCutLimit =
          maxPlayersNum > 1
            ? enteredCutPlayers >= maxPlayersNum
            : enteredCutPlayers > maxPlayersNum;

        if (isInvalidCutLimit) {
          const tournamentName = f.name.trim();
          setRuleModal({
            title: "Invalid Make Cut Limit",
            subtitle: `Eligibility & Capacity · ${tournamentName || "Tournament Setup"}`,
            iconType: "danger",
            heading: "Advancing players cannot exceed max capacity",
            description: (
              <>
                Max Total Players is set to{" "}
                <strong className="font-semibold text-[#0F172A]">
                  {maxPlayersNum.toLocaleString()}
                </strong>
                , so the number of players to advance (
                <strong className="font-semibold text-[#0F172A]">
                  {enteredCutPlayers.toLocaleString()}
                </strong>
                ) must be{" "}
                <strong className="font-semibold text-[#0F172A]">
                  less than {maxPlayersNum.toLocaleString()}
                </strong>{" "}
                for a cut to take effect.
              </>
            ),
            metrics: [
              { label: "Max Total Players", value: maxPlayersNum.toLocaleString() },
              {
                label: "Max Allowed to Advance",
                value: maxAllowedToAdvance.toLocaleString(),
                highlight: true,
              },
              { label: "Entered to Advance", value: enteredCutPlayers.toLocaleString() },
            ],
            contextNote: {
              left: (
                <>
                  Required:{" "}
                  <strong className="font-semibold text-[#0F172A]">
                    Set advancing players to {maxAllowedToAdvance.toLocaleString()} or fewer
                  </strong>
                </>
              ),
              right: "CAPACITY LIMIT",
            },
            cancelLabel: "Close",
            actionLabel: `Set to ${maxAllowedToAdvance.toLocaleString()}`,
            onAction: () => {
              set("cutLine", String(maxAllowedToAdvance));
              setRuleModal(null);
            },
          });
          return true;
        }
      }

      if (f.enableCut && f.cutAfterRound && Number(f.cutAfterRound) > 0 && f.startDate) {
        const start = new Date(f.startDate);
        const end = f.endDate ? new Date(f.endDate) : start;
        const days = Math.round((end.getTime() - start.getTime()) / (1000 * 60 * 60 * 24)) + 1;
        if (Number(f.cutAfterRound) >= days) {
          const maxCutDay = Math.max(1, days - 1);
          const enteredCutDay = Number(f.cutAfterRound);
          const tournamentName = f.name.trim();
          setRuleModal({
            title: "Invalid Make Cut Day",
            subtitle: `Eligibility & Capacity · ${tournamentName || "Tournament Setup"}`,
            iconType: "danger",
            heading: "Cut day must be before final day",
            description: (
              <>
                Tournament{" "}
                <strong className="font-semibold text-[#0F172A]">
                  {tournamentName || "this event"}
                </strong>{" "}
                is scheduled for{" "}
                <strong className="font-semibold text-[#0F172A]">
                  {days} {days === 1 ? "day" : "days"}
                </strong>{" "}
                so players make Cut must be set to{" "}
                <strong className="font-semibold text-[#0F172A]">
                  at least one day before tournament ends
                </strong>
                .
              </>
            ),
            metrics: [
              { label: "Scheduled Days", value: days },
              { label: "Max Cut Day", value: `Day ${maxCutDay}`, highlight: true },
              { label: "Entered Cut Day", value: `Day ${enteredCutDay}` },
            ],
            contextNote: {
              left: (
                <>
                  Required:{" "}
                  <strong className="font-semibold text-[#0F172A]">
                    Set cut after Day {maxCutDay} or earlier
                  </strong>
                </>
              ),
              right: "BEFORE FINAL DAY",
            },
            cancelLabel: "Close",
            actionLabel: `Set to Day ${maxCutDay}`,
            onAction: () => {
              set("cutAfterRound", String(maxCutDay));
              setRuleModal(null);
            },
          });
          return true;
        }
      }
    }
    return false;
  };

  const openDuplicateNameModal = (name: string) => {
    setRuleModal({
      title: "Duplicate Tournament Name",
      subtitle: "Basic Details · Tournament Setup",
      iconType: "warning",
      heading: "Tournament name already exists",
      description: (
        <>
          A tournament named <strong className="font-semibold text-[#0F172A]">{name}</strong> already exists for this organizer. Please choose a unique name (for example, include the year).
        </>
      ),
      contextNote: {
        left: (
          <>
            Tip: <strong className="font-semibold text-[#0F172A]">Include the year (e.g. {name} {new Date().getFullYear()})</strong>
          </>
        ),
        right: "UNIQUE NAME",
      },
      cancelLabel: "Edit Name",
      hideAction: true,
    });
  };

  const handleNext = async () => {
    const err = validateStep(step, formData, isMultiDay, originalStatus);
    if (err) {
      setShowValidation(true);
      if (openStepRuleModal(step, formData)) return;
      toast.error(err);
      return;
    }

    if (step === 1) {
      setNameCheckLoading(true);
      try {
        const res = await checkTournamentName(formData.name.trim(), formData.clubId, tournamentId || undefined);
        if (!res.isUnique) {
          setNameError("A tournament with this name already exists. Please choose a unique name (e.g. include year).");
          setShowValidation(true);
          openDuplicateNameModal(formData.name.trim());
          return;
        } else {
          setNameError(null);
        }
      } catch {
        // Safe fallback
      } finally {
        setNameCheckLoading(false);
      }
    }

    setShowValidation(false);
    setStep((s) => s + 1);
  };

  const handleBack = () => setStep((s) => s - 1);

  const handleSubmitClick = () => {
    for (let s = 1; s <= STEPS.length; s++) {
      const err = validateStep(s, formData, isMultiDay);
      if (err) {
        setShowValidation(true);
        setStep(s);
        if (openStepRuleModal(s, formData)) return;
        toast.error(`Step ${s}: ${err}`);
        return;
      }
    }
    const isPublishing = formData.publishImmediately && (!tournamentId || originalStatus === "DRAFT");
    if (isPublishing) {
      setShowPublishConfirm(true);
    } else {
      handleSubmit();
    }
  };

  const handleSubmit = async () => {
    if (isSubmittingRef.current) return;
    isSubmittingRef.current = true;
    setLoading(true);
    const toastId = toast.loading(tournamentId ? "Saving changes..." : "Creating tournament...");
    try {
      const f = formData;
      if (tournamentId && isStartLockedForRole) {
        const teeTimesOnlyPayload: any = {
          autoGrouping: f.autoGrouping ?? true,
          startType: f.startType || "TEE_TIMES",
          teeStartTime: f.teeStartTime || "08:00",
          teeIntervalMinutes: f.startType === "TEE_TIMES" ? (Number(f.teeIntervalMinutes) || 10) : 10,
        };
        await updateTournament(tournamentId, teeTimesOnlyPayload as UpdateTournamentPayload);
        toast.success("Start Tee Times updated successfully!", { id: toastId });
        router.push(redirectPath);
        return;
      }

      const buildCleanDivisionCutLines = (): Record<string, number> | null => {
        if (!f.enableCut) return null;
        if (f.cutMethod === "TARGET_SCORE") {
          const scoreNum = Math.round(Number(f.targetCutScore));
          if (!Number.isFinite(scoreNum)) return null;
          return f.format === "STABLEFORD"
            ? { __targetStablefordPoints: Math.max(1, scoreNum) }
            : { __targetScoreToPar: scoreNum };
        }
        if (f.cutMethod === "WITHIN_STROKES") {
          const strokes = Math.floor(Number(f.strokesFromLead));
          return Number.isFinite(strokes) && strokes > 0
            ? { __withinStrokesOfLead: strokes }
            : null;
        }
        if (f.cutMethod !== "DIVISION") return null;
        const selectedDivs = normalizeTournamentDivisions(f.divisions);
        const activeDivs: string[] = [];
        for (const d of selectedDivs) {
          if (d === "Amateur" && f.splitAmateurCategories) {
            activeDivs.push("Category 1", "Category 2", "Category 3", "Category 4");
          } else {
            activeDivs.push(d);
          }
        }
        const activeGenders =
          f.genderRestriction === "MALE_ONLY"
            ? ["MALE"]
            : f.genderRestriction === "FEMALE_ONLY"
              ? ["FEMALE"]
              : ["MALE", "FEMALE"];
        const map: Record<string, number> = {};
        for (const d of activeDivs) {
          for (const g of activeGenders) {
            const key = `${d}:${g}`;
            const val = Number(f.divisionCutLines?.[key]);
            if (Number.isFinite(val) && val > 0) {
              map[key] = Math.floor(val);
            }
          }
        }
        return Object.keys(map).length > 0 ? map : null;
      };
      const cleanDivisionCutLines = buildCleanDivisionCutLines();
      const computedCutLine = !f.enableCut || f.cutMethod === "TARGET_SCORE"
        ? null
        : f.cutMethod === "DIVISION"
          ? cleanDivisionCutLines
            ? Object.values(cleanDivisionCutLines).reduce((acc, v) => acc + v, 0)
            : null
          : f.cutLine !== ""
            ? Math.abs(Number(f.cutLine))
            : null;

      const basePayload: any = {
        name: formatTitleCase(f.name.trim()),
        description: f.description || null,
        bannerUrl: f.bannerUrl || getRandomCourseBanner(),
        venue: f.venue || null,
        location: f.location || null,
        startDate: new Date(f.startDate).toISOString(),
        endDate: f.endDate ? new Date(f.endDate).toISOString() : null,
        registrationOpenAt: f.registrationOpenAt ? new Date(f.registrationOpenAt).toISOString() : null,
        registrationCloseAt: f.registrationCloseAt ? new Date(f.registrationCloseAt).toISOString() : null,
        format: f.format,
        scoringType: f.scoringType,
        holes: Number(f.holes),
        divisions: f.divisions,
        allowRegisteredPlayers: f.allowRegisteredPlayers,
        allowGuests: f.allowGuests,
        allowExternalPlayers: f.allowExternalPlayers,
        genderRestriction: f.genderRestriction,
        hasHandicapRestriction: f.hasHandicapRestriction,
        minHandicap: f.hasHandicapRestriction && f.minHandicap !== "" ? Number(f.minHandicap) : null,
        maxHandicap: f.hasHandicapRestriction && f.maxHandicap !== "" ? Number(f.maxHandicap) : null,
        maxPlayers: f.maxPlayers !== "" ? Number(f.maxPlayers) : null,
        maxPlayersPerGroup: Number(f.maxPlayersPerGroup),
        enableWaitlist: f.enableWaitlist,
        enableCut: f.enableCut,
        cutAfterRound: f.enableCut && f.cutAfterRound !== "" ? Number(f.cutAfterRound) : null,
        cutLine: computedCutLine,
        divisionCutLines: cleanDivisionCutLines,
        requiresPayment: Boolean(f.entryFee && Number(f.entryFee) > 0),
        entryFee: f.entryFee && Number(f.entryFee) > 0 ? Number(f.entryFee) : null,
        currency: f.currency ? f.currency.toUpperCase() : "NGN",
        paymentDeadline: f.entryFee && Number(f.entryFee) > 0 && f.paymentDeadline ? new Date(f.paymentDeadline).toISOString() : null,
        isRefundable: f.entryFee && Number(f.entryFee) > 0 ? f.isRefundable : false,
      };

      basePayload.autoGrouping = f.autoGrouping ?? true;
      basePayload.startType = f.startType || "TEE_TIMES";
      basePayload.teeStartTime = f.teeStartTime || "08:00";
      basePayload.teeIntervalMinutes = f.startType === "TEE_TIMES" ? (Number(f.teeIntervalMinutes) || 10) : 10;

      if (tournamentId && isLocationLocked) {
        // Location and host venue are locked for organizers on already created tournaments
        delete basePayload.venue;
        delete basePayload.location;
      } else {
        if (f.courseId) {
          basePayload.courseId = f.courseId;
        }
      }

      basePayload.visibility = f.visibility;
      if (tournamentId) {
        if (isSuperAdmin && f.clubId) {
          basePayload.clubId = f.clubId;
        }
        if (originalStatus === "DRAFT") {
          basePayload.publishImmediately = f.publishImmediately;
          basePayload.status = f.publishImmediately ? "REGISTRATION_OPEN" : "DRAFT";
        } else {
          // Already published (Upcoming / Ongoing / Completed / Cancelled) — never revert to DRAFT on edit
          basePayload.publishImmediately = true;
          delete basePayload.status;
        }
      } else {
        basePayload.publishImmediately = f.publishImmediately;
        basePayload.status = f.publishImmediately ? "REGISTRATION_OPEN" : "DRAFT";
      }
      if (tournamentId) {
        await updateTournament(tournamentId, basePayload);
        toast.success("Tournament updated successfully", { id: toastId });
      } else {
        await createTournament({ ...basePayload, clubId: f.clubId, courseId: f.courseId });
        toast.success("Tournament created successfully", { id: toastId });
      }
      setIsRedirecting(true);
      setTimeout(() => {
        router.push(redirectPath);
      }, 150);
    } catch (e: any) {
      toast.error(e.message || `Failed to ${tournamentId ? "update" : "create"} tournament`, { id: toastId });
      setLoading(false);
      isSubmittingRef.current = false;
    }
  };

  const handleStepClick = async (targetStep: number) => {
    if (targetStep < step) {
      // Allow moving backward without validation
      setStep(targetStep);
      setShowValidation(false);
      return;
    }

    // Check validation of preceding steps if navigating forward
    for (let s = 1; s < targetStep; s++) {
      const err = validateStep(s, formData, isMultiDay, originalStatus);
      if (err) {
        setShowValidation(true);
        setStep(s);
        if (openStepRuleModal(s, formData)) return;
        toast.error(`Please complete Step ${s} before proceeding.`);
        return;
      }

      if (s === 1) {
        setNameCheckLoading(true);
        try {
          const res = await checkTournamentName(formData.name, formData.clubId, tournamentId || undefined);
          if (!res.isUnique) {
            setShowValidation(true);
            setStep(1);
            openDuplicateNameModal(formData.name.trim());
            return;
          }
        } catch {
        } finally {
          setNameCheckLoading(false);
        }
      }
    }
    setStep(targetStep);
    setShowValidation(false);
  };

  const renderStepContent = () => {
    switch (step) {
      case 1:
        return (
          <div className="animate-in fade-in slide-in-from-bottom-4 duration-300">
            <div className="px-6 py-4 border-b border-[#E1EFE5] bg-[#FAFCFB] flex items-center gap-3.5">
              <div className="w-10 h-10 rounded-xl bg-[#E8F5ED] flex items-center justify-center text-[#009A60] shrink-0">
                <Trophy className="w-4.5 h-4.5" />
              </div>
              <div>
                <h4 className="text-[16px] font-semibold text-[#0F172A]">Basic Details</h4>
                <p className="text-[14px] font-normal text-[#64748B]">Essential information about the tournament</p>
              </div>
            </div>

            <div className="p-6 space-y-6">
              {/* ── General Information ── */}
              <div className="space-y-4">
                <div>
                  <h4 className="text-[16px] font-semibold text-[#0F172A]">General Information</h4>
                  <p className="text-[14px] font-normal text-[#64748B]">Provide the official tournament name and title.</p>
                </div>
                <Field label="Tournament Name" required error={nameError || undefined}>
                  <div className="relative">
                    <Trophy className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-[#94A3B8]" />
                    <Input
                      value={formData.name}
                      onChange={(e) => {
                        set("name", e.target.value);
                        if (nameError) setNameError(null);
                      }}
                      onBlur={(e) => {
                        if (e.target.value.trim()) {
                          set("name", formatTitleCase(e.target.value.trim()));
                        }
                      }}
                      placeholder="e.g. Sunshine Tour 2026"
                      className={cn("pl-11", nameError ? "!border-red-500 !focus:border-red-500" : req(formData.name))}
                    />
                  </div>
                  {!nameError && (
                    <p className="text-[12px] font-normal text-[#94A3B8] mt-1">
                      Include the year so recurring tournaments stay unique — e.g. Lagos Open 2026.
                    </p>
                  )}
                </Field>
              </div>

              <hr className="border-t border-[#E1EFE5]" />

              {/* ── Location & Host Venue ── */}
              <div className="space-y-4">
                <div>
                  <h4 className="text-[16px] font-semibold text-[#0F172A]">Location & Host Venue</h4>
                  <p className="text-[14px] font-normal text-[#64748B]">Select the country, host golf course, and organizer.</p>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                  <Field label="Country" required>
                    <SearchableSelect
                      value={formData.venue}
                      onValueChange={(v) => {
                        set("venue", v);
                        set("courseId", "");
                        set("location", "");
                        const detectedCurrency = Country.getCountryByCode(v)?.currency;
                        if (detectedCurrency) {
                          set("currency", detectedCurrency.toUpperCase());
                        }
                      }}
                      options={countryOptions}
                      placeholder="Select country..."
                      disabled={isLocationLocked}
                      triggerClassName={cn(req(formData.venue), isLocationLocked && "bg-gray-50/70 border-gray-200 text-gray-500 cursor-not-allowed")}
                    />
                  </Field>
                  <Field label="Golf Course" required>
                    <SearchableSelect
                      value={formData.courseId}
                      onValueChange={handleCourseChange}
                      options={filteredCourses.map((c) => ({
                        value: c.id,
                        label: c.name,
                        image: c.coverImage || `https://api.dicebear.com/7.x/initials/svg?seed=${encodeURIComponent(c.name)}&backgroundColor=10b981`,
                      }))}
                      placeholder="Select course..."
                      disabled={isLocationLocked || !formData.venue}
                      triggerClassName={cn(req(formData.courseId), isLocationLocked && "bg-gray-50/70 border-gray-200 text-gray-500 cursor-not-allowed")}
                    />
                  </Field>
                </div>

                {isLocationLocked ? (
                  <div className="bg-amber-50/70 border border-amber-200/80 rounded-2xl p-3.5 flex items-start gap-3">
                    <ExclamationTriangleIcon className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                    <div className="space-y-0.5">
                      <p className="text-[14px] font-medium text-amber-900">
                        Location and Host Venue Locked
                      </p>
                      <p className="text-[14px] font-normal text-amber-800 leading-relaxed">
                        Location and host venue are locked on an already created tournament. Contact platform support if this tournament needs to be relocated.
                      </p>
                    </div>
                  </div>
                ) : tournamentId && isSuperAdmin ? (
                  <div className="bg-[#F4FBF7] border border-[#E1EFE5] rounded-2xl p-3.5 flex items-start gap-3">
                    <ShieldCheckIcon className="w-4 h-4 text-[#009A60] shrink-0 mt-0.5" />
                    <div className="space-y-0.5">
                      <p className="text-[14px] font-medium text-emerald-900">
                        Administrator Access
                      </p>
                      <p className="text-[14px] font-normal text-emerald-800 leading-relaxed">
                        You have administrative permissions to reassign the host venue, country, or course for this tournament.
                      </p>
                    </div>
                  </div>
                ) : (
                  <div className="rounded-2xl bg-[#F4FBF7] border border-[#E1EFE5] px-4 py-3.5 flex items-center gap-2.5">
                    <InformationCircleIcon className="w-4 h-4 text-[#009A60] shrink-0" />
                    <p className="text-[13px] font-medium text-[#009A60]">
                      You will only see golf courses available in the selected country.
                    </p>
                  </div>
                )}

                {user?.role === "SUPER_ADMIN" && (
                  <Field label="Organizer" required>
                    <SearchableSelect
                      value={formData.clubId}
                      onValueChange={handleClubChange}
                      options={organizers.map((o) => ({ value: o.id, label: o.name, image: o.logo || undefined }))}
                      placeholder="Select organizer..."
                      triggerClassName={cn(req(formData.clubId))}
                    />
                  </Field>
                )}
              </div>

              <hr className="border-t border-[#E1EFE5]" />

              {/* ── Tournament Description ── */}
              <div className="space-y-4">
                <div>
                  <h4 className="text-[16px] font-semibold text-[#0F172A]">Tournament Description</h4>
                  <p className="text-[14px] font-normal text-[#64748B]">Provide an overview of the event, prizes, schedule highlights, and general details.</p>
                </div>
                <Field label="Description" required>
                  <div className="relative">
                    <textarea
                      value={formData.description}
                      onChange={(e) => set("description", e.target.value)}
                      placeholder="Brief description of the tournament, eligibility criteria, schedule highlights, and prize information..."
                      className={cn(
                        "flex h-36 w-full rounded-xl border border-[#E8ECEA] bg-[#F5F7F6] px-4 py-3 pb-12 text-[15px] text-[#334155] transition-all placeholder:text-[#94A3B8] focus:bg-white focus:border-[#12A862] focus:ring-[3px] focus:ring-[#12A862]/25 focus-visible:outline-none resize-none font-normal",
                        req(formData.description)
                      )}
                    />
                    <Button
                      type="button"
                      variant="secondary"
                      size="sm"
                      onClick={generateAIDescription}
                      disabled={isGeneratingDesc || !!tournamentId || isAiLocked || !formData.name?.trim()}
                      className="absolute bottom-3 right-3 h-8 px-3 text-[14px] font-medium bg-[#E8F5ED] hover:bg-emerald-100 text-[#009A60] border border-[#E1EFE5] flex items-center shadow-xs rounded-lg disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
                    >
                      {isGeneratingDesc ? (
                        <>
                          <Loader2 className="w-3.5 h-3.5 mr-1.5 animate-spin" />
                          Writing...
                        </>
                      ) : isAiLocked ? (
                        <>Limit Reached</>
                      ) : (
                        <>
                          <Sparkles className="w-3.5 h-3.5 mr-1.5" />
                          Write with AI ({remainingUses === "Unlimited" ? "Unlimited" : `${remainingUses} left`})
                        </>
                      )}
                    </Button>
                  </div>
                </Field>
              </div>
            </div>
          </div>
        );
      case 2:
        return (
          <div className="animate-in fade-in slide-in-from-bottom-4 duration-300">
            <div className="px-6 py-4 border-b border-[#E1EFE5] bg-[#FAFCFB] flex items-center gap-3.5">
              <div className="w-10 h-10 rounded-xl bg-[#E8F5ED] flex items-center justify-center text-[#009A60] shrink-0">
                <CalendarDays className="w-4.5 h-4.5" />
              </div>
              <div>
                <h4 className="text-[16px] font-semibold text-[#0F172A]">Tournament Schedule</h4>
                <p className="text-[14px] font-normal text-[#64748B]">Define the dates and registration window</p>
              </div>
            </div>

            <div className="p-6 space-y-6">
              {/* ── Tournament Duration & Dates ── */}
              <div className="space-y-4">
                <div>
                  <h4 className="text-[16px] font-semibold text-[#0F172A]">Tournament Duration & Dates</h4>
                  <p className="text-[14px] font-normal text-[#64748B]">Specify if this tournament spans a single day or multiple days, and select tournament play dates.</p>
                </div>
                <div className="flex p-1.5 rounded-2xl bg-[#F5F7F6] border border-[#E8ECEA] gap-1">
                  <button
                    type="button"
                    onClick={() => {
                      setIsMultiDay(false);
                      set("endDate", "");
                    }}
                    className={cn(
                      "flex-1 flex flex-col items-center justify-center py-2.5 rounded-xl text-[14px] transition-all cursor-pointer",
                      !isMultiDay
                        ? "bg-[#009A60] text-white font-semibold shadow-xs"
                        : "bg-transparent text-[#475569] hover:text-[#0F172A] font-medium"
                    )}
                  >
                    One Day
                  </button>
                  <button
                    type="button"
                    onClick={() => setIsMultiDay(true)}
                    className={cn(
                      "flex-1 flex flex-col items-center justify-center py-2.5 rounded-xl text-[14px] transition-all cursor-pointer",
                      isMultiDay
                        ? "bg-[#009A60] text-white font-semibold shadow-xs"
                        : "bg-transparent text-[#475569] hover:text-[#0F172A] font-medium"
                    )}
                  >
                    Multi-Day
                  </button>
                </div>

                <div className={cn("grid gap-5 pt-1", isMultiDay ? "grid-cols-1 md:grid-cols-2" : "grid-cols-1")}>
                  <Field label={isMultiDay ? "Tournament Start Date" : "Tournament Date"} required>
                    <DatePicker
                      value={formData.startDate}
                      onValueChange={(v) => {
                        set("startDate", v);
                        if (formData.endDate && formData.endDate <= v) set("endDate", "");
                        if (formData.registrationOpenAt && formData.registrationOpenAt >= v)
                          set("registrationOpenAt", "");
                        if (formData.registrationCloseAt && formData.registrationCloseAt >= v)
                          set("registrationCloseAt", "");
                      }}
                      buttonClassName={req(formData.startDate)}
                      rangeStart={formData.startDate}
                      rangeEnd={formData.endDate}
                    />
                  </Field>
                  {isMultiDay && (
                    <Field label="Tournament End Date" required>
                      <DatePicker
                        value={formData.endDate}
                        onValueChange={(v) => set("endDate", v)}
                        minDate={formData.startDate ? shiftDate(formData.startDate, 1) : undefined}
                        buttonClassName={req(formData.endDate)}
                        disabled={!formData.startDate}
                        rangeStart={formData.startDate}
                        rangeEnd={formData.endDate}
                      />
                    </Field>
                  )}
                </div>
              </div>

              <hr className="border-t border-[#E1EFE5]" />

              {/* ── Registration Window ── */}
              <div className="space-y-4">
                <div>
                  <h4 className="text-[16px] font-semibold text-[#0F172A]">Registration Window</h4>
                  <p className="text-[14px] font-normal text-[#64748B]">Define the date range during which players are permitted to sign up.</p>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                  <Field label="Registration Opens" required>
                    <DatePicker
                      value={formData.registrationOpenAt}
                      onValueChange={(v) => {
                        set("registrationOpenAt", v);
                        if (formData.registrationCloseAt && v && formData.registrationCloseAt < v) {
                          set("registrationCloseAt", "");
                        }
                      }}
                      maxDate={formData.startDate ? shiftDate(formData.startDate, -1) : undefined}
                      buttonClassName={req(formData.registrationOpenAt)}
                      disabled={!formData.startDate}
                      rangeStart={formData.registrationOpenAt}
                      rangeEnd={formData.registrationCloseAt}
                    />
                    <p className="text-[12px] font-normal text-[#94A3B8] mt-1">The date players can start signing up.</p>
                  </Field>
                  <Field label="Registration Closes" required>
                    <DatePicker
                      value={formData.registrationCloseAt}
                      onValueChange={(v) => set("registrationCloseAt", v)}
                      minDate={
                        formData.registrationOpenAt &&
                          (!formData.startDate || formData.registrationOpenAt <= shiftDate(formData.startDate, -1))
                          ? formData.registrationOpenAt
                          : undefined
                      }
                      maxDate={formData.startDate ? shiftDate(formData.startDate, -1) : undefined}
                      buttonClassName={req(formData.registrationCloseAt)}
                      disabled={!formData.registrationOpenAt}
                      rangeStart={formData.registrationOpenAt}
                      rangeEnd={formData.registrationCloseAt}
                    />
                    <p className="text-[12px] font-normal text-[#94A3B8] mt-1">
                      Deadline for players to register — must be before the tournament starts.
                    </p>
                  </Field>
                </div>
              </div>
            </div>
          </div>
        );
      case 3:
        return (
          <div className="animate-in fade-in slide-in-from-bottom-4 duration-300">
            <div className="px-6 py-4 border-b border-[#E1EFE5] bg-[#FAFCFB] flex items-center gap-3.5">
              <div className="w-10 h-10 rounded-xl bg-[#E8F5ED] flex items-center justify-center text-[#009A60] shrink-0">
                <ListOrdered className="w-4.5 h-4.5" />
              </div>
              <div>
                <h4 className="text-[16px] font-semibold text-[#0F172A]">Format & Rules</h4>
                <p className="text-[14px] font-normal text-[#64748B]">Configure how the tournament will be played and scored</p>
              </div>
            </div>

            <div className="p-6 space-y-6">
              {/* ── Tournament Format ── */}
              <div className="space-y-3">
                <div>
                  <h4 className="text-[16px] font-semibold text-[#0F172A]">
                    Tournament Format <span className="text-red-500">*</span>
                  </h4>
                  <p className="text-[14px] font-normal text-[#64748B]">Select the competitive playing format for this event.</p>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  {[
                    {
                      value: "STROKE_PLAY",
                      label: "Stroke Play",
                      desc: "Each player counts every stroke over the full round. Lowest total wins. The standard format used in most professional and amateur tournaments.",
                      fullWidth: true,
                    },
                    {
                      value: "MATCH_PLAY",
                      label: "Match Play",
                      desc: "Two players (or teams) compete hole-by-hole. Whoever wins the most holes wins the match.",
                    },
                    {
                      value: "BEST_BALL",
                      label: "Four-Ball (Best Ball)",
                      desc: "Two-player teams, each golfer plays their own ball. The lower score of the partners on each hole counts.",
                    },
                    {
                      value: "SCRAMBLE",
                      label: "Scramble",
                      desc: "Team members each tee off, select the best shot, and all play their next stroke from that spot.",
                    },
                    {
                      value: "STABLEFORD",
                      label: "Stableford",
                      desc: "Points are awarded on each hole relative to par (Eagle 4, Birdie 3, Par 2, Bogey 1). Highest total wins.",
                    },
                  ].map(({ value, label, desc, fullWidth }) => {
                    const active = formData.format === value;
                    return (
                      <button
                        key={value}
                        type="button"
                        onClick={() => set("format", value)}
                        disabled={!!tournamentId}
                        className={cn(
                          "w-full text-left rounded-2xl border px-4 py-3.5 flex items-start gap-3 transition-all cursor-pointer",
                          fullWidth && "md:col-span-2",
                          active
                            ? "border-[#009A60] bg-[#F4FDF8] ring-1 ring-[#009A60]/15"
                            : "border-[#E1EFE5] bg-white hover:border-emerald-200 hover:bg-[#F8FBF9]",
                          !!tournamentId && "opacity-60 cursor-not-allowed pointer-events-none"
                        )}
                      >
                        <div
                          className={cn(
                            "w-5 h-5 rounded-full border-2 flex items-center justify-center flex-shrink-0 mt-0.5 transition-colors",
                            active ? "border-[#009A60] bg-white" : "border-[#E1EFE5] bg-white"
                          )}
                        >
                          {active && <div className="w-2.5 h-2.5 rounded-full bg-[#009A60]" />}
                        </div>
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-2">
                            <span className="text-[14px] font-semibold text-[#0F172A]">
                              {label}
                            </span>
                          </div>
                          <p className="text-[13px] font-normal text-[#64748B] mt-1 leading-snug">{desc}</p>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              <hr className="border-t border-[#E1EFE5]" />

              {/* ── Scoring & Holes ── */}
              <div className="space-y-4">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                  <div className="space-y-2">
                    <p className="text-[11px] font-medium uppercase tracking-[0.14em] text-[#64748B]">
                      Scoring Type <span className="text-red-500">*</span>
                    </p>
                    <div className="flex p-1.5 rounded-2xl bg-[#F5F7F6] border border-[#E8ECEA] gap-1">
                      {[
                        { value: "BOTH", label: "Both", desc: "Gross & Net" },
                        { value: "GROSS", label: "Gross", desc: "Actual strokes" },
                        { value: "NET", label: "Net", desc: "After handicap" },
                      ].map(({ value, label, desc }) => {
                        const active = formData.scoringType === value;
                        return (
                          <button
                            key={value}
                            type="button"
                            onClick={() => set("scoringType", value)}
                            disabled={!!tournamentId}
                            className={cn(
                              "flex-1 flex flex-col items-center justify-center py-2.5 rounded-xl gap-0.5 text-[14px] transition-all cursor-pointer",
                              active
                                ? "bg-[#009A60] text-white font-semibold shadow-xs"
                                : "bg-transparent text-[#475569] hover:text-[#0F172A] font-medium",
                              !!tournamentId && "opacity-60 cursor-not-allowed pointer-events-none"
                            )}
                          >
                            {label}
                            <span className={cn("text-[12px] font-normal", active ? "text-emerald-100" : "text-[#94A3B8]")}>
                              {desc}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <Field label="Holes Per Round (Daily)" required>
                    <Input
                      type="number"
                      value={formData.holes}
                      min={1}
                      max={18}
                      onChange={(e) => set("holes", Number(e.target.value))}
                    />
                    <p className="text-[12px] font-normal text-[#94A3B8] mt-1.5 leading-tight">
                      For multi-day events, this is the played holes per day.
                    </p>
                  </Field>
                </div>
              </div>

              <hr className="border-t border-[#E1EFE5]" />

              {/* ── Divisions ── */}
              <div className="space-y-3.5">
                <div>
                  <h4 className="text-[16px] font-semibold text-[#0F172A]">
                    Divisions <span className="text-red-500">*</span>
                  </h4>
                  <p className="text-[14px] font-normal text-[#64748B] mt-0.5">
                    Select the golfing divisions competing in this tournament. All handicap categories (Category 1 – 5/6) are classed under <span className="font-medium text-[#0F172A]">Amateur</span>. Only selected divisions will appear on the leaderboard filter.
                  </p>
                </div>

                <div className="flex flex-wrap gap-2">
                  {GOLF_DIVISIONS.map((div) => {
                    const selected = formData.divisions.includes(div);
                    return (
                      <button
                        key={div}
                        type="button"
                        onClick={() => {
                          set(
                            "divisions",
                            selected
                              ? formData.divisions.filter((d) => d !== div)
                              : [...formData.divisions, div]
                          );
                        }}
                        className={cn(
                          "px-4 py-2 rounded-full text-[13px] font-medium border transition-all cursor-pointer flex items-center gap-1.5",
                          selected
                            ? "bg-[#E8F5ED] border-[#009A60] text-[#009A60] font-semibold shadow-2xs"
                            : "bg-white border-[#E1EFE5] text-[#475569] hover:border-[#009A60]/50 hover:text-[#0F172A]"
                        )}
                      >
                        <span>{div}</span>
                        {selected && <X className="w-3.5 h-3.5 text-[#009A60]" />}
                      </button>
                    );
                  })}
                </div>

                {formData.divisions.length === 0 && showValidation && (
                  <p className="text-[12px] font-medium text-rose-500">
                    Please select at least one division.
                  </p>
                )}

                {isProOnlyTournament(formData.divisions) && (
                  <div className="flex items-start gap-2.5 rounded-xl bg-[#F5FAF6] border border-[#E1EFE5] px-4 py-3 text-[13px] text-[#334155]">
                    <ShieldCheckIcon className="w-4.5 h-4.5 text-[#009A60] shrink-0 mt-0.5" />
                    <span>
                      <strong className="font-semibold text-[#0F172A]">PRO Tour Event:</strong> Verified Professionals and eligible Amateurs (controlled via Handicap Restrictions &amp; Visibility) can register. Under R&amp;A/USGA rules, Amateur entrants compete for trophy/Low Amateur honours and do not receive cash prize money.
                    </span>
                  </div>
                )}
              </div>
            </div>
          </div>
        );
      case 4:
        return (
          <div className="animate-in fade-in slide-in-from-bottom-4 duration-300">
            <div className="px-6 py-4 border-b border-[#E1EFE5] bg-[#FAFCFB] flex items-center gap-3.5">
              <div className="w-10 h-10 rounded-xl bg-[#E8F5ED] flex items-center justify-center text-[#009A60] shrink-0">
                <Users className="w-4.5 h-4.5" />
              </div>
              <div>
                <h4 className="text-[16px] font-semibold text-[#0F172A]">Eligibility & Capacity</h4>
                <p className="text-[14px] font-normal text-[#64748B]">Configure who can participate in this tournament and set capacity limits</p>
              </div>
            </div>

            <div className="p-6 space-y-6">
              {/* ── Player Capacity & Waitlist ── */}
              <div className="space-y-4">
                <div>
                  <h4 className="text-[16px] font-semibold text-[#0F172A]">Player Capacity</h4>
                  <p className="text-[14px] font-normal text-[#64748B]">Set maximum player limits and configure queue overflow.</p>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                  <Field label="Max Total Players">
                    <Input
                      type="number"
                      value={formData.maxPlayers}
                      placeholder="e.g. 144"
                      onChange={(e) => set("maxPlayers", e.target.value)}
                    />
                    <div className="mt-2.5 rounded-2xl bg-[#F4FBF7] border border-[#E1EFE5] px-4 py-3.5 flex items-center gap-2.5">
                      <InformationCircleIcon className="w-4 h-4 text-[#009A60] shrink-0" />
                      <p className="text-[13px] font-medium text-[#009A60]">
                        Leave empty for unlimited players.
                      </p>
                    </div>
                  </Field>
                </div>

                <div
                  className={cn(
                    "rounded-2xl border px-5 py-4 cursor-pointer transition-all bg-white flex items-center justify-between gap-4",
                    formData.enableWaitlist
                      ? "border-[#009A60] bg-[#F4FDF8]"
                      : "border-[#E1EFE5] hover:border-[#D1E5D8]"
                  )}
                  onClick={() => set("enableWaitlist", !formData.enableWaitlist)}
                >
                  <div>
                    <p className="text-[14px] font-semibold text-[#0F172A]">Enable waitlist</p>
                    <p className="text-[13px] font-normal text-[#64748B] leading-snug mt-0.5">
                      Allow players to join a queue if the tournament reaches max capacity.
                    </p>
                  </div>
                  <div
                    className={cn(
                      "relative w-11 h-6 rounded-full transition-colors flex-shrink-0",
                      formData.enableWaitlist ? "bg-[#009A60]" : "bg-[#D1DDD6]"
                    )}
                  >
                    <div
                      className={cn(
                        "absolute top-1 w-4 h-4 rounded-full bg-white shadow transition-all",
                        formData.enableWaitlist ? "left-6" : "left-1"
                      )}
                    />
                  </div>
                </div>
              </div>

              <hr className="border-t border-[#E1EFE5]" />

              {/* ── Gender Restrictions ── */}
              <div className="space-y-4">
                <div>
                  <h4 className="text-[16px] font-semibold text-[#0F172A]">Gender Restriction</h4>
                  <p className="text-[14px] font-normal text-[#64748B]">Specify if this tournament is restricted to a specific gender.</p>
                </div>
                <div className="flex p-1.5 rounded-2xl bg-[#F5F7F6] border border-[#E8ECEA] gap-1">
                  {[
                    { value: "MIXED", label: "Mixed (Everyone)" },
                    { value: "MALE_ONLY", label: "Male Only" },
                    { value: "FEMALE_ONLY", label: "Female Only" },
                  ].map(({ value, label }) => {
                    const active = formData.genderRestriction === value;
                    return (
                      <button
                        key={value}
                        type="button"
                        onClick={() => set("genderRestriction", value)}
                        className={cn(
                          "flex-1 flex flex-col items-center justify-center py-2.5 rounded-xl text-[14px] transition-all cursor-pointer",
                          active
                            ? "bg-[#009A60] text-white font-semibold shadow-xs"
                            : "bg-transparent text-[#475569] hover:text-[#0F172A] font-medium"
                        )}
                      >
                        {label}
                      </button>
                    );
                  })}
                </div>
              </div>

              <hr className="border-t border-[#E1EFE5]" />

              {/* Handicap Restrictions Section */}
              <div className="space-y-5">
                <div
                  className="flex items-center justify-between cursor-pointer"
                  onClick={() => {
                    const next = !formData.hasHandicapRestriction;
                    set("hasHandicapRestriction", next);
                    if (next && formData.minHandicap === "") {
                      set("minHandicap", "0");
                    }
                  }}
                >
                  <div>
                    <h4 className="text-[16px] font-semibold text-[#0F172A]">Handicap Restrictions</h4>
                    <p className="text-[14px] font-normal text-[#64748B]">Restrict entry based on player skill level.</p>
                  </div>
                  <div
                    className={cn(
                      "relative w-11 h-6 rounded-full transition-colors flex-shrink-0",
                      formData.hasHandicapRestriction ? "bg-[#009A60]" : "bg-[#D1DDD6]"
                    )}
                  >
                    <div
                      className={cn(
                        "absolute top-1 w-4 h-4 rounded-full bg-white shadow transition-all",
                        formData.hasHandicapRestriction ? "left-6" : "left-1"
                      )}
                    />
                  </div>
                </div>

                {formData.hasHandicapRestriction && (
                  <div className="pt-4 border-t border-[#E1EFE5] animate-in slide-in-from-top-2 fade-in duration-200">
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                      <Field label="Minimum Handicap" required>
                        <Input
                          type="number"
                          min={-10}
                          max={54}
                          step="0.1"
                          value={formData.minHandicap}
                          onChange={(e) => set("minHandicap", e.target.value)}
                          placeholder="0"
                        />
                      </Field>
                      <Field label="Maximum Handicap" required>
                        <Input
                          type="number"
                          min={-10}
                          max={54}
                          step="0.1"
                          value={formData.maxHandicap}
                          onChange={(e) => set("maxHandicap", e.target.value)}
                          placeholder="54"
                        />
                      </Field>
                    </div>
                    <div className="mt-3 rounded-2xl bg-[#F4FBF7] border border-[#E1EFE5] px-4 py-3.5 flex items-center gap-2.5">
                      <InformationCircleIcon className="w-4 h-4 text-[#009A60] shrink-0" />
                      <p className="text-[13px] font-medium text-[#009A60]">
                        Only players with a handicap within this range will be allowed to register.
                      </p>
                    </div>
                  </div>
                )}
              </div>

              <hr className="border-t border-[#E1EFE5]" />

              {/* Cut Rules */}
              <div className="space-y-5">
                <div
                  className="flex items-center justify-between cursor-pointer"
                  onClick={() => {
                    if (!isMultiDay) {
                      setRuleModal({
                        title: "Multi-Day Tournament Required",
                        subtitle: `Eligibility & Capacity · ${formData.name.trim() || "Tournament Setup"}`,
                        iconType: "warning",
                        heading: "Make Cut requires a multi-day schedule",
                        description: (
                          <>
                            <strong className="font-semibold text-[#0F172A]">Make Cut</strong> is only available for multi-day tournaments. Switch your tournament duration to{" "}
                            <strong className="font-semibold text-[#0F172A]">Multi-Day</strong> in the Schedule step to enable cut rules.
                          </>
                        ),
                        contextNote: {
                          left: (
                            <>
                              Required: <strong className="font-semibold text-[#0F172A]">Select Multi-Day in Schedule</strong>
                            </>
                          ),
                          right: "MULTI-DAY ONLY",
                        },
                        cancelLabel: "Stay Here",
                        actionLabel: "Go to Schedule",
                        onAction: () => {
                          setRuleModal(null);
                          setStep(2);
                        },
                      });
                      return;
                    }
                    set("enableCut", !formData.enableCut);
                  }}
                >
                  <div>
                    <h4 className={cn("text-[16px] font-semibold", !isMultiDay ? "text-[#94A3B8]" : "text-[#0F172A]")}>Make Cut</h4>
                    <p className={cn("text-[14px] font-normal", !isMultiDay ? "text-[#94A3B8]" : "text-[#64748B]")}>Automatically eliminate players after a specific round {!isMultiDay && "(Requires Multi-Day)"}</p>
                  </div>
                  <div
                    className={cn(
                      "relative w-11 h-6 rounded-full transition-colors flex-shrink-0",
                      formData.enableCut && isMultiDay ? "bg-[#009A60]" : "bg-[#D1DDD6]",
                      !isMultiDay && "opacity-60"
                    )}
                  >
                    <div
                      className={cn(
                        "absolute top-1 w-4 h-4 rounded-full bg-white shadow transition-all",
                        formData.enableCut && isMultiDay ? "left-6" : "left-1"
                      )}
                    />
                  </div>
                </div>

                {formData.enableCut && isMultiDay && (
                  <div className="pt-4 border-t border-[#E1EFE5] animate-in slide-in-from-top-2 fade-in duration-200">
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                      <Field label="Cut After What Day" required>
                        <Input
                          type="number"
                          value={formData.cutAfterRound}
                          onChange={(e) => set("cutAfterRound", e.target.value)}
                          placeholder="e.g. 2"
                          min="1"
                          max={(() => {
                            if (!formData.startDate) return undefined;
                            const start = new Date(formData.startDate);
                            const end = formData.endDate ? new Date(formData.endDate) : start;
                            return Math.max(1, Math.round((end.getTime() - start.getTime()) / (1000 * 60 * 60 * 24)));
                          })()}
                        />
                      </Field>
                      <Field label="Cut Method" required>
                        <SearchableSelect
                          value={formData.cutMethod === "DIVISION" ? "OVERALL" : formData.cutMethod}
                          onValueChange={(v) => {
                            if (v === "OVERALL") {
                              set("cutMethod", formData.cutMethod === "DIVISION" ? "DIVISION" : "OVERALL");
                            } else {
                              set("cutMethod", v as "WITHIN_STROKES" | "TARGET_SCORE");
                            }
                          }}
                          options={[
                            { value: "OVERALL", label: "Top Players & Ties" },
                            { value: "WITHIN_STROKES", label: "Within Strokes of the Leader" },
                            { value: "TARGET_SCORE", label: "Cut by Score (e.g. +8 or Better)" },
                          ]}
                          searchable={false}
                          className="w-full"
                        />
                      </Field>
                    </div>

                    {formData.cutMethod === "TARGET_SCORE" ? (
                      <div className="mt-4 space-y-3 animate-in slide-in-from-top-2 fade-in duration-200">
                        <Field
                          label={formData.format === "STABLEFORD" ? "Minimum Points to Advance" : "Maximum Score to Advance (To Par)"}
                          required
                        >
                          {formData.format === "STABLEFORD" ? (
                            <div className="flex items-center h-11 rounded-xl border border-[#E8ECEA] shadow-xs bg-[#F5F7F6] focus-within:bg-white focus-within:border-[#12A862] focus-within:ring-[3px] focus-within:ring-[#12A862]/25 transition-all overflow-hidden">
                              <span className="px-3.5 h-full flex items-center text-[13px] font-semibold text-[#009A60] bg-[#E8F5ED] border-r border-[#E1EFE5] select-none shrink-0">
                                At least
                              </span>
                              <input
                                type="number"
                                value={formData.targetCutScore}
                                onChange={(e) => set("targetCutScore", e.target.value)}
                                placeholder="60"
                                min={1}
                                max={200}
                                className="flex-1 min-w-0 h-full px-3.5 bg-transparent text-[15px] font-medium text-[#0F172A] placeholder:text-[#94A3B8] focus:outline-none"
                              />
                              <span className="px-3.5 h-full flex items-center text-[13px] font-medium text-[#64748B] bg-[#FAFCFB] border-l border-[#E1EFE5] select-none shrink-0">
                                Points or More
                              </span>
                            </div>
                          ) : (
                            (() => {
                              const rawStr = String(formData.targetCutScore ?? "");
                              const parsed = Number(rawStr);
                              const isNeg = rawStr.startsWith("-") || (rawStr !== "" && !isNaN(parsed) && parsed < 0);
                              const isZero = rawStr !== "" && !isNaN(parsed) && parsed === 0;
                              const displayVal =
                                rawStr === ""
                                  ? ""
                                  : rawStr === "-"
                                    ? "-"
                                    : isZero
                                      ? "E"
                                      : parsed > 0
                                        ? `+${parsed}`
                                        : String(parsed);

                              return (
                                <div className="flex items-center h-11 rounded-xl border border-[#E8ECEA] shadow-xs bg-[#F5F7F6] focus-within:bg-white focus-within:border-[#12A862] focus-within:ring-[3px] focus-within:ring-[#12A862]/25 transition-all overflow-hidden">
                                  <span className="px-3.5 h-full flex items-center text-[13px] font-semibold text-[#009A60] bg-[#E8F5ED] border-r border-[#E1EFE5] select-none shrink-0">
                                    Score
                                  </span>
                                  <div className="h-full flex items-center px-1.5 gap-1 bg-[#FAFCFB] border-r border-[#E1EFE5] shrink-0">
                                    <button
                                      type="button"
                                      onClick={() => {
                                        const absVal = Math.abs(Number(rawStr) || 0);
                                        set("targetCutScore", String(absVal));
                                      }}
                                      className={cn(
                                        "w-7 h-7 rounded-lg text-[14px] font-semibold flex items-center justify-center transition-colors cursor-pointer",
                                        !isNeg && !isZero
                                          ? "bg-[#009A60] text-white shadow-xs"
                                          : "bg-transparent text-[#64748B] hover:bg-[#E8F5ED] hover:text-[#009A60]"
                                      )}
                                      title="Over Par (+)"
                                    >
                                      +
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => {
                                        const absVal = Math.abs(Number(rawStr) || 0);
                                        set("targetCutScore", absVal === 0 ? "-" : String(-absVal));
                                      }}
                                      className={cn(
                                        "w-7 h-7 rounded-lg text-[14px] font-semibold flex items-center justify-center transition-colors cursor-pointer",
                                        isNeg
                                          ? "bg-[#009A60] text-white shadow-xs"
                                          : "bg-transparent text-[#64748B] hover:bg-[#E8F5ED] hover:text-[#009A60]"
                                      )}
                                      title="Under Par (−)"
                                    >
                                      −
                                    </button>
                                  </div>
                                  <input
                                    type="text"
                                    inputMode="numeric"
                                    value={displayVal}
                                    onChange={(e) => {
                                      const input = e.target.value.trim();
                                      if (input === "") {
                                        set("targetCutScore", "");
                                        return;
                                      }
                                      if (input.toUpperCase() === "E") {
                                        set("targetCutScore", "0");
                                        return;
                                      }
                                      if (input === "-" || input === "+") {
                                        set("targetCutScore", input === "-" ? "-" : "");
                                        return;
                                      }
                                      const cleaned = input.replace(/[^0-9+-]/g, "");
                                      const num = parseInt(cleaned, 10);
                                      if (!isNaN(num)) {
                                        const clamped = Math.max(-30, Math.min(100, num));
                                        set("targetCutScore", String(clamped));
                                      }
                                    }}
                                    placeholder="+8"
                                    className="flex-1 min-w-0 h-full px-3.5 bg-transparent text-[15px] font-semibold text-[#0F172A] placeholder:text-[#94A3B8] focus:outline-none"
                                  />
                                  <span className="px-3.5 h-full flex items-center text-[13px] font-medium text-[#64748B] bg-[#FAFCFB] border-l border-[#E1EFE5] select-none shrink-0">
                                    to Par or Better
                                  </span>
                                </div>
                              );
                            })()
                          )}
                        </Field>
                        <div className="rounded-2xl bg-[#F4FBF7] border border-[#E1EFE5] px-4 py-3.5 flex items-center gap-2.5">
                          <InformationCircleIcon className="w-4 h-4 text-[#009A60] shrink-0" />
                          <p className="text-[13px] font-medium text-[#009A60]">
                            {formData.format === "STABLEFORD"
                              ? `Anyone with ${formData.targetCutScore || 60} points or more after Day ${formData.cutAfterRound || 2} advances; anyone below misses the cut.`
                              : (() => {
                                  const n = Number(formData.targetCutScore);
                                  const formatted =
                                    formData.targetCutScore === "" || formData.targetCutScore === "-" || isNaN(n)
                                      ? "+8"
                                      : n === 0
                                        ? "Even Par (E)"
                                        : n > 0
                                          ? `+${n}`
                                          : `${n}`;
                                  return `Anyone shooting ${formatted} or better after Day ${formData.cutAfterRound || 2} advances; anyone above ${formatted} misses the cut.`;
                                })()}
                          </p>
                        </div>
                      </div>
                    ) : formData.cutMethod === "WITHIN_STROKES" ? (
                      <div className="mt-4 space-y-4 animate-in slide-in-from-top-2 fade-in duration-200">
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                          <Field label="Strokes Behind Leader" required>
                            <div className="flex items-center h-11 rounded-xl border border-[#E8ECEA] shadow-xs bg-[#F5F7F6] focus-within:bg-white focus-within:border-[#12A862] focus-within:ring-[3px] focus-within:ring-[#12A862]/25 transition-all overflow-hidden">
                              <span className="px-3.5 h-full flex items-center text-[13px] font-semibold text-[#009A60] bg-[#E8F5ED] border-r border-[#E1EFE5] select-none shrink-0">
                                Within
                              </span>
                              <input
                                type="number"
                                value={formData.strokesFromLead}
                                onChange={(e) => set("strokesFromLead", e.target.value)}
                                placeholder="10"
                                min="1"
                                className="flex-1 min-w-0 h-full px-3.5 bg-transparent text-[15px] font-medium text-[#0F172A] placeholder:text-[#94A3B8] focus:outline-none"
                              />
                              <span className="px-3.5 h-full flex items-center text-[13px] font-medium text-[#64748B] bg-[#FAFCFB] border-l border-[#E1EFE5] select-none shrink-0">
                                Strokes of Lead
                              </span>
                            </div>
                          </Field>
                          <Field label="Also Include Top Position" optional>
                            <div className="flex items-center h-11 rounded-xl border border-[#E8ECEA] shadow-xs bg-[#F5F7F6] focus-within:bg-white focus-within:border-[#12A862] focus-within:ring-[3px] focus-within:ring-[#12A862]/25 transition-all overflow-hidden">
                              <span className="px-3.5 h-full flex items-center text-[13px] font-semibold text-[#009A60] bg-[#E8F5ED] border-r border-[#E1EFE5] select-none shrink-0">
                                Top
                              </span>
                              <input
                                type="number"
                                value={formData.cutLine}
                                onChange={(e) => set("cutLine", e.target.value)}
                                placeholder="e.g. 50"
                                min="1"
                                className="flex-1 min-w-0 h-full px-3.5 bg-transparent text-[15px] font-medium text-[#0F172A] placeholder:text-[#94A3B8] focus:outline-none"
                              />
                              <span className="px-3.5 h-full flex items-center text-[13px] font-medium text-[#64748B] bg-[#FAFCFB] border-l border-[#E1EFE5] select-none shrink-0">
                                &amp; Ties
                              </span>
                            </div>
                          </Field>
                        </div>
                        <div className="rounded-2xl bg-[#F4FBF7] border border-[#E1EFE5] px-4 py-3.5 flex items-center gap-2.5">
                          <InformationCircleIcon className="w-4 h-4 text-[#009A60] shrink-0" />
                          <p className="text-[13px] font-medium text-[#009A60]">
                            {formData.cutLine && Number(formData.cutLine) > 0
                              ? `Masters Rule: Everyone in the Top ${formData.cutLine} & Ties OR within ${formData.strokesFromLead || 10} strokes of the leader will advance.`
                              : `Everyone within ${formData.strokesFromLead || 10} strokes of the leader after Round ${formData.cutAfterRound || 2} will advance; players further behind will miss the cut.`}
                          </p>
                        </div>
                      </div>
                    ) : (
                      <div className="mt-4 space-y-4 animate-in slide-in-from-top-2 fade-in duration-200">
                        <div className="flex p-1.5 rounded-2xl bg-[#F5F7F6] border border-[#E8ECEA] gap-1">
                          <button
                            type="button"
                            onClick={() => set("cutMethod", "OVERALL")}
                            className={cn(
                              "flex-1 flex flex-col items-center justify-center py-2.5 rounded-xl text-[14px] transition-all cursor-pointer",
                              formData.cutMethod === "OVERALL"
                                ? "bg-[#009A60] text-white font-semibold shadow-xs"
                                : "bg-transparent text-[#475569] hover:text-[#0F172A] font-medium"
                            )}
                          >
                            Overall Field
                          </button>
                          <button
                            type="button"
                            onClick={() => set("cutMethod", "DIVISION")}
                            className={cn(
                              "flex-1 flex flex-col items-center justify-center py-2.5 rounded-xl text-[14px] transition-all cursor-pointer",
                              formData.cutMethod === "DIVISION"
                                ? "bg-[#009A60] text-white font-semibold shadow-xs"
                                : "bg-transparent text-[#475569] hover:text-[#0F172A] font-medium"
                            )}
                          >
                            By Division / Category
                          </button>
                        </div>

                        {formData.cutMethod === "OVERALL" ? (
                          <>
                            <Field label="Cut-Off Position (Top N & Ties)" required>
                              <div className="flex items-center h-11 rounded-xl border border-[#E8ECEA] shadow-xs bg-[#F5F7F6] focus-within:bg-white focus-within:border-[#12A862] focus-within:ring-[3px] focus-within:ring-[#12A862]/25 transition-all overflow-hidden">
                                <span className="px-3.5 h-full flex items-center text-[13px] font-semibold text-[#009A60] bg-[#E8F5ED] border-r border-[#E1EFE5] select-none shrink-0">
                                  Top
                                </span>
                                <input
                                  type="number"
                                  value={formData.cutLine}
                                  onChange={(e) => set("cutLine", e.target.value)}
                                  placeholder="30"
                                  min="1"
                                  className="flex-1 min-w-0 h-full px-3.5 bg-transparent text-[15px] font-medium text-[#0F172A] placeholder:text-[#94A3B8] focus:outline-none"
                                />
                                <span className="px-3.5 h-full flex items-center text-[13px] font-medium text-[#64748B] bg-[#FAFCFB] border-l border-[#E1EFE5] select-none shrink-0">
                                  &amp; Ties
                                </span>
                              </div>
                            </Field>
                            <div className="rounded-2xl bg-[#F4FBF7] border border-[#E1EFE5] px-4 py-3.5 flex items-center gap-2.5">
                              <InformationCircleIcon className="w-4 h-4 text-[#009A60] shrink-0" />
                              <p className="text-[13px] font-medium text-[#009A60]">
                                {formData.cutLine && Number(formData.cutLine) > 0
                                  ? `Top ${formData.cutLine} players — including all ties at the cut line — will advance to future rounds; players below the cut line will miss the cut.`
                                  : "Top players through this position — including all ties at the cut line — will advance to future rounds; players below the cut line will miss the cut."}
                              </p>
                            </div>
                          </>
                        ) : (
                          (() => {
                            const selectedDivs = normalizeTournamentDivisions(formData.divisions);
                            const hasAmateur = selectedDivs.includes("Amateur");
                            const activeDivs: Array<{ id: string; label: string; sub?: string }> = [];
                            for (const d of selectedDivs) {
                              if (d === "Amateur" && formData.splitAmateurCategories) {
                                activeDivs.push(
                                  { id: "Category 1", label: "Amateur — Category 1", sub: "HCP ≤ 5" },
                                  { id: "Category 2", label: "Amateur — Category 2", sub: "HCP 5.1 – 12" },
                                  { id: "Category 3", label: "Amateur — Category 3", sub: "HCP 12.1 – 20" },
                                  { id: "Category 4", label: "Amateur — Category 4", sub: "HCP > 20" }
                                );
                              } else {
                                activeDivs.push({ id: d, label: d });
                              }
                            }
                            const activeGenders: Array<{ key: "MALE" | "FEMALE"; label: string }> =
                              formData.genderRestriction === "MALE_ONLY"
                                ? [{ key: "MALE", label: "Male" }]
                                : formData.genderRestriction === "FEMALE_ONLY"
                                  ? [{ key: "FEMALE", label: "Female" }]
                                  : [
                                    { key: "MALE", label: "Male" },
                                    { key: "FEMALE", label: "Female" },
                                  ];

                            return (
                              <div className="space-y-3">
                                {hasAmateur && (
                                  <div
                                    onClick={() => set("splitAmateurCategories", !formData.splitAmateurCategories)}
                                    className={cn(
                                      "rounded-xl border px-4 py-3 flex items-center justify-between gap-3 cursor-pointer select-none transition-all bg-[#F5F7F6]",
                                      formData.splitAmateurCategories
                                        ? "border-[#009A60] ring-1 ring-[#009A60]/15"
                                        : "border-[#E8ECEA] hover:border-[#D1E5D8]"
                                    )}
                                  >
                                    <div className="min-w-0">
                                      <p className="text-[13px] font-semibold text-[#0F172A]">
                                        Split Amateur by Handicap Category (Cat 1 – Cat 4)
                                      </p>
                                      <p className="text-[12px] text-[#64748B] font-normal mt-0.5">
                                        Set separate cut lines for Category 1, 2, 3, and 4 instead of one combined Amateur cut.
                                      </p>
                                    </div>
                                    <div
                                      className={cn(
                                        "relative w-10 h-5 rounded-full transition-colors flex-shrink-0",
                                        formData.splitAmateurCategories ? "bg-[#009A60]" : "bg-[#94A3B8]"
                                      )}
                                    >
                                      <div
                                        className={cn(
                                          "absolute top-0.5 w-4 h-4 rounded-full bg-white shadow-sm transition-all",
                                          formData.splitAmateurCategories ? "left-5" : "left-0.5"
                                        )}
                                      />
                                    </div>
                                  </div>
                                )}

                                <div className="rounded-2xl border border-[#E1EFE5] bg-white overflow-hidden">
                                  <div className="bg-[#FAFCFB] border-b border-[#E1EFE5] px-4 py-2.5 grid grid-cols-12 gap-3 text-[11px] font-medium uppercase tracking-[0.14em] text-[#94A3B8]">
                                    <div className={activeGenders.length === 2 ? "col-span-4" : "col-span-6"}>
                                      Selected Division
                                    </div>
                                    {activeGenders.map((g) => (
                                      <div
                                        key={g.key}
                                        className={activeGenders.length === 2 ? "col-span-4" : "col-span-6"}
                                      >
                                        {g.label} Cut Line
                                      </div>
                                    ))}
                                  </div>
                                  <div className="divide-y divide-[#E1EFE5]/70">
                                    {activeDivs.map((div) => (
                                      <div
                                        key={div.id}
                                        className="px-4 py-3 grid grid-cols-12 gap-3 items-center"
                                      >
                                        <div className={activeGenders.length === 2 ? "col-span-4" : "col-span-6"}>
                                          <p className="text-[14px] font-medium text-[#0F172A] leading-tight">
                                            {div.label}
                                          </p>
                                          {div.sub && (
                                            <p className="text-[11px] text-[#94A3B8] font-normal mt-0.5">
                                              {div.sub}
                                            </p>
                                          )}
                                        </div>
                                        {activeGenders.map((g) => {
                                          const cellKey = `${div.id}:${g.key}`;
                                          const cellVal = formData.divisionCutLines?.[cellKey] ?? "";
                                          return (
                                            <div
                                              key={cellKey}
                                              className={activeGenders.length === 2 ? "col-span-4" : "col-span-6"}
                                            >
                                              <div className="flex items-center h-11 rounded-xl border border-[#E8ECEA] shadow-xs bg-[#F5F7F6] focus-within:bg-white focus-within:border-[#12A862] focus-within:ring-[3px] focus-within:ring-[#12A862]/25 transition-all overflow-hidden">
                                                <span className="px-3 h-full flex items-center text-[12px] font-semibold text-[#009A60] bg-[#E8F5ED] border-r border-[#E1EFE5] select-none shrink-0">
                                                  Top
                                                </span>
                                                <input
                                                  type="number"
                                                  min="1"
                                                  value={cellVal}
                                                  placeholder="—"
                                                  onChange={(e) => {
                                                    const nextVal = e.target.value;
                                                    setFormData((prev) => ({
                                                      ...prev,
                                                      divisionCutLines: {
                                                        ...prev.divisionCutLines,
                                                        [cellKey]: nextVal,
                                                      },
                                                    }));
                                                  }}
                                                  className="flex-1 min-w-0 h-full px-3 bg-transparent text-[15px] font-medium text-[#0F172A] placeholder:text-[#94A3B8] focus:outline-none"
                                                />
                                                <span className="px-3 h-full flex items-center text-[12px] font-medium text-[#64748B] bg-[#FAFCFB] border-l border-[#E1EFE5] select-none shrink-0">
                                                  &amp; Ties
                                                </span>
                                              </div>
                                            </div>
                                          );
                                        })}
                                      </div>
                                    ))}
                                  </div>
                                  {(() => {
                                    let totalAdvancing = 0;
                                    for (const d of activeDivs) {
                                      for (const g of activeGenders) {
                                        const val = Math.floor(
                                          Number(formData.divisionCutLines?.[`${d.id}:${g.key}`] || 0)
                                        );
                                        if (Number.isFinite(val) && val > 0) totalAdvancing += val;
                                      }
                                    }
                                    const maxPlayersNum =
                                      formData.maxPlayers && Number(formData.maxPlayers) > 0
                                        ? Number(formData.maxPlayers)
                                        : null;
                                    const exceedsMax =
                                      maxPlayersNum !== null &&
                                      totalAdvancing > 0 &&
                                      (maxPlayersNum > 1
                                        ? totalAdvancing >= maxPlayersNum
                                        : totalAdvancing > maxPlayersNum);

                                    return (
                                      <div
                                        className={cn(
                                          "px-4 py-3 border-t flex flex-wrap items-center justify-between gap-2",
                                          exceedsMax
                                            ? "bg-rose-50/70 border-rose-200"
                                            : "bg-[#FAFCFB] border-[#E1EFE5]"
                                        )}
                                      >
                                        <span className="text-[13px] font-semibold text-[#0F172A]">
                                          Total Players to Advance
                                        </span>
                                        <div className="flex items-center gap-2">
                                          <span
                                            className={cn(
                                              "text-[14px] font-semibold",
                                              exceedsMax ? "text-rose-600" : "text-[#009A60]"
                                            )}
                                          >
                                            {totalAdvancing} {totalAdvancing === 1 ? "player" : "players"}
                                          </span>
                                          {maxPlayersNum !== null && (
                                            <span
                                              className={cn(
                                                "text-[12px] font-medium",
                                                exceedsMax ? "text-rose-600" : "text-[#64748B]"
                                              )}
                                            >
                                              / {maxPlayersNum} max
                                              {exceedsMax ? " (exceeds limit)" : ""}
                                            </span>
                                          )}
                                        </div>
                                      </div>
                                    );
                                  })()}
                                </div>

                                <div className="rounded-2xl bg-[#F4FBF7] border border-[#E1EFE5] px-4 py-3.5 flex items-center gap-2.5">
                                  <InformationCircleIcon className="w-4 h-4 text-[#009A60] shrink-0" />
                                  <p className="text-[13px] font-medium text-[#009A60]">
                                    Only divisions selected in Format &amp; Divisions are shown. Leave any box blank to skip cutting that group; all ties at each cut line advance.
                                  </p>
                                </div>
                              </div>
                            );
                          })()
                        )}
                      </div>
                    )}
                  </div>
                )}
              </div>
            </div>
          </div>
        );
      case 5:
        return (
          <div className="animate-in fade-in slide-in-from-bottom-4 duration-300">
            <div className="px-6 py-4 border-b border-[#E1EFE5] bg-[#FAFCFB] flex items-center gap-3.5">
              <div className="w-10 h-10 rounded-xl bg-[#E8F5ED] flex items-center justify-center text-[#009A60] shrink-0">
                <CreditCard className="w-4.5 h-4.5" />
              </div>
              <div>
                <h4 className="text-[16px] font-semibold text-[#0F172A]">Registration Fees</h4>
                <p className="text-[14px] font-normal text-[#64748B]">Configure entry fees</p>
              </div>
            </div>

            <div className="p-6 space-y-5">
              <div>
                <h4 className="text-[16px] font-semibold text-[#0F172A]">Registration Entry Fee</h4>
                <p className="text-[14px] font-normal text-[#64748B]">
                  Set the required entry fee for players registering for this tournament.
                </p>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                <Field label="Entry Fee">
                  <div className="flex items-center h-11 w-full rounded-xl border border-[#E8ECEA] shadow-xs bg-[#F5F7F6] px-4 gap-2 focus-within:bg-white focus-within:border-[#12A862] focus-within:ring-[3px] focus-within:ring-[#12A862]/25 transition-all">
                    <span className="text-[#64748B] text-[15px] font-medium select-none shrink-0">
                      {getCurrencySymbol(formData.currency)}
                    </span>
                    <input
                      type="text"
                      value={formData.entryFee ? Number(formData.entryFee).toLocaleString("en-US") : ""}
                      onChange={(e) => {
                        const rawValue = e.target.value.replace(/\D/g, "");
                        set("entryFee", rawValue);
                        set("requiresPayment", Boolean(rawValue && Number(rawValue) > 0));
                      }}
                      placeholder="- Free -"
                      className="w-full bg-transparent border-none p-0 text-[15px] font-normal text-[#334155] placeholder:text-[#94A3B8] focus:outline-none focus:ring-0"
                    />
                  </div>
                  <p className="text-[12px] font-normal text-[#94A3B8] mt-1.5">
                    Leave blank or enter 0 for a free tournament.
                  </p>
                </Field>
                <Field label="Currency" required>
                  <SearchableSelect
                    value={formData.currency}
                    onValueChange={(v) => set("currency", v.toUpperCase())}
                    options={currencyOptions}
                    placeholder="Select currency..."
                  />
                </Field>
              </div>

              {Boolean(formData.entryFee && Number(formData.entryFee) > 0) && (
                <div className="pt-2 space-y-4 animate-in slide-in-from-top-2 fade-in duration-200">
                  <div
                    className={cn(
                      "rounded-2xl border px-5 py-4 cursor-pointer transition-all bg-white flex items-center justify-between gap-4",
                      formData.isRefundable
                        ? "border-[#009A60] bg-[#F4FDF8]"
                        : "border-[#E1EFE5] hover:border-[#D1E5D8]"
                    )}
                    onClick={() => set("isRefundable", !formData.isRefundable)}
                  >
                    <div>
                      <p className="text-[14px] font-semibold text-[#0F172A]">Refundable entry fee</p>
                      <p className="text-[13px] font-normal text-[#64748B] leading-snug mt-0.5">
                        Players who withdraw before the deadline receive a refund.
                      </p>
                    </div>
                    <div
                      className={cn(
                        "relative w-11 h-6 rounded-full transition-colors flex-shrink-0",
                        formData.isRefundable ? "bg-[#009A60]" : "bg-[#D1DDD6]"
                      )}
                    >
                      <div
                        className={cn(
                          "absolute top-1 w-4 h-4 rounded-full bg-white shadow transition-all",
                          formData.isRefundable ? "left-6" : "left-1"
                        )}
                      />
                    </div>
                  </div>
                  <div className="rounded-2xl bg-[#F4FBF7] border border-[#E1EFE5] px-4 py-3.5 flex items-center gap-2.5">
                    <InformationCircleIcon className="w-4 h-4 text-[#009A60] shrink-0" />
                    <p className="text-[13px] font-medium text-[#009A60]">
                      Players must complete payment during registration to secure their spot.
                    </p>
                  </div>
                </div>
              )}
            </div>
          </div>
        );
      case 6:
        return (
          <div className="animate-in fade-in slide-in-from-bottom-4 duration-300">
            <div className="px-6 py-4 border-b border-[#E1EFE5] bg-[#FAFCFB] flex items-center justify-between">
              <div className="flex items-center gap-3.5">
                <div className="w-10 h-10 rounded-xl bg-[#E8F5ED] flex items-center justify-center text-[#009A60] shrink-0">
                  <LayoutGrid className="w-4.5 h-4.5" />
                </div>
                <div>
                  <h4 className="text-[16px] font-semibold text-[#0F172A]">
                    Tee Off Date on <span className="font-normal">{formatFriendlyDate(formData.startDate)}</span>
                  </h4>
                  <p className="text-[14px] font-normal text-[#64748B]">How to automatically group players into Tee/Flight times</p>
                </div>
              </div>
            </div>

            <div className="p-6 space-y-5">
              {/* ── Start Type & Tee Off Configuration ── */}
              <div className="space-y-4">
                <div>
                  <h4 className="text-[16px] font-semibold text-[#0F172A]">Start Type</h4>
                  <p className="text-[14px] font-normal text-[#64748B]">Specify if this tournament uses sequential tee times or a shotgun start.</p>
                </div>
                <div className="flex p-1.5 rounded-2xl bg-[#F5F7F6] border border-[#E8ECEA] gap-1">
                  <button
                    type="button"
                    onClick={() => set("startType", "TEE_TIMES")}
                    className={cn(
                      "flex-1 flex flex-col items-center justify-center py-2.5 rounded-xl text-[14px] transition-all cursor-pointer",
                      formData.startType === "TEE_TIMES"
                        ? "bg-[#009A60] text-white font-semibold shadow-xs"
                        : "bg-transparent text-[#475569] hover:text-[#0F172A] font-medium"
                    )}
                  >
                    Sequential Tee Start
                  </button>
                  <button
                    type="button"
                    onClick={() => set("startType", "SHOTGUN")}
                    className={cn(
                      "flex-1 flex flex-col items-center justify-center py-2.5 rounded-xl text-[14px] transition-all cursor-pointer",
                      formData.startType === "SHOTGUN"
                        ? "bg-[#009A60] text-white font-semibold shadow-xs"
                        : "bg-transparent text-[#475569] hover:text-[#0F172A] font-medium"
                    )}
                  >
                    Shotgun Tee Start
                  </button>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-5 pt-2">
                  <Field
                    label="Players Per Tee Flight"
                    required
                    helperText={
                      Number(formData.maxPlayersPerGroup) === 1
                        ? "Single player per tee time (individual or marker play)."
                        : Number(formData.maxPlayersPerGroup) === 2
                          ? "Two-ball pairing — standard for match play and final rounds."
                          : Number(formData.maxPlayersPerGroup) === 3
                            ? "Three-ball flight — common for pro tours and faster pace of play."
                            : Number(formData.maxPlayersPerGroup) === 4
                              ? "Four-ball flight — standard club tournament grouping."
                              : Number(formData.maxPlayersPerGroup) === 5
                                ? "Five-ball flight — typically reserved for casual scrambles."
                                : undefined
                    }
                  >
                    <SearchableSelect
                      value={formData.maxPlayersPerGroup ? String(formData.maxPlayersPerGroup) : "4"}
                      onValueChange={(v) => set("maxPlayersPerGroup", Number(v))}
                      placeholder="Select players per tee flight..."
                      options={[
                        { value: "1", label: "1 Ball - (Single / Solo)" },
                        { value: "2", label: "2 Balls - (Twosome)" },
                        { value: "3", label: "3 Balls - (Threesome)" },
                        { value: "4", label: "4 Balls - (Foursome)" },
                        { value: "5", label: "5 Balls - (Fivesome)" },
                      ]}
                    />
                  </Field>
                  {formData.startType === "TEE_TIMES" && (
                    <Field label="Tee Interval (min)" required>
                      <Input
                        type="number"
                        value={formData.teeIntervalMinutes}
                        min={1}
                        onChange={(e) => set("teeIntervalMinutes", e.target.value === "" ? "" : Number(e.target.value))}
                      />
                    </Field>
                  )}
                  <Field label="Tee Off Start Time" required>
                    <TimePicker
                      value={formData.teeStartTime}
                      onValueChange={(v) => set("teeStartTime", v)}
                      placeholder="Select start time..."
                    />
                  </Field>
                </div>

                <div className="rounded-2xl bg-[#F4FBF7] border border-[#E1EFE5] px-4 py-3.5 flex items-center gap-2.5">
                  <InformationCircleIcon className="w-4 h-4 text-[#009A60] shrink-0" />
                  <p className="text-[13px] font-medium text-[#009A60]">
                    {formData.startType === "TEE_TIMES"
                      ? "Players will be assigned sequential tee times based on these settings."
                      : "All flights will be assigned the Tee Off Start Time and placed on different holes."}
                  </p>
                </div>
              </div>
            </div>
          </div>
        );
      case 7:
        return (
          <div className="animate-in fade-in slide-in-from-bottom-4 duration-300">
            <div className="px-6 py-4 border-b border-[#E1EFE5] bg-[#FAFCFB] flex items-center gap-3.5">
              <div className="w-10 h-10 rounded-xl bg-[#E8F5ED] flex items-center justify-center text-[#009A60] shrink-0">
                <Eye className="w-4.5 h-4.5" />
              </div>
              <div>
                <h4 className="text-[16px] font-semibold text-[#0F172A]">Visibility Status</h4>
                <p className="text-[14px] font-normal text-[#64748B]">Control who can see and discover this tournament</p>
              </div>
            </div>

            <div className="p-6 space-y-6">
              {/* ── Visibility Status ── */}
              <div className="space-y-3">
                <div>
                  <h4 className="text-[16px] font-semibold text-[#0F172A]">Visibility Setting</h4>
                  <p className="text-[14px] font-normal text-[#64748B]">Control who can see and discover this tournament on the platform.</p>
                </div>

                <div className="space-y-2.5">
                  {[
                    {
                      value: "PUBLIC",
                      label: "Public",
                      desc: "Visible to everyone on the platform. Anyone can search for this tournament.",
                    },
                    {
                      value: "PRIVATE",
                      label: "Private",
                      desc: "Hidden from search. Only accessible via direct URL link.",
                    },
                    {
                      value: "INVITE_ONLY",
                      label: "Invite Only / Closed Tournament",
                      desc: "Strictly restricted. Only invited players can register.",
                    },
                  ].map(({ value, label, desc }) => {
                    const active = formData.visibility === value;
                    return (
                      <button
                        key={value}
                        type="button"
                        onClick={() => set("visibility", value)}
                        className={cn(
                          "w-full text-left rounded-2xl border px-4 py-3.5 flex items-start gap-3 transition-all cursor-pointer",
                          active
                            ? "border-[#009A60] bg-[#F4FDF8] ring-1 ring-[#009A60]/15"
                            : "border-[#E1EFE5] bg-white hover:border-emerald-200 hover:bg-[#F8FBF9]"
                        )}
                      >
                        <div
                          className={cn(
                            "w-5 h-5 rounded-full border-2 flex items-center justify-center flex-shrink-0 mt-0.5 transition-colors",
                            active ? "border-[#009A60] bg-white" : "border-[#E1EFE5] bg-white"
                          )}
                        >
                          {active && <div className="w-2.5 h-2.5 rounded-full bg-[#009A60]" />}
                        </div>
                        <div className="flex-1 min-w-0">
                          <span className="text-[14px] font-semibold text-[#0F172A]">
                            {label}
                          </span>
                          <p className="text-[13px] font-normal text-[#64748B] mt-0.5 leading-snug">{desc}</p>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              <hr className="border-t border-[#E1EFE5]" />

              {/* ── Publish Controls ── */}
              <div className="space-y-3">
                {(!originalStatus || originalStatus === "DRAFT") && (
                  <>
                    <div
                      className={cn(
                        "rounded-2xl border px-5 py-4 cursor-pointer select-none transition-all bg-[#F5F7F6] flex items-center justify-between gap-4",
                        formData.publishImmediately
                          ? "border-[#009A60] ring-1 ring-[#009A60]/15"
                          : "border-[#E8ECEA] hover:border-[#D1E5D8]"
                      )}
                      onClick={() => {
                        if (originalStatus && originalStatus !== "DRAFT") return;
                        set("publishImmediately", !formData.publishImmediately);
                      }}
                    >
                      <div className="flex items-center gap-3.5 min-w-0">
                        <div
                          className={cn(
                            "w-10 h-10 rounded-xl flex items-center justify-center shrink-0 transition-colors",
                            formData.publishImmediately
                              ? "bg-[#E8F5ED] text-[#009A60]"
                              : "bg-white border border-[#E1EFE5] text-[#009A60]"
                          )}
                        >
                          <Send className="w-4.5 h-4.5" />
                        </div>
                        <div className="min-w-0">
                          <h4 className="text-[14px] font-semibold text-[#0F172A]">Publish immediately</h4>
                          <p className="text-[13px] font-normal text-[#64748B] mt-0.5 leading-snug">
                            Make the tournament active and open for registration.
                          </p>
                        </div>
                      </div>
                      <div
                        className={cn(
                          "relative w-11 h-6 rounded-full transition-colors flex-shrink-0",
                          formData.publishImmediately ? "bg-[#009A60]" : "bg-[#94A3B8]"
                        )}
                      >
                        <div
                          className={cn(
                            "absolute top-1 w-4 h-4 rounded-full bg-white shadow-sm transition-all",
                            formData.publishImmediately ? "left-6" : "left-1"
                          )}
                        />
                      </div>
                    </div>

                    {!formData.publishImmediately && (
                      <div className="rounded-2xl bg-[#F4FBF7] border border-[#E1EFE5] px-5 py-4">
                        <p className="text-[13.5px] text-[#009A60] font-medium text-center leading-relaxed">
                          This tournament will be saved as an <strong className="font-semibold">unpublished DRAFT</strong>.
                          <br />
                          Players cannot see or register for it until you manually publish it.
                        </p>
                      </div>
                    )}
                  </>
                )}
              </div>
            </div>
          </div>
        );
      default:
        return null;
    }
  };

  return (
    <div className={cn("space-y-6 transition-all duration-150", isRedirecting ? "opacity-0 blur-sm pointer-events-none" : "opacity-100")}>
      {/* Page Header */}
      <div className="flex items-center justify-between bg-white border border-[#E1EFE5] rounded-3xl p-5 sm:p-6 shadow-xs">
        <div className="flex items-center gap-4">
          <button
            onClick={() => router.push(redirectPath)}
            className="w-10 h-10 border border-[#E1EFE5] hover:border-[#009A60] hover:bg-[#E8F5ED] text-[#64748B] hover:text-[#009A60] rounded-xl flex items-center justify-center transition-all cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" />
          </button>
          <div>
            <h1 className="text-[20px] font-semibold text-[#0F172A]">{tournamentId ? "Edit Tournament" : "New Tournament"}</h1>
            <p className="text-[14px] font-normal text-[#64748B] mt-0.5">
              {tournamentId ? "Update and configure the tournament details step by step" : "Setup and configure a new golf tournament step by step"}
            </p>
          </div>
        </div>
      </div>

      {/* Main Content Layout */}
      <div className="flex flex-col lg:flex-row gap-6">
        {/* Left Column - Steps Navigation */}
        <div className="w-full lg:w-[270px] shrink-0">
          <div className="bg-white border border-[#E1EFE5] rounded-3xl p-5 shadow-xs sticky top-6">
            {initialLoading || loading ? (
              <div className="animate-pulse">
                <div className="h-3 w-24 rounded bg-[#E8EFEA] mx-2 mb-4" />
                <div className="space-y-2">
                  {STEPS.map((_, i) => (
                    <div key={i} className="flex items-center gap-3.5 px-3.5 py-3 rounded-2xl">
                      <div className="w-7 h-7 shrink-0 rounded-lg bg-[#E8F5ED]" />
                      <div className="h-3.5 rounded-md bg-[#EEF4F0] flex-1" />
                    </div>
                  ))}
                </div>
                <div className="border-t border-[#E1EFE5] mt-5 pt-4 px-1 space-y-2.5">
                  <div className="flex items-center justify-between">
                    <div className="h-3 w-16 rounded bg-[#E8EFEA]" />
                    <div className="h-3 w-12 rounded bg-[#E8F5ED]" />
                  </div>
                  <div className="w-full h-1.5 rounded-full bg-[#E8F5ED]" />
                </div>
              </div>
            ) : (
              <>
                <p className="text-[11px] font-medium uppercase tracking-[0.14em] text-[#94A3B8] px-2 mb-3">
                  Setup Steps
                </p>
                <div className="space-y-1.5">
                  {STEPS.map((name, i) => {
                    const active = step === i + 1;
                    const past = step > i + 1;
                    const locked = isStartLockedForRole && i + 1 !== 6;
                    return (
                      <button
                        key={i}
                        type="button"
                        onClick={() => handleStepClick(i + 1)}
                        className={cn(
                          "w-full flex items-center gap-3.5 px-3.5 py-3 border rounded-2xl transition-all duration-200 cursor-pointer text-left",
                          active
                            ? "bg-[#EAF7EF] border-[#009A60] text-[#009A60]"
                            : "bg-transparent border-transparent text-[#64748B] hover:bg-[#F8FBF9]",
                          locked && !active && "opacity-70"
                        )}
                      >
                        <div
                          className={cn(
                            "w-7 h-7 shrink-0 rounded-lg flex items-center justify-center text-[12px] font-semibold transition-all duration-200",
                            locked
                              ? "bg-[#F1F5F9] text-[#94A3B8]"
                              : active
                                ? "bg-[#009A60] text-white"
                                : past
                                  ? "bg-[#E8F5ED] text-[#009A60]"
                                  : "bg-[#F1F5F9] text-[#94A3B8]"
                          )}
                        >
                          {locked ? <Lock className="w-3.5 h-3.5" /> : past ? <Check className="w-3.5 h-3.5 stroke-[2.5px]" /> : i + 1}
                        </div>
                        <span
                          className={cn(
                            "text-[15px] leading-tight truncate flex-1",
                            active
                              ? "font-semibold text-[#009A60]"
                              : past
                                ? "font-medium text-[#475569]"
                                : "font-normal text-[#64748B]"
                          )}
                        >
                          {name}
                        </span>
                      </button>
                    );
                  })}
                </div>

                <div className="border-t border-[#E1EFE5] mt-5 pt-4 px-1">
                  <div className="flex items-center justify-between text-[13px] mb-2.5">
                    <span className="font-medium text-[#64748B]">Progress</span>
                    <span className="font-semibold text-[#009A60]">
                      {step} of {STEPS.length}
                    </span>
                  </div>
                  <div className="w-full h-1.5 rounded-full bg-[#E8F5ED] overflow-hidden">
                    <div
                      className="h-full rounded-full bg-[#009A60] transition-all duration-300"
                      style={{ width: `${(step / STEPS.length) * 100}%` }}
                    />
                  </div>
                </div>
              </>
            )}
          </div>
        </div>

        {/* Right Column - Active Step Content */}
        <div className="flex-1 min-w-0 bg-white rounded-3xl border border-[#E1EFE5] shadow-xs overflow-hidden flex flex-col">
          <div className="min-h-[400px] flex-1">
            {initialLoading || loading ? (
              <div className="animate-pulse">
                <div className="px-6 py-4 border-b border-[#E1EFE5] bg-[#FAFCFB] flex items-center gap-3.5">
                  <div className="w-10 h-10 rounded-xl bg-[#E1EFE5]" />
                  <div className="space-y-2">
                    <div className="h-4 w-44 rounded-lg bg-[#E1EFE5]" />
                    <div className="h-3 w-72 rounded-md bg-[#EDF4EF]" />
                  </div>
                </div>
                <div className="p-6 space-y-6">
                  <div className="space-y-2.5">
                    <div className="h-3 w-36 rounded bg-[#E8EFEA]" />
                    <div className="h-11 w-full rounded-xl bg-[#EEF4F0]" />
                    <div className="h-3 w-64 rounded bg-[#F1F6F3]" />
                  </div>
                  <div className="border-t border-[#E1EFE5] pt-6 space-y-4">
                    <div className="h-4 w-40 rounded bg-[#E1EFE5]" />
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                      <div className="space-y-2">
                        <div className="h-3 w-24 rounded bg-[#E8EFEA]" />
                        <div className="h-11 w-full rounded-xl bg-[#EEF4F0]" />
                      </div>
                      <div className="space-y-2">
                        <div className="h-3 w-28 rounded bg-[#E8EFEA]" />
                        <div className="h-11 w-full rounded-xl bg-[#EEF4F0]" />
                      </div>
                    </div>
                  </div>
                  <div className="border-t border-[#E1EFE5] pt-6 space-y-2.5">
                    <div className="h-3 w-32 rounded bg-[#E8EFEA]" />
                    <div className="h-28 w-full rounded-xl bg-[#EEF4F0]" />
                  </div>
                </div>
              </div>
            ) : (
              <>
                {isTournamentStarted && (
                  <div
                    className={cn(
                      "mx-6 mt-5 mb-1 px-4 py-3 rounded-2xl border flex items-center justify-between gap-3",
                      isSuperAdmin
                        ? "bg-[#E8F5ED] border-[#009A60]/25"
                        : "bg-amber-50 border-amber-200/80"
                    )}
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <Lock className={cn("w-4 h-4 shrink-0", isSuperAdmin ? "text-[#009A60]" : "text-amber-600")} />
                      <p className={cn("text-[13px] font-normal leading-snug", isSuperAdmin ? "text-[#0F172A]" : "text-amber-900")}>
                        <span className="font-semibold">
                          {isSuperAdmin ? "Super Admin Override Active." : "Tournament has started."}
                        </span>{" "}
                        {isSuperAdmin
                          ? "Organizers are locked out of general settings after start, but you can edit all tournament steps."
                          : isStepLocked
                            ? "This section is read-only. Only Start Tee Times settings can be updated."
                            : "General tournament details are locked. You can update Start Tee Times below."}
                      </p>
                    </div>
                    {isStepLocked && (
                      <button
                        type="button"
                        onClick={() => setStep(6)}
                        className="shrink-0 px-3 py-1.5 rounded-lg bg-[#009A60] hover:bg-[#008754] text-white text-[12px] font-medium transition-colors cursor-pointer"
                      >
                        Edit Tee Times
                      </button>
                    )}
                  </div>
                )}
                <fieldset
                  disabled={isStepLocked}
                  className={cn("min-w-0 border-0 p-0 m-0", isStepLocked && "opacity-65 pointer-events-none select-none")}
                >
                  {renderStepContent()}
                </fieldset>
              </>
            )}
          </div>

          {/* Form Actions Footer */}
          <div className="border-t border-[#E1EFE5] bg-[#FAFCFB] p-5 sm:px-6 flex items-center justify-between mt-auto">
            <Button
              variant="outline"
              onClick={handleBack}
              disabled={step === 1 || loading}
              className="h-10 rounded-xl px-5 text-[14px] font-medium border-[#E1EFE5] text-[#334155] hover:bg-[#E8F5ED] hover:text-[#009A60] cursor-pointer"
            >
              ← Back
            </Button>
            <div className="flex gap-3">
              <Button
                variant="outline"
                onClick={() => router.push(redirectPath)}
                disabled={loading || nameCheckLoading}
                className="h-10 rounded-xl px-5 text-[14px] font-medium border-[#E1EFE5] text-[#334155] hover:bg-[#E8F5ED] hover:text-[#009A60] cursor-pointer"
              >
                Cancel
              </Button>
              {isStartLockedForRole ? (
                step === 6 ? (
                  <Button
                    onClick={handleSubmit}
                    disabled={loading}
                    className="h-10 bg-[#009A60] hover:bg-[#008754] text-white rounded-xl px-6 text-[14px] font-medium shadow-md shadow-[#009A60]/20 cursor-pointer"
                  >
                    {loading ? "Saving..." : "Save Tee Times"}
                  </Button>
                ) : (
                  <Button
                    onClick={() => setStep(6)}
                    className="h-10 bg-[#009A60] hover:bg-[#008754] text-white rounded-xl px-6 text-[14px] font-medium shadow-md shadow-[#009A60]/20 cursor-pointer"
                  >
                    Go to Start Tee Times →
                  </Button>
                )
              ) : step < STEPS.length ? (
                <Button
                  onClick={handleNext}
                  disabled={nameCheckLoading}
                  className="h-10 bg-[#009A60] hover:bg-[#008754] text-white rounded-xl px-6 text-[14px] font-medium shadow-md shadow-[#009A60]/20 cursor-pointer"
                >
                  {nameCheckLoading ? "Checking..." : "Next Step →"}
                </Button>
              ) : (
                <Button
                  onClick={handleSubmitClick}
                  disabled={loading}
                  className="h-10 bg-[#009A60] hover:bg-[#008754] text-white rounded-xl px-6 text-[14px] font-medium shadow-md shadow-[#009A60]/20 cursor-pointer"
                >
                  {loading ? (tournamentId ? "Saving..." : "Creating...") : (tournamentId ? "Save Changes" : "Create Tournament")}
                </Button>
              )}
            </div>
          </div>
        </div>
      </div>

      <ActionModal
        isOpen={Boolean(ruleModal)}
        onClose={() => setRuleModal(null)}
        title={ruleModal?.title || ""}
        subtitle={ruleModal?.subtitle}
        iconType={ruleModal?.iconType || "warning"}
        heading={ruleModal?.heading || ""}
        description={ruleModal?.description}
        metrics={ruleModal?.metrics}
        contextNote={ruleModal?.contextNote}
        cancelLabel={ruleModal?.cancelLabel || "Close"}
        actionLabel={ruleModal?.actionLabel}
        hideAction={ruleModal?.hideAction}
        showArrow
        onAction={ruleModal?.onAction}
      />

      <ActionModal
        isOpen={showPublishConfirm}
        onClose={() => setShowPublishConfirm(false)}
        title="Confirm Publishing"
        subtitle={`Publish & Visibility · ${formData.name.trim() || "New Tournament"}`}
        iconType="warning"
        heading="Publish this tournament?"
        description={
          <>
            Once <strong className="font-semibold text-[#0F172A]">{formData.name.trim() || "this tournament"}</strong> is published, players can see it and start signing up right away. This action{" "}
            <strong className="font-semibold text-[#0F172A]">cannot be undone</strong>.
          </>
        }
        metrics={[
          {
            label: "Visibility",
            value:
              formData.visibility === "PUBLIC"
                ? "Public"
                : formData.visibility === "PRIVATE"
                  ? "Private"
                  : "Invite Only",
            highlight: true,
          },
          {
            label: "Format",
            value:
              formData.format === "STROKE_PLAY"
                ? "Stroke Play"
                : formData.format === "MATCH_PLAY"
                  ? "Match Play"
                  : formData.format === "BEST_BALL"
                    ? "Best Ball"
                    : formData.format === "SCRAMBLE"
                      ? "Scramble"
                      : "Stableford",
          },
          {
            label: "Entry Fee",
            value:
              formData.entryFee && Number(formData.entryFee) > 0
                ? `${getCurrencySymbol(formData.currency)}${Number(formData.entryFee).toLocaleString("en-US")}`
                : "Free",
          },
        ]}
        contextNote={{
          left: (
            <>
              Status:{" "}
              <strong className="font-semibold text-[#0F172A]">
                Opens immediately for player registration
              </strong>
            </>
          ),
          right: "CANNOT BE UNDONE",
        }}
        cancelLabel="Cancel"
        actionLabel={loading ? "Publishing..." : "Yes, Publish"}
        showArrow
        onAction={() => {
          setShowPublishConfirm(false);
          handleSubmit();
        }}
        isActionLoading={loading}
        actionVariant="default"
      />
    </div>
  );
}
