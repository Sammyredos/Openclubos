"use client";

import { useMemo, useState, useEffect } from "react";
import { useDebounce } from "@/hooks/use-debounce";
import {
  FileText,
  Download,
  Search,
  CheckCircle2,
  Clock,
  Ban,
  FileSpreadsheet,
  BarChart3,
  CalendarDays,
  FileArchive,
  Database,
  Trash2,
  Settings2,
  ArrowUpRight
} from "lucide-react";
import { StatCard } from "@/components/dashboard/stat-card";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input, SearchableSelect } from "@/components/ui/input";
import { cn, formatNumber } from "@/lib/utils";
import { Pagination } from "@/components/ui/pagination";
import { Modal } from "@/components/ui/modal";
import { Skeleton } from "@/components/ui/skeleton";
import { Label } from "@/components/ui/label";

import { getReports, generateReport, deleteReport, Report } from "@/lib/api/reports";
import { getTournaments, Tournament } from "@/lib/api/tournaments";
import { useAuth } from "@/lib/auth/AuthContext";
import { toast } from "sonner";

function formatDate(iso: string) {
  const d = new Date(iso);
  return new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric", year: "numeric", hour: "numeric", minute: "2-digit" }).format(d);
}

function ReportTypeIcon({ type }: { type: string }) {
  switch (type) {
    case "Tournament Results": return <TrophyIcon className="h-4 w-4 text-amber-500" />;
    case "Financial": return <FileSpreadsheet className="h-4 w-4 text-emerald-500" />;
    case "Analysis": return <BarChart3 className="h-4 w-4 text-purple-500" />;
    default: return <FileText className="h-4 w-4 text-blue-500" />;
  }
}

// Inline Trophy Icon since lucide trophy wasn't imported in this specific subset
function TrophyIcon(props: any) {
  return (
    <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" {...props}>
      <path d="M6 9H4.5a2.5 2.5 0 0 1 0-5H6" />
      <path d="M18 9h1.5a2.5 2.5 0 0 0 0-5H18" />
      <path d="M4 22h16" />
      <path d="M10 14.66V17c0 .55-.47.98-.97 1.21C7.85 18.75 7 20.24 7 22" />
      <path d="M14 14.66V17c0 .55.47.98.97 1.21C16.15 18.75 17 20.24 17 22" />
      <path d="M18 2H6v7a6 6 0 0 0 12 0V2Z" />
    </svg>
  );
}

