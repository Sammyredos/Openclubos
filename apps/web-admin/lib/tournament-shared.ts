import { Globe, Eye, Shield, type LucideIcon } from "lucide-react";
import { formatWithCommas } from "./utils";
import type { TournamentSponsor, TvSponsorSettings } from "./api/tournaments";

export type TournamentStatus =
  | "DRAFT"
  | "REGISTRATION_OPEN"
  | "ONGOING"
  | "COMPLETED"
  | "CANCELLED";

export type TournamentVisibility = "PUBLIC" | "PRIVATE" | "INVITE_ONLY";

export type TournamentRow = {
  id: string;
  name: string;
  clubName: string;
  clubId: string;
  courseId: string;
  types: string[];
  dates: string;
  players: string;
  status: string;
  badge: string;
  entryFee: number | null;
  currency?: string | null;
  requiresPayment: boolean;
  isRefundable?: boolean;
  startDate: string;
  endDate: string | null;
  maxPlayers: number | null;
  maxPlayersPerGroup: number | null;
  statusKey: TournamentStatus;
  visibility: string;
  visibilityKey: TournamentVisibility;
  enableWaitlist?: boolean;
  createdAt: string;
  registrations: number;
  scoringType: "NET" | "GROSS" | "BOTH";
  enableCut?: boolean;
  cutAfterRound?: number;
  cutLine?: number | null;
  divisionCutLines?: Record<string, number> | null;
  divisions?: string[];
  genderRestriction?: string;
  lockedGroupingsDays: number[];
  type?: string;
  minHandicap?: number;
  maxHandicap?: number;
  startType?: string;
  teeStartTime?: string | null;
  teeIntervalMinutes?: number;
  autoGrouping?: boolean;
  sponsors?: TournamentSponsor[] | null;
  tvSponsorSettings?: TvSponsorSettings | null;
};

export const STATUS_META: Record<
  TournamentStatus,
  { label: string; color: string; badge: string }
> = {
  DRAFT: { label: "Draft", color: "#94a3b8", badge: "bg-slate-50 text-gray-600" },
  REGISTRATION_OPEN: {
    label: "Upcoming",
    color: "#15803D",
    badge: "bg-emerald-50 text-openclub-800 border border-emerald-100",
  },
  ONGOING: {
    label: "Ongoing",
    color: "#DC2626",
    badge: "bg-[#DC2626] text-white border border-red-600",
  },
  COMPLETED: {
    label: "Completed",
    color: "#8b5cf6",
    badge: "bg-violet-50 text-violet-600 border border-violet-100",
  },
  CANCELLED: {
    label: "Cancelled",
    color: "#f43f5e",
    badge: "bg-rose-50 text-rose-600 border border-rose-100",
  },
};

export const VISIBILITY_META: Record<
  TournamentVisibility,
  { label: string; badge: string; icon: LucideIcon }
> = {
  PUBLIC: { label: "Public", badge: "bg-emerald-50 text-openclub-800", icon: Globe },
  PRIVATE: { label: "Private", badge: "bg-gray-100 text-gray-600", icon: Eye },
  INVITE_ONLY: {
    label: "Invite Only/Closed Tournament",
    badge: "bg-amber-50 text-amber-600",
    icon: Shield,
  },
};

export function formatPlayers(current: number, maxPlayers: number | null): string {
  if (maxPlayers == null) return formatWithCommas(current);
  return `${formatWithCommas(current)} / ${formatWithCommas(maxPlayers)}`;
}

export function formatNaira(value: number | null): string {
  if (value == null || value === 0) return "₦0";
  return `₦${formatWithCommas(Math.round(value))}`;
}

export function fullName(
  firstName: string | null | undefined,
  lastName: string | null | undefined,
): string {
  const first = firstName ? firstName.trim() : "";
  const last = lastName ? lastName.trim() : "";
  const name = `${first} ${last}`.trim();
  return name || "—";
}
