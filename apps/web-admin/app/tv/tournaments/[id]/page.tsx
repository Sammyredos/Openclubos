"use client";

import React, { Suspense, useEffect, useState, useMemo, useCallback } from "react";
import { useParams, useSearchParams } from "next/navigation";
import { getGroupings, getTournament } from "@/lib/api/tournaments";
import { Loader2, Flag, Clock, Users } from "lucide-react";
import {
  cn,
  formatPlayerName,
  formatHandicap,
  getGolfCategory,
  formatTeeTime,
} from "@/lib/utils";
import {
  TvTitleSponsorBadge,
  TvSponsorFooterBar,
} from "@/components/tv/TvSponsorOverlay";

type Tournament = any;
type GroupingData = any;

function computeTournamentDays(tournament: Tournament | null): number {
  if (!tournament?.startDate) return 1;
  const start = new Date(tournament.startDate);
  const end = tournament.endDate ? new Date(tournament.endDate) : start;
  if (isNaN(start.getTime()) || isNaN(end.getTime())) return 1;
  const s = new Date(start.getFullYear(), start.getMonth(), start.getDate());
  const e = new Date(end.getFullYear(), end.getMonth(), end.getDate());
  const diff = Math.round((e.getTime() - s.getTime()) / (1000 * 60 * 60 * 24)) + 1;
  return Math.max(1, Math.min(diff, 14));
}

function getRoundDateLabel(tournament: Tournament | null, day: number): string {
  if (tournament?.startDate) {
    const start = new Date(tournament.startDate);
    if (!isNaN(start.getTime())) {
      const roundDate = new Date(start);
      roundDate.setDate(roundDate.getDate() + Math.max(0, day - 1));
      return roundDate.toLocaleDateString("en-US", {
        weekday: "long",
        month: "long",
        day: "numeric",
      });
    }
  }
  return new Date().toLocaleDateString("en-US", {
    weekday: "long",
    month: "long",
    day: "numeric",
  });
}

