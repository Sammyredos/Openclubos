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

function formatTeeTimeLabel(raw?: string | null): string | null {
  if (!raw) return null;
  const trimmed = String(raw).trim();
  if (!trimmed) return null;
  // Already formatted clock string like "07:20 AM" or "7:20"
  if (/^\d{1,2}:\d{2}(\s*[AP]M)?$/i.test(trimmed)) {
    const match = trimmed.match(/^(\d{1,2}):(\d{2})(?:\s*([AP]M))?$/i);
    if (!match) return trimmed;
    let h = parseInt(match[1], 10);
    const m = match[2];
    const suffix = match[3] ? match[3].toUpperCase() : h >= 12 ? "PM" : "AM";
    if (!match[3]) {
      h = h % 12 || 12;
    }
    return `${h}:${m} ${suffix}`;
  }
  const d = new Date(trimmed);
  if (isNaN(d.getTime())) return null;
  // Backend stores organizer tee times using setUTCHours(h, m), so format in UTC to preserve exact wall-clock time
  return d.toLocaleTimeString("en-US", {
    hour: "numeric",
    minute: "2-digit",
    hour12: true,
    timeZone: "UTC",
  });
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
    registrationRefreshTick = 0,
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

  // Hydrate real flight/tee-time assignment from PostgreSQL (re-runs on WebSocket groupings:updated push or tab return — zero polling)
  useEffect(() => {
    if (targetScreen !== "my-rounds" || !nextTournamentId) {
      setFeaturedGroupings(null);
      return;
    }
    let cancelled = false;
    const loadGroupings = () => {
      getGroupings(nextTournamentId, 1)
        .then((data) => {
          if (!cancelled && data && Array.isArray(data.groups)) {
            setFeaturedGroupings(data);
          }
        })
        .catch(() => {
          if (!cancelled) setFeaturedGroupings(null);
        });
    };
    loadGroupings();

    const handleVisibility = () => {
      if (document.visibilityState === "visible") {
        loadGroupings();
      }
    };
    document.addEventListener("visibilitychange", handleVisibility);
    return () => {
      cancelled = true;
      document.removeEventListener("visibilitychange", handleVisibility);
    };
  }, [targetScreen, nextTournamentId, registrationRefreshTick]);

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

      // Only show a real clock time once the player is actually assigned to a flight in PostgreSQL
      let teeTime = formatTeeTimeLabel(reg?.groupStartTime) || "TBA";
      let assignedGroupName: string | null = reg?.groupName ? String(reg.groupName).trim() : null;
      const groups =
        t.id === nextTournamentId && Array.isArray(activeGroupings?.groups)
          ? activeGroupings.groups
          : [];
      const authId = String(authenticatedPlayer?.id || "");
      const authEmail = String(authenticatedPlayer?.email || "").toLowerCase();
      const regId = String(reg?.id || "");
      if (groups.length > 0 && (authId || authEmail || regId)) {
        const myGrp = groups.find((g: any) => {
          const members = Array.isArray(g.registrations)
            ? g.registrations
            : Array.isArray(g.players)
              ? g.players
              : [];
          return members.some(
            (p: any) =>
              (regId && String(p.id || p.registrationId || "") === regId) ||
              (authId && String(p.user?.id || p.userId || p.id || "") === authId) ||
              (authEmail && String(p.user?.email || p.email || "").toLowerCase() === authEmail)
          );
        });
        const formattedFromGroup = formatTeeTimeLabel(myGrp?.startTime || myGrp?.teeTime);
        if (formattedFromGroup) {
          teeTime = formattedFromGroup;
        }
        if (myGrp?.name) {
          assignedGroupName = String(myGrp.name).trim();
        }
      }

      const isShotgun = String(t.startType || "").toUpperCase() === "SHOTGUN";
      const teeTimeLabel = isShotgun
        ? teeTime !== "TBA" && assignedGroupName
          ? `Shotgun · ${assignedGroupName}`
          : "Shotgun Start"
        : "Tee Time";

      const NON_DIVISION_TYPES = new Set([
        "PLAYER",
        "MEMBER",
        "EXTERNAL",
        "GUEST",
        "NON_MEMBER",
        "NON-MEMBER",
        "STAFF",
        "COMPETITOR",
        "VISITOR",
      ]);
      const candidateDiv = String(reg?.division || reg?.playerType || "").trim();
      const isRealDivision =
        Boolean(candidateDiv) &&
        !NON_DIVISION_TYPES.has(candidateDiv.toUpperCase().replace(/\s+/g, "_"));

      const playerHcp = Number(authenticatedPlayer?.handicap);
      const tourneyDivs: string[] = Array.isArray(t.rawDivisions) ? t.rawDivisions : [];
      const hasChampDiv = tourneyDivs.some((d) => /champ/i.test(String(d)));
      const fallbackDiv = authenticatedPlayer?.isPro
        ? "Professional"
        : tourneyDivs.length === 1
          ? String(tourneyDivs[0])
          : Number.isFinite(playerHcp) && playerHcp <= 9.0 && hasChampDiv
            ? "Championship"
            : "Amateur";
      const division = formatTitleCase(
        String(isRealDivision ? candidateDiv : fallbackDiv).replace(/_/g, " ")
      );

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
        teeTimeLabel,
        division,
      };
    });
  }, [liveTournaments, registeredTournamentIds, myRegistrationsMap, activeGroupings, nextTournamentId, authenticatedPlayer]);

  // Combine real DB handicap rounds with any COMPLETED registered tournaments (deduplicated)
  const completedRounds = useMemo(() => {
    const base = Array.isArray(recentRounds) ? [...recentRounds] : [];
    const seenIds = new Set(base.map((r: any) => String(r.id)));
    const scoredCourseDates = new Set(
      base.map((r: any) =>
        `${String(r.clubName || "").trim().toLowerCase()}|${String(r.month || "").toUpperCase()}|${String(r.day || "").padStart(2, "0")}`
      )
    );
    const scoredCourses = new Set(
      base.map((r: any) => String(r.clubName || "").trim().toLowerCase()).filter(Boolean)
    );
    const regSet = new Set(Array.isArray(registeredTournamentIds) ? registeredTournamentIds : []);
    for (const t of Array.isArray(liveTournaments) ? liveTournaments : []) {
      if (!t?.id || !regSet.has(t.id) || seenIds.has(String(t.id))) continue;
      const st = String(t.status || t.rawStatus || "").toUpperCase();
      if (st === "COMPLETED") {
        const { month, day } = getDateParts(t.endDate || t.startDate);
        const courseNorm = String(t.courseName || t.clubName || "").trim().toLowerCase();
        const dateKey = `${courseNorm}|${month}|${day}`;
        // Skip appending a duplicate "—" placeholder when real scored rounds already exist for this tournament's course
        if (courseNorm && (scoredCourseDates.has(dateKey) || scoredCourses.has(courseNorm))) {
          continue;
        }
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
    <div className="flex-1 flex flex-col bg-[#f5f1e6] text-[#132247] h-full relative overflow-hidden">
      <div className="flex-1 overflow-y-auto scrollbar-hide pb-8">
        {/* 1. Top Header Bar */}
        <header className="flex items-center justify-between px-4 pt-5 pb-3">
          <button
            type="button"
            onClick={() => switchScreen("hub")}
            className="w-10 h-10 rounded-full bg-[#fffdf7] border border-[#132247]/20 shadow-xs grid place-items-center text-[#132247] hover:bg-white hover:border-[#132247]/30 active:scale-95 transition-all cursor-pointer shrink-0"
            aria-label="Go back"
          >
            <ArrowLeftIcon className="w-4 h-4" />
          </button>

          <div className="text-center min-w-0 px-2">
            <h1
              className="font-serif text-[19px] font-bold text-[#132247] leading-tight"
              style={{ fontFamily: "'Fraunces', Georgia, Cambria, serif" }}
            >
              My Rounds
            </h1>
            <p className="text-[10px] font-bold tracking-[0.16em] text-[#132247]/65 uppercase mt-0.5">
              SCHEDULE &amp; HISTORY
            </p>
          </div>

          <button
            type="button"
            onClick={() => switchScreen("tournaments")}
            className="inline-flex items-center gap-1.5 h-9 bg-[#132247] hover:bg-[#1A2E5F] text-[#F9F6F0] text-[12px] font-medium pl-2 pr-3 rounded-full cursor-pointer active:scale-95 transition-all shrink-0"
          >
            <span className="w-[18px] h-[18px] rounded-full bg-[#E5C158] grid place-items-center shrink-0">
              <PlusIcon className="w-3 h-3 text-[#132247]" />
            </span>
            <span>Join</span>
          </button>
        </header>

        {/* 2. Segmented Tab Switcher (QR Tab Geometry in Regal Deep Navy on #f5f1e6) */}
        <section className="px-4 mt-2">
          <div
            className="flex rounded-xl bg-[#f5f1e6] border border-[#132247]/15 p-1 shrink-0"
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
                  ? "bg-[#132247] text-[#F9F6F0] font-semibold shadow-xs"
                  : "text-[#132247]/65 hover:text-[#132247] font-medium"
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
                  ? "bg-[#132247] text-[#F9F6F0] font-semibold shadow-xs"
                  : "text-[#132247]/65 hover:text-[#132247] font-medium"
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
              {/* Featured Next Round Hero Card (Regal Deep Navy #132247 + Champagne Gold #E5C158) */}
              <section className="px-4 mt-4">
                <div className="rounded-[28px] bg-[#132247] text-[#F9F6F0] p-5 relative overflow-hidden shadow-lg shadow-[#132247]/20 border border-[#1E3365]">
                  {/* Top Row: Event Overview micro-label + format */}
                  <div className="relative flex items-center justify-between gap-2">
                    <span className="text-[11px] font-semibold tracking-[0.2em] text-[#E5C158] uppercase">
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

                  {/* Circular Club Logo Medallion + Title */}
                  <div className="relative mt-4 flex items-center gap-3.5">
                    <div className="w-12 h-12 rounded-full bg-white text-[#132247] flex items-center justify-center font-serif font-bold text-[14px] shrink-0 overflow-hidden shadow-xs border border-white/25 p-2">
                      <SmartImage
                        src={featuredRound.clubLogo}
                        alt={featuredRound.clubName}
                        shimmerTheme="editorial"
                        className="w-full h-full object-contain rounded-full"
                        fallback={<span>{getTwoInitials(featuredRound.clubName)}</span>}
                      />
                    </div>
                    <div className="min-w-0">
                      <h2
                        className="font-serif text-[21px] font-bold text-[#F9F6F0] leading-snug truncate"
                        style={{ fontFamily: "'Fraunces', Georgia, Cambria, serif" }}
                      >
                        {featuredRound.name}
                      </h2>
                      <p className="text-[12.5px] font-normal text-white/75 truncate mt-0.5">
                        {featuredRound.clubName}
                      </p>
                    </div>
                  </div>

                  {/* 2-Column Metrics Strip (Tee Time | Division — no top horizontal rule) */}
                  <div className="relative grid grid-cols-2 divide-x divide-white/15 mt-5 text-center">
                    <div className="px-2 flex flex-col items-center">
                      <div
                        className="font-serif text-[18px] font-bold leading-tight text-[#F9F6F0] truncate max-w-full"
                        style={{ fontFamily: "'Fraunces', Georgia, Cambria, serif" }}
                      >
                        {featuredRound.teeTime}
                      </div>
                      <div className="text-[11px] font-normal text-white/70 mt-1">
                        {featuredRound.teeTimeLabel}
                      </div>
                    </div>

                    <div className="px-2 flex flex-col items-center">
                      <div
                        className="font-serif text-[18px] font-bold leading-tight text-[#E5C158] truncate max-w-full"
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
                    className="relative w-full mt-5 h-12 rounded-full bg-[#E5C158] hover:bg-[#ECCE74] active:scale-[0.99] text-[#132247] font-semibold text-[13.5px] flex items-center justify-center gap-2 transition-all cursor-pointer shadow-md"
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
                  <span className="text-[10px] font-bold tracking-[0.16em] text-[#132247]/55 uppercase block mb-3">
                    UPCOMING SCHEDULE
                  </span>
                  <div className="space-y-2.5">
                    {remainingUpcoming.map((item: any) => (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => openTournament(item.tournament, false)}
                        className="w-full bg-[#fffdf7] hover:bg-white rounded-[20px] border border-[#132247]/10 p-3.5 flex items-center justify-between gap-3 text-left shadow-2xs transition-all cursor-pointer"
                      >
                        <div className="flex items-center gap-3 min-w-0 flex-1">
                          <div className="w-12 h-12 rounded-xl bg-[#f5f1e6] border border-[#132247]/12 flex flex-col items-center justify-center shrink-0">
                            <span className="text-[9.5px] font-bold text-[#132247]/65 tracking-wider leading-none">
                              {item.month}
                            </span>
                            <span
                              className="font-serif text-[18px] font-bold text-[#132247] leading-none mt-1"
                              style={{ fontFamily: "'Fraunces', Georgia, Cambria, serif" }}
                            >
                              {item.day}
                            </span>
                          </div>
                          <div className="min-w-0 flex-1">
                            <h3 className="text-[14.5px] font-bold text-[#132247] truncate leading-snug">
                              {item.name}
                            </h3>
                            <p className="text-[12px] text-[#132247]/60 truncate mt-0.5">
                              {item.clubName} · {item.division}
                            </p>
                          </div>
                        </div>
                        <ChevronRightIcon className="w-4 h-4 text-[#132247]/35 shrink-0" />
                      </button>
                    ))}
                  </div>
                </section>
              )}
            </>
          ) : (
            /* Empty Upcoming State (Seamless #f5f1e6 page background + Champagne Gold double halo) */
            <section className="px-6 mt-8">
              <div className="bg-[#f5f1e6] py-6 text-center">
                <div className="w-[100px] h-[100px] rounded-[32px] bg-[#E5C158]/30 grid place-items-center mx-auto mb-5">
                  <div className="w-[76px] h-[76px] rounded-[24px] bg-[#E5C158] border border-[#132247]/10 grid place-items-center text-[#132247]">
                    <CalendarDaysIcon className="w-8 h-8" />
                  </div>
                </div>
                <h2
                  className="font-serif text-[22px] font-bold text-[#132247]"
                  style={{ fontFamily: "'Fraunces', Georgia, Cambria, serif" }}
                >
                  No upcoming rounds
                </h2>
                <p className="text-[13.5px] text-[#132247]/65 mt-2 max-w-[260px] mx-auto leading-relaxed">
                  Register for a club tournament to see your tee times, flights, and live scoring schedule here.
                </p>
                <button
                  type="button"
                  onClick={() => switchScreen("tournaments")}
                  className="mt-6 w-full h-12 rounded-full bg-[#132247] hover:bg-[#1A2E5F] text-[#F9F6F0] font-semibold text-[14px] flex items-center justify-center gap-2 cursor-pointer transition-all shadow-md shadow-[#132247]/20"
                >
                  <span>Discover Tournaments</span>
                  <ArrowRightIcon className="w-4 h-4 text-[#E5C158]" />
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
                    className="w-full bg-[#fffdf7] hover:bg-white rounded-[20px] border border-[#132247]/10 p-3.5 flex items-center justify-between gap-3 text-left shadow-2xs transition-all cursor-pointer"
                  >
                    <div className="flex items-center gap-3 min-w-0 flex-1">
                      <div className="w-12 h-12 rounded-xl bg-[#f5f1e6] border border-[#132247]/12 flex flex-col items-center justify-center shrink-0">
                        <span className="text-[9.5px] font-bold text-[#132247]/65 tracking-wider leading-none">
                          {round.month}
                        </span>
                        <span
                          className="font-serif text-[18px] font-bold text-[#132247] leading-none mt-1"
                          style={{ fontFamily: "'Fraunces', Georgia, Cambria, serif" }}
                        >
                          {round.day}
                        </span>
                      </div>
                      <div className="min-w-0 flex-1">
                        <h3 className="text-[14.5px] font-bold text-[#132247] truncate leading-snug">
                          {round.clubName}
                        </h3>
                        <p className="text-[12px] text-[#132247]/60 truncate mt-0.5">
                          {round.holes} Holes · {round.status}
                        </p>
                      </div>
                    </div>
                    <div className="text-right shrink-0">
                      <span
                        className="font-serif text-[22px] font-bold text-[#132247] leading-none block tabular-nums"
                        style={{ fontFamily: "'Fraunces', Georgia, Cambria, serif" }}
                      >
                        {round.netScore}
                      </span>
                      <span className="text-[9px] font-bold tracking-wider text-[#132247]/45 uppercase">
                        NET SCORE
                      </span>
                    </div>
                  </button>
                ))}
              </div>
            ) : (
              <div className="bg-[#f5f1e6] px-2 py-10 text-center">
                <div className="w-[100px] h-[100px] rounded-[32px] bg-[#E5C158]/30 grid place-items-center mx-auto mb-5">
                  <div className="w-[76px] h-[76px] rounded-[24px] bg-[#E5C158] border border-[#132247]/10 grid place-items-center text-[#132247]">
                    <TrophyIcon className="w-8 h-8" />
                  </div>
                </div>
                <h2
                  className="font-serif text-[22px] font-bold text-[#132247]"
                  style={{ fontFamily: "'Fraunces', Georgia, Cambria, serif" }}
                >
                  No completed rounds yet
                </h2>
                <p className="text-[13.5px] text-[#132247]/65 mt-2 max-w-[260px] mx-auto leading-relaxed">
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
