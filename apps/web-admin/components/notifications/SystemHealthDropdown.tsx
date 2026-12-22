"use client";

import { useState, useEffect, useCallback, useRef } from "react";
import Link from "next/link";
import {
  Activity,
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  RefreshCw,
  XCircle,
} from "lucide-react";
import { getAuthToken } from "@/lib/api/auth";
import { cn } from "@/lib/utils";

type ModuleHealthStatus = "HEALTHY" | "DEGRADED" | "DOWN";

interface HealthSummaryReport {
  overallStatus: ModuleHealthStatus;
  healthyCount: number;
  degradedCount: number;
  downCount: number;
  totalCount: number;
  avgLatencyMs: number;
  checkedAt: string;
  capacity?: {
    ramUsagePct?: number;
    upgradeStatus?: string;
  };
  modules?: Array<{
    id: string;
    name: string;
    status: ModuleHealthStatus;
    latencyMs: number;
    error?: string | null;
  }>;
  incidents?: Array<{
    id: string;
    moduleName: string;
    newStatus: ModuleHealthStatus;
    message: string;
    timestamp: string;
  }>;
}

const API_BASE = process.env.NEXT_PUBLIC_API_URL || "/api";

export function SystemHealthDropdown() {
  const [open, setOpen] = useState(false);
  const [report, setReport] = useState<HealthSummaryReport | null>(null);
  const [refreshing, setRefreshing] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  const fetchHealth = useCallback(async (forceRun = false) => {
    if (forceRun) setRefreshing(true);
    try {
      const token = getAuthToken();
      const headers: Record<string, string> = {};
      if (token) headers.Authorization = `Bearer ${token}`;
      const res = await fetch(
        forceRun ? `${API_BASE}/health/modules/run` : `${API_BASE}/health/modules`,
        {
          method: forceRun ? "POST" : "GET",
          headers,
          credentials: "include",
          cache: "no-store",
        },
      );
      if (res.ok) {
        const data: HealthSummaryReport = await res.json();
        setReport(data);
      }
    } catch {
      // Non-blocking background check
    } finally {
      if (forceRun) setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    void fetchHealth(false);
    const id = window.setInterval(() => {
      if (!document.hidden) void fetchHealth(false);
    }, 60_000);
    return () => window.clearInterval(id);
  }, [fetchHealth]);

  useEffect(() => {
    if (!open) return;
    const handleOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    document.addEventListener("mousedown", handleOutside);
    document.addEventListener("keydown", handleEsc);
    return () => {
      document.removeEventListener("mousedown", handleOutside);
      document.removeEventListener("keydown", handleEsc);
    };
  }, [open]);

  const alertCount = (report?.downCount ?? 0) + (report?.degradedCount ?? 0);
  const hasDown = (report?.downCount ?? 0) > 0;
  const hasDegraded = (report?.degradedCount ?? 0) > 0;
  const affectedModules = (report?.modules || []).filter((m) => m.status !== "HEALTHY");
  const recentIncidents = (report?.incidents || []).slice(0, 3);

  return (
    <div ref={containerRef} className="relative">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-label="System platform health"
        title={
          alertCount > 0
            ? `Platform Health: ${alertCount} module alert${alertCount > 1 ? "s" : ""}`
            : "Platform Health: All systems operational"
        }
        className={cn(
          "h-11 w-11 rounded-xl border bg-white flex items-center justify-center relative shadow-xs transition-colors cursor-pointer",
          open
            ? "border-[#009A60] text-[#009A60] bg-[#F5FAF6]"
            : hasDown
              ? "border-rose-200 text-rose-600 hover:bg-rose-50"
              : hasDegraded
                ? "border-amber-200 text-amber-600 hover:bg-amber-50"
                : "border-[#E1EFE5] text-[#475569] hover:text-[#009A60] hover:border-[#009A60]/40",
        )}
      >
        <Activity className="w-[18px] h-[18px]" />
        {alertCount > 0 ? (
          <span
            className={cn(
              "min-w-[18px] h-[18px] rounded-full text-white text-[10px] font-bold border-2 border-white absolute -top-1.5 -right-1.5 flex items-center justify-center px-1",
              hasDown ? "bg-rose-500" : "bg-amber-500",
            )}
          >
            {alertCount}
          </span>
        ) : (
          <span className="w-2.5 h-2.5 rounded-full bg-[#009A60] border-2 border-white absolute -top-0.5 -right-0.5" />
        )}
      </button>

      {open && (
        <div className="absolute right-0 mt-2.5 w-[350px] max-w-[calc(100vw-24px)] rounded-2xl border border-[#E1EFE5] bg-white shadow-2xl overflow-hidden z-50">
          {/* Header */}
          <div className="px-4 py-3.5 border-b border-[#E1EFE5] bg-[#FAFCFB] flex items-center justify-between gap-2">
            <div className="flex items-center gap-2.5 min-w-0">
              <div
                className={cn(
                  "w-8 h-8 rounded-xl flex items-center justify-center shrink-0",
                  hasDown
                    ? "bg-rose-50 text-rose-600"
                    : hasDegraded
                      ? "bg-amber-50 text-amber-600"
                      : "bg-[#E8F5ED] text-[#009A60]",
                )}
              >
                <Activity className="w-4 h-4" />
              </div>
              <div className="min-w-0">
                <p className="text-[14px] font-semibold text-[#0F172A] leading-tight">
                  Platform Health
                </p>
                <p className="text-[11px] text-[#94A3B8] truncate">
                  {report
                    ? alertCount === 0
                      ? `All ${report.totalCount} modules operational`
                      : `${report.downCount} down · ${report.degradedCount} degraded`
                    : "Checking live diagnostics..."}
                </p>
              </div>
            </div>

            <button
              type="button"
              disabled={refreshing}
              onClick={() => void fetchHealth(true)}
              title="Run diagnostics now"
              className="h-8 w-8 rounded-lg border border-[#E1EFE5] bg-white hover:bg-[#E8F5ED] text-[#64748B] hover:text-[#009A60] flex items-center justify-center transition-colors cursor-pointer disabled:opacity-50"
            >
              <RefreshCw className={cn("w-3.5 h-3.5", refreshing && "animate-spin")} />
            </button>
          </div>

          {/* Metrics Strip */}
          {report && (
            <div className="grid grid-cols-3 divide-x divide-[#E1EFE5] border-b border-[#E1EFE5] bg-white">
              <div className="px-3 py-2.5 text-center">
                <p className="text-[10px] font-medium uppercase tracking-[0.12em] text-[#94A3B8]">
                  Healthy
                </p>
                <p className="text-[15px] font-semibold text-[#009A60] mt-0.5">
                  {report.healthyCount}/{report.totalCount}
                </p>
              </div>
              <div className="px-3 py-2.5 text-center">
                <p className="text-[10px] font-medium uppercase tracking-[0.12em] text-[#94A3B8]">
                  Latency
                </p>
                <p className="text-[15px] font-semibold text-[#0F172A] mt-0.5">
                  {report.avgLatencyMs}ms
                </p>
              </div>
              <div className="px-3 py-2.5 text-center">
                <p className="text-[10px] font-medium uppercase tracking-[0.12em] text-[#94A3B8]">
                  RAM
                </p>
                <p
                  className={cn(
                    "text-[15px] font-semibold mt-0.5",
                    (report.capacity?.ramUsagePct ?? 0) >= 80
                      ? "text-rose-600"
                      : (report.capacity?.ramUsagePct ?? 0) >= 70
                        ? "text-amber-600"
                        : "text-[#0F172A]",
                  )}
                >
                  {report.capacity?.ramUsagePct != null
                    ? `${Math.round(report.capacity.ramUsagePct)}%`
                    : "—"}
                </p>
              </div>
            </div>
          )}

          {/* Alerts / Status Body */}
          <div className="p-3.5 max-h-[260px] overflow-y-auto space-y-2">
            {affectedModules.length > 0 ? (
              affectedModules.map((mod) => (
                <div
                  key={mod.id}
                  className={cn(
                    "rounded-xl border px-3 py-2.5 flex items-start gap-2.5",
                    mod.status === "DOWN"
                      ? "bg-rose-50/70 border-rose-200"
                      : "bg-amber-50/70 border-amber-200",
                  )}
                >
                  {mod.status === "DOWN" ? (
                    <XCircle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
                  ) : (
                    <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                  )}
                  <div className="min-w-0 flex-1">
                    <p className="text-[13px] font-semibold text-[#0F172A] truncate">
                      {mod.name}
                    </p>
                    <p className="text-[11.5px] text-[#64748B] truncate">
                      {mod.error || `${mod.status} · ${mod.latencyMs}ms`}
                    </p>
                  </div>
                </div>
              ))
            ) : recentIncidents.length > 0 ? (
              <>
                <div className="rounded-xl bg-[#F5FAF6] border border-[#E1EFE5] px-3 py-2.5 flex items-center gap-2.5">
                  <CheckCircle2 className="w-4 h-4 text-[#009A60] shrink-0" />
                  <span className="text-[12.5px] font-medium text-[#008754]">
                    All modules are running normally
                  </span>
                </div>
                <p className="text-[10px] font-semibold uppercase tracking-[0.12em] text-[#94A3B8] pt-1 px-1">
                  Recent Alerts
                </p>
                {recentIncidents.map((inc) => (
                  <div
                    key={inc.id}
                    className="rounded-xl border border-[#E1EFE5] px-3 py-2 bg-white"
                  >
                    <p className="text-[12.5px] font-medium text-[#0F172A] truncate">
                      {inc.moduleName}
                    </p>
                    <p className="text-[11px] text-[#64748B] truncate">{inc.message}</p>
                  </div>
                ))}
              </>
            ) : (
              <div className="rounded-xl bg-[#F5FAF6] border border-[#E1EFE5] px-3.5 py-4 text-center">
                <div className="w-9 h-9 rounded-xl bg-[#E8F5ED] text-[#009A60] flex items-center justify-center mx-auto mb-2">
                  <CheckCircle2 className="w-5 h-5" />
                </div>
                <p className="text-[13.5px] font-semibold text-[#0F172A]">
                  All Systems Operational
                </p>
                <p className="text-[12px] text-[#64748B] mt-0.5">
                  No degraded modules or active server alerts detected.
                </p>
              </div>
            )}
          </div>

          {/* Footer Link */}
          <div className="px-3.5 py-2.5 border-t border-[#E1EFE5] bg-[#FAFCFB]">
            <Link
              href="/super-admin/system"
              onClick={() => setOpen(false)}
              className="w-full h-9 rounded-xl bg-[#009A60] hover:bg-[#008754] text-white text-[13px] font-medium flex items-center justify-center gap-1.5 transition-colors no-underline"
            >
              <span>Open System Health</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>
        </div>
      )}
    </div>
  );
}
