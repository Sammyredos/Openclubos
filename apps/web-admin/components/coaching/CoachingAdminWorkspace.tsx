"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import { coachingApi } from "@/lib/api/coaching";
import { formatCurrency, formatNumber, formatWithCommas, cn } from "@/lib/utils";
import { ActionModal } from "@/components/ui/action-modal";
import { Input, SearchableSelect } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { SmartImage } from "@/components/ui/smart-image";
import { Skeleton } from "@/components/ui/skeleton";
import { Pagination } from "@/components/ui/pagination";
import { FloatingMenu } from "@/components/ui/floating-menu";
import { exportToCsv, exportToPdf } from "@/lib/export";
import { toast } from "sonner";
import {
  CheckCircle2,
  FileSpreadsheet,
  FileText,
  RotateCcw,
  Search,
  Settings,
  ShieldCheck,
  ShieldOff,
  Upload,
} from "lucide-react";

interface CoachingAdminWorkspaceProps {
  isSuperAdmin?: boolean;
}

const BOOKING_STATUS_OPTIONS = [
  { value: "ALL", label: "All Status" },
  { value: "CONFIRMED", label: "Confirmed" },
  { value: "COMPLETED", label: "Completed" },
  { value: "PENDING_PAYMENT", label: "Pending Payment" },
  { value: "CANCELLED", label: "Cancelled" },
  { value: "NO_SHOW", label: "No Show" },
];

const PAYMENT_STATUS_OPTIONS = [
  { value: "ALL", label: "All Payments" },
  { value: "PAID", label: "Paid" },
  { value: "UNPAID", label: "Unpaid" },
  { value: "REFUNDED", label: "Refunded" },
];

const VERIFICATION_OPTIONS = [
  { value: "ALL", label: "All Pros" },
  { value: "VERIFIED", label: "Verified Only" },
  { value: "PENDING", label: "Pending Verification" },
];

const SPECIALTY_OPTIONS = [
  { value: "ALL", label: "All Specialties" },
  { value: "Full Swing", label: "Full Swing" },
  { value: "Short Game", label: "Short Game" },
  { value: "Putting", label: "Putting" },
  { value: "Playing Lesson", label: "Playing Lesson" },
  { value: "Juniors", label: "Juniors" },
];

