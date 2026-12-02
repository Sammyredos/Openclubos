"use client";

import { useDebounce } from "@/hooks/use-debounce";
import React, { useState, useEffect, Suspense, useMemo } from "react";
import { PenalizeActionDropdown } from "@/components/penalize-action-dropdown";
import { motion, AnimatePresence } from "framer-motion";
import NextLink from "next/link";
import { useRouter, useParams, useSearchParams, usePathname } from "next/navigation";
import {
  Trophy,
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
  UserCog,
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
  MessageCircle,
  Copy,
  Phone,
  ClipboardList,
  Printer,
  QrCode,
  FileSpreadsheet,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input, SearchableSelect } from "@/components/ui/input";
import { FilterSelect } from "@/components/ui/filter-select";
import { Skeleton } from "@/components/ui/skeleton";
import { cn, formatWithCommas, subscribeAdminEvents, broadcastAdminEvent, getGolfCategory, formatTeeTime, formatTitleCase, formatDateRange, formatTournamentFee, formatRegistrationCode, formatPlayerName, GOLF_DIVISIONS, normalizeTournamentDivisions } from "@/lib/utils";
import { Pagination } from "@/components/ui/pagination";
import { Label } from "@/components/ui/label";
import { Modal } from "@/components/ui/modal";
import { ActionModal } from "@/components/ui/action-modal";
import { ApplyCutModal } from "@/components/tournaments/ApplyCutModal";
import { TvSponsorsModal } from "@/components/tournaments/TvSponsorsModal";
import {
  FlagIcon as SolidFlag,
  MapPinIcon as SolidMapPin,
  CalendarDaysIcon as SolidCalendar,
  GlobeAltIcon as SolidGlobe,
  PaperAirplaneIcon as SolidSend,
  ArrowDownTrayIcon as SolidDownload,
  LinkIcon as SolidLink,
  ClockIcon as SolidClock,
  UserPlusIcon as SolidUserPlus,
  LockClosedIcon as SolidLock,
  UsersIcon as SolidUsers,
  SparklesIcon as SolidSparkles,
  ArrowPathIcon as SolidRefresh,
  ShieldCheckIcon as SolidShieldCheck,
  ExclamationTriangleIcon as SolidExclamationTriangle,
  CheckCircleIcon as SolidCheckCircle,
  TrophyIcon as SolidTrophy,
  StarIcon as SolidStar,
  TvIcon as SolidTv,
} from "@heroicons/react/24/solid";
import { Badge } from "@/components/ui/badge";
import { EmptyState } from "@/components/ui/empty-state";
import { PlayerActionDropdown } from "@/components/player-action-dropdown";
import { HandicapIneligibleModal } from "@/components/handicap-ineligible-modal";
import { AutoTeeRuleModal } from "@/components/tournaments/auto-tee-rule-modal";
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
  publishGroupingsWhatsApp,
  applyCut,
  type GroupingData,
  type GroupingItem,
  type GroupingPlayer,
} from "@/lib/api/tournaments";
import { getTournamentScores } from "@/lib/api/scores";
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
  overrideRegistrationPaymentStatus,
  type RegistrationListItem,
  type InvitePlayerInput,
} from "@/lib/api/registrations";
import { toast } from "sonner";
import { FloatingMenu } from "@/components/ui/floating-menu";

import {
  type TournamentStatus,
  type TournamentRow,
  STATUS_META,
  VISIBILITY_META,
  formatPlayers,
  formatNaira,
  fullName,
} from "@/lib/tournament-shared";


import { RegisteredPlayersTab } from "./tabs/RegisteredPlayersTab";
import { InvitePlayerTab } from "./tabs/InvitePlayerTab";
import { QuickRegisterTab } from "./tabs/QuickRegisterTab";
import { WaitlistTab } from "./tabs/WaitlistTab";
import { FlightsTab } from "./tabs/FlightsTab";
import { CommitteeActionsTab } from "./tabs/CommitteeActionsTab";

const TABS = [
  { id: "players", label: "Registered Players", icon: SolidUsers },
  { id: "register", label: "Quick Player Registration", icon: SolidUserPlus },
  { id: "invite", label: "Add & Invite", icon: SolidSend },
  { id: "waitlist", label: "Waitlisted Players", icon: SolidClock },
  { id: "groupings", label: "Flights & Tee Times", icon: SolidCalendar },
  { id: "penalize", label: "Committee Actions", icon: SolidShieldCheck },
] as const;

type TabId = typeof TABS[number]["id"];


const CLIENT_REGISTRATIONS_MAX = 250;

export type TournamentDetailRole = "SUPER_ADMIN" | "ORGANIZER";

