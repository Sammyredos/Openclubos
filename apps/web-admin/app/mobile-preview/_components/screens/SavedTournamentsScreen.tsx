"use client";

import React, { useMemo } from "react";
import { ArrowLeft, Calendar, MapPin, ChevronRight } from "lucide-react";
import { BookmarkIcon as SolidBookmark, TrophyIcon as SolidTrophy } from "@heroicons/react/24/solid";
import { SmartImage } from "@/components/ui/smart-image";
import { formatCompactFee } from "../../_lib/helpers";

export function SavedTournamentsScreen({ ctx }: { ctx: any }) {
  const {
    targetScreen,
    goBack,
    switchScreen,
    liveTournaments = [],
    bookmarkedTournaments = {},
    toggleTournamentBookmark,
    openTournamentDetails,
    renderBottomNav,
  } = ctx;

  const savedList = useMemo(() => {
    const list = Array.isArray(liveTournaments) ? liveTournaments : [];
    return list.filter((t: any) => t?.id && Boolean(bookmarkedTournaments?.[t.id]));
  }, [liveTournaments, bookmarkedTournaments]);

  if (targetScreen !== "saved-tournaments") return null;

  return (
    <div className="h-full bg-[#F4F1EA] text-[#0F3D2E] flex flex-col overflow-hidden relative">
      {/* Static Pinned Header */}
      <header className="shrink-0 bg-[#F4F1EA] px-5 pt-5 pb-4 flex items-center justify-between gap-3 border-b border-[#0F3D2E]/8 z-10">
        <div className="flex items-center gap-3 min-w-0">
          <button
            type="button"
            onClick={() => (typeof goBack === "function" ? goBack("profile-hub") : switchScreen("profile-hub"))}
            className="w-10 h-10 rounded-full bg-white border border-[#0F3D2E]/15 shadow-2xs flex items-center justify-center text-[#0F3D2E] active:scale-95 transition-transform cursor-pointer shrink-0"
            aria-label="Go back"
          >
            <ArrowLeft className="w-4.5 h-4.5" />
          </button>
          <div className="min-w-0">
            <span className="font-sans text-[10.5px] font-bold uppercase tracking-[0.14em] text-[#1F6B4F] block leading-tight">
              SAVED EVENTS
            </span>
            <h1
              className="font-serif text-[23px] font-bold text-[#0F3D2E] leading-tight mt-0.5 truncate"
              style={{ fontFamily: "'Fraunces', Georgia, Cambria, serif" }}
            >
              Saved Tournaments
            </h1>
          </div>
        </div>

        <span className="font-sans px-3 py-1 rounded-full bg-[#C9F26B] text-[#0F3D2E] text-[11.5px] font-bold tabular-nums shrink-0">
          {savedList.length}
        </span>
      </header>

      {/* Scrollable Body — Clean Saved List (No All / Ongoing / Completed tags) */}
      <div className="flex-1 overflow-y-auto px-5 py-5 pb-24 space-y-4 scrollbar-hide">
        {savedList.length > 0 ? (
          savedList.map((tournament: any) => {
            const feeText =
              tournament.entryFee && Number(tournament.entryFee) > 0
                ? formatCompactFee(tournament.entryFee, tournament.currency || "NGN")
                : "Free Entry";
            const venue =
              tournament.clubName ||
              tournament.courseName ||
              tournament.venue ||
              "Golf Club";
            const dateText =
              tournament.dateLabel ||
              (tournament.startDate
                ? new Date(tournament.startDate).toLocaleDateString("en-GB", {
                    day: "numeric",
                    month: "short",
                    year: "numeric",
                  })
                : "Date TBA");

            return (
              <div
                key={tournament.id}
                onClick={() => openTournamentDetails?.(tournament)}
                role="button"
                tabIndex={0}
                onKeyDown={(e) => {
                  if (e.key === "Enter" || e.key === " ") {
                    e.preventDefault();
                    openTournamentDetails?.(tournament);
                  }
                }}
                className="rounded-[22px] bg-[#FFFDF7] border border-[#0F3D2E]/10 shadow-[0_6px_18px_rgba(15,61,46,0.06)] overflow-hidden cursor-pointer active:scale-[0.99] transition-all"
              >
                {/* Cover Image Strip */}
                <div className="relative h-[132px] w-full bg-[#0F3D2E] overflow-hidden">
                  {tournament.bannerUrl || tournament.image ? (
                    <SmartImage
                      src={tournament.bannerUrl || tournament.image}
                      alt={tournament.name}
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <div className="w-full h-full bg-gradient-to-br from-[#164830] to-[#0F3D2E] flex items-center justify-center">
                      <SolidTrophy className="w-10 h-10 text-[#C9F26B]/40" />
                    </div>
                  )}
                  <div className="absolute inset-0 bg-gradient-to-t from-[#0F3D2E]/85 via-[#0F3D2E]/25 to-transparent" />

                  {/* Remove Bookmark Button */}
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      void toggleTournamentBookmark?.(tournament.id, tournament.name);
                    }}
                    className="absolute top-3 right-3 w-9 h-9 rounded-full bg-white/95 border border-[#0F3D2E]/10 shadow-xs flex items-center justify-center text-[#0F3D2E] cursor-pointer active:scale-95 transition-transform"
                    title="Remove from Saved Tournaments"
                    aria-label="Remove from Saved Tournaments"
                  >
                    <SolidBookmark className="w-4 h-4 text-[#1F6B4F]" />
                  </button>

                  {/* Title Overlaid */}
                  <div className="absolute bottom-3 left-4 right-4">
                    <h2
                      className="font-serif text-[19px] font-bold text-white leading-tight line-clamp-2 drop-shadow-xs"
                      style={{ fontFamily: "'Fraunces', Georgia, Cambria, serif" }}
                    >
                      {tournament.name || "Golf Tournament"}
                    </h2>
                  </div>
                </div>

                {/* Details Footer */}
                <div className="p-4 flex items-center justify-between gap-3">
                  <div className="min-w-0 space-y-1">
                    <div className="flex items-center gap-1.5 text-[12.5px] font-medium text-[#0F3D2E]/80">
                      <MapPin className="w-3.5 h-3.5 text-[#1F6B4F] shrink-0" />
                      <span className="truncate">{venue}</span>
                    </div>
                    <div className="flex items-center gap-1.5 text-[12px] text-[#0F3D2E]/60">
                      <Calendar className="w-3.5 h-3.5 text-[#1F6B4F] shrink-0" />
                      <span className="truncate">{dateText}</span>
                    </div>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <span className="font-serif text-[14.5px] font-bold text-[#0F3D2E] tabular-nums">
                      {feeText}
                    </span>
                    <span className="w-8 h-8 rounded-full bg-[#C9F26B] text-[#0F3D2E] flex items-center justify-center">
                      <ChevronRight className="w-4 h-4" />
                    </span>
                  </div>
                </div>
              </div>
            );
          })
        ) : (
          <div className="rounded-[24px] bg-[#FFFDF7] border border-[#0F3D2E]/10 p-8 text-center flex flex-col items-center justify-center mt-6 shadow-[0_6px_18px_rgba(15,61,46,0.04)]">
            <div className="w-[76px] h-[76px] rounded-[24px] bg-[#C9F26B] border border-[#0F3D2E]/10 flex items-center justify-center text-[#0F3D2E] mb-4">
              <SolidBookmark className="w-8 h-8" />
            </div>
            <h2
              className="font-serif text-[21px] font-bold text-[#0F3D2E] leading-tight"
              style={{ fontFamily: "'Fraunces', Georgia, Cambria, serif" }}
            >
              No Saved Tournaments Yet
            </h2>
            <p className="font-sans text-[13px] text-[#0F3D2E]/65 mt-2 max-w-[260px] leading-relaxed">
              Tap the bookmark icon on any tournament to save it here for quick access.
            </p>
            <button
              type="button"
              onClick={() => switchScreen("tournaments")}
              className="mt-5 h-11 px-6 rounded-full bg-[#0F3D2E] hover:bg-[#164830] text-white font-sans text-[13.5px] font-semibold cursor-pointer active:scale-95 transition-all"
            >
              Explore Tournaments
            </button>
          </div>
        )}
      </div>

      {/* Bottom Navigation Bar */}
      {typeof renderBottomNav === "function" && renderBottomNav("profile-hub")}
    </div>
  );
}
