"use client";

import React, { useMemo, useState } from "react";
import { ArrowLeft, Flag, RefreshCw, Share2 } from "lucide-react";
import type {
  HoleScoreEntry,
  MiniTournamentStanding,
  PlayGolfHoleSpec,
} from "@/lib/api/play-golf";
import { formatHandicap, formatPlayerName } from "@/lib/utils";
import { SmartImage } from "@/components/ui/smart-image";
import { getTwoInitials, nativeShare } from "../_lib/helpers";

interface MiniPlayerScorecardModalProps {
  player: MiniTournamentStanding | null;
  holes: PlayGolfHoleSpec[];
  tournamentName: string;
  courseName: string;
  format?: "STROKE_PLAY" | "STABLEFORD";
  onClose: () => void;
}

export function formatToParShort(diff: number): string {
  if (diff === 0) return "E";
  return diff > 0 ? `+${diff}` : `${diff}`;
}

export function getToParColorClass(diff: number, thru = 1): string {
  if (thru <= 0) return "text-[#0f3d2e]/50";
  if (diff < 0) return "text-[#009A60]";
  if (diff === 0) return "text-[#0f3d2e]";
  return "text-[#e11d48]";
}

export function getToParPillClass(diff: number, thru = 1): string {
  if (thru <= 0) return "bg-[#f5f1e6] text-[#0f3d2e]/55";
  if (diff < 0) return "bg-[#009A60] text-white";
  if (diff === 0) return "bg-[#0f3d2e] text-white";
  return "bg-rose-50 text-[#e11d48] border border-rose-200/80";
}

function getScoreMeta(strokes: number | null, par: number): { label: string; detail: string } {
  if (strokes === null) {
    return { label: "Not scored", detail: "Playing Now · Not Scored Yet" };
  }
  const diff = strokes - par;
  if (strokes === 1) return { label: "Hole-in-One", detail: `Hole-in-One · ${diff} Under Par` };
  if (diff <= -2) return { label: "Eagle", detail: `Eagle · ${diff} Under Par` };
  if (diff === -1) return { label: "Birdie", detail: "Birdie · -1 Under Par" };
  if (diff === 0) return { label: "Par", detail: "Par · Even" };
  if (diff === 1) return { label: "Bogey", detail: "Bogey · +1 Over Par" };
  if (diff === 2) return { label: "Double Bogey", detail: "Double Bogey · +2 Over Par" };
  return { label: `+${diff}`, detail: `+${diff} Over Par` };
}

function getScorePillStyle(strokes: number | null, par: number, isSelected: boolean): string {
  if (strokes === null) {
    return isSelected
      ? "border-2 border-[#0f3d2e] bg-white text-[#0f3d2e]/55"
      : "border border-dashed border-[#0f3d2e]/20 bg-[#fffdf7] text-[#0f3d2e]/35";
  }
  const diff = strokes - par;
  const ring = isSelected ? " ring-2 ring-[#0f3d2e] ring-offset-1" : "";
  if (diff <= -2) return `bg-[#c9f26b] text-[#0f3d2e] font-bold border border-[#0f3d2e]/25${ring}`;
  if (diff === -1) return `bg-[#009A60] text-white font-bold${ring}`;
  if (diff === 0) return `bg-[#f5f1e6] text-[#0f3d2e] font-bold border border-[#0f3d2e]/15${ring}`;
  if (diff === 1) return `bg-rose-50 text-[#e11d48] font-bold border border-rose-200${ring}`;
  return `bg-[#e11d48] text-white font-bold${ring}`;
}

