"use client";

import { useEffect, useRef, useState, useCallback } from "react";
import { useRouter, usePathname } from "next/navigation";
import { BellIcon as SolidBell } from "@heroicons/react/24/solid";
import {
  Bell,
  Check,
  CheckCheck,
  CreditCard,
  ArrowUpRight,
  ShieldCheck,
  AlertTriangle,
  Loader2,
  ExternalLink,
  X,
  Banknote,
  Clock,
  MapPin,
  TreePine,
} from "lucide-react";
import {
  AppNotification,
  getNotifications,
  getUnreadNotificationCount,
  markAllNotificationsAsRead,
  markNotificationAsRead,
} from "@/lib/api/notifications";
import {
  getAllWithdrawals,
  getAdminWithdrawalStats,
  getMyWithdrawals,
  type WithdrawalRequestItem,
  type AdminWithdrawalStats,
} from "@/lib/api/withdrawals";
import { useAuth } from "@/lib/auth/AuthContext";
import { cn, formatCurrency, subscribeAdminEvents } from "@/lib/utils";
import { Skeleton } from "@/components/ui/skeleton";
import { toast } from "sonner";

function getStoredLiveAlerts(): AppNotification[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = localStorage.getItem("openclub_live_admin_notifications");
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function saveStoredLiveAlerts(alerts: AppNotification[]) {
  if (typeof window === "undefined") return;
  try {
    localStorage.setItem("openclub_live_admin_notifications", JSON.stringify(alerts));
  } catch { }
}

export function NotificationDropdown() {
  const { user } = useAuth();
  const router = useRouter();
  const pathname = usePathname();
  const isSuperAdmin = user?.role === "SUPER_ADMIN";
  const isOrganizerAdmin = user?.role === "CLUB_ADMIN" || user?.role === "MANAGER" || user?.role === "STAFF";

  const [isOpen, setIsOpen] = useState(false);
  const [notifications, setNotifications] = useState<AppNotification[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [pendingWithdrawals, setPendingWithdrawals] = useState<WithdrawalRequestItem[]>([]);
  const [pendingWithdrawalCount, setPendingWithdrawalCount] = useState(0);
  const [isLoading, setIsLoading] = useState(false);
  const [isMarkingAll, setIsMarkingAll] = useState(false);
  const [bannerDismissedId, setBannerDismissedId] = useState<string | null>(null);
  const prevPendingCountRef = useRef<number | null>(null);
  const dropdownRef = useRef<HTMLDivElement>(null);

  const notificationsUrl = isSuperAdmin
    ? "/super-admin/notifications"
    : "/organizer-admin/notifications";

  const payoutManagementUrl = isSuperAdmin
    ? "/super-admin/payments/withdrawals"
    : "/organizer-admin/payments/withdrawals";

  const fetchAllData = useCallback(async (isInitial = false) => {
    if (!user) return;
    try {
      // 1. Fetch unread notifications only
      const notifPromise = getNotifications({ take: 20, unreadOnly: true }).catch(() => ({
        items: [],
        unreadCount: 0,
        total: 0,
      }));

      // 2. Fetch pending withdrawals directly from DB for immediate reactivity
      let withdrawalsPromise: Promise<{ items: WithdrawalRequestItem[]; total: number }> =
        Promise.resolve({ items: [], total: 0 });

      if (isSuperAdmin) {
        withdrawalsPromise = getAllWithdrawals({ status: "PENDING" as any, take: 5 }).catch(
          () => ({ items: [], total: 0 })
        );
      } else if (isOrganizerAdmin) {
        withdrawalsPromise = getMyWithdrawals({ status: "PENDING" as any, take: 5 }).catch(
          () => ({ items: [], total: 0 })
        );
      }

      const [notifRes, withdrawRes] = await Promise.all([notifPromise, withdrawalsPromise]);

      const isSystemHealthItem = (n: AppNotification) => {
        const dataType = String((n.data as any)?.type || "").toUpperCase();
        const route = String((n.data as any)?.route || "");
        const title = String(n.title || "");
        return (
          dataType === "SYSTEM_HEALTH_ALERT" ||
          route === "/super-admin/system" ||
          title.startsWith("System Alert:") ||
          title.startsWith("Module Recovered:")
        );
      };

      const unreadDbItems = (notifRes.items || []).filter((n) => !n.isRead && !isSystemHealthItem(n));
      const unreadLiveAlerts = getStoredLiveAlerts().filter((n) => !n.isRead && !isSystemHealthItem(n));
      const combinedMap = new Map<string, AppNotification>();
      unreadLiveAlerts.forEach((a) => combinedMap.set(a.id, a));
      unreadDbItems.forEach((u) => combinedMap.set(u.id, u));
      const combinedItems = Array.from(combinedMap.values()).sort(
        (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
      );

      setNotifications(combinedItems);
      setUnreadCount(combinedItems.length);
      const rawWithdrawalItems = withdrawRes.items || [];
      const strictlyPendingWithdrawals = rawWithdrawalItems.filter(
        (w) => w.status === "PENDING"
      );
      setPendingWithdrawals(strictlyPendingWithdrawals);

      const truePendingCount =
        typeof withdrawRes.total === "number" &&
          !rawWithdrawalItems.some((w) => w.status !== "PENDING")
          ? withdrawRes.total
          : strictlyPendingWithdrawals.length;
      setPendingWithdrawalCount(truePendingCount);

      prevPendingCountRef.current = truePendingCount;
    } catch {
      // Ignore background errors
    } finally {
      setIsLoading(false);
    }
  }, [user, isSuperAdmin, isOrganizerAdmin, router, payoutManagementUrl]);

  // Visibility-aware background sync every 30s (pauses when tab is hidden, refreshes on return)
  useEffect(() => {
    if (!user) return;
    fetchAllData(true);
    const interval = setInterval(() => {
      if (typeof document !== "undefined" && document.visibilityState === "hidden") return;
      fetchAllData(false);
    }, 30000);
    const handleVisibility = () => {
      if (document.visibilityState === "visible") {
        fetchAllData(false);
      }
    };
    document.addEventListener("visibilitychange", handleVisibility);
    return () => {
      clearInterval(interval);
      document.removeEventListener("visibilitychange", handleVisibility);
    };
  }, [user, fetchAllData, pathname]);

  // Refresh when dropdown opens
  useEffect(() => {
    if (isOpen) {
      setIsLoading(true);
      fetchAllData(false);
    }
  }, [isOpen, fetchAllData]);

  // Close dropdown on outside click
  useEffect(() => {
    function handleClickOutside(e: MouseEvent) {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target as Node)) {
        setIsOpen(false);
      }
    }
    if (isOpen) {
      document.addEventListener("mousedown", handleClickOutside);
    }
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
    };
  }, [isOpen]);

  // Subscribe to real-time broadcast admin events (such as pace-of-play alerts and payment updates)
  useEffect(() => {
    const unsubscribe = subscribeAdminEvents((event) => {
      if (event.type === "tournament-inactivity-alert") {
        const alertItem = event.payload as AppNotification;
        if (alertItem && alertItem.id) {
          setNotifications((prev) => {
            const exists = prev.some((n) => n.id === alertItem.id);
            if (exists) return prev;
            return [alertItem, ...prev];
          });
          setUnreadCount((prev) => prev + 1);
        }
      } else if (event.type === "tournament-inactivity-resolved" || event.type === "player-forfeited") {
        const stored = getStoredLiveAlerts();
        const updated = stored.map((item) => (item.id.includes("inact") ? { ...item, isRead: true } : item));
        saveStoredLiveAlerts(updated);
        setNotifications((prev) => prev.filter((n) => !n.id.includes("inact")));
        setUnreadCount((prev) => Math.max(0, prev - 1));
      } else if (
        event.type === "payment-received" ||
        event.type === "withdrawal-updated" ||
        event.type === "withdrawal-approved" ||
        event.type === "withdrawal-rejected" ||
        event.type === "withdrawal-requested"
      ) {
        fetchAllData(false);
      }
    });
    return () => {
      unsubscribe();
    };
  }, [isSuperAdmin, router, fetchAllData]);

  const handleMarkAllRead = async () => {
    if (unreadCount === 0 || isMarkingAll) return;
    setIsMarkingAll(true);
    try {
      await markAllNotificationsAsRead().catch(() => { });
      const stored = getStoredLiveAlerts();
      const updated = stored.map((n) => ({ ...n, isRead: true }));
      saveStoredLiveAlerts(updated);

      // Remove all seen/read notifications from dropdown
      setNotifications([]);
      setUnreadCount(0);
      setBannerDismissedId("all");
      toast.success("All notifications marked as read");
    } catch (err) {
      console.error(err);
    } finally {
      setIsMarkingAll(false);
    }
  };

  const handleNotificationClick = async (notif: AppNotification) => {
    // If it's a live tournament inactivity alert, mark read in localStorage
    if (notif.id.startsWith("inact-") || notif.type === "TOURNAMENT_ALERT") {
      const stored = getStoredLiveAlerts();
      const updated = stored.map((item) => (item.id === notif.id ? { ...item, isRead: true } : item));
      saveStoredLiveAlerts(updated);
    } else {
      markNotificationAsRead(notif.id).catch(() => { });
    }

    // Immediately remove from dropdown
    setNotifications((prev) => prev.filter((n) => n.id !== notif.id));
    setUnreadCount((prev) => Math.max(0, prev - 1));

    setIsOpen(false);

    if (
      notif.type === "WITHDRAWAL_REQUESTED" ||
      notif.type === "WITHDRAWAL_APPROVED" ||
      notif.type === "WITHDRAWAL_REJECTED"
    ) {
      router.push(payoutManagementUrl);
    } else if (notif.type === "PAYMENT_RECEIVED") {
      const paymentsUrl = isSuperAdmin
        ? "/super-admin/payments/transactions"
        : "/organizer-admin/payments/transactions";
      router.push(paymentsUrl);
    } else if (notif.type === "TOURNAMENT_ALERT") {
      const tournId = notif.data?.tournamentId;
      const targetUrl = tournId
        ? (isSuperAdmin ? `/super-admin/tournaments/${tournId}?tab=penalize` : `/organizer-admin/tournaments/${tournId}?tab=penalize`)
        : (isSuperAdmin ? "/super-admin/tournaments" : "/organizer-admin/tournaments");
      router.push(targetUrl);
    } else if (notif.type === "TOURNAMENT_UPDATE") {
      const tournId = notif.data?.tournamentId;
      const targetUrl = tournId
        ? (isSuperAdmin ? `/super-admin/tournaments/${tournId}` : `/organizer-admin/tournaments/${tournId}`)
        : (isSuperAdmin ? "/super-admin/tournaments" : "/organizer-admin/tournaments");
      router.push(targetUrl);
    } else {
      router.push(notificationsUrl);
    }
  };

  const handleTakePayoutAction = () => {
    setIsOpen(false);
    router.push(payoutManagementUrl);
  };

  const formatTimestamp = (dateStr: string) => {
    try {
      const date = new Date(dateStr);
      const now = new Date();
      const diffMs = now.getTime() - date.getTime();
      const diffMins = Math.floor(diffMs / 60000);
      const diffHours = Math.floor(diffMins / 60);
      const diffDays = Math.floor(diffHours / 24);

      if (diffMins < 1) return "Just now";
      if (diffMins < 60) return `${diffMins}m ago`;
      if (diffHours < 24) return `${diffHours}h ago`;
      if (diffDays === 1) return "Yesterday";
      if (diffDays < 7) return `${diffDays}d ago`;
      return date.toLocaleDateString(undefined, { month: "short", day: "numeric" });
    } catch {
      return "";
    }
  };

  const getNotificationIcon = (type: string) => {
    switch (type) {
      case "TOURNAMENT_ALERT":
        return (
          <div className="w-8 h-8 rounded-full bg-amber-50 border border-amber-200 flex items-center justify-center text-amber-600 shrink-0">
            <Clock className="w-4 h-4" />
          </div>
        );
      case "TOURNAMENT_UPDATE":
        return (
          <div className="w-8 h-8 rounded-full bg-blue-50 border border-blue-100 flex items-center justify-center text-blue-600 shrink-0">
            <Clock className="w-4 h-4" />
          </div>
        );
      case "WITHDRAWAL_REQUESTED":
        return (
          <div className="w-8 h-8 rounded-full bg-emerald-50 border border-emerald-100 flex items-center justify-center text-[#15803D] shrink-0">
            <ArrowUpRight className="w-4 h-4" />
          </div>
        );
      case "WITHDRAWAL_APPROVED":
        return (
          <div className="w-8 h-8 rounded-full bg-emerald-50 border border-emerald-100 flex items-center justify-center text-[#15803D] shrink-0">
            <ShieldCheck className="w-4 h-4" />
          </div>
        );
      case "WITHDRAWAL_REJECTED":
        return (
          <div className="w-8 h-8 rounded-full bg-rose-50 border border-rose-100 flex items-center justify-center text-rose-600 shrink-0">
            <AlertTriangle className="w-4 h-4" />
          </div>
        );
      case "PAYMENT_RECEIVED":
        return (
          <div className="w-8 h-8 rounded-full bg-emerald-50 border border-emerald-100 flex items-center justify-center text-[#15803D] shrink-0">
            <CreditCard className="w-4 h-4" />
          </div>
        );
      default:
        return (
          <div className="w-8 h-8 rounded-full bg-slate-50 border border-slate-100 flex items-center justify-center text-slate-600 shrink-0">
            <Bell className="w-4 h-4" />
          </div>
        );
    }
  };

  const latestPendingWithdrawal = pendingWithdrawals[0];
  // Deduplicate withdrawal notifications with pending withdrawal actions to prevent 1 withdrawal showing as 2
  const nonWithdrawalUnreadCount = notifications.filter((n) => n.type !== "WITHDRAWAL_REQUESTED").length;
  const totalCombinedBadge = isSuperAdmin
    ? nonWithdrawalUnreadCount + pendingWithdrawalCount
    : unreadCount;
  const displayedNotifications = isSuperAdmin && pendingWithdrawals.length > 0
    ? notifications.filter((n) => n.type !== "WITHDRAWAL_REQUESTED")
    : notifications;

  const totalPendingAmount = pendingWithdrawals.reduce(
    (sum, item) => sum + Number(item.amount || 0),
    0
  );

  const getClubInitials = (name?: string | null) => {
    if (!name) return "OC";
    const parts = name.trim().split(/\s+/);
    if (parts.length >= 2) {
      return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
    }
    return name.slice(0, 2).toUpperCase();
  };

  return (
    <div className="relative font-sans" ref={dropdownRef}>
      <button
        type="button"
        onClick={() => setIsOpen((prev) => !prev)}
        aria-label="Open notifications"
        className={cn(
          "relative w-11 h-11 rounded-xl border flex items-center justify-center transition-all focus:outline-none cursor-pointer shadow-xs",
          isOpen
            ? "border-[#009A60] bg-[#E8F5ED] text-[#009A60]"
            : "border-[#E1EFE5] bg-white hover:bg-[#F8FBF9] text-[#334155]"
        )}
      >
        <SolidBell className={cn("w-4 h-4 transition-colors", isOpen ? "text-[#009A60]" : "text-[#334155]")} />
        {totalCombinedBadge > 0 && (
          <span className="absolute -top-1.5 -right-1.5 flex h-[18px] min-w-[18px] items-center justify-center rounded-full bg-[#009A60] px-1 text-[10px] font-semibold text-white border-2 border-white shadow-xs">
            {totalCombinedBadge > 99 ? "99+" : totalCombinedBadge}
          </span>
        )}
      </button>

      {/* Dropdown Menu */}
      {isOpen && (
        <div className="absolute right-0 mt-2.5 w-[340px] sm:w-[376px] rounded-3xl border border-[#E1EFE5] bg-white shadow-2xl z-50 overflow-hidden animate-in fade-in-0 zoom-in-95 duration-150">
          {/* Header */}
          <div className="flex items-center justify-between px-5 py-4 border-b border-[#E1EFE5] bg-white">
            <div className="flex items-center gap-2.5">
              <h3 className="text-[16px] font-semibold text-[#0F172A]">
                Notifications
              </h3>
              {isLoading ? (
                <Skeleton className="h-5 w-12 rounded-full" />
              ) : totalCombinedBadge > 0 ? (
                <span className="px-2.5 py-0.5 text-[12px] font-semibold rounded-full bg-[#E8F5ED] text-[#009A60]">
                  {totalCombinedBadge} new
                </span>
              ) : null}
            </div>
            <button
              type="button"
              onClick={handleMarkAllRead}
              disabled={isMarkingAll || unreadCount === 0 || isLoading}
              className={cn(
                "text-xs font-medium transition-colors flex items-center gap-1",
                unreadCount > 0 && !isLoading
                  ? "text-[#94A3B8] hover:text-[#009A60] cursor-pointer"
                  : "text-[#94A3B8] cursor-default"
              )}
            >
              {isMarkingAll && <Loader2 className="w-3 h-3 animate-spin text-[#009A60]" />}
              <span>Mark all as read</span>
            </button>
          </div>

          {isLoading ? (
            /* Skeleton Modal Loading State */
            <div className="p-3.5 space-y-3 bg-white">
              <div className="rounded-2xl border border-[#E1EFE5] bg-[#FAFCFB] p-4 space-y-3.5">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-3">
                    <Skeleton className="w-10 h-10 rounded-xl shrink-0" />
                    <div className="space-y-1.5">
                      <Skeleton className="h-3.5 w-28 rounded-md" />
                      <Skeleton className="h-2.5 w-36 rounded-md" />
                    </div>
                  </div>
                  <Skeleton className="h-6 w-16 rounded-full" />
                </div>

                <div className="bg-white rounded-2xl p-3 border border-[#E1EFE5] flex items-center justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <Skeleton className="w-9 h-9 rounded-xl shrink-0" />
                    <div className="space-y-1.5">
                      <Skeleton className="h-3.5 w-32 rounded-md" />
                      <Skeleton className="h-2.5 w-24 rounded-md" />
                    </div>
                  </div>
                  <Skeleton className="h-4 w-16 rounded-md shrink-0" />
                </div>

                <div className="flex items-center justify-between px-0.5">
                  <Skeleton className="h-3 w-24 rounded-md" />
                  <Skeleton className="h-3.5 w-16 rounded-md" />
                </div>

                <Skeleton className="h-10 w-full rounded-xl" />
              </div>
            </div>
          ) : (
            <>
              {/* Pinned Pending Payout Alert in Dropdown for Super Admin */}
              {isSuperAdmin && pendingWithdrawals.length > 0 && (
                <div className="p-3.5 bg-white">
                  <div className="bg-[#FFFDF7] border border-[#FDE68A]/80 rounded-2xl p-4 shadow-2xs">
                    {/* Header */}
                    <div className="flex items-start justify-between gap-2 mb-3.5">
                      <div className="flex items-center gap-3">
                        <div className="w-10 h-10 rounded-xl bg-[#FEF3C7] flex items-center justify-center shrink-0">
                          <svg
                            className="w-5 h-5 text-[#D97706]"
                            viewBox="0 0 24 24"
                            fill="none"
                            stroke="currentColor"
                            strokeWidth="2"
                            strokeLinecap="round"
                            strokeLinejoin="round"
                          >
                            <rect width="18" height="12" x="3" y="6" rx="2" />
                            <circle cx="12" cy="12" r="2" />
                            <path d="M6 12h.01M18 12h.01" />
                            <path d="M15 2l3 3-3 3" />
                            <path d="M9 22l-3-3 3-3" />
                          </svg>
                        </div>
                        <div className="flex flex-col">
                          <span className="text-[16px] font-semibold text-[#0F172A] leading-snug">
                            Pending payouts
                          </span>
                          <span className="text-[14px] text-[#64748B] font-normal leading-snug mt-0.5">
                            Awaiting your approval
                          </span>
                        </div>
                      </div>
                      <span className="inline-flex items-center gap-1.5 text-[12px] font-semibold text-[#B45309] bg-white border border-[#FCD34D] px-2.5 py-1 rounded-full shadow-2xs whitespace-nowrap">
                        <span className="w-1.5 h-1.5 rounded-full bg-[#F59E0B]" />
                        {pendingWithdrawalCount} {pendingWithdrawalCount === 1 ? "action" : "actions"}
                      </span>
                    </div>

                    {/* List of Pending Payout Items */}
                    <div className="space-y-2 mb-3.5">
                      {pendingWithdrawals.slice(0, 2).map((w) => {
                        const clubTitle = w.club?.name || "Oakwood Country Club";
                        const subContext =
                          (w as any).tournament?.name ||
                          (w as any).tournamentName ||
                          "Tournament Payout";
                        const timeLabel = formatTimestamp(w.createdAt) || "2h ago";

                        return (
                          <div
                            key={w.id}
                            className="bg-white rounded-2xl p-3 flex items-center justify-between gap-3 border border-[#E1EFE5] shadow-2xs"
                          >
                            <div className="flex items-center gap-3 min-w-0">
                              <div className="w-9 h-9 rounded-xl bg-[#E8F5ED] text-[#009A60] text-xs font-semibold flex items-center justify-center shrink-0">
                                {getClubInitials(clubTitle)}
                              </div>
                              <div className="min-w-0">
                                <p className="text-[15px] font-medium text-[#0F172A] truncate leading-snug">
                                  {clubTitle}
                                </p>
                                <p className="text-[12px] font-normal text-[#94A3B8] truncate mt-0.5">
                                  {subContext} · {timeLabel}
                                </p>
                              </div>
                            </div>
                            <span className="text-[15px] font-semibold text-[#0F172A] shrink-0">
                              {formatCurrency(w.amount).replace(/\.00$/, "")}
                            </span>
                          </div>
                        );
                      })}
                    </div>

                    {/* Total to process */}
                    <div className="flex items-center justify-between px-0.5 mb-3.5">
                      <span className="text-[14px] font-normal text-[#64748B]">
                        Total to process
                      </span>
                      <span className="text-[14px] font-semibold text-[#0F172A]">
                        {formatCurrency(totalPendingAmount).replace(/\.00$/, "")}
                      </span>
                    </div>

                    {/* Action Button */}
                    <button
                      type="button"
                      onClick={handleTakePayoutAction}
                      className="w-full py-3 bg-[#009A60] hover:bg-[#008754] text-white font-medium text-[14px] rounded-xl transition-all shadow-md shadow-[#009A60]/20 flex items-center justify-center gap-2 cursor-pointer active:scale-[0.99]"
                    >
                      <span>Review &amp; process payouts</span>
                      <svg className="w-3.5 h-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                        <path d="M5 12h14" />
                        <path d="m12 5 7 7-7 7" />
                      </svg>
                    </button>
                  </div>
                </div>
              )}

              {/* Notifications List Content */}
              {(displayedNotifications.length > 0 || (!isSuperAdmin || pendingWithdrawals.length === 0)) && (
                <div className={cn("max-h-[300px] overflow-y-auto divide-y divide-[#E1EFE5]/60", isSuperAdmin && pendingWithdrawals.length > 0 && displayedNotifications.length > 0 && "border-t border-[#E1EFE5]")}>
                  {displayedNotifications.length === 0 && pendingWithdrawals.length === 0 ? (
                    <div className="py-12 px-4 text-center">
                      <div className="w-10 h-10 rounded-xl bg-[#E8F5ED] text-[#009A60] flex items-center justify-center mx-auto mb-2.5">
                        <SolidBell className="w-5 h-5" />
                      </div>
                      <p className="text-xs font-bold text-[#0F172A]">No notifications</p>
                      <p className="text-[11px] font-medium text-[#94A3B8] mt-0.5">
                        You&apos;re all caught up! Real-time alerts will appear here.
                      </p>
                    </div>
                  ) : (
                    displayedNotifications.map((notif) => {
                      const isFriend = (notif.type as string) === "FRIEND_REQUEST" || (notif as any).data?.type === "FRIEND_REQUEST";
                      return (
                        <div
                          key={notif.id}
                          onClick={() => handleNotificationClick(notif)}
                          className={cn(
                            "p-3.5 flex items-start gap-3 transition-colors cursor-pointer hover:bg-[#F8FBF9] text-left",
                            !notif.isRead && "bg-[#F5FAF6]"
                          )}
                        >
                          {getNotificationIcon(notif.type)}
                          <div className={cn("flex-1 min-w-0 transition-opacity duration-200", notif.isRead && !isFriend && "opacity-60")}>
                            <div className="flex items-center justify-between gap-1 mb-0.5">
                              <p
                                className={cn(
                                  "text-xs leading-snug truncate",
                                  !notif.isRead ? "font-bold text-[#0F172A]" : "font-semibold text-[#64748B]"
                                )}
                              >
                                {notif.title}
                              </p>
                              <span className="text-[10px] font-medium text-[#94A3B8] whitespace-nowrap shrink-0">
                                {formatTimestamp(notif.createdAt)}
                              </span>
                            </div>
                            <p className="text-[11px] font-medium text-[#64748B] leading-normal line-clamp-2">
                              {notif.body}
                            </p>
                          </div>
                          {!notif.isRead && (
                            <span className="w-2 h-2 rounded-full bg-[#009A60] shrink-0 mt-1.5" />
                          )}
                        </div>
                      );
                    })
                  )}
                </div>
              )}
            </>
          )}

          {/* Footer View All Link */}
          <div className="border-t border-[#E1EFE5] bg-white px-4 py-3 text-center">
            <button
              type="button"
              onClick={() => {
                setIsOpen(false);
                router.push(notificationsUrl);
              }}
              className="w-full py-1.5 text-[14px] font-medium text-[#009A60] hover:text-[#008754] rounded-xl transition-colors flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <span>View all notifications</span>
              <ExternalLink className="w-3.5 h-3.5 text-[#009A60]" />
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
