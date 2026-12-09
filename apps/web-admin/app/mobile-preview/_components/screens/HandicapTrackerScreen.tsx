"use client";

import React, { useMemo, useState } from "react";
import {
  ArrowLeftIcon,
  ArrowTrendingDownIcon,
  ArrowTrendingUpIcon,
  MinusIcon,
  PencilSquareIcon,
  PlusIcon,
  ShareIcon,
  TrophyIcon,
} from "@heroicons/react/24/solid";
import { Target } from "lucide-react";

type TimeframeKey = "3M" | "6M" | "1Y";

function getWhsCountingMeta(roundsCount: number): {
  countingCount: number;
  shortLabel: string;
  windowCount: number;
} {
  const windowCount = Math.min(20, Math.max(0, roundsCount));
  if (roundsCount < 3) {
    return { countingCount: 0, shortLabel: `${roundsCount} of 3`, windowCount: 3 };
  }
  if (roundsCount <= 5) return { countingCount: 1, shortLabel: `1 of ${windowCount}`, windowCount };
  if (roundsCount <= 8) return { countingCount: 2, shortLabel: `2 of ${windowCount}`, windowCount };
  if (roundsCount <= 11) return { countingCount: 3, shortLabel: `3 of ${windowCount}`, windowCount };
  if (roundsCount <= 14) return { countingCount: 4, shortLabel: `4 of ${windowCount}`, windowCount };
  if (roundsCount <= 16) return { countingCount: 5, shortLabel: `5 of ${windowCount}`, windowCount };
  if (roundsCount <= 18) return { countingCount: 6, shortLabel: `6 of ${windowCount}`, windowCount };
  if (roundsCount === 19) return { countingCount: 7, shortLabel: "7 of 19", windowCount: 19 };
  return { countingCount: 8, shortLabel: "8 of 20", windowCount: 20 };
}

function parseTimestamp(item: any): number {
  const raw = item?.recordedAt || item?.date;
  if (!raw) return 0;
  const ts = new Date(raw).getTime();
  return Number.isFinite(ts) ? ts : 0;
}

const HANDICAP_FAQS = [
  {
    id: "what",
    question: "What is a handicap index?",
    answer:
      "A Handicap Index is an official portable measure of your demonstrated golfing ability under the World Handicap System (WHS). Lower numbers represent stronger scoring ability, allowing golfers of all skill levels to compete fairly.",
  },
  {
    id: "how-calc",
    question: "How is it calculated?",
    answer:
      "After each attested 18-hole round, your score differential is computed using your gross score, the course rating, and the slope rating. Your index is the average of your best differentials (up to the best 8 of your most recent 20 rounds).",
  },
  {
    id: "how-use",
    question: "How do I use it?",
    answer:
      "Before a round or tournament, your Handicap Index is converted into a Course Handicap for the specific tees you are playing. That determines how many handicap strokes you receive for net scoring.",
  },
];

