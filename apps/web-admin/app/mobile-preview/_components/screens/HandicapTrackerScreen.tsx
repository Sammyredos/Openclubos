"use client";

import React, { useEffect, useMemo, useState } from "react";
import {
  ArrowLeftIcon,
  ArrowRightIcon,
  ArrowTrendingDownIcon,
  ArrowTrendingUpIcon,
  CalculatorIcon,
  ChartBarIcon,
  CheckBadgeIcon,
  SparklesIcon,
  TrophyIcon,
} from "@heroicons/react/24/solid";

type TrendPeriod = "3M" | "6M" | "1Y" | "ALL";

interface CourseTeeOption {
  id: string;
  name: string;
  color?: string | null;
  courseRating?: number | null;
  slopeRating?: number | null;
  par?: number | null;
}

interface CourseCalcItem {
  id: string;
  name: string;
  par: number;
  teeBoxes: CourseTeeOption[];
}

function getWhsRuleSummary(roundsCount: number): {
  countingCount: number;
  adjustment: number;
  label: string;
} {
  if (roundsCount <= 0) return { countingCount: 0, adjustment: 0, label: "No attested rounds yet" };
  if (roundsCount < 3) return { countingCount: 0, adjustment: 0, label: `${3 - roundsCount} more ${3 - roundsCount === 1 ? "round" : "rounds"} to establish WHS index` };
  if (roundsCount === 3) return { countingCount: 1, adjustment: -2.0, label: "Best 1 of 3 (−2.0 WHS adj.)" };
  if (roundsCount === 4) return { countingCount: 1, adjustment: -1.0, label: "Best 1 of 4 (−1.0 WHS adj.)" };
  if (roundsCount === 5) return { countingCount: 1, adjustment: 0, label: "Best 1 of 5 rounds" };
  if (roundsCount === 6) return { countingCount: 2, adjustment: -1.0, label: "Best 2 of 6 (−1.0 WHS adj.)" };
  if (roundsCount <= 8) return { countingCount: 2, adjustment: 0, label: `Best 2 of ${roundsCount} rounds` };
  if (roundsCount <= 11) return { countingCount: 3, adjustment: 0, label: `Best 3 of ${roundsCount} rounds` };
  if (roundsCount <= 14) return { countingCount: 4, adjustment: 0, label: `Best 4 of ${roundsCount} rounds` };
  if (roundsCount <= 16) return { countingCount: 5, adjustment: 0, label: `Best 5 of ${roundsCount} rounds` };
  if (roundsCount <= 18) return { countingCount: 6, adjustment: 0, label: `Best 6 of ${roundsCount} rounds` };
  if (roundsCount === 19) return { countingCount: 7, adjustment: 0, label: "Best 7 of 19 rounds" };
  return { countingCount: 8, adjustment: 0, label: "Best 8 of last 20 rounds" };
}

function parseRoundTimestamp(r: any): number {
  const raw = r?.recordedAt || r?.date;
  if (!raw) return 0;
  const ts = new Date(raw).getTime();
  return Number.isFinite(ts) ? ts : 0;
}

