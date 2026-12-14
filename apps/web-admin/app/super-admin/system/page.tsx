"use client";

import { useState, useEffect, useCallback } from "react";
import {
  Activity,
  AlertTriangle,
  CheckCircle2,
  Clock,
  Cpu,
  Database,
  RefreshCw,
  Server,
  ShieldCheck,
  XCircle,
  Zap,
} from "lucide-react";
import { getAuthToken } from "@/lib/api/auth";
import { toast } from "sonner";

type ModuleHealthStatus = "HEALTHY" | "DEGRADED" | "DOWN";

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

function formatTimestamp(iso?: string): string {
  if (!iso) return "—";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "—";
  return d.toLocaleTimeString([], {
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  });
}

function getStatusBadge(status: ModuleHealthStatus) {
  if (status === "HEALTHY") {
    return {
      pill: "bg-[#E8F5ED] text-[#009A60]",
      dot: "bg-[#009A60]",
      label: "HEALTHY",
      Icon: CheckCircle2,
    };
  }
  if (status === "DEGRADED") {
    return {
      pill: "bg-amber-50 text-amber-700",
      dot: "bg-amber-500",
      label: "DEGRADED",
      Icon: AlertTriangle,
    };
  }
  return {
    pill: "bg-rose-50 text-rose-600",
    dot: "bg-rose-500",
    label: "DOWN",
    Icon: XCircle,
  };
}

