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
  } catch {}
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

      const unreadDbItems = (notifRes.items || []).filter((n) => !n.isRead);
      const unreadLiveAlerts = getStoredLiveAlerts().filter((n) => !n.isRead);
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

  // Periodic real-time background sync every 8 seconds
  useEffect(() => {
    if (!user) return;
    fetchAllData(true);
    const interval = setInterval(() => fetchAllData(false), 8000);
    return () => clearInterval(interval);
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
      await markAllNotificationsAsRead().catch(() => {});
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
      markNotificationAsRead(notif.id).catch(() => {});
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

  return (
    <div className="relative" ref={dropdownRef}>
      <button
        type="button"
        onClick={() => setIsOpen((prev) => !prev)}
        aria-label="Open notifications"
        className={cn(
          "relative w-10 h-10 rounded-xl border bg-white hover:bg-slate-50 flex items-center justify-center transition-colors focus:outline-none focus:ring-2 focus:ring-emerald-500/20 cursor-pointer shadow-sm",
          pendingWithdrawalCount > 0 && isSuperAdmin
            ? "border-amber-400 text-amber-700 bg-amber-50/40"
            : "border-[#e1efe5] text-zinc-700"
        )}
      >
        <SolidBell className={cn("w-5 h-5 fill-current", pendingWithdrawalCount > 0 && isSuperAdmin ? "text-amber-700" : "text-[#15803D]")} />
        {totalCombinedBadge > 0 && (
          <span
            className={cn(
              "absolute -top-1.5 -right-1.5 flex h-5 min-w-[20px] items-center justify-center rounded-full px-1 text-[11px] font-bold text-white shadow-xs animate-in zoom-in-50",
              pendingWithdrawalCount > 0 && isSuperAdmin ? "bg-amber-600" : "bg-[#15803D]"
            )}
          >
            {totalCombinedBadge > 99 ? "99+" : totalCombinedBadge}
          </span>
        )}
      </button>

        {/* Dropdown Menu */}
        {isOpen && (
          <div className="absolute right-0 mt-2 w-80 sm:w-96 rounded-2xl border border-[#e1efe5] bg-white shadow-xl z-50 overflow-hidden animate-in fade-in-0 zoom-in-95 duration-150">
            {/* Header */}
            <div className="flex items-center justify-between px-4 py-3 border-b border-[#e1efe5] bg-[#f5faf6]">
              <div className="flex items-center gap-2">
                <h3 className="text-sm font-semibold text-zinc-900">Notifications</h3>
                {totalCombinedBadge > 0 && (
                  <span
                    className={cn(
                      "px-2 py-0.5 text-[11px] font-semibold rounded-full",
                      pendingWithdrawalCount > 0 && isSuperAdmin
                        ? "bg-amber-100 text-amber-800"
                        : "bg-emerald-100 text-[#15803D]"
                    )}
                  >
                    {totalCombinedBadge} new
                  </span>
                )}
              </div>
              {unreadCount > 0 && (
                <button
                  type="button"
                  onClick={handleMarkAllRead}
                  disabled={isMarkingAll}
                  className="text-xs text-[#15803D] hover:text-[#116731] font-medium transition-colors flex items-center gap-1 cursor-pointer disabled:opacity-50"
                >
                  {isMarkingAll ? (
                    <Loader2 className="w-3 h-3 animate-spin" />
                  ) : (
                    <CheckCheck className="w-3.5 h-3.5" />
                  )}
                  Mark all read
                </button>
              )}
            </div>

            {/* Pinned Pending Payout Alert in Dropdown for Super Admin */}
            {isSuperAdmin && pendingWithdrawals.length > 0 && (
              <div className="p-3 bg-[#fcfaf5] border-b border-[#FDE68A]/50">
                <div className="bg-[#FFFDF7] border border-[#FDE68A]/80 rounded-[20px] p-4 shadow-xs">
                  {/* Header */}
                  <div className="flex items-center justify-between gap-2 mb-3.5">
                    <div className="flex items-center gap-2.5">
                      <div className="w-10 h-10 rounded-[14px] bg-[#FDEEDC] flex items-center justify-center shrink-0 shadow-2xs">
                        <svg
                          className="w-5 h-5 text-[#B45309]"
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
                        <span className="text-[13px] font-bold text-slate-900 uppercase tracking-wide leading-tight">
                          PENDING PAYOUTS
                        </span>
                        <span className="text-xs text-[#B45309] font-normal leading-tight mt-0.5">
                          Awaiting your approval
                        </span>
                      </div>
                    </div>
                    <span className="text-[11px] font-semibold text-[#92400E] bg-white border border-[#FCD34D] px-2.5 py-0.5 rounded-full shadow-2xs whitespace-nowrap">
                      {pendingWithdrawalCount} Action(s)
                    </span>
                  </div>

                  {/* List of Pending Payout Items */}
                  <div className="space-y-2 mb-3.5">
                    {pendingWithdrawals.slice(0, 2).map((w, index) => (
                      <div
                        key={w.id}
                        className="bg-white rounded-xl px-4 py-3 flex items-center justify-between border border-amber-100/50 shadow-2xs"
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          {w.club?.logo ? (
                            <img
                              src={w.club.logo}
                              alt={w.club?.name || "Club"}
                              className="w-7 h-7 rounded-lg object-cover shrink-0 border border-slate-200"
                            />
                          ) : (
                            <div
                              className={cn(
                                "w-7 h-7 rounded-lg flex items-center justify-center shrink-0",
                                index % 2 === 0
                                  ? "bg-[#ECFDF5] text-[#059669]"
                                  : "bg-[#F1F5F9] text-[#64748B]"
                              )}
                            >
                              {index % 2 === 0 ? (
                                <MapPin className="w-3.5 h-3.5 fill-current" />
                              ) : (
                                <TreePine className="w-3.5 h-3.5 fill-current" />
                              )}
                            </div>
                          )}
                          <span className="text-xs font-semibold text-slate-900 truncate max-w-[150px] sm:max-w-[170px]">
                            {w.club?.name || "Organizer"}
                          </span>
                        </div>
                        <span className="text-xs font-bold text-slate-900 shrink-0 ml-2">
                          {formatCurrency(w.amount).replace(/\.00$/, "")}
                        </span>
                      </div>
                    ))}
                  </div>

                  {/* Action Button */}
                  <button
                    type="button"
                    onClick={handleTakePayoutAction}
                    className="w-full py-2.5 bg-[#F59E0B] hover:bg-[#D97706] text-white font-semibold text-xs sm:text-[13px] rounded-xl transition-all shadow-xs flex items-center justify-center gap-1.5 cursor-pointer active:scale-[0.99]"
                  >
                    Review & Process Payouts →
                  </button>
                </div>
              </div>
            )}

            {/* Notifications List Content */}
            <div className="max-h-[340px] overflow-y-auto divide-y divide-gray-100">
              {isLoading ? (
                <div className="py-12 flex flex-col items-center justify-center text-zinc-400 gap-2">
                  <Loader2 className="w-5 h-5 animate-spin text-[#15803D]" />
                  <span className="text-xs">Loading notifications...</span>
                </div>
              ) : displayedNotifications.length === 0 && pendingWithdrawals.length === 0 ? (
                <div className="py-12 px-4 text-center">
                  <div className="w-10 h-10 rounded-full bg-slate-100 text-slate-400 flex items-center justify-center mx-auto mb-2.5">
                    <Bell className="w-5 h-5" />
                  </div>
                  <p className="text-xs font-medium text-zinc-800">No notifications</p>
                  <p className="text-[11px] text-zinc-400 mt-0.5">
                    You're all caught up! Real-time alerts will appear here.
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
                      "p-3.5 flex items-start gap-3 transition-colors cursor-pointer hover:bg-slate-50/80 text-left",
                      !notif.isRead && "bg-emerald-50/30"
                    )}
                  >
                    {getNotificationIcon(notif.type)}
                    <div className={cn("flex-1 min-w-0 transition-opacity duration-200", notif.isRead && !isFriend && "opacity-60")}>
                      <div className="flex items-center justify-between gap-1 mb-0.5">
                        <p
                          className={cn(
                            "text-xs leading-snug truncate",
                            !notif.isRead ? "font-semibold text-zinc-900" : "font-medium text-zinc-800"
                          )}
                        >
                          {notif.title}
                        </p>
                        <span className="text-[10px] text-zinc-400 whitespace-nowrap shrink-0">
                          {formatTimestamp(notif.createdAt)}
                        </span>
                      </div>
                      <p className="text-[11px] text-zinc-600 leading-normal line-clamp-2">
                        {notif.body}
                      </p>
                    </div>
                    {!notif.isRead && (
                      <span className="w-2 h-2 rounded-full bg-[#15803D] shrink-0 mt-1.5" />
                    )}
                  </div>
                );
              })
              )}
            </div>

            {/* Footer View All Link with signature off-green styling */}
            <div className="border-t border-[#e1efe5] bg-[#f5faf6] p-2 text-center">
              <button
                type="button"
                onClick={() => {
                  setIsOpen(false);
                  router.push(notificationsUrl);
                }}
                className="w-full py-2 text-xs font-semibold text-[#15803D] hover:text-[#166534] hover:bg-[#eaf4ed] rounded-lg transition-colors flex items-center justify-center gap-1.5 cursor-pointer"
              >
                View all notifications
                <ExternalLink className="w-3.5 h-3.5 text-[#15803D]" />
              </button>
            </div>
          </div>
        )}
    </div>
  );
}
