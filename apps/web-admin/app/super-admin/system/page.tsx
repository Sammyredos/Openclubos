"use client";

import { useState, useEffect, useCallback, useMemo } from "react";
import {
  Activity,
  AlertTriangle,
  ArrowUpRight,
  CheckCircle2,
  Clock,
  Cpu,
  Database,
  RefreshCw,
  Search,
  Server,
  ShieldCheck,
  TrendingUp,
  X,
  XCircle,
  Zap,
} from "lucide-react";
import { StatStrip, StatItem } from "@/components/ui/stat-strip";
import { getAuthToken } from "@/lib/api/auth";
import { toast } from "sonner";

type ModuleHealthStatus = "HEALTHY" | "DEGRADED" | "DOWN";
type CapacityUpgradeStatus = "COMFORTABLE" | "PLAN_UPGRADE_SOON" | "UPGRADE_NOW";

interface ModuleProbeResult {
  id: string;
  name: string;
  category: "Infrastructure" | "Core Golf" | "Social & Commerce";
  status: ModuleHealthStatus;
  latencyMs: number;
  summary: string;
  error?: string | null;
  checkedAt: string;
}

interface HealthIncident {
  id: string;
  moduleId: string;
  moduleName: string;
  previousStatus: ModuleHealthStatus;
  newStatus: ModuleHealthStatus;
  message: string;
  timestamp: string;
}

interface ServerCapacityForecast {
  provider: string;
  detectedPlan: string;
  nodeVersion: string;
  platform: string;
  cpuCores: number;
  loadAvg1m: number;
  cpuUsagePct: number;
  totalRamMb: number;
  usedRamMb: number;
  ramUsagePct: number;
  processRssMb: number;
  heapUsedMb: number;
  heapTotalMb: number;
  dbSizeMb: number | null;
  dbActiveConnections: number | null;
  dbMaxConnections: number | null;
  dbConnectionPct: number | null;
  estimatedConcurrentPlayers: number;
  upgradeStatus: CapacityUpgradeStatus;
  recommendedNextPlan: string | null;
  recommendations: string[];
}

interface SystemHealthReport {
  overallStatus: ModuleHealthStatus;
  healthyCount: number;
  degradedCount: number;
  downCount: number;
  totalCount: number;
  avgLatencyMs: number;
  uptimeSeconds: number;
  memoryMb: number;
  checkedAt: string;
  capacity?: ServerCapacityForecast;
  modules: ModuleProbeResult[];
  incidents: HealthIncident[];
}

const API_BASE = process.env.NEXT_PUBLIC_API_URL || "/api";

const UPGRADE_TIERS = [
  {
    name: "Production Starter",
    specs: "2 GB RAM · 2 vCPU · 100 DB connections",
    players: "Up to ~250 concurrent players",
    bestFor: "Launch, single-club weekly medals & casual Play Golf",
  },
  {
    name: "Production Growth",
    specs: "4 GB RAM · 2–4 vCPU · 200 DB connections + Managed Redis",
    players: "Up to ~600 concurrent players",
    bestFor: "Multi-club tournaments (150–400 players) & live leaderboards",
  },
  {
    name: "Production Scale",
    specs: "8 GB RAM · 4 vCPU · PgBouncer Pooling + Dedicated Redis",
    players: "Up to ~1,500 concurrent players",
    bestFor: "National Opens, simultaneous multi-course events & Pro Coaching",
  },
  {
    name: "Enterprise",
    specs: "16 GB RAM · 8 vCPU · Read Replica + Multi-Worker Cluster",
    players: "3,000+ concurrent players",
    bestFor: "Regional tours & high-frequency live TV leaderboard broadcasts",
  },
];

function formatUptime(seconds: number): string {
  const days = Math.floor(seconds / 86400);
  const hours = Math.floor((seconds % 86400) / 3600);
  const mins = Math.floor((seconds % 3600) / 60);
  if (days > 0) return `${days}d ${hours}h ${mins}m`;
  if (hours > 0) return `${hours}h ${mins}m`;
  return `${mins}m ${seconds % 60}s`;
}

function formatClock(iso?: string): string {
  if (!iso) return "—";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "—";
  return d.toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });
}

function getStatusPill(status: ModuleHealthStatus) {
  if (status === "HEALTHY") {
    return { cls: "bg-[#E8F5ED] text-[#009A60]", dot: "bg-[#009A60]", label: "Healthy" };
  }
  if (status === "DEGRADED") {
    return { cls: "bg-amber-50 text-amber-700", dot: "bg-amber-500", label: "Degraded" };
  }
  return { cls: "bg-rose-50 text-rose-600", dot: "bg-rose-500", label: "Down" };
}

