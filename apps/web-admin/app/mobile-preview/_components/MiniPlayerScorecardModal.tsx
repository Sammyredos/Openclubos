"use client";

import React from "react";
import { X } from "lucide-react";
import type {
  HoleScoreEntry,
  MiniTournamentStanding,
  PlayGolfHoleSpec,
} from "@/lib/api/play-golf";
import { SmartImage } from "@/components/ui/smart-image";
import { getTwoInitials } from "../_lib/helpers";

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

export function MiniPlayerScorecardModal({
  player,
  holes,
  tournamentName,
  courseName,
  format = "STROKE_PLAY",
  onClose,
}: MiniPlayerScorecardModalProps) {
  if (!player) return null;

  const scoresMap: Record<string, HoleScoreEntry> = player.holeScores || {};
  const effectiveHoles: Array<{ holeNumber: number; par: number }> =
    holes.length > 0
      ? holes
      : Array.from({ length: 18 }, (_, i) => ({
          holeNumber: i + 1,
          par: 4,
        }));

  let totalParPlayed = 0;
  let totalGross = 0;
  let totalPutts = 0;
  let holesScored = 0;

  const rows = effectiveHoles.map((h) => {
    const entry = scoresMap[String(h.holeNumber)];
    const strokes = typeof entry?.strokes === "number" ? entry.strokes : null;
    const putts = typeof entry?.putts === "number" ? entry.putts : null;
    const diff = strokes !== null ? strokes - h.par : null;
    if (strokes !== null) {
      totalParPlayed += h.par;
      totalGross += strokes;
      holesScored += 1;
    }
    if (putts !== null) totalPutts += putts;
    return { holeNumber: h.holeNumber, par: h.par, strokes, putts, diff };
  });

  const isFinished = Boolean(player.isFinished || holesScored >= effectiveHoles.length);
  const netToPar = holesScored > 0 ? totalGross - totalParPlayed : player.toPar;
  const rankDisplay =
    player.status === "DISQUALIFIED"
      ? "DQ"
      : player.status === "FORFEITED"
        ? "FOR"
        : player.isWithdrawn
          ? "WD"
          : player.rankLabel || String(player.rank);

  const renderScoreBadge = (strokes: number | null, diff: number | null) => {
    if (strokes === null || diff === null) {
      return <span className="text-[#0f3d2e]/35">—</span>;
    }
    if (diff <= -2) {
      return (
        <span className="inline-flex items-center justify-center w-7 h-7 rounded-full bg-[#c9f26b] text-[#0f3d2e] font-extrabold text-[12.5px] ring-2 ring-[#009A60]/50 tabular-nums">
          {strokes}
        </span>
      );
    }
    if (diff === -1) {
      return (
        <span className="inline-flex items-center justify-center w-7 h-7 rounded-full bg-[#009A60] text-white font-bold text-[12.5px] tabular-nums">
          {strokes}
        </span>
      );
    }
    if (diff === 0) {
      return (
        <span className="inline-flex items-center justify-center w-7 h-7 font-bold text-[#0f3d2e] text-[13px] tabular-nums">
          {strokes}
        </span>
      );
    }
    if (diff === 1) {
      return (
        <span className="inline-flex items-center justify-center w-7 h-7 rounded-md bg-rose-50 border border-rose-200 text-[#e11d48] font-bold text-[12.5px] tabular-nums">
          {strokes}
        </span>
      );
    }
    return (
      <span className="inline-flex items-center justify-center w-7 h-7 rounded-md bg-[#e11d48] text-white font-bold text-[12.5px] tabular-nums">
        {strokes}
      </span>
    );
  };

  return (
    <div
      className="fixed inset-0 z-[95] bg-[#0f3d2e]/55 backdrop-blur-[2px] flex items-end justify-center p-0 sm:p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-[430px] max-h-[86vh] rounded-t-[28px] sm:rounded-[28px] bg-[#f5f1e6] border border-[#0f3d2e]/12 shadow-2xl flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="pt-3 pb-1 flex justify-center shrink-0">
          <div className="w-10 h-1.5 rounded-full bg-[#0f3d2e]/15" />
        </div>

        {/* Header */}
        <div className="px-5 pt-2 pb-3.5 border-b border-[#0f3d2e]/10 flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-11 h-11 rounded-full bg-[#0f3d2e] text-white text-[12px] font-bold overflow-hidden grid place-items-center shrink-0">
              <SmartImage
                src={player.profilePhoto || undefined}
                alt={player.name}
                className="w-full h-full object-cover"
                fallback={<span>{getTwoInitials(player.name)}</span>}
              />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-1.5">
                <span className="px-2 py-0.5 rounded-full bg-[#c9f26b] text-[#0f3d2e] text-[10px] font-extrabold uppercase tabular-nums">
                  {rankDisplay}
                </span>
                <span className="text-[10px] font-bold uppercase tracking-[0.14em] text-[#1f6b4f] truncate">
                  {isFinished ? "FINISHED (F)" : `THRU ${holesScored}`}
                </span>
              </div>
              <h3 className="text-[17px] font-bold text-[#0f3d2e] truncate leading-tight mt-0.5">
                {player.name}
              </h3>
              <p className="text-[11.5px] text-[#0f3d2e]/60 truncate">
                {tournamentName} · {courseName}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close scorecard"
            className="w-9 h-9 rounded-full bg-[#fffdf7] border border-[#0f3d2e]/12 grid place-items-center text-[#0f3d2e] shrink-0 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Summary Strip */}
        <div className="px-5 pt-3.5 shrink-0">
          <div className="grid grid-cols-3 gap-2 rounded-[20px] bg-[#0f3d2e] text-white p-3.5 text-center">
            <div>
              <span className="text-[9.5px] font-bold uppercase tracking-[0.14em] text-[#c9f26b] block">
                GROSS
              </span>
              <span className="text-[22px] font-extrabold tabular-nums">
                {holesScored > 0 ? totalGross : "—"}
              </span>
            </div>
            <div className="border-x border-white/15">
              <span className="text-[9.5px] font-bold uppercase tracking-[0.14em] text-[#c9f26b] block">
                {format === "STABLEFORD" ? "POINTS" : "TO PAR"}
              </span>
              <span
                className={`text-[22px] font-extrabold tabular-nums ${
                  format === "STABLEFORD"
                    ? "text-[#c9f26b]"
                    : holesScored === 0
                      ? "text-white/60"
                      : netToPar < 0
                        ? "text-[#c9f26b]"
                        : netToPar === 0
                          ? "text-white"
                          : "text-rose-300"
                }`}
              >
                {format === "STABLEFORD"
                  ? `${player.stablefordPoints}`
                  : holesScored > 0
                    ? formatToParShort(netToPar)
                    : "—"}
              </span>
            </div>
            <div>
              <span className="text-[9.5px] font-bold uppercase tracking-[0.14em] text-[#c9f26b] block">
                PUTTS
              </span>
              <span className="text-[22px] font-extrabold tabular-nums">
                {totalPutts > 0 ? totalPutts : "—"}
              </span>
            </div>
          </div>
        </div>

        {/* Hole-by-Hole Table */}
        <div className="flex-1 overflow-y-auto px-5 py-3.5">
          <div className="rounded-[20px] bg-[#fffdf7] border border-[#0f3d2e]/10 overflow-hidden">
            <div className="grid grid-cols-[54px_52px_1fr_58px_52px] px-3.5 py-2.5 bg-[#f5f1e6]/70 border-b border-[#0f3d2e]/10 text-[10px] font-bold uppercase tracking-[0.12em] text-[#1f6b4f]">
              <span>HOLE</span>
              <span className="text-center">PAR</span>
              <span className="text-center">SCORE</span>
              <span className="text-center">+/-</span>
              <span className="text-right">PUTTS</span>
            </div>
            <div className="divide-y divide-[#0f3d2e]/8">
              {rows.map((r) => (
                <div
                  key={r.holeNumber}
                  className="grid grid-cols-[54px_52px_1fr_58px_52px] items-center px-3.5 py-2 text-[13px]"
                >
                  <span className="font-bold text-[#0f3d2e] tabular-nums">#{r.holeNumber}</span>
                  <span className="text-center text-[#0f3d2e]/65 font-semibold tabular-nums">
                    {r.par}
                  </span>
                  <div className="flex justify-center">
                    {renderScoreBadge(r.strokes, r.diff)}
                  </div>
                  <span
                    className={`text-center font-bold tabular-nums text-[12px] ${
                      r.diff === null ? "text-[#0f3d2e]/35" : getToParColorClass(r.diff, 1)
                    }`}
                  >
                    {r.diff === null ? "—" : formatToParShort(r.diff)}
                  </span>
                  <span className="text-right text-[#0f3d2e]/65 font-medium tabular-nums">
                    {r.putts ?? "—"}
                  </span>
                </div>
              ))}
            </div>
          </div>

          {/* Legend */}
          <div className="mt-3 flex items-center justify-center gap-3 text-[10.5px] text-[#0f3d2e]/65 font-medium flex-wrap">
            <span className="inline-flex items-center gap-1">
              <span className="w-2.5 h-2.5 rounded-full bg-[#c9f26b] ring-1 ring-[#009A60]" />
              Eagle
            </span>
            <span className="inline-flex items-center gap-1">
              <span className="w-2.5 h-2.5 rounded-full bg-[#009A60]" />
              Birdie
            </span>
            <span className="inline-flex items-center gap-1">
              <span className="w-2.5 h-2.5 rounded-sm bg-rose-50 border border-rose-300" />
              Bogey
            </span>
            <span className="inline-flex items-center gap-1">
              <span className="w-2.5 h-2.5 rounded-sm bg-[#e11d48]" />
              Double+
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}