function TournamentDetailWorkspaceInner({ role }: { role: TournamentDetailRole }) {
  const isSuperAdmin = role === "SUPER_ADMIN";
  const basePath = isSuperAdmin ? "/super-admin" : "/organizer-admin";
  const visibleTabs = isSuperAdmin ? TABS : TABS.filter((t) => t.id !== "register");
  const params = useParams();
  const tournamentId = params.id as string;
  const router = useRouter();
  const searchParams = useSearchParams();
  const pathname = usePathname();

  // Tab Sync with search parameters
  const activeTab = (searchParams.get("tab") || "players") as TabId;

  const setActiveTab = (tabId: TabId) => {
    router.push(`${pathname}?tab=${tabId}`);
  };

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [selectedTournament, setSelectedTournament] = useState<TournamentRow | null>(null);
  const [courseDetails, setCourseDetails] = useState<Course | null>(null);
  const [clubDetails, setClubDetails] = useState<Club | null>(null);
  const [activeDropdown, setActiveDropdown] = useState<string | null>(null);
  const [dropdownAnchorEl, setDropdownAnchorEl] = useState<HTMLButtonElement | null>(null);
  const [mutating, setMutating] = useState(false);

  const [isCancelModalOpen, setIsCancelModalOpen] = useState(false);
  const [isDeleteModalOpen, setIsDeleteModalOpen] = useState(false);
  const [isSponsorsModalOpen, setIsSponsorsModalOpen] = useState(false);
  const [isPublishTournamentModalOpen, setIsPublishTournamentModalOpen] = useState(false);
  const [unlockDayTarget, setUnlockDayTarget] = useState<number | null>(null);

  // Sync ?action=cancel / ?action=delete query parameters from Dashboard More menu
  useEffect(() => {
    const action = searchParams.get("action");
    if (!action || !selectedTournament) return;
    if (action === "cancel") {
      if (selectedTournament.statusKey !== "COMPLETED" && selectedTournament.statusKey !== "CANCELLED") {
        if (isSuperAdmin || (selectedTournament.registrations ?? 0) === 0) {
          setIsCancelModalOpen(true);
        } else {
          toast.error("Tournaments with registered players can only be cancelled by a Super Administrator.");
        }
      }
      router.replace(pathname);
    } else if (action === "delete") {
      if (
        isSuperAdmin ||
        selectedTournament.statusKey === "CANCELLED" ||
        (selectedTournament.registrations ?? 0) === 0
      ) {
        setDeleteConfirmText("");
        setIsDeleteModalOpen(true);
      } else {
        toast.error("Organizers can only delete tournaments with 0 registered players or already Cancelled tournaments.");
      }
      router.replace(pathname);
    }
  }, [searchParams, selectedTournament, pathname, router]);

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
  const [registrationsDebouncedSearch, setRegistrationsDebouncedSearch] = useState("");
  const [registrationsStatusFilter, setRegistrationsStatusFilter] = useState<
    "All Status" | "PENDING" | "APPROVED" | "REJECTED" | "WAITLISTED" | "DISQUALIFIED"
  >("All Status");
  const [registrationsPaymentFilter, setRegistrationsPaymentFilter] = useState<"All Payments" | "PAID" | "UNPAID" | "REFUNDED">("All Payments");
  const [registrationsGenderFilter, setRegistrationsGenderFilter] = useState<"All Genders" | "MALE" | "FEMALE">("All Genders");
  const [viewingRegistration, setViewingRegistration] = useState<RegistrationListItem | null>(null);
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
  const [confirmInvitePlayers, setConfirmInvitePlayers] = useState<InvitePlayerInput[] | null>(null);
  const inviteSuccessCallbackRef = React.useRef<(() => void) | null>(null);
  const [invitePaymentType, setInvitePaymentType] = useState<"UNPAID" | "CASH" | "WAIVED">("UNPAID");
  const [inviteDivision, setInviteDivision] = useState<string>("Guest");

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

  const handleOpenInviteConfirm = (
    playersOverride?: InvitePlayerInput[],
    onSuccess?: () => void
  ) => {
    if (!selectedTournament?.id) {
      toast.error("Tournament information not loaded.");
      return;
    }
    const isConcluded = selectedTournament.statusKey === "CANCELLED" || selectedTournament.statusKey === "COMPLETED" || (selectedTournament as any).status === "COMPLETED" || (selectedTournament as any).status === "CANCELLED";
    if (isConcluded) {
      toast.error("Invitations are disabled because this tournament has concluded or been cancelled.");
      return;
    }

    if (Array.isArray(playersOverride) && playersOverride.length > 0) {
      if (playersOverride[0]?.playerType) {
        setInviteDivision(playersOverride[0].playerType);
      }
      inviteSuccessCallbackRef.current = onSuccess || null;
      setConfirmInvitePlayers(playersOverride);
      return;
    }

    let finalEmails = [...inviteEmails];
    if (emailInput.trim()) {
      const pendingEmails = emailInput.split(/[\s,]+/).map(e => e.trim()).filter(e => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e));
      const newPending = pendingEmails.filter(e => !finalEmails.includes(e));
      if (newPending.length > 0) {
        finalEmails = [...finalEmails, ...newPending];
        setInviteEmails(finalEmails);
      }
      setEmailInput("");
    }

    if (finalEmails.length === 0) {
      toast.error("Please add at least one valid player email address.");
      return;
    }

    inviteSuccessCallbackRef.current = onSuccess || null;
    setConfirmInvitePlayers(finalEmails.map((email) => ({ email })));
  };

  const handleSendInvite = async (
    playersOverride?: InvitePlayerInput[],
    paymentTypeOverride?: "UNPAID" | "CASH" | "WAIVED",
    divisionOverride?: string
  ) => {
    if (!selectedTournament?.id) {
      toast.error("Tournament information not loaded.");
      return;
    }
    const isConcluded = selectedTournament.statusKey === "CANCELLED" || selectedTournament.statusKey === "COMPLETED" || (selectedTournament as any).status === "COMPLETED" || (selectedTournament as any).status === "CANCELLED";
    if (isConcluded) {
      toast.error("Invitations are disabled because this tournament has concluded or been cancelled.");
      return;
    }

    const finalPlayers: InvitePlayerInput[] =
      playersOverride && playersOverride.length > 0
        ? playersOverride
        : inviteEmails.map((email) => ({ email }));
    if (finalPlayers.length === 0) {
      toast.error("Please add at least one valid player email address.");
      return;
    }

    const isEmailOnlyTab = !(playersOverride && playersOverride.length > 0);
    const effectivePayType = paymentTypeOverride ?? invitePaymentType;
    const effectivePaymentStatus: "PAID" | "UNPAID" =
      !selectedTournament.requiresPayment || effectivePayType === "CASH" || effectivePayType === "WAIVED"
        ? "PAID"
        : "UNPAID";
    const effectivePaymentReference =
      effectivePayType === "WAIVED"
        ? `${isSuperAdmin ? "SUPER_ADMIN_WAIVED_" : "WAIVED_"}${Date.now()}`
        : effectivePayType === "CASH"
          ? `CASH_${Date.now()}`
          : undefined;

    const toastId = toast.loading(`Sending ${finalPlayers.length} invitation(s)...`);
    try {
      setIsSubmittingInvite(true);
      const { invitePlayerToTournament } = await import("@/lib/api/registrations");

      const results = await Promise.allSettled(
        finalPlayers.map(player => invitePlayerToTournament({
          tournamentId: selectedTournament.id!,
          ...player,
          paymentStatus: effectivePaymentStatus,
          ...(effectivePaymentReference ? { paymentReference: effectivePaymentReference } : {}),
          ...(divisionOverride ? { playerType: divisionOverride } : {}),
        }))
      );

      const successes = results.filter(r => r.status === "fulfilled").length;
      const failures = results.filter(r => r.status === "rejected") as PromiseRejectedResult[];
      const failedPlayers = finalPlayers.filter((_, idx) => results[idx].status === "rejected");

      if (failures.length === 0) {
        toast.success(`Successfully sent ${successes} invitation(s)`, { id: toastId });
        if (isEmailOnlyTab || !inviteSuccessCallbackRef.current) {
          setInviteEmails([]);
        }
        inviteSuccessCallbackRef.current?.();
        inviteSuccessCallbackRef.current = null;
      } else {
        const errorReasons = failures.map((f, i) => {
          const contact = failedPlayers[i]?.email || failedPlayers[i]?.phone || "";
          const reason = f.reason instanceof Error ? f.reason.message : "Failed to send invitation";
          return finalPlayers.length > 1 ? `${contact}: ${reason}` : reason;
        });

        const distinctReasons = Array.from(new Set(errorReasons));
        const combinedMessage = distinctReasons.join(" • ");

        if (successes === 0) {
          toast.error(combinedMessage || `Failed to send ${failures.length} invitation(s).`, { id: toastId });
        } else {
          toast.error(`Sent ${successes} invite(s). Failed ${failures.length}: ${combinedMessage}`, { id: toastId });
        }
        if (isEmailOnlyTab) {
          setInviteEmails(
            failedPlayers
              .map((p) => p.email)
              .filter((e): e is string => Boolean(e))
          );
        }
      }

      if (successes > 0) {
        await reloadSingleTournament();
        setRegistrationsRefreshTrigger(prev => prev + 1);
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
  const [registerPlayerResults, setRegisterPlayerResults] = useState<any[]>([]);
  const [isSearchingPlayers, setIsSearchingPlayers] = useState(false);
  const [isRegistering, setIsRegistering] = useState(false);
  const [manualPaymentType, setManualPaymentType] = useState<"UNPAID" | "CASH" | "WAIVED">("UNPAID");
  const [confirmEnrolPlayer, setConfirmEnrolPlayer] = useState<any | null>(null);
  const [enrolDivision, setEnrolDivision] = useState<string>("Guest");
  const [registeredUserIdsForSearch, setRegisteredUserIdsForSearch] = useState<string[]>([]);
  const [newlyRegisteredUserIds, setNewlyRegisteredUserIds] = useState<string[]>([]);

  const [isDisqualifyModalOpen, setIsDisqualifyModalOpen] = useState(false);
  const [isForfeitModalOpen, setIsForfeitModalOpen] = useState(false);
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

  const [handicapModalData, setHandicapModalData] = useState<{
    isOpen: boolean;
    playerName?: string;
    userHandicap?: number;
    maxHandicap?: number;
    minHandicap?: number;
    message?: string;
  }>({
    isOpen: false,
    userHandicap: 36,
    maxHandicap: 15,
  });

  // Waitlist Logic
  const [waitlistLoading, setWaitlistLoading] = useState(false);
  const [waitlist, setWaitlist] = useState<RegistrationListItem[]>([]);
  const [waitlistSearch, setWaitlistSearch] = useState("");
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
  const [isPublishWhatsAppModalOpen, setIsPublishWhatsAppModalOpen] = useState(false);
  const [editingGroupTimeId, setEditingGroupTimeId] = useState<string | null>(null);
  const [editingGroupTimeValue, setEditingGroupTimeValue] = useState("");
  const [editingGroupNameId, setEditingGroupNameId] = useState<string | null>(null);
  const [editingGroupNameValue, setEditingGroupNameValue] = useState("");
  const [isGroupingRulesModalOpen, setIsGroupingRulesModalOpen] = useState(false);
  const [selectedAutoTeeRule, setSelectedAutoTeeRule] = useState<string | null>(null);
  // Groupings Search/Filter
  const [publishClickCount, setPublishClickCount] = useState(0);
  const [publishWhatsAppClickCount, setPublishWhatsAppClickCount] = useState(0);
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
  const [leaderboardLoaded, setLeaderboardLoaded] = useState(false);
  const [selectedLeaderboardDay, setSelectedLeaderboardDay] = useState<number | "all">("all");
  const [leaderboardSortBy, setLeaderboardSortBy] = useState<"NET" | "GROSS">("NET");
  const [leaderboardCategoryFilter, setLeaderboardCategoryFilter] = useState<string>("ALL");
  const [leaderboardGenderFilter, setLeaderboardGenderFilter] = useState<string>("ALL");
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

  const getSelectedDayDateFormatted = (dayNum: number) => {
    if (!selectedTournament?.startDate) return null;
    const startStr = typeof selectedTournament.startDate === "string" ? selectedTournament.startDate : (selectedTournament.startDate as any).toISOString();
    const dateOnly = startStr.split("T")[0];
    const [y, m, d] = dateOnly.split("-").map(Number);
    if (!y || !m || !d) {
      const fallback = new Date(selectedTournament.startDate);
      fallback.setDate(fallback.getDate() + (dayNum - 1));
      return isNaN(fallback.getTime()) ? null : fallback.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });
    }
    const targetDate = new Date(y, m - 1, d + (dayNum - 1));
    return targetDate.toLocaleDateString("en-US", {
      month: "short",
      day: "numeric",
      year: "numeric",
    });
  };

  const closeDropdown = () => {
    setActiveDropdown(null);
    setDropdownAnchorEl(null);
  };

  const fetchWaitlistData = async (silent = false) => {
    if (!tournamentId) return;
    if (!silent) setWaitlistLoading(true);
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
      if (!silent) toast.error(err.message || "Failed to fetch waitlist queue");
    } finally {
      if (!silent) setWaitlistLoading(false);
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
      if (data.unassigned.length === 0 && data.groups.length > 0) {
        setGroupingsSubTab("grouped");
      } else if (data.unassigned.length > 0 && data.groups.length === 0) {
        setGroupingsSubTab("unassigned");
      }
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

  const handlePublishGroupingsWhatsApp = () => {
    if (!tournamentId || !groupingsData) return;

    if (groupingsData.groups.length === 0) {
      toast.error("There are no generated groupings to publish.");
      return;
    }

    setIsPublishWhatsAppModalOpen(true);
  };

  const confirmPublishGroupingsWhatsApp = async () => {
    if (!tournamentId || !groupingsData) return;
    setGroupingsGenerating(true);
    try {
      const res = await publishGroupingsWhatsApp(tournamentId, selectedDay, groupingsData);
      setPublishWhatsAppClickCount(c => c + 1);
      toast.success(res.message || "Groupings WhatsApp messages dispatched successfully via Sendchamp");
      setIsPublishWhatsAppModalOpen(false);
    } catch (err: any) {
      toast.error(err.message || "Failed to publish groupings via WhatsApp");
    } finally {
      setGroupingsGenerating(false);
    }
  };

  const handleCopyFlightRoster = () => {
    if (!selectedTournament || !groupingsData) return;
    const isShotgun = selectedTournament.startType === 'SHOTGUN';

    let dateStr = '';
    if (selectedTournament.startDate) {
      const d = new Date(selectedTournament.startDate);
      if (!isNaN(d.getTime())) {
        d.setDate(d.getDate() + (selectedDay - 1));
        dateStr = d.toLocaleDateString('en-GB', {
          weekday: 'short',
          day: 'numeric',
          month: 'short',
          year: 'numeric',
        });
      }
    }

    let text = `⛳ *${selectedTournament.name}*\n`;
    text += `📅 *Day ${selectedDay}${dateStr ? ` • ${dateStr}` : ''} Pairings*\n\n`;

    groupingsData.groups.forEach((group, idx) => {
      const label = isShotgun ? `Hole ${group.name || idx + 1}` : (group.name || `Flight ${idx + 1}`);
      const formattedTime = formatTeeTime(group.startTime);
      const time = formattedTime !== 'TBA' ? ` (${formattedTime})` : '';
      text += `🔹 *${label}${time}*\n`;
      if (group.registrations.length === 0) {
        text += `   - No players assigned\n`;
      } else {
        group.registrations.forEach(r => {
          const name = `${r.user?.firstName || ''} ${r.user?.lastName || ''}`.trim() || 'Player';
          const hcp = r.user?.handicap !== null && r.user?.handicap !== undefined ? ` (HCP ${r.user.handicap})` : '';
          text += `   • ${name}${hcp}\n`;
        });
      }
      text += `\n`;
    });

    text += `📱 Powered by OpenClubOS`;

    navigator.clipboard.writeText(text);
    toast.success("Tournament flight roster copied to clipboard!");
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
      broadcastAdminEvent("tournament-groupings-updated", { tournamentId, day: selectedDay });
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

    const assignedPlayer = groupingsData?.unassigned.find(p => p.id === registrationId)
      || groupingsData?.groups.flatMap(g => g.registrations).find(p => p.id === registrationId);
    const assignedPlayerName = assignedPlayer?.user
      ? fullName(assignedPlayer.user.firstName ?? null, assignedPlayer.user.lastName ?? null)
      : "Player";
    const targetGroupObj = groupingsData?.groups.find(g => g.id === targetGroupId);
    const targetGroupName = targetGroupObj?.name || "flight";

    try {
      const data = await movePlayerInGroupings(tournamentId, registrationId, targetGroupId, selectedDay);
      setGroupingsData(data);
      broadcastAdminEvent("tournament-groupings-updated", { tournamentId, day: selectedDay });
      if (targetGroupId === null) {
        toast.success(`${assignedPlayerName} has been removed from flight`);
      } else {
        toast.success(`${assignedPlayerName} has been assigned to ${targetGroupName}`);
      }
    } catch (err) {
      if (targetGroupId === null) {
        toast.error((err instanceof Error ? err.message : null) || `Failed to remove ${assignedPlayerName}`);
      } else {
        toast.error((err instanceof Error ? err.message : null) || `Failed to assign ${assignedPlayerName} to ${targetGroupName}`);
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
      broadcastAdminEvent("tournament-groupings-updated", { tournamentId, day: selectedDay });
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
      broadcastAdminEvent("tournament-groupings-updated", { tournamentId, day: selectedDay });
      toast.success("Groupings reset successfully");
    } catch (err) {
      toast.error((err instanceof Error ? err.message : null) || "Failed to reset groupings");
    } finally {
      setGroupingsLoading(false);
    }
  };

  const [applyingCut, setApplyingCut] = useState(false);
  const [showCutModal, setShowCutModal] = useState(false);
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
      await Promise.all([loadLeaderboardData(), loadGroupingsData()]); // Reload leaderboard & post-cut groupings
    } catch (err: any) {
      toast.error(err.message || "Failed to apply cut");
    } finally {
      setApplyingCut(false);
    }
  };

  useEffect(() => {
    if (showCutModal && leaderboardData.length === 0) {
      loadLeaderboardData();
    }
  }, [showCutModal]);

  const loadLeaderboardData = async () => {
    if (!tournamentId || !selectedTournament) return;
    setLeaderboardLoading(true);
    try {
      const scores = await getTournamentScores(tournamentId);

      // Get all approved & paid registrations, plus any disqualified players
      const [approvedRes, dqRes] = await Promise.all([
        getRegistrations({
          tournamentId,
          status: "APPROVED",
          paymentStatus: "PAID",
          take: 500,
        }),
        getRegistrations({
          tournamentId,
          status: "DISQUALIFIED",
          take: 500,
        })
      ]);

      const allRegs = [...(approvedRes.items || []), ...(dqRes.items || [])];

      const playersMap: Record<string, any> = {};

      // Initialize map with all registered players
      allRegs.forEach((reg: any) => {
        if (reg.user) {
          playersMap[reg.user.id] = {
            user: reg.user,
            status: reg.status,
            grossStrokes: 0,
            toPar: 0,
            holesCompleted: new Set(),
            points: 0,
            extraStrokes: reg.extraStrokes || 0,
            madeCut: reg.madeCut,
            registrationId: reg.id,
            rounds: {}, // Track gross score per round
            holeCounts: {}, // Track how many times each hole was played
          };
        }
      });

      scores.forEach((s: any) => {
        const uid = s.userId;
        if (!playersMap[uid]) {
          // Strictly reject scores from players who are not officially APPROVED and PAID or DISQUALIFIED
          return;
        }

        const p = playersMap[uid];
        const holeKey = s.holeId;

        // Count how many times this hole has been played by this user
        p.holeCounts[holeKey] = (p.holeCounts[holeKey] || 0) + 1;
        const roundNum = p.holeCounts[holeKey];

        // Filter by selected day if not "all"
        if (selectedLeaderboardDay !== "all" && roundNum !== selectedLeaderboardDay) {
          return;
        }

        p.grossStrokes += s.strokes || 0;
        p.toPar += (s.strokes - (s.hole?.par || 4));
        p.points += s.points || 0;

        // Track holes completed uniquely by round and hole
        p.holesCompleted.add(`${roundNum}-${s.holeId}`);

        // Track per round score
        p.rounds[roundNum] = (p.rounds[roundNum] || 0) + (s.strokes || 0);
      });

      const leaderboard = Object.values(playersMap)
        .map((p: any) => {
          const rawGross = p.grossStrokes;
          const handicapIndex = p.user?.handicap || 0;
          const extra = p.extraStrokes || 0;
          const holesPlayed = p.holesCompleted.size;

          // In golf, Playing Handicap is rounded to the nearest integer.
          // For multi-round tournaments, the handicap is scaled based on holes played (e.g., 2x for 36 holes).
          const playingHandicap = Math.round(handicapIndex);
          const totalHandicap = Math.round(playingHandicap * (holesPlayed / 18));

          // Stroke Play: Penalties add to Gross Score
          const gross = rawGross > 0 ? (rawGross + extra) : 0;
          const grossToPar = rawGross > 0 ? (p.toPar + extra) : 0;

          // Net = Gross - Total Handicap
          const net = gross > 0 ? (gross - totalHandicap) : 0;
          const netToPar = gross > 0 ? (grossToPar - totalHandicap) : 0;

          return {
            ...p,
            grossStrokes: gross, // Update with penalty included
            toPar: leaderboardSortBy === "NET" ? netToPar : grossToPar, // Update dynamically
            holesCount: p.holesCompleted.size,
            netStrokes: net,
          };
        })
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
            return a.netStrokes - b.netStrokes || a.grossStrokes - b.grossStrokes;
          } else {
            return a.toPar - b.toPar || a.grossStrokes - b.grossStrokes || a.netStrokes - b.netStrokes;
          }
        });

      setLeaderboardData(leaderboard);
    } catch (err) {
      console.error("Failed to load leaderboard", err);
    } finally {
      setLeaderboardLoading(false);
      setLeaderboardLoaded(true);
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
    }
    fetchPendingWaitlistCount();
  }, [activeTab, tournamentId, selectedDay, selectedLeaderboardDay, waitlistPage, waitlistDebouncedSearch, waitlistFilter, registrationsRefreshTrigger, selectedTournament?.id, selectedTournament?.enableCut, leaderboardSortBy]);

  const hasOfficialCutApplied = useMemo(() => {
    if (registrations.some((r: any) => r.madeCut === true || r.madeCut === false)) return true;
    if (!leaderboardData || leaderboardData.length === 0) return false;
    return leaderboardData.some((entry: any) => entry.madeCut === true || entry.madeCut === false);
  }, [leaderboardData, registrations]);

  const isCutPending = useMemo(() => {
    if (!selectedTournament?.enableCut || selectedTournament.cutAfterRound == null) return false;
    if (!selectedTournament.lockedGroupingsDays?.includes(selectedTournament.cutAfterRound)) return false;
    if (!leaderboardLoaded || leaderboardLoading) return false;
    if (!leaderboardData || leaderboardData.length === 0) return false;
    return !hasOfficialCutApplied;
  }, [selectedTournament, leaderboardData, hasOfficialCutApplied, leaderboardLoaded, leaderboardLoading]);

  const isCutRequiredForSelectedDay = useMemo(() => {
    if (!selectedTournament?.enableCut || selectedTournament.cutAfterRound == null) return false;
    if (selectedDay <= selectedTournament.cutAfterRound) return false;
    if (hasOfficialCutApplied) return false;
    if (!leaderboardLoaded || leaderboardLoading) return false;
    return true;
  }, [selectedTournament, selectedDay, hasOfficialCutApplied, leaderboardLoaded, leaderboardLoading]);

  useEffect(() => {
    const unsubscribe = subscribeAdminEvents((event) => {
      if (
        event.type === "users-changed" ||
        event.type === "members-changed" ||
        event.type === "registrations-changed" ||
        event.type === "tournaments-changed"
      ) {
        reloadSingleTournament();
        loadLeaderboardData();
        if (activeTab === "groupings") {
          loadGroupingsData();
        } else if (activeTab === "waitlist") {
          fetchWaitlistData(true);
        }
      }
    });
    return () => unsubscribe();
  }, [activeTab, tournamentId]);

  useEffect(() => {
    const interval = setInterval(() => {
      if (document.visibilityState === "visible") {
        reloadSingleTournament();
        if (activeTab === "waitlist") {
          fetchWaitlistData(true);
        }
      }
    }, 6000);
    return () => clearInterval(interval);
  }, [activeTab, tournamentId]);

  useEffect(() => {
    if (selectedTournament && selectedLeaderboardDay === "all") {
      const latestGroupedDay = (selectedTournament.lockedGroupingsDays && selectedTournament.lockedGroupingsDays.length > 0)
        ? Math.max(...selectedTournament.lockedGroupingsDays) + 1
        : 1;
      const totalDays = selectedTournament.endDate
        ? Math.round((new Date(selectedTournament.endDate).getTime() - new Date(selectedTournament.startDate).getTime()) / 86400000) + 1
        : 1;
      const smartDay = Math.min(totalDays, latestGroupedDay);
      if (smartDay > 1) {
        setSelectedLeaderboardDay(smartDay);
      } else {
        setSelectedLeaderboardDay(1);
      }
    }
  }, [selectedTournament?.id]);

  async function reloadSingleTournament() {
    if (!tournamentId) return;
    try {
      const t = await getTournament(tournamentId);
      const clubName = t.club?.name || "—";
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
        currency: (t as any).currency || "NGN",
        requiresPayment: t.requiresPayment ?? false,
        isRefundable: (t as any).isRefundable ?? false,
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
        cutLine: t.cutLine ?? null,
        divisionCutLines: (t as any).divisionCutLines || null,
        divisions: Array.isArray(t.divisions) ? t.divisions : [],
        genderRestriction: (t as any).genderRestriction || "MIXED",
        lockedGroupingsDays: t.lockedGroupingsDays || [],
        startType: t.startType || "TEE_TIMES",
        teeStartTime: t.teeStartTime || null,
        teeIntervalMinutes: t.teeIntervalMinutes || 10,
        autoGrouping: t.autoGrouping ?? true,
        sponsors: Array.isArray((t as any).sponsors) ? (t as any).sponsors : [],
        tvSponsorSettings: (t as any).tvSponsorSettings || null,
      };
      setSelectedTournament(mapped);
      setRegistrationsTournamentTotal(registrations);
    } catch (e: unknown) {
      console.error("Failed to reload tournament details:", e);
    }
  }

  // Load tournament info on mount (reuses embedded club & course to avoid redundant round-trips)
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
          currency: (t as any).currency || "NGN",
          requiresPayment: t.requiresPayment ?? false,
        isRefundable: (t as any).isRefundable ?? false,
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
          cutLine: t.cutLine ?? null,
          divisionCutLines: (t as any).divisionCutLines || null,
          divisions: Array.isArray(t.divisions) ? t.divisions : [],
          genderRestriction: (t as any).genderRestriction || "MIXED",
          createdAt: t.createdAt,
          registrations,
          scoringType: t.scoringType as "NET" | "GROSS" | "BOTH",
          lockedGroupingsDays: t.lockedGroupingsDays || [],
          startType: t.startType || "TEE_TIMES",
          teeStartTime: t.teeStartTime || null,
          teeIntervalMinutes: t.teeIntervalMinutes || 10,
          autoGrouping: t.autoGrouping ?? true,
          sponsors: Array.isArray((t as any).sponsors) ? (t as any).sponsors : [],
          tvSponsorSettings: (t as any).tvSponsorSettings || null,
        };
        setSelectedTournament(mapped);
        setRegistrationsTournamentTotal(registrations);
        setLeaderboardSortBy(t.scoringType === "NET" ? "NET" : "GROSS");

        // Default Flights & Tee Times to the current active day of the tournament
        if (t.startDate) {
          const s = new Date(t.startDate);
          const e = t.endDate ? new Date(t.endDate) : s;
          const startUtc = Date.UTC(s.getUTCFullYear(), s.getUTCMonth(), s.getUTCDate());
          const endUtc = Date.UTC(e.getUTCFullYear(), e.getUTCMonth(), e.getUTCDate());
          const nowDate = new Date();
          const todayUtc = Date.UTC(nowDate.getUTCFullYear(), nowDate.getUTCMonth(), nowDate.getUTCDate());
          const totalDays = Math.floor(Math.abs(endUtc - startUtc) / (1000 * 60 * 60 * 24)) + 1;
          const currentDay = Math.min(Math.max(1, Math.floor((todayUtc - startUtc) / (1000 * 60 * 60 * 24)) + 1), totalDays);
          setSelectedDay(currentDay);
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
  }, [registrationsSearch]);

  useEffect(() => {
    const handler = setTimeout(() => setWaitlistDebouncedSearch(waitlistSearch.trim()), 300);
    return () => clearTimeout(handler);
  }, [waitlistSearch]);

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
        const regCode = formatRegistrationCode(r.id, selectedTournament?.startDate);
        const searchableFields = [
          r.id,
          regCode,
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
        const matchesGender =
          registrationsGenderFilter === "All Genders" ||
          (r.user?.gender && r.user.gender.toUpperCase() === registrationsGenderFilter);
        return matchesSearch && matchesStatus && matchesPayment && matchesDisqualified && matchesGender;
      })
      : [];

  const statusCounts = useMemo(() => {
    const items = registrationsMode === "client" ? registrationsAll : (registrations.length > 0 ? registrations : []);
    return {
      all: registrationsTournamentTotal || items.length,
      approved: items.filter(r => r.status === "APPROVED").length,
      pending: items.filter(r => r.status === "PENDING").length,
      waitlisted: items.filter(r => r.status === "WAITLISTED").length,
      rejected: items.filter(r => r.status === "REJECTED").length,
      disqualified: items.filter(r => r.status === "DISQUALIFIED").length,
    };
  }, [registrationsMode, registrationsAll, registrations, registrationsTournamentTotal]);

  const handleExportCSV = () => {
    const items = registrationsMode === "client" ? filteredRegistrationsAll : registrations;
    if (!items || items.length === 0) {
      toast.error("No player registrations to export");
      return;
    }
    const headers = ["Player Name", "Email", "Status", "Payment Status", "Gender", "Handicap", "Extra Strokes"];
    const rows = items.map(r => [
      `"${fullName(r.user?.firstName ?? null, r.user?.lastName ?? null)}"`,
      `"${r.user?.email || ""}"`,
      `"${r.status}"`,
      `"${r.paymentStatus}"`,
      `"${r.user?.gender || ""}"`,
      `"${r.user?.handicap ?? 0}"`,
      `"${r.extraStrokes ?? 0}"`,
    ]);
    const csvContent = "data:text/csv;charset=utf-8," + [headers.join(","), ...rows.map(e => e.join(","))].join("\n");
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement("a");
    link.setAttribute("href", encodedUri);
    link.setAttribute("download", `${(selectedTournament?.name || "tournament").toLowerCase().replace(/\s+/g, "-")}-registrations.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    toast.success("Player registrations exported to CSV");
  };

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
  }, [activeTab, registerPlayerSearch]);

  const handleRegisterPlayer = async (userId: string, divisionOverride?: string) => {
    if (!selectedTournament?.id) return;
    setIsRegistering(true);
    try {
      const { registerForTournament } = await import("@/lib/api/registrations");
      const isManualPaidOrWaived = !selectedTournament.requiresPayment || manualPaymentType === "CASH" || manualPaymentType === "WAIVED";
      const manualPaymentRef =
        manualPaymentType === "WAIVED"
          ? `${isSuperAdmin ? "SUPER_ADMIN_WAIVED_" : "WAIVED_"}${Date.now()}`
          : manualPaymentType === "CASH"
            ? `CASH_${Date.now()}`
            : undefined;
      await registerForTournament({
        tournamentId: selectedTournament.id,
        userId,
        ...(divisionOverride ? { playerType: divisionOverride } : {}),
        paymentStatus: isManualPaidOrWaived ? "PAID" : "UNPAID",
        ...(manualPaymentRef ? { paymentReference: manualPaymentRef } : {}),
        status: isManualPaidOrWaived ? "APPROVED" : "PENDING",
      });
      toast.success("Player registered successfully");
      setNewlyRegisteredUserIds(prev => [...prev, userId]);

      await reloadSingleTournament();
      setRegistrationsRefreshTrigger(prev => prev + 1);
    } catch (e: unknown) {
      const msg = e instanceof Error ? e.message : "Failed to register player";
      const isHandicapError = msg.toLowerCase().includes("handicap") &&
        (msg.toLowerCase().includes("exceed") || msg.toLowerCase().includes("maximum") || msg.toLowerCase().includes("below") || msg.toLowerCase().includes("required"));

      if (isHandicapError) {
        const playerObj = registerPlayerResults.find(p => p.id === userId);
        const pHandicap = playerObj?.handicap ?? 36;
        const maxH = selectedTournament.maxHandicap ?? 15;
        const minH = selectedTournament.minHandicap ?? undefined;
        setHandicapModalData({
          isOpen: true,
          playerName: playerObj ? fullName(playerObj.firstName ?? null, playerObj.lastName ?? null) : undefined,
          userHandicap: pHandicap,
          maxHandicap: maxH,
          minHandicap: minH,
          message: msg,
        });
      } else {
        toast.error(msg);
      }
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

  const handleMarkPaid = async (
    registrationId: string,
    paymentMethod: "CASH" | "BANK_TRANSFER" | "WAIVED"
  ) => {
    if (markingPaidId) return;
    setMarkingPaidId(registrationId);
    try {
      const refPrefix =
        paymentMethod === "WAIVED"
          ? isSuperAdmin
            ? "SUPER_ADMIN_WAIVED_"
            : "WAIVED_"
          : `${paymentMethod}_`;
      await confirmRegistrationPayment(registrationId, refPrefix + Date.now());
      toast.success(
        paymentMethod === "WAIVED"
          ? "Entry fee waived and player approved!"
          : "Player payment confirmed successfully!"
      );
      await reloadSingleTournament();
      // Refresh groupings data so the newly paid player appears in the Ungrouped Players
      await loadGroupingsData();
      setRegistrationsRefreshTrigger(prev => prev + 1);
    } catch (err: any) {
      toast.error(err.message || "Failed to update payment status");
    } finally {
      setMarkingPaidId(null);
    }
  };

  const handleOverridePaymentStatus = async (
    registrationId: string,
    nextStatus: "PAID" | "UNPAID" | "REFUNDED",
    label: string
  ) => {
    const canOrganizerUpdate =
      nextStatus === "UNPAID" ||
      (nextStatus === "REFUNDED" && Boolean(selectedTournament?.isRefundable));
    if ((!isSuperAdmin && !canOrganizerUpdate) || markingPaidId) return;
    setMarkingPaidId(registrationId);
    try {
      if (nextStatus === "PAID") {
        await confirmRegistrationPayment(registrationId, `SUPER_ADMIN_WAIVED_${Date.now()}`);
      } else {
        await overrideRegistrationPaymentStatus(registrationId, nextStatus);
      }
      toast.success(
        isSuperAdmin
          ? `Payment status updated: ${label} (Super Admin override)`
          : `Payment status updated: ${label}`
      );
      await reloadSingleTournament();
      await loadGroupingsData();
      setRegistrationsRefreshTrigger(prev => prev + 1);
    } catch (err: any) {
      toast.error(err.message || "Failed to update payment status");
    } finally {
      setMarkingPaidId(null);
    }
  };

  const openDisqualify = (reg: RegistrationListItem) => {
    setActionRegistration(reg);
    setIsDisqualifyModalOpen(true);
  };

  const openForfeitPlayer = (reg: RegistrationListItem) => {
    setActionRegistration(reg);
    setIsForfeitModalOpen(true);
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
    if (!isSuperAdmin && (tournament.registrations > 0 || statusCounts.all > 0)) {
      toast.error("Tournaments with registered players can only be cancelled by a Super Administrator.");
      return;
    }
    setIsCancelModalOpen(true);
  };

  const openDelete = (tournament: TournamentRow) => {
    closeDropdown();
    if (
      !isSuperAdmin &&
      tournament.statusKey !== "CANCELLED" &&
      (tournament.registrations > 0 || statusCounts.all > 0)
    ) {
      toast.error("Organizers can only delete tournaments with 0 registered players or already Cancelled tournaments.");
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

  const confirmUnlockDay = async () => {
    if (!selectedTournament?.id || unlockDayTarget === null) return;
    setMutating(true);
    const dayToUnlock = unlockDayTarget;
    const toastId = toast.loading(`Unlocking Day ${dayToUnlock}...`);
    try {
      const currentLocked = Array.isArray(selectedTournament.lockedGroupingsDays)
        ? selectedTournament.lockedGroupingsDays
        : [];
      const nextLocked = currentLocked.filter((d) => d !== dayToUnlock);
      await updateTournament(selectedTournament.id, { lockedGroupingsDays: nextLocked });
      setSelectedTournament((prev) =>
        prev ? { ...prev, lockedGroupingsDays: nextLocked } : prev
      );
      setUnlockDayTarget(null);
      toast.success(`Day ${dayToUnlock} unlocked (Super Admin override)`, { id: toastId });
      broadcastAdminEvent("tournaments-changed");
    } catch (e: unknown) {
      toast.error(e instanceof Error ? e.message : `Failed to unlock Day ${dayToUnlock}`, { id: toastId });
    } finally {
      setMutating(false);
    }
  };

  useEffect(() => {
    if (selectedTournament?.id && selectedTournament?.name && typeof window !== "undefined") {
      try {
        sessionStorage.setItem(`openclub_breadcrumb_tournament_${selectedTournament.id}`, selectedTournament.name);
        window.dispatchEvent(
          new CustomEvent("openclub:breadcrumb-tournament", {
            detail: { id: selectedTournament.id, name: selectedTournament.name },
          })
        );
      } catch { }
    }
  }, [selectedTournament?.id, selectedTournament?.name]);

  const confirmDisqualify = () => {
    if (!actionRegistration) return;
    setIsDisqualifyModalOpen(false);
    updateTournamentRegistrationStatus(actionRegistration.id, "DISQUALIFIED");
  };

  const confirmForfeit = () => {
    if (!actionRegistration) return;
    setIsForfeitModalOpen(false);
    const regId = actionRegistration.id;
    const playerEmail = actionRegistration.user?.email || "";
    const playerName = `${actionRegistration.user?.firstName || ""} ${actionRegistration.user?.lastName || ""}`.trim() || "Player";

    updateTournamentRegistrationStatus(regId, "DISQUALIFIED");

    broadcastAdminEvent("player-forfeited", {
      registrationId: regId,
      email: playerEmail,
      tournamentId: selectedTournament?.id,
      playerName,
    });

    if (typeof window !== "undefined") {
      try {
        localStorage.setItem("openclub_active_round_forfeited", "true");
      } catch { }
    }

    toast.error(`${playerName} has been forfeited from the tournament`, {
      description: "Scorecard closed. Status recorded as Withdrawn (WD).",
    });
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
        {/* Hero Card Skeleton */}
        <div className="bg-white rounded-3xl border border-[#E1EFE5] p-6 shadow-xs flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="flex items-center gap-4">
            <Skeleton className="w-10 h-10 rounded-xl" />
            <Skeleton className="w-10 h-10 rounded-xl" />
            <div className="flex flex-col gap-2">
              <div className="flex items-center gap-3">
                <Skeleton className="h-7 w-64 rounded-lg" />
                <Skeleton className="h-6 w-24 rounded-full" />
              </div>
              <div className="flex items-center gap-3">
                <Skeleton className="h-4 w-36 rounded" />
                <Skeleton className="h-4 w-32 rounded" />
                <Skeleton className="h-5 w-20 rounded-md" />
              </div>
            </div>
          </div>
          <div className="flex items-center gap-3">
            <Skeleton className="h-10 w-24 rounded-xl" />
            <Skeleton className="h-10 w-44 rounded-xl" />
          </div>
        </div>

        {/* Sidebar + Table Card Skeleton */}
        <div className="flex flex-col lg:flex-row gap-6">
          <div className="w-full lg:w-[270px] shrink-0">
            <div className="bg-white border border-[#E1EFE5] rounded-2xl p-3 shadow-xs space-y-2.5">
              {[1, 2, 3, 4, 5, 6].map((i) => (
                <div key={i} className="flex items-center gap-3.5 px-4 py-3.5 border border-[#E1EFE5] rounded-xl">
                  <Skeleton className="w-[22px] h-[22px] rounded-full shrink-0" />
                  <Skeleton className="h-4 w-32 rounded" />
                </div>
              ))}
            </div>
          </div>

          <div className="flex-1 min-w-0 bg-white rounded-3xl border border-[#E1EFE5] shadow-xs overflow-hidden space-y-4">
            <div className="p-6 flex flex-col lg:flex-row lg:items-center justify-between gap-4 border-b border-[#E1EFE5]">
              <Skeleton className="h-10 w-96 rounded-xl" />
              <div className="flex items-center gap-3">
                <Skeleton className="h-10 w-32 rounded-xl" />
                <Skeleton className="h-10 w-32 rounded-xl" />
              </div>
            </div>
            <div className="p-5 bg-[#F8FBF9] border-b border-[#E1EFE5] flex items-center gap-4">
              <Skeleton className="h-10 flex-1 rounded-xl" />
              <Skeleton className="h-10 w-36 rounded-xl" />
              <Skeleton className="h-10 w-36 rounded-xl" />
            </div>
            <div className="divide-y divide-[#E1EFE5]/60">
              {[1, 2, 3, 4, 5, 6].map((i) => (
                <div key={i} className="px-6 py-4 flex items-center justify-between gap-4">
                  <div className="flex items-center gap-3 w-1/4">
                    <Skeleton className="w-9 h-9 rounded-full" />
                    <div className="space-y-1.5 flex-1">
                      <Skeleton className="h-4 w-32 rounded" />
                      <Skeleton className="h-3 w-44 rounded" />
                    </div>
                  </div>
                  <Skeleton className="h-6 w-20 rounded-full" />
                  <Skeleton className="h-4 w-20 rounded" />
                  <Skeleton className="h-4 w-24 rounded" />
                  <Skeleton className="h-4 w-16 rounded" />
                  <Skeleton className="h-4 w-8 rounded" />
                  <Skeleton className="w-8 h-8 rounded-full" />
                </div>
              ))}
            </div>
            <div className="px-6 py-4 border-t border-[#E1EFE5] flex items-center justify-between">
              <Skeleton className="h-4 w-44 rounded" />
              <Skeleton className="h-8 w-48 rounded-lg" />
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
        <Button onClick={() => router.push(`${basePath}/tournaments`)} className="mt-4 bg-[#009A60] hover:bg-[#008754] text-white">
          Back to Tournaments
        </Button>
      </div>
    );
  }

  const tabCtx = {
    basePath,
    role,
    router,
    tournamentId,
    params,
    searchParams,
    pathname,
    activeTab,
    setActiveTab,
    loading,
    setLoading,
    error,
    setError,
    selectedTournament,
    setSelectedTournament,
    courseDetails,
    setCourseDetails,
    clubDetails,
    setClubDetails,
    activeDropdown,
    setActiveDropdown,
    dropdownAnchorEl,
    setDropdownAnchorEl,
    mutating,
    setMutating,
    isCancelModalOpen,
    setIsCancelModalOpen,
    isDeleteModalOpen,
    setIsDeleteModalOpen,
    isPublishTournamentModalOpen,
    setIsPublishTournamentModalOpen,
    isSuperAdmin,
    unlockDayTarget,
    setUnlockDayTarget,
    registrationsLoading,
    setRegistrationsLoading,
    registrations,
    setRegistrations,
    registrationsMode,
    setRegistrationsMode,
    registrationsInitialized,
    setRegistrationsInitialized,
    registrationsAll,
    setRegistrationsAll,
    registrationsTotal,
    setRegistrationsTotal,
    registrationsTournamentTotal,
    setRegistrationsTournamentTotal,
    registrationsPage,
    setRegistrationsPage,
    registrationsPerPage,
    registrationsSearch,
    setRegistrationsSearch,
    registrationsDebouncedSearch,
    setRegistrationsDebouncedSearch,
    registrationsStatusFilter,
    setRegistrationsStatusFilter,
    registrationsPaymentFilter,
    setRegistrationsPaymentFilter,
    registrationsGenderFilter,
    setRegistrationsGenderFilter,
    viewingRegistration,
    setViewingRegistration,
    registrationsDisqualifiedFilter,
    setRegistrationsDisqualifiedFilter,
    penalizeFilter,
    setPenalizeFilter,
    penalizeStrokesFilter,
    setPenalizeStrokesFilter,
    registrationsRefreshTrigger,
    setRegistrationsRefreshTrigger,
    registrationActionId,
    setRegistrationActionId,
    strokeModalRegistration,
    setStrokeModalRegistration,
    strokeModalAction,
    setStrokeModalAction,
    openStrokeModal,
    confirmStrokeAction,
    inviteEmails,
    setInviteEmails,
    emailInput,
    setEmailInput,
    isSubmittingInvite,
    setIsSubmittingInvite,
    handleEmailKeyDown,
    handleEmailPaste,
    addEmails,
    removeEmail,
    handleOpenInviteConfirm,
    handleSendInvite,
    registerPlayerSearch,
    setRegisterPlayerSearch,
    registerPlayerResults,
    setRegisterPlayerResults,
    isSearchingPlayers,
    setIsSearchingPlayers,
    isRegistering,
    setIsRegistering,
    manualPaymentType,
    setManualPaymentType,
    confirmEnrolPlayer,
    setConfirmEnrolPlayer,
    enrolDivision,
    setEnrolDivision,
    registeredUserIdsForSearch,
    setRegisteredUserIdsForSearch,
    newlyRegisteredUserIds,
    setNewlyRegisteredUserIds,
    isDisqualifyModalOpen,
    setIsDisqualifyModalOpen,
    isForfeitModalOpen,
    setIsForfeitModalOpen,
    isRemovePlayerModalOpen,
    setIsRemovePlayerModalOpen,
    isEnablePlayerModalOpen,
    setIsEnablePlayerModalOpen,
    isDayLockModalOpen,
    setIsDayLockModalOpen,
    attemptedDayIndex,
    setAttemptedDayIndex,
    pendingGroupingRule,
    setPendingGroupingRule,
    isUngroupedPlayersModalOpen,
    setIsUngroupedPlayersModalOpen,
    isAppendGroupingsModalOpen,
    setIsAppendGroupingsModalOpen,
    isCheckingPreviousDay,
    setIsCheckingPreviousDay,
    actionRegistration,
    setActionRegistration,
    deleteConfirmText,
    setDeleteConfirmText,
    handicapModalData,
    setHandicapModalData,
    waitlistLoading,
    setWaitlistLoading,
    waitlist,
    setWaitlist,
    waitlistSearch,
    setWaitlistSearch,
    waitlistDebouncedSearch,
    setWaitlistDebouncedSearch,
    waitlistPage,
    setWaitlistPage,
    waitlistTotal,
    setWaitlistTotal,
    waitlistPerPage,
    waitlistActionId,
    setWaitlistActionId,
    waitlistFilter,
    setWaitlistFilter,
    selectedWaitlistIds,
    setSelectedWaitlistIds,
    isApproveWaitlistModalOpen,
    setIsApproveWaitlistModalOpen,
    isRemoveWaitlistModalOpen,
    setIsRemoveWaitlistModalOpen,
    groupingsData,
    setGroupingsData,
    selectedDay,
    setSelectedDay,
    groupingsSubTab,
    setGroupingsSubTab,
    groupingsLoading,
    setGroupingsLoading,
    groupingsGenerating,
    setGroupingsGenerating,
    isManualGenerating,
    setIsManualGenerating,
    isPublishEmailModalOpen,
    setIsPublishEmailModalOpen,
    isPublishWhatsAppModalOpen,
    setIsPublishWhatsAppModalOpen,
    editingGroupTimeId,
    setEditingGroupTimeId,
    editingGroupTimeValue,
    setEditingGroupTimeValue,
    editingGroupNameId,
    setEditingGroupNameId,
    editingGroupNameValue,
    setEditingGroupNameValue,
    isGroupingRulesModalOpen,
    setIsGroupingRulesModalOpen,
    selectedAutoTeeRule,
    setSelectedAutoTeeRule,
    publishClickCount,
    setPublishClickCount,
    publishWhatsAppClickCount,
    setPublishWhatsAppClickCount,
    justGrouped,
    setJustGrouped,
    groupingsSearch,
    setGroupingsSearch,
    debouncedGroupingsSearch,
    groupsSearch,
    setGroupsSearch,
    debouncedGroupsSearch,
    groupingsFilter,
    setGroupingsFilter,
    unassignedPage,
    setUnassignedPage,
    groupsPage,
    setGroupsPage,
    unassignedPerPage,
    groupsPerPage,
    assignedFlight,
    leaderboardData,
    setLeaderboardData,
    leaderboardLoading,
    setLeaderboardLoading,
    leaderboardLoaded,
    setLeaderboardLoaded,
    selectedLeaderboardDay,
    setSelectedLeaderboardDay,
    leaderboardSortBy,
    setLeaderboardSortBy,
    leaderboardCategoryFilter,
    setLeaderboardCategoryFilter,
    leaderboardGenderFilter,
    setLeaderboardGenderFilter,
    leaderboardPage,
    setLeaderboardPage,
    leaderboardSearch,
    setLeaderboardSearch,
    debouncedLeaderboardSearch,
    leaderboardPerPage,
    pendingWaitlistTotal,
    setPendingWaitlistTotal,
    getTournamentDays,
    getSelectedDayDateFormatted,
    closeDropdown,
    fetchWaitlistData,
    fetchPendingWaitlistCount,
    loadGroupingsData,
    handlePublishGroupingsEmail,
    confirmPublishGroupingsEmail,
    handlePublishGroupingsWhatsApp,
    confirmPublishGroupingsWhatsApp,
    handleCopyFlightRoster,
    handleGenerateGroupings,
    handleMovePlayer,
    handleUpdateGroupDetails,
    isResetGroupingsModalOpen,
    setIsResetGroupingsModalOpen,
    handleClearGroupings,
    confirmResetGroupings,
    applyingCut,
    setApplyingCut,
    showCutModal,
    setShowCutModal,
    handleApplyCut,
    loadLeaderboardData,
    hasOfficialCutApplied,
    isCutPending,
    isCutRequiredForSelectedDay,
    registrationsQuery,
    filteredRegistrationsAll,
    statusCounts,
    handleExportCSV,
    registrationsFilteredTotal,
    registrationsPageItems,
    handleRegisterPlayer,
    handleApproveWaitlist,
    handleRemoveWaitlist,
    updateTournamentRegistrationStatus,
    addTournamentRegistrationStrokes,
    clearTournamentRegistrationStrokes,
    markingPaidId,
    setMarkingPaidId,
    activeMarkPaidDropdown,
    setActiveMarkPaidDropdown,
    markPaidDropdownAnchorEl,
    setMarkPaidDropdownAnchorEl,
    closeMarkPaidDropdown,
    handleMarkPaid,
    handleOverridePaymentStatus,
    openDisqualify,
    openForfeitPlayer,
    openRemovePlayer,
    openEnablePlayer,
    openEdit,
    openCancel,
    openDelete,
    handleMenuAction,
    confirmCancel,
    confirmDelete,
    confirmDisqualify,
    confirmForfeit,
    confirmEnablePlayer,
    confirmRemovePlayer,
  };

  return (
    <div className="w-full max-w-full font-sans space-y-6">
      {/* Tournament Header Card */}
      <div className="bg-white rounded-3xl border border-[#E1EFE5] shadow-xs">
        {/* Top Details Row */}
        <div className="p-5 sm:p-6 flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="flex items-start md:items-center gap-4">
            <NextLink
              href={`${basePath}/tournaments`}
              className="w-10 h-10 shrink-0 border border-[#E1EFE5] bg-white hover:bg-[#E8F5ED] text-[#64748B] hover:text-[#009A60] rounded-xl flex items-center justify-center transition-all shadow-xs"
            >
              <ArrowLeft className="w-4 h-4" />
            </NextLink>
            <div className="w-10 h-10 rounded-xl bg-[#E8F5ED] text-[#009A60] flex items-center justify-center shrink-0">
              <SolidFlag className="w-4 h-4 text-[#009A60]" />
            </div>
            <div className="flex flex-col gap-1.5">
              <div className="flex flex-wrap items-center gap-3">
                <h1 className="text-[20px] font-semibold text-[#0F172A]">
                  {formatTitleCase(selectedTournament.name)}
                </h1>
                <span className={cn(
                  "inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[12px] font-semibold uppercase",
                  (selectedTournament.statusKey === "REGISTRATION_OPEN" || selectedTournament.statusKey === "DRAFT") ? "bg-sky-50 text-sky-700" :
                    selectedTournament.statusKey === "ONGOING" ? "bg-[#DC2626] text-white" :
                      selectedTournament.statusKey === "COMPLETED" ? "bg-gray-100 text-[#64748B]" :
                        "bg-rose-50 text-rose-600"
                )}>
                  <span className={cn(
                    "w-1.5 h-1.5 rounded-full",
                    (selectedTournament.statusKey === "REGISTRATION_OPEN" || selectedTournament.statusKey === "DRAFT") ? "bg-sky-500" :
                      selectedTournament.statusKey === "ONGOING" ? "bg-white animate-pulse" :
                        selectedTournament.statusKey === "COMPLETED" ? "bg-gray-400" :
                          "bg-rose-500"
                  )} />
                  {selectedTournament.status}
                </span>
              </div>
              <div className="flex flex-wrap items-center gap-3 text-[14px] font-normal text-[#64748B]">
                <span className="flex items-center gap-1.5">
                  <SolidMapPin className="w-3.5 h-3.5 text-[#94A3B8]" />
                  {selectedTournament.clubName || courseDetails?.name || "Golf Course"}
                </span>
                <span className="text-[#94A3B8]">•</span>
                <span className="flex items-center gap-1.5">
                  <SolidCalendar className="w-3.5 h-3.5 text-[#94A3B8]" />
                  {selectedTournament.dates}
                </span>
                <span className="text-[#94A3B8]">•</span>
                <span className="px-2 py-0.5 rounded-md text-[12px] font-semibold text-[#009A60] bg-[#E8F5ED] border border-[#E1EFE5] uppercase flex items-center gap-1.5">
                  <SolidGlobe className="w-3 h-3 text-[#009A60]" />
                  {selectedTournament.visibility}
                </span>
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            {selectedTournament.statusKey === "DRAFT" && (
              <Button
                onClick={() => setIsPublishTournamentModalOpen(true)}
                disabled={mutating}
                className="px-4 py-2.5 rounded-xl bg-[#009A60] hover:bg-[#008754] text-white text-[14px] font-medium flex items-center gap-2 transition-colors cursor-pointer"
              >
                <SolidSend className="w-3.5 h-3.5" />
                Publish Now
              </Button>
            )}

            {/* Manage Dropdown (hidden for Organizers on completed tournaments) */}
            {!(selectedTournament.statusKey === "COMPLETED" && !isSuperAdmin) && (
            <div className="relative">
              <button
                type="button"
                onClick={(e) => {
                  if (activeDropdown === "header_manage") {
                    setActiveDropdown(null);
                    setDropdownAnchorEl(null);
                  } else {
                    setActiveDropdown("header_manage");
                    setDropdownAnchorEl(e.currentTarget);
                  }
                }}
                className="px-4 py-2.5 rounded-xl border border-[#E8ECEA] bg-[#F5F7F6] hover:bg-[#EDF2EF] text-[14px] font-medium text-[#334155] hover:text-[#009A60] transition-colors flex items-center gap-2 cursor-pointer"
              >
                <Settings2 className="w-4 h-4 text-[#009A60]" />
                <span>Manage</span>
                <ChevronDown className="w-3.5 h-3.5 text-[#94A3B8]" />
              </button>

              <FloatingMenu
                open={activeDropdown === "header_manage"}
                anchorEl={dropdownAnchorEl}
                onClose={() => {
                  setActiveDropdown(null);
                  setDropdownAnchorEl(null);
                }}
                placement="bottom-end"
                className="w-56 bg-white rounded-2xl shadow-2xl border border-[#E1EFE5] overflow-hidden"
              >
                <div className="p-1.5 flex flex-col gap-0.5">
                  <p className="px-3 pt-1.5 pb-1 text-[10px] font-medium uppercase tracking-[0.14em] text-[#94A3B8]">
                    Tournament Settings
                  </p>
                  {selectedTournament.statusKey !== "COMPLETED" && selectedTournament.statusKey !== "CANCELLED" && (
                    <NextLink
                      href={`${basePath}/tournaments/${selectedTournament.id}/edit`}
                      onClick={() => {
                        setActiveDropdown(null);
                        setDropdownAnchorEl(null);
                      }}
                      className="flex items-center gap-2.5 px-3 py-2 text-[13px] text-gray-700 hover:bg-gray-50 rounded-lg text-left transition-colors font-normal whitespace-nowrap no-underline hover:no-underline"
                    >
                      <Edit2 className="w-4 h-4 text-[#64748B] shrink-0" />
                      Edit Tournament
                    </NextLink>
                  )}
                  <button
                    type="button"
                    onClick={() => {
                      setActiveDropdown(null);
                      setDropdownAnchorEl(null);
                      setIsSponsorsModalOpen(true);
                    }}
                    className="flex items-center gap-2.5 px-3 py-2 text-[13px] text-gray-700 hover:bg-gray-50 rounded-lg text-left transition-colors font-normal whitespace-nowrap cursor-pointer"
                  >
                    <SolidTv className="w-4 h-4 text-[#009A60] shrink-0" />
                    <span>TV Sponsors</span>
                    {Array.isArray(selectedTournament.sponsors) &&
                      selectedTournament.sponsors.filter((s: any) => s.isActive !== false).length > 0 && (
                        <span className="ml-auto px-1.5 py-0.5 rounded-full bg-[#E8F5ED] text-[#009A60] text-[10px] font-semibold leading-none">
                          {selectedTournament.sponsors.filter((s: any) => s.isActive !== false).length}
                        </span>
                      )}
                  </button>
                  {(isSuperAdmin || (selectedTournament.registrations === 0 && statusCounts.all === 0)) &&
                    selectedTournament.statusKey !== "COMPLETED" &&
                    selectedTournament.statusKey !== "CANCELLED" && (
                      <>
                        <div className="my-1 border-t border-[#E1EFE5]" />
                        <button
                          type="button"
                          onClick={() => {
                            setActiveDropdown(null);
                            setDropdownAnchorEl(null);
                            setIsCancelModalOpen(true);
                          }}
                          className="flex items-center gap-2.5 px-3 py-2 text-[13px] text-rose-600 hover:bg-rose-50 rounded-lg text-left transition-colors font-normal whitespace-nowrap cursor-pointer"
                        >
                          <Ban className="w-4 h-4 text-rose-500 shrink-0" />
                          Cancel Tournament
                        </button>
                      </>
                    )}
                  {(isSuperAdmin ||
                    selectedTournament.statusKey === "CANCELLED" ||
                    (selectedTournament.registrations === 0 && statusCounts.all === 0)) && (
                    <>
                      {(selectedTournament.statusKey === "COMPLETED" || selectedTournament.statusKey === "CANCELLED") && (
                        <div className="my-1 border-t border-[#E1EFE5]" />
                      )}
                      <button
                        type="button"
                        onClick={() => {
                          setActiveDropdown(null);
                          setDropdownAnchorEl(null);
                          setDeleteConfirmText("");
                          setIsDeleteModalOpen(true);
                        }}
                        className="flex items-center gap-2.5 px-3 py-2 text-[13px] text-rose-600 hover:bg-rose-50 rounded-lg text-left transition-colors font-medium whitespace-nowrap cursor-pointer"
                      >
                        <Trash2 className="w-4 h-4 text-rose-500 shrink-0" />
                        Delete Tournament
                      </button>
                    </>
                  )}
                </div>
              </FloatingMenu>
            </div>
            )}

            {/* Broadcast & Print Dropdown */}
            <div className="relative">
              <button
                type="button"
                onClick={(e) => {
                  if (activeDropdown === "header_broadcast") {
                    setActiveDropdown(null);
                    setDropdownAnchorEl(null);
                  } else {
                    setActiveDropdown("header_broadcast");
                    setDropdownAnchorEl(e.currentTarget);
                  }
                }}
                className="px-4 py-2.5 rounded-xl border border-[#E8ECEA] bg-[#F5F7F6] hover:bg-[#EDF2EF] text-[14px] font-medium text-[#334155] hover:text-[#009A60] transition-colors flex items-center gap-2 cursor-pointer"
              >
                <MonitorPlay className="w-4 h-4 text-[#009A60]" />
                <span>Broadcast &amp; Print</span>
                <ChevronDown className="w-3.5 h-3.5 text-[#94A3B8]" />
              </button>

              <FloatingMenu
                open={activeDropdown === "header_broadcast"}
                anchorEl={dropdownAnchorEl}
                onClose={() => {
                  setActiveDropdown(null);
                  setDropdownAnchorEl(null);
                }}
                placement="bottom-end"
                className="w-64 bg-white rounded-2xl shadow-2xl border border-[#E1EFE5] overflow-hidden"
              >
                <div className="p-1.5 flex flex-col gap-0.5">
                  <p className="px-3 pt-1.5 pb-1 text-[10px] font-medium uppercase tracking-[0.14em] text-[#94A3B8]">
                    Clubhouse TV
                  </p>
                  <a
                    href={`/tv/leaderboard/${selectedTournament.id}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    onClick={() => {
                      setActiveDropdown(null);
                      setDropdownAnchorEl(null);
                    }}
                    className="flex items-center gap-2.5 px-3 py-2 text-[13px] text-gray-700 hover:bg-gray-50 rounded-lg text-left transition-colors font-normal whitespace-nowrap no-underline hover:no-underline"
                  >
                    <MonitorPlay className="w-4 h-4 text-violet-600 shrink-0" />
                    TV Leaderboard
                  </a>
                  <a
                    href={`/tv/tournaments/${selectedTournament.id}?day=${selectedDay}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    onClick={() => {
                      setActiveDropdown(null);
                      setDropdownAnchorEl(null);
                    }}
                    className="flex items-center gap-2.5 px-3 py-2 text-[13px] text-gray-700 hover:bg-gray-50 rounded-lg text-left transition-colors font-normal whitespace-nowrap no-underline hover:no-underline"
                  >
                    <MonitorPlay className="w-4 h-4 text-[#009A60] shrink-0" />
                    TV Flights &amp; Tee Offs (Day {selectedDay})
                  </a>

                  <div className="my-1 border-t border-[#E1EFE5]" />
                  <p className="px-3 pt-1 pb-1 text-[10px] font-medium uppercase tracking-[0.14em] text-[#94A3B8]">
                    Share Flights (Day {selectedDay})
                  </p>
                  <button
                    type="button"
                    onClick={() => {
                      setActiveDropdown(null);
                      setDropdownAnchorEl(null);
                      setJustGrouped(false);
                      handlePublishGroupingsEmail();
                    }}
                    disabled={groupingsGenerating || groupingsLoading}
                    className="flex items-center gap-2.5 px-3 py-2 text-[13px] text-gray-700 hover:bg-gray-50 rounded-lg disabled:opacity-50 disabled:cursor-not-allowed text-left transition-colors font-normal whitespace-nowrap cursor-pointer"
                  >
                    <Mail className="w-4 h-4 text-[#15803D] shrink-0" />
                    <span>Send Flights via Mail</span>
                    {publishClickCount > 0 && (
                      <span className="ml-auto bg-emerald-50 text-emerald-600 border border-emerald-100 px-1.5 py-0.5 rounded-md text-[10px] font-medium">
                        {publishClickCount}
                      </span>
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setActiveDropdown(null);
                      setDropdownAnchorEl(null);
                      setJustGrouped(false);
                      handlePublishGroupingsWhatsApp();
                    }}
                    disabled={groupingsGenerating || groupingsLoading}
                    className="flex items-center gap-2.5 px-3 py-2 text-[13px] text-gray-700 hover:bg-gray-50 rounded-lg disabled:opacity-50 disabled:cursor-not-allowed text-left transition-colors font-normal whitespace-nowrap cursor-pointer"
                  >
                    <MessageCircle className="w-4 h-4 text-[#25D366] shrink-0" />
                    <span>Send Flights via WhatsApp</span>
                    {publishWhatsAppClickCount > 0 && (
                      <span className="ml-auto bg-emerald-50 text-emerald-600 border border-emerald-100 px-1.5 py-0.5 rounded-md text-[10px] font-medium">
                        {publishWhatsAppClickCount}
                      </span>
                    )}
                  </button>

                  <div className="my-1 border-t border-[#E1EFE5]" />
                  <p className="px-3 pt-1 pb-1 text-[10px] font-medium uppercase tracking-[0.14em] text-[#94A3B8]">
                    Match-Day Exports
                  </p>
                  <button
                    type="button"
                    onClick={async () => {
                      setActiveDropdown(null);
                      setDropdownAnchorEl(null);
                      try {
                        const grpData = groupingsData?.groups?.length
                          ? groupingsData
                          : await getGroupings(selectedTournament.id, selectedDay);
                        if (!grpData?.groups?.length) {
                          toast.error(`No flights generated for Day ${selectedDay} yet`);
                          return;
                        }
                        const { exportStarterSheetPdf } = await import("@/lib/match-day-pdf");
                        exportStarterSheetPdf({
                          tournament: selectedTournament,
                          day: selectedDay,
                          groups: grpData.groups,
                          courseName: courseDetails?.name,
                        });
                        toast.success(`Round ${selectedDay} Starter Sheet downloaded!`);
                      } catch {
                        toast.error("Failed to generate starter sheet");
                      }
                    }}
                    className="flex items-center gap-2.5 px-3 py-2 text-[13px] text-gray-700 hover:bg-gray-50 rounded-lg text-left transition-colors font-normal whitespace-nowrap cursor-pointer"
                  >
                    <ClipboardList className="w-4 h-4 text-[#009A60] shrink-0" />
                    Starter Sheet (PDF)
                  </button>
                  <button
                    type="button"
                    onClick={async () => {
                      setActiveDropdown(null);
                      setDropdownAnchorEl(null);
                      try {
                        const grpData = groupingsData?.groups?.length
                          ? groupingsData
                          : await getGroupings(selectedTournament.id, selectedDay);
                        if (!grpData?.groups?.length) {
                          toast.error(`No flights generated for Day ${selectedDay} yet`);
                          return;
                        }
                        const { exportCartSignsPdf } = await import("@/lib/match-day-pdf");
                        exportCartSignsPdf({
                          tournament: selectedTournament,
                          day: selectedDay,
                          groups: grpData.groups,
                          courseName: courseDetails?.name,
                        });
                        toast.success(`Round ${selectedDay} Cart Signs downloaded!`);
                      } catch {
                        toast.error("Failed to generate cart signs");
                      }
                    }}
                    className="flex items-center gap-2.5 px-3 py-2 text-[13px] text-gray-700 hover:bg-gray-50 rounded-lg text-left transition-colors font-normal whitespace-nowrap cursor-pointer"
                  >
                    <Printer className="w-4 h-4 text-sky-600 shrink-0" />
                    Cart Signs (PDF)
                  </button>
                  <button
                    type="button"
                    onClick={async () => {
                      setActiveDropdown(null);
                      setDropdownAnchorEl(null);
                      try {
                        const grpData = groupingsData?.groups?.length
                          ? groupingsData
                          : await getGroupings(selectedTournament.id, selectedDay);
                        if (!grpData?.groups?.length) {
                          toast.error(`No flights generated for Day ${selectedDay} yet`);
                          return;
                        }
                        const { exportFlightScorecardsPdf } = await import("@/lib/match-day-pdf");
                        await exportFlightScorecardsPdf({
                          tournament: selectedTournament,
                          day: selectedDay,
                          groups: grpData.groups,
                          holes: (courseDetails as any)?.holes,
                          courseName: courseDetails?.name,
                        });
                        toast.success(`Round ${selectedDay} Scorecards downloaded!`);
                      } catch {
                        toast.error("Failed to generate flight scorecards");
                      }
                    }}
                    className="flex items-center gap-2.5 px-3 py-2 text-[13px] text-gray-700 hover:bg-gray-50 rounded-lg text-left transition-colors font-normal whitespace-nowrap cursor-pointer"
                  >
                    <QrCode className="w-4 h-4 text-amber-600 shrink-0" />
                    Flight Scorecards (PDF)
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setActiveDropdown(null);
                      setDropdownAnchorEl(null);
                      handleExportCSV();
                    }}
                    className="flex items-center gap-2.5 px-3 py-2 text-[13px] text-gray-700 hover:bg-gray-50 rounded-lg text-left transition-colors font-normal whitespace-nowrap cursor-pointer"
                  >
                    <FileSpreadsheet className="w-4 h-4 text-slate-600 shrink-0" />
                    Export Roster (CSV)
                  </button>
                </div>
              </FloatingMenu>
            </div>

            <button
              onClick={() => {
                const baseUrl = window.location.origin.replace("admin.", "app.");
                const link = `${baseUrl}/tournaments/${selectedTournament.id}`;
                navigator.clipboard.writeText(link);
                toast.success("Tournament link copied to clipboard");
              }}
              className="px-4 py-2.5 rounded-xl bg-[#009A60] hover:bg-[#008754] text-white text-[14px] font-medium transition-colors flex items-center gap-2 cursor-pointer"
            >
              <SolidLink className="w-3.5 h-3.5" />
              Copy Tournament Link
            </button>
          </div>
        </div>
      </div>

      {/* Notice / Alert Banners */}
      {selectedTournament.statusKey === "COMPLETED" && (
        <div className="bg-emerald-50/70 border border-emerald-100 rounded-2xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-xs">
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 rounded-full bg-[#009A60] text-white flex items-center justify-center shrink-0">
              <Check className="w-4 h-4 text-white" />
            </div>
            <div>
              <p className="text-[16px] font-semibold text-emerald-950">Tournament completed</p>
              <p className="text-[14px] text-[#64748B] font-normal mt-0.5">
                {isSuperAdmin
                  ? "This tournament has concluded. Super Admin override is active — you can still unlock days, edit settings, or adjust players."
                  : "This tournament has concluded. Registrations are locked and the roster is read-only."}
              </p>
            </div>
          </div>
          {isSuperAdmin ? (
            <span className="px-3 py-1 rounded-full bg-[#E8F5ED] border border-[#009A60]/25 text-[#009A60] text-[12px] font-semibold flex items-center gap-1.5 self-start sm:self-auto">
              <Shield className="w-3.5 h-3.5 text-[#009A60]" />
              Super Admin Override
            </span>
          ) : (
            <span className="px-3 py-1 rounded-full bg-white border border-[#E1EFE5] text-[#64748B] text-[12px] font-semibold shadow-xs flex items-center gap-1.5 self-start sm:self-auto">
              <Lock className="w-3.5 h-3.5 text-[#94A3B8]" />
              Read-only
            </span>
          )}
        </div>
      )}

      {selectedTournament.statusKey === "CANCELLED" && (
        <div className="bg-rose-50 border border-rose-100 rounded-2xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-xs">
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 rounded-full bg-rose-600 text-white flex items-center justify-center shrink-0">
              <Ban className="w-4 h-4 text-white" />
            </div>
            <div>
              <p className="text-[16px] font-semibold text-rose-950">Tournament Cancelled</p>
              <p className="text-[14px] text-rose-800 font-normal mt-0.5">This tournament has been cancelled and modifications are locked.</p>
            </div>
          </div>
          <span className="px-3 py-1 rounded-full bg-white border border-rose-200 text-rose-700 text-[12px] font-semibold shadow-xs flex items-center gap-1.5 self-start sm:self-auto">
            <Lock className="w-3.5 h-3.5 text-rose-500" />
            Cancelled
          </span>
        </div>
      )}

      {/* Main Content Layout: Left Sidebar Navigation + Right Active Panel */}
      <div className="flex flex-col lg:flex-row gap-6 items-start">
        {/* Left Column - Sidebar Navigation */}
        <div className="w-full lg:w-[270px] shrink-0 lg:sticky lg:top-24">
          <div className="bg-white border border-[#E1EFE5] rounded-3xl p-5 shadow-xs space-y-5">
            {/* Roster & Entry Group */}
            <div>
              <p className="text-[11px] font-medium uppercase tracking-[0.14em] text-[#94A3B8] px-2 mb-2.5">
                Roster &amp; Entry
              </p>
              <div className="space-y-1.5">
                {visibleTabs
                  .filter((t) => {
                    if (selectedTournament.statusKey === "COMPLETED" && !isSuperAdmin && t.id === "invite") {
                      return false;
                    }
                    return ["players", "invite", "register", "waitlist"].includes(t.id);
                  })
                  .sort((a, b) => {
                    const order = ["players", "invite", "register", "waitlist"];
                    return order.indexOf(a.id) - order.indexOf(b.id);
                  })
                  .map((tab) => {
                    const isActive = activeTab === tab.id;
                    const IconComponent = tab.icon;
                    return (
                      <button
                        key={tab.id}
                        type="button"
                        onClick={() => setActiveTab(tab.id)}
                        className={cn(
                          "w-full flex items-center gap-3.5 px-3.5 py-3 border rounded-2xl transition-all duration-200 cursor-pointer text-left",
                          isActive
                            ? "bg-[#EAF7EF] border-[#009A60] text-[#009A60]"
                            : "bg-transparent border-transparent text-[#64748B] hover:bg-[#F8FBF9]"
                        )}
                      >
                        <div
                          className={cn(
                            "w-7 h-7 shrink-0 rounded-lg flex items-center justify-center transition-all duration-200",
                            isActive
                              ? "bg-[#009A60] text-white"
                              : "bg-[#F1F5F9] text-[#94A3B8]"
                          )}
                        >
                          <IconComponent className="w-4 h-4" />
                        </div>
                        <span
                          className={cn(
                            "text-[15px] leading-tight truncate",
                            isActive ? "font-semibold text-[#009A60]" : "font-normal text-[#64748B]"
                          )}
                        >
                          {tab.label}
                        </span>
                      </button>
                    );
                  })}
              </div>
            </div>

            {/* Match Day Group */}
            <div className="pt-4 border-t border-[#E1EFE5]">
              <p className="text-[11px] font-medium uppercase tracking-[0.14em] text-[#94A3B8] px-2 mb-2.5">
                Match Day
              </p>
              <div className="space-y-1.5">
                {visibleTabs
                  .filter((t) => t.id === "groupings")
                  .map((tab) => {
                    const isActive = activeTab === tab.id;
                    const isShotgun = selectedTournament?.startType === "SHOTGUN";
                    const label = isShotgun ? "Holes & Start Times" : "Flights & Tee Times";
                    const IconComponent = tab.icon;
                    return (
                      <button
                        key={tab.id}
                        type="button"
                        onClick={() => setActiveTab(tab.id)}
                        className={cn(
                          "w-full flex items-center gap-3.5 px-3.5 py-3 border rounded-2xl transition-all duration-200 cursor-pointer text-left",
                          isActive
                            ? "bg-[#EAF7EF] border-[#009A60] text-[#009A60]"
                            : "bg-transparent border-transparent text-[#64748B] hover:bg-[#F8FBF9]"
                        )}
                      >
                        <div
                          className={cn(
                            "w-7 h-7 shrink-0 rounded-lg flex items-center justify-center transition-all duration-200",
                            isActive
                              ? "bg-[#009A60] text-white"
                              : "bg-[#F1F5F9] text-[#94A3B8]"
                          )}
                        >
                          <IconComponent className="w-4 h-4" />
                        </div>
                        <span
                          className={cn(
                            "text-[15px] leading-tight truncate",
                            isActive ? "font-semibold text-[#009A60]" : "font-normal text-[#64748B]"
                          )}
                        >
                          {label}
                        </span>
                      </button>
                    );
                  })}

                {/* Direct Leaderboard Shortcut (opens in new tab) */}
                <NextLink
                  href={`${basePath}/leaderboard/${selectedTournament.id}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="w-full flex items-center gap-3.5 px-3.5 py-3 border border-transparent rounded-2xl transition-all duration-200 cursor-pointer text-left text-[#64748B] hover:bg-[#F8FBF9] no-underline hover:no-underline"
                >
                  <div className="w-7 h-7 shrink-0 rounded-lg bg-[#F1F5F9] text-[#94A3B8] flex items-center justify-center">
                    <SolidTrophy className="w-4 h-4" />
                  </div>
                  <span className="text-[15px] leading-tight truncate font-normal text-[#64748B] flex-1">
                    Leaderboard
                  </span>
                  <ArrowUpRight className="w-3.5 h-3.5 text-[#94A3B8] shrink-0" />
                </NextLink>

                {visibleTabs
                  .filter((t) => t.id === "penalize")
                  .map((tab) => {
                    const isActive = activeTab === tab.id;
                    const IconComponent = tab.icon;
                    return (
                      <button
                        key={tab.id}
                        type="button"
                        onClick={() => setActiveTab(tab.id)}
                        className={cn(
                          "w-full flex items-center gap-3.5 px-3.5 py-3 border rounded-2xl transition-all duration-200 cursor-pointer text-left",
                          isActive
                            ? "bg-[#EAF7EF] border-[#009A60] text-[#009A60]"
                            : "bg-transparent border-transparent text-[#64748B] hover:bg-[#F8FBF9]"
                        )}
                      >
                        <div
                          className={cn(
                            "w-7 h-7 shrink-0 rounded-lg flex items-center justify-center transition-all duration-200",
                            isActive
                              ? "bg-[#009A60] text-white"
                              : "bg-[#F1F5F9] text-[#94A3B8]"
                          )}
                        >
                          <IconComponent className="w-4 h-4" />
                        </div>
                        <span
                          className={cn(
                            "text-[15px] leading-tight truncate",
                            isActive ? "font-semibold text-[#009A60]" : "font-normal text-[#64748B]"
                          )}
                        >
                          {tab.label}
                        </span>
                      </button>
                    );
                  })}
              </div>
            </div>
          </div>
        </div>

        {/* Right Column - Main Tab Panels */}
        <div className="flex-1 min-w-0 w-full">
          {/* TABS 1: Registered Players */}
          <RegisteredPlayersTab ctx={tabCtx} />
          <InvitePlayerTab ctx={tabCtx} />
          {role === "SUPER_ADMIN" && <QuickRegisterTab ctx={tabCtx} />}
          <WaitlistTab ctx={tabCtx} />
          <FlightsTab ctx={tabCtx} />
          <CommitteeActionsTab ctx={tabCtx} />
        </div>
      </div>

      {/* View Player Modal */}
      <Modal
        isOpen={!!viewingRegistration}
        onClose={() => setViewingRegistration(null)}
        title="Player Details"
        className="max-w-md"
      >
        {viewingRegistration && (
          <div className="space-y-5 pt-2">
            <div className="flex items-center gap-4 p-4 rounded-2xl bg-[#F8FBF9] border border-[#E1EFE5]">
              <div className="w-14 h-14 rounded-full overflow-hidden border-2 border-white shadow-xs shrink-0">
                <img
                  src={viewingRegistration.user?.profilePhoto || `https://api.dicebear.com/7.x/avataaars/svg?seed=${encodeURIComponent(viewingRegistration.user?.email || viewingRegistration.id)}`}
                  alt=""
                  className="w-full h-full object-cover"
                />
              </div>
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-2 flex-wrap">
                  <h3 className="text-base font-bold text-[#0F172A] truncate">
                    {formatPlayerName(fullName(viewingRegistration.user?.firstName ?? null, viewingRegistration.user?.lastName ?? null), viewingRegistration.user as any)}
                  </h3>
                  {((viewingRegistration.user as any)?.role === "CLUB_ADMIN" || (viewingRegistration.user as any)?.role === "MANAGER") && (
                    <span className="px-1.5 py-0.5 rounded text-[10px] font-bold uppercase bg-purple-100 text-purple-700">
                      STAFF
                    </span>
                  )}
                </div>
                <p className="text-xs text-[#64748B] mt-0.5 truncate">{viewingRegistration.user?.email}</p>
                {(viewingRegistration.user as any)?.phone && (
                  <p className="text-xs text-[#94A3B8] mt-0.5">{(viewingRegistration.user as any).phone}</p>
                )}
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3 text-xs">
              <div className="p-3.5 rounded-xl border border-[#E1EFE5] bg-white">
                <span className="text-[10px] font-bold uppercase tracking-wider text-[#94A3B8]">Registration Status</span>
                <p className="text-sm font-bold text-[#0F172A] mt-1">{viewingRegistration.status}</p>
              </div>
              <div className="p-3.5 rounded-xl border border-[#E1EFE5] bg-white">
                <span className="text-[10px] font-bold uppercase tracking-wider text-[#94A3B8]">Payment Status</span>
                <div className="mt-1.5">
                  <span className={cn(
                    "inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wide border",
                    viewingRegistration.paymentStatus === "PAID"
                      ? "bg-[#E8F5ED] text-[#009A60] border-emerald-200/70"
                      : "bg-rose-50 text-rose-600 border-rose-200/70"
                  )}>
                    <span className={cn("w-1.5 h-1.5 rounded-full", viewingRegistration.paymentStatus === "PAID" ? "bg-[#009A60]" : "bg-rose-500")} />
                    {viewingRegistration.paymentStatus === "PAID" ? "Paid" : (viewingRegistration.paymentStatus || "Unpaid")}
                  </span>
                </div>
              </div>
              <div className="p-3.5 rounded-xl border border-[#E1EFE5] bg-white">
                <span className="text-[10px] font-bold uppercase tracking-wider text-[#94A3B8]">Handicap</span>
                <p className="text-sm font-bold text-[#0F172A] mt-1">
                  {viewingRegistration.user?.handicap !== undefined && viewingRegistration.user?.handicap !== null
                    ? `${Number(viewingRegistration.user.handicap).toFixed(1)} HCP`
                    : "0.00 Scratch"}
                </p>
              </div>
              <div className="p-3.5 rounded-xl border border-[#E1EFE5] bg-white">
                <span className="text-[10px] font-bold uppercase tracking-wider text-[#94A3B8]">Gender & Age</span>
                <p className="text-sm font-bold text-[#0F172A] mt-1">
                  {viewingRegistration.user?.gender ? formatTitleCase(viewingRegistration.user.gender) : "—"}
                  {viewingRegistration.user?.dob ? (() => {
                    const birthDate = new Date(viewingRegistration.user.dob);
                    const today = new Date();
                    let age = today.getFullYear() - birthDate.getFullYear();
                    const m = today.getMonth() - birthDate.getMonth();
                    if (m < 0 || (m === 0 && today.getDate() < birthDate.getDate())) age--;
                    return ` • ${age} yrs`;
                  })() : ""}
                </p>
              </div>
              <div className="p-3.5 rounded-xl border border-[#E1EFE5] bg-white col-span-2">
                <span className="text-[10px] font-bold uppercase tracking-wider text-[#94A3B8]">Penalties / Extra Strokes</span>
                <p className="text-sm font-bold text-[#0F172A] mt-1">
                  {typeof viewingRegistration.extraStrokes === "number" && viewingRegistration.extraStrokes > 0
                    ? `+${viewingRegistration.extraStrokes} STROKES`
                    : "— (None)"}
                </p>
              </div>
            </div>

            <div className="flex justify-end pt-3 border-t border-[#E1EFE5]">
              <Button
                variant="outline"
                onClick={() => setViewingRegistration(null)}
                className="px-5 rounded-xl font-bold text-xs"
              >
                Close
              </Button>
            </div>
          </div>
        )}
      </Modal>

      {/* Helper Modals */}
      <ActionModal
        isOpen={strokeModalRegistration !== null && strokeModalAction !== null}
        onClose={() => { setStrokeModalRegistration(null); setStrokeModalAction(null); }}
        title={strokeModalAction === "CLEAR" ? "Clear Stroke Penalties" : "Apply Stroke Penalty"}
        subtitle={`Committee Actions · ${selectedTournament.name}`}
        iconType={strokeModalAction === "CLEAR" ? "reset" : "warning"}
        heading={
          strokeModalAction === "ADD_1"
            ? "Add 1-stroke penalty"
            : strokeModalAction === "ADD_2"
              ? "Add 2-stroke penalty"
              : "Clear all stroke penalties"
        }
        description={
          <>
            {strokeModalAction === "ADD_1" && (
              <>Are you sure you want to add a <strong className="font-bold text-[#0F172A]">+1 stroke penalty</strong> to <strong className="font-bold text-[#0F172A]">{fullName(strokeModalRegistration?.user?.firstName ?? null, strokeModalRegistration?.user?.lastName ?? null)}</strong>?</>
            )}
            {strokeModalAction === "ADD_2" && (
              <>Are you sure you want to add a <strong className="font-bold text-[#0F172A]">+2 stroke penalty</strong> to <strong className="font-bold text-[#0F172A]">{fullName(strokeModalRegistration?.user?.firstName ?? null, strokeModalRegistration?.user?.lastName ?? null)}</strong>?</>
            )}
            {strokeModalAction === "CLEAR" && (
              <>Are you sure you want to clear all active stroke penalties for <strong className="font-bold text-[#0F172A]">{fullName(strokeModalRegistration?.user?.firstName ?? null, strokeModalRegistration?.user?.lastName ?? null)}</strong>?</>
            )}
          </>
        }
        metrics={[
          { label: "Current penalty", value: `+${strokeModalRegistration?.extraStrokes || 0}` },
          {
            label: "Adjustment",
            value: strokeModalAction === "ADD_1" ? "+1" : strokeModalAction === "ADD_2" ? "+2" : "Reset",
            highlight: true,
          },
          {
            label: "New total",
            value:
              strokeModalAction === "ADD_1"
                ? `+${(strokeModalRegistration?.extraStrokes || 0) + 1}`
                : strokeModalAction === "ADD_2"
                  ? `+${(strokeModalRegistration?.extraStrokes || 0) + 2}`
                  : "0",
          },
        ]}
        contextNote={{
          left: (
            <>
              Player: <strong className="font-bold text-[#0F172A]">{fullName(strokeModalRegistration?.user?.firstName ?? null, strokeModalRegistration?.user?.lastName ?? null)}</strong>
            </>
          ),
          right: "UPDATES LEADERBOARD",
        }}
        actionLabel={strokeModalAction === "CLEAR" ? "Clear Penalties" : "Apply Penalty"}
        onAction={confirmStrokeAction}
      />

      <ActionModal
        isOpen={isCancelModalOpen}
        onClose={() => setIsCancelModalOpen(false)}
        title="Cancel Tournament"
        subtitle={`Tournament Status · ${selectedTournament.name}`}
        iconType="warning"
        heading="Cancel this tournament?"
        description={
          <>
            This will mark <strong className="font-bold text-[#0F172A]">{selectedTournament.name}</strong> as <strong className="font-bold text-[#0F172A]">Cancelled</strong> and lock further player registrations and flight changes.
          </>
        }
        metrics={[
          { label: "Registered", value: statusCounts.all },
          { label: "Approved", value: statusCounts.approved, highlight: true },
          { label: "New status", value: "Cancelled" },
        ]}
        contextNote={{
          left: (
            <>
              Action: <strong className="font-bold text-[#0F172A]">Administrative cancellation</strong>
            </>
          ),
          right: "LOCKS TOURNAMENT",
        }}
        actionLabel="Yes, Cancel"
        onAction={confirmCancel}
        isActionLoading={mutating}
      />

      <ActionModal
        isOpen={isDeleteModalOpen}
        onClose={() => setIsDeleteModalOpen(false)}
        title="Delete Tournament"
        subtitle={`Soft Delete · ${selectedTournament.name}`}
        iconType="danger"
        heading="Move tournament to Deleted?"
        description={
          <>
            Deleting <strong className="font-bold text-[#0F172A]">{selectedTournament.name}</strong> will hide it from all players, organizers, and public pages while keeping payment and audit records intact.{" "}
            {isSuperAdmin ? "You can restore it anytime from the Deleted tab." : "Contact a Super Administrator if you need it restored."}
          </>
        }
        actionLabel="Delete Tournament"
        onAction={confirmDelete}
        isActionLoading={mutating}
        actionDisabled={deleteConfirmText.trim().toUpperCase() !== "DELETE" || mutating}
      >
        <div className="space-y-2 text-left">
          <Label className="text-[11px] font-bold uppercase tracking-wide text-[#64748B]">
            Type <span className="text-rose-600 font-extrabold">&quot;DELETE&quot;</span> to confirm:
          </Label>
          <Input
            value={deleteConfirmText}
            onChange={(e) => setDeleteConfirmText(e.target.value)}
            placeholder="DELETE"
            className="rounded-xl border-[#E1EFE5] focus:border-rose-500 text-sm font-bold"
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
        subtitle={`Committee Actions · ${selectedTournament.name}`}
        iconType="disqualify"
        heading="Disqualify from tournament"
        description={
          <>
            Are you sure you want to disqualify <strong className="font-bold text-[#0F172A]">{actionRegistration ? `${actionRegistration.user?.firstName} ${actionRegistration.user?.lastName}` : "this player"}</strong>? Their status will be changed to <strong className="font-bold text-[#0F172A]">Disqualified (DQ)</strong> and they will be excluded from leaderboard rankings.
          </>
        }
        contextNote={{
          left: (
            <>
              Player: <strong className="font-bold text-[#0F172A]">{actionRegistration ? `${actionRegistration.user?.firstName} ${actionRegistration.user?.lastName}` : "Selected Player"}</strong>
            </>
          ),
          right: "REVERSIBLE ACTION",
        }}
        actionLabel="Confirm Disqualify"
        onAction={confirmDisqualify}
      />

      <ActionModal
        isOpen={isForfeitModalOpen}
        onClose={() => {
          setIsForfeitModalOpen(false);
          setActionRegistration(null);
        }}
        title="Forfeit Player (WD)"
        subtitle={`Committee Actions · ${selectedTournament.name}`}
        iconType="forfeit"
        heading="Administrative forfeit"
        description={
          <>
            Are you sure you want to force-forfeit <strong className="font-bold text-[#0F172A]">{actionRegistration ? `${actionRegistration.user?.firstName} ${actionRegistration.user?.lastName}` : "this player"}</strong>{actionRegistration?.user?.email ? ` (${actionRegistration.user.email})` : ""}? Their active scorecard will be closed and status marked as <strong className="font-bold text-[#0F172A]">Withdrawn (WD)</strong>.
          </>
        }
        contextNote={{
          left: (
            <>
              Status change: <strong className="font-bold text-[#0F172A]">Active → Withdrawn (WD)</strong>
            </>
          ),
          right: "CLOSES SCORECARD",
        }}
        actionLabel="Confirm Forfeit"
        onAction={confirmForfeit}
      />

      {(() => {
        const isStartedOrLocked = Boolean(
          selectedTournament?.statusKey === "ONGOING" ||
          selectedTournament?.statusKey === "COMPLETED" ||
          selectedTournament?.status === "ONGOING" ||
          selectedTournament?.status === "COMPLETED" ||
          (selectedTournament?.lockedGroupingsDays && selectedTournament.lockedGroupingsDays.length > 0)
        );
        const isRemovalBlocked = !isSuperAdmin && isStartedOrLocked;

        return (
          <ActionModal
            isOpen={isRemovePlayerModalOpen}
            onClose={() => {
              setIsRemovePlayerModalOpen(false);
              setActionRegistration(null);
            }}
            title={assignedFlight ? "Player Assigned to Flight" : "Remove Player"}
            subtitle={`Registered Players · ${selectedTournament.name}`}
            iconType={
              isRemovalBlocked
                ? "disqualify"
                : assignedFlight
                  ? "warning"
                  : "remove"
            }
            heading={
              isRemovalBlocked
                ? "Cannot remove player"
                : assignedFlight
                  ? `Player assigned to ${assignedFlight.name}`
                  : "Remove from tournament?"
            }
            description={
              isRemovalBlocked ? (
                <>
                  The tournament has already started. You cannot completely remove players from an ongoing tournament. Please use <strong className="font-bold text-[#0F172A]">Disqualify Player</strong> instead.
                </>
              ) : assignedFlight ? (
                <>
                  <strong className="font-bold text-[#0F172A]">{actionRegistration ? `${actionRegistration.user?.firstName} ${actionRegistration.user?.lastName}` : "This player"}</strong> is currently assigned to <strong className="font-bold text-[#0F172A]">{assignedFlight.name}</strong>. Removing them will delete their registration and leave an <strong className="font-bold text-[#0F172A]">open slot</strong> in that flight.
                </>
              ) : (
                <>
                  Are you sure you want to permanently remove <strong className="font-bold text-[#0F172A]">{actionRegistration ? `${actionRegistration.user?.firstName} ${actionRegistration.user?.lastName}` : "this player"}</strong> from <strong className="font-bold text-[#0F172A]">{selectedTournament.name}</strong>?
                  {isSuperAdmin && isStartedOrLocked && (
                    <span className="block mt-2 text-[12px] font-medium text-amber-700">
                      Super Admin override: permanently removes this registration even after tournament start.
                    </span>
                  )}
                </>
              )
            }
            contextNote={{
              left: (
                <>
                  Player: <strong className="font-bold text-[#0F172A]">{actionRegistration ? `${actionRegistration.user?.firstName} ${actionRegistration.user?.lastName}` : "Selected Player"}</strong>
                </>
              ),
              right: isSuperAdmin && isStartedOrLocked
                ? "SUPER ADMIN OVERRIDE"
                : assignedFlight
                  ? `VACATES ${assignedFlight.name.toUpperCase()}`
                  : "ROSTER UPDATE",
            }}
            actionLabel={
              isRemovalBlocked
                ? "Disqualify Player"
                : assignedFlight
                  ? "Remove & Vacate Slot"
                  : isSuperAdmin && isStartedOrLocked
                    ? "Force Remove Player"
                    : "Remove Player"
            }
            actionVariant={isRemovalBlocked ? "warning" : "destructive"}
            onAction={() => {
              if (isRemovalBlocked) {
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
        isOpen={unlockDayTarget !== null}
        onClose={() => !mutating && setUnlockDayTarget(null)}
        title={`Unlock Day ${unlockDayTarget ?? ""}`}
        subtitle={`Flights & Tee Times · ${selectedTournament.name}`}
        iconType="warning"
        heading={`Unlock Day ${unlockDayTarget ?? ""} Flights?`}
        description={
          <>
            Super Admin override: unlocking <strong className="font-semibold text-[#0F172A]">Day {unlockDayTarget}</strong> will re-enable flight editing, player moves, and tee-time adjustments for this round.
          </>
        }
        contextNote={{
          left: "Organizers cannot unlock days once published",
          right: "SUPER ADMIN OVERRIDE",
        }}
        actionLabel={`Unlock Day ${unlockDayTarget ?? ""}`}
        actionVariant="warning"
        isActionLoading={mutating}
        onAction={confirmUnlockDay}
      />

      <ActionModal
        isOpen={isEnablePlayerModalOpen}
        onClose={() => {
          setIsEnablePlayerModalOpen(false);
          setActionRegistration(null);
        }}
        title="Re-enable Player"
        subtitle={`Committee Actions · ${selectedTournament.name}`}
        iconType="success"
        heading="Restore active status"
        description={
          <>
            Are you sure you want to re-enable <strong className="font-bold text-[#0F172A]">{actionRegistration ? `${actionRegistration.user?.firstName} ${actionRegistration.user?.lastName}` : "this player"}</strong>? Their registration status will return to <strong className="font-bold text-[#0F172A]">Approved</strong>.
          </>
        }
        contextNote={{
          left: (
            <>
              Player: <strong className="font-bold text-[#0F172A]">{actionRegistration ? `${actionRegistration.user?.firstName} ${actionRegistration.user?.lastName}` : "Selected Player"}</strong>
            </>
          ),
          right: "RESTORES ELIGIBILITY",
        }}
        actionLabel="Re-enable Player"
        onAction={confirmEnablePlayer}
      />

      <ActionModal
        isOpen={isResetGroupingsModalOpen}
        onClose={() => setIsResetGroupingsModalOpen(false)}
        title={selectedTournament?.startType === "SHOTGUN" ? "Reset All Holes & Start Times" : "Reset All Flights & Tee Times"}
        subtitle={`Flights & Tee Times · ${selectedTournament.name}`}
        iconType="reset"
        heading={`Reset Day ${selectedDay} groupings?`}
        description={
          <>
            Are you sure you want to reset all flights for <strong className="font-bold text-[#0F172A]">Day {selectedDay}</strong>? This will delete all <strong className="font-bold text-[#0F172A]">{groupingsData?.groups?.length || 0} existing flights</strong> and return all assigned players to the unassigned pool.
          </>
        }
        metrics={[
          { label: "Active flights", value: groupingsData?.groups?.length || 0 },
          {
            label: "Assigned players",
            value: groupingsData?.groups?.reduce((acc, g) => acc + g.registrations.length, 0) || 0,
            highlight: true,
          },
          { label: "After reset", value: "0 flights" },
        ]}
        contextNote={{
          left: (
            <>
              Target round: <strong className="font-bold text-[#0F172A]">Day {selectedDay}</strong>
            </>
          ),
          right: "CLEARS ALL PAIRINGS",
        }}
        actionLabel="Yes, Reset All"
        onAction={confirmResetGroupings}
      />

      {/* Waitlist Approve Modal */}
      <ActionModal
        isOpen={isApproveWaitlistModalOpen}
        onClose={() => setIsApproveWaitlistModalOpen(false)}
        title={
          selectedTournament?.status === "ONGOING" ||
            selectedTournament?.status === "COMPLETED" ||
            (selectedTournament?.lockedGroupingsDays && selectedTournament.lockedGroupingsDays.length > 0)
            ? "Action Restricted"
            : selectedWaitlistIds.length > 1
              ? "Approve Waitlisted Players"
              : "Approve Waitlisted Player"
        }
        subtitle={`Waitlisted Players · ${selectedTournament.name}`}
        iconType={
          selectedTournament?.status === "ONGOING" ||
            selectedTournament?.status === "COMPLETED" ||
            (selectedTournament?.lockedGroupingsDays && selectedTournament.lockedGroupingsDays.length > 0)
            ? "disqualify"
            : "success"
        }
        heading={
          selectedTournament?.status === "ONGOING" ||
            selectedTournament?.status === "COMPLETED" ||
            (selectedTournament?.lockedGroupingsDays && selectedTournament.lockedGroupingsDays.length > 0)
            ? "Tournament in progress"
            : `Approve ${selectedWaitlistIds.length > 1 ? `${selectedWaitlistIds.length} players` : "player"} from waitlist`
        }
        description={
          selectedTournament?.status === "ONGOING" ||
            selectedTournament?.status === "COMPLETED" ||
            (selectedTournament?.lockedGroupingsDays && selectedTournament.lockedGroupingsDays.length > 0) ? (
            <>Cannot approve waitlisted players because the tournament has already started or flights are locked.</>
          ) : (
            <>
              Are you sure you want to approve <strong className="font-bold text-[#0F172A]">{selectedWaitlistIds.length > 1 ? `${selectedWaitlistIds.length} waitlisted players` : "this waitlisted player"}</strong>? They will immediately move to the active registered players roster.
            </>
          )
        }
        contextNote={{
          left: (
            <>
              Selected: <strong className="font-bold text-[#0F172A]">{selectedWaitlistIds.length} {selectedWaitlistIds.length === 1 ? "player" : "players"}</strong>
            </>
          ),
          right: "MOVES TO ROSTER",
        }}
        hideAction={
          selectedTournament?.status === "ONGOING" ||
          selectedTournament?.status === "COMPLETED" ||
          Boolean(selectedTournament?.lockedGroupingsDays && selectedTournament.lockedGroupingsDays.length > 0)
        }
        cancelLabel={
          selectedTournament?.status === "ONGOING" ||
            selectedTournament?.status === "COMPLETED" ||
            (selectedTournament?.lockedGroupingsDays && selectedTournament.lockedGroupingsDays.length > 0)
            ? "Close"
            : "Cancel"
        }
        actionLabel="Approve"
        isActionLoading={waitlistActionId === "processing"}
        onAction={() => handleApproveWaitlist(selectedWaitlistIds)}
      />

      {/* Waitlist Remove Modal */}
      <ActionModal
        isOpen={isRemoveWaitlistModalOpen}
        onClose={() => setIsRemoveWaitlistModalOpen(false)}
        title={selectedWaitlistIds.length > 1 ? "Reject Waitlisted Players" : "Reject Waitlisted Player"}
        subtitle={`Waitlisted Players · ${selectedTournament.name}`}
        iconType="remove"
        heading={`Remove ${selectedWaitlistIds.length > 1 ? `${selectedWaitlistIds.length} players` : "player"} from queue?`}
        description={
          <>
            Are you sure you want to reject <strong className="font-bold text-[#0F172A]">{selectedWaitlistIds.length > 1 ? `${selectedWaitlistIds.length} players` : "this player"}</strong> from the waitlist queue? Rejected players cannot be re-approved for this tournament.
          </>
        }
        contextNote={{
          left: (
            <>
              Selected: <strong className="font-bold text-[#0F172A]">{selectedWaitlistIds.length} {selectedWaitlistIds.length === 1 ? "player" : "players"}</strong>
            </>
          ),
          right: "IRREVERSIBLE ACTION",
        }}
        actionLabel="Remove"
        isActionLoading={waitlistActionId === "processing"}
        onAction={() => handleRemoveWaitlist(selectedWaitlistIds)}
      />

      {/* Auto Tee Rule Selection Modal */}
      <AutoTeeRuleModal
        isOpen={isGroupingRulesModalOpen}
        onClose={() => setIsGroupingRulesModalOpen(false)}
        selectedDay={selectedDay}
        selectedRule={selectedAutoTeeRule}
        onSelectRule={setSelectedAutoTeeRule}
        isLoading={isCheckingPreviousDay}
        onConfirm={async () => {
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
      />

      {/* Publish Email Prototype Modal */}
      <Modal
        isOpen={isPublishEmailModalOpen}
        onClose={() => !groupingsGenerating && setIsPublishEmailModalOpen(false)}
        title={selectedTournament?.startType === 'SHOTGUN' ? `Send Day ${selectedDay} Hole Assignments` : `Send Day ${selectedDay} Flights & Tee Times`}
        className="max-w-2xl"
      >
        {(() => {
          const scheduledDate = (() => {
            if (!selectedTournament?.startDate) return '';
            const d = new Date(selectedTournament.startDate);
            if (isNaN(d.getTime())) return '';
            d.setDate(d.getDate() + (selectedDay - 1));
            return d.toLocaleDateString('en-GB', {
              weekday: 'short',
              day: 'numeric',
              month: 'short',
              year: 'numeric',
            });
          })();

          return (
            <div className="space-y-6 pt-4">
              <p className="text-[14px] text-gray-600">
                This will send an official email notification to all assigned players with their specific grouping, tee time, and date information. Review the email prototype below before publishing.
              </p>

              <div className="bg-[#fafafa] border border-[#e1efe5] rounded-xl p-5 shadow-sm space-y-4">
                <div className="border-b border-[#e1efe5] pb-3 mb-3">
                  <p className="text-[12px] text-gray-500 font-normal">From: <span className="text-gray-900 font-medium">OpenClubOS &lt;no-reply@openclubos.com&gt;</span></p>
                  <p className="text-[12px] text-gray-500 font-normal mt-1">Subject: <span className="text-gray-900 font-medium">Your Tee Time for Day {selectedDay}{scheduledDate ? ` (${scheduledDate})` : ''} - {selectedTournament?.name}</span></p>
                </div>

                <div className="space-y-3">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1 border-b border-gray-100 pb-2">
                    <h2 className="text-[17px] font-medium text-gray-900">{selectedTournament?.name}</h2>
                    {scheduledDate && (
                      <span className="text-[12px] font-medium text-emerald-800 bg-emerald-50 border border-emerald-200 px-2 py-0.5 rounded-md w-fit">
                        📅 Day {selectedDay} • {scheduledDate}
                      </span>
                    )}
                  </div>
                  <p className="text-[14px] text-gray-700">Hi <span className="text-gray-900 font-medium">[Player First Name]</span>,</p>
                  <p className="text-[14px] text-gray-700">
                    Your tee time and flight grouping for Day {selectedDay} have been assigned. Please review your schedule below:
                  </p>

                  <div className="bg-[#f4fdf8] border border-[#e1efe5] rounded-lg p-4 my-4">
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                      <div>
                        <p className="text-[11px] text-gray-500 uppercase tracking-wider font-medium">Scheduled Date</p>
                        <p className="text-[15px] font-medium text-gray-900 mt-0.5">{scheduledDate || `Day ${selectedDay}`}</p>
                      </div>
                      <div>
                        <p className="text-[11px] text-gray-500 uppercase tracking-wider font-medium">Tee Time</p>
                        <p className="text-[15px] font-medium text-openclub-800 mt-0.5">[Player Tee Time]</p>
                      </div>
                      <div>
                        <p className="text-[11px] text-gray-500 uppercase tracking-wider font-medium">{selectedTournament?.startType === 'SHOTGUN' ? 'Starting Hole' : 'Flight'}</p>
                        <p className="text-[15px] font-medium text-gray-900 mt-0.5">[Player Flight Name]</p>
                      </div>
                    </div>
                  </div>

                  <p className="text-[14px] text-gray-700">
                    Please ensure you arrive at the clubhouse at least 30 minutes before your scheduled tee time.
                  </p>

                  <div className="pt-4 mt-4 border-t border-[#e1efe5]">
                    <p className="text-[12px] text-gray-500">
                      Powered by OpenClubOS
                    </p>
                  </div>
                </div>
              </div>

              <div className="flex justify-end gap-3 pt-4 border-t border-[#e1efe5]">
                <Button
                  variant="outline"
                  onClick={() => setIsPublishEmailModalOpen(false)}
                  disabled={groupingsGenerating}
                  className="rounded-xl font-medium"
                >
                  Cancel
                </Button>
                <Button
                  onClick={confirmPublishGroupingsEmail}
                  disabled={groupingsGenerating || (groupingsData?.groups.reduce((acc, g) => acc + g.registrations.length, 0) || 0) === 0}
                  className="bg-openclub-800 hover:bg-emerald-700 text-white rounded-xl gap-2 font-medium shadow-sm disabled:bg-slate-100 disabled:text-gray-400 disabled:cursor-not-allowed"
                >
                  {groupingsGenerating && <Loader2 className="w-4 h-4 animate-spin" />}
                  Send Emails to {groupingsData?.groups.reduce((acc, g) => acc + g.registrations.length, 0)} Players
                </Button>
              </div>
            </div>
          );
        })()}
      </Modal>

      {/* WhatsApp Flight Dispatch Modal */}
      <Modal
        isOpen={isPublishWhatsAppModalOpen}
        onClose={() => !groupingsGenerating && setIsPublishWhatsAppModalOpen(false)}
        title={selectedTournament?.startType === 'SHOTGUN' ? `Send Day ${selectedDay} Hole Assignments via WhatsApp` : `Send Day ${selectedDay} Flights via WhatsApp`}
        className="max-w-2xl"
      >
        {(() => {
          const scheduledDate = (() => {
            if (!selectedTournament?.startDate) return '';
            const d = new Date(selectedTournament.startDate);
            if (isNaN(d.getTime())) return '';
            d.setDate(d.getDate() + (selectedDay - 1));
            return d.toLocaleDateString('en-GB', {
              weekday: 'short',
              day: 'numeric',
              month: 'short',
              year: 'numeric',
            });
          })();

          return (
            <div className="space-y-6 pt-4">
              <p className="text-[14px] text-gray-600">
                Dispatch official tee times and flight assignments directly to registered players via WhatsApp. You can also copy the formatted flight roster with scheduled dates to share into a WhatsApp group chat.
              </p>

              {/* WhatsApp Message Preview Bubble */}
              <div className="bg-[#e5ddd5] dark:bg-slate-900 border border-[#d1c7bc] dark:border-slate-800 rounded-2xl p-4 shadow-sm space-y-3">
                <div className="flex items-center justify-between border-b border-black/10 dark:border-white/10 pb-2">
                  <div className="flex items-center gap-2">
                    <div className="w-7 h-7 rounded-full bg-[#25D366] flex items-center justify-center text-white">
                      <MessageCircle className="w-4 h-4" />
                    </div>
                    <div>
                      <p className="text-[12px] font-medium text-gray-900 dark:text-gray-100">Sendchamp WhatsApp Gateway</p>
                      <p className="text-[10px] text-gray-500">Official OpenClubOS Verified Sender</p>
                    </div>
                  </div>
                  <span className="text-[11px] bg-emerald-100 dark:bg-emerald-950 text-emerald-800 dark:text-emerald-300 font-medium px-2.5 py-0.5 rounded-full">
                    Live Preview
                  </span>
                </div>

                <div className="bg-white dark:bg-slate-800 rounded-xl rounded-tl-none p-4 shadow-sm max-w-lg space-y-2 border border-black/5">
                  <p className="text-[13px] text-gray-900 dark:text-gray-100 font-medium">
                    ⛳ {selectedTournament?.name || 'Tournament'}
                  </p>
                  <p className="text-[12px] text-emerald-800 dark:text-emerald-300 font-medium">
                    📅 Schedule: Day {selectedDay}{scheduledDate ? ` (${scheduledDate})` : ''}
                  </p>
                  <p className="text-[12px] text-gray-700 dark:text-gray-300">
                    Hi <span className="font-medium text-gray-900 dark:text-white">[Player Name]</span>, your tournament grouping has been confirmed:
                  </p>
                  <div className="bg-[#f0fdf4] dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800/40 rounded-lg p-3 text-[12px] space-y-1.5 text-gray-800 dark:text-gray-200">
                    {scheduledDate && (
                      <p>• Date: <span className="font-medium text-gray-900 dark:text-white">{scheduledDate}</span></p>
                    )}
                    <p>• {selectedTournament?.startType === 'SHOTGUN' ? 'Starting Hole' : 'Flight / Group'}: <span className="font-medium text-emerald-800 dark:text-emerald-300">[Assigned Flight]</span></p>
                    <p>• Tee Time: <span className="font-medium text-emerald-800 dark:text-emerald-300">[Start Time]</span></p>
                    <p>• Playing Partners: <span className="font-normal text-gray-700 dark:text-gray-300">[Group Members]</span></p>
                  </div>
                  <p className="text-[11px] text-gray-500 pt-1">
                    Please arrive at least 30 minutes before your tee time. Best of luck on the course!
                  </p>
                  <div className="flex justify-end pt-1">
                    <span className="text-[10px] text-gray-400">Just now ✓✓</span>
                  </div>
                </div>
              </div>

              {/* Recipient summary & Group Copy action */}
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-3.5 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl">
                <div>
                  <p className="text-[13px] font-medium text-gray-900 dark:text-gray-100">
                    Total Assigned Players: <span className="text-emerald-600 font-medium">{groupingsData?.groups.reduce((acc, g) => acc + g.registrations.length, 0) || 0}</span>
                  </p>
                  <p className="text-[11px] text-gray-500">
                    Messages will include tournament dates and individual flight schedules.
                  </p>
                </div>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={handleCopyFlightRoster}
                  className="rounded-lg gap-1.5 text-[12px] font-medium border-slate-300 hover:bg-slate-100"
                >
                  <Copy className="w-3.5 h-3.5 text-slate-600" />
                  Copy Roster for Group Chat
                </Button>
              </div>

              <div className="flex justify-end gap-3 pt-4 border-t border-[#e1efe5]">
                <Button
                  variant="outline"
                  onClick={() => setIsPublishWhatsAppModalOpen(false)}
                  disabled={groupingsGenerating}
                  className="rounded-xl font-medium"
                >
                  Cancel
                </Button>
                <Button
                  onClick={confirmPublishGroupingsWhatsApp}
                  disabled={groupingsGenerating || (groupingsData?.groups.reduce((acc, g) => acc + g.registrations.length, 0) || 0) === 0}
                  className="bg-[#25D366] hover:bg-[#1EBE5D] text-white rounded-xl gap-2 font-medium shadow-sm disabled:bg-slate-100 disabled:text-gray-400 disabled:cursor-not-allowed"
                >
                  {groupingsGenerating && <Loader2 className="w-4 h-4 animate-spin" />}
                  Send WhatsApp via Sendchamp ({groupingsData?.groups.reduce((acc, g) => acc + g.registrations.length, 0)} Players)
                </Button>
              </div>
            </div>
          );
        })()}
      </Modal>

      {/* Day Lock Modal */}
      <ActionModal
        isOpen={isDayLockModalOpen}
        onClose={() => setIsDayLockModalOpen(false)}
        title={selectedTournament?.startType === "SHOTGUN" ? "Holes & Start Times Not Locked" : "Flights & Tee Times Not Locked"}
        subtitle={`Flights & Tee Times · ${selectedTournament.name}`}
        iconType="lock"
        heading={`Day ${selectedDay > 1 ? selectedDay - 1 : 1} is not Locked`}
        description={
          <>
            You must <strong className="font-bold text-[#0F172A]">Finalize</strong> and <strong className="font-bold text-[#0F172A]">Irreversibly Lock</strong> groupings for <strong className="font-bold text-[#0F172A]">Day {selectedDay > 1 ? selectedDay - 1 : 1}</strong> before generating Day {selectedDay} groupings.
          </>
        }
        contextNote={{
          left: (
            <>
              Prerequisite: <strong className="font-bold text-[#0F172A]">Lock Day {selectedDay > 1 ? selectedDay - 1 : 1}</strong>
            </>
          ),
          right: "IRREVERSIBLE LOCK",
        }}
        actionLabel={mutating ? "Locking..." : `Lock Day ${selectedDay > 1 ? selectedDay - 1 : 1}`}
        isActionLoading={mutating}
        onAction={async () => {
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
      />

      {/* Append Groupings Modal */}
      <ActionModal
        isOpen={isAppendGroupingsModalOpen}
        onClose={() => {
          setIsAppendGroupingsModalOpen(false);
          setPendingGroupingRule(null);
        }}
        title="Group Remaining Players"
        subtitle={`Flights & Tee Times · ${selectedTournament.name}`}
        iconType="flights"
        heading="Append to existing flights"
        description={
          <>
            You already have flights set up. The selected rule will only apply to the{" "}
            <strong className="font-bold text-[#0F172A]">{groupingsData?.unassigned?.length || 0} unassigned players</strong>. They will be added as new flights, and your current groupings won&apos;t change.
          </>
        }
        metrics={[
          { label: "Existing flights", value: groupingsData?.groups?.length || 0 },
          { label: "Unassigned", value: groupingsData?.unassigned?.length || 0, highlight: true },
          {
            label: "New flights",
            value: `+${Math.ceil((groupingsData?.unassigned?.length || 0) / (selectedTournament?.maxPlayersPerGroup || 4))}`,
          },
        ]}
        contextNote={{
          left: (
            <>
              Grouping rule:{" "}
              <strong className="font-bold text-[#0F172A]">
                {pendingGroupingRule === "RANDOM"
                  ? "Random grouping"
                  : pendingGroupingRule === "LEADERBOARD_REVERSE_GROSS"
                    ? "Leaderboard reversed"
                    : "By handicap"}
                , {selectedTournament?.maxPlayersPerGroup || 4}-ball
              </strong>
            </>
          ),
          right: "KEEPS CURRENT FLIGHTS",
        }}
        actionLabel="Proceed"
        showArrow
        onAction={() => {
          if (pendingGroupingRule) {
            handleGenerateGroupings(pendingGroupingRule);
          }
          setIsAppendGroupingsModalOpen(false);
          setPendingGroupingRule(null);
        }}
      />

      {/* Ungrouped Players Modal */}
      <ActionModal
        isOpen={isUngroupedPlayersModalOpen}
        onClose={() => setIsUngroupedPlayersModalOpen(false)}
        title={selectedTournament?.startType === "SHOTGUN" ? "Incomplete Holes & Start Times" : "Incomplete Flights & Tee Times"}
        subtitle={`Flights & Tee Times · ${selectedTournament.name}`}
        iconType="danger"
        heading={`Incomplete Day ${selectedDay > 1 ? selectedDay - 1 : 1}`}
        description={
          <>
            All players for <strong className="font-bold text-[#0F172A]">Day {selectedDay > 1 ? selectedDay - 1 : 1}</strong> have not been grouped yet. You <strong className="font-bold text-[#0F172A]">cannot lock Day {selectedDay > 1 ? selectedDay - 1 : 1}</strong> or generate Day {selectedDay} groupings until all players are assigned a Flight and Tee time.
          </>
        }
        contextNote={{
          left: (
            <>
              Required: <strong className="font-bold text-[#0F172A]">Assign all Day {selectedDay > 1 ? selectedDay - 1 : 1} players</strong>
            </>
          ),
          right: "BLOCKS DAY 2+",
        }}
        actionLabel={`Go to Day ${selectedDay > 1 ? selectedDay - 1 : 1}`}
        showArrow
        onAction={() => {
          setIsUngroupedPlayersModalOpen(false);
          setSelectedDay(selectedDay > 1 ? selectedDay - 1 : 1);
        }}
      />

      <ApplyCutModal
        isOpen={showCutModal}
        onClose={() => !applyingCut && setShowCutModal(false)}
        tournament={selectedTournament}
        leaderboardData={leaderboardData}
        leaderboardSortBy={leaderboardSortBy}
        applyingCut={applyingCut}
        onConfirm={(cuts) => handleApplyCut(cuts)}
      />

      {/* Publish Tournament Confirmation Modal */}
      <ActionModal
        isOpen={isPublishTournamentModalOpen}
        onClose={() => !mutating && setIsPublishTournamentModalOpen(false)}
        title="Confirm Publishing"
        subtitle={`Publish & Visibility · ${selectedTournament?.name || "Tournament"}`}
        iconType="warning"
        heading="Publish this tournament?"
        description={
          <>
            Once <strong className="font-semibold text-[#0F172A]">{selectedTournament?.name || "this tournament"}</strong> is published, players can see it and start signing up right away. This action{" "}
            <strong className="font-semibold text-[#0F172A]">cannot be undone</strong>.
          </>
        }
        metrics={[
          {
            label: "Visibility",
            value:
              selectedTournament?.visibilityKey === "PUBLIC"
                ? "Public"
                : selectedTournament?.visibilityKey === "PRIVATE"
                  ? "Private"
                  : "Invite Only",
            highlight: true,
          },
          {
            label: "Dates",
            value: selectedTournament?.dates || "Scheduled",
          },
          {
            label: "Entry Fee",
            value:
              selectedTournament?.entryFee && Number(selectedTournament.entryFee) > 0
                ? formatTournamentFee(selectedTournament.entryFee, selectedTournament.currency)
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
        actionLabel={mutating ? "Publishing..." : "Yes, Publish"}
        showArrow
        onAction={async () => {
          if (!selectedTournament) return;
          try {
            setMutating(true);
            await updateTournament(selectedTournament.id, { publishImmediately: true });
            toast.success("Tournament published successfully!");
            setIsPublishTournamentModalOpen(false);
            await reloadSingleTournament();
          } catch (e: any) {
            toast.error(e.message || "Failed to publish tournament");
          } finally {
            setMutating(false);
          }
        }}
        isActionLoading={mutating}
        actionVariant="default"
      />

      {/* Quick Player Registration Confirmation Modal */}
      {(() => {
        const hasStartedForEnrol = Boolean(
          selectedTournament &&
          (selectedTournament.statusKey === "ONGOING" ||
            (selectedTournament.startDate &&
              new Date(selectedTournament.startDate).setHours(0, 0, 0, 0) <= new Date().setHours(0, 0, 0, 0)))
        );
        const day1DivisionSet = new Set<string>(
          normalizeTournamentDivisions(selectedTournament.divisions || [])
        );
        const day1ExplicitDivs = new Set<string>();
        const lateExplicitDivs = new Set<string>();
        const regPoolForDivs = registrationsAll.length > 0 ? registrationsAll : registrations;
        for (const reg of regPoolForDivs) {
          if (reg.playerType) {
            const startDay = (reg as any).startingDay ?? 1;
            for (const d of normalizeTournamentDivisions([reg.playerType])) {
              if ((GOLF_DIVISIONS as readonly string[]).includes(d)) {
                if (startDay === 1) {
                  day1ExplicitDivs.add(d);
                  day1DivisionSet.add(d);
                } else {
                  lateExplicitDivs.add(d);
                }
              }
            }
          }
        }
        // Divisions added solely for post-start late-entry players (e.g., Guest) remain selectable for additional late-entry players
        for (const lateDiv of lateExplicitDivs) {
          if (!day1ExplicitDivs.has(lateDiv)) {
            day1DivisionSet.delete(lateDiv);
          }
        }
        const availableEnrolDivisions = GOLF_DIVISIONS.filter((d) => !day1DivisionSet.has(d));
        const effectiveEnrolDivision =
          !day1DivisionSet.has(enrolDivision)
            ? enrolDivision
            : availableEnrolDivisions.includes("Guest")
              ? "Guest"
              : (availableEnrolDivisions[0] || "Guest");

        const renderDivisionIcon = (div: string, isDay1Locked: boolean) => {
          if (isDay1Locked) return <SolidLock className="w-3.5 h-3.5 shrink-0" />;
          switch (div) {
            case "Professional":
              return <SolidTrophy className="w-3.5 h-3.5 shrink-0" />;
            case "Amateur":
              return <SolidFlag className="w-3.5 h-3.5 shrink-0" />;
            case "Seniors":
              return <SolidStar className="w-3.5 h-3.5 shrink-0" />;
            case "Veteran":
              return <SolidShieldCheck className="w-3.5 h-3.5 shrink-0" />;
            case "Juniors":
              return <SolidSparkles className="w-3.5 h-3.5 shrink-0" />;
            case "Guest":
              return <SolidUserPlus className="w-3.5 h-3.5 shrink-0" />;
            default:
              return <SolidUsers className="w-3.5 h-3.5 shrink-0" />;
          }
        };

        return (
          <>
            <ActionModal
              isOpen={Boolean(confirmEnrolPlayer)}
              onClose={() => { if (!isRegistering) setConfirmEnrolPlayer(null); }}
              title="Confirm Player Registration"
              subtitle={`Quick Registration · ${selectedTournament.name}`}
              iconType={!selectedTournament.requiresPayment || manualPaymentType === "CASH" || manualPaymentType === "WAIVED" ? "success" : "warning"}
              heading={
                !selectedTournament.requiresPayment
                  ? "Enrol player as Free Entry?"
                  : manualPaymentType === "CASH"
                    ? "Enrol player as Paid?"
                    : manualPaymentType === "WAIVED"
                      ? "Enrol player as Waived?"
                      : "Enrol player as Unpaid?"
              }
              description={
                confirmEnrolPlayer ? (
                  !selectedTournament.requiresPayment ? (
                    <>
                      <strong className="font-semibold text-[#0F172A]">
                        {formatPlayerName(fullName(confirmEnrolPlayer.firstName ?? null, confirmEnrolPlayer.lastName ?? null), confirmEnrolPlayer)}
                      </strong>{" "}
                      will be enrolled as <strong className="font-semibold text-[#009A60]">Approved &amp; Paid (Free Entry)</strong> and immediately eligible for Flights &amp; Tee Times.
                    </>
                  ) : manualPaymentType === "CASH" ? (
                    <>
                      <strong className="font-semibold text-[#0F172A]">
                        {formatPlayerName(fullName(confirmEnrolPlayer.firstName ?? null, confirmEnrolPlayer.lastName ?? null), confirmEnrolPlayer)}
                      </strong>{" "}
                      will be registered as <strong className="font-semibold text-[#009A60]">Paid (Cash / Direct)</strong> and immediately eligible for Flights &amp; Tee Times.
                    </>
                  ) : manualPaymentType === "WAIVED" ? (
                    <>
                      <strong className="font-semibold text-[#0F172A]">
                        {formatPlayerName(fullName(confirmEnrolPlayer.firstName ?? null, confirmEnrolPlayer.lastName ?? null), confirmEnrolPlayer)}
                      </strong>{" "}
                      will be registered with a <strong className="font-semibold text-[#009A60]">Waived Fee</strong> (approved for Flights &amp; Tee Times, ₦0 added to revenue).
                    </>
                  ) : (
                    <>
                      <strong className="font-semibold text-[#0F172A]">
                        {formatPlayerName(fullName(confirmEnrolPlayer.firstName ?? null, confirmEnrolPlayer.lastName ?? null), confirmEnrolPlayer)}
                      </strong>{" "}
                      will be registered as <strong className="font-semibold text-amber-700">Unpaid (Pending)</strong>. They will appear in Flights &amp; Tee Times once marked as Paid.
                    </>
                  )
                ) : null
              }
              metrics={
                confirmEnrolPlayer
                  ? [
                    {
                      label: "Handicap",
                      value: confirmEnrolPlayer.handicap != null ? Number(confirmEnrolPlayer.handicap).toFixed(1) : "—",
                    },
                    {
                      label: "Payment",
                      value: !selectedTournament.requiresPayment
                        ? "Free"
                        : manualPaymentType === "CASH"
                          ? "Paid"
                          : manualPaymentType === "WAIVED"
                            ? "Waived"
                            : "Unpaid",
                      highlight: !selectedTournament.requiresPayment || manualPaymentType === "CASH" || manualPaymentType === "WAIVED",
                    },
                    {
                      label: hasStartedForEnrol ? "Division" : "Status",
                      value: hasStartedForEnrol
                        ? effectiveEnrolDivision
                        : (!selectedTournament.requiresPayment || manualPaymentType === "CASH" || manualPaymentType === "WAIVED" ? "Approved" : "Pending"),
                    },
                  ]
                  : undefined
              }
              contextNote={
                hasStartedForEnrol
                  ? { left: "Player joins remaining days in their selected division", right: `DIVISION: ${effectiveEnrolDivision.toUpperCase()}` }
                  : !selectedTournament.requiresPayment || manualPaymentType === "CASH" || manualPaymentType === "WAIVED"
                    ? { left: "Player will be immediately eligible for Flights & Tee Times", right: manualPaymentType === "WAIVED" ? "FEE WAIVED" : "ELIGIBLE FOR FLIGHTS" }
                    : { left: "You can mark them Paid anytime from Registrations", right: "PAYMENT PENDING" }
              }
              cancelLabel="Cancel"
              actionLabel={
                !selectedTournament.requiresPayment || manualPaymentType === "CASH"
                  ? "Enrol as Paid"
                  : manualPaymentType === "WAIVED"
                    ? "Enrol as Waived"
                    : "Enrol as Unpaid"
              }
              actionVariant="default"
              showArrow
              isActionLoading={isRegistering}
              onAction={async () => {
                if (!confirmEnrolPlayer) return;
                const targetId = confirmEnrolPlayer.id;
                await handleRegisterPlayer(targetId, hasStartedForEnrol ? effectiveEnrolDivision : undefined);
                setConfirmEnrolPlayer(null);
              }}
            >
              <div className="space-y-3 text-left">
                {selectedTournament.requiresPayment && (
                  <div>
                    <label className="block text-[11px] font-medium uppercase tracking-[0.14em] text-[#94A3B8] mb-1.5">
                      Payment Status
                    </label>
                    <div className="grid grid-cols-3 p-1 bg-[#E8F1EC]/60 rounded-xl gap-1 border border-[#E1EFE5]">
                      <button
                        type="button"
                        onClick={() => setManualPaymentType("CASH")}
                        className={cn(
                          "py-2 px-2.5 rounded-lg text-[13px] transition-all cursor-pointer flex items-center justify-center gap-1.5 whitespace-nowrap",
                          manualPaymentType === "CASH"
                            ? "bg-white text-[#009A60] font-semibold shadow-xs"
                            : "text-[#475569] font-medium hover:text-[#0F172A]"
                        )}
                      >
                        <SolidCheckCircle className="w-4 h-4 shrink-0 text-[#009A60]" />
                        Paid
                      </button>
                      <button
                        type="button"
                        onClick={() => setManualPaymentType("WAIVED")}
                        className={cn(
                          "py-2 px-2.5 rounded-lg text-[13px] transition-all cursor-pointer flex items-center justify-center gap-1.5 whitespace-nowrap",
                          manualPaymentType === "WAIVED"
                            ? "bg-white text-[#009A60] font-semibold shadow-xs"
                            : "text-[#475569] font-medium hover:text-[#0F172A]"
                        )}
                      >
                        <SolidShieldCheck className="w-4 h-4 shrink-0 text-[#009A60]" />
                        Waived
                      </button>
                      <button
                        type="button"
                        onClick={() => setManualPaymentType("UNPAID")}
                        className={cn(
                          "py-2 px-2.5 rounded-lg text-[13px] transition-all cursor-pointer flex items-center justify-center gap-1.5 whitespace-nowrap",
                          manualPaymentType === "UNPAID"
                            ? "bg-white text-rose-600 font-semibold shadow-xs"
                            : "text-[#475569] font-medium hover:text-[#0F172A]"
                        )}
                      >
                        <SolidClock className="w-4 h-4 shrink-0 text-rose-500" />
                        Unpaid
                      </button>
                    </div>
                  </div>
                )}

                {hasStartedForEnrol && (
                  <div>
                    <label className="block text-[11px] font-medium uppercase tracking-[0.14em] text-[#94A3B8] mb-1.5">
                      Ranking Division
                    </label>
                    <div className="grid grid-cols-3 gap-2">
                      {GOLF_DIVISIONS.map((div) => {
                        const isDay1Locked = day1DivisionSet.has(div);
                        const active = !isDay1Locked && effectiveEnrolDivision === div;
                        return (
                          <button
                            key={div}
                            type="button"
                            disabled={isDay1Locked}
                            title={isDay1Locked ? `${div} started on Day 1 and is locked for new players` : `Place player in ${div}`}
                            onClick={() => { if (!isDay1Locked) setEnrolDivision(div); }}
                            className={cn(
                              "h-9 px-2.5 rounded-xl text-[12px] font-medium border transition-all inline-flex items-center justify-center gap-1.5 whitespace-nowrap",
                              isDay1Locked
                                ? "bg-slate-100 text-slate-400 border-slate-200 cursor-not-allowed opacity-65"
                                : active
                                  ? div === "Professional"
                                    ? "bg-[#0F172A] text-white border-[#0F172A] font-semibold cursor-pointer"
                                    : "bg-[#009A60] text-white border-[#009A60] font-semibold cursor-pointer"
                                  : "bg-[#F5FAF6] text-[#475569] border-[#E1EFE5] hover:border-[#009A60]/50 cursor-pointer"
                            )}
                          >
                            {renderDivisionIcon(div, isDay1Locked)}
                            <span>{div}</span>
                          </button>
                        );
                      })}
                    </div>
                    <p className="text-[12px] text-[#64748B] mt-1.5">
                      Divisions that started on Day 1 are locked to keep championship rankings separate.
                    </p>
                  </div>
                )}
              </div>
            </ActionModal>

            {/* Invite Players Confirmation Modal (reuses the same Day-1 lock & 3-column division grid) */}
                {(() => {
                  const inviteCount = confirmInvitePlayers?.length || 0;
                  const firstInvitee = confirmInvitePlayers?.[0];
                  const firstInviteeLabel = firstInvitee
                    ? `${firstInvitee.firstName || ""} ${firstInvitee.lastName || ""}`.trim() || firstInvitee.email || firstInvitee.phone || "Player"
                    : "";
                  const allHavePlayerDivision = Boolean(
                    confirmInvitePlayers &&
                    confirmInvitePlayers.length > 0 &&
                    confirmInvitePlayers.every((p) => Boolean(p.playerType))
                  );
                  const uniqueSelectedDivisions = allHavePlayerDivision
                    ? Array.from(new Set((confirmInvitePlayers || []).map((p) => String(p.playerType))))
                    : [];
                  const effectiveInviteDivision =
                    !day1DivisionSet.has(inviteDivision)
                      ? inviteDivision
                      : availableEnrolDivisions.includes("Guest")
                        ? "Guest"
                        : (availableEnrolDivisions[0] || "Guest");
                  const displayInviteDivision = allHavePlayerDivision
                    ? (uniqueSelectedDivisions.length === 1 ? uniqueSelectedDivisions[0] : "Multiple")
                    : effectiveInviteDivision;
                  const inviteIsPaid = !selectedTournament.requiresPayment || invitePaymentType === "CASH" || invitePaymentType === "WAIVED";

                  const verbCap = allHavePlayerDivision ? "Add" : "Invite";
                  const verbPast = allHavePlayerDivision ? "added" : "invited";

                  return (
                    <ActionModal
                      isOpen={Boolean(confirmInvitePlayers && confirmInvitePlayers.length > 0)}
                      onClose={() => { if (!isSubmittingInvite) setConfirmInvitePlayers(null); }}
                      title={allHavePlayerDivision ? `Confirm Add Player${inviteCount === 1 ? "" : "s"}` : "Confirm Player Invitation"}
                      subtitle={`Add & Invite · ${selectedTournament.name}`}
                      iconType={inviteIsPaid ? "success" : "warning"}
                      heading={
                        !selectedTournament.requiresPayment
                          ? allHavePlayerDivision
                            ? `Add ${inviteCount} player${inviteCount === 1 ? "" : "s"} to tournament?`
                            : `Send ${inviteCount} tournament invitation${inviteCount === 1 ? "" : "s"}?`
                          : invitePaymentType === "CASH"
                            ? `${verbCap} ${inviteCount} player${inviteCount === 1 ? "" : "s"} as Paid?`
                            : invitePaymentType === "WAIVED"
                              ? `${verbCap} ${inviteCount} player${inviteCount === 1 ? "" : "s"} as Waived?`
                              : `${verbCap} ${inviteCount} player${inviteCount === 1 ? "" : "s"} as Unpaid?`
                      }
                      description={
                        inviteCount > 0 ? (
                          !selectedTournament.requiresPayment ? (
                            <>
                              <strong className="font-semibold text-[#0F172A]">
                                {inviteCount === 1 ? firstInviteeLabel : `${inviteCount} players`}
                              </strong>{" "}
                              {allHavePlayerDivision
                                ? "will be added to this tournament and ready for Flights & Tee Times."
                                : `will receive direct email invitation${inviteCount === 1 ? "" : "s"} with a registration link for this tournament.`}
                            </>
                          ) : invitePaymentType === "CASH" ? (
                            <>
                              <strong className="font-semibold text-[#0F172A]">
                                {inviteCount === 1 ? firstInviteeLabel : `${inviteCount} players`}
                              </strong>{" "}
                              will be {verbPast} as <strong className="font-semibold text-[#009A60]">Paid (Cash / Direct)</strong> and ready for Flights &amp; Tee Times once their profile is active.
                            </>
                          ) : invitePaymentType === "WAIVED" ? (
                            <>
                              <strong className="font-semibold text-[#0F172A]">
                                {inviteCount === 1 ? firstInviteeLabel : `${inviteCount} players`}
                              </strong>{" "}
                              will be {verbPast} with a <strong className="font-semibold text-[#009A60]">Waived Fee</strong> (eligible for Flights &amp; Tee Times, ₦0 added to revenue).
                            </>
                          ) : (
                            <>
                              <strong className="font-semibold text-[#0F172A]">
                                {inviteCount === 1 ? firstInviteeLabel : `${inviteCount} players`}
                              </strong>{" "}
                              will be {verbPast} as <strong className="font-semibold text-amber-700">Unpaid (Pending)</strong>. They will appear in Flights &amp; Tee Times once marked as Paid.
                            </>
                          )
                        ) : null
                      }
                      metrics={
                        inviteCount > 0
                          ? [
                            { label: allHavePlayerDivision ? "Players" : "Invitees", value: inviteCount },
                            {
                              label: "Payment",
                              value: !selectedTournament.requiresPayment
                                ? "Free"
                                : invitePaymentType === "CASH"
                                  ? "Paid"
                                  : invitePaymentType === "WAIVED"
                                    ? "Waived"
                                    : "Unpaid",
                              highlight: inviteIsPaid,
                            },
                            {
                              label: (hasStartedForEnrol || allHavePlayerDivision) ? "Division" : "Status",
                              value: (hasStartedForEnrol || allHavePlayerDivision)
                                ? displayInviteDivision
                                : inviteIsPaid
                                  ? "Approved"
                                  : "Pending",
                            },
                          ]
                          : undefined
                      }
                      contextNote={
                        hasStartedForEnrol && !allHavePlayerDivision
                          ? {
                            left: "Players join remaining days in their selected division",
                            right: `DIVISION: ${effectiveInviteDivision.toUpperCase()}`,
                          }
                          : undefined
                      }
                      cancelLabel="Cancel"
                      actionLabel={
                        !selectedTournament.requiresPayment
                          ? allHavePlayerDivision
                            ? `Add Player${inviteCount === 1 ? "" : "s"}`
                            : `Send Invitation${inviteCount === 1 ? "" : "s"}`
                          : invitePaymentType === "CASH"
                            ? `${verbCap} Player as Paid`
                            : invitePaymentType === "WAIVED"
                              ? `${verbCap} Player as Waived`
                              : `${verbCap} Player as Unpaid`
                      }
                      actionVariant="default"
                      showArrow
                      isActionLoading={isSubmittingInvite}
                      onAction={async () => {
                        if (!confirmInvitePlayers || confirmInvitePlayers.length === 0) return;
                        const playersToSend = [...confirmInvitePlayers];
                        await handleSendInvite(
                          playersToSend,
                          invitePaymentType,
                          hasStartedForEnrol && !allHavePlayerDivision ? effectiveInviteDivision : undefined
                        );
                        setConfirmInvitePlayers(null);
                      }}
                    >
                      <div className="space-y-3 text-left">
                        {selectedTournament.requiresPayment && (
                          <div>
                            <label className="block text-[11px] font-medium uppercase tracking-[0.14em] text-[#94A3B8] mb-1.5">
                              Payment Status
                            </label>
                            <div className="grid grid-cols-3 p-1 bg-[#E8F1EC]/60 rounded-xl gap-1 border border-[#E1EFE5]">
                              <button
                                type="button"
                                onClick={() => setInvitePaymentType("CASH")}
                                className={cn(
                                  "py-2 px-2.5 rounded-lg text-[13px] transition-all cursor-pointer flex items-center justify-center gap-1.5 whitespace-nowrap",
                                  invitePaymentType === "CASH"
                                    ? "bg-white text-[#009A60] font-semibold shadow-xs"
                                    : "text-[#475569] font-medium hover:text-[#0F172A]"
                                )}
                              >
                                <SolidCheckCircle className="w-4 h-4 shrink-0 text-[#009A60]" />
                                Paid
                              </button>
                              <button
                                type="button"
                                onClick={() => setInvitePaymentType("WAIVED")}
                                className={cn(
                                  "py-2 px-2.5 rounded-lg text-[13px] transition-all cursor-pointer flex items-center justify-center gap-1.5 whitespace-nowrap",
                                  invitePaymentType === "WAIVED"
                                    ? "bg-white text-[#009A60] font-semibold shadow-xs"
                                    : "text-[#475569] font-medium hover:text-[#0F172A]"
                                )}
                              >
                                <SolidShieldCheck className="w-4 h-4 shrink-0 text-[#009A60]" />
                                Waived
                              </button>
                              <button
                                type="button"
                                onClick={() => setInvitePaymentType("UNPAID")}
                                className={cn(
                                  "py-2 px-2.5 rounded-lg text-[13px] transition-all cursor-pointer flex items-center justify-center gap-1.5 whitespace-nowrap",
                                  invitePaymentType === "UNPAID"
                                    ? "bg-white text-rose-600 font-semibold shadow-xs"
                                    : "text-[#475569] font-medium hover:text-[#0F172A]"
                                )}
                              >
                                <SolidClock className="w-4 h-4 shrink-0 text-rose-500" />
                                Unpaid
                              </button>
                            </div>
                          </div>
                        )}

                        {hasStartedForEnrol && !allHavePlayerDivision && (
                          <div>
                            <label className="block text-[11px] font-medium uppercase tracking-[0.14em] text-[#94A3B8] mb-1.5">
                              Ranking Division
                            </label>
                            <div className="grid grid-cols-3 p-1 bg-[#E8F1EC]/60 rounded-xl gap-1 border border-[#E1EFE5]">
                              {GOLF_DIVISIONS.map((div) => {
                                const isDay1Locked = day1DivisionSet.has(div);
                                const active = !isDay1Locked && effectiveInviteDivision === div;
                                return (
                                  <button
                                    key={div}
                                    type="button"
                                    disabled={isDay1Locked}
                                    title={isDay1Locked ? `${div} started on Day 1 and is locked for new players` : `Place invited players in ${div}`}
                                    onClick={() => { if (!isDay1Locked) setInviteDivision(div); }}
                                    className={cn(
                                      "py-2 px-2.5 rounded-lg text-[12px] transition-all inline-flex items-center justify-center gap-1.5 whitespace-nowrap",
                                      isDay1Locked
                                        ? "text-slate-400 cursor-not-allowed opacity-50"
                                        : active
                                          ? "bg-white text-[#009A60] font-semibold shadow-xs cursor-pointer"
                                          : "text-[#475569] font-medium hover:text-[#0F172A] cursor-pointer"
                                    )}
                                  >
                                    {renderDivisionIcon(div, isDay1Locked)}
                                    <span>{div}</span>
                                  </button>
                                );
                              })}
                            </div>
                            <p className="text-[12px] text-[#64748B] mt-1.5">
                              Divisions that started on Day 1 are locked to keep championship rankings separate.
                            </p>
                          </div>
                        )}
                      </div>
                    </ActionModal>
                        );
            })()}
                      </>
                      );
      })()}

                      {/* Handicap Ineligibility Modal */}
                      <HandicapIneligibleModal
                        isOpen={handicapModalData.isOpen}
                        onClose={() => setHandicapModalData(prev => ({ ...prev, isOpen: false }))}
                        playerName={handicapModalData.playerName}
                        userHandicap={handicapModalData.userHandicap}
                        maxHandicap={handicapModalData.maxHandicap}
                        minHandicap={handicapModalData.minHandicap}
                        message={handicapModalData.message}
                      />

                      {/* TV Sponsors & Broadcast Overlays Modal */}
                      {selectedTournament && (
                        <TvSponsorsModal
                          isOpen={isSponsorsModalOpen}
                          onClose={() => setIsSponsorsModalOpen(false)}
                          tournamentId={selectedTournament.id}
                          tournamentName={selectedTournament.name}
                          isSuperAdmin={isSuperAdmin}
                          initialSponsors={selectedTournament.sponsors}
                          initialSettings={selectedTournament.tvSponsorSettings}
                          onSaved={(nextSponsors, nextSettings) => {
                            setSelectedTournament((prev) =>
                              prev
                                ? {
                                    ...prev,
                                    sponsors: nextSponsors,
                                    tvSponsorSettings: nextSettings,
                                  }
                                : prev
                            );
                          }}
                        />
                      )}
                    </div >
                  );
                }

export function TournamentDetailWorkspace({role}: {role: TournamentDetailRole }) {
  return (
                <Suspense fallback={null}>
                  <TournamentDetailWorkspaceInner role={role} />
                </Suspense>
                );
}
