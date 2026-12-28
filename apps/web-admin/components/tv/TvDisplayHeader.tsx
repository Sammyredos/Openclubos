"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import {
  Flag,
  Pause,
  Play,
  ChevronLeft,
  ChevronRight,
  Maximize2,
  Minimize2,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { TvTitleSponsorBadge } from "@/components/tv/TvSponsorOverlay";

export interface TvDisplayHeaderProps {
  tournamentId: string;
  tournamentName: string;
  subtitle: string;
  clubLogo?: string | null;
  activeMode: "leaderboard" | "tee-off";
  isLive?: boolean;
  clock: string;
  isPaused: boolean;
  onTogglePause: () => void;
  showPausedPillInHeader?: boolean;
  currentPage: number;
  totalPages: number;
  onPrevPage: () => void;
  onNextPage: () => void;
  progressPct: number; // 0..100 for the 2px lime auto-scroll bar
  sponsors?: any[];
  tvSponsorSettings?: any;
}

export function TvDisplayHeader({
  tournamentId,
  tournamentName,
  subtitle,
  clubLogo,
  activeMode,
  isLive = true,
  clock,
  isPaused,
  onTogglePause,
  showPausedPillInHeader = false,
  currentPage,
  totalPages,
  onPrevPage,
  onNextPage,
  progressPct,
  sponsors,
  tvSponsorSettings,
}: TvDisplayHeaderProps) {
  const [isFullscreen, setIsFullscreen] = useState(false);

  useEffect(() => {
    const onFsChange = () => {
      if (typeof document !== "undefined") {
        setIsFullscreen(Boolean(document.fullscreenElement));
      }
    };
    document.addEventListener("fullscreenchange", onFsChange);
    return () => document.removeEventListener("fullscreenchange", onFsChange);
  }, []);

  const toggleFullscreen = async () => {
    try {
      if (!document.fullscreenElement) {
        await document.documentElement.requestFullscreen();
      } else {
        await document.exitFullscreen();
      }
    } catch {
      // Ignore fullscreen denial in restricted browsers
    }
  };

  return (
    <header className="sticky top-0 z-30 bg-[#0B1220]/98 backdrop-blur-md border-b border-[#1E293B] shrink-0">
      <div className="px-6 xl:px-8 h-[76px] flex items-center justify-between gap-4">
        {/* Left: Club Emblem + Tournament Title & Meta */}
        <div className="flex items-center gap-3.5 min-w-0">
          <div className="w-10 h-10 rounded-xl border-2 border-white/90 bg-[#134E2A] flex items-center justify-center shrink-0 overflow-hidden shadow-sm">
            {clubLogo ? (
              <img
                src={clubLogo}
                alt=""
                className="w-full h-full object-cover bg-white"
              />
            ) : (
              <Flag className="w-4.5 h-4.5 text-white" />
            )}
          </div>
          <div className="min-w-0">
            <h1
              className="text-[20px] xl:text-[23px] font-bold text-white tracking-tight leading-tight truncate"
              style={{ fontFamily: "'Fraunces', Georgia, Cambria, serif" }}
            >
              {tournamentName}
            </h1>
            <p className="text-[12px] text-[#8A99B2] font-normal truncate mt-0.5">
              {subtitle}
            </p>
          </div>
        </div>

        {/* Center: Mode Switcher Pill */}
        <nav
          aria-label="Clubhouse TV Display Modes"
          className="hidden lg:inline-flex items-center p-1 rounded-full bg-[#131C2E] border border-[#23304A] shrink-0"
        >
          <Link
            href={`/tv/leaderboard/${tournamentId}`}
            className={cn(
              "px-4 py-1.5 rounded-full text-[13px] transition-all no-underline whitespace-nowrap",
              activeMode === "leaderboard"
                ? "bg-[#C9F26B] text-[#0B1220] font-semibold shadow-xs"
                : "text-[#C8D3E4] hover:text-white font-medium",
            )}
          >
            Live Leaderboard
          </Link>
          <Link
            href={`/tv/tournaments/${tournamentId}`}
            className={cn(
              "px-4 py-1.5 rounded-full text-[13px] transition-all no-underline whitespace-nowrap",
              activeMode === "tee-off"
                ? "bg-[#C9F26B] text-[#0B1220] font-semibold shadow-xs"
                : "text-[#C8D3E4] hover:text-white font-medium",
            )}
          >
            Tee-Off &amp; Flights
          </Link>
        </nav>

        {/* Right: Sponsor + LIVE Clock + Pause/Play + Page Steppers + Fullscreen */}
        <div className="flex items-center gap-2.5 shrink-0">
          <div className="hidden 2xl:block">
            <TvTitleSponsorBadge sponsors={sponsors} settings={tvSponsorSettings} />
          </div>

          {/* LIVE + Clock Pill */}
          <div className="h-9 px-3.5 rounded-full bg-[#0F2224] border border-[#1E3B34] inline-flex items-center gap-2 text-[12.5px] tabular-nums">
            <span
              className={cn(
                "w-2 h-2 rounded-full",
                isLive ? "bg-[#22C55E] animate-pulse" : "bg-slate-400",
              )}
            />
            {isLive && (
              <span className="font-bold text-[#22C55E] tracking-wide uppercase text-[11px]">
                LIVE
              </span>
            )}
            <span className="font-semibold text-white">{clock}</span>
          </div>

          {/* Optional PAUSED Amber Pill (Tee-Off header) */}
          {showPausedPillInHeader && isPaused && (
            <span className="h-8 px-2.5 rounded-lg bg-[#2A2312] border border-[#7C5E1A] text-[#F5C451] text-[11px] font-bold uppercase tracking-wider inline-flex items-center">
              PAUSED
            </span>
          )}

          {/* Pause / Play Auto-Scroll Toggle */}
          <button
            type="button"
            onClick={onTogglePause}
            aria-label={isPaused ? "Resume auto-scroll" : "Pause auto-scroll"}
            title={isPaused ? "Resume auto-scroll" : "Pause auto-scroll"}
            className={cn(
              "h-9 px-3.5 rounded-xl text-[13px] font-semibold inline-flex items-center gap-2 transition-all cursor-pointer whitespace-nowrap",
              isPaused
                ? "bg-[#C9F26B] text-[#0B1220] hover:brightness-95 shadow-sm"
                : "bg-[#1A2438] border border-[#2E3C54] text-white hover:bg-[#23314A]",
            )}
          >
            {isPaused ? (
              <>
                <Play className="w-3.5 h-3.5 fill-current" />
                <span>Paused</span>
              </>
            ) : (
              <>
                <Pause className="w-3.5 h-3.5 fill-current" />
                <span>Pause</span>
              </>
            )}
          </button>

          {/* Manual Page Steppers */}
          <div className="inline-flex items-center gap-1.5">
            <button
              type="button"
              onClick={onPrevPage}
              disabled={totalPages <= 1}
              aria-label="Previous page"
              className="w-9 h-9 rounded-xl bg-[#131C2E] border border-[#23304A] text-[#C8D3E4] hover:text-white hover:bg-[#1C2840] disabled:opacity-40 flex items-center justify-center transition-colors cursor-pointer disabled:cursor-not-allowed"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <span className="text-[13px] font-semibold text-white tabular-nums px-1.5 whitespace-nowrap">
              Page {currentPage + 1} / {Math.max(1, totalPages)}
            </span>
            <button
              type="button"
              onClick={onNextPage}
              disabled={totalPages <= 1}
              aria-label="Next page"
              className="w-9 h-9 rounded-xl bg-[#131C2E] border border-[#23304A] text-[#C8D3E4] hover:text-white hover:bg-[#1C2840] disabled:opacity-40 flex items-center justify-center transition-colors cursor-pointer disabled:cursor-not-allowed"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>

          {/* Fullscreen Toggle */}
          <button
            type="button"
            onClick={toggleFullscreen}
            aria-label="Toggle fullscreen"
            title="Toggle fullscreen"
            className="w-9 h-9 rounded-xl bg-[#131C2E] border border-[#23304A] text-[#C8D3E4] hover:text-white hover:bg-[#1C2840] flex items-center justify-center transition-colors cursor-pointer"
          >
            {isFullscreen ? (
              <Minimize2 className="w-4 h-4" />
            ) : (
              <Maximize2 className="w-4 h-4" />
            )}
          </button>
        </div>
      </div>

      {/* 2px Lime Auto-Scroll Progress Bar */}
      <div className="h-[2.5px] w-full bg-[#131C2E] overflow-hidden">
        <div
          className={cn(
            "h-full transition-[width] duration-300 ease-linear",
            isPaused ? "bg-[#F5C451]" : "bg-[#C9F26B]",
          )}
          style={{ width: `${Math.max(0, Math.min(100, progressPct))}%` }}
        />
      </div>
    </header>
  );
}
