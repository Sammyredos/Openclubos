"use client";

import React, { useState, useEffect, Suspense, useMemo, useRef } from "react";
import { useDebounce } from "@/hooks/use-debounce";
import { useTournamentLiveSocket } from "@/hooks/use-tournament-live-socket";
import { PenalizeActionDropdown } from "@/components/penalize-action-dropdown";
import NextLink from "next/link";
import { useRouter, useParams, useSearchParams, usePathname } from "next/navigation";
import {
  Trophy, Medal,
  Users,
  UserPlus,
  Calendar,
  Wallet,
  Search,
  Plus,
  Download,
  Filter,
  Eye,
  Edit2,
  MoreHorizontal,
  ArrowUpRight,
  Ban,
  CheckCircle2,
  Trash2,
  AlertTriangle,
  Link,
  Globe,
  Lock,
  Shield,
  Check,
  Eraser,
  RotateCcw,
  UserMinus,
  Clock,
  X,
  ArrowLeft,
  Loader2,
  Flag,
  Route,
  Activity,
  Award,
  Sparkles,
  RefreshCcw,
  Home,
  Send,
  ChevronDown,
  Mail,
  ArrowUpDown,
  Layers,
  Info,
  ArrowRight,
  MapPin,
  ChevronRight,
  Shuffle,
  SlidersHorizontal,
  ArrowUp,
  ArrowDown,
  Settings2,
  MonitorPlay,
  Banknote,
  Landmark,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input, SearchableSelect } from "@/components/ui/input";
import { FilterSelect } from "@/components/ui/filter-select";
import { Skeleton } from "@/components/ui/skeleton";
import { cn, formatWithCommas, subscribeAdminEvents, broadcastAdminEvent, getGolfCategory, formatTitleCase, formatPlayerName, GOLF_DIVISIONS, matchesTournamentDivision, normalizeTournamentDivisions, compareGolfCountback, computeLeaderboardPositions } from "@/lib/utils";
import { Pagination } from "@/components/ui/pagination";
import { Label } from "@/components/ui/label";
import { Modal } from "@/components/ui/modal";
import { ActionModal } from "@/components/ui/action-modal";
import { ApplyCutModal } from "@/components/tournaments/ApplyCutModal";
import { PlayerScorecardModal, type ScorecardPlayerEntry } from "@/components/tournaments/PlayerScorecardModal";
import { Badge } from "@/components/ui/badge";
import { EmptyState } from "@/components/ui/empty-state";
import { PlayerActionDropdown } from "@/components/player-action-dropdown";
import {
  cancelTournament,
  deleteTournament,
  getTournament,
  updateTournament,
  getGroupings,
  generateGroupings,
  movePlayerInGroupings,
  updateGroupingTime,
  clearGroupings,
  publishGroupingsEmail,
  applyCut,
  type GroupingData,
  type GroupingItem,
  type GroupingPlayer,
} from "@/lib/api/tournaments";
import { getTournamentScores, getCachedTournamentLeaderboard } from "@/lib/api/scores";
import { getAdminUsers } from "@/lib/api/members";
import { getCourse, type Course } from "@/lib/api/courses";
import { getClub, type Club } from "@/lib/api/clubs";
import {
  addRegistrationStrokes,
  clearRegistrationStrokes,
  getRegistrations,
  updateRegistrationStatus,
  deleteRegistration,
  confirmRegistrationPayment,
  type RegistrationListItem,
} from "@/lib/api/registrations";
import { toast } from "sonner";
import { FloatingMenu } from "@/components/ui/floating-menu";

type TournamentStatus = "DRAFT" | "REGISTRATION_OPEN" | "ONGOING" | "COMPLETED" | "CANCELLED";

type TournamentRow = {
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
  requiresPayment: boolean;
  startDate: string;
  endDate: string | null;
  maxPlayers: number | null;
  maxPlayersPerGroup: number | null;
  statusKey: TournamentStatus;
  visibility: string;
  visibilityKey: "PUBLIC" | "PRIVATE" | "INVITE_ONLY";
  enableWaitlist?: boolean;
  createdAt: string;
  registrations: number;
  scoringType: "NET" | "GROSS" | "BOTH";
  enableCut?: boolean;
  cutAfterRound?: number;
  cutLine?: number | null;
  lockedGroupingsDays: number[];
  type?: string;
  minHandicap?: number;
  maxHandicap?: number;
  startType?: string;
  divisions?: string[];
  sponsors?: any[] | null;
  tvSponsorSettings?: any | null;
  genderRestriction?: string;
  divisionCutLines?: Record<string, number> | null;
};

const STATUS_META: Record<TournamentStatus, { label: string; color: string; badge: string }> = {
  DRAFT: { label: "Draft", color: "#94a3b8", badge: "bg-slate-50 text-gray-600" },
  REGISTRATION_OPEN: { label: "Upcoming", color: "#15803D", badge: "bg-emerald-50 text-openclub-800 border border-emerald-100" },
  ONGOING: { label: "Ongoing", color: "#DC2626", badge: "bg-[#DC2626] text-white border border-red-600" },
  COMPLETED: { label: "Completed", color: "#8b5cf6", badge: "bg-violet-50 text-violet-600 border border-violet-100" },
  CANCELLED: { label: "Cancelled", color: "#f43f5e", badge: "bg-rose-50 text-rose-600 border border-rose-100" },
};

const VISIBILITY_META: Record<"PUBLIC" | "PRIVATE" | "INVITE_ONLY", { label: string; badge: string; icon: any }> = {
  PUBLIC: { label: "Public", badge: "bg-emerald-50 text-openclub-800", icon: Globe },
  PRIVATE: { label: "Private", badge: "bg-gray-100 text-gray-600", icon: Eye },
  INVITE_ONLY: { label: "Invite Only/Closed Tournament", badge: "bg-amber-50 text-amber-600", icon: Shield },
};



function formatDateRange(startISO: string, endISO: string | null) {
  const start = new Date(startISO);
  const end = endISO ? new Date(endISO) : null;
  const fmt = new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric", year: "numeric" });
  if (!end) return fmt.format(start);
  return `${fmt.format(start)} - ${fmt.format(end)}`;
}

function formatPlayers(current: number, maxPlayers: number | null) {
  if (maxPlayers == null) return formatWithCommas(current);
  return `${formatWithCommas(current)} / ${formatWithCommas(maxPlayers)}`;
}

function formatNaira(value: number | null) {
  if (value == null || value === 0) return "₦0";
  return `₦${formatWithCommas(Math.round(value))}`;
}

function fullName(firstName: string | null, lastName: string | null) {
  const name = `${firstName || ""} ${lastName || ""}`.trim();
  return name || "—";
}

const CLIENT_REGISTRATIONS_MAX = 250;

export type LeaderboardRole = "SUPER_ADMIN" | "ORGANIZER";

