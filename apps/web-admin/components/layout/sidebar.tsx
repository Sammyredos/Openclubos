"use client";

import { useState, useEffect, useRef, Suspense } from "react";
import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import { useAuth } from "@/lib/auth/AuthContext";
import { cn, getAvatarUrl } from "@/lib/utils";
import {
  HomeIcon as Home,
  UserIcon as User,
  UsersIcon as Users,
  CreditCardIcon as CreditCard,
  TrophyIcon as Trophy,
  ChartPieIcon as PieChart,
  Cog8ToothIcon as Settings,
  ServerStackIcon as SystemIcon,
  MapIcon as Flag,
  ChartBarIcon as BarChart3,
  DocumentTextIcon as FileText,
  ShieldExclamationIcon as ShieldExclamation,
  RectangleStackIcon as Layers,
  BellIcon as Bell,
  ChevronDownIcon as ChevronDown,
  DevicePhoneMobileIcon as Smartphone,
  ArrowRightOnRectangleIcon as LogOut,
  AcademicCapIcon as AcademicCap,
  MegaphoneIcon as Megaphone,
} from "@heroicons/react/24/solid";
import { getClub } from "@/lib/api/clubs";
import { Icons } from "@/components/ui/icons";
import { Skeleton } from "@/components/ui/skeleton";

type SidebarItem = {
  name: string;
  href: string;
  icon: any;
  subItems?: { name: string; href: string }[];
};

type SidebarSection = {
  title?: string;
  items: SidebarItem[];
};

function SubItemsAccordion({
  subItems,
  isExpanded,
  pathname,
}: {
  subItems: { name: string; href: string }[];
  isExpanded: boolean;
  pathname: string;
}) {
  const contentRef = useRef<HTMLDivElement>(null);
  const [height, setHeight] = useState(0);

  useEffect(() => {
    if (contentRef.current) {
      setHeight(contentRef.current.scrollHeight);
    }
  }, [subItems]);

  return (
    <div
      style={{
        maxHeight: isExpanded ? `${height}px` : "0px",
        opacity: isExpanded ? 1 : 0,
      }}
      className="overflow-hidden transition-all duration-[260ms] ease-[cubic-bezier(0.4,0,0.2,1)]"
    >
      <div ref={contentRef} className="flex flex-col mt-1 ml-6 pl-3 border-l border-slate-200/80 gap-1 pb-1">
        {subItems.map((subItem) => {
          const isPlayerReportsRoute =
            pathname === "/super-admin/users/players/reports" ||
            pathname.startsWith("/super-admin/users/players/reports/");
          const isSubActive =
            pathname === subItem.href ||
            (subItem.href !== "/super-admin/users" &&
              !(subItem.href === "/super-admin/users/players" && isPlayerReportsRoute) &&
              pathname.startsWith(`${subItem.href}/`));

          return (
            <Link
              key={subItem.name}
              href={subItem.href}
              className={cn(
                "flex items-center h-8 px-2.5 rounded-lg text-[14px] transition-colors duration-150 no-underline",
                isSubActive
                  ? "bg-[#E8F5ED] text-[#009A60] font-medium"
                  : "text-[#475569] hover:text-[#0F172A] hover:bg-[#F8FBF9] font-normal"
              )}
            >
              <span>{subItem.name}</span>
            </Link>
          );
        })}
      </div>
    </div>
  );
}

const SUPER_ADMIN_SECTIONS: SidebarSection[] = [
  {
    items: [
      { name: "Overview", href: "/super-admin/dashboard", icon: Home },
    ],
  },
  {
    title: "OPERATIONS",
    items: [
      {
        name: "Tournaments",
        href: "/super-admin/tournaments",
        icon: Trophy,
        subItems: [
          { name: "All Tournaments", href: "/super-admin/tournaments" },
          { name: "Leaderboard", href: "/super-admin/leaderboard" },
          { name: "Golf Courses", href: "/super-admin/golf-courses" },
        ],
      },
      { name: "Pro Coaching", href: "/super-admin/coaching", icon: AcademicCap },
      {
        name: "Users",
        href: "/super-admin/users",
        icon: User,
        subItems: [
          { name: "Players", href: "/super-admin/users/players" },
          { name: "Organizers", href: "/super-admin/users/organizers" },
          { name: "Player Reports", href: "/super-admin/users/players/reports" },
        ],
      },
      { name: "Spotlight Ads", href: "/super-admin/spotlight-ads", icon: Megaphone },
    ],
  },
  {
    title: "FINANCE & INSIGHTS",
    items: [
      {
        name: "Payments",
        href: "/super-admin/payments",
        icon: CreditCard,
        subItems: [
          { name: "All Transactions", href: "/super-admin/payments/transactions" },
          { name: "Payouts", href: "/super-admin/payments/withdrawals" },
        ],
      },
      {
        name: "Subscriptions",
        href: "/super-admin/subscriptions",
        icon: Layers,
        subItems: [
          { name: "Plans", href: "/super-admin/subscriptions/plans" },
          { name: "Organizers", href: "/super-admin/subscriptions/organizers" },
          { name: "Players", href: "/super-admin/subscriptions/players" },
        ],
      },
      { name: "Analytics", href: "/super-admin/analytics", icon: PieChart },
    ],
  },
  {
    title: "SYSTEM",
    items: [
      { name: "Notifications", href: "/super-admin/notifications", icon: Bell },
      { name: "Mobile App", href: "/mobile-preview", icon: Smartphone },
      {
        name: "Settings",
        href: "/super-admin/settings",
        icon: Settings,
        subItems: [
          { name: "General Settings", href: "/super-admin/settings" },
          { name: "System Health", href: "/super-admin/system" },
        ],
      },
    ],
  },
];

