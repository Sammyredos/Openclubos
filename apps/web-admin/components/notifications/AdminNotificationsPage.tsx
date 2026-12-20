"use client";

import React, { useMemo, useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import {
  Bell,
  CheckCircle2,
  Clock,
  Ban,
  ArrowUpRight,
  ShieldCheck,
  AlertTriangle,
  Search,
  CheckCheck,
  RefreshCw,
  Loader2,
  Layers,
  ChevronDown,
  Building2,
  ExternalLink,
  Download,
  FileSpreadsheet,
  FileText,
  Activity,
  Check,
  Eye,
} from "lucide-react";
import {
  AppNotification,
  NotificationType,
  getNotifications,
  markAllNotificationsAsRead,
  markNotificationAsRead,
} from "@/lib/api/notifications";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input, SearchableSelect } from "@/components/ui/input";
import { Pagination } from "@/components/ui/pagination";
import { Skeleton } from "@/components/ui/skeleton";
import { FloatingMenu } from "@/components/ui/floating-menu";
import { exportToCsv, exportToPdf } from "@/lib/export";
import { cn, formatNumber, subscribeAdminEvents } from "@/lib/utils";
import { useDebounce } from "@/hooks/use-debounce";
import { toast } from "sonner";

const TYPE_META: Record<
  NotificationType,
  { label: string; badge: string; icon: React.ComponentType<{ className?: string }> }
> = {
  WITHDRAWAL_REQUESTED: {
    label: "Payout Request",
    badge: "bg-[#E8F5ED] text-[#009A60]",
    icon: ArrowUpRight,
  },
  WITHDRAWAL_APPROVED: {
    label: "Disbursed",
    badge: "bg-[#E8F5ED] text-[#009A60]",
    icon: ShieldCheck,
  },
  WITHDRAWAL_REJECTED: {
    label: "Declined",
    badge: "bg-rose-50 text-rose-600",
    icon: AlertTriangle,
  },
  TOURNAMENT_UPDATE: {
    label: "Tournament",
    badge: "bg-sky-50 text-sky-700",
    icon: Layers,
  },
  TOURNAMENT_ALERT: {
    label: "Pace of Play",
    badge: "bg-amber-50 text-amber-700",
    icon: Clock,
  },
  PAYMENT_RECEIVED: {
    label: "Payment",
    badge: "bg-[#E8F5ED] text-[#009A60]",
    icon: CheckCircle2,
  },
  SYSTEM: {
    label: "System",
    badge: "bg-gray-100 text-[#64748B]",
    icon: Bell,
  },
};

