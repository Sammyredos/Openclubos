"use client";

import React, { useState, useEffect, useSyncExternalStore, useMemo } from "react";
import { useDebounce } from "@/hooks/use-debounce";
import { useRouter } from "next/navigation";
import { useAuth } from "@/lib/auth/AuthContext";
import {
  Trophy,
  Search,
  Eye,
  SlidersHorizontal,
  Layers,
  Check,
  CalendarDays,
  Calendar,
} from "lucide-react";
import { FloatingMenu } from "@/components/ui/floating-menu";
import { EmptyState } from "@/components/ui/empty-state";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input, SearchableSelect } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { cn, formatWithCommas, formatTournamentFormat } from "@/lib/utils";
import { Pagination } from "@/components/ui/pagination";
import { getTournaments } from "@/lib/api/tournaments";

type TournamentStatus = "DRAFT" | "REGISTRATION_OPEN" | "ONGOING" | "COMPLETED" | "CANCELLED";

type ApiTournament = {
  id: string;
  name: string;
  startDate: string;
  endDate: string | null;
  status: TournamentStatus;
  entryFee: number | null;
  requiresPayment: boolean;
  maxPlayers: number | null;
  registrationDeadline?: string | null;
  playerTypes: string[];
  club: { id: string; name: string; logo?: string | null } | null;
  course?: { id: string; name: string; coverImage?: string | null } | null;
  visibility: "PUBLIC" | "PRIVATE" | "INVITE_ONLY";
  enableWaitlist?: boolean;
  createdAt: string;
  updatedAt?: string;
  scoringType?: string;
  format?: string;
  holes?: number;
  description?: string;
  lockedGroupingsDays?: number[];
  _count?: { registrations: number };
};

type TournamentRow = {
  id: string;
  name: string;
  clubName: string;
  clubLogo: string | null;
  courseName: string;
  courseCoverImage: string | null;
  dates: string;
  status: string;
  badge: string;
  statusKey: TournamentStatus;
  format?: string;
  rounds?: string;
  lastUpdated: string;
};

const STATUS_META: Record<TournamentStatus, { label: string; color: string; badge: string }> = {
  DRAFT: { label: "Draft", color: "#94a3b8", badge: "bg-slate-50 text-gray-600" },
  REGISTRATION_OPEN: { label: "Upcoming", color: "#15803D", badge: "bg-emerald-50 text-openclub-800" },
  ONGOING: { label: "Ongoing", color: "#DC2626", badge: "bg-[#DC2626] text-white" },
  COMPLETED: { label: "Completed", color: "#8b5cf6", badge: "bg-violet-50 text-violet-600" },
  CANCELLED: { label: "Cancelled", color: "#f43f5e", badge: "bg-rose-50 text-rose-600" },
};

function formatDateRange(startISO: string, endISO: string | null) {
  const start = new Date(startISO);
  const end = endISO ? new Date(endISO) : null;
  const fmt = new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric", year: "numeric" });
  if (!end) return fmt.format(start);
  return `${fmt.format(start)} - ${fmt.format(end)}`;
}

function getCurrentRound(startDateISO: string, endDateISO: string | null): string {
  const start = new Date(startDateISO);
  start.setHours(0, 0, 0, 0);
  
  let totalRounds = 1;
  if (endDateISO) {
    const end = new Date(endDateISO);
    end.setHours(0, 0, 0, 0);
    const totalDiff = Math.floor((end.getTime() - start.getTime()) / (1000 * 60 * 60 * 24));
    if (totalDiff >= 0) {
      totalRounds = totalDiff + 1;
    }
  }

  const now = new Date();
  now.setHours(0, 0, 0, 0);
  const diffTime = now.getTime() - start.getTime();
  const diffDays = Math.floor(diffTime / (1000 * 60 * 60 * 24));
  
  let currentRound = 1;
  if (diffDays < 0) {
    currentRound = 0;
  } else {
    currentRound = diffDays + 1;
  }
  
  if (currentRound > totalRounds) {
    currentRound = totalRounds;
  }
  
  return `${currentRound}/${totalRounds}`;
}

