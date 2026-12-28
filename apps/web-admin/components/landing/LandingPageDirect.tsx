"use client";

import React, { useEffect, useMemo, useState } from "react";
import NextLink from "next/link";

function Link({ prefetch = false, ...props }: React.ComponentProps<typeof NextLink>) {
  return <NextLink prefetch={prefetch} {...props} />;
}
import {
  ArrowRight,
  Calendar,
  CalendarCheck,
  Check,
  CheckCircle2,
  ClipboardCheck,
  Download,
  ExternalLink,
  Flag,
  GraduationCap,
  Menu,
  RefreshCw,
  Search,
  Share2,
  ShieldCheck,
  Smartphone,
  Trophy,
  Tv,
  Users,
  X,
} from "lucide-react";
import { formatTournamentFee } from "@/lib/utils";

const API_BASE = process.env.NEXT_PUBLIC_API_URL || "/api";

interface PublicTournamentItem {
  id: string;
  name: string;
  venue?: string | null;
  status: string;
  startDate?: string | null;
  endDate?: string | null;
  entryFee?: number | null;
  currency?: string | null;
  format?: string | null;
  holes?: number | null;
  club?: { id: string; name: string } | null;
  course?: { id: string; name: string } | null;
  _count?: { registrations?: number };
}

interface LeaderboardRow {
  userId?: string;
  id?: string;
  playerName?: string;
  name?: string;
  position?: number | null;
  thru?: number | string;
  grossScore?: number | null;
  netScore?: number | null;
  toPar?: number | string | null;
  handicap?: number | null;
  status?: string;
}

const CLUB_STEPS = [
  {
    num: "01",
    badge: "STEP 1 OF 4",
    title: "Plan and configure",
    description:
      "Set up course pars and slope, divisions, Paystack fees and eligibility rules before entries open.",
    bullets: [
      "Course pars and slope",
      "Divisions and categories",
      "Paystack entry fees",
      "Eligibility rules",
    ],
    icon: ClipboardCheck,
  },
  {
    num: "02",
    badge: "STEP 2 OF 4",
    title: "Auto-flight and tee off",
    description:
      "Players are paired into flights by handicap, with tee times set automatically and a starter dashboard to run the day.",
    bullets: [
      "Handicap-based flights",
      "Automatic tee times",
      "Starter dashboard",
      "Group sheets for each tee",
    ],
    icon: Users,
  },
  {
    num: "03",
    badge: "STEP 3 OF 4",
    title: "Score and verify",
    description:
      "Scores are entered hole by hole, attested by a marker and locked at day end, so results can't be changed afterwards.",
    bullets: [
      "Live hole-by-hole scoring",
      "Marker attestation",
      "1-hour NR cutoff",
      "Day lock",
    ],
    icon: ShieldCheck,
  },
  {
    num: "04",
    badge: "STEP 4 OF 4",
    title: "Broadcast and payout",
    description:
      "Results go to the clubhouse TV and public standings, and the organizer payout ledger updates automatically.",
    bullets: [
      "Clubhouse TV leaderboard",
      "Public web standings",
      "Organizer payout ledger",
      "Automatic reconciliation",
    ],
    icon: Tv,
  },
] as const;

const COMPARISON_ROWS = [
  {
    capability: "Who creates it",
    official: "Club admin or organizer",
    mini: "Any golfer",
    miniHighlight: false,
  },
  {
    capability: "How players join",
    official: "Registration and payment",
    mini: "Join code, QR or link",
    miniHighlight: false,
  },
  {
    capability: "Entry fees",
    official: "Paystack or free",
    mini: "Always free",
    miniHighlight: true,
  },
  {
    capability: "Field and rounds",
    official: "Multi-day, 1 to 4 rounds",
    mini: "2 to 80 players, one round",
    miniHighlight: false,
  },
  {
    capability: "WHS handicap impact",
    official: "Updates the official index",
    mini: "No effect on index",
    miniHighlight: false,
  },
  {
    capability: "Tee times and NR rules",
    official: "Official flights, 1-hour NR",
    mini: "Host starts when ready",
    miniHighlight: false,
  },
  {
    capability: "Schedule clash guard",
    official: "check",
    mini: "Included on tours & pro lessons",
    miniHighlight: false,
  },
  {
    capability: "Live leaderboards",
    official: "Public and clubhouse TV",
    mini: "Live group board",
    miniHighlight: false,
  },
] as const;

const WHS_BARS = [
  { month: "Jun", height: 78, active: false },
  { month: "Jul", height: 74, active: false },
  { month: "Aug", height: 68, active: false },
  { month: "Sep", height: 62, active: false },
  { month: "Oct", height: 58, active: false },
  { month: "Nov", height: 52, active: false },
  { month: "Dec", height: 46, active: true },
];

function formatDateRange(start?: string | null, end?: string | null): string {
  if (!start) return "Dates TBD";
  const s = new Date(start);
  if (isNaN(s.getTime())) return "Dates TBD";
  const sStr = s.toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    timeZone: "UTC",
  });
  if (!end) {
    return s.toLocaleDateString("en-US", {
      month: "short",
      day: "numeric",
      year: "numeric",
      timeZone: "UTC",
    });
  }
  const e = new Date(end);
  if (isNaN(e.getTime()) || e.toDateString() === s.toDateString()) {
    return s.toLocaleDateString("en-US", {
      month: "short",
      day: "numeric",
      year: "numeric",
      timeZone: "UTC",
    });
  }
  const sameMonth =
    s.getUTCMonth() === e.getUTCMonth() && s.getUTCFullYear() === e.getUTCFullYear();
  if (sameMonth) {
    return `${sStr}–${e.getUTCDate()}, ${e.getUTCFullYear()}`;
  }
  const eStr = e.toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
    timeZone: "UTC",
  });
  return `${sStr} – ${eStr}`;
}

function getStatusMeta(rawStatus: string) {
  const st = String(rawStatus || "").toUpperCase();
  if (st === "ONGOING" || st === "LIVE") {
    return {
      key: "LIVE" as const,
      label: "LIVE NOW",
      pillCls: "bg-[#E8F5ED] text-[#008754]",
      dotCls: "bg-[#009A60] animate-pulse",
    };
  }
  if (st === "COMPLETED") {
    return {
      key: "COMPLETED" as const,
      label: "COMPLETED",
      pillCls: "bg-slate-100 text-[#64748B]",
      dotCls: "bg-[#94A3B8]",
    };
  }
  return {
    key: "UPCOMING" as const,
    label: "UPCOMING",
    pillCls: "bg-slate-100 text-[#475569]",
    dotCls: "bg-sky-500",
  };
}

function formatToParDisplay(val: number | string | null | undefined, status?: string) {
  if (String(status || "").toUpperCase() === "NO_RETURN") {
    return { text: "NR", isNr: true, isUnder: false };
  }
  if (val === null || val === undefined || val === "") {
    return { text: "—", isNr: false, isUnder: false };
  }
  if (typeof val === "string") {
    const trimmed = val.trim();
    if (trimmed.toUpperCase() === "NR") return { text: "NR", isNr: true, isUnder: false };
    if (trimmed === "0" || trimmed.toUpperCase() === "E") {
      return { text: "E", isNr: false, isUnder: false };
    }
    return { text: trimmed, isNr: false, isUnder: trimmed.startsWith("-") || trimmed.startsWith("−") };
  }
  if (val === 0) return { text: "E", isNr: false, isUnder: false };
  if (val < 0) return { text: `−${Math.abs(val)}`, isNr: false, isUnder: true };
  return { text: `+${val}`, isNr: false, isUnder: false };
}

