"use client";

import React, { useState, useEffect, useRef, useSyncExternalStore, useMemo } from "react";
import { useDebounce } from "@/hooks/use-debounce";
import { useRouter } from "next/navigation";
import NextLink from "next/link";
import {
  Trophy,
  Users,
  UserPlus,
  Calendar,
  Wallet,
  Search,
  Plus,
  Download,
  Upload,
  Filter,
  Eye,
  Settings,
  ExternalLink,
  Edit2,
  MoreHorizontal,
  ArrowUpRight,
  Ban,
  CheckCircle2,
  Trash2,
  RotateCcw,
  AlertTriangle,
  Link,
  Globe,
  Lock,
  Shield,
  Check,
  Eraser,
  UserMinus,
  Clock,
  ChevronDown,
  X,
  Activity,
  Award,
  CreditCard,
  FileText,
  FileSpreadsheet,
} from "lucide-react";
import {
  PieChart as RePieChart,
  Pie,
  Cell,
  ResponsiveContainer,
  Tooltip,
} from "recharts";
import { StatCard } from "@/components/dashboard/stat-card";
import { EmptyState } from "@/components/ui/empty-state";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input, SearchableSelect } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { cn, formatThousandsInput, formatWithCommas, formatTitleCase, formatTournamentFee, formatCurrency, formatWithOrdinal, formatDateRange } from "@/lib/utils";
import { Pagination } from "@/components/ui/pagination";
import { Label } from "@/components/ui/label";
import { Modal } from "@/components/ui/modal";
import { ActionModal } from "@/components/ui/action-modal";
import { cancelTournament, deleteTournament, getTournaments, permanentlyDeleteTournament, restoreTournament, updateTournament } from "@/lib/api/tournaments";

import {
  addRegistrationStrokes,
  clearRegistrationStrokes,
  getRegistrations,
  updateRegistrationStatus,
  type RegistrationListItem,
} from "@/lib/api/registrations";
import { exportToCsv, exportToPdf } from "@/lib/export";
import { toast } from "sonner";
import { DatePicker } from "@/components/ui/date-picker";
import { FloatingMenu } from "@/components/ui/floating-menu";
import dynamic from "next/dynamic";

const WaitlistModal = dynamic(
  () => import("@/components/tournaments/WaitlistModal").then(mod => mod.WaitlistModal),
  { ssr: false }
);

type TournamentStatus = "DRAFT" | "REGISTRATION_OPEN" | "ONGOING" | "COMPLETED" | "CANCELLED";

type ApiTournament = {
  id: string;
  name: string;
  startDate: string;
  endDate: string | null;
  status: TournamentStatus;
  entryFee: number | null;
  currency?: string | null;
  requiresPayment: boolean;
  maxPlayers: number | null;
  registrationDeadline?: string | null;
  playerTypes: string[];
  club: { id: string; name: string; logo?: string | null } | null;
  course?: { id: string; name: string; coverImage?: string | null } | null;
  visibility: "PUBLIC" | "PRIVATE" | "INVITE_ONLY";
  enableWaitlist?: boolean;
  createdAt: string;
  deletedAt?: string | null;
  lockedGroupingsDays?: number[];
  _count?: { registrations: number };
};

type TournamentRow = {
  id: string;
  name: string;
  clubName: string;
  clubLogo: string | null;
  courseName: string | null;
  courseCoverImage: string | null;
  types: string[];
  dates: string;
  players: string;
  status: string;
  badge: string;
  entryFee: number | null;
  currency?: string | null;
  requiresPayment: boolean;
  startDate: string;
  endDate: string | null;
  maxPlayers: number | null;
  statusKey: TournamentStatus;
  visibility: string;
  visibilityKey: "PUBLIC" | "PRIVATE" | "INVITE_ONLY";
  enableWaitlist?: boolean;
  createdAt: string;
  deletedAt?: string | null;
  lockedGroupingsDays?: number[];
  registrations: number;
};

function getErrorMessage(e: unknown) {
  if (e instanceof Error) return e.message;
  if (typeof e === "string") return e;
  if (e && typeof e === "object" && "message" in e && typeof (e as { message?: unknown }).message === "string") {
    return (e as { message: string }).message;
  }
  return null;
}

const STATUS_META: Record<TournamentStatus, { label: string; color: string; badge: string }> = {
  DRAFT: { label: "Draft", color: "#94a3b8", badge: "bg-slate-50 text-gray-600" },
  REGISTRATION_OPEN: { label: "Upcoming", color: "#15803D", badge: "bg-emerald-50 text-openclub-800" },
  ONGOING: { label: "Ongoing", color: "#DC2626", badge: "bg-[#DC2626] text-white" },
  COMPLETED: { label: "Completed", color: "#8b5cf6", badge: "bg-violet-50 text-violet-600" },
  CANCELLED: { label: "Cancelled", color: "#f43f5e", badge: "bg-rose-50 text-rose-600" },
};
const VISIBILITY_META: Record<"PUBLIC" | "PRIVATE" | "INVITE_ONLY", { label: string; badge: string; icon: any }> = {
  PUBLIC: { label: "Public", badge: "bg-emerald-50 text-openclub-800", icon: Globe },
  PRIVATE: { label: "Private", badge: "bg-gray-100 text-gray-600", icon: Eye },
  INVITE_ONLY: { label: "Invite Only/Closed Tournament", badge: "bg-amber-50 text-amber-600", icon: Shield },
};


function formatPlayers(current: number, maxPlayers: number | null) {
  if (maxPlayers == null) return formatWithCommas(current);
  return `${formatWithCommas(current)} / ${formatWithCommas(maxPlayers)}`;
}

function formatNaira(value: number | null) {
  if (value == null || value === 0) return "₦0";
  return `₦${formatWithCommas(Math.round(value))}`;
}

function isWithinMonth(dateISO: string, year: number, monthIndex: number) {
  const d = new Date(dateISO);
  return d.getFullYear() === year && d.getMonth() === monthIndex;
}

function toDateInputValue(iso: string) {
  if (!iso) return "";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  return d.toISOString().slice(0, 10);
}

function pad2(n: number) {
  return n < 10 ? `0${n}` : String(n);
}

const CLIENT_REGISTRATIONS_MAX = 250;

function fullName(firstName: string | null, lastName: string | null) {
  const name = `${firstName || ""} ${lastName || ""}`.trim();
  return name || "—";
}

function getDaysUntil(dateISO: string) {
  const now = new Date();
  now.setHours(0, 0, 0, 0);
  const target = new Date(dateISO);
  target.setHours(0, 0, 0, 0);
  const diffTime = target.getTime() - now.getTime();
  return Math.floor(diffTime / (1000 * 60 * 60 * 24));
}

function toLocalYMD(d: Date) {
  return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;
}

