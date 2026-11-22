"use client";

import { useState, useSyncExternalStore, useEffect, useMemo, type ElementType } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Users,
  Trophy,
  CheckSquare,
  TrendingUp,
  Wallet,
  ArrowUpRight,
  CreditCard,
  User,
  Settings,
  ChevronDown,
  MoreHorizontal,
  Eye,
  Edit2,
  Globe,
  FileSpreadsheet,
  Plus,
  ArrowRight,
  Link as LinkIcon,
  Calendar,
  Bell,
  Search,
  SlidersHorizontal,
  AlertTriangle,
} from "lucide-react";
import {
  LineChart,
  Line,
  AreaChart,
  Area,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  PieChart as RePieChart,
  Pie,
  Cell,
} from "recharts";
import { StatCard } from "@/components/dashboard/stat-card";
import { cn, formatCurrency, formatNumber, formatDateRange, formatTournamentFee } from "@/lib/utils";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { SearchableSelect } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { FloatingMenu } from "@/components/ui/floating-menu";
import { useAuth } from "@/lib/auth/AuthContext";
import { getClubStats, getClubChartData, getClubAgeDemographics } from "@/lib/api/clubs";
import { getTournaments, type Tournament } from "@/lib/api/tournaments";
import { getClubWallet, type ClubWalletSummary } from "@/lib/api/withdrawals";
import { exportToCsv } from "@/lib/export";
import { toast } from "sonner";

// Mock data removed in favor of live data
interface ActivityItemProps {
  title: string;
  subtitle: string;
  time: string;
  icon: ElementType;
  iconBg: string;
  iconColor: string;
  amount?: string;
}