const CLUB_ADMIN_SECTIONS: SidebarSection[] = [
  {
    items: [
      { name: "Overview", href: "/organizer-admin/dashboard", icon: Home },
    ],
  },
  {
    title: "OPERATIONS",
    items: [
      {
        name: "Tournaments",
        href: "/organizer-admin/tournaments",
        icon: Trophy,
        subItems: [
          { name: "All Tournaments", href: "/organizer-admin/tournaments" },
          { name: "Leaderboard", href: "/organizer-admin/leaderboard" },
        ],
      },
      { name: "Club Players", href: "/organizer-admin/club-players", icon: Users },
      { name: "Users", href: "/organizer-admin/users", icon: User },
      { name: "Pro Coaching", href: "/organizer-admin/coaching", icon: AcademicCap },
      { name: "Reports", href: "/organizer-admin/reports", icon: FileText },
    ],
  },
  {
    title: "FINANCE & INSIGHTS",
    items: [
      {
        name: "Payments",
        href: "/organizer-admin/payments",
        icon: CreditCard,
        subItems: [
          { name: "All Transactions", href: "/organizer-admin/payments/transactions" },
          { name: "Payouts", href: "/organizer-admin/payments/withdrawals" },
        ],
      },
      { name: "Analytics", href: "/organizer-admin/analytics", icon: BarChart3 },
    ],
  },
  {
    title: "PLATFORM",
    items: [
      { name: "Notifications", href: "/organizer-admin/notifications", icon: Bell },
      { name: "Settings", href: "/organizer-admin/settings", icon: Settings },
    ],
  },
];

function SidebarSkeleton() {
  return (
    <div className="flex flex-col h-screen bg-white w-64 shrink-0 border-r border-[#E1EFE5] relative">
      <div className="h-20 px-6 flex items-center gap-3.5 border-b border-[#E1EFE5] shrink-0">
        <Skeleton className="h-10 w-10 rounded-xl shrink-0" />
        <div className="space-y-1">
          <Skeleton className="h-4 w-28" />
          <Skeleton className="h-2.5 w-20" />
        </div>
      </div>
      <div className="flex-1 py-4 px-4 space-y-1">
        {[1, 2, 3, 4, 5, 6, 7].map((i) => (
          <Skeleton key={i} className="h-10 w-full rounded-xl" />
        ))}
      </div>
      <div className="px-4 pb-4 pt-2">
        <Skeleton className="w-full h-16 rounded-2xl" />
      </div>
    </div>
  );
}