function TVGroupingsContent() {
  const params = useParams();
  const searchParams = useSearchParams();
  const tournamentId = params.id as string;
  const dayParamRaw = searchParams.get("day");
  const parsedDayParam = dayParamRaw ? parseInt(dayParamRaw, 10) : NaN;
  const explicitDay = Number.isFinite(parsedDayParam) && parsedDayParam >= 1 ? parsedDayParam : null;

  const [tournament, setTournament] = useState<Tournament | null>(null);
  const [groupingsData, setGroupingsData] = useState<GroupingData | null>(null);
  const [selectedDay, setSelectedDay] = useState<number>(explicitDay || 1);
  const [dayResolved, setDayResolved] = useState<boolean>(explicitDay !== null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [clock, setClock] = useState<string>("");

  // Pagination for TV Carousel
  const [currentPage, setCurrentPage] = useState(0);
  const groupsPerPage = 4;

  // Live clock
  useEffect(() => {
    const updateClock = () =>
      setClock(new Date().toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" }));
    updateClock();
    const t = setInterval(updateClock, 15000);
    return () => clearInterval(t);
  }, []);

  const totalDays = useMemo(() => computeTournamentDays(tournament), [tournament]);

  // Initial load: resolve active day (prefer ?day= param, otherwise latest day with generated flights)
  useEffect(() => {
    let isMounted = true;
    if (!tournamentId) return;

    const init = async () => {
      try {
        const tData = await getTournament(tournamentId);
        if (!isMounted) return;
        setTournament(tData);

        const daysCount = computeTournamentDays(tData);

        if (explicitDay !== null) {
          const clampedDay = Math.min(Math.max(1, explicitDay), daysCount);
          const gData = await getGroupings(tournamentId, clampedDay);
          if (!isMounted) return;
          setSelectedDay(clampedDay);
          setGroupingsData(gData);
          setDayResolved(true);
          setError(null);
          setLoading(false);
          return;
        }

        // Probe from highest day down to 1 to find the latest round with generated flights
        let resolvedDay = 1;
        let resolvedData: GroupingData | null = null;
        for (let d = daysCount; d >= 1; d--) {
          const gData = await getGroupings(tournamentId, d);
          if (!isMounted) return;
          if (gData?.groups?.length > 0) {
            resolvedDay = d;
            resolvedData = gData;
            break;
          }
          if (d === 1) {
            resolvedData = gData;
          }
        }

        if (isMounted) {
          setSelectedDay(resolvedDay);
          setGroupingsData(resolvedData);
          setDayResolved(true);
          setError(null);
          setLoading(false);
        }
      } catch (err: any) {
        if (isMounted) {
          console.error("TV Groupings init error:", err);
          setError("Failed to load tournament pairings. Retrying...");
          setLoading(false);
        }
      }
    };

    init();
    return () => {
      isMounted = false;
    };
  }, [tournamentId, explicitDay]);

  // Refresh current selectedDay every 30 seconds once resolved
  const fetchSelectedDay = useCallback(
    async (dayNum: number) => {
      if (!tournamentId) return;
      try {
        const [tData, gData] = await Promise.all([
          getTournament(tournamentId),
          getGroupings(tournamentId, dayNum),
        ]);
        setTournament(tData);
        setGroupingsData(gData);
        setError(null);
      } catch (err) {
        console.error("TV Groupings refresh error:", err);
      }
    },
    [tournamentId]
  );

  useEffect(() => {
    if (!dayResolved || !tournamentId) return;
    const refreshInterval = setInterval(() => {
      if (typeof document !== "undefined" && document.hidden) return;
      fetchSelectedDay(selectedDay);
    }, 30000);
    return () => clearInterval(refreshInterval);
  }, [dayResolved, tournamentId, selectedDay, fetchSelectedDay]);

  const handleSelectDay = async (dayNum: number) => {
    setSelectedDay(dayNum);
    setCurrentPage(0);
    await fetchSelectedDay(dayNum);
  };

  const groups: any[] = groupingsData?.groups || [];
  const totalPages = Math.max(1, Math.ceil(groups.length / groupsPerPage));

  // Clamp currentPage if groups shrink
  useEffect(() => {
    if (currentPage >= totalPages) {
      setCurrentPage(0);
    }
  }, [currentPage, totalPages]);

  // Auto-pagination every 10 seconds
  useEffect(() => {
    if (totalPages <= 1) return;
    const pageInterval = setInterval(() => {
      setCurrentPage((prev) => (prev + 1) % totalPages);
    }, 10000);
    return () => clearInterval(pageInterval);
  }, [totalPages]);

  if (loading && !tournament) {
    return (
      <div className="fixed inset-0 bg-[#0B1120] text-white flex flex-col items-center justify-center z-50">
        <Loader2 className="w-16 h-16 animate-spin text-emerald-500 mb-6" />
        <h2 className="text-3xl font-semibold tracking-wider text-slate-200 uppercase">
          Loading Tee Times...
        </h2>
      </div>
    );
  }

  if (error && !tournament) {
    return (
      <div className="fixed inset-0 bg-[#0B1120] text-white flex items-center justify-center z-50 p-8">
        <div className="bg-rose-950/60 border border-rose-500/40 text-rose-200 p-10 rounded-3xl max-w-xl text-center shadow-2xl">
          <h2 className="text-3xl font-semibold mb-3 text-white">Connection Error</h2>
          <p className="text-xl text-rose-200/90">{error}</p>
        </div>
      </div>
    );
  }

  const currentGroups = groups.slice(
    currentPage * groupsPerPage,
    (currentPage + 1) * groupsPerPage
  );
  const maxPlayers = tournament?.maxPlayersPerGroup || 4;

  return (
    <div className="min-h-screen bg-[#0B1120] text-slate-200 font-sans flex flex-col absolute inset-0 z-50 overflow-x-hidden">
      {/* Header */}
      <header className="sticky top-0 z-10 bg-[#0B1120]/95 backdrop-blur-md border-b border-white/10 px-10 py-6 flex items-center justify-between gap-6 shrink-0 shadow-2xl">
        <div className="min-w-0">
          <div className="flex items-center gap-4 flex-wrap">
            <h1 className="text-3xl xl:text-4xl font-semibold tracking-tight text-white uppercase truncate">
              {tournament?.name || "Tournament Pairings"}
            </h1>
            {tournament?.status === "ONGOING" && (
              <span className="inline-flex items-center gap-2 px-4 py-1 rounded-full bg-[#DC2626] text-white text-sm font-semibold uppercase tracking-wider shadow-lg">
                <span className="w-2.5 h-2.5 rounded-full bg-white animate-pulse" />
                LIVE
              </span>
            )}
          </div>

          <div className="mt-2.5 flex items-center gap-4 flex-wrap">
            <span className="text-xl text-emerald-400 font-semibold inline-flex items-center gap-2">
              <Flag className="w-5 h-5" />
              Round {selectedDay} Tee Times &bull; {getRoundDateLabel(tournament, selectedDay)}
            </span>

            {totalDays > 1 && (
              <div className="inline-flex items-center gap-1 bg-white/5 border border-white/10 rounded-full p-1 text-sm">
                {Array.from({ length: totalDays }, (_, i) => i + 1).map((d) => (
                  <button
                    key={d}
                    type="button"
                    onClick={() => handleSelectDay(d)}
                    className={cn(
                      "px-3.5 py-1 rounded-full font-semibold transition-colors cursor-pointer",
                      selectedDay === d
                        ? "bg-[#009A60] text-white"
                        : "text-slate-400 hover:text-white"
                    )}
                  >
                    Day {d}
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>

        <div className="flex items-center gap-5 shrink-0">
          <TvTitleSponsorBadge
            sponsors={tournament?.sponsors}
            settings={tournament?.tvSponsorSettings}
          />
          {totalPages > 1 && (
            <div className="bg-white/5 border border-white/10 rounded-full px-5 py-2.5 flex items-center gap-2">
              <span className="text-slate-400 text-base font-medium">Page</span>
              <span className="text-white text-2xl font-semibold">{currentPage + 1}</span>
              <span className="text-slate-500 text-lg">/</span>
              <span className="text-slate-300 text-lg font-medium">{totalPages}</span>
            </div>
          )}
          <div className="text-4xl xl:text-5xl font-semibold text-white/90 tabular-nums">
            {clock}
          </div>
        </div>
      </header>

      {/* Main Content Area */}
      <main className="flex-1 p-8 xl:p-10 flex flex-col">
        {groups.length === 0 ? (
          <div className="flex-1 flex flex-col items-center justify-center py-20">
            <div className="bg-[#111827] border border-white/10 p-12 rounded-3xl text-center max-w-2xl shadow-2xl">
              <Flag className="w-16 h-16 text-emerald-500/60 mx-auto mb-5" />
              <h2 className="text-3xl font-semibold text-white mb-3">
                No Pairings Available for Round {selectedDay}
              </h2>
              <p className="text-lg text-slate-400">
                Tee times have not been generated for this round yet. This display refreshes automatically.
              </p>
            </div>
          </div>
        ) : (
          <div className="grid grid-cols-1 xl:grid-cols-2 gap-6 flex-1 content-start">
            {currentGroups.map((group: any, idx: number) => {
              const regs = group.registrations || [];
              const playerCount = regs.length;
              const flightTitle =
                group.name || `Flight ${currentPage * groupsPerPage + idx + 1}`;
              const teeTimeDisplay = formatTeeTime(group.startTime);

              return (
                <div
                  key={group.id || `${selectedDay}-${idx}`}
                  className="bg-[#111827]/90 rounded-2xl border border-white/10 shadow-xl overflow-hidden flex flex-col"
                >
                  {/* Flight Header */}
                  <div className="bg-[#009A60] px-6 py-4 flex items-center justify-between text-white">
                    <div className="flex items-center gap-3.5 min-w-0">
                      <div className="w-11 h-11 bg-black/20 rounded-xl flex items-center justify-center shrink-0">
                        <Flag className="w-5 h-5 text-white" />
                      </div>
                      <div className="min-w-0">
                        <h3 className="text-2xl font-semibold truncate">{flightTitle}</h3>
                        <div className="flex items-center gap-2 text-emerald-50/90 text-base font-medium mt-0.5">
                          <Clock className="w-4 h-4 shrink-0" />
                          <span>{teeTimeDisplay}</span>
                        </div>
                      </div>
                    </div>
                    <div className="text-right shrink-0">
                      <div className="inline-flex items-center gap-1.5 text-xl font-semibold">
                        <Users className="w-4 h-4 opacity-80" />
                        <span>
                          {playerCount}/{maxPlayers}
                        </span>
                      </div>
                      <div className="text-xs text-emerald-50/80 uppercase tracking-wider font-medium">
                        Players
                      </div>
                    </div>
                  </div>

                  {/* Flight Players List */}
                  <div className="divide-y divide-white/5 flex-1">
                    {regs.map((reg: any) => {
                      const user = reg.user;
                      const gender = String(user?.gender || "MALE").toUpperCase();
                      const displayName = formatPlayerName(
                        `${user?.firstName || ""} ${user?.lastName || ""}`.trim(),
                        user
                      );
                      const category = getGolfCategory(user?.handicap, user);
                      const hcpText = formatHandicap(user?.handicap);

                      return (
                        <div
                          key={reg.id}
                          className="flex items-center justify-between gap-4 px-6 py-4"
                        >
                          <div className="flex items-center gap-3.5 min-w-0">
                            <div className="w-12 h-12 rounded-full bg-slate-800 border border-white/10 overflow-hidden shrink-0 flex items-center justify-center">
                              <img
                                src={
                                  user?.profilePhoto ||
                                  `https://api.dicebear.com/7.x/avataaars/svg?seed=${encodeURIComponent(
                                    user?.email || reg.id
                                  )}`
                                }
                                alt=""
                                className="w-full h-full object-cover"
                              />
                            </div>
                            <span className="text-2xl font-medium text-white truncate">
                              {displayName || "Unnamed Player"}
                            </span>
                          </div>

                          <div className="flex items-center gap-2 shrink-0">
                            <span
                              className={cn(
                                "px-3 py-1 rounded-lg text-sm font-semibold uppercase tracking-wide",
                                gender === "FEMALE"
                                  ? "bg-pink-500/15 text-pink-300 border border-pink-500/25"
                                  : "bg-sky-500/15 text-sky-300 border border-sky-500/25"
                              )}
                            >
                              {gender === "FEMALE" ? "LADIES" : "MEN"}
                            </span>
                            <span className="px-3 py-1 rounded-lg bg-purple-500/15 text-purple-300 border border-purple-500/25 text-sm font-semibold uppercase tracking-wide">
                              {category}
                            </span>
                            <span className="px-3 py-1 rounded-lg bg-emerald-500/15 text-emerald-300 border border-emerald-500/25 text-sm font-semibold">
                              HCP {hcpText}
                            </span>
                          </div>
                        </div>
                      );
                    })}

                    {/* Empty Slots */}
                    {Array.from({ length: Math.max(0, maxPlayers - playerCount) }).map((_, i) => (
                      <div
                        key={`empty-${i}`}
                        className="flex items-center justify-between px-6 py-4 opacity-35"
                      >
                        <div className="flex items-center gap-3.5">
                          <div className="w-12 h-12 rounded-full bg-white/5 border border-dashed border-white/20 shrink-0" />
                          <span className="text-lg text-slate-400 italic">Available Slot</span>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </main>

      {/* Sponsor Broadcast Bar */}
      <TvSponsorFooterBar
        sponsors={tournament?.sponsors}
        settings={tournament?.tvSponsorSettings}
      />

      {/* Footer */}
      <footer className="bg-[#070B14] border-t border-white/10 text-slate-400 py-3 px-10 flex items-center justify-between text-sm shrink-0">
        <div>
          Live Pairings via <span className="text-white font-semibold">Openclub Golf</span> &bull;{" "}
          {groups.length} {groups.length === 1 ? "Flight" : "Flights"} Scheduled
        </div>
        <div className="flex items-center gap-2">
          <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
          <span>Auto-updating every 30s</span>
        </div>
      </footer>
    </div>
  );
}

export default function TVDisplayPage() {
  return (
    <Suspense
      fallback={
        <div className="fixed inset-0 bg-[#0B1120] text-white flex flex-col items-center justify-center z-50">
          <Loader2 className="w-16 h-16 animate-spin text-emerald-500 mb-6" />
          <h2 className="text-3xl font-semibold tracking-wider text-slate-200 uppercase">
            Loading Tee Times...
          </h2>
        </div>
      }
    >
      <TVGroupingsContent />
    </Suspense>
  );
}