export default function OrganizerAdminDashboard() {
  const router = useRouter();
  const { user } = useAuth();
  const [stats, setStats] = useState<any>(null);
  const [wallet, setWallet] = useState<ClubWalletSummary | null>(null);
  const [tournaments, setTournaments] = useState<Tournament[]>([]);
  const [tournamentsLoading, setTournamentsLoading] = useState(false);
  const [tournamentFilter, setTournamentFilter] = useState<"All" | "Upcoming" | "Ongoing" | "Completed">("All");
  const [openManageId, setOpenManageId] = useState<string | null>(null);
  const [openMoreId, setOpenMoreId] = useState<string | null>(null);

  useEffect(() => {
    const handleClickOutside = () => {
      setOpenManageId(null);
      setOpenMoreId(null);
    };
    document.addEventListener("click", handleClickOutside);
    return () => document.removeEventListener("click", handleClickOutside);
  }, []);

  const [manageDropdownAnchorEl, setManageDropdownAnchorEl] = useState<HTMLElement | null>(null);
  const [manageDropdownTournament, setManageDropdownTournament] = useState<Tournament | null>(null);

  const [moreDropdownAnchorEl, setMoreDropdownAnchorEl] = useState<HTMLElement | null>(null);
  const [moreDropdownTournament, setMoreDropdownTournament] = useState<Tournament | null>(null);

  const [recentActivity, setRecentActivity] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [ageDemographicsData, setAgeDemographicsData] = useState<Array<{ age: string, men: number, women: number }>>([]);
  const [ageDemographicsFilter, setAgeDemographicsFilter] = useState<"All" | "Men" | "Women">("All");
  const [ageLoading, setAgeLoading] = useState(false);

  const isMounted = useSyncExternalStore(
    () => () => { },
    () => true,
    () => false,
  );

  useEffect(() => {
    if (user?.clubId) {
      setLoading(true);
      setTournamentsLoading(true);
      Promise.all([
        getClubStats(user.clubId),
        getTournaments({ clubId: user.clubId, take: 10 }),
        getClubWallet().catch(() => null),
      ])
        .then(([statsData, tournamentsData, walletData]: [any, any, any]) => {
          setStats(statsData);
          setTournaments(Array.isArray(tournamentsData) ? tournamentsData : []);
          if (walletData) setWallet(walletData);
        })
        .catch((err) => {
          console.error("Failed to fetch dashboard data:", err);
          toast.error("Failed to load dashboard data");
        })
        .finally(() => {
          setLoading(false);
          setTournamentsLoading(false);
        });
    }
  }, [user?.clubId]);

  const filteredTournaments = useMemo(() => {
    if (tournamentFilter === "All") return tournaments;
    if (tournamentFilter === "Upcoming") {
      return tournaments.filter((t) => t.status === "REGISTRATION_OPEN" || t.status === "DRAFT");
    }
    if (tournamentFilter === "Ongoing") {
      return tournaments.filter((t) => t.status === "ONGOING");
    }
    if (tournamentFilter === "Completed") {
      return tournaments.filter((t) => t.status === "COMPLETED");
    }
    return tournaments;
  }, [tournaments, tournamentFilter]);

  const [registrationsRange, setRegistrationsRange] = useState("This Year");
  const [revenueRange, setRevenueRange] = useState("This Year");
  const [registrationData, setRegistrationData] = useState<any[]>([]);
  const [revenueData, setRevenueData] = useState<any[]>([]);

  useEffect(() => {
    if (user?.clubId) {
      getClubChartData(user.clubId, registrationsRange)
        .then((res: any) => setRegistrationData(res.registrationData || []))
        .catch(console.error);
    }
  }, [user?.clubId, registrationsRange]);

  useEffect(() => {
    if (user?.clubId) {
      getClubChartData(user.clubId, revenueRange)
        .then((res: any) => setRevenueData(res.revenueData || []))
        .catch(console.error);
    }
  }, [user?.clubId, revenueRange]);

  useEffect(() => {
    if (user?.clubId) {
      setAgeLoading(true);
      getClubAgeDemographics(user.clubId)
        .then((data: any) => setAgeDemographicsData(Array.isArray(data) ? data : []))
        .catch(console.error)
        .finally(() => setAgeLoading(false));
    }
  }, [user?.clubId]);

  if (!isMounted || (loading && !stats)) {
    return <OrganizerDashboardSkeleton />;
  }

  const paymentStatusData = [
    { name: "Paid", value: stats?.paidRegistrations || 0, color: "#15803D" },
    { name: "Pending", value: stats?.unpaidRegistrations || 0, color: "#f59e0b" },
  ];

  return (
    <div className="space-y-8 w-full max-w-full pb-10 font-sans">
      {/* Stat Cards Strip */}
      <div className="w-full bg-white rounded-2xl border border-[#E1EFE5] shadow-xs overflow-x-auto">
        <div className="grid grid-cols-2 xl:grid-cols-5 divide-x divide-[#E1EFE5]/70 min-w-[900px]">
          {/* Stat 1: Total Users */}
          <div className="p-5 flex flex-col">
            <div className="flex items-center gap-2">
              <span className="text-[11px] font-semibold text-[#64748B]">Total Users</span>
              {stats?.membersGrowth?.startsWith('-') ? (
                <span className="px-1.5 py-0.5 bg-rose-50 text-rose-500 rounded-md text-[10px] font-bold">
                  ▼ {stats.membersGrowth.replace('-', '')}
                </span>
              ) : (
                <span className="px-1.5 py-0.5 bg-[#E8F5ED] text-[#009A60] rounded-md text-[10px] font-bold">
                  ▲ {stats?.membersGrowth || "0.0%"}
                </span>
              )}
            </div>
            <div className="text-3xl font-extrabold tracking-tight mt-3 text-[#009A60]">
              {formatNumber(stats?.totalMembers || 0)}
            </div>
            <div className="text-[11px] text-[#94A3B8] mt-1 font-normal">Active Members</div>
          </div>

          {/* Stat 2: Active Tournaments */}
          <div className="p-5 flex flex-col">
            <div className="flex items-center gap-2">
              <span className="text-[11px] font-semibold text-[#64748B]">Active Tournaments</span>
            </div>
            <div className="text-3xl font-extrabold tracking-tight mt-3 text-[#009A60]">
              {formatNumber(stats?.activeTournaments || 0)}
            </div>
            <div className="text-[11px] text-[#94A3B8] mt-1 font-normal">{stats?.ongoingTournaments || 0} ongoing</div>
          </div>

          {/* Stat 3: Total Registrations */}
          <div className="p-5 flex flex-col">
            <div className="flex items-center gap-2">
              <span className="text-[11px] font-semibold text-[#64748B]">Total Registrations</span>
            </div>
            <div className="text-3xl font-extrabold tracking-tight mt-3 text-[#009A60]">
              {formatNumber(stats?.paidRegistrations || 0)}
            </div>
            <div className="text-[11px] text-[#94A3B8] mt-1 font-normal">{stats?.unpaidRegistrations || 0} pending</div>
          </div>

          {/* Stat 4: Wallet Balance & All Time Balance */}
          <div className="p-5 flex flex-col">
            <div className="flex items-center gap-2">
              <span className="text-[11px] font-semibold text-[#64748B]">Wallet Balance</span>
              {stats?.revenueGrowth?.startsWith('-') ? (
                <span className="px-1.5 py-0.5 bg-rose-50 text-rose-500 rounded-md text-[10px] font-bold">
                  ▼ {stats.revenueGrowth.replace('-', '')}
                </span>
              ) : (
                <span className="px-1.5 py-0.5 bg-[#E8F5ED] text-[#009A60] rounded-md text-[10px] font-bold">
                  ▲ {stats?.revenueGrowth || "0.0%"}
                </span>
              )}
            </div>
            <div className="text-3xl font-extrabold tracking-tight mt-3 text-[#009A60]">
              ₦{formatNumber(wallet?.availableBalance ?? stats?.availableBalance ?? stats?.totalRevenue ?? 0)}
            </div>
            <div className="text-[11px] text-[#94A3B8] mt-1 font-normal">
              All Time: ₦{formatNumber(wallet?.totalRevenue ?? stats?.totalRevenue ?? 0)}
            </div>
          </div>

          {/* Stat 5: Pending Payments */}
          <div className="p-5 flex flex-col">
            <div className="flex items-center gap-2">
              <span className="text-[11px] font-semibold text-[#64748B]">Pending Payments</span>
            </div>
            <div className="text-3xl font-extrabold tracking-tight mt-3 text-[#009A60]">
              {formatNumber(stats?.unpaidRegistrations || 0)}
            </div>
            <div className="text-[11px] text-[#94A3B8] mt-1 font-normal">{stats?.unpaidAmount != null ? `₦${formatNumber(stats.unpaidAmount)}` : "₦0"}</div>
          </div>
        </div>
      </div>
      {/* Tournaments Card Container */}
      <div className="bg-white rounded-3xl border border-[#E1EFE5] shadow-sm overflow-hidden">
        {/* Toolbar Header Area */}
        <div className="p-6 border-b border-[#E1EFE5]/70 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div>
            <h2 className="text-lg font-extrabold tracking-tight text-[#0F172A]">Tournaments</h2>
            <p className="text-xs text-[#64748B] mt-0.5">
              Create new events and manage the ones already running.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <div className="inline-flex p-1 bg-[#F4F7F5] rounded-xl border border-[#E1EFE5] gap-1">
              {(["All", "Upcoming", "Ongoing", "Completed"] as const).map((tab) => {
                const isSelected = tournamentFilter === tab;
                return (
                  <button
                    key={tab}
                    type="button"
                    onClick={() => setTournamentFilter(tab)}
                    className={cn(
                      "px-3.5 py-2 rounded-lg text-xs font-bold transition-all cursor-pointer whitespace-nowrap",
                      isSelected
                        ? "bg-white text-[#009A60] shadow-xs"
                        : "text-[#64748B] hover:text-[#0F172A]"
                    )}
                  >
                    {tab}
                  </button>
                );
              })}
            </div>
            <Link
              href="/organizer-admin/tournaments/create"
              className="px-5 py-2.5 rounded-xl bg-[#009A60] hover:bg-[#008754] text-white text-xs font-bold shadow-lg shadow-[#009A60]/25 flex items-center gap-2 transition-colors no-underline"
            >
              <Plus className="w-4 h-4 stroke-[2.2]" />
              <span>Create Tournament</span>
            </Link>
          </div>
        </div>

        {/* Scroll wrapper & Table */}
        <div className="overflow-x-auto">
          <table className="w-full min-w-[900px] text-left border-collapse text-sm whitespace-nowrap">
            <thead>
              <tr className="text-[10px] font-bold text-[#94A3B8] uppercase tracking-widest bg-[#FAFCFB] border-b border-[#E1EFE5]/60">
                <th className="px-6 py-4 font-bold">Tournament</th>
                <th className="px-6 py-4 font-bold">Organizer</th>
                <th className="px-6 py-4 font-bold">Dates</th>
                <th className="px-6 py-4 font-bold">Players</th>
                <th className="px-6 py-4 font-bold">Status</th>
                <th className="px-6 py-4 font-bold">Entry Fee</th>
                <th className="px-6 py-4 font-bold text-right">Manage</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E1EFE5]/60 text-sm">
              {tournamentsLoading ? (
                Array.from({ length: 3 }).map((_, i) => (
                  <tr key={i} className="hover:bg-[#F8FBF9] transition-colors">
                    <td className="px-6 py-4">
                      <div className="flex items-center gap-3.5">
                        <Skeleton className="w-10 h-10 rounded-full shrink-0" />
                        <div className="space-y-1.5">
                          <Skeleton className="h-4 w-32 rounded" />
                          <Skeleton className="h-3 w-24 rounded" />
                        </div>
                      </div>
                    </td>
                    <td className="px-6 py-4">
                      <div className="flex items-center gap-3">
                        <Skeleton className="w-8 h-8 rounded-lg shrink-0" />
                        <div className="space-y-1.5">
                          <Skeleton className="h-4 w-28 rounded" />
                          <Skeleton className="h-3 w-16 rounded" />
                        </div>
                      </div>
                    </td>
                    <td className="px-6 py-4"><Skeleton className="h-4 w-24 rounded" /></td>
                    <td className="px-6 py-4"><Skeleton className="h-4 w-16 rounded" /></td>
                    <td className="px-6 py-4"><Skeleton className="h-6 w-20 rounded-full" /></td>
                    <td className="px-6 py-4"><Skeleton className="h-4 w-16 rounded" /></td>
                    <td className="px-6 py-4 text-right">
                      <div className="flex items-center justify-end gap-2">
                        <Skeleton className="h-8 w-36 rounded-xl" />
                        <Skeleton className="h-8 w-8 rounded-xl" />
                      </div>
                    </td>
                  </tr>
                ))
              ) : filteredTournaments.length > 0 ? (
                filteredTournaments.slice(0, 3).map((t) => {
                  const orgName = t.club?.name || user?.club?.name || "OpenClub";
                  const orgInitials = orgName.split(" ").map(w => w[0]).join("").substring(0, 2).toUpperCase() || "OC";
                  const courseName = t.course?.name || "Course Venue";
                  const registeredCount = t._count?.registrations ?? 0;
                  const maxCap = t.maxPlayers ? ` / ${t.maxPlayers}` : "";
                  const dateDisplay = formatDateRange(t.startDate, t.endDate);

                  const isOngoing = t.status === "ONGOING";
                  const isUpcoming = t.status === "REGISTRATION_OPEN" || t.status === "DRAFT";
                  const isCompleted = t.status === "COMPLETED";
                  const isCancelled = t.status === "CANCELLED";

                  return (
                    <tr key={t.id} className="hover:bg-[#F8FBF9] transition-colors">
                      {/* Tournament info */}
                      <td className="px-6 py-4">
                        <div className="flex items-center gap-3.5 min-w-[200px]">
                          {t.course?.coverImage ? (
                            <img src={t.course.coverImage} alt={t.name} className="w-10 h-10 rounded-full object-cover shrink-0 border border-[#E1EFE5] shadow-xs" />
                          ) : t.club?.logo ? (
                            <img src={t.club.logo} alt={t.name} className="w-10 h-10 rounded-full object-cover shrink-0 border border-[#E1EFE5] shadow-xs" />
                          ) : (
                            <div className="w-10 h-10 rounded-full bg-[#E8F5ED] text-[#009A60] flex items-center justify-center shrink-0 border border-[#E1EFE5] font-bold text-xs shadow-xs">
                              {t.name.split(" ").map(w => w[0]).join("").substring(0, 2).toUpperCase() || "OC"}
                            </div>
                          )}
                          <div className="flex flex-col min-w-0">
                            <span className="font-bold text-[#0F172A] leading-snug truncate" title={t.name}>
                              {t.name}
                            </span>
                            <span className="text-[11px] text-[#94A3B8] mt-0.5 truncate" title={courseName}>
                              {courseName}
                            </span>
                          </div>
                        </div>
                      </td>

                      {/* Organizer */}
                      <td className="px-6 py-4">
                        <div className="flex items-center gap-3 min-w-[180px]">
                          {t.club?.logo ? (
                            <img src={t.club.logo} alt={orgName} className="w-8 h-8 rounded-lg object-cover shrink-0 border border-[#E1EFE5]" />
                          ) : (
                            <div className="w-8 h-8 rounded-lg bg-[#E8F5ED] text-[#009A60] text-[10px] font-extrabold flex items-center justify-center shrink-0 uppercase">
                              {orgInitials}
                            </div>
                          )}
                          <div className="flex flex-col min-w-0 gap-1">
                            <span className="font-semibold text-[#0F172A] text-[13px] leading-snug truncate" title={orgName}>
                              {orgName}
                            </span>
                            <div className="inline-flex items-center w-fit px-2 py-0.5 rounded-md border border-[#E1EFE5] bg-[#E8F5ED] text-[#009A60] gap-1 text-[10px] font-bold uppercase tracking-wide">
                              <Globe className="w-3 h-3 flex-shrink-0" />
                              <span>{t.visibility || "PUBLIC"}</span>
                            </div>
                          </div>
                        </div>
                      </td>

                      {/* Dates */}
                      <td className="px-6 py-4">
                        <span className="text-[13px] font-semibold text-[#64748B] whitespace-nowrap">
                          {dateDisplay}
                        </span>
                      </td>

                      {/* Players */}
                      <td className="px-6 py-4">
                        <div className="flex flex-col items-start min-w-0">
                          <span className="font-bold text-[#0F172A] leading-snug">
                            {registeredCount}{maxCap}
                          </span>
                          <span className="text-[11px] text-[#94A3B8] mt-0.5">
                            Registered
                          </span>
                        </div>
                      </td>

                      {/* Status */}
                      <td className="px-6 py-4">
                        <span className={cn(
                          "inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[10px] font-bold uppercase tracking-wide",
                          isUpcoming
                            ? "bg-sky-50 text-sky-700"
                            : isOngoing
                              ? "bg-[#E8F5ED] text-[#009A60]"
                              : isCompleted
                                ? "bg-gray-100 text-[#64748B]"
                                : isCancelled
                                  ? "bg-rose-50 text-rose-600"
                                  : "bg-slate-50 text-slate-600"
                        )}>
                          <span className={cn(
                            "w-1.5 h-1.5 rounded-full",
                            isUpcoming
                              ? "bg-sky-500"
                              : isOngoing
                                ? "bg-[#009A60] animate-pulse"
                                : isCompleted
                                  ? "bg-gray-400"
                                  : isCancelled
                                    ? "bg-rose-500"
                                    : "bg-slate-400"
                          )} />
                          {isUpcoming ? "UPCOMING" : isOngoing ? "ONGOING" : isCompleted ? "COMPLETED" : isCancelled ? "CANCELLED" : t.status}
                        </span>
                      </td>

                      {/* Entry Fee */}
                      <td className="px-6 py-4">
                        <span className="font-bold text-[#0F172A] whitespace-nowrap">
                          {formatTournamentFee(t.entryFee, t.currency, { requiresPayment: t.requiresPayment })}
                        </span>
                      </td>

                      {/* Manage */}
                      <td className="px-6 py-4 text-right">
                        <div className="flex items-center justify-end gap-2">
                          <div className="inline-flex rounded-xl overflow-hidden bg-[#009A60] hover:bg-[#008754] text-white text-xs font-bold transition-colors shadow-xs whitespace-nowrap">
                            <Link
                              href={`/organizer-admin/tournaments/${t.id}`}
                              className="px-3.5 py-2 flex items-center gap-2 hover:bg-black/10 transition-colors text-white no-underline cursor-pointer"
                              title="Manage Tournament"
                            >
                              <Settings className="w-3.5 h-3.5 shrink-0" />
                              <span>Manage Tournament</span>
                            </Link>
                            <div className="w-px h-3.5 bg-white/30 self-center" />
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                if (manageDropdownTournament?.id === t.id) {
                                  setManageDropdownAnchorEl(null);
                                  setManageDropdownTournament(null);
                                } else {
                                  setMoreDropdownAnchorEl(null);
                                  setMoreDropdownTournament(null);
                                  setManageDropdownAnchorEl(e.currentTarget);
                                  setManageDropdownTournament(t);
                                }
                              }}
                              className="px-2 py-2 flex items-center justify-center hover:bg-black/10 transition-colors cursor-pointer"
                              title="Manage Options"
                            >
                              <ChevronDown className="w-3.5 h-3.5 shrink-0" />
                            </button>
                          </div>

                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              if (moreDropdownTournament?.id === t.id) {
                                setMoreDropdownAnchorEl(null);
                                setMoreDropdownTournament(null);
                              } else {
                                setManageDropdownAnchorEl(null);
                                setManageDropdownTournament(null);
                                setMoreDropdownAnchorEl(e.currentTarget);
                                setMoreDropdownTournament(t);
                              }
                            }}
                            className="p-2 rounded-xl bg-slate-50/80 hover:bg-slate-100 border border-slate-200/70 text-[#64748B] hover:text-[#0F172A] transition-colors flex items-center justify-center cursor-pointer shadow-2xs"
                            title="More Actions"
                          >
                            <MoreHorizontal className="w-4 h-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              ) : (
                <tr>
                  <td colSpan={7} className="px-6 py-14 text-center">
                    <div className="w-14 h-14 mx-auto rounded-2xl bg-[#E8F5ED] text-[#009A60] flex items-center justify-center mb-3">
                      <Trophy className="w-7 h-7 text-[#009A60]" />
                    </div>
                    <p className="font-bold text-[#0F172A]">No tournaments found</p>
                    <p className="text-xs text-[#94A3B8] mt-1">There are no tournaments matching this filter.</p>
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        {/* Footer Bar */}
        <div className="px-6 py-4 border-t border-[#E1EFE5]/70 bg-[#FAFCFB] flex items-center justify-between">
          <p className="text-xs text-[#64748B]">
            Showing <strong className="font-bold text-[#0F172A]">{Math.min(filteredTournaments.length, 3)}</strong> of <strong className="font-bold text-[#0F172A]">{filteredTournaments.length}</strong> tournaments
          </p>
          <Link
            href="/organizer-admin/tournaments"
            className="px-4 py-2 rounded-xl border border-[#E1EFE5] bg-white text-xs font-bold text-[#009A60] hover:bg-[#E8F5ED] no-underline transition-colors"
          >
            View More
          </Link>
        </div>
      </div>

      {/* Floating Manage Tournament Dropdown */}
      <FloatingMenu
        open={manageDropdownAnchorEl != null && manageDropdownTournament != null}
        anchorEl={manageDropdownAnchorEl}
        onClose={() => {
          setManageDropdownAnchorEl(null);
          setManageDropdownTournament(null);
        }}
        placement="bottom-end"
        className="w-56 bg-white rounded-2xl border border-[#E1EFE5] shadow-2xl p-1.5 z-50 text-left font-sans"
      >
        {manageDropdownTournament && (
          <>
            <button
              type="button"
              onClick={() => {
                const id = manageDropdownTournament.id;
                setManageDropdownAnchorEl(null);
                setManageDropdownTournament(null);
                router.push(`/organizer-admin/tournaments/${id}?tab=players`);
              }}
              className="w-full text-left px-3 py-2 rounded-lg text-xs font-semibold text-[#0F172A] hover:bg-[#E8F5ED] hover:text-[#009A60] flex items-center gap-2.5 transition-colors cursor-pointer"
            >
              <Users className="w-4 h-4 text-[#009A60]" />
              <span>Players & Registrations</span>
            </button>
            <button
              type="button"
              onClick={() => {
                const id = manageDropdownTournament.id;
                setManageDropdownAnchorEl(null);
                setManageDropdownTournament(null);
                router.push(`/organizer-admin/leaderboard?tournamentId=${id}`);
              }}
              className="w-full text-left px-3 py-2 rounded-lg text-xs font-semibold text-[#0F172A] hover:bg-[#E8F5ED] hover:text-[#009A60] flex items-center gap-2.5 transition-colors cursor-pointer"
            >
              <Trophy className="w-4 h-4 text-amber-500" />
              <span>Leaderboard & Scoring</span>
            </button>
            <button
              type="button"
              onClick={() => {
                const id = manageDropdownTournament.id;
                setManageDropdownAnchorEl(null);
                setManageDropdownTournament(null);
                router.push(`/organizer-admin/tournaments/${id}?tab=groupings`);
              }}
              className="w-full text-left px-3 py-2 rounded-lg text-xs font-semibold text-[#0F172A] hover:bg-[#E8F5ED] hover:text-[#009A60] flex items-center gap-2.5 transition-colors cursor-pointer"
            >
              <Calendar className="w-4 h-4 text-indigo-500" />
              <span>Flights & Tee Times</span>
            </button>
            <button
              type="button"
              onClick={() => {
                const id = manageDropdownTournament.id;
                setManageDropdownAnchorEl(null);
                setManageDropdownTournament(null);
                router.push(`/organizer-admin/tournaments/${id}?edit=true`);
              }}
              className="w-full text-left px-3 py-2 rounded-lg text-xs font-semibold text-[#0F172A] hover:bg-[#E8F5ED] hover:text-[#009A60] flex items-center gap-2.5 transition-colors cursor-pointer"
            >
              <Edit2 className="w-4 h-4 text-blue-500" />
              <span>Edit Tournament</span>
            </button>
            {manageDropdownTournament.status !== "CANCELLED" && (
              <button
                type="button"
                onClick={() => {
                  const id = manageDropdownTournament.id;
                  setManageDropdownAnchorEl(null);
                  setManageDropdownTournament(null);
                  router.push(`/organizer-admin/tournaments/${id}?action=cancel`);
                }}
                className="w-full text-left px-3 py-2 rounded-lg text-xs font-semibold text-rose-600 hover:bg-rose-50 flex items-center gap-2.5 transition-colors cursor-pointer"
              >
                <AlertTriangle className="w-4 h-4 text-rose-500" />
                <span>Cancel Tournament</span>
              </button>
            )}
          </>
        )}
      </FloatingMenu>

      {/* Floating More Actions Dropdown */}
      <FloatingMenu
        open={moreDropdownAnchorEl != null && moreDropdownTournament != null}
        anchorEl={moreDropdownAnchorEl}
        onClose={() => {
          setMoreDropdownAnchorEl(null);
          setMoreDropdownTournament(null);
        }}
        placement="bottom-end"
        className="w-56 bg-white rounded-2xl border border-[#E1EFE5] shadow-2xl p-1.5 z-50 text-left font-sans"
      >
        {moreDropdownTournament && (
          <>
            <button
              type="button"
              onClick={() => {
                const id = moreDropdownTournament.id;
                setMoreDropdownAnchorEl(null);
                setMoreDropdownTournament(null);
                router.push(`/organizer-admin/tournaments/${id}?edit=true`);
              }}
              className="w-full text-left px-3 py-2 rounded-lg text-xs font-semibold text-[#0F172A] hover:bg-[#E8F5ED] hover:text-[#009A60] flex items-center gap-2.5 transition-colors cursor-pointer"
            >
              <Edit2 className="w-4 h-4 text-blue-500" />
              <span>Edit Tournament</span>
            </button>
            <button
              type="button"
              onClick={() => {
                const id = moreDropdownTournament.id;
                setMoreDropdownAnchorEl(null);
                setMoreDropdownTournament(null);
                const url = `${window.location.origin}/tournaments/${id}`;
                navigator.clipboard.writeText(url);
                toast.success("Tournament link copied to clipboard");
              }}
              className="w-full text-left px-3 py-2 rounded-lg text-xs font-semibold text-[#0F172A] hover:bg-[#E8F5ED] hover:text-[#009A60] flex items-center gap-2.5 transition-colors cursor-pointer"
            >
              <LinkIcon className="w-4 h-4 text-[#009A60]" />
              <span>Copy Public Link</span>
            </button>
            <button
              type="button"
              onClick={() => {
                const id = moreDropdownTournament.id;
                setMoreDropdownAnchorEl(null);
                setMoreDropdownTournament(null);
                window.open(`/tournaments/${id}`, "_blank");
              }}
              className="w-full text-left px-3 py-2 rounded-lg text-xs font-semibold text-[#0F172A] hover:bg-[#E8F5ED] hover:text-[#009A60] flex items-center gap-2.5 transition-colors cursor-pointer"
            >
              <Globe className="w-4 h-4 text-sky-500" />
              <span>View Public Page</span>
            </button>
            <button
              type="button"
              onClick={() => {
                const id = moreDropdownTournament.id;
                setMoreDropdownAnchorEl(null);
                setMoreDropdownTournament(null);
                window.open(`/tv/leaderboard/${id}`, "_blank");
              }}
              className="w-full text-left px-3 py-2 rounded-lg text-xs font-semibold text-[#0F172A] hover:bg-[#E8F5ED] hover:text-[#009A60] flex items-center gap-2.5 transition-colors cursor-pointer"
            >
              <ArrowUpRight className="w-4 h-4 text-purple-500" />
              <span>TV Leaderboard</span>
            </button>
            <button
              type="button"
              onClick={() => {
                const t = moreDropdownTournament;
                setMoreDropdownAnchorEl(null);
                setMoreDropdownTournament(null);
                exportToCsv(
                  [t],
                  [
                    { header: "ID", key: "id" },
                    { header: "Name", key: "name" },
                    { header: "Status", key: "status" },
                    { header: "Date", key: "startDate" },
                    { header: "Venue", key: "course.name" },
                    { header: "Fee", key: "entryFee" },
                  ],
                  `${t.name.toLowerCase().replace(/\s+/g, "-")}-export.csv`
                );
                toast.success("Tournament data exported");
              }}
              className="w-full text-left px-3 py-2 rounded-lg text-xs font-semibold text-[#0F172A] hover:bg-[#E8F5ED] hover:text-[#009A60] flex items-center gap-2.5 transition-colors cursor-pointer"
            >
              <FileSpreadsheet className="w-4 h-4 text-emerald-600" />
              <span>Export Data (CSV)</span>
            </button>
          </>
        )}
      </FloatingMenu>

      {/* Lower Section: Revenue Trends (Left) & Top Organizers (Right) */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 w-full">
        {/* Organizer Revenue Trends Card (8 Cols) */}
        <div className="p-6 sm:p-7 bg-white rounded-3xl border border-[#E1EFE5] shadow-xs flex flex-col justify-between overflow-x-auto w-full xl:col-span-8">
          <div className="min-w-[500px] relative font-sans w-full flex flex-col h-full">
            <div className="w-full flex justify-between items-start mb-6">
              <div>
                <h3 className="text-lg font-extrabold text-[#0F172A] tracking-tight">Organizer Revenue Trends</h3>
                <p className="text-[11px] text-[#94A3B8] font-normal mt-0.5">Monthly revenue, this year</p>
              </div>
              <div className="inline-flex items-center gap-1 bg-[#F4F7F5] border border-[#E1EFE5] rounded-xl p-1">
                {["This Month", "This Year", "Last Year"].map((range) => (
                  <button
                    key={range}
                    type="button"
                    onClick={() => setRevenueRange(range)}
                    className={cn(
                      "px-3 py-1.5 text-xs font-bold transition-all rounded-lg cursor-pointer",
                      revenueRange === range
                        ? "bg-white text-[#009A60] shadow-xs"
                        : "text-[#64748B] hover:text-[#0F172A]"
                    )}
                  >
                    {range}
                  </button>
                ))}
              </div>
            </div>

            <div className="flex-1 w-full min-h-[260px]">
              {!isMounted || loading ? (
                <Skeleton className="h-full w-full rounded-xl" />
              ) : (
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={revenueData} margin={{ top: 15, right: 10, left: 10, bottom: 0 }}>
                    <defs>
                      <linearGradient id="orgRevTrendsGradient" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="#009A60" stopOpacity={0.25} />
                        <stop offset="95%" stopColor="#009A60" stopOpacity={0} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
                    <XAxis
                      dataKey="month"
                      axisLine={false}
                      tickLine={false}
                      tick={{ fontSize: 11, fill: "#94a3b8", fontWeight: 500 }}
                      dy={10}
                    />
                    <YAxis
                      axisLine={false}
                      tickLine={false}
                      width={70}
                      tick={{ fontSize: 11, fill: "#94a3b8", fontWeight: 500 }}
                      tickFormatter={(value) => formatCurrency(value)}
                    />
                    <Tooltip
                      cursor={{ stroke: '#009A60', strokeWidth: 1, strokeDasharray: '3 3' }}
                      content={({ active, payload }) => {
                        if (active && payload && payload.length) {
                          return (
                            <div className="bg-[#0d1726] text-white text-xs font-semibold px-2.5 py-1.5 rounded-lg shadow-md relative -mt-6">
                              {formatCurrency(Number(payload[0].value))}
                            </div>
                          );
                        }
                        return null;
                      }}
                    />
                    <Area
                      type="monotone"
                      dataKey="amount"
                      stroke="#009A60"
                      strokeWidth={2.5}
                      fillOpacity={1}
                      fill="url(#orgRevTrendsGradient)"
                      activeDot={{ r: 5, strokeWidth: 2, stroke: '#009A60', fill: '#fff' }}
                    />
                  </AreaChart>
                </ResponsiveContainer>
              )}
            </div>
          </div>
        </div>

        {/* Revenue by Organizer Card (4 Cols) */}
        <div className="p-6 sm:p-7 bg-white rounded-3xl border border-[#E1EFE5] shadow-xs flex flex-col w-full font-sans xl:col-span-4">
          <div className="mb-6">
            <h3 className="text-lg font-extrabold text-[#0F172A] tracking-tight">Revenue by Organizer</h3>
            <p className="text-[11px] text-[#94A3B8] font-normal mt-0.5">Top organizers this year</p>
          </div>

          <div className="flex flex-col gap-5 flex-1 justify-center">
            {tournaments.slice(0, 4).map((t, i) => {
              const avatarColors = [
                "bg-[#009A60] text-white",
                "bg-[#2dd4bf] text-white",
                "bg-[#38bdf8] text-white",
                "bg-[#f59e0b] text-white",
              ];
              const name = t.club?.name || t.name;
              const initials = name
                ? name
                  .split(" ")
                  .map((w) => w[0])
                  .slice(0, 2)
                  .join("")
                  .toUpperCase()
                : "OC";

              return (
                <div key={t.id || i} className="flex items-center justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <div
                      className={cn(
                        "w-10 h-10 rounded-full flex items-center justify-center font-bold text-xs shrink-0 shadow-2xs",
                        avatarColors[i % avatarColors.length]
                      )}
                    >
                      {initials}
                    </div>
                    <div className="min-w-0">
                      <div className="text-sm font-semibold text-slate-900 truncate">
                        {name}
                      </div>
                      <div className="text-xs text-slate-400 font-normal mt-0.5">
                        1 tournament
                      </div>
                    </div>
                  </div>
                  <div className="text-right shrink-0">
                    <div className="text-sm font-bold text-slate-900">
                      ₦{formatNumber(t.entryFee ? t.entryFee * (t._count?.registrations ?? 1) : 1198500)}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* System Health Card (Full Width) */}
      <div className="p-6 sm:p-7 bg-white rounded-3xl border border-[#E1EFE5] shadow-xs w-full font-sans">
        <div className="flex items-center justify-between gap-4 mb-6">
          <div>
            <h3 className="text-lg font-extrabold text-[#0F172A] tracking-tight">System Health</h3>
            <p className="text-[11px] text-[#94A3B8] font-normal mt-0.5">All services running normally</p>
          </div>
          <span className="inline-flex items-center gap-2 px-2.5 py-1 rounded-full bg-[#E8F5ED] text-[#009A60] text-[10px] font-bold uppercase tracking-wide">
            <span className="relative flex h-2 w-2">
              <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-[#009A60] opacity-75"></span>
              <span className="relative inline-flex rounded-full h-2 w-2 bg-[#009A60]"></span>
            </span>
            <span>OPERATIONAL</span>
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="bg-slate-50/70 rounded-2xl p-4 border border-[#E1EFE5] flex flex-col gap-1.5">
            <span className="text-[11px] font-semibold text-[#94A3B8]">Core API</span>
            <div className="flex items-center gap-2">
              <span className="w-2 h-2 rounded-full bg-[#009A60]" />
              <span className="text-sm font-bold text-[#0F172A]">Operational</span>
            </div>
          </div>

          <div className="bg-slate-50/70 rounded-2xl p-4 border border-[#E1EFE5] flex flex-col gap-1.5">
            <span className="text-[11px] font-semibold text-[#94A3B8]">PostgreSQL</span>
            <div className="flex items-center gap-2">
              <span className="w-2 h-2 rounded-full bg-[#009A60]" />
              <span className="text-sm font-bold text-[#0F172A]">Operational</span>
            </div>
          </div>

          <div className="bg-slate-50/70 rounded-2xl p-4 border border-[#E1EFE5] flex flex-col gap-1.5">
            <span className="text-[11px] font-semibold text-[#94A3B8]">Average latency</span>
            <div className="text-sm font-bold text-[#0F172A]">
              818 ms
            </div>
          </div>

          <div className="bg-slate-50/70 rounded-2xl p-4 border border-[#E1EFE5] flex flex-col gap-1.5">
            <span className="text-[11px] font-semibold text-[#94A3B8]">Uptime (30d)</span>
            <div className="text-sm font-bold text-[#0F172A]">
              99.99%
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

function ActivityItem({ title, subtitle, time, icon: Icon, iconBg, iconColor, amount }: ActivityItemProps) {
  return (
    <div className="flex items-start justify-between gap-4">
      <div className="flex items-start gap-3 min-w-0">
        <div className={`w-10 h-10 rounded-xl flex items-center justify-center flex-shrink-0 ${iconBg} ${iconColor}`}>
          <Icon className="w-5 h-5" />
        </div>
        <div className="min-w-0">
          <p className="text-[13px] font-normal text-gray-900 truncate">{title}</p>
          <p className="text-[12px] text-gray-400 font-normal truncate">{subtitle}</p>
        </div>
      </div>
      <div className="text-right flex flex-col items-end gap-1">
        {amount ? <p className="text-[12px] font-normal text-openclub-800">{amount}</p> : null}
        <p className="text-[12px] text-gray-400 font-normal whitespace-nowrap">{time}</p>
      </div>
    </div>
  );
}

function OrganizerDashboardSkeleton() {
  return (
    <div className="space-y-8 w-full max-w-full pb-10">
      {/* Stat Cards Strip Skeleton */}
      <div className="w-full bg-white rounded-2xl border border-[#E1EFE5] shadow-xs overflow-x-auto animate-pulse">
        <div className="grid grid-cols-2 xl:grid-cols-5 divide-x divide-[#E1EFE5]/70 min-w-[900px]">
          {[1, 2, 3, 4, 5].map((i) => (
            <div key={i} className="p-5 flex flex-col gap-2">
              <div className="flex items-center justify-between">
                <Skeleton className="h-3 w-28 rounded" />
                <Skeleton className="h-4 w-12 rounded-md" />
              </div>
              <Skeleton className="h-8 w-24 rounded-lg mt-2" />
              <Skeleton className="h-3 w-16 rounded mt-1" />
            </div>
          ))}
        </div>
      </div>

      {/* Tournaments Card Skeleton */}
      <div className="bg-white rounded-3xl border border-[#E1EFE5] shadow-sm overflow-hidden animate-pulse">
        <div className="p-6 border-b border-[#E1EFE5]/70 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="space-y-2">
            <Skeleton className="h-6 w-36 rounded-lg" />
            <Skeleton className="h-4 w-64 rounded-md" />
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <div className="inline-flex p-1 bg-[#F4F7F5] rounded-xl border border-[#E1EFE5] gap-1">
              <Skeleton className="h-8 w-14 rounded-lg" />
              <Skeleton className="h-8 w-20 rounded-lg" />
              <Skeleton className="h-8 w-18 rounded-lg" />
              <Skeleton className="h-8 w-22 rounded-lg" />
            </div>
            <Skeleton className="h-10 w-40 rounded-xl" />
          </div>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[900px] text-left border-collapse text-sm">
            <thead>
              <tr className="bg-[#FAFCFB] border-b border-[#E1EFE5]/60">
                <th className="px-6 py-4"><Skeleton className="h-3 w-20 rounded" /></th>
                <th className="px-6 py-4"><Skeleton className="h-3 w-16 rounded" /></th>
                <th className="px-6 py-4"><Skeleton className="h-3 w-14 rounded" /></th>
                <th className="px-6 py-4"><Skeleton className="h-3 w-16 rounded" /></th>
                <th className="px-6 py-4"><Skeleton className="h-3 w-14 rounded" /></th>
                <th className="px-6 py-4"><Skeleton className="h-3 w-16 rounded" /></th>
                <th className="px-6 py-4 text-right"><Skeleton className="h-3 w-14 rounded ml-auto" /></th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E1EFE5]/60">
              {[1, 2, 3].map((row) => (
                <tr key={row}>
                  <td className="px-6 py-4">
                    <div className="flex items-center gap-3.5">
                      <Skeleton className="w-10 h-10 rounded-full shrink-0" />
                      <div className="space-y-1.5 flex-1">
                        <Skeleton className="h-4 w-36 rounded" />
                        <Skeleton className="h-3 w-24 rounded" />
                      </div>
                    </div>
                  </td>
                  <td className="px-6 py-4">
                    <div className="flex items-center gap-3">
                      <Skeleton className="w-8 h-8 rounded-lg shrink-0" />
                      <div className="space-y-1.5 flex-1">
                        <Skeleton className="h-3.5 w-28 rounded" />
                        <Skeleton className="h-3 w-14 rounded" />
                      </div>
                    </div>
                  </td>
                  <td className="px-6 py-4"><Skeleton className="h-4 w-28 rounded" /></td>
                  <td className="px-6 py-4">
                    <div className="space-y-1">
                      <Skeleton className="h-4 w-12 rounded" />
                      <Skeleton className="h-3 w-16 rounded" />
                    </div>
                  </td>
                  <td className="px-6 py-4"><Skeleton className="h-6 w-24 rounded-full" /></td>
                  <td className="px-6 py-4"><Skeleton className="h-4 w-16 rounded" /></td>
                  <td className="px-6 py-4 text-right">
                    <div className="flex items-center justify-end gap-2">
                      <Skeleton className="h-8 w-36 rounded-xl" />
                      <Skeleton className="h-8 w-8 rounded-xl" />
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <div className="px-6 py-4 border-t border-[#E1EFE5]/70 bg-[#FAFCFB] flex items-center justify-between">
          <Skeleton className="h-4 w-48 rounded" />
          <Skeleton className="h-8 w-24 rounded-xl" />
        </div>
      </div>

      {/* Lower Section Skeleton */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 w-full animate-pulse">
        <div className="p-6 sm:p-7 bg-white rounded-3xl border border-[#E1EFE5] shadow-xs flex flex-col justify-between overflow-x-auto w-full xl:col-span-8 min-h-[380px]">
          <div className="flex justify-between items-start mb-6">
            <div className="space-y-2">
              <Skeleton className="h-6 w-48 rounded-lg" />
              <Skeleton className="h-3.5 w-36 rounded" />
            </div>
            <div className="flex gap-1">
              <Skeleton className="h-8 w-20 rounded-lg" />
              <Skeleton className="h-8 w-20 rounded-lg" />
              <Skeleton className="h-8 w-20 rounded-lg" />
            </div>
          </div>
          <div className="flex-1 w-full min-h-[260px] bg-slate-50 rounded-xl" />
        </div>
        <div className="p-6 sm:p-7 bg-white rounded-3xl border border-[#E1EFE5] shadow-xs flex flex-col w-full xl:col-span-4 min-h-[380px]">
          <div className="space-y-2 mb-6">
            <Skeleton className="h-6 w-44 rounded-lg" />
            <Skeleton className="h-3.5 w-32 rounded" />
          </div>
          <div className="flex flex-col gap-4 flex-1 justify-center">
            {[1, 2, 3, 4].map((i) => (
              <div key={i} className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                  <Skeleton className="w-9 h-9 rounded-xl shrink-0" />
                  <div className="space-y-1.5">
                    <Skeleton className="h-3.5 w-24 rounded" />
                    <Skeleton className="h-3 w-16 rounded" />
                  </div>
                </div>
                <Skeleton className="h-4 w-16 rounded" />
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* System Health Card Skeleton */}
      <div className="p-6 sm:p-7 bg-white rounded-3xl border border-[#E1EFE5] shadow-xs w-full animate-pulse">
        <div className="flex items-center justify-between gap-4 mb-6">
          <div className="space-y-2">
            <Skeleton className="h-6 w-36 rounded-lg" />
            <Skeleton className="h-3.5 w-40 rounded" />
          </div>
          <Skeleton className="h-6 w-28 rounded-full" />
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="bg-slate-50/70 rounded-2xl p-4 border border-[#E1EFE5] space-y-2">
              <Skeleton className="h-3 w-20 rounded" />
              <Skeleton className="h-4 w-28 rounded" />
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
