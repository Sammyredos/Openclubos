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
  BarChart3,
  CheckCircle2,
  Copy,
  Eye,
  FileSpreadsheet,
  FileText,
  Flag,
  Landmark,
  Plus,
  RotateCcw,
  Search,
  Settings,
  ShieldCheck,
  ShieldOff,
  Star,
  Ticket,
  Trash2,
  Upload,
  Wallet,
  X,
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

const PAYOUT_STATUS_OPTIONS = [
  { value: "ALL", label: "All Payout Status" },
  { value: "PENDING", label: "Pending" },
  { value: "APPROVED", label: "Approved" },
  { value: "PAID", label: "Paid" },
  { value: "REJECTED", label: "Rejected" },
];

type WorkspaceTab = "pros" | "applications" | "bookings" | "transactions" | "payouts" | "coupons";

export function CoachingAdminWorkspace({ isSuperAdmin = false }: CoachingAdminWorkspaceProps) {
  const [activeTab, setActiveTab] = useState<WorkspaceTab>("pros");
  const [coupons, setCoupons] = useState<any[]>([]);
  const [showCreateCouponModal, setShowCreateCouponModal] = useState(false);
  const [couponCodeInput, setCouponCodeInput] = useState("");
  const [couponMonthsInput, setCouponMonthsInput] = useState("1");
  const [couponMaxUsesInput, setCouponMaxUsesInput] = useState("1");
  const [couponExpiresInput, setCouponExpiresInput] = useState("");
  const [couponNoteInput, setCouponNoteInput] = useState("");
  const [savingCoupon, setSavingCoupon] = useState(false);
  const [updatingCouponId, setUpdatingCouponId] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [clubFilter, setClubFilter] = useState("ALL");
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [paymentFilter, setPaymentFilter] = useState("ALL");
  const [verificationFilter, setVerificationFilter] = useState("ALL");
  const [specialtyFilter, setSpecialtyFilter] = useState("ALL");
  const [payoutStatusFilter, setPayoutStatusFilter] = useState("ALL");
  const [currentPage, setCurrentPage] = useState(1);
  const itemsPerPage = 10;

  const [exportAnchorEl, setExportAnchorEl] = useState<HTMLElement | null>(null);
  const [loading, setLoading] = useState(true);
  const [data, setData] = useState<any>(null);
  const [payoutData, setPayoutData] = useState<any>(null);
  const [applicationsData, setApplicationsData] = useState<{ items: any[]; pendingCount: number }>({
    items: [],
    pendingCount: 0,
  });
  const [reviewingAppId, setReviewingAppId] = useState<string | null>(null);

  // Verify/Revoke Pro modal
  const [verifyTarget, setVerifyTarget] = useState<any>(null);
  const [verifyLoading, setVerifyLoading] = useState(false);

  // Pro Detail Drawer (Services + Bookings + Payouts for a specific Pro)
  const [detailProId, setDetailProId] = useState<string | null>(null);
  const [detailData, setDetailData] = useState<any>(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [detailTab, setDetailTab] = useState<"services" | "bookings" | "payouts">("services");

  // Process Payout ActionModal (Super Admin)
  const [payoutAction, setPayoutAction] = useState<{
    payout: any;
    nextStatus: "APPROVED" | "PAID" | "REJECTED";
  } | null>(null);
  const [payoutActionLoading, setPayoutActionLoading] = useState(false);

  // Pro Pricing & Plans config modal (Super Admin)
  const [showSettingsModal, setShowSettingsModal] = useState(false);
  const [monthlyPlanPrice, setMonthlyPlanPrice] = useState("10000");
  const [midYearlyPlanPrice, setMidYearlyPlanPrice] = useState("55000");
  const [yearlyPlanPrice, setYearlyPlanPrice] = useState("100000");
  const [flatBookingFee, setFlatBookingFee] = useState("500");
  const [savingConfig, setSavingConfig] = useState(false);
  const [featuringProId, setFeaturingProId] = useState<string | null>(null);

  const handleToggleFeaturedPro = async (pro: any) => {
    const nextFeatured = !Boolean(pro?.isFeaturedPro);
    setFeaturingProId(pro.id);
    try {
      await coachingApi.toggleFeaturedPro(pro.id, nextFeatured, 30);
      toast.success(
        nextFeatured
          ? `${pro.firstName || "Pro"} pinned as Featured Pro on the booking screen (30 days).`
          : `${pro.firstName || "Pro"} unpinned from Featured Pros.`,
      );
      await loadData();
    } catch (e: any) {
      toast.error(e?.message || "Failed to update Featured Pro status");
    } finally {
      setFeaturingProId(null);
    }
  };

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [overviewRes, payoutsRes, appsRes, couponsRes] = await Promise.all([
        coachingApi.getAdminOverview(),
        coachingApi.getAdminPayouts().catch(() => null),
        coachingApi.getAdminProApplications().catch(() => ({ items: [], pendingCount: 0 })),
        isSuperAdmin ? coachingApi.listAdminCoupons().catch(() => []) : Promise.resolve([]),
      ]);
      setData(overviewRes);
      setPayoutData(payoutsRes);
      if (isSuperAdmin) setCoupons(Array.isArray(couponsRes) ? couponsRes : []);
      if (appsRes) {
        setApplicationsData(appsRes);
      }
      if (overviewRes?.config) {
        setMonthlyPlanPrice(String(overviewRes.config.monthlyPlanPrice ?? 10000));
        setMidYearlyPlanPrice(String(overviewRes.config.midYearlyPlanPrice ?? 55000));
        setYearlyPlanPrice(String(overviewRes.config.yearlyPlanPrice ?? 100000));
        setFlatBookingFee(String(overviewRes.config.flatBookingFee ?? 500));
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

  const openProDetail = async (proId: string) => {
    setDetailProId(proId);
    setDetailTab("services");
    setDetailData(null);
    setDetailLoading(true);
    try {
      const res = await coachingApi.getAdminProDetails(proId);
      setDetailData(res);
    } catch (e: any) {
      toast.error(e?.message || "Failed to load Pro details");
      setDetailProId(null);
    } finally {
      setDetailLoading(false);
    }
  };

  const bookings: any[] = Array.isArray(data?.bookings) ? data.bookings : [];
  const pros: any[] = Array.isArray(data?.pros) ? data.pros : [];
  const transactions: any[] = Array.isArray(payoutData?.transactions)
    ? payoutData.transactions
    : [];
  const payouts: any[] = Array.isArray(payoutData?.payouts) ? payoutData.payouts : [];
  const stats = data?.stats || {
    totalBookings: 0,
    confirmedUpcoming: 0,
    grossVolume: 0,
    platformCommission: 0,
    verifiedProsCount: 0,
  };

  const clubOptions = useMemo(() => {
    const names = new Set<string>();
    bookings.forEach((b) => {
      if (b.club?.name) names.add(b.club.name);
    });
    pros.forEach((p) => {
      if (p.club?.name) names.add(p.club.name);
    });
    payouts.forEach((p) => {
      if (p.club?.name) names.add(p.club.name);
    });
    return [
      { value: "ALL", label: "All Golf Clubs" },
      ...Array.from(names)
        .sort((a, b) => a.localeCompare(b))
        .map((name) => ({ value: name, label: name })),
    ];
  }, [bookings, pros, payouts]);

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

  const filteredTransactions = useMemo(() => {
    const q = search.trim().toLowerCase();
    return transactions.filter((t) => {
      if (clubFilter !== "ALL" && t.club?.name !== clubFilter) return false;
      if (!q) return true;
      const haystack = [
        t.bookingCode,
        t.paymentReference,
        t.service?.title,
        t.club?.name,
        t.pro?.firstName,
        t.pro?.lastName,
        t.player?.firstName,
        t.player?.lastName,
        t.player?.email,
      ]
        .filter(Boolean)
        .join(" ")
        .toLowerCase();
      return haystack.includes(q);
    });
  }, [transactions, clubFilter, search]);

  const filteredPayouts = useMemo(() => {
    const q = search.trim().toLowerCase();
    return payouts.filter((p) => {
      if (clubFilter !== "ALL" && p.club?.name !== clubFilter) return false;
      if (payoutStatusFilter !== "ALL" && p.status !== payoutStatusFilter) return false;
      if (!q) return true;
      const haystack = [
        p.reference,
        p.bankName,
        p.accountNumber,
        p.accountName,
        p.club?.name,
        p.pro?.firstName,
        p.pro?.lastName,
        p.pro?.email,
      ]
        .filter(Boolean)
        .join(" ")
        .toLowerCase();
      return haystack.includes(q);
    });
  }, [payouts, clubFilter, payoutStatusFilter, search]);

  const filteredApplications = useMemo(() => {
    const list = applicationsData?.items || [];
    const q = search.trim().toLowerCase();
    if (!q) return list;
    return list.filter((a: any) => {
      const u = a.user || {};
      const hay = [
        u.firstName,
        u.lastName,
        u.email,
        a.clubName,
        a.proTourId,
        a.certifications,
        a.bio,
        ...(Array.isArray(a.specialties) ? a.specialties : []),
      ]
        .filter(Boolean)
        .join(" ")
        .toLowerCase();
      return hay.includes(q);
    });
  }, [applicationsData, search]);

  const filteredCoupons = useMemo(() => {
    const q = search.trim().toLowerCase();
    return coupons.filter((c) => {
      if (!q) return true;
      return (
        String(c.code || "").toLowerCase().includes(q) ||
        String(c.note || "").toLowerCase().includes(q)
      );
    });
  }, [coupons, search]);

  const activeList =
    activeTab === "bookings"
      ? filteredBookings
      : activeTab === "pros"
        ? filteredPros
        : activeTab === "applications"
          ? filteredApplications
          : activeTab === "transactions"
            ? filteredTransactions
            : activeTab === "coupons"
              ? filteredCoupons
              : filteredPayouts;
  const totalPages = Math.max(1, Math.ceil(activeList.length / itemsPerPage));
  const safePage = Math.min(currentPage, totalPages);
  const startIdx = (safePage - 1) * itemsPerPage;
  const paginatedBookings = filteredBookings.slice(startIdx, startIdx + itemsPerPage);
  const paginatedCoupons = filteredCoupons.slice(startIdx, startIdx + itemsPerPage);
  const paginatedPros = filteredPros.slice(startIdx, startIdx + itemsPerPage);
  const paginatedApplications = filteredApplications.slice(startIdx, startIdx + itemsPerPage);
  const paginatedTransactions = filteredTransactions.slice(startIdx, startIdx + itemsPerPage);
  const paginatedPayouts = filteredPayouts.slice(startIdx, startIdx + itemsPerPage);

  const handleEndorseApplication = async (
    applicationId: string,
    endorsed: boolean,
  ) => {
    setReviewingAppId(applicationId);
    try {
      await coachingApi.endorseAdminProApplication(applicationId, { endorsed });
      await loadData();
    } catch (err: any) {
      alert(err?.message || "Could not update club endorsement.");
    } finally {
      setReviewingAppId(null);
    }
  };

  const handleReviewApplication = async (
    applicationId: string,
    status: "APPROVED" | "REJECTED",
  ) => {
    setReviewingAppId(applicationId);
    try {
      await coachingApi.reviewAdminProApplication(applicationId, { status });
      await loadData();
    } catch (err: any) {
      alert(err?.message || "Could not review application.");
    } finally {
      setReviewingAppId(null);
    }
  };

  const hasActiveFilters =
    Boolean(search.trim()) ||
    clubFilter !== "ALL" ||
    (activeTab === "bookings"
      ? statusFilter !== "ALL" || paymentFilter !== "ALL"
      : activeTab === "pros"
        ? verificationFilter !== "ALL" || specialtyFilter !== "ALL"
        : activeTab === "payouts"
          ? payoutStatusFilter !== "ALL"
          : false);

  const resetFilters = () => {
    setSearch("");
    setClubFilter("ALL");
    setStatusFilter("ALL");
    setPaymentFilter("ALL");
    setVerificationFilter("ALL");
    setSpecialtyFilter("ALL");
    setPayoutStatusFilter("ALL");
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

  const handleProcessPayout = async () => {
    if (!payoutAction) return;
    setPayoutActionLoading(true);
    try {
      await coachingApi.processAdminPayout(payoutAction.payout.id, {
        status: payoutAction.nextStatus,
      });
      toast.success(`Payout ${payoutAction.payout.reference} marked as ${payoutAction.nextStatus}`);
      setPayoutAction(null);
      await loadData();
    } catch (e: any) {
      toast.error(e?.message || "Failed to update payout status");
    } finally {
      setPayoutActionLoading(false);
    }
  };

  const handleSaveConfig = async () => {
    setSavingConfig(true);
    try {
      await coachingApi.updatePlatformConfig({
        platformFeePercent: 0,
        monthlyPlanPrice: Number(monthlyPlanPrice),
        midYearlyPlanPrice: Number(midYearlyPlanPrice),
        yearlyPlanPrice: Number(yearlyPlanPrice),
        flatBookingFee: Number(flatBookingFee),
      });
      toast.success("Pro coaching pricing & plans updated");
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
      format === "csv"
        ? exportToCsv(rows, cols, "coaching-bookings.csv")
        : exportToPdf(rows, cols, "coaching-bookings.pdf", "Pro Coaching Bookings");
    } else if (activeTab === "pros") {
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
      format === "csv"
        ? exportToCsv(rows, cols, "club-professionals.csv")
        : exportToPdf(rows, cols, "club-professionals.pdf", "Club Professionals Directory");
    } else if (activeTab === "transactions") {
      const rows = filteredTransactions.map((t) => ({
        ref: t.paymentReference || t.bookingCode || "—",
        player: `${t.player?.firstName || ""} ${t.player?.lastName || ""}`.trim() || "Player",
        pro: `Pro ${`${t.pro?.firstName || ""} ${t.pro?.lastName || ""}`.trim()}`,
        service: t.service?.title || "Lesson",
        club: t.club?.name || "—",
        gross: formatCurrency(t.totalPaid || 0, t.currency || "NGN"),
        fee: formatCurrency(t.platformFeeAmount || 0, t.currency || "NGN"),
        proNet: formatCurrency(t.proNetAmount || 0, t.currency || "NGN"),
        date: t.paidAt ? new Date(t.paidAt).toLocaleDateString("en-US") : "—",
      }));
      const cols = [
        { header: "Reference", key: "ref" },
        { header: "Player", key: "player" },
        { header: "Club Pro", key: "pro" },
        { header: "Service", key: "service" },
        { header: "Golf Club", key: "club" },
        { header: "Total Paid", key: "gross" },
        { header: "Platform Fee", key: "fee" },
        { header: "Pro Net", key: "proNet" },
        { header: "Paid Date", key: "date" },
      ];
      format === "csv"
        ? exportToCsv(rows, cols, "coaching-transactions.csv")
        : exportToPdf(rows, cols, "coaching-transactions.pdf", "Pro Coaching Transactions");
    } else {
      const rows = filteredPayouts.map((p) => ({
        reference: p.reference,
        pro: `${p.pro?.firstName || ""} ${p.pro?.lastName || ""}`.trim() || p.pro?.email || "Pro",
        bank: `${p.bankName} · ${p.accountNumber} (${p.accountName})`,
        amount: formatCurrency(p.amount || 0, p.currency || "NGN"),
        status: p.status,
        date: new Date(p.createdAt).toLocaleDateString("en-US"),
      }));
      const cols = [
        { header: "Reference", key: "reference" },
        { header: "Club Pro", key: "pro" },
        { header: "Bank Details", key: "bank" },
        { header: "Amount", key: "amount" },
        { header: "Status", key: "status" },
        { header: "Requested", key: "date" },
      ];
      format === "csv"
        ? exportToCsv(rows, cols, "pro-payouts.csv")
        : exportToPdf(rows, cols, "pro-payouts.pdf", "Pro Coaching Payout Requests");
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
            <div className="p-5 flex flex-col">
              <span className="text-[13px] font-medium text-[#64748B]">Total Bookings</span>
              <div className="text-3xl font-semibold mt-3 text-[#009A60]">
                {formatWithCommas(stats.totalBookings)}
              </div>
              <div className="text-[12px] font-normal text-[#94A3B8] mt-1">All time</div>
            </div>

            <div className="p-5 flex flex-col">
              <div className="flex items-center gap-2">
                <span className="text-[13px] font-medium text-[#64748B]">Upcoming Lessons</span>
                <span className="px-1.5 py-0.5 bg-[#E8F5ED] text-[#009A60] rounded-md text-[11px] font-semibold whitespace-nowrap">
                  Across {formatWithCommas(activeClubsCount)}{" "}
                  {activeClubsCount === 1 ? "club" : "clubs"}
                </span>
              </div>
              <div className="text-3xl font-semibold mt-3 text-[#009A60]">
                {formatWithCommas(stats.confirmedUpcoming)}
              </div>
              <div className="text-[12px] font-normal text-[#94A3B8] mt-1">Confirmed</div>
            </div>

            <div className="p-5 flex flex-col">
              <span className="text-[13px] font-medium text-[#64748B]">Verified Club Pros</span>
              <div className="text-3xl font-semibold mt-3 text-[#009A60]">
                {formatNumber(stats.verifiedProsCount)}
              </div>
              <div className="text-[12px] font-normal text-[#94A3B8] mt-1">
                Of {formatWithCommas(pros.length)} registered pros
              </div>
            </div>

            <div className="p-5 flex flex-col">
              <span className="text-[13px] font-medium text-[#64748B]">Gross Lesson Volume</span>
              <div className="text-3xl font-semibold mt-3 text-[#009A60]">
                {formatCurrency(stats.grossVolume, "NGN")}
              </div>
              <div className="text-[12px] font-normal text-[#94A3B8] mt-1">
                {formatWithCommas(transactions.length)} paid transactions
              </div>
            </div>

            <div className="p-5 flex flex-col">
              <div className="flex items-center gap-2">
                <span className="text-[13px] font-medium text-[#64748B]">Pro Plan Revenue</span>
                {(payoutData?.stats?.pendingPayoutsCount ?? 0) > 0 && (
                  <span className="px-1.5 py-0.5 bg-amber-50 text-amber-700 rounded-md text-[11px] font-semibold whitespace-nowrap">
                    {payoutData.stats.pendingPayoutsCount} pending payout
                  </span>
                )}
              </div>
              <div className="text-3xl font-semibold mt-3 text-[#009A60]">
                {formatCurrency(stats.platformCommission, "NGN")}
              </div>
              <div className="text-[12px] font-normal text-[#94A3B8] mt-1">
                0% lesson commission · Pro plans &amp; flat fees
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Main Table Card */}
      <div className="bg-white rounded-3xl border border-[#E1EFE5] shadow-xs overflow-hidden font-sans">
        {/* Top Header Row with Segmented Tabs & Action Buttons */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-5 sm:p-6">
          <div className="inline-flex items-center bg-[#E8F1EC]/60 border border-[#E1EFE5] p-1 rounded-xl gap-1 overflow-x-auto max-w-full">
            {(
              [
                { id: "pros", label: "Club Professionals", count: pros.length },
                {
                  id: "applications" as WorkspaceTab,
                  label: isSuperAdmin ? "Pro Applications" : "Club Endorsements",
                  count: applicationsData.pendingCount,
                },
                { id: "bookings", label: "Coaching Bookings", count: bookings.length },
                ...(isSuperAdmin
                  ? [{ id: "coupons" as WorkspaceTab, label: "Pro Coupons", count: coupons.length }]
                  : [{ id: "payouts" as WorkspaceTab, label: "Pro Payouts", count: payouts.length }]),
              ] as Array<{ id: WorkspaceTab; label: string; count: number }>
            ).map((tab) => {
              const active = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => {
                    setActiveTab(tab.id);
                    setCurrentPage(1);
                  }}
                  className={cn(
                    "px-3.5 py-2 rounded-lg text-[14px] transition-all cursor-pointer whitespace-nowrap inline-flex items-center gap-1.5",
                    active
                      ? "bg-white text-[#009A60] font-semibold shadow-xs"
                      : "text-[#475569] font-medium hover:text-[#0F172A]",
                  )}
                >
                  <span>{tab.label}</span>
                  <span
                    className={cn(
                      "px-1.5 py-0.5 rounded-full text-[11px] font-semibold leading-none",
                      active
                        ? "bg-[#E8F5ED] text-[#009A60]"
                        : "bg-[#E1EFE5] text-[#64748B]",
                    )}
                  >
                    {tab.count}
                  </span>
                </button>
              );
            })}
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

            {isSuperAdmin && activeTab === "coupons" && (
              <button
                type="button"
                onClick={() => setShowCreateCouponModal(true)}
                className="h-10 px-4 rounded-xl bg-[#009A60] hover:bg-[#008754] text-white text-[14px] font-medium shadow-lg shadow-[#009A60]/25 transition-colors flex items-center gap-2 cursor-pointer active:scale-95"
              >
                <Plus className="w-4 h-4" />
                <span>Create Coupon</span>
              </button>
            )}

            {isSuperAdmin && (
              <button
                type="button"
                onClick={() => setShowSettingsModal(true)}
                className="h-10 px-5 rounded-xl bg-[#009A60] hover:bg-[#008754] text-white text-[14px] font-medium shadow-lg shadow-[#009A60]/25 transition-colors flex items-center gap-2 cursor-pointer active:scale-95"
              >
                <Settings className="w-4 h-4" />
                <span>Pro Pricing &amp; Plans</span>
              </button>
            )}
          </div>
        </div>

        <div className="border-b border-[#E1EFE5]" />

        {/* Filter & Search Controls Row */}
        <div className="p-4 sm:p-5 border-b border-[#E1EFE5] bg-[#F8FBF9] flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div className="relative flex-1">
            <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-[#94A3B8] stroke-[2.2]" />
            <Input
              placeholder={
                activeTab === "bookings"
                  ? "Search booking code, player, pro, service, or club..."
                  : activeTab === "pros"
                    ? "Search professional name, email, club, or tour ID..."
                    : activeTab === "transactions"
                      ? "Search payment reference, booking code, player, or pro..."
                      : "Search payout reference, pro name, or bank account..."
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

            {activeTab === "bookings" && (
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
            )}

            {activeTab === "pros" && (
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

            {activeTab === "payouts" && (
              <SearchableSelect
                value={payoutStatusFilter}
                onValueChange={(v) => {
                  setPayoutStatusFilter(v);
                  setCurrentPage(1);
                }}
                options={PAYOUT_STATUS_OPTIONS}
                className="min-w-[175px]"
                triggerClassName="h-10 rounded-xl bg-white border-[#E1EFE5] text-[#475569] font-normal text-[15px] shadow-xs hover:border-[#009A60]"
                placeholder="All Payout Status"
              />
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

        {/* Data Tables */}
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
                      <td className="pl-6 pr-4 py-4"><Skeleton className="h-4 w-36 rounded" /></td>
                      <td className="px-4 py-4"><Skeleton className="h-4 w-28 rounded" /></td>
                      <td className="px-4 py-4"><Skeleton className="h-4 w-28 rounded" /></td>
                      <td className="px-4 py-4"><Skeleton className="h-4 w-32 rounded" /></td>
                      <td className="px-4 py-4"><Skeleton className="h-4 w-20 rounded" /></td>
                      <td className="px-4 py-4 pr-6 text-right"><Skeleton className="h-6 w-20 rounded-full ml-auto" /></td>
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
          ) : activeTab === "pros" ? (
            <table className="w-full text-left border-collapse text-sm whitespace-nowrap">
              <thead>
                <tr className="text-[12px] font-medium text-[#94A3B8] uppercase tracking-[0.14em] bg-[#FAFCFB] border-b border-[#E1EFE5]/70">
                  <th className="pl-6 pr-4 py-4 font-medium">Professional</th>
                  <th className="px-4 py-4 font-medium">Home Golf Club</th>
                  <th className="px-4 py-4 font-medium">Specialties</th>
                  <th className="px-4 py-4 font-medium">Activity</th>
                  <th className="px-4 py-4 font-medium">Verification</th>
                  <th className="px-4 py-4 font-medium pr-6 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E1EFE5]/60">
                {loading ? (
                  Array.from({ length: 5 }).map((_, i) => (
                    <tr key={i} className="border-b border-[#E1EFE5]/50">
                      <td className="pl-6 pr-4 py-4"><Skeleton className="h-4 w-36 rounded" /></td>
                      <td className="px-4 py-4"><Skeleton className="h-4 w-32 rounded" /></td>
                      <td className="px-4 py-4"><Skeleton className="h-5 w-24 rounded-full" /></td>
                      <td className="px-4 py-4"><Skeleton className="h-4 w-24 rounded" /></td>
                      <td className="px-4 py-4"><Skeleton className="h-6 w-24 rounded-full" /></td>
                      <td className="px-4 py-4 pr-6 text-right"><Skeleton className="h-9 w-28 rounded-xl ml-auto" /></td>
                    </tr>
                  ))
                ) : paginatedPros.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="px-6 py-16 text-center text-[14px] text-[#64748B]">
                      No professional golfers match your current filters.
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
                        <td className="pl-5 pr-3 py-3.5 max-w-[220px]">
                          <div className="flex items-center gap-2.5 min-w-0">
                            <div className="w-9 h-9 rounded-full bg-[#E8F5ED] text-[#009A60] font-semibold text-xs flex items-center justify-center overflow-hidden shrink-0">
                              <SmartImage
                                src={p.profilePhoto || undefined}
                                alt={name}
                                className="w-full h-full object-cover"
                                fallback={<span>{initials}</span>}
                              />
                            </div>
                            <div className="min-w-0">
                              <div className="text-[14.5px] font-medium text-[#0F172A] truncate" title={name}>{name}</div>
                              <div
                                className="text-[11.5px] text-[#94A3B8] truncate"
                                title={`${p.proTourId ? `${p.proTourId} · ` : ""}${p.email}`}
                              >
                                {p.proTourId ? `${p.proTourId} · ` : ""}
                                {p.email}
                              </div>
                            </div>
                          </div>
                        </td>
                        <td className="px-3 py-3.5 max-w-[165px]">
                          <div
                            className="text-[13.5px] text-[#475569] truncate"
                            title={p.club?.name || "Unassigned"}
                          >
                            {p.club?.name || "Unassigned"}
                          </div>
                        </td>
                        <td className="px-3 py-3.5 max-w-[160px]">
                          {Array.isArray(p.proSpecialties) && p.proSpecialties.length > 0 ? (
                            <div className="flex flex-wrap gap-1 max-w-[155px]">
                              {p.proSpecialties.slice(0, 2).map((tag: string) => (
                                <span
                                  key={tag}
                                  className="px-2 py-0.5 rounded-full bg-[#F4F7F5] border border-[#E1EFE5] text-[#475569] text-[11px] font-medium truncate max-w-[140px]"
                                  title={tag}
                                >
                                  {tag}
                                </span>
                              ))}
                              {p.proSpecialties.length > 2 && (
                                <span
                                  className="px-2 py-0.5 rounded-full bg-[#F4F7F5] border border-[#E1EFE5] text-[#64748B] text-[11px] font-medium"
                                  title={p.proSpecialties.slice(2).join(", ")}
                                >
                                  +{p.proSpecialties.length - 2}
                                </span>
                              )}
                            </div>
                          ) : (
                            <span className="text-[12px] text-[#94A3B8]">—</span>
                          )}
                        </td>
                        <td className="px-3 py-3.5 whitespace-nowrap">
                          <div className="text-[13.5px] font-medium text-[#0F172A]">
                            {p._count?.coachingServices ?? 0} Services
                          </div>
                          <div className="text-[11.5px] text-[#94A3B8]">
                            {p._count?.proBookings ?? 0} Completed
                          </div>
                        </td>
                        <td className="px-3 py-3.5 whitespace-nowrap">
                          {p.isVerifiedPro ? (
                            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#E8F5ED] text-[#009A60] text-[11px] font-semibold uppercase tracking-wide">
                              <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                              Verified
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-amber-50 text-amber-700 text-[11px] font-semibold uppercase tracking-wide">
                              Pending
                            </span>
                          )}
                        </td>
                        <td className="pl-2 pr-5 py-3.5 text-right whitespace-nowrap">
                          <div className="inline-flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => void openProDetail(p.id)}
                              className="h-8 px-2.5 rounded-xl border border-[#E1EFE5] bg-white hover:bg-[#E8F5ED] text-[#334155] hover:text-[#009A60] text-[12.5px] font-medium inline-flex items-center gap-1.5 transition-colors cursor-pointer"
                            >
                              <Eye className="w-3.5 h-3.5" />
                              <span>View</span>
                            </button>
                            {isSuperAdmin && p.proCoachingApplications?.[0]?.id && (
                              <a
                                href={`/super-admin/coaching/applications/${p.proCoachingApplications[0].id}`}
                                className="h-8 px-2.5 rounded-xl border border-[#E1EFE5] bg-white hover:bg-[#E8F5ED] text-[#009A60] text-[12.5px] font-medium inline-flex items-center gap-1 no-underline transition-colors"
                                title="Preview submitted ID & PGA certificate"
                              >
                                <span>Docs</span>
                              </a>
                            )}
                            {isSuperAdmin && p.isVerifiedPro && (
                              <button
                                type="button"
                                disabled={featuringProId === p.id}
                                onClick={() => void handleToggleFeaturedPro(p)}
                                title={
                                  p.isFeaturedPro
                                    ? "Unpin from top of Booking screen"
                                    : "Pin as Featured Pro at top of Booking screen (30 days)"
                                }
                                className={cn(
                                  "h-8 px-2.5 rounded-xl text-[12.5px] font-medium inline-flex items-center gap-1 transition-colors cursor-pointer disabled:opacity-50",
                                  p.isFeaturedPro
                                    ? "bg-amber-50 border border-amber-200 text-amber-700 hover:bg-amber-100"
                                    : "border border-[#E1EFE5] bg-white text-[#475569] hover:bg-[#E8F5ED] hover:text-[#009A60]",
                                )}
                              >
                                <Star
                                  className={cn(
                                    "w-3.5 h-3.5",
                                    p.isFeaturedPro ? "fill-amber-500 text-amber-500" : "",
                                  )}
                                />
                                <span>{p.isFeaturedPro ? "Featured" : "Feature"}</span>
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={() => setVerifyTarget(p)}
                              className={cn(
                                "h-8 px-2.5 rounded-xl text-[12.5px] font-medium inline-flex items-center gap-1 transition-colors cursor-pointer",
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
                                  <span>Verify</span>
                                </>
                              )}
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          ) : activeTab === "transactions" ? (
            <table className="w-full text-left border-collapse text-sm whitespace-nowrap">
              <thead>
                <tr className="text-[12px] font-medium text-[#94A3B8] uppercase tracking-[0.14em] bg-[#FAFCFB] border-b border-[#E1EFE5]/70">
                  <th className="pl-6 pr-4 py-4 font-medium">Reference</th>
                  <th className="px-4 py-4 font-medium">Player</th>
                  <th className="px-4 py-4 font-medium">Club Pro &amp; Service</th>
                  <th className="px-4 py-4 font-medium">Total Paid</th>
                  <th className="px-4 py-4 font-medium">Platform Fee</th>
                  <th className="px-4 py-4 font-medium">Pro Net</th>
                  <th className="px-4 py-4 font-medium pr-6 text-right">Paid At</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E1EFE5]/60">
                {loading ? (
                  Array.from({ length: 5 }).map((_, i) => (
                    <tr key={i} className="border-b border-[#E1EFE5]/50">
                      <td className="pl-6 pr-4 py-4"><Skeleton className="h-4 w-32 rounded" /></td>
                      <td className="px-4 py-4"><Skeleton className="h-4 w-28 rounded" /></td>
                      <td className="px-4 py-4"><Skeleton className="h-4 w-36 rounded" /></td>
                      <td className="px-4 py-4"><Skeleton className="h-4 w-20 rounded" /></td>
                      <td className="px-4 py-4"><Skeleton className="h-4 w-16 rounded" /></td>
                      <td className="px-4 py-4"><Skeleton className="h-4 w-20 rounded" /></td>
                      <td className="px-4 py-4 pr-6 text-right"><Skeleton className="h-4 w-24 rounded ml-auto" /></td>
                    </tr>
                  ))
                ) : paginatedTransactions.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="px-6 py-16 text-center text-[14px] text-[#64748B]">
                      No paid coaching transactions yet.
                    </td>
                  </tr>
                ) : (
                  paginatedTransactions.map((t) => {
                    const playerName =
                      `${t.player?.firstName || ""} ${t.player?.lastName || ""}`.trim() || "Player";
                    const proName =
                      `${t.pro?.firstName || ""} ${t.pro?.lastName || ""}`.trim() || "Club Pro";
                    return (
                      <tr key={t.id} className="hover:bg-[#F8FBF9] transition-colors">
                        <td className="pl-6 pr-4 py-4">
                          <div className="text-[14px] font-semibold text-[#0F172A]">
                            {t.bookingCode}
                          </div>
                          <div className="text-[12px] text-[#94A3B8]">
                            {t.paymentReference || "Paystack"}
                          </div>
                        </td>
                        <td className="px-4 py-4">
                          <div className="text-[14px] font-medium text-[#0F172A]">{playerName}</div>
                          <div className="text-[12px] text-[#94A3B8]">{t.player?.email}</div>
                        </td>
                        <td className="px-4 py-4">
                          <div className="text-[14px] font-medium text-[#0F172A]">
                            Pro {proName}
                          </div>
                          <div className="text-[12px] text-[#94A3B8]">
                            {t.service?.title} · {t.club?.name}
                          </div>
                        </td>
                        <td className="px-4 py-4 text-[14px] font-semibold text-[#0F172A]">
                          {formatCurrency(t.totalPaid || 0, t.currency || "NGN")}
                        </td>
                        <td className="px-4 py-4 text-[14px] text-[#64748B]">
                          {formatCurrency(t.platformFeeAmount || 0, t.currency || "NGN")}
                        </td>
                        <td className="px-4 py-4 text-[14px] font-semibold text-[#009A60]">
                          {formatCurrency(t.proNetAmount || 0, t.currency || "NGN")}
                        </td>
                        <td className="px-4 py-4 pr-6 text-right text-[13px] text-[#64748B]">
                          {t.paidAt
                            ? new Date(t.paidAt).toLocaleString("en-US", {
                                month: "short",
                                day: "numeric",
                                year: "numeric",
                                hour: "numeric",
                                minute: "2-digit",
                              })
                            : "—"}
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          ) : activeTab === "payouts" ? (
            <table className="w-full text-left border-collapse text-sm whitespace-nowrap">
              <thead>
                <tr className="text-[12px] font-medium text-[#94A3B8] uppercase tracking-[0.14em] bg-[#FAFCFB] border-b border-[#E1EFE5]/70">
                  <th className="pl-6 pr-4 py-4 font-medium">Reference</th>
                  <th className="px-4 py-4 font-medium">Club Pro</th>
                  <th className="px-4 py-4 font-medium">Bank Details</th>
                  <th className="px-4 py-4 font-medium">Amount</th>
                  <th className="px-4 py-4 font-medium">Status</th>
                  <th className="px-4 py-4 font-medium pr-6 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E1EFE5]/60">
                {loading ? (
                  Array.from({ length: 5 }).map((_, i) => (
                    <tr key={i} className="border-b border-[#E1EFE5]/50">
                      <td className="pl-6 pr-4 py-4"><Skeleton className="h-4 w-28 rounded" /></td>
                      <td className="px-4 py-4"><Skeleton className="h-4 w-32 rounded" /></td>
                      <td className="px-4 py-4"><Skeleton className="h-4 w-44 rounded" /></td>
                      <td className="px-4 py-4"><Skeleton className="h-4 w-20 rounded" /></td>
                      <td className="px-4 py-4"><Skeleton className="h-6 w-20 rounded-full" /></td>
                      <td className="px-4 py-4 pr-6 text-right"><Skeleton className="h-8 w-28 rounded-xl ml-auto" /></td>
                    </tr>
                  ))
                ) : paginatedPayouts.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="px-6 py-16 text-center text-[14px] text-[#64748B]">
                      No Pro payout requests yet.
                    </td>
                  </tr>
                ) : (
                  paginatedPayouts.map((p) => {
                    const proName =
                      `${p.pro?.firstName || ""} ${p.pro?.lastName || ""}`.trim() ||
                      p.pro?.email ||
                      "Club Pro";
                    const pill =
                      p.status === "PAID"
                        ? "bg-[#E8F5ED] text-[#009A60]"
                        : p.status === "APPROVED"
                          ? "bg-sky-50 text-sky-700"
                          : p.status === "PENDING"
                            ? "bg-amber-50 text-amber-700"
                            : "bg-rose-50 text-rose-600";
                    return (
                      <tr key={p.id} className="hover:bg-[#F8FBF9] transition-colors">
                        <td className="pl-6 pr-4 py-4">
                          <div className="text-[14px] font-semibold text-[#0F172A]">
                            {p.reference}
                          </div>
                          <div className="text-[12px] text-[#94A3B8]">
                            {new Date(p.createdAt).toLocaleDateString("en-US", {
                              month: "short",
                              day: "numeric",
                              year: "numeric",
                            })}
                          </div>
                        </td>
                        <td className="px-4 py-4">
                          <div className="text-[14px] font-medium text-[#0F172A]">Pro {proName}</div>
                          <div className="text-[12px] text-[#94A3B8]">
                            {p.club?.name || p.pro?.email}
                          </div>
                        </td>
                        <td className="px-4 py-4">
                          <div className="text-[14px] font-medium text-[#0F172A]">{p.bankName}</div>
                          <div className="text-[12px] text-[#94A3B8]">
                            {p.accountNumber} · {p.accountName}
                          </div>
                        </td>
                        <td className="px-4 py-4 text-[15px] font-semibold text-[#0F172A]">
                          {formatCurrency(p.amount || 0, p.currency || "NGN")}
                        </td>
                        <td className="px-4 py-4">
                          <span
                            className={cn(
                              "inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-semibold uppercase tracking-wide",
                              pill,
                            )}
                          >
                            <span className="w-1.5 h-1.5 rounded-full bg-current" />
                            {p.status}
                          </span>
                        </td>
                        <td className="px-4 py-4 pr-6 text-right">
                          {isSuperAdmin && (p.status === "PENDING" || p.status === "APPROVED") ? (
                            <div className="inline-flex items-center gap-2">
                              {p.status === "PENDING" && (
                                <button
                                  type="button"
                                  onClick={() =>
                                    setPayoutAction({ payout: p, nextStatus: "APPROVED" })
                                  }
                                  className="h-8 px-3 rounded-lg border border-[#E1EFE5] bg-white hover:bg-[#E8F5ED] text-[#009A60] text-[12px] font-semibold cursor-pointer"
                                >
                                  Approve
                                </button>
                              )}
                              <button
                                type="button"
                                onClick={() => setPayoutAction({ payout: p, nextStatus: "PAID" })}
                                className="h-8 px-3 rounded-lg bg-[#009A60] hover:bg-[#008754] text-white text-[12px] font-semibold cursor-pointer"
                              >
                                Mark Paid
                              </button>
                              <button
                                type="button"
                                onClick={() =>
                                  setPayoutAction({ payout: p, nextStatus: "REJECTED" })
                                }
                                className="h-8 px-3 rounded-lg border border-rose-200 bg-rose-50/70 text-rose-600 hover:bg-rose-100 text-[12px] font-semibold cursor-pointer"
                              >
                                Reject
                              </button>
                            </div>
                          ) : (
                            <span className="text-[12px] text-[#94A3B8]">
                              {p.processedAt
                                ? `Processed ${new Date(p.processedAt).toLocaleDateString("en-US")}`
                                : "—"}
                            </span>
                          )}
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          ) : activeTab === "applications" ? (
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-[#FAFCFB] border-y border-[#E1EFE5] text-[12px] font-medium uppercase tracking-[0.14em] text-[#94A3B8]">
                  <th className="px-6 py-4">Applicant</th>
                  <th className="px-6 py-4">Club &amp; Tour ID</th>
                  <th className="px-6 py-4">Documents &amp; Specialties</th>
                  <th className="px-6 py-4">Status</th>
                  <th className="px-6 py-4 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E1EFE5]/60">
                {paginatedApplications.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="px-6 py-12 text-center text-[14px] text-[#64748B]">
                      No Pro Coaching applications submitted yet.
                    </td>
                  </tr>
                ) : (
                  paginatedApplications.map((app: any) => {
                    const u = app.user || {};
                    const fullName =
                      `${u.firstName || ""} ${u.lastName || ""}`.trim() || u.email || "Golfer";
                    const isPending = app.status === "PENDING";
                    const isApproved = app.status === "APPROVED";
                    return (
                      <tr key={app.id} className="hover:bg-[#F8FBF9] transition-colors">
                        <td className="px-6 py-4">
                          <div className="font-medium text-[15px] text-[#0F172A]">{fullName}</div>
                          <div className="text-[12px] text-[#94A3B8]">{u.email}</div>
                          {app.bio && (
                            <p className="text-[12px] text-[#64748B] mt-1 line-clamp-2 max-w-xs">
                              {app.bio}
                            </p>
                          )}
                        </td>
                        <td className="px-6 py-4">
                          <div className="text-[13px] font-medium text-[#0F172A]">
                            {app.clubName || u.club?.name || "Unassigned Club"}
                          </div>
                          <div className="text-[12px] text-[#94A3B8]">
                            {app.proTourId ? `ID: ${app.proTourId}` : "No Tour ID"}
                            {app.certifications ? ` · ${app.certifications}` : ""}
                          </div>
                          {app.clubEndorsedAt ? (
                            <span className="mt-1 inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[#E8F5ED] text-[#009A60] text-[10.5px] font-semibold">
                              <CheckCircle2 className="w-3 h-3" />
                              Club Endorsed
                            </span>
                          ) : app.clubId ? (
                            <span className="mt-1 inline-flex items-center px-2 py-0.5 rounded-full bg-amber-50 text-amber-700 text-[10.5px] font-semibold">
                              Awaiting Club Endorsement
                            </span>
                          ) : null}
                        </td>
                        <td className="px-6 py-4">
                          <div className="text-[12px] font-semibold text-[#009A60]">
                            {[app.idDocumentUrl, app.proCertificateUrl].filter(Boolean).length} / 2 docs uploaded
                          </div>
                          <div className="flex flex-wrap gap-1 mt-1">
                            {(app.specialties || []).slice(0, 3).map((sp: string) => (
                              <span
                                key={sp}
                                className="px-2 py-0.5 rounded-md bg-[#E8F5ED] text-[#009A60] text-[11px] font-medium"
                              >
                                {sp}
                              </span>
                            ))}
                          </div>
                        </td>
                        <td className="px-6 py-4">
                          <span
                            className={cn(
                              "px-2.5 py-1 rounded-full text-[11px] font-semibold uppercase tracking-wide inline-flex items-center gap-1.5",
                              isApproved
                                ? "bg-[#E8F5ED] text-[#009A60]"
                                : isPending
                                  ? "bg-amber-50 text-amber-700"
                                  : "bg-rose-50 text-rose-600",
                            )}
                          >
                            {app.status}
                          </span>
                        </td>
                        <td className="px-6 py-4 text-right">
                          <div className="inline-flex items-center gap-2">
                            {isSuperAdmin ? (
                              <>
                                <a
                                  href={`/super-admin/coaching/applications/${app.id}`}
                                  className="h-8 px-3 rounded-lg border border-[#E1EFE5] bg-white hover:bg-[#E8F5ED] text-[#009A60] text-[12px] font-semibold inline-flex items-center no-underline"
                                >
                                  Review Docs
                                </a>
                                {isPending && (
                                  <>
                                    <button
                                      type="button"
                                      disabled={reviewingAppId === app.id}
                                      onClick={() => void handleReviewApplication(app.id, "APPROVED")}
                                      className="h-8 px-3 rounded-lg bg-[#009A60] hover:bg-[#008754] text-white text-[12px] font-semibold cursor-pointer disabled:opacity-50"
                                    >
                                      {reviewingAppId === app.id ? "..." : "Approve"}
                                    </button>
                                    <button
                                      type="button"
                                      disabled={reviewingAppId === app.id}
                                      onClick={() => void handleReviewApplication(app.id, "REJECTED")}
                                      className="h-8 px-3 rounded-lg border border-rose-200 bg-rose-50/70 text-rose-600 hover:bg-rose-100 text-[12px] font-semibold cursor-pointer disabled:opacity-50"
                                    >
                                      Decline
                                    </button>
                                  </>
                                )}
                              </>
                            ) : (
                              <button
                                type="button"
                                disabled={reviewingAppId === app.id}
                                onClick={() =>
                                  void handleEndorseApplication(app.id, !app.clubEndorsedAt)
                                }
                                className={cn(
                                  "h-8 px-3 rounded-lg text-[12px] font-semibold cursor-pointer disabled:opacity-50 transition-colors",
                                  app.clubEndorsedAt
                                    ? "border border-[#E1EFE5] bg-[#E8F5ED] text-[#009A60] hover:bg-white"
                                    : "bg-[#009A60] hover:bg-[#008754] text-white",
                                )}
                              >
                                {reviewingAppId === app.id
                                  ? "..."
                                  : app.clubEndorsedAt
                                    ? "Endorsed ✓"
                                    : "Confirm Resident Pro"}
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          ) : activeTab === "coupons" && isSuperAdmin ? (
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-[#FAFCFB] border-y border-[#E1EFE5] text-[12px] font-medium uppercase tracking-[0.14em] text-[#94A3B8]">
                  <th className="px-6 py-4">Coupon Code</th>
                  <th className="px-6 py-4">Validity</th>
                  <th className="px-6 py-4">Redemptions</th>
                  <th className="px-6 py-4">Claim Deadline</th>
                  <th className="px-6 py-4">Status</th>
                  <th className="px-6 py-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E1EFE5]/60">
                {paginatedCoupons.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="px-6 py-12 text-center text-sm text-[#64748B]">
                      No Pro Plan coupons yet. Click <strong>Create Coupon</strong> above to generate one.
                    </td>
                  </tr>
                ) : (
                  paginatedCoupons.map((c: any) => {
                    const isExpired = c.expiresAt && new Date(c.expiresAt).getTime() < Date.now();
                    const isExhausted = Number(c.usedCount || 0) >= Number(c.maxUses || 1);
                    const statusLabel = !c.isActive
                      ? "PAUSED"
                      : isExpired
                        ? "EXPIRED"
                        : isExhausted
                          ? "REDEEMED"
                          : "ACTIVE";
                    const statusCls =
                      statusLabel === "ACTIVE"
                        ? "bg-[#E8F5ED] text-[#009A60]"
                        : statusLabel === "REDEEMED"
                          ? "bg-sky-50 text-sky-700"
                          : "bg-gray-100 text-[#64748B]";
                    return (
                      <tr key={c.id} className="hover:bg-[#F8FBF9] transition-colors">
                        <td className="px-6 py-4">
                          <div className="flex items-center gap-2">
                            <span className="font-mono text-[14px] font-semibold text-[#0F172A] tracking-wide">
                              {c.code}
                            </span>
                            <button
                              type="button"
                              title="Copy code"
                              onClick={() => {
                                void navigator.clipboard.writeText(c.code);
                                toast.success(`Copied ${c.code}`);
                              }}
                              className="w-7 h-7 rounded-lg border border-[#E1EFE5] bg-white hover:bg-[#E8F5ED] text-[#64748B] hover:text-[#009A60] inline-flex items-center justify-center cursor-pointer"
                            >
                              <Copy className="w-3.5 h-3.5" />
                            </button>
                          </div>
                          {c.note && (
                            <p className="text-[12px] text-[#94A3B8] mt-0.5 truncate max-w-[260px]">
                              {c.note}
                            </p>
                          )}
                        </td>
                        <td className="px-6 py-4">
                          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[#E8F5ED] text-[#009A60] text-[12px] font-semibold">
                            <Ticket className="w-3.5 h-3.5" />
                            {c.validityMonths} {c.validityMonths === 1 ? "Month" : "Months"}
                          </span>
                        </td>
                        <td className="px-6 py-4 text-[14px] font-semibold text-[#0F172A]">
                          {c.usedCount || 0} / {c.maxUses || 1}
                          {Array.isArray(c.redemptions) && c.redemptions.length > 0 && (
                            <p className="text-[12px] font-normal text-[#94A3B8] mt-0.5 truncate max-w-[200px]">
                              Last:{" "}
                              {`${c.redemptions[0]?.pro?.firstName || ""} ${c.redemptions[0]?.pro?.lastName || ""}`.trim() ||
                                c.redemptions[0]?.pro?.email}
                            </p>
                          )}
                        </td>
                        <td className="px-6 py-4 text-[13px] text-[#64748B]">
                          {c.expiresAt
                            ? new Date(c.expiresAt).toLocaleDateString("en-US", {
                                month: "short",
                                day: "numeric",
                                year: "numeric",
                              })
                            : "No expiry"}
                        </td>
                        <td className="px-6 py-4">
                          <span className={cn("px-2.5 py-1 rounded-full text-[11px] font-semibold uppercase tracking-wide", statusCls)}>
                            {statusLabel}
                          </span>
                        </td>
                        <td className="px-6 py-4 text-right">
                          <div className="inline-flex items-center gap-2">
                            <button
                              type="button"
                              disabled={updatingCouponId === c.id}
                              onClick={async () => {
                                setUpdatingCouponId(c.id);
                                try {
                                  const updated = await coachingApi.updateAdminCoupon(c.id, {
                                    isActive: !c.isActive,
                                  });
                                  setCoupons((prev) =>
                                    prev.map((row) => (row.id === c.id ? updated : row)),
                                  );
                                  toast.success(
                                    updated.isActive ? "Coupon activated" : "Coupon paused",
                                  );
                                } catch (e: any) {
                                  toast.error(e?.message || "Failed to update coupon");
                                } finally {
                                  setUpdatingCouponId(null);
                                }
                              }}
                              className="h-8 px-3 rounded-lg border border-[#E1EFE5] bg-white hover:bg-[#E8F5ED] text-[#009A60] text-[12px] font-semibold cursor-pointer disabled:opacity-50"
                            >
                              {c.isActive ? "Pause" : "Activate"}
                            </button>
                            <button
                              type="button"
                              disabled={updatingCouponId === c.id}
                              onClick={async () => {
                                setUpdatingCouponId(c.id);
                                try {
                                  await coachingApi.deleteAdminCoupon(c.id);
                                  if ((c.usedCount || 0) > 0) {
                                    setCoupons((prev) =>
                                      prev.map((row) =>
                                        row.id === c.id ? { ...row, isActive: false } : row,
                                      ),
                                    );
                                    toast.success("Coupon deactivated (kept for redemption audit)");
                                  } else {
                                    setCoupons((prev) => prev.filter((row) => row.id !== c.id));
                                    toast.success("Coupon deleted");
                                  }
                                } catch (e: any) {
                                  toast.error(e?.message || "Failed to delete coupon");
                                } finally {
                                  setUpdatingCouponId(null);
                                }
                              }}
                              title="Delete or deactivate coupon"
                              className="h-8 w-8 rounded-lg border border-rose-200 bg-rose-50/70 text-rose-600 hover:bg-rose-100 inline-flex items-center justify-center cursor-pointer disabled:opacity-50"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          ) : null}
        </div>

        {/* Pagination Footer */}
        {!loading && activeList.length > 0 && (
          <div className="px-6 py-4 bg-[#FAFCFB] border-t border-[#E1EFE5] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="text-[13px] text-[#64748B]">
              Showing <span className="font-semibold text-[#0F172A]">{startIdx + 1}</span> to{" "}
              <span className="font-semibold text-[#0F172A]">
                {Math.min(startIdx + itemsPerPage, activeList.length)}
              </span>{" "}
              of <span className="font-semibold text-[#0F172A]">{activeList.length}</span>{" "}
              {activeTab}
            </div>
            <Pagination
              currentPage={safePage}
              totalPages={totalPages}
              onPageChange={(page) => setCurrentPage(page)}
            />
          </div>
        )}
      </div>

      {/* Pro Detail Modal (All Services, Bookings & Payouts for a Specific Pro) */}
      {detailProId && (() => {
        const proFullName = detailData?.pro
          ? `${detailData.pro.firstName || ""} ${detailData.pro.lastName || ""}`.trim()
          : "";
        const proInitials = proFullName
          ? proFullName
              .split(/\s+/)
              .map((w: string) => w[0])
              .join("")
              .slice(0, 2)
              .toUpperCase()
          : "PR";
        const servicesCount = detailData?.services?.length || 0;
        const bookingsCount = detailData?.bookings?.length || 0;
        const payoutsCount = detailData?.payouts?.length || 0;
        const activeTabSummary =
          detailTab === "services"
            ? `${servicesCount} ${servicesCount === 1 ? "service" : "services"} listed`
            : detailTab === "bookings"
              ? `${bookingsCount} ${bookingsCount === 1 ? "booking" : "bookings"}`
              : `${payoutsCount} ${payoutsCount === 1 ? "payout" : "payouts"}`;

        return (
        <div
          className="fixed inset-0 z-50 bg-[#0F172A]/50 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setDetailProId(null)}
        >
          <div
            className="w-full max-w-3xl max-h-[88vh] rounded-3xl bg-white border border-[#E1EFE5] shadow-2xl overflow-hidden flex flex-col"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Header */}
            <div className="px-6 py-5 border-b border-[#E1EFE5] flex items-center justify-between gap-3">
              <div className="flex items-center gap-3.5 min-w-0">
                <div className="w-11 h-11 rounded-2xl bg-[#0F172A] text-white font-semibold text-sm flex items-center justify-center overflow-hidden shrink-0">
                  <SmartImage
                    src={detailData?.pro?.profilePhoto || undefined}
                    alt={proFullName || "Pro"}
                    className="w-full h-full object-cover"
                    fallback={<span>{proInitials}</span>}
                  />
                </div>
                <div className="min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <h2 className="text-[18px] font-semibold text-[#0F172A] truncate">
                      {proFullName ? `Pro ${proFullName}` : "Professional Profile"}
                    </h2>
                    {detailData?.pro && (
                      detailData.pro.isVerifiedPro ? (
                        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-[#E8F5ED] text-[#009A60] text-[11px] font-semibold uppercase tracking-wide shrink-0">
                          <CheckCircle2 className="w-3 h-3" />
                          Verified
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-amber-50 text-amber-700 text-[11px] font-semibold uppercase tracking-wide shrink-0">
                          Pending
                        </span>
                      )
                    )}
                  </div>
                  <p className="text-[13px] text-[#64748B] truncate mt-0.5">
                    {detailData?.pro?.club?.name || "Golf Club"} · Services, bookings and earnings
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setDetailProId(null)}
                className="w-9 h-9 rounded-xl border border-[#E1EFE5] text-[#64748B] hover:text-[#0F172A] hover:bg-[#F8FBF9] flex items-center justify-center cursor-pointer shrink-0 transition-colors"
                aria-label="Close modal"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {detailLoading || !detailData ? (
              <div className="p-6 space-y-4">
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                  {[0, 1, 2, 3].map((i) => (
                    <Skeleton key={i} className="h-28 rounded-2xl" />
                  ))}
                </div>
                <Skeleton className="h-44 rounded-2xl" />
              </div>
            ) : (
              <div className="flex-1 overflow-y-auto p-6 space-y-5">
                {/* 4-Metric Earnings Summary */}
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                  <div className="rounded-2xl border border-[#E1EFE5] bg-white p-4 flex flex-col justify-between">
                    <div className="flex items-start justify-between gap-2">
                      <span className="text-[11px] font-medium uppercase tracking-[0.12em] text-[#64748B] leading-snug">
                        Gross Volume
                      </span>
                      <span className="w-7 h-7 rounded-lg bg-slate-100 text-[#475569] flex items-center justify-center shrink-0">
                        <BarChart3 className="w-3.5 h-3.5" />
                      </span>
                    </div>
                    <div className="mt-3">
                      <div className="text-[20px] font-semibold text-[#0F172A] leading-tight">
                        {formatCurrency(detailData.earnings?.grossVolume || 0, "NGN")}
                      </div>
                      <div className="text-[12px] text-[#94A3B8] mt-1">Before fees</div>
                    </div>
                  </div>

                  <div className="rounded-2xl border border-[#E1EFE5] bg-white p-4 flex flex-col justify-between">
                    <div className="flex items-start justify-between gap-2">
                      <span className="text-[11px] font-medium uppercase tracking-[0.12em] text-[#64748B] leading-snug">
                        Pro Net Earned
                      </span>
                      <span className="w-7 h-7 rounded-lg bg-sky-50 text-sky-600 flex items-center justify-center shrink-0">
                        <Wallet className="w-3.5 h-3.5" />
                      </span>
                    </div>
                    <div className="mt-3">
                      <div className="text-[20px] font-semibold text-[#0F172A] leading-tight">
                        {formatCurrency(detailData.earnings?.netEarned || 0, "NGN")}
                      </div>
                      <div className="text-[12px] text-[#94A3B8] mt-1">After platform share</div>
                    </div>
                  </div>

                  <div className="rounded-2xl border border-[#E1EFE5] bg-white p-4 flex flex-col justify-between">
                    <div className="flex items-start justify-between gap-2">
                      <span className="text-[11px] font-medium uppercase tracking-[0.12em] text-[#64748B] leading-snug">
                        Total Paid Out
                      </span>
                      <span className="w-7 h-7 rounded-lg bg-amber-50 text-amber-600 flex items-center justify-center shrink-0">
                        <Landmark className="w-3.5 h-3.5" />
                      </span>
                    </div>
                    <div className="mt-3">
                      <div className="text-[20px] font-semibold text-[#0F172A] leading-tight">
                        {formatCurrency(detailData.earnings?.totalPaidOut || 0, "NGN")}
                      </div>
                      <div className="text-[12px] text-[#94A3B8] mt-1">Sent to bank</div>
                    </div>
                  </div>

                  <div className="rounded-2xl border border-[#009A60]/45 bg-[#F5FAF6] p-4 flex flex-col justify-between">
                    <div className="flex items-start justify-between gap-2">
                      <span className="text-[11px] font-semibold uppercase tracking-[0.12em] text-[#009A60] leading-snug">
                        Available Balance
                      </span>
                      <span className="w-7 h-7 rounded-lg bg-[#009A60] text-white flex items-center justify-center shrink-0">
                        <CheckCircle2 className="w-3.5 h-3.5" />
                      </span>
                    </div>
                    <div className="mt-3">
                      <div className="text-[20px] font-semibold text-[#009A60] leading-tight">
                        {formatCurrency(detailData.earnings?.availableBalance || 0, "NGN")}
                      </div>
                      <div className="text-[12px] text-[#009A60]/80 mt-1">Ready to withdraw</div>
                    </div>
                  </div>
                </div>

                {/* Inner Tabs + Right Summary Count */}
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="inline-flex items-center bg-[#F4F7F5] border border-[#E1EFE5] p-1 rounded-xl gap-1">
                    {(
                      [
                        { id: "services", label: "Services", count: servicesCount },
                        { id: "bookings", label: "Bookings", count: bookingsCount },
                        { id: "payouts", label: "Payouts", count: payoutsCount },
                      ] as const
                    ).map((t) => {
                      const active = detailTab === t.id;
                      return (
                        <button
                          key={t.id}
                          type="button"
                          onClick={() => setDetailTab(t.id)}
                          className={cn(
                            "px-3.5 py-1.5 rounded-lg text-[13.5px] transition-all cursor-pointer inline-flex items-center gap-2",
                            active
                              ? "bg-white text-[#009A60] font-semibold shadow-xs"
                              : "text-[#475569] font-medium hover:text-[#0F172A]",
                          )}
                        >
                          <span>{t.label}</span>
                          <span
                            className={cn(
                              "px-1.5 py-0.5 rounded-md text-[11px] font-semibold leading-none",
                              active
                                ? "bg-[#E8F5ED] text-[#009A60]"
                                : "bg-slate-200/70 text-[#64748B]",
                            )}
                          >
                            {t.count}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                  <span className="text-[13px] text-[#64748B]">{activeTabSummary}</span>
                </div>

                {detailTab === "services" ? (
                  detailData.services?.length === 0 ? (
                    <div className="rounded-2xl border border-dashed border-[#E1EFE5] p-8 text-center text-[14px] text-[#64748B]">
                      This Pro has not published any coaching services yet.
                    </div>
                  ) : (
                    <div className="space-y-2.5">
                      {detailData.services.map((s: any) => (
                        <div
                          key={s.id}
                          className="rounded-2xl border border-[#E1EFE5] bg-white hover:border-[#009A60]/30 transition-colors p-4 flex items-center justify-between gap-4"
                        >
                          <div className="flex items-center gap-3.5 min-w-0">
                            <div className="w-11 h-11 rounded-xl bg-[#E8F5ED] text-[#009A60] flex items-center justify-center shrink-0">
                              <Flag className="w-5 h-5" />
                            </div>
                            <div className="min-w-0">
                              <div className="flex items-center gap-2 flex-wrap">
                                <span className="text-[15px] font-semibold text-[#0F172A]">
                                  {s.title}
                                </span>
                                <span className="px-2.5 py-0.5 rounded-full bg-[#F4F7F5] border border-[#E1EFE5] text-[#475569] text-[11.5px] font-medium">
                                  {s.category}
                                </span>
                              </div>
                              <p className="text-[13px] text-[#64748B] mt-0.5 line-clamp-2">
                                {s.durationMinutes} min{s.description ? ` · ${s.description}` : ""}
                              </p>
                            </div>
                          </div>
                          <div className="text-right shrink-0">
                            <div className="text-[15px] font-semibold text-[#0F172A]">
                              {formatCurrency(s.price || 0, s.currency || "NGN")}
                            </div>
                            <span
                              className={cn(
                                "inline-block mt-1 px-2.5 py-0.5 rounded-full text-[11px] font-semibold",
                                s.isActive
                                  ? "bg-[#E8F5ED] text-[#009A60]"
                                  : "bg-slate-100 text-[#64748B]",
                              )}
                            >
                              {s.isActive ? "Active" : "Paused"}
                            </span>
                          </div>
                        </div>
                      ))}
                    </div>
                  )
                ) : detailTab === "bookings" ? (
                  detailData.bookings?.length === 0 ? (
                    <div className="rounded-2xl border border-dashed border-[#E1EFE5] p-8 text-center text-[14px] text-[#64748B]">
                      No bookings recorded for this Pro yet.
                    </div>
                  ) : (
                    <div className="space-y-2.5">
                      {detailData.bookings.map((b: any) => {
                        const playerName =
                          `${b.player?.firstName || ""} ${b.player?.lastName || ""}`.trim() ||
                          "Player";
                        return (
                          <div
                            key={b.id}
                            className="rounded-2xl border border-[#E1EFE5] p-4 flex items-center justify-between gap-4"
                          >
                            <div className="min-w-0">
                              <div className="text-[14.5px] font-semibold text-[#0F172A]">
                                {b.service?.title} ·{" "}
                                <span className="font-normal text-[#64748B]">{b.bookingCode}</span>
                              </div>
                              <div className="text-[12.5px] text-[#64748B] mt-0.5">
                                {playerName} ·{" "}
                                {new Date(b.scheduledStart).toLocaleString("en-US", {
                                  month: "short",
                                  day: "numeric",
                                  year: "numeric",
                                  hour: "numeric",
                                  minute: "2-digit",
                                })}
                              </div>
                            </div>
                            <div className="text-right shrink-0">
                              <div className="text-[14.5px] font-semibold text-[#0F172A]">
                                {formatCurrency(b.proNetAmount || 0, b.currency || "NGN")}
                              </div>
                              <span className="inline-block mt-1 px-2 py-0.5 rounded-full bg-[#E8F5ED] text-[#009A60] text-[10px] font-semibold uppercase">
                                {b.status}
                              </span>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )
                ) : detailData.payouts?.length === 0 ? (
                  <div className="rounded-2xl border border-dashed border-[#E1EFE5] p-8 text-center text-[14px] text-[#64748B]">
                    No payout requests submitted by this Pro yet.
                  </div>
                ) : (
                  <div className="space-y-2.5">
                    {detailData.payouts.map((p: any) => (
                      <div
                        key={p.id}
                        className="rounded-2xl border border-[#E1EFE5] p-4 flex items-center justify-between gap-4"
                      >
                        <div>
                          <div className="text-[14.5px] font-semibold text-[#0F172A]">
                            {p.reference} · {p.bankName}
                          </div>
                          <div className="text-[12.5px] text-[#64748B]">
                            {p.accountNumber} ({p.accountName})
                          </div>
                        </div>
                        <div className="text-right">
                          <div className="text-[14.5px] font-semibold text-[#0F172A]">
                            {formatCurrency(p.amount || 0, p.currency || "NGN")}
                          </div>
                          <span className="inline-block mt-1 px-2 py-0.5 rounded-full bg-[#E8F5ED] text-[#009A60] text-[10px] font-semibold uppercase">
                            {p.status}
                          </span>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}
            {/* Footer */}
            <div className="px-6 py-4 border-t border-[#E1EFE5] bg-[#FAFCFB] flex flex-wrap items-center justify-between gap-3">
              <p className="text-[13px] text-[#64748B]">
                Payouts are released after each completed lesson.
              </p>
              <div className="flex items-center gap-2.5">
                <button
                  type="button"
                  onClick={() => setDetailProId(null)}
                  className="h-10 px-4 rounded-xl border border-[#E1EFE5] bg-white hover:bg-[#F4F7F5] text-[#334155] text-[14px] font-medium transition-colors cursor-pointer"
                >
                  Close
                </button>
              </div>
            </div>
          </div>
        </div>
        );
      })()}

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

      {/* Process Pro Payout Confirmation Modal */}
      <ActionModal
        isOpen={Boolean(payoutAction)}
        onClose={() => setPayoutAction(null)}
        title={
          payoutAction?.nextStatus === "PAID"
            ? "Mark Pro Payout as Paid"
            : payoutAction?.nextStatus === "APPROVED"
              ? "Approve Pro Payout"
              : "Reject Pro Payout"
        }
        subtitle={`Pro Payout · ${payoutAction?.payout?.reference || ""}`}
        iconType={payoutAction?.nextStatus === "REJECTED" ? "danger" : "success"}
        heading={
          payoutAction?.nextStatus === "PAID"
            ? `Confirm disbursement of ${formatCurrency(payoutAction?.payout?.amount || 0, "NGN")}?`
            : payoutAction?.nextStatus === "APPROVED"
              ? `Approve payout of ${formatCurrency(payoutAction?.payout?.amount || 0, "NGN")}?`
              : `Reject payout request ${payoutAction?.payout?.reference}?`
        }
        description={
          payoutAction?.nextStatus === "PAID"
            ? `Destination: ${payoutAction?.payout?.bankName} · ${payoutAction?.payout?.accountNumber} (${payoutAction?.payout?.accountName}). The Pro will be notified immediately.`
            : payoutAction?.nextStatus === "APPROVED"
              ? "The request will be marked Approved and ready for bank transfer."
              : "The requested amount will be returned to the Pro's available balance and they will be notified."
        }
        cancelLabel="Cancel"
        actionLabel={
          payoutActionLoading
            ? "Processing..."
            : payoutAction?.nextStatus === "PAID"
              ? "Confirm Paid"
              : payoutAction?.nextStatus === "APPROVED"
                ? "Approve Payout"
                : "Reject Payout"
        }
        onAction={handleProcessPayout}
        isActionLoading={payoutActionLoading}
      />

      {/* Super Admin Pro Pricing & Plans Modal */}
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
                  Pro Pricing &amp; Plans
                </h2>
                <p className="text-[12px] text-[#94A3B8]">
                  0% lesson commission · Pros keep 100% of every lesson
                </p>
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
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
                <div>
                  <label className="block text-[11px] font-medium uppercase tracking-[0.12em] text-[#64748B] mb-1.5">
                    Monthly Plan (₦)
                  </label>
                  <Input
                    type="number"
                    min={0}
                    step="500"
                    value={monthlyPlanPrice}
                    onChange={(e) => setMonthlyPlanPrice(e.target.value)}
                    className="h-11 rounded-xl border-[#E1EFE5]"
                  />
                  <p className="text-[11px] text-[#94A3B8] mt-1">Default ₦10,000 / 30d</p>
                </div>
                <div>
                  <label className="block text-[11px] font-medium uppercase tracking-[0.12em] text-[#64748B] mb-1.5">
                    6-Month Plan (₦)
                  </label>
                  <Input
                    type="number"
                    min={0}
                    step="1000"
                    value={midYearlyPlanPrice}
                    onChange={(e) => setMidYearlyPlanPrice(e.target.value)}
                    className="h-11 rounded-xl border-[#E1EFE5]"
                  />
                  <p className="text-[11px] text-[#94A3B8] mt-1">Default ₦55,000 / 180d</p>
                </div>
                <div>
                  <label className="block text-[11px] font-medium uppercase tracking-[0.12em] text-[#64748B] mb-1.5">
                    Yearly Plan (₦)
                  </label>
                  <Input
                    type="number"
                    min={0}
                    step="1000"
                    value={yearlyPlanPrice}
                    onChange={(e) => setYearlyPlanPrice(e.target.value)}
                    className="h-11 rounded-xl border-[#E1EFE5]"
                  />
                  <p className="text-[11px] text-[#94A3B8] mt-1">Default ₦100,000 / 365d</p>
                </div>
              </div>
              <div>
                <label className="block text-[12px] font-medium uppercase tracking-[0.12em] text-[#64748B] mb-1.5">
                  Optional Flat Player Booking Fee (₦)
                </label>
                <Input
                  type="number"
                  min={0}
                  step="100"
                  value={flatBookingFee}
                  onChange={(e) => setFlatBookingFee(e.target.value)}
                  className="h-11 rounded-xl border-[#E1EFE5]"
                />
                <p className="text-[12px] text-[#94A3B8] mt-1">
                  Set to ₦0 for free player checkout, or a small flat slot-lock fee (e.g. ₦500–₦1,000) for Advance &amp; Onsite bookings.
                </p>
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

      {/* Create Pro Plan Coupon Modal (SuperAdmin Only) */}
      {isSuperAdmin && showCreateCouponModal && (
        <div
          className="fixed inset-0 z-50 bg-[#0F172A]/50 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => !savingCoupon && setShowCreateCouponModal(false)}
        >
          <div
            className="w-full max-w-[460px] rounded-3xl bg-white border border-[#E1EFE5] shadow-2xl overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-6 py-4 border-b border-[#E1EFE5] flex items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-[#E8F5ED] text-[#009A60] flex items-center justify-center shrink-0">
                  <Ticket className="w-5 h-5" />
                </div>
                <div>
                  <h2 className="text-[16px] font-semibold text-[#0F172A]">Create Pro Plan Coupon</h2>
                  <p className="text-[12px] text-[#94A3B8]">
                    Grant free Pro Coaching subscription months to verified pros
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowCreateCouponModal(false)}
                className="w-9 h-9 rounded-xl border border-[#E1EFE5] flex items-center justify-center text-[#64748B] hover:text-[#0F172A] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-6 space-y-4">
              <div>
                <label className="block text-[11px] font-semibold uppercase tracking-[0.14em] text-[#64748B] mb-2">
                  Coupon Code (Optional — leave blank to auto-generate)
                </label>
                <Input
                  value={couponCodeInput}
                  onChange={(e) => setCouponCodeInput(e.target.value.toUpperCase())}
                  placeholder="e.g. PRO3MONTHS"
                  className="h-11 rounded-xl border-[#E1EFE5] font-mono uppercase"
                />
              </div>

              <div>
                <label className="block text-[11px] font-semibold uppercase tracking-[0.14em] text-[#64748B] mb-2">
                  Validity (Months)
                </label>
                <div className="grid grid-cols-4 gap-2 mb-2">
                  {[
                    { label: "1 mo", value: "1" },
                    { label: "3 mos", value: "3" },
                    { label: "6 mos", value: "6" },
                    { label: "12 mos", value: "12" },
                  ].map((opt) => (
                    <button
                      key={opt.value}
                      type="button"
                      onClick={() => setCouponMonthsInput(opt.value)}
                      className={cn(
                        "h-9 rounded-xl border text-[13px] font-semibold cursor-pointer transition-colors",
                        couponMonthsInput === opt.value
                          ? "border-[#009A60] bg-[#E8F5ED] text-[#009A60]"
                          : "border-[#E1EFE5] bg-white text-[#475569] hover:border-[#009A60]/40",
                      )}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
                <Input
                  type="number"
                  min={1}
                  max={36}
                  value={couponMonthsInput}
                  onChange={(e) => setCouponMonthsInput(e.target.value)}
                  className="h-11 rounded-xl border-[#E1EFE5]"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] font-semibold uppercase tracking-[0.14em] text-[#64748B] mb-2">
                    Max Redemptions
                  </label>
                  <Input
                    type="number"
                    min={1}
                    max={10000}
                    value={couponMaxUsesInput}
                    onChange={(e) => setCouponMaxUsesInput(e.target.value)}
                    className="h-11 rounded-xl border-[#E1EFE5]"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold uppercase tracking-[0.14em] text-[#64748B] mb-2">
                    Claim Deadline (Optional)
                  </label>
                  <Input
                    type="date"
                    value={couponExpiresInput}
                    onChange={(e) => setCouponExpiresInput(e.target.value)}
                    className="h-11 rounded-xl border-[#E1EFE5]"
                  />
                </div>
              </div>

              <div>
                <label className="block text-[11px] font-semibold uppercase tracking-[0.14em] text-[#64748B] mb-2">
                  Admin Note (Optional)
                </label>
                <Input
                  value={couponNoteInput}
                  onChange={(e) => setCouponNoteInput(e.target.value)}
                  placeholder="e.g. Launch promo for Lagos club pros"
                  className="h-11 rounded-xl border-[#E1EFE5]"
                />
              </div>
            </div>

            <div className="px-6 py-4 border-t border-[#E1EFE5] bg-[#FAFCFB] grid grid-cols-2 gap-3">
              <Button
                type="button"
                variant="outline"
                onClick={() => setShowCreateCouponModal(false)}
                className="h-11 rounded-xl border-[#E1EFE5]"
              >
                Cancel
              </Button>
              <Button
                type="button"
                disabled={savingCoupon}
                onClick={async () => {
                  const months = Math.round(Number(couponMonthsInput || 0));
                  if (!months || months < 1 || months > 36) {
                    toast.error("Enter validity between 1 and 36 months.");
                    return;
                  }
                  setSavingCoupon(true);
                  try {
                    const created = await coachingApi.createAdminCoupon({
                      code: couponCodeInput.trim() || undefined,
                      validityMonths: months,
                      maxUses: Math.max(1, Math.round(Number(couponMaxUsesInput || 1))),
                      expiresAt: couponExpiresInput || null,
                      note: couponNoteInput.trim() || null,
                    });
                    setCoupons((prev) => [created, ...prev]);
                    setShowCreateCouponModal(false);
                    setCouponCodeInput("");
                    setCouponMonthsInput("1");
                    setCouponMaxUsesInput("1");
                    setCouponExpiresInput("");
                    setCouponNoteInput("");
                    toast.success(`Coupon ${created.code} created (${created.validityMonths} mos)!`);
                  } catch (e: any) {
                    toast.error(e?.message || "Failed to create coupon");
                  } finally {
                    setSavingCoupon(false);
                  }
                }}
                className="h-11 rounded-xl bg-[#009A60] hover:bg-[#008754] text-white"
              >
                {savingCoupon ? "Creating..." : "Create Coupon"}
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
