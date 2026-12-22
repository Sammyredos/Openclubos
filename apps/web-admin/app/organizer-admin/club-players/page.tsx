"use client";

import { useState, useEffect, useCallback, useMemo } from "react";
import {
  Search,
  ChevronDown,
  ExternalLink,
  MoreHorizontal,
  Upload,
  Award,
  SlidersHorizontal,
  Ban,
  CheckCircle2,
  UserMinus,
  X,
  FileSpreadsheet,
  FileText,
  Users,
  ShieldCheck,
} from "lucide-react";
import { ActionModal } from "@/components/ui/action-modal";
import { FloatingMenu } from "@/components/ui/floating-menu";
import { Pagination } from "@/components/ui/pagination";
import { Skeleton } from "@/components/ui/skeleton";
import { SmartImage } from "@/components/ui/smart-image";
import { Input, SearchableSelect } from "@/components/ui/input";
import { UserProfileModal } from "@/components/users/UserProfileModal";
import { cn, formatHandicap, formatWithCommas } from "@/lib/utils";
import { exportToCsv, exportToPdf } from "@/lib/export";
import { verifyMemberClubMembership } from "@/lib/api/members";
import { toast } from "sonner";

const API_BASE = process.env.NEXT_PUBLIC_API_URL || "/api";

interface ClubPlayer {
  id: string;
  firstName?: string | null;
  lastName?: string | null;
  email: string;
  phone?: string | null;
  handicap?: number | null;
  gender?: string | null;
  dob?: string | null;
  status: string;
  role?: string;
  clubMembershipStatus?: string | null;
  clubMemberNumber?: string | null;
  classification?: string | null;
  isPro?: boolean | null;
  isVerifiedPro?: boolean | null;
  profilePhoto?: string | null;
  createdAt?: string;
  club?: { id?: string; name: string; logo?: string | null } | null;
}

function getFullName(p: ClubPlayer) {
  return [p.firstName, p.lastName].filter(Boolean).join(" ").trim() || p.email;
}

function isProPlayer(p: ClubPlayer) {
  return (
    Boolean(p.isPro) ||
    Boolean(p.isVerifiedPro) ||
    String(p.classification || "").toUpperCase() === "PROFESSIONAL" ||
    String(p.classification || "").toUpperCase() === "SENIOR_PROFESSIONAL"
  );
}