export function MiniPlayerScorecardModal({
  player,
  holes,
  tournamentName,
  courseName,
  format = "STROKE_PLAY",
  onClose,
}: MiniPlayerScorecardModalProps) {
  const [viewFilter, setViewFilter] = useState<"all" | "front" | "back">("all");
  const [selectedHoleNum, setSelectedHoleNum] = useState<number | null>(null);

  const scoresMap: Record<string, HoleScoreEntry> = player?.holeScores || {};

  const effectiveHoles = useMemo(() => {
    const base =
      holes.length > 0
        ? holes.map((h) => ({ hole: h.holeNumber, par: h.par, yardage: h.yardage }))
        : Array.from({ length: 18 }, (_, i) => ({ hole: i + 1, par: 4, yardage: undefined }));
    return base.map((h) => {
      const entry = scoresMap[String(h.hole)];
      const strokes =
        entry && typeof entry.strokes === "number" && entry.strokes > 0 ? entry.strokes : null;
      return {
        ...h,
        strokes,
        putts: entry?.putts ?? null,
        fairway: entry?.fairway ?? null,
        gir: entry?.gir ?? null,
      };
    });
  }, [holes, scoresMap]);

  if (!player) return null;

  const front9 = effectiveHoles.filter((h) => h.hole <= 9);
  const back9 = effectiveHoles.filter((h) => h.hole >= 10);
  const hasBothNines = front9.length > 0 && back9.length > 0;
  const totalHolesCount = effectiveHoles.length || 18;

  const calcSplit = (slice: typeof effectiveHoles) => {
    let gross = 0;
    let parTotal = 0;
    let parPlayed = 0;
    let playedCount = 0;
    for (const h of slice) {
      parTotal += h.par;
      if (h.strokes !== null) {
        gross += h.strokes;
        parPlayed += h.par;
        playedCount += 1;
      }
    }
    return { gross, parTotal, parPlayed, playedCount, diff: gross - parPlayed };
  };

  const frontStats = calcSplit(front9);
  const backStats = calcSplit(back9);
  const totalStats = calcSplit(effectiveHoles);

  const thruCount = totalStats.playedCount;
  const isFinished = Boolean(player.isFinished || thruCount >= totalHolesCount);
  const nextUnscored = effectiveHoles.find((h) => h.strokes === null);
  const lastScored = [...effectiveHoles].reverse().find((h) => h.strokes !== null);
  const activePlayingHole = nextUnscored?.hole ?? lastScored?.hole ?? effectiveHoles[0]?.hole ?? 1;

  const focusedHoleNum = selectedHoleNum ?? activePlayingHole;
  const focusedHole =
    effectiveHoles.find((h) => h.hole === focusedHoleNum) || effectiveHoles[0];
  const focusedMeta = getScoreMeta(focusedHole?.strokes ?? null, focusedHole?.par ?? 4);

  const hcpNum = Number(player.handicap ?? 0);
  const displayGross = thruCount > 0 ? totalStats.gross : "--";
  const displayNet =
    thruCount > 0 && !player.isPro
      ? Math.max(1, Math.round(totalStats.gross - (hcpNum * thruCount) / 18))
      : thruCount > 0
        ? totalStats.gross
        : "—";
  const toParStr = thruCount > 0 ? formatToParShort(totalStats.diff) : "E";
  const formatLabel = format === "STABLEFORD" ? "Stableford" : "Stroke Play";
  const displayName = formatPlayerName(player.name || "Golfer", { isPro: player.isPro });

  const handleShare = async () => {
    const summary = `${displayName} · ${courseName}\nGross: ${displayGross} (${toParStr}) · Thru ${thruCount}/${totalHolesCount} · ${formatLabel}`;
    await nativeShare({
      title: `${displayName} — ${tournamentName || courseName}`,
      text: summary,
    });
  };

  const renderNineCard = (
    title: string,
    slice: typeof effectiveHoles,
    stats: ReturnType<typeof calcSplit>,
    isBackNine: boolean,
  ) => {
    if (slice.length === 0) return null;
    const diffStr = stats.playedCount === 0 ? "—" : formatToParShort(stats.diff);
    const summaryText =
      isBackNine && stats.playedCount < slice.length
        ? `Thru ${stats.playedCount} · Gross ${stats.playedCount > 0 ? stats.gross : "—"} (${diffStr})`
        : `Par ${stats.parTotal} · Gross ${stats.playedCount > 0 ? stats.gross : "—"} (${diffStr})`;

    return (
      <div className="rounded-[22px] bg-[#fffdf7] border border-[#0f3d2e]/10 p-4 shadow-[0_2px_10px_rgba(15,61,46,0.04)]">
        <div className="flex items-center justify-between gap-2 mb-3">
          <span className="text-[11px] font-bold uppercase tracking-[0.14em] text-[#1f6b4f]">
            {title}
          </span>
          <span className="text-[12px] font-semibold text-[#0f3d2e] tabular-nums">
            {summaryText}
          </span>
        </div>

        <div
          className="grid gap-1 text-center"
          style={{ gridTemplateColumns: `repeat(${slice.length}, minmax(0, 1fr))` }}
        >
          {slice.map((h) => (
            <span
              key={`hn-${h.hole}`}
              className="text-[11px] font-medium text-[#0f3d2e]/50 tabular-nums pb-0.5"
            >
              {h.hole}
            </span>
          ))}
          {slice.map((h) => (
            <span
              key={`hp-${h.hole}`}
              className="text-[11px] font-semibold text-[#0f3d2e]/75 tabular-nums pb-2"
            >
              {h.par}
            </span>
          ))}
          {slice.map((h) => {
            const isSelected = h.hole === focusedHoleNum;
            return (
              <button
                key={`hs-${h.hole}`}
                type="button"
                onClick={() => setSelectedHoleNum(h.hole)}
                className={`h-9 rounded-xl text-[13px] tabular-nums flex items-center justify-center transition-all cursor-pointer active:scale-95 ${getScorePillStyle(
                  h.strokes,
                  h.par,
                  isSelected,
                )}`}
                aria-label={`Hole ${h.hole}, Par ${h.par}, Score ${h.strokes ?? "not scored"}`}
              >
                {h.strokes ?? "–"}
              </button>
            );
          })}
        </div>
      </div>
    );
  };

  return (
    <div
      className="absolute inset-0 z-50 bg-[#f5f1e6] text-[#0f3d2e] flex flex-col overflow-hidden"
      onClick={(e) => e.stopPropagation()}
    >
      {/* Top Sticky Editorial Header */}
      <header className="px-4 pt-4 pb-3 flex items-center justify-between gap-2 shrink-0 bg-[#f5f1e6] border-b border-[#0f3d2e]/8">
        <div className="flex items-center gap-2.5 min-w-0 flex-1">
          <button
            type="button"
            onClick={onClose}
            className="w-10 h-10 shrink-0 rounded-full bg-[#fffdf7] hover:bg-white border border-[#0f3d2e]/12 shadow-2xs grid place-items-center text-[#0f3d2e] active:scale-95 transition-all cursor-pointer"
            aria-label="Back to scoring"
          >
            <ArrowLeft className="w-4.5 h-4.5 stroke-[2.2]" />
          </button>
          <div className="min-w-0">
            <p className="text-[10px] font-bold uppercase tracking-[0.14em] text-[#1f6b4f] leading-none">
              {isFinished ? "FINAL SCORECARD" : "LIVE SCORECARD"}
            </p>
            <p className="text-[13.5px] font-semibold text-[#0f3d2e] truncate mt-0.5">
              {courseName || tournamentName}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-[#c9f26b] text-[#0f3d2e] text-[10.5px] font-bold uppercase tracking-wider">
            <span className="w-1.5 h-1.5 rounded-full bg-[#009A60]" />
            <span>{isFinished ? `FINAL · ${thruCount}` : `LIVE · THRU ${thruCount}`}</span>
          </span>
          <button
            type="button"
            onClick={() => void handleShare()}
            className="w-10 h-10 shrink-0 rounded-full bg-[#fffdf7] hover:bg-white border border-[#0f3d2e]/12 shadow-2xs grid place-items-center text-[#0f3d2e] active:scale-95 transition-all cursor-pointer"
            aria-label="Share scorecard"
          >
            <Share2 className="w-4 h-4 stroke-[2.1]" />
          </button>
        </div>
      </header>

      {/* Scrollable Editorial Body */}
      <div className="flex-1 overflow-y-auto scrollbar-hide px-4 pt-3 pb-8 space-y-4">
        {/* Deep Forest Player Hero Card */}
        <section className="rounded-[28px] bg-[#0f3d2e] text-white p-5 shadow-lg shadow-[#0f3d2e]/20 space-y-4">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-3.5 min-w-0">
              <div className="w-14 h-14 rounded-full border-2 border-[#c9f26b] bg-[#1f6b4f] overflow-hidden flex items-center justify-center shrink-0">
                <SmartImage
                  src={player.profilePhoto || undefined}
                  alt={displayName}
                  className="w-full h-full object-cover"
                  fallback={
                    <span className="text-[15px] font-bold text-[#c9f26b]">
                      {getTwoInitials(player.name)}
                    </span>
                  }
                />
              </div>
              <div className="min-w-0">
                <h2 className="text-[18px] font-bold text-white leading-tight truncate">
                  {displayName}
                </h2>
                <p className="text-[12px] text-white/70 truncate mt-0.5">
                  {courseName} · HCP {formatHandicap(hcpNum, "0.0")}
                </p>
              </div>
            </div>
            <div className="text-right shrink-0">
              <div className="text-[28px] font-extrabold text-[#c9f26b] leading-none tabular-nums">
                {toParStr}
              </div>
              <div className="text-[9.5px] font-bold uppercase tracking-[0.14em] text-white/60 mt-1">
                TO PAR
              </div>
            </div>
          </div>

          {/* 4-Column Stat Strip */}
          <div className="grid grid-cols-4 divide-x divide-white/10 pt-2 border-t border-white/10">
            <div className="pr-2">
              <div className="text-[9.5px] font-semibold uppercase tracking-[0.12em] text-white/55">
                GROSS
              </div>
              <div className="text-[18px] font-bold text-white mt-1 tabular-nums">
                {displayGross}
              </div>
            </div>
            <div className="px-2">
              <div className="text-[9.5px] font-semibold uppercase tracking-[0.12em] text-white/55">
                NET
              </div>
              <div className="text-[18px] font-bold text-white mt-1 tabular-nums">
                {displayNet}
              </div>
            </div>
            <div className="px-2">
              <div className="text-[9.5px] font-semibold uppercase tracking-[0.12em] text-white/55">
                THRU
              </div>
              <div className="text-[17px] font-bold text-white mt-1 tabular-nums whitespace-nowrap">
                {thruCount} / {totalHolesCount}
              </div>
            </div>
            <div className="pl-2">
              <div className="text-[9.5px] font-semibold uppercase tracking-[0.12em] text-white/55">
                FORMAT
              </div>
              <div className="text-[13px] font-bold text-[#c9f26b] mt-1.5 leading-tight whitespace-nowrap">
                {formatLabel}
              </div>
            </div>
          </div>

          {/* Live Status Bar */}
          <div className="rounded-2xl bg-white/8 border border-white/10 px-3.5 py-2.5 flex items-center justify-between gap-2 text-[11.5px]">
            <span className="inline-flex items-center gap-1.5 font-semibold text-white min-w-0 truncate">
              <Flag className="w-3.5 h-3.5 text-[#c9f26b] shrink-0" />
              <span className="truncate">
                {isFinished
                  ? `Round Complete · ${thruCount}/${totalHolesCount} Holes`
                  : `Playing Hole ${activePlayingHole} · Par ${
                      effectiveHoles.find((h) => h.hole === activePlayingHole)?.par ?? 4
                    }`}
              </span>
            </span>
            <span className="inline-flex items-center gap-1 text-white/65 shrink-0">
              <RefreshCw className="w-3 h-3" />
              <span>Updated Just Now</span>
            </span>
          </div>
        </section>

        {/* Segmented Filter Tabs */}
        {hasBothNines && (
          <div className="rounded-full bg-[#fffdf7] border border-[#0f3d2e]/10 p-1 grid grid-cols-3 gap-1 shadow-2xs">
            {(
              [
                { id: "all", label: "All 18" },
                { id: "front", label: "Front 9 (OUT)" },
                { id: "back", label: "Back 9 (IN)" },
              ] as const
            ).map((t) => {
              const active = viewFilter === t.id;
              return (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setViewFilter(t.id)}
                  className={`h-9 rounded-full text-[12px] font-semibold transition-all cursor-pointer ${
                    active
                      ? "bg-[#0f3d2e] text-white shadow-xs"
                      : "text-[#0f3d2e]/65 hover:text-[#0f3d2e]"
                  }`}
                >
                  {t.label}
                </button>
              );
            })}
          </div>
        )}

        {/* Interactive Hole Detail Inspector */}
        {focusedHole && (
          <div className="space-y-2">
            <p className="text-[12px] font-medium text-[#0f3d2e]/60 px-1">
              Tap Any Hole To See Its Result
            </p>
            <div className="rounded-[22px] bg-[#fffdf7] border border-[#0f3d2e]/10 p-4 shadow-[0_2px_10px_rgba(15,61,46,0.04)] flex items-center gap-3.5">
              <div
                className={`w-12 h-12 rounded-2xl text-[18px] tabular-nums flex items-center justify-center shrink-0 ${getScorePillStyle(
                  focusedHole.strokes,
                  focusedHole.par,
                  false,
                )}`}
              >
                {focusedHole.strokes ?? "–"}
              </div>
              <div className="min-w-0 flex-1">
                <div className="text-[16px] font-bold text-[#0f3d2e] leading-tight">
                  Hole {focusedHole.hole} · Par {focusedHole.par}
                </div>
                <div className="text-[12.5px] text-[#0f3d2e]/65 mt-0.5">
                  {focusedMeta.detail}
                </div>
                {focusedHole.strokes !== null &&
                  (focusedHole.putts !== null || focusedHole.fairway || focusedHole.gir !== null) && (
                    <div className="flex flex-wrap gap-1.5 mt-2">
                      {focusedHole.putts !== null && (
                        <span className="px-2 py-0.5 rounded-full bg-[#f5f1e6] text-[#0f3d2e] text-[10.5px] font-semibold">
                          {focusedHole.putts} {focusedHole.putts === 1 ? "Putt" : "Putts"}
                        </span>
                      )}
                      {focusedHole.fairway && (
                        <span className="px-2 py-0.5 rounded-full bg-[#f5f1e6] text-[#0f3d2e] text-[10.5px] font-semibold">
                          FW: {focusedHole.fairway}
                        </span>
                      )}
                      {focusedHole.gir !== null && (
                        <span className="px-2 py-0.5 rounded-full bg-[#f5f1e6] text-[#0f3d2e] text-[10.5px] font-semibold">
                          GIR: {focusedHole.gir ? "Yes" : "No"}
                        </span>
                      )}
                    </div>
                  )}
              </div>
            </div>
          </div>
        )}

        {/* Front 9 & Back 9 Grids */}
        {(viewFilter === "all" || viewFilter === "front") &&
          renderNineCard("FRONT 9 · OUT", front9, frontStats, false)}
        {(viewFilter === "all" || viewFilter === "back") &&
          renderNineCard("BACK 9 · IN", back9, backStats, true)}
      </div>
    </div>
  );
}
