"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import { Search, ArrowUpRight, Bell } from "lucide-react";
import { usePathname } from "next/navigation";
import { useAuth } from "@/lib/auth/AuthContext";
import { NotificationDropdown } from "@/components/notifications/NotificationDropdown";
import { getClubWallet } from "@/lib/api/withdrawals";

export function TopNav() {
  const { user } = useAuth();
  const pathname = usePathname();
  const isOrganizerAdmin = user?.role === "CLUB_ADMIN";
  const isOrganizer = isOrganizerAdmin || user?.role === "MANAGER" || pathname.startsWith("/organizer-admin");
  const isDashboard = pathname === "/organizer-admin/dashboard" || pathname === "/organizer-admin";
  const showWithdrawButton = isOrganizer && isDashboard;

  const [walletBalance, setWalletBalance] = useState<number | null>(null);

  useEffect(() => {
    if (showWithdrawButton) {
      getClubWallet()
        .then((wallet) => {
          const bal = Number(wallet?.availableBalance ?? wallet?.balance ?? 0);
          setWalletBalance(bal);
        })
        .catch(() => {
          setWalletBalance(0);
        });
    }
  }, [showWithdrawButton, user?.clubId]);

  const hasFunds = (walletBalance ?? 0) > 0;

  const { breadcrumb, pageTitle } = (() => {
    if (pathname.startsWith("/organizer-admin")) {
      if (pathname === "/organizer-admin/dashboard") {
        return { breadcrumb: "ORGANIZER / OVERVIEW", pageTitle: "Dashboard" };
      }
      if (pathname === "/organizer-admin/users") {
        return { breadcrumb: "ORGANIZER / USERS", pageTitle: "Users" };
      }
      if (pathname.startsWith("/organizer-admin/users/")) {
        return { breadcrumb: "ORGANIZER / USERS", pageTitle: "User Details" };
      }
      if (pathname === "/organizer-admin/tournaments") {
        return { breadcrumb: "ORGANIZER / TOURNAMENTS", pageTitle: "Tournaments" };
      }
      if (pathname.startsWith("/organizer-admin/tournaments/")) {
        return { breadcrumb: "ORGANIZER / TOURNAMENTS", pageTitle: "Registrations" };
      }
      if (pathname === "/organizer-admin/leaderboard") {
        return { breadcrumb: "ORGANIZER / LEADERBOARD", pageTitle: "Leaderboard" };
      }
      if (pathname.startsWith("/organizer-admin/leaderboard/")) {
        return { breadcrumb: "ORGANIZER / LEADERBOARD", pageTitle: "Tournament Leaderboard" };
      }
      if (pathname === "/organizer-admin/payments/withdrawals") {
        return { breadcrumb: "ORGANIZER / PAYMENTS", pageTitle: "Withdrawals" };
      }
      if (pathname === "/organizer-admin/payments/transactions") {
        return { breadcrumb: "ORGANIZER / PAYMENTS", pageTitle: "Transactions" };
      }
      if (pathname === "/organizer-admin/payments" || pathname.startsWith("/organizer-admin/payments/")) {
        return { breadcrumb: "ORGANIZER / PAYMENTS", pageTitle: "Payments" };
      }
      if (pathname === "/organizer-admin/reports") {
        return { breadcrumb: "ORGANIZER / REPORTS", pageTitle: "Reports" };
      }
      if (pathname === "/organizer-admin/handicaps") {
        return { breadcrumb: "ORGANIZER / HANDICAPS", pageTitle: "Handicaps" };
      }
      if (pathname === "/organizer-admin/notifications") {
        return { breadcrumb: "ORGANIZER / NOTIFICATIONS", pageTitle: "Notifications" };
      }
      if (pathname === "/organizer-admin/settings") {
        return { breadcrumb: "ORGANIZER / SETTINGS", pageTitle: "Settings" };
      }
      return { breadcrumb: "ORGANIZER / OVERVIEW", pageTitle: "Dashboard" };
    }

    if (pathname === "/" || pathname === "/super-admin/dashboard") {
      return { breadcrumb: "ADMIN / OVERVIEW", pageTitle: "Dashboard" };
    }
    if (pathname === "/super-admin/users/players/reports") {
      return { breadcrumb: "ADMIN / USERS", pageTitle: "Player Reports" };
    }
    if (pathname === "/super-admin/users/players") {
      return { breadcrumb: "ADMIN / USERS", pageTitle: "Players" };
    }
    if (pathname === "/super-admin/users/organizers") {
      return { breadcrumb: "ADMIN / USERS", pageTitle: "Organizers" };
    }
    if (pathname === "/super-admin/users") {
      return { breadcrumb: "ADMIN / USERS", pageTitle: "Users" };
    }
    if (pathname.startsWith("/super-admin/users/")) {
      return { breadcrumb: "ADMIN / USERS", pageTitle: "User Details" };
    }
    if (pathname === "/super-admin/golf-courses") {
      return { breadcrumb: "CATALOGUE / GOLF COURSES", pageTitle: "Golf Courses" };
    }
    if (pathname.startsWith("/super-admin/golf-courses/")) {
      return { breadcrumb: "CATALOGUE / GOLF COURSES", pageTitle: "Course Details" };
    }
    if (pathname === "/super-admin/subscriptions/plans") {
      return { breadcrumb: "ADMIN / SUBSCRIPTIONS", pageTitle: "Subscription Plans" };
    }
    if (pathname === "/super-admin/subscriptions/organizers") {
      return { breadcrumb: "ADMIN / SUBSCRIPTIONS", pageTitle: "Subscribed Organizers" };
    }
    if (pathname === "/super-admin/subscriptions/players") {
      return { breadcrumb: "ADMIN / SUBSCRIPTIONS", pageTitle: "Subscribed Players" };
    }
    if (pathname === "/super-admin/subscriptions") {
      return { breadcrumb: "ADMIN / SUBSCRIPTIONS", pageTitle: "Subscriptions" };
    }
    if (pathname === "/super-admin/tournaments") {
      return { breadcrumb: "ADMIN / TOURNAMENTS", pageTitle: "Tournaments" };
    }
    if (pathname.startsWith("/super-admin/tournaments/")) {
      return { breadcrumb: "ADMIN / TOURNAMENTS", pageTitle: "Registrations" };
    }
    if (pathname === "/super-admin/leaderboard") {
      return { breadcrumb: "ADMIN / LEADERBOARD", pageTitle: "Leaderboard" };
    }
    if (pathname.startsWith("/super-admin/leaderboard/")) {
      return { breadcrumb: "ADMIN / LEADERBOARD", pageTitle: "Tournament Leaderboard" };
    }
    if (pathname === "/super-admin/payments/withdrawals") {
      return { breadcrumb: "ADMIN / PAYMENTS", pageTitle: "Withdrawals" };
    }
    if (pathname === "/super-admin/payments/transactions") {
      return { breadcrumb: "ADMIN / PAYMENTS", pageTitle: "Transactions" };
    }
    if (pathname === "/super-admin/payments") {
      return { breadcrumb: "ADMIN / PAYMENTS", pageTitle: "Payments" };
    }
    if (pathname === "/super-admin/analytics") {
      return { breadcrumb: "ADMIN / ANALYTICS", pageTitle: "Analytics" };
    }
    if (pathname === "/super-admin/notifications") {
      return { breadcrumb: "ADMIN / NOTIFICATIONS", pageTitle: "Notifications" };
    }
    if (pathname === "/super-admin/system") {
      return { breadcrumb: "PLATFORM / SYSTEM", pageTitle: "System" };
    }
    if (pathname === "/super-admin/settings") {
      return { breadcrumb: "PLATFORM / SETTINGS", pageTitle: "Settings" };
    }

    return { breadcrumb: "ADMIN / OVERVIEW", pageTitle: "Dashboard" };
  })();

  return (
    <header className="sticky top-0 z-30 bg-white/85 backdrop-blur-xl border-b border-[#E1EFE5] h-20 px-6 lg:px-10 flex items-center justify-between shrink-0 select-none">
      <div className="flex flex-col">
        <div className="text-[10px] font-bold uppercase tracking-widest text-[#94A3B8] mb-0.5">
          {breadcrumb}
        </div>
        <h1 className="text-xl font-extrabold text-[#0F172A] tracking-tight">
          {pageTitle}
        </h1>
      </div>

      <div className="flex items-center gap-3.5">
        <div className="relative hidden md:flex items-center">
          <Search className="w-4 h-4 text-[#94A3B8] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            placeholder="Search anything here..."
            className="h-10 w-64 lg:w-72 pl-9 pr-4 rounded-xl bg-[#F4F7F5] border border-[#E1EFE5] shadow-2xs text-sm font-medium text-[#0F172A] placeholder:text-[#94A3B8] focus:outline-hidden focus:border-[#009A60] focus:ring-2 focus:ring-[#009A60]/20"
          />
        </div>

        {showWithdrawButton && (
          hasFunds ? (
            <Link
              href="/organizer-admin/payments/withdrawals?action=withdraw"
              className="h-10 px-4 rounded-xl bg-[#009A60] hover:bg-[#008754] text-white text-xs font-bold flex items-center gap-2 shadow-lg shadow-[#009A60]/25 transition-colors no-underline cursor-pointer"
            >
              <ArrowUpRight className="w-4 h-4 text-white shrink-0" />
              <span>Withdraw</span>
            </Link>
          ) : (
            <button
              type="button"
              disabled
              aria-disabled="true"
              title="Insufficient funds: Your account has no withdrawable balance"
              className="h-10 px-4 rounded-xl bg-zinc-100 text-zinc-400 border border-zinc-200 text-xs font-bold flex items-center gap-2 cursor-not-allowed select-none opacity-80 shadow-2xs"
            >
              <ArrowUpRight className="w-4 h-4 text-zinc-400 shrink-0" />
              <span>Withdraw</span>
            </button>
          )
        )}

        <NotificationDropdown />
      </div>
    </header>
  );
}
