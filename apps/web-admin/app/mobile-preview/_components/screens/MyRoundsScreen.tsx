"use client";

import React, { useEffect, useMemo, useState } from "react";
import {
  ArrowLeftIcon,
  ArrowRightIcon,
  CalendarDaysIcon,
  ChevronRightIcon,
  PlusIcon,
  TrophyIcon,
} from "@heroicons/react/24/solid";
import { formatTitleCase } from "@/lib/utils";
import { getGroupings } from "@/lib/api/tournaments";
import { SmartImage } from "@/components/ui/smart-image";

function getTwoInitials(name?: string | null): string {
  const parts = String(name || "")
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (parts.length === 0) return "OC";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

function getDateParts(rawDate?: string | null): { month: string; day: string; daysUntil: number | null } {
  if (!rawDate) return { month: "TBD", day: "—", daysUntil: null };
  const d = new Date(rawDate);
  if (isNaN(d.getTime())) return { month: "TBD", day: "—", daysUntil: null };
  const month = d.toLocaleString("en-US", { month: "short" }).toUpperCase();
  const day = String(d.getDate()).padStart(2, "0");
  const diffDays = Math.ceil((d.getTime() - Date.now()) / (1000 * 60 * 60 * 24));
  return { month, day, daysUntil: diffDays };
}

export function MyRoundsScreen({ ctx }: { ctx: any }) {
  const {
    targetScreen,
    switchScreen,
    liveTournaments = [],
    registeredTournamentIds = [],
    myRegistrationsMap = {},
    tournamentGroupings,
    authenticatedPlayer,
    recentRounds = [],
    openTournamentDetails,
    setSelectedTournamentIndex,
    setTournamentDetailTab,
    showToast,
  } = ctx;

  const [tab, setTab] = useState<"upcoming" | "completed">("upcoming");
  const [featuredGroupings, setFeaturedGroupings] = useState<any>(null);

  const upcomingTournamentIds = useMemo(() => {
    const regSet = new Set(Array.isArray(registeredTournamentIds) ? registeredTournamentIds : []);
    const matched = (Array.isArray(liveTournaments) ? liveTournaments : []).filter((t: any) => {
      if (!t?.id || !regSet.has(t.id)) return false;
      const st = String(t.status || t.rawStatus || "").toUpperCase();
      return st !== "COMPLETED" && st !== "CANCELLED";
    });
    matched.sort((a: any, b: any) => {
      const aLive = String(a.status || "").toUpperCase() === "LIVE" ? 0 : 1;
      const bLive = String(b.status || "").toUpperCase() === "LIVE" ? 0 : 1;
      if (aLive !== bLive) return aLive - bLive;
      const ta = a.startDate ? new Date(a.startDate).getTime() : Number.MAX_SAFE_INTEGER;
      const tb = b.startDate ? new Date(b.startDate).getTime() : Number.MAX_SAFE_INTEGER;
      return ta - tb;
    });
    return matched.map((t: any) => t.id);
  }, [liveTournaments, registeredTournamentIds]);

  const nextTournamentId = upcomingTournamentIds[0] || null;

  // Hydrate real flight/tee-time assignment from PostgreSQL for the player's next upcoming tournament
  useEffect(() => {
    if (targetScreen !== "my-rounds" || !nextTournamentId) {
      setFeaturedGroupings(null);
      return;
    }
    let cancelled = false;
    getGroupings(nextTournamentId, 1)
      .then((data) => {
        if (!cancelled && data && Array.isArray(data.groups)) {
          setFeaturedGroupings(data);
        }
      })
      .catch(() => {
        if (!cancelled) setFeaturedGroupings(null);
      });
    return () => {
      cancelled = true;
    };
  }, [targetScreen, nextTournamentId]);

  const activeGroupings = featuredGroupings || tournamentGroupings;

  const upcomingRounds = useMemo(() => {
    const regSet = new Set(Array.isArray(registeredTournamentIds) ? registeredTournamentIds : []);
    const matched = (Array.isArray(liveTournaments) ? liveTournaments : []).filter((t: any) => {
      if (!t?.id || !regSet.has(t.id)) return false;
      const st = String(t.status || t.rawStatus || "").toUpperCase();
      return st !== "COMPLETED" && st !== "CANCELLED";
    });

    matched.sort((a: any, b: any) => {
      const aLive = String(a.status || "").toUpperCase() === "LIVE" ? 0 : 1;
      const bLive = String(b.status || "").toUpperCase() === "LIVE" ? 0 : 1;
      if (aLive !== bLive) return aLive - bLive;
      const ta = a.startDate ? new Date(a.startDate).getTime() : Number.MAX_SAFE_INTEGER;
      const tb = b.startDate ? new Date(b.startDate).getTime() : Number.MAX_SAFE_INTEGER;
      return ta - tb;
    });

    return matched.map((t: any) => {
      const reg = myRegistrationsMap?.[t.id];
      const { month, day, daysUntil } = getDateParts(t.startDate);
      const isLive =
        String(t.status || "").toUpperCase() === "LIVE" ||
        (daysUntil !== null && daysUntil <= 0);
      const isWaitlisted = String(reg?.status || "").toUpperCase() === "WAITLISTED";

      // Resolve tee time / group from PostgreSQL groupings for this tournament
      let teeTime = t.teeStartTime || "TBD";
      let startHole = "Hole 1";
      const groups =
        t.id === nextTournamentId && Array.isArray(activeGroupings?.groups)
          ? activeGroupings.groups
          : [];
      const authId = String(authenticatedPlayer?.id || "");
      const authEmail = String(authenticatedPlayer?.email || "").toLowerCase();
      if (groups.length > 0 && (authId || authEmail)) {
        const myGrp = groups.find(
          (g: any) =>
            Array.isArray(g.players) &&
            g.players.some(
              (p: any) =>
                (authId && String(p.userId || p.id || p.user?.id || "") === authId) ||
                (authEmail && String(p.email || p.user?.email || "").toLowerCase() === authEmail)
            )
        );
        if (myGrp) {
          if (myGrp.teeTime) teeTime = String(myGrp.teeTime);
          if (myGrp.startingHole) startHole = `Hole ${myGrp.startingHole}`;
        }
      }

      const rawDiv =
        reg?.division ||
        reg?.playerType ||
        (authenticatedPlayer?.isPro ? "Professional" : "Amateur");
      const division = formatTitleCase(String(rawDiv).replace(/_/g, " "));

      return {
        tournament: t,
        id: t.id,
        name: formatTitleCase(t.name || "Club Tournament"),
        clubName: t.courseName || t.organizerClub || t.clubName || "Golf Club",
        clubLogo: t.clubLogo || null,
        format: String(t.format || "Stroke Play").replace(/_/g, " "),
        holes: t.courseHoles || 18,
        month,
        day,
        daysUntil,
        isLive,
        isWaitlisted,
        teeTime,
        startHole,
        division,
      };
    });
  }, [liveTournaments, registeredTournamentIds, myRegistrationsMap, activeGroupings, nextTournamentId, authenticatedPlayer]);

  // Combine real DB handicap rounds with any COMPLETED registered tournaments
  const completedRounds = useMemo(() => {
    const base = Array.isArray(recentRounds) ? [...recentRounds] : [];
    const seenIds = new Set(base.map((r: any) => String(r.id)));
    const regSet = new Set(Array.isArray(registeredTournamentIds) ? registeredTournamentIds : []);
    for (const t of Array.isArray(liveTournaments) ? liveTournaments : []) {
      if (!t?.id || !regSet.has(t.id) || seenIds.has(String(t.id))) continue;
      const st = String(t.status || t.rawStatus || "").toUpperCase();
      if (st === "COMPLETED") {
        const { month, day } = getDateParts(t.endDate || t.startDate);
        base.push({
          id: String(t.id),
          clubName: formatTitleCase(t.name || t.courseName || "Completed Tournament"),
          holes: t.courseHoles || 18,
          status: "COMPLETED",
          netScore: "—",
          day,
          month,
        });
      }
    }
    return base;
  }, [recentRounds, liveTournaments, registeredTournamentIds]);

  if (targetScreen !== "my-rounds") return null;

  const featuredRound = upcomingRounds[0] || null;
  const remainingUpcoming = upcomingRounds.slice(1);

  const openTournament = (t: any, goScoring = false) => {
    if (goScoring) {
      const tIdx = (Array.isArray(liveTournaments) ? liveTournaments : []).findIndex((item: any) => item.id === t.id);
      if (tIdx >= 0 && typeof setSelectedTournamentIndex === "function") {
        setSelectedTournamentIndex(tIdx);
      }
      switchScreen("scoring");
    } else if (typeof openTournamentDetails === "function") {
      if (typeof setTournamentDetailTab === "function") {
        setTournamentDetailTab("OVERVIEW");
      }
      openTournamentDetails(t);
    } else {
      switchScreen("tournament-details");
    }
  };

  return (
    <div className="flex-1 flex flex-col bg-[#f5f1e6] text-[#0f3d2e] h-full relative overflow-hidden">
      <div className="flex-1 overflow-y-auto scrollbar-hide pb-8">
        {/* 1. Top Header Bar */}
        <header className="flex items-center justify-between px-4 pt-5 pb-3">
          <button
            type="button"
            onClick={() => switchScreen("hub")}
            className="w-10 h-10 rounded-full bg-[#fffdf7] border border-[#0f3d2e]/8 shadow-xs grid place-items-center text-[#0f3d2e] hover:bg-white active:scale-95 transition-all cursor-pointer shrink-0"
            aria-label="Go back"
          >
            <ArrowLeftIcon className="w-4 h-4" />
          </button>

          <div className="text-center min-w-0 px-2">
            <h1
              className="font-serif text-[19px] font-bold text-[#0f3d2e] leading-tight"
              style={{ fontFamily: "'Fraunces', Georgia, Cambria, serif" }}
            >
              My Rounds
            </h1>
            <p className="text-[10px] font-bold tracking-[0.16em] text-[#1f6b4f] uppercase mt-0.5">
              SCHEDULE &amp; HISTORY
            </p>
          </div>

          <button
            type="button"
            onClick={() => switchScreen("tournaments")}
            className="inline-flex items-center gap-1 bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-[13px] font-semibold px-3.5 py-2 rounded-full cursor-pointer active:scale-95 transition-all shrink-0"
          >
            <PlusIcon className="w-3.5 h-3.5 text-[#c9f26b]" />
            <span>Join</span>
          </button>
        </header>

        {/* 2. Segmented Tab Switcher (Exact QR Code Modal Tab UI & Typography) */}
        <section className="px-4 mt-2">
          <div
            className="flex rounded-xl bg-[#fffdf7] border border-[#0f3d2e]/12 p-1 shrink-0"
            role="tablist"
            aria-label="Rounds filter"
          >
            <button
              type="button"
              role="tab"
              aria-selected={tab === "upcoming"}
              onClick={() => setTab("upcoming")}
              className={`flex-1 py-2 rounded-lg text-[13.5px] transition-all cursor-pointer ${
                tab === "upcoming"
                  ? "bg-[#0f3d2e] text-white font-semibold shadow-xs"
                  : "text-[#0f3d2e]/65 hover:text-[#0f3d2e] font-medium"
              }`}
            >
              Upcoming ({upcomingRounds.length})
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={tab === "completed"}
              onClick={() => setTab("completed")}
              className={`flex-1 py-2 rounded-lg text-[13.5px] transition-all cursor-pointer ${
                tab === "completed"
                  ? "bg-[#0f3d2e] text-white font-semibold shadow-xs"
                  : "text-[#0f3d2e]/65 hover:text-[#0f3d2e] font-medium"
              }`}
            >
              Completed ({completedRounds.length})
            </button>
          </div>
        </section>

        {/* 3. UPCOMING TAB */}
        {tab === "upcoming" ? (
          featuredRound ? (
            <>
              {/* Featured Next Round Hero Card (Senior Blue #2563EB + Event Overview Typography) */}
              <section className="px-4 mt-4">
                <div className="rounded-[28px] bg-[#2563EB] text-white p-5 relative overflow-hidden shadow-lg shadow-[#2563EB]/20">
                  {/* Top Row: Event Overview micro-label + format */}
                  <div className="relative flex items-center justify-between gap-2">
                    <span className="text-[11px] font-semibold tracking-[0.2em] text-[#c9f26b] uppercase">
                      {featuredRound.isWaitlisted
                        ? "WAITLISTED"
                        : featuredRound.isLive
                          ? "LIVE TODAY"
                          : featuredRound.daysUntil && featuredRound.daysUntil > 0
                            ? `IN ${featuredRound.daysUntil} ${featuredRound.daysUntil === 1 ? "DAY" : "DAYS"}`
                            : "UPCOMING ROUND"}
                    </span>
                    <span className="text-xs font-normal text-white/70 truncate">
                      {featuredRound.format} · {featuredRound.holes} Holes
                    </span>
                  </div>

                  {/* Rounded Club Logo Card + Title */}
                  <div className="relative mt-4 flex items-center gap-3.5">
                    <div className="w-12 h-12 rounded-2xl bg-white text-[#0f3d2e] grid place-items-center font-serif font-bold text-[14px] shrink-0 overflow-hidden shadow-xs border border-white/25 p-1.5">
                      <SmartImage
                        src={featuredRound.clubLogo}
                        alt={featuredRound.clubName}
                        shimmerTheme="editorial"
                        className="w-full h-full object-contain rounded-xl"
                        fallback={<span>{getTwoInitials(featuredRound.clubName)}</span>}
                      />
                    </div>
                    <div className="min-w-0">
                      <h2
                        className="font-serif text-[21px] font-bold text-white leading-snug truncate"
                        style={{ fontFamily: "'Fraunces', Georgia, Cambria, serif" }}
                      >
                        {featuredRound.name}
                      </h2>
                      <p className="text-[12.5px] font-normal text-white/75 truncate mt-0.5">
                        {featuredRound.clubName}
                      </p>
                    </div>
                  </div>

                  {/* 3-Column Metrics Strip (matching Event Overview dividers & font colors/weights) */}
                  <div className="relative grid grid-cols-3 divide-x divide-white/20 mt-5 pt-4 border-t border-white/15 text-center">
                    <div className="px-2 flex flex-col items-center">
                      <div
                        className="font-serif text-[17px] font-bold leading-tight text-white truncate max-w-full"
                        style={{ fontFamily: "'Fraunces', Georgia, Cambria, serif" }}
                      >
                        {featuredRound.teeTime}
                      </div>
                      <div className="text-[11px] font-normal text-white/70 mt-1">Tee Time</div>
                    </div>

                    <div className="px-2 flex flex-col items-center">
                      <div
                        className="font-serif text-[17px] font-bold leading-tight text-white truncate max-w-full"
                        style={{ fontFamily: "'Fraunces', Georgia, Cambria, serif" }}
                      >
                        {featuredRound.startHole}
                      </div>
                      <div className="text-[11px] font-normal text-white/70 mt-1">Start</div>
                    </div>

                    <div className="px-2 flex flex-col items-center">
                      <div
                        className="font-serif text-[17px] font-bold leading-tight text-[#c9f26b] truncate max-w-full"
                        style={{ fontFamily: "'Fraunces', Georgia, Cambria, serif" }}
                      >
                        {featuredRound.division}
                      </div>
                      <div className="text-[11px] font-normal text-white/70 mt-1">Division</div>
                    </div>
                  </div>

                  {/* Primary Action CTA */}
                  <button
                    type="button"
                    onClick={() => openTournament(featuredRound.tournament, featuredRound.isLive && !featuredRound.isWaitlisted)}
                    className="relative w-full mt-5 h-12 rounded-full bg-[#c9f26b] hover:bg-[#b9e656] active:scale-[0.99] text-[#0f3d2e] font-semibold text-[13.5px] flex items-center justify-center gap-2 transition-all cursor-pointer shadow-md"
                  >
                    <span>
                      {featuredRound.isLive && !featuredRound.isWaitlisted
                        ? "Start Live Scoring"
                        : "View Tournament & Tee Sheet"}
                    </span>
                    <ArrowRightIcon className="w-4 h-4" />
                  </button>
                </div>
              </section>

              {/* Remaining Upcoming Registered Rounds */}
              {remainingUpcoming.length > 0 && (
                <section className="px-4 mt-6">
                  <span className="text-[10px] font-bold tracking-[0.16em] text-[#0f3d2e]/50 uppercase block mb-3">
                    UPCOMING SCHEDULE
                  </span>
                  <div className="space-y-2.5">
                    {remainingUpcoming.map((item: any) => (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => openTournament(item.tournament, false)}
                        className="w-full bg-[#fffdf7] hover:bg-white rounded-[20px] border border-[#0f3d2e]/8 p-3.5 flex items-center justify-between gap-3 text-left shadow-2xs transition-all cursor-pointer"
                      >
                        <div className="flex items-center gap-3 min-w-0 flex-1">
                          <div className="w-12 h-12 rounded-xl bg-[#f5f1e6] border border-[#0f3d2e]/10 flex flex-col items-center justify-center shrink-0">
                            <span className="text-[9.5px] font-bold text-[#1f6b4f] tracking-wider leading-none">
                              {item.month}
                            </span>
                            <span
                              className="font-serif text-[18px] font-bold text-[#0f3d2e] leading-none mt-1"
                              style={{ fontFamily: "'Fraunces', Georgia, Cambria, serif" }}
                            >
                              {item.day}
                            </span>
                          </div>
                          <div className="min-w-0 flex-1">
                            <h3 className="text-[14.5px] font-bold text-[#0f3d2e] truncate leading-snug">
                              {item.name}
                            </h3>
                            <p className="text-[12px] text-[#0f3d2e]/60 truncate mt-0.5">
                              {item.clubName} · {item.division}
                            </p>
                          </div>
                        </div>
                        <ChevronRightIcon className="w-4 h-4 text-[#0f3d2e]/35 shrink-0" />
                      </button>
                    ))}
                  </div>
                </section>
              )}
            </>
          ) : (
            /* Empty Upcoming State */
            <section className="px-4 mt-6">
              <div className="rounded-[24px] bg-[#fffdf7] border border-[#0f3d2e]/8 p-7 text-center shadow-xs">
                <div className="w-[100px] h-[100px] rounded-[32px] bg-[#c9f26b]/35 grid place-items-center mx-auto mb-5">
                  <div className="w-[76px] h-[76px] rounded-[24px] bg-[#c9f26b] border border-[#0f3d2e]/10 grid place-items-center text-[#0f3d2e]">
                    <CalendarDaysIcon className="w-8 h-8" />
                  </div>
                </div>
                <h2
                  className="font-serif text-[22px] font-bold text-[#0f3d2e]"
                  style={{ fontFamily: "'Fraunces', Georgia, Cambria, serif" }}
                >
                  No upcoming rounds
                </h2>
                <p className="text-[13.5px] text-[#0f3d2e]/60 mt-2 max-w-[260px] mx-auto leading-relaxed">
                  Register for a club tournament to see your tee times, flights, and live scoring schedule here.
                </p>
                <button
                  type="button"
                  onClick={() => switchScreen("tournaments")}
                  className="mt-6 w-full h-12 rounded-full bg-[#2563EB] hover:bg-[#1D4ED8] text-white font-semibold text-[14px] flex items-center justify-center gap-2 cursor-pointer transition-all shadow-md shadow-[#2563EB]/20"
                >
                  <span>Discover Tournaments</span>
                  <ArrowRightIcon className="w-4 h-4 text-[#c9f26b]" />
                </button>
              </div>
            </section>
          )
        ) : (
          /* 4. COMPLETED TAB */
          <section className="px-4 mt-4">
            {completedRounds.length > 0 ? (
              <div className="space-y-2.5">
                {completedRounds.map((round: any) => (
                  <button
                    key={round.id}
                    type="button"
                    onClick={() => {
                      showToast(`${round.clubName} · Net Score ${round.netScore}`, "success", "ROUND DETAILS");
                      switchScreen("handicap-tracker");
                    }}
                    className="w-full bg-[#fffdf7] hover:bg-white rounded-[20px] border border-[#0f3d2e]/8 p-3.5 flex items-center justify-between gap-3 text-left shadow-2xs transition-all cursor-pointer"
                  >
                    <div className="flex items-center gap-3 min-w-0 flex-1">
                      <div className="w-12 h-12 rounded-xl bg-[#f5f1e6] border border-[#0f3d2e]/10 flex flex-col items-center justify-center shrink-0">
                        <span className="text-[9.5px] font-bold text-[#1f6b4f] tracking-wider leading-none">
                          {round.month}
                        </span>
                        <span
                          className="font-serif text-[18px] font-bold text-[#0f3d2e] leading-none mt-1"
                          style={{ fontFamily: "'Fraunces', Georgia, Cambria, serif" }}
                        >
                          {round.day}
                        </span>
                      </div>
                      <div className="min-w-0 flex-1">
                        <h3 className="text-[14.5px] font-bold text-[#0f3d2e] truncate leading-snug">
                          {round.clubName}
                        </h3>
                        <p className="text-[12px] text-[#0f3d2e]/60 truncate mt-0.5">
                          {round.holes} Holes · {round.status}
                        </p>
                      </div>
                    </div>
                    <div className="text-right shrink-0">
                      <span
                        className="font-serif text-[22px] font-bold text-[#0f3d2e] leading-none block tabular-nums"
                        style={{ fontFamily: "'Fraunces', Georgia, Cambria, serif" }}
                      >
                        {round.netScore}
                      </span>
                      <span className="text-[9px] font-bold tracking-wider text-[#0f3d2e]/45 uppercase">
                        NET SCORE
                      </span>
                    </div>
                  </button>
                ))}
              </div>
            ) : (
              <div className="rounded-[24px] bg-[#fffdf7] border border-[#0f3d2e]/8 p-7 text-center shadow-xs">
                <div className="w-[100px] h-[100px] rounded-[32px] bg-[#c9f26b]/35 grid place-items-center mx-auto mb-5">
                  <div className="w-[76px] h-[76px] rounded-[24px] bg-[#c9f26b] border border-[#0f3d2e]/10 grid place-items-center text-[#0f3d2e]">
                    <TrophyIcon className="w-8 h-8" />
                  </div>
                </div>
                <h2
                  className="font-serif text-[22px] font-bold text-[#0f3d2e]"
                  style={{ fontFamily: "'Fraunces', Georgia, Cambria, serif" }}
                >
                  No completed rounds yet
                </h2>
                <p className="text-[13.5px] text-[#0f3d2e]/60 mt-2 max-w-[260px] mx-auto leading-relaxed">
                  Once you finish and attest a tournament round, your official scorecards will appear here.
                </p>
              </div>
            )}
          </section>
        )}
      </div>
    </div>
  );
}