export default function SuperAdminSystemHealthPage() {
  const [report, setReport] = useState<SystemHealthReport | null>(null);
  const [loading, setLoading] = useState(true);
  const [running, setRunning] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [categoryFilter, setCategoryFilter] = useState<string>("ALL");
  const [searchQuery, setSearchQuery] = useState("");
  const [incidentFilter, setIncidentFilter] = useState<"ALL" | "DOWN" | "RECOVERED">("ALL");
  const [incidentsPage, setIncidentsPage] = useState(1);
  const INCIDENTS_PER_PAGE = 5;
  const [showUpgradeModal, setShowUpgradeModal] = useState(false);

  const fetchReport = useCallback(async (forceRun = false) => {
    if (forceRun) setRunning(true);
    try {
      const token = getAuthToken();
      const headers: Record<string, string> = { "Content-Type": "application/json" };
      if (token) headers.Authorization = `Bearer ${token}`;
      const url = forceRun ? `${API_BASE}/health/modules/run` : `${API_BASE}/health/modules`;
      const res = await fetch(url, {
        method: forceRun ? "POST" : "GET",
        headers,
        credentials: "include",
        cache: "no-store",
      });
      if (res.status === 401 || res.status === 403) {
        throw new Error(
          "Your Super Admin session has expired or lacks permission. Please sign in again."
        );
      }
      if (!res.ok) throw new Error(`Diagnostics request failed (HTTP ${res.status})`);
      const data: SystemHealthReport = await res.json();
      setReport(data);
      setError(null);
      if (forceRun) {
        toast.success(
          data.overallStatus === "HEALTHY"
            ? `All ${data.totalCount} modules are healthy (${data.avgLatencyMs} ms avg).`
            : `Diagnostics complete: ${data.downCount} down, ${data.degradedCount} degraded.`
        );
      }
    } catch (err: any) {
      const msg = err?.message || "Unable to reach health diagnostics endpoint.";
      setError(msg);
      if (forceRun) toast.error(msg);
    } finally {
      setLoading(false);
      setRunning(false);
    }
  }, []);

  useEffect(() => {
    fetchReport(false);
    const interval = window.setInterval(() => {
      if (!document.hidden) fetchReport(false);
    }, 30_000);
    return () => window.clearInterval(interval);
  }, [fetchReport]);

  const modules = report?.modules || [];
  const cap = report?.capacity;

  const filteredModules = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return modules.filter((m) => {
      if (categoryFilter !== "ALL" && m.category !== categoryFilter) return false;
      if (!q) return true;
      return (
        m.name.toLowerCase().includes(q) ||
        m.category.toLowerCase().includes(q) ||
        m.summary.toLowerCase().includes(q) ||
        m.status.toLowerCase().includes(q)
      );
    });
  }, [modules, categoryFilter, searchQuery]);

  const areaHealth = useMemo(() => {
    const areas: Array<"Infrastructure" | "Core Golf" | "Social & Commerce"> = [
      "Infrastructure",
      "Core Golf",
      "Social & Commerce",
    ];
    return areas.map((area) => {
      const list = modules.filter((m) => m.category === area);
      const healthy = list.filter((m) => m.status === "HEALTHY").length;
      const pct = list.length > 0 ? Math.round((healthy / list.length) * 100) : 100;
      return { area, healthy, total: list.length, pct };
    });
  }, [modules]);

  const { fastestMod, slowestMod } = useMemo(() => {
    if (modules.length === 0) return { fastestMod: null, slowestMod: null };
    const sorted = [...modules].sort((a, b) => a.latencyMs - b.latencyMs);
    return { fastestMod: sorted[0], slowestMod: sorted[sorted.length - 1] };
  }, [modules]);

  const filteredIncidents = useMemo(() => {
    const all = report?.incidents || [];
    return all.filter((inc) => {
      if (incidentFilter === "DOWN") return inc.newStatus !== "HEALTHY";
      if (incidentFilter === "RECOVERED") return inc.newStatus === "HEALTHY";
      return true;
    });
  }, [report?.incidents, incidentFilter]);

  const totalIncidentPages = Math.max(1, Math.ceil(filteredIncidents.length / INCIDENTS_PER_PAGE));
  const safeIncidentsPage = Math.min(incidentsPage, totalIncidentPages);
  const visibleIncidents = useMemo(() => {
    const start = (safeIncidentsPage - 1) * INCIDENTS_PER_PAGE;
    return filteredIncidents.slice(start, start + INCIDENTS_PER_PAGE);
  }, [filteredIncidents, safeIncidentsPage]);

  const isMemoryWarn = (cap?.ramUsagePct ?? 0) >= 70;
  const isOverallHealthy = !report || report.overallStatus === "HEALTHY";

  return (
    <div className="space-y-6 w-full max-w-full pb-12 font-sans">
      {/* Top Action Strip */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-[20px] font-semibold text-[#0F172A]">Platform Health</h1>
          <p className="text-[14px] text-[#64748B] font-normal mt-0.5">
            Live diagnostics, server capacity forecast, and automated 5-minute module alerts.
          </p>
        </div>
        <div className="flex items-center gap-3">
          <div className="inline-flex items-center gap-2 rounded-xl border border-[#E1EFE5] bg-white px-4 py-2.5 text-[13px] font-medium text-[#64748B]">
            <Clock className="w-4 h-4 text-[#009A60]" />
            <span>Last checked</span>
            <span className="font-semibold text-[#0F172A]">
              {loading ? "—" : formatClock(report?.checkedAt)}
            </span>
          </div>
          <button
            type="button"
            onClick={() => fetchReport(true)}
            disabled={running}
            className="inline-flex items-center gap-2 rounded-xl bg-[#009A60] hover:bg-[#008754] disabled:opacity-60 px-5 py-2.5 text-[14px] font-medium text-white shadow-lg shadow-[#009A60]/25 transition-colors cursor-pointer"
          >
            <RefreshCw className={`w-4 h-4 ${running ? "animate-spin" : ""}`} />
            {running ? "Running..." : "Run diagnostics now"}
          </button>
        </div>
      </div>

      {/* Error Banner */}
      {error && (
        <div className="rounded-2xl border border-rose-200 bg-rose-50 px-5 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <XCircle className="w-5 h-5 text-rose-600 shrink-0" />
            <div>
              <p className="text-[14px] font-semibold text-rose-700">
                Diagnostics Probe Unreachable
              </p>
              <p className="text-[13px] text-rose-600">{error}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => fetchReport(true)}
            className="px-4 py-2 rounded-xl bg-white border border-rose-200 text-rose-700 text-[13px] font-medium hover:bg-rose-100 shrink-0 cursor-pointer"
          >
            Retry Probe
          </button>
        </div>
      )}

      {/* 1. Plain-Language Status Summary Banner */}
      <div className="rounded-3xl border border-[#E1EFE5] bg-white p-6 shadow-xs flex flex-col sm:flex-row sm:items-center gap-4">
        <div
          className={`h-12 w-12 rounded-2xl flex items-center justify-center shrink-0 ${
            report?.overallStatus === "DOWN"
              ? "bg-rose-50 text-rose-600"
              : report?.overallStatus === "DEGRADED"
                ? "bg-amber-50 text-amber-600"
                : "bg-[#E8F5ED] text-[#009A60]"
          }`}
        >
          {report?.overallStatus === "DOWN" ? (
            <XCircle className="w-6 h-6" />
          ) : report?.overallStatus === "DEGRADED" ? (
            <AlertTriangle className="w-6 h-6" />
          ) : (
            <CheckCircle2 className="w-6 h-6" />
          )}
        </div>
        <div className="flex-1 min-w-0">
          <h2 className="text-[16px] font-semibold text-[#0F172A]">
            {loading
              ? "Checking all 10 platform modules..."
              : isOverallHealthy
                ? `All ${report?.totalCount ?? 10} modules are running normally`
                : `${report?.downCount ?? 0} module(s) down, ${report?.degradedCount ?? 0} degraded`}
          </h2>
          <p className="text-[14px] text-[#64748B] font-normal mt-0.5">
            {cap?.recommendations?.[0] ||
              "Background probes monitor PostgreSQL, Redis, queues, scoring, chat, coaching, and payments every 5 minutes."}
          </p>
        </div>
      </div>

      {/* 2. OpenClubOS Consistent KPI StatStrip */}
      <StatStrip>
        <StatItem
          label="Healthy modules"
          value={
            loading ? (
              "—"
            ) : (
              <span>
                {report?.healthyCount ?? 0}
                <span className="text-[18px] font-medium text-[#94A3B8] ml-1">
                  / {report?.totalCount ?? 10}
                </span>
              </span>
            )
          }
          caption={
            report && (report.downCount > 0 || report.degradedCount > 0)
              ? `${report.downCount} down · ${report.degradedCount} degraded`
              : "Every module is responding"
          }
        />

        <StatItem
          label="Average response time"
          value={
            loading ? (
              "—"
            ) : (
              <span className={(report?.avgLatencyMs ?? 0) > 100 ? "text-amber-600" : "text-[#009A60]"}>
                {report?.avgLatencyMs ?? 0}
                <span className="text-[18px] font-medium text-[#94A3B8] ml-1 normal-case">ms</span>
              </span>
            )
          }
          caption={
            (report?.avgLatencyMs ?? 0) <= 100
              ? "Fast. Under 100 ms is the target."
              : "Elevated (>100 ms). Under 100 ms is the target."
          }
        />

        <StatItem
          label="Server memory in use"
          value={
            loading || !cap ? (
              "—"
            ) : (
              <span className={isMemoryWarn ? "text-amber-600" : "text-[#009A60]"}>
                {cap.ramUsagePct}%
              </span>
            )
          }
          badge={
            isMemoryWarn ? (
              <span className="px-1.5 py-0.5 rounded-md text-[11px] font-semibold bg-amber-50 text-amber-700">
                HIGH
              </span>
            ) : null
          }
          caption={
            cap
              ? `${isMemoryWarn ? "High." : "Healthy."} Database uses ${cap.dbSizeMb ?? "—"} MB.`
              : "Auto-detected host memory"
          }
        />

        <StatItem
          label="Estimated capacity"
          value={
            loading || !cap ? (
              "—"
            ) : (
              <span>
                ~{cap.estimatedConcurrentPlayers.toLocaleString()}
                <span className="text-[16px] font-medium text-[#94A3B8] ml-1">players</span>
              </span>
            )
          }
          caption={
            report
              ? `Players at the same time. Uptime ${formatUptime(report.uptimeSeconds)}.`
              : "Auto-forecasted concurrent headroom"
          }
        />
      </StatStrip>

      {/* 3. 2/3 Server Plan & Upgrade Forecast + 1/3 Health by Area */}
      <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">
        {/* Left 2/3: Server Plan and Upgrade Forecast */}
        <div
          id="plan"
          className="xl:col-span-2 rounded-3xl border border-[#E1EFE5] bg-white p-6 shadow-xs flex flex-col justify-between gap-5"
        >
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <h2 className="text-[16px] font-semibold text-[#0F172A]">
                Server plan and upgrade forecast
              </h2>
              <p className="text-[14px] text-[#64748B] font-normal mt-0.5">
                Detected from live usage on this server.
              </p>
            </div>
            <span
              className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[12px] font-semibold ${
                cap?.upgradeStatus === "UPGRADE_NOW"
                  ? "bg-rose-50 text-rose-600"
                  : cap?.upgradeStatus === "PLAN_UPGRADE_SOON"
                    ? "bg-amber-50 text-amber-700"
                    : "bg-[#E8F5ED] text-[#009A60]"
              }`}
            >
              <span
                className={`w-1.5 h-1.5 rounded-full ${
                  cap?.upgradeStatus === "UPGRADE_NOW"
                    ? "bg-rose-500"
                    : cap?.upgradeStatus === "PLAN_UPGRADE_SOON"
                      ? "bg-amber-500"
                      : "bg-[#009A60]"
                }`}
              />
              {cap?.upgradeStatus === "UPGRADE_NOW"
                ? "Upgrade now"
                : cap?.upgradeStatus === "PLAN_UPGRADE_SOON"
                  ? "Upgrade soon"
                  : "Comfortable headroom"}
            </span>
          </div>

          {/* 2x2 Inner Tiles */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="rounded-2xl border border-[#E1EFE5] bg-[#FAFCFB] p-4 space-y-1">
              <span className="text-[12px] font-medium text-[#64748B]">Current plan</span>
              <p className="text-[16px] font-semibold text-[#0F172A]">
                {cap ? cap.provider : "Detecting..."}
              </p>
              <p className="text-[12px] text-[#94A3B8]">
                {cap
                  ? `${Math.round(cap.totalRamMb / 1024)} GB RAM · ${cap.cpuCores} vCPU`
                  : "Hardware auto-detection"}
              </p>
            </div>

            <div className="rounded-2xl border border-[#E1EFE5] bg-[#FAFCFB] p-4 space-y-2">
              <div className="flex items-center justify-between text-[12px]">
                <span className="font-medium text-[#64748B]">Memory in use</span>
                <span className="text-[#94A3B8]">
                  {cap
                    ? `${cap.usedRamMb.toLocaleString()} of ${cap.totalRamMb.toLocaleString()} MB`
                    : "—"}
                </span>
              </div>
              <p
                className={`text-[18px] font-semibold ${
                  isMemoryWarn ? "text-amber-700" : "text-[#0F172A]"
                }`}
              >
                {cap ? `${cap.ramUsagePct}%` : "—"}
              </p>
              <div className="w-full h-2 rounded-full bg-[#E1EFE5] overflow-hidden">
                <div
                  className={`h-full rounded-full transition-all ${
                    (cap?.ramUsagePct ?? 0) >= 85
                      ? "bg-rose-500"
                      : isMemoryWarn
                        ? "bg-amber-500"
                        : "bg-[#009A60]"
                  }`}
                  style={{ width: `${Math.min(cap?.ramUsagePct ?? 0, 100)}%` }}
                />
              </div>
            </div>

            <div className="rounded-2xl border border-[#E1EFE5] bg-[#FAFCFB] p-4 space-y-2">
              <div className="flex items-center justify-between text-[12px]">
                <span className="font-medium text-[#64748B]">Database connections</span>
                <span className="text-[#94A3B8]">
                  {cap?.dbActiveConnections != null
                    ? `${cap.dbActiveConnections} of ${cap.dbMaxConnections} in use`
                    : "—"}
                </span>
              </div>
              <p className="text-[18px] font-semibold text-[#0F172A]">
                {cap?.dbConnectionPct != null ? `${cap.dbConnectionPct}%` : "—"}
              </p>
              <div className="w-full h-2 rounded-full bg-[#E1EFE5] overflow-hidden">
                <div
                  className={`h-full rounded-full transition-all ${
                    (cap?.dbConnectionPct ?? 0) >= 80
                      ? "bg-rose-500"
                      : (cap?.dbConnectionPct ?? 0) >= 60
                        ? "bg-amber-500"
                        : "bg-[#009A60]"
                  }`}
                  style={{ width: `${Math.min(cap?.dbConnectionPct ?? 0, 100)}%` }}
                />
              </div>
            </div>

            <div className="rounded-2xl border border-[#E1EFE5] bg-[#FAFCFB] p-4 space-y-1">
              <span className="text-[12px] font-medium text-[#64748B]">
                Recommended next plan
              </span>
              <p className="text-[16px] font-semibold text-[#0F172A]">
                {cap?.recommendedNextPlan || "Production Starter / Growth"}
              </p>
              <p className="text-[12px] text-[#94A3B8]">
                {cap
                  ? `Node ${cap.nodeVersion} · RSS ${cap.processRssMb} MB`
                  : "Scaling tier"}
              </p>
            </div>
          </div>

          {/* Bottom Callout Banner (Read-Only Advisory, No Upgrade Buttons) */}
          <div
            className={`rounded-2xl border p-4 flex items-start gap-3 ${
              cap?.upgradeStatus === "COMFORTABLE"
                ? "border-[#E1EFE5] bg-[#F5FAF6]"
                : "border-amber-200 bg-amber-50/70"
            }`}
          >
            {cap?.upgradeStatus === "COMFORTABLE" ? (
              <CheckCircle2 className="w-5 h-5 text-[#009A60] shrink-0 mt-0.5" />
            ) : (
              <AlertTriangle className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
            )}
            <div className="text-[14px] text-[#0F172A]">
              <span className="font-semibold">
                {cap?.upgradeStatus === "COMFORTABLE"
                  ? "Server headroom is healthy."
                  : "Plan an upgrade before large events."}
              </span>{" "}
              <span className="text-[#475569]">
                {cap?.recommendations?.[0] ||
                  "Your current infrastructure has comfortable headroom for upcoming club events."}
              </span>
            </div>
          </div>
        </div>

        {/* Right 1/3: Health by Area */}
        <div className="rounded-3xl border border-[#E1EFE5] bg-white p-6 shadow-xs flex flex-col justify-between gap-5">
          <div>
            <h2 className="text-[16px] font-semibold text-[#0F172A]">Health by area</h2>
            <p className="text-[14px] text-[#64748B] font-normal mt-0.5">
              Healthy modules in each group.
            </p>
          </div>

          <div className="space-y-4">
            {areaHealth.map((item) => (
              <div key={item.area} className="space-y-1.5">
                <div className="flex items-center justify-between text-[13px]">
                  <span className="font-medium text-[#0F172A]">{item.area}</span>
                  <span className="text-[#64748B]">
                    {item.healthy} of {item.total} healthy
                  </span>
                </div>
                <div className="w-full h-2.5 rounded-full bg-[#E8F5ED] overflow-hidden">
                  <div
                    className={`h-full rounded-full transition-all ${
                      item.pct === 100
                        ? "bg-[#009A60]"
                        : item.pct >= 50
                          ? "bg-amber-500"
                          : "bg-rose-500"
                    }`}
                    style={{ width: `${item.pct}%` }}
                  />
                </div>
              </div>
            ))}
          </div>

          {/* Fastest & Slowest Module Tiles */}
          <div className="grid grid-cols-2 gap-3 pt-1">
            <div className="rounded-2xl border border-[#E1EFE5] bg-[#F5FAF6] p-3.5 space-y-1">
              <span className="text-[11px] font-medium uppercase tracking-[0.12em] text-[#94A3B8]">
                Fastest module
              </span>
              <p className="text-[14px] font-semibold text-[#0F172A] truncate">
                {fastestMod?.name || "—"}
              </p>
              <p className="text-[14px] font-semibold text-[#009A60] tabular-nums">
                {fastestMod ? `${fastestMod.latencyMs} ms` : "—"}
              </p>
            </div>
            <div className="rounded-2xl border border-[#E1EFE5] bg-[#FAFCFB] p-3.5 space-y-1">
              <span className="text-[11px] font-medium uppercase tracking-[0.12em] text-[#94A3B8]">
                Slowest module
              </span>
              <p className="text-[14px] font-semibold text-[#0F172A] truncate">
                {slowestMod?.name || "—"}
              </p>
              <p
                className={`text-[14px] font-semibold tabular-nums normal-case ${
                  (slowestMod?.latencyMs ?? 0) > 100 ? "text-amber-700" : "text-[#64748B]"
                }`}
              >
                {slowestMod ? `${slowestMod.latencyMs} ms` : "—"}
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* 4. Module Diagnostics Table Card */}
      <div className="bg-white rounded-3xl border border-[#E1EFE5] shadow-xs overflow-hidden">
        <div className="p-6 space-y-4 border-b border-[#E1EFE5]">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <h2 className="text-[16px] font-semibold text-[#0F172A]">Module diagnostics</h2>
              <p className="text-[14px] text-[#64748B] font-normal mt-0.5">
                Checked every 5 minutes. Super Admins are alerted right away if a module goes down.
              </p>
            </div>
            <div className="relative">
              <Search className="w-4 h-4 text-[#94A3B8] absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search modules"
                className="h-10 pl-10 pr-4 rounded-xl bg-[#F4F7F5] border border-[#E1EFE5] text-[15px] text-[#0F172A] placeholder:text-[#94A3B8] focus:outline-none focus:border-[#009A60] w-full sm:w-64"
              />
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="inline-flex p-1 bg-[#F4F7F5] rounded-xl border border-[#E1EFE5]">
              {[
                { id: "ALL", label: "All areas" },
                { id: "Infrastructure", label: "Infrastructure" },
                { id: "Core Golf", label: "Core Golf" },
                { id: "Social & Commerce", label: "Social & Commerce" },
              ].map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setCategoryFilter(tab.id)}
                  className={`px-3.5 py-1.5 rounded-lg text-[13px] font-medium transition-colors cursor-pointer ${
                    categoryFilter === tab.id
                      ? "bg-white text-[#009A60] font-semibold shadow-xs"
                      : "text-[#64748B] hover:text-[#0F172A]"
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
            <span className="text-[13px] font-medium text-[#64748B]">
              Showing {filteredModules.length} of {report?.totalCount ?? 10} modules
            </span>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-[#FAFCFB] border-b border-[#E1EFE5]">
                <th className="px-6 py-4 text-[12px] font-medium uppercase tracking-[0.14em] text-[#94A3B8]">
                  Module
                </th>
                <th className="px-6 py-4 text-[12px] font-medium uppercase tracking-[0.14em] text-[#94A3B8]">
                  Area
                </th>
                <th className="px-6 py-4 text-[12px] font-medium uppercase tracking-[0.14em] text-[#94A3B8]">
                  What we checked
                </th>
                <th className="px-6 py-4 text-[12px] font-medium uppercase tracking-[0.14em] text-[#94A3B8]">
                  Response
                </th>
                <th className="px-6 py-4 text-[12px] font-medium uppercase tracking-[0.14em] text-[#94A3B8]">
                  Status
                </th>
                <th className="px-6 py-4 text-[12px] font-medium uppercase tracking-[0.14em] text-[#94A3B8] text-right">
                  Checked
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E1EFE5]/60">
              {loading ? (
                Array.from({ length: 6 }).map((_, idx) => (
                  <tr key={idx} className="animate-pulse">
                    <td className="px-6 py-4"><div className="h-4 w-44 bg-slate-100 rounded" /></td>
                    <td className="px-6 py-4"><div className="h-4 w-24 bg-slate-100 rounded" /></td>
                    <td className="px-6 py-4"><div className="h-4 w-56 bg-slate-100 rounded" /></td>
                    <td className="px-6 py-4"><div className="h-4 w-14 bg-slate-100 rounded" /></td>
                    <td className="px-6 py-4"><div className="h-6 w-20 bg-slate-100 rounded-full" /></td>
                    <td className="px-6 py-4 text-right"><div className="h-4 w-16 bg-slate-100 rounded ml-auto" /></td>
                  </tr>
                ))
              ) : filteredModules.length > 0 ? (
                filteredModules.map((mod) => {
                  const pill = getStatusPill(mod.status);
                  const CatIcon =
                    mod.category === "Infrastructure"
                      ? Database
                      : mod.category === "Core Golf"
                        ? Activity
                        : Zap;
                  const slowLatency = mod.latencyMs > 100;
                  return (
                    <tr key={mod.id} className="hover:bg-[#F8FBF9] transition-colors">
                      <td className="px-6 py-4">
                        <div className="flex items-center gap-3">
                          <div className="w-9 h-9 rounded-xl bg-[#E8F5ED] text-[#009A60] flex items-center justify-center shrink-0">
                            <CatIcon className="w-4 h-4" />
                          </div>
                          <div>
                            <div className="text-[15px] font-medium text-[#0F172A]">
                              {mod.name}
                            </div>
                            {mod.error && (
                              <div className="text-[12px] text-rose-600 mt-0.5 max-w-md">
                                {mod.error}
                              </div>
                            )}
                          </div>
                        </div>
                      </td>
                      <td className="px-6 py-4 text-[14px] text-[#64748B] whitespace-nowrap">
                        {mod.category}
                      </td>
                      <td className="px-6 py-4 text-[14px] text-[#64748B] font-normal">
                        {mod.summary}
                      </td>
                      <td
                        className={`px-6 py-4 text-[14px] font-semibold tabular-nums normal-case whitespace-nowrap ${
                          slowLatency ? "text-amber-700" : "text-[#0F172A]"
                        }`}
                      >
                        {mod.latencyMs} ms
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap">
                        <span
                          className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[12px] font-semibold ${pill.cls}`}
                        >
                          <span className={`w-1.5 h-1.5 rounded-full ${pill.dot}`} />
                          {pill.label}
                        </span>
                      </td>
                      <td className="px-6 py-4 text-right text-[12px] text-[#94A3B8] whitespace-nowrap">
                        {formatClock(mod.checkedAt)}
                      </td>
                    </tr>
                  );
                })
              ) : (
                <tr>
                  <td colSpan={6} className="px-6 py-10 text-center text-[14px] text-[#64748B]">
                    No modules match your search.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        <div className="px-6 py-3.5 bg-[#FAFCFB] border-t border-[#E1EFE5] flex flex-wrap items-center justify-between gap-3 text-[12px] text-[#64748B]">
          <span>Only Super Admins can open this page.</span>
          <span className="inline-flex items-center gap-1.5">
            <ShieldCheck className="w-4 h-4 text-[#009A60]" />
            Protected by a Super Admin session and 5-minute alerts
          </span>
        </div>
      </div>

      {/* 5. Status Changes & Alerts Feed Card */}
      <div className="bg-white rounded-3xl border border-[#E1EFE5] shadow-xs overflow-hidden">
        <div className="p-6 border-b border-[#E1EFE5] flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h2 className="text-[16px] font-semibold text-[#0F172A]">
              Status changes and alerts
            </h2>
            <p className="text-[14px] text-[#64748B] font-normal mt-0.5">
              When a module went down or came back, as detected by the background monitor.
            </p>
          </div>
          <div className="inline-flex p-1 bg-[#F4F7F5] rounded-xl border border-[#E1EFE5]">
            {(
              [
                { id: "ALL", label: "All changes" },
                { id: "DOWN", label: "Went down" },
                { id: "RECOVERED", label: "Back to healthy" },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => {
                  setIncidentFilter(tab.id);
                  setIncidentsPage(1);
                }}
                className={`px-3 py-1.5 rounded-lg text-[13px] font-medium transition-colors cursor-pointer ${
                  incidentFilter === tab.id
                    ? "bg-white text-[#009A60] font-semibold shadow-xs"
                    : "text-[#64748B] hover:text-[#0F172A]"
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        {visibleIncidents.length > 0 ? (
          <>
            <div className="divide-y divide-[#E1EFE5]">
              {visibleIncidents.map((inc) => {
                const isHealthy = inc.newStatus === "HEALTHY";
                return (
                  <div
                    key={inc.id}
                    className="px-6 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-[#F8FBF9]"
                  >
                    <div className="flex items-start gap-3">
                      <div
                        className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${
                          isHealthy
                            ? "bg-[#E8F5ED] text-[#009A60]"
                            : inc.newStatus === "DEGRADED"
                              ? "bg-amber-50 text-amber-700"
                              : "bg-rose-50 text-rose-600"
                        }`}
                      >
                        {isHealthy ? (
                          <ArrowUpRight className="w-4 h-4" />
                        ) : (
                          <AlertTriangle className="w-4 h-4" />
                        )}
                      </div>
                      <div className="space-y-0.5">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-[15px] font-semibold text-[#0F172A]">
                            {inc.moduleName}
                          </span>
                          <span
                            className={`px-2.5 py-0.5 rounded-full text-[11px] font-semibold ${
                              isHealthy
                                ? "bg-[#E8F5ED] text-[#009A60]"
                                : inc.newStatus === "DEGRADED"
                                  ? "bg-amber-50 text-amber-700"
                                  : "bg-rose-50 text-rose-600"
                            }`}
                          >
                            {isHealthy ? "Back to healthy" : inc.newStatus}
                          </span>
                        </div>
                        <p className="text-[13px] text-[#64748B] font-normal">{inc.message}</p>
                      </div>
                    </div>
                    <span className="text-[12px] text-[#94A3B8] whitespace-nowrap">
                      {new Date(inc.timestamp).toLocaleString()}
                    </span>
                  </div>
                );
              })}
            </div>
            {filteredIncidents.length > INCIDENTS_PER_PAGE && (
              <div className="px-6 py-3.5 bg-[#FAFCFB] border-t border-[#E1EFE5] flex flex-wrap items-center justify-between gap-3">
                <span className="text-[12px] text-[#64748B]">
                  Showing {(safeIncidentsPage - 1) * INCIDENTS_PER_PAGE + 1}–
                  {Math.min(safeIncidentsPage * INCIDENTS_PER_PAGE, filteredIncidents.length)} of{" "}
                  {filteredIncidents.length} changes
                </span>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    disabled={safeIncidentsPage <= 1}
                    onClick={() => setIncidentsPage((p) => Math.max(1, p - 1))}
                    className="px-3 py-1.5 rounded-lg border border-[#E1EFE5] bg-white text-[13px] font-medium text-[#334155] hover:bg-[#F5FAF6] disabled:opacity-45 disabled:cursor-not-allowed cursor-pointer transition-colors"
                  >
                    Previous
                  </button>
                  {Array.from({ length: totalIncidentPages }, (_, idx) => idx + 1).map((pageNum) => (
                    <button
                      key={pageNum}
                      type="button"
                      onClick={() => setIncidentsPage(pageNum)}
                      className={`min-w-[32px] h-8 px-2 rounded-lg text-[13px] transition-colors cursor-pointer ${
                        pageNum === safeIncidentsPage
                          ? "bg-[#009A60] text-white font-semibold"
                          : "border border-[#E1EFE5] bg-white text-[#475569] font-medium hover:bg-[#F5FAF6]"
                      }`}
                    >
                      {pageNum}
                    </button>
                  ))}
                  <button
                    type="button"
                    disabled={safeIncidentsPage >= totalIncidentPages}
                    onClick={() => setIncidentsPage((p) => Math.min(totalIncidentPages, p + 1))}
                    className="px-3 py-1.5 rounded-lg border border-[#E1EFE5] bg-white text-[13px] font-medium text-[#334155] hover:bg-[#F5FAF6] disabled:opacity-45 disabled:cursor-not-allowed cursor-pointer transition-colors"
                  >
                    Next
                  </button>
                </div>
              </div>
            )}
          </>
        ) : (
          <div className="px-6 py-10 text-center">
            <div className="w-12 h-12 rounded-2xl bg-[#E8F5ED] text-[#009A60] flex items-center justify-center mx-auto mb-3">
              <CheckCircle2 className="w-6 h-6" />
            </div>
            <p className="text-[16px] font-semibold text-[#0F172A]">
              No status changes recorded
            </p>
            <p className="text-[14px] text-[#64748B] mt-1">
              Whenever any module becomes degraded, goes down, or recovers, it will appear here and alert Super Admins immediately.
            </p>
          </div>
        )}
      </div>

      {/* Upgrade Options Modal */}
      {showUpgradeModal && (
        <div
          className="fixed inset-0 z-50 bg-[#0F172A]/50 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setShowUpgradeModal(false)}
        >
          <div
            className="w-full max-w-2xl rounded-3xl bg-white border border-[#E1EFE5] shadow-2xl overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-6 py-4 border-b border-[#E1EFE5] flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-[#E8F5ED] text-[#009A60] flex items-center justify-center">
                  <TrendingUp className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-[18px] font-semibold text-[#0F172A]">
                    Server Scaling &amp; Upgrade Tiers
                  </h3>
                  <p className="text-[12px] text-[#94A3B8]">
                    Detected current host: {cap?.detectedPlan || "Auto-detected"}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowUpgradeModal(false)}
                className="w-9 h-9 rounded-xl border border-[#E1EFE5] flex items-center justify-center text-[#64748B] hover:bg-slate-50 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-6 space-y-3 max-h-[65vh] overflow-y-auto">
              {UPGRADE_TIERS.map((tier) => (
                <div
                  key={tier.name}
                  className="rounded-2xl border border-[#E1EFE5] bg-[#FAFCFB] p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                >
                  <div className="space-y-1">
                    <div className="flex items-center gap-2">
                      <Server className="w-4 h-4 text-[#009A60]" />
                      <span className="text-[15px] font-semibold text-[#0F172A]">
                        {tier.name}
                      </span>
                    </div>
                    <p className="text-[13px] text-[#475569] font-medium">{tier.specs}</p>
                    <p className="text-[12px] text-[#64748B]">{tier.bestFor}</p>
                  </div>
                  <span className="px-3 py-1 rounded-full bg-[#E8F5ED] text-[#009A60] text-[12px] font-semibold whitespace-nowrap self-start sm:self-center">
                    {tier.players}
                  </span>
                </div>
              ))}
            </div>
            <div className="px-6 py-4 border-t border-[#E1EFE5] bg-[#FAFCFB] flex justify-end">
              <button
                type="button"
                onClick={() => setShowUpgradeModal(false)}
                className="px-5 py-2.5 rounded-xl bg-[#009A60] hover:bg-[#008754] text-white text-[14px] font-medium cursor-pointer"
              >
                Done
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