function isWithinMonth(dateISO: string, year: number, monthIndex: number) {
  const d = new Date(dateISO);
  return d.getFullYear() === year && d.getMonth() === monthIndex;
}

export function AdminLeaderboardDirectory({
  rolePrefix,
}: {
  rolePrefix: "super-admin" | "organizer-admin";
}) {
  const router = useRouter();
  const { user } = useAuth();
  const isOrganizer = rolePrefix === "organizer-admin";

  const isMounted = useSyncExternalStore(
    () => () => { },
    () => true,
    () => false,
  );
  
  const [searchQuery, setSearchQuery] = useState("");
  const debouncedSearchQuery = useDebounce(searchQuery, 300);
  const [clubFilter, setClubFilter] = useState("All Organizers");
  const [statusFilter, setStatusFilter] = useState("All Status");
  const [monthFilter, setMonthFilter] = useState("All Months");
  const [yearFilter, setYearFilter] = useState("All Years");
  
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [tournaments, setTournaments] = useState<ApiTournament[]>([]);
  
  const [currentPage, setCurrentPage] = useState(1);
  const itemsPerPage = 10;

  const [activeMasterFilterDropdown, setActiveMasterFilterDropdown] = useState(false);
  const [masterFilterDropdownAnchorEl, setMasterFilterDropdownAnchorEl] = useState<HTMLElement | null>(null);

  const closeMasterFilterDropdown = () => {
    setActiveMasterFilterDropdown(false);
    setMasterFilterDropdownAnchorEl(null);
  };

  useEffect(() => {
    if (isOrganizer && !user?.clubId) return;
    setLoading(true);
    getTournaments(isOrganizer ? { clubId: user?.clubId } : undefined)
      .then((data) => {
        setTournaments(Array.isArray(data) ? data : []);
        setError(null);
      })
      .catch((err) => {
        console.error(err);
        setError("Failed to load tournaments");
      })
      .finally(() => setLoading(false));
  }, [isOrganizer, user?.clubId]);

  const uniqueClubs = useMemo(() => {
    const c = new Set(tournaments.map(t => t.club?.name || "Unknown Club"));
    return Array.from(c).sort();
  }, [tournaments]);

  const uniqueStatuses = useMemo(() => {
    return Array.from(new Set(Object.values(STATUS_META).map((m) => m.label))).sort();
  }, []);

  const uniqueYears = useMemo(() => {
    const y = new Set(tournaments.map(t => new Date(t.startDate).getFullYear()));
    return Array.from(y).sort((a, b) => b - a).map(String);
  }, [tournaments]);

  const uniqueMonths = useMemo(() => {
    return ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
  }, []);

  const filteredTournaments: TournamentRow[] = useMemo(() => {
    const months = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
    return tournaments
      .filter((t) => {
        if (searchQuery) {
          const q = searchQuery.toLowerCase();
          if (!t.name.toLowerCase().includes(q)) return false;
        }
        const clubName = t.club?.name || "Unknown Club";
        if (clubFilter !== "All Organizers" && clubName !== clubFilter) return false;
        if (statusFilter !== "All Status" && STATUS_META[t.status].label !== statusFilter) return false;
        
        const d = new Date(t.startDate);
        if (yearFilter !== "All Years" && d.getFullYear().toString() !== yearFilter) return false;
        if (monthFilter !== "All Months" && !isWithinMonth(t.startDate, d.getFullYear(), months.indexOf(monthFilter))) return false;
        
        return true;
      })
      .map((t) => ({
        id: t.id,
        name: t.name,
        clubName: t.club?.name || "Unknown Club",
        clubLogo: t.club?.logo || null,
        courseName: t.course?.name || "TBA",
        courseCoverImage: t.course?.coverImage || null,
        dates: formatDateRange(t.startDate, t.endDate),
        status: STATUS_META[t.status].label,
        badge: STATUS_META[t.status].badge,
        statusKey: t.status,
        format: formatTournamentFormat(t.format),
        rounds: getCurrentRound(t.startDate, t.endDate),
        lastUpdated: t.updatedAt ? new Date(t.updatedAt).toLocaleDateString() : new Date(t.createdAt).toLocaleDateString()
      }));
  }, [tournaments, debouncedSearchQuery, clubFilter, statusFilter, yearFilter, monthFilter]);

  const totalPages = Math.ceil(filteredTournaments.length / itemsPerPage);

  const openView = (t: TournamentRow) => {
    router.push(`/${rolePrefix}/leaderboard/${t.id}`);
  };

  return (
    <div className="space-y-8 w-full max-w-full px-2 pb-10 font-sans mt-4">
      <div className="w-full">
        {/* Main Table Card */}
        <div className="bg-white rounded-3xl border border-[#E1EFE5] shadow-xs overflow-hidden font-sans">
          {/* Top Header Row with Segmented Tabs */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-5 sm:p-6">
            <div className="inline-flex items-center bg-[#E8F1EC]/60 border border-[#E1EFE5] p-1 rounded-xl gap-1 overflow-x-auto max-w-full">
              {["All Leaderboards", "Upcoming", "Ongoing", "Completed", "Cancelled"].map((status) => {
                const isSelected = statusFilter === (status === "All Leaderboards" ? "All Status" : status);
                return (
                  <button
                    key={status}
                    type="button"
                    onClick={() => {
                      setStatusFilter(status === "All Leaderboards" ? "All Status" : status);
                      setCurrentPage(1);
                    }}
                    className={cn(
                      "px-3.5 py-2 rounded-lg text-[14px] transition-all cursor-pointer whitespace-nowrap",
                      isSelected
                        ? "bg-white text-[#009A60] font-semibold shadow-xs"
                        : "text-[#475569] font-medium hover:text-[#0F172A]"
                    )}
                  >
                    {status}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Horizontal Divider Line */}
          <div className="border-b border-[#E1EFE5]" />

          {/* Filter & Search Controls Row */}
          <div className="p-4 sm:p-5 border-b border-[#E1EFE5] bg-[#F8FBF9] flex flex-col md:flex-row md:items-center justify-between gap-3">
            <div className="relative flex-1">
              <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-[#94A3B8] stroke-[2.2]" />
              <Input
                placeholder="Search tournament name..."
                className="pl-10 h-10 rounded-xl text-[15px] font-normal border-[#E1EFE5] bg-white text-[#0F172A] focus:bg-white placeholder:text-[#94A3B8] focus:border-[#009A60] focus:ring-2 focus:ring-[#009A60]/20 transition-all shadow-xs"
                value={searchQuery}
                onChange={(e) => {
                  setSearchQuery(e.target.value);
                  setCurrentPage(1);
                }}
              />
            </div>

            <div className="flex flex-wrap items-center gap-3">
              {!isOrganizer && (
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
              )}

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
                searchable={false}
              />
            </div>
          </div>

          {/* Data Table */}
          <div className="overflow-x-auto relative min-h-[400px]">
            <table className="w-full text-left border-collapse text-sm whitespace-nowrap">
              <thead>
                <tr className="text-[12px] font-medium text-[#94A3B8] uppercase tracking-[0.14em] bg-[#FAFCFB] border-b border-[#E1EFE5]/70">
                  <th className="pl-6 pr-4 py-4 font-medium">Tournament</th>
                  <th className="px-4 py-4 font-medium">Organizer</th>
                  <th className="px-4 py-4 font-medium">Dates</th>
                  <th className="px-4 py-4 font-medium">Format</th>
                  <th className="px-4 py-4 font-medium">Rounds</th>
                  <th className="px-4 py-4 font-medium">Status</th>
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
                          <Skeleton className="h-4 w-28 rounded" />
                        </div>
                      </td>
                      <td className="px-4 py-4"><Skeleton className="h-4 w-24 rounded" /></td>
                      <td className="px-4 py-4"><Skeleton className="h-4 w-20 rounded" /></td>
                      <td className="px-4 py-4"><Skeleton className="h-4 w-12 rounded" /></td>
                      <td className="px-4 py-4"><Skeleton className="h-6 w-20 rounded-full" /></td>
                      <td className="px-4 py-4 text-right pr-6">
                        <div className="flex items-center justify-end">
                          <Skeleton className="h-9 w-36 rounded-xl" />
                        </div>
                      </td>
                    </tr>
                  ))
                ) : filteredTournaments.length > 0 ? (
                  filteredTournaments.slice((currentPage - 1) * itemsPerPage, currentPage * itemsPerPage).map((t) => (
                    <tr key={t.id} className="hover:bg-[#F9FCFA] border-b border-[#E1EFE5]/50 transition-colors group cursor-pointer" onClick={() => openView(t)}>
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
                            <div className="flex items-center gap-2">
                              <span className="text-[16px] font-medium text-[#0F172A] leading-snug truncate" title={t.name}>{t.name}</span>
                              {t.statusKey === "ONGOING" && (
                                <span className="inline-flex items-center gap-1 bg-[#DC2626] text-white text-[10px] font-semibold px-2 py-0.5 rounded-full shadow-xs tracking-wide uppercase">
                                  <span className="w-1.5 h-1.5 rounded-full bg-white animate-pulse" />
                                  Live
                                </span>
                              )}
                            </div>
                            <span className="text-[12px] text-[#94A3B8] font-normal mt-0.5 truncate" title={t.courseName || t.clubName}>{t.courseName || t.clubName}</span>
                          </div>
                        </div>
                      </td>
                      <td className="px-4 py-4">
                        <div className="flex items-center gap-3">
                          {t.clubLogo ? (
                            <img src={t.clubLogo} alt={t.clubName} className="w-9 h-9 rounded-full object-contain p-1 bg-white shrink-0 border border-[#E1EFE5]" />
                          ) : (
                            <div className="w-9 h-9 rounded-full bg-[#E8F5ED] text-[#009A60] flex items-center justify-center text-[11px] font-semibold border border-[#E1EFE5] shrink-0 uppercase">
                              {t.clubName.split(' ').map((n: string) => n[0]).join('').substring(0, 2).toUpperCase()}
                            </div>
                          )}
                          <div className="flex flex-col min-w-0">
                            <span className="text-[14px] font-medium text-[#0F172A] leading-snug truncate">{t.clubName}</span>
                          </div>
                        </div>
                      </td>
                      <td className="px-4 py-4">
                        <span className="text-[14px] font-normal text-[#64748B] whitespace-nowrap">{t.dates}</span>
                      </td>
                      <td className="px-4 py-4">
                        <span className="text-[14px] font-medium text-[#0F172A] leading-snug">{t.format}</span>
                      </td>
                      <td className="px-4 py-4">
                        <span className="text-[15px] font-semibold text-[#0F172A] leading-snug">{t.rounds}</span>
                      </td>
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
                      <td className="px-4 py-4 text-right pr-6">
                        <div className="flex items-center justify-end">
                          <button
                            onClick={(e) => {
                              e.stopPropagation();
                              openView(t);
                            }}
                            className="h-9 px-3.5 inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#009A60] hover:bg-[#008754] text-white text-[14px] font-medium leading-none whitespace-nowrap shadow-md shadow-[#009A60]/20 transition-colors cursor-pointer"
                          >
                            <Eye className="w-3.5 h-3.5" />
                            <span>View Leaderboard</span>
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))
                ) : (
                  <tr>
                    <td colSpan={7} className="px-6 py-20 text-center">
                      <EmptyState
                        icon={Trophy}
                        title="No leaderboards found"
                        description="Try adjusting your filters or search query to find what you're looking for."
                      />
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>

          {/* Pagination Footer */}
          <div className="px-6 py-4 border-t border-[#E1EFE5] bg-[#FAFCFB] flex flex-col sm:flex-row items-center justify-between gap-3">
            <p className="text-[13px] text-[#64748B] font-normal">
              Showing <strong className="text-[#0F172A] font-semibold">{filteredTournaments.length > 0 ? (currentPage - 1) * itemsPerPage + 1 : 0}</strong> to{" "}
              <strong className="text-[#0F172A] font-semibold">{Math.min(currentPage * itemsPerPage, filteredTournaments.length)}</strong> of <strong className="text-[#0F172A] font-semibold">{filteredTournaments.length}</strong> tournaments
            </p>
            <Pagination
              currentPage={currentPage}
              totalPages={Math.max(1, totalPages)}
              onPageChange={setCurrentPage}
            />
          </div>
        </div>
      </div>
    </div>
  );
}