export function CoachingAdminWorkspace({ isSuperAdmin = false }: CoachingAdminWorkspaceProps) {
  const [activeTab, setActiveTab] = useState<"bookings" | "pros">("bookings");
  const [search, setSearch] = useState("");
  const [clubFilter, setClubFilter] = useState("ALL");
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [paymentFilter, setPaymentFilter] = useState("ALL");
  const [verificationFilter, setVerificationFilter] = useState("ALL");
  const [specialtyFilter, setSpecialtyFilter] = useState("ALL");
  const [currentPage, setCurrentPage] = useState(1);
  const itemsPerPage = 10;

  const [exportAnchorEl, setExportAnchorEl] = useState<HTMLElement | null>(null);
  const [loading, setLoading] = useState(true);
  const [data, setData] = useState<any>(null);

  // Verify/Revoke Pro modal
  const [verifyTarget, setVerifyTarget] = useState<any>(null);
  const [verifyLoading, setVerifyLoading] = useState(false);

  // Commission config modal (Super Admin)
  const [showSettingsModal, setShowSettingsModal] = useState(false);
  const [feePercent, setFeePercent] = useState("10");
  const [minRescheduleHours, setMinRescheduleHours] = useState("24");
  const [maxReschedules, setMaxReschedules] = useState("2");
  const [savingConfig, setSavingConfig] = useState(false);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const res = await coachingApi.getAdminOverview();
      setData(res);
      if (res?.config) {
        setFeePercent(String(res.config.platformFeePercent ?? 10));
        setMinRescheduleHours(String(res.config.rescheduleCutoffHours ?? 24));
        setMaxReschedules(String(res.config.maxReschedules ?? 2));
      }
    } catch (e: any) {
      toast.error(e?.message || "Failed to load Pro Coaching data");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const bookings: any[] = Array.isArray(data?.bookings) ? data.bookings : [];
  const pros: any[] = Array.isArray(data?.pros) ? data.pros : [];
  const stats = data?.stats || {
    totalBookings: 0,
    confirmedUpcoming: 0,
    grossVolume: 0,
    platformCommission: 0,
    verifiedProsCount: 0,
  };

  // Unique clubs for filter dropdown
  const clubOptions = useMemo(() => {
    const names = new Set<string>();
    bookings.forEach((b) => {
      if (b.club?.name) names.add(b.club.name);
    });
    pros.forEach((p) => {
      if (p.club?.name) names.add(p.club.name);
    });
    return [
      { value: "ALL", label: "All Golf Clubs" },
      ...Array.from(names)
        .sort((a, b) => a.localeCompare(b))
        .map((name) => ({ value: name, label: name })),
    ];
  }, [bookings, pros]);

  const activeClubsCount = useMemo(() => {
    const clubIds = new Set<string>();
    pros.forEach((p) => {
      if (p.isVerifiedPro && p.club?.id) clubIds.add(p.club.id);
    });
    return clubIds.size;
  }, [pros]);

  const filteredBookings = useMemo(() => {
    const q = search.trim().toLowerCase();
    return bookings.filter((b) => {
      if (clubFilter !== "ALL" && b.club?.name !== clubFilter) return false;
      if (statusFilter !== "ALL" && b.status !== statusFilter) return false;
      if (paymentFilter !== "ALL" && b.paymentStatus !== paymentFilter) return false;
      if (!q) return true;
      const haystack = [
        b.bookingCode,
        b.service?.title,
        b.club?.name,
        b.pro?.firstName,
        b.pro?.lastName,
        b.player?.firstName,
        b.player?.lastName,
        b.player?.email,
      ]
        .filter(Boolean)
        .join(" ")
        .toLowerCase();
      return haystack.includes(q);
    });
  }, [bookings, clubFilter, statusFilter, paymentFilter, search]);

  const filteredPros = useMemo(() => {
    const q = search.trim().toLowerCase();
    return pros.filter((p) => {
      if (clubFilter !== "ALL" && p.club?.name !== clubFilter) return false;
      if (verificationFilter === "VERIFIED" && !p.isVerifiedPro) return false;
      if (verificationFilter === "PENDING" && p.isVerifiedPro) return false;
      if (specialtyFilter !== "ALL") {
        const target = specialtyFilter.toLowerCase();
        const hasSpec = (p.proSpecialties || []).some(
          (s: string) => s.toLowerCase() === target || s.toLowerCase().includes(target),
        );
        if (!hasSpec) return false;
      }
      if (!q) return true;
      const haystack = [
        p.firstName,
        p.lastName,
        p.email,
        p.proTourId,
        p.club?.name,
        ...(p.proSpecialties || []),
      ]
        .filter(Boolean)
        .join(" ")
        .toLowerCase();
      return haystack.includes(q);
    });
  }, [pros, clubFilter, verificationFilter, specialtyFilter, search]);

  const activeList = activeTab === "bookings" ? filteredBookings : filteredPros;
  const totalPages = Math.max(1, Math.ceil(activeList.length / itemsPerPage));
  const safePage = Math.min(currentPage, totalPages);
  const paginatedBookings = filteredBookings.slice(
    (safePage - 1) * itemsPerPage,
    safePage * itemsPerPage,
  );
  const paginatedPros = filteredPros.slice(
    (safePage - 1) * itemsPerPage,
    safePage * itemsPerPage,
  );

  const hasActiveFilters =
    Boolean(search.trim()) ||
    clubFilter !== "ALL" ||
    (activeTab === "bookings"
      ? statusFilter !== "ALL" || paymentFilter !== "ALL"
      : verificationFilter !== "ALL" || specialtyFilter !== "ALL");

  const resetFilters = () => {
    setSearch("");
    setClubFilter("ALL");
    setStatusFilter("ALL");
    setPaymentFilter("ALL");
    setVerificationFilter("ALL");
    setSpecialtyFilter("ALL");
    setCurrentPage(1);
  };

  const handleToggleVerify = async () => {
    if (!verifyTarget) return;
    setVerifyLoading(true);
    try {
      const nextState = !verifyTarget.isVerifiedPro;
      await coachingApi.verifyProStatus(verifyTarget.id, { isVerifiedPro: nextState });
      toast.success(
        nextState
          ? `${verifyTarget.firstName || "Pro"} is now a Verified Club Pro`
          : `Pro verification revoked for ${verifyTarget.firstName || "Pro"}`,
      );
      setVerifyTarget(null);
      await loadData();
    } catch (e: any) {
      toast.error(e?.message || "Failed to update Pro verification");
    } finally {
      setVerifyLoading(false);
    }
  };

  const handleSaveConfig = async () => {
    setSavingConfig(true);
    try {
      await coachingApi.updatePlatformConfig({
        platformFeePercent: Number(feePercent),
        rescheduleCutoffHours: Number(minRescheduleHours),
        maxReschedules: Number(maxReschedules),
      });
      toast.success("Coaching platform policy updated");
      setShowSettingsModal(false);
      await loadData();
    } catch (e: any) {
      toast.error(e?.message || "Failed to save settings");
    } finally {
      setSavingConfig(false);
    }
  };

  const handleExport = (format: "csv" | "pdf") => {
    setExportAnchorEl(null);
    if (activeTab === "bookings") {
      const rows = filteredBookings.map((b) => ({
        bookingCode: b.bookingCode || "—",
        player: `${b.player?.firstName || ""} ${b.player?.lastName || ""}`.trim() || "Player",
        pro: `Pro ${`${b.pro?.firstName || ""} ${b.pro?.lastName || ""}`.trim()}`,
        service: b.service?.title || "Coaching Lesson",
        club: b.club?.name || "—",
        date: new Date(b.scheduledStart).toLocaleString("en-US", {
          month: "short",
          day: "numeric",
          year: "numeric",
          hour: "numeric",
          minute: "2-digit",
        }),
        amount: formatCurrency(b.totalPaid || 0, b.currency || "NGN"),
        status: b.status,
      }));
      const cols = [
        { header: "Booking Code", key: "bookingCode" },
        { header: "Player", key: "player" },
        { header: "Club Pro", key: "pro" },
        { header: "Service", key: "service" },
        { header: "Golf Club", key: "club" },
        { header: "Session Date", key: "date" },
        { header: "Total Paid", key: "amount" },
        { header: "Status", key: "status" },
      ];
      if (format === "csv") {
        exportToCsv(rows, cols, "coaching-bookings.csv");
      } else {
        exportToPdf(rows, cols, "coaching-bookings.pdf", "Pro Coaching Bookings");
      }
    } else {
      const rows = filteredPros.map((p) => ({
        name: `${p.firstName || ""} ${p.lastName || ""}`.trim() || p.email,
        email: p.email || "—",
        club: p.club?.name || "Unassigned",
        specialties: (p.proSpecialties || []).join(", ") || "—",
        services: String(p._count?.coachingServices ?? 0),
        bookings: String(p._count?.proBookings ?? 0),
        status: p.isVerifiedPro ? "Verified Pro" : "Pending Verification",
      }));
      const cols = [
        { header: "Professional", key: "name" },
        { header: "Email", key: "email" },
        { header: "Home Club", key: "club" },
        { header: "Specialties", key: "specialties" },
        { header: "Services", key: "services" },
        { header: "Bookings", key: "bookings" },
        { header: "Status", key: "status" },
      ];
      if (format === "csv") {
        exportToCsv(rows, cols, "club-professionals.csv");
      } else {
        exportToPdf(rows, cols, "club-professionals.pdf", "Club Professionals Directory");
      }
    }
  };

  return (
    <div className="space-y-8 w-full max-w-full px-2 pb-10 font-sans">
      {/* 5-Column KPI Stat Strip (Matching Tournaments Page) */}
      {loading ? (
        <div className="w-full bg-white rounded-2xl border border-[#E1EFE5] shadow-xs overflow-x-auto animate-pulse">
          <div className="grid grid-cols-2 xl:grid-cols-5 divide-x divide-[#E1EFE5]/70 min-w-[900px]">
            {[1, 2, 3, 4, 5].map((i) => (
              <div key={i} className="p-5 flex flex-col space-y-3">
                <Skeleton className="h-3.5 w-28" />
                <Skeleton className="h-8 w-16" />
                <Skeleton className="h-3 w-20" />
              </div>
            ))}
          </div>
        </div>
      ) : (
        <div className="w-full bg-white rounded-2xl border border-[#E1EFE5] shadow-xs overflow-x-auto font-sans">
          <div className="grid grid-cols-2 xl:grid-cols-5 divide-x divide-[#E1EFE5]/70 min-w-[900px]">
            {/* Stat 1: Total Bookings */}
            <div className="p-5 flex flex-col">
              <div className="flex items-center gap-2">
                <span className="text-[13px] font-medium text-[#64748B]">Total Bookings</span>
              </div>
              <div className="text-3xl font-semibold mt-3 text-[#009A60]">
                {formatWithCommas(stats.totalBookings)}
              </div>
              <div className="text-[12px] font-normal text-[#94A3B8] mt-1">All time</div>
            </div>

            {/* Stat 2: Upcoming Lessons */}
            <div className="p-5 flex flex-col">
              <div className="flex items-center gap-2">
                <span className="text-[13px] font-medium text-[#64748B]">Upcoming Lessons</span>
                <span className="px-1.5 py-0.5 bg-[#E8F5ED] text-[#009A60] rounded-md text-[11px] font-semibold whitespace-nowrap">
                  Across {formatWithCommas(activeClubsCount)} {activeClubsCount === 1 ? "club" : "clubs"}
                </span>
              </div>
              <div className="text-3xl font-semibold mt-3 text-[#009A60]">
                {formatWithCommas(stats.confirmedUpcoming)}
              </div>
              <div className="text-[12px] font-normal text-[#94A3B8] mt-1">Confirmed</div>
            </div>

            {/* Stat 3: Verified Club Pros */}
            <div className="p-5 flex flex-col">
              <div className="flex items-center gap-2">
                <span className="text-[13px] font-medium text-[#64748B]">Verified Club Pros</span>
              </div>
              <div className="text-3xl font-semibold mt-3 text-[#009A60]">
                {formatNumber(stats.verifiedProsCount)}
              </div>
              <div className="text-[12px] font-normal text-[#94A3B8] mt-1">
                Of {formatWithCommas(pros.length)} registered pros
              </div>
            </div>

            {/* Stat 4: Gross Lesson Volume */}
            <div className="p-5 flex flex-col">
              <div className="flex items-center gap-2">
                <span className="text-[13px] font-medium text-[#64748B]">Gross Lesson Volume</span>
              </div>
              <div className="text-3xl font-semibold mt-3 text-[#009A60]">
                {formatCurrency(stats.grossVolume, "NGN")}
              </div>
              <div className="text-[12px] font-normal text-[#94A3B8] mt-1">Paid sessions</div>
            </div>

            {/* Stat 5: Platform Commission */}
            <div className="p-5 flex flex-col">
              <div className="flex items-center gap-2">
                <span className="text-[13px] font-medium text-[#64748B]">Platform Commission</span>
              </div>
              <div className="text-3xl font-semibold mt-3 text-[#009A60]">
                {formatCurrency(stats.platformCommission, "NGN")}
              </div>
              <div className="text-[12px] font-normal text-[#94A3B8] mt-1">
                {data?.config?.platformFeePercent ?? 10}% service fee
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Main Table Card (Matching Tournaments Page Structure) */}
      <div className="bg-white rounded-3xl border border-[#E1EFE5] shadow-xs overflow-hidden font-sans">
        {/* Top Header Row with Segmented Tabs & Action Buttons */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-5 sm:p-6">
          <div className="inline-flex items-center bg-[#E8F1EC]/60 border border-[#E1EFE5] p-1 rounded-xl gap-1 overflow-x-auto max-w-full">
            <button
              type="button"
              onClick={() => {
                setActiveTab("bookings");
                setCurrentPage(1);
              }}
              className={cn(
                "px-3.5 py-2 rounded-lg text-[14px] transition-all cursor-pointer whitespace-nowrap inline-flex items-center gap-1.5",
                activeTab === "bookings"
                  ? "bg-white text-[#009A60] font-semibold shadow-xs"
                  : "text-[#475569] font-medium hover:text-[#0F172A]",
              )}
            >
              <span>Coaching Bookings</span>
              <span
                className={cn(
                  "px-1.5 py-0.5 rounded-full text-[11px] font-semibold leading-none",
                  activeTab === "bookings"
                    ? "bg-[#E8F5ED] text-[#009A60]"
                    : "bg-[#E1EFE5] text-[#64748B]",
                )}
              >
                {bookings.length}
              </span>
            </button>
            <button
              type="button"
              onClick={() => {
                setActiveTab("pros");
                setCurrentPage(1);
              }}
              className={cn(
                "px-3.5 py-2 rounded-lg text-[14px] transition-all cursor-pointer whitespace-nowrap inline-flex items-center gap-1.5",
                activeTab === "pros"
                  ? "bg-white text-[#009A60] font-semibold shadow-xs"
                  : "text-[#475569] font-medium hover:text-[#0F172A]",
              )}
            >
              <span>Club Professionals</span>
              <span
                className={cn(
                  "px-1.5 py-0.5 rounded-full text-[11px] font-semibold leading-none",
                  activeTab === "pros"
                    ? "bg-[#E8F5ED] text-[#009A60]"
                    : "bg-[#E1EFE5] text-[#64748B]",
                )}
              >
                {pros.length}
              </span>
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={(e) => setExportAnchorEl(e.currentTarget)}
              className="h-10 px-4 rounded-xl border border-[#E1EFE5] bg-white hover:bg-[#E8F5ED] text-[#334155] hover:text-[#009A60] hover:border-[#009A60] text-[14px] font-medium flex items-center gap-2 shadow-xs transition-colors cursor-pointer active:scale-95"
            >
              <Upload className="w-4 h-4 stroke-[2.2]" />
              <span>Export</span>
            </button>
            <FloatingMenu
              open={exportAnchorEl != null}
              anchorEl={exportAnchorEl}
              onClose={() => setExportAnchorEl(null)}
              placement="bottom-end"
              className="w-48 bg-white rounded-2xl shadow-xl border border-[#E1EFE5] py-2 z-50"
            >
              <button
                type="button"
                onClick={() => handleExport("csv")}
                className="w-full text-left px-4 py-2 text-xs font-semibold text-[#0F172A] hover:bg-[#E8F5ED] hover:text-[#009A60] transition-colors flex items-center gap-3 cursor-pointer"
              >
                <FileSpreadsheet className="w-4 h-4 text-[#009A60]" />
                Export CSV
              </button>
              <button
                type="button"
                onClick={() => handleExport("pdf")}
                className="w-full text-left px-4 py-2 text-xs font-semibold text-[#0F172A] hover:bg-[#E8F5ED] hover:text-[#009A60] transition-colors flex items-center gap-3 cursor-pointer"
              >
                <FileText className="w-4 h-4 text-rose-600" />
                Export PDF
              </button>
            </FloatingMenu>

            {isSuperAdmin && (
              <button
                type="button"
                onClick={() => setShowSettingsModal(true)}
                className="h-10 px-5 rounded-xl bg-[#009A60] hover:bg-[#008754] text-white text-[14px] font-medium shadow-lg shadow-[#009A60]/25 transition-colors flex items-center gap-2 cursor-pointer active:scale-95"
              >
                <Settings className="w-4 h-4" />
                <span>Commission &amp; Policy ({data?.config?.platformFeePercent ?? 10}%)</span>
              </button>
            )}
          </div>
        </div>

        {/* Horizontal Divider Line */}
        <div className="border-b border-[#E1EFE5]" />

        {/* Filter & Search Controls Row (Exact Tournaments Page Styling) */}
        <div className="p-4 sm:p-5 border-b border-[#E1EFE5] bg-[#F8FBF9] flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div className="relative flex-1">
            <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-[#94A3B8] stroke-[2.2]" />
            <Input
              placeholder={
                activeTab === "bookings"
                  ? "Search booking code, player, pro, service, or club..."
                  : "Search professional name, email, club, or tour ID..."
              }
              className="pl-10 h-10 rounded-xl text-[15px] font-normal border-[#E1EFE5] bg-white text-[#0F172A] focus:bg-white placeholder:text-[#94A3B8] focus:border-[#009A60] focus:ring-2 focus:ring-[#009A60]/20 transition-all shadow-xs"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setCurrentPage(1);
              }}
            />
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <SearchableSelect
              value={clubFilter}
              onValueChange={(v) => {
                setClubFilter(v);
                setCurrentPage(1);
              }}
              options={clubOptions}
              className="min-w-[170px]"
              triggerClassName="h-10 rounded-xl bg-white border-[#E1EFE5] text-[#475569] font-normal text-[15px] shadow-xs hover:border-[#009A60]"
              placeholder="All Golf Clubs"
            />

            {activeTab === "bookings" ? (
              <>
                <SearchableSelect
                  value={statusFilter}
                  onValueChange={(v) => {
                    setStatusFilter(v);
                    setCurrentPage(1);
                  }}
                  options={BOOKING_STATUS_OPTIONS}
                  className="min-w-[155px]"
                  triggerClassName="h-10 rounded-xl bg-white border-[#E1EFE5] text-[#475569] font-normal text-[15px] shadow-xs hover:border-[#009A60]"
                  placeholder="All Status"
                />
                <SearchableSelect
                  value={paymentFilter}
                  onValueChange={(v) => {
                    setPaymentFilter(v);
                    setCurrentPage(1);
                  }}
                  options={PAYMENT_STATUS_OPTIONS}
                  className="min-w-[150px]"
                  triggerClassName="h-10 rounded-xl bg-white border-[#E1EFE5] text-[#475569] font-normal text-[15px] shadow-xs hover:border-[#009A60]"
                  placeholder="All Payments"
                />
              </>
            ) : (
              <>
                <SearchableSelect
                  value={verificationFilter}
                  onValueChange={(v) => {
                    setVerificationFilter(v);
                    setCurrentPage(1);
                  }}
                  options={VERIFICATION_OPTIONS}
                  className="min-w-[175px]"
                  triggerClassName="h-10 rounded-xl bg-white border-[#E1EFE5] text-[#475569] font-normal text-[15px] shadow-xs hover:border-[#009A60]"
                  placeholder="All Pros"
                />
                <SearchableSelect
                  value={specialtyFilter}
                  onValueChange={(v) => {
                    setSpecialtyFilter(v);
                    setCurrentPage(1);
                  }}
                  options={SPECIALTY_OPTIONS}
                  className="min-w-[155px]"
                  triggerClassName="h-10 rounded-xl bg-white border-[#E1EFE5] text-[#475569] font-normal text-[15px] shadow-xs hover:border-[#009A60]"
                  placeholder="All Specialties"
                />
              </>
            )}

            {hasActiveFilters && (
              <button
                type="button"
                onClick={resetFilters}
                className="h-10 px-3.5 rounded-xl border border-[#E1EFE5] bg-white hover:bg-[#E8F5ED] text-[#64748B] hover:text-[#009A60] text-[13px] font-medium inline-flex items-center gap-1.5 transition-colors cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Reset</span>
              </button>
            )}
          </div>
        </div>

        {/* Data Table */}
        <div className="overflow-x-auto relative min-h-[380px]">
          {activeTab === "bookings" ? (
            <table className="w-full text-left border-collapse text-sm whitespace-nowrap">
              <thead>
                <tr className="text-[12px] font-medium text-[#94A3B8] uppercase tracking-[0.14em] bg-[#FAFCFB] border-b border-[#E1EFE5]/70">
                  <th className="pl-6 pr-4 py-4 font-medium">Booking</th>
                  <th className="px-4 py-4 font-medium">Player</th>
                  <th className="px-4 py-4 font-medium">Club Pro</th>
                  <th className="px-4 py-4 font-medium">Session Date</th>
                  <th className="px-4 py-4 font-medium">Amount</th>
                  <th className="px-4 py-4 font-medium pr-6 text-right">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E1EFE5]/60">
                {loading ? (
                  Array.from({ length: 5 }).map((_, i) => (
                    <tr key={i} className="border-b border-[#E1EFE5]/50">
                      <td className="pl-6 pr-4 py-4">
                        <div className="space-y-1.5">
                          <Skeleton className="h-4 w-36 rounded" />
                          <Skeleton className="h-3 w-24 rounded" />
                        </div>
                      </td>
                      <td className="px-4 py-4">
                        <Skeleton className="h-4 w-28 rounded" />
                      </td>
                      <td className="px-4 py-4">
                        <Skeleton className="h-4 w-28 rounded" />
                      </td>
                      <td className="px-4 py-4">
                        <Skeleton className="h-4 w-32 rounded" />
                      </td>
                      <td className="px-4 py-4">
                        <Skeleton className="h-4 w-20 rounded" />
                      </td>
                      <td className="px-4 py-4 pr-6 text-right">
                        <Skeleton className="h-6 w-20 rounded-full ml-auto" />
                      </td>
                    </tr>
                  ))
                ) : paginatedBookings.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="px-6 py-16 text-center text-[14px] text-[#64748B]">
                      No coaching bookings match your current filters.
                    </td>
                  </tr>
                ) : (
                  paginatedBookings.map((b) => {
                    const playerName =
                      `${b.player?.firstName || ""} ${b.player?.lastName || ""}`.trim() || "Player";
                    const proName =
                      `${b.pro?.firstName || ""} ${b.pro?.lastName || ""}`.trim() || "Club Pro";
                    const dt = new Date(b.scheduledStart).toLocaleString("en-US", {
                      month: "short",
                      day: "numeric",
                      year: "numeric",
                      hour: "numeric",
                      minute: "2-digit",
                    });
                    const statusPill =
                      b.status === "CONFIRMED"
                        ? "bg-[#E8F5ED] text-[#009A60]"
                        : b.status === "COMPLETED"
                          ? "bg-sky-50 text-sky-700"
                          : b.status === "PENDING_PAYMENT"
                            ? "bg-amber-50 text-amber-700"
                            : "bg-rose-50 text-rose-600";

                    return (
                      <tr key={b.id} className="hover:bg-[#F8FBF9] transition-colors">
                        <td className="pl-6 pr-4 py-4">
                          <div className="text-[15px] font-semibold text-[#0F172A]">
                            {b.service?.title || "Coaching Lesson"}
                          </div>
                          <div className="text-[12px] text-[#94A3B8]">
                            {b.bookingCode} · {b.club?.name || "Golf Club"}
                          </div>
                        </td>
                        <td className="px-4 py-4">
                          <div className="text-[15px] font-medium text-[#0F172A]">{playerName}</div>
                          <div className="text-[12px] text-[#94A3B8]">{b.player?.email}</div>
                        </td>
                        <td className="px-4 py-4">
                          <div className="text-[15px] font-medium text-[#0F172A]">Pro {proName}</div>
                          <div className="text-[12px] text-[#94A3B8]">
                            {b.service?.durationMinutes || 60} min
                          </div>
                        </td>
                        <td className="px-4 py-4 text-[14px] text-[#475569]">{dt}</td>
                        <td className="px-4 py-4">
                          <div className="text-[15px] font-semibold text-[#0F172A]">
                            {formatCurrency(b.totalPaid || 0, b.currency || "NGN")}
                          </div>
                          <div className="text-[12px] text-[#94A3B8]">
                            Fee: {formatCurrency(b.platformFeeAmount || 0, b.currency || "NGN")} ·{" "}
                            {b.paymentStatus}
                          </div>
                        </td>
                        <td className="px-4 py-4 pr-6 text-right">
                          <span
                            className={cn(
                              "inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-semibold uppercase tracking-wide",
                              statusPill,
                            )}
                          >
                            <span className="w-1.5 h-1.5 rounded-full bg-current" />
                            {String(b.status || "").replace("_", " ")}
                          </span>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          ) : (
            <table className="w-full text-left border-collapse text-sm whitespace-nowrap">
              <thead>
                <tr className="text-[12px] font-medium text-[#94A3B8] uppercase tracking-[0.14em] bg-[#FAFCFB] border-b border-[#E1EFE5]/70">
                  <th className="pl-6 pr-4 py-4 font-medium">Professional</th>
                  <th className="px-4 py-4 font-medium">Home Golf Club</th>
                  <th className="px-4 py-4 font-medium">Specialties</th>
                  <th className="px-4 py-4 font-medium">Activity</th>
                  <th className="px-4 py-4 font-medium">Verification</th>
                  <th className="px-4 py-4 font-medium pr-6 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E1EFE5]/60">
                {loading ? (
                  Array.from({ length: 5 }).map((_, i) => (
                    <tr key={i} className="border-b border-[#E1EFE5]/50">
                      <td className="pl-6 pr-4 py-4">
                        <div className="flex items-center gap-3">
                          <Skeleton className="w-10 h-10 rounded-full shrink-0" />
                          <div className="space-y-1.5">
                            <Skeleton className="h-4 w-32 rounded" />
                            <Skeleton className="h-3 w-24 rounded" />
                          </div>
                        </div>
                      </td>
                      <td className="px-4 py-4">
                        <Skeleton className="h-4 w-32 rounded" />
                      </td>
                      <td className="px-4 py-4">
                        <Skeleton className="h-5 w-24 rounded-full" />
                      </td>
                      <td className="px-4 py-4">
                        <Skeleton className="h-4 w-24 rounded" />
                      </td>
                      <td className="px-4 py-4">
                        <Skeleton className="h-6 w-24 rounded-full" />
                      </td>
                      <td className="px-4 py-4 pr-6 text-right">
                        <Skeleton className="h-9 w-24 rounded-xl ml-auto" />
                      </td>
                    </tr>
                  ))
                ) : paginatedPros.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="px-6 py-16 text-center text-[14px] text-[#64748B]">
                      No professional golfers match your current filters. Promote a Category 1
                      Amateur or create a Professional in Players to get started.
                    </td>
                  </tr>
                ) : (
                  paginatedPros.map((p) => {
                    const name = `${p.firstName || ""} ${p.lastName || ""}`.trim() || p.email;
                    const initials = name
                      .split(" ")
                      .map((w: string) => w[0])
                      .join("")
                      .slice(0, 2)
                      .toUpperCase();
                    return (
                      <tr key={p.id} className="hover:bg-[#F8FBF9] transition-colors">
                        <td className="pl-6 pr-4 py-4">
                          <div className="flex items-center gap-3">
                            <div className="w-10 h-10 rounded-full bg-[#E8F5ED] text-[#009A60] font-semibold text-xs flex items-center justify-center overflow-hidden shrink-0">
                              <SmartImage
                                src={p.profilePhoto || undefined}
                                alt={name}
                                className="w-full h-full object-cover"
                                fallback={<span>{initials}</span>}
                              />
                            </div>
                            <div>
                              <div className="text-[15px] font-medium text-[#0F172A]">{name}</div>
                              <div className="text-[12px] text-[#94A3B8]">
                                {p.proTourId ? `${p.proTourId} · ` : ""}
                                {p.email}
                              </div>
                            </div>
                          </div>
                        </td>
                        <td className="px-4 py-4 text-[14px] text-[#475569]">
                          {p.club?.name || "Unassigned"}
                        </td>
                        <td className="px-4 py-4">
                          {Array.isArray(p.proSpecialties) && p.proSpecialties.length > 0 ? (
                            <div className="flex flex-wrap gap-1 max-w-[220px]">
                              {p.proSpecialties.slice(0, 3).map((tag: string) => (
                                <span
                                  key={tag}
                                  className="px-2 py-0.5 rounded-full bg-[#F4F7F5] border border-[#E1EFE5] text-[#475569] text-[11px] font-medium"
                                >
                                  {tag}
                                </span>
                              ))}
                            </div>
                          ) : (
                            <span className="text-[12px] text-[#94A3B8]">—</span>
                          )}
                        </td>
                        <td className="px-4 py-4">
                          <div className="text-[14px] font-medium text-[#0F172A]">
                            {p._count?.coachingServices ?? 0} Services
                          </div>
                          <div className="text-[12px] text-[#94A3B8]">
                            {p._count?.proBookings ?? 0} Bookings
                          </div>
                        </td>
                        <td className="px-4 py-4">
                          {p.isVerifiedPro ? (
                            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[#E8F5ED] text-[#009A60] text-[11px] font-semibold uppercase tracking-wide">
                              <CheckCircle2 className="w-3.5 h-3.5" />
                              Verified Pro
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-amber-50 text-amber-700 text-[11px] font-semibold uppercase tracking-wide">
                              Pending Verification
                            </span>
                          )}
                        </td>
                        <td className="px-4 py-4 pr-6 text-right">
                          <button
                            type="button"
                            onClick={() => setVerifyTarget(p)}
                            className={cn(
                              "h-9 px-3.5 rounded-xl text-[13px] font-medium inline-flex items-center gap-1.5 transition-colors cursor-pointer",
                              p.isVerifiedPro
                                ? "border border-rose-200 bg-rose-50/70 text-rose-600 hover:bg-rose-100"
                                : "bg-[#009A60] hover:bg-[#008754] text-white shadow-xs",
                            )}
                          >
                            {p.isVerifiedPro ? (
                              <>
                                <ShieldOff className="w-3.5 h-3.5" />
                                <span>Revoke</span>
                              </>
                            ) : (
                              <>
                                <ShieldCheck className="w-3.5 h-3.5" />
                                <span>Verify Pro</span>
                              </>
                            )}
                          </button>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          )}
        </div>

        {/* Pagination Footer (Matching Tournaments Page) */}
        {!loading && activeList.length > 0 && (
          <div className="px-6 py-4 bg-[#FAFCFB] border-t border-[#E1EFE5] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="text-[13px] text-[#64748B]">
              Showing{" "}
              <span className="font-semibold text-[#0F172A]">
                {(safePage - 1) * itemsPerPage + 1}
              </span>{" "}
              to{" "}
              <span className="font-semibold text-[#0F172A]">
                {Math.min(safePage * itemsPerPage, activeList.length)}
              </span>{" "}
              of <span className="font-semibold text-[#0F172A]">{activeList.length}</span>{" "}
              {activeTab === "bookings" ? "bookings" : "professionals"}
            </div>
            <Pagination
              currentPage={safePage}
              totalPages={totalPages}
              onPageChange={(page) => setCurrentPage(page)}
            />
          </div>
        )}
      </div>

      {/* Verify / Revoke Pro Confirmation Modal */}
      <ActionModal
        isOpen={Boolean(verifyTarget)}
        onClose={() => setVerifyTarget(null)}
        title={verifyTarget?.isVerifiedPro ? "Revoke Pro Verification" : "Verify Club Professional"}
        subtitle={`Pro Coaching · ${verifyTarget?.club?.name || "Golf Club"}`}
        iconType={verifyTarget?.isVerifiedPro ? "danger" : "success"}
        heading={
          verifyTarget?.isVerifiedPro
            ? `Revoke coaching approval for ${verifyTarget?.firstName || "this Pro"}?`
            : `Approve ${verifyTarget?.firstName || "this Pro"} as a Verified Club Pro?`
        }
        description={
          verifyTarget?.isVerifiedPro
            ? "Their coaching services will be hidden from new bookings. Existing confirmed lessons remain intact."
            : "They will immediately unlock the My Coaching studio on the mobile app to list paid lessons and accept bookings under their home club."
        }
        cancelLabel="Cancel"
        actionLabel={
          verifyLoading
            ? "Updating..."
            : verifyTarget?.isVerifiedPro
              ? "Revoke Verification"
              : "Verify Club Pro"
        }
        onAction={handleToggleVerify}
        isActionLoading={verifyLoading}
      />

      {/* Super Admin Commission & Policy Settings Modal */}
      {showSettingsModal && (
        <div
          className="fixed inset-0 z-50 bg-[#0F172A]/50 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setShowSettingsModal(false)}
        >
          <div
            className="w-full max-w-[480px] rounded-3xl bg-white border border-[#E1EFE5] shadow-2xl overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-6 py-4 border-b border-[#E1EFE5] flex items-center justify-between">
              <div>
                <h2 className="text-[18px] font-semibold text-[#0F172A]">
                  Coaching Commission &amp; Policy
                </h2>
                <p className="text-[12px] text-[#94A3B8]">Platform-wide Pro Booking rules</p>
              </div>
              <button
                type="button"
                onClick={() => setShowSettingsModal(false)}
                className="w-9 h-9 rounded-xl border border-[#E1EFE5] text-[#64748B] hover:text-[#0F172A] flex items-center justify-center cursor-pointer"
              >
                ✕
              </button>
            </div>
            <div className="p-6 space-y-4">
              <div>
                <label className="block text-[12px] font-medium uppercase tracking-[0.12em] text-[#64748B] mb-1.5">
                  Platform Service Fee (%)
                </label>
                <Input
                  type="number"
                  min={0}
                  max={50}
                  step="0.5"
                  value={feePercent}
                  onChange={(e) => setFeePercent(e.target.value)}
                  className="h-11 rounded-xl border-[#E1EFE5]"
                />
                <p className="text-[12px] text-[#94A3B8] mt-1">
                  Added at checkout on top of the Pro&apos;s lesson fee (default 10%).
                </p>
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-[12px] font-medium uppercase tracking-[0.12em] text-[#64748B] mb-1.5">
                    Min Reschedule Notice (hrs)
                  </label>
                  <Input
                    type="number"
                    min={1}
                    max={168}
                    value={minRescheduleHours}
                    onChange={(e) => setMinRescheduleHours(e.target.value)}
                    className="h-11 rounded-xl border-[#E1EFE5]"
                  />
                </div>
                <div>
                  <label className="block text-[12px] font-medium uppercase tracking-[0.12em] text-[#64748B] mb-1.5">
                    Max Free Reschedules
                  </label>
                  <Input
                    type="number"
                    min={0}
                    max={10}
                    value={maxReschedules}
                    onChange={(e) => setMaxReschedules(e.target.value)}
                    className="h-11 rounded-xl border-[#E1EFE5]"
                  />
                </div>
              </div>
            </div>
            <div className="px-6 py-4 border-t border-[#E1EFE5] bg-[#FAFCFB] grid grid-cols-2 gap-3">
              <Button
                type="button"
                variant="outline"
                onClick={() => setShowSettingsModal(false)}
                className="h-11 rounded-xl border-[#E1EFE5]"
              >
                Cancel
              </Button>
              <Button
                type="button"
                disabled={savingConfig}
                onClick={handleSaveConfig}
                className="h-11 rounded-xl bg-[#009A60] hover:bg-[#008754] text-white"
              >
                {savingConfig ? "Saving..." : "Save Policy"}
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
