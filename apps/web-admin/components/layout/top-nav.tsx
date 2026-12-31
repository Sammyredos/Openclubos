"use client";

import { useState, useEffect, useMemo, useRef } from "react";
import Link from "next/link";
import {
  Search,
  ArrowUpRight,
  X,
  Trophy,
  Users,
  Flag,
  LayoutGrid,
  Loader2,
} from "lucide-react";
import { usePathname, useRouter } from "next/navigation";
import { useAuth } from "@/lib/auth/AuthContext";
import { NotificationDropdown } from "@/components/notifications/NotificationDropdown";
import { SystemHealthDropdown } from "@/components/notifications/SystemHealthDropdown";
import { getClubWallet } from "@/lib/api/withdrawals";
import { getTournament } from "@/lib/api/tournaments";
import { getAuthToken } from "@/lib/api/auth";

const API_BASE = process.env.NEXT_PUBLIC_API_URL || "/api";

type GlobalSearchItem = {
  id: string;
  label: string;
  subtitle?: string;
  href: string;
  group: "Pages" | "Tournaments" | "Players & Users" | "Golf Courses";
};

const SUPER_ADMIN_PAGES: GlobalSearchItem[] = [
  { id: "p-dash", label: "Dashboard", subtitle: "Super Admin Overview", href: "/super-admin/dashboard", group: "Pages" },
  { id: "p-tours", label: "All Tournaments", subtitle: "Manage tournaments", href: "/super-admin/tournaments", group: "Pages" },
  { id: "p-new-tour", label: "Create Tournament", subtitle: "Launch a new tournament", href: "/super-admin/tournaments/create", group: "Pages" },
  { id: "p-lb", label: "Leaderboard", subtitle: "Live tournament leaderboards", href: "/super-admin/leaderboard", group: "Pages" },
  { id: "p-players", label: "Players", subtitle: "All registered golfers", href: "/super-admin/users/players", group: "Pages" },
  { id: "p-orgs", label: "Organizers", subtitle: "Clubs & organizer admins", href: "/super-admin/users/organizers", group: "Pages" },
  { id: "p-courses", label: "Golf Courses", subtitle: "Course catalog & holes", href: "/super-admin/golf-courses", group: "Pages" },
  { id: "p-coach", label: "Pro Coaching", subtitle: "Verified pros, plans & payouts", href: "/super-admin/coaching", group: "Pages" },
  { id: "p-ads", label: "Spotlight Ads", subtitle: "Sponsored campaigns", href: "/super-admin/spotlight-ads", group: "Pages" },
  { id: "p-pay", label: "Transactions", subtitle: "Payment history", href: "/super-admin/payments/transactions", group: "Pages" },
  { id: "p-wd", label: "Organizer Payouts", subtitle: "Club withdrawal requests", href: "/super-admin/payments/withdrawals", group: "Pages" },
  { id: "p-pro-wd", label: "Pro Payouts", subtitle: "Verified coach payout requests", href: "/super-admin/payments/pro-payouts", group: "Pages" },
  { id: "p-plans", label: "Subscription Plans", subtitle: "Pricing tiers", href: "/super-admin/subscriptions/plans", group: "Pages" },
  { id: "p-analytics", label: "Analytics", subtitle: "Platform metrics", href: "/super-admin/analytics", group: "Pages" },
  { id: "p-health", label: "Platform Health", subtitle: "System diagnostics & alerts", href: "/super-admin/system", group: "Pages" },
  { id: "p-notifs", label: "Notifications", subtitle: "System & user notifications", href: "/super-admin/notifications", group: "Pages" },
];

