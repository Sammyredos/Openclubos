"use client";

import { Suspense, useEffect, useMemo, useRef, useState } from "react";
import { useDebounce } from "@/hooks/use-debounce";
import {
  Flag,
  Search,
  RefreshCcw,
  Download,
  Upload,
  AlertTriangle,
  Ban,
  CheckCircle2,
  FileSpreadsheet,
  FileText,
  Clock,
  Shield,
  Eye,
} from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input, SearchableSelect } from "@/components/ui/input";
import { cn, formatNumber } from "@/lib/utils";
import { EmptyState } from "@/components/ui/empty-state";
import { Modal } from "@/components/ui/modal";
import { Label } from "@/components/ui/label";
import { FloatingMenu } from "@/components/ui/floating-menu";
import { Pagination } from "@/components/ui/pagination";
import { Skeleton } from "@/components/ui/skeleton";
import { toast } from "sonner";
import { getAuthToken } from "@/lib/api/auth";
import { exportToCsv, exportToPdf } from "@/lib/export";

function fullName(firstName: string | null, lastName: string | null) {
  const name = `${firstName || ""} ${lastName || ""}`.trim();
  return name || "—";
}

function formatReportDate(iso: string) {
  const fmt = new Intl.DateTimeFormat("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "—";
  return fmt.format(d);
}

function PlayerReportsContent() {
  const [reports, setReports] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [reportStatusFilter, setReportStatusFilter] = useState<string>("ALL");
  const [reportSearchQuery, setReportSearchQuery] = useState("");
  const debouncedReportSearch = useDebounce(reportSearchQuery, 300);

  const [currentPage, setCurrentPage] = useState(1);
  const itemsPerPage = 10;
  const skeletonRows = [1, 2, 3, 4, 5];

  const [actionModal, setActionModal] = useState<{
    report: any;
    action: "SUSPEND" | "WARN" | "DISMISS";
  } | null>(null);
  const [actionNotes, setActionNotes] = useState("");
  const [isSubmittingAction, setIsSubmittingAction] = useState(false);

  const [exportAnchorEl, setExportAnchorEl] = useState<HTMLElement | null>(null);

  const fetchReports = async () => {
    try {
      const token = getAuthToken();
      const headers: Record<string, string> = {};
      if (token) headers["Authorization"] = `Bearer ${token}`;

      const endpoints = [
        "http://127.0.0.1:3001/api/reports/user",
        "http://localhost:3001/api/reports/user",
        "/api/reports/user",
      ];

      let data: any = null;
      for (const ep of endpoints) {
        try {
          const res = await fetch(ep, { headers, credentials: "include" });
          if (res.ok) {
            data = await res.json();
            break;
          }
        } catch { }
      }

      if (Array.isArray(data)) {
        // Exclude legacy dummy test reports
        const realReports = data.filter((r) => !r.reportedName?.includes("Marcus Aurelius"));
        setReports(realReports);
        try {
          localStorage.setItem("openclub_user_reports", JSON.stringify(realReports));
        } catch { }
        setLoading(false);
        return;
      }
      setReports([]);
    } catch {
      setReports([]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    try {
      const stored = localStorage.getItem("openclub_user_reports");
      if (stored && stored.includes("Marcus Aurelius")) {
        localStorage.removeItem("openclub_user_reports");
      }
    } catch { }
    fetchReports();

    // Auto-refresh reports periodically and on window focus
    const interval = setInterval(() => {
      fetchReports();
    }, 4000);
    const handleFocus = () => fetchReports();
    window.addEventListener("focus", handleFocus);
    return () => {
      clearInterval(interval);
      window.removeEventListener("focus", handleFocus);
    };
  }, []);

  const handleExecuteAction = async () => {
    if (!actionModal) return;
    setIsSubmittingAction(true);
    const { report, action } = actionModal;
    try {
      const backendBase = process.env.NEXT_PUBLIC_API_URL || "http://localhost:3001/api";
      const token = getAuthToken();
      const headers: Record<string, string> = { "Content-Type": "application/json" };
      if (token) headers["Authorization"] = `Bearer ${token}`;

      await fetch(`${backendBase}/reports/user/${report.id}/action`, {
        method: "PATCH",
        headers,
        credentials: "include",
        body: JSON.stringify({ action, notes: actionNotes }),
      }).catch(() => null);

      try {
        const local = JSON.parse(localStorage.getItem("openclub_user_reports") || "[]");
        const updated = local.map((r: any) =>
          r.id === report.id
            ? {
              ...r,
              status: action === "DISMISS" ? "DISMISSED" : "RESOLVED",
              actionTaken: action,
              actionNotes,
              resolvedAt: new Date().toISOString(),
            }
            : r
        );
        localStorage.setItem("openclub_user_reports", JSON.stringify(updated));
      } catch { }

      toast.success(
        action === "SUSPEND"
          ? `Player ${report.reportedName} has been suspended.`
          : action === "WARN"
            ? `Conduct warning sent to ${report.reportedName}.`
            : "Report dismissed."
      );
      setActionModal(null);
      setActionNotes("");
      fetchReports();
    } catch (err: any) {
      toast.error("Failed to execute moderation action", { description: err?.message });
    } finally {
      setIsSubmittingAction(false);
    }
  };

  const filteredReports = useMemo(() => {
    return reports.filter((r) => {
      if (reportStatusFilter !== "ALL" && r.status !== reportStatusFilter) {
        return false;
      }
      if (debouncedReportSearch.trim()) {
        const q = debouncedReportSearch.trim().toLowerCase();
        const repName = (r.reportedName || "").toLowerCase();
        const reporter = (r.reporterName || "").toLowerCase();
        const reporterEmail = (r.reporterEmail || "").toLowerCase();
        const reason = (r.reason || "").toLowerCase();
        const details = (r.details || r.comment || r.description || "").toLowerCase();
        const club = (r.reportedClub || "").toLowerCase();
        return (
          repName.includes(q) ||
          reporter.includes(q) ||
          reporterEmail.includes(q) ||
          reason.includes(q) ||
          details.includes(q) ||
          club.includes(q)
        );
      }
      return true;
    });
  }, [reports, reportStatusFilter, debouncedReportSearch]);

  // Pagination calculation
  const totalReportsCount = filteredReports.length;
  const totalPages = Math.max(1, Math.ceil(totalReportsCount / itemsPerPage));
  const pageSafe = Math.min(currentPage, totalPages);
  const paginatedReports = useMemo(() => {
    const start = (pageSafe - 1) * itemsPerPage;
    return filteredReports.slice(start, start + itemsPerPage);
  }, [filteredReports, pageSafe, itemsPerPage]);

  // Statistics calculation
  const totalReports = reports.length;
  const pendingReports = reports.filter((r) => r.status === "PENDING").length;
  const resolvedReports = reports.filter((r) => r.status === "RESOLVED").length;
  const dismissedReports = reports.filter((r) => r.status === "DISMISSED").length;

  return (
    <div className="space-y-6">
      {/* --- TOP REPORT STATS CARDS --- */}
      {loading ? (
        <div className="w-full bg-white rounded-2xl border border-[#E1EFE5] shadow-xs overflow-x-auto animate-pulse">
          <div className="grid grid-cols-2 xl:grid-cols-4 divide-x divide-[#E1EFE5]/70 min-w-[760px]">
            {[1, 2, 3, 4].map((i) => (
              <div key={i} className="p-5 flex flex-col space-y-3">
                <div className="flex items-center gap-2">
                  <Skeleton className="h-3.5 w-28" />
                  <Skeleton className="h-4 w-12 rounded-md" />
                </div>
                <Skeleton className="h-8 w-16" />
                <Skeleton className="h-3 w-24" />
              </div>
            ))}
          </div>
        </div>
      ) : (
        <div className="w-full bg-white rounded-2xl border border-[#E1EFE5] shadow-xs overflow-x-auto font-sans">
          <div className="grid grid-cols-2 xl:grid-cols-4 divide-x divide-[#E1EFE5]/70 min-w-[760px]">
            {/* Stat 1: Total Reports */}
            <div className="p-5 flex flex-col">
              <div className="flex items-center gap-2">
                <span className="text-[13px] font-medium text-[#64748B] whitespace-nowrap">Total Reports</span>
                <span className="px-1.5 py-0.5 bg-[#E8F5ED] text-[#009A60] rounded-md text-[11px] font-semibold whitespace-nowrap">
                  All Time
                </span>
              </div>
              <div className="text-3xl font-semibold mt-3 text-[#009A60]">{formatNumber(totalReports)}</div>
              <div className="text-[12px] text-[#94A3B8] mt-1 font-normal">Filed by players</div>
            </div>

            {/* Stat 2: Pending Review */}
            <div className="p-5 flex flex-col">
              <div className="flex items-center gap-2">
                <span className="text-[13px] font-medium text-[#64748B] whitespace-nowrap">Pending Review</span>
                <span className="px-1.5 py-0.5 bg-amber-50 text-amber-600 rounded-md text-[11px] font-semibold whitespace-nowrap">
                  {totalReports ? `${Math.round((pendingReports / totalReports) * 100)}%` : "0%"}
                </span>
              </div>
              <div className="text-3xl font-semibold mt-3 text-[#009A60]">{formatNumber(pendingReports)}</div>
              <div className="text-[12px] text-[#94A3B8] mt-1 font-normal">Awaiting moderation</div>
            </div>

            {/* Stat 3: Resolved */}
            <div className="p-5 flex flex-col">
              <div className="flex items-center gap-2">
                <span className="text-[13px] font-medium text-[#64748B] whitespace-nowrap">Resolved</span>
                <span className="px-1.5 py-0.5 bg-[#E8F5ED] text-[#009A60] rounded-md text-[11px] font-semibold whitespace-nowrap">
                  {totalReports ? `${Math.round((resolvedReports / totalReports) * 100)}%` : "0%"}
                </span>
              </div>
              <div className="text-3xl font-semibold mt-3 text-[#009A60]">{formatNumber(resolvedReports)}</div>
              <div className="text-[12px] text-[#94A3B8] mt-1 font-normal">Action taken</div>
            </div>

            {/* Stat 4: Dismissed */}
            <div className="p-5 flex flex-col">
              <div className="flex items-center gap-2">
                <span className="text-[13px] font-medium text-[#64748B] whitespace-nowrap">Dismissed</span>
                <span className="px-1.5 py-0.5 bg-slate-100 text-[#64748B] rounded-md text-[11px] font-semibold whitespace-nowrap">
                  {totalReports ? `${Math.round((dismissedReports / totalReports) * 100)}%` : "0%"}
                </span>
              </div>
              <div className="text-3xl font-semibold mt-3 text-[#009A60]">{formatNumber(dismissedReports)}</div>
              <div className="text-[12px] text-[#94A3B8] mt-1 font-normal">Closed with no action</div>
            </div>
          </div>
        </div>
      )}

      {/* --- REPORTS TABLE CARD --- */}
      <div className="bg-white rounded-3xl border border-[#E1EFE5] shadow-xs overflow-hidden font-sans">
        {/* Top Header Row with Segmented Tabs & Action Buttons */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-5 sm:p-6 border-b border-[#E1EFE5]">
          <div className="inline-flex items-center bg-[#E8F1EC]/60 border border-[#E1EFE5] p-1 rounded-xl gap-1 overflow-x-auto max-w-full">
            {["All Reports", "Pending", "Resolved", "Dismissed"].map((tab) => {
              const val = tab === "All Reports" ? "ALL" : tab.toUpperCase();
              const isSelected = reportStatusFilter === val;
              return (
                <button
                  key={tab}
                  type="button"
                  onClick={() => {
                    setReportStatusFilter(val);
                    setCurrentPage(1);
                  }}
                  className={cn(
                    "px-3.5 py-2 rounded-lg text-[14px] transition-all cursor-pointer whitespace-nowrap",
                    isSelected
                      ? "bg-white text-[#009A60] font-semibold shadow-xs"
                      : "text-[#475569] hover:text-[#0F172A] font-medium"
                  )}
                >
                  {tab}
                </button>
              );
            })}
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={(e) => setExportAnchorEl(e.currentTarget)}
              className="h-10 px-4 rounded-xl border border-[#E1EFE5] bg-white hover:bg-[#E8F5ED] text-[#334155] hover:text-[#009A60] hover:border-[#009A60] font-medium text-[14px] flex items-center gap-2 shadow-xs transition-colors cursor-pointer active:scale-95"
            >
              <Upload className="w-4 h-4 stroke-[2.2]" />
              <span>Export</span>
            </button>
            <FloatingMenu
              open={exportAnchorEl != null}
              anchorEl={exportAnchorEl}
              onClose={() => setExportAnchorEl(null)}
              placement="bottom-end"
              className="w-48 bg-white rounded-2xl shadow-xl border border-[#E1EFE5] py-2"
            >
              <button
                onClick={() => {
                  setExportAnchorEl(null);
                  exportToCsv(
                    filteredReports,
                    [
                      { header: "Reported Golfer", key: "reportedName" },
                      { header: "Infraction Reason", key: "reason" },
                      { header: "Details", key: "details" },
                      { header: "Reporter Name", key: "reporterName" },
                      { header: "Reporter Email", key: "reporterEmail" },
                      { header: "Status", key: "status" },
                      { header: "Action Taken", key: "actionTaken" },
                      { header: "Date Filed", key: "createdAt" },
                    ],
                    "player_reports.csv"
                  );
                }}
                className="w-full text-left px-4 py-2 text-xs font-semibold text-[#0F172A] hover:bg-[#E8F5ED] hover:text-[#009A60] flex items-center gap-3 transition-colors"
              >
                <FileSpreadsheet className="w-4 h-4 text-[#009A60]" />
                Export as CSV
              </button>
              <button
                onClick={() => {
                  setExportAnchorEl(null);
                  exportToPdf(
                    filteredReports,
                    [
                      { header: "Reported Golfer", key: "reportedName" },
                      { header: "Infraction Reason", key: "reason" },
                      { header: "Reporter", key: "reporterName" },
                      { header: "Status", key: "status" },
                      { header: "Date", key: "createdAt" },
                    ],
                    "player_reports.pdf",
                    "Player Reports & Moderation"
                  );
                }}
                className="w-full text-left px-4 py-2 text-xs font-semibold text-[#0F172A] hover:bg-[#E8F5ED] hover:text-[#009A60] flex items-center gap-3 transition-colors"
              >
                <FileText className="w-4 h-4 text-rose-600" />
                Export as PDF
              </button>
            </FloatingMenu>

            <button
              type="button"
              onClick={fetchReports}
              className="h-10 px-4 rounded-xl border border-[#E1EFE5] bg-white hover:bg-[#E8F5ED] text-[#334155] hover:text-[#009A60] hover:border-[#009A60] font-medium text-[14px] flex items-center gap-2 shadow-xs transition-colors cursor-pointer active:scale-95"
            >
              <RefreshCcw className="w-4 h-4 stroke-[2.2]" />
              <span>Refresh</span>
            </button>
          </div>
        </div>

        {/* Filter Toolbar */}
        <div className="p-4 sm:p-5 border-b border-[#E1EFE5] bg-[#F8FBF9] flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div className="relative flex-1">
            <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-[#94A3B8] stroke-[2.2]" />
            <Input
              placeholder="Search reports by golfer, reporter, reason, or details..."
              className="pl-10 h-10 rounded-xl text-[15px] font-normal border-[#E1EFE5] bg-white text-[#0F172A] focus:bg-white placeholder:text-[#94A3B8] focus:border-[#009A60] focus:ring-2 focus:ring-[#009A60]/20 transition-all shadow-xs"
              value={reportSearchQuery}
              onChange={(e) => {
                setReportSearchQuery(e.target.value);
                setCurrentPage(1);
              }}
            />
          </div>
        </div>

        {/* Table */}
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-sm whitespace-nowrap">
            <thead>
              <tr className="text-[12px] font-medium text-[#94A3B8] uppercase tracking-[0.14em] bg-[#FAFCFB] border-b border-[#E1EFE5]/70">
                <th className="pl-6 pr-4 py-4 font-medium">Reported Golfer</th>
                <th className="px-4 py-4 font-medium">Infraction Reason</th>
                <th className="px-4 py-4 font-medium">Report Details</th>
                <th className="px-4 py-4 font-medium">Reporter</th>
                <th className="px-4 py-4 font-medium">Filed Date</th>
                <th className="px-4 py-4 font-medium">Status & Action</th>
                <th className="px-4 py-4 text-right pr-6 font-medium">Moderation Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E1EFE5]/60 bg-white">
              {loading ? (
                skeletonRows.map((i) => (
                  <tr key={`sk-${i}`} className="hover:bg-[#F8FBF9] border-b border-[#E1EFE5]/50 transition-colors">
                    <td className="pl-6 pr-4 py-4">
                      <div className="flex items-center gap-3">
                        <Skeleton className="w-10 h-10 rounded-full shrink-0" />
                        <div className="flex flex-col gap-1.5">
                          <Skeleton className="h-4 w-32 rounded-md" />
                          <Skeleton className="h-3 w-24 rounded-md" />
                        </div>
                      </div>
                    </td>
                    <td className="px-4 py-4">
                      <Skeleton className="h-6 w-28 rounded-md" />
                    </td>
                    <td className="px-4 py-4">
                      <div className="flex flex-col gap-1">
                        <Skeleton className="h-3.5 w-44 rounded-md" />
                        <Skeleton className="h-3 w-28 rounded-md" />
                      </div>
                    </td>
                    <td className="px-4 py-4">
                      <div className="flex flex-col gap-1">
                        <Skeleton className="h-3.5 w-24 rounded-md" />
                        <Skeleton className="h-3 w-32 rounded-md" />
                      </div>
                    </td>
                    <td className="px-4 py-4">
                      <Skeleton className="h-3.5 w-28 rounded-md" />
                    </td>
                    <td className="px-4 py-4">
                      <Skeleton className="h-6 w-24 rounded-full" />
                    </td>
                    <td className="px-4 py-4 text-right pr-6">
                      <div className="flex items-center justify-end gap-2">
                        <Skeleton className="h-9 w-20 rounded-xl" />
                        <Skeleton className="h-9 w-16 rounded-xl" />
                      </div>
                    </td>
                  </tr>
                ))
              ) : paginatedReports.length === 0 ? (
                <tr>
                  <td colSpan={7} className="text-center py-16">
                    <EmptyState
                      icon={Flag}
                      title="No player reports found"
                      description="No infraction reports match your current filter or search criteria."
                    />
                  </td>
                </tr>
              ) : (
                paginatedReports.map((rep) => (
                  <tr key={rep.id} className="hover:bg-[#F8FBF9] border-b border-[#E1EFE5]/50 transition-colors group">
                    <td className="pl-6 pr-4 py-4">
                      <div className="flex items-center gap-3.5">
                        <div className="w-10 h-10 rounded-full bg-[#E8F5ED] text-[#009A60] font-semibold text-xs flex items-center justify-center border border-[#E1EFE5] shrink-0 shadow-xs">
                          {rep.reportedPhoto ? (
                            <img
                              src={rep.reportedPhoto}
                              alt=""
                              className="w-full h-full rounded-full object-cover"
                            />
                          ) : (
                            fullName(
                              rep.reportedName?.split(" ")[0],
                              rep.reportedName?.split(" ")[1]
                            )
                              .slice(0, 2)
                              .toUpperCase()
                          )}
                        </div>
                        <div>
                          <p className="text-[16px] font-medium text-[#0F172A] leading-snug">{rep.reportedName}</p>
                          <p className="text-[12px] text-[#94A3B8] font-normal mt-0.5">
                            {rep.reportedClub || "Golfer"} • HCP {rep.reportedHcp || "0.0"}
                          </p>
                          {rep.reportedUserStatus === "SUSPENDED" && (
                            <span className="inline-block mt-1 px-2 py-0.5 rounded text-[10px] font-semibold bg-rose-100 text-rose-700">
                              ACCOUNT SUSPENDED
                            </span>
                          )}
                        </div>
                      </div>
                    </td>
                    <td className="px-4 py-4">
                      <span className="px-2.5 py-1 rounded-md text-[12px] font-semibold bg-rose-50 text-rose-600 border border-rose-200/70">
                        {rep.reason}
                      </span>
                    </td>
                    <td className="px-4 py-4 max-w-xs whitespace-normal">
                      <p className="text-[14px] text-[#475569] font-normal line-clamp-2">
                        {rep.details || rep.comment || rep.description || "No additional description provided."}
                      </p>
                    </td>
                    <td className="px-4 py-4">
                      <p className="text-[14px] font-medium text-[#0F172A]">{rep.reporterName}</p>
                      <p className="text-[12px] text-[#94A3B8] font-normal mt-0.5">{rep.reporterEmail}</p>
                    </td>
                    <td className="px-4 py-4 text-[14px] text-[#64748B] font-normal whitespace-nowrap">
                      {formatReportDate(rep.createdAt)}
                    </td>
                    <td className="px-4 py-4">
                      <span
                        className={cn(
                          "px-2.5 py-1 rounded-full text-[12px] font-semibold uppercase whitespace-nowrap inline-flex items-center gap-1.5",
                          rep.status === "PENDING"
                            ? "bg-amber-50 text-amber-700"
                            : rep.status === "RESOLVED"
                              ? "bg-[#E8F5ED] text-[#009A60]"
                              : "bg-slate-100 text-[#64748B]"
                        )}
                      >
                        <span className={cn(
                          "w-1.5 h-1.5 rounded-full",
                          rep.status === "PENDING"
                            ? "bg-amber-500"
                            : rep.status === "RESOLVED"
                              ? "bg-[#009A60]"
                              : "bg-slate-400"
                        )} />
                        {rep.status} {rep.actionTaken && rep.actionTaken !== "NONE" ? `(${rep.actionTaken})` : ""}
                      </span>
                    </td>
                    <td className="px-4 py-4 text-right pr-6">
                      <div className="flex items-center justify-end gap-2">
                        <button
                          type="button"
                          onClick={() => setActionModal({ report: rep, action: "SUSPEND" })}
                          className="h-9 px-3 rounded-xl text-[14px] font-medium text-rose-600 bg-rose-50 hover:bg-rose-100 border border-rose-200/70 transition-colors cursor-pointer active:scale-95"
                          title="Suspend Golfer"
                        >
                          Suspend
                        </button>
                        <button
                          type="button"
                          onClick={() => setActionModal({ report: rep, action: "WARN" })}
                          className="h-9 px-3 rounded-xl text-[14px] font-medium text-amber-700 bg-amber-50 hover:bg-amber-100 border border-amber-200/70 transition-colors cursor-pointer active:scale-95"
                          title="Send Formal Conduct Warning"
                        >
                          Warn
                        </button>
                        <button
                          type="button"
                          onClick={() => setActionModal({ report: rep, action: "DISMISS" })}
                          className="h-9 px-3 rounded-xl text-[14px] font-medium text-[#64748B] hover:text-[#0F172A] border border-[#E1EFE5] bg-white hover:bg-[#F8FBF9] transition-colors cursor-pointer active:scale-95"
                          title="Dismiss Report"
                        >
                          Dismiss
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination */}
        <div className="px-6 py-4 border-t border-[#E1EFE5]/50 bg-[#FAFCFB] flex flex-col sm:flex-row items-center justify-between gap-3 font-sans">
          <p className="text-[12px] text-[#64748B] font-normal">
            Showing <strong className="text-[#0F172A] font-semibold">{totalReportsCount === 0 ? 0 : (pageSafe - 1) * itemsPerPage + 1}</strong> to{" "}
            <strong className="text-[#0F172A] font-semibold">{Math.min(pageSafe * itemsPerPage, totalReportsCount)}</strong> of <strong className="text-[#0F172A] font-semibold">{totalReportsCount}</strong> reports
          </p>
          <Pagination
            currentPage={pageSafe}
            totalPages={totalPages}
            onPageChange={setCurrentPage}
          />
        </div>
      </div>

      {/* --- MODERATION ACTION CONFIRMATION MODAL --- */}
      {actionModal && (
        <Modal
          isOpen={true}
          onClose={() => setActionModal(null)}
          title={
            actionModal.action === "SUSPEND"
              ? "Suspend Player Account"
              : actionModal.action === "WARN"
                ? "Send Conduct Warning"
                : "Dismiss Player Report"
          }
          className="max-w-md"
        >
          <div className="space-y-4 pt-2">
            <div className="p-3 bg-slate-50 rounded-xl border border-slate-200 text-xs space-y-1">
              <p>
                <strong className="text-gray-700">Reported Golfer:</strong> {actionModal.report.reportedName}
              </p>
              <p>
                <strong className="text-gray-700">Infraction Reason:</strong> {actionModal.report.reason}
              </p>
              {actionModal.report.details && (
                <p>
                  <strong className="text-gray-700">Details:</strong> {actionModal.report.details}
                </p>
              )}
            </div>

            <div>
              <Label className="text-xs font-bold text-gray-700 block mb-1.5">
                Moderation Notes / Message to Player
              </Label>
              <textarea
                rows={3}
                value={actionNotes}
                onChange={(e) => setActionNotes(e.target.value)}
                placeholder={
                  actionModal.action === "SUSPEND"
                    ? "Enter reason for suspension (will be visible in their notification)..."
                    : actionModal.action === "WARN"
                      ? "Enter specific conduct warning message..."
                      : "Enter notes explaining dismissal (internal)..."
                }
                className="w-full bg-[#f5faf6] border border-[#e1efe5] rounded-xl p-3 text-xs text-[#0F172A] placeholder:text-[#8CA0BA] focus:border-[#009A60] focus:ring-2 focus:ring-[#009A60]/20 focus:outline-hidden resize-none"
              />
            </div>

            <div className="flex items-center justify-end gap-3 pt-2">
              <Button
                variant="outline"
                onClick={() => setActionModal(null)}
                disabled={isSubmittingAction}
                className="h-10 text-xs font-bold"
              >
                Cancel
              </Button>
              <Button
                onClick={handleExecuteAction}
                disabled={isSubmittingAction}
                className={cn(
                  "h-10 text-xs font-bold text-white",
                  actionModal.action === "SUSPEND"
                    ? "bg-red-600 hover:bg-red-700"
                    : actionModal.action === "WARN"
                      ? "bg-amber-600 hover:bg-amber-700"
                      : "bg-gray-800 hover:bg-gray-900"
                )}
              >
                {isSubmittingAction
                  ? "Processing..."
                  : actionModal.action === "SUSPEND"
                    ? "Confirm Suspension"
                    : actionModal.action === "WARN"
                      ? "Send Warning"
                      : "Confirm Dismissal"}
              </Button>
            </div>
          </div>
        </Modal>
      )}
    </div>
  );
}

export default function PlayerReportsPage() {
  return (
    <Suspense fallback={null}>
      <PlayerReportsContent />
    </Suspense>
  );
}
