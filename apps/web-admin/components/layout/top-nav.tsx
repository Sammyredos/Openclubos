"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import { Search, ArrowUpRight } from "lucide-react";
import { usePathname } from "next/navigation";
import { useAuth } from "@/lib/auth/AuthContext";
import { NotificationDropdown } from "@/components/notifications/NotificationDropdown";
import { getClubWallet } from "@/lib/api/withdrawals";
import { getTournament } from "@/lib/api/tournaments";

type BreadcrumbSegment = {
  label: string;
  href?: string;
};

export function TopNav() {
  const { user } = useAuth();
  const pathname = usePathname();
  const isOrganizerAdmin = user?.role === "CLUB_ADMIN";
  const isOrganizer = isOrganizerAdmin || user?.role === "MANAGER" || pathname.startsWith("/organizer-admin");
  const isWizardSubpage = pathname.endsWith("/create") || pathname.endsWith("/edit");
  const showWithdrawButton = isOrganizer && pathname.startsWith("/organizer-admin") && !isWizardSubpage;

  const [walletBalance, setWalletBalance] = useState<number | null>(null);
  const [dynamicTournamentName, setDynamicTournamentName] = useState<string | null>(null);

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

  // Resolve tournament ID from pathname for dynamic breadcrumb (e.g. ADMIN / TOURNAMENTS / CLUB 19 TOURNAMENT 2)
  useEffect(() => {
    const match = pathname.match(/^\/(?:super-admin|organizer-admin)\/(?:tournaments|leaderboard)\/([^/]+)/);
    const entityId = match?.[1];

    if (!entityId || entityId === "create") {
      setDynamicTournamentName(null);
      return;
    }

    const cacheKey = `openclub_breadcrumb_tournament_${entityId}`;
    const cached = typeof window !== "undefined" ? sessionStorage.getItem(cacheKey) : null;
    if (cached) {
      setDynamicTournamentName(cached);
    }

    let cancelled = false;
    getTournament(entityId)
      .then((t) => {
        if (!cancelled && t?.name) {
          setDynamicTournamentName(t.name);
          try {
            sessionStorage.setItem(cacheKey, t.name);
          } catch { }
        }
      })
      .catch(() => { });

    const handleCustomBreadcrumb = (e: Event) => {
      const detail = (e as CustomEvent<{ id?: string; name?: string }>).detail;
      if (detail?.id === entityId && detail?.name) {
        setDynamicTournamentName(detail.name);
        try {
          sessionStorage.setItem(cacheKey, detail.name);
        } catch { }
      }
    };

    window.addEventListener("openclub:breadcrumb-tournament", handleCustomBreadcrumb);
    return () => {
      cancelled = true;
      window.removeEventListener("openclub:breadcrumb-tournament", handleCustomBreadcrumb);
    };
  }, [pathname]);

  const hasFunds = (walletBalance ?? 0) > 0;

  const { segments, pageTitle } = (() => {
    if (pathname.startsWith("/organizer-admin")) {
      const root: BreadcrumbSegment = { label: "ORGANIZER", href: "/organizer-admin/dashboard" };
      if (pathname === "/organizer-admin/dashboard") {
        return { segments: [root, { label: "OVERVIEW" }], pageTitle: "Dashboard" };
      }
      if (pathname === "/organizer-admin/users") {
        return { segments: [root, { label: "USERS" }], pageTitle: "Users" };
      }
      if (pathname.startsWith("/organizer-admin/users/")) {
        return {
          segments: [root, { label: "USERS", href: "/organizer-admin/users" }, { label: "DETAILS" }],
          pageTitle: "User Details",
        };
      }
      if (pathname === "/organizer-admin/tournaments") {
        return { segments: [root, { label: "TOURNAMENTS" }], pageTitle: "Tournaments" };
      }
      if (pathname === "/organizer-admin/coaching" || pathname.startsWith("/organizer-admin/coaching/")) {
        return { segments: [root, { label: "PRO COACHING" }], pageTitle: "Pro Coaching" };
      }
      if (pathname === "/organizer-admin/tournaments/create") {
        return {
          segments: [root, { label: "TOURNAMENTS", href: "/organizer-admin/tournaments" }, { label: "CREATE" }],
          pageTitle: "Create Tournament",
        };
      }
      if (pathname.startsWith("/organizer-admin/tournaments/") && pathname.endsWith("/edit")) {
        const items: BreadcrumbSegment[] = [root, { label: "TOURNAMENTS", href: "/organizer-admin/tournaments" }];
        if (dynamicTournamentName) items.push({ label: dynamicTournamentName.toUpperCase() });
        items.push({ label: "EDIT" });
        return { segments: items, pageTitle: "Edit Tournament" };
      }
      if (pathname.startsWith("/organizer-admin/tournaments/")) {
        const items: BreadcrumbSegment[] = [root, { label: "TOURNAMENTS", href: "/organizer-admin/tournaments" }];
        if (dynamicTournamentName) items.push({ label: dynamicTournamentName.toUpperCase() });
        return { segments: items, pageTitle: "Registrations" };
      }
      if (pathname === "/organizer-admin/leaderboard") {
        return { segments: [root, { label: "LEADERBOARD" }], pageTitle: "Leaderboard" };
      }
      if (pathname.startsWith("/organizer-admin/leaderboard/")) {
        const items: BreadcrumbSegment[] = [root, { label: "LEADERBOARD", href: "/organizer-admin/leaderboard" }];
        if (dynamicTournamentName) items.push({ label: dynamicTournamentName.toUpperCase() });
        return { segments: items, pageTitle: "Tournament Leaderboard" };
      }
      if (pathname === "/organizer-admin/payments/withdrawals") {
        return { segments: [root, { label: "PAYMENTS", href: "/organizer-admin/payments" }, { label: "PAYOUTS" }], pageTitle: "Payouts" };
      }
      if (pathname === "/organizer-admin/payments/transactions") {
        return { segments: [root, { label: "PAYMENTS", href: "/organizer-admin/payments" }, { label: "TRANSACTIONS" }], pageTitle: "Transactions" };
      }
      if (pathname === "/organizer-admin/payments" || pathname.startsWith("/organizer-admin/payments/")) {
        return { segments: [root, { label: "PAYMENTS" }], pageTitle: "Payments" };
      }
      if (pathname === "/organizer-admin/reports") {
        return { segments: [root, { label: "REPORTS" }], pageTitle: "Reports" };
      }
      if (pathname === "/organizer-admin/analytics") {
        return { segments: [root, { label: "ANALYTICS" }], pageTitle: "Analytics" };
      }
      if (pathname === "/organizer-admin/handicaps") {
        return { segments: [root, { label: "HANDICAPS" }], pageTitle: "Handicaps" };
      }
      if (pathname === "/organizer-admin/notifications") {
        return { segments: [root, { label: "NOTIFICATIONS" }], pageTitle: "Notifications" };
      }
      if (pathname === "/organizer-admin/settings") {
        return { segments: [root, { label: "SETTINGS" }], pageTitle: "Settings" };
      }
      return { segments: [root, { label: "OVERVIEW" }], pageTitle: "Dashboard" };
    }

    const adminRoot: BreadcrumbSegment = { label: "ADMIN", href: "/super-admin/dashboard" };
    if (pathname === "/" || pathname === "/super-admin/dashboard") {
      return { segments: [adminRoot, { label: "OVERVIEW" }], pageTitle: "Dashboard" };
    }
    if (pathname === "/super-admin/users/players/reports") {
      return { segments: [adminRoot, { label: "PLAYER REPORTS" }], pageTitle: "Player Reports" };
    }
    if (pathname === "/super-admin/users/players") {
      return { segments: [adminRoot, { label: "USERS", href: "/super-admin/users" }, { label: "PLAYERS" }], pageTitle: "Players" };
    }
    if (pathname === "/super-admin/users/organizers") {
      return { segments: [adminRoot, { label: "USERS", href: "/super-admin/users" }, { label: "ORGANIZERS" }], pageTitle: "Organizers" };
    }
    if (pathname === "/super-admin/users") {
      return { segments: [adminRoot, { label: "USERS" }], pageTitle: "Users" };
    }
    if (pathname.startsWith("/super-admin/users/")) {
      return { segments: [adminRoot, { label: "USERS", href: "/super-admin/users" }, { label: "DETAILS" }], pageTitle: "User Details" };
    }
    if (pathname === "/super-admin/golf-courses") {
      return { segments: [{ label: "CATALOGUE", href: "/super-admin/golf-courses" }, { label: "GOLF COURSES" }], pageTitle: "Golf Courses" };
    }
    if (pathname.startsWith("/super-admin/golf-courses/")) {
      return { segments: [{ label: "CATALOGUE", href: "/super-admin/golf-courses" }, { label: "GOLF COURSES", href: "/super-admin/golf-courses" }, { label: "DETAILS" }], pageTitle: "Course Details" };
    }
    if (pathname === "/super-admin/subscriptions/plans") {
      return { segments: [adminRoot, { label: "SUBSCRIPTIONS", href: "/super-admin/subscriptions" }, { label: "PLANS" }], pageTitle: "Subscription Plans" };
    }
    if (pathname === "/super-admin/subscriptions/organizers") {
      return { segments: [adminRoot, { label: "SUBSCRIPTIONS", href: "/super-admin/subscriptions" }, { label: "ORGANIZERS" }], pageTitle: "Subscribed Organizers" };
    }
    if (pathname === "/super-admin/subscriptions/players") {
      return { segments: [adminRoot, { label: "SUBSCRIPTIONS", href: "/super-admin/subscriptions" }, { label: "PLAYERS" }], pageTitle: "Subscribed Players" };
    }
    if (pathname === "/super-admin/subscriptions") {
      return { segments: [adminRoot, { label: "SUBSCRIPTIONS" }], pageTitle: "Subscriptions" };
    }
    if (pathname === "/super-admin/tournaments") {
      return { segments: [adminRoot, { label: "TOURNAMENTS" }], pageTitle: "Tournaments" };
    }
    if (pathname === "/super-admin/coaching" || pathname.startsWith("/super-admin/coaching/")) {
      return { segments: [adminRoot, { label: "PRO COACHING" }], pageTitle: "Pro Coaching" };
    }
    if (pathname === "/organizer-admin/club-players" || pathname.startsWith("/organizer-admin/club-players/")) {
      return { segments: [adminRoot, { label: "CLUB PLAYERS" }], pageTitle: "Club Players" };
    }
    if (pathname === "/super-admin/system" || pathname.startsWith("/super-admin/system/")) {
      return { segments: [adminRoot, { label: "PLATFORM HEALTH" }], pageTitle: "Platform Health" };
    }
    if (pathname === "/super-admin/spotlight-ads/create") {
      return {
        segments: [
          adminRoot,
          { label: "SPOTLIGHT ADS", href: "/super-admin/spotlight-ads" },
          { label: "CREATE" },
        ],
        pageTitle: "Create Spotlight Ad",
      };
    }
    if (pathname.startsWith("/super-admin/spotlight-ads/") && pathname.endsWith("/edit")) {
      return {
        segments: [
          adminRoot,
          { label: "SPOTLIGHT ADS", href: "/super-admin/spotlight-ads" },
          { label: "EDIT" },
        ],
        pageTitle: "Edit Spotlight Ad",
      };
    }
    if (pathname === "/super-admin/spotlight-ads" || pathname.startsWith("/super-admin/spotlight-ads/")) {
      return { segments: [adminRoot, { label: "SPOTLIGHT ADS" }], pageTitle: "Spotlight Ads" };
    }
    if (pathname === "/super-admin/tournaments/create") {
      return {
        segments: [adminRoot, { label: "TOURNAMENTS", href: "/super-admin/tournaments" }, { label: "CREATE" }],
        pageTitle: "Create Tournament",
      };
    }
    if (pathname.startsWith("/super-admin/tournaments/") && pathname.endsWith("/edit")) {
      const items: BreadcrumbSegment[] = [adminRoot, { label: "TOURNAMENTS", href: "/super-admin/tournaments" }];
      if (dynamicTournamentName) items.push({ label: dynamicTournamentName.toUpperCase() });
      items.push({ label: "EDIT" });
      return { segments: items, pageTitle: "Edit Tournament" };
    }
    if (pathname.startsWith("/super-admin/tournaments/")) {
      const items: BreadcrumbSegment[] = [adminRoot, { label: "TOURNAMENTS", href: "/super-admin/tournaments" }];
      if (dynamicTournamentName) items.push({ label: dynamicTournamentName.toUpperCase() });
      return { segments: items, pageTitle: "Registrations" };
    }
    if (pathname === "/super-admin/leaderboard") {
      return { segments: [adminRoot, { label: "LEADERBOARD" }], pageTitle: "Leaderboard" };
    }
    if (pathname.startsWith("/super-admin/leaderboard/")) {
      const items: BreadcrumbSegment[] = [adminRoot, { label: "LEADERBOARD", href: "/super-admin/leaderboard" }];
      if (dynamicTournamentName) items.push({ label: dynamicTournamentName.toUpperCase() });
      return { segments: items, pageTitle: "Tournament Leaderboard" };
    }
    if (pathname === "/super-admin/payments/withdrawals") {
      return { segments: [adminRoot, { label: "PAYMENTS", href: "/super-admin/payments" }, { label: "PAYOUTS" }], pageTitle: "Payouts" };
    }
    if (pathname === "/super-admin/payments/transactions") {
      return { segments: [adminRoot, { label: "PAYMENTS", href: "/super-admin/payments" }, { label: "TRANSACTIONS" }], pageTitle: "Transactions" };
    }
    if (pathname === "/super-admin/payments") {
      return { segments: [adminRoot, { label: "PAYMENTS" }], pageTitle: "Payments" };
    }
    if (pathname === "/super-admin/analytics") {
      return { segments: [adminRoot, { label: "ANALYTICS" }], pageTitle: "Analytics" };
    }
    if (pathname === "/super-admin/notifications") {
      return { segments: [adminRoot, { label: "NOTIFICATIONS" }], pageTitle: "Notifications" };
    }
    if (pathname === "/super-admin/system") {
      return { segments: [{ label: "PLATFORM", href: "/super-admin/system" }, { label: "SYSTEM" }], pageTitle: "System" };
    }
    if (pathname === "/super-admin/settings") {
      return { segments: [{ label: "PLATFORM", href: "/super-admin/settings" }, { label: "SETTINGS" }], pageTitle: "Settings" };
    }

    return { segments: [adminRoot, { label: "OVERVIEW" }], pageTitle: "Dashboard" };
  })();

  return (
    <header className="sticky top-0 z-30 bg-white/85 backdrop-blur-xl border-b border-[#E1EFE5] h-20 px-6 lg:px-10 flex items-center justify-between shrink-0 select-none">
      <div className="flex flex-col min-w-0">
        <nav aria-label="Breadcrumb" className="flex items-center flex-wrap gap-1.5 text-[11px] font-medium uppercase tracking-[0.14em] text-[#94A3B8] mb-0.5">
          {segments.map((seg, idx) => (
            <span key={idx} className="inline-flex items-center gap-1.5 min-w-0">
              {idx > 0 && <span className="text-[#94A3B8]/80">/</span>}
              {seg.href && idx < segments.length - 1 ? (
                <Link
                  href={seg.href}
                  className="text-[#94A3B8] hover:text-[#009A60] transition-colors no-underline truncate max-w-[240px]"
                >
                  {seg.label}
                </Link>
              ) : (
                <span className="text-[#94A3B8] truncate max-w-[280px]">{seg.label}</span>
              )}
            </span>
          ))}
        </nav>
        <h1 className="text-[20px] font-semibold text-[#0F172A]">
          {pageTitle}
        </h1>
      </div>

      <div className="flex items-center gap-3.5">
        <div className="relative hidden md:flex items-center">
          <Search className="w-4 h-4 text-[#94A3B8] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            placeholder="Search anything here..."
            className="h-10 w-64 lg:w-72 pl-9 pr-4 rounded-xl bg-[#F5F7F6] border border-[#E8ECEA] shadow-2xs text-[15px] font-normal text-[#334155] placeholder:text-[#94A3B8] transition-all focus:outline-none focus:bg-[#F5F7F6] focus:border-[#E8ECEA] focus:ring-[3px] focus:ring-[#12A862]/25"
          />
        </div>

        {showWithdrawButton && (
          hasFunds ? (
            <Link
              href="/organizer-admin/payments/withdrawals?action=withdraw"
              className="h-10 px-4 rounded-xl bg-[#009A60] hover:bg-[#008754] text-white text-[14px] font-medium flex items-center gap-2 shadow-lg shadow-[#009A60]/25 transition-colors no-underline cursor-pointer"
            >
              <ArrowUpRight className="w-4 h-4 text-white shrink-0" />
              <span>Request Payout</span>
            </Link>
          ) : (
            <button
              type="button"
              disabled
              aria-disabled="true"
              title="Insufficient funds: Your account has no payout balance"
              className="h-10 px-4 rounded-xl bg-zinc-100 text-zinc-400 border border-zinc-200 text-[14px] font-medium flex items-center gap-2 cursor-not-allowed select-none opacity-80 shadow-2xs"
            >
              <ArrowUpRight className="w-4 h-4 text-zinc-400 shrink-0" />
              <span>Request Payout</span>
            </button>
          )
        )}

        <NotificationDropdown />
      </div>
    </header>
  );
}
