"use client";

import { useState, useEffect, useCallback, useMemo } from "react";
import {
  Activity,
  AlertTriangle,
  CheckCircle2,
  Cpu,
  Database,
  HardDrive,
  RefreshCw,
  Search,
  Server,
  ShieldCheck,
  TrendingUp,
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

function formatUptime(seconds: number): string {
  const days = Math.floor(seconds / 86400);
  const hours = Math.floor((seconds % 86400) / 3600);
  const mins = Math.floor((seconds % 3600) / 60);
  if (days > 0) return `${days}d ${hours}h ${mins}m`;
  if (hours > 0) return `${hours}h ${mins}m`;
  return `${mins}m ${seconds % 60}s`;
}

function formatTime(iso?: string): string {
  if (!iso) return "—";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "—";
  return d.toLocaleTimeString([], {
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  });
}

function getStatusPill(status: ModuleHealthStatus) {
  if (status === "HEALTHY") {
    return {
      cls: "bg-[#E8F5ED] text-[#009A60]",
      dot: "bg-[#009A60]",
      label: "HEALTHY",
    };
  }
  if (status === "DEGRADED") {
    return {
      cls: "bg-amber-50 text-amber-700",
      dot: "bg-amber-500",
      label: "DEGRADED",
    };
  }
  return {
    cls: "bg-rose-50 text-rose-600",
    dot: "bg-rose-500",
    label: "DOWN",
  };
}

function getCapacityPill(status?: CapacityUpgradeStatus) {
  if (status === "UPGRADE_NOW") {
    return {
      cls: "bg-rose-50 text-rose-600",
      dot: "bg-rose-500",
      label: "UPGRADE RECOMMENDED NOW",
    };
  }
  if (status === "PLAN_UPGRADE_SOON") {
    return {
      cls: "bg-amber-50 text-amber-700",
      dot: "bg-amber-500",
      label: "PLAN UPGRADE SOON",
    };
  }
  return {
    cls: "bg-[#E8F5ED] text-[#009A60]",
    dot: "bg-[#009A60]",
    label: "COMFORTABLE HEADROOM",
  };
}

export default function SuperAdminSystemHealthPage() {
  const [report, setReport] = useState<SystemHealthReport | null>(null);
  const [loading, setLoading] = useState(true);
  const [running, setRunning] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [categoryFilter, setCategoryFilter] = useState<string>("ALL");
  const [searchQuery, setSearchQuery] = useState("");

  const fetchReport = useCallback(async (forceRun = false) => {
    if (forceRun) setRunning(true);
    try {
      const token = getAuthToken();
      const headers: Record<string, string> = {
        "Content-Type": "application/json",
      };
      if (token) {
        headers.Authorization = `Bearer ${token}`;
      }
      const url = forceRun
        ? `${API_BASE}/health/modules/run`
        : `${API_BASE}/health/modules`;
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
      if (!res.ok) {
        throw new Error(`Diagnostics request failed (HTTP ${res.status})`);
      }
      const data: SystemHealthReport = await res.json();
      setReport(data);
      setError(null);
      if (forceRun) {
        toast.success(
          data.overallStatus === "HEALTHY"
            ? `All ${data.totalCount} modules passed live diagnostics (${data.avgLatencyMs} ms avg).`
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
      if (!document.hidden) {
        fetchReport(false);
      }
    }, 30_000);
    return () => window.clearInterval(interval);
  }, [fetchReport]);

  const filteredModules = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return (report?.modules || []).filter((m) => {
      const matchCat = categoryFilter === "ALL" || m.category === categoryFilter;
      if (!matchCat) return false;
      if (!q) return true;
      return (
        m.name.toLowerCase().includes(q) ||
        m.category.toLowerCase().includes(q) ||
        m.summary.toLowerCase().includes(q) ||
        m.status.toLowerCase().includes(q)
      );
    });
  }, [report?.modules, categoryFilter, searchQuery]);

  const cap = report?.capacity;
  const capacityPill = getCapacityPill(cap?.upgradeStatus);

  return (
    <div className="space-y-8 w-full max-w-full pb-12 font-sans">
      {/* Error Banner */}
      {error && (
        <div className="rounded-2xl border border-rose-200 bg-rose-50 px-5 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <XCircle className="w-5 h-5 text-rose-600 shrink-0" />
            <div>
              <p className="text-[14px] font-semibold text-rose-700">
                Diagnostics Probe Unreachable
              </p>
              <p className="text-[13px] text-rose-600 font-normal">{error}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => fetchReport(true)}
            className="px-4 py-2 rounded-xl bg-white border border-rose-200 text-rose-700 text-[13px] font-medium hover:bg-rose-100 shrink-0"
          >
            Retry Probe
          </button>
        </div>
      )}

      {/* 1. Tournament-Consistent KPI Stat Strip */}
      <StatStrip>
        <StatItem
          label="Healthy Modules"
          value={
            loading ? "—" : `${report?.healthyCount ?? 0} / ${report?.totalCount ?? 10}`
          }
          badge={
            report ? (
              <span
                className={`px-1.5 py-0.5 rounded-md text-[11px] font-semibold ${
                  report.overallStatus === "HEALTHY"
                    ? "bg-[#E8F5ED] text-[#009A60]"
                    : report.overallStatus === "DEGRADED"
                      ? "bg-amber-50 text-amber-700"
                      : "bg-rose-50 text-rose-600"
                }`}
              >
                {report.overallStatus}
              </span>
            ) : null
          }
          caption={
            report && (report.downCount > 0 || report.degradedCount > 0)
              ? `${report.downCount} down · ${report.degradedCount} degraded`
              : "All 10 platform modules monitored"
          }
        />

        <StatItem
          label="Average Probe Latency"
          value={loading ? "—" : `${report?.avgLatencyMs ?? 0} ms`}
          caption={
            report ? `Last checked at ${formatTime(report.checkedAt)}` : "Live DB, Redis & API checks"
          }
        />

        <StatItem
          label="Host Memory & DB"
          value={loading || !cap ? "—" : `${cap.ramUsagePct}%`}
          badge={
            cap && cap.ramUsagePct >= 75 ? (
              <span className="px-1.5 py-0.5 rounded-md text-[11px] font-semibold bg-rose-50 text-rose-500">
                HIGH
              </span>
            ) : null
          }
          caption={
            cap
              ? `Node RSS ${cap.processRssMb} MB · DB ${cap.dbSizeMb ?? "—"} MB`
              : "Auto-detected runtime memory"
          }
        />

        <StatItem
          label="Estimated Peak Capacity"
          value={
            loading || !cap
              ? "—"
              : `~${cap.estimatedConcurrentPlayers.toLocaleString()}`
          }
          caption={
            report
              ? `Concurrent players · Uptime ${formatUptime(report.uptimeSeconds)}`
              : "Auto-forecasted headroom"
          }
        />
      </StatStrip>

      {/* 2. Auto-Detected Server Plan & Capacity Upgrade Advisor */}
      <div className="bg-white rounded-3xl border border-[#E1EFE5] shadow-xs overflow-hidden">
        <div className="px-6 py-5 border-b border-[#E1EFE5] flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3.5">
            <div className="w-10 h-10 rounded-xl bg-[#E8F5ED] text-[#009A60] flex items-center justify-center shrink-0">
              <TrendingUp className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-[16px] font-semibold text-[#0F172A]">
                Server Plan Detection &amp; Upgrade Forecast
              </h2>
              <p className="text-[14px] text-[#64748B] font-normal mt-0.5">
                Auto-detected infrastructure tier, real-time utilization, and growth upgrade recommendations.
              </p>
            </div>
          </div>
          <span
            className={`inline-flex items-center gap-2 px-3 py-1 rounded-full text-[12px] font-semibold uppercase ${capacityPill.cls}`}
          >
            <span className={`w-2 h-2 rounded-full ${capacityPill.dot}`} />
            {capacityPill.label}
          </span>
        </div>

        <div className="p-6 space-y-6">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="rounded-2xl border border-[#E1EFE5] bg-[#FAFCFB] p-4 space-y-1">
              <span className="text-[11px] font-medium uppercase tracking-[0.14em] text-[#94A3B8] flex items-center gap-1.5">
                <Server className="w-3.5 h-3.5 text-[#009A60]" />
                Detected Plan
              </span>
              <p className="text-[15px] font-semibold text-[#0F172A]">
                {cap ? cap.detectedPlan : "Detecting..."}
              </p>
              <p className="text-[12px] text-[#94A3B8]">
                {cap ? `${cap.provider} · ${cap.nodeVersion}` : "Runtime environment"}
              </p>
            </div>

            <div className="rounded-2xl border border-[#E1EFE5] bg-[#FAFCFB] p-4 space-y-1.5">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-medium uppercase tracking-[0.14em] text-[#94A3B8] flex items-center gap-1.5">
                  <Cpu className="w-3.5 h-3.5 text-[#009A60]" />
                  RAM Utilization
                </span>
                <span className="text-[12px] font-semibold text-[#0F172A]">
                  {cap ? `${cap.ramUsagePct}%` : "—"}
                </span>
              </div>
              <div className="w-full h-2 rounded-full bg-[#E1EFE5] overflow-hidden">
                <div
                  className={`h-full rounded-full transition-all ${
                    (cap?.ramUsagePct ?? 0) >= 85
                      ? "bg-rose-500"
                      : (cap?.ramUsagePct ?? 0) >= 70
                        ? "bg-amber-500"
                        : "bg-[#009A60]"
                  }`}
                  style={{ width: `${Math.min(cap?.ramUsagePct ?? 0, 100)}%` }}
                />
              </div>
              <p className="text-[12px] text-[#94A3B8]">
                {cap
                  ? `${cap.usedRamMb.toLocaleString()} / ${cap.totalRamMb.toLocaleString()} MB · Heap ${cap.heapUsedMb}/${cap.heapTotalMb} MB`
                  : "—"}
              </p>
            </div>

            <div className="rounded-2xl border border-[#E1EFE5] bg-[#FAFCFB] p-4 space-y-1.5">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-medium uppercase tracking-[0.14em] text-[#94A3B8] flex items-center gap-1.5">
                  <Database className="w-3.5 h-3.5 text-[#009A60]" />
                  PostgreSQL Pool
                </span>
                <span className="text-[12px] font-semibold text-[#0F172A]">
                  {cap?.dbConnectionPct != null ? `${cap.dbConnectionPct}%` : "—"}
                </span>
              </div>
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
              <p className="text-[12px] text-[#94A3B8]">
                {cap?.dbActiveConnections != null
                  ? `${cap.dbActiveConnections} / ${cap.dbMaxConnections} connections · ${cap.dbSizeMb ?? "—"} MB`
                  : "Live connection telemetry"}
              </p>
            </div>

            <div className="rounded-2xl border border-[#E1EFE5] bg-[#FAFCFB] p-4 space-y-1">
              <span className="text-[11px] font-medium uppercase tracking-[0.14em] text-[#94A3B8] flex items-center gap-1.5">
                <HardDrive className="w-3.5 h-3.5 text-[#009A60]" />
                Next Upgrade Target
              </span>
              <p className="text-[15px] font-semibold text-[#0F172A]">
                {cap?.recommendedNextPlan || "Current Tier Sufficient"}
              </p>
              <p className="text-[12px] text-[#94A3B8]">
                {cap ? `${cap.cpuCores} vCPU · Load ${cap.loadAvg1m} · ${cap.platform}` : "—"}
              </p>
            </div>
          </div>

          {/* Upgrade Recommendations List */}
          {cap && cap.recommendations.length > 0 && (
            <div className="rounded-2xl bg-[#F5FAF6] border border-[#E1EFE5] p-4 space-y-2">
              <span className="text-[11px] font-medium uppercase tracking-[0.14em] text-[#009A60] block">
                CAPACITY &amp; SCALING RECOMMENDATIONS
              </span>
              <ul className="space-y-1.5">
                {cap.recommendations.map((rec, i) => (
                  <li
                    key={i}
                    className="flex items-start gap-2.5 text-[14px] text-[#0F172A] font-normal"
                  >
                    {cap.upgradeStatus === "COMFORTABLE" ? (
                      <CheckCircle2 className="w-4 h-4 text-[#009A60] shrink-0 mt-0.5" />
                    ) : (
                      <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                    )}
                    <span>{rec}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      </div>

      {/* 3. Tournament-Style Module Diagnostics Table Card */}
      <div className="bg-white rounded-3xl border border-[#E1EFE5] shadow-xs overflow-hidden">
        {/* Card Toolbar matching Tournaments Page */}
        <div className="px-6 py-5 border-b border-[#E1EFE5] flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div>
            <h2 className="text-[16px] font-semibold text-[#0F172A]">
              Live Platform Module Diagnostics
            </h2>
            <p className="text-[14px] text-[#64748B] font-normal mt-0.5">
              Background monitor runs every 5 minutes and alerts Super Admins immediately on outage.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            {/* Search Input (15px unified) */}
            <div className="relative">
              <Search className="w-4 h-4 text-[#94A3B8] absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Filter modules..."
                className="h-10 pl-10 pr-4 rounded-xl bg-[#F4F7F5] border border-[#E1EFE5] text-[15px] text-[#0F172A] placeholder:text-[#94A3B8] focus:outline-none focus:border-[#009A60] w-56"
              />
            </div>

            {/* Segmented Control */}
            <div className="inline-flex p-1 bg-[#F4F7F5] rounded-xl border border-[#E1EFE5]">
              {["ALL", "Infrastructure", "Core Golf", "Social & Commerce"].map((cat) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setCategoryFilter(cat)}
                  className={`px-3 py-1.5 rounded-lg text-[13px] font-medium transition-colors cursor-pointer ${
                    categoryFilter === cat
                      ? "bg-white text-[#009A60] font-semibold shadow-xs"
                      : "text-[#64748B] hover:text-[#0F172A]"
                  }`}
                >
                  {cat === "ALL" ? "All" : cat}
                </button>
              ))}
            </div>

            {/* Primary Action Button */}
            <button
              type="button"
              onClick={() => fetchReport(true)}
              disabled={running}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#009A60] hover:bg-[#008754] disabled:opacity-60 text-white text-[14px] font-medium shadow-lg shadow-[#009A60]/25 transition-colors cursor-pointer"
            >
              <RefreshCw className={`w-4 h-4 ${running ? "animate-spin" : ""}`} />
              {running ? "Running..." : "Run Diagnostics Now"}
            </button>
          </div>
        </div>

        {/* Table */}
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-[#FAFCFB] border-b border-[#E1EFE5]">
                <th className="px-6 py-4 text-[12px] font-medium uppercase tracking-[0.14em] text-[#94A3B8]">
                  Module
                </th>
                <th className="px-6 py-4 text-[12px] font-medium uppercase tracking-[0.14em] text-[#94A3B8]">
                  Category
                </th>
                <th className="px-6 py-4 text-[12px] font-medium uppercase tracking-[0.14em] text-[#94A3B8]">
                  Live Telemetry
                </th>
                <th className="px-6 py-4 text-[12px] font-medium uppercase tracking-[0.14em] text-[#94A3B8]">
                  Latency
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
                  return (
                    <tr key={mod.id} className="hover:bg-[#F8FBF9] transition-colors">
                      <td className="px-6 py-4">
                        <div className="flex items-center gap-3">
                          <div className="w-9 h-9 rounded-xl bg-[#E8F5ED] text-[#009A60] flex items-center justify-center shrink-0">
                            <CatIcon className="w-4.5 h-4.5" />
                          </div>
                          <div>
                            <div className="text-[16px] font-medium text-[#0F172A]">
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
                      <td className="px-6 py-4">
                        <span className="text-[12px] font-medium uppercase tracking-[0.14em] text-[#94A3B8]">
                          {mod.category}
                        </span>
                      </td>
                      <td className="px-6 py-4 text-[14px] text-[#64748B] font-normal">
                        {mod.summary}
                      </td>
                      <td className="px-6 py-4 text-[14px] font-semibold text-[#0F172A] tabular-nums whitespace-nowrap">
                        {mod.latencyMs} ms
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap">
                        <span
                          className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[12px] font-semibold uppercase ${pill.cls}`}
                        >
                          <span className={`w-1.5 h-1.5 rounded-full ${pill.dot}`} />
                          {pill.label}
                        </span>
                      </td>
                      <td className="px-6 py-4 text-right text-[12px] text-[#94A3B8] whitespace-nowrap">
                        {formatTime(mod.checkedAt)}
                      </td>
                    </tr>
                  );
                })
              ) : (
                <tr>
                  <td colSpan={6} className="px-6 py-10 text-center text-[14px] text-[#64748B]">
                    No modules match your current filter.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        {/* Footer Strip matching Tournaments Page */}
        <div className="px-6 py-4 bg-[#FAFCFB] border-t border-[#E1EFE5]/70 flex flex-wrap items-center justify-between gap-3 text-[12px] text-[#94A3B8]">
          <span>
            Showing {filteredModules.length} of {report?.totalCount ?? 10} platform modules
          </span>
          <span className="inline-flex items-center gap-1.5 text-[#64748B]">
            <ShieldCheck className="w-4 h-4 text-[#009A60]" />
            Protected by Super Admin cookie session + 5-min automated alerting
          </span>
        </div>
      </div>

      {/* 4. Recent Status Transitions & Alerts */}
      <div className="bg-white rounded-3xl border border-[#E1EFE5] shadow-xs overflow-hidden">
        <div className="px-6 py-5 border-b border-[#E1EFE5] flex items-center justify-between">
          <div>
            <h2 className="text-[16px] font-semibold text-[#0F172A]">
              Recent Status Transitions &amp; Alerts
            </h2>
            <p className="text-[14px] text-[#64748B] font-normal mt-0.5">
              Automatic state changes detected by the background monitor (Healthy ↔ Degraded / Down).
            </p>
          </div>
          <Server className="w-5 h-5 text-[#94A3B8]" />
        </div>

        {report && report.incidents.length > 0 ? (
          <div className="divide-y divide-[#E1EFE5]/60">
            {report.incidents.map((inc) => {
              const pill = getStatusPill(inc.newStatus);
              return (
                <div
                  key={inc.id}
                  className="px-6 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-[#F8FBF9]"
                >
                  <div className="space-y-1">
                    <div className="flex items-center gap-2.5">
                      <span
                        className={`px-2.5 py-0.5 rounded-full text-[11px] font-semibold uppercase ${pill.cls}`}
                      >
                        {inc.previousStatus} → {inc.newStatus}
                      </span>
                      <span className="text-[15px] font-semibold text-[#0F172A]">
                        {inc.moduleName}
                      </span>
                    </div>
                    <p className="text-[14px] text-[#64748B] font-normal">{inc.message}</p>
                  </div>
                  <span className="text-[12px] text-[#94A3B8] whitespace-nowrap">
                    {new Date(inc.timestamp).toLocaleString()}
                  </span>
                </div>
              );
            })}
          </div>
        ) : (
          <div className="px-6 py-10 text-center">
            <div className="w-12 h-12 rounded-2xl bg-[#E8F5ED] text-[#009A60] flex items-center justify-center mx-auto mb-3">
              <CheckCircle2 className="w-6 h-6" />
            </div>
            <p className="text-[16px] font-semibold text-[#0F172A]">
              No Module Outages Recorded
            </p>
            <p className="text-[14px] text-[#64748B] font-normal mt-1">
              Whenever any module becomes degraded or unresponsive, it will appear here and alert all Super Admins immediately.
            </p>
          </div>
        )}
      </div>
    </div>
  );
}
