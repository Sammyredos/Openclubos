"use client";

import { useState, useEffect, useSyncExternalStore, useCallback, useMemo, type ElementType } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Building2,
  Users,
  Trophy,
  CreditCard,
  TrendingUp,
  AlertTriangle,
  CheckCircle2,
  Wallet,
  RotateCw,
  User,
  Users2,
  ArrowUpRight,
  Mountain,
  MapPin,
  Settings,
  ExternalLink,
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
  UserPlus,
  Clock,
  Ban,
  Trash2,
  Download,
} from "lucide-react";
import {
  LineChart,
  AreaChart,
  Area,
  BarChart,
  Bar,
  PieChart,
  Pie,
  Cell,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
} from "recharts";
import { StatCard } from "@/components/dashboard/stat-card";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { cn, formatCurrency, formatNumber, formatWithCommas, subscribeAdminEvents, formatDateRange, formatTournamentFee } from "@/lib/utils";
import { getAuthToken } from "@/lib/api/auth";
import { SearchableSelect } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { FloatingMenu } from "@/components/ui/floating-menu";
import { getTournaments, type Tournament } from "@/lib/api/tournaments";
import { exportToCsv } from "@/lib/export";
import { toast } from "sonner";

const API_BASE = process.env.NEXT_PUBLIC_API_URL || "/api";

function timeAgo(iso: string) {
  const ts = new Date(iso).getTime();
  if (Number.isNaN(ts)) return "—";
  const diffMinutes = Math.floor((Date.now() - ts) / 60000);
  if (diffMinutes < 0) {
    const m = Math.abs(diffMinutes);
    if (m < 1) return "just now";
    if (m < 60) return `${m}m ago`;
    const h = Math.floor(m / 60);
    if (h < 24) return `${h}h ago`;
    const d = Math.floor(h / 24);
    return `${d}d ago`;
  }

  const absMinutes = diffMinutes;
  if (absMinutes < 1) return "just now";
  if (absMinutes < 60) return `${absMinutes}m ago`;

  const absHours = Math.floor(absMinutes / 60);
  if (absHours < 24) return `${absHours}h ago`;

  const absDays = Math.floor(absHours / 24);
  return `${absDays}d ago`;
}

type DashboardStats = {
  totalClubs?: number;
  activeClubs?: number;
  totalMembers?: number;
  activeTournaments?: number;
  totalRevenue?: number;
  totalCourses?: number;
  pendingPayments?: number;
  pendingAmount?: number;
  clubsGrowth?: string;
  activeClubsPercent?: string;
  membersGrowth?: string;
  tournamentsGrowth?: string;
  revenueGrowth?: string;
  menCount?: number;
  womenCount?: number;
  subscriptionRevenue?: number;
  systemHealth?: {
    api?: string;
    database?: string;
    redis?: string;
    workers?: string;
    latency?: string;
    uptime?: string;
  };
};

type ActivityRecord = { title: string; subtitle: string; time: string };

type SubscriptionClub = {
  id: string;
  name: string;
  logo: string;
  plan: string;
  status: "Active" | "Inactive";
  yearlyFee: number;
};

type PerformingClub = {
  id: string;
  name: string;
  logo: string;
  status: string;
  statusType: "success" | "warning" | "danger";
  progress: number;
  revenue?: number;
  registrations?: number;
  tournaments?: number;
};

type RevenuePoint = { month: string; amount: number };
type GrowthPoint = { month: string; count: number };
type TopLocation = { state: string; count: number };
type ClubListItem = {
  id: string;
  name: string;
  plan?: string | null;
  status?: string | null;
  createdAt?: string | null;
};