export default function TournamentsPage() {
  const router = useRouter();
  const tomorrowYMD = (() => {
    const d = new Date();
    d.setDate(d.getDate() + 1);
    return toLocalYMD(d);
  })();

  const isMounted = useSyncExternalStore(
    () => () => { },
    () => true,
    () => false,
  );
  const [searchQuery, setSearchQuery] = useState("");
  const debouncedSearchQuery = useDebounce(searchQuery, 300);
  const [clubFilter, setClubFilter] = useState("All Organizers");
  const [statusFilter, setStatusFilter] = useState("All Status");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [tournaments, setTournaments] = useState<ApiTournament[]>([]);
  const [activeDropdown, setActiveDropdown] = useState<string | null>(null);
  const [dropdownAnchorEl, setDropdownAnchorEl] = useState<HTMLButtonElement | null>(null);
  const [dropdownTournament, setDropdownTournament] = useState<TournamentRow | null>(null);

  const [activeManageDropdown, setActiveManageDropdown] = useState<string | null>(null);
  const [manageDropdownAnchorEl, setManageDropdownAnchorEl] = useState<HTMLButtonElement | null>(null);
  const [manageDropdownTournament, setManageDropdownTournament] = useState<TournamentRow | null>(null);

  const closeManageDropdown = () => {
    setActiveManageDropdown(null);
    setManageDropdownAnchorEl(null);
    setManageDropdownTournament(null);
  };
  const [exportAnchorEl, setExportAnchorEl] = useState<HTMLElement | null>(null);

  const [activeMasterFilterDropdown, setActiveMasterFilterDropdown] = useState(false);
  const [masterFilterDropdownAnchorEl, setMasterFilterDropdownAnchorEl] = useState<HTMLElement | null>(null);
  const closeMasterFilterDropdown = () => {
    setActiveMasterFilterDropdown(false);
    setMasterFilterDropdownAnchorEl(null);
  };

  const [mutating, setMutating] = useState(false);

  const [isWaitlistModalOpen, setIsWaitlistModalOpen] = useState(false);
  const [isCancelModalOpen, setIsCancelModalOpen] = useState(false);
  const [isDeleteModalOpen, setIsDeleteModalOpen] = useState(false);
  const [isRestoreModalOpen, setIsRestoreModalOpen] = useState(false);
  const [isPermanentDeleteModalOpen, setIsPermanentDeleteModalOpen] = useState(false);
  const [permanentDeleteConfirmText, setPermanentDeleteConfirmText] = useState("");
  const [deletedTournaments, setDeletedTournaments] = useState<ApiTournament[]>([]);
  const [selectedTournament, setSelectedTournament] = useState<TournamentRow | null>(null);

  const [registrationsLoading, setRegistrationsLoading] = useState(false);
  const [registrations, setRegistrations] = useState<RegistrationListItem[]>([]);
  const [registrationsMode, setRegistrationsMode] = useState<"client" | "server">("server");
  const [registrationsInitialized, setRegistrationsInitialized] = useState(false);
  const [registrationsAll, setRegistrationsAll] = useState<RegistrationListItem[]>([]);
  const [registrationsTotal, setRegistrationsTotal] = useState(0);
  const [registrationsTournamentTotal, setRegistrationsTournamentTotal] = useState(0);
  const [registrationsPage, setRegistrationsPage] = useState(1);
  const registrationsPerPage = 5;
  const [registrationsSearch, setRegistrationsSearch] = useState("");
  const debouncedRegistrationsSearch = useDebounce(registrationsSearch, 300);
  const [registrationsDebouncedSearch, setRegistrationsDebouncedSearch] = useState("");
  const [registrationsStatusFilter, setRegistrationsStatusFilter] = useState<
    "All Status" | "PENDING" | "APPROVED" | "REJECTED" | "WAITLISTED" | "DISQUALIFIED"
  >("All Status");
  const [registrationsPaymentFilter, setRegistrationsPaymentFilter] = useState<"All Payments" | "PAID" | "UNPAID" | "REFUNDED">("All Payments");
  const [registrationsDisqualifiedFilter, setRegistrationsDisqualifiedFilter] = useState<
    "All Players" | "Enabled Players" | "Disqualified Players"
  >("All Players");
  const [monthFilter, setMonthFilter] = useState("All Months");
  const [yearFilter, setYearFilter] = useState("All Years");
  const [registrationActionId, setRegistrationActionId] = useState<string | null>(null);
  const [strokesMenuRegistration, setStrokesMenuRegistration] = useState<RegistrationListItem | null>(null);
  const [strokesMenuAnchorEl, setStrokesMenuAnchorEl] = useState<HTMLButtonElement | null>(null);

  const [isRegisterPlayerModalOpen, setIsRegisterPlayerModalOpen] = useState(false);
  const [inviteEmails, setInviteEmails] = useState<string[]>([]);
  const [emailInput, setEmailInput] = useState("");
  const [registerPlayerSearch, setRegisterPlayerSearch] = useState("");
  const debouncedRegisterPlayerSearch = useDebounce(registerPlayerSearch, 300);
  const [isRegistering, setIsRegistering] = useState(false);
  const [isDisqualifyModalOpen, setIsDisqualifyModalOpen] = useState(false);
  const [isRemovePlayerModalOpen, setIsRemovePlayerModalOpen] = useState(false);
  const [isEnablePlayerModalOpen, setIsEnablePlayerModalOpen] = useState(false);
  const [actionRegistration, setActionRegistration] = useState<RegistrationListItem | null>(null);

  const [isOneDayEvent, setIsOneDayEvent] = useState(false);
  const [editName, setEditName] = useState("");
  const [editStatus, setEditStatus] = useState<Exclude<TournamentStatus, "DRAFT">>("REGISTRATION_OPEN");
  const [editStartDate, setEditStartDate] = useState("");
  const [editEndDate, setEditEndDate] = useState("");
  const [editEntryFee, setEditEntryFee] = useState("");
  const [editMaxPlayers, setEditMaxPlayers] = useState("");
  const [deleteConfirmText, setDeleteConfirmText] = useState("");

  const closeTimeoutRef = useRef<number | null>(null);
  const closeDropdown = () => {
    setActiveDropdown(null);
    if (closeTimeoutRef.current != null) window.clearTimeout(closeTimeoutRef.current);
    closeTimeoutRef.current = window.setTimeout(() => {
      setDropdownAnchorEl(null);
      setDropdownTournament(null);
      closeTimeoutRef.current = null;
    }, 160);
  };


  // Pagination State
  const [currentPage, setCurrentPage] = useState(1);
  const itemsPerPage = 10;

  async function reloadTournaments() {
    setLoading(true);
    setError(null);
    try {
      const [data, deletedData] = await Promise.all([
        getTournaments(),
        getTournaments({ includeDeleted: "only" }).catch(() => []),
      ]);
      setTournaments(Array.isArray(data) ? data : []);
      setDeletedTournaments(
        Array.isArray(deletedData)
          ? deletedData.filter((t: ApiTournament) => Boolean(t.deletedAt))
          : [],
      );
    } catch (e: unknown) {
      setError(getErrorMessage(e) || "Failed to fetch tournaments");
      setTournaments([]);
      setDeletedTournaments([]);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    let cancelled = false;
    async function load() {
      try {
        setLoading(true);
        setError(null);
        const [data, deletedData] = await Promise.all([
          getTournaments(),
          getTournaments({ includeDeleted: "only" }).catch(() => []),
        ]);
        if (cancelled) return;
        setTournaments(Array.isArray(data) ? data : []);
        setDeletedTournaments(
          Array.isArray(deletedData)
            ? deletedData.filter((t: ApiTournament) => Boolean(t.deletedAt))
            : [],
        );
      } catch (e: unknown) {
        if (cancelled) return;
        setError(getErrorMessage(e) || "Failed to fetch tournaments");
        setTournaments([]);
        setDeletedTournaments([]);
      } finally {
        if (cancelled) return;
        setLoading(false);
      }
    }
    load();
    return () => {
      cancelled = true;
    };
  }, []);

  const mapTournamentToRow = (t: ApiTournament): TournamentRow => {
    const clubName = t.club?.name || "—";
    const clubLogo = t.club?.logo || null;
    const registrations = t._count?.registrations ?? 0;
    const types = Array.isArray(t.playerTypes) ? t.playerTypes : [];
    return {
      id: t.id,
      name: formatTitleCase(t.name),
      clubName,
      clubLogo,
      courseName: t.course?.name || null,
      courseCoverImage: t.course?.coverImage || null,
      types,
      dates: formatDateRange(t.startDate, t.endDate),
      players: formatPlayers(registrations, t.maxPlayers),
      status: STATUS_META[t.status]?.label ?? t.status,
      badge: STATUS_META[t.status]?.badge ?? "bg-gray-100 text-gray-500",
      entryFee: t.entryFee,
      currency: t.currency || "NGN",
      requiresPayment: t.requiresPayment,
      startDate: t.startDate,
      endDate: t.endDate,
      maxPlayers: t.maxPlayers,
      statusKey: t.status,
      visibility: VISIBILITY_META[t.visibility]?.label ?? t.visibility,
      visibilityKey: t.visibility,
      enableWaitlist: t.enableWaitlist,
      lockedGroupingsDays: t.lockedGroupingsDays || [],
      createdAt: t.createdAt,
      deletedAt: t.deletedAt ?? null,
      registrations,
    };
  };

  const rows = tournaments
    .map(mapTournamentToRow)
    .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());

  const deletedRows = deletedTournaments
    .map(mapTournamentToRow)
    .sort((a, b) => new Date(b.deletedAt || b.createdAt).getTime() - new Date(a.deletedAt || a.createdAt).getTime());

  const sourceRows = statusFilter === "Deleted" ? deletedRows : rows;

  const filteredTournaments = sourceRows.filter((t) => {
    const q = searchQuery.trim().toLowerCase();
    const tokens = q.split(/[\s-]+/).filter(Boolean);

    const searchableFields = [
      t.name,
      t.clubName,
    ];

    const matchesSearch = tokens.length === 0 || tokens.every(token =>
      searchableFields.some(field => field?.toLowerCase().includes(token))
    );

    const matchesClub = clubFilter === "All Organizers" || t.clubName === clubFilter;
    const matchesStatus = statusFilter === "All Status" || statusFilter === "Deleted" || t.status === statusFilter;

    let matchesMonth = true;
    if (monthFilter !== "All Months") {
      const d = new Date(t.startDate);
      const monthName = d.toLocaleString("default", { month: "long" });
      matchesMonth = monthName === monthFilter;
    }

    let matchesYear = true;
    if (yearFilter !== "All Years") {
      const d = new Date(t.startDate);
      matchesYear = d.getFullYear().toString() === yearFilter;
    }

    return matchesSearch && matchesClub && matchesStatus && matchesMonth && matchesYear;
  });

  const uniqueClubs = Array.from(new Set(rows.map((t) => t.clubName))).filter((c) => c !== "—");
  const uniqueStatuses = useMemo(() => {
    return Array.from(new Set(Object.values(STATUS_META).map((m) => m.label)));
  }, []);

  const uniqueMonths = useMemo(() => {
    const months = new Set<string>();
    rows.forEach(t => {
      const d = new Date(t.startDate);
      months.add(d.toLocaleString("default", { month: "long" }));
    });
    return Array.from(months).sort((a, b) => {
      const monthsOrder = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
      return monthsOrder.indexOf(a) - monthsOrder.indexOf(b);
    });
  }, [rows]);

  const uniqueYears = useMemo(() => {
    const years = new Set<string>();
    rows.forEach(t => {
      const d = new Date(t.startDate);
      years.add(d.getFullYear().toString());
    });
    return Array.from(years).sort((a, b) => b.localeCompare(a));
  }, [rows]);

  // Paginated data
  const totalPages = Math.ceil(filteredTournaments.length / itemsPerPage);
  const paginatedTournaments = filteredTournaments.slice(
    (currentPage - 1) * itemsPerPage,
    currentPage * itemsPerPage
  );

  const totalTournaments = rows.length;
  const activeTournaments = rows.filter(
    (t) => t.statusKey === "ONGOING" || t.statusKey === "REGISTRATION_OPEN",
  );
  const activeClubs = new Set(activeTournaments.map((t) => t.clubName).filter((c) => c !== "—")).size;

  const now = new Date();
  const currentYear = now.getFullYear();
  const currentMonth = now.getMonth();
  const completedThisMonth = rows.filter((t) => {
    if (t.statusKey !== "COMPLETED") return false;
    const monthBasis = t.endDate ?? t.startDate;
    return isWithinMonth(monthBasis, currentYear, currentMonth);
  });

  const participantTournaments = rows.filter(
    (t) => t.statusKey !== "CANCELLED",
  );
  const totalParticipants = participantTournaments.reduce((sum, t) => sum + t.registrations, 0);

  const billedTournamentsThisMonth = rows.filter((t) => {
    if (t.statusKey === "CANCELLED") return false;
    return isWithinMonth(t.startDate, currentYear, currentMonth);
  });
  const totalEntryFeesThisMonth = billedTournamentsThisMonth.reduce((sum, t) => {
    const fee = typeof t.entryFee === "number" ? t.entryFee : 0;
    return sum + fee * t.registrations;
  }, 0);

  const statusCounts: Record<TournamentStatus, number> = {
    DRAFT: 0,
    REGISTRATION_OPEN: 0,
    ONGOING: 0,
    COMPLETED: 0,
    CANCELLED: 0,
  };
  for (const t of rows) {
    const key = t.statusKey as TournamentStatus;
    if (key in statusCounts) statusCounts[key] += 1;
  }
  const statusData = (Object.keys(statusCounts) as Array<TournamentStatus>)
    .filter((k) => statusCounts[k] > 0)
    .map((k) => {
      const value = statusCounts[k];
      const pct = totalTournaments === 0 ? 0 : (value / totalTournaments) * 100;
      return {
        name: STATUS_META[k].label,
        value,
        color: STATUS_META[k].color,
        percentage: `${pct.toFixed(1).replace(/\.0$/, "")}%`,
      };
    });

  const upcomingPalette = [
    { color: "text-blue-600", bg: "bg-blue-50" },
    { color: "text-openclub-800", bg: "bg-emerald-50" },
    { color: "text-red-600", bg: "bg-red-50" },
    { color: "text-violet-600", bg: "bg-violet-50" },
  ];

  const upcomingList = rows
    .filter((t) => {
      // Show tournaments that are in Upcoming status AND starting in the future
      const isPending = t.statusKey === "REGISTRATION_OPEN";
      const days = getDaysUntil(t.startDate);
      return isPending && days >= 0;
    })
    .sort((a, b) => new Date(b.startDate).getTime() - new Date(a.startDate).getTime())
    .slice(0, 4) // Strictly 4 records
    .map((t, i) => {
      const daysUntil = getDaysUntil(t.startDate);
      const daysLabel = daysUntil === 0 ? "Today" : daysUntil === 1 ? "Tomorrow" : `In ${daysUntil} days`;
      const palette = upcomingPalette[i % upcomingPalette.length];
      return {
        ...t,
        days: daysLabel,
        icon: Trophy,
        color: palette.color,
        bg: palette.bg,
      };
    });

  const openView = (tournament: TournamentRow) => {
    closeDropdown();
    router.push(`/super-admin/tournaments/${tournament.id}`);
  };

  useEffect(() => {
    const handle = window.setTimeout(() => setRegistrationsDebouncedSearch(registrationsSearch.trim()), 250);
    return () => window.clearTimeout(handle);
  }, [debouncedRegistrationsSearch]);

  useEffect(() => {
    if ((!isRegisterPlayerModalOpen) || !selectedTournament?.id) return;
    let cancelled = false;
    getRegistrations({
      tournamentId: selectedTournament.id,
      skip: 0,
      take: 1,
    })
      .then(async ({ total }) => {
        if (cancelled) return;
        const tournamentTotal = typeof total === "number" ? total : 0;
        setRegistrationsTournamentTotal(tournamentTotal);

        if (tournamentTotal > 0 && tournamentTotal <= CLIENT_REGISTRATIONS_MAX) {
          setRegistrationsMode("client");
          const { items: allItems } = await getRegistrations({
            tournamentId: selectedTournament.id,
            skip: 0,
            take: tournamentTotal,
          });
          if (cancelled) return;
          setRegistrationsAll(Array.isArray(allItems) ? allItems : []);
          setRegistrationsTotal(tournamentTotal);
          setRegistrations([]);
        } else {
          setRegistrationsMode("server");
          setRegistrations([]);
          setRegistrationsTotal(0);
          setRegistrationsAll([]);
        }
      })
      .catch((e: unknown) => {
        if (cancelled) return;
        setRegistrations([]);
        setRegistrationsAll([]);
        setRegistrationsTotal(0);
        setRegistrationsTournamentTotal(0);
        toast.error(getErrorMessage(e) || "Failed to fetch registrations");
      })
      .finally(() => {
        if (cancelled) return;
        setRegistrationsLoading(false);
        setRegistrationsInitialized(true);
      });
    return () => {
      cancelled = true;
    };
  }, [selectedTournament?.id, registrationsPerPage]);

  useEffect(() => {

    if (registrationsMode !== "server") return;
    if (!selectedTournament?.id) return;
    let cancelled = false;
    const skip = (registrationsPage - 1) * registrationsPerPage;
    getRegistrations({
      tournamentId: selectedTournament.id,
      q: registrationsDebouncedSearch || undefined,
      status: registrationsStatusFilter === "All Status" ? undefined : registrationsStatusFilter,
      disqualified:
        registrationsStatusFilter === "All Status"
          ? registrationsDisqualifiedFilter === "Disqualified Players"
            ? true
            : registrationsDisqualifiedFilter === "Enabled Players"
              ? false
              : undefined
          : undefined,
      paymentStatus: registrationsPaymentFilter === "All Payments" ? undefined : registrationsPaymentFilter,
      skip,
      take: registrationsPerPage,
    })
      .then(({ items, total }) => {
        if (cancelled) return;
        setRegistrations(Array.isArray(items) ? items : []);
        setRegistrationsTotal(typeof total === "number" ? total : 0);
      })
      .catch((e: unknown) => {
        if (cancelled) return;
        setRegistrations([]);
        setRegistrationsTotal(0);
        toast.error(getErrorMessage(e) || "Failed to fetch registrations");
      })
      .finally(() => {
        if (cancelled) return;
        setRegistrationsLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [

    selectedTournament?.id,
    registrationsInitialized,
    registrationsMode,
    registrationsPage,
    registrationsPerPage,
    registrationsDebouncedSearch,
    registrationsStatusFilter,
    registrationsDisqualifiedFilter,
    registrationsPaymentFilter,
  ]);

  const registrationsQuery = registrationsSearch.trim().toLowerCase();
  const filteredRegistrationsAll =
    registrationsMode === "client"
      ? registrationsAll.filter((r) => {
        const fullName = `${r.user?.firstName ?? ""} ${r.user?.lastName ?? ""}`.trim().toLowerCase();
        const email = (r.user?.email ?? "").toLowerCase();
        const matchesSearch =
          registrationsQuery.length === 0 || fullName.includes(registrationsQuery) || email.includes(registrationsQuery);
        const matchesStatus = registrationsStatusFilter === "All Status" || r.status === registrationsStatusFilter;
        const matchesPayment =
          registrationsPaymentFilter === "All Payments" || r.paymentStatus === registrationsPaymentFilter;
        const matchesDisqualified =
          registrationsDisqualifiedFilter === "All Players" ||
          (registrationsDisqualifiedFilter === "Disqualified Players"
            ? r.status === "DISQUALIFIED"
            : r.status !== "DISQUALIFIED");
        return matchesSearch && matchesStatus && matchesPayment && matchesDisqualified;
      })
      : [];

  const registrationsFilteredTotal = registrationsMode === "client" ? filteredRegistrationsAll.length : registrationsTotal;
  const registrationsPageItems =
    registrationsMode === "client"
      ? filteredRegistrationsAll.slice(
        (registrationsPage - 1) * registrationsPerPage,
        registrationsPage * registrationsPerPage,
      )
      : registrations;

  useEffect(() => {
    if (!isRegisterPlayerModalOpen) {
      setInviteEmails([]);
      setEmailInput("");
      setRegisterPlayerSearch("");
    }
  }, [isRegisterPlayerModalOpen]);

  const handleEmailKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Enter" || e.key === "," || e.key === " ") {
      e.preventDefault();
      addEmails(emailInput);
    }
  };

  const handleEmailPaste = (e: React.ClipboardEvent<HTMLInputElement>) => {
    e.preventDefault();
    const pasted = e.clipboardData.getData("text");
    addEmails(pasted);
  };

  const addEmails = (raw: string) => {
    const emails = raw.split(/[\s,]+/).map(e => e.trim()).filter(e => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e));
    const newEmails = emails.filter(e => !inviteEmails.includes(e));
    if (newEmails.length > 0) {
      setInviteEmails(prev => [...prev, ...newEmails]);
    }
    setEmailInput("");
  };

  const removeEmail = (emailToRemove: string) => {
    setInviteEmails(prev => prev.filter(e => e !== emailToRemove));
  };

  const handleInvitePlayer = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!selectedTournament?.id) return;

    let finalEmails = [...inviteEmails];
    if (emailInput.trim()) {
      const pendingEmails = emailInput.split(/[\s,]+/).map(e => e.trim()).filter(e => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e));
      const newPending = pendingEmails.filter(e => !finalEmails.includes(e));
      if (newPending.length > 0) {
        finalEmails = [...finalEmails, ...newPending];
      }
      setEmailInput("");
    }

    if (finalEmails.length === 0) {
      toast.error("Please add at least one valid player email address.");
      return;
    }

    setIsRegistering(true);
    try {
      const { invitePlayerToTournament } = await import("@/lib/api/registrations");
      const results = await Promise.allSettled(
        finalEmails.map(email => invitePlayerToTournament({
          tournamentId: selectedTournament.id!,
          email,
        }))
      );

      const successes = results.filter(r => r.status === "fulfilled").length;
      const failures = results.length - successes;

      if (failures === 0) {
        toast.success(`Successfully sent ${successes} invitation(s)`);
        setIsRegisterPlayerModalOpen(false);
      } else if (successes === 0) {
        toast.error(`Failed to send ${failures} invitation(s).`);
        setInviteEmails(finalEmails);
        setIsRegistering(false);
        return; // Don't refresh if all failed
      } else {
        toast.error(`Sent ${successes} invite(s). Failed to send ${failures}.`);
        setInviteEmails(finalEmails);
      }

      // Update local state for realtime feel (approximate)
      setRegistrationsTournamentTotal(prev => prev + successes);
      setSelectedTournament(prev => prev ? { ...prev, registrations: prev.registrations + successes } : null);

      // Refresh everything
      reloadTournaments();

      if (registrationsMode === "server") {
        setRegistrationsPage(1);
        setRegistrationsLoading(true);
        const { items, total } = await getRegistrations({
          tournamentId: selectedTournament.id,
          skip: 0,
          take: registrationsPerPage,
        });
        setRegistrations(Array.isArray(items) ? items : []);
        setRegistrationsTotal(typeof total === "number" ? total : 0);
        setRegistrationsLoading(false);
      } else {
        setRegistrationsInitialized(false);
      }
    } catch (err: unknown) {
      toast.error(getErrorMessage(err) || "Failed to invite players");
    } finally {
      setIsRegistering(false);
    }
  };

  const updateTournamentRegistrationStatus = async (
    registrationId: string,
    nextStatus: RegistrationListItem["status"],
  ) => {
    setRegistrationActionId(registrationId);
    try {
      const updated = await updateRegistrationStatus(registrationId, nextStatus);
      const message =
        nextStatus === "DISQUALIFIED" || updated.status === "DISQUALIFIED"
          ? "Player has been disqualified"
          : nextStatus === "APPROVED" || updated.status === "APPROVED"
            ? "Player has been enabled"
            : "Player updated";
      toast.success(message);
      setRegistrationsAll((prev) =>
        prev.map((r) => (r.id === registrationId ? { ...r, status: updated.status } : r)),
      );
      setRegistrations((prev) =>
        prev.map((r) => (r.id === registrationId ? { ...r, status: updated.status } : r)),
      );
    } catch (e: unknown) {
      toast.error(getErrorMessage(e) || "Failed to update registration");
    } finally {
      setRegistrationActionId(null);
    }
  };

  const addTournamentRegistrationStrokes = async (registration: RegistrationListItem, delta: number) => {
    setRegistrationActionId(registration.id);
    try {
      const updated = await addRegistrationStrokes(registration.id, delta);
      toast.success(`Added +${delta} strokes`);
      const nextExtraStrokes =
        typeof updated.extraStrokes === "number"
          ? updated.extraStrokes
          : (typeof registration.extraStrokes === "number" ? registration.extraStrokes : 0) + delta;
      setRegistrationsAll((prev) =>
        prev.map((r) => (r.id === registration.id ? { ...r, extraStrokes: nextExtraStrokes } : r)),
      );
      setRegistrations((prev) =>
        prev.map((r) => (r.id === registration.id ? { ...r, extraStrokes: nextExtraStrokes } : r)),
      );
    } catch (e: unknown) {
      toast.error(getErrorMessage(e) || "Failed to add strokes");
    } finally {
      setRegistrationActionId(null);
    }
  };

  const clearTournamentRegistrationStrokes = async (registration: RegistrationListItem) => {
    setRegistrationActionId(registration.id);
    try {
      await clearRegistrationStrokes(registration.id);
      toast.success("Strokes cleared");
      setRegistrationsAll((prev) =>
        prev.map((r) => (r.id === registration.id ? { ...r, extraStrokes: 0 } : r)),
      );
      setRegistrations((prev) =>
        prev.map((r) => (r.id === registration.id ? { ...r, extraStrokes: 0 } : r)),
      );
    } catch (e: unknown) {
      toast.error(getErrorMessage(e) || "Failed to clear strokes");
    } finally {
      setRegistrationActionId(null);
    }
  };

  const openEdit = (tournament: TournamentRow) => {
    closeDropdown();
    router.push(`/super-admin/tournaments/${tournament.id}/edit`);
  };

  const openCancel = (tournament: TournamentRow) => {
    closeDropdown();
    setSelectedTournament(tournament);
    setIsCancelModalOpen(true);
  };

  const openDelete = (tournament: TournamentRow) => {
    closeDropdown();
    setSelectedTournament(tournament);
    setDeleteConfirmText("");
    setIsDeleteModalOpen(true);
  };

  const handleMoreAction = (action: string, tournament: TournamentRow) => {
    closeDropdown();
    if (action === "export") {
      exportToCsv([tournament], [
        { header: "Name", key: "name" },
        { header: "Organizer", key: "clubName" },
        { header: "Visibility", key: "visibility" },
        { header: "Dates", key: "dates" },
        { header: "Registered Players", key: "players" },
        { header: "Status", key: "status" },
        { header: "Entry Fee", key: "entryFee" },
      ], `${(tournament?.name || "tournament").toString().replaceAll(" ", "-").toLowerCase()}-export.csv`);
      toast.success("Tournament data exported");
      return;
    }
    if (action === "copy-link") {
      const baseUrl = window.location.origin.replace("admin.", "app."); // Assuming mobile/player app is on app. subdomain
      const link = `${baseUrl}/tournaments/${tournament.id}`;
      navigator.clipboard.writeText(link);
      toast.success("Tournament link copied to clipboard");
      return;
    }
    if (action === "edit") {
      openEdit(tournament);
      return;
    }
    if (action === "register") {
      setSelectedTournament(tournament);
      setIsRegisterPlayerModalOpen(true);
      return;
    }
    if (action === "waitlist") {
      setSelectedTournament(tournament);
      setIsWaitlistModalOpen(true);
      return;
    }
    if (action === "cancel") {
      openCancel(tournament);
      return;
    }
    if (action === "delete") {
      openDelete(tournament);
    }
  };


  const confirmCancel = () => {
    if (!selectedTournament?.id) return;
    setMutating(true);
    const toastId = toast.loading("Cancelling tournament...");
    cancelTournament(selectedTournament.id)
      .then(() => {
        toast.success("Tournament cancelled successfully", { id: toastId });
        setIsCancelModalOpen(false);
        return reloadTournaments();
      })
      .catch((e: unknown) => {
        toast.error(getErrorMessage(e) || "Failed to cancel tournament", { id: toastId });
      })
      .finally(() => setMutating(false));
  };

  const confirmDelete = () => {
    if (deleteConfirmText.trim().toUpperCase() !== "DELETE" || !selectedTournament?.id) return;
    setMutating(true);
    const toastId = toast.loading("Moving tournament to Deleted...");
    deleteTournament(selectedTournament.id)
      .then(() => {
        toast.success("Tournament moved to Deleted. You can restore it anytime from the Deleted tab.", { id: toastId });
        setIsDeleteModalOpen(false);
        return reloadTournaments();
      })
      .catch((e: unknown) => {
        toast.error(getErrorMessage(e) || "Failed to delete tournament", { id: toastId });
      })
      .finally(() => setMutating(false));
  };

  const confirmRestore = () => {
    if (!selectedTournament?.id) return;
    setMutating(true);
    const toastId = toast.loading("Restoring tournament...");
    restoreTournament(selectedTournament.id)
      .then(() => {
        toast.success("Tournament restored successfully", { id: toastId });
        setIsRestoreModalOpen(false);
        return reloadTournaments();
      })
      .catch((e: unknown) => {
        toast.error(getErrorMessage(e) || "Failed to restore tournament", { id: toastId });
      })
      .finally(() => setMutating(false));
  };

  const confirmPermanentDelete = () => {
    if (permanentDeleteConfirmText.trim().toUpperCase() !== "DELETE" || !selectedTournament?.id) return;
    setMutating(true);
    const toastId = toast.loading("Permanently erasing tournament...");
    permanentlyDeleteTournament(selectedTournament.id)
      .then(() => {
        toast.success("Tournament permanently deleted", { id: toastId });
        setIsPermanentDeleteModalOpen(false);
        return reloadTournaments();
      })
      .catch((e: unknown) => {
        toast.error(getErrorMessage(e) || "Failed to permanently delete tournament", { id: toastId });
      })
      .finally(() => setMutating(false));
  };

  const confirmDisqualify = () => {
    if (!actionRegistration) return;
    setIsDisqualifyModalOpen(false);
    updateTournamentRegistrationStatus(actionRegistration.id, "DISQUALIFIED");
  };

  const confirmEnablePlayer = () => {
    if (!actionRegistration) return;
    setIsEnablePlayerModalOpen(false);
    updateTournamentRegistrationStatus(actionRegistration.id, "APPROVED");
  };

  const confirmRemovePlayer = async () => {
    if (!actionRegistration || !selectedTournament) return;
    setIsRemovePlayerModalOpen(false);
    setRegistrationActionId(actionRegistration.id);
    try {
      const { deleteRegistration } = await import("@/lib/api/registrations");
      await deleteRegistration(actionRegistration.id);
      toast.success("Player removed from tournament");

      // Update local state for realtime feel
      setRegistrationsTournamentTotal(prev => Math.max(0, prev - 1));
      setSelectedTournament(prev => prev ? { ...prev, registrations: Math.max(0, prev.registrations - 1) } : null);

      // Refresh registrations list
      if (registrationsMode === "client") {
        setRegistrationsAll(prev => prev.filter(x => x.id !== actionRegistration.id));
        setRegistrations(prev => prev.filter(x => x.id !== actionRegistration.id));
        setRegistrationsTotal(prev => Math.max(0, prev - 1));
      } else {
        // Trigger server refresh by re-fetching the current page
        setRegistrationsLoading(true);
        const { items, total } = await getRegistrations({
          tournamentId: selectedTournament.id,
          skip: (registrationsPage - 1) * registrationsPerPage,
          take: registrationsPerPage,
        });
        setRegistrations(Array.isArray(items) ? items : []);
        setRegistrationsTotal(typeof total === "number" ? total : 0);
        setRegistrationsLoading(false);
      }

      // Sync with main dashboard
      reloadTournaments();
    } catch (e: any) {
      toast.error(e.message || "Failed to remove player");
    } finally {
      setRegistrationActionId(null);
      setActionRegistration(null);
    }
  };

  return (
    <div className="space-y-8 w-full max-w-full px-2 pb-10 font-sans">
      {/* Stat Cards Strip */}
      {loading ? (
        <div className="w-full bg-white rounded-2xl border border-[#E1EFE5] shadow-xs overflow-x-auto animate-pulse">
          <div className="grid grid-cols-2 xl:grid-cols-5 divide-x divide-[#E1EFE5]/70 min-w-[900px]">
            {[1, 2, 3, 4, 5].map((i) => (
              <div key={i} className="p-5 flex flex-col space-y-3">
                <Skeleton className="h-3.5 w-28" />
                <Skeleton className="h-8 w-16" />
                <Skeleton className="h-3 w-20" />
              </div>
            ))}
          </div>
        </div>
      ) : (
        <div className="w-full bg-white rounded-2xl border border-[#E1EFE5] shadow-xs overflow-x-auto font-sans">
          <div className="grid grid-cols-2 xl:grid-cols-5 divide-x divide-[#E1EFE5]/70 min-w-[900px]">
            {/* Stat 1: Total Tournaments */}
            <div className="p-5 flex flex-col">
              <div className="flex items-center gap-2">
                <span className="text-[13px] font-medium text-[#64748B]">Total Tournaments</span>
              </div>
              <div className="text-3xl font-semibold mt-3 text-[#009A60]">
                {formatWithCommas(totalTournaments)}
              </div>
              <div className="text-[12px] font-normal text-[#94A3B8] mt-1">All time</div>
            </div>

            {/* Stat 2: Active Tournaments */}
            <div className="p-5 flex flex-col">
              <div className="flex items-center gap-2">
                <span className="text-[13px] font-medium text-[#64748B]">Active Tournaments</span>
                <span className="px-1.5 py-0.5 bg-[#E8F5ED] text-[#009A60] rounded-md text-[11px] font-semibold whitespace-nowrap">
                  ⚡ Across {formatWithCommas(activeClubs)} organizers
                </span>
              </div>
              <div className="text-3xl font-semibold mt-3 text-[#009A60]">
                {formatWithCommas(activeTournaments.length)}
              </div>
              <div className="text-[12px] font-normal text-[#94A3B8] mt-1">Active</div>
            </div>

            {/* Stat 3: Completed */}
            <div className="p-5 flex flex-col">
              <div className="flex items-center gap-2">
                <span className="text-[13px] font-medium text-[#64748B]">Completed</span>
              </div>
              <div className="text-3xl font-semibold mt-3 text-[#009A60]">
                {completedThisMonth.length}
              </div>
              <div className="text-[12px] font-normal text-[#94A3B8] mt-1">This month</div>
            </div>

            {/* Stat 4: Total Participants */}
            <div className="p-5 flex flex-col">
              <div className="flex items-center gap-2">
                <span className="text-[13px] font-medium text-[#64748B]">Total Participants</span>
              </div>
              <div className="text-3xl font-semibold mt-3 text-[#009A60]">
                {formatWithCommas(totalParticipants)}
              </div>
              <div className="text-[12px] font-normal text-[#94A3B8] mt-1">Across all</div>
            </div>

            {/* Stat 5: Entry Fees */}
            <div className="p-5 flex flex-col">
              <div className="flex items-center gap-2">
                <span className="text-[13px] font-medium text-[#64748B]">Entry Fees</span>
              </div>
              <div className="text-3xl font-semibold mt-3 text-[#009A60]">
                {formatCurrency(totalEntryFeesThisMonth)}
              </div>
              <div className="text-[12px] font-normal text-[#94A3B8] mt-1">This month</div>
            </div>
          </div>
        </div>
      )}

      {/* Main Table Card */}
      <div className="bg-white rounded-3xl border border-[#E1EFE5] shadow-xs overflow-hidden font-sans">
        {/* Top Header Row with Segmented Tabs & Action Buttons */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-5 sm:p-6">
          <div className="inline-flex items-center bg-[#E8F1EC]/60 border border-[#E1EFE5] p-1 rounded-xl gap-1 overflow-x-auto max-w-full">
            {["All Tournaments", "Upcoming", "Ongoing", "Completed", "Cancelled", "Deleted"].map((status) => {
              const isSelected = statusFilter === (status === "All Tournaments" ? "All Status" : status);
              return (
                <button
                  key={status}
                  type="button"
                  onClick={() => {
                    setStatusFilter(status === "All Tournaments" ? "All Status" : status);
                    setCurrentPage(1);
                  }}
                  className={cn(
                    "px-3.5 py-2 rounded-lg text-[14px] transition-all cursor-pointer whitespace-nowrap inline-flex items-center gap-1.5",
                    isSelected
                      ? status === "Deleted"
                        ? "bg-white text-rose-600 font-semibold shadow-xs"
                        : "bg-white text-[#009A60] font-semibold shadow-xs"
                      : "text-[#475569] font-medium hover:text-[#0F172A]"
                  )}
                >
                  <span>{status}</span>
                  {status === "Deleted" && deletedRows.length > 0 && (
                    <span className={cn(
                      "px-1.5 py-0.5 rounded-full text-[11px] font-semibold leading-none",
                      isSelected ? "bg-rose-50 text-rose-600" : "bg-[#E1EFE5] text-[#64748B]"
                    )}>
                      {deletedRows.length}
                    </span>
                  )}
                </button>
              );
            })}
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={(e) => setExportAnchorEl(e.currentTarget)}
              className="h-10 px-4 rounded-xl border border-[#E1EFE5] bg-white hover:bg-[#E8F5ED] text-[#334155] hover:text-[#009A60] hover:border-[#009A60] text-[14px] font-medium flex items-center gap-2 shadow-xs transition-colors cursor-pointer active:scale-95"
            >
              <Upload className="w-4 h-4 stroke-[2.2]" />
              <span>Export</span>
            </button>
            <FloatingMenu
              open={exportAnchorEl != null}
              anchorEl={exportAnchorEl}
              onClose={() => setExportAnchorEl(null)}
              placement="bottom-end"
              className="w-48 bg-white rounded-2xl shadow-xl border border-[#E1EFE5] py-2 z-50"
            >
              <button
                onClick={() => {
                  setExportAnchorEl(null);
                  exportToCsv(
                    filteredTournaments,
                    [
                      { header: "Name", key: "name" },
                      { header: "Organizer", key: "clubName" },
                      { header: "Visibility", key: "visibility" },
                      { header: "Dates", key: "dates" },
                      { header: "Days", key: "days" },
                      { header: "Registered Players", key: "players" },
                      { header: "Status", key: "status" },
                      { header: "Entry Fee", key: "entryFee" },
                    ],
                    "tournaments-export.csv"
                  );
                }}
                className="w-full text-left px-4 py-2 text-xs font-semibold text-[#0F172A] hover:bg-[#E8F5ED] hover:text-[#009A60] transition-colors flex items-center gap-3"
              >
                <FileSpreadsheet className="w-4 h-4 text-[#009A60]" />
                Export CSV
              </button>
              <button
                onClick={() => {
                  setExportAnchorEl(null);
                  exportToPdf(
                    filteredTournaments,
                    [
                      { header: "Name", key: "name" },
                      { header: "Organizer", key: "clubName" },
                      { header: "Dates", key: "dates" },
                      { header: "Players", key: "players" },
                      { header: "Status", key: "status" },
                    ],
                    "tournaments-export.pdf",
                    "Tournaments Export"
                  );
                }}
                className="w-full text-left px-4 py-2 text-xs font-semibold text-[#0F172A] hover:bg-[#E8F5ED] hover:text-[#009A60] transition-colors flex items-center gap-3"
              >
                <FileText className="w-4 h-4 text-rose-600" />
                Export PDF
              </button>
            </FloatingMenu>
            <NextLink
              href="/super-admin/tournaments/create"
              className="h-10 px-5 rounded-xl bg-[#009A60] hover:bg-[#008754] text-white text-[14px] font-medium shadow-lg shadow-[#009A60]/25 transition-colors flex items-center gap-2 cursor-pointer active:scale-95 no-underline"
            >
              <Plus className="w-4 h-4 stroke-[2.5]" />
              <span>New Tournament</span>
            </NextLink>
          </div>
        </div>

        {/* Horizontal Divider Line */}
        <div className="border-b border-[#E1EFE5]" />

        {/* Filter & Search Controls Row */}
        <div className="p-4 sm:p-5 border-b border-[#E1EFE5] bg-[#F8FBF9] flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div className="relative flex-1">
            <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-[#94A3B8] stroke-[2.2]" />
            <Input
              placeholder="Search tournament name, organizer..."
              className="pl-10 h-10 rounded-xl text-[15px] font-normal border-[#E1EFE5] bg-white text-[#0F172A] focus:bg-white placeholder:text-[#94A3B8] focus:border-[#009A60] focus:ring-2 focus:ring-[#009A60]/20 transition-all shadow-xs"
              value={searchQuery}
              onChange={(e) => {
                setSearchQuery(e.target.value);
                setCurrentPage(1);
              }}
            />
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <SearchableSelect
              value={clubFilter}
              onValueChange={(v) => {
                setClubFilter(v);
                setCurrentPage(1);
              }}
              options={["All Organizers", ...uniqueClubs].map((v) => ({ value: v, label: v }))}
              className="min-w-[160px]"
              triggerClassName="h-10 rounded-xl bg-white border-[#E1EFE5] text-[#475569] font-normal text-[15px] shadow-xs hover:border-[#009A60]"
              placeholder="All Organizers"
            />
            <SearchableSelect
              value={monthFilter}
              onValueChange={(v) => {
                setMonthFilter(v);
                setCurrentPage(1);
              }}
              options={["All Months", ...uniqueMonths].map((v) => ({ value: v, label: v }))}
              className="min-w-[150px]"
              triggerClassName="h-10 rounded-xl bg-white border-[#E1EFE5] text-[#475569] font-normal text-[15px] shadow-xs hover:border-[#009A60]"
              placeholder="All Months"
            />
            <SearchableSelect
              value={yearFilter}
              onValueChange={(v) => {
                setYearFilter(v);
                setCurrentPage(1);
              }}
              options={["All Years", ...uniqueYears].map((v) => ({ value: v, label: v }))}
              className="min-w-[140px]"
              triggerClassName="h-10 rounded-xl bg-white border-[#E1EFE5] text-[#475569] font-normal text-[15px] shadow-xs hover:border-[#009A60]"
              placeholder="All Years"
            />
          </div>
        </div>

        {/* Data Table */}
        <div className="overflow-x-auto relative min-h-[400px]">
          <table className="w-full text-left border-collapse text-sm whitespace-nowrap">
            <thead>
              <tr className="text-[12px] font-medium text-[#94A3B8] uppercase tracking-[0.14em] bg-[#FAFCFB] border-b border-[#E1EFE5]/70">
                <th className="pl-6 pr-4 py-4 font-medium">Tournament</th>
                <th className="px-4 py-4 font-medium">Organizer & Visibility</th>
                <th className="px-4 py-4 font-medium">Dates</th>
                <th className="px-4 py-4 font-medium">Players</th>
                <th className="px-4 py-4 font-medium">Status</th>
                <th className="px-4 py-4 font-medium">Entry Fee</th>
                <th className="px-4 py-4 font-medium text-right pr-6">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E1EFE5]/60">
              {error ? (
                <tr>
                  <td colSpan={7} className="px-6 py-12 text-center text-red-500 font-semibold text-xs">
                    {error}
                  </td>
                </tr>
              ) : loading ? (
                Array.from({ length: 5 }).map((_, i) => (
                  <tr key={i} className="hover:bg-[#F9FCFA] border-b border-[#E1EFE5]/50 transition-colors">
                    <td className="pl-6 pr-4 py-4">
                      <div className="flex items-center gap-3.5">
                        <Skeleton className="w-10 h-10 rounded-full shrink-0" />
                        <div className="space-y-1.5">
                          <Skeleton className="h-4 w-32 rounded" />
                          <Skeleton className="h-3 w-24 rounded" />
                        </div>
                      </div>
                    </td>
                    <td className="px-4 py-4">
                      <div className="flex items-center gap-3">
                        <Skeleton className="w-9 h-9 rounded-full shrink-0" />
                        <div className="space-y-1.5">
                          <Skeleton className="h-4 w-28 rounded" />
                          <Skeleton className="h-3 w-16 rounded" />
                        </div>
                      </div>
                    </td>
                    <td className="px-4 py-4">
                      <Skeleton className="h-4 w-24 rounded" />
                    </td>
                    <td className="px-4 py-4">
                      <div className="space-y-1.5">
                        <Skeleton className="h-4 w-16 rounded" />
                        <Skeleton className="h-3 w-12 rounded" />
                      </div>
                    </td>
                    <td className="px-4 py-4">
                      <Skeleton className="h-6 w-20 rounded-full" />
                    </td>
                    <td className="px-4 py-4">
                      <Skeleton className="h-4 w-16 rounded" />
                    </td>
                    <td className="px-4 py-4 text-right pr-6">
                      <div className="flex items-center justify-end gap-2">
                        <Skeleton className="h-9 w-36 rounded-xl" />
                        <Skeleton className="h-9 w-9 rounded-xl" />
                      </div>
                    </td>
                  </tr>
                ))
              ) : paginatedTournaments.length > 0 ? (
                paginatedTournaments.map((t) => (
                  <tr key={t.id} className="hover:bg-[#F9FCFA] border-b border-[#E1EFE5]/50 transition-colors group">
                    {/* Tournament Info */}
                    <td className="pl-6 pr-4 py-4">
                      <div className="flex items-center gap-3.5 min-w-[220px]">
                        {t.courseCoverImage ? (
                          <img src={t.courseCoverImage} alt={t.name} className="w-10 h-10 rounded-full object-contain p-1 bg-white shrink-0 border border-[#E1EFE5] shadow-xs group-hover:scale-105 transition-transform" />
                        ) : t.clubLogo ? (
                          <img src={t.clubLogo} alt={t.name} className="w-10 h-10 rounded-full object-contain p-1 bg-white shrink-0 border border-[#E1EFE5] shadow-xs group-hover:scale-105 transition-transform" />
                        ) : (
                          <div className="w-10 h-10 rounded-full bg-[#E8F5ED] text-[#009A60] flex items-center justify-center shrink-0 border border-[#E1EFE5] font-semibold text-[12px] shadow-xs group-hover:scale-105 transition-transform">
                            {t.courseName?.split(" ").map(n => n[0]).join("").substring(0, 2).toUpperCase() || "OG"}
                          </div>
                        )}
                        <div className="flex flex-col min-w-0">
                          <span className="text-[16px] font-medium text-[#0F172A] leading-snug truncate" title={t.name}>
                            {t.name}
                          </span>
                          <span className="text-[12px] text-[#94A3B8] font-normal mt-0.5 truncate" title={t.courseName || t.clubName}>
                            {t.courseName || t.clubName}
                          </span>
                        </div>
                      </div>
                    </td>

                    {/* Organizer & Visibility */}
                    <td className="px-4 py-4">
                      <div className="flex items-center gap-3">
                        {t.clubLogo ? (
                          <img src={t.clubLogo} alt={t.clubName} className="w-9 h-9 rounded-full object-contain p-1 bg-white shrink-0 border border-[#E1EFE5]" />
                        ) : (
                          <div className="w-9 h-9 rounded-full bg-[#E8F5ED] text-[#009A60] flex items-center justify-center text-[11px] font-semibold border border-[#E1EFE5] shrink-0 uppercase">
                            {t.clubName.split(' ').map((n: string) => n[0]).join('').substring(0, 2).toUpperCase()}
                          </div>
                        )}
                        <div className="flex flex-col min-w-0 gap-1">
                          <span className="text-[14px] font-medium text-[#0F172A] leading-snug truncate" title={t.clubName}>
                            {t.clubName}
                          </span>
                          <div className={cn(
                            "inline-flex items-center w-fit px-2 py-0.5 rounded border gap-1.5 text-[10px] font-semibold uppercase",
                            t.visibilityKey === "PUBLIC"
                              ? "bg-[#E8F5ED] text-[#009A60] border-[#E1EFE5]"
                              : VISIBILITY_META[t.visibilityKey]?.badge || "text-[#64748B] bg-slate-50 border-[#E1EFE5]"
                          )}>
                            {React.createElement(VISIBILITY_META[t.visibilityKey]?.icon || Globe, { className: "w-3 h-3 flex-shrink-0" })}
                            <span>{t.visibility}</span>
                          </div>
                        </div>
                      </div>
                    </td>

                    {/* Dates */}
                    <td className="px-4 py-4">
                      <span className="text-[14px] font-normal text-[#64748B] whitespace-nowrap">
                        {t.dates}
                      </span>
                    </td>

                    {/* Players */}
                    <td className="px-4 py-4">
                      <div className="flex flex-col items-start min-w-0">
                        <span className="text-[15px] font-semibold text-[#0F172A] leading-snug">
                          {t.players}
                        </span>
                        <span className="text-[12px] text-[#94A3B8] font-normal mt-0.5">
                          Registered
                        </span>
                      </div>
                    </td>

                    {/* Status */}
                    <td className="px-4 py-4">
                      <span className={cn(
                        "inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[12px] font-semibold uppercase whitespace-nowrap",
                        t.statusKey === "ONGOING"
                          ? "bg-[#DC2626] text-white"
                          : t.statusKey === "REGISTRATION_OPEN"
                            ? "bg-[#E8F5ED] text-[#009A60]"
                            : t.statusKey === "COMPLETED"
                              ? "bg-slate-100 text-[#64748B]"
                              : t.statusKey === "CANCELLED"
                                ? "bg-rose-50 text-rose-600"
                                : "bg-sky-50 text-sky-700"
                      )}>
                        <span className={cn(
                          "w-1.5 h-1.5 rounded-full",
                          t.statusKey === "ONGOING"
                            ? "bg-white animate-pulse"
                            : t.statusKey === "REGISTRATION_OPEN"
                              ? "bg-[#009A60] animate-pulse"
                              : t.statusKey === "COMPLETED"
                                ? "bg-[#94A3B8]"
                                : t.statusKey === "CANCELLED"
                                  ? "bg-rose-500"
                                  : "bg-sky-500"
                        )} />
                        {t.status}
                      </span>
                    </td>

                    {/* Entry Fee */}
                    <td className="px-4 py-4">
                      <span className="text-[15px] font-semibold text-[#0F172A] whitespace-nowrap">
                        {t.entryFee && t.entryFee > 0 ? formatTournamentFee(t.entryFee, t.currency) : "Free"}
                      </span>
                    </td>

                    {/* Actions */}
                    <td className="px-4 py-4 text-right pr-6">
                      {t.deletedAt ? (
                        <div className="flex items-center justify-end gap-2">
                          <button
                            type="button"
                            onClick={() => {
                              setSelectedTournament(t);
                              setIsRestoreModalOpen(true);
                            }}
                            className="h-9 px-3.5 rounded-xl bg-[#009A60] hover:bg-[#008754] text-white text-[13px] font-medium inline-flex items-center gap-1.5 shadow-sm shadow-[#009A60]/20 transition-colors cursor-pointer"
                          >
                            <RotateCcw className="w-3.5 h-3.5" />
                            <span>Restore</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setSelectedTournament(t);
                              setPermanentDeleteConfirmText("");
                              setIsPermanentDeleteModalOpen(true);
                            }}
                            className="h-9 px-3 rounded-xl border border-rose-200 bg-rose-50 hover:bg-rose-100 text-rose-600 text-[13px] font-medium inline-flex items-center gap-1.5 transition-colors cursor-pointer"
                            title="Delete Forever"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                            <span>Erase</span>
                          </button>
                        </div>
                      ) : (
                      <div className="flex items-center justify-end gap-2">
                        {/* Split Manage Tournament Button */}
                        <div className="inline-flex rounded-xl shadow-md shadow-[#009A60]/20 overflow-hidden bg-[#009A60]">
                          <NextLink
                            href={`/super-admin/tournaments/${t.id}`}
                            className="h-9 px-3.5 inline-flex items-center justify-center gap-1.5 bg-[#009A60] hover:bg-[#008754] text-white text-[14px] font-medium leading-none whitespace-nowrap transition-colors cursor-pointer no-underline"
                            title="Manage"
                          >
                            <ExternalLink className="w-3.5 h-3.5" />
                            <span>Manage</span>
                          </NextLink>
                          <div className="w-px h-4 bg-white/30 self-center" />
                          <button
                            onClick={(e) => {
                              if (activeManageDropdown === t.id) {
                                closeManageDropdown();
                              } else {
                                setActiveManageDropdown(t.id);
                                setManageDropdownAnchorEl(e.currentTarget);
                                setManageDropdownTournament(t);
                              }
                            }}
                            className="h-9 px-2 inline-flex items-center justify-center bg-[#009A60] hover:bg-[#008754] text-white transition-colors cursor-pointer"
                            title="Manage Options"
                          >
                            <ChevronDown className="w-3.5 h-3.5" />
                          </button>
                        </div>

                        {/* More Button (...) */}
                        <button
                          onClick={(e) => {
                            if (activeDropdown === t.id) {
                              closeDropdown();
                            } else {
                              if (closeTimeoutRef.current != null) {
                                window.clearTimeout(closeTimeoutRef.current);
                                closeTimeoutRef.current = null;
                              }
                              setActiveDropdown(t.id);
                              setDropdownAnchorEl(e.currentTarget);
                              setDropdownTournament(t);
                            }
                          }}
                          className="h-9 w-9 rounded-xl border border-[#E1EFE5] bg-white hover:bg-[#E8F5ED] text-[#64748B] hover:text-[#009A60] flex items-center justify-center shadow-xs transition-colors cursor-pointer"
                          title="More Actions"
                        >
                          <MoreHorizontal className="w-4 h-4" />
                        </button>
                      </div>
                      )}
                    </td>
                  </tr>
                ))
              ) : (
                <tr>
                  <td colSpan={7} className="px-6 py-20 text-center">
                    <EmptyState
                      icon={Trophy}
                      title="No tournaments found"
                      description="Try adjusting your filters or search query to find what you're looking for."
                    />
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination Footer */}
        <div className="px-6 py-4 border-t border-[#E1EFE5]/50 bg-[#FAFCFB] flex flex-col sm:flex-row items-center justify-between gap-3 font-sans">
          <p className="text-[12px] text-[#64748B] font-normal">
            Showing <strong className="text-[#0F172A] font-semibold">{paginatedTournaments.length}</strong> of <strong className="text-[#0F172A] font-semibold">{filteredTournaments.length}</strong> tournaments
          </p>
          <Pagination
            currentPage={currentPage}
            totalPages={totalPages}
            onPageChange={setCurrentPage}
          />
        </div>
      </div>


      <FloatingMenu open={activeManageDropdown != null} anchorEl={manageDropdownAnchorEl} onClose={closeManageDropdown} placement="bottom-end" className="w-56 bg-white rounded-2xl shadow-xl border border-[#E1EFE5] py-2 z-50">
        {manageDropdownTournament && [
          { id: "players", label: "Players & Registrations", icon: Users, color: "text-blue-500" },
          { id: "invite", label: "Invite a Player", icon: UserPlus, color: "text-[#009A60]" },
          { id: "register", label: "Register a Player", icon: UserPlus, color: "text-[#009A60]" },
          { id: "waitlist", label: "Waitlisted Players", icon: Clock, color: "text-amber-500" },
          { id: "groupings", label: "Flights & Tee Times", icon: Calendar, color: "text-indigo-500" },
          { id: "penalize", label: "Committee Actions", icon: AlertTriangle, color: "text-rose-500" },
        ].map(tab => (
          <button
            key={tab.id}
            onClick={() => {
              const prefix = window.location.pathname.includes("super-admin") ? "super-admin" : "organizer-admin";
              router.push(`/${prefix}/tournaments/${manageDropdownTournament.id}?tab=${tab.id}`);
              closeManageDropdown();
            }}
            className="w-full text-left px-4 py-2.5 text-xs font-semibold text-[#0F172A] hover:bg-[#E8F5ED] hover:text-[#009A60] flex items-center gap-3 transition-colors cursor-pointer"
          >
            <tab.icon className={cn("w-4 h-4", tab.color)} />
            {tab.label}
          </button>
        ))}
      </FloatingMenu>

      <FloatingMenu open={activeDropdown != null} anchorEl={dropdownAnchorEl} onClose={closeDropdown} placement="top-end" className="w-60 bg-white rounded-2xl shadow-xl border border-[#E1EFE5] py-2 z-50">
        {dropdownTournament ? (
          <>
            <button
              onClick={() => handleMoreAction("edit", dropdownTournament)}
              className={cn(
                "w-full text-left px-4 py-2.5 text-xs font-semibold flex items-center gap-3 transition-colors cursor-pointer",
                dropdownTournament.statusKey === "CANCELLED" || dropdownTournament.statusKey === "COMPLETED"
                  ? "text-[#94A3B8] cursor-not-allowed"
                  : "text-[#0F172A] hover:bg-[#E8F5ED] hover:text-[#009A60]"
              )}
              disabled={dropdownTournament.statusKey === "CANCELLED" || dropdownTournament.statusKey === "COMPLETED"}
            >
              <Edit2 className={cn("w-4 h-4", dropdownTournament.statusKey === "CANCELLED" || dropdownTournament.statusKey === "COMPLETED" ? "text-[#94A3B8]" : "text-blue-500")} />
              Edit Tournament
            </button>
            <button
              onClick={() => handleMoreAction("export", dropdownTournament)}
              className="w-full text-left px-4 py-2.5 text-xs font-semibold text-[#0F172A] hover:bg-[#E8F5ED] hover:text-[#009A60] flex items-center gap-3 transition-colors cursor-pointer"
            >
              <Download className="w-4 h-4 text-[#94A3B8]" />
              Export Tournament Data
            </button>
            <button
              onClick={() => handleMoreAction("copy-link", dropdownTournament)}
              className="w-full text-left px-4 py-2.5 text-xs font-semibold text-[#0F172A] hover:bg-[#E8F5ED] hover:text-[#009A60] flex items-center gap-3 transition-colors cursor-pointer"
            >
              <Link className="w-4 h-4 text-[#009A60]" />
              Copy Tournament Link
            </button>

            <button
              onClick={() => handleMoreAction("cancel", dropdownTournament)}
              className={cn(
                "w-full text-left px-4 py-2.5 text-xs font-semibold transition-colors flex items-center gap-3 cursor-pointer",
                dropdownTournament.statusKey === "COMPLETED" || dropdownTournament.statusKey === "CANCELLED"
                  ? "text-[#94A3B8] cursor-not-allowed"
                  : "text-rose-600 hover:bg-rose-50",
              )}
              disabled={dropdownTournament.statusKey === "COMPLETED" || dropdownTournament.statusKey === "CANCELLED"}
            >
              <Ban
                className={cn(
                  "w-4 h-4",
                  dropdownTournament.statusKey === "COMPLETED" || dropdownTournament.statusKey === "CANCELLED"
                    ? "text-[#94A3B8]"
                    : "text-rose-500",
                )}
              />
              {dropdownTournament.statusKey === "CANCELLED" ? "Cancelled" : "Cancel Tournament"}
            </button>
            <button
              onClick={() => handleMoreAction("delete", dropdownTournament)}
              className="w-full text-left px-4 py-2.5 text-xs font-semibold text-rose-600 hover:bg-rose-50 flex items-center gap-3 transition-colors cursor-pointer"
            >
              <Trash2 className="w-4 h-4 text-rose-500" />
              Delete Tournament
            </button>
          </>
        ) : null}
      </FloatingMenu>

      <FloatingMenu
        open={strokesMenuRegistration != null}
        anchorEl={strokesMenuAnchorEl}
        onClose={() => {
          setStrokesMenuRegistration(null);
          setStrokesMenuAnchorEl(null);
        }}
        placement="bottom-end"
        className="w-44 bg-white rounded-xl shadow-sm border border-[#efefef] py-2"
      >
        {strokesMenuRegistration ? (
          <>
            {[1, 2, 3, 4].map((delta) => (
              <button
                key={delta}
                className="w-full text-left px-4 py-2 text-[13px] hover:text-gray-900 transition-colors text-gray-700 hover:bg-gray-50 flex items-center gap-3"
                onClick={() => {
                  const reg = strokesMenuRegistration;
                  setStrokesMenuRegistration(null);
                  setStrokesMenuAnchorEl(null);
                  addTournamentRegistrationStrokes(reg, delta);
                }}
              >
                <Plus className="w-4 h-4 text-gray-400" /> +{delta} {delta === 1 ? "stroke" : "strokes"}
              </button>
            ))}
          </>
        ) : null}
      </FloatingMenu>

      <WaitlistModal
        isOpen={isWaitlistModalOpen}
        onClose={() => setIsWaitlistModalOpen(false)}
        tournamentId={selectedTournament?.id || ""}
        tournamentName={selectedTournament?.name || ""}
        onUpdate={() => reloadTournaments()}
      />

      <Modal
        isOpen={isRegisterPlayerModalOpen}
        onClose={() => {
          setIsRegisterPlayerModalOpen(false);
          setRegisterPlayerSearch("");
        }}
        title="Invite Player"
        size="md"
      >
        <div className="space-y-6 py-2">
          {/* Header */}
          <div className="flex items-center gap-4 p-4 rounded-xl bg-emerald-50/50 border border-emerald-100/50">
            <div className="w-12 h-12 rounded-xl bg-emerald-100 text-openclub-800 flex items-center justify-center flex-shrink-0 shadow-sm">
              <UserPlus className="w-6 h-6" />
            </div>
            <div>
              <h3 className="text-[16px] font-medium text-gray-900 leading-tight">Invite via Email</h3>
              <p className="text-[13px] text-gray-500 mt-1">
                Invite a player directly to <span className="text-openclub-800 font-medium">{selectedTournament?.name}</span>
              </p>
            </div>
          </div>
          {/* Email Input Form */}
          <form onSubmit={handleInvitePlayer} className="space-y-4 px-1">
            <div className="space-y-2">
              <div className="space-y-0.5">
                <Label className="text-sm font-medium text-gray-700">
                  Email Address(es) <span className="text-red-500">*</span>
                </Label>
                <p className="text-[11px] text-gray-400">Separate multiple emails with commas or space.</p>
              </div>
              <div className="flex flex-wrap items-center gap-2 p-2 border border-gray-200 bg-white rounded-xl min-h-[44px] focus-within:ring-2 focus-within:ring-openclub-700/20">
                {inviteEmails.map((email) => (
                  <span key={email} className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-openclub-50 text-openclub-800 text-[13px] border border-openclub-100">
                    {email}
                    <button type="button" onClick={() => removeEmail(email)} disabled={isRegistering} className="text-openclub-800/60 hover:text-openclub-800 disabled:opacity-50"><X className="w-3 h-3" /></button>
                  </span>
                ))}
                <input
                  type="email"
                  value={emailInput}
                  onChange={(e) => setEmailInput(e.target.value)}
                  onKeyDown={handleEmailKeyDown}
                  onPaste={handleEmailPaste}
                  placeholder={inviteEmails.length === 0 ? "Enter player emails..." : ""}
                  disabled={isRegistering}
                  className="flex-1 bg-transparent border-none outline-none text-openclub-800 placeholder:text-gray-400 text-[13px] min-w-[150px] p-1 disabled:cursor-not-allowed"
                />
              </div>
            </div>

            <Button
              type="submit"
              disabled={isRegistering || (inviteEmails.length === 0 && !emailInput.trim())}
              className="w-full h-12 bg-openclub-700 hover:bg-openclub-800 text-white rounded-xl font-normal"
            >
              {isRegistering ? (
                <div className="flex items-center gap-2">
                  <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                  Inviting...
                </div>
              ) : (
                "Send Invitations"
              )}
            </Button>
          </form>
        </div>
      </Modal>

      <ActionModal
        isOpen={isCancelModalOpen}
        onClose={() => setIsCancelModalOpen(false)}
        title="Cancel Tournament"
        subtitle={selectedTournament?.name ? `Tournaments · ${selectedTournament.name}` : "Tournament Management"}
        iconType="danger"
        heading="Cancel this tournament?"
        description={
          <>
            This will set <strong className="font-semibold text-[#0F172A]">{selectedTournament?.name || "this tournament"}</strong> to Cancelled and stop new registrations.
          </>
        }
        cancelLabel="Close"
        actionLabel="Yes, Cancel"
        actionVariant="destructive"
        isActionLoading={mutating}
        onAction={confirmCancel}
      />

      <ActionModal
        isOpen={isDeleteModalOpen}
        onClose={() => setIsDeleteModalOpen(false)}
        title="Delete Tournament"
        subtitle={selectedTournament?.name ? `Tournaments · ${selectedTournament.name}` : "Tournament Management"}
        iconType="danger"
        heading="Move tournament to Deleted?"
        description="This will hide the tournament from all players, organizers, and public pages while keeping payment and audit records intact. You can restore it anytime from the Deleted tab."
        actionLabel="Move to Deleted"
        actionVariant="destructive"
        actionDisabled={deleteConfirmText.trim().toUpperCase() !== "DELETE" || mutating}
        isActionLoading={mutating}
        onAction={confirmDelete}
      >
        <div className="space-y-2 text-left">
          <Label className="text-[12px] font-semibold text-[#0F172A]">
            Type <span className="text-rose-600 font-bold">&quot;DELETE&quot;</span> to confirm:
          </Label>
          <Input
            value={deleteConfirmText}
            onChange={(e) => setDeleteConfirmText(e.target.value)}
            placeholder="DELETE"
            className="h-10 rounded-xl bg-[#F5F7F6] border-[#E8ECEA] focus:border-rose-500"
          />
        </div>
      </ActionModal>

      <ActionModal
        isOpen={isRestoreModalOpen}
        onClose={() => setIsRestoreModalOpen(false)}
        title="Restore Tournament"
        subtitle={selectedTournament?.name ? `Deleted · ${selectedTournament.name}` : "Tournament Recovery"}
        iconType="success"
        heading="Restore this tournament?"
        description={
          <>
            This will restore <strong className="font-semibold text-[#0F172A]">{selectedTournament?.name || "this tournament"}</strong> along with its registrations, flights, and scores back to active tournaments.
          </>
        }
        cancelLabel="Cancel"
        actionLabel="Restore Tournament"
        actionVariant="default"
        isActionLoading={mutating}
        onAction={confirmRestore}
      />

      <ActionModal
        isOpen={isPermanentDeleteModalOpen}
        onClose={() => setIsPermanentDeleteModalOpen(false)}
        title="Erase Permanently"
        subtitle={selectedTournament?.name ? `Deleted · ${selectedTournament.name}` : "Permanent Removal"}
        iconType="danger"
        heading="Permanently erase this tournament?"
        description="This will permanently erase the tournament and all associated rounds, scores, registrations, and flights from the database. This action cannot be undone."
        actionLabel="Erase Forever"
        actionVariant="destructive"
        actionDisabled={permanentDeleteConfirmText.trim().toUpperCase() !== "DELETE" || mutating}
        isActionLoading={mutating}
        onAction={confirmPermanentDelete}
      >
        <div className="space-y-2 text-left">
          <Label className="text-[12px] font-semibold text-[#0F172A]">
            Type <span className="text-rose-600 font-bold">&quot;DELETE&quot;</span> to permanently erase:
          </Label>
          <Input
            value={permanentDeleteConfirmText}
            onChange={(e) => setPermanentDeleteConfirmText(e.target.value)}
            placeholder="DELETE"
            className="h-10 rounded-xl bg-[#F5F7F6] border-[#E8ECEA] focus:border-rose-500"
          />
        </div>
      </ActionModal>

      <ActionModal
        isOpen={isDisqualifyModalOpen}
        onClose={() => {
          setIsDisqualifyModalOpen(false);
          setActionRegistration(null);
        }}
        title="Disqualify Player"
        subtitle={selectedTournament?.name ? `Players · ${selectedTournament.name}` : "Tournament Management"}
        iconType="disqualify"
        heading="Disqualify Player?"
        description={
          <>
            Are you sure you want to disqualify{" "}
            <strong className="font-semibold text-[#0F172A]">
              {actionRegistration ? `${actionRegistration.user?.firstName} ${actionRegistration.user?.lastName}` : "this player"}
            </strong>
            ? They will be marked as DISQUALIFIED and can be re-enabled later.
          </>
        }
        actionLabel="Confirm Disqualify"
        actionVariant="warning"
        onAction={confirmDisqualify}
      />

      {(() => {
        const isStartedOrLocked = Boolean(
          selectedTournament?.statusKey === "ONGOING" ||
          selectedTournament?.statusKey === "COMPLETED" ||
          (selectedTournament?.lockedGroupingsDays && selectedTournament.lockedGroupingsDays.length > 0)
        );
        return (
          <ActionModal
            isOpen={isRemovePlayerModalOpen}
            onClose={() => {
              setIsRemovePlayerModalOpen(false);
              setActionRegistration(null);
            }}
            title={isStartedOrLocked ? "Cannot Remove Player" : "Remove Player"}
            subtitle={selectedTournament?.name ? `Players · ${selectedTournament.name}` : "Tournament Management"}
            iconType={isStartedOrLocked ? "disqualify" : "remove"}
            heading={isStartedOrLocked ? "Cannot Remove Player" : "Remove Player from Tournament?"}
            description={
              isStartedOrLocked ? (
                <>
                  The tournament has already started. You cannot completely remove players from an ongoing tournament. Please use{" "}
                  <strong className="font-semibold text-[#0F172A]">Disqualify</strong> instead.
                </>
              ) : (
                <>
                  Are you sure you want to permanently remove{" "}
                  <strong className="font-semibold text-[#0F172A]">
                    {actionRegistration ? `${actionRegistration.user?.firstName} ${actionRegistration.user?.lastName}` : "this player"}
                  </strong>{" "}
                  from the tournament? This will delete their registration records.
                </>
              )
            }
            actionLabel={isStartedOrLocked ? "Disqualify Player" : "Remove Player"}
            actionVariant={isStartedOrLocked ? "warning" : "destructive"}
            onAction={() => {
              if (isStartedOrLocked) {
                setIsRemovePlayerModalOpen(false);
                confirmDisqualify();
              } else {
                confirmRemovePlayer();
              }
            }}
          />
        );
      })()}

      <ActionModal
        isOpen={isEnablePlayerModalOpen}
        onClose={() => {
          setIsEnablePlayerModalOpen(false);
          setActionRegistration(null);
        }}
        title="Re-enable Player"
        subtitle={selectedTournament?.name ? `Players · ${selectedTournament.name}` : "Tournament Management"}
        iconType="success"
        heading="Re-enable Player?"
        description={
          <>
            Are you sure you want to re-enable{" "}
            <strong className="font-semibold text-[#0F172A]">
              {actionRegistration ? `${actionRegistration.user?.firstName} ${actionRegistration.user?.lastName}` : "this player"}
            </strong>
            ? Their status will return to APPROVED so they can be grouped for tee times.
          </>
        }
        actionLabel="Confirm Enable"
        actionVariant="default"
        onAction={confirmEnablePlayer}
      />
    </div>
  );
}