export default function SuperAdminSystemHealthPage() {
  const [report, setReport] = useState<SystemHealthReport | null>(null);
  const [loading, setLoading] = useState(true);
  const [running, setRunning] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [categoryFilter, setCategoryFilter] = useState<string>("ALL");

  const fetchReport = useCallback(async (forceRun = false) => {
    const token = getAuthToken();
    if (!token) {
      setError("Authentication required to view System Health diagnostics.");
      setLoading(false);
      return;
    }
    if (forceRun) setRunning(true);
    try {
      const url = forceRun
        ? `${API_BASE}/health/modules/run`
        : `${API_BASE}/health/modules`;
      const res = await fetch(url, {
        method: forceRun ? "POST" : "GET",
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
        },
        cache: "no-store",
      });
      if (!res.ok) {
        throw new Error(`Diagnostics request failed (${res.status})`);
      }
      const data: SystemHealthReport = await res.json();
      setReport(data);
      setError(null);
      if (forceRun) {
        toast.success(
          data.overallStatus === "HEALTHY"
            ? `All ${data.totalCount} modules passed diagnostics (${data.avgLatencyMs}ms avg).`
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

  const filteredModules = (report?.modules || []).filter(
    (m) => categoryFilter === "ALL" || m.category === categoryFilter
  );

  const overallBadge = getStatusBadge(report?.overallStatus || "HEALTHY");

  return (
    <div className="space-y-8 w-full max-w-full pb-12 font-sans">
      {/* Header Row */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-[20px] font-semibold text-[#0F172A]">
            System Health & Module Monitor
          </h1>
          <p className="text-[14px] text-[#64748B] font-normal mt-0.5">
            Live probe diagnostics across all 10 OpenClubOS modules with automatic Super Admin alerts every 5 minutes.
          </p>
        </div>
        <div className="flex items-center gap-3">
          {report && (
            <span
              className={`inline-flex items-center gap-2 px-3 py-1.5 rounded-full text-[12px] font-semibold uppercase ${overallBadge.pill}`}
            >
              <span className={`w-2 h-2 rounded-full ${overallBadge.dot}`} />
              {report.overallStatus === "HEALTHY"
                ? "ALL SYSTEMS OPERATIONAL"
                : report.overallStatus === "DEGRADED"
                  ? "DEGRADED PERFORMANCE"
                  : "INCIDENT DETECTED"}
            </span>
          )}
          <button
            type="button"
            onClick={() => fetchReport(true)}
            disabled={running}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#009A60] hover:bg-[#008754] disabled:opacity-60 text-white text-[14px] font-medium shadow-lg shadow-[#009A60]/25 transition-colors"
          >
            <RefreshCw className={`w-4 h-4 ${running ? "animate-spin" : ""}`} />
            {running ? "Running Probes..." : "Run Diagnostics Now"}
          </button>
        </div>
      </div>

      {error && (
        <div className="rounded-2xl border border-rose-200 bg-rose-50 px-5 py-4 flex items-center justify-between gap-4">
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
            className="px-4 py-2 rounded-xl bg-white border border-rose-200 text-rose-700 text-[13px] font-medium hover:bg-rose-100"
          >
            Retry
          </button>
        </div>
      )}

      {/* Top KPI Summary Strip */}
      <div className="w-full bg-white rounded-3xl border border-[#E1EFE5] shadow-xs p-6 sm:p-8 flex flex-col md:flex-row items-stretch md:items-center justify-between gap-6 md:gap-0">
        <div className="flex flex-col gap-1.5 flex-1 md:px-6 first:md:pl-0">
          <span className="text-[12px] font-medium uppercase tracking-[0.14em] text-[#94A3B8]">
            Healthy Modules
          </span>
          <span className="text-3xl sm:text-4xl font-semibold text-[#009A60]">
            {loading ? "—" : `${report?.healthyCount ?? 0} / ${report?.totalCount ?? 10}`}
          </span>
          <span className="text-[12px] text-[#94A3B8]">
            {report && (report.downCount > 0 || report.degradedCount > 0)
              ? `${report.downCount} down · ${report.degradedCount} degraded`
              : "All modules passing live checks"}
          </span>
        </div>

        <div className="hidden md:block w-px h-14 bg-[#E1EFE5] shrink-0" />

        <div className="flex flex-col gap-1.5 flex-1 md:px-6">
          <span className="text-[12px] font-medium uppercase tracking-[0.14em] text-[#94A3B8]">
            Avg Probe Latency
          </span>
          <span className="text-3xl sm:text-4xl font-semibold text-[#0F172A]">
            {loading ? "—" : `${report?.avgLatencyMs ?? 0} ms`}
          </span>
          <span className="text-[12px] text-[#94A3B8]">
            Across DB, Redis, Queue & APIs
          </span>
        </div>

        <div className="hidden md:block w-px h-14 bg-[#E1EFE5] shrink-0" />

        <div className="flex flex-col gap-1.5 flex-1 md:px-6">
          <span className="text-[12px] font-medium uppercase tracking-[0.14em] text-[#94A3B8]">
            Process Uptime
          </span>
          <span className="text-3xl sm:text-4xl font-semibold text-[#0F172A]">
            {loading ? "—" : formatUptime(report?.uptimeSeconds ?? 0)}
          </span>
          <span className="text-[12px] text-[#94A3B8]">
            RSS Memory: {report?.memoryMb ?? 0} MB
          </span>
        </div>

        <div className="hidden md:block w-px h-14 bg-[#E1EFE5] shrink-0" />

        <div className="flex flex-col gap-1.5 flex-1 md:px-6 last:md:pr-0">
          <span className="text-[12px] font-medium uppercase tracking-[0.14em] text-[#94A3B8]">
            Last Checked
          </span>
          <span className="text-2xl sm:text-3xl font-semibold text-[#0F172A]">
            {loading ? "—" : formatTimestamp(report?.checkedAt)}
          </span>
          <span className="text-[12px] text-[#94A3B8]">
            Auto-alerts Super Admins on failure
          </span>
        </div>
      </div>

      {/* Category Filter Pills */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="inline-flex p-1 bg-white rounded-xl border border-[#E1EFE5] gap-1">
          {["ALL", "Infrastructure", "Core Golf", "Social & Commerce"].map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setCategoryFilter(cat)}
              className={`px-3.5 py-2 rounded-lg text-[13px] font-medium transition-colors ${
                categoryFilter === cat
                  ? "bg-[#E8F5ED] text-[#009A60] font-semibold"
                  : "text-[#64748B] hover:text-[#0F172A]"
              }`}
            >
              {cat === "ALL" ? "All Modules (10)" : cat}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-2 text-[13px] text-[#64748B]">
          <ShieldCheck className="w-4 h-4 text-[#009A60]" />
          <span>Background monitor runs every 5 minutes with bell alerts</span>
        </div>
      </div>

      {/* Modules Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
        {loading
          ? Array.from({ length: 6 }).map((_, idx) => (
              <div
                key={idx}
                className="bg-white rounded-3xl border border-[#E1EFE5] p-6 animate-pulse space-y-4"
              >
                <div className="flex items-center justify-between">
                  <div className="h-5 w-40 bg-slate-100 rounded-lg" />
                  <div className="h-6 w-20 bg-slate-100 rounded-full" />
                </div>
                <div className="h-4 w-56 bg-slate-100 rounded" />
                <div className="h-3 w-28 bg-slate-100 rounded" />
              </div>
            ))
          : filteredModules.map((mod) => {
              const badge = getStatusBadge(mod.status);
              const StatusIcon = badge.Icon;
              const CatIcon =
                mod.category === "Infrastructure"
                  ? Database
                  : mod.category === "Core Golf"
                    ? Activity
                    : Zap;
              return (
                <div
                  key={mod.id}
                  className={`bg-white rounded-3xl border p-6 shadow-xs flex flex-col justify-between gap-4 transition-colors ${
                    mod.status === "DOWN"
                      ? "border-rose-300 bg-rose-50/20"
                      : mod.status === "DEGRADED"
                        ? "border-amber-200 bg-amber-50/15"
                        : "border-[#E1EFE5]"
                  }`}
                >
                  <div className="space-y-3">
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex items-center gap-3 min-w-0">
                        <div className="w-10 h-10 rounded-xl bg-[#E8F5ED] text-[#009A60] flex items-center justify-center shrink-0">
                          <CatIcon className="w-5 h-5" />
                        </div>
                        <div className="min-w-0">
                          <h3 className="text-[15px] font-semibold text-[#0F172A] truncate">
                            {mod.name}
                          </h3>
                          <p className="text-[11px] font-medium uppercase tracking-[0.14em] text-[#94A3B8]">
                            {mod.category}
                          </p>
                        </div>
                      </div>
                      <span
                        className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-semibold uppercase shrink-0 ${badge.pill}`}
                      >
                        <StatusIcon className="w-3.5 h-3.5" />
                        {badge.label}
                      </span>
                    </div>

                    <p className="text-[14px] text-[#64748B] font-normal">
                      {mod.summary}
                    </p>

                    {mod.error && (
                      <div className="rounded-xl bg-rose-50 border border-rose-200 px-3.5 py-2.5 text-[12px] text-rose-700 font-normal">
                        {mod.error}
                      </div>
                    )}
                  </div>

                  <div className="pt-3 border-t border-[#E1EFE5]/80 flex items-center justify-between text-[12px] text-[#94A3B8]">
                    <span className="inline-flex items-center gap-1.5 font-medium text-[#64748B]">
                      <Cpu className="w-3.5 h-3.5 text-[#009A60]" />
                      {mod.latencyMs} ms
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <Clock className="w-3.5 h-3.5" />
                      {formatTimestamp(mod.checkedAt)}
                    </span>
                  </div>
                </div>
              );
            })}
      </div>

      {/* Recent Incident Timeline */}
      <div className="bg-white rounded-3xl border border-[#E1EFE5] shadow-xs overflow-hidden">
        <div className="px-6 py-5 border-b border-[#E1EFE5] flex items-center justify-between">
          <div>
            <h2 className="text-[16px] font-semibold text-[#0F172A]">
              Recent Status Transitions & Alerts
            </h2>
            <p className="text-[13px] text-[#64748B] mt-0.5">
              Automatic state changes detected by the background monitor (Healthy ↔ Degraded / Down).
            </p>
          </div>
          <Server className="w-5 h-5 text-[#94A3B8]" />
        </div>

        {report && report.incidents.length > 0 ? (
          <div className="divide-y divide-[#E1EFE5]/60">
            {report.incidents.map((inc) => {
              const badge = getStatusBadge(inc.newStatus);
              return (
                <div
                  key={inc.id}
                  className="px-6 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-[#F8FBF9]"
                >
                  <div className="space-y-1">
                    <div className="flex items-center gap-2.5">
                      <span
                        className={`px-2.5 py-0.5 rounded-full text-[11px] font-semibold uppercase ${badge.pill}`}
                      >
                        {inc.previousStatus} → {inc.newStatus}
                      </span>
                      <span className="text-[14px] font-semibold text-[#0F172A]">
                        {inc.moduleName}
                      </span>
                    </div>
                    <p className="text-[13px] text-[#64748B]">{inc.message}</p>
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
            <p className="text-[15px] font-semibold text-[#0F172A]">
              No Module Outages Recorded
            </p>
            <p className="text-[13px] text-[#64748B] mt-1">
              Whenever any module becomes degraded or unresponsive, it will appear here and alert all Super Admins immediately.
            </p>
          </div>
        )}
      </div>
    </div>
  );
}
