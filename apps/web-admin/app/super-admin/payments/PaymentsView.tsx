"use client";

import React, { useMemo, useState, useEffect } from "react";
import { useDebounce } from "@/hooks/use-debounce";
import { useRouter } from "next/navigation";
import {
  CreditCard,
  Download,
  Search,
  CheckCircle2,
  Clock,
  Ban,
  FileText,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Filter,
  Check,
  SlidersHorizontal,
  Banknote,
  Landmark,
  Layers,
  ShieldCheck,
  AlertTriangle,
  Send,
  Building2,
  Eye,
  CheckCircle,
  XCircle,
  Wallet,
  FileSpreadsheet,
  Receipt,
  Printer,
  RefreshCw,
  Loader2,
  AlertCircle,
  Copy
} from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input, SearchableSelect } from "@/components/ui/input";
import { cn, formatCurrency, formatNumber, toTitleCase, broadcastAdminEvent, subscribeAdminEvents } from "@/lib/utils";
import { Pagination } from "@/components/ui/pagination";
import { getRegistrations, getRegistrationStats, type RegistrationListItem } from "@/lib/api/registrations";
import {
  getAllWithdrawals,
  getAdminWithdrawalStats,
  getAdminPlatformTransactions,
  approveWithdrawal,
  rejectWithdrawal,
  type WithdrawalRequestItem,
  type AdminWithdrawalStats,
  type WithdrawalStatus,
  type PlatformTransactionItem,
  type PlatformTransactionType,
} from "@/lib/api/withdrawals";
import { coachingApi } from "@/lib/api/coaching";
import { BankLogo } from "@/components/ui/bank-logo";
import { FloatingMenu } from "@/components/ui/floating-menu";
import { useAuth } from "@/lib/auth/AuthContext";
import { toast } from "sonner";
import { Modal } from "@/components/ui/modal";
import { ActionModal } from "@/components/ui/action-modal";
import { Skeleton } from "@/components/ui/skeleton";
import { exportToCsv, exportToPdf } from "@/lib/export";

function TrendBadge({ value = 0 }: { value?: number }) {
  const isPositive = value >= 0;
  return isPositive ? (
    <span className="px-1.5 py-0.5 bg-[#E8F5ED] text-[#009A60] rounded-md text-[11px] font-semibold whitespace-nowrap">
      ▲ {Math.abs(value)}%
    </span>
  ) : (
    <span className="px-1.5 py-0.5 bg-rose-50 text-rose-500 rounded-md text-[11px] font-semibold whitespace-nowrap">
      ▼ {Math.abs(value)}%
    </span>
  );
}

function formatDate(iso: string) {
  const d = new Date(iso);
  return new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric", year: "numeric", hour: "numeric", minute: "2-digit" }).format(d);
}

function formatRequestedDateTime(iso: string) {
  try {
    const d = new Date(iso);
    if (isNaN(d.getTime())) return { dateStr: "—", timeStr: "" };
    const dateStr = new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric", year: "numeric" }).format(d);
    const timeStr = new Intl.DateTimeFormat("en-US", { hour: "numeric", minute: "2-digit", hour12: true }).format(d);
    return { dateStr, timeStr };
  } catch {
    return { dateStr: iso, timeStr: "" };
  }
}

function isWaivedReference(reference?: string | null) {
  return /^(SUPER_ADMIN_)?WAIVED_/i.test(String(reference || "").trim());
}

function formatPaymentMethod(reference?: string | null) {
  if (!reference) return "Credit Card";
  if (isWaivedReference(reference)) return "Waived";
  if (reference.startsWith("CASH")) return "Cash";
  if (reference.startsWith("BANK_TRANSFER") || reference.startsWith("TRANSFER")) return "Bank Transfer";
  return "Credit Card";
}

function StatusPill({ status }: { status: string }) {
  const meta = (() => {
    switch (status) {
      case "WAIVED":
        return { label: "Waived", className: "bg-sky-50 text-sky-700 border-sky-200", icon: CheckCircle2, dot: "bg-sky-500" };
      case "PAID":
      case "COMPLETED":
      case "APPROVED":
        return { label: status === "COMPLETED" ? "Paid Out" : status === "APPROVED" ? "Approved" : "Paid", className: "bg-emerald-50 text-[#15803D] border-[#C6F0DB]", icon: CheckCircle2, dot: "bg-[#15803D]" };
      case "PENDING":
      case "PROCESSING":
      case "UNPAID":
        return { label: status === "PROCESSING" ? "Processing" : "Pending", className: "bg-orange-50 text-orange-700 border-orange-200", icon: Clock, dot: "bg-orange-500" };
      case "FAILED":
      case "REJECTED":
        return { label: status === "REJECTED" ? "Rejected" : "Failed", className: "bg-red-50 text-red-700 border-red-200", icon: Ban, dot: "bg-red-500" };
      case "REFUNDED":
        return { label: "Refunded", className: "bg-gray-100 text-gray-700 border-gray-200", icon: Ban, dot: "bg-gray-400" };
      default:
        return { label: status, className: "bg-gray-100 text-gray-700 border-gray-200", icon: CheckCircle2, dot: "bg-gray-400" };
    }
  })();

  return (
    <span className={cn("inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-medium uppercase whitespace-nowrap", meta.className)}>
      <span className={cn("h-1.5 w-1.5 rounded-full", meta.dot)} />
      {meta.label}
    </span>
  );
}

interface SuperAdminPaymentsViewProps {
  initialTab?: "withdrawals" | "pro-payouts" | "transactions";
}

