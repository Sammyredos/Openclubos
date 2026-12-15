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
import { getCourses, getCourse, Course, TeeBox } from "@/lib/api/courses";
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

import {
  FormProps,
  STEPS,
  COMMON_CURRENCIES,
  DEFAULT_FORM,
  TournamentFormData,
  TournamentEditLocks,
  RuleModalState,
  getErrorMessage,
  validateStep,
} from "./form/tournamentFormTypes";
import { buildStepRuleModal } from "./form/stepRuleModal";
import { Step1BasicDetails } from "./form/Step1BasicDetails";
import { Step2Schedule } from "./form/Step2Schedule";
import { Step3FormatDivisions } from "./form/Step3FormatDivisions";
import { Step4Eligibility } from "./form/Step4Eligibility";
import { Step5Payments } from "./form/Step5Payments";
import { Step6TeeTimes } from "./form/Step6TeeTimes";
import { Step7Publish } from "./form/Step7Publish";

type FormData = TournamentFormData;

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
  const [courseTeeBoxes, setCourseTeeBoxes] = useState<TeeBox[]>([]);
  const [formData, setFormData] = useState<FormData>({ ...DEFAULT_FORM });
  const [originalStatus, setOriginalStatus] = useState<string | null>(null);
  const [editLocks, setEditLocks] = useState<TournamentEditLocks | null>(null);
  const [isRedirecting, setIsRedirecting] = useState(false);
  const [isGeneratingDesc, setIsGeneratingDesc] = useState(false);
  const [aiUsageCount, setAiUsageCount] = useState(0);
  const [aiUsageResetAt, setAiUsageResetAt] = useState<Date | null>(null);

  useEffect(() => {
    if (!formData.courseId) {
      setCourseTeeBoxes([]);
      return;
    }
    let cancelled = false;
    getCourse(formData.courseId)
      .then((c) => {
        if (!cancelled) {
          setCourseTeeBoxes(Array.isArray(c?.teeBoxes) ? c.teeBoxes : []);
        }
      })
      .catch(() => {
        if (!cancelled) setCourseTeeBoxes([]);
      });
    return () => {
      cancelled = true;
    };
  }, [formData.courseId]);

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
          const loadedDivisions = normalizeTournamentDivisions(t.divisions || []);
          setEditLocks({
            registrationsCount: Number((t as any)._count?.registrations ?? 0),
            groupsCount: Number((t as any)._count?.groups ?? 0),
            publishedDivisions: loadedDivisions,
            originalStrictProOnly: Boolean((t as any).strictProOnly),
            originalEntryFee: Number(t.entryFee ?? 0),
            originalCurrency: String(t.currency || "NGN").toUpperCase(),
            originalRequiresPayment: Boolean(t.requiresPayment),
            originalFormat: String(t.format || "STROKE_PLAY"),
            originalScoringType: String(t.scoringType || "GROSS"),
            originalHoles: Number(t.holes || 18),
            originalGenderRestriction: String(t.genderRestriction || "MIXED"),
            originalHasHandicapRestriction: Boolean(t.hasHandicapRestriction),
            originalMinHandicap: t.minHandicap != null ? Number(t.minHandicap) : null,
            originalMaxHandicap: t.maxHandicap != null ? Number(t.maxHandicap) : null,
            originalAllowRegisteredPlayers: t.allowRegisteredPlayers ?? true,
            originalAllowGuests: t.allowGuests ?? false,
            originalAllowExternalPlayers: t.allowExternalPlayers ?? false,
            originalStartType: String(t.startType || "TEE_TIMES"),
            originalMaxPlayersPerGroup: Number(t.maxPlayersPerGroup || 4),
          });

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
            videoUrl: (t as any).videoUrl || "",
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
            divisionTeeMap:
              (t as any).divisionTeeMap && typeof (t as any).divisionTeeMap === "object"
                ? ((t as any).divisionTeeMap as Record<string, string>)
                : {},
            strictProOnly: Boolean((t as any).strictProOnly),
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
    const modal = buildStepRuleModal(targetStep, f, {
      setFormData,
      setField: set,
      closeModal: () => setRuleModal(null),
    });
    if (modal) {
      setRuleModal(modal);
      return true;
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
        videoUrl: f.videoUrl ? String(f.videoUrl).trim() : null,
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
        ...(f.divisionTeeMap && Object.keys(f.divisionTeeMap).length > 0
          ? { divisionTeeMap: f.divisionTeeMap }
          : {}),
        strictProOnly: Boolean(f.strictProOnly),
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
          <Step1BasicDetails
            formData={formData}
            set={set}
            req={req}
            nameError={nameError}
            setNameError={setNameError}
            countryOptions={countryOptions}
            filteredCourses={filteredCourses}
            handleCourseChange={handleCourseChange}
            isLocationLocked={isLocationLocked}
            tournamentId={tournamentId}
            isSuperAdmin={isSuperAdmin}
            userRole={user?.role}
            organizers={organizers}
            handleClubChange={handleClubChange}
            generateAIDescription={generateAIDescription}
            isGeneratingDesc={isGeneratingDesc}
            isAiLocked={isAiLocked}
            remainingUses={remainingUses}
          />
        );
      case 2:
        return (
          <Step2Schedule
            formData={formData}
            set={set}
            req={req}
            isMultiDay={isMultiDay}
            setIsMultiDay={setIsMultiDay}
            shiftDate={shiftDate}
          />
        );
      case 3:
        return (
          <Step3FormatDivisions
            formData={formData}
            set={set}
            tournamentId={tournamentId}
            showValidation={showValidation}
            courseTeeBoxes={courseTeeBoxes}
            editLocks={editLocks}
            setRuleModal={setRuleModal}
          />
        );
      case 4:
        return (
          <Step4Eligibility
            formData={formData}
            setFormData={setFormData}
            set={set}
            isMultiDay={isMultiDay}
            setRuleModal={setRuleModal}
            setStep={setStep}
            editLocks={editLocks}
          />
        );
      case 5:
        return (
          <Step5Payments
            formData={formData}
            set={set}
            currencyOptions={currencyOptions}
            editLocks={editLocks}
            setRuleModal={setRuleModal}
          />
        );
      case 6:
        return (
          <Step6TeeTimes
            formData={formData}
            set={set}
            formatFriendlyDate={formatFriendlyDate}
            editLocks={editLocks}
            setRuleModal={setRuleModal}
          />
        );
      case 7:
        return (
          <Step7Publish
            formData={formData}
            set={set}
            originalStatus={originalStatus}
          />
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
