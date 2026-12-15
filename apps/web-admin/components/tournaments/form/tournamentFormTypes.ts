import { normalizeTournamentDivisions } from "@/lib/utils";

export type FormProps = {
  redirectPath: string;
  tournamentId?: string;
};

export interface TournamentEditLocks {
  registrationsCount: number;
  groupsCount: number;
  publishedDivisions: string[];
  originalStrictProOnly: boolean;
  originalEntryFee: number;
  originalCurrency: string;
  originalRequiresPayment: boolean;
  originalFormat: string;
  originalScoringType: string;
  originalHoles: number;
  originalGenderRestriction: string;
  originalHasHandicapRestriction: boolean;
  originalMinHandicap: number | null;
  originalMaxHandicap: number | null;
  originalAllowRegisteredPlayers: boolean;
  originalAllowGuests: boolean;
  originalAllowExternalPlayers: boolean;
  originalStartType: string;
  originalMaxPlayersPerGroup: number;
}

export const STEPS = [
  "Basic Details",
  "Schedule",
  "Format & Divisions",
  "Eligibility",
  "Payments",
  "Start Tee Times",
  "Publish",
];

export const COMMON_CURRENCIES = [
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

export function getErrorMessage(e: unknown) {
  if (e instanceof Error) return e.message;
  if (typeof e === "string") return e;
  if (
    e &&
    typeof e === "object" &&
    "message" in e &&
    typeof (e as { message?: unknown }).message === "string"
  ) {
    return (e as { message: string }).message;
  }
  return null;
}

export const DEFAULT_FORM = {
  name: "",
  clubId: "",
  courseId: "",
  bannerUrl: "",
  bannerPreview: "",
  videoUrl: "",
  description: "",
  venue: "NG",
  location: "",
  startDate: "",
  endDate: "",
  registrationOpenAt: "",
  registrationCloseAt: "",
  format: "STROKE_PLAY" as
    | "STROKE_PLAY"
    | "MATCH_PLAY"
    | "STABLEFORD"
    | "SCRAMBLE"
    | "BEST_BALL",
  scoringType: "BOTH" as "GROSS" | "NET" | "BOTH",
  holes: 18,
  divisions: [] as string[],
  divisionTeeMap: {} as Record<string, string>,
  strictProOnly: false,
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

export type TournamentFormData = typeof DEFAULT_FORM;

export type RuleModalState = {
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
};

export function validateStep(
  step: number,
  f: TournamentFormData,
  isMultiDay = false,
  originalStatus: string | null = null,
): string | null {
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
      if (f.endDate <= f.startDate)
        return "End date must be at least one day after the start date.";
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
    if (!f.holes || f.holes < 1)
      return "Number of holes is required and must be at least 1.";
    if (!f.divisions || f.divisions.length === 0)
      return "Please select at least one division.";
  }
  if (step === 4) {
    if (f.maxPlayers && Number(f.maxPlayers) <= 0)
      return "Max total players must be greater than zero.";
    if (!f.maxPlayersPerGroup || Number(f.maxPlayersPerGroup) <= 0)
      return "Players per group is required.";
    if (f.hasHandicapRestriction) {
      if (f.minHandicap === "")
        return "Minimum handicap is required when restriction is enabled.";
      if (f.maxHandicap === "")
        return "Maximum handicap is required when restriction is enabled.";
      if (Number(f.minHandicap) < -10 || Number(f.minHandicap) > 54)
        return "Minimum handicap must be between -10.0 and 54.0 (WHS standard).";
      if (Number(f.maxHandicap) < -10 || Number(f.maxHandicap) > 54)
        return "Maximum handicap cannot exceed the WHS limit of 54.0.";
      if (Number(f.minHandicap) > Number(f.maxHandicap))
        return "Minimum handicap cannot exceed maximum handicap.";
    }
    if (f.enableCut) {
      if (!f.cutAfterRound || Number(f.cutAfterRound) <= 0)
        return "Cut Players after What Day is required and must be greater than 0.";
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
          if (
            maxPlayersNum > 1
              ? totalDivisionAdvancing >= maxPlayersNum
              : totalDivisionAdvancing > maxPlayersNum
          ) {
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
          if (
            maxPlayersNum > 1
              ? cutLineNum >= maxPlayersNum
              : cutLineNum > maxPlayersNum
          ) {
            return `Cut-off position (${cutLineNum}) must be less than Max Total Players (${maxPlayersNum}).`;
          }
        }
      }

      const start = new Date(f.startDate);
      const end = f.endDate ? new Date(f.endDate) : start;
      const days =
        Math.round((end.getTime() - start.getTime()) / (1000 * 60 * 60 * 24)) + 1;

      if (Number(f.cutAfterRound) >= days) {
        return `Tournament ${f.name || ""} is scheduled for ${days} days so players make Cut must be set to at least one day before tournament ends`;
      }
    }
  }
  if (step === 5) {
    if (f.entryFee && Number(f.entryFee) < 0)
      return "Entry fee cannot be negative.";
  }
  if (step === 6) {
    if (f.autoGrouping) {
      if (!f.teeStartTime) return "Tee start time is required.";
      if (
        f.startType === "TEE_TIMES" &&
        (!f.teeIntervalMinutes || Number(f.teeIntervalMinutes) <= 0)
      ) {
        return "Tee interval must be greater than zero.";
      }
    }
  }
  return null;
}