function LeaderboardWorkspaceInner({ role }: { role: LeaderboardRole }) {
  const isSuperAdmin = role === "SUPER_ADMIN";
  const basePath = isSuperAdmin ? "/super-admin" : "/organizer-admin";
  const params = useParams();
  const tournamentId = params.id as string;
  const router = useRouter();
  const searchParams = useSearchParams();
  const pathname = usePathname();

  // Tab Sync with search parameters
  const activeTab = "leaderboard" as string;

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [selectedTournament, setSelectedTournament] = useState<TournamentRow | null>(null);
  const [courseDetails, setCourseDetails] = useState<Course | null>(null);
  const [clubDetails, setClubDetails] = useState<Club | null>(null);
  const [activeDropdown, setActiveDropdown] = useState<string | null>(null);
  const [dropdownAnchorEl, setDropdownAnchorEl] = useState<HTMLButtonElement | null>(null);
  const [groupingsMoreAnchorEl, setGroupingsMoreAnchorEl] = useState<HTMLButtonElement | null>(null);
  const [mutating, setMutating] = useState(false);

  const [isCancelModalOpen, setIsCancelModalOpen] = useState(false);
  const [isDeleteModalOpen, setIsDeleteModalOpen] = useState(false);

  // Registrations logic
  const [registrationsLoading, setRegistrationsLoading] = useState(false);
  const [registrations, setRegistrations] = useState<RegistrationListItem[]>([]);
  const [registrationsMode, setRegistrationsMode] = useState<"client" | "server">("server");
  const [registrationsInitialized, setRegistrationsInitialized] = useState(false);
  const [registrationsAll, setRegistrationsAll] = useState<RegistrationListItem[]>([]);
  const [registrationsTotal, setRegistrationsTotal] = useState(0);
  const [registrationsTournamentTotal, setRegistrationsTournamentTotal] = useState(0);
  const [registrationsPage, setRegistrationsPage] = useState(1);
  const registrationsPerPage = 6;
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
  const [penalizeFilter, setPenalizeFilter] = useState<"APPROVED" | "DISQUALIFIED">("APPROVED");
  const [penalizeStrokesFilter, setPenalizeStrokesFilter] = useState<"ALL" | "WITH_STROKES">("ALL");
  const [registrationsRefreshTrigger, setRegistrationsRefreshTrigger] = useState(0);

  const [registrationActionId, setRegistrationActionId] = useState<string | null>(null);
  const [strokeModalRegistration, setStrokeModalRegistration] = useState<RegistrationListItem | null>(null);
  const [strokeModalAction, setStrokeModalAction] = useState<"ADD_1" | "ADD_2" | "CLEAR" | null>(null);

  const openStrokeModal = (r: RegistrationListItem, action: "ADD_1" | "ADD_2" | "CLEAR") => {
    setStrokeModalRegistration(r);
    setStrokeModalAction(action);
  };

  const confirmStrokeAction = () => {
    if (!strokeModalRegistration || !strokeModalAction) return;
    const currentStrokes = strokeModalRegistration.extraStrokes ?? 0;
    if (strokeModalAction === "ADD_1") {
      if (currentStrokes === 1) {
        toast.info("Player already has +1 Stroke penalty");
        setStrokeModalRegistration(null);
        setStrokeModalAction(null);
        return;
      }
      const delta = 1 - currentStrokes;
      addTournamentRegistrationStrokes(strokeModalRegistration, delta);
    } else if (strokeModalAction === "ADD_2") {
      if (currentStrokes === 2) {
        toast.info("Player already has +2 Strokes penalty");
        setStrokeModalRegistration(null);
        setStrokeModalAction(null);
        return;
      }
      const delta = 2 - currentStrokes;
      addTournamentRegistrationStrokes(strokeModalRegistration, delta);
    } else if (strokeModalAction === "CLEAR") {
      clearTournamentRegistrationStrokes(strokeModalRegistration);
    }
    setStrokeModalRegistration(null);
    setStrokeModalAction(null);
  };

  // Invite Player options
  const [inviteEmails, setInviteEmails] = useState<string[]>([]);
  const [emailInput, setEmailInput] = useState("");
  const [isSubmittingInvite, setIsSubmittingInvite] = useState(false);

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

  const handleSendInvite = async () => {
    if (!selectedTournament?.id) {
      toast.error("Tournament information not loaded.");
      return;
    }
    const isCancelled = selectedTournament.statusKey === "CANCELLED" || (selectedTournament as any).status === "CANCELLED";
    const isCompleted = selectedTournament.statusKey === "COMPLETED" || (selectedTournament as any).status === "COMPLETED";
    const isConcluded = isCancelled || (isCompleted && !isSuperAdmin);
    if (isConcluded) {
      toast.error("Invitations are disabled because this tournament has concluded or been cancelled.");
      return;
    }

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

    const toastId = toast.loading(`Sending ${finalEmails.length} invitation(s)...`);
    try {
      setIsSubmittingInvite(true);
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
        toast.success(`Successfully sent ${successes} invitation(s)`, { id: toastId });
        setInviteEmails([]);
      } else if (successes === 0) {
        toast.error(`Failed to send ${failures} invitation(s).`, { id: toastId });
        setInviteEmails(finalEmails);
      } else {
        toast.error(`Sent ${successes} invite(s). Failed to send ${failures}.`, { id: toastId });
        setInviteEmails(finalEmails);
      }
    } catch (err: unknown) {
      const errMsg = err instanceof Error ? err.message : "Failed to send invitations";
      toast.error(errMsg, { id: toastId });
    } finally {
      setIsSubmittingInvite(false);
    }
  };

  // Manual register options
  const [registerPlayerSearch, setRegisterPlayerSearch] = useState("");
  const debouncedRegisterPlayerSearch = useDebounce(registerPlayerSearch, 300);
  const [registerPlayerResults, setRegisterPlayerResults] = useState<any[]>([]);
  const [isSearchingPlayers, setIsSearchingPlayers] = useState(false);
  const [isRegistering, setIsRegistering] = useState(false);
  const [manualPaymentType, setManualPaymentType] = useState<"UNPAID" | "CASH">("UNPAID");
  const [registeredUserIdsForSearch, setRegisteredUserIdsForSearch] = useState<string[]>([]);
  const [newlyRegisteredUserIds, setNewlyRegisteredUserIds] = useState<string[]>([]);

  const [isDisqualifyModalOpen, setIsDisqualifyModalOpen] = useState(false);
  const [isRemovePlayerModalOpen, setIsRemovePlayerModalOpen] = useState(false);
  const [isEnablePlayerModalOpen, setIsEnablePlayerModalOpen] = useState(false);
  const [isDayLockModalOpen, setIsDayLockModalOpen] = useState(false);
  const [attemptedDayIndex, setAttemptedDayIndex] = useState<number | null>(null);
  const [pendingGroupingRule, setPendingGroupingRule] = useState<any>(null);
  const [isUngroupedPlayersModalOpen, setIsUngroupedPlayersModalOpen] = useState(false);
  const [isAppendGroupingsModalOpen, setIsAppendGroupingsModalOpen] = useState(false);
  const [isCheckingPreviousDay, setIsCheckingPreviousDay] = useState(false);
  const [actionRegistration, setActionRegistration] = useState<RegistrationListItem | null>(null);
  const [deleteConfirmText, setDeleteConfirmText] = useState("");

  // Waitlist Logic
  const [waitlistLoading, setWaitlistLoading] = useState(false);
  const [waitlist, setWaitlist] = useState<RegistrationListItem[]>([]);
  const [waitlistSearch, setWaitlistSearch] = useState("");
  const debouncedWaitlistSearch = useDebounce(waitlistSearch, 300);
  const [waitlistDebouncedSearch, setWaitlistDebouncedSearch] = useState("");
  const [waitlistPage, setWaitlistPage] = useState(1);
  const [waitlistTotal, setWaitlistTotal] = useState(0);
  const waitlistPerPage = 6;
  const [waitlistActionId, setWaitlistActionId] = useState<string | null>(null);
  const [waitlistFilter, setWaitlistFilter] = useState<"PENDING" | "REJECTED">("PENDING");

  // Waitlist Multi-Select and Modals
  const [selectedWaitlistIds, setSelectedWaitlistIds] = useState<string[]>([]);
  const [isApproveWaitlistModalOpen, setIsApproveWaitlistModalOpen] = useState(false);
  const [isRemoveWaitlistModalOpen, setIsRemoveWaitlistModalOpen] = useState(false);

  // Groupings (Tee Times) Management States
  const [groupingsData, setGroupingsData] = useState<GroupingData | null>(null);
  const [selectedDay, setSelectedDay] = useState(1);
  const [groupingsSubTab, setGroupingsSubTab] = useState<"unassigned" | "grouped">("unassigned");
  const [groupingsLoading, setGroupingsLoading] = useState(false);
  const [groupingsGenerating, setGroupingsGenerating] = useState(false);
  const [isManualGenerating, setIsManualGenerating] = useState(false);
  const [isPublishEmailModalOpen, setIsPublishEmailModalOpen] = useState(false);
  const [editingGroupTimeId, setEditingGroupTimeId] = useState<string | null>(null);
  const [editingGroupTimeValue, setEditingGroupTimeValue] = useState("");
  const [editingGroupNameId, setEditingGroupNameId] = useState<string | null>(null);
  const [editingGroupNameValue, setEditingGroupNameValue] = useState("");
  const [isGroupingRulesModalOpen, setIsGroupingRulesModalOpen] = useState(false);
  const [selectedAutoTeeRule, setSelectedAutoTeeRule] = useState<string | null>(null);
  // Groupings Search/Filter
  const [publishClickCount, setPublishClickCount] = useState(0);
  const [justGrouped, setJustGrouped] = useState(false);
  const [groupingsSearch, setGroupingsSearch] = useState("");
  const debouncedGroupingsSearch = useDebounce(groupingsSearch, 300);
  const [groupsSearch, setGroupsSearch] = useState("");
  const debouncedGroupsSearch = useDebounce(groupsSearch, 300);
  const [groupingsFilter, setGroupingsFilter] = useState<"ALL" | "PAID" | "UNPAID">("ALL");
  const [unassignedPage, setUnassignedPage] = useState(1);
  const [groupsPage, setGroupsPage] = useState(1);
  const unassignedPerPage = 5;
  const groupsPerPage = 3;

  const assignedFlight = useMemo(() => {
    if (!actionRegistration || !groupingsData?.groups) return null;
    return groupingsData.groups.find((g: any) =>
      g.registrations?.some((r: any) => r.id === actionRegistration.id)
    );
  }, [actionRegistration, groupingsData]);

  // Leaderboard States
  const [leaderboardData, setLeaderboardData] = useState<any[]>([]);
  const [leaderboardLoading, setLeaderboardLoading] = useState(false);
  const [leaderboardSortBy, setLeaderboardSortBy] = useState<"NET" | "GROSS">("NET");
  const [leaderboardCategoryFilter, setLeaderboardCategoryFilter] = useState<string>("");
  const [amateurCategoryFilter, setAmateurCategoryFilter] = useState<string>("ALL");
  const [leaderboardGenderFilter, setLeaderboardGenderFilter] = useState<"MALE" | "FEMALE">("MALE");

  const AMATEUR_HANDICAP_CATEGORIES = useMemo(
    () => [
      { value: "ALL", label: "All" },
      { value: "Category 1", label: "Category 1" },
      { value: "Category 2", label: "Category 2" },
      { value: "Category 3", label: "Category 3" },
      { value: "Category 4", label: "Category 4" },
      { value: "Category 5/6", label: "Category 5/6" },
    ],
    []
  );

  const availableDivisions = useMemo(() => {
    const normalized = normalizeTournamentDivisions(selectedTournament?.divisions);
    const knownOrder = GOLF_DIVISIONS as readonly string[];
    const playerDivs = new Set<string>();
    (leaderboardData || []).forEach((p: any) => {
      const raw = String(p?.division || "").trim();
      if (raw) {
        const norm = normalizeTournamentDivisions([raw])[0];
        if (norm && knownOrder.includes(norm)) playerDivs.add(norm);
      }
    });
    const merged = Array.from(new Set([...normalized, ...Array.from(playerDivs)]));
    merged.sort((a, b) => {
      const ia = knownOrder.indexOf(a);
      const ib = knownOrder.indexOf(b);
      if (ia !== -1 && ib !== -1) return ia - ib;
      if (ia !== -1) return -1;
      if (ib !== -1) return 1;
      return a.localeCompare(b);
    });
    return merged.length > 0 ? merged : [...GOLF_DIVISIONS];
  }, [selectedTournament?.divisions, leaderboardData]);

  // Auto-select the first available division (Professional first if present, else first configured division)
  useEffect(() => {
    if (availableDivisions.length === 0) return;
    if (!leaderboardCategoryFilter || !availableDivisions.includes(leaderboardCategoryFilter)) {
      const firstDiv = availableDivisions[0];
      setLeaderboardCategoryFilter(firstDiv);
      setAmateurCategoryFilter("ALL");
      if (leaderboardData.length > 0) {
        const hasInCurrentGender = leaderboardData.some(
          (entry: any) =>
            String(entry.user?.gender || "MALE").toUpperCase() === leaderboardGenderFilter &&
            matchesTournamentDivision(entry, firstDiv)
        );
        if (!hasInCurrentGender) {
          const otherGender = leaderboardGenderFilter === "MALE" ? "FEMALE" : "MALE";
          const hasInOtherGender = leaderboardData.some(
            (entry: any) =>
              String(entry.user?.gender || "MALE").toUpperCase() === otherGender &&
              matchesTournamentDivision(entry, firstDiv)
          );
          if (hasInOtherGender) {
            setLeaderboardGenderFilter(otherGender);
          }
        }
      }
    }
  }, [availableDivisions, leaderboardCategoryFilter, leaderboardData, leaderboardGenderFilter]);

  const matchesAmateurCategory = (entry: any) => {
    if (leaderboardCategoryFilter !== "Amateur" || amateurCategoryFilter === "ALL") return true;
    return getGolfCategory(entry?.user?.handicap, entry?.user) === amateurCategoryFilter;
  };
  const [isAutoScrolling, setIsAutoScrolling] = useState(false);
  const leaderboardScrollRef = useRef<HTMLDivElement | null>(null);
  const isHoveringLeaderboardRef = useRef(false);
  const [leaderboardPage, setLeaderboardPage] = useState(1);
  const [leaderboardSearch, setLeaderboardSearch] = useState("");
  const debouncedLeaderboardSearch = useDebounce(leaderboardSearch, 300);
  const leaderboardPerPage = 10;
  const [pendingWaitlistTotal, setPendingWaitlistTotal] = useState(0);

  const getTournamentDays = () => {
    if (!selectedTournament?.startDate) return 1;
    const start = new Date(selectedTournament.startDate);
    const end = selectedTournament.endDate ? new Date(selectedTournament.endDate) : start;
    const d1 = Date.UTC(start.getFullYear(), start.getMonth(), start.getDate());
    const d2 = Date.UTC(end.getFullYear(), end.getMonth(), end.getDate());
    return Math.floor(Math.abs(d2 - d1) / (1000 * 60 * 60 * 24)) + 1;
  };

  const closeDropdown = () => {
    setActiveDropdown(null);
    setDropdownAnchorEl(null);
  };

  const fetchWaitlistData = async () => {
    if (!tournamentId) return;
    setWaitlistLoading(true);
    try {
      const skip = (waitlistPage - 1) * waitlistPerPage;
      const { items, total } = await getRegistrations({
        tournamentId,
        status: waitlistFilter === "PENDING" ? "WAITLISTED" : "REJECTED",
        q: waitlistDebouncedSearch || undefined,
        skip,
        take: waitlistPerPage,
      });
      setWaitlist(items || []);
      setWaitlistTotal(typeof total === "number" ? total : 0);
    } catch (err: any) {
      toast.error(err.message || "Failed to fetch waitlist queue");
    } finally {
      setWaitlistLoading(false);
    }
  };

  const fetchPendingWaitlistCount = async () => {
    if (!tournamentId) return;
    try {
      const { total } = await getRegistrations({
        tournamentId,
        status: "WAITLISTED",
        take: 1,
      });
      setPendingWaitlistTotal(typeof total === "number" ? total : 0);
    } catch (err) {
      console.error(err);
    }
  };

  const loadGroupingsData = async () => {
    if (!tournamentId) return;
    setGroupingsLoading(true);
    try {
      const data = await getGroupings(tournamentId, selectedDay);
      setGroupingsData(data);
    } catch (err) {
      toast.error((err instanceof Error ? err.message : null) || "Failed to load groupings");
    } finally {
      setGroupingsLoading(false);
    }
  };

  const handlePublishGroupingsEmail = () => {
    if (!tournamentId || !groupingsData) return;

    if (groupingsData.groups.length === 0) {
      toast.error("There are no generated groupings to publish.");
      return;
    }

    setIsPublishEmailModalOpen(true);
  };

  const confirmPublishGroupingsEmail = async () => {
    if (!tournamentId || !groupingsData) return;
    setGroupingsGenerating(true);
    try {
      const res = await publishGroupingsEmail(tournamentId, selectedDay, groupingsData);
      setPublishClickCount(c => c + 1);
      toast.success(res.message || "Groupings publication emails queued successfully");
      setIsPublishEmailModalOpen(false);
    } catch (err: any) {
      toast.error(err.message || "Failed to publish groupings via email");
    } finally {
      setGroupingsGenerating(false);
    }
  };

  const handleGenerateGroupings = async (rule: "RANDOM" | "CATEGORY_RANDOM" | "LEADERBOARD_REVERSE_GROSS" | "MANUAL_EMPTY" = "RANDOM") => {
    if (!tournamentId) return;
    setGroupingsGenerating(true);
    if (rule === "MANUAL_EMPTY") setIsManualGenerating(true);
    try {
      const data = await generateGroupings(tournamentId, selectedDay, rule);
      setGroupingsData(data);
      setGroupingsSubTab("grouped");
      setJustGrouped(true);
      toast.success(rule === "MANUAL_EMPTY" ? "Manual grouping initialized." : "Groupings generated. Click 'Publish via Email' to notify players.");
    } catch (err) {
      toast.error((err instanceof Error ? err.message : null) || "Failed to generate groupings");
    } finally {
      setGroupingsGenerating(false);
      setIsManualGenerating(false);
    }
  };

  const handleMovePlayer = async (registrationId: string, targetGroupId: string | null) => {
    if (!tournamentId) return;

    // Capacity check
    if (targetGroupId && groupingsData) {
      const targetGroup = groupingsData.groups.find(g => g.id === targetGroupId);
      const capacity = selectedTournament?.maxPlayersPerGroup || 4;
      if (targetGroup && targetGroup.registrations.length >= capacity) {
        toast.error(`Flight "${targetGroup.name}" is full!`, {
          description: `This flight has reached its maximum capacity of ${capacity} players.`,
        });
        return;
      }
    }

    try {
      const data = await movePlayerInGroupings(tournamentId, registrationId, targetGroupId, selectedDay);
      setGroupingsData(data);
      if (targetGroupId === null) {
        toast.success("Player has been removed from flight");
      } else {
        toast.success("Player has been moved successfully");
      }
    } catch (err) {
      if (targetGroupId === null) {
        toast.error((err instanceof Error ? err.message : null) || "Failed to remove player");
      } else {
        toast.error((err instanceof Error ? err.message : null) || "Failed to move player");
      }
    }
  };

  const handleUpdateGroupDetails = async (groupId: string, payload: { name?: string; startTime?: string }) => {
    if (!tournamentId) return;
    try {
      const data = await updateGroupingTime(tournamentId, groupId, payload, selectedDay);
      setGroupingsData(data);
      setEditingGroupTimeId(null);
      setEditingGroupNameId(null);
      toast.success("Flight updated successfully");
    } catch (err) {
      toast.error((err instanceof Error ? err.message : null) || "Failed to update group");
    }
  };

  const [isResetGroupingsModalOpen, setIsResetGroupingsModalOpen] = useState(false);

  const handleClearGroupings = async () => {
    if (!tournamentId) return;
    setIsResetGroupingsModalOpen(true);
  };

  const confirmResetGroupings = async () => {
    try {
      setGroupingsLoading(true);
      const data = await clearGroupings(tournamentId, selectedDay);
      setGroupingsData(data);
      setGroupingsSubTab("unassigned"); // Automatically switch to unassigned tab
      setPublishClickCount(0);
      setJustGrouped(false);
      setIsResetGroupingsModalOpen(false);
      toast.success("Groupings reset successfully");
    } catch (err) {
      toast.error((err instanceof Error ? err.message : null) || "Failed to reset groupings");
    } finally {
      setGroupingsLoading(false);
    }
  };

  const [applyingCut, setApplyingCut] = useState(false);
  const [showCutModal, setShowCutModal] = useState(false);
  const [selectedScorecardPlayer, setSelectedScorecardPlayer] = useState<ScorecardPlayerEntry | null>(null);
  const handleApplyCut = async (cuts?: { division: string; gender: 'MALE' | 'FEMALE' | 'ALL'; cutLine: number }[]) => {
    if (!tournamentId) return;
    try {
      setApplyingCut(true);
      const res = await applyCut(tournamentId, cuts && cuts.length > 0 ? { cuts } : undefined);
      if (res?.divisionCutLines || res?.cutLine) {
        setSelectedTournament((prev) =>
          prev
            ? {
                ...prev,
                divisionCutLines: res?.divisionCutLines ?? prev.divisionCutLines,
                cutLine: typeof res?.cutLine === "number" ? res.cutLine : prev.cutLine,
              }
            : prev
        );
      }
      setShowCutModal(false);
      toast.success(res?.message || "Cut applied successfully");
      broadcastAdminEvent("tournaments-changed");
      await loadLeaderboardData(); // Reload data to show MC status
    } catch (err: any) {
      toast.error(err.message || "Failed to apply cut");
    } finally {
      setApplyingCut(false);
    }
  };

  const loadLeaderboardData = async () => {
    if (!tournamentId || !selectedTournament) return;
    setLeaderboardLoading(true);
    try {
      const cached = await getCachedTournamentLeaderboard(tournamentId);
      const rawEntries: any[] = Array.isArray(cached?.entries) ? cached.entries : [];

      const leaderboard = rawEntries
        .map((p: any) => ({
          ...p,
          toPar: leaderboardSortBy === "NET" ? p.netToPar : p.grossToPar,
          roundScores: p.rounds || {},
          holeScores: p.holeScores || [],
        }))
        .sort((a, b) => {
          // Sort: Disqualified at the very bottom
          if (a.status === "DISQUALIFIED" && b.status !== "DISQUALIFIED") return 1;
          if (b.status === "DISQUALIFIED" && a.status !== "DISQUALIFIED") return -1;

          // Sort: Missed Cut right above Disqualified
          if (a.madeCut === false && b.madeCut !== false) return 1;
          if (b.madeCut === false && a.madeCut !== false) return -1;

          // Sort: 0 strokes (haven't started) should be at the bottom
          if (a.grossStrokes === 0 && b.grossStrokes > 0) return 1;
          if (b.grossStrokes === 0 && a.grossStrokes > 0) return -1;
          if (a.grossStrokes === 0 && b.grossStrokes === 0) return 0;

          if (leaderboardSortBy === "NET") {
            return (
              a.netStrokes - b.netStrokes ||
              a.toPar - b.toPar ||
              compareGolfCountback(a, b, "NET")
            );
          } else {
            return (
              a.toPar - b.toPar ||
              a.grossStrokes - b.grossStrokes ||
              compareGolfCountback(a, b, "GROSS")
            );
          }
        });

      setLeaderboardData(leaderboard);
    } catch (err) {
      console.error("Failed to load leaderboard", err);
    } finally {
      setLeaderboardLoading(false);
    }
  };

  useEffect(() => {
    if (activeTab === "waitlist") {
      fetchWaitlistData();
    } else if (activeTab === "groupings") {
      loadGroupingsData();
      if (selectedTournament?.enableCut) {
        loadLeaderboardData();
      }
    } else if (activeTab === "leaderboard") {
      loadLeaderboardData();
    }
    fetchPendingWaitlistCount();
  }, [activeTab, tournamentId, selectedDay, waitlistPage, waitlistDebouncedSearch, waitlistFilter, registrationsRefreshTrigger, selectedTournament?.id, selectedTournament?.enableCut, leaderboardSortBy]);

  const isCutPending = useMemo(() => {
    if (leaderboardLoading) return false;
    if (!selectedTournament?.enableCut || selectedTournament.cutAfterRound == null) return false;
    if (!selectedTournament.lockedGroupingsDays?.includes(selectedTournament.cutAfterRound)) return false;
    if (!leaderboardData || leaderboardData.length === 0) return false;
    const hasAnyCutProcessed = leaderboardData.some((entry: any) => entry.madeCut === true || entry.madeCut === false);
    return !hasAnyCutProcessed;
  }, [selectedTournament, leaderboardData, leaderboardLoading]);

  const projectedCutInfo = useMemo(() => {
    if (!selectedTournament?.enableCut || !selectedTournament.cutLine) return null;
    if (!leaderboardData || leaderboardData.length === 0) return null;
    const hasAnyCutProcessed = leaderboardData.some((entry: any) => entry.madeCut === true || entry.madeCut === false);
    if (hasAnyCutProcessed) return null;

    const eligible = leaderboardData.filter(
      (entry: any) =>
        entry.status !== "DISQUALIFIED" &&
        entry.grossStrokes > 0 &&
        String(entry.user?.gender || "MALE").toUpperCase() === leaderboardGenderFilter &&
        (leaderboardCategoryFilter === "ALL" || matchesTournamentDivision(entry, leaderboardCategoryFilter))
    );
    if (eligible.length === 0) return null;

    const divKey =
      leaderboardCategoryFilter !== "ALL"
        ? `${leaderboardCategoryFilter}:${leaderboardGenderFilter}`
        : null;
    const savedDivCut =
      divKey && selectedTournament.divisionCutLines
        ? selectedTournament.divisionCutLines[divKey]
        : undefined;
    const effectiveCut =
      typeof savedDivCut === "number" && savedDivCut > 0
        ? savedDivCut
        : selectedTournament.cutLine;
    const targetCount = Math.max(1, Math.floor(Math.abs(effectiveCut)));

    if (eligible.length <= targetCount) return null;

    const getScore = (e: any) => (leaderboardSortBy === "NET" ? e.netStrokes : e.grossStrokes);
    const thresholdScore = getScore(eligible[targetCount - 1]);
    const missedIds = new Set<string>();
    for (const entry of eligible) {
      if (getScore(entry) > thresholdScore) {
        missedIds.add(entry.user.id);
      }
    }
    if (missedIds.size === 0) return null;

    return {
      targetCount,
      thresholdScore,
      missedIds,
    };
  }, [selectedTournament, leaderboardData, leaderboardSortBy, leaderboardGenderFilter]);

  useEffect(() => {
    if (!isAutoScrolling) return;
    let rafId: number;
    let lastTime = performance.now();
    let pauseUntil = 0;

    const step = (now: number) => {
      const el = leaderboardScrollRef.current;
      const dt = Math.min(50, now - lastTime);
      lastTime = now;

      if (el && !isHoveringLeaderboardRef.current && now >= pauseUntil) {
        const maxScroll = el.scrollHeight - el.clientHeight;
        if (maxScroll > 0) {
          if (el.scrollTop >= maxScroll - 1) {
            pauseUntil = now + 2000;
            el.scrollTo({ top: 0, behavior: "smooth" });
          } else {
            el.scrollTop += (dt * 0.045); // Smooth ~45px/sec scroll
          }
        }
      }
      rafId = requestAnimationFrame(step);
    };

    rafId = requestAnimationFrame(step);
    return () => cancelAnimationFrame(rafId);
  }, [isAutoScrolling, leaderboardGenderFilter, leaderboardCategoryFilter, leaderboardSortBy]);

  useEffect(() => {
    const unsubscribe = subscribeAdminEvents((event) => {
      if (
        event.type === "users-changed" ||
        event.type === "tournaments-changed" ||
        event.type === "registrations-changed"
      ) {
        reloadSingleTournament();
        loadLeaderboardData();
        if (activeTab === "players") {
          setRegistrationsInitialized(false);
        } else if (activeTab === "groupings") {
          loadGroupingsData();
        } else if (activeTab === "waitlist") {
          fetchWaitlistData();
        }
      }
    });
    return () => unsubscribe();
  }, [activeTab, tournamentId]);



  async function reloadSingleTournament() {
    if (!tournamentId) return;
    try {
      const t = await getTournament(tournamentId);
      const clubName = t.club?.name || "—";
      const registrations = t._count?.registrations ?? 0;
      const types = Array.isArray(t.playerTypes) ? t.playerTypes : [];
      const mapped: TournamentRow = {
        id: t.id,
        name: t.name,
        clubName,
        clubId: t.clubId,
        courseId: t.courseId,
        types,
        dates: formatDateRange(t.startDate, t.endDate),
        players: formatPlayers(registrations, t.maxPlayers),
        status: STATUS_META[t.status as TournamentStatus]?.label ?? t.status,
        badge: STATUS_META[t.status as TournamentStatus]?.badge ?? "bg-gray-100 text-gray-500",
        entryFee: t.entryFee ?? null,
        requiresPayment: t.requiresPayment ?? false,
        startDate: t.startDate,
        endDate: t.endDate ?? null,
        maxPlayers: t.maxPlayers ?? null,
        maxPlayersPerGroup: t.maxPlayersPerGroup ?? 4,
        statusKey: t.status as TournamentStatus,
        visibility: VISIBILITY_META[t.visibility as "PUBLIC" | "PRIVATE" | "INVITE_ONLY"]?.label ?? t.visibility,
        visibilityKey: t.visibility as "PUBLIC" | "PRIVATE" | "INVITE_ONLY",
        enableWaitlist: t.enableWaitlist,
        createdAt: t.createdAt,
        registrations,
        scoringType: t.scoringType as "NET" | "GROSS" | "BOTH",
        enableCut: t.enableCut,
        cutAfterRound: t.cutAfterRound,
        cutLine: (t as any).cutLine ?? null,
        lockedGroupingsDays: t.lockedGroupingsDays || [],
        divisions: Array.isArray(t.divisions) ? t.divisions : [],
        genderRestriction: (t as any).genderRestriction || "MIXED",
        divisionCutLines: (t as any).divisionCutLines || null,
        sponsors: Array.isArray((t as any).sponsors) ? (t as any).sponsors : [],
        tvSponsorSettings: (t as any).tvSponsorSettings || null,
      };
      setSelectedTournament(mapped);
      setRegistrationsTournamentTotal(registrations);
    } catch (e: unknown) {
      console.error("Failed to reload tournament details:", e);
    }
  }

  // Real-time Socket.IO push (zero polling) — instantly refreshes leaderboard when scores/groupings change
  useTournamentLiveSocket({
    tournamentId,
    enabled: Boolean(tournamentId && selectedTournament),
    onUpdate: () => {
      void loadLeaderboardData();
    },
  });

  // Load tournament info & concurrent details on mount
  useEffect(() => {
    if (!tournamentId) return;
    let cancelled = false;
    async function load() {
      try {
        setLoading(true);
        setError(null);
        const t = await getTournament(tournamentId);
        if (cancelled) return;

        let courseData: Course | null = (t as any).course ?? null;
        let clubData: Club | null = (t as any).club ?? null;
        if ((!courseData && t.courseId) || (!clubData && t.clubId)) {
          const [fetchedCourse, fetchedClub] = await Promise.all([
            !courseData && t.courseId ? getCourse(t.courseId).catch(() => null) : Promise.resolve(courseData),
            !clubData && t.clubId ? getClub(t.clubId).catch(() => null) : Promise.resolve(clubData),
          ]);
          if (cancelled) return;
          courseData = fetchedCourse;
          clubData = fetchedClub;
        }

        if (cancelled) return;
        setCourseDetails(courseData);
        setClubDetails(clubData);

        const clubName = t.club?.name || clubData?.name || "—";
        const registrations = t._count?.registrations ?? 0;
        const types = Array.isArray(t.playerTypes) ? t.playerTypes : [];
        const mapped: TournamentRow = {
          id: t.id,
          name: formatTitleCase(t.name),
          clubName,
          clubId: t.clubId,
          courseId: t.courseId,
          types,
          dates: formatDateRange(t.startDate, t.endDate),
          players: formatPlayers(registrations, t.maxPlayers),
          status: STATUS_META[t.status as TournamentStatus]?.label ?? t.status,
          badge: STATUS_META[t.status as TournamentStatus]?.badge ?? "bg-gray-100 text-gray-500",
          entryFee: t.entryFee ?? null,
          requiresPayment: t.requiresPayment ?? false,
          startDate: t.startDate,
          endDate: t.endDate ?? null,
          maxPlayers: t.maxPlayers ?? null,
          maxPlayersPerGroup: t.maxPlayersPerGroup ?? 4,
          statusKey: t.status as TournamentStatus,
          visibility: VISIBILITY_META[t.visibility as "PUBLIC" | "PRIVATE" | "INVITE_ONLY"]?.label ?? t.visibility,
          visibilityKey: t.visibility as "PUBLIC" | "PRIVATE" | "INVITE_ONLY",
          enableWaitlist: t.enableWaitlist,
          enableCut: t.enableCut,
          cutAfterRound: t.cutAfterRound,
          cutLine: (t as any).cutLine ?? null,
          createdAt: t.createdAt,
          registrations,
          scoringType: t.scoringType as "NET" | "GROSS" | "BOTH",
          lockedGroupingsDays: t.lockedGroupingsDays || [],
          divisions: Array.isArray(t.divisions) ? t.divisions : [],
          genderRestriction: (t as any).genderRestriction || "MIXED",
          divisionCutLines: (t as any).divisionCutLines || null,
          sponsors: Array.isArray((t as any).sponsors) ? (t as any).sponsors : [],
          tvSponsorSettings: (t as any).tvSponsorSettings || null,
        };
        setSelectedTournament(mapped);
        setRegistrationsTournamentTotal(registrations);
        setLeaderboardSortBy(t.scoringType === "NET" ? "NET" : "GROSS");
        if ((t as any).genderRestriction === "FEMALE_ONLY") {
          setLeaderboardGenderFilter("FEMALE");
        } else {
          setLeaderboardGenderFilter("MALE");
        }
      } catch (e: unknown) {
        if (cancelled) return;
        setError(e instanceof Error ? e.message : "Failed to fetch tournament details");
        setSelectedTournament(null);
      } finally {
        if (cancelled) return;
        setLoading(false);
      }
    }
    load();
    return () => {
      cancelled = true;
    };
  }, [tournamentId]);

  useEffect(() => {
    setRegistrationsDebouncedSearch(registrationsSearch.trim());
  }, [debouncedRegistrationsSearch]);

  useEffect(() => {
    const handler = setTimeout(() => setWaitlistDebouncedSearch(waitlistSearch.trim()), 300);
    return () => clearTimeout(handler);
  }, [debouncedWaitlistSearch]);

  useEffect(() => {
    if (!tournamentId) return;
    let cancelled = false;
    setRegistrationsLoading(true);
    getRegistrations({
      tournamentId,
      skip: 0,
      take: CLIENT_REGISTRATIONS_MAX,
    })
      .then(({ items, total }) => {
        if (cancelled) return;
        const tournamentTotal = typeof total === "number" ? total : 0;
        const list = Array.isArray(items) ? items : [];
        setRegistrationsTournamentTotal(tournamentTotal);

        if (tournamentTotal <= CLIENT_REGISTRATIONS_MAX) {
          setRegistrationsMode("client");
          setRegistrationsAll(list);
          setRegistrationsTotal(tournamentTotal);
          setRegistrations([]);
        } else {
          setRegistrationsMode("server");
          setRegistrations(list.slice(0, registrationsPerPage));
          setRegistrationsTotal(tournamentTotal);
          setRegistrationsAll([]);
        }
      })
      .catch((e: unknown) => {
        if (cancelled) return;
        setRegistrations([]);
        setRegistrationsAll([]);
        setRegistrationsTotal(0);
        setRegistrationsTournamentTotal(0);
        toast.error(e instanceof Error ? e.message : "Failed to fetch registrations");
      })
      .finally(() => {
        if (cancelled) return;
        setRegistrationsLoading(false);
        setRegistrationsInitialized(true);
      });
    return () => {
      cancelled = true;
    };
  }, [tournamentId, registrationsRefreshTrigger]);

  useEffect(() => {
    if (!selectedTournament?.id) return;
    if (!registrationsInitialized) return;
    if (registrationsMode !== "server") return;
    let cancelled = false;
    const skip = (registrationsPage - 1) * registrationsPerPage;
    getRegistrations({
      tournamentId: selectedTournament.id,
      q: registrationsDebouncedSearch || undefined,
      status: registrationsStatusFilter === "All Status" ? undefined : registrationsStatusFilter,
      excludeWaitlist: registrationsStatusFilter === "All Status" ? true : undefined,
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
        toast.error(e instanceof Error ? e.message : "Failed to fetch registrations");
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
    registrationsDebouncedSearch,
    registrationsDisqualifiedFilter,
    registrationsPaymentFilter,
    registrationsRefreshTrigger,
  ]);

  const registrationsQuery = registrationsSearch.trim().toLowerCase();
  const filteredRegistrationsAll =
    registrationsMode === "client"
      ? registrationsAll.filter((r) => {
        const query = registrationsQuery.trim().toLowerCase();
        const tokens = query.split(/[\s-]+/).filter(Boolean);
        const searchableFields = [
          r.user?.firstName,
          r.user?.lastName,
          r.user?.email,
          `${r.user?.firstName} ${r.user?.lastName}`,
          `${r.user?.lastName} ${r.user?.firstName}`
        ];

        const matchesSearch = tokens.length === 0 || tokens.every(token =>
          searchableFields.some(field => field?.toLowerCase().includes(token))
        );

        const matchesStatus = registrationsStatusFilter === "All Status" ? (r.status !== "WAITLISTED" && r.status !== "REJECTED") : r.status === registrationsStatusFilter;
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

  // Search & Register Logic inside tab
  useEffect(() => {
    if (activeTab !== "register" || !selectedTournament?.id) {
      setRegisterPlayerResults([]);
      return;
    }
    const tId = selectedTournament.id;
    const q = registerPlayerSearch.trim();
    if (q.length < 2) {
      setRegisterPlayerResults([]);
      return;
    }

    let cancelled = false;
    setIsSearchingPlayers(true);
    getAdminUsers({ search: q, take: 10, role: "PLAYER" })
      .then(async ({ items }) => {
        if (cancelled) return;

        try {
          const { items: regItems } = await getRegistrations({
            tournamentId: tId,
            q,
            take: 50,
          });
          if (cancelled) return;
          const registeredIds = regItems.map(r => r.user?.id).filter((id): id is string => !!id);
          setRegisteredUserIdsForSearch(registeredIds);
        } catch (err) {
          console.error("Failed to fetch registrations for search", err);
        }

        setRegisterPlayerResults(Array.isArray(items) ? items : []);
      })
      .catch((e: unknown) => {
        if (!cancelled) {
          console.error("Player search failed", e);
        }
      })
      .finally(() => {
        if (!cancelled) setIsSearchingPlayers(false);
      });

    return () => {
      cancelled = true;
    };
  }, [activeTab, debouncedRegisterPlayerSearch]);

  const handleRegisterPlayer = async (userId: string) => {
    if (!selectedTournament?.id) return;
    setIsRegistering(true);
    try {
      const { registerForTournament } = await import("@/lib/api/registrations");
      await registerForTournament({
        tournamentId: selectedTournament.id,
        userId,
        paymentStatus: (!selectedTournament.requiresPayment || manualPaymentType === "CASH") ? "PAID" : "UNPAID",
        status: (!selectedTournament.requiresPayment || manualPaymentType === "CASH") ? "APPROVED" : "PENDING",
      });
      toast.success("Player registered successfully");
      setNewlyRegisteredUserIds(prev => [...prev, userId]);

      await reloadSingleTournament();
      setRegistrationsRefreshTrigger(prev => prev + 1);
    } catch (e: unknown) {
      toast.error(e instanceof Error ? e.message : "Failed to register player");
    } finally {
      setIsRegistering(false);
    }
  };

  // Waitlist Action methods
  const handleApproveWaitlist = async (regIds: string[]) => {
    if (!selectedTournament?.id) return;
    setWaitlistActionId("processing");
    try {
      for (const regId of regIds) {
        await updateRegistrationStatus(regId, "APPROVED");
      }
      toast.success(regIds.length > 1 ? `${regIds.length} players approved from waitlist successfully` : "Player approved from waitlist successfully");
      setSelectedWaitlistIds([]);
      setIsApproveWaitlistModalOpen(false);
      fetchWaitlistData();
      await reloadSingleTournament();
      setRegistrationsRefreshTrigger(prev => prev + 1);
    } catch (err: any) {
      toast.error(err.message || "Failed to approve player(s)");
    } finally {
      setWaitlistActionId(null);
    }
  };

  const handleRemoveWaitlist = async (regIds: string[]) => {
    if (!selectedTournament?.id) return;
    setWaitlistActionId("processing");
    try {
      for (const regId of regIds) {
        await updateRegistrationStatus(regId, "REJECTED");
      }
      toast.success(regIds.length > 1 ? `${regIds.length} players removed from waitlist` : "Player removed from waitlist");
      setSelectedWaitlistIds([]);
      setIsRemoveWaitlistModalOpen(false);
      fetchWaitlistData();
      await reloadSingleTournament();
      setRegistrationsRefreshTrigger(prev => prev + 1);
    } catch (err: any) {
      toast.error(err.message || "Failed to remove player(s)");
    } finally {
      setWaitlistActionId(null);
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
      toast.error(e instanceof Error ? e.message : "Failed to update registration");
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
      toast.error(e instanceof Error ? e.message : "Failed to add strokes");
    } finally {
      setRegistrationActionId(null);
    }
  };

  const clearTournamentRegistrationStrokes = async (registration: RegistrationListItem) => {
    setRegistrationActionId(registration.id);
    try {
      await clearRegistrationStrokes(registration.id);
      toast.success("Cleared penalties");
      setRegistrationsAll((prev) =>
        prev.map((r) => (r.id === registration.id ? { ...r, extraStrokes: 0 } : r)),
      );
      setRegistrations((prev) =>
        prev.map((r) => (r.id === registration.id ? { ...r, extraStrokes: 0 } : r)),
      );
    } catch (e: unknown) {
      toast.error(e instanceof Error ? e.message : "Failed to clear strokes");
    } finally {
      setRegistrationActionId(null);
    }
  };

  const [markingPaidId, setMarkingPaidId] = useState<string | null>(null);
  const [activeMarkPaidDropdown, setActiveMarkPaidDropdown] = useState<string | null>(null);
  const [markPaidDropdownAnchorEl, setMarkPaidDropdownAnchorEl] = useState<HTMLElement | null>(null);

  const closeMarkPaidDropdown = () => {
    setActiveMarkPaidDropdown(null);
    setMarkPaidDropdownAnchorEl(null);
  };

  const handleMarkPaid = async (registrationId: string, paymentMethod: "CASH" | "BANK_TRANSFER") => {
    if (markingPaidId) return;
    setMarkingPaidId(registrationId);
    try {
      await confirmRegistrationPayment(registrationId, paymentMethod + "_" + Date.now());
      toast.success("Player payment confirmed successfully!");
      await reloadSingleTournament();
      // Refresh groupings data so the newly paid player appears in the Ungrouped Players
      await loadGroupingsData();
      setRegistrationsRefreshTrigger(prev => prev + 1);
    } catch (err: any) {
      toast.error(err.message || "Failed to mark player as paid");
    } finally {
      setMarkingPaidId(null);
    }
  };

  const openDisqualify = (reg: RegistrationListItem) => {
    setActionRegistration(reg);
    setIsDisqualifyModalOpen(true);
  };

  const openRemovePlayer = async (reg: RegistrationListItem) => {
    setActionRegistration(reg);
    if (!groupingsData && tournamentId) {
      try {
        const data = await getGroupings(tournamentId, selectedDay || 1);
        setGroupingsData(data);
      } catch (err) { }
    }
    setIsRemovePlayerModalOpen(true);
  };

  const openEnablePlayer = (reg: RegistrationListItem) => {
    setActionRegistration(reg);
    setIsEnablePlayerModalOpen(true);
  };

  const openEdit = (tournament: TournamentRow) => {
    closeDropdown();
    router.push(`${basePath}/tournaments/${tournament.id}/edit`);
  };

  const openCancel = (tournament: TournamentRow) => {
    closeDropdown();
    setIsCancelModalOpen(true);
  };

  const openDelete = (tournament: TournamentRow) => {
    closeDropdown();
    if (tournament.registrations > 0) {
      toast.error("This tournament has registered players. You cannot delete it. Please cancel it instead.");
      return;
    }
    setDeleteConfirmText("");
    setIsDeleteModalOpen(true);
  };

  const handleMenuAction = (tournament: TournamentRow, action: string) => {
    closeDropdown();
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
        return reloadSingleTournament();
      })
      .catch((e: unknown) => {
        toast.error(e instanceof Error ? e.message : "Failed to cancel tournament", { id: toastId });
      })
      .finally(() => setMutating(false));
  };

  const confirmDelete = () => {
    if (deleteConfirmText.trim().toUpperCase() !== "DELETE" || !selectedTournament?.id) return;
    setMutating(true);
    const toastId = toast.loading("Deleting tournament...");
    deleteTournament(selectedTournament.id)
      .then(() => {
        toast.success("Tournament deleted successfully", { id: toastId });
        setIsDeleteModalOpen(false);
        router.push(`${basePath}/tournaments`);
      })
      .catch((e: unknown) => {
        toast.error(e instanceof Error ? e.message : "Failed to delete tournament", { id: toastId });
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
      await deleteRegistration(actionRegistration.id);
      toast.success("Player removed from tournament");

      await reloadSingleTournament();
      await loadGroupingsData();

      if (registrationsMode === "client") {
        setRegistrationsAll(prev => prev.filter(x => x.id !== actionRegistration.id));
        setRegistrations(prev => prev.filter(x => x.id !== actionRegistration.id));
        setRegistrationsTotal(prev => Math.max(0, prev - 1));
      } else {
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
    } catch (e: any) {
      toast.error(e.message || "Failed to remove player");
    } finally {
      setRegistrationActionId(null);
      setActionRegistration(null);
    }
  };

  if (loading) {
    return (
      <div className="w-full max-w-full font-sans space-y-6">
        {/* Premium Header Skeleton */}
        <div className="relative overflow-hidden rounded-[20px] p-6 shadow-[0_8px_30px_rgb(0,0,0,0.04)] mb-2 border border-gray-100 bg-white">
          <div className="relative flex flex-col xl:flex-row xl:items-center justify-between gap-6">
            <div className="flex items-start md:items-center gap-5">
              <Skeleton className="w-11 h-11 rounded-full flex-shrink-0" />
              <div className="flex flex-col gap-2.5">
                <div className="flex flex-wrap items-center gap-3">
                  <Skeleton className="h-8 w-64 rounded-md" />
                  <Skeleton className="h-6 w-24 rounded-full" />
                </div>
                <div className="flex flex-wrap items-center gap-3">
                  <Skeleton className="h-8 w-36 rounded-lg" />
                  <Skeleton className="h-8 w-36 rounded-lg" />
                  <Skeleton className="h-8 w-36 rounded-lg" />
                  <Skeleton className="h-8 w-36 rounded-lg" />
                </div>
              </div>
            </div>
            <div className="flex items-center gap-3 xl:pl-6 xl:border-l border-gray-100">
              <Skeleton className="h-11 w-36 rounded-xl" />
              <Skeleton className="h-11 w-36 rounded-xl" />
              <Skeleton className="h-11 w-11 rounded-xl" />
            </div>
          </div>
        </div>

        {/* Main Layout Grid Skeleton */}
        <div className="flex flex-col lg:flex-row gap-6">
          {/* Right Column - Active Panel Skeleton */}
          <div className="flex-1 min-w-0 space-y-6">
            {/* 4-Column Stat Strip Skeleton */}
            <div className="bg-white rounded-3xl border border-[#E1EFE5] shadow-xs grid grid-cols-2 lg:grid-cols-4 divide-y lg:divide-y-0 lg:divide-x divide-[#E1EFE5] overflow-hidden">
              {[1, 2, 3, 4].map((i) => (
                <div key={`stat-sk-${i}`} className="px-6 py-5 flex flex-col justify-between space-y-2.5">
                  <Skeleton className="h-3.5 w-24 rounded" />
                  <Skeleton className="h-8 w-20 rounded-lg" />
                  <Skeleton className="h-3 w-32 rounded" />
                </div>
              ))}
            </div>

            <div className="rounded-3xl border border-[#E1EFE5] bg-white shadow-xs overflow-hidden min-h-[600px] p-6 sm:p-8 space-y-6">
              {/* Tab Header & Action Bar Skeleton */}
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-[#e1efe5] pb-4">
                <div className="space-y-1.5">
                  <Skeleton className="h-5 w-48 rounded-md" />
                  <Skeleton className="h-4 w-72 rounded-md" />
                </div>
                <div className="flex items-center gap-3">
                  <Skeleton className="h-9 w-32 rounded-md" />
                  <Skeleton className="h-9 w-36 rounded-md" />
                </div>
              </div>

              {/* Tab Filters Bar Skeleton */}
              <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                <div className="relative flex-1">
                  <Skeleton className="h-11 w-full rounded-lg bg-[#f5faf6] border border-[#e1efe5]" />
                </div>
                <Skeleton className="h-11 w-[150px] rounded-lg bg-[#f5faf6] border border-[#e1efe5]" />
                <Skeleton className="h-11 w-[150px] rounded-lg bg-[#f5faf6] border border-[#e1efe5]" />
              </div>

              {/* Tab Table Content Skeleton */}
              <div className="border border-[#e1efe5] rounded-xl overflow-hidden bg-white">
                <div className="bg-[#f5faf6] border-b border-[#e1efe5] p-4 flex items-center justify-between">
                  <Skeleton className="h-4 w-24 rounded" />
                  <Skeleton className="h-4 w-32 rounded" />
                  <Skeleton className="h-4 w-20 rounded" />
                  <Skeleton className="h-4 w-28 rounded" />
                  <Skeleton className="h-4 w-16 rounded" />
                </div>
                <div className="divide-y divide-[#e1efe5]">
                  {[1, 2, 3, 4, 5].map((i) => (
                    <div key={i} className="flex items-center justify-between p-4">
                      <div className="flex items-center gap-3">
                        <Skeleton className="w-10 h-10 rounded-full shrink-0" />
                        <div className="space-y-1.5">
                          <Skeleton className="h-4 w-36 rounded" />
                          <Skeleton className="h-3 w-48 rounded" />
                        </div>
                      </div>
                      <div className="flex items-center gap-2 hidden sm:flex">
                        <Skeleton className="h-5 w-16 rounded-lg" />
                        <Skeleton className="h-5 w-16 rounded-lg" />
                      </div>
                      <div className="hidden md:flex items-center gap-2">
                        <Skeleton className="h-5 w-14 rounded-lg" />
                        <Skeleton className="h-5 w-16 rounded-lg" />
                      </div>
                      <div className="flex items-center gap-2">
                        <Skeleton className="h-8 w-24 rounded-lg" />
                        <Skeleton className="h-8 w-8 rounded-lg" />
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Tab Footer Pagination Skeleton */}
              <div className="pt-2 flex items-center justify-between gap-4">
                <Skeleton className="h-4 w-48 rounded" />
                <div className="flex items-center gap-2">
                  <Skeleton className="h-8 w-8 rounded" />
                  <Skeleton className="h-8 w-8 rounded" />
                  <Skeleton className="h-8 w-8 rounded" />
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    );
  }

  if (error || !selectedTournament) {
    return (
      <div className="p-8 text-center text-red-500 font-sans">
        <p className="font-normal text-[14px]">Error loading tournament</p>
        <p className="text-[12px] mt-1">{error || "Tournament not found"}</p>
        <Button onClick={() => router.push(`${basePath}/tournaments`)} className="mt-4 bg-[#15803D] hover:bg-[#166534] text-white">
          Back to Tournaments
        </Button>
      </div>
    );
  }

  return (
    <div className="w-full max-w-full px-2 pb-10 font-sans space-y-6 mt-4">
      {/* Page Header */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between bg-white rounded-3xl border border-[#E1EFE5] p-5 sm:p-6 shadow-xs gap-4">
        <div className="flex items-center gap-4">
          <button
            onClick={() => router.push(`${basePath}/leaderboard`)}
            className="w-10 h-10 shrink-0 border border-[#E1EFE5] hover:border-[#009A60] hover:bg-[#E8F5ED] text-[#64748B] hover:text-[#009A60] rounded-xl flex items-center justify-center transition-colors cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" />
          </button>
          <div className="flex flex-col gap-1">
            <div className="flex items-center gap-3 flex-wrap">
              <h1 className="text-[20px] font-semibold text-[#0F172A] leading-snug">{formatTitleCase(selectedTournament.name)}</h1>
              <span className={cn(
                "inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[12px] font-semibold uppercase whitespace-nowrap",
                selectedTournament.statusKey === "ONGOING"
                  ? "bg-[#DC2626] text-white"
                  : selectedTournament.statusKey === "REGISTRATION_OPEN"
                    ? "bg-[#E8F5ED] text-[#009A60]"
                    : selectedTournament.statusKey === "COMPLETED"
                      ? "bg-slate-100 text-[#64748B]"
                      : selectedTournament.statusKey === "CANCELLED"
                        ? "bg-rose-50 text-rose-600"
                        : "bg-sky-50 text-sky-700"
              )}>
                <span className={cn(
                  "w-1.5 h-1.5 rounded-full",
                  selectedTournament.statusKey === "ONGOING"
                    ? "bg-white animate-pulse"
                    : selectedTournament.statusKey === "REGISTRATION_OPEN"
                      ? "bg-[#009A60] animate-pulse"
                      : selectedTournament.statusKey === "COMPLETED"
                        ? "bg-[#94A3B8]"
                        : selectedTournament.statusKey === "CANCELLED"
                          ? "bg-rose-500"
                          : "bg-sky-500"
                )} />
                {selectedTournament.status}
              </span>
            </div>
            <p className="text-[14px] text-[#64748B] font-normal">Live standings, round-by-round scores, and rankings</p>
          </div>
        </div>

        <div className="flex items-center gap-3 ml-14 lg:ml-0">
          {selectedTournament.statusKey === "DRAFT" && (
            <Button
              onClick={async () => {
                try {
                  setMutating(true);
                  await updateTournament(selectedTournament.id, { publishImmediately: true });
                  toast.success("Tournament published successfully!");
                  await reloadSingleTournament();
                } catch (e: any) {
                  toast.error(e.message || "Failed to publish tournament");
                } finally {
                  setMutating(false);
                }
              }}
              disabled={mutating}
              className="h-10 bg-[#009A60] hover:bg-[#008754] text-white font-medium text-[14px] flex items-center gap-2 rounded-xl px-5 shadow-lg shadow-[#009A60]/25 transition-colors cursor-pointer"
            >
              <Send className="w-4 h-4" />
              Publish Now
            </Button>
          )}

          <button
            type="button"
            onClick={async () => {
              if (!selectedTournament) return;
              try {
                const { exportOfficialResultsPdf } = await import("@/lib/match-day-pdf");
                const totalDays = selectedTournament.endDate
                  ? Math.max(
                      1,
                      Math.round(
                        (new Date(selectedTournament.endDate).getTime() -
                          new Date(selectedTournament.startDate).getTime()) /
                          86400000
                      ) + 1
                    )
                  : 1;

                const filtered = (leaderboardData || []).filter((entry: any) => {
                  const genderMatch =
                    String(entry.user?.gender || "MALE").toUpperCase() ===
                    leaderboardGenderFilter;
                  const divMatch =
                    !leaderboardCategoryFilter ||
                    matchesTournamentDivision(entry, leaderboardCategoryFilter);
                  const amateurCatMatch = matchesAmateurCategory(entry);
                  return genderMatch && divMatch && amateurCatMatch;
                });

                const rows = filtered.map((entry: any, idx: number) => {
                  const isDQ = entry.status === "DISQUALIFIED";
                  const isCut = entry.madeCut === false;
                  const totalVal =
                    entry.grossStrokes > 0
                      ? leaderboardSortBy === "NET"
                        ? entry.netStrokes
                        : entry.grossStrokes
                      : null;
                  const toParNum =
                    leaderboardSortBy === "NET"
                      ? (entry.netToPar ?? entry.toPar ?? 0)
                      : (entry.grossToPar ?? entry.toPar ?? 0);
                  const toParStr =
                    totalVal === null
                      ? "—"
                      : toParNum === 0
                        ? "E"
                        : toParNum > 0
                          ? `+${toParNum}`
                          : `${toParNum}`;
                  const roundScores = Array.from({ length: totalDays }, (_, dIdx) => {
                    const dayNum = dIdx + 1;
                    const rs = entry.dailyScores?.[dayNum];
                    if (rs === undefined || rs === null) return "—";
                    return typeof rs === "object" ? (rs.gross ?? rs.total ?? "—") : rs;
                  });
                  return {
                    position: isDQ ? "DQ" : isCut ? "CUT" : String(idx + 1),
                    playerName:
                      `${entry.user?.firstName || ""} ${entry.user?.lastName || ""}`.trim() ||
                      entry.user?.email ||
                      "Player",
                    division: entry.playerType || "General",
                    handicap:
                      entry.user?.handicap !== undefined && entry.user?.handicap !== null
                        ? Number(entry.user.handicap).toFixed(1)
                        : "0.0",
                    roundScores,
                    thru: entry.thru ? (entry.thru >= 18 ? "F" : String(entry.thru)) : "—",
                    total: totalVal !== null ? String(totalVal) : "—",
                    toPar: toParStr,
                    status: isDQ ? "DQ" : isCut ? "CUT" : "ACTIVE",
                  };
                });

                exportOfficialResultsPdf({
                  tournament: selectedTournament,
                  rows,
                  totalDays,
                  divisionLabel:
                    leaderboardCategoryFilter === "Amateur" && amateurCategoryFilter !== "ALL"
                      ? `Amateur — ${amateurCategoryFilter}`
                      : leaderboardCategoryFilter || availableDivisions[0] || "Division",
                  genderLabel: leaderboardGenderFilter === "FEMALE" ? "Ladies" : "Men",
                  scoringLabel: leaderboardSortBy,
                  courseName: courseDetails?.name,
                });
                toast.success("Official Results PDF downloaded!");
              } catch {
                toast.error("Failed to generate results PDF");
              }
            }}
            className="h-10 px-4 rounded-xl border border-[#E1EFE5] bg-white hover:bg-[#F5FAF6] text-[#334155] text-[14px] font-medium transition-colors flex items-center gap-2 cursor-pointer shadow-xs"
            title="Export Official Results PDF"
          >
            <Download className="w-4 h-4 text-[#009A60]" />
            <span>Results PDF</span>
          </button>

          <NextLink
            href={`/tv/leaderboard/${selectedTournament.id}`}
            target="_blank"
            className="h-10 px-5 rounded-xl bg-[#009A60] hover:bg-[#008754] text-white text-[14px] font-medium shadow-lg shadow-[#009A60]/25 transition-colors flex items-center gap-2 cursor-pointer no-underline"
            title="Launch TV Mode"
          >
            <MonitorPlay className="w-4 h-4 text-white" />
            <span>Launch TV Mode</span>
          </NextLink>
        </div>
      </div>

      {/* Main Layout Grid */}
      <div className="flex flex-col lg:flex-row gap-6">
        {/* Right Column - Active Panel */}
        <div className="flex-1 min-w-0 space-y-6">
          {/* Status Alert Banners */}
          {selectedTournament.statusKey === "CANCELLED" && (
            <div className="bg-rose-50/70 border border-rose-200/80 rounded-2xl px-5 py-4 flex items-center gap-4">
              <div className="w-10 h-10 rounded-xl bg-rose-600 text-white flex items-center justify-center shrink-0">
                <Ban className="w-5 h-5" />
              </div>
              <div>
                <p className="text-[16px] font-semibold text-rose-700 leading-snug">Tournament cancelled</p>
                <p className="text-[14px] text-[#64748B] font-normal mt-0.5">This tournament has been cancelled and modifications are locked.</p>
              </div>
            </div>
          )}
          {selectedTournament.statusKey === "COMPLETED" && (
            <div className="bg-[#F5FAF6] border border-[#E1EFE5] rounded-2xl px-5 py-4 flex items-center gap-4">
              <div className="w-10 h-10 rounded-xl bg-[#009A60] text-white flex items-center justify-center shrink-0">
                <CheckCircle2 className="w-5 h-5" />
              </div>
              <div>
                <p className="text-[16px] font-semibold text-[#009A60] leading-snug">Tournament completed</p>
                <p className="text-[14px] text-[#64748B] font-normal mt-0.5">This tournament has concluded. Results are final and read-only.</p>
              </div>
            </div>
          )}

          {isCutPending && (
            <div className="bg-rose-50 border border-rose-200 rounded-2xl p-5 flex flex-col md:flex-row items-start md:items-center justify-between gap-4 shadow-xs animate-in slide-in-from-top-2">
              <div className="flex gap-4">
                <div className="bg-white p-2 rounded-xl shadow-2xs border border-rose-100 h-fit">
                  <AlertTriangle className="w-6 h-6 text-rose-500" />
                </div>
                <div>
                  <h4 className="text-rose-900 font-semibold text-[15px]">Tournament Cut-Off Required</h4>
                  <p className="text-rose-700 text-[13px] mt-1 font-normal max-w-2xl">
                    A cut is configured after Round {selectedTournament?.cutAfterRound}. Once all scores for this round are finalized and verified, please apply the cut to generate the advancing players&apos; list.
                  </p>
                </div>
              </div>
              <Button
                onClick={() => setShowCutModal(true)}
                disabled={applyingCut}
                className="bg-rose-600 hover:bg-rose-700 text-white rounded-xl h-11 px-6 text-[14px] font-medium shadow-xs transition-colors whitespace-nowrap"
              >
                {applyingCut ? <Loader2 className="w-4 h-4 animate-spin mr-2" /> : null}
                Apply Cut-Off
              </Button>
            </div>
          )}

          {/* 4-Column Leaderboard Summary Stat Strip */}
          {leaderboardLoading ? (
            <div className="bg-white rounded-3xl border border-[#E1EFE5] shadow-xs grid grid-cols-2 lg:grid-cols-4 divide-y lg:divide-y-0 lg:divide-x divide-[#E1EFE5] overflow-hidden">
              {[1, 2, 3, 4].map((i) => (
                <div key={`lb-stat-sk-${i}`} className="px-6 py-5 flex flex-col justify-between space-y-2.5">
                  <Skeleton className="h-3.5 w-24 rounded" />
                  <Skeleton className="h-8 w-20 rounded-lg" />
                  <Skeleton className="h-3 w-32 rounded" />
                </div>
              ))}
            </div>
          ) : (() => {
            const totalRounds = getTournamentDays();
            const courseHoles = Array.isArray((courseDetails as any)?.holes) ? (courseDetails as any).holes : [];
            const coursePar =
              courseHoles.length > 0
                ? courseHoles.reduce((sum: number, h: any) => sum + (Number(h?.par) || 0), 0) || 72
                : Number((courseDetails as any)?.par) || 72;
            const totalPar = coursePar * totalRounds;
            const maxRoundScored = leaderboardData.reduce((maxR: number, entry: any) => {
              const keys = Object.keys(entry.rounds || {})
                .map(Number)
                .filter((n) => !isNaN(n) && entry.rounds[n] > 0);
              return keys.length > 0 ? Math.max(maxR, ...keys) : maxR;
            }, 0);
            const roundsPlayed =
              selectedTournament.statusKey === "COMPLETED"
                ? totalRounds
                : Math.min(totalRounds, maxRoundScored);
            const genderLeaderboard = leaderboardData.filter(
              (entry: any) => String(entry.user?.gender || "MALE").toUpperCase() === leaderboardGenderFilter
            );
            const activeDivisionName = leaderboardCategoryFilter || availableDivisions[0] || "";
            const divisionScopedLeaderboard = activeDivisionName
              ? genderLeaderboard.filter((entry: any) => {
                  if (!matchesTournamentDivision(entry, activeDivisionName)) return false;
                  if (activeDivisionName === "Amateur" && amateurCategoryFilter !== "ALL") {
                    return getGolfCategory(entry?.user?.handicap, entry?.user) === amateurCategoryFilter;
                  }
                  return true;
                })
              : genderLeaderboard;
            const activeLeader = divisionScopedLeaderboard.find(
              (entry: any) => entry.status !== "DISQUALIFIED" && entry.madeCut !== false && entry.grossStrokes > 0
            );
            const isProActive = /pro/i.test(activeDivisionName);
            const effectiveSort = isProActive ? "GROSS" : leaderboardSortBy;
            const leaderScore = activeLeader
              ? effectiveSort === "NET"
                ? activeLeader.netStrokes
                : activeLeader.grossStrokes
              : null;
            const leaderName = activeLeader
              ? formatPlayerName(`${activeLeader.user?.firstName || ""} ${activeLeader.user?.lastName || ""}`.trim(), activeLeader.user)
              : "";
            const divisionLabelDisplay = activeDivisionName
              ? activeDivisionName === "Amateur" && amateurCategoryFilter !== "ALL"
                ? `Amateur · ${amateurCategoryFilter}`
                : activeDivisionName
              : "All Divisions";

            return (
              <div className="w-full bg-white rounded-3xl border border-[#E1EFE5] shadow-xs grid grid-cols-2 lg:grid-cols-4 divide-y lg:divide-y-0 lg:divide-x divide-[#E1EFE5] overflow-hidden">
                <div className="px-6 py-5 flex flex-col justify-between">
                  <span className="text-[13px] font-medium text-[#64748B]">Active Division</span>
                  <span className="text-[24px] sm:text-[26px] font-semibold text-[#0F172A] tracking-tight leading-tight mt-2 truncate">
                    {divisionLabelDisplay}
                  </span>
                  <span className="text-[12px] font-normal text-[#94A3B8] mt-1">
                    {formatWithCommas(divisionScopedLeaderboard.length)} of {formatWithCommas(leaderboardData.length)} total players
                  </span>
                </div>
                <div className="px-6 py-5 flex flex-col justify-between">
                  <span className="text-[13px] font-medium text-[#64748B]">Division Leader</span>
                  <span className="text-[24px] sm:text-[26px] font-semibold text-[#009A60] tracking-tight leading-tight mt-2 truncate">
                    {leaderName || "—"}
                  </span>
                  <span className="text-[12px] font-normal text-[#94A3B8] mt-1 truncate">
                    {leaderScore !== null
                      ? `${leaderScore} (${effectiveSort === "NET" ? "Net Total" : "Gross Total"})`
                      : "No scores recorded yet"}
                  </span>
                </div>
                <div className="px-6 py-5 flex flex-col justify-between">
                  <span className="text-[13px] font-medium text-[#64748B]">Rounds Played</span>
                  <span className="text-[30px] font-semibold text-[#009A60] tracking-tight leading-tight mt-2">
                    {roundsPlayed}/{totalRounds}
                  </span>
                  <span className="text-[12px] font-normal text-[#94A3B8] mt-1">Of scheduled rounds</span>
                </div>
                <div className="px-6 py-5 flex flex-col justify-between">
                  <span className="text-[13px] font-medium text-[#64748B]">Par Total</span>
                  <span className="text-[30px] font-semibold text-[#009A60] tracking-tight leading-tight mt-2">
                    {totalPar}
                  </span>
                  <span className="text-[12px] font-normal text-[#94A3B8] mt-1">
                    {totalRounds} {totalRounds === 1 ? "round" : "rounds"} × par {coursePar}
                  </span>
                </div>
              </div>
            );
          })()}

          {/* Live Standings Card */}
          {activeTab === "leaderboard" && (
            <div className="bg-white rounded-3xl border border-[#E1EFE5] shadow-xs overflow-hidden animate-in fade-in duration-300">
              {/* Header + Gross/Net Segmented Control */}
              <div className="px-5 sm:px-6 py-5 sm:py-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-[#E1EFE5]">
                <div>
                  <h3 className="text-[18px] font-semibold text-[#0F172A] flex items-center gap-2.5">
                    <span>Live Standings</span>
                    <span className="text-[11px] font-semibold bg-[#E8F5ED] text-[#009A60] px-2.5 py-0.5 rounded-lg uppercase tracking-wider">
                      LIVE
                    </span>
                  </h3>
                  <p className="text-[14px] text-[#64748B] font-normal mt-1">
                    {selectedTournament.statusKey === "COMPLETED"
                      ? "Final ranking based on all played holes."
                      : "Real-time ranking based on all played holes."}
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-3 self-start sm:self-auto">
                  <button
                    type="button"
                    onClick={() => setIsAutoScrolling((prev) => !prev)}
                    className={cn(
                      "h-10 px-4 rounded-xl border text-[13.5px] font-medium inline-flex items-center gap-2 transition-colors cursor-pointer shadow-xs",
                      isAutoScrolling
                        ? "bg-[#E8F5ED] border-[#009A60] text-[#009A60]"
                        : "bg-white border-[#E1EFE5] text-[#475569] hover:border-[#009A60] hover:text-[#009A60]"
                    )}
                    title={isAutoScrolling ? "Pause Auto-Scroll" : "Start Auto-Scroll through standings"}
                  >
                    <Activity className={cn("w-4 h-4", isAutoScrolling && "animate-pulse")} />
                    <span>{isAutoScrolling ? "Auto-Scroll: ON" : "Auto-Scroll"}</span>
                  </button>

                  {(() => {
                    const isProDivisionActive = /pro/i.test(leaderboardCategoryFilter || "");
                    return (
                      <div className="inline-flex items-center p-1 bg-[#E8F1EC]/60 rounded-xl border border-[#E1EFE5] gap-1">
                        <button
                          type="button"
                          onClick={() => setLeaderboardSortBy("GROSS")}
                          className={cn(
                            "px-3.5 py-2 rounded-lg text-[14px] transition-all cursor-pointer",
                            leaderboardSortBy === "GROSS" || isProDivisionActive
                              ? "bg-[#009A60] text-white font-semibold shadow-xs"
                              : "text-[#475569] hover:text-[#0F172A] font-medium"
                          )}
                        >
                          Gross
                        </button>
                        <button
                          type="button"
                          disabled={isProDivisionActive}
                          title={isProDivisionActive ? "Professional division is scored Gross only" : "Sort by Net score"}
                          onClick={() => !isProDivisionActive && setLeaderboardSortBy("NET")}
                          className={cn(
                            "px-3.5 py-2 rounded-lg text-[14px] transition-all inline-flex items-center gap-1.5",
                            isProDivisionActive
                              ? "text-[#94A3B8] font-medium cursor-not-allowed opacity-70"
                              : leaderboardSortBy === "NET"
                                ? "bg-[#009A60] text-white font-semibold shadow-xs cursor-pointer"
                                : "text-[#475569] hover:text-[#0F172A] font-medium cursor-pointer"
                          )}
                        >
                          {isProDivisionActive && <Lock className="w-3.5 h-3.5" />}
                          <span>Net</span>
                        </button>
                      </div>
                    );
                  })()}
                </div>
              </div>

              {/* Full-Width Gender Segmented Control + Division Dropdown + Search Toolbar */}
              {leaderboardLoading ? (
                <div className="p-4 sm:p-5 border-b border-[#E1EFE5] bg-[#F8FBF9] flex flex-wrap items-center gap-3 w-full">
                  <Skeleton className="h-10 w-44 rounded-xl shrink-0" />
                  <Skeleton className="h-10 w-60 rounded-xl shrink-0" />
                  <Skeleton className="h-10 flex-1 min-w-[220px] rounded-xl" />
                </div>
              ) : (() => {
                const maleTotal = leaderboardData.filter(
                  (entry: any) => String(entry.user?.gender || "MALE").toUpperCase() === "MALE"
                ).length;
                const femaleTotal = leaderboardData.filter(
                  (entry: any) => String(entry.user?.gender || "MALE").toUpperCase() === "FEMALE"
                ).length;
                const showGenderToggle = maleTotal > 0 && femaleTotal > 0;

                // Only list divisions that have >= 1 player in the active gender (never 0-player divisions)
                const activeGenderRows = leaderboardData.filter(
                  (entry: any) => String(entry.user?.gender || "MALE").toUpperCase() === leaderboardGenderFilter
                );
                const divisionSelectOptions = availableDivisions
                  .map((div) => {
                    const count = activeGenderRows.filter((entry: any) =>
                      matchesTournamentDivision(entry, div)
                    ).length;
                    return { value: div, label: `${div} · ${count} ${count === 1 ? "player" : "players"}`, count };
                  })
                  .filter((opt) => opt.count > 0);

                return (
                  <div className="p-4 sm:p-5 border-b border-[#E1EFE5] bg-[#F8FBF9] flex flex-wrap items-center gap-3 w-full">
                    {/* Gender Segmented Control — completely hidden when only 1 gender played */}
                    {showGenderToggle && (
                      <div
                        role="tablist"
                        aria-label="Filter by gender"
                        className="inline-flex h-10 rounded-xl bg-white border border-[#E1EFE5] overflow-hidden divide-x divide-[#E1EFE5] shadow-xs shrink-0"
                      >
                        <button
                          type="button"
                          role="tab"
                          aria-selected={leaderboardGenderFilter === "MALE"}
                          onClick={() => {
                            setLeaderboardGenderFilter("MALE");
                            setLeaderboardPage(1);
                          }}
                          className={cn(
                            "px-4 h-full text-[13.5px] transition-colors cursor-pointer whitespace-nowrap",
                            leaderboardGenderFilter === "MALE"
                              ? "bg-[#009A60] text-white font-semibold"
                              : "bg-white text-[#475569] font-medium hover:bg-[#F5FAF6]"
                          )}
                        >
                          Men ({maleTotal})
                        </button>
                        <button
                          type="button"
                          role="tab"
                          aria-selected={leaderboardGenderFilter === "FEMALE"}
                          onClick={() => {
                            setLeaderboardGenderFilter("FEMALE");
                            setLeaderboardPage(1);
                          }}
                          className={cn(
                            "px-4 h-full text-[13.5px] transition-colors cursor-pointer whitespace-nowrap",
                            leaderboardGenderFilter === "FEMALE"
                              ? "bg-[#009A60] text-white font-semibold"
                              : "bg-white text-[#475569] font-medium hover:bg-[#F5FAF6]"
                          )}
                        >
                          Ladies ({femaleTotal})
                        </button>
                      </div>
                    )}

                    {/* Division Dropdown — only populated with divisions that have >= 1 player */}
                    {divisionSelectOptions.length > 1 ? (
                      <SearchableSelect
                        value={leaderboardCategoryFilter || divisionSelectOptions[0]?.value || ""}
                        onValueChange={(v) => {
                          setLeaderboardCategoryFilter(v);
                          if (/pro/i.test(v)) setLeaderboardSortBy("GROSS");
                          setAmateurCategoryFilter("ALL");
                          setLeaderboardPage(1);
                        }}
                        options={divisionSelectOptions.map(({ value, label }) => ({ value, label }))}
                        className="min-w-[240px]"
                        triggerClassName="h-10 rounded-xl bg-white border-[#009A60]/40 text-[#0F172A] font-medium text-[14px] shadow-xs hover:border-[#009A60]"
                        placeholder="Select Division"
                      />
                    ) : divisionSelectOptions.length === 1 ? (
                      <span className="h-10 px-4 rounded-xl bg-[#E8F5ED] border border-[#009A60]/20 text-[#009A60] text-[13.5px] font-semibold inline-flex items-center shrink-0">
                        {divisionSelectOptions[0].label}
                      </span>
                    ) : null}

                    {/* Expanding Search Input */}
                    <div className="relative flex-1 min-w-[220px]">
                      <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-[#94A3B8] stroke-[2.2]" />
                      <Input
                        placeholder="Search player name or email..."
                        value={leaderboardSearch}
                        onChange={(e) => {
                          setLeaderboardSearch(e.target.value);
                          setLeaderboardPage(1);
                        }}
                        className="pl-10 h-10 rounded-xl text-[15px] font-normal border-[#E1EFE5] bg-white text-[#0F172A] focus:bg-white placeholder:text-[#94A3B8] focus:border-[#009A60] focus:ring-2 focus:ring-[#009A60]/20 transition-all shadow-xs"
                      />
                    </div>
                  </div>
                );
              })()}

              {/* Amateur Handicap Category Segmented Tab Bar (only shows categories with >= 1 player) */}
              {leaderboardCategoryFilter === "Amateur" && (() => {
                const populatedCats = AMATEUR_HANDICAP_CATEGORIES.map((cat) => {
                  const count = (leaderboardData || []).filter((entry: any) => {
                    if (String(entry.user?.gender || "MALE").toUpperCase() !== leaderboardGenderFilter) return false;
                    if (!matchesTournamentDivision(entry, "Amateur")) return false;
                    if (cat.value === "ALL") return true;
                    return getGolfCategory(entry?.user?.handicap, entry?.user) === cat.value;
                  }).length;
                  return { ...cat, count };
                }).filter((cat) => cat.count > 0);

                if (populatedCats.length <= 2) return null;
                return (
                  <div className="px-5 sm:px-6 py-3 bg-[#F4F7F5] border-b border-[#E1EFE5] flex items-center overflow-x-auto">
                    <div className="inline-flex items-center gap-1.5 overflow-x-auto max-w-full">
                      {populatedCats.map((cat) => {
                        const active = amateurCategoryFilter === cat.value;
                        return (
                          <button
                            key={cat.value}
                            type="button"
                            onClick={() => {
                              setAmateurCategoryFilter(cat.value);
                              setLeaderboardPage(1);
                            }}
                            className={cn(
                              "px-3.5 py-2 rounded-xl text-[14px] transition-all cursor-pointer whitespace-nowrap inline-flex items-center gap-1.5",
                              active
                                ? "bg-white text-[#009A60] font-semibold shadow-xs border border-[#E1EFE5]"
                                : "text-[#475569] font-medium hover:text-[#0F172A] hover:bg-white/60 border border-transparent"
                            )}
                          >
                            <span>{cat.label}</span>
                            <span
                              className={cn(
                                "text-[11px] px-1.5 py-0.5 rounded-full font-medium leading-none",
                                active
                                  ? "bg-[#E8F5ED] text-[#009A60]"
                                  : "bg-black/5 text-[#64748B]"
                              )}
                            >
                              {cat.count}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                );
              })()}

              {leaderboardLoading ? (
                <div className="overflow-hidden">
                  <div className="overflow-x-auto">
                    <table className="w-full text-left border-collapse">
                      <thead>
                        <tr className="bg-[#FAFCFB] border-b border-[#E1EFE5] text-[12px] font-medium text-[#94A3B8] uppercase tracking-[0.14em]">
                          <th className="px-6 py-4 w-16 text-center">POS</th>
                          <th className="px-6 py-4">PLAYER</th>
                          <th className="px-6 py-4 text-center">DIVISION</th>
                          {getTournamentDays() > 1 && Array.from({ length: getTournamentDays() }).map((_, i) => (
                            <th key={`h-r${i}`} className="px-4 py-4 text-center">R{i + 1}</th>
                          ))}
                          <th className="px-4 py-4 text-center">HOLES</th>
                          <th className="px-4 py-4 text-center">{leaderboardSortBy === "NET" ? "TOTAL NET" : "TOTAL GROSS"}</th>
                          <th className="px-4 py-4 text-center">HCP</th>
                          <th className="px-4 py-4 text-center">TO PAR</th>
                          <th className="px-6 py-4 text-center">STATUS</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#E1EFE5]/60 bg-white">
                        {Array.from({ length: 6 }).map((_, i) => (
                          <tr key={`sk-${i}`}>
                            <td className="px-6 py-4"><Skeleton className="w-8 h-8 rounded-lg mx-auto" /></td>
                            <td className="px-6 py-4">
                              <div className="flex items-center gap-3">
                                <Skeleton className="w-10 h-10 rounded-full" />
                                <div className="space-y-1.5">
                                  <Skeleton className="h-4 w-36" />
                                  <Skeleton className="h-3 w-28" />
                                </div>
                              </div>
                            </td>
                            <td className="px-6 py-4"><Skeleton className="h-6 w-20 rounded-lg mx-auto" /></td>
                            {getTournamentDays() > 1 && Array.from({ length: getTournamentDays() }).map((_, j) => (
                              <td key={`sk-r${j}`} className="px-4 py-4"><Skeleton className="h-4 w-7 mx-auto" /></td>
                            ))}
                            <td className="px-4 py-4"><Skeleton className="h-4 w-8 mx-auto" /></td>
                            <td className="px-4 py-4"><Skeleton className="h-4 w-10 mx-auto" /></td>
                            <td className="px-4 py-4"><Skeleton className="h-6 w-12 rounded-lg mx-auto" /></td>
                            <td className="px-4 py-4"><Skeleton className="h-4 w-8 mx-auto" /></td>
                            <td className="px-6 py-4"><Skeleton className="h-6 w-20 rounded-full mx-auto" /></td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              ) : (() => {
                const q = leaderboardSearch.trim().toLowerCase();
                const filteredData = leaderboardData.filter(entry => {
                  if (q) {
                    const matchesSearch = entry.user.firstName?.toLowerCase().includes(q) ||
                      entry.user.lastName?.toLowerCase().includes(q) ||
                      entry.user.email?.toLowerCase().includes(q) ||
                      `${entry.user.firstName} ${entry.user.lastName}`.toLowerCase().includes(q);
                    if (!matchesSearch) return false;
                  }
                    if (String(entry.user?.gender || "MALE").toUpperCase() !== leaderboardGenderFilter) return false;
                    if (leaderboardCategoryFilter && !matchesTournamentDivision(entry, leaderboardCategoryFilter)) return false;
                    if (!matchesAmateurCategory(entry)) return false;
                    return true;
                  });

                if (filteredData.length === 0 && !q) {
                  return (
                    <EmptyState
                      icon={Trophy}
                      title="No Leaderboard Data"
                      description={`No ${leaderboardGenderFilter === "FEMALE" ? "female" : "male"} scores have been recorded for this tournament yet.`}
                    />
                  );
                }

                if (filteredData.length === 0 && q) {
                  return (
                    <div className="bg-white p-16 text-center">
                      <Trophy className="w-12 h-12 text-slate-300 mx-auto mb-4" />
                      <h3 className="text-[15px] font-semibold text-[#0F172A]">No players found</h3>
                      <p className="text-[14px] text-[#64748B] mt-1">We couldn&apos;t find anyone matching &quot;{leaderboardSearch}&quot;</p>
                    </div>
                  );
                }

                const allPositions = computeLeaderboardPositions(filteredData, leaderboardSortBy);
                const pageOffset = isAutoScrolling ? 0 : (leaderboardPage - 1) * leaderboardPerPage;
                const visibleRows = isAutoScrolling
                  ? filteredData
                  : filteredData.slice(pageOffset, leaderboardPage * leaderboardPerPage);

                return (
                  <div className="overflow-hidden">
                    <div
                      ref={leaderboardScrollRef}
                      onMouseEnter={() => { isHoveringLeaderboardRef.current = true; }}
                      onMouseLeave={() => { isHoveringLeaderboardRef.current = false; }}
                      className={cn("overflow-x-auto", isAutoScrolling && "max-h-[620px] overflow-y-auto")}
                    >
                      <table className="w-full text-left border-collapse">
                        <thead className={cn(isAutoScrolling && "sticky top-0 z-10")}>
                          <tr className="bg-[#FAFCFB] border-b border-[#E1EFE5] text-[12px] font-medium text-[#94A3B8] uppercase tracking-[0.14em]">
                            <th className="px-6 py-4 w-16 text-center">POS</th>
                            <th className="px-6 py-4">PLAYER</th>
                            <th className="px-6 py-4 text-center">DIVISION</th>
                            {getTournamentDays() > 1 && Array.from({ length: getTournamentDays() }).map((_, i) => (
                              <th key={`h-r${i}`} className="px-4 py-4 text-center">R{i + 1}</th>
                            ))}
                            <th className="px-4 py-4 text-center">THRU</th>
                            <th className="px-4 py-4 text-center">{leaderboardSortBy === "NET" ? "TOTAL NET" : "TOTAL GROSS"}</th>
                            <th className="px-4 py-4 text-center">HCP</th>
                            <th className="px-4 py-4 text-center">TO PAR</th>
                            <th className="px-6 py-4 text-center">STATUS</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-[#E1EFE5]/60 bg-white">
                          {visibleRows.map((entry, index, array) => {
                            const posInfo = allPositions[pageOffset + index] || { rankNum: pageOffset + index + 1, isTied: false, label: String(pageOffset + index + 1) };
                            const rank = posInfo.rankNum ?? (pageOffset + index + 1);
                            const isFirstMissedCut = entry.madeCut === false && (index === 0 || array[index - 1].madeCut !== false);
                            const isProjectedMissedCut = Boolean(projectedCutInfo?.missedIds.has(entry.user.id));
                            const isFirstProjectedMissedCut =
                              isProjectedMissedCut &&
                              (index === 0 || !projectedCutInfo?.missedIds.has(array[index - 1].user.id));
                            const initials = `${(entry.user.firstName || "").charAt(0)}${(entry.user.lastName || "").charAt(0)}`.toUpperCase() || "PL";
                            const displayTotal = leaderboardSortBy === "NET" ? entry.netStrokes : entry.grossStrokes;
                            return (
                              <React.Fragment key={entry.user.id}>
                                {isFirstMissedCut && (
                                  <tr>
                                    <td colSpan={20} className="px-0 py-0 bg-[#FAFCFB]">
                                      <div className="flex items-center justify-center py-3 border-y-2 border-dashed border-rose-300">
                                        <div className="flex items-center gap-2 bg-white px-4 py-1.5 rounded-full shadow-2xs border border-rose-200">
                                          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="text-rose-500"><circle cx="6" cy="6" r="3" /><circle cx="6" cy="18" r="3" /><line x1="20" y1="4" x2="8.12" y2="15.88" /><line x1="14.47" y1="14.48" x2="20" y2="20" /><line x1="8.12" y1="8.12" x2="12" y2="12" /></svg>
                                          <span className="text-[11px] font-semibold text-rose-600 uppercase tracking-[0.14em]">Cut Line</span>
                                        </div>
                                      </div>
                                    </td>
                                  </tr>
                                )}
                                {!isFirstMissedCut && isFirstProjectedMissedCut && projectedCutInfo && (
                                  <tr>
                                    <td colSpan={20} className="px-0 py-0 bg-amber-50/40">
                                      <div className="flex items-center justify-center py-2.5 border-y-2 border-dashed border-amber-300">
                                        <div className="flex items-center gap-2 bg-white px-4 py-1 rounded-full shadow-2xs border border-amber-200">
                                          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="text-amber-600"><circle cx="6" cy="6" r="3" /><circle cx="6" cy="18" r="3" /><line x1="20" y1="4" x2="8.12" y2="15.88" /><line x1="14.47" y1="14.48" x2="20" y2="20" /><line x1="8.12" y1="8.12" x2="12" y2="12" /></svg>
                                          <span className="text-[11px] font-semibold text-amber-700 uppercase tracking-[0.14em]">
                                            Projected Cut Line · Top {projectedCutInfo.targetCount} &amp; Ties ({projectedCutInfo.thresholdScore})
                                          </span>
                                        </div>
                                      </div>
                                    </td>
                                  </tr>
                                )}
                                <tr
                                  onClick={() => setSelectedScorecardPlayer({ ...entry, rank })}
                                  className="hover:bg-[#F8FBF9] transition-colors group cursor-pointer"
                                  title="Click to view player scorecard"
                                >
                                  <td className="px-6 py-4 text-center">
                                    <div className="flex items-center justify-center">
                                      {entry.status === "DISQUALIFIED" ? (
                                        <span className="text-[11px] font-semibold text-rose-600 bg-rose-50 px-2.5 py-1 rounded-lg uppercase">DQ</span>
                                      ) : entry.madeCut === false ? (
                                        <span className="text-[11px] font-semibold text-rose-600 bg-rose-50 px-2.5 py-1 rounded-lg uppercase">MC</span>
                                      ) : posInfo.rankNum === 1 ? (
                                        <div
                                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-amber-50 text-amber-700 font-semibold text-[13px]"
                                          title={posInfo.isTied ? "Tied for 1st (ordered by USGA/R&A countback)" : "1st Place"}
                                        >
                                          <Trophy className="w-3.5 h-3.5 text-amber-500 shrink-0" />
                                          <span>{posInfo.label}</span>
                                        </div>
                                      ) : posInfo.rankNum === 2 ? (
                                        <div
                                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-slate-100 text-slate-700 font-semibold text-[13px]"
                                          title={posInfo.isTied ? "Tied for 2nd (ordered by USGA/R&A countback)" : "2nd Place"}
                                        >
                                          <Medal className="w-3.5 h-3.5 text-slate-500 shrink-0" />
                                          <span>{posInfo.label}</span>
                                        </div>
                                      ) : posInfo.rankNum === 3 ? (
                                        <div
                                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-orange-50 text-orange-700 font-semibold text-[13px]"
                                          title={posInfo.isTied ? "Tied for 3rd (ordered by USGA/R&A countback)" : "3rd Place"}
                                        >
                                          <Medal className="w-3.5 h-3.5 text-orange-500 shrink-0" />
                                          <span>{posInfo.label}</span>
                                        </div>
                                      ) : (
                                        <span
                                          className={cn(
                                            "text-[14px]",
                                            posInfo.isTied ? "font-semibold text-[#0F172A]" : "font-medium text-[#64748B]"
                                          )}
                                          title={posInfo.isTied ? `Tied for ${posInfo.rankNum} (ordered by USGA/R&A countback)` : undefined}
                                        >
                                          {posInfo.label}
                                        </span>
                                      )}
                                    </div>
                                  </td>
                                  <td className="px-6 py-4">
                                    <div className="flex items-center gap-3.5">
                                      {entry.user.profilePhoto ? (
                                        <div className="w-10 h-10 rounded-full overflow-hidden border border-[#E1EFE5] bg-white shrink-0">
                                          <img
                                            src={entry.user.profilePhoto}
                                            className="w-full h-full object-cover"
                                            alt=""
                                          />
                                        </div>
                                      ) : (
                                        <div className="w-10 h-10 rounded-full bg-[#E8F5ED] text-[#009A60] font-semibold text-[13px] flex items-center justify-center shrink-0">
                                          {initials}
                                        </div>
                                      )}
                                      <div className="min-w-0">
                                        <div className="flex items-center gap-2">
                                          <span className="text-[15px] font-medium text-[#0F172A] group-hover:text-[#009A60] transition-colors truncate">
                                            {formatPlayerName(`${entry.user.firstName || ""} ${entry.user.lastName || ""}`.trim(), entry.user)}
                                          </span>
                                          <span className="inline-flex items-center gap-0.5 px-2 py-0.5 rounded-md text-[11px] font-medium text-[#009A60] bg-[#E8F5ED]/75 group-hover:bg-[#009A60] group-hover:text-white transition-colors shrink-0">
                                            Scorecard ›
                                          </span>
                                        </div>
                                        <div className="text-[12px] text-[#94A3B8] font-normal truncate mt-0.5">
                                          {entry.user.email}
                                        </div>
                                      </div>
                                    </div>
                                  </td>
                                  <td className="px-6 py-4 text-center">
                                    <span className="inline-block text-[11px] font-semibold px-2.5 py-1 rounded-lg bg-slate-100/90 text-[#475569] uppercase tracking-wide whitespace-nowrap">
                                      {entry.division && (GOLF_DIVISIONS as readonly string[]).includes(normalizeTournamentDivisions([entry.division])[0] || "")
                                        ? normalizeTournamentDivisions([entry.division])[0]
                                        : getGolfCategory(entry.user.handicap, entry.user)}
                                    </span>
                                  </td>
                                  {getTournamentDays() > 1 && Array.from({ length: getTournamentDays() }).map((_, i) => {
                                    const day = i + 1;
                                    const isAfterCut = selectedTournament?.enableCut && day > (selectedTournament?.cutAfterRound || 0);
                                    const missedCut = entry.madeCut === false;

                                    if (isAfterCut && missedCut) {
                                      return (
                                        <td key={`r-${i}`} className="px-4 py-4 text-center">
                                          <span className="text-[11px] font-semibold text-rose-600 bg-rose-50 px-2 py-0.5 rounded-lg uppercase" title="Missed Cut">MC</span>
                                        </td>
                                      );
                                    }

                                    return (
                                      <td key={`r-${i}`} className="px-4 py-4 text-center">
                                        <span className="text-[14px] font-normal text-[#0F172A]">{entry.rounds[day] || "—"}</span>
                                      </td>
                                    );
                                  })}
                                  <td className="px-4 py-4 text-center">
                                    {(() => {
                                      const roundHoles = entry.currentRoundHoles ?? (entry.holesCount > 0 ? (entry.holesCount % 18 || 18) : 0);
                                      if (entry.grossStrokes <= 0 || roundHoles <= 0) {
                                        return <span className="text-[14px] font-normal text-[#94A3B8]">—</span>;
                                      }
                                      if (roundHoles >= 18) {
                                        return (
                                          <span
                                            className="inline-flex items-center justify-center text-[13px] font-semibold text-[#009A60] bg-[#E8F5ED] px-2.5 py-0.5 rounded-md"
                                            title={`Finished Round ${entry.latestRound || 1} (18/18 holes)`}
                                          >
                                            F
                                          </span>
                                        );
                                      }
                                      return (
                                        <span className="text-[14px] font-semibold text-[#0F172A]" title={`Playing Hole ${roundHoles}`}>
                                          {roundHoles}
                                        </span>
                                      );
                                    })()}
                                  </td>
                                  <td className="px-4 py-4 text-center">
                                    <div className="flex flex-col items-center justify-center gap-1">
                                      <span className="text-[15px] font-semibold text-[#0F172A]">{displayTotal > 0 ? displayTotal : "—"}</span>
                                      {entry.extraStrokes > 0 && (
                                        <span className="text-[10px] font-semibold text-rose-600 bg-rose-50 px-1.5 py-0.5 rounded-md uppercase whitespace-nowrap" title={`${entry.extraStrokes} Penalty Strokes`}>
                                          +{entry.extraStrokes} Pen
                                        </span>
                                      )}
                                    </div>
                                  </td>
                                  <td className="px-4 py-4 text-center">
                                    <span className="inline-block text-[12px] font-semibold text-indigo-600 bg-indigo-50 px-2.5 py-1 rounded-lg">
                                      {Number(entry.user.handicap || 0).toFixed(1)}
                                    </span>
                                  </td>
                                  <td className="px-4 py-4 text-center">
                                    <span className={cn(
                                      "text-[14px] font-semibold",
                                      entry.toPar < 0 ? "text-[#009A60]" : entry.toPar > 0 ? "text-rose-600" : "text-[#0F172A]"
                                    )}>
                                      {entry.grossStrokes > 0 ? (entry.toPar > 0 ? `+${entry.toPar}` : entry.toPar === 0 ? "E" : entry.toPar) : "—"}
                                    </span>
                                  </td>
                                  <td className="px-6 py-4 text-center">
                                    {entry.status === "DISQUALIFIED" ? (
                                      <span className="inline-block text-[11px] font-semibold bg-rose-50 text-rose-600 px-3 py-1 rounded-full uppercase tracking-wide">DQ</span>
                                    ) : (entry as any).status === "FORFEITED" || (entry as any).status === "WITHDRAWN" ? (
                                      <span className="inline-block text-[11px] font-semibold bg-rose-50 text-rose-600 px-3 py-1 rounded-full uppercase tracking-wide">WD</span>
                                    ) : entry.madeCut === false ? (
                                      <span className="inline-block text-[11px] font-semibold bg-rose-50 text-rose-600 px-3 py-1 rounded-full uppercase tracking-wide whitespace-nowrap">MISSED CUT</span>
                                    ) : isProjectedMissedCut ? (
                                      <span className="inline-block text-[11px] font-semibold bg-amber-50 text-amber-700 border border-amber-200/80 px-3 py-1 rounded-full uppercase tracking-wide whitespace-nowrap" title="Projected to miss cut">PROJ. MC</span>
                                    ) : (entry as any).isInactive || (entry as any).inactiveMins >= 60 || (entry as any).status === "INACTIVE" ? (
                                      <span className="inline-block text-[11px] font-semibold bg-amber-50 text-amber-700 px-3 py-1 rounded-full uppercase tracking-wide whitespace-nowrap" title="Player inactive for over 60 minutes">INACTIVE</span>
                                    ) : entry.grossStrokes > 0 ? (
                                      entry.holesCount >= (18 * getTournamentDays()) || selectedTournament.statusKey === "COMPLETED" ? (
                                        <span className="inline-block text-[11px] font-semibold bg-indigo-50 text-indigo-600 px-3 py-1 rounded-full uppercase tracking-wide">FINISHED</span>
                                      ) : (entry.currentRoundHoles ?? (entry.holesCount % 18 || 18)) >= 18 ? (
                                        <span className="inline-block text-[11px] font-semibold bg-[#E8F5ED] text-[#009A60] px-3 py-1 rounded-full uppercase tracking-wide whitespace-nowrap" title={`Completed Round ${entry.latestRound || 1}`}>THRU F</span>
                                      ) : (
                                        <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold bg-[#DC2626] text-white px-3 py-1 rounded-full uppercase tracking-wide">
                                          <span className="w-1.5 h-1.5 rounded-full bg-white animate-pulse" />
                                          LIVE
                                        </span>
                                      )
                                    ) : (
                                      <span className="inline-block text-[11px] font-semibold bg-slate-100 text-[#64748B] px-3 py-1 rounded-full uppercase tracking-wide whitespace-nowrap">NOT STARTED</span>
                                    )}
                                  </td>
                                </tr>
                              </React.Fragment>
                            );
                          })}
                        </tbody>
                      </table>
                    </div>
                  </div>
                );
              })()}

              {!isAutoScrolling && (() => {
                const q = leaderboardSearch.trim().toLowerCase();
                const filteredData = leaderboardData.filter(entry => {
                  if (q) {
                    const matchesSearch = entry.user.firstName?.toLowerCase().includes(q) ||
                      entry.user.lastName?.toLowerCase().includes(q) ||
                      entry.user.email?.toLowerCase().includes(q) ||
                      `${entry.user.firstName} ${entry.user.lastName}`.toLowerCase().includes(q);
                    if (!matchesSearch) return false;
                  }
                  if (String(entry.user?.gender || "MALE").toUpperCase() !== leaderboardGenderFilter) return false;
                  if (leaderboardCategoryFilter && !matchesTournamentDivision(entry, leaderboardCategoryFilter)) return false;
                  if (!matchesAmateurCategory(entry)) return false;
                  return true;
                });

                if (filteredData.length > 0) {
                  return (
                    <div className="px-6 py-4 border-t border-[#E1EFE5] flex justify-between items-center bg-[#FAFCFB]">
                      <span className="text-[13px] font-normal text-[#64748B]">
                        Showing {Math.min((leaderboardPage - 1) * leaderboardPerPage + 1, filteredData.length)} to {Math.min(leaderboardPage * leaderboardPerPage, filteredData.length)} of {filteredData.length} players
                      </span>
                      <Pagination
                        currentPage={leaderboardPage}
                        totalPages={Math.max(1, Math.ceil(filteredData.length / leaderboardPerPage))}
                        onPageChange={setLeaderboardPage}
                      />
                    </div>
                  );
                }
                return null;
              })()}
            </div>
          )}
        </div>
      </div>

      {/* Helper Modals */}
      <Modal
        isOpen={strokeModalRegistration !== null && strokeModalAction !== null}
        onClose={() => { setStrokeModalRegistration(null); setStrokeModalAction(null); }}
        title={strokeModalAction === "CLEAR" ? "Clear Penalties?" : "Apply Penalty?"}
        footer={
          <>
            <Button variant="outline" onClick={() => { setStrokeModalRegistration(null); setStrokeModalAction(null); }} className="rounded-lg font-normal">
              Cancel
            </Button>
            <Button
              className={cn(
                "rounded-lg font-normal px-8 text-white border",
                strokeModalAction === "CLEAR"
                  ? "bg-gray-800 hover:bg-gray-900 border-gray-900/30"
                  : "bg-red-500 hover:bg-red-650 border-red-650/30"
              )}
              onClick={confirmStrokeAction}
            >
              Confirm
            </Button>
          </>
        }
      >
        <div className="flex flex-col items-center text-center py-4">
          <div className={cn(
            "w-20 h-20 rounded-full flex items-center justify-center mb-6 border",
            strokeModalAction === "CLEAR" ? "bg-amber-50 text-amber-500 border-amber-100" : "bg-red-50 text-red-500 border-red-100"
          )}>
            {strokeModalAction === "CLEAR" ? <RotateCcw className="h-10 w-10" strokeWidth={2.5} /> : <AlertTriangle className="h-10 w-10 animate-bounce" />}
          </div>
          <h4 className="text-[14px] font-normal text-gray-900 mb-2">
            {strokeModalAction === "ADD_1" ? "Add 1-Stroke Penalty?" :
              strokeModalAction === "ADD_2" ? "Add 2-Stroke Penalty?" : "Clear All Penalties?"}
          </h4>
          <p className="text-gray-500 max-w-sm">
            {strokeModalAction === "ADD_1" && `Are you sure you want to add a 1-stroke penalty to ${fullName(strokeModalRegistration?.user?.firstName ?? null, strokeModalRegistration?.user?.lastName ?? null)}?`}
            {strokeModalAction === "ADD_2" && `Are you sure you want to add a 2-stroke penalty to ${fullName(strokeModalRegistration?.user?.firstName ?? null, strokeModalRegistration?.user?.lastName ?? null)}?`}
            {strokeModalAction === "CLEAR" && `Are you sure you want to clear all stroke penalties for ${fullName(strokeModalRegistration?.user?.firstName ?? null, strokeModalRegistration?.user?.lastName ?? null)}?`}
          </p>
        </div>
      </Modal>

      <Modal
        isOpen={isCancelModalOpen}
        onClose={() => setIsCancelModalOpen(false)}
        title="Cancel Tournament?"
        footer={
          <>
            <Button variant="outline" onClick={() => setIsCancelModalOpen(false)} className="rounded-lg font-normal">
              Close
            </Button>
            <Button
              className="rounded-lg font-normal px-8 text-white border bg-red-500 hover:bg-red-650 border-red-650/30"
              onClick={confirmCancel}
              disabled={mutating}
            >
              Yes, Cancel
            </Button>
          </>
        }
      >
        <div className="flex flex-col items-center text-center py-4">
          <div className="w-20 h-20 rounded-full flex items-center justify-center mb-6 bg-amber-50 text-amber-500 border border-amber-100">
            <AlertTriangle className="h-10 w-10 animate-bounce" />
          </div>
          <h4 className="text-[14px] font-normal text-gray-900 mb-2">Cancel Tournament?</h4>
          <p className="text-gray-500 max-w-sm">
            This will set the tournament status to Cancelled. Are you sure you want to cancel {selectedTournament.name}?
          </p>
        </div>
      </Modal>

      <Modal
        isOpen={isDeleteModalOpen}
        onClose={() => setIsDeleteModalOpen(false)}
        title="Delete Tournament Permanently?"
        footer={
          <>
            <Button variant="outline" onClick={() => setIsDeleteModalOpen(false)} className="rounded-lg font-normal">
              Cancel
            </Button>
            <Button
              disabled={deleteConfirmText.trim().toUpperCase() !== "DELETE" || mutating}
              className="bg-red-500 hover:bg-red-600 disabled:bg-red-300 border border-red-600/30 text-white rounded-lg font-normal px-8"
              onClick={confirmDelete}
            >
              Delete
            </Button>
          </>
        }
      >
        <div className="space-y-6">
          <div className="flex flex-col items-center text-center py-2">
            <div className="w-20 h-20 rounded-full flex items-center justify-center mb-6 bg-red-50 text-red-500 border border-red-100">
              <Trash2 className="h-10 w-10 animate-pulse" />
            </div>
            <h4 className="text-[14px] font-normal text-gray-900 mb-2">Delete Tournament Permanently?</h4>
            <p className="text-gray-500 max-w-sm">
              Deleting this tournament will permanently erase all associated rounds, leaderboards, player registrations, and payment records. This action cannot be undone.
            </p>
          </div>

          <div className="space-y-3">
            <Label className="font-medium text-gray-700">
              Type <span className="text-red-600">&quot;DELETE&quot;</span> to confirm:
            </Label>
            <Input
              value={deleteConfirmText}
              onChange={(e) => setDeleteConfirmText(e.target.value)}
              placeholder="DELETE"
              className="rounded-xl border-gray-200 focus:border-red-500 text-[14px]"
            />
          </div>
        </div>
      </Modal>

      <Modal
        isOpen={isDisqualifyModalOpen}
        onClose={() => {
          setIsDisqualifyModalOpen(false);
          setActionRegistration(null);
        }}
        title="Disqualify Player?"
        footer={
          <>
            <Button variant="outline" onClick={() => setIsDisqualifyModalOpen(false)} className="rounded-lg font-normal">
              Cancel
            </Button>
            <Button
              className="rounded-lg font-normal px-8 text-white border bg-amber-500 hover:bg-amber-600 border-amber-600/30"
              onClick={confirmDisqualify}
            >
              Confirm
            </Button>
          </>
        }
      >
        <div className="flex flex-col items-center text-center py-4">
          <div className="w-20 h-20 rounded-full flex items-center justify-center mb-6 bg-amber-50 text-amber-500 border border-amber-100">
            <Ban className="h-10 w-10" />
          </div>
          <h4 className="text-[14px] font-normal text-gray-900 mb-2">Disqualify Player?</h4>
          <p className="text-gray-500 max-w-sm">
            Are you sure you want to disqualify <strong>{actionRegistration ? `${actionRegistration.user?.firstName} ${actionRegistration.user?.lastName}` : "this player"}</strong>?
          </p>
        </div>
      </Modal>

      <Modal
        isOpen={isRemovePlayerModalOpen}
        onClose={() => {
          setIsRemovePlayerModalOpen(false);
          setActionRegistration(null);
        }}
        title={assignedFlight ? "Player Assigned to Flight" : "Remove Player from Tournament?"}
        className="max-w-md"
        footer={
          (selectedTournament?.status === "ONGOING" || selectedTournament?.status === "COMPLETED" || (selectedTournament?.lockedGroupingsDays && selectedTournament.lockedGroupingsDays.length > 0)) ? (
            <>
              <Button variant="outline" onClick={() => setIsRemovePlayerModalOpen(false)} className="rounded-lg font-semibold">
                Cancel
              </Button>
              <Button
                className="rounded-lg font-semibold px-8 text-white border bg-amber-500 hover:bg-amber-600 border-amber-600/30"
                onClick={() => {
                  setIsRemovePlayerModalOpen(false);
                  confirmDisqualify();
                }}
              >
                Disqualify Player
              </Button>
            </>
          ) : (
            <>
              <Button variant="outline" onClick={() => setIsRemovePlayerModalOpen(false)} className="rounded-lg font-semibold">
                Cancel
              </Button>
              <Button
                className="rounded-lg font-semibold px-8 text-white border bg-red-600 hover:bg-red-700 border-red-700/30"
                onClick={confirmRemovePlayer}
              >
                {assignedFlight ? "Remove & Vacate Slot" : "Remove"}
              </Button>
            </>
          )
        }
      >
        <div className="flex flex-col items-center text-center py-4">
          <div className={`w-20 h-20 rounded-full flex items-center justify-center mb-6 ${(selectedTournament?.status === "ONGOING" || selectedTournament?.status === "COMPLETED" || (selectedTournament?.lockedGroupingsDays && selectedTournament.lockedGroupingsDays.length > 0))
            ? "bg-amber-50 text-amber-500 border border-amber-100"
            : assignedFlight
              ? "bg-amber-50 text-amber-600 border border-amber-200"
              : "bg-red-50 text-red-500 border border-red-100"
            }`}>
            {(selectedTournament?.status === "ONGOING" || selectedTournament?.status === "COMPLETED" || (selectedTournament?.lockedGroupingsDays && selectedTournament.lockedGroupingsDays.length > 0)) ? (
              <Ban className="h-10 w-10 text-amber-500" />
            ) : assignedFlight ? (
              <AlertTriangle className="h-10 w-10 text-amber-500" />
            ) : (
              <UserMinus className="h-10 w-10 text-red-500" />
            )}
          </div>
          <h4 className="text-base font-semibold text-gray-900 mb-2">
            {(selectedTournament?.status === "ONGOING" || selectedTournament?.status === "COMPLETED" || (selectedTournament?.lockedGroupingsDays && selectedTournament.lockedGroupingsDays.length > 0))
              ? "Cannot Remove Player"
              : assignedFlight
                ? `Player Assigned to ${assignedFlight.name}`
                : "Remove Player?"}
          </h4>
          <p className="text-sm text-gray-600 max-w-sm">
            {(selectedTournament?.status === "ONGOING" || selectedTournament?.status === "COMPLETED" || (selectedTournament?.lockedGroupingsDays && selectedTournament.lockedGroupingsDays.length > 0)) ? (
              <>
                The tournament has already started. You cannot completely remove players from an ongoing tournament. Please use the <strong className="font-semibold text-gray-900">Disqualify</strong> button instead.
              </>
            ) : assignedFlight ? (
              <>
                <strong className="font-semibold text-gray-900">{actionRegistration ? `${actionRegistration.user?.firstName} ${actionRegistration.user?.lastName}` : "This player"}</strong> has already been assigned to <strong className="font-semibold text-gray-900">{assignedFlight.name}</strong>.
                <br /><br />
                Removing them will remove them from the tournament and leave an <strong className="font-semibold text-gray-900">empty slot</strong> in <strong className="font-semibold text-gray-900">{assignedFlight.name}</strong>. Are you sure you want to proceed?
              </>
            ) : (
              <>
                Are you sure you want to permanently remove <strong className="font-semibold text-gray-900">{actionRegistration ? `${actionRegistration.user?.firstName} ${actionRegistration.user?.lastName}` : "this player"}</strong> from the tournament?
              </>
            )}
          </p>
        </div>
      </Modal>

      <Modal
        isOpen={isEnablePlayerModalOpen}
        onClose={() => {
          setIsEnablePlayerModalOpen(false);
          setActionRegistration(null);
        }}
        title="Re-enable Player?"
        footer={
          <>
            <Button variant="outline" onClick={() => setIsEnablePlayerModalOpen(false)} className="rounded-lg font-normal">
              Cancel
            </Button>
            <Button
              className="rounded-lg font-normal px-8 text-white border bg-openclub-700 hover:bg-openclub-800 border-openclub-800/30"
              onClick={confirmEnablePlayer}
            >
              Enable
            </Button>
          </>
        }
      >
        <div className="flex flex-col items-center text-center py-4">
          <div className="w-20 h-20 rounded-full flex items-center justify-center mb-6 bg-emerald-50 text-openclub-700 border border-emerald-100">
            <CheckCircle2 className="h-10 w-10 animate-bounce" />
          </div>
          <h4 className="text-[14px] font-normal text-gray-900 mb-2">Re-enable Player?</h4>
          <p className="text-gray-500 max-w-sm">
            Are you sure you want to re-enable <strong>{actionRegistration ? `${actionRegistration.user?.firstName} ${actionRegistration.user?.lastName}` : "this player"}</strong>?
          </p>
        </div>
      </Modal>

      <Modal
        isOpen={isResetGroupingsModalOpen}
        onClose={() => setIsResetGroupingsModalOpen(false)}
        title={selectedTournament?.startType === 'SHOTGUN' ? "Reset All Holes & Start Times?" : "Reset All Flights & Tee Times?"}
        footer={
          <>
            <Button variant="outline" onClick={() => setIsResetGroupingsModalOpen(false)} className="rounded-lg font-normal">
              Cancel
            </Button>
            <Button
              className="rounded-lg font-normal px-8 text-white border bg-red-500 hover:bg-red-600 border-red-600/30"
              onClick={confirmResetGroupings}
            >
              Yes, Reset All
            </Button>
          </>
        }
      >
        <div className="flex flex-col items-center text-center py-4">
          <div className="w-20 h-20 rounded-full flex items-center justify-center mb-6 bg-red-50 text-red-500 border border-red-100">
            <RefreshCcw className="h-10 w-10 animate-spin" style={{ animationDuration: '3s' }} />
          </div>
          <h4 className="text-[14px] font-normal text-gray-900 mb-2">{selectedTournament?.startType === 'SHOTGUN' ? 'Reset Holes & Start Times?' : 'Reset Flights & Tee Times?'}</h4>
          <p className="text-gray-500 max-w-sm">
            Are you sure you want to reset all groupings for Day {selectedDay}? This will delete all groups and mark all players as unassigned.
          </p>
        </div>
      </Modal>

      {/* Waitlist Approve Modal */}
      <Modal
        isOpen={isApproveWaitlistModalOpen}
        onClose={() => setIsApproveWaitlistModalOpen(false)}
        title={(selectedTournament?.status === "ONGOING" || selectedTournament?.status === "COMPLETED" || (selectedTournament?.lockedGroupingsDays && selectedTournament.lockedGroupingsDays.length > 0)) ? "Action Restricted" : (selectedWaitlistIds.length > 1 ? "Approve Players?" : "Approve Player?")}
        footer={
          <>
            <Button variant="outline" onClick={() => setIsApproveWaitlistModalOpen(false)} className="rounded-lg font-normal">
              {(selectedTournament?.status === "ONGOING" || selectedTournament?.status === "COMPLETED" || (selectedTournament?.lockedGroupingsDays && selectedTournament.lockedGroupingsDays.length > 0)) ? "Close" : "Cancel"}
            </Button>
            {!(selectedTournament?.status === "ONGOING" || selectedTournament?.status === "COMPLETED" || (selectedTournament?.lockedGroupingsDays && selectedTournament.lockedGroupingsDays.length > 0)) && (
              <Button
                className="rounded-lg font-normal px-8 text-white border bg-openclub-700 hover:bg-openclub-800 border-openclub-800/30"
                onClick={() => handleApproveWaitlist(selectedWaitlistIds)}
                disabled={waitlistActionId === "processing"}
              >
                {waitlistActionId === "processing" ? <Loader2 className="w-4 h-4 animate-spin mr-2" /> : null}
                Approve
              </Button>
            )}
          </>
        }
      >
        <div className="flex flex-col items-center text-center py-4">
          {(selectedTournament?.status === "ONGOING" || selectedTournament?.status === "COMPLETED" || (selectedTournament?.lockedGroupingsDays && selectedTournament.lockedGroupingsDays.length > 0)) ? (
            <>
              <div className="w-20 h-20 rounded-full flex items-center justify-center mb-6 bg-red-50 text-red-500 border border-red-100">
                <Ban className="h-10 w-10" />
              </div>
              <h4 className="text-[14px] font-normal text-gray-900 mb-2">Tournament In Progress</h4>
              <p className="text-gray-500 max-w-sm">
                Cannot approve waitlist. The tournament has already started.
              </p>
            </>
          ) : (
            <>
              <div className="w-20 h-20 rounded-full flex items-center justify-center mb-6 bg-emerald-50 text-openclub-700 border border-emerald-100">
                <CheckCircle2 className="h-10 w-10" />
              </div>
              <h4 className="text-[14px] font-normal text-gray-900 mb-2">
                Approve {selectedWaitlistIds.length > 1 ? `${selectedWaitlistIds.length} Players` : "Player"}?
              </h4>
              <p className="text-gray-500 max-w-sm">
                Are you sure you want to approve {selectedWaitlistIds.length > 1 ? "these players" : "this player"} from the waitlist? This will move them to the registered players list.
              </p>
            </>
          )}
        </div>
      </Modal>

      {/* Waitlist Remove Modal */}
      <Modal
        isOpen={isRemoveWaitlistModalOpen}
        onClose={() => setIsRemoveWaitlistModalOpen(false)}
        title={selectedWaitlistIds.length > 1 ? "Remove Players?" : "Remove Player?"}
        footer={
          <>
            <Button variant="outline" onClick={() => setIsRemoveWaitlistModalOpen(false)} className="rounded-lg font-normal">
              Cancel
            </Button>
            <Button
              className="rounded-lg font-normal px-8 text-white border bg-red-500 hover:bg-red-600 border-red-600/30"
              onClick={() => handleRemoveWaitlist(selectedWaitlistIds)}
              disabled={waitlistActionId === "processing"}
            >
              {waitlistActionId === "processing" ? <Loader2 className="w-4 h-4 animate-spin mr-2" /> : null}
              Remove
            </Button>
          </>
        }
      >
        <div className="flex flex-col items-center text-center py-4">
          <div className="w-20 h-20 rounded-full flex items-center justify-center mb-6 bg-red-50 text-red-500 border border-red-100">
            <Trash2 className="h-10 w-10" />
          </div>
          <h4 className="text-[14px] font-normal text-gray-900 mb-2">
            Remove {selectedWaitlistIds.length > 1 ? `${selectedWaitlistIds.length} Players` : "Player"}?
          </h4>
          <p className="text-gray-500 max-w-sm">
            Are you sure you want to remove {selectedWaitlistIds.length > 1 ? "these players" : "this player"} from the waitlist? This action cannot be undone.
          </p>
        </div>
      </Modal>

      {/* Auto Tee Rule Selection Modal */}
      <Modal
        isOpen={isGroupingRulesModalOpen}
        onClose={() => setIsGroupingRulesModalOpen(false)}
        title="Select Auto Tee Rule"
        className="max-w-2xl"
      >
        <div className="space-y-4 pt-2">
          {/* Encapsulated Grouping Rules Card */}
          <div className="bg-[#f5faf6] rounded-xl border border-[#e1efe5] p-4 space-y-3">
            <div className="flex items-center gap-3 pb-3 border-b border-[#e1efe5]">
              <div className="w-8 h-8 rounded-full bg-emerald-100/80 text-[#15803D] flex items-center justify-center shrink-0">
                <SlidersHorizontal className="w-4 h-4" />
              </div>
              <div>
                <h4 className="text-base font-semibold text-gray-900 leading-snug">Grouping & Flight Rules</h4>
                <p className="text-xs text-gray-500 font-normal">Choose the algorithm to automatically distribute players into flights</p>
              </div>
            </div>

            <div className="space-y-2.5 max-h-[50vh] overflow-y-auto custom-scrollbar pr-1">
              {[
                { value: "RANDOM", label: "Random Grouping", desc: "Mixes all players randomly. Great for fun and social games.", icon: Shuffle },
                { value: "CATEGORY_RANDOM", label: "Category Balanced", desc: "Evenly spreads top players and amateurs across flights so every group has a fair, balanced mix of skill levels.", icon: SlidersHorizontal },
                { value: "LEADERBOARD_REVERSE_GROSS", label: "Leaderboard Reversed", desc: "Leaders tee off last: Best performers from previous rounds play in the final flights so the champions finish last. (Day 2+ only).", disabled: selectedDay === 1, icon: ArrowUp },
              ].map((rule) => {
                const Icon = rule.icon;
                return (
                  <button
                    key={rule.value}
                    disabled={rule.disabled}
                    onClick={() => setSelectedAutoTeeRule(rule.value)}
                    className={`relative w-full text-left p-3.5 rounded-xl border-2 transition-all duration-200 disabled:opacity-50 disabled:cursor-not-allowed ${selectedAutoTeeRule === rule.value
                      ? "border-[#15803D] bg-white shadow-sm"
                      : "border-[#e1efe5] bg-white/70 hover:bg-white"
                      }`}
                  >
                    <div className="flex items-start gap-3">
                      <div className={`mt-0.5 p-1.5 flex-shrink-0 rounded-lg ${selectedAutoTeeRule === rule.value ? "bg-[#15803D] text-white" : "bg-[#f5faf6] text-zinc-500 border border-[#e1efe5]"}`}>
                        <Icon className="w-4 h-4" />
                      </div>
                      <div>
                        <h5 className={`text-[14px] font-medium ${selectedAutoTeeRule === rule.value ? "text-zinc-900" : "text-zinc-800"}`}>{rule.label}</h5>
                        <p className="text-[12px] text-zinc-500 mt-0.5 leading-relaxed pr-6">
                          {rule.desc}
                        </p>
                      </div>
                    </div>
                    {selectedAutoTeeRule === rule.value && (
                      <div className="absolute top-3.5 right-3.5">
                        <CheckCircle2 className="w-4 h-4 text-[#15803D]" />
                      </div>
                    )}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="flex justify-end items-center gap-3 pt-3 border-t border-gray-100">
            <Button
              variant="outline"
              onClick={() => setIsGroupingRulesModalOpen(false)}
              className="h-10 rounded-xl text-xs font-medium px-4"
            >
              Cancel
            </Button>
            <Button
              disabled={!selectedAutoTeeRule}
              onClick={async () => {
                const val = selectedAutoTeeRule as any;
                if (!val) return;
                setIsGroupingRulesModalOpen(false);
                if (selectedDay > 1 && !selectedTournament?.lockedGroupingsDays?.includes(selectedDay - 1)) {
                  if (tournamentId) {
                    setIsCheckingPreviousDay(true);
                    try {
                      const prevData = await getGroupings(tournamentId, selectedDay - 1);
                      if (prevData && prevData.unassigned.length > 0) {
                        setIsUngroupedPlayersModalOpen(true);
                        return;
                      }
                    } catch (err) {
                      toast.error("Failed to verify previous day's groupings");
                      return;
                    } finally {
                      setIsCheckingPreviousDay(false);
                    }
                  }
                  setPendingGroupingRule(val);
                  setIsDayLockModalOpen(true);
                } else {
                  if (groupingsData?.groups && groupingsData.groups.length > 0 && groupingsData.rule && groupingsData.rule !== 'MANUAL_EMPTY' && groupingsData.rule !== val) {
                    setPendingGroupingRule(val);
                    setIsAppendGroupingsModalOpen(true);
                  } else {
                    handleGenerateGroupings(val);
                  }
                }
              }}
              className="h-10 rounded-xl bg-[#15803D] hover:bg-[#116731] text-white text-xs font-medium px-5 shadow-sm disabled:bg-slate-100 disabled:text-gray-400 disabled:cursor-not-allowed"
            >
              Confirm Selection
            </Button>
          </div>
        </div>
      </Modal>

      {/* Publish Email Prototype Modal */}
      <Modal
        isOpen={isPublishEmailModalOpen}
        onClose={() => !groupingsGenerating && setIsPublishEmailModalOpen(false)}
        title={selectedTournament?.startType === 'SHOTGUN' ? `Send Day ${selectedDay} Hole Assignments` : `Send Day ${selectedDay} Flights & Tee Times`}
        className="max-w-xl"
      >
        <div className="space-y-6 pt-4">
          <p className="text-[14px] text-gray-600">
            This will send an email to all assigned players with their specific grouping and tee time information. Review the email prototype below before publishing.
          </p>

          <div className="bg-[#fafafa] border border-[#e1efe5] rounded-xl p-5 shadow-sm space-y-4">
            <div className="border-b border-[#e1efe5] pb-3 mb-3">
              <p className="text-[12px] text-gray-500 font-normal">From: <span className="text-gray-900">Openclub Golf &lt;no-reply@openclubos.com&gt;</span></p>
              <p className="text-[12px] text-gray-500 font-normal mt-1">Subject: <span className="text-gray-900 font-normal">Your Tee Time for Day {selectedDay} - {selectedTournament?.name}</span></p>
            </div>

            <div className="space-y-3">
              <h2 className="text-[18px] font-normal text-gray-900">{selectedTournament?.name}</h2>
              <p className="text-[14px] text-gray-700">Hi [Player First Name],</p>
              <p className="text-[14px] text-gray-700">
                Your tee time and grouping for Day {selectedDay} has been assigned. Please see the details below:
              </p>

              <div className="bg-[#f4fdf8] border border-[#e1efe5] rounded-lg p-4 my-4">
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <p className="text-[11px] text-gray-500 capitalize tracking-wider font-normal">Tee Time</p>
                    <p className="text-[16px] font-normal text-openclub-800">[Player Tee Time]</p>
                  </div>
                  <div>
                    <p className="text-[11px] text-gray-500 uppercase tracking-wider font-normal">Flight</p>
                    <p className="text-[16px] font-normal text-gray-900">[Player Flight Name]</p>
                  </div>
                </div>
              </div>

              <p className="text-[14px] text-gray-700">
                Please ensure you arrive at least 30 minutes before your tee time.
              </p>

              <div className="pt-4 mt-4 border-t border-[#e1efe5]">
                <p className="text-[12px] text-gray-500">
                  Powered by Openclub Golf
                </p>
              </div>
            </div>
          </div>

          <div className="flex justify-end gap-3 pt-4 border-t border-[#e1efe5]">
            <Button
              variant="outline"
              onClick={() => setIsPublishEmailModalOpen(false)}
              disabled={groupingsGenerating}
              className="rounded-xl"
            >
              Cancel
            </Button>
            <Button
              onClick={confirmPublishGroupingsEmail}
              disabled={groupingsGenerating}
              className="bg-openclub-800 hover:bg-emerald-700 text-white rounded-xl gap-2 font-normal shadow-sm"
            >
              {groupingsGenerating && <Loader2 className="w-4 h-4 animate-spin" />}
              Send Emails to {groupingsData?.groups.reduce((acc, g) => acc + g.registrations.length, 0)} Players
            </Button>
          </div>
        </div>
      </Modal>

      {/* Day Lock Modal */}
      <Modal
        isOpen={isDayLockModalOpen}
        onClose={() => setIsDayLockModalOpen(false)}
        title={selectedTournament?.startType === 'SHOTGUN' ? "Holes & Start Times Not Locked" : "Flights & Tee Times Not Locked"}
        footer={
          <>
            <Button
              variant="outline"
              onClick={() => setIsDayLockModalOpen(false)}
              className="rounded-lg font-normal"
              disabled={mutating}
            >
              Cancel
            </Button>
            <Button
              onClick={async () => {
                if (!selectedTournament) return;
                setMutating(true);
                const prevDay = selectedDay > 1 ? selectedDay - 1 : 1;
                const currentLocks = selectedTournament.lockedGroupingsDays || [];
                const newLocks = Array.from(new Set([...currentLocks, prevDay]));
                try {
                  const data = await updateTournament(selectedTournament.id, { lockedGroupingsDays: newLocks });
                  setSelectedTournament(data);
                  toast.success(`Day ${prevDay} groupings irreversibly locked`);
                  setIsDayLockModalOpen(false);
                  if (pendingGroupingRule) {
                    handleGenerateGroupings(pendingGroupingRule);
                    setPendingGroupingRule(null);
                  }
                } catch (err) {
                  toast.error("Failed to lock groupings");
                } finally {
                  setMutating(false);
                }
              }}
              className="rounded-lg font-normal px-8 text-white border bg-amber-500 hover:bg-amber-600 border-amber-650/30"
              disabled={mutating}
            >
              {mutating ? "Locking..." : `Lock Day ${selectedDay > 1 ? selectedDay - 1 : 1}`}
            </Button>
          </>
        }
      >
        <div className="flex flex-col items-center text-center py-4">
          <div className="w-20 h-20 rounded-full flex items-center justify-center mb-6 bg-amber-50 text-amber-500 border border-amber-100">
            <Lock className="h-10 w-10" />
          </div>
          <h4 className="text-[14px] font-normal text-gray-900 mb-2">Day {selectedDay > 1 ? selectedDay - 1 : 1} is not Locked</h4>
          <p className="text-gray-500 max-w-sm">
            You must <span className="font-normal text-gray-700 capitalize">finalize</span> and <span className="font-normal text-gray-700 uppercase">irreversibly lock</span> groupings for Day {selectedDay > 1 ? selectedDay - 1 : 1} before generating Day {selectedDay} groupings.
          </p>
        </div>
      </Modal>

      {/* Append Groupings Modal */}
      <Modal
        isOpen={isAppendGroupingsModalOpen}
        onClose={() => setIsAppendGroupingsModalOpen(false)}
        title="Group Remaining Players"
        footer={
          <>
            <Button
              variant="outline"
              onClick={() => {
                setIsAppendGroupingsModalOpen(false);
                setPendingGroupingRule(null);
              }}
              className="rounded-lg font-normal"
            >
              Cancel
            </Button>
            <Button
              onClick={() => {
                if (pendingGroupingRule) {
                  handleGenerateGroupings(pendingGroupingRule);
                }
                setIsAppendGroupingsModalOpen(false);
                setPendingGroupingRule(null);
              }}
              className="rounded-lg font-normal px-8 text-white bg-openclub-800 hover:bg-emerald-700 shadow-sm"
            >
              Proceed
            </Button>
          </>
        }
      >
        <div className="flex flex-col items-center text-center py-4">
          <div className="w-20 h-20 rounded-full flex items-center justify-center mb-6 bg-blue-50 text-blue-500 border border-blue-100">
            <Users className="h-10 w-10" />
          </div>
          <h4 className="text-[14px] font-medium text-gray-900 mb-2">Append to Existing Flights</h4>
          <p className="text-gray-500 max-w-sm">
            You already have existing flights. This action will only apply the selected rule to the <span className="font-semibold text-gray-900">{groupingsData?.unassigned?.length || 0}</span> unassigned players and append them as new flights, preserving your existing groupings.
          </p>
        </div>
      </Modal>

      {/* Ungrouped Players Modal */}
      <Modal
        isOpen={isUngroupedPlayersModalOpen}
        onClose={() => setIsUngroupedPlayersModalOpen(false)}
        title={selectedTournament?.startType === 'SHOTGUN' ? "Incomplete Holes & Start Times" : "Incomplete Flights & Tee Times"}
        footer={
          <>
            <Button
              variant="outline"
              onClick={() => setIsUngroupedPlayersModalOpen(false)}
              className="rounded-lg font-normal"
            >
              Cancel
            </Button>
            <Button
              onClick={() => {
                setIsUngroupedPlayersModalOpen(false);
                setSelectedDay(selectedDay > 1 ? selectedDay - 1 : 1);
              }}
              className="rounded-lg font-normal px-8 text-white border bg-red-500 hover:bg-red-600 border-red-650/30"
            >
              Go to Day {selectedDay > 1 ? selectedDay - 1 : 1}
            </Button>
          </>
        }
      >
        <div className="flex flex-col items-center text-center py-4">
          <div className="w-20 h-20 rounded-full flex items-center justify-center mb-6 bg-red-50 text-red-500 border border-red-100">
            <AlertTriangle className="h-10 w-10" />
          </div>
          <h4 className="text-[14px] font-normal text-gray-900 mb-2">Incomplete Day {selectedDay > 1 ? selectedDay - 1 : 1}</h4>
          <p className="text-gray-500 max-w-sm">
            All players for Day {selectedDay > 1 ? selectedDay - 1 : 1} have not been grouped yet. You <span className="font-normal text-gray-700 uppercase">cannot lock</span> Day {selectedDay > 1 ? selectedDay - 1 : 1} or <span className="font-normal text-gray-700 uppercase">generate</span> Day {selectedDay} groupings until all players are assigned a Flight and Tee time.
          </p>
        </div>
      </Modal>

      <ApplyCutModal
        isOpen={showCutModal}
        onClose={() => !applyingCut && setShowCutModal(false)}
        tournament={selectedTournament}
        leaderboardData={leaderboardData}
        leaderboardSortBy={leaderboardSortBy}
        applyingCut={applyingCut}
        onConfirm={(cuts) => handleApplyCut(cuts)}
      />

      <PlayerScorecardModal
        isOpen={Boolean(selectedScorecardPlayer)}
        onClose={() => setSelectedScorecardPlayer(null)}
        player={selectedScorecardPlayer}
        tournamentName={selectedTournament.name}
        totalDays={getTournamentDays()}
        scoringType={leaderboardSortBy}
      />
    </div>
  );
}


const getCategoryColor = (category: string) => {
  switch (category) {
    case 'Men': return 'bg-blue-100 text-blue-800 border-blue-200';
    case 'Women': return 'bg-pink-100 text-pink-800 border-pink-200';
    case 'Seniors': return 'bg-purple-100 text-purple-800 border-purple-200';
    case 'Juniors': return 'bg-green-100 text-green-800 border-green-200';
    default: return 'bg-gray-100 text-gray-800 border-gray-200';
  }
};

export function LeaderboardWorkspace({ role }: { role: LeaderboardRole }) {
  return (
    <Suspense fallback={null}>
      <LeaderboardWorkspaceInner role={role} />
    </Suspense>
  );
}