"use client";

import React, { useEffect, useMemo, useState } from "react";
import { X, Trophy } from "lucide-react";
import { cn, formatPlayerName, getGolfCategory, GOLF_DIVISIONS, normalizeTournamentDivisions } from "@/lib/utils";

export interface ScorecardHoleEntry {
  round: number;
  holeNumber: number;
  par: number;
  strokes: number;
  points?: number;
}

export interface ScorecardPlayerEntry {
  user: {
    id: string;
    firstName?: string | null;
    lastName?: string | null;
    email?: string | null;
    handicap?: number | null;
    gender?: string | null;
    profilePhoto?: string | null;
    isPro?: boolean | null;
    classification?: string | null;
  };
  rank?: number;
  status?: string;
  madeCut?: boolean | null;
  division?: string | null;
  startingDay?: number;
  grossStrokes: number;
  netStrokes: number;
  toPar: number;
  holesCount: number;
  extraStrokes?: number;
  roundScores?: Record<number, number>;
  holeScores?: ScorecardHoleEntry[];
}

interface PlayerScorecardModalProps {
  isOpen: boolean;
  onClose: () => void;
  player: ScorecardPlayerEntry | null;
  tournamentName: string;
  totalDays: number;
  scoringType: "NET" | "GROSS";
}

function getScoreBadgeClasses(strokes: number | undefined, par: number) {
  if (!strokes || strokes <= 0) return "text-[#94A3B8]";
  const diff = strokes - par;
  if (diff <= -2) {
    return "w-7 h-7 rounded-full bg-amber-50 text-amber-700 ring-2 ring-amber-400 font-semibold inline-flex items-center justify-center";
  }
  if (diff === -1) {
    return "w-7 h-7 rounded-full bg-[#E8F5ED] text-[#009A60] ring-1 ring-[#009A60]/40 font-semibold inline-flex items-center justify-center";
  }
  if (diff === 0) {
    return "w-7 h-7 text-[#0F172A] font-medium inline-flex items-center justify-center";
  }
  if (diff === 1) {
    return "w-7 h-7 rounded-md bg-amber-50/80 text-amber-700 border border-amber-200 font-semibold inline-flex items-center justify-center";
  }
  return "w-7 h-7 rounded-md bg-rose-50 text-rose-600 ring-1 ring-rose-300 font-semibold inline-flex items-center justify-center";
}