export function LandingPageDirect() {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  // Live Leaderboards state (real backend API)
  const [tournaments, setTournaments] = useState<PublicTournamentItem[]>([]);
  const [loadingList, setLoadingList] = useState(true);
  const [statusFilter, setStatusFilter] = useState<"ALL" | "LIVE" | "UPCOMING" | "COMPLETED">("ALL");
  const [search, setSearch] = useState("");
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [rows, setRows] = useState<LeaderboardRow[]>([]);
  const [loadingBoard, setLoadingBoard] = useState(false);

  // Interactive 4-step organizer workflow
  const [activeClubStep, setActiveClubStep] = useState(0);

  // Live club subscription plan prices (editable from Super Admin → Subscriptions → Plans)
  const [clubPlanPrices, setClubPlanPrices] = useState<{
    starter: number;
    championship: number;
    enterprise: number;
  }>({
    starter: 15000,
    championship: 45000,
    enterprise: 120000,
  });

  useEffect(() => {
    let active = true;
    fetch(`${API_BASE}/subscriptions/public-plans`, { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : []))
      .then((list) => {
        if (!active || !Array.isArray(list) || list.length === 0) return;
        const next = { starter: 15000, championship: 45000, enterprise: 120000 };
        for (const p of list) {
          const n = String(p?.name || "").toLowerCase();
          const amt = Number(p?.amount);
          if (!Number.isFinite(amt) || amt <= 0) continue;
          if (n.includes("starter")) next.starter = amt;
          else if (n.includes("championship")) next.championship = amt;
          else if (n.includes("enterprise")) next.enterprise = amt;
        }
        setClubPlanPrices(next);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  // Load real public tournaments
  useEffect(() => {
    let active = true;
    setLoadingList(true);
    fetch(`${API_BASE}/tournaments/public?take=50`, { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : []))
      .then((payload) => {
        if (!active) return;
        const list: PublicTournamentItem[] = Array.isArray(payload)
          ? payload
          : Array.isArray(payload?.items)
            ? payload.items
            : Array.isArray(payload?.data)
              ? payload.data
              : [];
        const rank = (s: string) => {
          const u = String(s || "").toUpperCase();
          if (u === "ONGOING" || u === "LIVE") return 0;
          if (u === "REGISTRATION_OPEN" || u === "UPCOMING") return 1;
          return 2;
        };
        const sorted = [...list].sort((a, b) => rank(a.status) - rank(b.status));
        setTournaments(sorted);
        if (sorted.length > 0) {
          setSelectedId((prev) => prev || sorted[0].id);
        }
      })
      .catch(() => {
        if (active) setTournaments([]);
      })
      .finally(() => {
        if (active) setLoadingList(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const filteredTournaments = useMemo(() => {
    const q = search.trim().toLowerCase();
    return tournaments.filter((t) => {
      const meta = getStatusMeta(t.status);
      if (statusFilter !== "ALL" && meta.key !== statusFilter) return false;
      if (!q) return true;
      return (
        t.name.toLowerCase().includes(q) ||
        String(t.venue || "").toLowerCase().includes(q) ||
        String(t.club?.name || "").toLowerCase().includes(q) ||
        String(t.course?.name || "").toLowerCase().includes(q)
      );
    });
  }, [tournaments, statusFilter, search]);

  const selectedTournament = useMemo(
    () =>
      filteredTournaments.find((t) => t.id === selectedId) ||
      filteredTournaments[0] ||
      tournaments.find((t) => t.id === selectedId) ||
      null,
    [filteredTournaments, tournaments, selectedId],
  );

  const loadLeaderboard = (tournamentId: string) => {
    setLoadingBoard(true);
    fetch(`${API_BASE}/scores/tournament/${encodeURIComponent(tournamentId)}/leaderboard-data`, {
      cache: "no-store",
    })
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        const raw: any[] = Array.isArray(data?.scores)
          ? data.scores
          : Array.isArray(data?.leaderboard)
            ? data.leaderboard
            : Array.isArray(data?.entries)
              ? data.entries
              : Array.isArray(data)
                ? data
                : [];
        const normalized: LeaderboardRow[] = raw.slice(0, 8).map((entry: any, idx: number) => ({
          id: entry.userId || entry.id || `${idx}`,
          playerName:
            entry.playerName ||
            entry.name ||
            [entry.user?.firstName, entry.user?.lastName].filter(Boolean).join(" ") ||
            "Golfer",
          position: entry.position ?? idx + 1,
          thru: entry.thru ?? entry.holesPlayed ?? entry.holesCompleted ?? "—",
          grossScore: entry.grossScore ?? entry.totalGross ?? entry.gross ?? null,
          netScore: entry.netScore ?? entry.totalNet ?? entry.net ?? null,
          toPar: entry.toPar ?? entry.scoreToPar ?? null,
          handicap: entry.handicap ?? entry.handicapIndex ?? entry.user?.handicapIndex ?? null,
          status: entry.status,
        }));
        setRows(normalized);
      })
      .catch(() => {
        setRows([]);
      })
      .finally(() => {
        setLoadingBoard(false);
      });
  };

  useEffect(() => {
    if (!selectedTournament?.id) {
      setRows([]);
      return;
    }
    loadLeaderboard(selectedTournament.id);
  }, [selectedTournament?.id]);

  const currentStep = CLUB_STEPS[activeClubStep] || CLUB_STEPS[0];
  const CurrentStepIcon = currentStep.icon;

  return (
    <div id="top" className="min-h-screen bg-white text-[#0F172A] font-sans antialiased selection:bg-[#E8F5ED] selection:text-[#008754]">
      {/* ─── A. STICKY NAVBAR ──────────────────────────────────────────────── */}
      <header
        id="nav"
        className="sticky top-0 z-40 h-[72px] bg-white/95 backdrop-blur-xl border-b border-[#E1EFE5]"
      >
        <div className="max-w-7xl mx-auto h-full px-6 flex items-center justify-between gap-6">
          {/* Brand */}
          <a href="#top" className="flex items-center gap-2.5 no-underline shrink-0">
            <span className="w-9 h-9 rounded-lg bg-[#0F172A] flex items-center justify-center shadow-xs">
              <Flag className="w-4 h-4 text-[#009A60] stroke-[2.5]" />
            </span>
            <span className="text-[18px] font-extrabold tracking-tight text-[#0F172A]">
              Openclub 
            </span>
          </a>

          {/* Center Nav */}
          <nav className="hidden lg:flex items-center gap-8 text-[14.5px] font-semibold text-[#64748B]">
            <a href="#leaderboards" className="hover:text-[#0F172A] transition-colors no-underline">
              Live leaderboards
            </a>
            <a href="#play-modes" className="hover:text-[#0F172A] transition-colors no-underline">
              Club event vs group game
            </a>
            <a href="#coaching" className="hover:text-[#0F172A] transition-colors no-underline">
              Pro coaching
            </a>
            <a href="#clubs" className="hover:text-[#0F172A] transition-colors no-underline">
              For clubs
            </a>
            <a href="#pricing" className="hover:text-[#0F172A] transition-colors no-underline">
              Pricing
            </a>
          </nav>

          {/* Right Actions */}
          <div className="flex items-center gap-3">
            <Link
              href="/mobile-preview"
              className="hidden md:inline-flex items-center gap-2.5 h-11 px-4 rounded-xl bg-[#0F172A] hover:bg-[#1E293B] text-white transition-colors no-underline"
            >
              <Smartphone className="w-4 h-4 text-[#C9F26B] shrink-0" />
              <span className="flex flex-col leading-none text-left">
                <span className="text-[9.5px] text-white/70 font-medium">Open web &amp; iOS</span>
                <span className="text-[13px] font-bold mt-0.5">Player App</span>
              </span>
            </Link>
            <Link
              href="/mobile-preview"
              className="hidden xl:inline-flex items-center gap-2.5 h-11 px-4 rounded-xl bg-[#0F172A] hover:bg-[#1E293B] text-white transition-colors no-underline"
            >
              <Download className="w-4 h-4 text-[#009A60] shrink-0" />
              <span className="flex flex-col leading-none text-left">
                <span className="text-[9.5px] text-white/70 font-medium">Get it on</span>
                <span className="text-[13px] font-bold mt-0.5">Android APK</span>
              </span>
            </Link>
            <Link
              href="/login"
              className="text-[14px] font-bold text-[#0F172A] hover:text-[#009A60] transition-colors px-2 py-2 no-underline"
            >
              Sign in
            </Link>
            <button
              type="button"
              onClick={() => setMobileMenuOpen((v) => !v)}
              aria-label="Toggle menu"
              className="lg:hidden w-10 h-10 rounded-xl border border-[#E1EFE5] flex items-center justify-center text-[#0F172A]"
            >
              {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
          </div>
        </div>

        {/* Mobile Drawer */}
        {mobileMenuOpen && (
          <div className="lg:hidden bg-white border-b border-[#E1EFE5] px-6 py-4 space-y-3 shadow-lg">
            <a
              href="#leaderboards"
              onClick={() => setMobileMenuOpen(false)}
              className="block text-[15px] font-semibold text-[#0F172A] py-1 no-underline"
            >
              Live leaderboards
            </a>
            <a
              href="#play-modes"
              onClick={() => setMobileMenuOpen(false)}
              className="block text-[15px] font-semibold text-[#0F172A] py-1 no-underline"
            >
              Club event vs group game
            </a>
            <a
              href="#coaching"
              onClick={() => setMobileMenuOpen(false)}
              className="block text-[15px] font-semibold text-[#0F172A] py-1 no-underline"
            >
              Pro coaching
            </a>
            <a
              href="#clubs"
              onClick={() => setMobileMenuOpen(false)}
              className="block text-[15px] font-semibold text-[#0F172A] py-1 no-underline"
            >
              For clubs
            </a>
            <a
              href="#pricing"
              onClick={() => setMobileMenuOpen(false)}
              className="block text-[15px] font-semibold text-[#0F172A] py-1 no-underline"
            >
              Pricing
            </a>
            <div className="pt-2 flex items-center gap-2.5">
              <Link
                href="/mobile-preview"
                className="flex-1 text-center py-2.5 rounded-xl bg-[#009A60] text-white text-[13.5px] font-bold no-underline"
              >
                Launch player app
              </Link>
              <Link
                href="/signup-organisation"
                className="flex-1 text-center py-2.5 rounded-xl border border-[#E1EFE5] text-[#0F172A] text-[13.5px] font-bold no-underline"
              >
                Host a club event
              </Link>
            </div>
          </div>
        )}
      </header>

      {/* ─── B. HERO SECTION ───────────────────────────────────────────────── */}
      <section
        className="relative overflow-hidden bg-white"
        style={{
          backgroundImage:
            "radial-gradient(900px 480px at 85% -10%, rgba(0,154,96,0.14), transparent 60%), radial-gradient(700px 420px at -10% 10%, rgba(201,242,107,0.22), transparent 60%)",
        }}
      >
        {/* Subtle 56x56 grid lines masked at top */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 opacity-60"
          style={{
            backgroundImage:
              "linear-gradient(to right, #E1EFE5 1px, transparent 1px), linear-gradient(to bottom, #E1EFE5 1px, transparent 1px)",
            backgroundSize: "56px 56px",
            maskImage: "radial-gradient(ellipse at top, #000 20%, transparent 70%)",
            WebkitMaskImage: "radial-gradient(ellipse at top, #000 20%, transparent 70%)",
          }}
        />

        <div className="relative max-w-7xl mx-auto px-6 pt-16 lg:pt-24 pb-20 lg:pb-24 grid grid-cols-1 lg:grid-cols-[1.05fr_1fr] gap-12 lg:gap-16 items-center">
          {/* Left Column */}
          <div>
            <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full border border-[#E1EFE5] bg-white text-[11.5px] font-bold uppercase tracking-[0.12em] text-[#008754] shadow-2xs">
              <span className="w-2 h-2 rounded-full bg-[#009A60] animate-pulse" />
              LIVE ACROSS AFRICAN GOLF CLUBS · WHS READY
            </div>

            <h1 className="mt-6 text-[42px] sm:text-[52px] xl:text-[62px] font-extrabold leading-[1.03] tracking-[-0.025em] text-[#0F172A]">
              Run official tournaments.{" "}
              <span className="text-[#009A60]">Host group games.</span>{" "}
              Follow every shot live.
            </h1>

            <p className="mt-6 text-[17px] sm:text-[18px] text-[#64748B] leading-relaxed max-w-[540px]">
              One platform for golf clubs and players: real-time leaderboards, automated flights,
              Paystack entry fees, verified WHS handicaps and Pro coaching.
            </p>

            {/* 3 CTA Buttons */}
            <div className="mt-9 flex flex-wrap items-center gap-3">
              <a
                href="#leaderboards"
                className="inline-flex items-center gap-2.5 px-5 py-3.5 rounded-xl bg-[#009A60] hover:bg-[#008754] text-white text-[14.5px] font-bold transition-colors no-underline"
                style={{ boxShadow: "0 30px 80px -20px rgba(0,154,96,0.45)" }}
              >
                <Trophy className="w-4 h-4" />
                Explore live leaderboards
              </a>
              <Link
                href="/mobile-preview"
                className="inline-flex items-center gap-2.5 px-5 py-3.5 rounded-xl bg-[#0F172A] hover:bg-[#1E293B] text-white text-[14.5px] font-bold transition-colors no-underline"
              >
                <Smartphone className="w-4 h-4 text-[#C9F26B]" />
                Launch player app
              </Link>
              <Link
                href="/signup-organisation"
                className="inline-flex items-center gap-2 px-5 py-3.5 rounded-xl border border-[#E1EFE5] bg-white hover:bg-[#F5FAF6] text-[#0F172A] text-[14.5px] font-bold transition-colors no-underline"
              >
                Host a club event
                <ArrowRight className="w-4 h-4 text-[#009A60]" />
              </Link>
            </div>

            {/* 3-Column Proof Strip */}
            <div className="mt-12 grid grid-cols-3 divide-x divide-[#E1EFE5] rounded-2xl border border-[#E1EFE5] bg-white/85 backdrop-blur py-5">
              <div className="px-4 sm:px-6">
                <p className="text-[22px] sm:text-[26px] font-extrabold text-[#0F172A] tracking-tight tabular-nums">
                  90%
                </p>
                <p className="text-[12px] sm:text-[13px] text-[#64748B] mt-0.5">
                  faster flight pairings
                </p>
              </div>
              <div className="px-4 sm:px-6">
                <p className="text-[22px] sm:text-[26px] font-extrabold text-[#009A60] tracking-tight">
                  Live
                </p>
                <p className="text-[12px] sm:text-[13px] text-[#64748B] mt-0.5">
                  scores on every board
                </p>
              </div>
              <div className="px-4 sm:px-6">
                <p className="text-[22px] sm:text-[26px] font-extrabold text-[#0F172A] tracking-tight">
                  Free
                </p>
                <p className="text-[12px] sm:text-[13px] text-[#64748B] mt-0.5">
                  for every golfer
                </p>
              </div>
            </div>
          </div>

          {/* Right Column: Layered Visual Mockup */}
          <div className="relative h-[530px] sm:h-[560px] w-full max-w-[580px] mx-auto">
            {/* 1. Clubhouse Board Card (Top-Left) */}
            <div className="relative z-10 w-[92%] sm:w-[88%] rounded-[28px] bg-white border border-[#E1EFE5] shadow-2xl overflow-hidden">
              <div className="bg-[#0F172A] px-5 py-4 flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-[#C9F26B]">
                    CLUBHOUSE BOARD
                  </p>
                  <p className="text-[16px] font-bold text-white truncate mt-0.5">
                    {selectedTournament?.name || "Open Masters Invitational 2027"}
                  </p>
                </div>
                <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[#009A60] text-white text-[10.5px] font-bold shrink-0">
                  <span className="w-1.5 h-1.5 rounded-full bg-white animate-pulse" />
                  LIVE · R4
                </span>
              </div>

              <div className="divide-y divide-[#E1EFE5]/70 text-[13px]">
                <div className="grid grid-cols-[44px_1fr_54px_64px] px-5 py-2.5 bg-[#FAFCFB] text-[10.5px] font-bold uppercase tracking-[0.12em] text-[#94A3B8]">
                  <span>POS</span>
                  <span>PLAYER</span>
                  <span className="text-center">THRU</span>
                  <span className="text-right">TO PAR</span>
                </div>
                <div className="grid grid-cols-[44px_1fr_54px_64px] items-center px-5 py-3 bg-[#F5FAF6]">
                  <span className="font-extrabold text-[#009A60] tabular-nums">1</span>
                  <div className="min-w-0">
                    <span className="font-bold text-[#0F172A]">Samuel Okafor</span>
                    <span className="ml-2 text-[11px] font-medium text-[#94A3B8]">HCP 2.1</span>
                  </div>
                  <span className="text-center font-semibold text-[#64748B] tabular-nums">F</span>
                  <span className="text-right font-extrabold text-[#009A60] tabular-nums">−5</span>
                </div>
                <div className="grid grid-cols-[44px_1fr_54px_64px] items-center px-5 py-3">
                  <span className="font-bold text-[#0F172A] tabular-nums">2</span>
                  <span className="font-semibold text-[#0F172A] truncate">Tunde Alade</span>
                  <span className="text-center font-medium text-[#64748B] tabular-nums">14</span>
                  <span className="text-right font-bold text-[#009A60] tabular-nums">−3</span>
                </div>
                <div className="grid grid-cols-[44px_1fr_54px_64px] items-center px-5 py-3">
                  <span className="font-bold text-[#0F172A] tabular-nums">T3</span>
                  <span className="font-semibold text-[#0F172A] truncate">Chukwuma Eze</span>
                  <span className="text-center font-medium text-[#64748B] tabular-nums">11</span>
                  <span className="text-right font-bold text-[#0F172A] tabular-nums">E</span>
                </div>
                <div className="grid grid-cols-[44px_1fr_54px_64px] items-center px-5 py-3">
                  <span className="font-semibold text-[#94A3B8]">—</span>
                  <span className="font-medium text-[#64748B] truncate">Yusuf Garba</span>
                  <span className="text-center">
                    <span className="inline-block px-2 py-0.5 rounded-full bg-rose-50 text-rose-600 text-[10px] font-bold">
                      NR
                    </span>
                  </span>
                  <span className="text-right text-[#94A3B8]">—</span>
                </div>
              </div>
            </div>

            {/* 2. Floating Verification Pill (Bottom-Left) */}
            <div className="absolute left-0 bottom-8 z-20 inline-flex items-center gap-3 px-4 py-3 rounded-2xl bg-white border border-[#E1EFE5] shadow-xl">
              <span className="w-9 h-9 rounded-xl bg-[#E8F5ED] text-[#009A60] flex items-center justify-center shrink-0">
                <ShieldCheck className="w-5 h-5" />
              </span>
              <div>
                <p className="text-[13px] font-bold text-[#0F172A] leading-tight">
                  Scorecard verified
                </p>
                <p className="text-[11px] text-[#64748B] mt-0.5">
                  SHA-256 locked at day end
                </p>
              </div>
            </div>

            {/* 3. Overlapping Mobile Phone Mockup (Bottom-Right) */}
            <div className="absolute right-0 bottom-0 z-30 w-[235px] sm:w-[258px] rounded-[38px] border-[8px] border-[#0F172A] bg-[#F5F1E6] p-4 shadow-2xl">
              <div className="w-16 h-1 rounded-full bg-[#0F172A]/15 mx-auto mb-3" />
              <p className="text-[9.5px] font-bold uppercase tracking-[0.16em] text-[#1F6B4F]">
                HOME HUB
              </p>
              <p className="text-[18px] font-extrabold text-[#0F3D2E] tracking-tight leading-tight">
                Play golf
              </p>

              <div className="mt-3 rounded-2xl bg-[#0F3D2E] text-white p-3.5">
                <p className="text-[9px] font-bold uppercase tracking-[0.14em] text-[#C9F26B]">
                  GROUP GAME · WEEKEND
                </p>
                <p className="text-[13px] font-bold mt-1">Full 18 · Stableford</p>
                <div className="mt-2.5 flex items-center justify-between text-[11px]">
                  <span className="text-white/70">Join code</span>
                  <span className="px-2 py-0.5 rounded-md bg-[#C9F26B] text-[#0F3D2E] font-extrabold tracking-wider tabular-nums">
                    WK4R9
                  </span>
                </div>
              </div>

              <div className="mt-3.5">
                <p className="text-[9px] font-bold uppercase tracking-[0.14em] text-[#1F6B4F] mb-2">
                  FRIENDS ON THE COURSE
                </p>
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between bg-[#FFFDF7] rounded-xl px-2.5 py-2 border border-[#0F3D2E]/10">
                    <span className="text-[11.5px] font-bold text-[#0F3D2E] truncate">
                      Ada Okafor
                    </span>
                    <span className="px-2 py-0.5 rounded-full bg-[#C9F26B] text-[#0F3D2E] text-[10px] font-extrabold tabular-nums whitespace-nowrap">
                      −2 · thru 11
                    </span>
                  </div>
                  <div className="flex items-center justify-between bg-[#FFFDF7] rounded-xl px-2.5 py-2 border border-[#0F3D2E]/10">
                    <span className="text-[11.5px] font-bold text-[#0F3D2E] truncate">
                      Emeka Nwosu
                    </span>
                    <span className="px-2 py-0.5 rounded-full bg-[#C9F26B] text-[#0F3D2E] text-[10px] font-extrabold tabular-nums whitespace-nowrap">
                      −1 · thru 14
                    </span>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ─── C. LIVE PUBLIC LEADERBOARDS (#leaderboards) ───────────────────── */}
      <section id="leaderboards" className="bg-[#F4F7F5] py-20 lg:py-24 border-y border-[#E1EFE5]">
        <div className="max-w-7xl mx-auto px-6">
          {/* Header Row */}
          <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6">
            <div>
              <p className="text-[11.5px] font-bold uppercase tracking-[0.14em] text-[#009A60]">
                LIVE PUBLIC LEADERBOARDS
              </p>
              <h2 className="mt-2 text-[32px] sm:text-[40px] font-extrabold tracking-[-0.02em] text-[#0F172A] leading-tight">
                Pick a tournament. Watch it move.
              </h2>
              <p className="mt-2.5 text-[15.5px] text-[#64748B] max-w-2xl">
                Standings update as each score is saved, so spectators, players and families see
                the same live board.
              </p>
            </div>

            {/* Filter Tabs + Search */}
            <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
              <div className="inline-flex items-center p-1 rounded-xl bg-white border border-[#E1EFE5]">
                {(
                  [
                    { id: "ALL", label: "All events" },
                    { id: "LIVE", label: "Live now" },
                    { id: "UPCOMING", label: "Upcoming" },
                    { id: "COMPLETED", label: "Completed" },
                  ] as const
                ).map((tab) => (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setStatusFilter(tab.id)}
                    className={`px-3 py-2 rounded-lg text-[12.5px] font-bold transition-colors cursor-pointer whitespace-nowrap ${
                      statusFilter === tab.id
                        ? "bg-[#0F172A] text-white"
                        : "text-[#475569] hover:bg-[#F5FAF6] hover:text-[#0F172A]"
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>

              <div className="relative flex items-center">
                <Search className="w-4 h-4 text-[#94A3B8] absolute left-3.5 pointer-events-none" />
                <input
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search tournament, club or course"
                  className="w-full sm:w-64 pl-9 pr-3.5 py-2.5 rounded-xl bg-white border border-[#E1EFE5] text-[13.5px] text-[#0F172A] placeholder:text-[#94A3B8] focus:outline-none focus:border-[#009A60]"
                />
              </div>
            </div>
          </div>

          {/* 2-Column Split */}
          <div className="mt-10 grid grid-cols-1 lg:grid-cols-[0.9fr_1.45fr] gap-6 items-start">
            {/* Left: Event List */}
            <div className="rounded-2xl bg-white border border-[#E1EFE5] overflow-hidden divide-y divide-[#E1EFE5]/70 max-h-[540px] overflow-y-auto">
              {loadingList ? (
                <div className="p-6 space-y-4">
                  {[1, 2, 3, 4].map((i) => (
                    <div key={i} className="animate-pulse space-y-2">
                      <div className="h-4 w-24 rounded bg-slate-100" />
                      <div className="h-5 w-3/4 rounded bg-slate-100" />
                      <div className="h-3.5 w-1/2 rounded bg-slate-100" />
                    </div>
                  ))}
                </div>
              ) : filteredTournaments.length === 0 ? (
                <div className="p-8 text-center">
                  <Trophy className="w-8 h-8 text-[#94A3B8] mx-auto mb-2" />
                  <p className="text-[14.5px] font-bold text-[#0F172A]">No matching tournaments</p>
                  <p className="text-[13px] text-[#64748B] mt-1">
                    Try switching tabs or clearing your search filter.
                  </p>
                </div>
              ) : (
                filteredTournaments.map((t) => {
                  const meta = getStatusMeta(t.status);
                  const isActive = selectedTournament?.id === t.id;
                  const feeLabel =
                    t.entryFee && Number(t.entryFee) > 0
                      ? formatTournamentFee(Number(t.entryFee), t.currency || "NGN")
                      : "Free";
                  const clubOrVenue = t.club?.name || t.course?.name || t.venue || "Golf Club";
                  const regCount = t._count?.registrations ?? 0;

                  return (
                    <button
                      key={t.id}
                      type="button"
                      onClick={() => setSelectedId(t.id)}
                      className={`w-full text-left px-5 py-4 transition-colors cursor-pointer ${
                        isActive ? "bg-[#F5FAF6]" : "bg-white hover:bg-[#FAFCFB]"
                      }`}
                      style={
                        isActive ? { boxShadow: "inset 3px 0 0 #009A60" } : undefined
                      }
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span
                          className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider ${meta.pillCls}`}
                        >
                          <span className={`w-1.5 h-1.5 rounded-full ${meta.dotCls}`} />
                          {meta.label}
                        </span>
                        <span className="text-[12.5px] font-bold text-[#0F172A] tabular-nums">
                          {feeLabel}
                        </span>
                      </div>
                      <p className="mt-2 text-[15.5px] font-bold text-[#0F172A] leading-snug">
                        {t.name}
                      </p>
                      <p className="mt-1 text-[12.5px] text-[#64748B] truncate">
                        {clubOrVenue} · {formatDateRange(t.startDate, t.endDate)}
                      </p>
                      <p className="mt-1 text-[11.5px] font-medium text-[#94A3B8]">
                        {regCount} registered{t.holes ? ` · ${t.holes} holes` : ""}
                      </p>
                    </button>
                  );
                })
              )}
            </div>

            {/* Right: Live Leaderboard Table */}
            <div className="rounded-2xl bg-white border border-[#E1EFE5] overflow-hidden shadow-xs">
              {selectedTournament ? (
                <>
                  {/* Dark Header */}
                  <div className="bg-[#0F172A] px-6 py-5 flex flex-wrap items-center justify-between gap-4">
                    <div className="min-w-0">
                      <h3 className="text-[18px] sm:text-[20px] font-extrabold text-white truncate">
                        {selectedTournament.name}
                      </h3>
                      <p className="text-[13px] text-white/65 mt-0.5 truncate">
                        {selectedTournament.club?.name ||
                          selectedTournament.course?.name ||
                          selectedTournament.venue ||
                          "Official Club Venue"}{" "}
                        · {formatDateRange(selectedTournament.startDate, selectedTournament.endDate)}
                      </p>
                    </div>
                    <div className="flex items-center gap-2.5">
                      <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#009A60] text-white text-[11px] font-bold uppercase tracking-wider">
                        <span className="w-1.5 h-1.5 rounded-full bg-white animate-pulse" />
                        {getStatusMeta(selectedTournament.status).label}
                      </span>
                      <button
                        type="button"
                        onClick={() => loadLeaderboard(selectedTournament.id)}
                        aria-label="Refresh standings"
                        className="w-8 h-8 rounded-lg bg-white/10 hover:bg-white/20 text-white flex items-center justify-center transition-colors cursor-pointer"
                      >
                        <RefreshCw className={`w-4 h-4 ${loadingBoard ? "animate-spin" : ""}`} />
                      </button>
                    </div>
                  </div>

                  {/* Table Body */}
                  {loadingBoard ? (
                    <div className="p-8 space-y-3">
                      {[1, 2, 3, 4, 5].map((i) => (
                        <div key={i} className="h-10 rounded-xl bg-slate-100 animate-pulse" />
                      ))}
                    </div>
                  ) : rows.length === 0 ? (
                    <div className="px-6 py-16 text-center">
                      <div className="w-12 h-12 rounded-2xl bg-[#E8F5ED] text-[#009A60] flex items-center justify-center mx-auto mb-3">
                        <Trophy className="w-6 h-6" />
                      </div>
                      <p className="text-[16px] font-bold text-[#0F172A]">
                        Standings open when play starts
                      </p>
                      <p className="text-[13.5px] text-[#64748B] mt-1 max-w-sm mx-auto">
                        Register now to see the field and follow the first hole-by-hole scores as
                        soon as players tee off.
                      </p>
                    </div>
                  ) : (
                    <div className="overflow-x-auto">
                      <table className="w-full text-left border-collapse">
                        <thead>
                          <tr className="bg-[#FAFCFB] border-b border-[#E1EFE5] text-[11px] font-bold uppercase tracking-[0.12em] text-[#94A3B8]">
                            <th className="py-3.5 pl-6 pr-3">POS</th>
                            <th className="py-3.5 px-3">PLAYER</th>
                            <th className="py-3.5 px-3 text-center">THRU</th>
                            <th className="py-3.5 px-3 text-right">GROSS</th>
                            <th className="py-3.5 px-3 text-right">NET</th>
                            <th className="py-3.5 pl-3 pr-6 text-right">TO PAR</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-[#E1EFE5]/60 text-[13.5px]">
                          {rows.map((row, idx) => {
                            const parMeta = formatToParDisplay(row.toPar, row.status);
                            return (
                              <tr
                                key={row.id || idx}
                                className={
                                  idx === 0
                                    ? "bg-[#F5FAF6]"
                                    : "hover:bg-[#F8FBF9] transition-colors"
                                }
                              >
                                <td className="py-3.5 pl-6 pr-3 font-extrabold text-[#0F172A] tabular-nums">
                                  {parMeta.isNr ? "—" : row.position ?? idx + 1}
                                </td>
                                <td className="py-3.5 px-3">
                                  <span className="font-bold text-[#0F172A]">
                                    {row.playerName}
                                  </span>
                                  {row.handicap !== null && row.handicap !== undefined && (
                                    <span className="ml-2 text-[11.5px] text-[#94A3B8] tabular-nums">
                                      HCP {Number(row.handicap).toFixed(1)}
                                    </span>
                                  )}
                                </td>
                                <td className="py-3.5 px-3 text-center font-medium text-[#64748B] tabular-nums">
                                  {row.thru ?? "—"}
                                </td>
                                <td className="py-3.5 px-3 text-right font-semibold text-[#0F172A] tabular-nums">
                                  {parMeta.isNr ? "—" : row.grossScore ?? "—"}
                                </td>
                                <td className="py-3.5 px-3 text-right font-semibold text-[#64748B] tabular-nums">
                                  {parMeta.isNr ? "—" : row.netScore ?? "—"}
                                </td>
                                <td className="py-3.5 pl-3 pr-6 text-right tabular-nums">
                                  {parMeta.isNr ? (
                                    <span className="inline-block px-2 py-0.5 rounded-full bg-rose-50 text-rose-600 text-[11px] font-bold">
                                      NR
                                    </span>
                                  ) : (
                                    <span
                                      className={`font-extrabold ${
                                        parMeta.isUnder ? "text-[#009A60]" : "text-[#0F172A]"
                                      }`}
                                    >
                                      {parMeta.text}
                                    </span>
                                  )}
                                </td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    </div>
                  )}

                  {/* Footer Action Bar */}
                  <div className="px-6 py-4 bg-[#FAFCFB] border-t border-[#E1EFE5] flex flex-wrap items-center justify-between gap-3 text-[13px] font-bold">
                    <div className="flex items-center gap-5">
                      <Link
                        href={`/tournaments/${selectedTournament.id}`}
                        className="inline-flex items-center gap-1.5 text-[#0F172A] hover:text-[#009A60] transition-colors no-underline"
                      >
                        <ExternalLink className="w-3.5 h-3.5" />
                        Full leaderboard
                      </Link>
                      <Link
                        href={`/tv/leaderboard/${selectedTournament.id}`}
                        className="inline-flex items-center gap-1.5 text-[#0F172A] hover:text-[#009A60] transition-colors no-underline"
                      >
                        <Tv className="w-3.5 h-3.5" />
                        TV mode
                      </Link>
                    </div>
                    <Link
                      href={`/mobile-preview?tournamentId=${selectedTournament.id}`}
                      className="inline-flex items-center gap-1.5 text-[#009A60] hover:text-[#008754] transition-colors no-underline"
                    >
                      Register or score in app
                      <ArrowRight className="w-4 h-4" />
                    </Link>
                  </div>
                </>
              ) : (
                <div className="px-6 py-16 text-center text-[#64748B] text-[14px]">
                  Select a tournament on the left to inspect its live standings.
                </div>
              )}
            </div>
          </div>
        </div>
      </section>

      {/* ─── D. TWO WAYS TO PLAY (#play-modes) ─────────────────────────────── */}
      <section id="play-modes" className="bg-white py-20 lg:py-24">
        <div className="max-w-7xl mx-auto px-6">
          <div className="max-w-3xl">
            <p className="text-[11.5px] font-bold uppercase tracking-[0.14em] text-[#009A60]">
              TWO WAYS TO PLAY
            </p>
            <h2 className="mt-2 text-[32px] sm:text-[40px] font-extrabold tracking-[-0.02em] text-[#0F172A] leading-tight">
              Official event or group game. Know which in five seconds.
            </h2>
          </div>

          {/* Side-by-Side Cards */}
          <div className="mt-10 grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Left: Official Club Event (Dark) */}
            <div className="rounded-[28px] bg-gradient-to-br from-[#0F172A] via-[#0F2421] to-[#0F3D2E] text-white p-7 sm:p-9 flex flex-col justify-between shadow-xl">
              <div>
                <span className="inline-block px-3 py-1 rounded-full bg-white/10 border border-white/15 text-[#C9F26B] text-[10.5px] font-bold uppercase tracking-[0.14em]">
                  WHS OFFICIAL · CLUB GOVERNED
                </span>
                <h3 className="mt-5 text-[26px] sm:text-[28px] font-extrabold tracking-tight">
                  Official club event
                </h3>
                <p className="mt-2 text-[15px] text-white/75 leading-relaxed">
                  Run by the club, scored to WHS, and broadcast to the clubhouse.
                </p>

                <ul className="mt-6 space-y-3 text-[14.5px] text-white/90">
                  {[
                    "Paid Paystack or free entry, hosted by club admins",
                    "Multi-day (1 to 4 rounds) with gross and net divisions",
                    "Official flights, tee times and a 1-hour NR rule with day lock",
                    "Official WHS index updates and public and TV leaderboards",
                  ].map((item) => (
                    <li key={item} className="flex items-start gap-2.5">
                      <CheckCircle2 className="w-4 h-4 text-[#C9F26B] shrink-0 mt-1" />
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <div className="mt-8 flex flex-wrap items-center gap-3">
                <Link
                  href="/signup-organisation"
                  className="px-5 py-3 rounded-xl bg-[#009A60] hover:bg-[#008754] text-white text-[13.5px] font-bold transition-colors no-underline"
                >
                  Host a club event
                </Link>
                <a
                  href="#leaderboards"
                  className="px-5 py-3 rounded-xl border border-white/20 hover:bg-white/10 text-white text-[13.5px] font-bold transition-colors no-underline"
                >
                  Browse official events
                </a>
              </div>
            </div>

            {/* Right: Mini Tour (Light) */}
            <div className="rounded-[28px] bg-white border border-[#E1EFE5] p-7 sm:p-9 flex flex-col justify-between shadow-xs">
              <div>
                <span className="inline-block px-3 py-1 rounded-full bg-[#E8F5ED] text-[#008754] text-[10.5px] font-bold uppercase tracking-[0.14em]">
                  PLAYER HOSTED · ALWAYS FREE
                </span>
                <h3 className="mt-5 text-[26px] sm:text-[28px] font-extrabold tracking-tight text-[#0F172A]">
                  Group game, Play Golf
                </h3>
                <p className="mt-2 text-[15px] text-[#64748B] leading-relaxed">
                  A casual round with friends, set up in about 30 seconds.
                </p>

                <ul className="mt-6 space-y-3 text-[14.5px] text-[#334155]">
                  {[
                    "Any golfer creates one in about 30 seconds",
                    "2 to 80 friends join with a code, QR or WhatsApp link",
                    "One round: Full 18, Front 9 or Back 9, stroke play or Stableford",
                    "Non-handicap fun, with shareable PNG or PDF scorecards",
                  ].map((item) => (
                    <li key={item} className="flex items-start gap-2.5">
                      <CheckCircle2 className="w-4 h-4 text-[#009A60] shrink-0 mt-1" />
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <div className="mt-8 flex flex-wrap items-center gap-3">
                <Link
                  href="/mobile-preview?screen=play-golf"
                  className="px-5 py-3 rounded-xl bg-[#0F172A] hover:bg-[#1E293B] text-white text-[13.5px] font-bold transition-colors no-underline"
                >
                  Start a group game
                </Link>
                <a
                  href="#leaderboards"
                  className="px-5 py-3 rounded-xl border border-[#E1EFE5] hover:bg-[#F5FAF6] text-[#0F172A] text-[13.5px] font-bold transition-colors no-underline"
                >
                  See live boards
                </a>
              </div>
            </div>
          </div>

          {/* Full-Width Comparison Table */}
          <div className="mt-8 rounded-2xl border border-[#E1EFE5] bg-white overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-[#FAFCFB] border-b border-[#E1EFE5] text-[11px] font-bold uppercase tracking-[0.14em] text-[#94A3B8]">
                    <th className="py-4 px-6">CAPABILITY</th>
                    <th className="py-4 px-6">OFFICIAL CLUB EVENT</th>
                    <th className="py-4 px-6">GROUP GAME</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E1EFE5]/70 text-[14px]">
                  {COMPARISON_ROWS.map((row) => (
                    <tr key={row.capability} className="hover:bg-[#F8FBF9] transition-colors">
                      <td className="py-3.5 px-6 font-semibold text-[#0F172A]">
                        {row.capability}
                      </td>
                      <td className="py-3.5 px-6 text-[#334155]">
                        {row.official === "check" ? (
                          <span className="inline-flex items-center gap-1.5 font-semibold text-[#009A60]">
                            <Check className="w-4 h-4 stroke-[2.5]" />
                            Included
                          </span>
                        ) : (
                          row.official
                        )}
                      </td>
                      <td className="py-3.5 px-6">
                        {row.miniHighlight ? (
                          <span className="font-bold text-[#009A60]">{row.mini}</span>
                        ) : (
                          <span className="text-[#475569]">{row.mini}</span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      </section>

      {/* ─── E. PRO COACHING (#coaching) ───────────────────────────────────── */}
      <section id="coaching" className="bg-[#F4F7F5] py-20 lg:py-24 border-y border-[#E1EFE5]">
        <div className="max-w-7xl mx-auto px-6 grid grid-cols-1 lg:grid-cols-2 gap-12 items-center">
          {/* Left Column */}
          <div>
            <p className="text-[11.5px] font-bold uppercase tracking-[0.14em] text-[#009A60]">
              PRO COACHING
            </p>
            <h2 className="mt-2 text-[32px] sm:text-[40px] font-extrabold tracking-[-0.02em] text-[#0F172A] leading-tight">
              Book verified club pros without the phone tag.
            </h2>
            <p className="mt-4 text-[16px] text-[#64748B] leading-relaxed">
              Find a pro by club and specialty, pay through Paystack, and move a lesson in two taps
              when your week changes.
            </p>

            <div className="mt-8 space-y-5">
              <div className="flex items-start gap-4">
                <span className="w-11 h-11 rounded-xl bg-[#E8F5ED] text-[#009A60] flex items-center justify-center shrink-0">
                  <GraduationCap className="w-5 h-5" />
                </span>
                <div>
                  <h3 className="text-[15.5px] font-bold text-[#0F172A]">
                    Browse by club and specialty
                  </h3>
                  <p className="text-[14px] text-[#64748B] mt-0.5">
                    Full swing, short game, putting, playing lessons and clinics.
                  </p>
                </div>
              </div>

              <div className="flex items-start gap-4">
                <span className="w-11 h-11 rounded-xl bg-[#E8F5ED] text-[#009A60] flex items-center justify-center shrink-0">
                  <ShieldCheck className="w-5 h-5" />
                </span>
                <div>
                  <h3 className="text-[15.5px] font-bold text-[#0F172A]">
                    Schedule clash guard
                  </h3>
                  <p className="text-[14px] text-[#64748B] mt-0.5">
                    No lesson is booked on the day of an official tournament you&apos;ve entered.
                  </p>
                </div>
              </div>

              <div className="flex items-start gap-4">
                <span className="w-11 h-11 rounded-xl bg-[#E8F5ED] text-[#009A60] flex items-center justify-center shrink-0">
                  <CalendarCheck className="w-5 h-5" />
                </span>
                <div>
                  <h3 className="text-[15.5px] font-bold text-[#0F172A]">
                    Paystack checkout and lesson packs
                  </h3>
                  <p className="text-[14px] text-[#64748B] mt-0.5">
                    Book single sessions or multi-session packs with instant confirmation and post-lesson drills.
                  </p>
                </div>
              </div>
            </div>

            <div className="mt-8">
              <Link
                href="/mobile-preview?screen=pro-coaching"
                className="inline-flex items-center gap-2 text-[14.5px] font-bold text-[#009A60] hover:text-[#008754] transition-colors no-underline"
              >
                Browse verified club pros
                <ArrowRight className="w-4 h-4" />
              </Link>
            </div>
          </div>

          {/* Right Column: UI Cards */}
          <div className="space-y-4">
            {/* Pro Profile Card */}
            <div className="rounded-2xl bg-white border border-[#E1EFE5] p-6 shadow-xs">
              <div className="flex items-start justify-between gap-4">
                <div className="flex items-center gap-3.5 min-w-0">
                  <div className="w-12 h-12 rounded-2xl bg-[#0F172A] text-white font-extrabold text-[15px] flex items-center justify-center shrink-0">
                    TA
                  </div>
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-[16px] font-extrabold text-[#0F172A]">
                        Tope Adams
                      </span>
                      <span className="px-2.5 py-0.5 rounded-full bg-[#E8F5ED] text-[#008754] text-[11px] font-bold">
                        Verified pro
                      </span>
                    </div>
                    <p className="text-[13px] text-[#64748B] mt-0.5 truncate">
                      PGA teaching pro · Ikoyi Club Golf Course
                    </p>
                  </div>
                </div>
                <div className="text-right shrink-0">
                  <p className="text-[18px] font-extrabold text-[#0F172A] tabular-nums">
                    ₦25,000
                  </p>
                  <p className="text-[11.5px] text-[#94A3B8]">per 60 min</p>
                </div>
              </div>

              <div className="mt-5 flex flex-wrap gap-2">
                {["Full swing", "Short game", "Putting"].map((tag) => (
                  <span
                    key={tag}
                    className="px-3 py-1.5 rounded-full bg-[#F4F7F5] border border-[#E1EFE5] text-[#334155] text-[12px] font-semibold"
                  >
                    {tag}
                  </span>
                ))}
                <span className="px-3 py-1.5 rounded-full bg-[#E8F5ED] text-[#008754] text-[12px] font-bold">
                  5-lesson pack
                </span>
              </div>
            </div>

            {/* Bottom 2-Card Row */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="rounded-2xl bg-[#009A60] text-white p-5">
                <Calendar className="w-5 h-5 text-[#C9F26B]" />
                <p className="mt-3 text-[15px] font-extrabold">Thu, Dec 18 · 3:00 PM</p>
                <p className="mt-1 text-[13px] text-white/85">
                  Confirmed in My Lessons with 24h &amp; 1h reminders
                </p>
              </div>
              <div className="rounded-2xl bg-white border border-[#E1EFE5] p-5">
                <p className="text-[10.5px] font-bold uppercase tracking-[0.14em] text-[#94A3B8]">
                  CONFLICT CHECK
                </p>
                <p className="mt-2 inline-flex items-center gap-1.5 text-[15px] font-extrabold text-[#0F172A]">
                  <CheckCircle2 className="w-4 h-4 text-[#009A60]" />
                  No clash found
                </p>
                <p className="mt-1 text-[13px] text-[#64748B]">
                  Your official events are clear for this day.
                </p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ─── F. FOR GOLFERS BENTO GRID ─────────────────────────────────────── */}
      <section className="bg-white py-20 lg:py-24">
        <div className="max-w-7xl mx-auto px-6">
          <div className="max-w-3xl">
            <p className="text-[11.5px] font-bold uppercase tracking-[0.14em] text-[#009A60]">
              FOR GOLFERS
            </p>
            <h2 className="mt-2 text-[32px] sm:text-[40px] font-extrabold tracking-[-0.02em] text-[#0F172A] leading-tight">
              Follow friends on the course. Know your handicap.
            </h2>
          </div>

          <div className="mt-10 grid grid-cols-1 lg:grid-cols-12 gap-6">
            {/* Left Tall Card: Friends on the course */}
            <div className="lg:col-span-5 rounded-[28px] bg-white border border-[#E1EFE5] p-7 flex flex-col justify-between shadow-xs">
              <div>
                <div className="flex items-center justify-between gap-2">
                  <h3 className="text-[20px] font-extrabold text-[#0F172A]">
                    Friends on the course
                  </h3>
                  <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[#E8F5ED] text-[#008754] text-[11px] font-bold">
                    <span className="w-1.5 h-1.5 rounded-full bg-[#009A60] animate-pulse" />
                    Live
                  </span>
                </div>
                <p className="mt-2 text-[14px] text-[#64748B] leading-relaxed">
                  See friends in official events, group games and normal rounds as they play.
                </p>

                <div className="mt-6 space-y-3">
                  {[
                    {
                      initials: "AO",
                      name: "Ada Okafor",
                      meta: "Thru 11 · Ikoyi Club",
                      score: "−2",
                      under: true,
                    },
                    {
                      initials: "EN",
                      name: "Emeka Nwosu",
                      meta: "Thru 14 · Lekki Hills",
                      score: "−1",
                      under: true,
                    },
                    {
                      initials: "SB",
                      name: "Sade Balogun",
                      meta: "Thru 9 · Eko Golf",
                      score: "+1",
                      under: false,
                    },
                  ].map((f) => (
                    <div
                      key={f.name}
                      className="flex items-center justify-between gap-3 p-3.5 rounded-2xl bg-[#F8FBF9] border border-[#E1EFE5]"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <span className="w-10 h-10 rounded-xl bg-[#E8F5ED] text-[#008754] text-[12px] font-extrabold flex items-center justify-center shrink-0">
                          {f.initials}
                        </span>
                        <div className="min-w-0">
                          <p className="text-[14px] font-bold text-[#0F172A] truncate">{f.name}</p>
                          <p className="text-[12px] text-[#64748B] truncate">{f.meta}</p>
                        </div>
                      </div>
                      <span
                        className={`text-[15px] font-extrabold tabular-nums ${
                          f.under ? "text-[#009A60]" : "text-[#64748B]"
                        }`}
                      >
                        {f.score}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            </div>

            {/* Right Stacked Cards */}
            <div className="lg:col-span-7 flex flex-col gap-6">
              {/* Top-Right: WHS Handicap Tracker */}
              <div className="rounded-[28px] bg-white border border-[#E1EFE5] p-7 shadow-xs">
                <div className="flex flex-wrap items-start justify-between gap-4">
                  <div className="max-w-md">
                    <h3 className="text-[20px] font-extrabold text-[#0F172A]">
                      WHS handicap tracker
                    </h3>
                    <p className="mt-1.5 text-[14px] text-[#64748B] leading-relaxed">
                      Calculated from your best 8 of your last 20 rounds, with 3-month, 6-month and
                      1-year trends.
                    </p>
                  </div>
                  <div className="text-right">
                    <p className="text-[36px] font-extrabold text-[#009A60] leading-none tabular-nums">
                      8.4
                    </p>
                    <p className="text-[12px] font-semibold text-[#64748B] mt-1">
                      Verified index · down 1.2
                    </p>
                  </div>
                </div>

                {/* 7-Bar Vertical Chart */}
                <div className="mt-7 grid grid-cols-7 gap-3 items-end h-[118px] pt-4">
                  {WHS_BARS.map((bar) => (
                    <div key={bar.month} className="flex flex-col items-center gap-2 h-full justify-end">
                      <div
                        className={`w-full rounded-t-xl transition-all ${
                          bar.active ? "bg-[#009A60]" : "bg-[#E8F5ED]"
                        }`}
                        style={{ height: `${bar.height}%` }}
                      />
                      <span
                        className={`text-[11px] font-bold uppercase ${
                          bar.active ? "text-[#009A60]" : "text-[#94A3B8]"
                        }`}
                      >
                        {bar.month}
                      </span>
                    </div>
                  ))}
                </div>
              </div>

              {/* Bottom-Right: Share it in one tap (Dark Forest) */}
              <div className="rounded-[28px] bg-[#0F3D2E] text-white p-7 flex flex-col sm:flex-row sm:items-center justify-between gap-5">
                <div className="max-w-md">
                  <div className="inline-flex items-center gap-2 text-[#C9F26B] text-[11px] font-bold uppercase tracking-[0.14em] mb-1.5">
                    <Share2 className="w-3.5 h-3.5" />
                    INSTANT EXPORTS
                  </div>
                  <h3 className="text-[20px] font-extrabold">Share it in one tap</h3>
                  <p className="mt-1.5 text-[14px] text-white/75 leading-relaxed">
                    Export receipts, scorecards and handicap certificates as PNG or PDF, then send
                    them straight to WhatsApp.
                  </p>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <span className="px-3.5 py-2 rounded-xl bg-white/10 border border-white/15 text-white text-[12.5px] font-bold">
                    PNG
                  </span>
                  <span className="px-3.5 py-2 rounded-xl bg-white/10 border border-white/15 text-white text-[12.5px] font-bold">
                    PDF
                  </span>
                  <span className="px-3.5 py-2 rounded-xl bg-[#C9F26B] text-[#0F3D2E] text-[12.5px] font-extrabold">
                    WhatsApp
                  </span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ─── G. FOR CLUBS AND ORGANIZERS (#clubs) ──────────────────────────── */}
      <section id="clubs" className="bg-[#F4F7F5] py-20 lg:py-24 border-y border-[#E1EFE5]">
        <div className="max-w-7xl mx-auto px-6">
          <div className="max-w-3xl">
            <p className="text-[11.5px] font-bold uppercase tracking-[0.14em] text-[#009A60]">
              FOR CLUBS AND ORGANIZERS
            </p>
            <h2 className="mt-2 text-[32px] sm:text-[40px] font-extrabold tracking-[-0.02em] text-[#0F172A] leading-tight">
              From entry to payout, in four steps.
            </h2>
          </div>

          <div className="mt-10 grid grid-cols-1 lg:grid-cols-[0.85fr_1.15fr] gap-6 items-start">
            {/* Left: 4 Clickable Steps */}
            <div className="space-y-2.5">
              {CLUB_STEPS.map((step, idx) => {
                const active = idx === activeClubStep;
                return (
                  <button
                    key={step.num}
                    type="button"
                    onClick={() => setActiveClubStep(idx)}
                    className={`w-full text-left px-5 py-4 rounded-2xl flex items-center gap-4 transition-all cursor-pointer ${
                      active
                        ? "bg-[#0F172A] text-white shadow-lg"
                        : "bg-white/60 hover:bg-white text-[#334155] border border-[#E1EFE5]"
                    }`}
                  >
                    <span
                      className={`text-[13px] font-extrabold tabular-nums ${
                        active ? "text-[#C9F26B]" : "text-[#009A60]"
                      }`}
                    >
                      {step.num}
                    </span>
                    <span className="text-[15.5px] font-bold">{step.title}</span>
                  </button>
                );
              })}
            </div>

            {/* Right: Step Detail Card */}
            <div className="rounded-[28px] bg-white border border-[#E1EFE5] p-7 sm:p-9 shadow-xs">
              <div className="flex items-center justify-between gap-4">
                <span className="w-12 h-12 rounded-2xl bg-[#E8F5ED] text-[#009A60] flex items-center justify-center">
                  <CurrentStepIcon className="w-6 h-6" />
                </span>
                <span className="px-3 py-1 rounded-full bg-[#F4F7F5] border border-[#E1EFE5] text-[10.5px] font-bold uppercase tracking-[0.14em] text-[#64748B]">
                  {currentStep.badge}
                </span>
              </div>

              <h3 className="mt-6 text-[24px] font-extrabold text-[#0F172A] tracking-tight">
                {currentStep.title}
              </h3>
              <p className="mt-2.5 text-[15.5px] text-[#64748B] leading-relaxed">
                {currentStep.description}
              </p>

              <div className="mt-7 grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                {currentStep.bullets.map((bullet) => (
                  <div
                    key={bullet}
                    className="flex items-center gap-2.5 p-3.5 rounded-xl bg-[#F8FBF9] border border-[#E1EFE5] text-[13.5px] font-semibold text-[#0F172A]"
                  >
                    <CheckCircle2 className="w-4 h-4 text-[#009A60] shrink-0" />
                    <span>{bullet}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ─── H. PRICING (#pricing) ─────────────────────────────────────────── */}
      <section id="pricing" className="bg-white py-20 lg:py-24">
        <div className="max-w-7xl mx-auto px-6">
          <div className="max-w-3xl">
            <p className="text-[11.5px] font-bold uppercase tracking-[0.14em] text-[#009A60]">
              PRICING
            </p>
            <h2 className="mt-2 text-[32px] sm:text-[40px] font-extrabold tracking-[-0.02em] text-[#0F172A] leading-tight">
              Free for golfers. Clear plans for clubs.
            </h2>
          </div>

          <div className="mt-10 grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
            {/* Left Card: For Golfers */}
            <div className="lg:col-span-4 rounded-3xl bg-white border border-[#E1EFE5] p-7 sm:p-8 flex flex-col justify-between shadow-xs">
              <div>
                <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-[#009A60]">
                  FOR GOLFERS
                </p>
                <h3 className="mt-2 text-[32px] font-extrabold text-[#0F172A] tracking-tight">
                  Free forever
                </h3>
                <p className="mt-3 text-[14.5px] text-[#64748B] leading-relaxed">
                  Join tournaments, host group games, track your WHS handicap, score live and chat
                  with friends.
                </p>

                <ul className="mt-6 space-y-3 text-[14px] font-medium text-[#334155]">
                  {[
                    "Group games and live scoring",
                    "WHS handicap tracker",
                    "Friends on the course",
                  ].map((item) => (
                    <li key={item} className="flex items-center gap-2.5">
                      <CheckCircle2 className="w-4 h-4 text-[#009A60] shrink-0" />
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <Link
                href="/mobile-preview"
                className="mt-8 w-full inline-flex items-center justify-center py-3.5 px-5 rounded-xl bg-[#009A60] hover:bg-[#008754] text-white text-[14px] font-bold transition-colors no-underline"
              >
                Get the player app
              </Link>
            </div>

            {/* Right Card: For Clubs and Organizers */}
            <div className="lg:col-span-8 rounded-3xl bg-[#0F172A] text-white p-7 sm:p-8 flex flex-col justify-between shadow-xl">
              <div>
                <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-[#C9F26B]">
                  FOR CLUBS AND ORGANIZERS
                </p>
                <p className="mt-2 text-[15px] text-white/75 max-w-2xl">
                  Choose the plan that fits your club, plus a transparent 4% service fee on paid
                  tournament entries.
                </p>

                {/* 3 Nested Plans */}
                <div className="mt-6 grid grid-cols-1 md:grid-cols-3 gap-4">
                  {/* Starter Club */}
                  <div className="rounded-2xl bg-white/5 border border-white/10 p-5 flex flex-col justify-between">
                    <div>
                      <h4 className="text-[16px] font-extrabold text-white">Starter Club</h4>
                      <div className="mt-2 flex items-baseline gap-1">
                        <span className="text-[24px] font-extrabold text-white tabular-nums">
                          ₦{clubPlanPrices.starter.toLocaleString()}
                        </span>
                        <span className="text-[12px] font-medium text-white/60">/month</span>
                      </div>
                      <p className="mt-1.5 text-[12.5px] text-white/65">
                        Single events and a public board
                      </p>
                      <ul className="mt-4 space-y-2 text-[13px] text-white/85">
                        <li className="flex items-center gap-2">
                          <Check className="w-3.5 h-3.5 text-[#009A60]" />
                          1 active event
                        </li>
                        <li className="flex items-center gap-2">
                          <Check className="w-3.5 h-3.5 text-[#009A60]" />
                          Public leaderboards
                        </li>
                      </ul>
                    </div>
                  </div>

                  {/* Championship Club (Most Chosen) */}
                  <div className="relative rounded-2xl bg-white/10 border-2 border-[#009A60] p-5 flex flex-col justify-between">
                    <span className="absolute -top-3 left-4 px-2.5 py-0.5 rounded-full bg-[#C9F26B] text-[#0F3D2E] text-[10px] font-extrabold uppercase tracking-wider">
                      MOST CHOSEN
                    </span>
                    <div>
                      <h4 className="text-[16px] font-extrabold text-white mt-1">
                        Championship Club
                      </h4>
                      <div className="mt-2 flex items-baseline gap-1">
                        <span className="text-[24px] font-extrabold text-[#C9F26B] tabular-nums">
                          ₦{clubPlanPrices.championship.toLocaleString()}
                        </span>
                        <span className="text-[12px] font-medium text-white/70">/month</span>
                      </div>
                      <p className="mt-1.5 text-[12.5px] text-white/75">
                        Multi-day events, TV mode and payouts
                      </p>
                      <ul className="mt-4 space-y-2 text-[13px] text-white/95">
                        <li className="flex items-center gap-2">
                          <Check className="w-3.5 h-3.5 text-[#C9F26B]" />
                          Unlimited events
                        </li>
                        <li className="flex items-center gap-2">
                          <Check className="w-3.5 h-3.5 text-[#C9F26B]" />
                          Clubhouse TV mode
                        </li>
                        <li className="flex items-center gap-2">
                          <Check className="w-3.5 h-3.5 text-[#C9F26B]" />
                          Payout ledger
                        </li>
                      </ul>
                    </div>
                  </div>

                  {/* Tour Enterprise */}
                  <div className="rounded-2xl bg-white/5 border border-white/10 p-5 flex flex-col justify-between">
                    <div>
                      <h4 className="text-[16px] font-extrabold text-white">Tour Enterprise</h4>
                      <div className="mt-2 flex items-baseline gap-1">
                        <span className="text-[24px] font-extrabold text-white tabular-nums">
                          ₦{clubPlanPrices.enterprise.toLocaleString()}
                        </span>
                        <span className="text-[12px] font-medium text-white/60">/month</span>
                      </div>
                      <p className="mt-1.5 text-[12.5px] text-white/65">
                        Many clubs and a season calendar
                      </p>
                      <ul className="mt-4 space-y-2 text-[13px] text-white/85">
                        <li className="flex items-center gap-2">
                          <Check className="w-3.5 h-3.5 text-[#009A60]" />
                          Multi-club admin
                        </li>
                        <li className="flex items-center gap-2">
                          <Check className="w-3.5 h-3.5 text-[#009A60]" />
                          Custom reporting
                        </li>
                      </ul>
                    </div>
                  </div>
                </div>
              </div>

              <div className="mt-7">
                <Link
                  href="/signup-organisation"
                  className="inline-flex items-center justify-center gap-2 px-6 py-3.5 rounded-xl bg-white hover:bg-[#F4F7F5] text-[#0F172A] text-[14px] font-bold transition-colors no-underline"
                >
                  Start organizer signup
                  <ArrowRight className="w-4 h-4 text-[#009A60]" />
                </Link>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ─── I. FINAL CTA BANNER ───────────────────────────────────────────── */}
      <section className="bg-white pb-20 lg:pb-24">
        <div className="max-w-7xl mx-auto px-6">
          <div className="rounded-3xl bg-gradient-to-r from-[#009A60] to-[#0F3D2E] px-8 py-14 sm:px-14 sm:py-16 text-center text-white shadow-xl">
            <h2 className="text-[28px] sm:text-[38px] font-extrabold tracking-[-0.02em] max-w-2xl mx-auto leading-tight">
              Ready to modernize your golf club, or tee off with friends?
            </h2>
            <div className="mt-8 flex flex-wrap items-center justify-center gap-3.5">
              <Link
                href="/mobile-preview"
                className="px-6 py-3.5 rounded-xl bg-white hover:bg-[#F4F7F5] text-[#0F172A] text-[14.5px] font-bold transition-colors no-underline"
              >
                Get started free
              </Link>
              <Link
                href="/signup-organisation"
                className="px-6 py-3.5 rounded-xl bg-white/10 hover:bg-white/20 border border-white/25 text-white text-[14.5px] font-bold transition-colors no-underline"
              >
                Host a club event
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* ─── J. FOOTER ─────────────────────────────────────────────────────── */}
      <footer className="bg-white border-t border-[#E1EFE5] py-14">
        <div className="max-w-7xl mx-auto px-6">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-10">
            <div>
              <a href="#top" className="inline-flex items-center gap-2.5 no-underline">
                <span className="w-8 h-8 rounded-lg bg-[#0F172A] flex items-center justify-center">
                  <Flag className="w-4 h-4 text-[#009A60] stroke-[2.5]" />
                </span>
                <span className="text-[17px] font-extrabold tracking-tight text-[#0F172A]">
                  Openclub 
                </span>
              </a>
              <p className="mt-3 text-[13.5px] text-[#64748B] leading-relaxed max-w-xs">
                The operating system for golf clubs, official tournaments and everyday golfers.
              </p>
            </div>

            <div>
              <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-[#94A3B8]">
                PRODUCT
              </p>
              <ul className="mt-3.5 space-y-2.5 text-[14px] text-[#475569]">
                <li>
                  <a href="#leaderboards" className="hover:text-[#0F172A] no-underline">
                    Live leaderboards
                  </a>
                </li>
                <li>
                  <a href="#play-modes" className="hover:text-[#0F172A] no-underline">
                    Club event vs group game
                  </a>
                </li>
                <li>
                  <a href="#coaching" className="hover:text-[#0F172A] no-underline">
                    Pro coaching
                  </a>
                </li>
                <li>
                  <Link href="/mobile-preview" className="hover:text-[#0F172A] no-underline">
                    Player app
                  </Link>
                </li>
              </ul>
            </div>

            <div>
              <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-[#94A3B8]">
                FOR CLUBS
              </p>
              <ul className="mt-3.5 space-y-2.5 text-[14px] text-[#475569]">
                <li>
                  <Link href="/signup-organisation" className="hover:text-[#0F172A] no-underline">
                    Organizer signup
                  </Link>
                </li>
                <li>
                  <Link
                    href={
                      selectedTournament
                        ? `/tv/leaderboard/${selectedTournament.id}`
                        : "#leaderboards"
                    }
                    className="hover:text-[#0F172A] no-underline"
                  >
                    TV mode
                  </Link>
                </li>
                <li>
                  <a href="#pricing" className="hover:text-[#0F172A] no-underline">
                    Pricing
                  </a>
                </li>
              </ul>
            </div>

            <div>
              <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-[#94A3B8]">
                COMPANY
              </p>
              <ul className="mt-3.5 space-y-2.5 text-[14px] text-[#475569]">
                <li>
                  <Link href="/login" className="hover:text-[#0F172A] no-underline">
                    Admin sign in
                  </Link>
                </li>
                <li>
                  <Link href="/mobile-preview" className="hover:text-[#0F172A] no-underline">
                    Golfer sign in
                  </Link>
                </li>
                <li>
                  <a href="#clubs" className="hover:text-[#0F172A] no-underline">
                    How it works
                  </a>
                </li>
              </ul>
            </div>
          </div>

          <div className="mt-12 pt-6 border-t border-[#E1EFE5] text-center text-[13px] text-[#94A3B8]">
            © {new Date().getFullYear()} Openclub Golf
          </div>
        </div>
      </footer>
    </div>
  );
}
