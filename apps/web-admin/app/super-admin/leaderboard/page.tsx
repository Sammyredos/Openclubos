"use client";

import React, { useState, useEffect, useSyncExternalStore, useMemo } from "react";
import { useDebounce } from "@/hooks/use-debounce";
import { useRouter } from "next/navigation";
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
import { cn, formatWithCommas } from "@/lib/utils";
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
  ONGOING: { label: "Ongoing", color: "#3b82f6", badge: "bg-blue-50 text-blue-600" },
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

export default function LeaderboardDirectoryPage() {
  const router = useRouter();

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
    setLoading(true);
    getTournaments()
      .then((data) => {
        setTournaments(Array.isArray(data) ? data : []);
        setError(null);
      })
      .catch((err) => {
        console.error(err);
        setError("Failed to load tournaments");
      })
      .finally(() => setLoading(false));
  }, []);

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
        format: t.format || "Stroke Play",
        rounds: getCurrentRound(t.startDate, t.endDate),
        lastUpdated: t.updatedAt ? new Date(t.updatedAt).toLocaleDateString() : new Date(t.createdAt).toLocaleDateString()
      }));
  }, [tournaments, debouncedSearchQuery, clubFilter, statusFilter, yearFilter, monthFilter]);

  const totalPages = Math.ceil(filteredTournaments.length / itemsPerPage);

  const openView = (t: TournamentRow) => {
    router.push(`/super-admin/leaderboard/${t.id}`);
  };

  return (
    <div className="space-y-8 w-full max-w-full px-2 pb-10 font-sans mt-4">
      <div className="w-full">
        {/* Main Table Card */}
        <div className="bg-white rounded-2xl border border-slate-200/80 shadow-2xs overflow-hidden">
          {/* Top Header Row with Segmented Tabs */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-5 sm:p-6 border-b border-slate-100">
            <div className="inline-flex items-center bg-[#f5faf6] border border-[#e1efe5] p-1.5 rounded-2xl gap-1 overflow-x-auto max-w-full">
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
                      "px-4 py-2 rounded-xl text-[14px] font-semibold transition-all cursor-pointer whitespace-nowrap",
                      isSelected
                        ? "bg-white text-emerald-700 shadow-2xs border border-emerald-100/70"
                        : "text-slate-500 hover:text-slate-900 font-medium border border-transparent"
                    )}
                  >
                    {status}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Filter & Search Controls Row */}
          <div className="p-4 sm:p-5 border-b border-[#e1efe5] bg-[#f5faf6] flex flex-col md:flex-row md:items-center justify-between gap-3">
            <div className="relative flex-1">
              <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-500 stroke-[2.2]" />
              <Input
                placeholder="Search tournament name..."
                className="pl-10 h-11 rounded-xl text-[14px] font-semibold border-[#e1efe5] bg-white text-slate-900 focus:bg-white placeholder:text-slate-400 placeholder:font-semibold focus:border-[#009A60] focus:ring-2 focus:ring-[#009A60]/20 transition-all shadow-2xs"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
              />
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <SearchableSelect
                value={clubFilter}
                onValueChange={(v) => setClubFilter(v)}
                options={["All Organizers", ...uniqueClubs].map((v) => ({ value: v, label: v }))}
                className="min-w-[180px]"
                triggerClassName="h-11 rounded-xl bg-white border-[#e1efe5] text-slate-800 font-semibold text-[14px] shadow-2xs"
                placeholder="All Organizers"
              />
              
              <SearchableSelect
                value={monthFilter}
                onValueChange={(v) => setMonthFilter(v)}
                options={["All Months", ...uniqueMonths].map((v) => ({ value: v, label: v }))}
                className="min-w-[150px]"
                triggerClassName="h-11 rounded-xl bg-white border-[#e1efe5] text-slate-800 font-semibold text-[14px] shadow-2xs"
                placeholder="All Months"
              />
              
              <SearchableSelect
                value={yearFilter}
                onValueChange={(v) => setYearFilter(v)}
                options={["All Years", ...uniqueYears].map((v) => ({ value: v, label: v }))}
                className="min-w-[130px]"
                triggerClassName="h-11 rounded-xl bg-white border-[#e1efe5] text-slate-800 font-semibold text-[14px] shadow-2xs"
                placeholder="All Years"
                searchable={false}
              />
            </div>
          </div>

          {/* Table */}
          <div className="w-full overflow-x-auto min-h-[400px]">
            <table className="w-full text-left border-collapse text-sm whitespace-nowrap">
              <thead>
                <tr className="border-b border-slate-100 bg-white text-[11px] font-bold text-slate-400 uppercase tracking-wider">
                  <th className="pl-6 pr-4 py-4">Tournament</th>
                  <th className="px-4 py-4">Organizer</th>
                  <th className="px-4 py-4">Dates</th>
                  <th className="px-4 py-4">Format</th>
                  <th className="px-4 py-4">Rounds</th>
                  <th className="px-4 py-4">Status</th>
                  <th className="px-4 py-4 text-right pr-6">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {error ? (
                  <tr>
                    <td colSpan={7} className="px-6 py-12 text-center text-red-500 font-normal text-[13px]">
                      {error}
                    </td>
                  </tr>
                ) : loading ? (
                  Array.from({ length: 5 }).map((_, i) => (
                    <tr key={i} className="hover:bg-slate-50/50 transition-colors">
                      <td className="pl-6 pr-4 py-4.5">
                        <div className="flex items-center gap-3.5">
                          <Skeleton className="w-10 h-10 rounded-full shrink-0" />
                          <div className="space-y-1.5">
                            <Skeleton className="h-4 w-32 rounded" />
                            <Skeleton className="h-3 w-24 rounded" />
                          </div>
                        </div>
                      </td>
                      <td className="px-4 py-4.5">
                        <div className="flex items-center gap-3">
                          <Skeleton className="w-8 h-8 rounded-full shrink-0" />
                          <Skeleton className="h-4 w-28 rounded" />
                        </div>
                      </td>
                      <td className="px-4 py-4.5"><Skeleton className="h-4 w-24 rounded" /></td>
                      <td className="px-4 py-4.5"><Skeleton className="h-4 w-20 rounded" /></td>
                      <td className="px-4 py-4.5"><Skeleton className="h-4 w-12 rounded" /></td>
                      <td className="px-4 py-4.5"><Skeleton className="h-6 w-20 rounded-full" /></td>
                      <td className="px-4 py-4.5 text-right pr-6">
                        <div className="flex items-center justify-end">
                          <Skeleton className="h-8 w-32 rounded-lg" />
                        </div>
                      </td>
                    </tr>
                  ))
                ) : filteredTournaments.length > 0 ? (
                  filteredTournaments.slice((currentPage - 1) * itemsPerPage, currentPage * itemsPerPage).map((t) => (
                    <tr key={t.id} className="hover:bg-slate-50/70 transition-colors group cursor-pointer" onClick={() => openView(t)}>
                      <td className="pl-6 pr-4 py-4.5">
                        <div className="flex items-center gap-3.5 min-w-[220px]">
                          {t.courseCoverImage ? (
                            <img src={t.courseCoverImage} alt={t.name} className="w-10 h-10 rounded-full object-cover shrink-0 border border-[#e1efe5] shadow-2xs group-hover:scale-105 transition-transform" />
                          ) : t.clubLogo ? (
                            <img src={t.clubLogo} alt={t.name} className="w-10 h-10 rounded-full object-cover shrink-0 border border-[#e1efe5] shadow-2xs group-hover:scale-105 transition-transform" />
                          ) : (
                            <div className="w-10 h-10 rounded-full bg-[#EAF7EE] text-[#009A60] flex items-center justify-center shrink-0 border border-[#C6F0DB] font-semibold text-[13px] shadow-2xs group-hover:scale-105 transition-transform">
                              {t.courseName?.split(" ").map(n => n[0]).join("").substring(0, 2).toUpperCase() || "OG"}
                            </div>
                          )}
                          <div className="flex flex-col min-w-0">
                            <div className="flex items-center gap-2">
                              <span className="text-sm font-semibold text-slate-900 leading-snug truncate" title={t.name}>{t.name}</span>
                              {t.statusKey === "ONGOING" && (
                                <span className="inline-flex items-center bg-[#009A60] text-white text-[10px] font-semibold px-1.5 py-0.5 rounded shadow-2xs tracking-wide">Live</span>
                              )}
                            </div>
                            <span className="text-xs text-slate-400 font-normal mt-0.5 truncate" title={t.courseName || t.clubName}>{t.courseName || t.clubName}</span>
                          </div>
                        </div>
                      </td>
                      <td className="px-4 py-4.5">
                        <div className="flex items-center gap-3">
                          {t.clubLogo ? (
                            <img src={t.clubLogo} alt={t.courseName} className="w-9 h-9 rounded-full object-cover shrink-0 border border-[#e1efe5]" />
                          ) : (
                            <div className="w-9 h-9 rounded-full bg-[#EAF7EE] text-[#009A60] flex items-center justify-center text-xs font-semibold border border-[#C6F0DB] shrink-0 uppercase">
                              {t.clubName.split(' ').map((n: string) => n[0]).join('').substring(0, 2).toUpperCase()}
                            </div>
                          )}
                          <div className="flex flex-col min-w-0">
                            <span className="text-sm font-semibold text-slate-800 leading-snug truncate">{t.clubName}</span>
                          </div>
                        </div>
                      </td>
                      <td className="px-4 py-4.5">
                        <span className="text-xs sm:text-sm text-slate-600 font-medium whitespace-nowrap">{t.dates}</span>
                      </td>
                      <td className="px-4 py-4.5">
                        <span className="text-sm font-semibold text-slate-700 leading-snug">{t.format}</span>
                      </td>
                      <td className="px-4 py-4.5">
                        <span className="text-sm font-semibold text-slate-900 leading-snug">{t.rounds}</span>
                      </td>
                      <td className="px-4 py-4.5">
                        <span className={cn(
                          "inline-flex items-center gap-1.5 text-[11px] font-semibold px-2.5 py-1 rounded-full whitespace-nowrap uppercase border",
                          t.statusKey === "ONGOING" || t.statusKey === "REGISTRATION_OPEN"
                            ? "bg-[#EAF7EE] text-[#009A60] border-[#C6F0DB]"
                            : t.statusKey === "COMPLETED"
                            ? "bg-blue-50 text-blue-600 border-blue-200"
                            : t.statusKey === "CANCELLED"
                            ? "bg-rose-50 text-rose-600 border-rose-200"
                            : "bg-slate-50 text-slate-600 border-slate-200"
                        )}>
                          <span className={cn(
                            "w-1.5 h-1.5 rounded-full",
                            t.statusKey === "ONGOING" || t.statusKey === "REGISTRATION_OPEN"
                              ? "bg-[#009A60]"
                              : t.statusKey === "COMPLETED"
                              ? "bg-blue-500"
                              : t.statusKey === "CANCELLED"
                              ? "bg-rose-500"
                              : "bg-slate-400"
                          )} />
                          {t.status}
                        </span>
                      </td>
                      <td className="px-4 py-4.5 text-right pr-6">
                        <div className="flex items-center justify-end">
                          <button
                            onClick={(e) => {
                              e.stopPropagation();
                              openView(t);
                            }}
                            className="h-8 px-3.5 inline-flex items-center justify-center gap-1.5 rounded-lg bg-[#009A60] hover:bg-[#008753] text-white text-xs font-semibold shadow-2xs transition-all cursor-pointer active:scale-95"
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
          <div className="px-6 py-4 border-t border-slate-100 flex flex-col sm:flex-row items-center justify-between gap-3">
            <p className="text-xs sm:text-sm text-slate-500 font-medium">
              Showing <strong className="text-slate-800 font-semibold">{filteredTournaments.length > 0 ? (currentPage - 1) * itemsPerPage + 1 : 0}</strong> to{" "}
              <strong className="text-slate-800 font-semibold">{Math.min(currentPage * itemsPerPage, filteredTournaments.length)}</strong> of <strong className="text-slate-800 font-semibold">{filteredTournaments.length}</strong> tournaments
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