export function PlayerScorecardModal({
  isOpen,
  onClose,
  player,
  tournamentName,
  totalDays,
  scoringType,
}: PlayerScorecardModalProps) {
  const days = Math.max(1, totalDays || 1);
  const startDay = Math.max(1, Math.min(player?.startingDay ?? 1, days));

  const availableRounds = useMemo(() => {
    const list: number[] = [];
    for (let d = startDay; d <= days; d++) list.push(d);
    return list;
  }, [startDay, days]);

  const [selectedRound, setSelectedRound] = useState<number>(startDay);

  useEffect(() => {
    if (!isOpen || !player) return;
    // Default to the latest round that has recorded scores within the player's active rounds
    const roundsWithScores = (player.holeScores || [])
      .map((h) => h.round)
      .filter((r) => r >= startDay && r <= days);
    if (roundsWithScores.length > 0) {
      setSelectedRound(Math.max(...roundsWithScores));
    } else {
      setSelectedRound(startDay);
    }
  }, [isOpen, player, startDay, days]);

  useEffect(() => {
    if (!isOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [isOpen, onClose]);

  if (!isOpen || !player) return null;

  const fullName = formatPlayerName(
    `${player.user.firstName || ""} ${player.user.lastName || ""}`.trim() || "Golfer",
    player.user
  );
  const initials = `${player.user.firstName?.[0] || ""}${player.user.lastName?.[0] || ""}`.toUpperCase() || "OC";
  const explicitDiv = player.division
    ? normalizeTournamentDivisions([player.division])[0]
    : "";
  const division =
    explicitDiv && (GOLF_DIVISIONS as readonly string[]).includes(explicitDiv)
      ? explicitDiv
      : getGolfCategory(player.user.handicap, player.user);

  const roundHoleMap = new Map<number, ScorecardHoleEntry>();
  for (const h of player.holeScores || []) {
    if (h.round === selectedRound) {
      roundHoleMap.set(h.holeNumber, h);
    }
  }

  const front9 = Array.from({ length: 9 }, (_, i) => {
    const holeNumber = i + 1;
    const rec = roundHoleMap.get(holeNumber);
    return { holeNumber, par: rec?.par ?? 4, strokes: rec?.strokes ?? 0 };
  });
  const back9 = Array.from({ length: 9 }, (_, i) => {
    const holeNumber = i + 10;
    const rec = roundHoleMap.get(holeNumber);
    return { holeNumber, par: rec?.par ?? 4, strokes: rec?.strokes ?? 0 };
  });

  const outPar = front9.reduce((s, h) => s + h.par, 0);
  const outStrokes = front9.reduce((s, h) => s + h.strokes, 0);
  const inPar = back9.reduce((s, h) => s + h.par, 0);
  const inStrokes = back9.reduce((s, h) => s + h.strokes, 0);
  const roundPar = outPar + inPar;
  const roundStrokes = outStrokes + inStrokes;
  const roundHolesPlayed = [...front9, ...back9].filter((h) => h.strokes > 0).length;

  const displayTotal = scoringType === "NET" ? player.netStrokes : player.grossStrokes;

  return (
    <div
      className="fixed inset-0 z-50 bg-[#0F172A]/50 backdrop-blur-sm flex items-center justify-center p-4 animate-in fade-in duration-150"
      onClick={onClose}
    >
      <div
        className="w-full max-w-3xl bg-white rounded-3xl border border-[#E1EFE5] shadow-2xl overflow-hidden flex flex-col max-h-[90vh]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-6 py-4 border-b border-[#E1EFE5] bg-[#FAFCFB] flex items-center justify-between gap-4">
          <div className="flex items-center gap-3.5 min-w-0">
            {player.user.profilePhoto ? (
              <img
                src={player.user.profilePhoto}
                alt={fullName}
                className="w-11 h-11 rounded-xl object-cover border border-[#E1EFE5] shrink-0"
              />
            ) : (
              <div className="w-11 h-11 rounded-xl bg-[#E8F5ED] text-[#009A60] font-semibold text-sm flex items-center justify-center shrink-0">
                {initials}
              </div>
            )}
            <div className="min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <h3 className="text-[18px] font-semibold text-[#0F172A] truncate">
                  {fullName}
                </h3>
                <span className="px-2 py-0.5 rounded-md bg-[#E8F5ED] text-[#009A60] text-[11px] font-semibold uppercase tracking-wide">
                  {division}
                </span>
              </div>
              <p className="text-[12px] font-normal text-[#64748B] truncate mt-0.5">
                {tournamentName} · HCP {Number(player.user.handicap || 0).toFixed(1)}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="w-9 h-9 rounded-xl border border-[#E1EFE5] bg-white hover:bg-slate-50 text-[#64748B] flex items-center justify-center shrink-0 cursor-pointer transition-colors"
            aria-label="Close scorecard"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Summary Metrics Strip */}
        <div className="px-6 pt-5 pb-3 grid grid-cols-2 sm:grid-cols-4 gap-3">
          <div className="rounded-2xl border border-[#E1EFE5] bg-[#F5FAF6] px-4 py-3">
            <p className="text-[11px] font-medium uppercase tracking-[0.12em] text-[#94A3B8]">Position</p>
            <p className="text-[18px] font-semibold text-[#0F172A] mt-0.5 flex items-center gap-1.5">
              <Trophy className="w-4 h-4 text-[#009A60]" />
              {player.rank ? `#${player.rank}` : "—"}
            </p>
          </div>
          <div className="rounded-2xl border border-[#E1EFE5] bg-white px-4 py-3">
            <p className="text-[11px] font-medium uppercase tracking-[0.12em] text-[#94A3B8]">
              Total {scoringType === "NET" ? "Net" : "Gross"}
            </p>
            <p className="text-[18px] font-semibold text-[#0F172A] mt-0.5">
              {displayTotal > 0 ? displayTotal : "—"}
            </p>
          </div>
          <div className="rounded-2xl border border-[#E1EFE5] bg-white px-4 py-3">
            <p className="text-[11px] font-medium uppercase tracking-[0.12em] text-[#94A3B8]">To Par</p>
            <p
              className={cn(
                "text-[18px] font-semibold mt-0.5",
                player.toPar < 0 ? "text-[#009A60]" : player.toPar > 0 ? "text-rose-600" : "text-[#0F172A]"
              )}
            >
              {player.grossStrokes > 0
                ? player.toPar > 0
                  ? `+${player.toPar}`
                  : player.toPar === 0
                    ? "E"
                    : player.toPar
                : "—"}
            </p>
          </div>
          <div className="rounded-2xl border border-[#E1EFE5] bg-white px-4 py-3">
            <p className="text-[11px] font-medium uppercase tracking-[0.12em] text-[#94A3B8]">
              Round {selectedRound}
            </p>
            <p className="text-[18px] font-semibold text-[#009A60] mt-0.5">
              {roundStrokes > 0 ? roundStrokes : "—"}
              <span className="text-[12px] font-normal text-[#94A3B8] ml-1.5">
                ({roundHolesPlayed >= 18 ? "Thru F" : roundHolesPlayed > 0 ? `Thru ${roundHolesPlayed}` : "Not started"})
              </span>
            </p>
          </div>
        </div>

        {/* Round Selector Tabs */}
        {availableRounds.length > 1 && (
          <div className="px-6 py-2 flex items-center gap-2 overflow-x-auto">
            {availableRounds.map((d) => {
              const active = selectedRound === d;
              const rTotal = player.roundScores?.[d] || 0;
              return (
                <button
                  key={d}
                  type="button"
                  onClick={() => setSelectedRound(d)}
                  className={cn(
                    "px-3.5 py-2 rounded-xl text-[13px] border transition-all cursor-pointer flex items-center gap-2 shrink-0",
                    active
                      ? "bg-[#009A60] text-white border-[#009A60] font-semibold shadow-xs"
                      : "bg-white text-[#475569] border-[#E1EFE5] hover:border-[#009A60]/50 font-medium"
                  )}
                >
                  <span>Round {d}</span>
                  {rTotal > 0 && (
                    <span
                      className={cn(
                        "px-1.5 py-0.5 rounded-md text-[11px] font-semibold",
                        active ? "bg-white/20 text-white" : "bg-[#F4F7F5] text-[#0F172A]"
                      )}
                    >
                      {rTotal}
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        )}

        {/* Scorecard Tables: Front 9 & Back 9 */}
        <div className="px-6 py-4 overflow-y-auto space-y-4">
          {/* Front 9 */}
          <div className="rounded-2xl border border-[#E1EFE5] overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-center border-collapse">
                <thead>
                  <tr className="bg-[#FAFCFB] border-b border-[#E1EFE5] text-[11px] font-medium uppercase tracking-[0.12em] text-[#94A3B8]">
                    <th className="py-2.5 px-3 text-left w-20">FRONT 9</th>
                    {front9.map((h) => (
                      <th key={h.holeNumber} className="py-2.5 px-2">{h.holeNumber}</th>
                    ))}
                    <th className="py-2.5 px-3 bg-[#F4F7F5] text-[#0F172A] font-semibold">OUT</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E1EFE5]/60 text-[13px]">
                  <tr className="text-[#64748B]">
                    <td className="py-2.5 px-3 text-left font-medium text-[12px] uppercase tracking-wider text-[#94A3B8]">Par</td>
                    {front9.map((h) => (
                      <td key={h.holeNumber} className="py-2.5 px-2">{h.par}</td>
                    ))}
                    <td className="py-2.5 px-3 bg-[#F4F7F5] font-semibold text-[#475569]">{outPar}</td>
                  </tr>
                  <tr>
                    <td className="py-3 px-3 text-left font-semibold text-[12px] uppercase tracking-wider text-[#0F172A]">Score</td>
                    {front9.map((h) => (
                      <td key={h.holeNumber} className="py-2 px-1">
                        <span className={getScoreBadgeClasses(h.strokes, h.par)}>
                          {h.strokes > 0 ? h.strokes : "—"}
                        </span>
                      </td>
                    ))}
                    <td className="py-3 px-3 bg-[#F4F7F5] font-semibold text-[#0F172A]">
                      {outStrokes > 0 ? outStrokes : "—"}
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>

          {/* Back 9 */}
          <div className="rounded-2xl border border-[#E1EFE5] overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-center border-collapse">
                <thead>
                  <tr className="bg-[#FAFCFB] border-b border-[#E1EFE5] text-[11px] font-medium uppercase tracking-[0.12em] text-[#94A3B8]">
                    <th className="py-2.5 px-3 text-left w-20">BACK 9</th>
                    {back9.map((h) => (
                      <th key={h.holeNumber} className="py-2.5 px-2">{h.holeNumber}</th>
                    ))}
                    <th className="py-2.5 px-3 bg-[#F4F7F5] text-[#0F172A] font-semibold">IN</th>
                    <th className="py-2.5 px-3 bg-[#E8F5ED] text-[#009A60] font-semibold">TOT</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E1EFE5]/60 text-[13px]">
                  <tr className="text-[#64748B]">
                    <td className="py-2.5 px-3 text-left font-medium text-[12px] uppercase tracking-wider text-[#94A3B8]">Par</td>
                    {back9.map((h) => (
                      <td key={h.holeNumber} className="py-2.5 px-2">{h.par}</td>
                    ))}
                    <td className="py-2.5 px-3 bg-[#F4F7F5] font-semibold text-[#475569]">{inPar}</td>
                    <td className="py-2.5 px-3 bg-[#E8F5ED]/60 font-semibold text-[#009A60]">{roundPar}</td>
                  </tr>
                  <tr>
                    <td className="py-3 px-3 text-left font-semibold text-[12px] uppercase tracking-wider text-[#0F172A]">Score</td>
                    {back9.map((h) => (
                      <td key={h.holeNumber} className="py-2 px-1">
                        <span className={getScoreBadgeClasses(h.strokes, h.par)}>
                          {h.strokes > 0 ? h.strokes : "—"}
                        </span>
                      </td>
                    ))}
                    <td className="py-3 px-3 bg-[#F4F7F5] font-semibold text-[#0F172A]">
                      {inStrokes > 0 ? inStrokes : "—"}
                    </td>
                    <td className="py-3 px-3 bg-[#E8F5ED]/60 font-semibold text-[#009A60]">
                      {roundStrokes > 0 ? roundStrokes : "—"}
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>

          {/* Golf Score Legend */}
          <div className="flex flex-wrap items-center justify-between gap-3 pt-1 text-[12px] text-[#64748B]">
            <div className="flex flex-wrap items-center gap-4">
              <span className="inline-flex items-center gap-1.5">
                <span className="w-4 h-4 rounded-full bg-amber-50 ring-2 ring-amber-400 inline-block" />
                Eagle+
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-4 h-4 rounded-full bg-[#E8F5ED] ring-1 ring-[#009A60]/40 inline-block" />
                Birdie
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-4 h-4 rounded border border-[#E1EFE5] bg-white inline-block" />
                Par
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-4 h-4 rounded bg-amber-50 border border-amber-200 inline-block" />
                Bogey
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-4 h-4 rounded bg-rose-50 ring-1 ring-rose-300 inline-block" />
                Double+
              </span>
            </div>
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-xl border border-[#E1EFE5] bg-white hover:bg-[#F4F7F5] text-[#334155] text-[13px] font-medium cursor-pointer transition-colors"
            >
              Close
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