function StatusBadge({ status }: { status: string }) {
  if (status === "GENERATED" || status === "READY") {
    return (
      <span className="inline-flex items-center gap-1.5 rounded-lg border px-2 py-0.5 text-[10px] font-medium uppercase whitespace-nowrap bg-emerald-50 text-emerald-700 border-emerald-100">
        <span className="w-1.5 h-1.5 rounded-full bg-openclub-700" />
        Ready
      </span>
    );
  }
  if (status === "FAILED") {
    return (
      <span className="inline-flex items-center gap-1.5 rounded-lg border px-2 py-0.5 text-[10px] font-medium uppercase whitespace-nowrap bg-red-50 text-red-700 border-red-100">
        <span className="w-1.5 h-1.5 rounded-full bg-red-500" />
        Failed
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1.5 rounded-lg border px-2 py-0.5 text-[10px] font-medium uppercase whitespace-nowrap bg-orange-50 text-orange-700 border-orange-100">
      <span className="w-1.5 h-1.5 rounded-full bg-orange-500" />
      Generating
    </span>
  );
}

export default function ReportsPage() {
  const { user } = useAuth();
  const [reports, setReports] = useState<Report[]>([]);
  const [tournaments, setTournaments] = useState<Tournament[]>([]);
  const [search, setSearch] = useState("");
  const debouncedSearch = useDebounce(search, 300);
  const [typeFilter, setTypeFilter] = useState("ALL");
  const [page, setPage] = useState(1);
  const [showGenerateModal, setShowGenerateModal] = useState(false);
  const [reportFormat, setReportFormat] = useState("CSV");
  const [deleteReportId, setDeleteReportId] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const perPage = 10;

  // Modal form state
  const [reportName, setReportName] = useState("");
  const [reportType, setReportType] = useState("Tournament Results");

  useEffect(() => {
    async function loadData() {
      if (!user) return;
      try {
        const [reportsData, tournamentsData] = await Promise.all([
          getReports(user.clubId!),
          getTournaments({ clubId: user.clubId })
        ]);
        setReports(reportsData);
        setTournaments(tournamentsData as Tournament[]);
      } catch (err: any) {
        toast.error("Failed to load data");
      } finally {
        setIsLoading(false);
      }
    }
    loadData();
  }, [user]);

  const handleGenerate = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const activeClubId = user?.clubId;
      if (!activeClubId) throw new Error("No active club selected");
      const newReport = await generateReport({
        name: reportName,
        type: reportType,
        clubId: activeClubId,
        format: reportFormat
      });
      setReports([newReport, ...reports]);
      toast.success("Report generation started");
      setShowGenerateModal(false);
      setReportName("");
      setReportType("Tournament Results");
      setReportFormat("CSV");
    } catch (err: any) {
      toast.error(err.message || "Failed to generate report");
    }
  };

  const confirmDelete = async () => {
    if (!deleteReportId) return;
    try {
      await deleteReport(deleteReportId);
      setReports(reports.filter(r => r.id !== deleteReportId));
      toast.success("Report deleted");
      setDeleteReportId(null);
    } catch (err: any) {
      toast.error(err.message || "Failed to delete report");
    }
  };

  const filteredData = useMemo(() => {
    return reports.filter(rpt => {
      const matchesSearch = rpt.name.toLowerCase().includes(search.toLowerCase()) ||
        rpt.id.toLowerCase().includes(search.toLowerCase());
      const matchesType = typeFilter === "ALL" || rpt.type === typeFilter;
      return matchesSearch && matchesType;
    });
  }, [debouncedSearch, typeFilter, reports]);

  const totalReports = reports.length;
  const totalSizeBytes = reports.reduce((acc, rpt) => acc + (rpt.sizeBytes || 0), 0);
  const storageUsedMB = (totalSizeBytes / (1024 * 1024)).toFixed(1);
  const tournamentReports = reports.filter(r => r.type === "Tournament Results").length;
  const financialReports = reports.filter(r => r.type === "Financial").length;

  return (
    <div className="space-y-8 w-full max-w-full px-2 pb-10 font-sans">
      {isLoading ? (
        <div className="w-full bg-white rounded-2xl border border-[#E1EFE5] shadow-xs overflow-x-auto animate-pulse">
          <div className="grid grid-cols-2 xl:grid-cols-5 divide-x divide-[#E1EFE5]/70 min-w-[900px]">
            {[1, 2, 3, 4, 5].map((i) => (
              <div key={i} className="p-5 flex flex-col space-y-3">
                <div className="flex items-center gap-2">
                  <Skeleton className="h-3.5 w-28" />
                  {(i === 1 || i === 2) && <Skeleton className="h-4 w-12 rounded-md" />}
                </div>
                <Skeleton className="h-8 w-20" />
                <Skeleton className="h-3 w-24" />
              </div>
            ))}
          </div>
        </div>
      ) : (
        <div className="w-full bg-white rounded-2xl border border-[#E1EFE5] shadow-xs overflow-x-auto font-sans">
          <div className="grid grid-cols-2 xl:grid-cols-5 divide-x divide-[#E1EFE5]/70 min-w-[900px]">
            {/* Stat 1: Total Reports */}
            <div className="p-5 flex flex-col">
              <div className="flex items-center gap-2">
                <span className="text-[13px] font-medium text-[#64748B] whitespace-nowrap">Total Reports</span>
                <span className="px-1.5 py-0.5 bg-[#E8F5ED] text-[#009A60] rounded-md text-[11px] font-semibold">
                  ▲ 0.0%
                </span>
              </div>
              <div className="text-3xl font-semibold mt-3 text-[#009A60]">{formatNumber(totalReports)}</div>
              <div className="text-[12px] text-[#94A3B8] mt-1 font-normal">All Time</div>
            </div>

            {/* Stat 2: Storage Used */}
            <div className="p-5 flex flex-col">
              <div className="flex items-center gap-2">
                <span className="text-[13px] font-medium text-[#64748B] whitespace-nowrap">Storage Used</span>
                <span className="px-1.5 py-0.5 bg-[#E8F5ED] text-[#009A60] rounded-md text-[11px] font-semibold">
                  ▲ 0.0%
                </span>
              </div>
              <div className="text-3xl font-semibold mt-3 text-[#009A60]">{storageUsedMB} MB</div>
              <div className="text-[12px] text-[#94A3B8] mt-1 font-normal">Available capacity: 1.2 GB</div>
            </div>

            {/* Stat 3: Tournament Reports */}
            <div className="p-5 flex flex-col">
              <div className="flex items-center gap-2">
                <span className="text-[13px] font-medium text-[#64748B] whitespace-nowrap">Tournament Reports</span>
              </div>
              <div className="text-3xl font-semibold mt-3 text-[#009A60]">{formatNumber(tournamentReports)}</div>
              <div className="text-[12px] text-[#94A3B8] mt-1 font-normal">All Time</div>
            </div>

            {/* Stat 4: Financial Reports */}
            <div className="p-5 flex flex-col">
              <div className="flex items-center gap-2">
                <span className="text-[13px] font-medium text-[#64748B] whitespace-nowrap">Financial Reports</span>
              </div>
              <div className="text-3xl font-semibold mt-3 text-[#009A60]">{formatNumber(financialReports)}</div>
              <div className="text-[12px] text-[#94A3B8] mt-1 font-normal">All Time</div>
            </div>

            {/* Stat 5: Scheduled Reports */}
            <div className="p-5 flex flex-col">
              <div className="flex items-center gap-2">
                <span className="text-[13px] font-medium text-[#64748B] whitespace-nowrap">Scheduled Reports</span>
              </div>
              <div className="text-3xl font-semibold mt-3 text-[#009A60]">0</div>
              <div className="text-[12px] text-[#94A3B8] mt-1 font-normal">Coming soon</div>
            </div>
          </div>
        </div>
      )}

      <div className="w-full space-y-6">
        <div className="bg-white rounded-3xl border border-[#E1EFE5] shadow-xs overflow-hidden font-sans">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-5 sm:p-6 border-b border-[#E1EFE5]">
            <div>
              <h2 className="text-[16px] font-semibold text-[#0F172A]">All Reports</h2>
              <p className="text-[14px] font-normal text-[#64748B] mt-0.5">
                Generate and download tournament, financial, and player reports.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={() => setShowGenerateModal(true)}
                className="h-10 px-5 rounded-xl bg-[#009A60] hover:bg-[#008754] text-white gap-2 text-[14px] font-medium flex items-center shadow-lg shadow-[#009A60]/25 transition-colors cursor-pointer"
              >
                <Settings2 className="w-4 h-4" /> Generate Report
              </button>
            </div>
          </div>

          <div className="p-4 sm:p-5 border-b border-[#E1EFE5] bg-[#F8FBF9] flex flex-col md:flex-row md:items-center justify-between gap-3">
            <div className="relative flex-1">
              <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-[#94A3B8] stroke-[2.2]" />
              <Input
                placeholder="Search reports..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="pl-10 h-10 rounded-xl text-[15px] font-normal border-[#E1EFE5] bg-white text-[#0F172A] focus:bg-white placeholder:text-[#94A3B8] focus:border-[#009A60] focus:ring-2 focus:ring-[#009A60]/20 transition-all shadow-xs"
              />
            </div>
            <div className="flex flex-wrap items-center gap-3">
              <SearchableSelect
                value={typeFilter}
                onValueChange={setTypeFilter}
                options={[
                  { value: "ALL", label: "All Types" },
                  { value: "Tournament Results", label: "Tournament Results" },
                  { value: "Financial", label: "Financial" },
                  { value: "Player List", label: "Player List" },
                  { value: "Analysis", label: "Analysis" },
                ]}
                className="min-w-[160px]"
                triggerClassName="h-10 rounded-xl bg-white border-[#E1EFE5] text-[#475569] font-normal text-[15px] shadow-xs hover:border-[#009A60]"
              />
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-sm whitespace-nowrap">
              <thead>
                <tr className="text-[12px] font-medium text-[#94A3B8] uppercase tracking-[0.14em] bg-[#FAFCFB] border-b border-[#E1EFE5]/70">
                  <th className="pl-6 pr-4 py-4 font-medium">Report Name</th>
                  <th className="px-4 py-4 font-medium">Type</th>
                  <th className="px-4 py-4 font-medium">Format</th>
                  <th className="px-4 py-4 font-medium">Size</th>
                  <th className="px-4 py-4 font-medium">Generated</th>
                  <th className="px-4 py-4 font-medium">Status</th>
                  <th className="px-4 py-4 text-right pr-6 font-medium">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E1EFE5]/60 bg-white">
                {isLoading ? (
                  Array.from({ length: 5 }).map((_, i) => (
                    <tr key={`sk-${i}`} className="border-b border-[#E1EFE5]/50">
                      <td className="pl-6 pr-4 py-4"><Skeleton className="h-4 w-32" /><Skeleton className="h-3 w-16 mt-2" /></td>
                      <td className="px-4 py-4"><Skeleton className="h-4 w-24" /></td>
                      <td className="px-4 py-4"><Skeleton className="h-4 w-12" /></td>
                      <td className="px-4 py-4"><Skeleton className="h-4 w-16" /></td>
                      <td className="px-4 py-4"><Skeleton className="h-4 w-28" /></td>
                      <td className="px-4 py-4"><Skeleton className="h-6 w-20 rounded-full" /></td>
                      <td className="px-4 py-4 text-right pr-6"><Skeleton className="h-9 w-28 rounded-xl ml-auto" /></td>
                    </tr>
                  ))
                ) : filteredData.slice((page - 1) * perPage, page * perPage).map((rpt) => (
                  <tr key={rpt.id} className="hover:bg-[#F8FBF9] border-b border-[#E1EFE5]/50 transition-colors group">
                    <td className="pl-6 pr-4 py-4">
                      <div className="flex flex-col">
                        <span className="text-[16px] font-medium text-[#0F172A] group-hover:text-[#009A60] transition-colors leading-snug">{rpt.name}</span>
                        <span className="text-[12px] text-[#94A3B8] font-normal mt-0.5">{rpt.id}</span>
                      </div>
                    </td>
                    <td className="px-4 py-4">
                      <div className="flex items-center gap-2">
                        <ReportTypeIcon type={rpt.type} />
                        <span className="text-[14px] text-[#0F172A] font-medium">{rpt.type}</span>
                      </div>
                    </td>
                    <td className="px-4 py-4">
                      <span className="text-[14px] text-[#64748B] uppercase font-medium">{rpt.url ? (rpt.url.endsWith('pdf') ? 'PDF' : 'CSV') : 'PDF'}</span>
                    </td>
                    <td className="px-4 py-4">
                      <span className="text-[14px] text-[#64748B] font-normal">{((rpt.sizeBytes || 0) / 1024).toFixed(1)} KB</span>
                    </td>
                    <td className="px-4 py-4">
                      <div className="flex items-center text-[14px] text-[#64748B] font-normal">
                        <Clock className="w-3.5 h-3.5 mr-1.5 text-[#94A3B8]" />
                        {formatDate(rpt.createdAt)}
                      </div>
                    </td>
                    <td className="px-4 py-4">
                      <StatusBadge status={rpt.status} />
                    </td>
                    <td className="px-4 py-4 text-right pr-6">
                      <div className="flex justify-end items-center gap-2">
                        <button
                          type="button"
                          onClick={() => {
                            if (rpt.url) {
                              if (rpt.url.startsWith('data:')) {
                                const a = document.createElement('a');
                                a.href = rpt.url;
                                a.download = `${rpt.name}.csv`;
                                document.body.appendChild(a);
                                a.click();
                                document.body.removeChild(a);
                              } else {
                                window.open(rpt.url, '_blank');
                              }
                            } else {
                              toast.error("Report URL not available yet");
                            }
                          }}
                          disabled={!rpt.url}
                          className="h-9 px-3.5 rounded-xl bg-[#009A60] hover:bg-[#008754] text-white gap-1.5 text-[14px] font-medium inline-flex items-center shadow-md shadow-[#009A60]/20 transition-colors cursor-pointer disabled:opacity-50"
                        >
                          <Download className="w-3.5 h-3.5" />
                          Download
                        </button>
                        <button
                          type="button"
                          onClick={() => setDeleteReportId(rpt.id)}
                          className="h-9 w-9 rounded-xl border border-[#E1EFE5] bg-white hover:bg-rose-50 text-[#64748B] hover:text-rose-600 flex items-center justify-center shadow-xs transition-colors cursor-pointer"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
                {!isLoading && filteredData.length === 0 && (
                  <tr>
                    <td colSpan={7} className="px-6 py-16 text-center">
                      <div className="flex flex-col items-center justify-center text-[#94A3B8]">
                        <FileArchive className="w-12 h-12 mb-3 opacity-30 text-[#009A60]" />
                        <p className="text-[16px] font-medium text-[#0F172A]">No reports found</p>
                        <p className="text-[14px] text-[#64748B] mt-1">Try adjusting your search or generate a new report</p>
                      </div>
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>

          {filteredData.length > 0 && (
            <div className="px-6 py-4 border-t border-[#E1EFE5]/50 bg-[#FAFCFB] flex flex-col sm:flex-row items-center justify-between gap-3 font-sans">
              <span className="text-[12px] text-[#64748B] font-normal">
                Showing <strong className="text-[#0F172A] font-semibold">{Math.min((page - 1) * perPage + 1, filteredData.length)}</strong> to <strong className="text-[#0F172A] font-semibold">{Math.min(page * perPage, filteredData.length)}</strong> of <strong className="text-[#0F172A] font-semibold">{filteredData.length}</strong> entries
              </span>
              <Pagination
                currentPage={page}
                totalPages={Math.ceil(filteredData.length / perPage)}
                onPageChange={setPage}
              />
            </div>
          )}
        </div>
      </div>

      <Modal
        isOpen={showGenerateModal}
        onClose={() => setShowGenerateModal(false)}
        title="Generate Report"
        size="md"
        footer={
          <>
            <Button type="button" variant="outline" onClick={() => setShowGenerateModal(false)} className="rounded-lg font-normal">
              Cancel
            </Button>
            <Button type="submit" form="generate-form" className="bg-[#15803D] hover:bg-[#166534] text-white rounded-lg font-normal px-8">
              Generate Now
            </Button>
          </>
        }
      >
        <form id="generate-form" onSubmit={handleGenerate}>
          <div className="flex flex-col space-y-5 py-2">
            <div className="space-y-2">
              <Label>Report Name</Label>
              <SearchableSelect
                value={reportName}
                onValueChange={setReportName}
                options={tournaments.map(t => ({
                  value: `${t.name} Results`,
                  label: `${t.name} Results`
                }))}
                className="w-full"
                triggerClassName="h-11 bg-white border-gray-200"
              />
            </div>
            <div className="space-y-2">
              <Label>Report Type</Label>
              <SearchableSelect
                value={reportType}
                onValueChange={setReportType}
                options={[
                  { value: "Tournament Results", label: "Tournament Results" },
                  { value: "Financial", label: "Financial Summary" },
                  { value: "Player List", label: "Player List" },
                  { value: "Analysis", label: "Analysis" },
                ]}
                className="w-full"
                triggerClassName="h-11 bg-white border-gray-200"
              />
            </div>
            <div className="space-y-1.5 pt-2">
              <Label className="text-[15px] font-medium text-gray-900">File Format</Label>
              <p className="text-[13px] text-gray-500 mb-3">Select the format you want your report to be generated in.</p>
              <div className="flex w-full bg-white border border-gray-200 rounded-lg overflow-hidden h-10">
                <button
                  type="button"
                  onClick={() => setReportFormat("CSV")}
                  className={`flex-1 text-sm transition-colors ${reportFormat === "CSV" ? "bg-[#15803D] text-white" : "bg-transparent text-gray-600 hover:bg-gray-50"
                    }`}
                >
                  CSV (Spreadsheet)
                </button>
                <button
                  type="button"
                  onClick={() => setReportFormat("PDF")}
                  className={`flex-1 text-sm transition-colors border-l border-gray-200 ${reportFormat === "PDF" ? "bg-[#15803D] text-white border-transparent" : "bg-transparent text-gray-600 hover:bg-gray-50"
                    }`}
                >
                  PDF Document
                </button>
              </div>
            </div>
          </div>
        </form>
      </Modal>

      <Modal
        isOpen={!!deleteReportId}
        onClose={() => setDeleteReportId(null)}
        title="Delete Report"
        footer={
          <>
            <Button variant="outline" onClick={() => setDeleteReportId(null)} className="rounded-lg font-normal">
              Cancel
            </Button>
            <Button
              className="bg-red-500 hover:bg-red-600 border border-red-600/30 text-white rounded-lg font-normal px-8"
              onClick={confirmDelete}
            >
              Delete Report
            </Button>
          </>
        }
      >
        <div className="flex flex-col py-2">
          <p className="text-gray-500 max-w-sm">
            Are you sure you want to delete this report? This action cannot be undone.
          </p>
        </div>
      </Modal>
    </div>
  );
}