export default function SuperAdminDashboard() {
  const router = useRouter();
  const isMounted = useSyncExternalStore(
    () => () => { },
    () => true,
    () => false,
  );
  const [stats, setStats] = useState<DashboardStats | null>(null);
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

  const [recentActivity, setRecentActivity] = useState<ActivityRecord[]>([]);
  const [alerts, setAlerts] = useState<Array<{ type: "danger" | "warning" | "success"; title: string; subtitle: string; time: string }>>([]);
  const [performingClubs, setPerformingClubs] = useState<PerformingClub[]>([]);
  const [subscriptionClubs, setSubscriptionClubs] = useState<SubscriptionClub[]>([]);
  const [revenueData, setRevenueData] = useState<RevenuePoint[]>([]);
  const [growthData, setGrowthData] = useState<GrowthPoint[]>([]);
  const [ageDemographicsData, setAgeDemographicsData] = useState<Array<{ age: string, men: number, women: number }>>([]);
  const [clubsList, setClubsList] = useState<ClubListItem[]>([]);
  const [topLocations, setTopLocations] = useState<TopLocation[]>([]);
  const [loading, setLoading] = useState(true);
  const [locationsLoading, setLocationsLoading] = useState(false);
  const [statsLoading, setStatsLoading] = useState(false);
  const [activityLoading, setActivityLoading] = useState(false);
  const [topClubsLoading, setTopClubsLoading] = useState(false);
  const [revenueLoading, setRevenueLoading] = useState(false);
  const [growthLoading, setGrowthLoading] = useState(false);
  const [ageLoading, setAgeLoading] = useState(false);
  const [subsLoading, setSubsLoading] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const [revenueRange, setRevenueRange] = useState("This Year");
  const [growthRange, setGrowthRange] = useState("This Year");
  const [topClubsRange, setTopClubsRange] = useState("This Month");
  const [topSubsRange, setTopSubsRange] = useState("All Time");
  const [ageDemographicsFilter, setAgeDemographicsFilter] = useState<"All" | "Men" | "Women">("All");
  const [realTimeLatency, setRealTimeLatency] = useState<string>('--');

  const getHeaders = useCallback(() => {
    setAuthError(null);
    return {};
  }, []);

  const getFetchOptions = useCallback((headers: any) => {
    return { headers, credentials: 'include' as RequestCredentials };
  }, []);

  const computeTopSubs = useCallback((items: ClubListItem[], range: string) => {
    const now = new Date();
    const rangeBounds = (() => {
      const normalized = range.trim().toLowerCase();
      if (normalized === "all time" || normalized === "all-time" || normalized === "all_time") return null;
      const startThisMonth = new Date(now.getFullYear(), now.getMonth(), 1).getTime();
      const startNextMonth = new Date(now.getFullYear(), now.getMonth() + 1, 1).getTime();
      const startLastMonth = new Date(now.getFullYear(), now.getMonth() - 1, 1).getTime();
      const start3Months = new Date(now.getFullYear(), now.getMonth() - 2, 1).getTime();
      const start6Months = new Date(now.getFullYear(), now.getMonth() - 5, 1).getTime();
      if (normalized === "this month") return { start: startThisMonth, end: startNextMonth };
      if (normalized === "last month") return { start: startLastMonth, end: startThisMonth };
      if (normalized === "3 months" || normalized === "last 3 months") return { start: start3Months, end: startNextMonth };
      if (normalized === "6 months" || normalized === "last 6 months") return { start: start6Months, end: startNextMonth };
      return null;
    })();

    const filtered = rangeBounds
      ? items.filter((c) => {
        if (!c.createdAt) return true;
        const ts = new Date(c.createdAt).getTime();
        if (Number.isNaN(ts)) return true;
        return ts >= rangeBounds.start && ts < rangeBounds.end;
      })
      : items;

    return filtered
      .slice()
      .sort((a, b) => {
        if (a.plan === "PRO" && b.plan !== "PRO") return -1;
        if (a.plan !== "PRO" && b.plan === "PRO") return 1;
        return 0;
      })
      .slice(0, 5)
      .map((c) => {
        const status: SubscriptionClub["status"] = c.status === "ACTIVE" ? "Active" : "Inactive";
        return {
          id: String(c.id),
          name: String(c.name),
          logo: `https://api.dicebear.com/7.x/initials/svg?seed=${encodeURIComponent(String(c.name))}`,
          plan: c.plan === "PRO" ? "Pro Plan" : "Basic Plan",
          status,
          yearlyFee: c.plan === "PRO" ? 150000 : 50000,
        };
      });
  }, []);

  const fetchStatsAndActivityAndClubsList = useCallback(async () => {
    const headers = getHeaders();
    if (!headers) return;
    setStatsLoading(true);
    setActivityLoading(true);
    setSubsLoading(true);
    setLocationsLoading(true);
    try {
      const options = getFetchOptions(headers);
      const [statsRes, activityRes, clubsListRes, locationsRes] = await Promise.all([
        fetch(`${API_BASE}/super-admin/dashboard/stats`, options),
        fetch(`${API_BASE}/super-admin/dashboard/activity`, options),
        fetch(`${API_BASE}/organizers`, options),
        fetch(`${API_BASE}/super-admin/dashboard/top-locations`, options),
      ]);

      if (statsRes.status === 401 || statsRes.status === 403) {
        setAuthError("Session expired. Please login again.");
        setStats(null);
        return;
      }
      if (!statsRes.ok) {
        const error = await statsRes.json().catch(() => ({}));
        setAuthError(error.message || "Failed to load dashboard stats");
        setStats(null);
        return;
      }
      setStats((await statsRes.json()) as DashboardStats);

      if (activityRes.ok) setRecentActivity((await activityRes.json()) as ActivityRecord[]);

      if (clubsListRes.ok) {
        const clubsData: unknown = await clubsListRes.json();
        const items: ClubListItem[] = Array.isArray(clubsData)
          ? (clubsData as ClubListItem[])
          : clubsData &&
            typeof clubsData === "object" &&
            "items" in clubsData &&
            Array.isArray((clubsData as { items?: unknown }).items)
            ? ((clubsData as { items: unknown }).items as ClubListItem[])
            : [];
        setClubsList(items);
        setSubscriptionClubs(computeTopSubs(items, topSubsRange));
      }

      if (locationsRes.ok) {
        setTopLocations(await locationsRes.json());
      }
    } catch {
      setAuthError("Failed to load dashboard data");
    } finally {
      setStatsLoading(false);
      setActivityLoading(false);
      setSubsLoading(false);
      setLocationsLoading(false);
      if (loading) setLoading(false);
    }
  }, [computeTopSubs, getHeaders, topSubsRange]);

  const fetchRevenueTrend = useCallback(async (range: string) => {
    const headers = getHeaders();
    setRevenueLoading(true);
    try {
      const options = getFetchOptions(headers);
      const res = await fetch(`${API_BASE}/super-admin/dashboard/chart-data?range=${encodeURIComponent(range)}`, options);
      if (res.ok) {
        const data = await res.json();
        setRevenueData(data.revenueData);
      }
    } finally {
      setRevenueLoading(false);
    }
  }, [getFetchOptions, getHeaders]);

  const fetchClubGrowth = useCallback(async (range: string) => {
    const headers = getHeaders();
    setGrowthLoading(true);
    try {
      const now = new Date();
      const growthYear = range === "Last Year" ? now.getFullYear() - 1 : now.getFullYear();
      const options = getFetchOptions(headers);
      const res = await fetch(`${API_BASE}/super-admin/dashboard/organizer-growth?year=${growthYear}`, options);
      if (res.ok) setGrowthData((await res.json()) as GrowthPoint[]);
    } finally {
      setGrowthLoading(false);
    }
  }, [getFetchOptions, getHeaders]);

  const fetchAgeDemographics = useCallback(async () => {
    const headers = getHeaders();
    setAgeLoading(true);
    try {
      const options = getFetchOptions(headers);
      const res = await fetch(`${API_BASE}/super-admin/dashboard/age-demographics`, options);
      if (res.ok) setAgeDemographicsData(await res.json());
    } finally {
      setAgeLoading(false);
    }
  }, [getFetchOptions, getHeaders]);

  const fetchTopClubs = useCallback(async (range: string) => {
    const headers = getHeaders();
    setTopClubsLoading(true);
    try {
      const url = `${API_BASE}/super-admin/dashboard/top-organizers?range=${encodeURIComponent(range)}`;
      const options = getFetchOptions(headers);
      const res = await fetch(url, options);
      if (res.ok) setPerformingClubs((await res.json()) as PerformingClub[]);
    } finally {
      setTopClubsLoading(false);
    }
  }, [getFetchOptions, getHeaders]);

  const fetchDashboardTournaments = useCallback(async () => {
    setTournamentsLoading(true);
    try {
      const list = await getTournaments({ take: 10 });
      setTournaments(Array.isArray(list) ? list : []);
    } catch (err) {
      console.error("Failed to load dashboard tournaments:", err);
    } finally {
      setTournamentsLoading(false);
    }
  }, []);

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

  useEffect(() => {
    let cancelled = false;
    const id = window.setTimeout(() => {
      if (cancelled) return;
      (async () => {
        setLoading(true);
        try {
          await Promise.all([
            fetchStatsAndActivityAndClubsList(),
            fetchDashboardTournaments(),
            fetchRevenueTrend(revenueRange),
            fetchClubGrowth(growthRange),
            fetchTopClubs(topClubsRange),
            fetchAgeDemographics(),
          ]);
        } finally {
          setLoading(false);
        }
      })();
    }, 0);
    const unsubscribe = subscribeAdminEvents((evt) => {
      if (evt.type !== "organizers-changed" && evt.type !== "tournaments-changed") return;
      if (cancelled) return;
      fetchStatsAndActivityAndClubsList();
      fetchDashboardTournaments();
      fetchTopClubs(topClubsRange);
    });
    function onFocus() {
      if (cancelled) return;
      fetchStatsAndActivityAndClubsList();
      fetchDashboardTournaments();
    }
    window.addEventListener("focus", onFocus);
    return () => {
      cancelled = true;
      window.clearTimeout(id);
      unsubscribe();
      window.removeEventListener("focus", onFocus);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [fetchClubGrowth, fetchRevenueTrend, fetchStatsAndActivityAndClubsList, fetchTopClubs]);

  useEffect(() => {
    if (!isMounted) return;
    if (loading) return;
    const id = window.setTimeout(() => {
      fetchRevenueTrend(revenueRange);
    }, 0);
    return () => window.clearTimeout(id);
  }, [fetchRevenueTrend, isMounted, loading, revenueRange]);

  useEffect(() => {
    if (!isMounted) return;
    if (loading) return;
    const id = window.setTimeout(() => {
      fetchClubGrowth(growthRange);
    }, 0);
    return () => window.clearTimeout(id);
  }, [fetchClubGrowth, growthRange, isMounted, loading]);

  useEffect(() => {
    if (!isMounted) return;
    if (loading) return;
    const id = window.setTimeout(() => {
      fetchTopClubs(topClubsRange);
    }, 0);
    return () => window.clearTimeout(id);
  }, [fetchTopClubs, isMounted, loading, topClubsRange]);

  useEffect(() => {
    if (!isMounted) return;
    if (loading) return;
    const id = window.setTimeout(() => {
      setSubscriptionClubs(computeTopSubs(clubsList, topSubsRange));
    }, 0);
    return () => window.clearTimeout(id);
  }, [clubsList, computeTopSubs, isMounted, loading, topSubsRange]);

  const [moduleHealth, setModuleHealth] = useState<{
    overallStatus: "HEALTHY" | "DEGRADED" | "DOWN";
    healthyCount: number;
    degradedCount: number;
    downCount: number;
    totalCount: number;
    avgLatencyMs: number;
    modules?: Array<{ id: string; name: string; status: string }>;
  } | null>(null);

  useEffect(() => {
    if (!isMounted) return;
    let interval: number;
    const ping = async () => {
      if (document.hidden) return;
      const start = performance.now();
      try {
        await fetch(`${API_BASE}/health/ping`, { method: "GET" });
        const end = performance.now();
        setRealTimeLatency(`${Math.round(end - start)}ms`);
      } catch (e) {
        setRealTimeLatency("error");
      }
    };
    const fetchModuleHealth = async () => {
      if (document.hidden) return;
      const token = getAuthToken();
      const headers: Record<string, string> = {};
      if (token) headers.Authorization = `Bearer ${token}`;
      try {
        const res = await fetch(`${API_BASE}/health/modules`, {
          headers,
          credentials: "include",
          cache: "no-store",
        });
        if (res.ok) {
          setModuleHealth(await res.json());
        }
      } catch {
        // Non-blocking
      }
    };
    ping();
    fetchModuleHealth();
    interval = window.setInterval(() => {
      if (typeof document !== "undefined" && document.hidden) return;
      ping();
    }, 60000);
    const modInterval = window.setInterval(() => {
      if (typeof document !== "undefined" && document.hidden) return;
      fetchModuleHealth();
    }, 60000);
    return () => {
      window.clearInterval(interval);
      window.clearInterval(modInterval);
    };
  }, [isMounted]);

  if (!isMounted || (loading && !stats)) {
    return <DashboardSkeleton />;
  }

  return (
    <div className="space-y-8 w-full max-w-full pb-10">

      {authError && (
        <div className="rounded-xl border border-red-100 bg-red-50 px-4 py-3 text-[13px] font-normal text-red-700">
          {authError}
        </div>
      )}

      {moduleHealth && (moduleHealth.downCount > 0 || moduleHealth.degradedCount > 0) && (
        <div
          className={`rounded-2xl border px-5 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
            moduleHealth.downCount > 0
              ? "border-rose-200 bg-rose-50 text-rose-700"
              : "border-amber-200 bg-amber-50 text-amber-800"
          }`}
        >
          <div className="flex items-center gap-3">
            <AlertTriangle className="w-5 h-5 shrink-0" />
            <div className="text-[14px]">
              <span className="font-semibold">
                {moduleHealth.downCount > 0
                  ? `System Alert: ${moduleHealth.downCount} module${moduleHealth.downCount > 1 ? "s" : ""} down`
                  : `System Notice: ${moduleHealth.degradedCount} module${moduleHealth.degradedCount > 1 ? "s" : ""} degraded`}
              </span>
              <span className="ml-2 text-[13px] opacity-90">
                ({moduleHealth.healthyCount}/{moduleHealth.totalCount} modules healthy)
              </span>
            </div>
          </div>
          <Link
            href="/super-admin/system"
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white border border-current/20 text-[13px] font-medium no-underline hover:opacity-90 shrink-0"
          >
            Inspect System Health
            <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </div>
      )}
      {/* Stat Cards Strip */}
      <div className="w-full bg-white rounded-2xl border border-[#E1EFE5] shadow-xs overflow-x-auto">
        <div className="grid grid-cols-2 xl:grid-cols-5 divide-x divide-[#E1EFE5]/70 min-w-[900px]">
          {/* Stat 1: Total Revenue */}
          <div className="p-5 flex flex-col">
            <div className="flex items-center gap-2">
              <span className="text-[13px] font-medium text-[#64748B]">Total Revenue for Organizers</span>
              {stats?.revenueGrowth?.startsWith('-') ? (
                <span className="px-1.5 py-0.5 bg-rose-50 text-rose-500 rounded-md text-[11px] font-semibold">
                  ▼ {stats.revenueGrowth.replace('-', '')}
                </span>
              ) : (
                <span className="px-1.5 py-0.5 bg-[#E8F5ED] text-[#009A60] rounded-md text-[11px] font-semibold">
                  ▲ {stats?.revenueGrowth || "0.0%"}
                </span>
              )}
            </div>
            <div className="text-3xl font-semibold mt-3 text-[#009A60]">
              {stats?.totalRevenue != null ? `₦${formatNumber(stats.totalRevenue)}` : "₦0"}
            </div>
            <div className="text-[12px] text-[#94A3B8] mt-1 font-normal">All Time</div>
          </div>

          {/* Stat 2: Total Organizers */}
          <div className="p-5 flex flex-col">
            <div className="flex items-center gap-2">
              <span className="text-[13px] font-medium text-[#64748B]">Total Organizers</span>
              {stats?.clubsGrowth?.startsWith('-') ? (
                <span className="px-1.5 py-0.5 bg-rose-50 text-rose-500 rounded-md text-[11px] font-semibold">
                  ▼ {stats.clubsGrowth.replace('-', '')}
                </span>
              ) : (
                <span className="px-1.5 py-0.5 bg-[#E8F5ED] text-[#009A60] rounded-md text-[11px] font-semibold">
                  ▲ {stats?.clubsGrowth || "0.0%"}
                </span>
              )}
            </div>
            <div className="text-3xl font-semibold mt-3 text-[#009A60]">
              {formatNumber(stats?.totalClubs || 0)}
            </div>
            <div className="text-[12px] text-[#94A3B8] mt-1 font-normal">Across Africa</div>
          </div>

          {/* Stat 3: Total Users */}
          <div className="p-5 flex flex-col">
            <div className="flex items-center gap-2">
              <span className="text-[13px] font-medium text-[#64748B]">Total Users</span>
              {stats?.membersGrowth?.startsWith('-') ? (
                <span className="px-1.5 py-0.5 bg-rose-50 text-rose-500 rounded-md text-[11px] font-semibold">
                  ▼ {stats.membersGrowth.replace('-', '')}
                </span>
              ) : (
                <span className="px-1.5 py-0.5 bg-[#E8F5ED] text-[#009A60] rounded-md text-[11px] font-semibold">
                  ▲ {stats?.membersGrowth || "0.0%"}
                </span>
              )}
            </div>
            <div className="text-3xl font-semibold mt-3 text-[#009A60]">
              {formatNumber(stats?.totalMembers || 0)}
            </div>
            <div className="text-[12px] text-[#94A3B8] mt-1 font-normal">Active Members</div>
          </div>

          {/* Stat 4: Active Tournaments */}
          <div className="p-5 flex flex-col">
            <div className="flex items-center gap-2">
              <span className="text-[13px] font-medium text-[#64748B]">Active Tournaments</span>
              {stats?.tournamentsGrowth?.startsWith('-') ? (
                <span className="px-1.5 py-0.5 bg-rose-50 text-rose-500 rounded-md text-[11px] font-semibold">
                  ▼ {stats.tournamentsGrowth.replace('-', '')}
                </span>
              ) : (
                <span className="px-1.5 py-0.5 bg-[#E8F5ED] text-[#009A60] rounded-md text-[11px] font-semibold">
                  ▲ {stats?.tournamentsGrowth || "0.0%"}
                </span>
              )}
            </div>
            <div className="text-3xl font-semibold mt-3 text-[#009A60]">
              {formatNumber(stats?.activeTournaments || 0)}
            </div>
            <div className="text-[12px] text-[#94A3B8] mt-1 font-normal">Ongoing Events</div>
          </div>

          {/* Stat 5: Platform Revenue */}
          <div className="p-5 flex flex-col">
            <div className="flex items-center gap-2">
              <span className="text-[13px] font-medium text-[#64748B]">Platform Revenue</span>
            </div>
            <div className="text-3xl font-semibold mt-3 text-[#009A60]">
              {stats?.subscriptionRevenue != null ? `₦${formatNumber(stats.subscriptionRevenue)}` : "₦0"}
            </div>
            <div className="text-[12px] text-[#94A3B8] mt-1 font-normal">Subscription Revenue</div>
          </div>
        </div>
      </div>
      {/* Tournaments Card Container */}
      <div className="bg-white rounded-3xl border border-[#E1EFE5] shadow-sm overflow-hidden">
        {/* Toolbar Header Area */}
        <div className="p-6 border-b border-[#E1EFE5]/70 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div>
            <h2 className="text-[16px] font-semibold text-[#0F172A]">Tournaments</h2>
            <p className="text-[14px] font-normal text-[#64748B] mt-0.5">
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
                      "px-3.5 py-2 rounded-lg text-[14px] transition-all cursor-pointer whitespace-nowrap",
                      isSelected
                        ? "bg-white text-[#009A60] font-semibold shadow-xs"
                        : "text-[#475569] font-medium hover:text-[#0F172A]"
                    )}
                  >
                    {tab}
                  </button>
                );
              })}
            </div>
            <Link
              href="/super-admin/tournaments/create"
              className="px-5 py-2.5 rounded-xl bg-[#009A60] hover:bg-[#008754] text-white text-[14px] font-medium shadow-lg shadow-[#009A60]/25 flex items-center gap-2 transition-colors no-underline"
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
              <tr className="text-[12px] font-medium text-[#94A3B8] uppercase tracking-[0.14em] bg-[#FAFCFB] border-b border-[#E1EFE5]/60">
                <th className="px-6 py-4 font-medium">Tournament</th>
                <th className="px-6 py-4 font-medium">Organizer</th>
                <th className="px-6 py-4 font-medium">Dates</th>
                <th className="px-6 py-4 font-medium">Players</th>
                <th className="px-6 py-4 font-medium">Status</th>
                <th className="px-6 py-4 font-medium">Entry Fee</th>
                <th className="px-6 py-4 font-medium text-right">Manage</th>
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
                  const orgName = t.club?.name || "OpenClub";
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
                            <img src={t.course.coverImage} alt={t.name} className="w-10 h-10 rounded-full object-contain p-1 bg-white shrink-0 border border-[#E1EFE5] shadow-xs" />
                          ) : t.club?.logo ? (
                            <img src={t.club.logo} alt={t.name} className="w-10 h-10 rounded-full object-contain p-1 bg-white shrink-0 border border-[#E1EFE5] shadow-xs" />
                          ) : (
                            <div className="w-10 h-10 rounded-full bg-[#E8F5ED] text-[#009A60] flex items-center justify-center shrink-0 border border-[#E1EFE5] font-semibold text-xs shadow-xs">
                              {t.name.split(" ").map(w => w[0]).join("").substring(0, 2).toUpperCase() || "OC"}
                            </div>
                          )}
                          <div className="flex flex-col min-w-0">
                            <span className="text-[16px] font-medium text-[#0F172A] leading-snug truncate" title={t.name}>
                              {t.name}
                            </span>
                            <span className="text-[12px] font-normal text-[#94A3B8] mt-0.5 truncate" title={courseName}>
                              {courseName}
                            </span>
                          </div>
                        </div>
                      </td>

                      {/* Organizer */}
                      <td className="px-6 py-4">
                        <div className="flex items-center gap-3 min-w-[180px]">
                          {t.club?.logo ? (
                            <img src={t.club.logo} alt={orgName} className="w-8 h-8 rounded-lg object-contain p-1 bg-white shrink-0 border border-[#E1EFE5]" />
                          ) : (
                            <div className="w-8 h-8 rounded-lg bg-[#E8F5ED] text-[#009A60] text-[10px] font-semibold flex items-center justify-center shrink-0 uppercase">
                              {orgInitials}
                            </div>
                          )}
                          <div className="flex flex-col min-w-0 gap-1">
                            <span className="font-medium text-[#0F172A] text-[14px] leading-snug truncate" title={orgName}>
                              {orgName}
                            </span>
                            <div className="inline-flex items-center w-fit px-2 py-0.5 rounded-md border border-[#E1EFE5] bg-[#E8F5ED] text-[#009A60] gap-1 text-[10px] font-semibold uppercase">
                              <Globe className="w-3 h-3 flex-shrink-0" />
                              <span>{t.visibility || "PUBLIC"}</span>
                            </div>
                          </div>
                        </div>
                      </td>

                      {/* Dates */}
                      <td className="px-6 py-4">
                        <span className="text-[14px] font-normal text-[#64748B] whitespace-nowrap">
                          {dateDisplay}
                        </span>
                      </td>

                      {/* Players */}
                      <td className="px-6 py-4">
                        <div className="flex flex-col items-start min-w-0">
                          <span className="text-[15px] font-semibold text-[#0F172A] leading-snug">
                            {registeredCount}{maxCap}
                          </span>
                          <span className="text-[12px] font-normal text-[#94A3B8] mt-0.5">
                            Registered
                          </span>
                        </div>
                      </td>

                      {/* Status */}
                      <td className="px-6 py-4">
                        <span className={cn(
                          "inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[12px] font-semibold uppercase",
                          isUpcoming
                            ? "bg-sky-50 text-sky-700"
                            : isOngoing
                              ? "bg-[#DC2626] text-white"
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
                                ? "bg-white animate-pulse"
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
                        <span className="text-[15px] font-semibold text-[#0F172A] whitespace-nowrap">
                          {formatTournamentFee(t.entryFee, t.currency, { requiresPayment: t.requiresPayment })}
                        </span>
                      </td>

                      {/* Manage */}
                      <td className="px-6 py-4 text-right">
                        <div className="flex items-center justify-end gap-2">
                          <div className="inline-flex rounded-xl overflow-hidden bg-[#009A60] hover:bg-[#008754] text-white text-[14px] font-medium transition-colors shadow-xs whitespace-nowrap">
                            <Link
                              href={`/super-admin/tournaments/${t.id}`}
                              className="px-3.5 py-2 flex items-center gap-2 hover:bg-black/10 transition-colors text-white no-underline cursor-pointer"
                              title="Manage"
                            >
                              <ExternalLink className="w-3.5 h-3.5 shrink-0" />
                              <span>Manage</span>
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
                            className="h-9 w-9 rounded-xl bg-slate-50/80 hover:bg-slate-100 border border-slate-200/70 text-[#64748B] hover:text-[#0F172A] transition-colors flex items-center justify-center cursor-pointer shadow-2xs"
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
          <p className="text-[12px] font-normal text-[#64748B]">
            Showing <strong className="font-semibold text-[#0F172A]">{Math.min(filteredTournaments.length, 3)}</strong> of <strong className="font-semibold text-[#0F172A]">{filteredTournaments.length}</strong> tournaments
          </p>
          <Link
            href="/super-admin/tournaments"
            className="px-4 py-2 rounded-xl border border-[#E1EFE5] bg-white text-[14px] font-medium text-[#009A60] hover:bg-[#E8F5ED] no-underline transition-colors"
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
        className="w-56 bg-white rounded-2xl shadow-xl border border-[#E1EFE5] py-2 z-50 text-left font-sans"
      >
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
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              const id = manageDropdownTournament.id;
              setManageDropdownAnchorEl(null);
              setManageDropdownTournament(null);
              router.push(`/super-admin/tournaments/${id}?tab=${tab.id}`);
            }}
            className="w-full text-left px-4 py-2.5 text-xs font-semibold text-[#0F172A] hover:bg-[#E8F5ED] hover:text-[#009A60] flex items-center gap-3 transition-colors cursor-pointer"
          >
            <tab.icon className={cn("w-4 h-4", tab.color)} />
            <span>{tab.label}</span>
          </button>
        ))}
      </FloatingMenu>

      {/* Floating More Actions Dropdown */}
      <FloatingMenu
        open={moreDropdownAnchorEl != null && moreDropdownTournament != null}
        anchorEl={moreDropdownAnchorEl}
        onClose={() => {
          setMoreDropdownAnchorEl(null);
          setMoreDropdownTournament(null);
        }}
        placement="top-end"
        className="w-60 bg-white rounded-2xl shadow-xl border border-[#E1EFE5] py-2 z-50 text-left font-sans"
      >
        {moreDropdownTournament ? (
          <>
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                const id = moreDropdownTournament.id;
                setMoreDropdownAnchorEl(null);
                setMoreDropdownTournament(null);
                router.push(`/super-admin/tournaments/${id}/edit`);
              }}
              className={cn(
                "w-full text-left px-4 py-2.5 text-xs font-semibold flex items-center gap-3 transition-colors cursor-pointer",
                moreDropdownTournament.status === "CANCELLED" || moreDropdownTournament.status === "COMPLETED"
                  ? "text-[#94A3B8] cursor-not-allowed"
                  : "text-[#0F172A] hover:bg-[#E8F5ED] hover:text-[#009A60]"
              )}
              disabled={moreDropdownTournament.status === "CANCELLED" || moreDropdownTournament.status === "COMPLETED"}
            >
              <Edit2 className={cn("w-4 h-4", moreDropdownTournament.status === "CANCELLED" || moreDropdownTournament.status === "COMPLETED" ? "text-[#94A3B8]" : "text-blue-500")} />
              <span>Edit Tournament</span>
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
                    { header: "Name", key: "name" },
                    { header: "Organizer", key: "course.name" },
                    { header: "Dates", key: "startDate" },
                    { header: "Status", key: "status" },
                    { header: "Entry Fee", key: "entryFee" },
                  ],
                  `${(t?.name || "tournament").toString().replaceAll(" ", "-").toLowerCase()}-export.csv`
                );
                toast.success("Tournament data exported");
              }}
              className="w-full text-left px-4 py-2.5 text-xs font-semibold text-[#0F172A] hover:bg-[#E8F5ED] hover:text-[#009A60] flex items-center gap-3 transition-colors cursor-pointer"
            >
              <Download className="w-4 h-4 text-[#94A3B8]" />
              <span>Export Tournament Data</span>
            </button>
            <button
              type="button"
              onClick={() => {
                const id = moreDropdownTournament.id;
                setMoreDropdownAnchorEl(null);
                setMoreDropdownTournament(null);
                const baseUrl = window.location.origin.replace("admin.", "app.");
                const link = `${baseUrl}/tournaments/${id}`;
                navigator.clipboard.writeText(link);
                toast.success("Tournament link copied to clipboard");
              }}
              className="w-full text-left px-4 py-2.5 text-xs font-semibold text-[#0F172A] hover:bg-[#E8F5ED] hover:text-[#009A60] flex items-center gap-3 transition-colors cursor-pointer"
            >
              <LinkIcon className="w-4 h-4 text-[#009A60]" />
              <span>Copy Tournament Link</span>
            </button>
            <button
              type="button"
              onClick={() => {
                const id = moreDropdownTournament.id;
                setMoreDropdownAnchorEl(null);
                setMoreDropdownTournament(null);
                router.push(`/super-admin/tournaments/${id}?action=cancel`);
              }}
              className={cn(
                "w-full text-left px-4 py-2.5 text-xs font-semibold transition-colors flex items-center gap-3 cursor-pointer",
                moreDropdownTournament.status === "COMPLETED" || moreDropdownTournament.status === "CANCELLED"
                  ? "text-[#94A3B8] cursor-not-allowed"
                  : "text-rose-600 hover:bg-rose-50"
              )}
              disabled={moreDropdownTournament.status === "COMPLETED" || moreDropdownTournament.status === "CANCELLED"}
            >
              <Ban className={cn("w-4 h-4", moreDropdownTournament.status === "COMPLETED" || moreDropdownTournament.status === "CANCELLED" ? "text-[#94A3B8]" : "text-rose-500")} />
              <span>{moreDropdownTournament.status === "CANCELLED" ? "Cancelled" : "Cancel Tournament"}</span>
            </button>
            <button
              type="button"
              onClick={() => {
                const id = moreDropdownTournament.id;
                setMoreDropdownAnchorEl(null);
                setMoreDropdownTournament(null);
                router.push(`/super-admin/tournaments/${id}?action=delete`);
              }}
              className="w-full text-left px-4 py-2.5 text-xs font-semibold text-rose-600 hover:bg-rose-50 flex items-center gap-3 transition-colors cursor-pointer"
            >
              <Trash2 className="w-4 h-4 text-rose-500" />
              <span>Delete Tournament</span>
            </button>
          </>
        ) : null}
      </FloatingMenu>

      {/* Lower Section: Revenue Trends (Left) & Top Organizers (Right) */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 w-full">
        {/* Organizer Revenue Trends Card (8 Cols) */}
        <div className="p-6 sm:p-7 bg-white rounded-3xl border border-[#E1EFE5] shadow-xs flex flex-col justify-between overflow-x-auto w-full xl:col-span-8">
          <div className="min-w-[500px] relative font-sans w-full flex flex-col h-full">
            <div className="w-full flex justify-between items-start mb-6">
              <div>
                <h3 className="text-[16px] font-semibold text-[#0F172A]">Organizer Revenue Trends</h3>
                <p className="text-[14px] text-[#64748B] font-normal mt-0.5">Monthly revenue, this year</p>
              </div>
              <div className="inline-flex items-center gap-1 bg-[#F4F7F5] border border-[#E1EFE5] rounded-xl p-1">
                {["This Month", "This Year", "Last Year"].map((range) => (
                  <button
                    key={range}
                    type="button"
                    onClick={() => setRevenueRange(range)}
                    className={cn(
                      "px-3 py-1.5 text-[14px] transition-all rounded-lg cursor-pointer",
                      revenueRange === range
                        ? "bg-white text-[#009A60] font-semibold shadow-xs"
                        : "text-[#475569] font-medium hover:text-[#0F172A]"
                    )}
                  >
                    {range}
                  </button>
                ))}
              </div>
            </div>

            <div className="flex-1 w-full min-h-[260px]">
              {!isMounted || loading || revenueLoading ? (
                <TrendChartSkeleton variant="line" />
              ) : (
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={revenueData} margin={{ top: 15, right: 10, left: 10, bottom: 0 }}>
                    <defs>
                      <linearGradient id="revenueTrendsGradient" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="#009A60" stopOpacity={0.25} />
                        <stop offset="95%" stopColor="#009A60" stopOpacity={0} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
                    <XAxis
                      dataKey="month"
                      axisLine={false}
                      tickLine={false}
                      tick={{ fontSize: 10, fill: "#94a3b8", fontWeight: 700 }}
                      dy={10}
                    />
                    <YAxis
                      axisLine={false}
                      tickLine={false}
                      width={70}
                      tick={{ fontSize: 10, fill: "#94a3b8", fontWeight: 700 }}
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
                      strokeWidth={3}
                      strokeLinecap="round"
                      fillOpacity={1}
                      fill="url(#revenueTrendsGradient)"
                      activeDot={{ r: 5, strokeWidth: 2, stroke: '#009A60', fill: '#fff' }}
                    />
                  </AreaChart>
                </ResponsiveContainer>
              )}
            </div>
          </div>
        </div>

        {/* Top Organizers Card (4 Cols) */}
        <div className="p-6 sm:p-7 bg-white rounded-3xl border border-[#E1EFE5] shadow-xs flex flex-col w-full font-sans xl:col-span-4">
          <div className="w-full flex justify-between items-start mb-6">
            <div>
              <h3 className="text-[16px] font-semibold text-[#0F172A]">Revenue by Organizer</h3>
              <p className="text-[14px] text-[#64748B] font-normal mt-0.5">Top organizers this year</p>
            </div>
          </div>

          <div className="flex flex-col gap-4 flex-1 justify-center">
            {!isMounted || loading || topClubsLoading ? (
              Array.from({ length: 4 }).map((_, i) => (
                <div key={i} className="flex items-center justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <Skeleton className="w-9 h-9 rounded-xl" />
                    <div className="space-y-1.5">
                      <Skeleton className="h-3.5 w-24 rounded" />
                      <Skeleton className="h-3 w-16 rounded" />
                    </div>
                  </div>
                  <Skeleton className="h-4 w-16 rounded" />
                </div>
              ))
            ) : performingClubs.length > 0 ? (
              performingClubs.slice(0, 4).map((club, i) => {
                const avatarColors = [
                  "bg-[#009A60] text-white",
                  "bg-sky-50 text-sky-600",
                  "bg-amber-50 text-amber-600",
                ];
                const initials = club.name
                  .split(" ")
                  .map((w) => w[0])
                  .slice(0, 2)
                  .join("")
                  .toUpperCase() || "OC";

                return (
                  <div key={club.id || i} className="flex items-center justify-between gap-3">
                    <div className="flex items-center gap-3 min-w-0">
                      <div
                        className={cn(
                          "w-9 h-9 rounded-xl flex items-center justify-center font-semibold text-xs shrink-0 shadow-xs",
                          avatarColors[i % avatarColors.length]
                        )}
                      >
                        {initials}
                      </div>
                      <div className="min-w-0">
                        <div className="text-[15px] font-medium text-[#0F172A] truncate">
                          {club.name}
                        </div>
                        <div className="text-[12px] text-[#94A3B8] font-normal mt-0.5">
                          {formatWithCommas(club.tournaments ?? 1)} tournament{club.tournaments !== 1 ? "s" : ""}
                        </div>
                      </div>
                    </div>
                    <div className="text-right shrink-0">
                      <div className="text-[15px] font-semibold text-[#0F172A]">
                        ₦{formatWithCommas(club.revenue ?? 0)}
                      </div>
                    </div>
                  </div>
                );
              })
            ) : (
              <div className="flex flex-col items-center justify-center py-8 text-center bg-[#F5FAF6] rounded-2xl border border-dashed border-[#E1EFE5]">
                <div className="w-10 h-10 bg-white border border-[#E1EFE5] rounded-full flex items-center justify-center mb-2.5">
                  <Trophy className="w-5 h-5 text-[#009A60]" />
                </div>
                <p className="text-[14px] font-semibold text-[#009A60]">No organizer data</p>
                <p className="text-[12px] text-[#94A3B8] mt-0.5 max-w-[160px]">
                  Organizers with the most revenue will be ranked here.
                </p>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* System Health Card (Full Width) */}
      <div className="p-6 sm:p-7 bg-white rounded-3xl border border-[#E1EFE5] shadow-xs w-full font-sans">
        <div className="flex flex-wrap items-center justify-between gap-4 mb-6">
          <div>
            <h3 className="text-[16px] font-semibold text-[#0F172A]">System Health</h3>
            <p className="text-[14px] text-[#64748B] font-normal mt-0.5">
              {moduleHealth
                ? `${moduleHealth.healthyCount} of ${moduleHealth.totalCount} platform modules passing live diagnostics`
                : "All services running normally"}
            </p>
          </div>
          <div className="flex items-center gap-3">
            <span
              className={`inline-flex items-center gap-2 px-2.5 py-1 rounded-full text-[12px] font-semibold uppercase ${
                moduleHealth?.overallStatus === "DOWN"
                  ? "bg-rose-50 text-rose-600"
                  : moduleHealth?.overallStatus === "DEGRADED"
                    ? "bg-amber-50 text-amber-700"
                    : "bg-[#E8F5ED] text-[#009A60]"
              }`}
            >
              <span className="relative flex h-2 w-2">
                <span
                  className={`animate-ping absolute inline-flex h-full w-full rounded-full opacity-75 ${
                    moduleHealth?.overallStatus === "DOWN"
                      ? "bg-rose-500"
                      : moduleHealth?.overallStatus === "DEGRADED"
                        ? "bg-amber-500"
                        : "bg-[#009A60]"
                  }`}
                ></span>
                <span
                  className={`relative inline-flex rounded-full h-2 w-2 ${
                    moduleHealth?.overallStatus === "DOWN"
                      ? "bg-rose-500"
                      : moduleHealth?.overallStatus === "DEGRADED"
                        ? "bg-amber-500"
                        : "bg-[#009A60]"
                  }`}
                ></span>
              </span>
              <span>
                {moduleHealth?.overallStatus === "DOWN"
                  ? "INCIDENT"
                  : moduleHealth?.overallStatus === "DEGRADED"
                    ? "DEGRADED"
                    : "OPERATIONAL"}
              </span>
            </span>
            <Link
              href="/super-admin/system"
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl border border-[#E1EFE5] bg-white hover:bg-[#E8F5ED] text-[#009A60] text-[13px] font-medium no-underline transition-colors"
            >
              View All Modules
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="bg-slate-50/70 rounded-2xl p-4 border border-[#E1EFE5] flex flex-col gap-1.5">
            <span className="text-[12px] font-normal text-[#94A3B8]">Core API</span>
            <div className="flex items-center gap-2">
              <span className={`w-2 h-2 rounded-full ${realTimeLatency === "error" ? "bg-rose-500" : "bg-[#009A60]"}`} />
              <span className="text-[15px] font-semibold text-[#0F172A]">
                {realTimeLatency === "error" ? "Unreachable" : "Operational"}
              </span>
            </div>
          </div>

          <div className="bg-slate-50/70 rounded-2xl p-4 border border-[#E1EFE5] flex flex-col gap-1.5">
            <span className="text-[12px] font-normal text-[#94A3B8]">PostgreSQL</span>
            <div className="flex items-center gap-2">
              {(() => {
                const dbMod = moduleHealth?.modules?.find((m) => m.id === "database");
                const isDown = dbMod?.status === "DOWN";
                return (
                  <>
                    <span className={`w-2 h-2 rounded-full ${isDown ? "bg-rose-500" : "bg-[#009A60]"}`} />
                    <span className="text-[15px] font-semibold text-[#0F172A]">
                      {isDown ? "Down" : "Operational"}
                    </span>
                  </>
                );
              })()}
            </div>
          </div>

          <div className="bg-slate-50/70 rounded-2xl p-4 border border-[#E1EFE5] flex flex-col gap-1.5">
            <span className="text-[12px] font-normal text-[#94A3B8]">Average latency</span>
            <div className="text-[15px] font-semibold text-[#0F172A]">
              {moduleHealth
                ? `${moduleHealth.avgLatencyMs} ms`
                : realTimeLatency !== "--" && realTimeLatency !== "error"
                  ? realTimeLatency
                  : stats?.systemHealth?.latency || "—"}
            </div>
          </div>

          <div className="bg-slate-50/70 rounded-2xl p-4 border border-[#E1EFE5] flex flex-col gap-1.5">
            <span className="text-[12px] font-normal text-[#94A3B8]">Modules Passing</span>
            <div className="text-[15px] font-semibold text-[#0F172A]">
              {moduleHealth
                ? `${moduleHealth.healthyCount} / ${moduleHealth.totalCount}`
                : stats?.systemHealth?.uptime || "10 / 10"}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

function TrendChartSkeleton({ variant }: { variant: "line" | "bar" }) {
  const barHeights = [72, 128, 92, 156, 110, 176, 98, 142];
  return (
    <div className="h-full w-full rounded-xl border border-[#efefef] bg-background/40 p-5">
      <div className="grid h-full w-full grid-cols-[44px_1fr] gap-4">
        <div className="flex flex-col justify-between py-2">
          <Skeleton className="h-3 w-10 rounded-md" />
          <Skeleton className="h-3 w-8 rounded-md" />
          <Skeleton className="h-3 w-9 rounded-md" />
          <Skeleton className="h-3 w-7 rounded-md" />
          <Skeleton className="h-3 w-10 rounded-md" />
        </div>
        <div className="flex h-full flex-col justify-between">
          <div className="relative flex-1 rounded-xl bg-white/60 border border-[#efefef] overflow-hidden">
            <div className="absolute inset-0 grid grid-cols-6 gap-4 px-6 py-6">
              {Array.from({ length: 6 }).map((_, i) => (
                <div key={i} className="h-full w-px bg-gray-100/80 mx-auto" />
              ))}
            </div>
            {variant === "bar" ? (
              <div className="absolute inset-x-0 bottom-0 flex items-end justify-between gap-3 px-6 pb-6">
                {barHeights.map((h, i) => (
                  <Skeleton key={i} className="w-7 rounded-lg" style={{ height: `${h}px` }} />
                ))}
              </div>
            ) : (
              <div className="absolute inset-x-0 top-0 px-6 pt-10">
                <Skeleton className="h-2 w-5/6 rounded-full" />
                <Skeleton className="h-2 w-4/6 rounded-full mt-8 ml-6" />
                <Skeleton className="h-2 w-5/6 rounded-full mt-10" />
              </div>
            )}
          </div>
          <div className="mt-4 flex items-center justify-between px-2">
            {Array.from({ length: 6 }).map((_, i) => (
              <Skeleton key={i} className="h-3 w-10 rounded-md" />
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

function StatusBadge({ type, label }: { type: 'success' | 'warning' | 'danger', label: string }) {
  const styles = {
    success: { badge: "bg-green-50 text-green-600 border-green-100", dot: "bg-green-500" },
    warning: { badge: "bg-orange-50 text-orange-600 border-orange-100", dot: "bg-orange-500" },
    danger: { badge: "bg-red-50 text-red-600 border-red-100", dot: "bg-red-500" },
  };

  return (
    <span className={cn("inline-flex items-center gap-1.5 px-2 py-0.5 rounded-lg text-[10px] font-normal border mt-0.5 w-fit uppercase whitespace-nowrap", styles[type].badge)}>
      <span className={cn("w-1.5 h-1.5 rounded-full", styles[type].dot)} />
      {label}
    </span>
  );
}

interface ActivityItemProps {
  icon: ElementType;
  title: string;
  subtitle: string;
  time: string;
  iconBg: string;
  iconColor: string;
}

function ActivityItem({ icon: Icon, title, subtitle, time, iconBg, iconColor }: ActivityItemProps) {
  return (
    <div className="flex items-start gap-4">
      <div className={`p-2.5 rounded-xl ${iconBg} flex-shrink-0 shadow-[0_4px_10px_rgba(0,0,0,0.05)]`}>
        <Icon className={`h-5 w-5 ${iconColor}`} />
      </div>
      <div className="flex-1 min-w-0">
        <p className="text-[13px] font-normal text-gray-800 leading-tight">{title}</p>
        <p className="text-[12px] text-gray-500 mt-1">{subtitle}</p>
      </div>
      <span className="text-[12px] text-gray-400 font-normal whitespace-nowrap">{time}</span>
    </div>
  );
}

interface AlertItemProps {
  type: 'danger' | 'warning' | 'success';
  title: string;
  subtitle: string;
  time: string;
}

function AlertItem({ type, title, subtitle, time }: AlertItemProps) {
  const stylesMap = {
    danger: { bg: "bg-red-50", color: "text-red-500", icon: AlertTriangle },
    warning: { bg: "bg-orange-50", color: "text-orange-500", icon: AlertTriangle },
    success: { bg: "bg-green-50", color: "text-green-500", icon: CheckCircle2 },
  };

  const currentStyle = stylesMap[type];
  const Icon = currentStyle.icon;

  return (
    <div className="flex items-start gap-4">
      <div className={`p-2.5 rounded-xl ${currentStyle.bg} flex-shrink-0 shadow-[0_4px_10px_rgba(0,0,0,0.05)]`}>
        <Icon className={`h-5 w-5 ${currentStyle.color}`} />
      </div>
      <div className="flex-1 min-w-0">
        <p className="text-[13px] font-normal text-gray-800 leading-tight">{title}</p>
        <p className="text-[12px] text-gray-500 mt-1">{subtitle}</p>
      </div>
      <span className="text-[12px] text-gray-400 font-normal whitespace-nowrap">{time}</span>
    </div>
  );
}

function DashboardSkeleton() {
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
                  <td className="px-6 py-4 text-right"><div className="flex items-center justify-end gap-2"><Skeleton className="h-8 w-36 rounded-xl" /><Skeleton className="h-8 w-8 rounded-xl" /></div></td>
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
          <div className="flex-1 w-full min-h-[260px]">
            <TrendChartSkeleton variant="line" />
          </div>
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
