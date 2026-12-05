"use client";

import React, { useRef, useState, useEffect } from "react";
import {
  ArrowLeft,
  TableProperties,
  ChevronLeft,
  ChevronRight,
  Minus,
  Plus,
  Check,
} from "lucide-react";
import { formatTitleCase } from "@/lib/utils";
import type { RealTournament, CourseHole, HoleScore, ScreenId } from "../_lib/types";

export interface ScoringScreenProps {
  activeTournament: RealTournament | null;
  courseHoles: CourseHole[];
  holeScores: Record<number, HoleScore>;
  setHoleScores: React.Dispatch<React.SetStateAction<Record<number, HoleScore>>>;
  currentHoleIndex: number;
  setCurrentHoleIndex: (idx: number) => void;
  switchScreen: (screen: ScreenId) => void;
  setShowScorecardModal: (show: boolean) => void;
  showToast: (msg: string, type?: "success" | "error" | "info" | "warning", title?: string) => void;
}

export function ScoringScreen({
  activeTournament,
  courseHoles,
  holeScores,
  setHoleScores,
  currentHoleIndex,
  setCurrentHoleIndex,
  switchScreen,
  setShowScorecardModal,
  showToast,
}: ScoringScreenProps) {
  // Hole Strip Scroll & Drag State
  const holeScrollRef = useRef<HTMLDivElement>(null);
  const [isDraggingHoles, setIsDraggingHoles] = useState(false);
  const [startX, setStartX] = useState(0);
  const [scrollLeftState, setScrollLeftState] = useState(0);

  const scrollHoles = (direction: "left" | "right") => {
    if (holeScrollRef.current) {
      const scrollAmount = direction === "left" ? -140 : 140;
      holeScrollRef.current.scrollBy({ left: scrollAmount, behavior: "smooth" });
    }
  };

  const handleHoleMouseDown = (e: React.MouseEvent<HTMLDivElement>) => {
    if (!holeScrollRef.current) return;
    setIsDraggingHoles(true);
    setStartX(e.pageX - holeScrollRef.current.offsetLeft);
    setScrollLeftState(holeScrollRef.current.scrollLeft);
  };

  const handleHoleMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    if (!isDraggingHoles || !holeScrollRef.current) return;
    e.preventDefault();
    const x = e.pageX - holeScrollRef.current.offsetLeft;
    const walk = (x - startX) * 1.5;
    holeScrollRef.current.scrollLeft = scrollLeftState - walk;
  };

  const handleHoleMouseUpOrLeave = () => {
    setIsDraggingHoles(false);
  };

  const handleHoleWheel = (e: React.WheelEvent<HTMLDivElement>) => {
    if (holeScrollRef.current) {
      holeScrollRef.current.scrollLeft += e.deltaY;
    }
  };

  useEffect(() => {
    if (holeScrollRef.current) {
      const activeEl = holeScrollRef.current.children[currentHoleIndex] as HTMLElement;
      if (activeEl) {
        activeEl.scrollIntoView({ behavior: "smooth", inline: "center", block: "nearest" });
      }
    }
  }, [currentHoleIndex]);

  const currentHole = courseHoles[currentHoleIndex] || courseHoles[0] || { number: 1, par: 4, yards: 380, hcp: 1 };
  const activeHoleScore = holeScores[currentHoleIndex] || {
    strokes: currentHole.par,
    putts: 2,
    fairway: "CENTER",
    gir: true,
  };

  const handleUpdateScore = (
    field: "strokes" | "putts" | "fairway" | "gir",
    value: any
  ) => {
    setHoleScores((prev) => ({
      ...prev,
      [currentHoleIndex]: {
        ...(prev[currentHoleIndex] || {
          strokes: currentHole.par,
          putts: 2,
          fairway: "CENTER",
          gir: true,
        }),
        [field]: value,
      },
    }));
  };

  const handleSaveHole = () => {
    showToast(`Hole ${currentHole.number} score saved successfully`);
    const maxHoleIdx = courseHoles.length > 0 ? courseHoles.length - 1 : 17;
    if (currentHoleIndex < maxHoleIdx) {
      const nextIndex = currentHoleIndex + 1;
      setCurrentHoleIndex(nextIndex);
      if (!holeScores[nextIndex]) {
        setHoleScores((prev) => ({
          ...prev,
          [nextIndex]: {
            strokes: courseHoles[nextIndex]?.par || 4,
            putts: 2,
            fairway: "CENTER",
            gir: true,
          },
        }));
      }
    }
  };

  // Score Diff Label Helper
  const scoreDiff = activeHoleScore.strokes - currentHole.par;
  const getScoreDiffBadge = () => {
    if (activeHoleScore.strokes === 1) {
      return {
        label: "HOLE IN ONE",
        bg: "bg-amber-500/20 text-amber-300 border-amber-500/40",
      };
    }
    if (scoreDiff <= -3) {
      return {
        label: "ALBATROSS",
        bg: "bg-purple-500/20 text-purple-300 border-purple-500/40",
      };
    }
    if (scoreDiff === -2) {
      return {
        label: "EAGLE",
        bg: "bg-amber-500/20 text-amber-300 border-amber-500/40",
      };
    }
    if (scoreDiff === -1) {
      return {
        label: "BIRDIE",
        bg: "bg-emerald-500/20 text-emerald-300 border-emerald-500/40",
      };
    }
    if (scoreDiff === 0) {
      return {
        label: "PAR",
        bg: "bg-slate-700/30 text-slate-200 border-slate-600/40",
      };
    }
    if (scoreDiff === 1) {
      return {
        label: "BOGEY",
        bg: "bg-orange-500/20 text-orange-300 border-orange-500/40",
      };
    }
    if (scoreDiff === 2) {
      return {
        label: "DOUBLE BOGEY",
        bg: "bg-rose-500/20 text-rose-300 border-rose-500/40",
      };
    }
    return {
      label: `+${scoreDiff} BOGEY`,
      bg: "bg-red-500/20 text-red-300 border-red-500/40",
    };
  };

  const diffBadge = getScoreDiffBadge();

  // Handicap Strokes Allocation for Current Hole
  const playerCourseHandicap = (activeTournament as any)?.playerCourseHandicap ?? 12;
  const strokesReceived =
    currentHole.hcp <= (playerCourseHandicap % 18)
      ? Math.floor(playerCourseHandicap / 18) + 1
      : Math.floor(playerCourseHandicap / 18);

  const totalGrossScore =
    Object.values(holeScores).reduce((acc, h) => acc + h.strokes, 0) || currentHole.par;

  const totalHandicapStrokesUsed = Object.keys(holeScores).reduce((acc, holeNum) => {
    const hole = courseHoles.find((ch) => ch.number === Number(holeNum));
    if (!hole) return acc;
    const strokesRec =
      hole.hcp <= (playerCourseHandicap % 18)
        ? Math.floor(playerCourseHandicap / 18) + 1
        : Math.floor(playerCourseHandicap / 18);
    return acc + strokesRec;
  }, 0);

  const totalNetScore = Math.max(0, totalGrossScore - totalHandicapStrokesUsed);

  return (
    <div className="flex-1 flex flex-col pb-3 bg-[radial-gradient(ellipse_at_top,_var(--tw-gradient-stops))] from-[#0F221E] via-[#090F16] to-[#06090E] overflow-hidden">
      {/* App Header */}
      <div className="px-5 pt-1 pb-3 flex items-center justify-between border-b border-emerald-950/40">
        <button
          onClick={() => switchScreen("hub")}
          className="h-8 w-8 rounded-full bg-slate-900/60 flex items-center justify-center text-slate-300 hover:text-white"
        >
          <ArrowLeft className="h-4 w-4" />
        </button>
        <div className="text-center max-w-[200px]">
          <div className="inline-block px-2.5 py-0.5 rounded-full bg-amber-500/15 border border-amber-500/30 text-[9px] font-bold tracking-wider text-amber-400 mb-0.5 truncate max-w-full">
            {formatTitleCase(activeTournament?.name || "Tournament")}
          </div>
          <h2 className="text-xs font-medium text-white truncate">
            {activeTournament?.courseName || "Championship Course"} • {activeTournament?.organizerClub || "OpenClub"}
          </h2>
        </div>
        <button
          onClick={() => setShowScorecardModal(true)}
          className="h-8 w-8 rounded-full bg-slate-900/60 flex items-center justify-center text-slate-300 hover:text-white"
          title="View 18-Hole Card"
        >
          <TableProperties className="h-4 w-4 text-emerald-400" />
        </button>
      </div>

      {/* Hole Selector Horizontal Carousel with Nav Arrows & Drag */}
      <div className="relative flex items-center border-b border-slate-900/80 bg-black/20">
        <button
          type="button"
          onClick={() => scrollHoles("left")}
          className="shrink-0 px-2 py-2.5 text-slate-400 hover:text-emerald-400 transition-colors z-10 bg-gradient-to-r from-[#06090E] via-[#06090E]/80 to-transparent"
          title="Previous Holes"
        >
          <ChevronLeft className="h-4 w-4" />
        </button>

        <div
          ref={holeScrollRef}
          onWheel={handleHoleWheel}
          onMouseDown={handleHoleMouseDown}
          onMouseMove={handleHoleMouseMove}
          onMouseUp={handleHoleMouseUpOrLeave}
          onMouseLeave={handleHoleMouseUpOrLeave}
          className="py-2.5 px-1 overflow-x-auto scrollbar-hide no-scrollbar flex items-center gap-1.5 select-none cursor-grab active:cursor-grabbing flex-1"
          style={{ scrollbarWidth: "none", msOverflowStyle: "none" }}
        >
          {courseHoles.map((h, i) => {
            const isSaved = !!holeScores[i];
            const isActive = currentHoleIndex === i;
            return (
              <button
                key={h.number}
                type="button"
                onClick={() => setCurrentHoleIndex(i)}
                className={`shrink-0 w-8 h-8 rounded-xl text-[11px] font-medium flex flex-col items-center justify-center transition-all ${isActive
                  ? "bg-emerald-500 text-white font-bold shadow-lg shadow-emerald-900/50 scale-105"
                  : isSaved
                    ? "bg-emerald-950/40 text-emerald-300 border border-emerald-800/40"
                    : "bg-slate-900/70 text-slate-400 border border-slate-800/50"
                  }`}
              >
                <span>{h.number}</span>
              </button>
            );
          })}
        </div>

        <button
          type="button"
          onClick={() => scrollHoles("right")}
          className="shrink-0 px-2 py-2.5 text-slate-400 hover:text-emerald-400 transition-colors z-10 bg-gradient-to-l from-[#06090E] via-[#06090E]/80 to-transparent"
          title="Next Holes"
        >
          <ChevronRight className="h-4 w-4" />
        </button>
      </div>

      {/* Main Non-Scrollable Single-Screen Content (No Y-axis scroll) */}
      <div className="flex-1 px-5 py-3 flex flex-col justify-between overflow-hidden">
        {/* Hole Hero Header */}
        <div className="flex items-center justify-between">
          <div>
            <div className="text-xl font-bold tracking-tight text-white flex items-center gap-2">
              <span>HOLE {currentHole.number}</span>
              <span
                className={`text-[10px] px-2 py-0.5 rounded-full border font-semibold ${diffBadge.bg}`}
              >
                {diffBadge.label}
              </span>
              {strokesReceived > 0 && (
                <span
                  className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-500/20 text-[#1f6b4f] text-[10px] font-bold border border-emerald-500/30"
                  title={`Receives ${strokesReceived} handicap stroke(s) on this hole based on Stroke Index ${currentHole.hcp}`}
                >
                  <span className="tracking-widest">{"•".repeat(strokesReceived)}</span>
                  <span>{strokesReceived} HCP</span>
                </span>
              )}
            </div>
            <p className="text-[11px] text-slate-400 mt-0.5">
              Par {currentHole.par} • {currentHole.yards} Yards • Stroke Index {currentHole.hcp}
            </p>
          </div>
          <div className="text-right flex items-center gap-3">
            <div>
              <span className="text-[9px] uppercase text-slate-400 block font-mono">
                Gross
              </span>
              <span className="text-sm font-bold text-white font-mono">
                {totalGrossScore}
              </span>
            </div>
            <div className="border-l border-slate-700/60 pl-3">
              <span className="text-[9px] uppercase text-emerald-400 block font-mono">
                Net
              </span>
              <span className="text-sm font-bold text-[#1f6b4f] font-mono">
                {totalNetScore}
              </span>
            </div>
          </div>
        </div>

        {/* Giant Stroke Counter Card */}
        <div className="rounded-2xl p-4 bg-[#0E1521]/90 border border-emerald-900/30 shadow-xl flex items-center justify-between relative overflow-hidden group">
          {/* Fitted Background Pattern: Putting Cup Bullseye Target Rings & Crosshair Alignment Grid */}
          <svg
            className="absolute inset-0 w-full h-full pointer-events-none opacity-30 transition-opacity duration-300 group-hover:opacity-45"
            viewBox="0 0 340 80"
            fill="none"
            preserveAspectRatio="none"
          >
            <defs>
              <radialGradient id="strokeTargetGlow" cx="50%" cy="50%" r="55%">
                <stop offset="0%" stopColor="#10B981" stopOpacity="0.25" />
                <stop offset="100%" stopColor="#10B981" stopOpacity="0" />
              </radialGradient>
            </defs>
            <rect width="100%" height="100%" fill="url(#strokeTargetGlow)" />
            {/* Putting cup target concentric rings centered behind stroke number */}
            <circle cx="170" cy="40" r="24" stroke="#10B981" strokeWidth="1" opacity="0.25" fill="none" />
            <circle cx="170" cy="40" r="36" stroke="#10B981" strokeWidth="0.8" strokeDasharray="3 3" opacity="0.18" fill="none" />
            <circle cx="170" cy="40" r="50" stroke="#10B981" strokeWidth="0.6" opacity="0.12" fill="none" />
            {/* Crosshair precision marks */}
            <line x1="170" y1="8" x2="170" y2="20" stroke="#10B981" strokeWidth="1" opacity="0.3" />
            <line x1="170" y1="60" x2="170" y2="72" stroke="#10B981" strokeWidth="1" opacity="0.3" />
            <line x1="138" y1="40" x2="150" y2="40" stroke="#10B981" strokeWidth="1" opacity="0.3" />
            <line x1="190" y1="40" x2="202" y2="40" stroke="#10B981" strokeWidth="1" opacity="0.3" />
          </svg>

          <button
            type="button"
            onClick={() => {
              if (activeHoleScore.strokes > 1) {
                handleUpdateScore(
                  "strokes",
                  activeHoleScore.strokes - 1
                );
              }
            }}
            className="relative z-10 w-12 h-12 rounded-2xl bg-[#141F30] border border-slate-700/60 flex items-center justify-center text-slate-200 hover:bg-slate-800 active:scale-95 transition-all text-xl"
          >
            <Minus className="h-5 w-5" />
          </button>

          <div className="relative z-10 text-center">
            <span className="text-[10px] text-slate-400 uppercase tracking-wider block font-mono">
              Strokes
            </span>
            <span className="text-4xl font-bold text-white tracking-tight">
              {activeHoleScore.strokes}
            </span>
          </div>

          <button
            type="button"
            onClick={() =>
              handleUpdateScore(
                "strokes",
                activeHoleScore.strokes + 1
              )
            }
            className="relative z-10 w-12 h-12 rounded-2xl bg-emerald-600/90 border border-emerald-500/60 flex items-center justify-center text-white hover:bg-emerald-500 active:scale-95 transition-all text-xl shadow-lg shadow-emerald-900/40"
          >
            <Plus className="h-5 w-5" />
          </button>
        </div>

        {/* Performance Metrics Dual Card (Putts & GIR side-by-side) */}
        <div className="grid grid-cols-2 gap-2">
          {/* Putts Stepper Card */}
          <div className="rounded-xl p-2.5 bg-[#0E1521]/70 border border-slate-800/80 flex flex-col justify-between">
            <span className="text-[10px] font-medium text-slate-300 block mb-1">
              Putts Taken
            </span>
            <div className="flex items-center justify-between">
              <button
                type="button"
                onClick={() => {
                  if (activeHoleScore.putts > 0) {
                    handleUpdateScore(
                      "putts",
                      activeHoleScore.putts - 1
                    );
                  }
                }}
                className="w-7 h-7 rounded-lg bg-slate-800 border border-slate-700 flex items-center justify-center text-slate-300 hover:text-white"
              >
                <Minus className="h-3 w-3" />
              </button>
              <span className="text-sm font-bold text-white font-mono">
                {activeHoleScore.putts}
              </span>
              <button
                type="button"
                onClick={() =>
                  handleUpdateScore(
                    "putts",
                    activeHoleScore.putts + 1
                  )
                }
                className="w-7 h-7 rounded-lg bg-slate-800 border border-slate-700 flex items-center justify-center text-slate-300 hover:text-white"
              >
                <Plus className="h-3 w-3" />
              </button>
            </div>
          </div>

          {/* Green In Regulation (GIR) Toggle */}
          <div className="rounded-xl p-2.5 bg-[#0E1521]/70 border border-slate-800/80 flex flex-col justify-between">
            <span className="text-[10px] font-medium text-slate-300 block mb-1">
              Green in Reg (GIR)
            </span>
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-emerald-400">
                {activeHoleScore.gir ? "YES" : "NO"}
              </span>
              <button
                type="button"
                onClick={() =>
                  handleUpdateScore("gir", !activeHoleScore.gir)
                }
                className={`w-10 h-5 rounded-full p-0.5 transition-colors ${activeHoleScore.gir
                  ? "bg-emerald-500"
                  : "bg-slate-800"
                  }`}
              >
                <div
                  className={`w-4 h-4 rounded-full bg-white transition-transform ${activeHoleScore.gir ? "translate-x-5" : ""
                    }`}
                />
              </button>
            </div>
          </div>
        </div>

        {/* Fairway Hit (L, C, R, Missed) */}
        <div className="rounded-xl p-2.5 bg-[#0E1521]/70 border border-slate-800/80">
          <span className="text-[10px] font-medium text-slate-300 block mb-1.5">
            Tee Shot Fairway Hit
          </span>
          <div className="grid grid-cols-4 gap-1">
            {["LEFT", "CENTER", "RIGHT", "MISSED"].map((fw) => (
              <button
                key={fw}
                type="button"
                onClick={() => handleUpdateScore("fairway", fw)}
                className={`py-1.5 rounded-lg text-[9px] font-semibold tracking-wider transition-all ${activeHoleScore.fairway === fw
                  ? "bg-emerald-600 text-white shadow-md shadow-emerald-950 border border-emerald-400/40"
                  : "bg-slate-900/90 text-slate-400 border border-slate-800 hover:text-slate-200"
                  }`}
              >
                {fw}
              </button>
            ))}
          </div>
        </div>

        {/* Save Score Action Button */}
        <button
          type="button"
          onClick={handleSaveHole}
          className="w-full h-12 rounded-2xl bg-gradient-to-r from-emerald-600 to-emerald-500 hover:from-emerald-500 hover:to-emerald-400 active:scale-[0.98] text-white font-medium text-xs tracking-wide shadow-xl shadow-emerald-950/70 border border-emerald-400/30 flex items-center justify-center gap-2 transition-all mt-1 cursor-pointer"
        >
          <Check className="h-4 w-4" />
          <span>SAVE HOLE {currentHole.number} SCORE</span>
        </button>
      </div>
    </div>
  );
}
