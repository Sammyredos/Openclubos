"use client";

import { useState, useEffect, useCallback, useMemo } from "react";
import {
  Search,
  Eye,
  MoreHorizontal,
  Download,
  Award,
  SlidersHorizontal,
  Ban,
  CheckCircle2,
  UserMinus,
  X,
  Mail,
  Phone,
  Calendar,
  Flag,
  Users,
} from "lucide-react";
import { StatStrip, StatItem } from "@/components/ui/stat-strip";
import { ActionModal } from "@/components/ui/action-modal";
import { SmartImage } from "@/components/ui/smart-image";
import { formatHandicap, formatNumber } from "@/lib/utils";
import { exportToCsv } from "@/lib/export";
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
  clubMembershipStatus?: string | null;
  clubMemberNumber?: string | null;
  classification?: string | null;
  isPro?: boolean | null;
  isVerifiedPro?: boolean | null;
  profilePhoto?: string | null;
  createdAt?: string;
}

function getFullName(p: ClubPlayer) {
  return [p.firstName, p.lastName].filter(Boolean).join(" ").trim() || p.email;
}

function isProPlayer(p: ClubPlayer) {
  return (
    Boolean(p.isPro) ||
    Boolean(p.isVerifiedPro) ||
    String(p.classification || "").toUpperCase() === "PROFESSIONAL"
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
  const [categoryTab, setCategoryTab] = useState<"ALL" | "PRO" | "AMATEUR">("ALL");
  const [statusFilter, setStatusFilter] = useState<string>("ALL");
  const [openMenuId, setOpenMenuId] = useState<string | null>(null);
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

  useEffect(() => {
    const closeMenu = () => setOpenMenuId(null);
    if (openMenuId) {
      window.addEventListener("click", closeMenu);
      return () => window.removeEventListener("click", closeMenu);
    }
  }, [openMenuId]);

  const stats = useMemo(() => {
    const total = players.length;
    const pros = players.filter(isProPlayer).length;
    const amateurs = total - pros;
    const active = players.filter((p) => String(p.status).toUpperCase() === "ACTIVE").length;
    return { total, pros, amateurs, active };
  }, [players]);

  const filteredPlayers = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return players.filter((p) => {
      const pro = isProPlayer(p);
      if (categoryTab === "PRO" && !pro) return false;
      if (categoryTab === "AMATEUR" && pro) return false;
      if (statusFilter !== "ALL" && String(p.status).toUpperCase() !== statusFilter) {
        return false;
      }
      if (!q) return true;
      const name = getFullName(p).toLowerCase();
      return (
        name.includes(q) ||
        p.email.toLowerCase().includes(q) ||
        String(p.phone || "").toLowerCase().includes(q) ||
        String(p.handicap ?? "").includes(q)
      );
    });
  }, [players, categoryTab, statusFilter, searchQuery]);

  const patchMember = async (
    id: string,
    payload: Record<string, any>,
    successMsg: string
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
    const nextClass = currentlyPro ? "AMATEUR" : "PROFESSIONAL";
    await patchMember(
      player.id,
      { classification: nextClass, isPro: !currentlyPro },
      `${getFullName(player)} updated to ${currentlyPro ? "Amateur" : "Professional (Pro)"}.`
    );
  };

  const handleSaveHandicap = async () => {
    if (!hcpModalPlayer) return;
    const val = Number(hcpDraft);
    if (!Number.isFinite(val) || val < 0 || val > 54) {
      toast.error("Enter a valid WHS Handicap Index between 0.0 and 54.0.");
      return;
    }
    const ok = await patchMember(
      hcpModalPlayer.id,
      { handicap: Math.round(val * 10) / 10 },
      `Updated ${getFullName(hcpModalPlayer)}'s handicap to ${val.toFixed(1)}.`
    );
    if (ok) setHcpModalPlayer(null);
  };

  const handleConfirmAction = async () => {
    if (!confirmAction) return;
    const { type, player } = confirmAction;
    let ok = false;
    if (type === "SUSPEND") {
      ok = await patchMember(
        player.id,
        { status: "SUSPENDED" },
        `${getFullName(player)} has been suspended.`
      );
    } else if (type === "REACTIVATE") {
      ok = await patchMember(
        player.id,
        { status: "ACTIVE" },
        `${getFullName(player)} has been reactivated.`
      );
    } else if (type === "REMOVE_CLUB") {
      ok = await patchMember(
        player.id,
        { clubId: null },
        `${getFullName(player)} has been removed from your club roster.`
      );
    }
    if (ok) {
      setConfirmAction(null);
      if (viewPlayer?.id === player.id) setViewPlayer(null);
    }
  };

  const handleExportCsv = () => {
    if (filteredPlayers.length === 0) {
      toast.error("No players to export.");
      return;
    }
    exportToCsv(
      filteredPlayers.map((p) => ({
        name: getFullName(p),
        email: p.email,
        phone: p.phone || "",
        category: isProPlayer(p) ? "Pro" : "Amateur",
        handicap: formatHandicap(p.handicap, "0.0"),
        gender: p.gender || "",
        dob: p.dob || "",
        status: p.status,
      })),
      [
        { header: "Name", key: "name" },
        { header: "Email", key: "email" },
        { header: "Phone", key: "phone" },
        { header: "Category", key: "category" },
        { header: "Handicap", key: "handicap" },
        { header: "Gender", key: "gender" },
        { header: "DOB", key: "dob" },
        { header: "Status", key: "status" },
      ],
      `club-players-${categoryTab.toLowerCase()}`
    );
    toast.success(`Exported ${filteredPlayers.length} club players to CSV.`);
  };

  return (
    <div className="space-y-8 w-full max-w-full pb-12 font-sans">
      {/* 1. Tournament-Consistent KPI Stat Strip */}
      <StatStrip>
        <StatItem
          label="Total Club Players"
          value={loading ? "—" : formatNumber(stats.total)}
          caption="Registered under your golf club"
        />
        <StatItem
          label="Professionals (Pro)"
          value={loading ? "—" : formatNumber(stats.pros)}
          caption="Classified Pro golfers"
        />
        <StatItem
          label="Amateurs"
          value={loading ? "—" : formatNumber(stats.amateurs)}
          caption="Classified Amateur members"
        />
        <StatItem
          label="Active Members"
          value={loading ? "—" : formatNumber(stats.active)}
          caption="Eligible for club tournaments"
        />
      </StatStrip>

      {/* 2. Tournament-Style Table Card */}
      <div className="bg-white rounded-3xl border border-[#E1EFE5] shadow-xs overflow-hidden">
        {/* Toolbar */}
        <div className="px-6 py-5 border-b border-[#E1EFE5] flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div>
            <h2 className="text-[16px] font-semibold text-[#0F172A]">
              Club Players Directory
            </h2>
            <p className="text-[14px] text-[#64748B] font-normal mt-0.5">
              View player profiles, filter by Pro or Amateur, and manage club handicaps &amp; membership.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            {/* Search Box (15px unified) */}
            <div className="relative">
              <Search className="w-4 h-4 text-[#94A3B8] absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search club players..."
                className="h-10 pl-10 pr-4 rounded-xl bg-[#F4F7F5] border border-[#E1EFE5] text-[15px] text-[#0F172A] placeholder:text-[#94A3B8] focus:outline-none focus:border-[#009A60] w-60"
              />
            </div>

            {/* Category Segmented Control: All | Pro | Amateur */}
            <div className="inline-flex p-1 bg-[#F4F7F5] rounded-xl border border-[#E1EFE5]">
              {(
                [
                  { id: "ALL", label: `All (${stats.total})` },
                  { id: "PRO", label: `Pro (${stats.pros})` },
                  { id: "AMATEUR", label: `Amateur (${stats.amateurs})` },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setCategoryTab(tab.id)}
                  className={`px-3.5 py-1.5 rounded-lg text-[13px] font-medium transition-colors cursor-pointer ${
                    categoryTab === tab.id
                      ? "bg-white text-[#009A60] font-semibold shadow-xs"
                      : "text-[#64748B] hover:text-[#0F172A]"
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            {/* Status Select */}
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="h-10 px-3.5 rounded-xl bg-[#F4F7F5] border border-[#E1EFE5] text-[14px] text-[#475569] focus:outline-none focus:border-[#009A60] cursor-pointer"
            >
              <option value="ALL">All Statuses</option>
              <option value="ACTIVE">Active</option>
              <option value="PENDING">Pending</option>
              <option value="SUSPENDED">Suspended</option>
            </select>

            {/* Export CSV */}
            <button
              type="button"
              onClick={handleExportCsv}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-xl border border-[#E1EFE5] bg-white hover:bg-[#E8F5ED] text-[#009A60] text-[14px] font-medium transition-colors cursor-pointer"
            >
              <Download className="w-4 h-4" />
              Export CSV
            </button>
          </div>
        </div>

        {/* Table */}
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-[#FAFCFB] border-b border-[#E1EFE5]">
                <th className="px-6 py-4 text-[12px] font-medium uppercase tracking-[0.14em] text-[#94A3B8]">
                  Player
                </th>
                <th className="px-6 py-4 text-[12px] font-medium uppercase tracking-[0.14em] text-[#94A3B8]">
                  Category
                </th>
                <th className="px-6 py-4 text-[12px] font-medium uppercase tracking-[0.14em] text-[#94A3B8]">
                  Handicap
                </th>
                <th className="px-6 py-4 text-[12px] font-medium uppercase tracking-[0.14em] text-[#94A3B8]">
                  Contact
                </th>
                <th className="px-6 py-4 text-[12px] font-medium uppercase tracking-[0.14em] text-[#94A3B8]">
                  Status
                </th>
                <th className="px-6 py-4 text-[12px] font-medium uppercase tracking-[0.14em] text-[#94A3B8] text-right">
                  Actions
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E1EFE5]/60">
              {loading ? (
                Array.from({ length: 6 }).map((_, idx) => (
                  <tr key={idx} className="animate-pulse">
                    <td className="px-6 py-4"><div className="h-5 w-44 bg-slate-100 rounded" /></td>
                    <td className="px-6 py-4"><div className="h-6 w-20 bg-slate-100 rounded-full" /></td>
                    <td className="px-6 py-4"><div className="h-5 w-12 bg-slate-100 rounded" /></td>
                    <td className="px-6 py-4"><div className="h-4 w-32 bg-slate-100 rounded" /></td>
                    <td className="px-6 py-4"><div className="h-6 w-20 bg-slate-100 rounded-full" /></td>
                    <td className="px-6 py-4 text-right"><div className="h-8 w-28 bg-slate-100 rounded-xl ml-auto" /></td>
                  </tr>
                ))
              ) : filteredPlayers.length > 0 ? (
                filteredPlayers.map((player) => {
                  const fullName = getFullName(player);
                  const pro = isProPlayer(player);
                  const st = String(player.status || "ACTIVE").toUpperCase();
                  return (
                    <tr key={player.id} className="hover:bg-[#F8FBF9] transition-colors">
                      <td className="px-6 py-4">
                        <div className="flex items-center gap-3.5">
                          <div className="w-10 h-10 rounded-xl bg-[#E8F5ED] text-[#009A60] flex items-center justify-center font-semibold text-[13px] overflow-hidden shrink-0">
                            {player.profilePhoto ? (
                              <SmartImage
                                src={player.profilePhoto}
                                alt={fullName}
                                className="w-full h-full object-cover"
                              />
                            ) : (
                              getInitials(fullName)
                            )}
                          </div>
                          <div className="min-w-0">
                            <div className="text-[16px] font-medium text-[#0F172A] truncate">
                              {fullName}
                            </div>
                            <div className="text-[12px] text-[#94A3B8] truncate">
                              {player.email}
                            </div>
                          </div>
                        </div>
                      </td>

                      <td className="px-6 py-4 whitespace-nowrap">
                        <span
                          className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[12px] font-semibold uppercase ${
                            pro
                              ? "bg-[#0F172A] text-white"
                              : "bg-[#E8F5ED] text-[#009A60]"
                          }`}
                        >
                          {pro ? "PRO" : "AMATEUR"}
                        </span>
                      </td>

                      <td className="px-6 py-4 whitespace-nowrap">
                        <span className="text-[15px] font-semibold text-[#0F172A] tabular-nums">
                          {formatHandicap(player.handicap, "0.0")}
                        </span>
                        <span className="text-[12px] text-[#94A3B8] ml-1">HCP</span>
                      </td>

                      <td className="px-6 py-4 whitespace-nowrap">
                        <div className="text-[14px] text-[#475569]">
                          {player.phone || "—"}
                        </div>
                        <div className="text-[12px] text-[#94A3B8]">
                          {player.gender ? (player.gender === "FEMALE" ? "Female" : "Male") : "—"}
                        </div>
                      </td>

                      <td className="px-6 py-4 whitespace-nowrap">
                        <div className="flex flex-col items-start gap-1">
                          <span
                            className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[12px] font-semibold uppercase ${
                              st === "ACTIVE"
                                ? "bg-[#E8F5ED] text-[#009A60]"
                                : st === "SUSPENDED"
                                  ? "bg-rose-50 text-rose-600"
                                  : "bg-amber-50 text-amber-700"
                            }`}
                          >
                            <span
                              className={`w-1.5 h-1.5 rounded-full ${
                                st === "ACTIVE"
                                  ? "bg-[#009A60]"
                                  : st === "SUSPENDED"
                                    ? "bg-rose-500"
                                    : "bg-amber-500"
                              }`}
                            />
                            {st}
                          </span>
                          <span
                            className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10.5px] font-semibold ${
                              player.clubMembershipStatus === "VERIFIED"
                                ? "bg-[#E8F5ED] text-[#009A60]"
                                : "bg-slate-100 text-[#64748B]"
                            }`}
                          >
                            {player.clubMembershipStatus === "VERIFIED" ? "Club Verified" : "Unverified Member"}
                          </span>
                        </div>
                      </td>

                      <td className="px-6 py-4 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-2 relative">
                          {/* Primary View Button */}
                          <button
                            type="button"
                            onClick={() => setViewPlayer(player)}
                            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#009A60] hover:bg-[#008754] text-white text-[13px] font-medium transition-colors cursor-pointer"
                          >
                            <Eye className="w-3.5 h-3.5" />
                            View
                          </button>

                          {/* More Button (...) */}
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              setOpenMenuId(openMenuId === player.id ? null : player.id);
                            }}
                            className="w-9 h-9 rounded-xl border border-[#E1EFE5] bg-white hover:bg-[#F8FBF9] text-[#475569] flex items-center justify-center cursor-pointer"
                            aria-label="More club actions"
                          >
                            <MoreHorizontal className="w-4 h-4" />
                          </button>

                          {openMenuId === player.id && (
                            <div
                              onClick={(e) => e.stopPropagation()}
                              className="absolute right-0 top-11 z-40 w-56 rounded-2xl bg-white border border-[#E1EFE5] shadow-2xl p-1.5 text-left"
                            >
                              <button
                                type="button"
                                onClick={async () => {
                                  setOpenMenuId(null);
                                  const nextStatus =
                                    player.clubMembershipStatus === "VERIFIED" ? "UNVERIFIED" : "VERIFIED";
                                  try {
                                    await verifyMemberClubMembership(player.id, { status: nextStatus });
                                    setPlayers((prev) =>
                                      prev.map((row) =>
                                        row.id === player.id
                                          ? { ...row, clubMembershipStatus: nextStatus }
                                          : row,
                                      ),
                                    );
                                    toast.success(
                                      nextStatus === "VERIFIED"
                                        ? "Player verified as a Club Member"
                                        : "Club verification removed",
                                    );
                                  } catch (err: any) {
                                    toast.error(err?.message || "Failed to update verification");
                                  }
                                }}
                                className="w-full px-3 py-2 rounded-lg text-[13px] font-medium text-[#0F172A] hover:bg-slate-50 flex items-center gap-2.5 cursor-pointer"
                              >
                                <CheckCircle2 className="w-4 h-4 text-[#009A60]" />
                                {player.clubMembershipStatus === "VERIFIED"
                                  ? "Remove Club Verification"
                                  : "Verify Club Member"}
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  setOpenMenuId(null);
                                  setViewPlayer(player);
                                }}
                                className="w-full px-3 py-2 rounded-lg text-[13px] font-medium text-[#0F172A] hover:bg-slate-50 flex items-center gap-2.5 cursor-pointer"
                              >
                                <Eye className="w-4 h-4 text-[#009A60]" />
                                View Player Details
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  setOpenMenuId(null);
                                  setHcpModalPlayer(player);
                                  setHcpDraft(formatHandicap(player.handicap, "0.0"));
                                }}
                                className="w-full px-3 py-2 rounded-lg text-[13px] font-medium text-[#0F172A] hover:bg-slate-50 flex items-center gap-2.5 cursor-pointer"
                              >
                                <SlidersHorizontal className="w-4 h-4 text-[#009A60]" />
                                Update Club Handicap
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  setOpenMenuId(null);
                                  void handleToggleClassification(player);
                                }}
                                className="w-full px-3 py-2 rounded-lg text-[13px] font-medium text-[#0F172A] hover:bg-slate-50 flex items-center gap-2.5 cursor-pointer"
                              >
                                <Award className="w-4 h-4 text-[#009A60]" />
                                {pro ? "Switch to Amateur" : "Promote to Pro"}
                              </button>
                              <div className="my-1 border-t border-[#E1EFE5]" />
                              {st === "SUSPENDED" ? (
                                <button
                                  type="button"
                                  onClick={() => {
                                    setOpenMenuId(null);
                                    setConfirmAction({ type: "REACTIVATE", player });
                                  }}
                                  className="w-full px-3 py-2 rounded-lg text-[13px] font-medium text-[#009A60] hover:bg-[#E8F5ED] flex items-center gap-2.5 cursor-pointer"
                                >
                                  <CheckCircle2 className="w-4 h-4" />
                                  Reactivate Member
                                </button>
                              ) : (
                                <button
                                  type="button"
                                  onClick={() => {
                                    setOpenMenuId(null);
                                    setConfirmAction({ type: "SUSPEND", player });
                                  }}
                                  className="w-full px-3 py-2 rounded-lg text-[13px] font-medium text-amber-700 hover:bg-amber-50 flex items-center gap-2.5 cursor-pointer"
                                >
                                  <Ban className="w-4 h-4" />
                                  Suspend Member
                                </button>
                              )}
                              <button
                                type="button"
                                onClick={() => {
                                  setOpenMenuId(null);
                                  setConfirmAction({ type: "REMOVE_CLUB", player });
                                }}
                                className="w-full px-3 py-2 rounded-lg text-[13px] font-medium text-rose-600 hover:bg-rose-50 flex items-center gap-2.5 cursor-pointer"
                              >
                                <UserMinus className="w-4 h-4" />
                                Remove from Club
                              </button>
                            </div>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })
              ) : (
                <tr>
                  <td colSpan={6} className="px-6 py-12 text-center">
                    <div className="w-12 h-12 rounded-2xl bg-[#E8F5ED] text-[#009A60] flex items-center justify-center mx-auto mb-3">
                      <Users className="w-6 h-6" />
                    </div>
                    <p className="text-[16px] font-semibold text-[#0F172A]">
                      No Club Players Found
                    </p>
                    <p className="text-[14px] text-[#64748B] mt-1">
                      Players who register with your Golf Club as their Home Club will automatically appear here.
                    </p>
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        {/* Footer */}
        <div className="px-6 py-4 bg-[#FAFCFB] border-t border-[#E1EFE5]/70 flex items-center justify-between text-[12px] text-[#94A3B8]">
          <span>
            Showing {filteredPlayers.length} of {players.length} registered club players
          </span>
          <span>Scoped to your Golf Club</span>
        </div>
      </div>

      {/* View Player Profile Modal */}
      {viewPlayer && (
        <div
          className="fixed inset-0 z-50 bg-[#0F172A]/50 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setViewPlayer(null)}
        >
          <div
            className="w-full max-w-lg rounded-3xl bg-white border border-[#E1EFE5] shadow-2xl overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-6 py-4 border-b border-[#E1EFE5] flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-[#E8F5ED] text-[#009A60] flex items-center justify-center font-semibold overflow-hidden">
                  {viewPlayer.profilePhoto ? (
                    <SmartImage
                      src={viewPlayer.profilePhoto}
                      alt={getFullName(viewPlayer)}
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    getInitials(getFullName(viewPlayer))
                  )}
                </div>
                <div>
                  <h3 className="text-[18px] font-semibold text-[#0F172A]">
                    {getFullName(viewPlayer)}
                  </h3>
                  <p className="text-[12px] text-[#94A3B8]">
                    {isProPlayer(viewPlayer) ? "Professional (Pro)" : "Amateur Member"} · WHS HCP{" "}
                    {formatHandicap(viewPlayer.handicap, "0.0")}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setViewPlayer(null)}
                className="w-9 h-9 rounded-xl border border-[#E1EFE5] flex items-center justify-center text-[#64748B] hover:bg-slate-50 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-6 space-y-4">
              <div className="grid grid-cols-2 gap-3">
                <div className="rounded-2xl border border-[#E1EFE5] bg-[#FAFCFB] p-3.5">
                  <span className="text-[11px] font-medium uppercase tracking-[0.14em] text-[#94A3B8] flex items-center gap-1.5">
                    <Flag className="w-3.5 h-3.5 text-[#009A60]" />
                    Handicap Index
                  </span>
                  <p className="text-[20px] font-semibold text-[#009A60] mt-1">
                    {formatHandicap(viewPlayer.handicap, "0.0")}
                  </p>
                </div>
                <div className="rounded-2xl border border-[#E1EFE5] bg-[#FAFCFB] p-3.5">
                  <span className="text-[11px] font-medium uppercase tracking-[0.14em] text-[#94A3B8] flex items-center gap-1.5">
                    <Award className="w-3.5 h-3.5 text-[#009A60]" />
                    Classification
                  </span>
                  <p className="text-[16px] font-semibold text-[#0F172A] mt-1.5">
                    {isProPlayer(viewPlayer) ? "Professional" : "Amateur"}
                  </p>
                </div>
              </div>

              <div className="rounded-2xl border border-[#E1EFE5] divide-y divide-[#E1EFE5]/70">
                <div className="px-4 py-3 flex items-center justify-between text-[14px]">
                  <span className="text-[#64748B] flex items-center gap-2">
                    <Mail className="w-4 h-4 text-[#94A3B8]" /> Email
                  </span>
                  <span className="font-medium text-[#0F172A]">{viewPlayer.email}</span>
                </div>
                <div className="px-4 py-3 flex items-center justify-between text-[14px]">
                  <span className="text-[#64748B] flex items-center gap-2">
                    <Phone className="w-4 h-4 text-[#94A3B8]" /> Phone
                  </span>
                  <span className="font-medium text-[#0F172A]">{viewPlayer.phone || "Not provided"}</span>
                </div>
                <div className="px-4 py-3 flex items-center justify-between text-[14px]">
                  <span className="text-[#64748B] flex items-center gap-2">
                    <Calendar className="w-4 h-4 text-[#94A3B8]" /> Date of Birth
                  </span>
                  <span className="font-medium text-[#0F172A]">{viewPlayer.dob || "Not set"}</span>
                </div>
              </div>
            </div>

            <div className="px-6 py-4 border-t border-[#E1EFE5] bg-[#FAFCFB] flex items-center justify-end gap-3">
              <button
                type="button"
                onClick={() => {
                  const target = viewPlayer;
                  setViewPlayer(null);
                  setHcpModalPlayer(target);
                  setHcpDraft(formatHandicap(target.handicap, "0.0"));
                }}
                className="px-4 py-2 rounded-xl border border-[#E1EFE5] bg-white hover:bg-[#E8F5ED] text-[#009A60] text-[14px] font-medium cursor-pointer"
              >
                Update Handicap
              </button>
              <button
                type="button"
                onClick={() => setViewPlayer(null)}
                className="px-5 py-2 rounded-xl bg-[#009A60] hover:bg-[#008754] text-white text-[14px] font-medium cursor-pointer"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Update Club Handicap Modal */}
      {hcpModalPlayer && (
        <div
          className="fixed inset-0 z-50 bg-[#0F172A]/50 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setHcpModalPlayer(null)}
        >
          <div
            className="w-full max-w-md rounded-3xl bg-white border border-[#E1EFE5] shadow-2xl overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-6 py-4 border-b border-[#E1EFE5] flex items-center justify-between">
              <h3 className="text-[18px] font-semibold text-[#0F172A]">
                Update Club Handicap
              </h3>
              <button
                type="button"
                onClick={() => setHcpModalPlayer(null)}
                className="w-9 h-9 rounded-xl border border-[#E1EFE5] flex items-center justify-center text-[#64748B]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-6 space-y-4">
              <p className="text-[14px] text-[#64748B]">
                Adjust the official WHS Handicap Index for{" "}
                <span className="font-semibold text-[#0F172A]">{getFullName(hcpModalPlayer)}</span>.
              </p>
              <div>
                <label className="text-[11px] font-medium uppercase tracking-[0.14em] text-[#94A3B8] block mb-2">
                  New Handicap Index (0.0 – 54.0)
                </label>
                <input
                  type="number"
                  step="0.1"
                  min="0"
                  max="54"
                  value={hcpDraft}
                  onChange={(e) => setHcpDraft(e.target.value)}
                  className="w-full h-11 rounded-xl border border-[#E1EFE5] px-4 text-[15px] text-[#0F172A] focus:outline-none focus:border-[#009A60]"
                />
              </div>
            </div>
            <div className="px-6 py-4 border-t border-[#E1EFE5] bg-[#FAFCFB] grid grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => setHcpModalPlayer(null)}
                className="h-11 rounded-xl border border-[#E1EFE5] bg-white text-[14px] font-medium text-[#334155] cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={savingAction}
                onClick={handleSaveHandicap}
                className="h-11 rounded-xl bg-[#009A60] hover:bg-[#008754] text-white text-[14px] font-medium cursor-pointer disabled:opacity-60"
              >
                {savingAction ? "Saving..." : "Save Handicap"}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Confirmation ActionModal for Suspend / Reactivate / Remove */}
      {confirmAction && (
        <ActionModal
          isOpen={Boolean(confirmAction)}
          onClose={() => setConfirmAction(null)}
          title={
            confirmAction.type === "SUSPEND"
              ? "Suspend Club Member"
              : confirmAction.type === "REACTIVATE"
                ? "Reactivate Club Member"
                : "Remove from Golf Club"
          }
          subtitle={`Club Players · ${getFullName(confirmAction.player)}`}
          iconType={confirmAction.type === "REACTIVATE" ? "success" : "danger"}
          heading={
            confirmAction.type === "SUSPEND"
              ? `Suspend ${getFullName(confirmAction.player)}?`
              : confirmAction.type === "REACTIVATE"
                ? `Reactivate ${getFullName(confirmAction.player)}?`
                : `Remove ${getFullName(confirmAction.player)} from your club?`
          }
          description={
            confirmAction.type === "SUSPEND"
              ? "They will not be able to register for upcoming tournaments until reactivated."
              : confirmAction.type === "REACTIVATE"
                ? "This member will regain full access to your club events and scoring."
                : "This player will be detached from your club roster. Their historical scores will remain intact."
          }
          actionLabel={
            confirmAction.type === "SUSPEND"
              ? "Suspend Member"
              : confirmAction.type === "REACTIVATE"
                ? "Reactivate"
                : "Remove from Club"
          }
          actionVariant={confirmAction.type === "REACTIVATE" ? "default" : "destructive"}
          onAction={handleConfirmAction}
          isActionLoading={savingAction}
        />
      )}
    </div>
  );
}