function getInitials(name: string) {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "PL";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

export default function OrganizerClubPlayersPage() {
  const [players, setPlayers] = useState<ClubPlayer[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState("");
  const [categoryTab, setCategoryTab] = useState<"ALL" | "PRO" | "AMATEUR" | "VERIFIED">("ALL");
  const [statusFilter, setStatusFilter] = useState<string>("All Status");
  const [verificationFilter, setVerificationFilter] = useState<string>("All Members");
  const [currentPage, setCurrentPage] = useState(1);
  const itemsPerPage = 10;

  const [exportAnchorEl, setExportAnchorEl] = useState<HTMLElement | null>(null);
  const [rowMenuAnchor, setRowMenuAnchor] = useState<{ el: HTMLElement; player: ClubPlayer } | null>(null);
  const [viewPlayer, setViewPlayer] = useState<ClubPlayer | null>(null);
  const [hcpModalPlayer, setHcpModalPlayer] = useState<ClubPlayer | null>(null);
  const [hcpDraft, setHcpDraft] = useState("");
  const [savingAction, setSavingAction] = useState(false);
  const [confirmAction, setConfirmAction] = useState<{
    type: "SUSPEND" | "REACTIVATE" | "REMOVE_CLUB";
    player: ClubPlayer;
  } | null>(null);

  const loadPlayers = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch(`${API_BASE}/members?role=PLAYER&take=250`, {
        credentials: "include",
        cache: "no-store",
      });
      if (!res.ok) {
        throw new Error(`Failed to load club players (${res.status})`);
      }
      const data = await res.json();
      const list: ClubPlayer[] = Array.isArray(data)
        ? data
        : Array.isArray(data?.data)
          ? data.data
          : Array.isArray(data?.members)
            ? data.members
            : [];
      setPlayers(list);
    } catch (err: any) {
      toast.error(err?.message || "Unable to fetch club players.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadPlayers();
  }, [loadPlayers]);

  const stats = useMemo(() => {
    const total = players.length;
    const pros = players.filter(isProPlayer).length;
    const amateurs = total - pros;
    const active = players.filter((p) => String(p.status).toUpperCase() === "ACTIVE").length;
    const verified = players.filter(
      (p) => String(p.clubMembershipStatus || "").toUpperCase() === "VERIFIED",
    ).length;
    return { total, pros, amateurs, active, verified };
  }, [players]);

  const filteredPlayers = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return players.filter((p) => {
      const pro = isProPlayer(p);
      if (categoryTab === "PRO" && !pro) return false;
      if (categoryTab === "AMATEUR" && pro) return false;
      if (categoryTab === "VERIFIED" && String(p.clubMembershipStatus || "").toUpperCase() !== "VERIFIED") {
        return false;
      }
      if (statusFilter !== "All Status" && String(p.status).toUpperCase() !== statusFilter.toUpperCase()) {
        return false;
      }
      const isVerifiedMem = String(p.clubMembershipStatus || "").toUpperCase() === "VERIFIED";
      if (verificationFilter === "Verified" && !isVerifiedMem) return false;
      if (verificationFilter === "Unverified" && isVerifiedMem) return false;
      if (!q) return true;
      const name = getFullName(p).toLowerCase();
      return (
        name.includes(q) ||
        p.email.toLowerCase().includes(q) ||
        String(p.phone || "").toLowerCase().includes(q) ||
        String(p.handicap ?? "").includes(q)
      );
    });
  }, [players, categoryTab, statusFilter, verificationFilter, searchQuery]);

  const totalPages = Math.max(1, Math.ceil(filteredPlayers.length / itemsPerPage));
  const paginatedPlayers = useMemo(
    () => filteredPlayers.slice((currentPage - 1) * itemsPerPage, currentPage * itemsPerPage),
    [filteredPlayers, currentPage],
  );

  const patchMember = async (
    id: string,
    payload: Record<string, any>,
    successMsg: string,
  ) => {
    setSavingAction(true);
    try {
      const res = await fetch(`${API_BASE}/members/${encodeURIComponent(id)}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify(payload),
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err?.message || "Action failed");
      }
      toast.success(successMsg);
      await loadPlayers();
      return true;
    } catch (err: any) {
      toast.error(err?.message || "Could not update player.");
      return false;
    } finally {
      setSavingAction(false);
    }
  };

  const handleToggleClassification = async (player: ClubPlayer) => {
    const currentlyPro = isProPlayer(player);
    await patchMember(
      player.id,
      currentlyPro
        ? { classification: "AMATEUR", isPro: false, isVerifiedPro: false }
        : { classification: "PROFESSIONAL", isPro: true, handicap: 0 },
      currentlyPro
        ? `${getFullName(player)} reclassified as Amateur.`
        : `${getFullName(player)} reclassified as Professional (Pro).`,
    );
  };

  const handleToggleClubVerification = async (player: ClubPlayer) => {
    const isVerified = String(player.clubMembershipStatus || "").toUpperCase() === "VERIFIED";
    setSavingAction(true);
    try {
      await verifyMemberClubMembership(player.id, {
        status: isVerified ? "UNVERIFIED" : "VERIFIED",
      });
      toast.success(
        isVerified
          ? `${getFullName(player)} club membership marked unverified.`
          : `${getFullName(player)} verified as an official club member.`,
      );
      await loadPlayers();
    } catch (err: any) {
      toast.error(err?.message || "Could not update club verification.");
    } finally {
      setSavingAction(false);
    }
  };

  const handleSaveHandicap = async () => {
    if (!hcpModalPlayer) return;
    const parsed = Number(hcpDraft);
    if (Number.isNaN(parsed) || parsed < -10 || parsed > 54) {
      toast.error("Please enter a valid handicap between -10 and 54.");
      return;
    }
    const ok = await patchMember(
      hcpModalPlayer.id,
      { handicap: parsed },
      `Updated ${getFullName(hcpModalPlayer)}'s handicap to ${formatHandicap(parsed)}.`,
    );
    if (ok) {
      setHcpModalPlayer(null);
      setHcpDraft("");
    }
  };

  const handleConfirmAction = async () => {
    if (!confirmAction) return;
    const { type, player } = confirmAction;
    if (type === "SUSPEND") {
      await patchMember(player.id, { status: "SUSPENDED" }, `${getFullName(player)} has been suspended.`);
    } else if (type === "REACTIVATE") {
      await patchMember(player.id, { status: "ACTIVE" }, `${getFullName(player)} has been reactivated.`);
    } else if (type === "REMOVE_CLUB") {
      await patchMember(player.id, { clubId: null }, `${getFullName(player)} removed from your club.`);
    }
    setConfirmAction(null);
  };

  const exportRows = useMemo(
    () =>
      filteredPlayers.map((p) => ({
        name: getFullName(p),
        email: p.email,
        phone: p.phone || "—",
        category: isProPlayer(p) ? "Pro" : "Amateur",
        handicap: formatHandicap(p.handicap),
        membership: String(p.clubMembershipStatus || "UNVERIFIED"),
        status: p.status,
      })),
    [filteredPlayers],
  );

  return (
    <div className="space-y-8 w-full max-w-full px-2 pb-10 font-sans">
      {/* 1. Tournament-Identical KPI Stat Strip */}
      {loading ? (
        <div className="w-full bg-white rounded-2xl border border-[#E1EFE5] shadow-xs overflow-x-auto animate-pulse">
          <div className="grid grid-cols-2 xl:grid-cols-4 divide-x divide-[#E1EFE5]/70 min-w-[720px]">
            {[1, 2, 3, 4].map((i) => (
              <div key={i} className="p-5 flex flex-col space-y-3">
                <Skeleton className="h-3.5 w-28" />
                <Skeleton className="h-8 w-16" />
                <Skeleton className="h-3 w-24" />
              </div>
            ))}
          </div>
        </div>
      ) : (
        <div className="w-full bg-white rounded-2xl border border-[#E1EFE5] shadow-xs overflow-x-auto font-sans">
          <div className="grid grid-cols-2 xl:grid-cols-4 divide-x divide-[#E1EFE5]/70 min-w-[720px]">
            <div className="p-5 flex flex-col">
              <div className="flex items-center gap-2">
                <span className="text-[13px] font-medium text-[#64748B]">Total Club Players</span>
              </div>
              <div className="text-3xl font-semibold mt-3 text-[#009A60]">
                {formatWithCommas(stats.total)}
              </div>
              <div className="text-[12px] font-normal text-[#94A3B8] mt-1">
                Registered under your golf club
              </div>
            </div>

            <div className="p-5 flex flex-col">
              <div className="flex items-center gap-2">
                <span className="text-[13px] font-medium text-[#64748B]">Professionals (Pro)</span>
                <span className="px-1.5 py-0.5 bg-[#E8F5ED] text-[#009A60] rounded-md text-[11px] font-semibold whitespace-nowrap">
                  {stats.verified} verified
                </span>
              </div>
              <div className="text-3xl font-semibold mt-3 text-[#009A60]">
                {formatWithCommas(stats.pros)}
              </div>
              <div className="text-[12px] font-normal text-[#94A3B8] mt-1">
                Classified Pro golfers
              </div>
            </div>

            <div className="p-5 flex flex-col">
              <div className="flex items-center gap-2">
                <span className="text-[13px] font-medium text-[#64748B]">Amateurs</span>
              </div>
              <div className="text-3xl font-semibold mt-3 text-[#009A60]">
                {formatWithCommas(stats.amateurs)}
              </div>
              <div className="text-[12px] font-normal text-[#94A3B8] mt-1">
                Classified Amateur members
              </div>
            </div>

            <div className="p-5 flex flex-col">
              <div className="flex items-center gap-2">
                <span className="text-[13px] font-medium text-[#64748B]">Active Members</span>
              </div>
              <div className="text-3xl font-semibold mt-3 text-[#009A60]">
                {formatWithCommas(stats.active)}
              </div>
              <div className="text-[12px] font-normal text-[#94A3B8] mt-1">
                Eligible for club tournaments
              </div>
            </div>
          </div>
        </div>
      )}

      {/* 2. Tournament-Identical Main Table Card */}
      <div className="bg-white rounded-3xl border border-[#E1EFE5] shadow-xs overflow-hidden font-sans">
        {/* Top Row: Segmented Tabs + Export Menu (Matches Tournaments Screenshot) */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-5 sm:p-6">
          <div className="inline-flex items-center bg-[#E8F1EC]/60 border border-[#E1EFE5] p-1 rounded-xl gap-1 overflow-x-auto max-w-full">
            {(
              [
                { id: "ALL", label: "All Players" },
                { id: "PRO", label: "Professionals" },
                { id: "AMATEUR", label: "Amateurs" },
                { id: "VERIFIED", label: "Verified" },
              ] as const
            ).map((tab) => {
              const isSelected = categoryTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => {
                    setCategoryTab(tab.id);
                    setCurrentPage(1);
                  }}
                  className={cn(
                    "px-3.5 py-2 rounded-lg text-[14px] transition-all cursor-pointer whitespace-nowrap",
                    isSelected
                      ? "bg-white text-[#009A60] font-semibold shadow-xs"
                      : "text-[#475569] font-medium hover:text-[#0F172A]",
                  )}
                >
                  {tab.label}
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
                type="button"
                onClick={() => {
                  setExportAnchorEl(null);
                  exportToCsv(
                    exportRows,
                    [
                      { header: "Name", key: "name" },
                      { header: "Email", key: "email" },
                      { header: "Phone", key: "phone" },
                      { header: "Category", key: "category" },
                      { header: "Handicap", key: "handicap" },
                      { header: "Club Membership", key: "membership" },
                      { header: "Status", key: "status" },
                    ],
                    `club-players-${categoryTab.toLowerCase()}.csv`,
                  );
                  toast.success(`Exported ${exportRows.length} club players to CSV.`);
                }}
                className="w-full text-left px-4 py-2 text-xs font-semibold text-[#0F172A] hover:bg-[#E8F5ED] hover:text-[#009A60] transition-colors flex items-center gap-3"
              >
                <FileSpreadsheet className="w-4 h-4 text-[#009A60]" />
                Export CSV
              </button>
              <button
                type="button"
                onClick={() => {
                  setExportAnchorEl(null);
                  exportToPdf(
                    exportRows,
                    [
                      { header: "Name", key: "name" },
                      { header: "Email", key: "email" },
                      { header: "Category", key: "category" },
                      { header: "Handicap", key: "handicap" },
                      { header: "Status", key: "status" },
                    ],
                    `club-players-${categoryTab.toLowerCase()}.pdf`,
                    "Club Players Directory",
                  );
                  toast.success(`Exported ${exportRows.length} club players to PDF.`);
                }}
                className="w-full text-left px-4 py-2 text-xs font-semibold text-[#0F172A] hover:bg-[#E8F5ED] hover:text-[#009A60] transition-colors flex items-center gap-3"
              >
                <FileText className="w-4 h-4 text-rose-600" />
                Export PDF
              </button>
            </FloatingMenu>
          </div>
        </div>

        {/* Horizontal Divider Line */}
        <div className="border-b border-[#E1EFE5]" />

        {/* Filter & Search Controls Row (Exact Tournaments #F8FBF9 Bar) */}
        <div className="p-4 sm:p-5 border-b border-[#E1EFE5] bg-[#F8FBF9] flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div className="relative flex-1">
            <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-[#94A3B8] stroke-[2.2] pointer-events-none" />
            <Input
              placeholder="Search player name, email, phone..."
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
              value={statusFilter}
              onValueChange={(v) => {
                setStatusFilter(v);
                setCurrentPage(1);
              }}
              options={[
                { value: "All Status", label: "All Status" },
                { value: "ACTIVE", label: "Active" },
                { value: "PENDING", label: "Pending" },
                { value: "SUSPENDED", label: "Suspended" },
              ]}
              className="min-w-[155px]"
              triggerClassName="h-10 rounded-xl bg-white border-[#E1EFE5] text-[#475569] font-normal text-[15px] shadow-xs hover:border-[#009A60]"
              placeholder="All Status"
            />
            <SearchableSelect
              value={verificationFilter}
              onValueChange={(v) => {
                setVerificationFilter(v);
                setCurrentPage(1);
              }}
              options={[
                { value: "All Members", label: "All Members" },
                { value: "Verified", label: "Verified" },
                { value: "Unverified", label: "Unverified" },
              ]}
              className="min-w-[155px]"
              triggerClassName="h-10 rounded-xl bg-white border-[#E1EFE5] text-[#475569] font-normal text-[15px] shadow-xs hover:border-[#009A60]"
              placeholder="All Members"
            />
          </div>
        </div>

        {/* Data Table (Exact Tournaments Typography & Row Structure) */}
        <div className="overflow-x-auto relative min-h-[380px]">
          <table className="w-full text-left border-collapse text-sm whitespace-nowrap">
            <thead>
              <tr className="text-[12px] font-medium text-[#94A3B8] tracking-[0.14em] bg-[#FAFCFB] border-b border-[#E1EFE5]/70">
                <th className="pl-6 pr-4 py-4 font-medium">Player</th>
                <th className="px-4 py-4 font-medium">Category &amp; Membership</th>
                <th className="px-4 py-4 font-medium">Joined</th>
                <th className="px-4 py-4 font-medium">Handicap</th>
                <th className="px-4 py-4 font-medium">Status</th>
                <th className="px-4 py-4 font-medium text-right pr-6">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E1EFE5]/60">
              {loading ? (
                Array.from({ length: 6 }).map((_, i) => (
                  <tr key={i}>
                    <td className="px-6 py-4" colSpan={6}>
                      <Skeleton className="h-10 w-full rounded-xl" />
                    </td>
                  </tr>
                ))
              ) : paginatedPlayers.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-6 py-16 text-center">
                    <div className="mx-auto w-12 h-12 rounded-2xl bg-[#E8F5ED] text-[#009A60] flex items-center justify-center mb-3">
                      <Users className="w-6 h-6" />
                    </div>
                    <p className="text-[16px] font-semibold text-[#0F172A]">No club players found</p>
                    <p className="text-[14px] text-[#64748B] mt-1">
                      Adjust your search or category filter to view members registered under your club.
                    </p>
                  </td>
                </tr>
              ) : (
                paginatedPlayers.map((player) => {
                  const fullName = getFullName(player);
                  const pro = isProPlayer(player);
                  const isVerifiedMember =
                    String(player.clubMembershipStatus || "").toUpperCase() === "VERIFIED";
                  const statusUpper = String(player.status || "ACTIVE").toUpperCase();
                  const statusLabel =
                    statusUpper === "ACTIVE"
                      ? "Active"
                      : statusUpper === "SUSPENDED"
                        ? "Suspended"
                        : "Pending";
                  const joinedLabel = player.createdAt
                    ? new Date(player.createdAt).toLocaleDateString("en-US", {
                        month: "short",
                        day: "numeric",
                        year: "numeric",
                      })
                    : "—";

                  return (
                    <tr
                      key={player.id}
                      className="hover:bg-[#F8FBF9] transition-colors"
                    >
                      {/* Player + Email */}
                      <td className="pl-6 pr-4 py-4">
                        <div className="flex items-center gap-3.5 min-w-[220px]">
                          {player.profilePhoto ? (
                            <SmartImage
                              src={player.profilePhoto}
                              alt={fullName}
                              className="w-10 h-10 rounded-full object-cover border border-[#E1EFE5] shrink-0"
                            />
                          ) : (
                            <div className="w-10 h-10 rounded-full bg-[#E8F5ED] text-[#009A60] border border-[#E1EFE5] flex items-center justify-center text-[13px] font-semibold shrink-0">
                              {getInitials(fullName)}
                            </div>
                          )}
                          <div className="min-w-0">
                            <p className="text-[15px] font-semibold text-[#0F172A] leading-snug truncate">
                              {pro ? `PRO. ${fullName.replace(/^PRO\.?\s+/i, "")}` : fullName}
                            </p>
                            <p className="text-[12px] font-normal text-[#94A3B8] mt-0.5 truncate">
                              {player.email}
                            </p>
                          </div>
                        </div>
                      </td>

                      {/* Category & Membership (Mirrors Organizer & Visibility) */}
                      <td className="px-4 py-4">
                        <div className="flex flex-col items-start gap-1">
                          <span className="text-[14px] font-medium text-[#0F172A] leading-snug">
                            {pro ? "Professional" : "Amateur"}
                          </span>
                          <span
                            className={cn(
                              "inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-medium",
                              isVerifiedMember
                                ? "bg-[#E8F5ED] text-[#009A60]"
                                : "bg-amber-50 text-amber-700",
                            )}
                          >
                            <ShieldCheck className="w-3 h-3" />
                            {isVerifiedMember ? "Verified" : "Unverified"}
                          </span>
                        </div>
                      </td>

                      {/* Joined Date (Mirrors Dates) */}
                      <td className="px-4 py-4">
                        <span className="text-[14px] font-normal text-[#64748B]">
                          {joinedLabel}
                        </span>
                      </td>

                      {/* Handicap (Mirrors Players 464 / 464 + Registered) */}
                      <td className="px-4 py-4">
                        <div className="flex flex-col">
                          <span className="text-[15px] font-semibold text-[#0F172A] leading-snug">
                            {pro ? "0.0" : formatHandicap(player.handicap)}
                          </span>
                          <span className="text-[12px] font-normal text-[#94A3B8] mt-0.5">
                            {pro ? "Scratch Pro" : "HCP Index"}
                          </span>
                        </div>
                      </td>

                      {/* Status Pill (Mirrors • Completed) */}
                      <td className="px-4 py-4">
                        <span
                          className={cn(
                            "inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[12px] font-medium",
                            statusUpper === "ACTIVE"
                              ? "bg-[#E8F5ED] text-[#009A60]"
                              : statusUpper === "SUSPENDED"
                                ? "bg-rose-50 text-rose-600"
                                : "bg-slate-100 text-[#64748B]",
                          )}
                        >
                          <span
                            className={cn(
                              "w-1.5 h-1.5 rounded-full",
                              statusUpper === "ACTIVE"
                                ? "bg-[#009A60]"
                                : statusUpper === "SUSPENDED"
                                  ? "bg-rose-500"
                                  : "bg-[#94A3B8]",
                            )}
                          />
                          {statusLabel}
                        </span>
                      </td>

                      {/* Actions (Exact Split Manage Button + More Button) */}
                      <td className="pl-4 pr-6 py-4 text-right">
                        <div className="inline-flex items-center justify-end gap-2">
                          <div className="inline-flex items-center rounded-xl bg-[#009A60] text-white shadow-xs overflow-hidden">
                            <button
                              type="button"
                              onClick={() => setViewPlayer(player)}
                              className="h-9 pl-3.5 pr-2.5 inline-flex items-center gap-1.5 text-[13px] font-medium hover:bg-[#008754] transition-colors cursor-pointer"
                            >
                              <ExternalLink className="w-3.5 h-3.5" />
                              <span>Manage</span>
                            </button>
                            <div className="w-px h-4 bg-white/30" />
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                setRowMenuAnchor({ el: e.currentTarget, player });
                              }}
                              aria-label="Manage player options"
                              className="h-9 px-2 inline-flex items-center justify-center hover:bg-[#008754] transition-colors cursor-pointer"
                            >
                              <ChevronDown className="w-3.5 h-3.5" />
                            </button>
                          </div>

                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              setRowMenuAnchor({ el: e.currentTarget, player });
                            }}
                            className="h-9 w-9 rounded-xl border border-[#E1EFE5] bg-white hover:bg-[#F4F7F5] text-[#64748B] inline-flex items-center justify-center transition-colors cursor-pointer"
                            aria-label="More actions"
                          >
                            <MoreHorizontal className="w-4 h-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination Footer */}
        {!loading && filteredPlayers.length > itemsPerPage && (
          <div className="px-6 py-4 border-t border-[#E1EFE5] bg-[#FAFCFB] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <span className="text-[13px] text-[#64748B]">
              Showing{" "}
              <strong className="font-semibold text-[#0F172A]">
                {(currentPage - 1) * itemsPerPage + 1}
              </strong>{" "}
              to{" "}
              <strong className="font-semibold text-[#0F172A]">
                {Math.min(currentPage * itemsPerPage, filteredPlayers.length)}
              </strong>{" "}
              of{" "}
              <strong className="font-semibold text-[#0F172A]">{filteredPlayers.length}</strong>{" "}
              club players
            </span>
            <Pagination
              currentPage={currentPage}
              totalPages={totalPages}
              onPageChange={setCurrentPage}
            />
          </div>
        )}
      </div>

      {/* Row Action Floating Menu */}
      <FloatingMenu
        open={rowMenuAnchor != null}
        anchorEl={rowMenuAnchor?.el ?? null}
        onClose={() => setRowMenuAnchor(null)}
        placement="bottom-end"
        className="w-56 bg-white rounded-2xl shadow-xl border border-[#E1EFE5] p-1.5 z-50"
      >
        {rowMenuAnchor && (
          <>
            <button
              type="button"
              onClick={() => {
                const p = rowMenuAnchor.player;
                setRowMenuAnchor(null);
                setHcpModalPlayer(p);
                setHcpDraft(p.handicap != null ? String(p.handicap) : "0");
              }}
              className="w-full text-left px-3 py-2 rounded-lg text-xs font-medium text-[#0F172A] hover:bg-[#F4F7F5] flex items-center gap-2.5"
            >
              <SlidersHorizontal className="w-3.5 h-3.5 text-[#009A60]" />
              Update Handicap
            </button>
            <button
              type="button"
              onClick={() => {
                const p = rowMenuAnchor.player;
                setRowMenuAnchor(null);
                void handleToggleClubVerification(p);
              }}
              className="w-full text-left px-3 py-2 rounded-lg text-xs font-medium text-[#0F172A] hover:bg-[#F4F7F5] flex items-center gap-2.5"
            >
              <ShieldCheck className="w-3.5 h-3.5 text-[#009A60]" />
              {String(rowMenuAnchor.player.clubMembershipStatus || "").toUpperCase() === "VERIFIED"
                ? "Mark Unverified"
                : "Verify Club Member"}
            </button>
            <button
              type="button"
              onClick={() => {
                const p = rowMenuAnchor.player;
                setRowMenuAnchor(null);
                void handleToggleClassification(p);
              }}
              className="w-full text-left px-3 py-2 rounded-lg text-xs font-medium text-[#0F172A] hover:bg-[#F4F7F5] flex items-center gap-2.5"
            >
              <Award className="w-3.5 h-3.5 text-[#009A60]" />
              {isProPlayer(rowMenuAnchor.player) ? "Switch to Amateur" : "Promote to Pro"}
            </button>
            <div className="my-1 border-t border-[#E1EFE5]" />
            <button
              type="button"
              onClick={() => {
                const p = rowMenuAnchor.player;
                setRowMenuAnchor(null);
                setConfirmAction({
                  type: String(p.status).toUpperCase() === "SUSPENDED" ? "REACTIVATE" : "SUSPEND",
                  player: p,
                });
              }}
              className="w-full text-left px-3 py-2 rounded-lg text-xs font-medium text-[#0F172A] hover:bg-[#F4F7F5] flex items-center gap-2.5"
            >
              {String(rowMenuAnchor.player.status).toUpperCase() === "SUSPENDED" ? (
                <>
                  <CheckCircle2 className="w-3.5 h-3.5 text-[#009A60]" />
                  Reactivate Player
                </>
              ) : (
                <>
                  <Ban className="w-3.5 h-3.5 text-amber-600" />
                  Suspend Player
                </>
              )}
            </button>
            <button
              type="button"
              onClick={() => {
                const p = rowMenuAnchor.player;
                setRowMenuAnchor(null);
                setConfirmAction({ type: "REMOVE_CLUB", player: p });
              }}
              className="w-full text-left px-3 py-2 rounded-lg text-xs font-medium text-rose-600 hover:bg-rose-50 flex items-center gap-2.5"
            >
              <UserMinus className="w-3.5 h-3.5" />
              Remove from Club
            </button>
          </>
        )}
      </FloatingMenu>

      {/* Shared UX Pilot User Profile Modal */}
      <UserProfileModal
        isOpen={Boolean(viewPlayer)}
        onClose={() => setViewPlayer(null)}
        user={
          viewPlayer
            ? {
                ...viewPlayer,
                firstName: viewPlayer.firstName ?? null,
                lastName: viewPlayer.lastName ?? null,
                role: viewPlayer.role || "PLAYER",
              }
            : null
        }
        registrations={[]}
        loading={false}
        canEdit={false}
      />

      {/* Update Handicap Modal */}
      {hcpModalPlayer && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#0F172A]/50 backdrop-blur-sm p-4"
          onClick={() => setHcpModalPlayer(null)}
        >
          <div
            className="w-full max-w-[420px] rounded-3xl bg-white border border-[#E1EFE5] shadow-2xl overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-6 py-4 border-b border-[#E1EFE5] flex items-center justify-between">
              <div>
                <h3 className="text-[16px] font-semibold text-[#0F172A]">Update Club Handicap</h3>
                <p className="text-[12px] text-[#94A3B8]">{getFullName(hcpModalPlayer)}</p>
              </div>
              <button
                type="button"
                onClick={() => setHcpModalPlayer(null)}
                className="w-9 h-9 rounded-xl border border-[#E1EFE5] flex items-center justify-center text-[#64748B] hover:bg-[#F4F7F5]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-6 space-y-3">
              <label className="block text-[11px] font-medium uppercase tracking-[0.14em] text-[#64748B]">
                Handicap Index (-10 to 54)
              </label>
              <input
                type="number"
                step="0.1"
                min="-10"
                max="54"
                value={hcpDraft}
                onChange={(e) => setHcpDraft(e.target.value)}
                className="w-full h-11 px-4 rounded-xl border border-[#E1EFE5] text-[15px] text-[#0F172A] focus:outline-none focus:border-[#009A60] focus:ring-4 focus:ring-[#009A60]/10"
              />
            </div>
            <div className="px-6 py-4 border-t border-[#E1EFE5] bg-[#FAFCFB] grid grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => setHcpModalPlayer(null)}
                className="h-10 rounded-xl border border-[#E1EFE5] bg-white text-[13px] font-medium text-[#334155] hover:bg-[#F4F7F5]"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={savingAction}
                onClick={() => void handleSaveHandicap()}
                className="h-10 rounded-xl bg-[#009A60] hover:bg-[#008754] text-white text-[13px] font-medium disabled:opacity-60"
              >
                {savingAction ? "Saving..." : "Save Handicap"}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Confirmation Action Modal */}
      <ActionModal
        isOpen={Boolean(confirmAction)}
        onClose={() => setConfirmAction(null)}
        title={
          confirmAction?.type === "SUSPEND"
            ? "Suspend Club Player"
            : confirmAction?.type === "REACTIVATE"
              ? "Reactivate Club Player"
              : "Remove Player from Club"
        }
        subtitle="Club Players Directory"
        iconType={confirmAction?.type === "REACTIVATE" ? "success" : "danger"}
        headerIcon={
          confirmAction?.type === "REACTIVATE" ? (
            <CheckCircle2 className="w-5 h-5" />
          ) : (
            <Ban className="w-5 h-5" />
          )
        }
        heroIcon={
          confirmAction?.type === "REACTIVATE" ? (
            <CheckCircle2 className="w-6 h-6" />
          ) : (
            <Ban className="w-6 h-6" />
          )
        }
        heading={
          confirmAction?.type === "SUSPEND"
            ? `Suspend ${confirmAction ? getFullName(confirmAction.player) : "player"}?`
            : confirmAction?.type === "REACTIVATE"
              ? `Reactivate ${confirmAction ? getFullName(confirmAction.player) : "player"}?`
              : `Remove ${confirmAction ? getFullName(confirmAction.player) : "player"} from club?`
        }
        description={
          confirmAction?.type === "REMOVE_CLUB"
            ? "This player will be detached from your golf club roster. Their Openclub Golf account and tournament history remain intact."
            : confirmAction?.type === "SUSPEND"
              ? "The player will temporarily lose access to register for new club tournaments until reactivated."
              : "The player will immediately regain full active access to your club."
        }
        actionLabel={
          confirmAction?.type === "SUSPEND"
            ? "Suspend Player"
            : confirmAction?.type === "REACTIVATE"
              ? "Reactivate"
              : "Remove from Club"
        }
        actionVariant={confirmAction?.type === "REACTIVATE" ? "default" : "destructive"}
        isActionLoading={savingAction}
        onAction={handleConfirmAction}
      />
    </div>
  );
}