export function HandicapTrackerScreen({ ctx }: { ctx: any }) {
  const {
    targetScreen,
    switchScreen,
    handicapProfile,
    isLoadingHandicapProfile,
    authenticatedPlayer,
    renderHandicapTrackerSkeleton,
    currentIsPro,
    isTablet,
  } = ctx;

  const [period, setPeriod] = useState<TrendPeriod>("ALL");
  const [showAllRounds, setShowAllRounds] = useState(false);

  // Live Course Handicap Calculator state (wired to real PostgreSQL courses)
  const [calcCourses, setCalcCourses] = useState<CourseCalcItem[]>([]);
  const [selectedCourseId, setSelectedCourseId] = useState<string>("");
  const [selectedTeeId, setSelectedTeeId] = useState<string>("");
  const [isLoadingCourses, setIsLoadingCourses] = useState(false);

  useEffect(() => {
    if (targetScreen !== "handicap-tracker" || calcCourses.length > 0) return;
    let cancelled = false;
    setIsLoadingCourses(true);
    const backendBase = process.env.NEXT_PUBLIC_API_URL || "/api";
    fetch(`${backendBase}/courses?take=60`, { credentials: "include" })
      .then((r) => (r.ok ? r.json() : null))
      .then((payload) => {
        if (cancelled || !payload) return;
        const rows: any[] = Array.isArray(payload)
          ? payload
          : Array.isArray(payload?.courses)
            ? payload.courses
            : Array.isArray(payload?.data)
              ? payload.data
              : [];
        const usable: CourseCalcItem[] = rows
          .filter((c) => c?.id && c?.name)
          .map((c) => {
            const tees: CourseTeeOption[] = Array.isArray(c.teeBoxes)
              ? c.teeBoxes
                  .filter((tb: any) => tb?.id && (tb?.slopeRating || tb?.courseRating))
                  .map((tb: any) => ({
                    id: String(tb.id),
                    name: String(tb.name || tb.color || "Standard Tee"),
                    color: tb.color || null,
                    courseRating: tb.courseRating != null ? Number(tb.courseRating) : null,
                    slopeRating: tb.slopeRating != null ? Number(tb.slopeRating) : null,
                    par: tb.par != null ? Number(tb.par) : Number(c.par || 72),
                  }))
              : [];
            return {
              id: String(c.id),
              name: String(c.name),
              par: Number(c.par || 72),
              teeBoxes: tees,
            };
          })
          .filter((c) => c.teeBoxes.length > 0);

        setCalcCourses(usable);
        if (usable.length > 0) {
          const homeClubName = String(authenticatedPlayer?.club || "").toLowerCase();
          const preferred =
            usable.find((c) => homeClubName && c.name.toLowerCase().includes(homeClubName.split(" ")[0])) ||
            usable[0];
          setSelectedCourseId(preferred.id);
          setSelectedTeeId(preferred.teeBoxes[0]?.id || "");
        }
      })
      .catch(() => {})
      .finally(() => {
        if (!cancelled) setIsLoadingCourses(false);
      });

    return () => {
      cancelled = true;
    };
  }, [targetScreen, calcCourses.length, authenticatedPlayer?.club]);

  // All real DB rounds (zero fake/dummy fallback!)
  const realRounds = useMemo(() => {
    const raw = Array.isArray(handicapProfile?.recentRounds) ? handicapProfile.recentRounds : [];
    return raw.map((r: any, idx: number) => ({
      id: String(r.id || `round_${idx}`),
      day: String(r.day || "01").padStart(2, "0"),
      month: String(r.month || "JAN").toUpperCase(),
      date: r.date || r.recordedAt || null,
      recordedAt: r.recordedAt || r.date || null,
      courseName: String(r.courseName || r.tournamentName || "Golf Course"),
      gross: Number(r.grossScore ?? r.netScore ?? 0),
      diff: r.scoreDifferential != null ? Number(r.scoreDifferential) : null,
      esrAdjustment: Number(r.esrAdjustment || 0),
      pccAdjustment: Number(r.pccAdjustment || 0),
      status: (r.status === "COUNTED" || r.isCounting ? "COUNTED" : "EXCLUDED") as "COUNTED" | "EXCLUDED",
    }));
  }, [handicapProfile]);

  const realRoundsCount = Math.max(
    Number(handicapProfile?.roundsCount ?? 0),
    realRounds.length,
  );

  const whsRule = useMemo(() => getWhsRuleSummary(realRoundsCount), [realRoundsCount]);

  // Real date-filtered trend points (never fake Bezier curves)
  const filteredTrend = useMemo(() => {
    const rawTrend: any[] = Array.isArray(handicapProfile?.indexTrend) ? handicapProfile.indexTrend : [];
    if (rawTrend.length === 0) return [];
    if (period === "ALL") return rawTrend;
    const now = Date.now();
    const days = period === "3M" ? 90 : period === "6M" ? 180 : 365;
    const cutoff = now - days * 24 * 60 * 60 * 1000;
    const inRange = rawTrend.filter((pt) => {
      const ts = parseRoundTimestamp(pt);
      return ts === 0 || ts >= cutoff;
    });
    return inRange;
  }, [handicapProfile, period]);

  // Compute real stats directly from PostgreSQL rounds (zero hardcoded numbers)
  const realStats = useMemo(() => {
    const grossValues = realRounds.map((r: any) => r.gross).filter((g: number) => g > 0);
    const diffValues = realRounds
      .map((r: any) => r.diff)
      .filter((d: number | null): d is number => d !== null && Number.isFinite(d));

    const bestRound =
      handicapProfile?.bestRoundGross != null
        ? String(handicapProfile.bestRoundGross)
        : grossValues.length > 0
          ? String(Math.min(...grossValues))
          : "—";

    const avgGross =
      handicapProfile?.averageGross != null
        ? Number(handicapProfile.averageGross).toFixed(1)
        : grossValues.length > 0
          ? (grossValues.reduce((a: number, b: number) => a + b, 0) / grossValues.length).toFixed(1)
          : "—";

    const lowIndex =
      handicapProfile?.lowHandicapIndex != null
        ? Number(handicapProfile.lowHandicapIndex).toFixed(1)
        : diffValues.length > 0
          ? Math.min(...diffValues).toFixed(1)
          : "—";

    // Smart Next-Round Insight: highest differential currently counting
    const countingDiffs = realRounds
      .filter((r: any) => r.status === "COUNTED" && r.diff !== null)
      .map((r: any) => r.diff as number);
    const highestCountingDiff = countingDiffs.length > 0 ? Math.max(...countingDiffs) : null;

    return { bestRound, avgGross, lowIndex, highestCountingDiff };
  }, [realRounds, handicapProfile]);

  const numericIndex = useMemo(() => {
    if (currentIsPro) return 0;
    const candidate =
      realRoundsCount >= 3
        ? (handicapProfile?.calculatedIndex ?? handicapProfile?.handicapIndex ?? authenticatedPlayer?.handicap)
        : (handicapProfile?.handicapIndex ?? authenticatedPlayer?.handicap);
    const n = Number(candidate);
    return Number.isFinite(n) && n >= 0 ? n : null;
  }, [currentIsPro, realRoundsCount, handicapProfile, authenticatedPlayer?.handicap]);

  const selectedCourse = useMemo(
    () => calcCourses.find((c) => c.id === selectedCourseId) || calcCourses[0] || null,
    [calcCourses, selectedCourseId],
  );

  const selectedTee = useMemo(
    () =>
      selectedCourse?.teeBoxes.find((tb) => tb.id === selectedTeeId) ||
      selectedCourse?.teeBoxes[0] ||
      null,
    [selectedCourse, selectedTeeId],
  );

  const computedCourseHandicap = useMemo(() => {
    if (numericIndex === null || !selectedTee) return null;
    const slope = selectedTee.slopeRating ?? 113;
    const cr = selectedTee.courseRating ?? selectedTee.par ?? selectedCourse?.par ?? 72;
    const par = selectedTee.par ?? selectedCourse?.par ?? 72;
    // Official WHS Course Handicap formula: Index * (Slope / 113) + (CR - Par)
    return Math.round(numericIndex * (slope / 113) + (cr - par));
  }, [numericIndex, selectedTee, selectedCourse]);

  if (targetScreen !== "handicap-tracker") return null;

  if (isLoadingHandicapProfile && !handicapProfile) {
    return renderHandicapTrackerSkeleton();
  }

  const displayHcpIndex =
    currentIsPro
      ? "0.0"
      : numericIndex !== null
        ? numericIndex.toFixed(1)
        : "—";

  const hasOfficialIndex = !currentIsPro && realRoundsCount >= 3;
  const trendDir = handicapProfile?.trendDirection || "FLAT";
  const trendDelta =
    handicapProfile?.trendDelta != null && realRoundsCount >= 2
      ? Number(handicapProfile.trendDelta)
      : null;

  const updatedAgoLabel =
    handicapProfile?.updatedAgoText && realRoundsCount > 0
      ? `${handicapProfile.updatedAgoText} · ${whsRule.label}`
      : currentIsPro
        ? "Professional status · Scratch index"
        : whsRule.label;

  const visibleRounds = showAllRounds ? realRounds : realRounds.slice(0, 5);

  // Build real SVG chart coordinates when >= 2 real trend points exist
  const chartModel = (() => {
    if (filteredTrend.length < 2) return null;
    const values = filteredTrend.map((p: any) => Number(p.index ?? p.differential ?? 0));
    const minVal = Math.min(...values);
    const maxVal = Math.max(...values);
    const range = Math.max(0.5, maxVal - minVal);
    const coords = filteredTrend.map((pt: any, i: number) => {
      const val = Number(pt.index ?? pt.differential ?? 0);
      const x = Math.round(8 + (i / (filteredTrend.length - 1)) * 284);
      const normalized = (val - minVal) / range;
      const y = Math.round(108 - normalized * 78);
      return { x, y, val, label: pt.label || pt.date || "" };
    });
    const linePath = coords
      .map((c: any, idx: number) => `${idx === 0 ? "M" : "L"} ${c.x} ${c.y}`)
      .join(" ");
    const areaPath = `${linePath} L ${coords[coords.length - 1].x} 126 L ${coords[0].x} 126 Z`;
    const first = coords[0];
    const last = coords[coords.length - 1];
    return { coords, linePath, areaPath, first, last };
  })();

  // WHS unlock progress ring (0–3 rounds to establish, 0–20 full rolling window)
  const unlockTarget = realRoundsCount < 3 ? 3 : 20;
  const unlockCurrent = Math.min(unlockTarget, realRoundsCount);
  const progressFraction = unlockCurrent / unlockTarget;
  const ringRadius = 46;
  const ringCircumference = 2 * Math.PI * ringRadius;
  const ringOffset = ringCircumference * (1 - progressFraction);

  return (
    <div className="flex-1 h-full flex flex-col bg-[#f5f1e6] text-[#0f3d2e] relative overflow-hidden select-none font-sans">
      {/* Top Header */}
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

        <div className="text-center min-w-0 px-2">
          <h1
            className="font-serif text-[19px] font-bold text-[#0f3d2e] leading-tight"
            style={{ fontFamily: "'Fraunces', Georgia, Cambria, serif" }}
          >
            Handicap Tracker
          </h1>
          <p className="text-[10px] font-bold tracking-[0.16em] text-[#1f6b4f] uppercase mt-0.5">
            WHS OFFICIAL ANALYTICS
          </p>
        </div>

        <div className="w-10 h-10 shrink-0" />
      </header>

      {/* Main Scrollable Content */}
      <div className="flex-1 overflow-y-auto scrollbar-hide">
        <div className={`w-full ${isTablet ? "max-w-xl" : "max-w-sm"} mx-auto px-4 pt-2 pb-10 space-y-5`}>
          {/* 1. HERO HANDICAP CARD (Real DB Index + Stage Badge) */}
          <div className="rounded-[28px] bg-[#0f3d2e] text-[#fffdf7] p-5 relative overflow-hidden shadow-lg shadow-[#0f3d2e]/15">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[10.5px] font-semibold tracking-[0.18em] text-[#c9f26b] uppercase">
                {currentIsPro
                  ? "PROFESSIONAL SCRATCH"
                  : hasOfficialIndex
                    ? "OFFICIAL WHS INDEX"
                    : realRoundsCount > 0
                      ? "ESTABLISHING INDEX"
                      : "STARTING HANDICAP"}
              </span>

              {trendDelta !== null && hasOfficialIndex && (
                <span
                  className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-semibold ${
                    trendDir === "DOWN"
                      ? "bg-[#c9f26b] text-[#0f3d2e]"
                      : trendDir === "UP"
                        ? "bg-rose-400/20 text-rose-200"
                        : "bg-white/10 text-white/80"
                  }`}
                >
                  {trendDir === "DOWN" ? (
                    <ArrowTrendingDownIcon className="w-3.5 h-3.5" />
                  ) : trendDir === "UP" ? (
                    <ArrowTrendingUpIcon className="w-3.5 h-3.5" />
                  ) : null}
                  <span>{trendDelta > 0 ? `+${trendDelta.toFixed(1)}` : trendDelta.toFixed(1)}</span>
                </span>
              )}
            </div>

            <div className="mt-4 flex items-end justify-between gap-4">
              <div>
                <div
                  className="font-serif text-[52px] font-bold leading-none text-[#fffdf7] tabular-nums tracking-tight"
                  style={{ fontFamily: "'Fraunces', Georgia, Cambria, serif" }}
                >
                  {displayHcpIndex}
                </div>
                <p className="text-[12px] font-normal text-white/70 mt-2">{updatedAgoLabel}</p>
              </div>

              {/* Compact WHS Rolling Progress Ring (visible when < 20 rounds & not Pro) */}
              {!currentIsPro && realRoundsCount < 20 && (
                <div className="relative w-20 h-20 shrink-0 flex items-center justify-center">
                  <svg className="w-full h-full -rotate-90" viewBox="0 0 108 108">
                    <circle
                      cx="54"
                      cy="54"
                      r={ringRadius}
                      fill="none"
                      stroke="rgba(255,255,255,0.14)"
                      strokeWidth="8"
                    />
                    <circle
                      cx="54"
                      cy="54"
                      r={ringRadius}
                      fill="none"
                      stroke="#c9f26b"
                      strokeWidth="8"
                      strokeLinecap="round"
                      strokeDasharray={ringCircumference}
                      strokeDashoffset={ringOffset}
                    />
                  </svg>
                  <div className="absolute inset-0 flex flex-col items-center justify-center">
                    <span
                      className="font-serif text-[16px] font-bold text-white leading-none tabular-nums"
                      style={{ fontFamily: "'Fraunces', Georgia, Cambria, serif" }}
                    >
                      {unlockCurrent}/{unlockTarget}
                    </span>
                    <span className="text-[8.5px] font-semibold uppercase tracking-wider text-white/60 mt-0.5">
                      {realRoundsCount < 3 ? "TO UNLOCK" : "WINDOW"}
                    </span>
                  </div>
                </div>
              )}
            </div>

            {/* 3-Column Real KPI Strip (Event Overview divider pattern) */}
            <div className="grid grid-cols-3 divide-x divide-white/15 mt-5 text-center">
              <div className="px-1.5">
                <div
                  className="font-serif text-[22px] font-bold text-white leading-none tabular-nums"
                  style={{ fontFamily: "'Fraunces', Georgia, Cambria, serif" }}
                >
                  {realStats.bestRound}
                </div>
                <div className="text-[11px] font-normal text-white/65 mt-1.5">Best Gross</div>
              </div>
              <div className="px-1.5">
                <div
                  className="font-serif text-[22px] font-bold text-white leading-none tabular-nums"
                  style={{ fontFamily: "'Fraunces', Georgia, Cambria, serif" }}
                >
                  {realStats.avgGross}
                </div>
                <div className="text-[11px] font-normal text-white/65 mt-1.5">Avg Gross</div>
              </div>
              <div className="px-1.5">
                <div
                  className="font-serif text-[22px] font-bold text-[#c9f26b] leading-none tabular-nums"
                  style={{ fontFamily: "'Fraunces', Georgia, Cambria, serif" }}
                >
                  {realStats.lowIndex}
                </div>
                <div className="text-[11px] font-normal text-white/65 mt-1.5">
                  {hasOfficialIndex ? "Low Index" : "Low Diff"}
                </div>
              </div>
            </div>
          </div>

          {/* 2. SMART NEXT-ROUND INSIGHT BANNER */}
          {!currentIsPro && (
            <div className="rounded-[22px] bg-[#fffdf7] border border-[#0f3d2e]/10 p-4 flex items-start gap-3 shadow-2xs">
              <div className="w-10 h-10 rounded-xl bg-[#c9f26b] border border-[#0f3d2e]/10 grid place-items-center text-[#0f3d2e] shrink-0">
                <SparklesIcon className="w-5 h-5" />
              </div>
              <div className="min-w-0 flex-1">
                <h3 className="text-[13.5px] font-bold text-[#0f3d2e]">
                  {realRoundsCount === 0
                    ? "Unlock Your Official WHS Index"
                    : realRoundsCount < 3
                      ? `${3 - realRoundsCount} More ${3 - realRoundsCount === 1 ? "Round" : "Rounds"} to Establish Index`
                      : "Next-Round Target Insight"}
                </h3>
                <p className="text-[12.5px] text-[#0f3d2e]/65 mt-0.5 leading-relaxed">
                  {realRoundsCount === 0
                    ? "Complete and attest 3 tournament rounds (54 holes) to establish your official World Handicap System index."
                    : realRoundsCount < 3
                      ? `You have ${realRoundsCount} real attested ${realRoundsCount === 1 ? "round" : "rounds"} logged. Play ${3 - realRoundsCount} more to activate WHS calculation.`
                      : realStats.highestCountingDiff !== null
                        ? `Your highest counting differential is ${realStats.highestCountingDiff.toFixed(1)}. Post a differential below ${realStats.highestCountingDiff.toFixed(1)} in your next round to lower your index.`
                        : `Your index is calculated from ${whsRule.label.toLowerCase()} across ${realRoundsCount} attested rounds.`}
                </p>
              </div>
            </div>
          )}

          {/* 3. REAL DATE-FILTERED INDEX TREND CHART */}
          {realRoundsCount >= 2 && (
            <section className="rounded-[24px] bg-[#fffdf7] border border-[#0f3d2e]/10 p-4 shadow-2xs">
              <div className="flex items-center justify-between gap-2 mb-3">
                <div className="flex items-center gap-2">
                  <div className="w-8 h-8 rounded-lg bg-[#c9f26b] border border-[#0f3d2e]/10 grid place-items-center text-[#0f3d2e]">
                    <ChartBarIcon className="w-4 h-4" />
                  </div>
                  <div>
                    <h2 className="text-[14px] font-bold text-[#0f3d2e] leading-tight">Index Trend</h2>
                    <p className="text-[11px] text-[#0f3d2e]/55">
                      {filteredTrend.length} {filteredTrend.length === 1 ? "round" : "rounds"} in window
                    </p>
                  </div>
                </div>

                {/* Period Filter Pills */}
                <div className="flex items-center gap-1 rounded-xl bg-[#f5f1e6] border border-[#0f3d2e]/10 p-0.5">
                  {(["3M", "6M", "1Y", "ALL"] as TrendPeriod[]).map((p) => (
                    <button
                      key={p}
                      type="button"
                      onClick={() => setPeriod(p)}
                      className={`px-2 py-1 rounded-lg text-[10.5px] font-semibold transition-all cursor-pointer ${
                        period === p
                          ? "bg-[#0f3d2e] text-white shadow-xs"
                          : "text-[#0f3d2e]/60 hover:text-[#0f3d2e]"
                      }`}
                    >
                      {p}
                    </button>
                  ))}
                </div>
              </div>

              {chartModel ? (
                <div>
                  <svg viewBox="0 0 300 132" className="w-full h-32 overflow-visible">
                    <defs>
                      <linearGradient id="hcpRealArea" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" stopColor="#1f6b4f" stopOpacity="0.24" />
                        <stop offset="100%" stopColor="#1f6b4f" stopOpacity="0.01" />
                      </linearGradient>
                    </defs>
                    <path d={chartModel.areaPath} fill="url(#hcpRealArea)" />
                    <path
                      d={chartModel.linePath}
                      fill="none"
                      stroke="#0f3d2e"
                      strokeWidth="2.6"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                    {chartModel.coords.map((pt: any, i: number) => (
                      <circle
                        key={i}
                        cx={pt.x}
                        cy={pt.y}
                        r={i === chartModel.coords.length - 1 ? 4.5 : 2.5}
                        fill={i === chartModel.coords.length - 1 ? "#c9f26b" : "#0f3d2e"}
                        stroke="#0f3d2e"
                        strokeWidth={i === chartModel.coords.length - 1 ? 2 : 0}
                      />
                    ))}
                  </svg>
                  <div className="flex items-center justify-between text-[10.5px] font-semibold text-[#0f3d2e]/55 mt-1">
                    <span>
                      {chartModel.first.label} · {chartModel.first.val.toFixed(1)}
                    </span>
                    <span className="text-[#0f3d2e]">
                      {chartModel.last.label} · {chartModel.last.val.toFixed(1)}
                    </span>
                  </div>
                </div>
              ) : (
                <div className="py-6 text-center text-[12px] text-[#0f3d2e]/55">
                  Not enough attested rounds in the {period} window to plot a trend. Switch to{" "}
                  <button
                    type="button"
                    onClick={() => setPeriod("ALL")}
                    className="font-semibold text-[#1f6b4f] underline cursor-pointer"
                  >
                    ALL
                  </button>
                  .
                </div>
              )}
            </section>
          )}

          {/* 4. LIVE COURSE HANDICAP CALCULATOR (Wired to 60 Real PostgreSQL Courses) */}
          <section className="rounded-[24px] bg-[#fffdf7] border border-[#0f3d2e]/10 p-4 shadow-2xs">
            <div className="flex items-center justify-between gap-2 mb-3">
              <div className="flex items-center gap-2">
                <div className="w-8 h-8 rounded-lg bg-[#c9f26b] border border-[#0f3d2e]/10 grid place-items-center text-[#0f3d2e]">
                  <CalculatorIcon className="w-4 h-4" />
                </div>
                <div>
                  <h2 className="text-[14px] font-bold text-[#0f3d2e] leading-tight">
                    Course Handicap Calculator
                  </h2>
                  <p className="text-[11px] text-[#0f3d2e]/55">Live WHS slope &amp; rating lookup</p>
                </div>
              </div>

              {computedCourseHandicap !== null && (
                <div className="px-3 py-1.5 rounded-xl bg-[#0f3d2e] text-white text-right shrink-0">
                  <span
                    className="font-serif text-[18px] font-bold text-[#c9f26b] leading-none block tabular-nums"
                    style={{ fontFamily: "'Fraunces', Georgia, Cambria, serif" }}
                  >
                    {computedCourseHandicap}
                  </span>
                  <span className="text-[8.5px] font-semibold uppercase tracking-wider text-white/70">
                    CHCP
                  </span>
                </div>
              )}
            </div>

            {isLoadingCourses ? (
              <div className="h-16 rounded-xl bg-[#f5f1e6] animate-pulse" />
            ) : calcCourses.length > 0 ? (
              <div className="space-y-2.5">
                <div>
                  <label className="text-[10px] font-bold uppercase tracking-wider text-[#0f3d2e]/55 block mb-1">
                    Course ({calcCourses.length} rated courses)
                  </label>
                  <select
                    value={selectedCourse?.id || ""}
                    onChange={(e) => {
                      const nextCourse = calcCourses.find((c) => c.id === e.target.value);
                      setSelectedCourseId(e.target.value);
                      setSelectedTeeId(nextCourse?.teeBoxes[0]?.id || "");
                    }}
                    className="w-full rounded-xl bg-[#f5f1e6] border border-[#0f3d2e]/12 px-3 py-2 text-[12.5px] font-medium text-[#0f3d2e] focus:outline-none focus:border-[#1f6b4f]"
                  >
                    {calcCourses.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                </div>

                {selectedCourse && selectedCourse.teeBoxes.length > 0 && (
                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label className="text-[10px] font-bold uppercase tracking-wider text-[#0f3d2e]/55 block mb-1">
                        Tee Box
                      </label>
                      <select
                        value={selectedTee?.id || ""}
                        onChange={(e) => setSelectedTeeId(e.target.value)}
                        className="w-full rounded-xl bg-[#f5f1e6] border border-[#0f3d2e]/12 px-3 py-2 text-[12.5px] font-medium text-[#0f3d2e] focus:outline-none focus:border-[#1f6b4f]"
                      >
                        {selectedCourse.teeBoxes.map((tb) => (
                          <option key={tb.id} value={tb.id}>
                            {tb.name}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div className="rounded-xl bg-[#f5f1e6] border border-[#0f3d2e]/10 px-3 py-2 flex flex-col justify-center">
                      <span className="text-[10px] font-bold uppercase tracking-wider text-[#0f3d2e]/50">
                        CR / Slope / Par
                      </span>
                      <span className="text-[12.5px] font-bold text-[#0f3d2e] mt-0.5 tabular-nums">
                        {selectedTee?.courseRating ?? "—"} / {selectedTee?.slopeRating ?? "—"} /{" "}
                        {selectedTee?.par ?? selectedCourse.par}
                      </span>
                    </div>
                  </div>
                )}
              </div>
            ) : (
              <p className="text-[12px] text-[#0f3d2e]/60">
                Sign in or connect to load rated courses for Course Handicap calculation.
              </p>
            )}
          </section>

          {/* 5. REAL ATTESTED ROUNDS HISTORY (Zero Dummy Pebble Beach Data) */}
          <section>
            <div className="flex items-center justify-between mb-2.5 px-1">
              <h2 className="text-[11px] font-bold uppercase tracking-[0.14em] text-[#1f6b4f]">
                Attested Rounds ({realRounds.length})
              </h2>
              {realRounds.length > 5 && (
                <button
                  type="button"
                  onClick={() => setShowAllRounds((v) => !v)}
                  className="text-[12px] font-semibold text-[#1f6b4f] hover:text-[#0f3d2e] cursor-pointer"
                >
                  {showAllRounds ? "Show Less" : `Show All (${realRounds.length})`}
                </button>
              )}
            </div>

            {visibleRounds.length > 0 ? (
              <div className="space-y-2.5">
                {visibleRounds.map((round: any) => {
                  const isCounted = round.status === "COUNTED";
                  return (
                    <div
                      key={round.id}
                      className="flex items-center gap-3 bg-[#fffdf7] p-3.5 rounded-[20px] border border-[#0f3d2e]/10 shadow-2xs"
                    >
                      <div className="w-12 h-12 rounded-xl bg-[#f5f1e6] border border-[#0f3d2e]/10 flex flex-col items-center justify-center shrink-0">
                        <span className="text-[9.5px] font-bold text-[#1f6b4f] tracking-wider leading-none">
                          {round.month}
                        </span>
                        <span
                          className="font-serif text-[18px] font-bold text-[#0f3d2e] leading-none mt-1 tabular-nums"
                          style={{ fontFamily: "'Fraunces', Georgia, Cambria, serif" }}
                        >
                          {round.day}
                        </span>
                      </div>

                      <div className="min-w-0 flex-1">
                        <h4 className="text-[14px] font-bold text-[#0f3d2e] truncate leading-snug">
                          {round.courseName}
                        </h4>
                        <div className="flex items-center gap-1.5 mt-1 flex-wrap">
                          <span
                            className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold ${
                              isCounted
                                ? "bg-[#c9f26b] text-[#0f3d2e]"
                                : "bg-[#f5f1e6] text-[#0f3d2e]/60"
                            }`}
                          >
                            {isCounted && <CheckBadgeIcon className="w-3 h-3" />}
                            {isCounted ? "COUNTED" : "EXCLUDED"}
                          </span>
                          {round.diff !== null && (
                            <span className="text-[11px] font-medium text-[#0f3d2e]/60 tabular-nums">
                              Diff {round.diff.toFixed(1)}
                            </span>
                          )}
                        </div>
                      </div>

                      <div className="text-right shrink-0">
                        <span
                          className="font-serif text-[22px] font-bold text-[#0f3d2e] leading-none block tabular-nums"
                          style={{ fontFamily: "'Fraunces', Georgia, Cambria, serif" }}
                        >
                          {round.gross > 0 ? round.gross : "—"}
                        </span>
                        <span className="text-[9px] font-bold tracking-wider text-[#0f3d2e]/45 uppercase">
                          GROSS
                        </span>
                      </div>
                    </div>
                  );
                })}
              </div>
            ) : (
              /* Seamless #f5f1e6 Empty Rounds State */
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
                  No attested rounds yet
                </h3>
                <p className="text-[13px] text-[#0f3d2e]/65 mt-1.5 max-w-[260px] mx-auto leading-relaxed">
                  Join a club tournament and submit your attested scorecard to start tracking your official WHS index.
                </p>
                <button
                  type="button"
                  onClick={() => switchScreen("tournaments")}
                  className="mt-5 w-full h-12 rounded-full bg-[#0f3d2e] hover:bg-[#1f6b4f] text-[#fffdf7] font-semibold text-[13.5px] flex items-center justify-center gap-2 cursor-pointer transition-all shadow-md"
                >
                  <span>Discover Tournaments</span>
                  <ArrowRightIcon className="w-4 h-4 text-[#c9f26b]" />
                </button>
              </div>
            )}
          </section>
        </div>
      </div>
    </div>
  );
}