const ORGANIZER_PAGES: GlobalSearchItem[] = [
  { id: "o-dash", label: "Dashboard", subtitle: "Organizer Overview", href: "/organizer-admin/dashboard", group: "Pages" },
  { id: "o-tours", label: "Tournaments", subtitle: "Manage club tournaments", href: "/organizer-admin/tournaments", group: "Pages" },
  { id: "o-new-tour", label: "Create Tournament", subtitle: "Launch a new tournament", href: "/organizer-admin/tournaments/create", group: "Pages" },
  { id: "o-lb", label: "Leaderboard", subtitle: "Live club leaderboards", href: "/organizer-admin/leaderboard", group: "Pages" },
  { id: "o-club-players", label: "Club Players", subtitle: "Club roster & handicaps", href: "/organizer-admin/club-players", group: "Pages" },
  { id: "o-users", label: "Administrators", subtitle: "Club admins & managers", href: "/organizer-admin/users", group: "Pages" },
  { id: "o-spotlight", label: "Spotlight Ads", subtitle: "Sponsor upcoming tournaments", href: "/organizer-admin/spotlight-ads", group: "Pages" },
  { id: "o-reports", label: "Reports", subtitle: "Tournament & player reports", href: "/organizer-admin/reports", group: "Pages" },
  { id: "o-pay", label: "Transactions", subtitle: "Entry fee transactions", href: "/organizer-admin/payments/transactions", group: "Pages" },
  { id: "o-wd", label: "Payouts", subtitle: "Club wallet withdrawals", href: "/organizer-admin/payments/withdrawals", group: "Pages" },
  { id: "o-analytics", label: "Analytics", subtitle: "Club insights", href: "/organizer-admin/analytics", group: "Pages" },
  { id: "o-notifs", label: "Notifications", subtitle: "Club alerts", href: "/organizer-admin/notifications", group: "Pages" },
];

type BreadcrumbSegment = {
  label: string;
  href?: string;
};

