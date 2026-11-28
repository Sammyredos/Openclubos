"use client";

import React, { useState, useEffect, useMemo, useRef } from "react";
import { useParams } from "next/navigation";
import { getTournament } from "@/lib/api/tournaments";
import { getTournamentScores } from "@/lib/api/scores";
import { getRegistrations } from "@/lib/api/registrations";
import { Trophy, Loader2 } from "lucide-react";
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

interface DivisionSlide {
  key: string;
  division: string | null;
  gender: "MALE" | "FEMALE";
  title: string;
  shortLabel: string;
  rows: any[];
}

export default function TVLeaderboardPage() {
  const params = useParams();
  const tournamentId = params.id as string;

  const [leaderboardData, setLeaderboardData] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [tournament, setTournament] = useState<any>(null);
  const [activeSlideIndex, setActiveSlideIndex] = useState(0);
  const [clock, setClock] = useState<string>("");
  const scrollContainerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const updateClock = () =>
      setClock(new Date().toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" }));
    updateClock();
    const t = setInterval(updateClock, 15000);
    return () => clearInterval(t);
  }, []);

  // Build ordered, non-empty (division, gender) slides so TV scrolls through every
  // available division completely before advancing to the next division continuously.
  const divisionSlides = useMemo<DivisionSlide[]>(() => {
    if (leaderboardData.length === 0) return [];

    const configuredDivs = normalizeTournamentDivisions(tournament?.divisions || []);
    const knownOrder = GOLF_DIVISIONS as readonly string[];
    const explicitPlayerDivs = new Set<string>();
    leaderboardData.forEach((p) => {
      const raw = String(p.division || "").trim();
      if (raw) {
        const norm = normalizeTournamentDivisions([raw])[0];
        if (norm && knownOrder.includes(norm)) explicitPlayerDivs.add(norm);
      }
    });

    const divisionPool = Array.from(new Set([...configuredDivs, ...Array.from(explicitPlayerDivs)]));
    divisionPool.sort((a, b) => {
      const ia = knownOrder.indexOf(a);
      const ib = knownOrder.indexOf(b);
      if (ia !== -1 && ib !== -1) return ia - ib;
      if (ia !== -1) return -1;
      if (ib !== -1) return 1;
      return a.localeCompare(b);
    });

    const slides: DivisionSlide[] = [];
    const genders: Array<"MALE" | "FEMALE"> = ["MALE", "FEMALE"];

    if (divisionPool.length > 0) {
      const assignedIds = new Set<string>();

      for (const div of divisionPool) {
        for (const gender of genders) {
          const rows = leaderboardData.filter(
            (p) =>
              String(p.user?.gender || "MALE").toUpperCase() === gender &&
              matchesTournamentDivision(p, div)
          );
          if (rows.length > 0) {
            rows.forEach((r) => assignedIds.add(r.user?.id));
            const genderTitle = gender === "FEMALE" ? "LADIES" : "MEN";
            const genderShort = gender === "FEMALE" ? "Ladies" : "Men";
            slides.push({
              key: `${div}-${gender}`,
              division: div,
              gender,
              title: `${div.toUpperCase()} · ${genderTitle}'S LEADERBOARD`,
              shortLabel: `${div} · ${genderShort}`,
              rows,
            });
          }
        }
      }

      // Catch-all for any players not matched by configured divisions
      const unassigned = leaderboardData.filter((p) => !assignedIds.has(p.user?.id));
      if (unassigned.length > 0) {
        for (const gender of genders) {
          const rows = unassigned.filter(
            (p) => String(p.user?.gender || "MALE").toUpperCase() === gender
          );
          if (rows.length > 0) {
            const genderTitle = gender === "FEMALE" ? "LADIES'" : "MEN'S";
            const genderShort = gender === "FEMALE" ? "Ladies" : "Men";
            slides.push({
              key: `OPEN-${gender}`,
              division: "Open",
              gender,
              title: `OPEN · ${genderTitle} LEADERBOARD`,
              shortLabel: `Open · ${genderShort}`,
              rows,
            });
          }
        }
      }
    } else {
      for (const gender of genders) {
        const rows = leaderboardData.filter(
          (p) => String(p.user?.gender || "MALE").toUpperCase() === gender
        );
        if (rows.length > 0) {
          slides.push({
            key: `ALL-${gender}`,
            division: null,
            gender,
            title: gender === "FEMALE" ? "LADIES' LEADERBOARD" : "MEN'S LEADERBOARD",
            shortLabel: gender === "FEMALE" ? "Ladies" : "Men",
            rows,
          });
        }
      }
    }

    return slides;
  }, [leaderboardData, tournament?.divisions]);

  // Clamp activeSlideIndex if slide count shrinks after a background refresh
  useEffect(() => {
    if (divisionSlides.length > 0 && activeSlideIndex >= divisionSlides.length) {
      setActiveSlideIndex(0);
    }
  }, [divisionSlides.length, activeSlideIndex]);

  const safeSlideIndex =
    divisionSlides.length > 0 ? activeSlideIndex % divisionSlides.length : 0;
  const activeSlide = divisionSlides[safeSlideIndex] || null;
  const visibleRows = activeSlide?.rows || [];
  const hasMultipleSlides = divisionSlides.length > 1;

  // Smooth auto-scroll: scroll through the entire active division slide -> pause at bottom -> advance to next division -> loop continuously
  useEffect(() => {
    if (loading || visibleRows.length === 0) return;

    const container = scrollContainerRef.current;
    if (!container) return;

    container.scrollTop = 0;

    let rafId: number | null = null;
    let switchTimeout: ReturnType<typeof setTimeout> | null = null;
    let startTimeout: ReturnType<typeof setTimeout> | null = null;
    let cancelled = false;

    startTimeout = setTimeout(() => {
      if (cancelled) return;
      const el = scrollContainerRef.current;
      if (!el) return;

      const maxScroll = el.scrollHeight - el.clientHeight;

      // If the list fits on screen without scrolling, pause then advance to the next division
      if (maxScroll <= 10) {
        if (hasMultipleSlides) {
          switchTimeout = setTimeout(() => {
            if (!cancelled) {
              setActiveSlideIndex((prev) => (prev + 1) % divisionSlides.length);
            }
          }, 8000);
        }
        return;
      }

      const pixelsPerSecond = 45; // Steady, comfortable TV reading speed
      let scrollPos = 0;
      let lastTime = performance.now();

      const step = (now: number) => {
        if (cancelled) return;
        const target = scrollContainerRef.current;
        if (!target) return;

        const dt = Math.min(now - lastTime, 100) / 1000;
        lastTime = now;

        const currentMax = target.scrollHeight - target.clientHeight;
        if (scrollPos < currentMax) {
          scrollPos = Math.min(currentMax, scrollPos + pixelsPerSecond * dt);
          target.scrollTop = scrollPos;
          rafId = requestAnimationFrame(step);
        } else {
          // Reached the very bottom of the table — pause 3 seconds before advancing
          switchTimeout = setTimeout(() => {
            if (cancelled) return;
            if (hasMultipleSlides) {
              setActiveSlideIndex((prev) => (prev + 1) % divisionSlides.length);
            } else {
              target.scrollTo({ top: 0, behavior: "smooth" });
              startTimeout = setTimeout(() => {
                if (cancelled) return;
                scrollPos = 0;
                lastTime = performance.now();
                rafId = requestAnimationFrame(step);
              }, 2500);
            }
          }, 3000);
        }
      };

      rafId = requestAnimationFrame(step);
    }, 2500);

    return () => {
      cancelled = true;
      if (startTimeout) clearTimeout(startTimeout);
      if (rafId !== null) cancelAnimationFrame(rafId);
      if (switchTimeout) clearTimeout(switchTimeout);
    };
  }, [activeSlide?.key, visibleRows.length, loading, hasMultipleSlides, divisionSlides.length]);

  const loadData = async () => {
    if (!tournamentId) return;
    try {
      const [tData, scores] = await Promise.all([
        getTournament(tournamentId),
        getTournamentScores(tournamentId),
      ]);
      setTournament(tData);

      const [approvedRes, dqRes] = await Promise.all([
        getRegistrations({ tournamentId, status: "APPROVED", paymentStatus: "PAID", take: 500 }),
        getRegistrations({ tournamentId, status: "DISQUALIFIED", take: 500 }),
      ]);

      const allRegs = [...(approvedRes.items || []), ...(dqRes.items || [])];
      const playersMap: Record<string, any> = {};

      allRegs.forEach((reg: any) => {
        if (reg.user) {
          playersMap[reg.user.id] = {
            user: reg.user,
            status: reg.status,
            division: reg.playerType || null,
            isGuest: Boolean(reg.isGuest),
            grossStrokes: 0,
            toPar: 0,
            holesCompleted: new Set(),
            holeCounts: {} as Record<string, number>,
            roundHoles: {} as Record<number, number>,
            holeScores: [] as { round: number; holeNumber: number; par: number; strokes: number }[],
            points: 0,
            extraStrokes: reg.extraStrokes || 0,
            madeCut: reg.madeCut,
          };
        }
      });

      scores.forEach((s: any) => {
        const uid = s.userId;
        if (!playersMap[uid]) return;
        const p = playersMap[uid];
        const holeKey = s.holeId;
        p.holeCounts[holeKey] = (p.holeCounts[holeKey] || 0) + 1;
        const roundNum = p.holeCounts[holeKey];

        p.grossStrokes += s.strokes || 0;
        p.toPar += (s.strokes - (s.hole?.par || 4));
        p.points += s.points || 0;
        p.holesCompleted.add(`${roundNum}-${s.holeId}`);
        p.roundHoles[roundNum] = (p.roundHoles[roundNum] || 0) + 1;
        p.holeScores.push({
          round: roundNum,
          holeNumber: s.hole?.number || p.roundHoles[roundNum],
          par: s.hole?.par || 4,
          strokes: s.strokes || 0,
        });
      });

      const leaderboard = Object.values(playersMap)
        .map((p: any) => {
          const rawGross = p.grossStrokes;
          const handicapIndex = p.user?.handicap || 0;
          const extra = p.extraStrokes || 0;
          const holesPlayed = p.holesCompleted.size;
          const roundNums = Object.keys(p.roundHoles).map(Number).filter((n) => !isNaN(n));
          const latestRound = roundNums.length > 0 ? Math.max(...roundNums) : 0;
          const currentRoundHoles = latestRound > 0 ? (p.roundHoles[latestRound] || 0) : 0;

          const playingHandicap = Math.round(handicapIndex);
          const totalHandicap = Math.round(playingHandicap * (holesPlayed / 18));

          const gross = rawGross > 0 ? (rawGross + extra) : 0;
          const grossToPar = rawGross > 0 ? (p.toPar + extra) : 0;
          const net = gross > 0 ? (gross - totalHandicap) : 0;
          const netToPar = gross > 0 ? (grossToPar - totalHandicap) : 0;

          return {
            ...p,
            grossStrokes: gross,
            toPar: tData.scoringType === "NET" ? netToPar : grossToPar,
            holesCount: holesPlayed,
            currentRoundHoles,
            latestRound,
            netStrokes: net,
          };
        })
        .sort((a, b) => {
          if (a.status === "DISQUALIFIED" && b.status !== "DISQUALIFIED") return 1;
          if (b.status === "DISQUALIFIED" && a.status !== "DISQUALIFIED") return -1;
          if (a.madeCut === false && b.madeCut !== false) return 1;
          if (b.madeCut === false && a.madeCut !== false) return -1;
          if (a.grossStrokes === 0 && b.grossStrokes > 0) return 1;
          if (b.grossStrokes === 0 && a.grossStrokes > 0) return -1;
          if (a.grossStrokes === 0 && b.grossStrokes === 0) return 0;

          if (tData.scoringType === "NET") {
            return (
              a.netStrokes - b.netStrokes ||
              a.toPar - b.toPar ||
              compareGolfCountback(a, b, "NET")
            );
          } else {
            return (
              a.toPar - b.toPar ||
              a.grossStrokes - b.grossStrokes ||
              compareGolfCountback(a, b, "GROSS")
            );
          }
        });

      setLeaderboardData(leaderboard);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
    const interval = setInterval(loadData, 30000);
    return () => clearInterval(interval);
  }, [tournamentId]);

  if (loading) {
    return (
      <div className="fixed inset-0 bg-[#0B1120] text-white flex flex-col items-center justify-center z-50">
        <Loader2 className="w-16 h-16 animate-spin text-emerald-500 mb-6" />
        <h2 className="text-3xl font-bold tracking-wider text-slate-200">LOADING LEADERBOARD...</h2>
      </div>
    );
  }

  return (
    <div
      ref={scrollContainerRef}
      className="fixed inset-0 z-50 bg-[#0B1120] text-slate-200 font-sans overflow-y-auto overflow-x-hidden"
    >
      {/* Header */}
      <div className="sticky top-0 z-10 bg-[#0B1120]/95 backdrop-blur-md border-b border-white/10 px-12 py-7 flex items-center justify-between gap-6 shadow-2xl">
        <div>
          <div className="flex items-center gap-4 flex-wrap">
            <h1 className="text-4xl xl:text-5xl font-bold tracking-tight text-white uppercase drop-shadow-lg">
              {tournament?.name}
            </h1>
            {tournament?.status === "ONGOING" && (
              <span className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-[#DC2626] text-white text-lg font-bold uppercase tracking-wider shadow-lg">
                <span className="w-2.5 h-2.5 rounded-full bg-white animate-pulse" />
                LIVE
              </span>
            )}
          </div>
          <div className="text-2xl text-emerald-400 font-semibold mt-3 flex items-center gap-4 flex-wrap">
            <span className="inline-flex items-center gap-2.5">
              <Trophy className="w-7 h-7" />
              {activeSlide?.title || "LEADERBOARD"}{" "}
              {tournament?.scoringType === "NET" ? "(NET)" : "(GROSS)"}
            </span>
            {hasMultipleSlides && (
              <span className="px-3 py-1 rounded-full bg-white/10 border border-white/15 text-sm font-semibold text-white/90 tracking-wider">
                {safeSlideIndex + 1} / {divisionSlides.length}
              </span>
            )}
            {divisionSlides.length > 0 && (
              <div className="inline-flex items-center gap-1.5 bg-white/5 border border-white/10 rounded-full p-1 text-base flex-wrap">
                {divisionSlides.map((slide, idx) => (
                  <button
                    key={slide.key}
                    type="button"
                    onClick={() => setActiveSlideIndex(idx)}
                    className={cn(
                      "px-4 py-1 rounded-full font-semibold transition-colors cursor-pointer",
                      idx === safeSlideIndex
                        ? "bg-[#009A60] text-white"
                        : "text-slate-400 hover:text-white"
                    )}
                  >
                    {slide.shortLabel} ({slide.rows.length})
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>
        <div className="text-right shrink-0">
          <div className="text-5xl xl:text-6xl font-bold text-white/90">{clock}</div>
        </div>
      </div>

      {/* Table Header */}
      <div className="px-12 mt-8 mb-4 flex text-2xl font-bold text-slate-400 uppercase tracking-widest">
        <div className="w-32 text-center">POS</div>
        <div className="flex-1">PLAYER</div>
        <div className="w-40 text-center">THRU</div>
        <div className="w-44 text-center">TOTAL</div>
        <div className="w-44 text-center">TO PAR</div>
      </div>

      {/* Leaderboard Rows */}
      <div className="px-12 pb-24 space-y-4">
        {(() => {
          const tvScoring: "NET" | "GROSS" = tournament?.scoringType === "NET" ? "NET" : "GROSS";
          const tvPositions = computeLeaderboardPositions(visibleRows, tvScoring);
          return visibleRows.map((player, index) => {
          const posInfo = tvPositions[index] || { rankNum: index + 1, isTied: false, label: String(index + 1) };
          const posDisplay = posInfo.label;

          const formatToPar = (val: number) => {
            if (val === 0) return "E";
            if (val > 0) return `+${val}`;
            return val;
          };

          const toParVal = player.toPar;
          const isUnderPar = toParVal < 0;
          const isOverPar = toParVal > 0;
          const toParStr = formatToPar(toParVal);
          const displayName = formatPlayerName(
            `${player.user.firstName || ""} ${player.user.lastName || ""}`.trim(),
            player.user
          );
          const thruDisplay =
            player.grossStrokes <= 0 || player.currentRoundHoles <= 0
              ? "-"
              : player.currentRoundHoles >= 18
                ? "F"
                : player.currentRoundHoles;

          return (
            <div
              key={player.user.id}
              className={cn(
                "flex items-center px-8 py-6 rounded-2xl border bg-[#111827]/80 backdrop-blur-sm transition-colors",
                posInfo.rankNum === 1 ? "border-emerald-500/50 shadow-[0_0_30px_rgba(16,185,129,0.15)] bg-emerald-950/20" : "border-white/5",
                player.status === "DISQUALIFIED" || player.madeCut === false ? "opacity-50" : ""
              )}
            >
              <div className="w-32 text-center text-4xl font-bold text-white/60">
                {posDisplay}
              </div>
              <div className="flex-1 flex items-center gap-6 min-w-0">
                <div className="w-16 h-16 rounded-full bg-slate-800 overflow-hidden border-2 border-white/10 shrink-0 flex items-center justify-center">
                  <img
                    src={
                      player.user?.profilePhoto ||
                      `https://api.dicebear.com/7.x/avataaars/svg?seed=${encodeURIComponent(player.user?.email || player.user?.id)}`
                    }
                    alt=""
                    className="w-full h-full object-cover"
                  />
                </div>
                <div className="min-w-0">
                  <div className="text-4xl font-bold text-white tracking-wide uppercase truncate">
                    {displayName}
                  </div>
                  <div className="text-lg text-slate-400 font-medium mt-1">
                    {getGolfCategory(player.user?.handicap, player.user)} · HCP{" "}
                    {formatHandicap(player.user?.handicap)}
                  </div>
                </div>
              </div>
              <div className="w-40 text-center text-4xl font-bold text-slate-300">
                {thruDisplay}
              </div>
              <div className="w-44 text-center text-4xl font-bold text-slate-300">
                {player.grossStrokes > 0
                  ? tournament?.scoringType === "NET"
                    ? player.netStrokes
                    : player.grossStrokes
                  : "-"}
              </div>
              <div
                className={cn(
                  "w-44 text-center text-4xl font-bold flex items-center justify-center gap-2",
                  isUnderPar ? "text-emerald-400" : isOverPar ? "text-rose-400" : "text-white"
                )}
              >
                {player.grossStrokes > 0 ? toParStr : "-"}
              </div>
            </div>
          );
        });
        })()}

        {visibleRows.length === 0 && (
          <div className="text-center py-20 text-3xl text-slate-500 uppercase tracking-widest font-bold">
            No players found
          </div>
        )}
      </div>
    </div>
  );
}