export function AdminNotificationsPage({
  rolePrefix,
}: {
  rolePrefix: "super-admin" | "organizer-admin";
}) {
  const router = useRouter();
  const [notifications, setNotifications] = useState<AppNotification[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Filters
  const [searchQuery, setSearchQuery] = useState("");
  const debouncedSearch = useDebounce(searchQuery, 300);
  const [typeFilter, setTypeFilter] = useState("All Categories");
  const [statusFilter, setStatusFilter] = useState("All Status");
  const [currentPage, setCurrentPage] = useState(1);
  const itemsPerPage = 10;

  // Export
  const [exportAnchorEl, setExportAnchorEl] = useState<HTMLElement | null>(null);
  const [isMarkingAll, setIsMarkingAll] = useState(false);

  const fetchList = async (silent = false) => {
    if (!silent) setLoading(true);
    setError(null);
    try {
      const listRes = await getNotifications({ take: 200 });
      let liveItems: AppNotification[] = [];
      try {
        const raw = localStorage.getItem("openclub_live_admin_notifications");
        if (raw) {
          const parsed = JSON.parse(raw);
          if (Array.isArray(parsed)) liveItems = parsed;
        }
      } catch { }
      const combinedMap = new Map<string, AppNotification>();
      liveItems.forEach((item) => combinedMap.set(item.id, item));
      listRes.items.forEach((item) => combinedMap.set(item.id, item));
      const allItems = Array.from(combinedMap.values()).sort(
        (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
      );
      // Auto mark as read once notification page has been opened
      const hasUnread = allItems.some((n) => !n.isRead);
      if (hasUnread) {
        markAllNotificationsAsRead().catch(() => { });
        try {
          const raw = localStorage.getItem("openclub_live_admin_notifications");
          if (raw) {
            const parsed = JSON.parse(raw);
            if (Array.isArray(parsed)) {
              const updated = parsed.map((item) => ({ ...item, isRead: true, readAt: new Date().toISOString() }));
              localStorage.setItem("openclub_live_admin_notifications", JSON.stringify(updated));
            }
          }
        } catch { }
        const markedReadItems = allItems.map((n) => ({ ...n, isRead: true, readAt: new Date().toISOString() }));
        setNotifications(markedReadItems);
        setUnreadCount(0);
      } else {
        setNotifications(allItems);
        setUnreadCount(0);
      }
    } catch {
      if (!silent) {
        setError("Failed to load notifications. Please try again.");
        toast.error("Failed to load notifications");
      }
    } finally {
      if (!silent) setLoading(false);
    }
  };

  useEffect(() => {
    fetchList(false);
    const interval = setInterval(() => {
      if (typeof document !== "undefined" && document.hidden) return;
      fetchList(true);
    }, 30000);
    const unsubscribe = subscribeAdminEvents(() => {
      fetchList(true);
    });
    return () => {
      clearInterval(interval);
      unsubscribe();
    };
  }, []);

  const handleMarkAllRead = async () => {
    if (unreadCount === 0 || isMarkingAll) return;
    setIsMarkingAll(true);
    try {
      await markAllNotificationsAsRead().catch(() => { });
      try {
        const raw = localStorage.getItem("openclub_live_admin_notifications");
        if (raw) {
          const parsed = JSON.parse(raw);
          if (Array.isArray(parsed)) {
            const updated = parsed.map((item) => ({ ...item, isRead: true, readAt: new Date().toISOString() }));
            localStorage.setItem("openclub_live_admin_notifications", JSON.stringify(updated));
          }
        }
      } catch { }
      setNotifications((prev) =>
        prev.map((n) => ({ ...n, isRead: true, readAt: new Date().toISOString() }))
      );
      setUnreadCount(0);
      toast.success("All notifications marked as read");
    } catch {
      toast.error("Failed to mark notifications as read");
    } finally {
      setIsMarkingAll(false);
    }
  };

  const handleMarkRead = async (notif: AppNotification) => {
    if (notif.isRead) return;
    try {
      if (notif.id.startsWith("inact-") || notif.type === "TOURNAMENT_ALERT") {
        const raw = localStorage.getItem("openclub_live_admin_notifications");
        if (raw) {
          const parsed = JSON.parse(raw);
          if (Array.isArray(parsed)) {
            const updated = parsed.map((item) => (item.id === notif.id ? { ...item, isRead: true, readAt: new Date().toISOString() } : item));
            localStorage.setItem("openclub_live_admin_notifications", JSON.stringify(updated));
          }
        }
      } else {
        await markNotificationAsRead(notif.id);
      }
      setNotifications((prev) =>
        prev.map((n) => (n.id === notif.id ? { ...n, isRead: true, readAt: new Date().toISOString() } : n))
      );
      setUnreadCount((prev) => Math.max(0, prev - 1));
    } catch {
      // Ignore
    }
  };

  const handleActionClick = (notif: AppNotification) => {
    handleMarkRead(notif);

    if (
      notif.type === "WITHDRAWAL_REQUESTED" ||
      notif.type === "WITHDRAWAL_APPROVED" ||
      notif.type === "WITHDRAWAL_REJECTED"
    ) {
      router.push(`/${rolePrefix}/payments/withdrawals`);
    } else if (notif.type === "PAYMENT_RECEIVED") {
      router.push(`/${rolePrefix}/payments/transactions`);
    } else if (notif.type === "TOURNAMENT_ALERT") {
      const tournId = notif.data?.tournamentId;
      const target = tournId ? `/${rolePrefix}/tournaments/${tournId}?tab=penalize` : `/${rolePrefix}/tournaments`;
      router.push(target);
    } else if (notif.type === "TOURNAMENT_UPDATE") {
      const tournId = notif.data?.tournamentId;
      const target = tournId ? `/${rolePrefix}/tournaments/${tournId}` : `/${rolePrefix}/tournaments`;
      router.push(target);
    }
  };

  // Filtered dataset
  const filteredNotifications = useMemo(() => {
    return notifications.filter((notif) => {
      // Category / Type filter
      if (typeFilter !== "All Categories") {
        if (typeFilter === "Payout Requests" && notif.type !== "WITHDRAWAL_REQUESTED") return false;
        if (typeFilter === "Disbursements" && notif.type !== "WITHDRAWAL_APPROVED") return false;
        if (typeFilter === "Declined Payouts" && notif.type !== "WITHDRAWAL_REJECTED") return false;
        if (typeFilter === "Tournaments" && notif.type !== "TOURNAMENT_UPDATE") return false;
        if (typeFilter === "Payments" && notif.type !== "PAYMENT_RECEIVED") return false;
        if (typeFilter === "System" && notif.type !== "SYSTEM") return false;
      }

      // Status dropdown filter
      if (statusFilter === "Unread" && notif.isRead) return false;
      if (statusFilter === "Read" && !notif.isRead) return false;

      // Search query
      if (debouncedSearch) {
        const q = debouncedSearch.toLowerCase();
        const matchesTitle = notif.title.toLowerCase().includes(q);
        const matchesBody = notif.body.toLowerCase().includes(q);
        if (!matchesTitle && !matchesBody) return false;
      }

      return true;
    });
  }, [notifications, typeFilter, statusFilter, debouncedSearch]);

  const totalPages = Math.ceil(filteredNotifications.length / itemsPerPage) || 1;
  const paginatedNotifications = useMemo(() => {
    const start = (currentPage - 1) * itemsPerPage;
    return filteredNotifications.slice(start, start + itemsPerPage);
  }, [filteredNotifications, currentPage]);

  return (
    <div className="space-y-8 w-full max-w-full px-2 pb-10 font-sans">
      {/* Main Table Card */}
      <div className="bg-white rounded-3xl border border-[#E1EFE5] shadow-xs overflow-hidden font-sans">
        {/* Top Header Row with Segmented Tabs & Action Buttons */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-5 sm:p-6">
          {/* Status Filter Tabs */}
          <div className="inline-flex items-center bg-[#E8F1EC]/60 border border-[#E1EFE5] p-1 rounded-xl gap-1 overflow-x-auto max-w-full">
            {["All Notifications", "Unread", "Read"].map((tab) => {
              const val = tab === "All Notifications" ? "All Status" : tab;
              const isSelected = statusFilter === val;
              return (
                <button
                  key={tab}
                  type="button"
                  onClick={() => {
                    setStatusFilter(val);
                    setCurrentPage(1);
                  }}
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

          {/* Action Buttons */}
          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={(e) => setExportAnchorEl(e.currentTarget)}
              className="h-10 px-4 rounded-xl border border-[#E1EFE5] bg-white hover:bg-[#E8F5ED] text-[#334155] hover:text-[#009A60] hover:border-[#009A60] text-[14px] font-medium flex items-center gap-2 shadow-xs transition-colors cursor-pointer active:scale-95"
            >
              <Download className="w-4 h-4 stroke-[2.2]" />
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
                onClick={() => {
                  setExportAnchorEl(null);
                  exportToCsv(
                    filteredNotifications,
                    [
                      { header: "Title", key: "title" },
                      { header: "Message", key: "body" },
                      { header: "Type", key: "type" },
                      { header: "Read", key: "isRead" },
                      { header: "Date", key: "createdAt" },
                    ],
                    "notifications-export.csv"
                  );
                  toast.success("Notifications exported to CSV");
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
                    filteredNotifications,
                    [
                      { header: "Title", key: "title" },
                      { header: "Type", key: "type" },
                      { header: "Date", key: "createdAt" },
                    ],
                    "notifications-export.pdf",
                    "Notifications Export"
                  );
                  toast.success("Notifications exported to PDF");
                }}
                className="w-full text-left px-4 py-2 text-xs font-semibold text-[#0F172A] hover:bg-[#E8F5ED] hover:text-[#009A60] transition-colors flex items-center gap-3 cursor-pointer"
              >
                <FileText className="w-4 h-4 text-rose-600" />
                Export PDF
              </button>
            </FloatingMenu>

            {unreadCount > 0 && (
              <button
                type="button"
                onClick={handleMarkAllRead}
                disabled={isMarkingAll}
                className="h-10 px-5 rounded-xl bg-[#009A60] hover:bg-[#008754] text-white text-[14px] font-medium shadow-lg shadow-[#009A60]/25 transition-colors flex items-center gap-2 cursor-pointer active:scale-95 disabled:opacity-50"
              >
                {isMarkingAll ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <CheckCheck className="w-4 h-4" />
                )}
                <span>Mark All as Read</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => fetchList(false)}
              disabled={loading}
              aria-label="Refresh notifications"
              className="h-10 w-10 rounded-xl border border-[#E1EFE5] bg-white hover:bg-[#E8F5ED] text-[#334155] hover:text-[#009A60] hover:border-[#009A60] flex items-center justify-center shadow-xs transition-colors cursor-pointer active:scale-95 disabled:opacity-50"
            >
              <RefreshCw className={cn("w-4 h-4", loading && "animate-spin")} />
            </button>
          </div>
        </div>

        {/* Horizontal Divider Line */}
        <div className="border-b border-[#E1EFE5]" />

        {/* Filter & Search Controls Row */}
        <div className="p-4 sm:p-5 border-b border-[#E1EFE5] bg-[#F8FBF9] flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div className="relative flex-1">
            <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-[#94A3B8] stroke-[2.2]" />
            <Input
              placeholder="Search notification title, message details..."
              className="pl-10 h-10 rounded-xl text-[15px] font-normal border-[#E1EFE5] bg-white text-[#0F172A] focus:bg-white placeholder:text-[#94A3B8] focus:border-[#009A60] focus:ring-2 focus:ring-[#009A60]/20 transition-all shadow-xs"
              value={searchQuery}
              onChange={(e) => {
                setSearchQuery(e.target.value);
                setCurrentPage(1);
              }}
            />
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <SearchableSelect
              value={typeFilter}
              onValueChange={(v) => {
                setTypeFilter(v);
                setCurrentPage(1);
              }}
              options={[
                { value: "All Categories", label: "All Categories" },
                { value: "Payout Requests", label: "Payout Requests" },
                { value: "Disbursements", label: "Disbursements" },
                { value: "Declined Payouts", label: "Declined Payouts" },
                { value: "Tournaments", label: "Tournaments" },
                { value: "Payments", label: "Payments" },
                { value: "System", label: "System Alerts" },
              ]}
              className="min-w-[170px]"
              triggerClassName="h-10 rounded-xl bg-white border-[#E1EFE5] text-[#475569] font-normal text-[15px] shadow-xs hover:border-[#009A60]"
              placeholder="All Categories"
            />
          </div>
        </div>

        {/* Data Table */}
        <div className="w-full overflow-x-auto min-h-[400px]">
          <table className="w-full text-left border-collapse text-sm whitespace-nowrap">
            <thead>
              <tr className="text-[12px] font-medium text-[#94A3B8] uppercase tracking-[0.14em] bg-[#FAFCFB] border-b border-[#E1EFE5]/70">
                <th className="pl-6 pr-4 py-4 font-medium">Notification</th>
                <th className="px-4 py-4 font-medium">Category & Type</th>
                <th className="px-4 py-4 font-medium">Date & Time</th>
                <th className="px-4 py-4 font-medium">Status</th>
                <th className="px-4 py-4 font-medium text-right pr-6">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E1EFE5]/60 bg-white">
              {error ? (
                <tr>
                  <td colSpan={5} className="px-6 py-12 text-center text-rose-500 font-semibold text-[14px]">
                    {error}
                  </td>
                </tr>
              ) : loading ? (
                Array.from({ length: 5 }).map((_, i) => (
                  <tr key={i} className="hover:bg-[#F9FCFA] border-b border-[#E1EFE5]/50 transition-colors">
                    <td className="pl-6 pr-4 py-4">
                      <div className="flex items-center gap-3.5">
                        <Skeleton className="w-10 h-10 rounded-full shrink-0" />
                        <div className="space-y-1.5">
                          <Skeleton className="h-4 w-48 rounded" />
                          <Skeleton className="h-3 w-64 rounded" />
                        </div>
                      </div>
                    </td>
                    <td className="px-4 py-4">
                      <Skeleton className="h-6 w-28 rounded-full" />
                    </td>
                    <td className="px-4 py-4">
                      <div className="space-y-1.5">
                        <Skeleton className="h-4 w-24 rounded" />
                        <Skeleton className="h-3 w-16 rounded" />
                      </div>
                    </td>
                    <td className="px-4 py-4">
                      <Skeleton className="h-6 w-20 rounded-full" />
                    </td>
                    <td className="px-4 py-4 text-right pr-6">
                      <div className="flex items-center justify-end gap-2">
                        <Skeleton className="h-9 w-20 rounded-xl" />
                      </div>
                    </td>
                  </tr>
                ))
              ) : paginatedNotifications.length > 0 ? (
                paginatedNotifications.map((notif) => {
                  const meta = TYPE_META[notif.type] || TYPE_META.SYSTEM;
                  const Icon = meta.icon;
                  const isFriend = (notif.type as string) === "FRIEND_REQUEST" || (notif as any).data?.type === "FRIEND_REQUEST";
                  return (
                    <tr
                      key={notif.id}
                      className={cn(
                        "hover:bg-[#F9FCFA] border-b border-[#E1EFE5]/50 transition-colors group cursor-pointer",
                        !notif.isRead && "bg-[#F5FAF6]/60"
                      )}
                      onClick={() => handleActionClick(notif)}
                    >
                      {/* Notification Title & Body */}
                      <td className="pl-6 pr-4 py-4">
                        <div className="flex items-center gap-3.5 min-w-[280px]">
                          <div className="relative">
                            <div className="w-10 h-10 rounded-full bg-[#E8F5ED] text-[#009A60] flex items-center justify-center shrink-0 group-hover:scale-105 transition-transform border border-[#E1EFE5] shadow-xs">
                              <Icon className="w-4 h-4 text-[#009A60]" />
                            </div>
                            {!notif.isRead && (
                              <span className="absolute -top-0.5 -right-0.5 w-2.5 h-2.5 rounded-full bg-[#009A60] ring-2 ring-white" />
                            )}
                          </div>
                          <div className={cn("flex flex-col min-w-0 transition-opacity duration-200", notif.isRead && !isFriend && "opacity-75")}>
                            <span
                              className="text-[16px] font-medium text-[#0F172A] truncate leading-snug"
                              title={notif.title}
                            >
                              {notif.title}
                            </span>
                            <span
                              className="text-[#94A3B8] text-[12px] font-normal truncate mt-0.5 max-w-md"
                              title={notif.body}
                            >
                              {notif.body}
                            </span>
                          </div>
                        </div>
                      </td>

                      {/* Category & Type Badge */}
                      <td className="px-4 py-4">
                        <div
                          className={cn(
                            "inline-flex items-center w-fit px-2.5 py-1 rounded-full gap-1.5 text-[12px] font-semibold uppercase",
                            meta.badge
                          )}
                        >
                          <Icon className="w-3.5 h-3.5 shrink-0" />
                          <span>{meta.label}</span>
                        </div>
                      </td>

                      {/* Date & Time */}
                      <td className="px-4 py-4">
                        <div className="flex flex-col min-w-0">
                          <span className="text-[14px] text-[#64748B] font-normal truncate leading-snug">
                            {new Date(notif.createdAt).toLocaleDateString(undefined, {
                              month: "short",
                              day: "numeric",
                              year: "numeric",
                            })}
                          </span>
                          <span className="text-[#94A3B8] text-[12px] font-normal mt-0.5">
                            {new Date(notif.createdAt).toLocaleTimeString(undefined, {
                              hour: "2-digit",
                              minute: "2-digit",
                            })}
                          </span>
                        </div>
                      </td>

                      {/* Status Badge */}
                      <td className="px-4 py-4">
                        <span
                          className={cn(
                            "inline-flex items-center gap-1.5 text-[12px] font-semibold px-2.5 py-1 rounded-full whitespace-nowrap uppercase",
                            notif.isRead
                              ? "bg-gray-100 text-[#64748B]"
                              : "bg-[#E8F5ED] text-[#009A60]"
                          )}
                        >
                          <span
                            className={cn(
                              "w-1.5 h-1.5 rounded-full",
                              notif.isRead ? "bg-[#94A3B8]" : "bg-[#009A60]"
                            )}
                          />
                          {notif.isRead ? "Read" : "Unread"}
                        </span>
                      </td>

                      {/* Actions */}
                      <td className="px-4 py-4 text-right pr-6" onClick={(e) => e.stopPropagation()}>
                        <div className="flex items-center justify-end gap-2">
                          {(notif.type === "WITHDRAWAL_REQUESTED" ||
                            notif.type === "WITHDRAWAL_APPROVED" ||
                            notif.type === "WITHDRAWAL_REJECTED" ||
                            notif.type === "TOURNAMENT_UPDATE") && (
                              <button
                                type="button"
                                onClick={() => handleActionClick(notif)}
                                className="h-9 px-3.5 inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#009A60] hover:bg-[#008754] text-white transition-colors text-[14px] font-medium cursor-pointer shadow-md shadow-[#009A60]/20"
                              >
                                <Eye className="w-3.5 h-3.5" />
                                <span>View</span>
                              </button>
                            )}

                          {!notif.isRead && (
                            <button
                              type="button"
                              onClick={() => handleMarkRead(notif)}
                              className="h-9 px-3 inline-flex items-center justify-center gap-1.5 border border-[#E1EFE5] bg-white text-[#334155] hover:text-[#009A60] hover:bg-[#E8F5ED] text-[14px] font-medium rounded-xl cursor-pointer shadow-xs transition-colors"
                            >
                              <Check className="w-3.5 h-3.5" />
                              <span>Mark Read</span>
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })
              ) : (
                <tr>
                  <td colSpan={5} className="px-6 py-16 text-center text-[#94A3B8]">
                    <div className="flex flex-col items-center justify-center gap-2">
                      <div className="w-12 h-12 rounded-full bg-[#E8F5ED] text-[#009A60] flex items-center justify-center border border-[#E1EFE5]">
                        <Bell className="w-6 h-6" />
                      </div>
                      <p className="text-[16px] font-semibold text-[#0F172A] mt-1">
                        No notifications found
                      </p>
                      <p className="text-[14px] font-normal text-[#64748B]">
                        {searchQuery
                          ? "No notifications match your search criteria."
                          : "You're all caught up! Real-time alerts and payout activities will appear here."}
                      </p>
                    </div>
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        {/* Footer with Pagination */}
        <div className="px-6 py-4 border-t border-[#E1EFE5]/50 bg-[#FAFCFB] flex flex-col sm:flex-row items-center justify-between gap-3 font-sans">
          {loading ? (
            <Skeleton className="h-3.5 w-40 rounded" />
          ) : (
            <div className="text-[12px] text-[#64748B] font-normal">
              Showing{" "}
              <strong className="font-semibold text-[#0F172A]">
                {filteredNotifications.length === 0
                  ? "0"
                  : `${(currentPage - 1) * itemsPerPage + 1}–${Math.min(currentPage * itemsPerPage, filteredNotifications.length)}`}
              </strong>{" "}
              of{" "}
              <strong className="font-semibold text-[#0F172A]">
                {formatNumber(filteredNotifications.length)}
              </strong>{" "}
              notifications
            </div>
          )}
          {!loading && filteredNotifications.length > itemsPerPage && (
            <Pagination
              currentPage={currentPage}
              totalPages={totalPages}
              onPageChange={setCurrentPage}
            />
          )}
        </div>
      </div>
    </div>
  );
}
