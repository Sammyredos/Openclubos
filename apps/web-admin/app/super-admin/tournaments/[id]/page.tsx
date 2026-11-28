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
  type RegistrationListItem,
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

const TABS = [
  { id: "players", label: "Registered Players", icon: SolidUsers },
  { id: "register", label: "Quick Player Registration", icon: SolidUserPlus },
  { id: "invite", label: "Invite a Player", icon: SolidSend },
  { id: "waitlist", label: "Waitlisted Players", icon: SolidClock },
  { id: "groupings", label: "Flights & Tee Times", icon: SolidCalendar },
  { id: "penalize", label: "Committee Actions", icon: SolidShieldCheck },
] as const;

type TabId = typeof TABS[number]["id"];


const CLIENT_REGISTRATIONS_MAX = 250;

function ViewTournamentPageInner() {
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
  const [isPublishTournamentModalOpen, setIsPublishTournamentModalOpen] = useState(false);

  // Sync ?action=cancel / ?action=delete query parameters from Dashboard More menu
  useEffect(() => {
    const action = searchParams.get("action");
    if (!action || !selectedTournament) return;
    if (action === "cancel") {
      if (selectedTournament.statusKey !== "COMPLETED" && selectedTournament.statusKey !== "CANCELLED") {
        setIsCancelModalOpen(true);
      }
      router.replace(pathname);
    } else if (action === "delete") {
      if (selectedTournament.registrations > 0) {
        toast.error("This tournament has registered players. You cannot delete it. Please cancel it instead.");
      } else {
        setDeleteConfirmText("");
        setIsDeleteModalOpen(true);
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
    const isConcluded = selectedTournament.statusKey === "CANCELLED" || selectedTournament.statusKey === "COMPLETED" || (selectedTournament as any).status === "COMPLETED" || (selectedTournament as any).status === "CANCELLED";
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
      const failures = results.filter(r => r.status === "rejected") as PromiseRejectedResult[];
      const failedEmails = finalEmails.filter((_, idx) => results[idx].status === "rejected");

      if (failures.length === 0) {
        toast.success(`Successfully sent ${successes} invitation(s)`, { id: toastId });
        setInviteEmails([]);
      } else {
        const errorReasons = failures.map((f, i) => {
          const email = failedEmails[i] || "";
          const reason = f.reason instanceof Error ? f.reason.message : "Failed to send invitation";
          return finalEmails.length > 1 ? `${email}: ${reason}` : reason;
        });

        const distinctReasons = Array.from(new Set(errorReasons));
        const combinedMessage = distinctReasons.join(" • ");

        if (successes === 0) {
          toast.error(combinedMessage || `Failed to send ${failures.length} invitation(s).`, { id: toastId });
        } else {
          toast.error(`Sent ${successes} invite(s). Failed ${failures.length}: ${combinedMessage}`, { id: toastId });
        }
        setInviteEmails(failedEmails);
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
  const [manualPaymentType, setManualPaymentType] = useState<"UNPAID" | "CASH">("UNPAID");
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
          fetchWaitlistData();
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
          fetchWaitlistData();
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
      await registerForTournament({
        tournamentId: selectedTournament.id,
        userId,
        ...(divisionOverride ? { playerType: divisionOverride } : {}),
        paymentStatus: (!selectedTournament.requiresPayment || manualPaymentType === "CASH") ? "PAID" : "UNPAID",
        status: (!selectedTournament.requiresPayment || manualPaymentType === "CASH") ? "APPROVED" : "PENDING",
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
    router.push(`/super-admin/tournaments/${tournament.id}/edit`);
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
        router.push("/super-admin/tournaments");
      })
      .catch((e: unknown) => {
        toast.error(e instanceof Error ? e.message : "Failed to delete tournament", { id: toastId });
      })
      .finally(() => setMutating(false));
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
        <Button onClick={() => router.push("/super-admin/tournaments")} className="mt-4 bg-[#009A60] hover:bg-[#008754] text-white">
          Back to Tournaments
        </Button>
      </div>
    );
  }

  return (
    <div className="w-full max-w-full font-sans space-y-6">
      {/* Tournament Header Card */}
      <div className="bg-white rounded-3xl border border-[#E1EFE5] shadow-xs">
        {/* Top Details Row */}
        <div className="p-5 sm:p-6 flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="flex items-start md:items-center gap-4">
            <NextLink
              href="/super-admin/tournaments"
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

          <div className="flex flex-wrap items-center gap-3">
            {selectedTournament.statusKey === "DRAFT" && (
              <Button
                onClick={() => setIsPublishTournamentModalOpen(true)}
                disabled={mutating}
                className="px-4 py-2.5 rounded-xl bg-[#009A60] hover:bg-[#008754] text-white text-[14px] font-medium shadow-lg shadow-[#009A60]/25 flex items-center gap-2 transition-colors cursor-pointer"
              >
                <SolidSend className="w-3.5 h-3.5" />
                Publish Now
              </Button>
            )}

            {selectedTournament.statusKey !== "COMPLETED" && selectedTournament.statusKey !== "CANCELLED" && (
              <NextLink
                href={`/super-admin/tournaments/${selectedTournament.id}/edit`}
                className="px-4 py-2.5 rounded-xl border border-[#E1EFE5] bg-white text-[14px] font-medium text-[#334155] hover:text-[#009A60] hover:border-[#009A60] transition-colors flex items-center gap-2 shadow-xs cursor-pointer no-underline"
              >
                <Edit2 className="w-3.5 h-3.5" />
                Edit Tournament
              </NextLink>
            )}

            <button
              onClick={handleExportCSV}
              className="px-4 py-2.5 rounded-xl border border-[#E1EFE5] bg-white text-[14px] font-medium text-[#334155] hover:text-[#009A60] hover:border-[#009A60] transition-colors flex items-center gap-2 shadow-xs cursor-pointer"
            >
              <SolidDownload className="w-3.5 h-3.5" />
              Export
            </button>

            <button
              onClick={() => {
                const baseUrl = window.location.origin.replace("admin.", "app.");
                const link = `${baseUrl}/tournaments/${selectedTournament.id}`;
                navigator.clipboard.writeText(link);
                toast.success("Tournament link copied to clipboard");
              }}
              className="px-4 py-2.5 rounded-xl bg-[#009A60] hover:bg-[#008754] text-white text-[14px] font-medium shadow-lg shadow-[#009A60]/25 transition-colors flex items-center gap-2 cursor-pointer"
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
              <p className="text-[14px] text-[#64748B] font-normal mt-0.5">This tournament has concluded. Registrations are locked and the roster is read-only.</p>
            </div>
          </div>
          <span className="px-3 py-1 rounded-full bg-white border border-[#E1EFE5] text-[#64748B] text-[12px] font-semibold shadow-xs flex items-center gap-1.5 self-start sm:self-auto">
            <Lock className="w-3.5 h-3.5 text-[#94A3B8]" />
            Read-only
          </span>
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
          <div className="bg-white border border-[#E1EFE5] rounded-3xl p-5 shadow-xs">
            <p className="text-[11px] font-medium uppercase tracking-[0.14em] text-[#94A3B8] px-2 mb-3">
              Tournament Menu
            </p>
            <div className="space-y-1.5">
              {TABS.map((tab) => {
                const isActive = activeTab === tab.id;
                const isShotgun = selectedTournament?.startType === "SHOTGUN";
                const label = tab.id === "groupings"
                  ? (isShotgun ? "Holes & Start Times" : "Flights & Tee Times")
                  : tab.label;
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
            </div>
          </div>
        </div>

        {/* Right Column - Main Tab Panels */}
        <div className="flex-1 min-w-0 w-full">
          {/* TABS 1: Registered Players */}
          {activeTab === "players" && (
            <div className="bg-white rounded-3xl border border-[#E1EFE5] shadow-xs overflow-hidden">
              {/* Filtered Tabs & Actions Header Row */}
              <div className="p-5 sm:p-6 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                <div className="inline-flex p-1 bg-[#E8F1EC]/60 rounded-xl gap-1 border border-[#E1EFE5] overflow-x-auto max-w-full">
                  {[
                    { label: "All Players", val: "All Status", count: statusCounts.all },
                    { label: "Approved", val: "APPROVED", count: statusCounts.approved },
                    { label: "Pending", val: "PENDING", count: statusCounts.pending },
                    { label: "Waitlisted", val: "WAITLISTED", count: statusCounts.waitlisted },
                    { label: "Rejected", val: "REJECTED", count: statusCounts.rejected },
                    { label: "Disqualified", val: "DISQUALIFIED", count: statusCounts.disqualified },
                  ].map((tab) => {
                    const isSelected = registrationsStatusFilter === tab.val;
                    return (
                      <button
                        key={tab.label}
                        type="button"
                        onClick={() => {
                          setRegistrationsPage(1);
                          if (registrationsMode === "server") setRegistrationsLoading(true);
                          setRegistrationsStatusFilter(tab.val as any);
                        }}
                        className={cn(
                          "px-3.5 py-2 rounded-lg text-[14px] transition-all cursor-pointer whitespace-nowrap flex items-center gap-1.5",
                          isSelected
                            ? "bg-white text-[#009A60] font-semibold shadow-xs"
                            : "text-[#475569] hover:text-[#0F172A] font-medium"
                        )}
                      >
                        <span>{tab.label}</span>
                        <span className={cn(
                          "text-[12px] px-1.5 py-0.5 rounded-full font-medium",
                          isSelected ? "bg-[#E8F5ED] text-[#009A60]" : "bg-black/5 text-[#64748B]"
                        )}>
                          {tab.count}
                        </span>
                      </button>
                    );
                  })}
                </div>

                <div className="flex items-center gap-3">
                  <button
                    type="button"
                    onClick={() => setActiveTab("waitlist")}
                    className="bg-white hover:bg-[#E8F5ED] text-[#334155] hover:text-[#009A60] border border-[#E1EFE5] hover:border-[#009A60] rounded-xl text-[14px] font-medium px-4 py-2.5 shadow-xs flex items-center gap-2 transition-colors cursor-pointer"
                  >
                    <SolidClock className="w-3.5 h-3.5 text-[#009A60]" />
                    <span>Waitlist</span>
                    <span className="text-[12px] px-1.5 py-0.5 rounded-full bg-[#E8F5ED] text-[#009A60] font-medium">
                      {statusCounts.waitlisted}
                    </span>
                  </button>
                  <button
                    type="button"
                    disabled={selectedTournament.statusKey === "CANCELLED" || selectedTournament.statusKey === "COMPLETED"}
                    onClick={() => setActiveTab("invite")}
                    className="bg-[#009A60] hover:bg-[#008754] text-white rounded-xl text-[14px] font-medium px-4 py-2.5 shadow-md shadow-[#009A60]/20 flex items-center gap-2 transition-colors disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
                    title={selectedTournament.statusKey === "COMPLETED" ? "Tournament is completed" : undefined}
                  >
                    <SolidUserPlus className="w-3.5 h-3.5" />
                    <span>Invite Player</span>
                  </button>
                </div>
              </div>

              {/* Horizontal Line Divider */}
              <div className="border-b border-[#E1EFE5]" />

              {/* Search & Filter Bar */}
              <div className="p-4 sm:p-5 bg-[#F8FBF9] border-b border-[#E1EFE5] flex flex-col md:flex-row md:items-center justify-between gap-3">
                <div className="relative flex-1">
                  <Search className="w-4 h-4 text-[#94A3B8] absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={registrationsSearch}
                    onChange={(e) => {
                      setRegistrationsPage(1);
                      if (registrationsMode === "server") setRegistrationsLoading(true);
                      setRegistrationsSearch(e.target.value);
                    }}
                    placeholder="Search player name, email, or registration ID..."
                    className="w-full pl-10 pr-4 h-10 rounded-xl border border-[#E8ECEA] bg-white text-[15px] font-normal text-[#334155] placeholder:text-[#94A3B8] focus:bg-white focus:border-[#12A862] focus:ring-[3px] focus:ring-[#12A862]/25 transition-all outline-none"
                  />
                </div>

                <div className="flex flex-wrap items-center gap-3">
                  <SearchableSelect
                    value={registrationsPaymentFilter}
                    onValueChange={(v: string) => {
                      setRegistrationsPage(1);
                      if (registrationsMode === "server") setRegistrationsLoading(true);
                      setRegistrationsPaymentFilter(v as any);
                    }}
                    searchable={false}
                    options={[
                      { value: "All Payments", label: "All Payments" },
                      { value: "PAID", label: "Paid" },
                      { value: "UNPAID", label: "Unpaid" },
                      { value: "REFUNDED", label: "Refunded" },
                    ]}
                    triggerClassName="h-10 text-[15px] font-normal rounded-xl bg-white"
                    className="w-40"
                  />
                  <SearchableSelect
                    value={registrationsGenderFilter}
                    onValueChange={(v: string) => {
                      setRegistrationsPage(1);
                      setRegistrationsGenderFilter(v as any);
                    }}
                    searchable={false}
                    options={[
                      { value: "All Genders", label: "All Genders" },
                      { value: "MALE", label: "Male" },
                      { value: "FEMALE", label: "Female" },
                    ]}
                    triggerClassName="h-10 text-[15px] font-normal rounded-xl bg-white"
                    className="w-36"
                  />
                </div>
              </div>

              {/* Table Area */}
              <div className="bg-white">
                {registrationsLoading ? (
                  <div className="divide-y divide-[#E1EFE5]/60 bg-white">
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
                ) : registrationsPageItems.length > 0 ? (
                  <div className="overflow-x-auto relative bg-white">
                    <table className="w-full text-left border-collapse min-w-[900px]">
                      <thead>
                        <tr className="bg-[#FAFCFB] border-b border-[#E1EFE5]/70 text-[12px] font-medium text-[#94A3B8] uppercase tracking-[0.14em]">
                          <th className="px-6 py-4 font-medium">PLAYER</th>
                          <th className="px-6 py-4 font-medium">REG ID</th>
                          <th className="px-6 py-4 font-medium">STATUS</th>
                          <th className="px-6 py-4 font-medium">PAYMENT</th>
                          <th className="px-6 py-4 font-medium">GENDER & AGE</th>
                          <th className="px-6 py-4 font-medium">HANDICAP</th>
                          <th className="px-6 py-4 font-medium">PENALTY</th>
                          <th className="px-6 py-4 font-medium text-right">ACTIONS</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#E1EFE5]/60 bg-white">
                        {registrationsPageItems.map((r) => {
                          const isFreeTournament = !selectedTournament.requiresPayment || !selectedTournament.entryFee || Number(selectedTournament.entryFee) <= 0;
                          const isPaid = r.paymentStatus === "PAID" || isFreeTournament;
                          const regCode = formatRegistrationCode(r.id, selectedTournament.startDate);
                          return (
                            <tr
                              key={r.id}
                              className={cn(
                                "hover:bg-[#F8FBF9] transition-colors border-b border-[#E1EFE5]/60 last:border-0",
                                r.status === "DISQUALIFIED" ? "bg-red-50/10 opacity-75" : ""
                              )}
                            >
                              {/* PLAYER */}
                              <td className="px-6 py-4">
                                <div className="flex items-center gap-3">
                                  <div className="w-9 h-9 rounded-full overflow-hidden border border-[#E1EFE5] shrink-0 bg-gray-50">
                                    <img
                                      src={r.user?.profilePhoto || `https://api.dicebear.com/7.x/avataaars/svg?seed=${encodeURIComponent(r.user?.email || r.id)}`}
                                      alt=""
                                      className="w-full h-full object-cover"
                                    />
                                  </div>
                                  <div className="min-w-0">
                                    <div className="flex items-center gap-1.5 flex-wrap">
                                      <span className="text-[16px] font-medium text-[#0F172A] truncate">
                                        {formatPlayerName(fullName(r.user?.firstName ?? null, r.user?.lastName ?? null), r.user as any)}
                                      </span>
                                      {((r.user as any)?.role === "CLUB_ADMIN" || (r.user as any)?.role === "MANAGER") && (
                                        <span className="px-1.5 py-0.5 rounded text-[10px] font-semibold uppercase tracking-[0.12em] bg-purple-100 text-purple-700">
                                          STAFF
                                        </span>
                                      )}
                                    </div>
                                    <p className="text-[12px] font-normal text-[#94A3B8] truncate mt-0.5">{r.user?.email}</p>
                                  </div>
                                </div>
                              </td>

                              {/* REG ID */}
                              <td className="px-6 py-4">
                                <button
                                  type="button"
                                  onClick={() => {
                                    navigator.clipboard?.writeText(regCode);
                                    toast.success(`Copied ${regCode}`);
                                  }}
                                  className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-[#F4F7F5] hover:bg-[#E8F5ED] border border-[#E1EFE5] text-[12px] font-semibold text-[#0F172A] hover:text-[#009A60] transition-colors cursor-pointer whitespace-nowrap"
                                  title="Copy Registration ID"
                                >
                                  <span>{regCode}</span>
                                  <Copy className="w-3 h-3 text-[#94A3B8]" />
                                </button>
                              </td>

                              {/* STATUS */}
                              <td className="px-6 py-4">
                                <span className={cn(
                                  "inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[12px] font-semibold uppercase",
                                  r.status === "APPROVED" ? "bg-[#E8F5ED] text-[#009A60]" :
                                    r.status === "PENDING" ? "bg-sky-50 text-sky-700" :
                                      r.status === "WAITLISTED" ? "bg-amber-50 text-amber-700" :
                                        r.status === "REJECTED" ? "bg-rose-50 text-rose-600" :
                                          "bg-slate-100 text-slate-700"
                                )}>
                                  <span className={cn(
                                    "w-1.5 h-1.5 rounded-full",
                                    r.status === "APPROVED" ? "bg-[#009A60]" :
                                      r.status === "PENDING" ? "bg-sky-500" :
                                        r.status === "WAITLISTED" ? "bg-amber-500" :
                                          r.status === "REJECTED" ? "bg-rose-500" :
                                            "bg-slate-500"
                                  )} />
                                  {r.status}
                                </span>
                              </td>

                              {/* PAYMENT */}
                              <td className="px-6 py-4">
                                <div className="flex flex-col items-start gap-1">
                                  <p className="text-[15px] font-semibold text-[#0F172A] whitespace-nowrap">
                                    {selectedTournament.entryFee !== null ? formatNaira(selectedTournament.entryFee) : "Free"}
                                  </p>
                                  <span className={cn(
                                    "inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[12px] font-semibold uppercase border",
                                    isPaid
                                      ? "bg-[#E8F5ED] text-[#009A60] border-emerald-200/70"
                                      : "bg-rose-50 text-rose-600 border-rose-200/70"
                                  )}>
                                    <span className={cn("w-1.5 h-1.5 rounded-full", isPaid ? "bg-[#009A60]" : "bg-rose-500")} />
                                    {isPaid ? "Paid" : "Unpaid"}
                                  </span>
                                </div>
                              </td>

                              {/* GENDER & AGE */}
                              <td className="px-6 py-4">
                                <div>
                                  <p className="text-[14px] font-normal text-[#0F172A]">
                                    {r.user?.gender ? formatTitleCase(r.user.gender) : "—"}
                                  </p>
                                  <p className="text-[12px] font-normal text-[#94A3B8] mt-0.5">
                                    {r.user?.dob ? (() => {
                                      const birthDate = new Date(r.user.dob);
                                      const today = new Date();
                                      let age = today.getFullYear() - birthDate.getFullYear();
                                      const m = today.getMonth() - birthDate.getMonth();
                                      if (m < 0 || (m === 0 && today.getDate() < birthDate.getDate())) age--;
                                      return `${age} years`;
                                    })() : "—"}
                                  </p>
                                </div>
                              </td>

                              {/* HANDICAP */}
                              <td className="px-6 py-4">
                                <div>
                                  <p className="text-[15px] font-semibold text-[#0F172A]">
                                    {r.user?.handicap !== undefined && r.user?.handicap !== null ? Number(r.user.handicap).toFixed(1) : "0.0"}
                                  </p>
                                  <p className={cn(
                                    "text-[12px] font-normal mt-0.5",
                                    (r.user?.handicap ?? 0) === 0 ? "text-[#009A60]" : "text-[#94A3B8]"
                                  )}>
                                    {(r.user?.handicap ?? 0) === 0 ? "Scratch" : "HCP"}
                                  </p>
                                </div>
                              </td>

                              {/* PENALTY */}
                              <td className="px-6 py-4">
                                {typeof r.extraStrokes === "number" && r.extraStrokes > 0 ? (
                                  <span className="inline-block px-2 py-0.5 rounded-md bg-amber-50 text-amber-700 border border-amber-200 text-xs font-bold">
                                    +{r.extraStrokes} STROKES
                                  </span>
                                ) : (
                                  <span className="text-[#94A3B8]">—</span>
                                )}
                              </td>

                              {/* ACTIONS */}
                              <td className="px-6 py-4 text-right">
                                <div className="flex items-center justify-end gap-2">
                                  <button
                                    type="button"
                                    onClick={() => setViewingRegistration(r)}
                                    title="View player"
                                    className="w-8 h-8 rounded-full bg-[#009A60] hover:bg-[#008754] text-white flex items-center justify-center transition-colors shadow-xs cursor-pointer"
                                  >
                                    <Eye className="w-4 h-4 text-white" />
                                  </button>

                                  {selectedTournament.statusKey !== "CANCELLED" && selectedTournament.statusKey !== "COMPLETED" && (
                                    <>
                                      {selectedTournament.entryFee !== null && !isPaid && (() => {
                                        const isUnaccepted = (!r.user?.firstName?.trim() && !r.user?.lastName?.trim()) || fullName(r.user?.firstName ?? null, r.user?.lastName ?? null) === "—";
                                        return (
                                          <div className="inline-flex rounded-md shadow-sm h-8">
                                            <button
                                              onClick={(e) => {
                                                if (isUnaccepted) return;
                                                if (activeMarkPaidDropdown === r.id) {
                                                  closeMarkPaidDropdown();
                                                } else {
                                                  setActiveMarkPaidDropdown(r.id);
                                                  setMarkPaidDropdownAnchorEl(e.currentTarget);
                                                }
                                              }}
                                              disabled={markingPaidId === r.id || isUnaccepted}
                                              className={cn(
                                                "h-8 pl-3 pr-2.5 inline-flex items-center justify-center gap-1.5 rounded-l-md bg-[#009A60] text-white transition-colors border border-[#009A60] border-r-[rgba(255,255,255,0.2)]",
                                                isUnaccepted ? "opacity-40 cursor-not-allowed" : "hover:bg-[#008754]",
                                                markingPaidId === r.id && "opacity-50"
                                              )}
                                              title={isUnaccepted ? "Cannot mark as paid until player accepts invitation" : "Mark as Paid"}
                                            >
                                              {markingPaidId === r.id ? (
                                                <Loader2 className="w-3.5 h-3.5 animate-spin text-white" />
                                              ) : (
                                                <Wallet className="w-3.5 h-3.5" />
                                              )}
                                              <span className="text-[14px] font-medium leading-none whitespace-nowrap">Mark Paid</span>
                                            </button>
                                            <button
                                              onClick={(e) => {
                                                if (isUnaccepted) return;
                                                if (activeMarkPaidDropdown === r.id) {
                                                  closeMarkPaidDropdown();
                                                } else {
                                                  setActiveMarkPaidDropdown(r.id);
                                                  setMarkPaidDropdownAnchorEl(e.currentTarget);
                                                }
                                              }}
                                              disabled={markingPaidId === r.id || isUnaccepted}
                                              className={cn(
                                                "h-8 px-1.5 inline-flex items-center justify-center rounded-r-md bg-[#009A60] text-white transition-colors border border-[#009A60] border-l-0",
                                                isUnaccepted ? "opacity-40 cursor-not-allowed" : "hover:bg-[#008754]",
                                                markingPaidId === r.id && "opacity-50"
                                              )}
                                              title={isUnaccepted ? "Payment Options" : "Payment Options"}
                                            >
                                              <ChevronDown className="w-3.5 h-3.5" />
                                            </button>
                                            <FloatingMenu
                                              open={activeMarkPaidDropdown === r.id}
                                              anchorEl={markPaidDropdownAnchorEl}
                                              onClose={closeMarkPaidDropdown}
                                              placement="bottom-end"
                                            >
                                              <div className="w-40 py-1 bg-white rounded-xl shadow-2xl border border-[#E1EFE5] flex flex-col p-1.5 z-20">
                                                <button
                                                  className="w-full px-3 py-2 flex items-center gap-2 text-left text-xs font-semibold text-[#0F172A] hover:bg-[#E8F5ED] hover:text-[#009A60] rounded-lg transition-colors cursor-pointer"
                                                  onClick={() => {
                                                    handleMarkPaid(r.id, "CASH");
                                                    closeMarkPaidDropdown();
                                                  }}
                                                >
                                                  <Banknote className="w-4 h-4 text-[#009A60]" />
                                                  Cash Payment
                                                </button>
                                                <button
                                                  className="w-full px-3 py-2 flex items-center gap-2 text-left text-xs font-semibold text-[#0F172A] hover:bg-[#E8F5ED] hover:text-[#009A60] rounded-lg transition-colors cursor-pointer"
                                                  onClick={() => {
                                                    handleMarkPaid(r.id, "BANK_TRANSFER");
                                                    closeMarkPaidDropdown();
                                                  }}
                                                >
                                                  <Landmark className="w-4 h-4 text-blue-500" />
                                                  Bank Transfer
                                                </button>
                                              </div>
                                            </FloatingMenu>
                                          </div>
                                        );
                                      })()}
                                      <Button
                                        size="sm"
                                        variant="outline"
                                        onClick={() => openRemovePlayer(r)}
                                        disabled={registrationActionId === r.id}
                                        title="Remove Player"
                                        className="h-8 w-8 p-0 bg-white rounded-lg border-red-100 text-rose-600 hover:bg-rose-50 flex items-center justify-center cursor-pointer"
                                      >
                                        <UserMinus className="w-4 h-4" />
                                      </Button>
                                    </>
                                  )}
                                </div>
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                ) : (
                  <div className="border-y border-[#E1EFE5] bg-white py-12">
                    <EmptyState
                      title="No registrations found"
                      description="Try adjusting your filters or search query to find what you're looking for."
                    />
                  </div>
                )}
              </div>

              {/* Pagination Footer */}
              {!registrationsLoading && registrationsFilteredTotal > 0 && (
                <div className="px-6 py-4 border-t border-[#E1EFE5] bg-[#FAFCFB] flex flex-col sm:flex-row sm:items-center justify-between gap-4 font-sans">
                  <p className="text-xs font-semibold text-[#64748B]">
                    Showing <span className="font-bold text-[#0F172A]">{(registrationsPage - 1) * registrationsPerPage + 1}–{Math.min(registrationsPage * registrationsPerPage, registrationsFilteredTotal)}</span> of{" "}
                    <span className="font-bold text-[#0F172A]">{formatWithCommas(registrationsFilteredTotal)}</span> registrations
                  </p>
                  <Pagination
                    currentPage={registrationsPage}
                    totalPages={Math.max(1, Math.ceil(registrationsFilteredTotal / registrationsPerPage))}
                    onPageChange={(p) => {
                      if (registrationsMode === "server") setRegistrationsLoading(true);
                      setRegistrationsPage(p);
                    }}
                  />
                </div>
              )}
            </div>
          )}

          {/* TABS: Invite Player */}
          {activeTab === "invite" && selectedTournament && (() => {
            const isConcluded = selectedTournament.statusKey === "CANCELLED" || selectedTournament.statusKey === "COMPLETED" || (selectedTournament as any).status === "COMPLETED" || (selectedTournament as any).status === "CANCELLED";
            return (
              <div className="bg-white rounded-3xl border border-[#E1EFE5] shadow-xs overflow-hidden">
                <div className="p-5 sm:p-6 border-b border-[#E1EFE5] flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div>
                    <h2 className="text-[16px] font-semibold text-[#0F172A]">Invite Players</h2>
                    <p className="text-[14px] font-normal text-[#64748B] mt-0.5">Send direct email invitations with unique registration links for this tournament.</p>
                  </div>

                  <div className="flex items-center gap-2.5">
                    <span className="text-[11px] font-medium uppercase tracking-[0.14em] text-[#94A3B8]">Queue:</span>
                    <span className="px-3.5 py-1.5 rounded-xl text-[12px] font-semibold bg-[#E8F5ED] text-[#009A60] border border-[#E1EFE5]">
                      {inviteEmails.length} Email{inviteEmails.length === 1 ? "" : "s"} Added
                    </span>
                  </div>
                </div>

                {/* Input / Control Bar matching Quick Player Registration */}
                <div className="p-4 sm:p-5 bg-[#F8FBF9] border-b border-[#E1EFE5]">
                  <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
                    <div className="relative flex-1">
                      <Mail className="w-4 h-4 text-[#94A3B8] absolute left-3.5 top-1/2 -translate-y-1/2" />
                      <input
                        type="email"
                        placeholder={isConcluded ? "Invitations closed for concluded tournament" : "Enter player email and press Enter or comma..."}
                        value={emailInput}
                        onChange={(e) => setEmailInput(e.target.value)}
                        onKeyDown={handleEmailKeyDown}
                        onPaste={handleEmailPaste}
                        disabled={isSubmittingInvite || isConcluded}
                        className="w-full pl-10 pr-4 h-10 rounded-xl border border-[#E1EFE5] bg-white text-[15px] font-normal text-[#0F172A] placeholder:text-[#94A3B8] focus:border-[#009A60] focus:ring-2 focus:ring-[#009A60]/10 transition-all outline-none disabled:cursor-not-allowed"
                      />
                    </div>
                    <Button
                      type="button"
                      onClick={() => {
                        if (emailInput.trim()) {
                          addEmails(emailInput);
                        }
                      }}
                      disabled={!emailInput.trim() || isSubmittingInvite || isConcluded}
                      className="h-10 px-4 rounded-xl border border-[#E1EFE5] bg-white text-[#334155] hover:bg-slate-50 text-[14px] font-medium shadow-xs transition-colors cursor-pointer shrink-0"
                    >
                      <Plus className="w-4 h-4 mr-1.5" />
                      Add Email
                    </Button>
                    <Button
                      type="button"
                      onClick={handleSendInvite}
                      disabled={isSubmittingInvite || isConcluded || (inviteEmails.length === 0 && !emailInput.trim())}
                      className="h-10 px-5 rounded-xl bg-[#009A60] hover:bg-[#008754] text-white text-[14px] font-medium shadow-lg shadow-[#009A60]/25 transition-all cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed flex items-center gap-2 shrink-0"
                    >
                      <UserPlus className="w-4 h-4" />
                      {isSubmittingInvite ? "Sending..." : "Send Invitations"}
                    </Button>
                  </div>
                </div>

                <div className="bg-white">
                  <div className="min-h-[300px]">
                    {inviteEmails.length > 0 ? (
                      <div className="overflow-x-auto relative bg-white">
                        <table className="w-full text-left border-collapse min-w-[700px]">
                          <thead>
                            <tr className="bg-[#FAFCFB] border-b border-[#E1EFE5] text-[12px] font-medium text-[#94A3B8] uppercase tracking-[0.14em]">
                              <th className="px-6 py-4 font-medium">RECIPIENT</th>
                              <th className="px-6 py-4 font-medium">STATUS</th>
                              <th className="px-6 py-4 font-medium text-right">ACTIONS</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-[#E1EFE5]/60 bg-white">
                            {inviteEmails.map((email) => (
                              <tr key={email} className="transition-all hover:bg-[#F8FBF9]">
                                <td className="px-6 py-4">
                                  <div className="flex items-center gap-3">
                                    <div className="w-9 h-9 rounded-full overflow-hidden flex-shrink-0 border border-[#E1EFE5] bg-slate-50">
                                      <img
                                        src={`https://api.dicebear.com/7.x/avataaars/svg?seed=${encodeURIComponent(email)}`}
                                        alt=""
                                        className="w-full h-full object-cover"
                                      />
                                    </div>
                                    <div className="min-w-0">
                                      <p className="text-[16px] font-medium text-[#0F172A] truncate">
                                        {email}
                                      </p>
                                      <p className="text-[12px] font-normal text-[#94A3B8] truncate mt-0.5">Invited Golfer</p>
                                    </div>
                                  </div>
                                </td>
                                <td className="px-6 py-4">
                                  <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[12px] font-semibold uppercase bg-sky-50 text-sky-700">
                                    <span className="w-1.5 h-1.5 rounded-full bg-sky-500" />
                                    Ready to Send
                                  </span>
                                </td>
                                <td className="px-6 py-4 text-right">
                                  <button
                                    type="button"
                                    onClick={() => removeEmail(email)}
                                    disabled={isSubmittingInvite || isConcluded}
                                    className="px-3 py-1.5 rounded-xl border border-rose-200 bg-rose-50 text-rose-600 hover:bg-rose-100 text-[14px] font-medium transition-colors cursor-pointer"
                                  >
                                    Remove
                                  </button>
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    ) : (
                      <div className="py-16 text-center">
                        <EmptyState
                          variant="minimal"
                          icon={Mail}
                          title="No Recipients in Queue"
                          description="Type an email address in the field above or paste a list of emails to send tournament invitations."
                        />
                      </div>
                    )}
                  </div>
                </div>

                <div className="p-4 sm:p-5 border-t border-[#E1EFE5] bg-[#FAFCFB] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <p className="text-[12px] text-[#64748B] font-normal">
                    Invited players will receive an email invitation containing tournament schedule, format, and personal join link.
                  </p>
                  {inviteEmails.length > 0 && (
                    <button
                      type="button"
                      onClick={() => setInviteEmails([])}
                      disabled={isSubmittingInvite}
                      className="text-[14px] font-medium text-rose-600 hover:text-rose-700 transition-colors self-start sm:self-auto cursor-pointer"
                    >
                      Clear All
                    </button>
                  )}
                </div>
              </div>
            );
          })()}

          {/* TABS 2: Register Player Inline */}
          {activeTab === "register" && (
            <div className="bg-white rounded-3xl border border-[#E1EFE5] shadow-xs overflow-hidden">
              <div className="p-5 sm:p-6 border-b border-[#E1EFE5] flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                  <h2 className="text-[16px] font-semibold text-[#0F172A]">Quick Player Registration</h2>
                  <p className="text-[14px] font-normal text-[#64748B] mt-0.5">Directly search and enrol members into this tournament.</p>
                </div>

                {selectedTournament?.requiresPayment && (
                  <div className="flex items-center gap-2.5">
                    <span className="text-[11px] font-medium uppercase tracking-[0.14em] text-[#94A3B8]">Initial Payment:</span>
                    <div className="inline-flex p-1 bg-[#E8F1EC]/60 rounded-xl gap-1 border border-[#E1EFE5]">
                      <button
                        type="button"
                        onClick={() => setManualPaymentType('UNPAID')}
                        className={cn(
                          "px-3.5 py-1.5 rounded-lg text-[14px] transition-all cursor-pointer whitespace-nowrap inline-flex items-center gap-1.5",
                          manualPaymentType === 'UNPAID'
                            ? "bg-rose-50 text-rose-600 font-semibold border border-rose-200/80 shadow-xs"
                            : "text-[#475569] font-medium hover:text-rose-600"
                        )}
                      >
                        <span className="w-1.5 h-1.5 rounded-full bg-rose-500" />
                        Unpaid
                      </button>
                      <button
                        type="button"
                        onClick={() => setManualPaymentType('CASH')}
                        className={cn(
                          "px-3.5 py-1.5 rounded-lg text-[14px] transition-all cursor-pointer whitespace-nowrap inline-flex items-center gap-1.5",
                          manualPaymentType === 'CASH'
                            ? "bg-[#E8F5ED] text-[#009A60] font-semibold border border-emerald-200/80 shadow-xs"
                            : "text-[#475569] font-medium hover:text-[#009A60]"
                        )}
                      >
                        <span className="w-1.5 h-1.5 rounded-full bg-[#009A60]" />
                        Paid (Cash / Direct)
                      </button>
                    </div>
                  </div>
                )}
              </div>

              <div className="p-4 sm:p-5 bg-[#F8FBF9] border-b border-[#E1EFE5]">
                <div className="relative">
                  <Search className="w-4 h-4 text-[#94A3B8] absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    placeholder="Type player name or email to search..."
                    value={registerPlayerSearch}
                    onChange={(e) => setRegisterPlayerSearch(e.target.value)}
                    className="w-full pl-10 pr-4 h-10 rounded-xl border border-[#E1EFE5] bg-white text-[15px] font-normal text-[#0F172A] placeholder:text-[#94A3B8] focus:border-[#009A60] focus:ring-2 focus:ring-[#009A60]/10 transition-all outline-none"
                  />
                </div>
              </div>

              <div className="bg-white">
                <div className="min-h-[300px]">
                  {isSearchingPlayers ? (
                    <div className="overflow-x-auto relative bg-white">
                      <table className="w-full text-left border-collapse min-w-[700px]">
                        <thead>
                          <tr className="bg-[#FAFCFB] border-b border-[#E1EFE5] text-[12px] font-medium text-[#94A3B8] uppercase tracking-[0.14em]">
                            <th className="px-6 py-4 font-medium">PLAYER</th>
                            <th className="px-6 py-4 font-medium">DETAILS</th>
                            <th className="px-6 py-4 font-medium text-center">HANDICAP</th>
                            <th className="px-6 py-4 font-medium text-right">ACTIONS</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-[#E1EFE5]/60 bg-white">
                          {[1, 2, 3, 4, 5].map((i) => (
                            <tr key={i}>
                              <td className="px-6 py-4">
                                <div className="flex items-center gap-3">
                                  <Skeleton className="w-9 h-9 rounded-full shrink-0" />
                                  <div className="space-y-1.5">
                                    <Skeleton className="h-4 w-36 rounded" />
                                    <Skeleton className="h-3 w-44 rounded" />
                                  </div>
                                </div>
                              </td>
                              <td className="px-6 py-4">
                                <div className="space-y-1.5">
                                  <Skeleton className="h-4 w-28 rounded" />
                                  <Skeleton className="h-3 w-20 rounded" />
                                </div>
                              </td>
                              <td className="px-6 py-4 text-center">
                                <Skeleton className="h-6 w-20 rounded-full mx-auto" />
                              </td>
                              <td className="px-6 py-4 text-right">
                                <Skeleton className="h-9 w-28 rounded-xl ml-auto" />
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  ) : registerPlayerResults.length > 0 ? (
                    <div className="overflow-x-auto relative bg-white">
                      <table className="w-full text-left border-collapse min-w-[700px]">
                        <thead>
                          <tr className="bg-[#FAFCFB] border-b border-[#E1EFE5] text-[12px] font-medium text-[#94A3B8] uppercase tracking-[0.14em]">
                            <th className="px-6 py-4 font-medium">PLAYER</th>
                            <th className="px-6 py-4 font-medium">DETAILS</th>
                            <th className="px-6 py-4 font-medium text-center">HANDICAP</th>
                            <th className="px-6 py-4 font-medium text-right">ACTIONS</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-[#E1EFE5]/60 bg-white">
                          {registerPlayerResults.map((player) => {
                            const isAlreadyRegistered =
                              registrationsAll.some(x => x.user?.id === player.id) ||
                              registrations.some(x => x.user?.id === player.id) ||
                              registeredUserIdsForSearch.includes(player.id) ||
                              newlyRegisteredUserIds.includes(player.id);
                            return (
                              <tr key={player.id} className="transition-all hover:bg-[#F8FBF9]">
                                <td className="px-6 py-4">
                                  <div className="flex items-center gap-3">
                                    <div className="w-9 h-9 rounded-full overflow-hidden flex-shrink-0 border border-[#E1EFE5]">
                                      <img
                                        src={player.profilePhoto || `https://api.dicebear.com/7.x/avataaars/svg?seed=${encodeURIComponent(player.email || player.id)}`}
                                        alt=""
                                        className="w-full h-full object-cover"
                                      />
                                    </div>
                                    <div className="min-w-0">
                                      <p className="text-[16px] font-medium text-[#0F172A] truncate">
                                        {formatPlayerName(fullName(player.firstName ?? null, player.lastName ?? null), player as any)}
                                      </p>
                                      <p className="text-[12px] font-normal text-[#94A3B8] truncate mt-0.5">{player.email}</p>
                                    </div>
                                  </div>
                                </td>
                                <td className="px-6 py-4">
                                  <div className="flex items-center gap-2">
                                    {player.gender && (
                                      <span className={cn(
                                        "text-[12px] font-semibold px-2 py-0.5 rounded-full uppercase",
                                        player.gender.toUpperCase() === 'MALE' ? "bg-blue-50 text-blue-700" : "bg-pink-50 text-pink-700"
                                      )}>
                                        {player.gender}
                                      </span>
                                    )}
                                    {player.dob && (
                                      <span className="text-[12px] font-semibold px-2 py-0.5 rounded-full uppercase bg-orange-50 text-orange-700">
                                        {(() => {
                                          const birthDate = new Date(player.dob);
                                          const today = new Date();
                                          let age = today.getFullYear() - birthDate.getFullYear();
                                          const m = today.getMonth() - birthDate.getMonth();
                                          if (m < 0 || (m === 0 && today.getDate() < birthDate.getDate())) age--;
                                          return `${age} YRS`;
                                        })()}
                                      </span>
                                    )}
                                  </div>
                                </td>
                                <td className="px-6 py-4 text-center">
                                  <span className="text-[15px] font-semibold text-[#0F172A]">
                                    {player.handicap != null ? `HCP ${Number(player.handicap).toFixed(1)}` : "—"}
                                  </span>
                                </td>
                                <td className="px-6 py-4 text-right">
                                  <Button
                                    disabled={isAlreadyRegistered || isRegistering}
                                    size="sm"
                                    onClick={() => setConfirmEnrolPlayer(player)}
                                    className={cn(
                                      "rounded-xl font-medium text-[14px] px-4 h-9 shadow-xs cursor-pointer",
                                      isAlreadyRegistered
                                        ? "bg-gray-100 text-[#94A3B8] border border-[#E1EFE5] cursor-not-allowed shadow-none"
                                        : "bg-[#009A60] hover:bg-[#008754] text-white shadow-md shadow-[#009A60]/20"
                                    )}
                                  >
                                    {isRegistering ? "Registering..." : isAlreadyRegistered ? "Registered" : "Enrol Player"}
                                  </Button>
                                </td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    </div>
                  ) : registerPlayerSearch.trim().length >= 2 ? (
                    <div className="py-12 text-center">
                      <EmptyState
                        variant="minimal"
                        icon={Search}
                        title="No players found"
                        description={`We couldn't find anyone in OpenClub matching "${registerPlayerSearch}"`}
                      />
                    </div>
                  ) : (
                    <div className="py-12 text-center">
                      <EmptyState
                        variant="minimal"
                        icon={Users}
                        title="Start Enrolling"
                        description="Type 2 or more characters of a member's name or email to retrieve matches."
                      />
                    </div>
                  )}
                </div>
              </div>

              {registerPlayerResults.length > 0 && (
                <div className="px-6 py-4 border-t border-[#E1EFE5] bg-[#FAFCFB] flex flex-col sm:flex-row sm:items-center justify-between gap-4 font-sans">
                  <p className="text-[12px] font-normal text-[#64748B]">
                    Showing <span className="font-semibold text-[#0F172A]">1–{registerPlayerResults.length}</span> of{" "}
                    <span className="font-semibold text-[#0F172A]">{formatWithCommas(registerPlayerResults.length)}</span> players
                  </p>
                  <Pagination
                    currentPage={1}
                    totalPages={1}
                    onPageChange={() => { }}
                  />
                </div>
              )}
            </div>
          )}

          {/* TABS 3: Waitlist Management */}
          {activeTab === "waitlist" && (
            <div className="space-y-6">
              <div className="bg-white rounded-3xl border border-[#E1EFE5] shadow-xs overflow-hidden">
                {/* Header Row */}
                <div className="p-5 sm:p-6 flex flex-col lg:flex-row lg:items-center justify-between gap-4 border-b border-[#E1EFE5]">
                  <div className="inline-flex p-1 bg-[#E8F1EC]/60 rounded-xl gap-1 border border-[#E1EFE5] overflow-x-auto max-w-full">
                    <button
                      type="button"
                      onClick={() => {
                        setWaitlistFilter("PENDING");
                        setWaitlistPage(1);
                        setSelectedWaitlistIds([]);
                      }}
                      className={cn(
                        "px-3.5 py-2 rounded-lg text-[14px] transition-all cursor-pointer whitespace-nowrap flex items-center gap-1.5",
                        waitlistFilter === "PENDING"
                          ? "bg-white text-[#009A60] font-semibold shadow-xs"
                          : "text-[#475569] font-medium hover:text-[#0F172A]"
                      )}
                    >
                      <span>Pending Queue</span>
                      <span className={cn(
                        "text-[11px] px-1.5 py-0.5 rounded-full font-medium",
                        waitlistFilter === "PENDING" ? "bg-[#E8F5ED] text-[#009A60]" : "bg-black/5 text-[#64748B]"
                      )}>
                        {waitlist.filter(w => w.status === "WAITLISTED").length}
                      </span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setWaitlistFilter("REJECTED");
                        setWaitlistPage(1);
                        setSelectedWaitlistIds([]);
                      }}
                      className={cn(
                        "px-3.5 py-2 rounded-lg text-[14px] transition-all cursor-pointer whitespace-nowrap flex items-center gap-1.5",
                        waitlistFilter === "REJECTED"
                          ? "bg-white text-[#009A60] font-semibold shadow-xs"
                          : "text-[#475569] font-medium hover:text-[#0F172A]"
                      )}
                    >
                      <span>Rejected</span>
                      <span className={cn(
                        "text-[11px] px-1.5 py-0.5 rounded-full font-medium",
                        waitlistFilter === "REJECTED" ? "bg-[#E8F5ED] text-[#009A60]" : "bg-black/5 text-[#64748B]"
                      )}>
                        {waitlist.filter(w => w.status === "REJECTED").length}
                      </span>
                    </button>
                  </div>

                  {selectedWaitlistIds.length > 0 && (
                    <div className="flex items-center gap-3">
                      <button
                        type="button"
                        onClick={() => setIsApproveWaitlistModalOpen(true)}
                        className="bg-[#009A60] hover:bg-[#008754] text-white rounded-xl text-[14px] font-medium px-4 py-2.5 shadow-md shadow-[#009A60]/20 flex items-center gap-2 transition-colors cursor-pointer"
                      >
                        <CheckCircle2 className="w-4 h-4" />
                        <span>Approve Selected ({selectedWaitlistIds.length})</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setIsRemoveWaitlistModalOpen(true)}
                        className="border border-rose-200 bg-rose-50 text-rose-600 hover:bg-rose-100 rounded-xl text-[14px] font-medium px-4 py-2.5 flex items-center gap-2 transition-colors cursor-pointer"
                      >
                        <Trash2 className="w-4 h-4" />
                        <span>Remove Selected</span>
                      </button>
                    </div>
                  )}
                </div>

                {/* Search & Actions Bar */}
                <div className="p-4 sm:p-5 bg-[#F8FBF9] border-b border-[#E1EFE5] flex flex-col md:flex-row md:items-center justify-between gap-3">
                  <div className="relative flex-1">
                    <Search className="w-4 h-4 text-[#94A3B8] absolute left-3.5 top-1/2 -translate-y-1/2" />
                    <input
                      placeholder="Search waitlist by player name or email..."
                      className="w-full pl-10 pr-4 h-10 rounded-xl border border-[#E1EFE5] bg-white text-[15px] font-normal text-[#0F172A] placeholder:text-[#94A3B8] focus:border-[#009A60] focus:ring-2 focus:ring-[#009A60]/10 transition-all outline-none"
                      value={waitlistSearch}
                      onChange={(e) => {
                        setWaitlistSearch(e.target.value);
                        setWaitlistPage(1);
                      }}
                    />
                  </div>

                  {waitlistFilter === "PENDING" && waitlist.length > 0 && (
                    <label className="flex items-center gap-2 cursor-pointer text-[14px] font-medium text-[#64748B] select-none">
                      <input
                        type="checkbox"
                        id="selectAllWaitlist"
                        className="w-4 h-4 rounded border-[#E1EFE5] text-[#009A60] focus:ring-[#009A60] cursor-pointer"
                        checked={selectedWaitlistIds.length === waitlist.length && waitlist.length > 0}
                        onChange={(e) => {
                          if (e.target.checked) {
                            setSelectedWaitlistIds(waitlist.map(i => i.id));
                          } else {
                            setSelectedWaitlistIds([]);
                          }
                        }}
                      />
                      <span>Select All</span>
                    </label>
                  )}
                </div>

                <div className="bg-white">
                  {waitlistLoading ? (
                    <div className="divide-y divide-[#E1EFE5]/60">
                      {[1, 2, 3, 4, 5].map((i) => (
                        <div key={i} className="flex items-center justify-between px-6 py-4">
                          <div className="flex items-center gap-3 w-1/3">
                            <Skeleton className="h-10 w-10 rounded-full flex-shrink-0" />
                            <div className="space-y-1.5 flex-1">
                              <Skeleton className="h-4 w-3/4" />
                              <Skeleton className="h-3 w-1/2" />
                            </div>
                          </div>
                          <div className="flex items-center gap-2 w-1/4 hidden sm:flex">
                            <Skeleton className="h-5 w-16 rounded-md" />
                            <Skeleton className="h-5 w-16 rounded-md" />
                          </div>
                          <div className="flex items-center justify-end gap-2 w-1/4">
                            <Skeleton className="h-9 w-9 rounded-xl" />
                            <Skeleton className="h-9 w-9 rounded-xl" />
                          </div>
                        </div>
                      ))}
                    </div>
                  ) : waitlist.length > 0 ? (
                    <div className="overflow-x-auto relative bg-white">
                      <table className="w-full text-left border-collapse min-w-[700px]">
                        <thead>
                          <tr className="bg-[#FAFCFB] border-b border-[#E1EFE5] text-[12px] font-medium text-[#94A3B8] uppercase tracking-[0.14em]">
                            {waitlistFilter === "PENDING" && (
                              <th className="w-12 px-6 py-4 text-center font-medium"></th>
                            )}
                            <th className={cn("px-6 py-4 font-medium", waitlistFilter !== "PENDING" && "pl-6")}>Player</th>
                            <th className="px-6 py-4 font-medium">Details</th>
                            <th className="px-6 py-4 text-center font-medium">Handicap</th>
                            <th className="px-6 py-4 text-right font-medium">Actions</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-[#E1EFE5]/60 bg-white">
                          {waitlist
                            .filter(w => waitlistFilter === "PENDING" ? w.status === "WAITLISTED" : w.status === "REJECTED")
                            .map((item) => (
                              <tr key={item.id} className={cn("hover:bg-[#F8FBF9] transition-colors", selectedWaitlistIds.includes(item.id) ? "bg-[#E8F5ED]/40" : "")}>
                                {waitlistFilter === "PENDING" && (
                                  <td className="px-6 py-4 text-center">
                                    <input
                                      type="checkbox"
                                      className="w-4 h-4 rounded border-[#E1EFE5] text-[#009A60] focus:ring-[#009A60] cursor-pointer"
                                      checked={selectedWaitlistIds.includes(item.id)}
                                      onChange={(e) => {
                                        if (e.target.checked) {
                                          setSelectedWaitlistIds(prev => [...prev, item.id]);
                                        } else {
                                          setSelectedWaitlistIds(prev => prev.filter(id => id !== item.id));
                                        }
                                      }}
                                    />
                                  </td>
                                )}
                                <td className={cn("px-6 py-4", waitlistFilter !== "PENDING" && "pl-6")}>
                                  <div className="flex items-center gap-3">
                                    <div className="w-9 h-9 rounded-full overflow-hidden flex-shrink-0 border border-[#E1EFE5] bg-gray-50">
                                      <img
                                        src={item.user?.profilePhoto || `https://api.dicebear.com/7.x/avataaars/svg?seed=${encodeURIComponent(item.user?.email || item.id)}`}
                                        alt=""
                                        className="w-full h-full object-cover"
                                      />
                                    </div>
                                    <div className="min-w-0">
                                      <div className="flex items-center gap-2">
                                        <p className="text-[16px] font-medium text-[#0F172A] truncate">
                                          {formatPlayerName(fullName(item.user?.firstName ?? null, item.user?.lastName ?? null), item.user as any)}
                                        </p>
                                        {item.status === "REJECTED" && (
                                          <span className="px-2 py-0.5 rounded-full text-[12px] font-semibold bg-rose-50 text-rose-600 uppercase">Rejected</span>
                                        )}
                                      </div>
                                      <p className="text-[12px] font-normal text-[#94A3B8] truncate mt-0.5">{item.user?.email}</p>
                                    </div>
                                  </div>
                                </td>
                                <td className="px-6 py-4">
                                  <div>
                                    <p className="text-[14px] font-medium text-[#0F172A]">
                                      {item.user?.gender ? formatTitleCase(item.user.gender) : "—"}
                                    </p>
                                    <p className="text-[12px] font-normal text-[#94A3B8] mt-0.5">
                                      {item.user?.dob ? (() => {
                                        const birthDate = new Date(item.user.dob);
                                        const today = new Date();
                                        let age = today.getFullYear() - birthDate.getFullYear();
                                        const m = today.getMonth() - birthDate.getMonth();
                                        if (m < 0 || (m === 0 && today.getDate() < birthDate.getDate())) age--;
                                        return `${age} Years`;
                                      })() : "—"}
                                    </p>
                                  </div>
                                </td>
                                <td className="px-6 py-4">
                                  <div>
                                    <p className="text-[15px] font-semibold text-[#0F172A]">
                                      {item.user?.handicap !== undefined && item.user?.handicap !== null ? Number(item.user.handicap).toFixed(1) : "0.0"}
                                    </p>
                                    <p className="text-[12px] font-semibold text-[#009A60] mt-0.5">
                                      {(item.user?.handicap ?? 0) === 0 ? "Scratch" : getGolfCategory(item.user?.handicap) || "HCP"}
                                    </p>
                                  </div>
                                </td>
                                <td className="px-6 py-4 text-right">
                                  <div className="flex items-center justify-end gap-2">
                                    {item.status !== "REJECTED" && (
                                      <button
                                        type="button"
                                        onClick={() => {
                                          if (!selectedWaitlistIds.includes(item.id)) setSelectedWaitlistIds([item.id]);
                                          setIsApproveWaitlistModalOpen(true);
                                        }}
                                        disabled={waitlistActionId === item.id}
                                        title="Approve"
                                        className="w-9 h-9 rounded-xl bg-[#009A60] hover:bg-[#008754] text-white flex items-center justify-center shadow-xs transition-colors cursor-pointer disabled:opacity-50"
                                      >
                                        {waitlistActionId === item.id ? (
                                          <Loader2 className="w-4 h-4 animate-spin text-white" />
                                        ) : (
                                          <CheckCircle2 className="w-4 h-4" />
                                        )}
                                      </button>
                                    )}
                                    <button
                                      type="button"
                                      onClick={() => {
                                        if (!selectedWaitlistIds.includes(item.id)) setSelectedWaitlistIds([item.id]);
                                        setIsRemoveWaitlistModalOpen(true);
                                      }}
                                      disabled={waitlistActionId === item.id || item.status === "REJECTED"}
                                      title={item.status === "REJECTED" ? "Rejected" : "Reject"}
                                      className="w-9 h-9 rounded-xl border border-rose-200 bg-rose-50 text-rose-600 hover:bg-rose-100 flex items-center justify-center transition-colors cursor-pointer disabled:opacity-50"
                                    >
                                      <UserMinus className="w-4 h-4" />
                                    </button>
                                  </div>
                                </td>
                              </tr>
                            ))}
                        </tbody>
                      </table>
                    </div>
                  ) : (
                    <div className="py-16 text-center">
                      <EmptyState
                        icon={Clock}
                        title={waitlistSearch ? "No waitlisted players found" : "Waitlist is empty"}
                        description={waitlistSearch ? "Try adjusting your search terms." : "No players currently in the queue for this tournament."}
                      />
                    </div>
                  )}
                </div>

                {/* Pagination Footer */}
                <div className="px-6 py-4 border-t border-[#E1EFE5] bg-[#FAFCFB] flex flex-col sm:flex-row sm:items-center justify-between gap-4 font-sans">
                  <p className="text-[12px] font-normal text-[#64748B]">
                    Showing <span className="font-semibold text-[#0F172A]">{waitlist.length > 0 ? (waitlistPage - 1) * waitlistPerPage + 1 : 0}–{Math.min(waitlistPage * waitlistPerPage, waitlistTotal)}</span> of{" "}
                    <span className="font-semibold text-[#0F172A]">{formatWithCommas(waitlistTotal)}</span> players
                  </p>
                  <Pagination
                    currentPage={waitlistPage}
                    totalPages={Math.max(1, Math.ceil(waitlistTotal / waitlistPerPage))}
                    onPageChange={setWaitlistPage}
                  />
                </div>
              </div>

              {/* Important Callout */}
              <div className="bg-amber-50/70 border border-amber-200 rounded-2xl p-4 flex items-center gap-3.5">
                <AlertTriangle className="w-5 h-5 text-amber-600 flex-shrink-0" />
                <p className="text-[14px] text-amber-800 leading-relaxed font-normal">
                  <span className="font-semibold text-amber-900">Important Note:</span> Any rejected player cannot be approved again for this tournament. Please be absolutely certain before you reject a player from the waitlist queue.
                </p>
              </div>
            </div>
          )}

          {/* TABS 1: Groupings & Tee Times */}
          {activeTab === "groupings" && (
            <div className="space-y-8 animate-in fade-in duration-500">
              {groupingsLoading ? (
                <div className="space-y-8">
                  {/* Day Selection Linear Flow Skeleton */}
                  <div className="flex items-center justify-between py-3 mb-8 border-b border-[#e1efe5] relative min-h-[56px]">
                    <div className="w-1/3 flex items-center min-h-[40px]">
                      <Skeleton className="h-10 w-36 rounded-xl bg-gray-100" />
                    </div>
                    <div className="absolute inset-0 flex justify-center items-center pointer-events-none">
                      <Skeleton className="h-10 w-64 rounded-xl bg-emerald-50/70 border border-emerald-100" />
                    </div>
                    <div className="w-1/3 flex justify-end min-h-[40px]">
                      <Skeleton className="h-10 w-40 rounded-xl bg-emerald-100/70" />
                    </div>
                  </div>


                  {/* Groupings Dashboard Header Skeleton */}
                  <div className="flex flex-col md:flex-row md:items-start justify-between gap-4 mb-8 pt-2">
                    <div className="space-y-3">
                      <div className="flex items-center gap-3">
                        <div className="w-64 h-7 bg-gray-100 animate-pulse rounded-lg" />
                        <div className="w-28 h-6 bg-gray-100 animate-pulse rounded-md" />
                      </div>
                      <div className="w-96 h-4 bg-gray-100 animate-pulse rounded-md max-w-full" />
                    </div>
                    <div className="flex items-center gap-3">
                      <div className="w-36 h-11 bg-gray-100 animate-pulse rounded-xl" />
                      <div className="w-44 h-11 bg-gray-100 animate-pulse rounded-xl" />
                    </div>
                  </div>

                  <div className="rounded-xl border border-gray-100 bg-white p-6 shadow-sm">
                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                      {[1, 2, 3, 4, 5, 6].map((i) => (
                        <div key={i} className="h-48 rounded-xl bg-gray-50 border border-gray-100 animate-pulse p-4 space-y-3">
                          <div className="h-6 w-24 bg-gray-200 rounded-md" />
                          <div className="h-4 w-32 bg-gray-200 rounded-md" />
                          <div className="h-20 w-full bg-gray-100 rounded-lg mt-4" />
                        </div>
                      ))}
                    </div>
                  </div>
                </div >
              ) : (
                <>
                  <div className="bg-white rounded-3xl border border-[#E1EFE5] shadow-xs overflow-hidden">
                    {/* Day Selection Linear Flow */}
                    <div className="p-5 sm:p-6 border-b border-[#E1EFE5] bg-white flex items-center justify-between relative min-h-[64px]">
                      <div className="flex items-center gap-3 z-10 w-1/3 min-h-[40px]">
                        {selectedDay > 1 && (
                          <button
                            type="button"
                            onClick={() => setSelectedDay(selectedDay - 1)}
                            className="px-4 py-2 text-[14px] font-medium rounded-xl border border-[#E1EFE5] bg-white text-[#334155] hover:bg-[#F8FBF9] shadow-xs transition-colors flex items-center gap-2 cursor-pointer"
                          >
                            <ArrowLeft className="w-4 h-4" />
                            <span>Back to Day {selectedDay - 1}</span>
                          </button>
                        )}
                      </div>

                      <div className="absolute inset-0 flex justify-center items-center pointer-events-none z-0">
                        <div className="flex items-center gap-2.5 bg-[#E8F5ED] border border-[#E1EFE5] rounded-2xl px-5 py-2 shadow-xs pointer-events-auto">
                          <div className="p-1 rounded-lg">
                            <SolidCalendar className="w-4 h-4 text-[#009A60]" />
                          </div>
                          <span className="text-[#009A60] text-[14px] font-medium capitalize">{selectedTournament?.startType === 'SHOTGUN' ? 'Holes & Start Times' : 'Flights & Tee Times'} For</span>
                          <span className="text-[#0F172A] text-[14px] font-semibold bg-white px-2.5 py-0.5 rounded-lg border border-[#E1EFE5] flex items-center gap-1.5">
                            <span>Day {selectedDay}</span>
                            {(() => {
                              const dateStr = getSelectedDayDateFormatted(selectedDay);
                              return dateStr ? <span className="text-[#64748B] font-normal text-[12px]">({dateStr})</span> : null;
                            })()}
                          </span>
                        </div>
                      </div>

                      <div className="flex items-center justify-end gap-3 z-10 w-1/3 min-h-[40px]">
                        {selectedDay < getTournamentDays() && (
                          <button
                            type="button"
                            onClick={() => setSelectedDay(selectedDay + 1)}
                            className="px-4 py-2 text-[14px] font-medium rounded-xl bg-[#009A60] hover:bg-[#008754] text-white shadow-xs transition-colors flex items-center gap-2 cursor-pointer"
                          >
                            <span>Proceed to Day {selectedDay + 1}</span>
                            <ArrowRight className="w-4 h-4" />
                          </button>
                        )}
                      </div>
                    </div>

                    {selectedTournament?.lockedGroupingsDays?.includes(selectedDay) && (
                      <div className="bg-amber-50/70 border-b border-amber-200 p-4 flex items-center gap-3 text-amber-800">
                        <SolidLock className="w-4 h-4 shrink-0 text-amber-600" />
                        <p className="text-[14px] font-medium">
                          Day {selectedDay} is locked. Groupings can no longer be modified.
                        </p>
                      </div>
                    )}

                    {isCutRequiredForSelectedDay && (
                      <div className="bg-rose-50/90 border-b border-rose-200 px-5 sm:px-6 py-4 flex flex-col md:flex-row md:items-center justify-between gap-4">
                        <div className="flex items-start gap-3.5">
                          <div className="w-10 h-10 rounded-xl bg-rose-600 text-white flex items-center justify-center shrink-0">
                            <AlertTriangle className="w-5 h-5" />
                          </div>
                          <div>
                            <h4 className="text-[15px] font-semibold text-rose-900">
                              Apply Round {selectedTournament?.cutAfterRound} Cut-Off Before Grouping Day {selectedDay}
                            </h4>
                            <p className="text-[13px] font-normal text-rose-700 mt-0.5 max-w-2xl">
                              A tournament cut is configured after Round {selectedTournament?.cutAfterRound}. Manual and auto flight grouping for Day {selectedDay} are disabled until you apply the cut so eliminated players are excluded.
                            </p>
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => setShowCutModal(true)}
                          disabled={applyingCut}
                          className="h-10 px-5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-[14px] font-medium shadow-sm flex items-center gap-2 transition-colors whitespace-nowrap cursor-pointer disabled:opacity-50 shrink-0"
                        >
                          {applyingCut ? <Loader2 className="w-4 h-4 animate-spin" /> : <AlertTriangle className="w-4 h-4" />}
                          <span>{applyingCut ? "Applying Cut..." : "Apply Cut-Off"}</span>
                        </button>
                      </div>
                    )}

                    {/* Groupings Dashboard Header */}
                    <div className="p-5 sm:p-6 border-b border-[#E1EFE5] bg-[#F8FBF9] flex flex-col md:flex-row md:items-center justify-between gap-4">
                      <div className="space-y-1">
                        <div className="flex items-center gap-2.5">
                          <h3 className="text-[16px] font-semibold text-[#0F172A]">
                            Day {selectedDay} Flights
                          </h3>
                          <span className="text-[12px] font-semibold text-[#64748B] bg-white px-2.5 py-1 rounded-full border border-[#E1EFE5] shadow-xs flex items-center gap-1.5">
                            <SolidCalendar className="w-3.5 h-3.5 text-[#009A60]" />
                            {getTournamentDays()} Day Tournament
                          </span>
                        </div>
                        <p className="text-[14px] font-normal text-[#64748B]">Organize player pairings and start times for this round.</p>
                      </div>

                      <div className="flex flex-wrap items-center gap-2.5">
                        <button
                          type="button"
                          onClick={async () => {
                            if (selectedDay > 1 && !selectedTournament?.lockedGroupingsDays?.includes(selectedDay - 1)) {
                              if (tournamentId) {
                                setIsCheckingPreviousDay(true);
                                try {
                                  const prevData = await getGroupings(tournamentId, selectedDay - 1);
                                  if (prevData && prevData.unassigned.length > 0) {
                                    setIsUngroupedPlayersModalOpen(true);
                                    return;
                                  }
                                } catch {
                                  toast.error("Failed to verify previous day's groupings");
                                  return;
                                } finally {
                                  setIsCheckingPreviousDay(false);
                                }
                              }
                              setPendingGroupingRule("MANUAL_EMPTY");
                              setIsDayLockModalOpen(true);
                              return;
                            }
                            handleGenerateGroupings("MANUAL_EMPTY");
                          }}
                          disabled={
                            isCutRequiredForSelectedDay ||
                            selectedTournament?.lockedGroupingsDays?.includes(selectedDay) ||
                            groupingsGenerating ||
                            groupingsLoading ||
                            isCheckingPreviousDay ||
                            !groupingsData?.unassigned.length ||
                            groupingsData.unassigned.length <= groupingsData.groups.reduce((acc, g) => acc + Math.max(0, (selectedTournament?.maxPlayersPerGroup || 4) - g.registrations.length), 0)
                          }
                          title={isCutRequiredForSelectedDay ? `Apply Round ${selectedTournament?.cutAfterRound} cut-off first` : undefined}
                          className="bg-white border border-[#E1EFE5] text-[#334155] hover:bg-slate-50 rounded-xl h-10 px-4 text-[14px] font-medium gap-2 shadow-xs flex items-center transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
                        >
                          {(isManualGenerating || isCheckingPreviousDay) ? <Loader2 className="w-4 h-4 animate-spin text-[#009A60]" /> : <SolidUsers className="w-4 h-4 text-[#009A60]" />}
                          <span>Manually Tee Players</span>
                        </button>

                        <button
                          type="button"
                          disabled={
                            isCutRequiredForSelectedDay ||
                            selectedTournament?.lockedGroupingsDays?.includes(selectedDay) ||
                            groupingsGenerating ||
                            groupingsLoading ||
                            !groupingsData?.unassigned.length
                          }
                          title={isCutRequiredForSelectedDay ? `Apply Round ${selectedTournament?.cutAfterRound} cut-off first` : undefined}
                          onClick={() => setIsGroupingRulesModalOpen(true)}
                          className="bg-[#009A60] hover:bg-[#008754] text-white rounded-xl h-10 px-4 text-[14px] font-medium gap-2 shadow-md shadow-[#009A60]/20 flex items-center transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
                        >
                          {(groupingsGenerating && !isManualGenerating) ? <Loader2 className="w-4 h-4 animate-spin text-white" /> : <SolidSparkles className="w-4 h-4 text-white" />}
                          <span>Auto Tee Players</span>
                        </button>

                        <button
                          type="button"
                          onClick={handleClearGroupings}
                          disabled={selectedTournament?.lockedGroupingsDays?.includes(selectedDay) || groupingsLoading || !groupingsData?.groups.length}
                          className="bg-rose-50 hover:bg-rose-100 text-rose-600 rounded-xl h-10 px-4 text-[14px] font-medium gap-1.5 border border-rose-200 flex items-center transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
                        >
                          <SolidRefresh className="w-4 h-4" />
                          <span>Reset All</span>
                        </button>

                        <button
                          type="button"
                          onClick={(e) => {
                            if (activeDropdown === "more_actions") {
                              setActiveDropdown(null);
                              setDropdownAnchorEl(null);
                            } else {
                              setActiveDropdown("more_actions");
                              setDropdownAnchorEl(e.currentTarget);
                            }
                          }}
                          disabled={selectedTournament?.lockedGroupingsDays?.includes(selectedDay) || groupingsLoading || !groupingsData?.groups.length}
                          className="h-10 px-3.5 gap-1.5 inline-flex items-center justify-center rounded-xl bg-white text-[#334155] hover:bg-slate-50 transition-colors border border-[#E1EFE5] shadow-xs shrink-0 relative disabled:opacity-50 disabled:cursor-not-allowed font-medium text-[14px] cursor-pointer"
                        >
                          <MoreHorizontal className="w-4 h-4 text-[#64748B]" />
                          <span>More</span>
                          <ChevronDown className="w-4 h-4 text-[#64748B]" />
                          {groupingsData && groupingsData.unassigned.length === 0 && groupingsData.groups.length > 0 && (
                            <span className="absolute -top-1 -right-1 flex h-2.5 w-2.5">
                              <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-rose-400 opacity-75"></span>
                              <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-rose-500 border-2 border-white"></span>
                            </span>
                          )}
                        </button>

                        <FloatingMenu
                          open={activeDropdown === "more_actions"}
                          anchorEl={dropdownAnchorEl}
                          onClose={() => {
                            setActiveDropdown(null);
                            setDropdownAnchorEl(null);
                          }}
                          placement="bottom-end"
                          className="w-48 bg-white rounded-xl shadow-[0px_4px_16px_rgba(0,0,0,0.08)] border border-gray-100 overflow-hidden"
                        >
                          <div className="p-1.5 flex flex-col gap-0.5">
                            <button
                              onClick={async () => {
                                setActiveDropdown(null);
                                setDropdownAnchorEl(null);
                                if (!selectedTournament || !groupingsData?.groups) return;
                                try {
                                  const { generateCartSigns } = await import('@/lib/pdf-generator');
                                  await generateCartSigns(selectedTournament, groupingsData.groups);
                                  toast.success("Cart signs downloaded!");
                                } catch (err) {
                                  toast.error("Failed to generate cart signs");
                                }
                              }}
                              disabled={groupingsLoading || !groupingsData?.groups?.length}
                              className="flex items-center gap-2.5 px-3 py-2 text-[13px] text-gray-700 hover:bg-gray-50 rounded-lg disabled:opacity-50 disabled:cursor-not-allowed text-left transition-colors font-normal"
                            >
                              <Download className="w-4 h-4 text-slate-500" />
                              Print Cart Signs
                            </button>
                            <button
                              onClick={() => {
                                setActiveDropdown(null);
                                setDropdownAnchorEl(null);
                                setJustGrouped(false);
                                handlePublishGroupingsEmail();
                              }}
                              disabled={groupingsGenerating || groupingsLoading || !groupingsData?.groups?.length}
                              className="flex items-center gap-2.5 px-3 py-2 text-[13px] text-gray-700 hover:bg-gray-50 rounded-lg disabled:opacity-50 disabled:cursor-not-allowed text-left transition-colors font-normal"
                            >
                              <Mail className="w-4 h-4 text-[#15803D]" />
                              Send via Mail
                              {publishClickCount > 0 && (
                                <span className="ml-auto bg-emerald-50 text-emerald-600 border border-emerald-100 px-1.5 py-0.5 rounded-md text-[10px] font-normal">
                                  {publishClickCount}
                                </span>
                              )}
                            </button>
                            <button
                              onClick={() => {
                                setActiveDropdown(null);
                                setDropdownAnchorEl(null);
                                setJustGrouped(false);
                                handlePublishGroupingsWhatsApp();
                              }}
                              disabled={groupingsGenerating || groupingsLoading || !groupingsData?.groups?.length}
                              className="flex items-center gap-2.5 px-3 py-2 text-[13px] text-gray-700 hover:bg-gray-50 rounded-lg disabled:opacity-50 disabled:cursor-not-allowed text-left transition-colors font-normal"
                            >
                              <MessageCircle className="w-4 h-4 text-[#25D366]" />
                              Send via WhatsApp
                              {publishWhatsAppClickCount > 0 && (
                                <span className="ml-auto bg-emerald-50 text-emerald-600 border border-emerald-100 px-1.5 py-0.5 rounded-md text-[10px] font-normal">
                                  {publishWhatsAppClickCount}
                                </span>
                              )}
                            </button>
                            <a
                              href={`/tv/tournaments/${selectedTournament?.id}?day=${selectedDay}`}
                              target="_blank"
                              rel="noopener noreferrer"
                              onClick={() => {
                                setActiveDropdown(null);
                                setDropdownAnchorEl(null);
                              }}
                              className={cn(
                                "flex items-center gap-2.5 px-3 py-2 text-[13px] text-gray-700 hover:bg-gray-50 rounded-lg text-left transition-colors font-normal no-underline hover:no-underline",
                                (groupingsGenerating || groupingsLoading || !groupingsData?.groups?.length) ? "opacity-50 cursor-not-allowed pointer-events-none" : ""
                              )}
                            >
                              <MonitorPlay className="w-4 h-4 text-violet-600" />
                              Display on TV
                            </a>
                          </div>
                        </FloatingMenu>
                      </div>
                    </div>
                    {/* Sub-tabs and Search Bar */}
                    <div className="p-4 sm:p-5 bg-[#F8FBF9] border-b border-[#E1EFE5] flex flex-col md:flex-row md:items-center justify-between gap-3">
                      <div className="inline-flex p-1 bg-[#E8F1EC]/60 rounded-xl gap-1 border border-[#E1EFE5] overflow-x-auto max-w-full">
                        <button
                          type="button"
                          onClick={() => {
                            setGroupingsSubTab("grouped");
                            setGroupsPage(1);
                          }}
                          className={cn(
                            "px-3.5 py-2 rounded-lg text-[14px] transition-all cursor-pointer whitespace-nowrap flex items-center gap-1.5",
                            groupingsSubTab === "grouped"
                              ? "bg-white text-[#009A60] font-semibold shadow-xs"
                              : "text-[#475569] font-medium hover:text-[#0F172A]"
                          )}
                        >
                          <span>Assigned Tee Flights</span>
                          <span className={cn(
                            "text-[11px] px-1.5 py-0.5 rounded-full font-medium",
                            groupingsSubTab === "grouped" ? "bg-[#E8F5ED] text-[#009A60]" : "bg-black/5 text-[#64748B]"
                          )}>
                            {groupingsData?.groups.length || 0}
                          </span>
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setGroupingsSubTab("unassigned");
                            setUnassignedPage(1);
                          }}
                          className={cn(
                            "px-3.5 py-2 rounded-lg text-[14px] transition-all cursor-pointer whitespace-nowrap flex items-center gap-1.5",
                            groupingsSubTab === "unassigned"
                              ? "bg-white text-[#009A60] font-semibold shadow-xs"
                              : "text-[#475569] font-medium hover:text-[#0F172A]"
                          )}
                        >
                          <span>Unassigned Players</span>
                          <span className={cn(
                            "text-[11px] px-1.5 py-0.5 rounded-full font-medium",
                            groupingsSubTab === "unassigned" ? "bg-[#E8F5ED] text-[#009A60]" : "bg-black/5 text-[#64748B]"
                          )}>
                            {groupingsData?.unassigned.length || 0}
                          </span>
                        </button>
                      </div>

                      <div className="relative flex-1 md:max-w-xs">
                        <Search className="w-4 h-4 text-[#94A3B8] absolute left-3.5 top-1/2 -translate-y-1/2" />
                        <input
                          placeholder="Search flights or players..."
                          value={groupingsSearch}
                          onChange={(e) => {
                            setGroupingsSearch(e.target.value);
                            setGroupsPage(1);
                            setUnassignedPage(1);
                          }}
                          className="w-full pl-10 pr-4 h-10 rounded-xl border border-[#E1EFE5] bg-white text-[15px] font-normal text-[#0F172A] placeholder:text-[#94A3B8] focus:border-[#009A60] focus:ring-2 focus:ring-[#009A60]/10 transition-all outline-none"
                        />
                      </div>
                    </div>

                    {groupingsData && (groupingsData.groups.length > 0 || groupingsData.unassigned.length > 0) ? (
                      <div className="space-y-6 relative">
                        <AnimatePresence mode="wait">
                          {groupingsSubTab === "grouped" && (
                            <motion.div
                              key="grouped"
                              initial={{ opacity: 0, x: 20 }}
                              animate={{ opacity: 1, x: 0 }}
                              exit={{ opacity: 0, x: -20 }}
                              transition={{ duration: 0.2 }}
                              className="p-5 space-y-5"
                            >
                              {groupingsData.groups.length === 0 ? (
                                <div className="rounded-2xl bg-amber-50/80 border border-amber-200/80 px-4 py-3.5 flex items-center gap-2.5">
                                  <SolidExclamationTriangle className="w-4 h-4 text-amber-600 shrink-0" />
                                  <p className="text-[14px] font-normal text-amber-900">
                                    No flights/tees created yet. Create a{" "}
                                    <span className="font-semibold text-[#0F172A]">Manually Tee Players</span> or run{" "}
                                    <span className="font-semibold text-[#0F172A]">Auto Tee Players</span> first before assigning players.
                                  </p>
                                </div>
                              ) : groupingsData.unassigned.length > 0 ? (
                                <div className="rounded-2xl bg-amber-50/80 border border-amber-200/80 px-4 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                                  <div className="flex items-center gap-2.5">
                                    <SolidExclamationTriangle className="w-4 h-4 text-amber-600 shrink-0" />
                                    <p className="text-[14px] font-normal text-amber-900">
                                      <span className="font-semibold text-[#0F172A]">
                                        {groupingsData.unassigned.length} {groupingsData.unassigned.length === 1 ? "player" : "players"}
                                      </span>{" "}
                                      {groupingsData.unassigned.length === 1 ? "needs" : "need"} to be assigned to a flight/tee.
                                    </p>
                                  </div>
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setGroupingsSubTab("unassigned");
                                      setUnassignedPage(1);
                                    }}
                                    className="text-[13px] font-medium text-amber-800 hover:text-amber-950 underline underline-offset-2 shrink-0 cursor-pointer self-start sm:self-auto"
                                  >
                                    View unassigned players →
                                  </button>
                                </div>
                              ) : null}

                              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                                {[...groupingsData.groups].reverse()
                                  .filter(group => {
                                    const query = debouncedGroupingsSearch.trim().toLowerCase();
                                    if (!query) return true;
                                    const tokens = query.split(/[\s-]+/).filter(Boolean);

                                    const matchesGroupName = tokens.every(token =>
                                      group.name.toLowerCase().includes(token)
                                    );

                                    const matchesPlayer = group.registrations.some(p => {
                                      const searchableFields = [
                                        p.user?.firstName,
                                        p.user?.lastName,
                                        p.user?.email,
                                        `${p.user?.firstName} ${p.user?.lastName}`,
                                        `${p.user?.lastName} ${p.user?.firstName}`
                                      ];
                                      return tokens.every(token =>
                                        searchableFields.some(field => field?.toLowerCase().includes(token))
                                      );
                                    });

                                    return matchesGroupName || matchesPlayer;
                                  })
                                  .slice((groupsPage - 1) * groupsPerPage, groupsPage * groupsPerPage)
                                  .map((group: GroupingItem) => {
                                    const occupancy = group.registrations.length;
                                    const capacity = selectedTournament?.maxPlayersPerGroup || 4;
                                    const isFull = occupancy >= capacity;

                                    return (
                                      <div
                                        key={group.id}
                                        className={cn(
                                          "group bg-white rounded-2xl border border-[#E1EFE5] transition-all duration-300 overflow-visible flex flex-col shadow-xs hover:border-[#009A60]/40 hover:shadow-md"
                                        )}
                                      >
                                        <div className="p-5 flex items-start justify-between bg-[#009A60] rounded-t-2xl border-b border-[#008754]">
                                          <div className="flex items-start gap-4 min-w-0">
                                            <div className="w-10 h-10 rounded-full flex items-center justify-center shrink-0 transition-colors bg-[#008754] text-white">
                                              <svg viewBox="0 0 24 24" fill="none" className="w-5 h-5 text-white">
                                                <path d="M6 3v16" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" />
                                                <path d="M6 3.5c3.5-1.2 6 1.2 9.5.2V11c-3.5 1-6-1.4-9.5-.2z" fill="currentColor" stroke="currentColor" strokeWidth="1.6" />
                                                <ellipse cx="6" cy="19" rx="3.5" ry="1.4" stroke="currentColor" strokeWidth="1.8" />
                                                <circle cx="16" cy="18" r="2.4" fill="currentColor" stroke="currentColor" strokeWidth="1.6" />
                                              </svg>
                                            </div>
                                            <div className="min-w-0 mt-0.5">
                                              {editingGroupNameId === group.id ? (
                                                <Input
                                                  autoFocus
                                                  value={editingGroupNameValue}
                                                  onChange={(e) => setEditingGroupNameValue(e.target.value)}
                                                  onBlur={() => handleUpdateGroupDetails(group.id, { name: editingGroupNameValue })}
                                                  className="h-8 py-0 px-2 text-base font-medium rounded-md border-gray-300 w-full bg-white text-gray-900"
                                                />
                                              ) : (
                                                <h3
                                                  onClick={() => { setEditingGroupNameId(group.id); setEditingGroupNameValue(group.name); }}
                                                  className="text-[16px] font-semibold text-white truncate cursor-pointer hover:text-emerald-100 transition-colors"
                                                >
                                                  {group.name}
                                                </h3>
                                              )}
                                              <p className="text-xs text-emerald-100 mt-0.5 flex items-center gap-1.5 font-medium">
                                                <SolidClock className="w-3.5 h-3.5 text-emerald-200" />
                                                {group.startTime ? group.startTime.substring(11, 16) : "TBD"}
                                              </p>
                                            </div>
                                          </div>
                                          <div className="text-right flex flex-col items-end mt-0.5">
                                            <div className="text-sm font-bold text-white tracking-tight">{occupancy}/{capacity}</div>
                                            <div className="text-xs font-semibold text-emerald-100 mt-0.5">Players</div>
                                          </div>
                                        </div>
                                        <div className="h-[2px] w-full bg-gray-100">
                                          <div
                                            className={cn("h-full transition-all duration-500", isFull ? "bg-emerald-500" : "bg-gray-300")}
                                            style={{ width: `${(occupancy / capacity) * 100}%` }}
                                          />
                                        </div>
                                        {/* Group Players (Tabular) */}
                                        <div className="flex-1 overflow-visible">
                                          <table className="w-full text-left">
                                            <tbody className="divide-y divide-[#efefef]">
                                              {group.registrations.map((player: GroupingPlayer) => (
                                                <tr key={player.id} className="hover:bg-emerald-50/20 transition-colors group/player h-[60px]">
                                                  <td className="pl-4 py-3 w-[44px] align-middle">
                                                    <div className="w-9 h-9 rounded-full overflow-hidden border border-[#E1EFE5] bg-gray-50 shadow-xs shrink-0">
                                                      <img
                                                        src={player.user?.profilePhoto || `https://api.dicebear.com/7.x/avataaars/svg?seed=${encodeURIComponent(player.user?.email || player.id)}`}
                                                        alt=""
                                                        className="w-full h-full object-cover"
                                                      />
                                                    </div>
                                                  </td>
                                                  <td className="py-3 px-3 align-middle">
                                                    <div className="min-w-0">
                                                      <p className="text-sm font-bold text-[#0F172A] truncate">
                                                        {formatPlayerName(`${player.user?.firstName || ""} ${player.user?.lastName || ""}`.trim(), player.user as any)}
                                                      </p>
                                                      <p className="text-xs text-[#94A3B8] truncate mt-0.5">
                                                        {player.user?.gender ? formatTitleCase(player.user.gender) : "Golfer"}
                                                        {player.user?.dob ? (() => {
                                                          const birthDate = new Date(player.user.dob);
                                                          const today = new Date();
                                                          let age = today.getFullYear() - birthDate.getFullYear();
                                                          const m = today.getMonth() - birthDate.getMonth();
                                                          if (m < 0 || (m === 0 && today.getDate() < birthDate.getDate())) age--;
                                                          return ` • ${age} Yrs`;
                                                        })() : ""}
                                                      </p>
                                                    </div>
                                                  </td>
                                                  <td className="py-3 px-3 align-middle text-right">
                                                    <div>
                                                      <p className="text-sm font-bold text-[#0F172A]">
                                                        {player.user?.handicap !== undefined && player.user?.handicap !== null ? Number(player.user.handicap).toFixed(1) : "0.0"}
                                                      </p>
                                                      <p className="text-xs font-bold text-[#009A60] mt-0.5 whitespace-nowrap">
                                                        {(player.user?.handicap ?? 0) === 0 ? "Scratch" : getGolfCategory(player.user?.handicap) || "HCP"}
                                                      </p>
                                                    </div>
                                                  </td>
                                                  <td className="pr-4 py-3 align-middle text-right w-[44px]">
                                                    {!selectedTournament?.lockedGroupingsDays?.includes(selectedDay) && (
                                                      <PlayerActionDropdown
                                                        player={player}
                                                        group={group}
                                                        groupingsData={groupingsData}
                                                        disabled={selectedTournament?.lockedGroupingsDays?.includes(selectedDay)}
                                                        onMovePlayer={handleMovePlayer}
                                                        capacity={selectedTournament?.maxPlayersPerGroup || 4}
                                                      />
                                                    )}
                                                  </td>
                                                </tr>
                                              ))}
                                              {Array.from({ length: Math.max(0, capacity - occupancy) }).map((_, i) => (
                                                <tr key={`empty-${i}`} className="bg-[#F8FBF9]/60 hover:bg-[#F8FBF9] transition-colors h-[60px]">
                                                  <td className="pl-4 py-3 w-[44px] align-middle">
                                                    <div className="w-9 h-9 rounded-full bg-[#E8F5ED]/60 border border-dashed border-[#009A60]/30 flex items-center justify-center text-[#009A60]">
                                                      <Plus className="w-4 h-4" />
                                                    </div>
                                                  </td>
                                                  <td className="py-3 px-3 pr-4 align-middle" colSpan={3}>
                                                    {selectedTournament?.lockedGroupingsDays?.includes(selectedDay) ? (
                                                      <div className="text-xs text-[#94A3B8] italic flex items-center h-10 font-semibold">
                                                        Empty Slot (Locked)
                                                      </div>
                                                    ) : (
                                                      <SearchableSelect
                                                        value=""
                                                        onValueChange={(playerId) => {
                                                          if (playerId) {
                                                            handleMovePlayer(playerId, group.id);
                                                          }
                                                        }}
                                                        disabled={selectedTournament?.lockedGroupingsDays?.includes(selectedDay)}
                                                        placeholder="Available Space (click to assign)"
                                                        searchPlaceholder="Search unassigned players..."
                                                        emptyMessage="No unassigned players found"
                                                        options={groupingsData.unassigned.map((p: any) => {
                                                          const name = `${p.user?.firstName || ""} ${p.user?.lastName || ""}`.trim() || "Golfer";
                                                          const hcp = p.user?.handicap !== undefined && p.user?.handicap !== null ? Number(p.user.handicap).toFixed(1) : "0.0";
                                                          const cat = getGolfCategory(p.user?.handicap, p.user) || "Category 1";
                                                          const gender = p.user?.gender ? p.user.gender.toUpperCase() : undefined;
                                                          let age: string | undefined;
                                                          if (p.user?.dob) {
                                                            const birthDate = new Date(p.user.dob);
                                                            const today = new Date();
                                                            let calculatedAge = today.getFullYear() - birthDate.getFullYear();
                                                            const m = today.getMonth() - birthDate.getMonth();
                                                            if (m < 0 || (m === 0 && today.getDate() < birthDate.getDate())) calculatedAge--;
                                                            age = `${calculatedAge}Y`;
                                                          }
                                                          const photo = p.user?.profilePhoto || `https://api.dicebear.com/7.x/avataaars/svg?seed=${encodeURIComponent(p.user?.email || p.id)}`;

                                                          return {
                                                            value: p.id,
                                                            label: `${name} (HCP ${hcp} | ${cat} | ${gender || "N/A"})`,
                                                            playerName: name,
                                                            handicap: hcp,
                                                            category: cat,
                                                            gender,
                                                            age,
                                                            image: photo,
                                                          };
                                                        })}
                                                        placeholderClassName="text-[#009A60] font-bold text-xs"
                                                        triggerClassName="h-10 text-xs bg-[#F4F7F5] hover:bg-white border border-[#E1EFE5] hover:border-[#009A60]/40 text-[#009A60] font-bold rounded-xl transition-all shadow-2xs"
                                                        className="w-full"
                                                      />
                                                    )}
                                                  </td>
                                                </tr>
                                              ))}
                                            </tbody>
                                          </table>
                                        </div>
                                      </div>
                                    );
                                  })}
                              </div>
                              {groupingsData.groups.length > 0 && (
                                <div className="-mx-5 -mb-5 mt-6 px-6 py-4 border-t border-[#E1EFE5] bg-[#FAFCFB] flex flex-col sm:flex-row sm:items-center justify-between gap-4 font-sans">
                                  <p className="text-[12px] font-normal text-[#64748B]">
                                    Showing <span className="font-semibold text-[#0F172A]">{(groupsPage - 1) * groupsPerPage + 1}–{Math.min(groupsPage * groupsPerPage, groupingsData.groups.length)}</span> of{" "}
                                    <span className="font-semibold text-[#0F172A]">{formatWithCommas(groupingsData.groups.length)}</span> flights
                                  </p>
                                  <Pagination
                                    currentPage={groupsPage}
                                    totalPages={Math.max(1, Math.ceil(groupingsData.groups.length / groupsPerPage))}
                                    onPageChange={setGroupsPage}
                                  />
                                </div>
                              )}
                            </motion.div>
                          )}

                          {groupingsSubTab === "unassigned" && (
                            <motion.div
                              key="unassigned"
                              initial={{ opacity: 0, x: -20 }}
                              animate={{ opacity: 1, x: 0 }}
                              exit={{ opacity: 0, x: 20 }}
                              transition={{ duration: 0.2 }}
                              className="bg-white border border-[#e1efe5] rounded-xl shadow-sm overflow-hidden"
                            >

                              <div className="p-6">
                                {(() => {
                                  const filtered = groupingsData.unassigned.filter(p => {
                                    const query = debouncedGroupingsSearch.trim().toLowerCase();
                                    if (!query) return true;
                                    const tokens = query.split(/[\s-]+/).filter(Boolean);
                                    const searchableFields = [
                                      p.user?.firstName,
                                      p.user?.lastName,
                                      p.user?.email,
                                      `${p.user?.firstName} ${p.user?.lastName}`,
                                      `${p.user?.lastName} ${p.user?.firstName}`
                                    ];

                                    return tokens.every(token =>
                                      searchableFields.some(field => field?.toLowerCase().includes(token))
                                    );
                                  });

                                  const paginated = filtered.slice((unassignedPage - 1) * unassignedPerPage, unassignedPage * unassignedPerPage);

                                  return (
                                    <>
                                      {(!groupingsData?.groups || groupingsData.groups.length === 0) && (
                                        <div className="mb-4 rounded-2xl bg-amber-50/80 border border-amber-200/80 px-4 py-3.5 text-amber-900 text-[14px] font-normal flex items-center gap-2.5">
                                          <SolidExclamationTriangle className="w-4 h-4 text-amber-600 shrink-0" />
                                          <p>
                                            No flights have been created yet. Please ensure a flight has been created using{" "}
                                            <span className="font-semibold text-[#0F172A]">Manually Tee Players</span> or{" "}
                                            <span className="font-semibold text-[#0F172A]">Auto Tee Players</span> before players can be assigned.
                                          </p>
                                        </div>
                                      )}
                                      <div className="bg-white border border-[#E1EFE5] rounded-2xl overflow-hidden shadow-xs">
                                        <div className="overflow-x-auto">
                                          <table className="w-full text-left">
                                            <thead>
                                              <tr className="bg-[#FAFCFB] border-b border-[#E1EFE5] text-[12px] font-medium text-[#94A3B8] uppercase tracking-[0.14em]">
                                                <th className="px-6 py-4 font-medium">Player</th>
                                                <th className="px-6 py-4 font-medium">Gender & Age</th>
                                                <th className="px-6 py-4 font-medium">Handicap</th>
                                                {!selectedTournament?.lockedGroupingsDays?.includes(selectedDay) && (
                                                  <th className="px-6 py-4 text-right font-medium">Actions</th>
                                                )}
                                              </tr>
                                            </thead>
                                            <tbody className="divide-y divide-[#E1EFE5]/60">
                                              {paginated.length > 0 ? (
                                                paginated.map((player: GroupingPlayer) => (
                                                  <tr key={player.id} className="hover:bg-[#F8FBF9] transition-colors group/row">
                                                    <td className="px-6 py-4 align-middle">
                                                      <div className="flex items-center gap-3 min-w-0">
                                                        <div className="w-9 h-9 rounded-full overflow-hidden shrink-0 border border-[#E1EFE5] bg-gray-50">
                                                          <img
                                                            src={player.user?.profilePhoto || `https://api.dicebear.com/7.x/avataaars/svg?seed=${encodeURIComponent(player.user?.email || player.id)}`}
                                                            alt=""
                                                            className="w-full h-full object-cover"
                                                          />
                                                        </div>
                                                        <div className="min-w-0">
                                                          <p className="text-[16px] font-medium text-[#0F172A] truncate">
                                                            {formatPlayerName(`${player.user?.firstName || ""} ${player.user?.lastName || ""}`.trim(), player.user as any)}
                                                          </p>
                                                          <p className="text-[12px] font-normal text-[#94A3B8] truncate mt-0.5">{player.user?.email}</p>
                                                        </div>
                                                      </div>
                                                    </td>
                                                    <td className="px-6 py-4 align-middle">
                                                      <div>
                                                        <p className="text-[14px] font-medium text-[#0F172A]">
                                                          {player.user?.gender ? formatTitleCase(player.user.gender) : "—"}
                                                        </p>
                                                        <p className="text-[12px] font-normal text-[#94A3B8] mt-0.5">
                                                          {player.user?.dob ? (() => {
                                                            const birthDate = new Date(player.user.dob);
                                                            const today = new Date();
                                                            let age = today.getFullYear() - birthDate.getFullYear();
                                                            const m = today.getMonth() - birthDate.getMonth();
                                                            if (m < 0 || (m === 0 && today.getDate() < birthDate.getDate())) age--;
                                                            return `${age} Years`;
                                                          })() : "—"}
                                                        </p>
                                                      </div>
                                                    </td>
                                                    <td className="px-6 py-4 align-middle">
                                                      <div>
                                                        <p className="text-[15px] font-semibold text-[#0F172A]">
                                                          {player.user?.handicap !== undefined && player.user?.handicap !== null ? Number(player.user.handicap).toFixed(1) : "0.0"}
                                                        </p>
                                                        <p className="text-[12px] font-semibold text-[#009A60] mt-0.5">
                                                          {(player.user?.handicap ?? 0) === 0 ? "Scratch" : getGolfCategory(player.user?.handicap) || "HCP"}
                                                        </p>
                                                      </div>
                                                    </td>
                                                    {!selectedTournament?.lockedGroupingsDays?.includes(selectedDay) && (
                                                      <td className="px-6 py-4 align-middle text-right">
                                                        <div className="flex justify-end">
                                                          <PlayerActionDropdown
                                                            player={player}
                                                            groupingsData={groupingsData}
                                                            disabled={selectedTournament?.lockedGroupingsDays?.includes(selectedDay) || !groupingsData?.groups?.length}
                                                            onMovePlayer={handleMovePlayer}
                                                            variant="assign"
                                                            capacity={selectedTournament?.maxPlayersPerGroup || 4}
                                                          />
                                                        </div>
                                                      </td>
                                                    )}
                                                  </tr>
                                                ))
                                              ) : (
                                                <tr>
                                                  <td colSpan={selectedTournament?.lockedGroupingsDays?.includes(selectedDay) ? 3 : 4} className="px-4 py-12">
                                                    <EmptyState
                                                      variant="minimal"
                                                      title="No players found"
                                                      description="No unassigned players matching your search query."
                                                    />
                                                  </td>
                                                </tr>
                                              )}
                                            </tbody>
                                          </table>
                                        </div>
                                        {filtered.length > 0 && (
                                          <div className="px-6 py-4 border-t border-[#E1EFE5] bg-[#FAFCFB] flex flex-col sm:flex-row sm:items-center justify-between gap-4 font-sans">
                                            <p className="text-xs font-semibold text-[#64748B]">
                                              Showing <span className="font-bold text-[#0F172A]">{(unassignedPage - 1) * unassignedPerPage + 1}–{Math.min(unassignedPage * unassignedPerPage, filtered.length)}</span> of{" "}
                                              <span className="font-bold text-[#0F172A]">{formatWithCommas(filtered.length)}</span> players
                                            </p>
                                            <Pagination
                                              currentPage={unassignedPage}
                                              totalPages={Math.max(1, Math.ceil(filtered.length / unassignedPerPage))}
                                              onPageChange={setUnassignedPage}
                                            />
                                          </div>
                                        )}
                                      </div>
                                    </>
                                  );
                                })()}
                              </div>
                            </motion.div>
                          )}
                        </AnimatePresence>
                      </div>
                    ) : (
                      <EmptyState
                        icon={Users}
                        title="No Flights Assigned"
                        description={`Use Auto Tee Players to distribute players into flights for Day ${selectedDay}.`}
                      />
                    )}
                  </div>
                </>
              )}
            </div>
          )}

          {activeTab === "penalize" && (
            <div className="bg-white rounded-3xl border border-[#E1EFE5] shadow-xs overflow-hidden">
              {/* Header Row */}
              <div className="p-5 sm:p-6 flex flex-col lg:flex-row lg:items-center justify-between gap-4 border-b border-[#E1EFE5]">
                <div className="inline-flex p-1 bg-[#E8F1EC]/60 rounded-xl gap-1 border border-[#E1EFE5] overflow-x-auto max-w-full">
                  <button
                    type="button"
                    onClick={() => {
                      setPenalizeFilter("APPROVED");
                      setRegistrationsPage(1);
                    }}
                    className={cn(
                      "px-3.5 py-2 rounded-lg text-[14px] transition-all cursor-pointer whitespace-nowrap flex items-center gap-1.5",
                      penalizeFilter === "APPROVED"
                        ? "bg-white text-[#009A60] font-semibold shadow-xs"
                        : "text-[#475569] font-medium hover:text-[#0F172A]"
                    )}
                  >
                    <span>Active Players</span>
                    <span className={cn(
                      "text-[11px] px-1.5 py-0.5 rounded-full font-medium",
                      penalizeFilter === "APPROVED" ? "bg-[#E8F5ED] text-[#009A60]" : "bg-black/5 text-[#64748B]"
                    )}>
                      {registrationsAll.filter(r => r.status === "APPROVED").length}
                    </span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setPenalizeFilter("DISQUALIFIED");
                      setRegistrationsPage(1);
                    }}
                    className={cn(
                      "px-3.5 py-2 rounded-lg text-[14px] transition-all cursor-pointer whitespace-nowrap flex items-center gap-1.5",
                      penalizeFilter === "DISQUALIFIED"
                        ? "bg-white text-[#009A60] font-semibold shadow-xs"
                        : "text-[#475569] font-medium hover:text-[#0F172A]"
                    )}
                  >
                    <span>Disqualified Players</span>
                    <span className={cn(
                      "text-[11px] px-1.5 py-0.5 rounded-full font-medium",
                      penalizeFilter === "DISQUALIFIED" ? "bg-[#E8F5ED] text-[#009A60]" : "bg-black/5 text-[#64748B]"
                    )}>
                      {registrationsAll.filter(r => r.status === "DISQUALIFIED").length}
                    </span>
                  </button>
                </div>
              </div>

              {/* Search & Filter Bar */}
              <div className="p-4 sm:p-5 bg-[#F8FBF9] border-b border-[#E1EFE5] flex flex-col md:flex-row md:items-center justify-between gap-3">
                <div className="relative flex-1">
                  <Search className="w-4 h-4 text-[#94A3B8] absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    value={registrationsSearch}
                    onChange={(e) => {
                      setRegistrationsPage(1);
                      if (registrationsMode === "server") setRegistrationsLoading(true);
                      setRegistrationsSearch(e.target.value);
                    }}
                    placeholder="Search players by name or email..."
                    className="w-full pl-10 pr-4 h-10 rounded-xl border border-[#E1EFE5] bg-white text-[15px] font-normal text-[#0F172A] placeholder:text-[#94A3B8] focus:border-[#009A60] focus:ring-2 focus:ring-[#009A60]/10 transition-all outline-none"
                  />
                </div>

                <div className="flex items-center gap-3">
                  <SearchableSelect
                    value={penalizeStrokesFilter}
                    onValueChange={(v: any) => {
                      setRegistrationsPage(1);
                      setPenalizeStrokesFilter(v);
                    }}
                    options={[
                      { value: "ALL", label: "All Players" },
                      { value: "WITH_STROKES", label: "With Strokes" },
                    ]}
                    className="min-w-[150px]"
                    triggerClassName="h-10 bg-white border-[#E1EFE5] text-[#475569] font-normal rounded-xl text-[15px]"
                  />
                </div>
              </div>

              {(() => {
                const penalizeSearchQuery = registrationsSearch.trim().toLowerCase();
                const penalizeListAll = registrationsMode === "client" ? registrationsAll.filter(r => {
                  const matchesStatus = r.status === penalizeFilter;
                  const matchesStrokes = penalizeStrokesFilter === "WITH_STROKES" ? (r.extraStrokes ?? 0) > 0 : true;
                  const tokens = penalizeSearchQuery.split(/[\s-]+/).filter(Boolean);
                  const searchableFields = [r.user?.firstName, r.user?.lastName, r.user?.email, `${r.user?.firstName} ${r.user?.lastName}`, `${r.user?.lastName} ${r.user?.firstName}`];
                  const matchesSearch = tokens.length === 0 || tokens.every(token => searchableFields.some(field => field?.toLowerCase().includes(token)));
                  return matchesStatus && matchesSearch && matchesStrokes;
                }) : registrationsPageItems.filter(r => {
                  const matchesStatus = r.status === penalizeFilter;
                  const matchesStrokes = penalizeStrokesFilter === "WITH_STROKES" ? (r.extraStrokes ?? 0) > 0 : true;
                  return matchesStatus && matchesStrokes;
                });

                const penalizePageItems = registrationsMode === "client"
                  ? penalizeListAll.slice((registrationsPage - 1) * registrationsPerPage, registrationsPage * registrationsPerPage)
                  : penalizeListAll;

                const penalizeTotalPages = registrationsMode === "client"
                  ? Math.max(1, Math.ceil(penalizeListAll.length / registrationsPerPage))
                  : Math.max(1, Math.ceil(registrationsFilteredTotal / registrationsPerPage));

                return (
                  <>
                    <div className="bg-white">
                      {registrationsLoading ? (
                        <div className="divide-y divide-[#E1EFE5]/60">
                          {[1, 2, 3, 4, 5].map((i) => (
                            <div key={i} className="flex items-center justify-between px-6 py-4">
                              <div className="flex items-center gap-3 w-1/3">
                                <Skeleton className="h-10 w-10 rounded-full flex-shrink-0" />
                                <div className="space-y-1.5 flex-1">
                                  <Skeleton className="h-4 w-3/4" />
                                  <Skeleton className="h-3 w-1/2" />
                                </div>
                              </div>
                              <div className="flex items-center gap-2 w-1/4 hidden sm:flex">
                                <Skeleton className="h-5 w-16 rounded-md" />
                                <Skeleton className="h-5 w-16 rounded-md" />
                              </div>
                              <div className="flex items-center justify-end gap-2 w-1/4">
                                <Skeleton className="h-9 w-9 rounded-xl" />
                              </div>
                            </div>
                          ))}
                        </div>
                      ) : penalizePageItems.length > 0 ? (
                        <div className="overflow-x-auto relative bg-white">
                          <table className="w-full text-left border-collapse min-w-[800px]">
                            <thead>
                              <tr className="bg-[#FAFCFB] border-b border-[#E1EFE5] text-[12px] font-medium text-[#94A3B8] uppercase tracking-[0.14em]">
                                <th className="px-6 py-4 font-medium">Player</th>
                                <th className="px-6 py-4 font-medium">Status & Payment</th>
                                <th className="px-6 py-4 font-medium">Details</th>
                                <th className="px-6 py-4 font-medium text-center">Handicap / Penalty</th>
                                <th className="px-6 py-4 font-medium text-right">Actions</th>
                              </tr>
                            </thead>
                            <tbody className="divide-y divide-[#E1EFE5]/60 bg-white">
                              {penalizePageItems.map((r) => {
                                const isDisqualified = r.status === "DISQUALIFIED";
                                return (
                                  <tr
                                    key={r.id}
                                    className={cn(
                                      "hover:bg-[#F8FBF9] transition-colors",
                                      isDisqualified ? "bg-rose-50/20" : ""
                                    )}
                                  >
                                    <td className="px-6 py-4">
                                      <div className="flex items-center gap-3">
                                        <div className="w-9 h-9 rounded-full overflow-hidden flex-shrink-0 border border-[#E1EFE5] bg-gray-50">
                                          <img
                                            src={r.user?.profilePhoto || `https://api.dicebear.com/7.x/avataaars/svg?seed=${encodeURIComponent(r.user?.email || r.id)}`}
                                            alt=""
                                            className="w-full h-full object-cover"
                                          />
                                        </div>
                                        <div className="min-w-0">
                                          <NextLink href={`/super-admin/users/${r.user?.id}`} className="block no-underline hover:no-underline">
                                            <p className="text-[16px] font-medium text-[#0F172A] truncate hover:text-[#009A60] transition-colors no-underline">
                                              {r.user?.firstName} {r.user?.lastName}
                                            </p>
                                          </NextLink>
                                          <p className="text-[12px] font-normal text-[#94A3B8] truncate mt-0.5">{r.user?.email}</p>
                                        </div>
                                      </div>
                                    </td>
                                    <td className="px-6 py-4">
                                      <div className="flex items-center gap-1.5">
                                        <span className={cn(
                                          "text-[12px] font-semibold px-2 py-0.5 rounded-md uppercase",
                                          (r.status === "APPROVED" && r.paymentStatus !== "PAID") ? "bg-sky-50 text-sky-700 border border-sky-100" :
                                            r.status === "APPROVED" ? "bg-[#E8F5ED] text-[#009A60] border border-[#E1EFE5]" :
                                              r.status === "PENDING" ? "bg-sky-50 text-sky-700 border border-sky-100" :
                                                r.status === "WAITLISTED" ? "bg-amber-50 text-amber-700 border border-amber-100" :
                                                  r.status === "DISQUALIFIED" ? "bg-rose-50 text-rose-600 border border-rose-100" :
                                                    "bg-slate-50 text-slate-600 border border-slate-200"
                                        )}>
                                          {(r.status === "APPROVED" && r.paymentStatus !== "PAID") ? "PENDING" : r.status}
                                        </span>
                                        <span className={cn(
                                          "inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[12px] font-semibold uppercase border",
                                          r.paymentStatus === "PAID"
                                            ? "bg-[#E8F5ED] text-[#009A60] border-emerald-200/70"
                                            : "bg-rose-50 text-rose-600 border-rose-200/70"
                                        )}>
                                          <span className={cn("w-1.5 h-1.5 rounded-full", r.paymentStatus === "PAID" ? "bg-[#009A60]" : "bg-rose-500")} />
                                          {r.paymentStatus === "PAID" ? "Paid" : (r.paymentStatus || "Unpaid")}
                                        </span>
                                      </div>
                                    </td>
                                    <td className="px-6 py-4">
                                      <div>
                                        <p className="text-[14px] font-medium text-[#0F172A]">
                                          {r.user?.gender ? formatTitleCase(r.user.gender) : "—"}
                                        </p>
                                        <p className="text-[12px] font-normal text-[#94A3B8] mt-0.5">
                                          {r.user?.dob ? (() => {
                                            const birthDate = new Date(r.user.dob);
                                            const today = new Date();
                                            let age = today.getFullYear() - birthDate.getFullYear();
                                            const m = today.getMonth() - birthDate.getMonth();
                                            if (m < 0 || (m === 0 && today.getDate() < birthDate.getDate())) age--;
                                            return `${age} Years`;
                                          })() : "—"}
                                        </p>
                                      </div>
                                    </td>
                                    <td className="px-6 py-4 text-center">
                                      <div>
                                        <p className="text-[15px] font-semibold text-[#0F172A]">
                                          {r.user?.handicap !== undefined && r.user?.handicap !== null ? Number(r.user.handicap).toFixed(1) : "0.0"}
                                        </p>
                                        {typeof r.extraStrokes === "number" && r.extraStrokes > 0 ? (
                                          <p className="text-[12px] font-medium text-rose-600 mt-0.5">
                                            +{r.extraStrokes} Penalty
                                          </p>
                                        ) : (
                                          <p className="text-[12px] font-medium text-[#009A60] mt-0.5">
                                            {(r.user?.handicap ?? 0) === 0 ? "Scratch" : getGolfCategory(r.user?.handicap) || "HCP"}
                                          </p>
                                        )}
                                      </div>
                                    </td>
                                    <td className="px-6 py-4 text-right">
                                      <div className="flex items-center justify-end">
                                        <PenalizeActionDropdown
                                          player={r}
                                          selectedTournament={selectedTournament}
                                          openStrokeModal={openStrokeModal}
                                          openDisqualify={openDisqualify}
                                          openEnablePlayer={openEnablePlayer}
                                          openForfeitPlayer={openForfeitPlayer}
                                        />
                                      </div>
                                    </td>
                                  </tr>
                                );
                              })}
                            </tbody>
                          </table>
                        </div>
                      ) : (
                        <div className="py-16 text-center">
                          <EmptyState
                            icon={AlertTriangle}
                            title={penalizeFilter === "APPROVED" ? "No Active Players" : "No Disqualified Players"}
                            description={penalizeFilter === "APPROVED" ? "There are currently no active players matching your search." : "There are currently no disqualified players matching your search."}
                          />
                        </div>
                      )}
                    </div>

                    {/* Pagination Footer */}
                    {!registrationsLoading && (registrationsMode === "client" ? penalizeListAll.length > 0 : registrationsTotal > 0) && (
                      <div className="px-6 py-4 border-t border-[#E1EFE5] bg-[#FAFCFB] flex flex-col sm:flex-row sm:items-center justify-between gap-4 font-sans">
                        <p className="text-[12px] font-normal text-[#64748B]">
                          Showing <span className="font-semibold text-[#0F172A]">{(registrationsPage - 1) * registrationsPerPage + 1}–{registrationsMode === "client" ? Math.min(registrationsPage * registrationsPerPage, penalizeListAll.length) : Math.min(registrationsPage * registrationsPerPage, registrationsTotal)}</span> of{" "}
                          <span className="font-semibold text-[#0F172A]">{formatWithCommas(registrationsMode === "client" ? penalizeListAll.length : registrationsTotal)}</span> registrations
                        </p>
                        <Pagination
                          currentPage={registrationsPage}
                          totalPages={Math.max(1, penalizeTotalPages)}
                          onPageChange={setRegistrationsPage}
                        />
                      </div>
                    )}
                  </>
                );
              })()}
            </div>
          )}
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
        subtitle={`Permanent Action · ${selectedTournament.name}`}
        iconType="danger"
        heading="Delete tournament permanently?"
        description={
          <>
            Deleting <strong className="font-bold text-[#0F172A]">{selectedTournament.name}</strong> will permanently erase all associated rounds, leaderboards, player registrations, and payment records. This action cannot be undone.
          </>
        }
        actionLabel="Delete Permanently"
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

      <ActionModal
        isOpen={isRemovePlayerModalOpen}
        onClose={() => {
          setIsRemovePlayerModalOpen(false);
          setActionRegistration(null);
        }}
        title={assignedFlight ? "Player Assigned to Flight" : "Remove Player"}
        subtitle={`Registered Players · ${selectedTournament.name}`}
        iconType={
          selectedTournament?.status === "ONGOING" ||
            selectedTournament?.status === "COMPLETED" ||
            (selectedTournament?.lockedGroupingsDays && selectedTournament.lockedGroupingsDays.length > 0)
            ? "disqualify"
            : assignedFlight
              ? "warning"
              : "remove"
        }
        heading={
          selectedTournament?.status === "ONGOING" ||
            selectedTournament?.status === "COMPLETED" ||
            (selectedTournament?.lockedGroupingsDays && selectedTournament.lockedGroupingsDays.length > 0)
            ? "Cannot remove player"
            : assignedFlight
              ? `Player assigned to ${assignedFlight.name}`
              : "Remove from tournament?"
        }
        description={
          selectedTournament?.status === "ONGOING" ||
            selectedTournament?.status === "COMPLETED" ||
            (selectedTournament?.lockedGroupingsDays && selectedTournament.lockedGroupingsDays.length > 0) ? (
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
            </>
          )
        }
        contextNote={{
          left: (
            <>
              Player: <strong className="font-bold text-[#0F172A]">{actionRegistration ? `${actionRegistration.user?.firstName} ${actionRegistration.user?.lastName}` : "Selected Player"}</strong>
            </>
          ),
          right: assignedFlight ? `VACATES ${assignedFlight.name.toUpperCase()}` : "ROSTER UPDATE",
        }}
        actionLabel={
          selectedTournament?.status === "ONGOING" ||
            selectedTournament?.status === "COMPLETED" ||
            (selectedTournament?.lockedGroupingsDays && selectedTournament.lockedGroupingsDays.length > 0)
            ? "Disqualify Player"
            : assignedFlight
              ? "Remove & Vacate Slot"
              : "Remove Player"
        }
        onAction={() => {
          if (
            selectedTournament?.status === "ONGOING" ||
            selectedTournament?.status === "COMPLETED" ||
            (selectedTournament?.lockedGroupingsDays && selectedTournament.lockedGroupingsDays.length > 0)
          ) {
            setIsRemovePlayerModalOpen(false);
            confirmDisqualify();
          } else {
            confirmRemovePlayer();
          }
        }}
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

        return (
          <ActionModal
            isOpen={Boolean(confirmEnrolPlayer)}
            onClose={() => { if (!isRegistering) setConfirmEnrolPlayer(null); }}
            title="Confirm Player Registration"
            subtitle={`Quick Registration · ${selectedTournament.name}`}
            iconType={!selectedTournament.requiresPayment || manualPaymentType === "CASH" ? "success" : "warning"}
            heading={
              !selectedTournament.requiresPayment
                ? "Enrol player as Free Entry?"
                : manualPaymentType === "CASH"
                  ? "Enrol player as Paid?"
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
                    value: !selectedTournament.requiresPayment || manualPaymentType === "CASH" ? "Paid" : "Unpaid",
                    highlight: !selectedTournament.requiresPayment || manualPaymentType === "CASH",
                  },
                  {
                    label: hasStartedForEnrol ? "Division" : "Status",
                    value: hasStartedForEnrol
                      ? effectiveEnrolDivision
                      : (!selectedTournament.requiresPayment || manualPaymentType === "CASH" ? "Approved" : "Pending"),
                  },
                ]
                : undefined
            }
            contextNote={
              hasStartedForEnrol
                ? { left: "Player joins remaining days in their selected division", right: `DIVISION: ${effectiveEnrolDivision.toUpperCase()}` }
                : !selectedTournament.requiresPayment || manualPaymentType === "CASH"
                  ? { left: "Player will be immediately eligible for Flights & Tee Times", right: "ELIGIBLE FOR FLIGHTS" }
                  : { left: "You can mark them Paid anytime from Registrations", right: "PAYMENT PENDING" }
            }
            cancelLabel="Cancel"
            actionLabel={
              !selectedTournament.requiresPayment || manualPaymentType === "CASH"
                ? "Enrol as Paid"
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
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => setManualPaymentType("CASH")}
                      className={cn(
                        "h-10 rounded-xl text-[13px] font-medium border transition-all cursor-pointer flex items-center justify-center gap-1.5",
                        manualPaymentType === "CASH"
                          ? "bg-[#E8F5ED] text-[#009A60] border-[#009A60] font-semibold"
                          : "bg-white text-[#475569] border-[#E1EFE5] hover:bg-[#F8FBF9]"
                      )}
                    >
                      <span className="w-1.5 h-1.5 rounded-full bg-[#009A60]" />
                      Paid (Cash / Direct)
                    </button>
                    <button
                      type="button"
                      onClick={() => setManualPaymentType("UNPAID")}
                      className={cn(
                        "h-10 rounded-xl text-[13px] font-medium border transition-all cursor-pointer flex items-center justify-center gap-1.5",
                        manualPaymentType === "UNPAID"
                          ? "bg-rose-50 text-rose-600 border-rose-300 font-semibold"
                          : "bg-white text-[#475569] border-[#E1EFE5] hover:bg-[#F8FBF9]"
                      )}
                    >
                      <span className="w-1.5 h-1.5 rounded-full bg-rose-500" />
                      Unpaid (Pending)
                    </button>
                  </div>
                </div>
              )}

              {hasStartedForEnrol && (
                <div>
                  <label className="block text-[11px] font-medium uppercase tracking-[0.14em] text-[#94A3B8] mb-1.5">
                    Ranking Division
                  </label>
                  <div className="flex flex-wrap gap-1.5">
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
                            "px-3 py-1.5 rounded-xl text-[12px] font-medium border transition-all inline-flex items-center gap-1",
                            isDay1Locked
                              ? "bg-slate-100 text-slate-400 border-slate-200 cursor-not-allowed opacity-65"
                              : active
                                ? div === "PRO Tour"
                                  ? "bg-[#0F172A] text-white border-[#0F172A] font-semibold cursor-pointer"
                                  : "bg-[#009A60] text-white border-[#009A60] font-semibold cursor-pointer"
                                : "bg-[#F5FAF6] text-[#475569] border-[#E1EFE5] hover:border-[#009A60]/50 cursor-pointer"
                          )}
                        >
                          {isDay1Locked && <Lock className="w-3 h-3 shrink-0" />}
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
    </div >
  );
}

export default function ViewTournamentPage() {
  return (
    <Suspense fallback={
      <div className="space-y-8 w-full max-w-full font-sans">
        <div className="flex flex-col gap-6 animate-pulse">
          <div className="h-5 w-36 bg-gray-100 rounded-md" />
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
            <div className="flex items-center gap-5">
              <div className="h-20 w-20 bg-gray-100 rounded-xl" />
              <div className="space-y-3">
                <div className="h-8 w-72 bg-gray-100 rounded-lg" />
                <div className="h-4 w-80 bg-gray-100 rounded-md" />
              </div>
            </div>
          </div>
        </div>
      </div>
    }>
      <ViewTournamentPageInner />
    </Suspense>
  );
}