export function TopNav() {
  const { user } = useAuth();
  const pathname = usePathname();
  const router = useRouter();
  const isSuperAdmin = user?.role === "SUPER_ADMIN" || pathname.startsWith("/super-admin");
  const isOrganizerAdmin = user?.role === "CLUB_ADMIN";
  const isOrganizer = isOrganizerAdmin || user?.role === "MANAGER" || pathname.startsWith("/organizer-admin");
  const isWizardSubpage = pathname.endsWith("/create") || pathname.endsWith("/edit");
  const showWithdrawButton = isOrganizer && pathname.startsWith("/organizer-admin") && !isWizardSubpage;
  const rolePrefix = isOrganizer && !pathname.startsWith("/super-admin") ? "organizer-admin" : "super-admin";

  const [walletBalance, setWalletBalance] = useState<number | null>(null);
  const [dynamicTournamentName, setDynamicTournamentName] = useState<string | null>(null);

  // Global TopNav Search State
  const [globalQuery, setGlobalQuery] = useState("");
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchingRemote, setSearchingRemote] = useState(false);
  const [remoteResults, setRemoteResults] = useState<GlobalSearchItem[]>([]);
  const [activeIndex, setActiveIndex] = useState(0);
  const searchBoxRef = useRef<HTMLDivElement>(null);
  const searchInputRef = useRef<HTMLInputElement>(null);
  const searchSeqRef = useRef(0);

  const pageShortcuts = useMemo(() => {
    const base = rolePrefix === "organizer-admin" ? ORGANIZER_PAGES : SUPER_ADMIN_PAGES;
    const q = globalQuery.trim().toLowerCase();
    if (!q) return base.slice(0, 6);
    return base.filter(
      (item) =>
        item.label.toLowerCase().includes(q) ||
        (item.subtitle || "").toLowerCase().includes(q),
    );
  }, [globalQuery, rolePrefix]);

  // Close search dropdown on route change or outside click, support Ctrl+K / Cmd+K
  useEffect(() => {
    setSearchOpen(false);
    setGlobalQuery("");
  }, [pathname]);

  useEffect(() => {
    const onOutside = (e: MouseEvent) => {
      if (searchBoxRef.current && !searchBoxRef.current.contains(e.target as Node)) {
        setSearchOpen(false);
      }
    };
    const onShortcut = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        searchInputRef.current?.focus();
        setSearchOpen(true);
      }
    };
    document.addEventListener("mousedown", onOutside);
    document.addEventListener("keydown", onShortcut);
    return () => {
      document.removeEventListener("mousedown", onOutside);
      document.removeEventListener("keydown", onShortcut);
    };
  }, []);

  // Debounced live API search across Tournaments, Players/Users, and Golf Courses with AbortController
  useEffect(() => {
    const q = globalQuery.trim();
    if (q.length < 2) {
      setRemoteResults([]);
      setSearchingRemote(false);
      return;
    }

    const controller = new AbortController();
    const seq = ++searchSeqRef.current;
    setSearchingRemote(true);

    const timer = window.setTimeout(async () => {
      try {
        const token = getAuthToken();
        const headers: Record<string, string> = {};
        if (token) headers.Authorization = `Bearer ${token}`;
        const opts: RequestInit = { headers, credentials: "include", signal: controller.signal };

        const requests: Promise<GlobalSearchItem[]>[] = [
          // 1. Tournaments
          fetch(`${API_BASE}/tournaments?search=${encodeURIComponent(q)}&take=4`, opts)
            .then((r) => (r.ok ? r.json() : []))
            .then((data) => {
              const list = Array.isArray(data) ? data : data?.items || data?.data || [];
              return list
                .filter((t: any) =>
                  String(t?.name || "").toLowerCase().includes(q.toLowerCase()) ||
                  String(t?.club?.name || "").toLowerCase().includes(q.toLowerCase()),
                )
                .slice(0, 4)
                .map((t: any) => ({
                  id: `t-${t.id}`,
                  label: t.name || "Tournament",
                  subtitle: t.club?.name || t.status || "Tournament",
                  href: `/${rolePrefix}/tournaments/${t.id}`,
                  group: "Tournaments" as const,
                }));
            })
            .catch(() => []),

          // 2. Players & Users
          fetch(`${API_BASE}/members?search=${encodeURIComponent(q)}&take=4`, opts)
            .then((r) => (r.ok ? r.json() : []))
            .then((data) => {
              const list = Array.isArray(data) ? data : data?.items || data?.data || data?.members || [];
              return list.slice(0, 4).map((m: any) => {
                const name = `${m.firstName || ""} ${m.lastName || ""}`.trim() || m.email || "User";
                const isPlayer = m.role === "PLAYER";
                const href =
                  rolePrefix === "super-admin"
                    ? isPlayer
                      ? `/super-admin/users/players/${m.id}/edit`
                      : `/super-admin/users/${m.id}/edit`
                    : isPlayer
                      ? `/organizer-admin/club-players`
                      : `/organizer-admin/users`;
                return {
                  id: `u-${m.id}`,
                  label: name,
                  subtitle: [m.email, m.club?.name].filter(Boolean).join(" · "),
                  href,
                  group: "Players & Users" as const,
                };
              });
            })
            .catch(() => []),
        ];

        // 3. Golf Courses (Super Admin)
        if (rolePrefix === "super-admin") {
          requests.push(
            fetch(`${API_BASE}/courses/admin?search=${encodeURIComponent(q)}&take=4`, opts)
              .then((r) => (r.ok ? r.json() : []))
              .then((data) => {
                const list = Array.isArray(data) ? data : data?.items || data?.data || [];
                return list.slice(0, 4).map((c: any) => ({
                  id: `c-${c.id}`,
                  label: c.name || "Golf Course",
                  subtitle: [c.city, c.state, c.country].filter(Boolean).join(", ") || "Golf Course",
                  href: `/super-admin/golf-courses/${c.id}`,
                  group: "Golf Courses" as const,
                }));
              })
              .catch(() => []),
          );
        }

        const settled = await Promise.all(requests);
        if (seq === searchSeqRef.current) {
          setRemoteResults(settled.flat());
          setActiveIndex(0);
        }
      } finally {
        if (seq === searchSeqRef.current) {
          setSearchingRemote(false);
        }
      }
    }, 240);

    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [globalQuery, rolePrefix]);

  const allSearchResults = useMemo(
    () => [...pageShortcuts, ...remoteResults],
    [pageShortcuts, remoteResults],
  );

  const navigateToResult = (item: GlobalSearchItem) => {
    setSearchOpen(false);
    setGlobalQuery("");
    router.push(item.href);
  };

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
        return { segments: [root, { label: "ADMINISTRATORS" }], pageTitle: "Administrators" };
      }
      if (pathname.startsWith("/organizer-admin/users/")) {
        return {
          segments: [root, { label: "ADMINISTRATORS", href: "/organizer-admin/users" }, { label: "DETAILS" }],
          pageTitle: "Administrator Details",
        };
      }
      if (pathname === "/organizer-admin/spotlight-ads" || pathname.startsWith("/organizer-admin/spotlight-ads/")) {
        return { segments: [root, { label: "SPOTLIGHT ADS" }], pageTitle: "Spotlight Ads" };
      }
      if (pathname === "/organizer-admin/tournaments") {
        return { segments: [root, { label: "TOURNAMENTS" }], pageTitle: "Tournaments" };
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
    if (
      pathname === "/super-admin/markers" ||
      pathname.startsWith("/super-admin/markers/") ||
      pathname === "/organizer-admin/markers" ||
      pathname.startsWith("/organizer-admin/markers/")
    ) {
      return { segments: [adminRoot, { label: "MARKERS" }], pageTitle: "Tournament Markers" };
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
      return { segments: [adminRoot, { label: "PAYMENTS", href: "/super-admin/payments" }, { label: "ORGANIZER PAYOUTS" }], pageTitle: "Organizer Payouts" };
    }
    if (pathname === "/super-admin/payments/pro-payouts") {
      return { segments: [adminRoot, { label: "PAYMENTS", href: "/super-admin/payments" }, { label: "PRO PAYOUTS" }], pageTitle: "Pro Payouts" };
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
        <div ref={searchBoxRef} className="relative hidden md:flex items-center">
          <Search className="w-4 h-4 text-[#94A3B8] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            ref={searchInputRef}
            type="text"
            value={globalQuery}
            onFocus={() => setSearchOpen(true)}
            onChange={(e) => {
              setGlobalQuery(e.target.value);
              setSearchOpen(true);
              setActiveIndex(0);
            }}
            onKeyDown={(e) => {
              if (e.key === "Escape") {
                setSearchOpen(false);
                searchInputRef.current?.blur();
              } else if (e.key === "ArrowDown") {
                e.preventDefault();
                setActiveIndex((prev) =>
                  allSearchResults.length > 0 ? (prev + 1) % allSearchResults.length : 0,
                );
              } else if (e.key === "ArrowUp") {
                e.preventDefault();
                setActiveIndex((prev) =>
                  allSearchResults.length > 0
                    ? (prev - 1 + allSearchResults.length) % allSearchResults.length
                    : 0,
                );
              } else if (e.key === "Enter" && allSearchResults[activeIndex]) {
                e.preventDefault();
                navigateToResult(allSearchResults[activeIndex]);
              }
            }}
            placeholder="Search pages, tournaments, players..."
            className="h-10 w-64 lg:w-80 pl-9 pr-9 rounded-xl bg-[#F5F7F6] border border-[#E8ECEA] shadow-2xs text-[15px] font-normal text-[#334155] placeholder:text-[#94A3B8] transition-all focus:outline-none focus:bg-white focus:border-[#009A60] focus:ring-[3px] focus:ring-[#12A862]/20"
          />
          {globalQuery ? (
            <button
              type="button"
              onClick={() => {
                setGlobalQuery("");
                setRemoteResults([]);
                searchInputRef.current?.focus();
              }}
              aria-label="Clear search"
              className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[#94A3B8] hover:text-[#0F172A] p-0.5 cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          ) : (
            <kbd className="pointer-events-none hidden lg:inline-flex items-center px-1.5 py-0.5 text-[10px] font-medium text-[#94A3B8] bg-white border border-[#E1EFE5] rounded-md absolute right-2.5 top-1/2 -translate-y-1/2">
              Ctrl K
            </kbd>
          )}

          {searchOpen && (
            <div className="absolute right-0 top-[calc(100%+8px)] w-[380px] rounded-2xl border border-[#E1EFE5] bg-white shadow-2xl overflow-hidden z-50">
              <div className="max-h-[380px] overflow-y-auto p-2 space-y-1">
                {allSearchResults.length > 0 ? (
                  (["Pages", "Tournaments", "Players & Users", "Golf Courses"] as const).map((group) => {
                    const items = allSearchResults.filter((r) => r.group === group);
                    if (items.length === 0) return null;
                    const GroupIcon =
                      group === "Tournaments"
                        ? Trophy
                        : group === "Players & Users"
                          ? Users
                          : group === "Golf Courses"
                            ? Flag
                            : LayoutGrid;
                    return (
                      <div key={group} className="pb-1 last:pb-0">
                        <p className="px-2.5 pt-1.5 pb-1 text-[10px] font-semibold uppercase tracking-[0.14em] text-[#94A3B8]">
                          {group}
                        </p>
                        {items.map((item) => {
                          const flatIdx = allSearchResults.findIndex((r) => r.id === item.id);
                          const isHighlighted = flatIdx === activeIndex;
                          return (
                            <button
                              key={item.id}
                              type="button"
                              onMouseEnter={() => setActiveIndex(flatIdx)}
                              onClick={() => navigateToResult(item)}
                              className={`w-full text-left px-2.5 py-2 rounded-xl flex items-center gap-2.5 transition-colors cursor-pointer ${
                                isHighlighted
                                  ? "bg-[#E8F5ED] text-[#008754]"
                                  : "text-[#0F172A] hover:bg-[#F8FBF9]"
                              }`}
                            >
                              <span
                                className={`w-7 h-7 rounded-lg flex items-center justify-center shrink-0 ${
                                  isHighlighted
                                    ? "bg-white text-[#009A60]"
                                    : "bg-[#F4F7F5] text-[#64748B]"
                                }`}
                              >
                                <GroupIcon className="w-3.5 h-3.5" />
                              </span>
                              <div className="min-w-0 flex-1">
                                <p className="text-[13.5px] font-medium truncate leading-tight">
                                  {item.label}
                                </p>
                                {item.subtitle && (
                                  <p className="text-[11px] text-[#94A3B8] truncate mt-0.5">
                                    {item.subtitle}
                                  </p>
                                )}
                              </div>
                            </button>
                          );
                        })}
                      </div>
                    );
                  })
                ) : searchingRemote ? (
                  <div className="py-8 text-center flex flex-col items-center gap-2 text-[#64748B]">
                    <Loader2 className="w-4 h-4 animate-spin text-[#009A60]" />
                    <span className="text-[12.5px]">Searching Openclub Golf...</span>
                  </div>
                ) : (
                  <div className="py-8 text-center">
                    <p className="text-[13px] font-medium text-[#0F172A]">
                      No matches for &ldquo;{globalQuery}&rdquo;
                    </p>
                    <p className="text-[11.5px] text-[#94A3B8] mt-0.5">
                      Try a page name, tournament, player, or golf course.
                    </p>
                  </div>
                )}
              </div>
              {searchingRemote && allSearchResults.length > 0 && (
                <div className="px-3 py-2 border-t border-[#E1EFE5] bg-[#FAFCFB] flex items-center gap-2 text-[11px] text-[#64748B]">
                  <Loader2 className="w-3 h-3 animate-spin text-[#009A60]" />
                  <span>Searching live records...</span>
                </div>
              )}
            </div>
          )}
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

        {isSuperAdmin && <SystemHealthDropdown />}
        <NotificationDropdown />
      </div>
    </header>
  );
}
