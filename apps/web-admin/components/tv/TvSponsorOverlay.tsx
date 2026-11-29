"use client";

import React, { useEffect, useMemo, useState } from "react";
import type {
  TournamentSponsor,
  TvSponsorSettings,
} from "@/lib/api/tournaments";
import { cn } from "@/lib/utils";

interface TvSponsorProps {
  sponsors?: TournamentSponsor[] | null;
  settings?: TvSponsorSettings | null;
  className?: string;
}

export function TvTitleSponsorBadge({
  sponsors,
  settings,
  className,
}: TvSponsorProps) {
  const showHeaderBadge = settings?.showHeaderBadge ?? true;
  const titleSponsor = useMemo(() => {
    if (!showHeaderBadge || !Array.isArray(sponsors)) return null;
    return (
      sponsors.find((s) => s.isActive !== false && s.tier === "TITLE") || null
    );
  }, [sponsors, showHeaderBadge]);

  if (!titleSponsor) return null;

  return (
    <div
      className={cn(
        "flex items-center gap-3 px-4 py-2 rounded-2xl bg-white/10 border border-white/15 backdrop-blur-md shrink-0",
        className
      )}
    >
      <div className="text-right">
        <p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-emerald-300/90 leading-none">
          Presented By
        </p>
        <p className="text-base font-semibold text-white leading-tight mt-0.5">
          {titleSponsor.name}
        </p>
      </div>
      {titleSponsor.logoUrl && (
        <div className="h-10 max-w-[130px] px-2 py-1 rounded-xl bg-white flex items-center justify-center shrink-0">
          <img
            src={titleSponsor.logoUrl}
            alt={titleSponsor.name}
            className="max-h-8 max-w-[110px] object-contain"
          />
        </div>
      )}
    </div>
  );
}

export function TvSponsorFooterBar({
  sponsors,
  settings,
  className,
  fixed = false,
}: TvSponsorProps & { fixed?: boolean }) {
  const showFooterTicker = settings?.showFooterTicker ?? true;
  const rotationSeconds = Math.max(3, settings?.rotationSeconds ?? 8);

  const activeSponsors = useMemo(() => {
    if (!showFooterTicker || !Array.isArray(sponsors)) return [];
    return sponsors.filter((s) => s.isActive !== false);
  }, [sponsors, showFooterTicker]);

  const [highlightIdx, setHighlightIdx] = useState(0);

  useEffect(() => {
    if (activeSponsors.length <= 1) return;
    const timer = setInterval(() => {
      setHighlightIdx((prev) => (prev + 1) % activeSponsors.length);
    }, rotationSeconds * 1000);
    return () => clearInterval(timer);
  }, [activeSponsors.length, rotationSeconds]);

  if (activeSponsors.length === 0) return null;

  const featured = activeSponsors[highlightIdx % activeSponsors.length];

  return (
    <div
      className={cn(
        "w-full bg-[#070B14]/95 backdrop-blur-md border-t border-white/10 px-8 xl:px-12 py-3 flex items-center justify-between gap-6 z-20",
        fixed && "fixed bottom-0 left-0 right-0",
        className
      )}
    >
      {/* Featured Rotating Sponsor Spotlight */}
      <div className="flex items-center gap-3 min-w-0">
        <span className="text-[11px] font-semibold uppercase tracking-[0.16em] text-emerald-400 px-2.5 py-1 rounded-full bg-emerald-500/15 border border-emerald-500/30 shrink-0">
          {featured.tier === "TITLE"
            ? "Title Sponsor"
            : featured.tier === "GOLD"
              ? "Gold Partner"
              : "Official Partner"}
        </span>
        {featured.logoUrl && (
          <div className="h-8 px-2 py-1 rounded-lg bg-white flex items-center justify-center shrink-0">
            <img
              src={featured.logoUrl}
              alt={featured.name}
              className="max-h-6 max-w-[90px] object-contain"
            />
          </div>
        )}
        <span className="text-base font-semibold text-white truncate">
          {featured.name}
        </span>
        {featured.tagline && (
          <span className="text-sm font-normal text-slate-300 truncate hidden md:inline">
            &bull; {featured.tagline}
          </span>
        )}
      </div>

      {/* All Active Partners Strip */}
      {activeSponsors.length > 1 && (
        <div className="hidden lg:flex items-center gap-2.5 shrink-0">
          {activeSponsors.map((sp, idx) => {
            const isCurrent = idx === highlightIdx % activeSponsors.length;
            return (
              <div
                key={sp.id}
                className={cn(
                  "flex items-center gap-2 px-3 py-1 rounded-xl border transition-all",
                  isCurrent
                    ? "bg-white/15 border-emerald-400/60 text-white"
                    : "bg-white/5 border-white/10 text-slate-400 opacity-70"
                )}
              >
                {sp.logoUrl && (
                  <img
                    src={sp.logoUrl}
                    alt={sp.name}
                    className="h-4 w-auto max-w-[52px] object-contain"
                  />
                )}
                <span className="text-xs font-medium whitespace-nowrap">
                  {sp.name}
                </span>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
