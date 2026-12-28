"use client";

import React, { useState, useEffect, useMemo, useCallback } from "react";
import { useParams } from "next/navigation";
import { io } from "socket.io-client";
import { TvDisplayHeader } from "@/components/tv/TvDisplayHeader";
import { TvSponsorFooterBar } from "@/components/tv/TvSponsorOverlay";
import { getCachedTournamentLeaderboard } from "@/lib/api/scores";
import { getTournament } from "@/lib/api/tournaments";
import { Loader2, Pause, Star, Award, Target } from "lucide-react";
import {
  cn,
  formatPlayerName,
  formatHandicap,
  getGolfCategory,
  compareGolfCountback,
  computeLeaderboardPositions,
  GOLF_DIVISIONS,
  normalizeTournamentDivisions,
  matchesTournamentDivision,
} from "@/lib/utils";

interface DivisionTab {
  key: string;
  label: string;
  rows: any[];
}

const ROWS_PER_PAGE = 10;
const AUTO_ADVANCE_MS = 12000;

function formatToParStr(val: number): string {
  if (!Number.isFinite(val)) return "-";
  if (val === 0) return "E";
  return val > 0 ? `+${val}` : `${val}`;
}

function getInitials(name: string): string {
  const parts = String(name || "").trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "GL";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

export default function TVLeaderboardPage() {
  const params = useParams();
  const tournamentId = params.id as string;

  const [leaderboardData, setLeaderboardData] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [tournament, setTournament] = useState<any>(null);
  const [activeTabKey, setActiveTabKey] = useState<string>("OVERALL");
  const [currentPage, setCurrentPage] = useState(0);
  const [isPaused, setIsPaused] = useState(false);
  const [progressPct, setProgressPct] = useState(0);
  const [clock, setClock] = useState<string>("");
  const [lastUpdatedLabel, setLastUpdatedLabel] = useState<string>("Just now");

  useEffect(() => {
    const updateClock = () =>
      setClock(new Date().toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" }));
    updateClock();
    const t = setInterval(updateClock, 15000);
    return () => clearInterval(t);
  }, []);

  const loadData = useCallback(async () => {
    if (!tournamentId) return;
    try {
      const [data, fullTourn] = await Promise.all([
        getCachedTournamentLeaderboard(tournamentId),
        getTournament(tournamentId).catch(() => null),
      ]);
      const tData = {
        ...(fullTourn || {}),
        ...(data?.tournament || {}),
        sponsors: data?.tournament?.sponsors ?? fullTourn?.sponsors ?? [],
        tvSponsorSettings:
          data?.tournament?.tvSponsorSettings ?? fullTourn?.tvSponsorSettings ?? null,
      };
      setTournament(tData);

      const entries: any[] = Array.isArray(data?.entries) ? data.entries : [];
      const sorted = [...entries].sort((a, b) => {
        if (a.status === "DISQUALIFIED" && b.status !== "DISQUALIFIED") return 1;
        if (b.status === "DISQUALIFIED" && a.status !== "DISQUALIFIED") return -1;
        if (a.madeCut === false && b.madeCut !== false) return 1;
        if (b.madeCut === false && a.madeCut !== false) return -1;
        if (a.grossStrokes === 0 && b.grossStrokes > 0) return 1;
        if (b.grossStrokes === 0 && a.grossStrokes > 0) return -1;
        if (a.grossStrokes === 0 && b.grossStrokes === 0) return 0;

        if (tData?.scoringType === "NET") {
          return (
            a.netStrokes - b.netStrokes ||
            a.toPar - b.toPar ||
            compareGolfCountback(a, b, "NET")
          );
        }
        return (
          a.toPar - b.toPar ||
          a.grossStrokes - b.grossStrokes ||
          compareGolfCountback(a, b, "GROSS")
        );
      });

      setLeaderboardData(sorted);
      setLastUpdatedLabel("Just now");
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  }, [tournamentId]);

  useEffect(() => {
    loadData();
    const rawApiBase = (
      process.env.NEXT_PUBLIC_WS_URL ||
      process.env.NEXT_PUBLIC_API_URL ||
      ""
    ).replace(/\/api\/?$/, "");
    const socketUrl = /^https?:\/\//i.test(rawApiBase)
      ? rawApiBase
      : typeof window !== "undefined" &&
          (window.location.hostname === "localhost" || window.location.hostname === "127.0.0.1")
        ? `${window.location.protocol}//${window.location.hostname}:3001`
        : rawApiBase || undefined;

    const socket = io(socketUrl, {
      withCredentials: true,
      transports: ["websocket", "polling"],
    });
    socket.on("connect", () => {
      if (tournamentId) socket.emit("joinTournament", tournamentId);
    });
    const handleLiveUpdate = () => {
      loadData();
    };
    socket.on(`leaderboard:${tournamentId}`, handleLiveUpdate);
    socket.on(`scores:${tournamentId}`, handleLiveUpdate);

    const interval = setInterval(() => {
      if (typeof document !== "undefined" && document.hidden) return;
      loadData();
    }, 60000);

    return () => {
      if (tournamentId) socket.emit("leaveTournament", tournamentId);
      socket.off(`leaderboard:${tournamentId}`, handleLiveUpdate);
      socket.off(`scores:${tournamentId}`, handleLiveUpdate);
      socket.disconnect();
      clearInterval(interval);
    };
  }, [tournamentId, loadData]);

  // Build division tabs matching UX Pilot ("Overall", configured divisions, "Ladies")
  const divisionTabs = useMemo<DivisionTab[]>(() => {
    const tabs: DivisionTab[] = [{ key: "OVERALL", label: "Overall", rows: leaderboardData }];
    if (leaderboardData.length === 0) return tabs;

    const configuredDivs = normalizeTournamentDivisions(tournament?.divisions || []);
    const knownOrder = GOLF_DIVISIONS as readonly string[];
    const explicitDivs = new Set<string>();
    leaderboardData.forEach((p) => {
      const raw = String(p.division || "").trim();
      if (raw) {
        const norm = normalizeTournamentDivisions([raw])[0];
        if (norm && knownOrder.includes(norm)) explicitDivs.add(norm);
      }
    });

    const pool = Array.from(new Set([...configuredDivs, ...Array.from(explicitDivs)])).sort(
      (a, b) => {
        const ia = knownOrder.indexOf(a);
        const ib = knownOrder.indexOf(b);
        if (ia !== -1 && ib !== -1) return ia - ib;
        if (ia !== -1) return -1;
        if (ib !== -1) return 1;
        return a.localeCompare(b);
      },
    );

    for (const div of pool) {
      const rows = leaderboardData.filter((p) => matchesTournamentDivision(p, div));
      if (rows.length > 0) {
        tabs.push({ key: `DIV:${div}`, label: div, rows });
      }
    }

    const ladiesRows = leaderboardData.filter(
      (p) => String(p.user?.gender || "").toUpperCase() === "FEMALE",
    );
    if (ladiesRows.length > 0 && !pool.some((d) => d.toLowerCase().includes("ladies"))) {
      tabs.push({ key: "LADIES", label: "Ladies", rows: ladiesRows });
    }

    return tabs;
  }, [leaderboardData, tournament?.divisions]);

  const activeTab = useMemo(
    () => divisionTabs.find((t) => t.key === activeTabKey) || divisionTabs[0],
    [divisionTabs, activeTabKey],
  );

  const visibleRows = activeTab?.rows || [];
  const totalPages = Math.max(1, Math.ceil(visibleRows.length / ROWS_PER_PAGE));
  const safePage = currentPage < totalPages ? currentPage : 0;

  useEffect(() => {
    if (currentPage >= totalPages) setCurrentPage(0);
  }, [currentPage, totalPages]);

  // Auto-advance pages with 2px lime progress bar (stops cleanly when Paused!)
  useEffect(() => {
    if (loading || isPaused || totalPages <= 1) {
      if (totalPages <= 1) setProgressPct(100);
      return;
    }

    const stepMs = 200;
    let elapsed = 0;
    setProgressPct(0);

    const timer = setInterval(() => {
      elapsed += stepMs;
      const pct = Math.min(100, (elapsed / AUTO_ADVANCE_MS) * 100);
      setProgressPct(pct);
      if (elapsed >= AUTO_ADVANCE_MS) {
        elapsed = 0;
        setProgressPct(0);
        setCurrentPage((prev) => (prev + 1) % totalPages);
      }
    }, stepMs);

    return () => clearInterval(timer);
  }, [loading, isPaused, totalPages, safePage, activeTabKey]);

  const handlePrevPage = () => {
    setProgressPct(0);
    setCurrentPage((prev) => (prev - 1 + totalPages) % totalPages);
  };

  const handleNextPage = () => {
    setProgressPct(0);
    setCurrentPage((prev) => (prev + 1) % totalPages);
  };

  const tvScoring: "NET" | "GROSS" = tournament?.scoringType === "NET" ? "NET" : "GROSS";
  const allPositions = useMemo(
    () => computeLeaderboardPositions(visibleRows, tvScoring),
    [visibleRows, tvScoring],
  );

  const pageRows = visibleRows.slice(safePage * ROWS_PER_PAGE, (safePage + 1) * ROWS_PER_PAGE);

  const leader = visibleRows.find((r) => r.grossStrokes > 0 && r.status !== "DISQUALIFIED");
  const leaderLabel = leader
    ? `${formatToParStr(leader.toPar)} (${formatPlayerName(
        `${leader.user?.firstName || ""} ${leader.user?.lastName || ""}`.trim(),
        leader.user,
      )})`
    : "—";

  const parValue = Number(tournament?.course?.par || tournament?.par || 72);
  const totalRounds = Number(tournament?.rounds || tournament?.totalDays || 1);
  const currentRound = Number(tournament?.currentRound || 1);
  const clubName = tournament?.club?.name || tournament?.course?.name || "Openclub Golf";
  const formatName =
    String(tournament?.format || "STROKE_PLAY").toUpperCase() === "STABLEFORD"
      ? "Stableford"
      : "Stroke Play";
  const headerSubtitle = `${clubName} · Round ${currentRound} of ${totalRounds} · Par ${parValue} · ${formatName}`;

  if (loading) {
    return (
      <div className="fixed inset-0 bg-[#0A111F] text-white flex flex-col items-center justify-center z-50">
        <Loader2 className="w-14 h-14 animate-spin text-[#C9F26B] mb-5" />
        <h2 className="text-2xl font-semibold tracking-wider text-slate-200 uppercase">
          Loading Clubhouse Leaderboard...
        </h2>
      </div>
    );
  }

  return (
    <div className="fixed inset-0 z-50 bg-[#0A111F] text-slate-200 font-sans flex flex-col overflow-hidden">
      {/* Shared Broadcast Top Header */}
      <TvDisplayHeader
        tournamentId={tournamentId}
        tournamentName={tournament?.name || "Tournament Leaderboard"}
        subtitle={headerSubtitle}
        clubLogo={tournament?.club?.logo}
        activeMode="leaderboard"
        isLive={tournament?.status === "ONGOING"}
        clock={clock}
        isPaused={isPaused}
        onTogglePause={() => setIsPaused((p) => !p)}
        currentPage={safePage}
        totalPages={totalPages}
        onPrevPage={handlePrevPage}
        onNextPage={handleNextPage}
        progressPct={progressPct}
        sponsors={tournament?.sponsors}
        tvSponsorSettings={tournament?.tvSponsorSettings}
      />

      {/* Sub-Header: Division Tabs (Left) + Summary Stat Chips (Right) */}
      <div className="px-6 xl:px-8 py-3 bg-[#0E1626] border-b border-[#1A2438] flex flex-wrap items-center justify-between gap-3 shrink-0">
        <div className="flex items-center gap-1.5 overflow-x-auto">
          {divisionTabs.map((tab) => {
            const isSelected = tab.key === activeTab?.key;
            return (
              <button
                key={tab.key}
                type="button"
                onClick={() => {
                  setActiveTabKey(tab.key);
                  setCurrentPage(0);
                  setProgressPct(0);
                }}
                className={cn(
                  "px-3.5 py-1.5 rounded-xl text-[13px] transition-colors cursor-pointer whitespace-nowrap",
                  isSelected
                    ? "bg-[#009A60] text-white font-semibold shadow-xs"
                    : "text-[#94A3B8] hover:text-white hover:bg-white/5 font-medium",
                )}
              >
                {tab.label}
              </button>
            );
          })}
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          <span className="px-3 py-1 rounded-lg bg-[#131D30] border border-[#24324B] text-[12px] font-medium text-slate-200 tabular-nums">
            {visibleRows.length} {visibleRows.length === 1 ? "Player" : "Players"}
          </span>
          {tournament?.cutAfterRound && (
            <span className="px-3 py-1 rounded-lg bg-[#131D30] border border-[#24324B] text-[12px] font-medium text-slate-200 tabular-nums">
              Cut After R{tournament.cutAfterRound}
            </span>
          )}
          <span className="px-3 py-1 rounded-lg bg-[#131D30] border border-[#24324B] text-[12px] font-medium text-slate-200 tabular-nums">
            Leader: <strong className="text-[#C9F26B] font-semibold">{leaderLabel}</strong>
          </span>
          <span className="px-3 py-1 rounded-lg bg-[#131D30] border border-[#24324B] text-[12px] font-medium text-slate-300">
            Last Updated: {lastUpdatedLabel}
          </span>
          {isPaused && (
            <span className="px-2.5 py-1 rounded-lg bg-[#2A2312] border border-[#7C5E1A] text-[#F5C451] text-[11px] font-bold uppercase tracking-wider">
              PAUSED
            </span>
          )}
        </div>
      </div>

      {/* Main 8-Column Broadcast Leaderboard Table */}
      <div className="flex-1 overflow-y-auto px-6 xl:px-8 pt-2 pb-4">
        <div className="w-full overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="text-[11px] font-semibold text-[#64748B] uppercase tracking-[0.14em] border-b border-[#1A2438]">
                <th className="py-3 pl-3 pr-2 w-20 text-center">POS</th>
                <th className="py-3 px-2 w-16 text-center">MOV</th>
                <th className="py-3 px-3">PLAYER</th>
                <th className="py-3 px-3 w-20 text-center">HCP</th>
                <th className="py-3 px-3 w-24 text-center">THRU</th>
                <th className="py-3 px-3 w-24 text-center">TODAY</th>
                <th className="py-3 px-3 w-24 text-center">GROSS</th>
                <th className="py-3 pl-3 pr-3 w-28 text-right">TOTAL</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#1A2438]/80">
              {pageRows.map((player, idx) => {
                const globalIndex = safePage * ROWS_PER_PAGE + idx;
                const posInfo = allPositions[globalIndex] || {
                  rankNum: globalIndex + 1,
                  isTied: false,
                  label: String(globalIndex + 1),
                };
                const isLeaderRow = posInfo.rankNum === 1 && player.grossStrokes > 0;
                const displayName = formatPlayerName(
                  `${player.user?.firstName || ""} ${player.user?.lastName || ""}`.trim(),
                  player.user,
                );
                const category = getGolfCategory(player.user?.handicap, player.user);
                const playerClub = player.user?.homeClub || clubName;
                const thruDisplay =
                  player.grossStrokes <= 0 || player.currentRoundHoles <= 0
                    ? "-"
                    : player.currentRoundHoles >= 18
                      ? "F"
                      : String(player.currentRoundHoles);

                const toParVal = Number(player.toPar ?? 0);
                const todayVal = Number(player.todayToPar ?? player.toPar ?? 0);
                const hasScore = Number(player.grossStrokes || 0) > 0;
                const moveDelta = Number(player.rankDelta ?? 0);

                return (
                  <tr
                    key={player.user?.id || globalIndex}
                    className={cn(
                      "transition-colors",
                      isLeaderRow
                        ? "bg-[#10251F]/80"
                        : idx % 2 === 0
                          ? "bg-[#0C1322]"
                          : "bg-[#0F1729]",
                      (player.status === "DISQUALIFIED" || player.madeCut === false) &&
                        "opacity-50",
                    )}
                  >
                    {/* 1. POS */}
                    <td className="py-3 pl-3 pr-2 text-center">
                      {isLeaderRow ? (
                        <span className="inline-flex items-center justify-center w-10 h-9 rounded-xl bg-[#C9F26B] text-[#0B1220] text-[18px] font-extrabold tabular-nums">
                          {posInfo.label}
                        </span>
                      ) : (
                        <span className="text-[18px] font-bold text-white/90 tabular-nums">
                          {posInfo.label}
                        </span>
                      )}
                    </td>

                    {/* 2. MOV */}
                    <td className="py-3 px-2 text-center text-[12px] font-bold tabular-nums">
                      {moveDelta > 0 ? (
                        <span className="text-[#22C55E]">▲ {moveDelta}</span>
                      ) : moveDelta < 0 ? (
                        <span className="text-[#F87171]">▼ {Math.abs(moveDelta)}</span>
                      ) : (
                        <span className="text-[#475569]">—</span>
                      )}
                    </td>

                    {/* 3. PLAYER */}
                    <td className="py-3 px-3">
                      <div className="flex items-center gap-3.5 min-w-0">
                        {player.user?.profilePhoto ? (
                          <img
                            src={player.user.profilePhoto}
                            alt=""
                            className="w-10 h-10 rounded-full object-cover border border-[#1E3A36] shrink-0"
                          />
                        ) : (
                          <div className="w-10 h-10 rounded-full bg-[#133128] border border-[#1F4D3A] text-[#4ADE80] flex items-center justify-center text-[13px] font-bold shrink-0">
                            {getInitials(displayName)}
                          </div>
                        )}
                        <div className="min-w-0">
                          <div className="text-[17px] font-semibold text-white leading-tight truncate">
                            {displayName}
                          </div>
                          <div className="text-[11.5px] text-[#7F8EA8] font-medium mt-0.5 truncate uppercase tracking-wide">
                            {category} · {playerClub}
                          </div>
                        </div>
                      </div>
                    </td>

                    {/* 4. HCP */}
                    <td className="py-3 px-3 text-center text-[15px] text-[#94A3B8] font-medium tabular-nums">
                      {formatHandicap(player.user?.handicap)}
                    </td>

                    {/* 5. THRU */}
                    <td className="py-3 px-3 text-center text-[16px] font-bold text-white tabular-nums">
                      {thruDisplay}
                    </td>

                    {/* 6. TODAY */}
                    <td
                      className={cn(
                        "py-3 px-3 text-center text-[16px] font-bold tabular-nums",
                        !hasScore
                          ? "text-[#64748B]"
                          : todayVal < 0
                            ? "text-[#C9F26B]"
                            : todayVal > 0
                              ? "text-[#F87171]"
                              : "text-white",
                      )}
                    >
                      {hasScore ? formatToParStr(todayVal) : "-"}
                    </td>

                    {/* 7. GROSS */}
                    <td className="py-3 px-3 text-center text-[16px] font-medium text-[#CBD5E1] tabular-nums">
                      {hasScore
                        ? tvScoring === "NET"
                          ? player.netStrokes
                          : player.grossStrokes
                        : "-"}
                    </td>

                    {/* 8. TOTAL SCORE PILL */}
                    <td className="py-3 pl-3 pr-3 text-right">
                      <span
                        className={cn(
                          "inline-flex items-center justify-center min-w-[68px] h-9 px-3 rounded-xl text-[17px] font-extrabold tabular-nums border",
                          !hasScore
                            ? "bg-[#131C2E] border-[#23304A] text-[#64748B]"
                            : isLeaderRow
                              ? "bg-[#C9F26B] border-[#C9F26B] text-[#0B1220]"
                              : toParVal < 0
                                ? "bg-[#1B3328] border-[#2F5E43] text-[#C9F26B]"
                                : toParVal === 0
                                  ? "bg-[#242E40] border-[#3B4963] text-white"
                                  : "bg-[#2D1B28] border-[#542B3A] text-[#F87171]",
                        )}
                      >
                        {hasScore ? formatToParStr(toParVal) : "-"}
                      </span>
                    </td>
                  </tr>
                );
              })}

              {pageRows.length === 0 && (
                <tr>
                  <td
                    colSpan={8}
                    className="py-20 text-center text-xl text-slate-500 uppercase tracking-widest font-semibold"
                  >
                    No leaderboard entries available yet
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Floating Bottom-Right Paused Toast (UX Pilot exact design) */}
      {isPaused && (
        <button
          type="button"
          onClick={() => setIsPaused(false)}
          className="fixed bottom-16 right-6 z-40 px-4 py-2.5 rounded-xl bg-[#131D2E] border border-[#2A3952] shadow-2xl inline-flex items-center gap-2.5 text-[13px] font-medium text-white hover:bg-[#1B2940] transition-colors cursor-pointer"
        >
          <Pause className="w-3.5 h-3.5 text-[#C9F26B] fill-current" />
          <span>Auto-scroll paused · Tap Play to resume</span>
        </button>
      )}

      {/* Optional Sponsor Bar */}
      <TvSponsorFooterBar
        sponsors={tournament?.sponsors}
        settings={tournament?.tvSponsorSettings}
      />

      {/* Bottom ON THE COURSE Ticker Bar */}
      <footer className="h-12 px-6 xl:px-8 bg-[#080E1A] border-t border-[#1E293B] flex items-center gap-5 shrink-0 overflow-hidden">
        <span className="px-3 py-1 rounded-lg bg-[#009A60] text-white text-[11px] font-bold uppercase tracking-wider shrink-0">
          ON THE COURSE
        </span>
        <div className="flex items-center gap-7 text-[13px] text-slate-300 truncate">
          {visibleRows.slice(0, 3).map((p, idx) => {
            const pName = formatPlayerName(
              `${p.user?.firstName || ""} ${p.user?.lastName || ""}`.trim(),
              p.user,
            );
            return (
              <span key={p.user?.id || idx} className="inline-flex items-center gap-2 shrink-0">
                {idx === 0 ? (
                  <Star className="w-3.5 h-3.5 text-[#C9F26B] fill-current" />
                ) : (
                  <Target className="w-3.5 h-3.5 text-[#22C55E]" />
                )}
                <span>
                  #{idx + 1} {pName} ({p.grossStrokes > 0 ? formatToParStr(p.toPar) : "E"})
                </span>
              </span>
            );
          })}
          <span className="inline-flex items-center gap-2 shrink-0 text-slate-400">
            <Award className="w-3.5 h-3.5 text-[#F5C451]" />
            <span>Powered by Openclub Golf</span>
          </span>
        </div>
      </footer>
    </div>
  );
}