export function HandicapTrackerScreen({ ctx }: { ctx: any }) {
  const {
    targetScreen,
    switchScreen,
    handicapProfile,
    isLoadingHandicapProfile,
    authenticatedPlayer,
    renderHandicapTrackerSkeleton,
    currentIsPro,
    showToast,
    isTablet,
  } = ctx;

  const [timeframe, setTimeframe] = useState<TimeframeKey>("3M");
  const [selectedPointIdx, setSelectedPointIdx] = useState<number | null>(null);
  const [showAllRounds, setShowAllRounds] = useState(false);
  const [openFaqId, setOpenFaqId] = useState<string | null>(null);

  // Real attested rounds from PostgreSQL (zero hardcoded mock data)
  const realRounds = useMemo(() => {
    const raw = Array.isArray(handicapProfile?.recentRounds) ? handicapProfile.recentRounds : [];
    return raw.map((r: any, idx: number) => {
      const month = String(r.month || "JAN");
      const formattedMonth =
        month.length >= 3
          ? month.charAt(0).toUpperCase() + month.slice(1, 3).toLowerCase()
          : month;
      const dayNum = String(r.day || "1").replace(/^0+/, "") || "1";
      return {
        id: String(r.id || `round_${idx}`),
        dateLabel: `${formattedMonth} ${dayNum}`,
        courseName: String(r.courseName || r.tournamentName || "Golf Course"),
        gross: Number(r.grossScore ?? r.netScore ?? 0),
        diff: r.scoreDifferential != null ? Number(r.scoreDifferential) : null,
        counts: r.status === "COUNTED" || Boolean(r.isCounting),
        recordedAt: r.recordedAt || r.date || null,
      };
    });
  }, [handicapProfile]);

  const realRoundsCount = Math.max(
    Number(handicapProfile?.roundsCount ?? 0),
    realRounds.length,
  );

  const countingMeta = useMemo(() => getWhsCountingMeta(realRoundsCount), [realRoundsCount]);

  // Real Handicap Index
  const numericIndex = useMemo(() => {
    if (currentIsPro) return 0;
    const candidate =
      realRoundsCount >= 3
        ? (handicapProfile?.calculatedIndex ?? handicapProfile?.handicapIndex ?? authenticatedPlayer?.handicap)
        : (handicapProfile?.handicapIndex ?? authenticatedPlayer?.handicap);
    const n = Number(candidate);
    return Number.isFinite(n) && n >= 0 ? n : null;
  }, [currentIsPro, realRoundsCount, handicapProfile, authenticatedPlayer?.handicap]);

  // Best (lowest) differential / index from real DB rounds
  const bestMetric = useMemo(() => {
    if (handicapProfile?.lowHandicapIndex != null && realRoundsCount > 0) {
      return Number(handicapProfile.lowHandicapIndex).toFixed(1);
    }
    const diffs = realRounds
      .map((r: any) => r.diff)
      .filter((d: number | null): d is number => d !== null && Number.isFinite(d));
    if (diffs.length > 0) return Math.min(...diffs).toFixed(1);
    return "—";
  }, [handicapProfile, realRounds, realRoundsCount]);

  // Real date-filtered index trend points for selected timeframe (3M / 6M / 1Y)
  const filteredTrend = useMemo(() => {
    const rawTrend: any[] = Array.isArray(handicapProfile?.indexTrend) ? handicapProfile.indexTrend : [];
    if (rawTrend.length === 0) return [];
    const days = timeframe === "3M" ? 90 : timeframe === "6M" ? 180 : 365;
    const cutoff = Date.now() - days * 24 * 60 * 60 * 1000;
    const inRange = rawTrend.filter((pt) => {
      const ts = parseTimestamp(pt);
      return ts === 0 || ts >= cutoff;
    });
    return inRange.map((pt, idx) => {
      const m = String(pt.month || "");
      const shortMonth =
        m.length >= 3 ? m.charAt(0).toUpperCase() + m.slice(1, 3).toLowerCase() : pt.label || `R${idx + 1}`;
      const val = Number(pt.index ?? pt.differential ?? 0);
      return {
        key: `${pt.date || idx}_${idx}`,
        shortMonth,
        fullLabel: pt.label || shortMonth,
        value: Number.isFinite(val) ? val : 0,
      };
    });
  }, [handicapProfile, timeframe]);

  // Real timeframe trend delta (computed from filtered real DB points)
  const timeframeDelta = useMemo(() => {
    if (filteredTrend.length >= 2) {
      const delta = Number((filteredTrend[filteredTrend.length - 1].value - filteredTrend[0].value).toFixed(1));
      return delta;
    }
    if (handicapProfile?.trendDelta != null && realRoundsCount >= 2) {
      return Number(handicapProfile.trendDelta);
    }
    return null;
  }, [filteredTrend, handicapProfile, realRoundsCount]);

  // Smart Next Goal computed dynamically from real index & round count
  const nextGoal = useMemo(() => {
    if (currentIsPro) {
      return {
        heading: "Scratch (0.0)",
        progressPct: 100,
        footer: "Professional status active. Post tournament rounds to keep your scoring record current.",
      };
    }
    if (realRoundsCount < 3) {
      const remaining = 3 - realRoundsCount;
      return {
        heading: "Establish Index",
        progressPct: Math.round((realRoundsCount / 3) * 100),
        footer: `${remaining} more ${remaining === 1 ? "round" : "rounds"} to go. Keep posting scores to unlock your official WHS index.`,
      };
    }
    const idx = numericIndex ?? 0;
    if (idx <= 0) {
      return {
        heading: "Scratch 0.0",
        progressPct: 100,
        footer: "You have reached scratch! Keep posting attested scores to maintain your index.",
      };
    }
    // Next clean 0.5 or whole-number target below current index (e.g., 8.4 -> 8.0, 8.0 -> 7.5)
    const floorWhole = Math.floor(idx);
    const target = idx - floorWhole > 0.05 ? floorWhole : Math.max(0, Number((idx - 0.5).toFixed(1)));
    const gap = Number((idx - target).toFixed(1));
    const stepSpan = idx - floorWhole > 0.05 ? 1.0 : 0.5;
    const progressPct = Math.max(12, Math.min(95, Math.round(((stepSpan - gap) / stepSpan) * 100)));
    return {
      heading: `Index ${target.toFixed(1)}`,
      progressPct,
      footer: `${gap.toFixed(1)} to go. Keep posting scores to reach it.`,
    };
  }, [currentIsPro, realRoundsCount, numericIndex]);

  if (targetScreen !== "handicap-tracker") return null;

  if (isLoadingHandicapProfile && !handicapProfile) {
    return renderHandicapTrackerSkeleton();
  }

  const displayIndex = currentIsPro ? "0.0" : numericIndex !== null ? numericIndex.toFixed(1) : "—";
  const playingAtCourse =
    realRounds[0]?.courseName ||
    authenticatedPlayer?.club ||
    "Home Club";
  const courseStrokes = numericIndex !== null ? Math.round(numericIndex) : "—";

  const timeframeLabel = timeframe === "3M" ? "3 months" : timeframe === "6M" ? "6 months" : "1 year";

  // Interactive Chart geometry (real DB points only)
  const chartPoints = (() => {
    if (filteredTrend.length < 2) return null;
    const vals = filteredTrend.map((p) => p.value);
    const minVal = Math.min(...vals);
    const maxVal = Math.max(...vals);
    const pad = Math.max(0.4, (maxVal - minVal) * 0.25);
    const lo = minVal - pad;
    const hi = maxVal + pad;
    const span = Math.max(0.5, hi - lo);

    const pts = filteredTrend.map((p, i) => {
      const x = Math.round(24 + (i / (filteredTrend.length - 1)) * 252);
      // Higher index higher on chart, lower index lower (matches wireframe "downward = improving")
      const y = Math.round(18 + ((hi - p.value) / span) * 86);
      return { ...p, x, y, idx: i };
    });
    const polyline = pts.map((p) => `${p.x},${p.y}`).join(" ");
    const activeIdx =
      selectedPointIdx !== null && selectedPointIdx < pts.length
        ? selectedPointIdx
        : pts.length - 1;
    return { pts, polyline, activePoint: pts[activeIdx], activeIdx };
  })();

  const visibleRounds = showAllRounds ? realRounds : realRounds.slice(0, 5);

  const handleShareHandicap = async () => {
    const shareText = `OpenClubOS Handicap Index: ${displayIndex} (${realRoundsCount} rounds · Best ${bestMetric})`;
    try {
      if (typeof navigator !== "undefined" && navigator.share) {
        await navigator.share({ title: "My OpenClubOS Handicap", text: shareText });
        return;
      }
      if (typeof navigator !== "undefined" && navigator.clipboard) {
        await navigator.clipboard.writeText(shareText);
        showToast("Handicap summary copied to clipboard", "success", "SHARED");
        return;
      }
    } catch {
      // User cancelled share dialog
    }
    showToast(shareText, "success", "HANDICAP INDEX");
  };

  return (
    <div className="flex-1 h-full flex flex-col bg-[#f5f1e6] text-[#0f3d2e] relative overflow-hidden select-none font-sans">
      {/* 1. TOP HEADER BAR */}
      <header className="w-full px-4 pt-5 pb-3 flex items-center justify-between sticky top-0 z-30 bg-[#f5f1e6]/95 backdrop-blur-md shrink-0">
        <button
          type="button"
          onClick={() => switchScreen("hub")}
          className="w-10 h-10 rounded-full bg-[#fffdf7] border border-[#0f3d2e]/20 shadow-xs hover:bg-white hover:border-[#0f3d2e]/30 active:scale-95 grid place-items-center text-[#0f3d2e] transition-all cursor-pointer shrink-0"
          aria-label="Go back"
          title="Back to Home"
        >
          <ArrowLeftIcon className="w-4 h-4" />
        </button>

        <h1
          className="font-serif text-[20px] font-bold text-[#0f3d2e] tracking-tight"
          style={{ fontFamily: "'Fraunces', Georgia, Cambria, serif" }}
        >
          Handicap
        </h1>

        <button
          type="button"
          onClick={handleShareHandicap}
          className="w-10 h-10 rounded-full bg-[#fffdf7] border border-[#0f3d2e]/20 shadow-xs hover:bg-white hover:border-[#0f3d2e]/30 active:scale-95 grid place-items-center text-[#0f3d2e] transition-all cursor-pointer shrink-0"
          aria-label="Share handicap"
          title="Share Handicap"
        >
          <ShareIcon className="w-4 h-4" />
        </button>
      </header>

      {/* SCROLLABLE BODY */}
      <div className="flex-1 overflow-y-auto scrollbar-hide">
        <div className={`w-full ${isTablet ? "max-w-xl" : "max-w-sm"} mx-auto px-4 pt-1 pb-24 space-y-4`}>
          {/* 2. HERO HANDICAP INDEX CARD (Dark Forest Green) */}
          <section className="rounded-[24px] bg-[#0f3d2e] text-[#fffdf7] p-5 relative overflow-hidden shadow-[0_12px_28px_rgba(15,61,46,0.18)]">
            {/* Subtle top-right circular backdrop arc */}
            <div className="absolute -right-8 -top-10 w-40 h-40 rounded-full bg-white/[0.06] pointer-events-none" />

            {/* Top Row: Left Index + Right Playing At */}
            <div className="relative z-10 flex items-start justify-between gap-3">
              {/* Left Column */}
              <div className="min-w-0">
                <span className="text-[10.5px] font-semibold tracking-[0.14em] text-[#4ADE80] uppercase block">
                  HANDICAP INDEX
                </span>
                <div
                  className="font-serif text-[52px] font-bold leading-none text-[#fffdf7] tabular-nums mt-1.5"
                  style={{ fontFamily: "'Fraunces', Georgia, Cambria, serif" }}
                >
                  {displayIndex}
                </div>

                {/* Trend Pill Badge */}
                <div className="mt-3">
                  {timeframeDelta !== null && timeframeDelta !== 0 ? (
                    <span
                      className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[11.5px] font-medium ${
                        timeframeDelta < 0
                          ? "bg-[#22C55E]/18 text-[#4ADE80]"
                          : "bg-amber-400/18 text-amber-200"
                      }`}
                    >
                      {timeframeDelta < 0 ? (
                        <ArrowTrendingDownIcon className="w-3.5 h-3.5 shrink-0" />
                      ) : (
                        <ArrowTrendingUpIcon className="w-3.5 h-3.5 shrink-0" />
                      )}
                      <span>
                        {timeframeDelta < 0
                          ? `Down ${Math.abs(timeframeDelta).toFixed(1)} in ${timeframeLabel}`
                          : `Up ${timeframeDelta.toFixed(1)} in ${timeframeLabel}`}
                      </span>
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[11.5px] font-medium bg-white/10 text-white/80">
                      {currentIsPro
                        ? "Professional · Scratch"
                        : realRoundsCount < 3
                          ? `${realRoundsCount} of 3 rounds to establish`
                          : `Steady over ${timeframeLabel}`}
                    </span>
                  )}
                </div>
              </div>

              {/* Right Column: Playing At */}
              <div className="text-right shrink-0 max-w-[130px] pt-0.5">
                <span className="text-[9.5px] font-semibold tracking-[0.14em] text-white/60 uppercase block">
                  PLAYING AT
                </span>
                <p className="text-[13.5px] font-bold text-white leading-snug mt-0.5 truncate">
                  {playingAtCourse}
                </p>
                <div
                  className="font-serif text-[28px] font-bold text-white leading-none mt-1.5 tabular-nums"
                  style={{ fontFamily: "'Fraunces', Georgia, Cambria, serif" }}
                >
                  {courseStrokes}
                </div>
                <span className="text-[11px] font-normal text-white/60 block mt-0.5">
                  strokes
                </span>
              </div>
            </div>

            {/* Middle Row: 3 Translucent Inner Stat Tiles */}
            <div className="relative z-10 grid grid-cols-3 gap-2.5 mt-4">
              <div className="rounded-[14px] bg-white/[0.08] border border-white/[0.06] px-3 py-2.5">
                <span className="text-[9.5px] font-semibold tracking-[0.12em] text-white/60 uppercase block">
                  BEST
                </span>
                <span className="text-[16px] font-bold text-white leading-tight mt-1 block tabular-nums">
                  {bestMetric}
                </span>
              </div>

              <div className="rounded-[14px] bg-white/[0.08] border border-white/[0.06] px-3 py-2.5">
                <span className="text-[9.5px] font-semibold tracking-[0.12em] text-white/60 uppercase block">
                  ROUNDS
                </span>
                <span className="text-[16px] font-bold text-white leading-tight mt-1 block tabular-nums">
                  {realRoundsCount}
                </span>
              </div>

              <div className="rounded-[14px] bg-white/[0.08] border border-white/[0.06] px-3 py-2.5">
                <span className="text-[9.5px] font-semibold tracking-[0.12em] text-white/60 uppercase block">
                  COUNTING
                </span>
                <span className="text-[15px] font-bold text-white leading-tight mt-1 block whitespace-nowrap tabular-nums">
                  {countingMeta.shortLabel}
                </span>
              </div>
            </div>

            {/* Bottom Helper Copy */}
            <p className="relative z-10 text-[12px] font-normal text-white/65 leading-relaxed mt-3.5">
              Lower is better. Your index is your skill level, measured across your best rounds.
            </p>
          </section>

          {/* 3. TIMEFRAME SEGMENTED CONTROL */}
          <div
            className="grid grid-cols-3 p-1 rounded-[16px] bg-[#EAE6DD]"
            role="tablist"
            aria-label="Handicap trend timeframe"
          >
            {(
              [
                { id: "3M", label: "3 months" },
                { id: "6M", label: "6 months" },
                { id: "1Y", label: "1 year" },
              ] as const
            ).map((opt) => {
              const active = timeframe === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => {
                    setTimeframe(opt.id);
                    setSelectedPointIdx(null);
                  }}
                  className={`py-2.5 rounded-[12px] text-[12.5px] transition-all cursor-pointer ${
                    active
                      ? "bg-[#0f3d2e] text-white font-semibold shadow-xs"
                      : "text-[#0f3d2e]/65 hover:text-[#0f3d2e] font-medium"
                  }`}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>

          {/* 4. "YOUR INDEX OVER TIME" INTERACTIVE LINE CHART CARD */}
          <section className="rounded-[20px] bg-[#fffdf7] p-4 shadow-[0_4px_16px_rgba(15,61,46,0.05)] border border-[#0f3d2e]/6">
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <h2 className="text-[15px] font-bold text-[#0f3d2e] leading-snug">
                  Your index over time
                </h2>
                <p className="text-[12px] text-[#7A827E] mt-0.5">
                  Tap a point to see its value.
                </p>
              </div>
              {chartPoints?.activePoint && (
                <span className="px-3 py-1 rounded-full bg-[#E5F2EB] text-[#134E36] text-[12px] font-semibold shrink-0 tabular-nums">
                  {chartPoints.activePoint.shortMonth} · {chartPoints.activePoint.value.toFixed(1)}
                </span>
              )}
            </div>

            {chartPoints ? (
              <div className="mt-4">
                <svg viewBox="0 0 300 120" className="w-full h-32 overflow-visible">
                  {/* 3 subtle horizontal gridlines */}
                  <line x1="12" y1="24" x2="288" y2="24" stroke="#ECEAE4" strokeWidth="1" />
                  <line x1="12" y1="60" x2="288" y2="60" stroke="#ECEAE4" strokeWidth="1" />
                  <line x1="12" y1="96" x2="288" y2="96" stroke="#ECEAE4" strokeWidth="1" />

                  {/* Trend polyline */}
                  <polyline
                    points={chartPoints.polyline}
                    fill="none"
                    stroke="#0f3d2e"
                    strokeWidth="2.2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />

                  {/* Interactive Tappable Data Points */}
                  {chartPoints.pts.map((pt) => {
                    const isSelected = pt.idx === chartPoints.activeIdx;
                    return (
                      <g
                        key={pt.key}
                        onClick={() => setSelectedPointIdx(pt.idx)}
                        className="cursor-pointer"
                      >
                        {/* Invisible larger tap target */}
                        <circle cx={pt.x} cy={pt.y} r="14" fill="transparent" />
                        <circle
                          cx={pt.x}
                          cy={pt.y}
                          r={isSelected ? 5.5 : 4}
                          fill={isSelected ? "#22C55E" : "#FFFFFF"}
                          stroke="#0f3d2e"
                          strokeWidth="2.2"
                        />
                      </g>
                    );
                  })}
                </svg>

                {/* X-Axis Month Labels */}
                <div className="flex items-center justify-between px-3 mt-1">
                  {chartPoints.pts.map((pt) => {
                    const isSelected = pt.idx === chartPoints.activeIdx;
                    return (
                      <button
                        key={pt.key}
                        type="button"
                        onClick={() => setSelectedPointIdx(pt.idx)}
                        className={`text-[11px] cursor-pointer transition-colors ${
                          isSelected ? "font-semibold text-[#0f3d2e]" : "text-[#7A827E]"
                        }`}
                      >
                        {pt.shortMonth}
                      </button>
                    );
                  })}
                </div>
              </div>
            ) : (
              <div className="mt-4 py-6 rounded-2xl bg-[#f5f1e6] px-4 text-center">
                <p className="text-[12.5px] text-[#7A827E] leading-relaxed">
                  Post at least 2 attested rounds in the last {timeframeLabel} to view your interactive trend line.
                </p>
              </div>
            )}
          </section>

          {/* 5. NEXT GOAL CARD */}
          <section className="rounded-[20px] bg-[#fffdf7] p-4 shadow-[0_4px_16px_rgba(15,61,46,0.05)] border border-[#0f3d2e]/6">
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <span className="text-[10.5px] font-semibold tracking-[0.12em] text-[#7A827E] uppercase block">
                  NEXT GOAL
                </span>
                <h2
                  className="font-serif text-[20px] font-bold text-[#0f3d2e] leading-snug mt-0.5"
                  style={{ fontFamily: "'Fraunces', Georgia, Cambria, serif" }}
                >
                  {nextGoal.heading}
                </h2>
              </div>

              <div className="w-10 h-10 rounded-[12px] bg-[#c9f26b] border border-[#0f3d2e]/10 grid place-items-center text-[#0f3d2e] shrink-0">
                <Target className="w-5 h-5 stroke-[2.2]" />
              </div>
            </div>

            {/* Progress Bar */}
            <div className="w-full h-1.5 rounded-full bg-[#E5E2DA] overflow-hidden mt-3.5">
              <div
                className="h-full rounded-full bg-[#0f3d2e] transition-all duration-500"
                style={{ width: `${nextGoal.progressPct}%` }}
              />
            </div>

            <p className="text-[12px] text-[#7A827E] mt-2.5 leading-relaxed">
              {nextGoal.footer}
            </p>
          </section>

          {/* 6. RECENT ROUNDS SECTION */}
          <section className="pt-1">
            <div className="flex items-center justify-between mb-2.5 px-0.5">
              <span className="text-[11px] font-semibold tracking-[0.12em] text-[#7A827E] uppercase">
                RECENT ROUNDS
              </span>
              <span className="text-[11.5px] text-[#7A827E]">Lower is better</span>
            </div>

            {visibleRounds.length > 0 ? (
              <>
                <div className="space-y-2.5">
                  {visibleRounds.map((round: any) => (
                    <div
                      key={round.id}
                      className="rounded-[16px] bg-[#fffdf7] px-4 py-3.5 shadow-[0_2px_10px_rgba(15,61,46,0.04)] border border-[#0f3d2e]/6 flex items-center justify-between gap-3"
                    >
                      {/* Left: Date + Gross */}
                      <div className="w-[62px] shrink-0">
                        <div className="text-[12.5px] font-bold text-[#0f3d2e] leading-tight">
                          {round.dateLabel}
                        </div>
                        <div className="text-[11px] text-[#7A827E] mt-0.5 tabular-nums">
                          Gross {round.gross > 0 ? round.gross : "—"}
                        </div>
                      </div>

                      {/* Center: Course Name + COUNTS / NOT COUNTED */}
                      <div className="flex-1 min-w-0">
                        <div className="text-[14px] font-bold text-[#0f3d2e] truncate leading-snug">
                          {round.courseName}
                        </div>
                        {round.counts ? (
                          <span className="inline-block mt-1 px-2 py-0.5 rounded-[6px] bg-[#E5F2EB] text-[#134E36] text-[9.5px] font-bold uppercase tracking-wider">
                            COUNTS
                          </span>
                        ) : (
                          <span className="inline-block mt-1 text-[#7A827E] text-[9.5px] font-semibold uppercase tracking-wider">
                            NOT COUNTED
                          </span>
                        )}
                      </div>

                      {/* Right: Differential */}
                      <div className="text-right shrink-0">
                        <div
                          className="font-serif text-[20px] font-bold text-[#0f3d2e] leading-none tabular-nums"
                          style={{ fontFamily: "'Fraunces', Georgia, Cambria, serif" }}
                        >
                          {round.diff !== null ? round.diff.toFixed(1) : "—"}
                        </div>
                        <span className="text-[10.5px] text-[#7A827E] mt-0.5 block">
                          differential
                        </span>
                      </div>
                    </div>
                  ))}
                </div>

                {realRounds.length > 5 && (
                  <button
                    type="button"
                    onClick={() => setShowAllRounds((v) => !v)}
                    className="mt-3 w-full h-11 rounded-full bg-[#fffdf7] hover:bg-white border border-[#0f3d2e]/10 shadow-2xs text-[13px] font-bold text-[#0f3d2e] transition-all cursor-pointer"
                  >
                    {showAllRounds ? "Show fewer rounds" : `Show all ${realRounds.length} rounds`}
                  </button>
                )}
              </>
            ) : (
              /* Seamless #f5f1e6 Empty State when 0 real rounds logged */
              <div className="bg-[#f5f1e6] py-8 px-4 text-center">
                <div className="w-[96px] h-[96px] rounded-[30px] bg-[#c9f26b]/35 grid place-items-center mx-auto mb-4">
                  <div className="w-[72px] h-[72px] rounded-[22px] bg-[#c9f26b] border border-[#0f3d2e]/10 grid place-items-center text-[#0f3d2e]">
                    <TrophyIcon className="w-8 h-8" />
                  </div>
                </div>
                <h3
                  className="font-serif text-[20px] font-bold text-[#0f3d2e]"
                  style={{ fontFamily: "'Fraunces', Georgia, Cambria, serif" }}
                >
                  No rounds posted yet
                </h3>
                <p className="text-[13px] text-[#7A827E] mt-1.5 max-w-[260px] mx-auto leading-relaxed">
                  Post and attest your tournament rounds to populate your official WHS history here.
                </p>
              </div>
            )}
          </section>

          {/* 7. "NEW TO HANDICAPS? START HERE" FAQ ACCORDION */}
          <section className="pt-1">
            <span className="text-[11px] font-semibold tracking-[0.12em] text-[#7A827E] uppercase block mb-2.5 px-0.5">
              NEW TO HANDICAPS? START HERE
            </span>
            <div className="space-y-2.5">
              {HANDICAP_FAQS.map((faq) => {
                const isOpen = openFaqId === faq.id;
                return (
                  <div
                    key={faq.id}
                    className="rounded-[16px] bg-[#fffdf7] shadow-[0_2px_10px_rgba(15,61,46,0.04)] border border-[#0f3d2e]/6 overflow-hidden"
                  >
                    <button
                      type="button"
                      onClick={() => setOpenFaqId(isOpen ? null : faq.id)}
                      className="w-full px-4 py-3.5 flex items-center justify-between gap-3 text-left cursor-pointer"
                    >
                      <span className="text-[14px] font-bold text-[#0f3d2e] leading-snug">
                        {faq.question}
                      </span>
                      {isOpen ? (
                        <MinusIcon className="w-4 h-4 text-[#0f3d2e] shrink-0" />
                      ) : (
                        <PlusIcon className="w-4 h-4 text-[#0f3d2e] shrink-0" />
                      )}
                    </button>
                    {isOpen && (
                      <div className="px-4 pb-3.5 text-[12.5px] text-[#7A827E] leading-relaxed border-t border-[#0f3d2e]/6 pt-2.5">
                        {faq.answer}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </section>
        </div>
      </div>

      {/* 8. FLOATING PRIMARY CTA ("Post a new score") */}
      <div className="absolute bottom-4 left-4 right-4 z-30 pointer-events-none">
        <div className={`w-full ${isTablet ? "max-w-xl" : "max-w-sm"} mx-auto pointer-events-auto`}>
          <button
            type="button"
            onClick={() => switchScreen("scoring")}
            className="w-full h-[52px] rounded-[16px] bg-[#0f3d2e] hover:bg-[#1f6b4f] active:scale-[0.99] text-white font-bold text-[15px] shadow-[0_10px_28px_rgba(15,61,46,0.28)] flex items-center justify-center gap-2 transition-all cursor-pointer"
          >
            <PencilSquareIcon className="w-5 h-5" />
            <span>Post a new score</span>
          </button>
        </div>
      </div>
    </div>
  );
}