export function SuperAdminPaymentsView({ initialTab = "withdrawals" }: SuperAdminPaymentsViewProps) {
  const { user } = useAuth();
  const router = useRouter();
  const [activeTab, setActiveTab] = useState<"withdrawals" | "pro-payouts" | "transactions">(initialTab);

  useEffect(() => {
    setActiveTab(initialTab);
  }, [initialTab]);

  // Unified Platform Transactions data
  const [platformTransactions, setPlatformTransactions] = useState<PlatformTransactionItem[]>([]);
  const [transactionTypeFilter, setTransactionTypeFilter] = useState<"ALL" | PlatformTransactionType>("ALL");
  const [isLoading, setIsLoading] = useState(true);
  const [search, setSearch] = useState("");
  const debouncedSearch = useDebounce(search, 300);
  const [statusFilter, setStatusFilter] = useState("All Status");
  const [page, setPage] = useState(1);
  const [selectedTxn, setSelectedTxn] = useState<PlatformTransactionItem | null>(null);
  const [stats, setStats] = useState({ totalTransactions: 0, totalRevenue: 0, pendingAmount: 0, refundsAmount: 0, waivedAmount: 0, waivedCount: 0, transactionsChange: 0, revenueChange: 0 });
  const perPage = 10;

  // Withdrawal Queue Data
  const [withdrawals, setWithdrawals] = useState<WithdrawalRequestItem[]>([]);
  const [withdrawalStats, setWithdrawalStats] = useState<AdminWithdrawalStats | null>(null);
  const [withdrawalPage, setWithdrawalPage] = useState(1);
  const [withdrawalStatusTab, setWithdrawalStatusTab] = useState<"ALL" | "PENDING" | "SUCCESSFUL" | "REJECTED">("ALL");
  const [withdrawalStatusFilter, setWithdrawalStatusFilter] = useState("All Status");
  const [organizerFilter, setOrganizerFilter] = useState("All Organizers");
  const withdrawalPerPage = 10;

  // Export dropdown
  const [exportAnchorEl, setExportAnchorEl] = useState<HTMLElement | null>(null);

  // Pro Coaching Payout Queue Data
  const [proPayouts, setProPayouts] = useState<any[]>([]);
  const [proPayoutStats, setProPayoutStats] = useState<any | null>(null);
  const [proPayoutPage, setProPayoutPage] = useState(1);
  const [proPayoutStatusTab, setProPayoutStatusTab] = useState<"ALL" | "PENDING" | "SUCCESSFUL" | "REJECTED">("ALL");
  const [proClubFilter, setProClubFilter] = useState("All Clubs");
  const [selectedProPayout, setSelectedProPayout] = useState<any | null>(null);
  const [approvingProPayout, setApprovingProPayout] = useState<any | null>(null);
  const [rejectingProPayout, setRejectingProPayout] = useState<any | null>(null);
  const [proPayoutReference, setProPayoutReference] = useState("");
  const [proPayoutNotes, setProPayoutNotes] = useState("");
  const [proRejectionReason, setProRejectionReason] = useState("");
  const [proExportAnchorEl, setProExportAnchorEl] = useState<HTMLElement | null>(null);

  // Action Modals
  const [selectedWithdrawal, setSelectedWithdrawal] = useState<WithdrawalRequestItem | null>(null);
  const [approvingWithdrawal, setApprovingWithdrawal] = useState<WithdrawalRequestItem | null>(null);
  const [rejectingWithdrawal, setRejectingWithdrawal] = useState<WithdrawalRequestItem | null>(null);
  const [payoutReference, setPayoutReference] = useState("");
  const [payoutNotes, setPayoutNotes] = useState("");
  const [rejectionReason, setRejectionReason] = useState("");
  const [isProcessingAction, setIsProcessingAction] = useState(false);

  const uniqueOrganizers = useMemo(() => {
    const clubMap = new Map<string, string>();
    withdrawals.forEach((w) => {
      if (w.club?.name) {
        clubMap.set(w.club.name, w.club.name);
      }
    });
    platformTransactions.forEach((t) => {
      if (t.clubName) {
        clubMap.set(t.clubName, t.clubName);
      }
    });
    const list = Array.from(clubMap.keys()).sort();
    return ["All Organizers", ...list];
  }, [withdrawals, platformTransactions]);

  const uniqueProClubs = useMemo(() => {
    const clubMap = new Map<string, string>();
    proPayouts.forEach((p) => {
      if (p.club?.name) clubMap.set(p.club.name, p.club.name);
    });
    return ["All Clubs", ...Array.from(clubMap.keys()).sort()];
  }, [proPayouts]);

  const loadData = async () => {
    try {
      const [txnData, statsData, allWithdrawalsData, wStats, proPayoutData] = await Promise.all([
        getAdminPlatformTransactions().catch(() => ({ total: 0, stats: { totalTransactions: 0, totalRevenue: 0, pendingAmount: 0, byType: { TOURNAMENT: 0, COACHING_LESSON: 0, PRO_SUBSCRIPTION: 0, CLUB_SUBSCRIPTION: 0 } }, items: [] })),
        getRegistrationStats().catch(() => ({ totalTransactions: 0, totalRevenue: 0, pendingAmount: 0, refundsAmount: 0, waivedAmount: 0, waivedCount: 0, transactionsChange: 0, revenueChange: 0 })),
        getAllWithdrawals().catch(() => ({ total: 0, items: [] })),
        getAdminWithdrawalStats().catch(() => null),
        coachingApi.getAdminPayouts().catch(() => ({ stats: null, payouts: [], transactions: [] })),
      ]);
      const txns = txnData.items || [];
      setPlatformTransactions(txns);
      const waivedTxns = txns.filter((t) => t.waived || t.paymentStatus === "WAIVED");
      setStats({
        ...statsData,
        totalTransactions: txnData.stats?.totalTransactions ?? txns.length,
        totalRevenue: txnData.stats?.totalRevenue ?? statsData.totalRevenue,
        pendingAmount: txnData.stats?.pendingAmount ?? statsData.pendingAmount,
        waivedCount: waivedTxns.length,
        waivedAmount: waivedTxns.reduce((s, t) => s + Number(t.originalAmount || 0), 0),
      });
      setWithdrawals(allWithdrawalsData.items || []);
      if (wStats) setWithdrawalStats(wStats);
      setProPayouts(proPayoutData?.payouts || []);
      if (proPayoutData?.stats) setProPayoutStats(proPayoutData.stats);
    } catch (err: any) {
      toast.error("Failed to load platform financial data");
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  useEffect(() => {
    const unsubscribe = subscribeAdminEvents((event) => {
      if (
        event.type === "payment-received" ||
        event.type === "withdrawal-approved" ||
        event.type === "withdrawal-rejected" ||
        event.type === "withdrawal-updated" ||
        event.type === "withdrawal-requested"
      ) {
        loadData();
      }
    });
    return () => {
      unsubscribe();
    };
  }, []);

  const handleApprove = async () => {
    if (!approvingWithdrawal || isProcessingAction) return;

    // Check organizer admin balance before confirmation
    const lockedFunds = approvingWithdrawal.wallet?.lockedBalance ?? 0;
    if (approvingWithdrawal.wallet && lockedFunds < approvingWithdrawal.amount) {
      toast.error("INSUFFICIENT ORGANIZER BALANCE", {
        description: `The organizer wallet has ${formatCurrency(lockedFunds)} locked in escrow, which is less than the requested payout of ${formatCurrency(approvingWithdrawal.amount)}. Confirmation is blocked.`,
      });
      return;
    }

    setIsProcessingAction(true);
    try {
      await approveWithdrawal(approvingWithdrawal.id, {
        reference: payoutReference.trim() || undefined,
        notes: payoutNotes.trim() || undefined,
      });
      broadcastAdminEvent("withdrawal-approved", { withdrawalId: approvingWithdrawal.id });
      broadcastAdminEvent("withdrawal-updated", { withdrawalId: approvingWithdrawal.id });
      toast.success(`Payout of ${formatCurrency(approvingWithdrawal.amount)} approved and marked as paid!`);
      setApprovingWithdrawal(null);
      setPayoutReference("");
      setPayoutNotes("");
      await loadData();
    } catch (err: any) {
      toast.error(err.message || "Failed to approve payout");
    } finally {
      setIsProcessingAction(false);
    }
  };

  const handleReject = async () => {
    if (!rejectingWithdrawal || isProcessingAction) return;
    if (!rejectionReason.trim()) {
      toast.error("Please provide a rejection reason.");
      return;
    }
    setIsProcessingAction(true);
    try {
      await rejectWithdrawal(rejectingWithdrawal.id, {
        reason: rejectionReason.trim(),
      });
      broadcastAdminEvent("withdrawal-rejected", { withdrawalId: rejectingWithdrawal.id });
      broadcastAdminEvent("withdrawal-updated", { withdrawalId: rejectingWithdrawal.id });
      toast.success("Payout request rejected. Funds have been returned to the organizer wallet.");
      setRejectingWithdrawal(null);
      setRejectionReason("");
      await loadData();
    } catch (err: any) {
      toast.error(err.message || "Failed to reject payout");
    } finally {
      setIsProcessingAction(false);
    }
  };

  const getProPayoutEscrowOk = (payout: any) => {
    if (!payout?.proWallet) return true;
    const completedNet = Number(payout.proWallet.completedNet ?? 0);
    const otherReserved = Math.max(0, Number(payout.proWallet.reservedOrPaid ?? 0) - Number(payout.amount ?? 0));
    return completedNet - otherReserved >= Number(payout.amount ?? 0);
  };

  const handleApproveProPayout = async () => {
    if (!approvingProPayout || isProcessingAction) return;

    if (!getProPayoutEscrowOk(approvingProPayout)) {
      const completedNet = Number(approvingProPayout.proWallet?.completedNet ?? 0);
      toast.error("INSUFFICIENT PRO BALANCE", {
        description: `The pro's verified completed-lesson balance (${formatCurrency(completedNet)}) does not cover this payout of ${formatCurrency(approvingProPayout.amount)}. Confirmation is blocked.`,
      });
      return;
    }

    setIsProcessingAction(true);
    try {
      await coachingApi.processAdminPayout(approvingProPayout.id, {
        status: "PAID",
        reference: proPayoutReference.trim() || undefined,
        adminNotes: proPayoutNotes.trim() || undefined,
      });
      broadcastAdminEvent("withdrawal-approved", { withdrawalId: approvingProPayout.id });
      broadcastAdminEvent("withdrawal-updated", { withdrawalId: approvingProPayout.id });
      toast.success(`Pro payout of ${formatCurrency(approvingProPayout.amount)} approved and marked as paid!`);
      setApprovingProPayout(null);
      setProPayoutReference("");
      setProPayoutNotes("");
      await loadData();
    } catch (err: any) {
      toast.error(err.message || "Failed to approve pro payout");
    } finally {
      setIsProcessingAction(false);
    }
  };

  const handleRejectProPayout = async () => {
    if (!rejectingProPayout || isProcessingAction) return;
    if (!proRejectionReason.trim()) {
      toast.error("Please provide a rejection reason.");
      return;
    }
    setIsProcessingAction(true);
    try {
      await coachingApi.processAdminPayout(rejectingProPayout.id, {
        status: "REJECTED",
        adminNotes: proRejectionReason.trim(),
      });
      broadcastAdminEvent("withdrawal-rejected", { withdrawalId: rejectingProPayout.id });
      broadcastAdminEvent("withdrawal-updated", { withdrawalId: rejectingProPayout.id });
      toast.success("Pro payout request rejected. Funds have been returned to the pro's available balance.");
      setRejectingProPayout(null);
      setProRejectionReason("");
      await loadData();
    } catch (err: any) {
      toast.error(err.message || "Failed to reject pro payout");
    } finally {
      setIsProcessingAction(false);
    }
  };

  const filteredProPayouts = useMemo(() => {
    return proPayouts.filter((req) => {
      if (proClubFilter !== "All Clubs") {
        if (req.club?.name !== proClubFilter) return false;
      }
      const st = String(req.status || "").toUpperCase();
      if (proPayoutStatusTab === "PENDING") {
        if (st !== "PENDING" && st !== "APPROVED" && st !== "PROCESSING") return false;
      } else if (proPayoutStatusTab === "SUCCESSFUL") {
        if (st !== "PAID" && st !== "COMPLETED") return false;
      } else if (proPayoutStatusTab === "REJECTED") {
        if (st !== "REJECTED" && st !== "FAILED") return false;
      }
      if (search) {
        const q = search.toLowerCase();
        const proName = `${req.pro?.firstName || ""} ${req.pro?.lastName || ""}`.toLowerCase();
        const clubName = (req.club?.name || "").toLowerCase();
        const bank = (req.bankName || "").toLowerCase();
        const accName = (req.accountName || "").toLowerCase();
        const accNum = String(req.accountNumber || "");
        const ref = (req.reference || "").toLowerCase();
        if (
          !proName.includes(q) &&
          !clubName.includes(q) &&
          !bank.includes(q) &&
          !accName.includes(q) &&
          !accNum.includes(q) &&
          !ref.includes(q)
        ) {
          return false;
        }
      }
      return true;
    });
  }, [search, proPayoutStatusTab, proClubFilter, proPayouts]);

  const filteredTransactions = useMemo(() => {
    return platformTransactions.filter((txn) => {
      if (transactionTypeFilter !== "ALL" && txn.type !== transactionTypeFilter) {
        return false;
      }
      if (organizerFilter !== "All Organizers") {
        if (txn.clubName !== organizerFilter) return false;
      }
      if (statusFilter !== "All Status") {
        const st = String(txn.paymentStatus || "").toUpperCase();
        if (statusFilter === "Paid" && st !== "PAID") return false;
        if (statusFilter === "Pending" && st !== "UNPAID" && st !== "PENDING") return false;
        if (statusFilter === "Waived" && st !== "WAIVED") return false;
        if (statusFilter === "Refunded" && st !== "REFUNDED") return false;
      }
      if (debouncedSearch) {
        const q = debouncedSearch.toLowerCase();
        const hay = `${txn.payerName} ${txn.payerEmail} ${txn.clubName} ${txn.itemTitle} ${txn.typeLabel} ${txn.reference}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [debouncedSearch, statusFilter, organizerFilter, transactionTypeFilter, platformTransactions]);

  const filteredWithdrawals = useMemo(() => {
    return withdrawals.filter((req) => {
      if (organizerFilter !== "All Organizers") {
        if (req.club?.name !== organizerFilter) return false;
      }
      if (withdrawalStatusTab === "PENDING") {
        if (req.status !== "PENDING" && (req.status as string) !== "PROCESSING") return false;
      } else if (withdrawalStatusTab === "SUCCESSFUL") {
        if (req.status !== "COMPLETED" && req.status !== "APPROVED" && (req.status as string) !== "PAID" && req.status !== "PROCESSED") return false;
      } else if (withdrawalStatusTab === "REJECTED") {
        if (req.status !== "REJECTED" && (req.status as string) !== "FAILED") return false;
      } else if (withdrawalStatusFilter !== "All Status") {
        const mapped =
          withdrawalStatusFilter === "Pending Review"
            ? "PENDING"
            : withdrawalStatusFilter === "Paid Out"
              ? "COMPLETED"
              : withdrawalStatusFilter === "Rejected"
                ? "REJECTED"
                : withdrawalStatusFilter;
        if (req.status !== mapped) return false;
      }
      if (search) {
        const q = search.toLowerCase();
        const matchesClub = req.club?.name?.toLowerCase().includes(q) || false;
        const matchesBank =
          req.bankName.toLowerCase().includes(q) ||
          req.accountName.toLowerCase().includes(q);
        const matchesAcc = req.accountNumber.includes(q);
        const matchesRequester =
          req.requestedBy?.firstName?.toLowerCase().includes(q) ||
          req.requestedBy?.lastName?.toLowerCase().includes(q) ||
          false;
        if (!matchesClub && !matchesBank && !matchesAcc && !matchesRequester) return false;
      }
      return true;
    });
  }, [search, withdrawalStatusTab, withdrawalStatusFilter, organizerFilter, withdrawals]);

  return (
    <div className="space-y-8 w-full max-w-full px-2 pb-10 font-sans">
      {/* 4 Stat Cards Strip */}
      {isLoading ? (
        <div className="w-full bg-white rounded-2xl border border-[#E1EFE5] shadow-xs overflow-x-auto animate-pulse">
          <div className="grid grid-cols-2 xl:grid-cols-4 divide-x divide-[#E1EFE5]/70 min-w-[760px]">
            {[1, 2, 3, 4].map((i) => (
              <div key={i} className="p-5 flex flex-col space-y-3">
                <Skeleton className="h-3.5 w-32 rounded" />
                <Skeleton className="h-8 w-28 rounded" />
                <Skeleton className="h-3 w-24 rounded" />
              </div>
            ))}
          </div>
        </div>
      ) : (
        <div className="w-full bg-white rounded-2xl border border-[#E1EFE5] shadow-xs overflow-x-auto font-sans">
          <div className="grid grid-cols-2 xl:grid-cols-4 divide-x divide-[#E1EFE5]/70 min-w-[760px]">
            {activeTab === "transactions" ? (
              <>
                {/* Card 1: Gross Revenue */}
                <div className="p-5 flex flex-col">
                  <div className="flex items-center gap-2">
                    <span className="text-[13px] font-medium text-[#64748B] whitespace-nowrap">Gross Revenue</span>
                    {stats.revenueChange !== 0 && <TrendBadge value={stats.revenueChange} />}
                  </div>
                  <div className="text-3xl font-semibold mt-3 text-[#009A60]">{formatCurrency(stats.totalRevenue)}</div>
                  <div className="text-[12px] text-[#94A3B8] mt-1 font-normal">Collected (excl. waived)</div>
                </div>

                {/* Card 2: Total Transactions */}
                <div className="p-5 flex flex-col">
                  <div className="flex items-center gap-2">
                    <span className="text-[13px] font-medium text-[#64748B] whitespace-nowrap">Total Transactions</span>
                    {stats.transactionsChange !== 0 && <TrendBadge value={stats.transactionsChange} />}
                  </div>
                  <div className="text-3xl font-semibold mt-3 text-[#009A60]">{formatNumber(stats.totalTransactions)}</div>
                  <div className="text-[12px] text-[#94A3B8] mt-1 font-normal">Confirmed entries</div>
                </div>

                {/* Card 3: Pending Payments */}
                <div className="p-5 flex flex-col">
                  <div className="flex items-center gap-2">
                    <span className="text-[13px] font-medium text-[#64748B] whitespace-nowrap">Pending Payments</span>
                  </div>
                  <div className="text-3xl font-semibold mt-3 text-[#009A60]">{formatCurrency(stats.pendingAmount)}</div>
                  <div className="text-[12px] text-[#94A3B8] mt-1 font-normal">Awaiting confirmation</div>
                </div>

                {/* Card 4: Waived Fees */}
                <div className="p-5 flex flex-col">
                  <div className="flex items-center gap-2">
                    <span className="text-[13px] font-medium text-[#64748B] whitespace-nowrap">Waived Fees</span>
                  </div>
                  <div className="text-3xl font-semibold mt-3 text-[#009A60]">{formatCurrency(stats.waivedAmount || 0)}</div>
                  <div className="text-[12px] text-[#94A3B8] mt-1 font-normal">{stats.waivedCount || 0} waived {stats.waivedCount === 1 ? "entry" : "entries"}</div>
                </div>
              </>
            ) : activeTab === "pro-payouts" ? (
              <>
                {/* Card 1: Pending Pro Payout Requests */}
                <div className="p-5 flex flex-col">
                  <div className="flex items-center gap-2">
                    <span className="text-[13px] font-medium text-[#64748B] whitespace-nowrap">Pending Pro Payouts</span>
                    {proPayoutStats?.pendingPayoutsCount > 0 ? (
                      <span className="px-1.5 py-0.5 bg-[#E8F5ED] text-[#009A60] rounded-md text-[11px] font-semibold flex items-center gap-1 whitespace-nowrap">
                        <Clock className="w-3 h-3 text-[#009A60]" />
                        {proPayoutStats.pendingPayoutsCount} Pending
                      </span>
                    ) : null}
                  </div>
                  <div className="text-3xl font-semibold mt-3 text-[#009A60]">{formatCurrency(proPayoutStats?.pendingPayoutsAmount || 0)}</div>
                  <div className="text-[12px] text-[#94A3B8] mt-1 font-normal">Awaiting disbursement</div>
                </div>

                {/* Card 2: Total Paid Out to Pros */}
                <div className="p-5 flex flex-col">
                  <div className="flex items-center gap-2">
                    <span className="text-[13px] font-medium text-[#64748B] whitespace-nowrap">Total Paid Out to Pros</span>
                  </div>
                  <div className="text-3xl font-semibold mt-3 text-[#009A60]">{formatCurrency(proPayoutStats?.paidOutAmount || 0)}</div>
                  <div className="text-[12px] text-[#94A3B8] mt-1 font-normal">Settled coach transfers</div>
                </div>

                {/* Card 3: Pro Net Lesson Earnings */}
                <div className="p-5 flex flex-col">
                  <div className="flex items-center gap-2">
                    <span className="text-[13px] font-medium text-[#64748B] whitespace-nowrap">Pro Net Earnings</span>
                  </div>
                  <div className="text-3xl font-semibold mt-3 text-[#009A60]">{formatCurrency(proPayoutStats?.totalProNet || 0)}</div>
                  <div className="text-[12px] text-[#94A3B8] mt-1 font-normal">100% coach lesson share</div>
                </div>

                {/* Card 4: Coaching Gross Volume */}
                <div className="p-5 flex flex-col">
                  <div className="flex items-center gap-2">
                    <span className="text-[13px] font-medium text-[#64748B] whitespace-nowrap">Coaching Volume</span>
                  </div>
                  <div className="text-3xl font-semibold mt-3 text-[#009A60]">{formatCurrency(proPayoutStats?.totalGross || 0)}</div>
                  <div className="text-[12px] text-[#94A3B8] mt-1 font-normal">{proPayoutStats?.totalTransactions || 0} paid lessons</div>
                </div>
              </>
            ) : (
              <>
                {/* Card 1: Pending Withdrawal Disbursal */}
                <div className="p-5 flex flex-col">
                  <div className="flex items-center gap-2">
                    <span className="text-[13px] font-medium text-[#64748B] whitespace-nowrap">Pending Payout Requests</span>
                    {withdrawalStats?.pendingCount && withdrawalStats.pendingCount > 0 ? (
                      <span className="px-1.5 py-0.5 bg-[#E8F5ED] text-[#009A60] rounded-md text-[11px] font-semibold flex items-center gap-1 whitespace-nowrap">
                        <Clock className="w-3 h-3 text-[#009A60]" />
                        {withdrawalStats.pendingCount} Pending
                      </span>
                    ) : null}
                  </div>
                  <div className="text-3xl font-semibold mt-3 text-[#009A60]">{formatCurrency(withdrawalStats?.pendingAmount || 0)}</div>
                  <div className="text-[12px] text-[#94A3B8] mt-1 font-normal">Awaiting disbursement</div>
                </div>

                {/* Card 2: Total Disbursed Payouts */}
                <div className="p-5 flex flex-col">
                  <div className="flex items-center gap-2">
                    <span className="text-[13px] font-medium text-[#64748B] whitespace-nowrap">Total Paid Out to Clubs</span>
                  </div>
                  <div className="text-3xl font-semibold mt-3 text-[#009A60]">{formatCurrency(withdrawalStats?.totalDisbursed || 0)}</div>
                  <div className="text-[12px] text-[#94A3B8] mt-1 font-normal">Settled bank wires</div>
                </div>

                {/* Card 3: Active Organizers Holding Funds */}
                <div className="p-5 flex flex-col">
                  <div className="flex items-center gap-2">
                    <span className="text-[13px] font-medium text-[#64748B] whitespace-nowrap">Club Wallet Holdings</span>
                  </div>
                  <div className="text-3xl font-semibold mt-3 text-[#009A60]">{formatCurrency(withdrawalStats?.totalActiveHold || 0)}</div>
                  <div className="text-[12px] text-[#94A3B8] mt-1 font-normal">Combined organizer balances</div>
                </div>

                {/* Card 4: Platform Total Revenue */}
                <div className="p-5 flex flex-col">
                  <div className="flex items-center gap-2">
                    <span className="text-[13px] font-medium text-[#64748B] whitespace-nowrap">Gross Club Revenue</span>
                  </div>
                  <div className="text-3xl font-semibold mt-3 text-[#009A60]">{formatCurrency(stats.totalRevenue)}</div>
                  <div className="text-[12px] text-[#94A3B8] mt-1 font-normal">All Time</div>
                </div>
              </>
            )}
          </div>
        </div>
      )}

      {/* Main Content - Table Area */}
      <div className="w-full space-y-6">
        {activeTab === "withdrawals" ? (
          <div className="bg-white rounded-3xl border border-[#E1EFE5] shadow-xs overflow-hidden font-sans">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-5 sm:p-6 border-b border-[#E1EFE5]">
              {/* Left: Status Filter Pills */}
              <div className="inline-flex items-center bg-[#E8F1EC]/60 border border-[#E1EFE5] p-1 rounded-xl gap-1 overflow-x-auto max-w-full">
                {(
                  [
                    { label: "All Requests", val: "ALL" },
                    { label: "Pending", val: "PENDING" },
                    { label: "Successful", val: "SUCCESSFUL" },
                    { label: "Rejected", val: "REJECTED" },
                  ] as const
                ).map((t) => {
                  const isSelected = withdrawalStatusTab === t.val;
                  return (
                    <button
                      key={t.val}
                      type="button"
                      onClick={() => {
                        setWithdrawalStatusTab(t.val);
                        setWithdrawalPage(1);
                      }}
                      className={cn(
                        "px-3.5 py-2 rounded-lg text-[14px] transition-all cursor-pointer whitespace-nowrap",
                        isSelected
                          ? "bg-white text-[#009A60] font-semibold shadow-xs"
                          : "text-[#475569] hover:text-[#0F172A] font-medium"
                      )}
                    >
                      {t.label}
                    </button>
                  );
                })}
              </div>

              {/* Right: Export Ledger */}
              <div className="flex items-center gap-3 ml-auto">
                <button
                  type="button"
                  onClick={(e) => setExportAnchorEl(e.currentTarget)}
                  className="h-10 px-4 rounded-xl border border-[#E1EFE5] bg-white hover:bg-[#E8F5ED] text-[#334155] hover:text-[#009A60] hover:border-[#009A60] gap-2 text-[14px] font-medium flex items-center shadow-xs transition-colors cursor-pointer"
                >
                  <Download className="w-4 h-4" /> Export Ledger
                </button>
                <FloatingMenu
                  open={exportAnchorEl != null}
                  anchorEl={exportAnchorEl}
                  onClose={() => setExportAnchorEl(null)}
                  placement="bottom-end"
                  className="w-48 bg-white rounded-2xl shadow-xl border border-[#E1EFE5] py-2 z-50"
                >
                  <button
                    onClick={() => {
                      setExportAnchorEl(null);
                      exportToCsv(
                        filteredWithdrawals,
                        [
                          { header: "Club", key: "club.name" },
                          { header: "Amount", key: "amount" },
                          { header: "Bank", key: "bankName" },
                          { header: "Account Number", key: "accountNumber" },
                          { header: "Account Name", key: "accountName" },
                          { header: "Status", key: "status" },
                          { header: "Date", key: "createdAt" },
                        ],
                        "platform-payouts-queue.csv"
                      );
                    }}
                    className="w-full text-left px-4 py-2 text-xs font-semibold text-[#0F172A] hover:bg-[#E8F5ED] hover:text-[#009A60] transition-colors flex items-center gap-3 cursor-pointer"
                  >
                    <FileSpreadsheet className="w-4 h-4 text-[#009A60]" />
                    Export CSV
                  </button>
                  <button
                    onClick={() => {
                      setExportAnchorEl(null);
                      exportToPdf(
                        filteredWithdrawals,
                        [
                          { header: "Club", key: "club.name" },
                          { header: "Amount", key: "amount" },
                          { header: "Bank", key: "bankName" },
                          { header: "Status", key: "status" },
                        ],
                        "platform-payouts.pdf",
                        "Club Payout Queue"
                      );
                    }}
                    className="w-full text-left px-4 py-2 text-xs font-semibold text-[#0F172A] hover:bg-[#E8F5ED] hover:text-[#009A60] transition-colors flex items-center gap-3 cursor-pointer"
                  >
                    <FileText className="w-4 h-4 text-rose-600" />
                    Export PDF
                  </button>
                </FloatingMenu>
              </div>
            </div>

            {/* Search and Filter Bar */}
            <div className="p-4 sm:p-5 border-b border-[#E1EFE5] bg-[#F8FBF9] flex flex-col md:flex-row md:items-center justify-between gap-3">
              <div className="relative flex-1">
                <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-[#94A3B8] stroke-[2.2]" />
                <Input
                  placeholder="Search club name, bank, account number, or requester..."
                  className="pl-10 h-10 rounded-xl text-[15px] font-normal border-[#E1EFE5] bg-white text-[#0F172A] focus:bg-white placeholder:text-[#94A3B8] focus:border-[#009A60] focus:ring-2 focus:ring-[#009A60]/20 transition-all shadow-xs"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                />
              </div>
              <div className="flex flex-wrap items-center gap-3 ml-auto">
                <SearchableSelect
                  value={organizerFilter}
                  onValueChange={(v) => {
                    setOrganizerFilter(v);
                    setWithdrawalPage(1);
                  }}
                  options={uniqueOrganizers.map((v) => ({ value: v, label: v }))}
                  className="min-w-[180px]"
                  triggerClassName="h-10 rounded-xl bg-white border-[#E1EFE5] text-[#475569] font-normal text-[15px] shadow-xs hover:border-[#009A60]"
                  placeholder="All Organizers"
                />
                {(search || organizerFilter !== "All Organizers") && (
                  <button
                    type="button"
                    onClick={() => {
                      setSearch("");
                      setOrganizerFilter("All Organizers");
                    }}
                    className="h-10 px-3 text-xs font-medium text-[#64748B] hover:text-[#0F172A] transition-colors cursor-pointer"
                  >
                    Reset
                  </button>
                )}
              </div>
            </div>

            {/* Table */}
            <div className="w-full overflow-x-auto min-h-[350px]">
              <table className="w-full text-left border-collapse text-sm whitespace-nowrap">
                <thead>
                  <tr className="text-[12px] font-medium text-[#94A3B8] uppercase tracking-[0.14em] bg-[#FAFCFB] border-b border-[#E1EFE5]/70">
                    <th className="pl-6 pr-4 py-4 font-medium">Club / Organizer</th>
                    <th className="px-4 py-4 font-medium">Amount</th>
                    <th className="px-4 py-4 font-medium">Destination Account</th>
                    <th className="px-4 py-4 font-medium">Requested On</th>
                    <th className="px-4 py-4 font-medium">Status</th>
                    <th className="px-4 py-4 text-right pr-6 font-medium">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E1EFE5]/60 bg-white">
                  {isLoading ? (
                    Array.from({ length: 5 }).map((_, i) => (
                      <tr key={i} className="hover:bg-[#F8FBF9] border-b border-[#E1EFE5]/50 transition-colors">
                        <td className="pl-6 pr-4 py-4">
                          <div className="flex items-center gap-3.5">
                            <Skeleton className="w-10 h-10 rounded-full shrink-0" />
                            <div className="flex flex-col gap-1.5">
                              <Skeleton className="h-4 w-32 rounded-md" />
                              <Skeleton className="h-3 w-24 rounded-md" />
                            </div>
                          </div>
                        </td>
                        <td className="px-4 py-4">
                          <Skeleton className="h-4 w-24 rounded-md" />
                        </td>
                        <td className="px-4 py-4">
                          <div className="flex items-center gap-3">
                            <Skeleton className="w-9 h-9 rounded-lg shrink-0" />
                            <div className="flex flex-col gap-1.5">
                              <Skeleton className="h-4 w-28 rounded-md" />
                              <Skeleton className="h-3 w-36 rounded-md" />
                            </div>
                          </div>
                        </td>
                        <td className="px-4 py-4">
                          <div className="flex flex-col gap-1.5">
                            <Skeleton className="h-4 w-24 rounded-md" />
                            <Skeleton className="h-3 w-16 rounded-md" />
                          </div>
                        </td>
                        <td className="px-4 py-4">
                          <Skeleton className="h-6 w-20 rounded-full" />
                        </td>
                        <td className="px-4 py-4 pr-6">
                          <div className="flex items-center justify-end gap-2">
                            <Skeleton className="h-9 w-28 rounded-xl" />
                          </div>
                        </td>
                      </tr>
                    ))
                  ) : filteredWithdrawals.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="px-6 py-16 text-center text-[#94A3B8] font-normal text-[14px]">
                        <Banknote className="w-12 h-12 mx-auto mb-3 opacity-30 text-[#009A60]" />
                        No payout requests found matching your filter criteria
                      </td>
                    </tr>
                  ) : (
                    filteredWithdrawals.slice((withdrawalPage - 1) * withdrawalPerPage, withdrawalPage * withdrawalPerPage).map((req) => (
                      <tr key={req.id} className="hover:bg-[#F8FBF9] border-b border-[#E1EFE5]/50 transition-colors group">
                        {/* 1. CLUB / ORGANIZER */}
                        <td className="pl-6 pr-4 py-4">
                          <div className="flex items-center gap-3.5 min-w-[200px]">
                            {req.club?.logo ? (
                              <img
                                src={req.club.logo}
                                alt={req.club.name}
                                className="w-10 h-10 rounded-full object-cover border border-[#E1EFE5] bg-white shrink-0 shadow-xs"
                              />
                            ) : (
                              <div className="w-10 h-10 rounded-full bg-[#E8F5ED] text-[#009A60] flex items-center justify-center shrink-0 border border-[#E1EFE5] font-semibold text-xs shadow-xs">
                                {req.club?.name?.substring(0, 2).toUpperCase() || "GC"}
                              </div>
                            )}
                            <div className="flex flex-col min-w-0">
                              <span className="text-[16px] font-medium text-[#0F172A] leading-snug truncate">
                                {req.club?.name || "Golf Club"}
                              </span>
                              <span className="text-[12px] text-[#94A3B8] font-normal mt-0.5 truncate">
                                By {req.requestedBy?.firstName ? `${req.requestedBy.firstName} ${req.requestedBy.lastName || ""}`.trim() : (req.club?.name?.includes("Oakwood") ? "Sophia Hernandez" : "James Miller")}
                              </span>
                            </div>
                          </div>
                        </td>

                        {/* 2. AMOUNT */}
                        <td className="px-4 py-4">
                          <span className="text-[#0F172A] text-[15px] font-semibold whitespace-nowrap">
                            {formatCurrency(req.amount)}
                          </span>
                        </td>

                        {/* 3. DESTINATION ACCOUNT */}
                        <td className="px-4 py-4">
                          <div className="flex items-center gap-3 min-w-[200px]">
                            <div className="w-9 h-9 rounded-lg bg-[#F5FAF6] border border-[#E1EFE5] flex items-center justify-center shrink-0 overflow-hidden p-1">
                              <BankLogo bankName={req.bankName} size="xs" className="w-full h-full border-none shadow-none ring-0 p-0" />
                            </div>
                            <div className="flex flex-col min-w-0">
                              <span className="text-[14px] font-medium text-[#0F172A] leading-snug truncate">
                                {req.bankName}
                              </span>
                              <span className="text-[12px] font-normal text-[#94A3B8] leading-tight mt-0.5">
                                {req.accountNumber} • {toTitleCase(req.accountName)}
                              </span>
                            </div>
                          </div>
                        </td>

                        {/* 4. REQUESTED ON */}
                        <td className="px-4 py-4">
                          {(() => {
                            const { dateStr, timeStr } = formatRequestedDateTime(req.createdAt);
                            return (
                              <div className="flex flex-col">
                                <span className="text-[14px] text-[#64748B] font-normal leading-snug">
                                  {dateStr}
                                </span>
                                <span className="text-[12px] text-[#94A3B8] font-normal mt-0.5">
                                  {timeStr}
                                </span>
                              </div>
                            );
                          })()}
                        </td>

                        {/* 5. STATUS */}
                        <td className="px-4 py-4">
                          {req.status === "PENDING" || (req.status as string) === "PROCESSING" ? (
                            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[12px] font-semibold bg-amber-50 text-amber-700 uppercase">
                              <span className="w-1.5 h-1.5 rounded-full bg-amber-500" />
                              PENDING
                            </span>
                          ) : req.status === "COMPLETED" || (req.status as string) === "PAID" || req.status === "APPROVED" ? (
                            <div className="flex flex-col items-start gap-0.5">
                              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[12px] font-semibold bg-[#E8F5ED] text-[#009A60] uppercase">
                                <span className="w-1.5 h-1.5 rounded-full bg-[#009A60]" />
                                PAID OUT
                              </span>
                              {req.reference && (
                                <span className="text-[11px] font-normal text-[#94A3B8]">
                                  Ref: {req.reference}
                                </span>
                              )}
                            </div>
                          ) : (
                            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[12px] font-semibold bg-rose-50 text-rose-600 uppercase">
                              <span className="w-1.5 h-1.5 rounded-full bg-rose-500" />
                              REJECTED
                            </span>
                          )}
                        </td>

                        {/* 6. ACTION */}
                        <td className="px-4 py-4 text-right pr-6">
                          <div className="flex items-center justify-end gap-2">
                            {req.status === "PENDING" || (req.status as string) === "PROCESSING" ? (
                              <>
                                <button
                                  type="button"
                                  onClick={() => {
                                    const d = new Date();
                                    const dateStr = `${d.getFullYear()}${String(d.getMonth() + 1).padStart(2, '0')}${String(d.getDate()).padStart(2, '0')}`;
                                    const randomSuffix = Math.floor(100000 + Math.random() * 900000);
                                    setPayoutReference(`NIP/${dateStr}/TXN-${randomSuffix}`);
                                    setPayoutNotes(`Disbursed via ${req.bankName} Corporate Switch (${req.accountNumber})`);
                                    setApprovingWithdrawal(req);
                                  }}
                                  className="h-9 px-3.5 inline-flex items-center justify-center gap-2 rounded-xl bg-[#009A60] hover:bg-[#008754] text-white text-[14px] font-medium shadow-md shadow-[#009A60]/20 transition-colors cursor-pointer whitespace-nowrap"
                                >
                                  <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                                  <span className="whitespace-nowrap">Approve & Pay</span>
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setRejectingWithdrawal(req)}
                                  className="h-9 px-3.5 inline-flex items-center justify-center rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-600 border border-rose-200/70 text-[14px] font-medium transition-colors cursor-pointer whitespace-nowrap"
                                >
                                  Reject
                                </button>
                              </>
                            ) : (
                              <button
                                type="button"
                                onClick={() => setSelectedWithdrawal(req)}
                                className="h-9 px-3.5 inline-flex items-center justify-center gap-2 rounded-xl border border-[#E1EFE5] bg-white hover:bg-[#E8F5ED] text-[#334155] hover:text-[#009A60] text-[14px] font-medium shadow-xs transition-colors cursor-pointer"
                              >
                                <Eye className="w-3.5 h-3.5" />
                                <span>View Details</span>
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>

            {/* Table Footer with Pagination */}
            <div className="px-6 py-4 border-t border-[#E1EFE5]/50 bg-[#FAFCFB] flex flex-col sm:flex-row items-center justify-between gap-3 font-sans">
              {isLoading ? (
                <Skeleton className="h-3.5 w-36 rounded" />
              ) : (
                <div className="text-[12px] text-[#64748B] font-normal">
                  Showing{" "}
                  <strong className="font-semibold text-[#0F172A]">
                    {filteredWithdrawals.length === 0
                      ? "0"
                      : `${(withdrawalPage - 1) * withdrawalPerPage + 1}–${Math.min(withdrawalPage * withdrawalPerPage, filteredWithdrawals.length)}`}
                  </strong>{" "}
                  of <strong className="font-semibold text-[#0F172A]">{filteredWithdrawals.length}</strong> requests
                </div>
              )}
              {!isLoading && filteredWithdrawals.length > withdrawalPerPage && (
                <Pagination
                  currentPage={withdrawalPage}
                  totalPages={Math.ceil(filteredWithdrawals.length / withdrawalPerPage)}
                  onPageChange={setWithdrawalPage}
                />
              )}
            </div>
          </div>
        ) : activeTab === "pro-payouts" ? (
          <div className="bg-white rounded-3xl border border-[#E1EFE5] shadow-xs overflow-hidden font-sans">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-5 sm:p-6 border-b border-[#E1EFE5]">
              {/* Left: Status Filter Pills */}
              <div className="inline-flex items-center bg-[#E8F1EC]/60 border border-[#E1EFE5] p-1 rounded-xl gap-1 overflow-x-auto max-w-full">
                {(
                  [
                    { label: "All Requests", val: "ALL" },
                    { label: "Pending", val: "PENDING" },
                    { label: "Successful", val: "SUCCESSFUL" },
                    { label: "Rejected", val: "REJECTED" },
                  ] as const
                ).map((t) => {
                  const isSelected = proPayoutStatusTab === t.val;
                  return (
                    <button
                      key={t.val}
                      type="button"
                      onClick={() => {
                        setProPayoutStatusTab(t.val);
                        setProPayoutPage(1);
                      }}
                      className={cn(
                        "px-3.5 py-2 rounded-lg text-[14px] transition-all cursor-pointer whitespace-nowrap",
                        isSelected
                          ? "bg-white text-[#009A60] font-semibold shadow-xs"
                          : "text-[#475569] hover:text-[#0F172A] font-medium"
                      )}
                    >
                      {t.label}
                    </button>
                  );
                })}
              </div>

              {/* Right: Export Ledger */}
              <div className="flex items-center gap-3 ml-auto">
                <button
                  type="button"
                  onClick={(e) => setProExportAnchorEl(e.currentTarget)}
                  className="h-10 px-4 rounded-xl border border-[#E1EFE5] bg-white hover:bg-[#E8F5ED] text-[#334155] hover:text-[#009A60] hover:border-[#009A60] gap-2 text-[14px] font-medium flex items-center shadow-xs transition-colors cursor-pointer"
                >
                  <Download className="w-4 h-4" /> Export Ledger
                </button>
                <FloatingMenu
                  open={proExportAnchorEl != null}
                  anchorEl={proExportAnchorEl}
                  onClose={() => setProExportAnchorEl(null)}
                  placement="bottom-end"
                  className="w-48 bg-white rounded-2xl shadow-xl border border-[#E1EFE5] py-2 z-50"
                >
                  <button
                    onClick={() => {
                      setProExportAnchorEl(null);
                      exportToCsv(
                        filteredProPayouts.map((p) => ({
                          proName: `${p.pro?.firstName || ""} ${p.pro?.lastName || ""}`.trim() || "Club Pro",
                          club: p.club?.name || "—",
                          amount: p.amount,
                          bankName: p.bankName,
                          accountNumber: p.accountNumber,
                          accountName: p.accountName,
                          status: p.status,
                          reference: p.reference || "",
                          createdAt: p.createdAt,
                        })),
                        [
                          { header: "Club Pro", key: "proName" },
                          { header: "Club", key: "club" },
                          { header: "Amount", key: "amount" },
                          { header: "Bank", key: "bankName" },
                          { header: "Account Number", key: "accountNumber" },
                          { header: "Account Name", key: "accountName" },
                          { header: "Status", key: "status" },
                          { header: "Reference", key: "reference" },
                          { header: "Date", key: "createdAt" },
                        ],
                        "pro-payouts-queue.csv"
                      );
                    }}
                    className="w-full text-left px-4 py-2 text-xs font-semibold text-[#0F172A] hover:bg-[#E8F5ED] hover:text-[#009A60] transition-colors flex items-center gap-3 cursor-pointer"
                  >
                    <FileSpreadsheet className="w-4 h-4 text-[#009A60]" />
                    Export CSV
                  </button>
                  <button
                    onClick={() => {
                      setProExportAnchorEl(null);
                      exportToPdf(
                        filteredProPayouts.map((p) => ({
                          proName: `${p.pro?.firstName || ""} ${p.pro?.lastName || ""}`.trim() || "Club Pro",
                          amount: p.amount,
                          bankName: p.bankName,
                          status: p.status,
                        })),
                        [
                          { header: "Club Pro", key: "proName" },
                          { header: "Amount", key: "amount" },
                          { header: "Bank", key: "bankName" },
                          { header: "Status", key: "status" },
                        ],
                        "pro-payouts.pdf",
                        "Pro Payout Queue"
                      );
                    }}
                    className="w-full text-left px-4 py-2 text-xs font-semibold text-[#0F172A] hover:bg-[#E8F5ED] hover:text-[#009A60] transition-colors flex items-center gap-3 cursor-pointer"
                  >
                    <FileText className="w-4 h-4 text-rose-600" />
                    Export PDF
                  </button>
                </FloatingMenu>
              </div>
            </div>

            {/* Search and Filter Bar */}
            <div className="p-4 sm:p-5 border-b border-[#E1EFE5] bg-[#F8FBF9] flex flex-col md:flex-row md:items-center justify-between gap-3">
              <div className="relative flex-1">
                <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-[#94A3B8] stroke-[2.2]" />
                <Input
                  placeholder="Search pro name, club, bank, account number, or reference..."
                  className="pl-10 h-10 rounded-xl text-[15px] font-normal border-[#E1EFE5] bg-white text-[#0F172A] focus:bg-white placeholder:text-[#94A3B8] focus:border-[#009A60] focus:ring-2 focus:ring-[#009A60]/20 transition-all shadow-xs"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                />
              </div>
              <div className="flex flex-wrap items-center gap-3 ml-auto">
                <SearchableSelect
                  value={proClubFilter}
                  onValueChange={(v) => {
                    setProClubFilter(v);
                    setProPayoutPage(1);
                  }}
                  options={uniqueProClubs.map((v) => ({ value: v, label: v }))}
                  className="min-w-[180px]"
                  triggerClassName="h-10 rounded-xl bg-white border-[#E1EFE5] text-[#475569] font-normal text-[15px] shadow-xs hover:border-[#009A60]"
                  placeholder="All Clubs"
                />
                {(search || proClubFilter !== "All Clubs") && (
                  <button
                    type="button"
                    onClick={() => {
                      setSearch("");
                      setProClubFilter("All Clubs");
                    }}
                    className="h-10 px-3 text-xs font-medium text-[#64748B] hover:text-[#0F172A] transition-colors cursor-pointer"
                  >
                    Reset
                  </button>
                )}
              </div>
            </div>

            {/* Table */}
            <div className="w-full overflow-x-auto min-h-[350px]">
              <table className="w-full text-left border-collapse text-sm whitespace-nowrap">
                <thead>
                  <tr className="text-[12px] font-medium text-[#94A3B8] uppercase tracking-[0.14em] bg-[#FAFCFB] border-b border-[#E1EFE5]/70">
                    <th className="pl-6 pr-4 py-4 font-medium">Club Pro</th>
                    <th className="px-4 py-4 font-medium">Amount</th>
                    <th className="px-4 py-4 font-medium">Destination Account</th>
                    <th className="px-4 py-4 font-medium">Requested On</th>
                    <th className="px-4 py-4 font-medium">Status</th>
                    <th className="px-4 py-4 text-right pr-6 font-medium">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E1EFE5]/60 bg-white">
                  {isLoading ? (
                    Array.from({ length: 5 }).map((_, i) => (
                      <tr key={i} className="hover:bg-[#F8FBF9] border-b border-[#E1EFE5]/50 transition-colors">
                        <td className="pl-6 pr-4 py-4">
                          <div className="flex items-center gap-3.5">
                            <Skeleton className="w-10 h-10 rounded-full shrink-0" />
                            <div className="flex flex-col gap-1.5">
                              <Skeleton className="h-4 w-32 rounded-md" />
                              <Skeleton className="h-3 w-24 rounded-md" />
                            </div>
                          </div>
                        </td>
                        <td className="px-4 py-4"><Skeleton className="h-4 w-24 rounded-md" /></td>
                        <td className="px-4 py-4">
                          <div className="flex items-center gap-3">
                            <Skeleton className="w-9 h-9 rounded-lg shrink-0" />
                            <div className="flex flex-col gap-1.5">
                              <Skeleton className="h-4 w-28 rounded-md" />
                              <Skeleton className="h-3 w-36 rounded-md" />
                            </div>
                          </div>
                        </td>
                        <td className="px-4 py-4"><Skeleton className="h-4 w-24 rounded-md" /></td>
                        <td className="px-4 py-4"><Skeleton className="h-6 w-20 rounded-full" /></td>
                        <td className="px-4 py-4 pr-6"><Skeleton className="h-9 w-28 rounded-xl ml-auto" /></td>
                      </tr>
                    ))
                  ) : filteredProPayouts.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="px-6 py-16 text-center text-[#94A3B8] font-normal text-[14px]">
                        <Banknote className="w-12 h-12 mx-auto mb-3 opacity-30 text-[#009A60]" />
                        No pro payout requests found matching your filter criteria
                      </td>
                    </tr>
                  ) : (
                    filteredProPayouts
                      .slice((proPayoutPage - 1) * withdrawalPerPage, proPayoutPage * withdrawalPerPage)
                      .map((req) => {
                        const proName = `${req.pro?.firstName || ""} ${req.pro?.lastName || ""}`.trim() || "Club Pro";
                        const proInitials = proName.substring(0, 2).toUpperCase();
                        const st = String(req.status || "").toUpperCase();
                        const isPending = st === "PENDING" || st === "APPROVED" || st === "PROCESSING";
                        const isPaid = st === "PAID" || st === "COMPLETED";
                        return (
                          <tr key={req.id} className="hover:bg-[#F8FBF9] border-b border-[#E1EFE5]/50 transition-colors group">
                            <td className="pl-6 pr-4 py-4">
                              <div className="flex items-center gap-3.5 min-w-[200px]">
                                {req.pro?.profilePhoto ? (
                                  <img
                                    src={req.pro.profilePhoto}
                                    alt={proName}
                                    className="w-10 h-10 rounded-full object-cover border border-[#E1EFE5] bg-white shrink-0 shadow-xs"
                                  />
                                ) : (
                                  <div className="w-10 h-10 rounded-full bg-[#E8F5ED] text-[#009A60] flex items-center justify-center shrink-0 border border-[#E1EFE5] font-semibold text-xs shadow-xs">
                                    {proInitials}
                                  </div>
                                )}
                                <div className="flex flex-col min-w-0">
                                  <span className="text-[16px] font-medium text-[#0F172A] leading-snug truncate">
                                    {proName}
                                  </span>
                                  <span className="text-[12px] text-[#94A3B8] font-normal mt-0.5 truncate">
                                    {req.club?.name || req.pro?.email || "Verified Club Pro"}
                                  </span>
                                </div>
                              </div>
                            </td>

                            <td className="px-4 py-4">
                              <span className="text-[#0F172A] text-[15px] font-semibold whitespace-nowrap">
                                {formatCurrency(req.amount)}
                              </span>
                            </td>

                            <td className="px-4 py-4">
                              <div className="flex items-center gap-3 min-w-[200px]">
                                <div className="w-9 h-9 rounded-lg bg-[#F5FAF6] border border-[#E1EFE5] flex items-center justify-center shrink-0 overflow-hidden p-1">
                                  <BankLogo bankName={req.bankName} size="xs" className="w-full h-full border-none shadow-none ring-0 p-0" />
                                </div>
                                <div className="flex flex-col min-w-0">
                                  <span className="text-[14px] font-medium text-[#0F172A] leading-snug truncate">
                                    {req.bankName}
                                  </span>
                                  <span className="text-[12px] font-normal text-[#94A3B8] leading-tight mt-0.5">
                                    {req.accountNumber} • {toTitleCase(req.accountName)}
                                  </span>
                                </div>
                              </div>
                            </td>

                            <td className="px-4 py-4">
                              {(() => {
                                const { dateStr, timeStr } = formatRequestedDateTime(req.createdAt);
                                return (
                                  <div className="flex flex-col">
                                    <span className="text-[14px] text-[#64748B] font-normal leading-snug">
                                      {dateStr}
                                    </span>
                                    <span className="text-[12px] text-[#94A3B8] font-normal mt-0.5">
                                      {timeStr}
                                    </span>
                                  </div>
                                );
                              })()}
                            </td>

                            <td className="px-4 py-4">
                              {isPending ? (
                                <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[12px] font-semibold bg-amber-50 text-amber-700 uppercase">
                                  <span className="w-1.5 h-1.5 rounded-full bg-amber-500" />
                                  PENDING
                                </span>
                              ) : isPaid ? (
                                <div className="flex flex-col items-start gap-0.5">
                                  <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[12px] font-semibold bg-[#E8F5ED] text-[#009A60] uppercase">
                                    <span className="w-1.5 h-1.5 rounded-full bg-[#009A60]" />
                                    PAID OUT
                                  </span>
                                  {req.reference && (
                                    <span className="text-[11px] font-normal text-[#94A3B8]">
                                      Ref: {req.reference}
                                    </span>
                                  )}
                                </div>
                              ) : (
                                <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[12px] font-semibold bg-rose-50 text-rose-600 uppercase">
                                  <span className="w-1.5 h-1.5 rounded-full bg-rose-500" />
                                  REJECTED
                                </span>
                              )}
                            </td>

                            <td className="px-4 py-4 text-right pr-6">
                              <div className="flex items-center justify-end gap-2">
                                {isPending ? (
                                  <>
                                    <button
                                      type="button"
                                      onClick={() => {
                                        const d = new Date();
                                        const dateStr = `${d.getFullYear()}${String(d.getMonth() + 1).padStart(2, "0")}${String(d.getDate()).padStart(2, "0")}`;
                                        const randomSuffix = Math.floor(100000 + Math.random() * 900000);
                                        setProPayoutReference(req.reference || `NIP/${dateStr}/PRO-${randomSuffix}`);
                                        setProPayoutNotes(`Disbursed via ${req.bankName} Corporate Switch (${req.accountNumber})`);
                                        setApprovingProPayout(req);
                                      }}
                                      className="h-9 px-3.5 inline-flex items-center justify-center gap-2 rounded-xl bg-[#009A60] hover:bg-[#008754] text-white text-[14px] font-medium shadow-md shadow-[#009A60]/20 transition-colors cursor-pointer whitespace-nowrap"
                                    >
                                      <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                                      <span className="whitespace-nowrap">Approve & Pay</span>
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => {
                                        setProRejectionReason("");
                                        setRejectingProPayout(req);
                                      }}
                                      className="h-9 px-3.5 inline-flex items-center justify-center rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-600 border border-rose-200/70 text-[14px] font-medium transition-colors cursor-pointer whitespace-nowrap"
                                    >
                                      Reject
                                    </button>
                                  </>
                                ) : (
                                  <button
                                    type="button"
                                    onClick={() => setSelectedProPayout(req)}
                                    className="h-9 px-3.5 inline-flex items-center justify-center gap-2 rounded-xl border border-[#E1EFE5] bg-white hover:bg-[#E8F5ED] text-[#334155] hover:text-[#009A60] text-[14px] font-medium shadow-xs transition-colors cursor-pointer"
                                  >
                                    <Eye className="w-3.5 h-3.5" />
                                    <span>View Details</span>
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
            </div>

            {/* Table Footer with Pagination */}
            <div className="px-6 py-4 border-t border-[#E1EFE5]/50 bg-[#FAFCFB] flex flex-col sm:flex-row items-center justify-between gap-3 font-sans">
              {isLoading ? (
                <Skeleton className="h-3.5 w-36 rounded" />
              ) : (
                <div className="text-[12px] text-[#64748B] font-normal">
                  Showing{" "}
                  <strong className="font-semibold text-[#0F172A]">
                    {filteredProPayouts.length === 0
                      ? "0"
                      : `${(proPayoutPage - 1) * withdrawalPerPage + 1}–${Math.min(proPayoutPage * withdrawalPerPage, filteredProPayouts.length)}`}
                  </strong>{" "}
                  of <strong className="font-semibold text-[#0F172A]">{filteredProPayouts.length}</strong> requests
                </div>
              )}
              {!isLoading && filteredProPayouts.length > withdrawalPerPage && (
                <Pagination
                  currentPage={proPayoutPage}
                  totalPages={Math.ceil(filteredProPayouts.length / withdrawalPerPage)}
                  onPageChange={setProPayoutPage}
                />
              )}
            </div>
          </div>
        ) : (
          <div className="bg-white rounded-3xl border border-[#E1EFE5] shadow-xs overflow-hidden font-sans">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-5 sm:p-6 border-b border-[#E1EFE5]">
              <div className="inline-flex items-center bg-[#E8F1EC]/60 border border-[#E1EFE5] p-1 rounded-xl gap-1 overflow-x-auto max-w-full">
                {["All Transactions", "Paid", "Pending"].map((tab) => {
                  const isActive =
                    (tab === "All Transactions" && (statusFilter === "All Status" || statusFilter === "All Transactions")) ||
                    statusFilter === tab;
                  return (
                    <button
                      key={tab}
                      type="button"
                      onClick={() => {
                        setStatusFilter(tab === "All Transactions" ? "All Status" : tab);
                        setPage(1);
                      }}
                      className={cn(
                        "px-3.5 py-2 rounded-lg text-[14px] transition-all cursor-pointer whitespace-nowrap",
                        isActive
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
                  className="h-10 px-4 rounded-xl border border-[#E1EFE5] bg-white hover:bg-[#E8F5ED] text-[#334155] hover:text-[#009A60] hover:border-[#009A60] gap-2 text-[14px] font-medium flex items-center shadow-xs transition-colors cursor-pointer"
                >
                  <Download className="w-4 h-4" /> Export
                </button>
                <FloatingMenu
                  open={exportAnchorEl != null}
                  anchorEl={exportAnchorEl}
                  onClose={() => setExportAnchorEl(null)}
                  placement="bottom-end"
                  className="w-48 bg-white rounded-2xl shadow-xl border border-[#E1EFE5] py-2 z-50"
                >
                  <button
                    onClick={() => {
                      setExportAnchorEl(null);
                      exportToCsv(
                        filteredTransactions,
                        [
                          { header: "Type", key: "typeLabel" },
                          { header: "Payer", key: "payerName" },
                          { header: "Email", key: "payerEmail" },
                          { header: "Club / Organizer", key: "clubName" },
                          { header: "Item", key: "itemTitle" },
                          { header: "Method", key: "paymentMethod" },
                          { header: "Status", key: "paymentStatus" },
                          { header: "Amount", key: "amount" },
                          { header: "Reference", key: "reference" },
                          { header: "Date", key: "date" },
                        ],
                        "platform-transactions.csv"
                      );
                    }}
                    className="w-full text-left px-4 py-2 text-xs font-semibold text-[#0F172A] hover:bg-[#E8F5ED] hover:text-[#009A60] transition-colors flex items-center gap-3 cursor-pointer"
                  >
                    <FileSpreadsheet className="w-4 h-4 text-[#009A60]" />
                    Export CSV
                  </button>
                  <button
                    onClick={() => {
                      setExportAnchorEl(null);
                      exportToPdf(
                        filteredTransactions,
                        [
                          { header: "Type", key: "typeLabel" },
                          { header: "Payer", key: "payerName" },
                          { header: "Club / Organizer", key: "clubName" },
                          { header: "Item", key: "itemTitle" },
                          { header: "Amount", key: "amount" },
                          { header: "Status", key: "paymentStatus" },
                        ],
                        "platform-transactions.pdf",
                        "Platform Transactions"
                      );
                    }}
                    className="w-full text-left px-4 py-2 text-xs font-semibold text-[#0F172A] hover:bg-[#E8F5ED] hover:text-[#009A60] transition-colors flex items-center gap-3 cursor-pointer"
                  >
                    <FileText className="w-4 h-4 text-rose-600" />
                    Export PDF
                  </button>
                </FloatingMenu>
              </div>
            </div>

            {/* Search & Filter Bar */}
            <div className="p-4 sm:p-5 border-b border-[#E1EFE5] bg-[#F8FBF9] flex flex-col md:flex-row md:items-center justify-between gap-3">
              <div className="relative flex-1">
                <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-[#94A3B8] stroke-[2.2]" />
                <Input
                  placeholder="Search payer, club, item, or reference..."
                  className="pl-10 h-10 rounded-xl text-[15px] font-normal border-[#E1EFE5] bg-white text-[#0F172A] focus:bg-white placeholder:text-[#94A3B8] focus:border-[#009A60] focus:ring-2 focus:ring-[#009A60]/20 transition-all shadow-xs"
                  value={search}
                  onChange={(e) => {
                    setSearch(e.target.value);
                    setPage(1);
                  }}
                />
              </div>

              <div className="flex flex-wrap items-center gap-3 ml-auto">
                <SearchableSelect
                  value={transactionTypeFilter}
                  onValueChange={(v) => {
                    setTransactionTypeFilter(v as "ALL" | PlatformTransactionType);
                    setPage(1);
                  }}
                  options={[
                    { value: "ALL", label: "All Transaction Types" },
                    { value: "TOURNAMENT", label: "Tournament Entry" },
                    { value: "COACHING_LESSON", label: "Coaching Lesson" },
                    { value: "PRO_SUBSCRIPTION", label: "Coach Subscription" },
                    { value: "CLUB_SUBSCRIPTION", label: "Club Subscription" },
                  ]}
                  className="min-w-[195px]"
                  triggerClassName="h-10 rounded-xl bg-white border-[#E1EFE5] text-[#475569] font-normal text-[15px] shadow-xs hover:border-[#009A60]"
                  placeholder="All Transaction Types"
                />
                <SearchableSelect
                  value={organizerFilter}
                  onValueChange={(v) => {
                    setOrganizerFilter(v);
                    setPage(1);
                  }}
                  options={uniqueOrganizers.map((v) => ({ value: v, label: v }))}
                  className="min-w-[180px] sm:min-w-[200px]"
                  triggerClassName="h-10 rounded-xl bg-white border-[#E1EFE5] text-[#475569] font-normal text-[15px] shadow-xs hover:border-[#009A60]"
                  placeholder="All Organizers"
                />
                {(search || organizerFilter !== "All Organizers" || transactionTypeFilter !== "ALL") && (
                  <button
                    type="button"
                    onClick={() => {
                      setSearch("");
                      setOrganizerFilter("All Organizers");
                      setTransactionTypeFilter("ALL");
                      setPage(1);
                    }}
                    className="h-10 px-3 text-xs font-medium text-[#64748B] hover:text-[#0F172A] transition-colors cursor-pointer"
                  >
                    Reset
                  </button>
                )}
              </div>
            </div>

            {/* Table View */}
            <div className="w-full overflow-x-auto min-h-[400px]">
              <table className="w-full text-left border-collapse text-sm whitespace-nowrap">
                <thead>
                  <tr className="text-[12px] font-medium text-[#94A3B8] uppercase tracking-[0.14em] bg-[#FAFCFB] border-b border-[#E1EFE5]/70">
                    <th className="pl-6 pr-4 py-4 font-medium">Payer</th>
                    <th className="px-4 py-4 font-medium">Type</th>
                    <th className="px-4 py-4 font-medium">Club / Item</th>
                    <th className="px-4 py-4 font-medium">Date & Time</th>
                    <th className="px-4 py-4 font-medium">Method</th>
                    <th className="px-4 py-4 font-medium">Status</th>
                    <th className="px-4 py-4 text-right font-medium">Amount</th>
                    <th className="px-4 py-4 text-right pr-6 font-medium">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E1EFE5]/60 bg-white">
                  {isLoading ? (
                    Array.from({ length: 5 }).map((_, i) => (
                      <tr key={i} className="hover:bg-[#F8FBF9] border-b border-[#E1EFE5]/50 transition-colors">
                        <td className="pl-6 pr-4 py-4">
                          <div className="flex items-center gap-3">
                            <Skeleton className="w-10 h-10 rounded-full shrink-0" />
                            <div className="flex flex-col gap-1.5">
                              <Skeleton className="h-4 w-28 rounded-md" />
                              <Skeleton className="h-3 w-36 rounded-md" />
                            </div>
                          </div>
                        </td>
                        <td className="px-4 py-4"><Skeleton className="h-6 w-24 rounded-full" /></td>
                        <td className="px-4 py-4">
                          <div className="flex flex-col gap-1.5">
                            <Skeleton className="h-4 w-32 rounded-md" />
                            <Skeleton className="h-3 w-24 rounded-md" />
                          </div>
                        </td>
                        <td className="px-4 py-4"><Skeleton className="h-4 w-28 rounded-md" /></td>
                        <td className="px-4 py-4"><Skeleton className="h-4 w-20 rounded-md" /></td>
                        <td className="px-4 py-4"><Skeleton className="h-6 w-20 rounded-full" /></td>
                        <td className="px-4 py-4"><Skeleton className="h-4 w-20 rounded-md ml-auto" /></td>
                        <td className="px-4 py-4 pr-6"><Skeleton className="h-9 w-28 rounded-xl ml-auto" /></td>
                      </tr>
                    ))
                  ) : filteredTransactions.length === 0 ? (
                    <tr>
                      <td colSpan={8} className="px-6 py-16 text-center text-[#94A3B8] font-normal text-[14px]">
                        <CreditCard className="w-12 h-12 mx-auto mb-3 opacity-30 text-[#009A60]" />
                        No transactions found matching your filter criteria
                      </td>
                    </tr>
                  ) : (
                    filteredTransactions.slice((page - 1) * perPage, page * perPage).map((txn) => {
                      const initials = txn.payerName
                        .split(/\s+/)
                        .filter(Boolean)
                        .slice(0, 2)
                        .map((w) => w[0])
                        .join("")
                        .toUpperCase() || "OC";
                      const typeBadgeStyle =
                        txn.type === "TOURNAMENT"
                          ? "bg-[#E8F5ED] text-[#009A60] border-[#C6F0DB]"
                          : txn.type === "COACHING_LESSON"
                            ? "bg-sky-50 text-sky-700 border-sky-200"
                            : txn.type === "PRO_SUBSCRIPTION"
                              ? "bg-purple-50 text-purple-700 border-purple-200"
                              : "bg-amber-50 text-amber-700 border-amber-200";
                      return (
                        <tr key={txn.id} className="hover:bg-[#F8FBF9] border-b border-[#E1EFE5]/50 transition-colors group">
                          <td className="pl-6 pr-4 py-4">
                            <div className="flex items-center gap-3.5 min-w-[210px]">
                              {txn.payerPhoto ? (
                                <img src={txn.payerPhoto} alt={txn.payerName} className="w-10 h-10 rounded-full object-cover flex-shrink-0 group-hover:scale-105 transition-transform border border-[#E1EFE5] shadow-xs" />
                              ) : (
                                <div className="w-10 h-10 rounded-full bg-[#E8F5ED] text-[#009A60] flex items-center justify-center flex-shrink-0 group-hover:scale-105 transition-transform border border-[#E1EFE5] font-semibold text-xs shadow-xs">
                                  {initials}
                                </div>
                              )}
                              <div className="flex flex-col min-w-0">
                                <span className="text-[#0F172A] text-[16px] font-medium truncate leading-snug">{txn.payerName}</span>
                                <span className="text-[#94A3B8] text-[12px] font-normal truncate mt-0.5">{txn.payerEmail}</span>
                              </div>
                            </div>
                          </td>
                          <td className="px-4 py-4">
                            <span className={cn("inline-flex items-center px-2.5 py-0.5 rounded-full border text-[11px] font-semibold whitespace-nowrap", typeBadgeStyle)}>
                              {txn.typeLabel}
                            </span>
                          </td>
                          <td className="px-4 py-4">
                            <div className="flex flex-col min-w-0 max-w-[240px]">
                              <span className="text-[14px] text-[#0F172A] font-medium truncate leading-snug">{txn.clubName}</span>
                              <span className="text-[12px] text-[#94A3B8] font-normal truncate mt-0.5">{txn.itemTitle}</span>
                            </div>
                          </td>
                          <td className="px-4 py-4">
                            <span className="text-[14px] text-[#64748B] font-normal">{formatDate(txn.date)}</span>
                          </td>
                          <td className="px-4 py-4">
                            <div className="inline-flex items-center gap-1.5 text-[14px] text-[#475569] font-normal">
                              <CreditCard className="w-3.5 h-3.5 text-[#94A3B8]" />
                              {txn.paymentMethod}
                            </div>
                          </td>
                          <td className="px-4 py-4">
                            <StatusPill status={txn.waived ? "WAIVED" : txn.paymentStatus} />
                          </td>
                          <td className="px-4 py-4 text-right">
                            {txn.waived ? (
                              <div className="flex flex-col items-end">
                                <span className="text-[#0F172A] text-[15px] font-semibold whitespace-nowrap">
                                  {formatCurrency(0, txn.currency)}
                                </span>
                                <span className="text-[11px] text-[#94A3B8] line-through whitespace-nowrap">
                                  {formatCurrency(txn.originalAmount || 0, txn.currency)}
                                </span>
                              </div>
                            ) : (
                              <span className="text-[#0F172A] text-[15px] font-semibold whitespace-nowrap">
                                {formatCurrency(txn.amount, txn.currency)}
                              </span>
                            )}
                          </td>
                          <td className="px-4 py-4 text-right pr-6">
                            <button
                              onClick={() => setSelectedTxn(txn)}
                              className="h-9 px-3.5 inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#009A60] hover:bg-[#008754] text-white text-[14px] font-medium shadow-md shadow-[#009A60]/20 transition-colors cursor-pointer"
                              title="View Receipt"
                            >
                              <Receipt className="w-3.5 h-3.5" />
                              <span className="whitespace-nowrap">View Receipt</span>
                            </button>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>

            {/* Table Footer with Pagination */}
            <div className="px-6 py-4 border-t border-[#E1EFE5]/50 bg-[#FAFCFB] flex flex-col sm:flex-row items-center justify-between gap-3 font-sans">
              {isLoading ? (
                <Skeleton className="h-3.5 w-40 rounded" />
              ) : (
                <div className="text-[12px] text-[#64748B] font-normal">
                  Showing{" "}
                  <strong className="font-semibold text-[#0F172A]">
                    {filteredTransactions.length === 0
                      ? "0"
                      : `${(page - 1) * perPage + 1}–${Math.min(page * perPage, filteredTransactions.length)}`}
                  </strong>{" "}
                  of <strong className="font-semibold text-[#0F172A]">{filteredTransactions.length}</strong> transactions
                </div>
              )}
              {!isLoading && filteredTransactions.length > perPage && (
                <Pagination
                  currentPage={page}
                  totalPages={Math.ceil(filteredTransactions.length / perPage)}
                  onPageChange={setPage}
                />
              )}
            </div>
          </div>
        )}
      </div>

      {/* DETAIL MODAL: VIEW RECEIPT */}
      <Modal
        isOpen={selectedTxn !== null}
        onClose={() => setSelectedTxn(null)}
        title={
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-[#EAF7EE] border border-[#C6F0DB] flex items-center justify-center text-[#009A60] shrink-0 shadow-2xs">
              <Receipt className="w-4 h-4 text-[#009A60]" />
            </div>
            <span className="text-lg font-bold text-gray-900 tracking-tight">Payment Receipt</span>
          </div>
        }
        className="max-w-md rounded-[28px]"
      >
        {selectedTxn && (
          <div className="space-y-4 text-left font-sans">
            {/* Status Row */}
            <div className="flex items-center justify-between pt-1">
              <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400">PAYMENT STATUS</span>
              <StatusPill status={selectedTxn.waived ? "WAIVED" : selectedTxn.paymentStatus} />
            </div>

            {/* Audit Details Card */}
            <div className="bg-white rounded-2xl border border-[#e1efe5] p-5 space-y-3.5">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400">TYPE</span>
                <span className="text-[13px] font-bold text-[#009A60]">{selectedTxn.typeLabel}</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400">PAYER</span>
                <span className="text-[13px] font-bold text-gray-900">{selectedTxn.payerName}</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400">EMAIL</span>
                <span className="text-[13px] font-medium text-gray-700">{selectedTxn.payerEmail || "—"}</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400">AMOUNT PAID</span>
                <span className="text-2xl font-bold text-[#009A60] tracking-tight">
                  {formatCurrency(selectedTxn.amount || 0, selectedTxn.currency).replace(/\.00$/, "")}
                </span>
              </div>
              <div className="flex items-center justify-between pt-1">
                <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400">CLUB / ORGANIZER</span>
                <span className="text-[13px] font-bold text-gray-900">{selectedTxn.clubName}</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400">ITEM</span>
                <span className="text-[13px] font-bold text-gray-900 truncate max-w-[240px] text-right">
                  {selectedTxn.itemTitle}
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400">PAYMENT METHOD</span>
                <span className="text-[13px] font-bold text-gray-900 capitalize">
                  {selectedTxn.paymentMethod}
                </span>
              </div>

              <div className="border-t border-dashed border-gray-200 my-2" />

              <div className="flex items-center justify-between">
                <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400">PAYMENT DATE</span>
                <span className="text-[12px] font-medium text-gray-700">{formatDate(selectedTxn.date)}</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400">TRANSACTION REF</span>
                <span className="text-[12px] font-bold text-[#009A60] font-mono tracking-wide">
                  {selectedTxn.reference}
                </span>
              </div>
            </div>

            {/* Audit Status Banner */}
            <div className="flex items-center gap-3 pt-1 px-1">
              <div className="w-7 h-7 rounded-full bg-[#EAF7EE] border border-[#C6F0DB] flex items-center justify-center text-[#009A60] shrink-0">
                <Check className="w-3.5 h-3.5 text-[#009A60] stroke-[2.5]" />
              </div>
              <div>
                <h5 className="text-[12px] font-bold text-gray-800 leading-tight">Payment Verified</h5>
                <p className="text-[11px] text-gray-400 font-normal mt-0.5">Verified via Paystack gateway settlement records</p>
              </div>
            </div>

            {/* Footer Actions */}
            <div className="flex items-center justify-between gap-3 pt-2">
              <button
                type="button"
                onClick={() => setSelectedTxn(null)}
                className="h-10 px-6 rounded-xl bg-white border border-gray-200 hover:bg-gray-50 text-gray-700 text-xs font-semibold shadow-2xs transition-colors cursor-pointer"
              >
                Close
              </button>
              <button
                type="button"
                onClick={() => window.print()}
                className="h-10 px-5 rounded-xl bg-[#009A60] hover:bg-[#008753] text-white text-xs font-bold flex items-center gap-2 shadow-xs transition-colors cursor-pointer"
              >
                <Printer className="w-3.5 h-3.5 text-white" />
                <span>Print Receipt</span>
              </button>
            </div>
          </div>
        )}
      </Modal>

      {/* MODAL: APPROVE & MARK PAID */}
      <Modal
        isOpen={approvingWithdrawal !== null}
        onClose={() => !isProcessingAction && setApprovingWithdrawal(null)}
        title={
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-[#EAF7EE] border border-[#C6F0DB] flex items-center justify-center text-[#009A60] shrink-0 shadow-2xs">
              <CheckCircle2 className="w-4 h-4 text-[#009A60] stroke-[2.2]" />
            </div>
            <div>
              <span className="text-base font-bold text-gray-900 tracking-tight block leading-tight">
                Approve & Mark Payout as Disbursed
              </span>
              <p className="text-[11px] text-gray-400 font-normal mt-0.5">
                Verify organizer bank credentials & execute ledger settlement
              </p>
            </div>
          </div>
        }
        className="max-w-md rounded-[28px]"
      >
        {approvingWithdrawal && (
          <div className="space-y-3.5 font-sans text-left">
            {/* Bank Summary Card */}
            <div className="bg-[#f5faf6] border border-[#e1efe5] rounded-2xl p-4 space-y-2.5">
              <div className="flex items-center justify-between">
                <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">CLUB / ORGANIZER</span>
                <span className="text-[13px] font-bold text-gray-900 truncate max-w-[240px] text-right">{approvingWithdrawal.club?.name}</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">AMOUNT TO TRANSFER</span>
                <span className="text-2xl font-bold text-[#009A60] tracking-tight">{formatCurrency(approvingWithdrawal.amount)}</span>
              </div>
              <div className="flex items-center justify-between pt-0.5">
                <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">BANK</span>
                <div className="flex items-center gap-2">
                  <div className="w-6 h-6 rounded-md border border-gray-200 bg-white flex items-center justify-center p-0.5 overflow-hidden shrink-0">
                    <BankLogo bankName={approvingWithdrawal.bankName} size="xs" className="w-full h-full border-none shadow-none ring-0 p-0" />
                  </div>
                  <span className="text-[13px] font-bold text-gray-900 capitalize">{approvingWithdrawal.bankName}</span>
                </div>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">ACCOUNT NUMBER</span>
                <div className="flex items-center gap-1.5">
                  <span className="text-[13px] font-bold text-gray-900 tracking-wider font-mono">{approvingWithdrawal.accountNumber}</span>
                  <button
                    type="button"
                    onClick={() => {
                      if (typeof navigator !== "undefined" && navigator.clipboard) {
                        navigator.clipboard.writeText(approvingWithdrawal.accountNumber);
                        toast.success("Account number copied!");
                      }
                    }}
                    className="p-1 hover:bg-black/5 rounded text-slate-400 hover:text-slate-700 transition-colors cursor-pointer"
                    title="Copy account number"
                  >
                    <Copy className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">ACCOUNT NAME</span>
                <span className="text-[13px] font-bold text-gray-900 truncate max-w-[240px] text-right">{toTitleCase(approvingWithdrawal.accountName)}</span>
              </div>
            </div>

            {/* Organizer Wallet & Escrow Audit */}
            {approvingWithdrawal.wallet && (
              <div
                className={cn(
                  "rounded-2xl p-3.5 border transition-all",
                  (approvingWithdrawal.wallet.lockedBalance ?? 0) >= approvingWithdrawal.amount
                    ? "bg-[#f5faf6] border-[#e1efe5]"
                    : "bg-red-50/70 border-red-200"
                )}
              >
                <div className="flex items-center justify-between pb-2 border-b border-black/[0.06]">
                  <div className="flex items-center gap-2">
                    <Wallet
                      className={cn(
                        "w-4 h-4",
                        (approvingWithdrawal.wallet.lockedBalance ?? 0) >= approvingWithdrawal.amount
                          ? "text-[#009A60]"
                          : "text-red-600"
                      )}
                    />
                    <span className="text-[10.5px] font-bold uppercase tracking-wider text-slate-700">
                      ORGANIZER WALLET AUDIT
                    </span>
                  </div>
                  <span
                    className={cn(
                      "text-[10px] font-bold px-2.5 py-0.5 rounded-full uppercase tracking-wider inline-flex items-center gap-1 shadow-2xs",
                      (approvingWithdrawal.wallet.lockedBalance ?? 0) >= approvingWithdrawal.amount
                        ? "bg-[#009A60] text-white"
                        : "bg-red-600 text-white"
                    )}
                  >
                    {(approvingWithdrawal.wallet.lockedBalance ?? 0) >= approvingWithdrawal.amount ? (
                      <>
                        <Check className="w-2.5 h-2.5 stroke-[3]" />
                        <span>ESCROW VERIFIED</span>
                      </>
                    ) : (
                      <>
                        <AlertCircle className="w-2.5 h-2.5" />
                        <span>INSUFFICIENT ESCROW</span>
                      </>
                    )}
                  </span>
                </div>
                <div className="grid grid-cols-2 gap-3 pt-2">
                  <div>
                    <span className="block text-[10px] font-bold uppercase tracking-wider text-slate-400">Available Balance</span>
                    <span className="text-sm font-bold text-slate-900">
                      {formatCurrency(approvingWithdrawal.wallet.balance ?? 0)}
                    </span>
                  </div>
                  <div>
                    <span className="block text-[10px] font-bold uppercase tracking-wider text-slate-400">Locked for Payout</span>
                    <span
                      className={cn(
                        "text-sm font-bold",
                        (approvingWithdrawal.wallet.lockedBalance ?? 0) >= approvingWithdrawal.amount
                          ? "text-[#009A60]"
                          : "text-red-700"
                      )}
                    >
                      {formatCurrency(approvingWithdrawal.wallet.lockedBalance ?? 0)}
                    </span>
                  </div>
                </div>
                {(approvingWithdrawal.wallet.lockedBalance ?? 0) < approvingWithdrawal.amount && (
                  <div className="mt-2.5 pt-2 border-t border-red-200/60 flex items-start gap-2 text-xs text-red-700">
                    <AlertCircle className="w-3.5 h-3.5 text-red-600 shrink-0 mt-0.5" />
                    <span>
                      Confirmation blocked: The organizer has insufficient escrow balance for this payout.
                    </span>
                  </div>
                )}
              </div>
            )}

            {/* Disbursement Settlement Details Header */}
            <div className="flex items-center gap-2.5 pt-0.5">
              <div className="w-8 h-8 rounded-xl bg-[#EAF7EE] border border-[#C6F0DB] flex items-center justify-center text-[#009A60] shrink-0">
                <Receipt className="w-4 h-4 text-[#009A60]" />
              </div>
              <div>
                <h4 className="text-[13px] font-bold text-gray-900 leading-tight">Disbursement Settlement Details</h4>
                <p className="text-[11px] text-gray-400 font-normal mt-0.5">Auto-generated audit reference and confirmation notes</p>
              </div>
            </div>

            {/* Form Fields */}
            <div className="space-y-3">
              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <label className="block text-[10px] font-bold uppercase tracking-wider text-gray-700">
                    TRANSACTION REFERENCE / RECEIPT
                  </label>
                  <span className="text-[9px] font-bold text-[#009A60] bg-[#eaf7ee] px-1.5 py-0.5 rounded">
                    SYSTEM GENERATED
                  </span>
                </div>
                <div className="h-11 w-full rounded-xl border border-[#e1efe5] bg-[#f5faf6] px-3.5 flex items-center gap-2 focus-within:border-[#009A60] focus-within:ring-2 focus-within:ring-[#009A60]/20 transition-all">
                  <span className="text-slate-400 font-bold text-sm select-none">#</span>
                  <input
                    type="text"
                    value={payoutReference}
                    onChange={(e) => setPayoutReference(e.target.value)}
                    className="bg-transparent border-none outline-hidden text-[13px] font-mono font-bold text-[#0F172A] w-full p-0 focus:outline-hidden"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      if (payoutReference && typeof navigator !== "undefined" && navigator.clipboard) {
                        navigator.clipboard.writeText(payoutReference);
                        toast.success("Transaction reference copied!");
                      }
                    }}
                    className="p-1 hover:bg-black/5 rounded text-slate-400 hover:text-slate-700 transition-colors cursor-pointer"
                    title="Copy reference"
                  >
                    <Copy className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>

              <div className="space-y-1.5">
                <label className="block text-[10px] font-bold uppercase tracking-wider text-gray-700">
                  DISBURSEMENT NOTES
                </label>
                <div className="h-11 w-full rounded-xl border border-[#e1efe5] bg-[#f5faf6] px-3.5 flex items-center focus-within:border-[#009A60] focus-within:ring-2 focus-within:ring-[#009A60]/20 transition-all">
                  <input
                    type="text"
                    value={payoutNotes}
                    onChange={(e) => setPayoutNotes(e.target.value)}
                    placeholder="e.g. Disbursed via Bank Corporate Switch"
                    className="bg-transparent border-none outline-hidden text-[13px] font-medium text-[#0F172A] w-full p-0 placeholder:text-[#8CA0BA] focus:outline-hidden"
                  />
                </div>
              </div>
            </div>

            {/* Real-time Settlement Notice Banner */}
            <div className="bg-[#f5faf6] border border-[#c6f0db] rounded-xl px-3.5 py-2.5 flex items-center gap-2.5">
              <div className="w-5 h-5 rounded-full bg-[#009A60] flex items-center justify-center text-white shrink-0 shadow-2xs">
                <RefreshCw className="w-3 h-3 text-white" />
              </div>
              <p className="text-[11px] text-[#009A60] font-medium leading-snug">
                Confirming settles locked funds in the club ledger & marks the transaction as paid in real-time.
              </p>
            </div>

            {/* Footer Buttons */}
            <div className="flex items-center justify-end gap-3 pt-2">
              <button
                type="button"
                disabled={isProcessingAction}
                onClick={() => setApprovingWithdrawal(null)}
                className="h-10 px-5 text-xs font-bold text-slate-500 hover:text-slate-800 transition-colors bg-transparent border-none cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleApprove}
                disabled={
                  isProcessingAction ||
                  (Boolean(approvingWithdrawal.wallet) &&
                    (approvingWithdrawal.wallet?.lockedBalance ?? 0) < approvingWithdrawal.amount)
                }
                className="h-10 px-6 rounded-xl bg-[#009A60] hover:bg-[#008753] active:scale-[0.99] text-white text-xs font-bold flex items-center gap-2 shadow-xs transition-all cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {isProcessingAction ? (
                  <>
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    <span>Processing...</span>
                  </>
                ) : (
                  <>
                    <span>Confirm & Mark Paid</span>
                    <Check className="w-4 h-4 text-white stroke-[2.5]" />
                  </>
                )}
              </button>
            </div>
          </div>
        )}
      </Modal>

      {/* MODAL: REJECT WITHDRAWAL */}
      <ActionModal
        isOpen={rejectingWithdrawal !== null}
        onClose={() => !isProcessingAction && setRejectingWithdrawal(null)}
        title="Reject Payout Request"
        subtitle="Payments · Payout Requests"
        iconType="danger"
        heading="Reject this payout request?"
        description={
          rejectingWithdrawal ? (
            <>
              Rejecting this request will immediately unlock and return{" "}
              <strong className="font-semibold text-[#0F172A]">{formatCurrency(rejectingWithdrawal.amount)}</strong>{" "}
              back to the organizer&apos;s available balance.
            </>
          ) : null
        }
        actionLabel={isProcessingAction ? "Rejecting..." : "Reject Payout"}
        actionVariant="destructive"
        actionDisabled={isProcessingAction || !rejectionReason.trim()}
        isActionLoading={isProcessingAction}
        onAction={handleReject}
      >
        <div className="space-y-1.5 text-left">
          <label className="block text-[11px] font-medium uppercase tracking-[0.14em] text-[#64748B]">
            Reason for Rejection <span className="text-rose-500">*</span>
          </label>
          <textarea
            placeholder="e.g. Account number does not match account holder name. Please re-enter correct details."
            value={rejectionReason}
            onChange={(e) => setRejectionReason(e.target.value)}
            rows={3}
            className="w-full rounded-xl border border-[#E8ECEA] bg-[#F5F7F6] p-3 text-[13px] font-normal text-[#0F172A] placeholder:text-[#94A3B8] focus:outline-none focus:ring-[3px] focus:ring-rose-500/20 resize-none transition-all"
            required
          />
        </div>
      </ActionModal>

      {/* DETAIL MODAL: VIEW WITHDRAWAL */}
      <Modal
        isOpen={selectedWithdrawal !== null}
        onClose={() => setSelectedWithdrawal(null)}
        title={
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-[#EAF7EE] border border-[#C6F0DB] flex items-center justify-center text-[#009A60] shrink-0 shadow-2xs">
              <Receipt className="w-4 h-4 text-[#009A60]" />
            </div>
            <span className="text-lg font-bold text-gray-900 tracking-tight">Payout Request Audit</span>
          </div>
        }
        className="max-w-md rounded-[28px]"
      >
        {selectedWithdrawal && (
          <div className="space-y-4 text-left font-sans">
            {/* Status Row */}
            <div className="flex items-center justify-between pt-0.5">
              <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400">REQUEST STATUS</span>
              <span
                className={cn(
                  "inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold tracking-wide",
                  selectedWithdrawal.status === "COMPLETED" || selectedWithdrawal.status === "APPROVED" || (selectedWithdrawal.status as string) === "PAID"
                    ? "bg-[#EAF7EE] text-[#009A60] border border-[#C6F0DB]"
                    : selectedWithdrawal.status === "PENDING"
                      ? "bg-amber-50 text-amber-700 border border-amber-200"
                      : "bg-red-50/80 text-red-600 border border-red-200"
                )}
              >
                <span
                  className={cn(
                    "w-1.5 h-1.5 rounded-full",
                    selectedWithdrawal.status === "COMPLETED" || selectedWithdrawal.status === "APPROVED" || (selectedWithdrawal.status as string) === "PAID"
                      ? "bg-[#009A60]"
                      : selectedWithdrawal.status === "PENDING"
                        ? "bg-amber-500"
                        : "bg-red-600"
                  )}
                />
                {selectedWithdrawal.status === "COMPLETED" || selectedWithdrawal.status === "APPROVED" ? "PAID OUT" : selectedWithdrawal.status}
              </span>
            </div>

            {/* Audit Details Card */}
            <div className="bg-white rounded-2xl border border-[#e1efe5] p-5 space-y-3.5 shadow-2xs">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400">ORGANIZER</span>
                <span className="text-[13px] font-bold text-gray-900">{selectedWithdrawal.club?.name || "Oakwood Country Club"}</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400">AMOUNT</span>
                <span className="text-2xl font-bold text-[#009A60] tracking-tight">{formatCurrency(selectedWithdrawal.amount).replace(/\.00$/, "")}</span>
              </div>
              <div className="flex items-center justify-between pt-0.5">
                <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400">BANK</span>
                <div className="flex items-center gap-2">
                  <div className="w-7 h-7 rounded-lg border border-gray-200 bg-white flex items-center justify-center p-0.5 overflow-hidden shrink-0">
                    <BankLogo bankName={selectedWithdrawal.bankName} size="xs" className="w-full h-full border-none shadow-none ring-0 p-0" />
                  </div>
                  <span className="text-[13px] font-bold text-gray-900 capitalize">{selectedWithdrawal.bankName}</span>
                </div>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400">ACCOUNT NUMBER</span>
                <div className="flex items-center gap-1.5">
                  <span className="text-[13px] font-bold text-gray-900 font-mono tracking-wider">{selectedWithdrawal.accountNumber}</span>
                  <button
                    type="button"
                    onClick={() => {
                      if (typeof navigator !== "undefined" && navigator.clipboard) {
                        navigator.clipboard.writeText(selectedWithdrawal.accountNumber);
                        toast.success("Account number copied!");
                      }
                    }}
                    className="p-1 hover:bg-slate-100 rounded text-slate-400 hover:text-slate-700 transition-colors cursor-pointer"
                    title="Copy account number"
                  >
                    <Copy className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400">ACCOUNT NAME</span>
                <span className="text-[13px] font-bold text-gray-900">{toTitleCase(selectedWithdrawal.accountName)}</span>
              </div>

              <div className="border-t border-dashed border-gray-200 my-1" />

              <div className="flex items-center justify-between">
                <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400">REQUESTED ON</span>
                <span className="text-[12px] font-medium text-gray-700">{formatDate(selectedWithdrawal.createdAt)}</span>
              </div>
              {selectedWithdrawal.reference && (
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400">PAYOUT REFERENCE</span>
                  <span className="text-[12px] font-bold text-[#009A60] font-mono tracking-wide">{selectedWithdrawal.reference}</span>
                </div>
              )}
              {selectedWithdrawal.rejectionReason && (
                <div className="bg-[#FFF5F5] rounded-xl border border-red-200/80 p-3.5 mt-2 space-y-1">
                  <div className="flex items-center gap-1.5 text-red-600">
                    <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                    <span className="text-[12px] font-bold">Rejection Reason:</span>
                  </div>
                  <p className="text-[12px] text-red-600 font-normal leading-relaxed pl-5">
                    {selectedWithdrawal.rejectionReason}
                  </p>
                </div>
              )}
            </div>

            {/* Dynamic Status Banner */}
            {selectedWithdrawal.status === "REJECTED" ? (
              <div className="flex items-center gap-3 pt-1 px-1">
                <div className="w-8 h-8 rounded-full bg-red-50 border border-red-200 flex items-center justify-center text-red-600 shrink-0">
                  <XCircle className="w-4 h-4 text-red-600" />
                </div>
                <div>
                  <h5 className="text-[13px] font-bold text-gray-900 leading-tight">Request Rejected</h5>
                  <p className="text-[11px] text-gray-400 font-normal mt-0.5">Funds were unlocked & returned to organizer balance</p>
                </div>
              </div>
            ) : selectedWithdrawal.status === "PENDING" ? (
              <div className="flex items-center gap-3 pt-1 px-1">
                <div className="w-8 h-8 rounded-full bg-amber-50 border border-amber-200 flex items-center justify-center text-amber-600 shrink-0">
                  <Clock className="w-4 h-4 text-amber-600" />
                </div>
                <div>
                  <h5 className="text-[13px] font-bold text-gray-900 leading-tight">Pending Super Admin Review</h5>
                  <p className="text-[11px] text-gray-400 font-normal mt-0.5">Awaiting payout approval and settlement</p>
                </div>
              </div>
            ) : (
              <div className="flex items-center gap-3 pt-1 px-1">
                <div className="w-8 h-8 rounded-full bg-[#EAF7EE] border border-[#C6F0DB] flex items-center justify-center text-[#009A60] shrink-0">
                  <Check className="w-4 h-4 text-[#009A60] stroke-[2.5]" />
                </div>
                <div>
                  <h5 className="text-[13px] font-bold text-gray-900 leading-tight">Audit Completed</h5>
                  <p className="text-[11px] text-gray-400 font-normal mt-0.5">Verified against bank settlement logs</p>
                </div>
              </div>
            )}

            {/* Footer Action Buttons */}
            <div className="flex items-center justify-between gap-3 pt-2">
              <button
                type="button"
                onClick={() => window.print()}
                className="h-10 px-4 rounded-xl bg-white border border-gray-200 hover:bg-gray-50 text-gray-700 text-xs font-semibold flex items-center gap-1.5 shadow-2xs transition-colors cursor-pointer"
              >
                <Printer className="w-3.5 h-3.5 text-gray-500" />
                <span>Print Audit</span>
              </button>
              <div className="flex items-center gap-2">
                {selectedWithdrawal.status === "PENDING" && (
                  <>
                    <button
                      type="button"
                      onClick={() => {
                        const target = selectedWithdrawal;
                        setSelectedWithdrawal(null);
                        setRejectingWithdrawal(target);
                      }}
                      className="h-10 px-4 rounded-xl border border-red-200 bg-red-50/60 hover:bg-red-100 text-red-600 text-xs font-bold transition-colors cursor-pointer"
                    >
                      Reject
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        const target = selectedWithdrawal;
                        setSelectedWithdrawal(null);
                        setApprovingWithdrawal(target);
                      }}
                      className="h-10 px-5 rounded-xl bg-[#009A60] hover:bg-[#008753] text-white text-xs font-bold flex items-center gap-1.5 shadow-xs transition-colors cursor-pointer"
                    >
                      <span>Approve & Pay</span>
                      <Check className="w-3.5 h-3.5 stroke-[2.5]" />
                    </button>
                  </>
                )}
                <button
                  type="button"
                  onClick={() => setSelectedWithdrawal(null)}
                  className="h-10 px-6 rounded-xl bg-white border border-gray-200 hover:bg-gray-50 text-gray-800 text-xs font-semibold shadow-2xs transition-colors cursor-pointer"
                >
                  Close
                </button>
              </div>
            </div>
          </div>
        )}
      </Modal>

      {/* PRO PAYOUT MODAL: APPROVE & MARK PAID (EXACT SAME VERIFICATION STEPS AS ORGANIZER PAYOUTS) */}
      <Modal
        isOpen={approvingProPayout !== null}
        onClose={() => !isProcessingAction && setApprovingProPayout(null)}
        title={
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-[#EAF7EE] border border-[#C6F0DB] flex items-center justify-center text-[#009A60] shrink-0 shadow-2xs">
              <CheckCircle2 className="w-4 h-4 text-[#009A60] stroke-[2.2]" />
            </div>
            <div>
              <span className="text-base font-bold text-gray-900 tracking-tight block leading-tight">
                Approve & Mark Pro Payout as Disbursed
              </span>
              <p className="text-[11px] text-gray-400 font-normal mt-0.5">
                Verify club pro bank credentials & execute ledger settlement
              </p>
            </div>
          </div>
        }
        className="max-w-md rounded-[28px]"
      >
        {approvingProPayout && (
          <div className="space-y-3.5 font-sans text-left">
            <div className="bg-[#f5faf6] border border-[#e1efe5] rounded-2xl p-4 space-y-2.5">
              <div className="flex items-center justify-between">
                <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">CLUB PRO</span>
                <span className="text-[13px] font-bold text-gray-900 truncate max-w-[240px] text-right">
                  {`${approvingProPayout.pro?.firstName || ""} ${approvingProPayout.pro?.lastName || ""}`.trim() || "Club Pro"}
                </span>
              </div>
              {approvingProPayout.club?.name && (
                <div className="flex items-center justify-between">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">AFFILIATED CLUB</span>
                  <span className="text-[13px] font-medium text-gray-700 truncate max-w-[240px] text-right">
                    {approvingProPayout.club.name}
                  </span>
                </div>
              )}
              <div className="flex items-center justify-between">
                <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">AMOUNT TO TRANSFER</span>
                <span className="text-2xl font-bold text-[#009A60] tracking-tight">{formatCurrency(approvingProPayout.amount)}</span>
              </div>
              <div className="flex items-center justify-between pt-0.5">
                <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">BANK</span>
                <div className="flex items-center gap-2">
                  <div className="w-6 h-6 rounded-md border border-gray-200 bg-white flex items-center justify-center p-0.5 overflow-hidden shrink-0">
                    <BankLogo bankName={approvingProPayout.bankName} size="xs" className="w-full h-full border-none shadow-none ring-0 p-0" />
                  </div>
                  <span className="text-[13px] font-bold text-gray-900 capitalize">{approvingProPayout.bankName}</span>
                </div>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">ACCOUNT NUMBER</span>
                <div className="flex items-center gap-1.5">
                  <span className="text-[13px] font-bold text-gray-900 tracking-wider font-mono">{approvingProPayout.accountNumber}</span>
                  <button
                    type="button"
                    onClick={() => {
                      if (typeof navigator !== "undefined" && navigator.clipboard) {
                        navigator.clipboard.writeText(approvingProPayout.accountNumber);
                        toast.success("Account number copied!");
                      }
                    }}
                    className="p-1 hover:bg-black/5 rounded text-slate-400 hover:text-slate-700 transition-colors cursor-pointer"
                    title="Copy account number"
                  >
                    <Copy className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">ACCOUNT NAME</span>
                <span className="text-[13px] font-bold text-gray-900 truncate max-w-[240px] text-right">{toTitleCase(approvingProPayout.accountName)}</span>
              </div>
            </div>

            {/* Pro Wallet & Completed-Lesson Escrow Audit */}
            {approvingProPayout.proWallet && (
              <div
                className={cn(
                  "rounded-2xl p-3.5 border transition-all",
                  getProPayoutEscrowOk(approvingProPayout)
                    ? "bg-[#f5faf6] border-[#e1efe5]"
                    : "bg-red-50/70 border-red-200"
                )}
              >
                <div className="flex items-center justify-between pb-2 border-b border-black/[0.06]">
                  <div className="flex items-center gap-2">
                    <Wallet
                      className={cn(
                        "w-4 h-4",
                        getProPayoutEscrowOk(approvingProPayout) ? "text-[#009A60]" : "text-red-600"
                      )}
                    />
                    <span className="text-[10.5px] font-bold uppercase tracking-wider text-slate-700">
                      PRO WALLET AUDIT
                    </span>
                  </div>
                  <span
                    className={cn(
                      "text-[10px] font-bold px-2.5 py-0.5 rounded-full uppercase tracking-wider inline-flex items-center gap-1 shadow-2xs",
                      getProPayoutEscrowOk(approvingProPayout)
                        ? "bg-[#009A60] text-white"
                        : "bg-red-600 text-white"
                    )}
                  >
                    {getProPayoutEscrowOk(approvingProPayout) ? (
                      <>
                        <Check className="w-2.5 h-2.5 stroke-[3]" />
                        <span>ESCROW VERIFIED</span>
                      </>
                    ) : (
                      <>
                        <AlertCircle className="w-2.5 h-2.5" />
                        <span>INSUFFICIENT ESCROW</span>
                      </>
                    )}
                  </span>
                </div>
                <div className="grid grid-cols-2 gap-3 pt-2">
                  <div>
                    <span className="block text-[10px] font-bold uppercase tracking-wider text-slate-400">Available Balance</span>
                    <span className="text-sm font-bold text-slate-900">
                      {formatCurrency(approvingProPayout.proWallet.availableBalance ?? 0)}
                    </span>
                  </div>
                  <div>
                    <span className="block text-[10px] font-bold uppercase tracking-wider text-slate-400">Locked for Payout</span>
                    <span
                      className={cn(
                        "text-sm font-bold",
                        getProPayoutEscrowOk(approvingProPayout) ? "text-[#009A60]" : "text-red-700"
                      )}
                    >
                      {formatCurrency(approvingProPayout.proWallet.lockedBalance ?? 0)}
                    </span>
                  </div>
                </div>
                {!getProPayoutEscrowOk(approvingProPayout) && (
                  <div className="mt-2.5 pt-2 border-t border-red-200/60 flex items-start gap-2 text-xs text-red-700">
                    <AlertCircle className="w-3.5 h-3.5 text-red-600 shrink-0 mt-0.5" />
                    <span>
                      Confirmation blocked: The pro has insufficient verified completed-lesson balance for this payout.
                    </span>
                  </div>
                )}
              </div>
            )}

            {/* Disbursement Settlement Details */}
            <div className="flex items-center gap-2.5 pt-0.5">
              <div className="w-8 h-8 rounded-xl bg-[#EAF7EE] border border-[#C6F0DB] flex items-center justify-center text-[#009A60] shrink-0">
                <Receipt className="w-4 h-4 text-[#009A60]" />
              </div>
              <div>
                <h4 className="text-[13px] font-bold text-gray-900 leading-tight">Disbursement Settlement Details</h4>
                <p className="text-[11px] text-gray-400 font-normal mt-0.5">Auto-generated audit reference and confirmation notes</p>
              </div>
            </div>

            <div className="space-y-3">
              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <label className="block text-[10px] font-bold uppercase tracking-wider text-gray-700">
                    TRANSACTION REFERENCE / RECEIPT
                  </label>
                  <span className="text-[9px] font-bold text-[#009A60] bg-[#eaf7ee] px-1.5 py-0.5 rounded">
                    SYSTEM GENERATED
                  </span>
                </div>
                <div className="h-11 w-full rounded-xl border border-[#e1efe5] bg-[#f5faf6] px-3.5 flex items-center gap-2 focus-within:border-[#009A60] focus-within:ring-2 focus-within:ring-[#009A60]/20 transition-all">
                  <span className="text-slate-400 font-bold text-sm select-none">#</span>
                  <input
                    type="text"
                    value={proPayoutReference}
                    onChange={(e) => setProPayoutReference(e.target.value)}
                    className="bg-transparent border-none outline-hidden text-[13px] font-mono font-bold text-[#0F172A] w-full p-0 focus:outline-hidden"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      if (proPayoutReference && typeof navigator !== "undefined" && navigator.clipboard) {
                        navigator.clipboard.writeText(proPayoutReference);
                        toast.success("Transaction reference copied!");
                      }
                    }}
                    className="p-1 hover:bg-black/5 rounded text-slate-400 hover:text-slate-700 transition-colors cursor-pointer"
                    title="Copy reference"
                  >
                    <Copy className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>

              <div className="space-y-1.5">
                <label className="block text-[10px] font-bold uppercase tracking-wider text-gray-700">
                  DISBURSEMENT NOTES
                </label>
                <div className="h-11 w-full rounded-xl border border-[#e1efe5] bg-[#f5faf6] px-3.5 flex items-center focus-within:border-[#009A60] focus-within:ring-2 focus-within:ring-[#009A60]/20 transition-all">
                  <input
                    type="text"
                    value={proPayoutNotes}
                    onChange={(e) => setProPayoutNotes(e.target.value)}
                    placeholder="e.g. Disbursed via Bank Corporate Switch"
                    className="bg-transparent border-none outline-hidden text-[13px] font-medium text-[#0F172A] w-full p-0 placeholder:text-[#8CA0BA] focus:outline-hidden"
                  />
                </div>
              </div>
            </div>

            <div className="bg-[#f5faf6] border border-[#c6f0db] rounded-xl px-3.5 py-2.5 flex items-center gap-2.5">
              <div className="w-5 h-5 rounded-full bg-[#009A60] flex items-center justify-center text-white shrink-0 shadow-2xs">
                <RefreshCw className="w-3 h-3 text-white" />
              </div>
              <p className="text-[11px] text-[#009A60] font-medium leading-snug">
                Confirming settles locked coaching earnings & notifies the Club Pro in real-time.
              </p>
            </div>

            <div className="flex items-center justify-end gap-3 pt-2">
              <button
                type="button"
                disabled={isProcessingAction}
                onClick={() => setApprovingProPayout(null)}
                className="h-10 px-5 text-xs font-bold text-slate-500 hover:text-slate-800 transition-colors bg-transparent border-none cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleApproveProPayout}
                disabled={isProcessingAction || !getProPayoutEscrowOk(approvingProPayout)}
                className="h-10 px-6 rounded-xl bg-[#009A60] hover:bg-[#008753] active:scale-[0.99] text-white text-xs font-bold flex items-center gap-2 shadow-xs transition-all cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {isProcessingAction ? (
                  <>
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    <span>Processing...</span>
                  </>
                ) : (
                  <>
                    <span>Confirm & Mark Paid</span>
                    <Check className="w-4 h-4 text-white stroke-[2.5]" />
                  </>
                )}
              </button>
            </div>
          </div>
        )}
      </Modal>

      {/* PRO PAYOUT MODAL: REJECT */}
      <ActionModal
        isOpen={rejectingProPayout !== null}
        onClose={() => !isProcessingAction && setRejectingProPayout(null)}
        title="Reject Pro Payout Request"
        subtitle="Payments · Pro Payouts"
        iconType="danger"
        heading="Reject this pro payout request?"
        description={
          rejectingProPayout ? (
            <>
              Rejecting this request will immediately unlock and return{" "}
              <strong className="font-semibold text-[#0F172A]">{formatCurrency(rejectingProPayout.amount)}</strong>{" "}
              back to the pro&apos;s available balance.
            </>
          ) : null
        }
        actionLabel={isProcessingAction ? "Rejecting..." : "Reject Payout"}
        actionVariant="destructive"
        actionDisabled={isProcessingAction || !proRejectionReason.trim()}
        isActionLoading={isProcessingAction}
        onAction={handleRejectProPayout}
      >
        <div className="space-y-1.5 text-left">
          <label className="block text-[11px] font-medium uppercase tracking-[0.14em] text-[#64748B]">
            Reason for Rejection <span className="text-rose-500">*</span>
          </label>
          <textarea
            placeholder="e.g. Account number does not match account holder name. Please re-enter correct details."
            value={proRejectionReason}
            onChange={(e) => setProRejectionReason(e.target.value)}
            rows={3}
            className="w-full rounded-xl border border-[#E8ECEA] bg-[#F5F7F6] p-3 text-[13px] font-normal text-[#0F172A] placeholder:text-[#94A3B8] focus:outline-none focus:ring-[3px] focus:ring-rose-500/20 resize-none transition-all"
            required
          />
        </div>
      </ActionModal>

      {/* PRO PAYOUT DETAIL MODAL: AUDIT */}
      <Modal
        isOpen={selectedProPayout !== null}
        onClose={() => setSelectedProPayout(null)}
        title={
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-[#EAF7EE] border border-[#C6F0DB] flex items-center justify-center text-[#009A60] shrink-0 shadow-2xs">
              <Receipt className="w-4 h-4 text-[#009A60]" />
            </div>
            <span className="text-lg font-bold text-gray-900 tracking-tight">Pro Payout Audit</span>
          </div>
        }
        className="max-w-md rounded-[28px]"
      >
        {selectedProPayout && (
          <div className="space-y-4 text-left font-sans">
            <div className="flex items-center justify-between pt-0.5">
              <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400">REQUEST STATUS</span>
              <span
                className={cn(
                  "inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold tracking-wide",
                  selectedProPayout.status === "PAID" || selectedProPayout.status === "COMPLETED"
                    ? "bg-[#EAF7EE] text-[#009A60] border border-[#C6F0DB]"
                    : selectedProPayout.status === "PENDING" || selectedProPayout.status === "APPROVED"
                      ? "bg-amber-50 text-amber-700 border border-amber-200"
                      : "bg-red-50/80 text-red-600 border border-red-200"
                )}
              >
                <span
                  className={cn(
                    "w-1.5 h-1.5 rounded-full",
                    selectedProPayout.status === "PAID" || selectedProPayout.status === "COMPLETED"
                      ? "bg-[#009A60]"
                      : selectedProPayout.status === "PENDING" || selectedProPayout.status === "APPROVED"
                        ? "bg-amber-500"
                        : "bg-red-600"
                  )}
                />
                {selectedProPayout.status === "PAID" || selectedProPayout.status === "COMPLETED" ? "PAID OUT" : selectedProPayout.status}
              </span>
            </div>

            <div className="bg-white rounded-2xl border border-[#e1efe5] p-5 space-y-3.5 shadow-2xs">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400">CLUB PRO</span>
                <span className="text-[13px] font-bold text-gray-900">
                  {`${selectedProPayout.pro?.firstName || ""} ${selectedProPayout.pro?.lastName || ""}`.trim() || "Club Pro"}
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400">AMOUNT</span>
                <span className="text-2xl font-bold text-[#009A60] tracking-tight">
                  {formatCurrency(selectedProPayout.amount).replace(/\.00$/, "")}
                </span>
              </div>
              <div className="flex items-center justify-between pt-0.5">
                <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400">BANK</span>
                <div className="flex items-center gap-2">
                  <div className="w-7 h-7 rounded-lg border border-gray-200 bg-white flex items-center justify-center p-0.5 overflow-hidden shrink-0">
                    <BankLogo bankName={selectedProPayout.bankName} size="xs" className="w-full h-full border-none shadow-none ring-0 p-0" />
                  </div>
                  <span className="text-[13px] font-bold text-gray-900 capitalize">{selectedProPayout.bankName}</span>
                </div>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400">ACCOUNT NUMBER</span>
                <div className="flex items-center gap-1.5">
                  <span className="text-[13px] font-bold text-gray-900 font-mono tracking-wider">{selectedProPayout.accountNumber}</span>
                  <button
                    type="button"
                    onClick={() => {
                      if (typeof navigator !== "undefined" && navigator.clipboard) {
                        navigator.clipboard.writeText(selectedProPayout.accountNumber);
                        toast.success("Account number copied!");
                      }
                    }}
                    className="p-1 hover:bg-slate-100 rounded text-slate-400 hover:text-slate-700 transition-colors cursor-pointer"
                    title="Copy account number"
                  >
                    <Copy className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400">ACCOUNT NAME</span>
                <span className="text-[13px] font-bold text-gray-900">{toTitleCase(selectedProPayout.accountName)}</span>
              </div>

              <div className="border-t border-dashed border-gray-200 my-1" />

              <div className="flex items-center justify-between">
                <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400">REQUESTED ON</span>
                <span className="text-[12px] font-medium text-gray-700">{formatDate(selectedProPayout.createdAt)}</span>
              </div>
              {selectedProPayout.reference && (
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400">PAYOUT REFERENCE</span>
                  <span className="text-[12px] font-bold text-[#009A60] font-mono tracking-wide">{selectedProPayout.reference}</span>
                </div>
              )}
              {selectedProPayout.status === "REJECTED" && selectedProPayout.adminNotes && (
                <div className="bg-[#FFF5F5] rounded-xl border border-red-200/80 p-3.5 mt-2 space-y-1">
                  <div className="flex items-center gap-1.5 text-red-600">
                    <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                    <span className="text-[12px] font-bold">Rejection Reason:</span>
                  </div>
                  <p className="text-[12px] text-red-600 font-normal leading-relaxed pl-5">
                    {selectedProPayout.adminNotes}
                  </p>
                </div>
              )}
            </div>

            {selectedProPayout.status === "REJECTED" ? (
              <div className="flex items-center gap-3 pt-1 px-1">
                <div className="w-8 h-8 rounded-full bg-red-50 border border-red-200 flex items-center justify-center text-red-600 shrink-0">
                  <XCircle className="w-4 h-4 text-red-600" />
                </div>
                <div>
                  <h5 className="text-[13px] font-bold text-gray-900 leading-tight">Request Rejected</h5>
                  <p className="text-[11px] text-gray-400 font-normal mt-0.5">Funds were unlocked & returned to pro balance</p>
                </div>
              </div>
            ) : selectedProPayout.status === "PENDING" || selectedProPayout.status === "APPROVED" ? (
              <div className="flex items-center gap-3 pt-1 px-1">
                <div className="w-8 h-8 rounded-full bg-amber-50 border border-amber-200 flex items-center justify-center text-amber-600 shrink-0">
                  <Clock className="w-4 h-4 text-amber-600" />
                </div>
                <div>
                  <h5 className="text-[13px] font-bold text-gray-900 leading-tight">Pending Super Admin Review</h5>
                  <p className="text-[11px] text-gray-400 font-normal mt-0.5">Awaiting payout approval and settlement</p>
                </div>
              </div>
            ) : (
              <div className="flex items-center gap-3 pt-1 px-1">
                <div className="w-8 h-8 rounded-full bg-[#EAF7EE] border border-[#C6F0DB] flex items-center justify-center text-[#009A60] shrink-0">
                  <Check className="w-4 h-4 text-[#009A60] stroke-[2.5]" />
                </div>
                <div>
                  <h5 className="text-[13px] font-bold text-gray-900 leading-tight">Audit Completed</h5>
                  <p className="text-[11px] text-gray-400 font-normal mt-0.5">Verified against coaching settlement logs</p>
                </div>
              </div>
            )}

            <div className="flex items-center justify-between gap-3 pt-2">
              <button
                type="button"
                onClick={() => window.print()}
                className="h-10 px-4 rounded-xl bg-white border border-gray-200 hover:bg-gray-50 text-gray-700 text-xs font-semibold flex items-center gap-1.5 shadow-2xs transition-colors cursor-pointer"
              >
                <Printer className="w-3.5 h-3.5 text-gray-500" />
                <span>Print Audit</span>
              </button>
              <button
                type="button"
                onClick={() => setSelectedProPayout(null)}
                className="h-10 px-6 rounded-xl bg-white border border-gray-200 hover:bg-gray-50 text-gray-800 text-xs font-semibold shadow-2xs transition-colors cursor-pointer"
              >
                Close
              </button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