function SidebarInner() {
  const pathname = usePathname();
  const { logout, user, isLoading } = useAuth();
  const [expandedGroups, setExpandedGroups] = useState<Record<string, boolean>>({});
  const [fetchedClub, setFetchedClub] = useState<{ name: string; logo?: string | null; type?: string | null } | null>(() => {
    if (user?.club) {
      return {
        name: user.club.name,
        logo: user.club.logo || null,
        type: user.club.type || "Golf Club",
      };
    }
    return null;
  });
  const [logoFailed, setLogoFailed] = useState(false);

  useEffect(() => {
    const isOrganizerRole = user?.role === "CLUB_ADMIN" || user?.role === "MANAGER";
    if (isOrganizerRole && user?.clubId) {
      getClub(user.clubId)
        .then((data) => {
          if (data) {
            setFetchedClub({
              name: data.name,
              logo: data.logo || null,
              type: data.type || "Golf Club",
            });
            setLogoFailed(false);
          }
        })
        .catch((err) => {
          console.error("Failed to fetch club from database:", err);
        });
    }
  }, [user?.role, user?.clubId]);

  const clubName = fetchedClub?.name || user?.club?.name || "Golf Club";
  const clubLogo = !logoFailed ? (fetchedClub?.logo || user?.club?.logo) : null;

  useEffect(() => {
    const newExpanded: Record<string, boolean> = {};
    const sections = user?.role === "SUPER_ADMIN" ? SUPER_ADMIN_SECTIONS : CLUB_ADMIN_SECTIONS;
    const isPlayerReportsRoute =
      pathname === "/super-admin/users/players/reports" ||
      pathname.startsWith("/super-admin/users/players/reports/");
    sections.forEach((section) => {
      section.items.forEach((item) => {
        if (item.subItems) {
          const matchesItem =
            item.name === "Users"
              ? pathname.startsWith("/super-admin/users") && !isPlayerReportsRoute
              : pathname.startsWith(item.href);
          if (matchesItem) {
            newExpanded[item.name] = true;
          }
        }
      });
    });
    setExpandedGroups(newExpanded);
  }, [pathname, user?.role]);

  const toggleGroup = (name: string) => {
    setExpandedGroups((prev) => {
      if (prev[name]) {
        return {};
      }
      return { [name]: true };
    });
  };

  if (isLoading || !user) {
    return <SidebarSkeleton />;
  }

  const isLocalhostEnv =
    typeof window !== "undefined" &&
    (window.location.hostname === "localhost" ||
      window.location.hostname === "127.0.0.1" ||
      window.location.hostname.endsWith(".local"));

  const sections =
    user.role === "SUPER_ADMIN"
      ? SUPER_ADMIN_SECTIONS.map((section) => ({
          ...section,
          items: section.items.filter((item) =>
            item.href === "/mobile-preview" ? isLocalhostEnv : true
          ),
        }))
      : CLUB_ADMIN_SECTIONS.map((section) => ({
        ...section,
        items: section.items.filter((item) => {
          if (item.name === "Club Players") {
            const orgTypeLower = String(
              fetchedClub?.type || user?.club?.type || "Golf Club"
            ).toLowerCase();
            if (!orgTypeLower.includes("club")) return false;
          }
          if (user.managerScope === "TOURNAMENTS") {
            const allowed = [
              "Overview",
              "Tournaments",
              "Leaderboard",
              "Reports",
              "Analytics",
              "Notifications",
              "Settings",
            ];
            return allowed.includes(item.name);
          }
          if (user.managerScope === "FINANCE") {
            const allowed = ["Overview", "Payments", "Reports", "Analytics", "Notifications"];
            return allowed.includes(item.name);
          }
          if (user.managerScope && item.name === "Users") return false;
          return true;
        }),
      })).filter((section) => section.items.length > 0);

  return (
    <aside className="flex flex-col h-screen bg-white w-64 shrink-0 border-r border-[#E1EFE5] sticky top-0 select-none z-30 justify-between hidden lg:flex">
      {/* Brand Header & Scrollable Nav */}
      <div className="flex flex-col flex-1 min-h-0">
        <div className="h-20 px-6 flex items-center gap-3.5 border-b border-[#E1EFE5] shrink-0">
          {user.role === "CLUB_ADMIN" || user.role === "MANAGER" ? (
            <div className="flex items-center gap-3 w-full min-w-0">
              <div className="h-10 w-10 rounded-xl flex items-center justify-center overflow-hidden border border-[#E1EFE5] shadow-xs bg-[#F5FAF6] shrink-0">
                {clubLogo ? (
                  <img
                    src={clubLogo}
                    alt={clubName}
                    className="h-full w-full object-cover"
                    onError={() => setLogoFailed(true)}
                  />
                ) : (
                  <div className="h-full w-full bg-[#E8F5ED] flex items-center justify-center">
                    <span className="text-[#009A60] font-semibold text-sm">
                      {clubName.charAt(0).toUpperCase()}
                    </span>
                  </div>
                )}
              </div>
              <div className="flex flex-col min-w-0">
                <span className="text-[16px] font-semibold text-[#0F172A] truncate leading-none">
                  {clubName}
                </span>
                <span className="text-[10px] font-semibold tracking-[0.14em] text-[#94A3B8] uppercase mt-1 leading-none">
                  ORGANIZER CONSOLE
                </span>
              </div>
            </div>
          ) : (
            <div className="flex items-center gap-3.5">
              <div className="h-10 w-10 rounded-xl bg-[#009A60] flex items-center justify-center text-white shadow-lg shadow-[#009A60]/25 shrink-0">
                <Icons.logo className="h-5 w-5 text-white" />
              </div>
              <div className="flex flex-col">
                <span className="text-[16px] font-semibold text-[#0F172A] leading-none">
                  Openclub<span className="text-[#009A60]">OS</span>
                </span>
                <span className="text-[10px] font-semibold tracking-[0.14em] text-[#94A3B8] uppercase mt-1.5 leading-none">
                  ADMIN CONSOLE
                </span>
              </div>
            </div>
          )}
        </div>

        {/* Navigation Sections */}
        <nav className="flex-1 py-3 px-4 overflow-y-auto scrollbar-hide flex flex-col space-y-1">
          {sections.map((section, sIndex) => (
            <div key={sIndex} className="flex flex-col">
              {section.title && (
                <div className="text-[11px] font-medium tracking-[0.14em] text-[#94A3B8] uppercase px-3 pt-4 pb-1">
                  {section.title}
                </div>
              )}
              <div className="space-y-1">
                {section.items.map((item) => {
                  const isSubMatch = Boolean(
                    item.subItems?.some(
                      (sub) =>
                        pathname === sub.href ||
                        (sub.href !== "/super-admin/users" &&
                          pathname.startsWith(`${sub.href}/`)),
                    ),
                  );
                  const isActive =
                    isSubMatch ||
                    pathname === item.href ||
                    (item.href !== "/super-admin/dashboard" &&
                      item.href !== "/organizer-admin/dashboard" &&
                      item.href !== "/super-admin/users" &&
                      pathname.startsWith(`${item.href}/`));
                  const isExpanded = !!expandedGroups[item.name];

                  return (
                    <div key={item.name} className="flex flex-col">
                      {item.subItems ? (
                        <button
                          type="button"
                          onClick={() => toggleGroup(item.name)}
                          className={cn(
                            "flex items-center justify-between h-10 px-3 py-2.5 rounded-xl text-[15px] transition-all duration-150 group cursor-pointer w-full",
                            isActive && !isExpanded
                              ? "bg-[#E8F5ED] text-[#009A60] font-medium"
                              : "text-[#475569] hover:text-[#0F172A] hover:bg-[#F8FBF9] font-normal"
                          )}
                        >
                          <div className="flex items-center gap-3 min-w-0">
                            <item.icon
                              className={cn(
                                "w-5 h-5 shrink-0 transition-colors",
                                isActive && !isExpanded ? "text-[#009A60]" : "text-[#94A3B8] group-hover:text-[#64748B]"
                              )}
                            />
                            <span className="truncate">{item.name}</span>
                          </div>
                          <ChevronDown
                            className={cn(
                              "w-4 h-4 text-[#94A3B8] group-hover:text-[#64748B] transition-transform duration-200 shrink-0",
                              isExpanded && "rotate-180 text-[#0F172A]"
                            )}
                          />
                        </button>
                      ) : (
                        <Link
                          href={item.href}
                          className={cn(
                            "flex items-center justify-between h-10 px-3 py-2.5 rounded-xl text-[15px] transition-all duration-150 group no-underline",
                            isActive
                              ? "bg-[#E8F5ED] text-[#009A60] font-medium"
                              : "text-[#475569] hover:text-[#0F172A] hover:bg-[#F8FBF9] font-normal"
                          )}
                        >
                          <div className="flex items-center gap-3 min-w-0">
                            <item.icon
                              className={cn(
                                "w-5 h-5 shrink-0 transition-colors",
                                isActive ? "text-[#009A60]" : "text-[#94A3B8] group-hover:text-[#64748B]"
                              )}
                            />
                            <span className="truncate">{item.name}</span>
                          </div>
                          {isActive && (
                            <span className="w-1.5 h-1.5 rounded-full bg-[#009A60] shrink-0" />
                          )}
                        </Link>
                      )}

                      {item.subItems && (
                        <SubItemsAccordion
                          subItems={item.subItems}
                          isExpanded={isExpanded}
                          pathname={pathname}
                        />
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          ))}
        </nav>
      </div>

      {/* Bottom Profile Card */}
      <div className="px-4 pb-4 pt-2">
        <div
          onClick={logout}
          className="w-full p-3 rounded-2xl bg-[#0F172A] flex items-center justify-between gap-2.5 shadow-lg cursor-pointer hover:bg-[#1E293B] transition-colors group"
          title="Click to Logout"
        >
          <div className="flex items-center gap-3 min-w-0">
            <img
              className="w-10 h-10 rounded-xl object-cover border border-slate-700 shrink-0 bg-slate-800"
              src={getAvatarUrl(user || undefined)}
              alt={user?.name || "User Avatar"}
            />
            <div className="flex flex-col min-w-0">
              <span className="text-white text-[14px] font-medium truncate leading-tight">
                {user?.name || "Samuel Obadina"}
              </span>
              <span className="text-white/60 text-[12px] font-normal truncate leading-tight mt-0.5">
                {user?.role === "SUPER_ADMIN"
                  ? "Super Admin"
                  : user?.role === "CLUB_ADMIN"
                    ? "Club Admin"
                    : "Organizer"}
              </span>
            </div>
          </div>
          <LogOut className="w-4 h-4 text-white/50 group-hover:text-white transition-colors shrink-0" />
        </div>
      </div>
    </aside>
  );
}

export function Sidebar() {
  return (
    <Suspense fallback={<SidebarSkeleton />}>
      <SidebarInner />
    </Suspense>
  );
}
