"use client";

import React, { Suspense, useEffect, useState, useMemo, useCallback } from "react";
import { useParams, useSearchParams } from "next/navigation";
import { getGroupings, getTournament } from "@/lib/api/tournaments";
import { TvDisplayHeader } from "@/components/tv/TvDisplayHeader";
import { TvSponsorFooterBar } from "@/components/tv/TvSponsorOverlay";
import {
  Loader2,
  Flag,
  CheckCircle2,
  Clock,
  Info,
  Pause,
  CloudLightning,
  ChevronsRight,
} from "lucide-react";
import {
  cn,
  formatPlayerName,
  formatHandicap,
  formatTeeTime,
} from "@/lib/utils";

type Tournament = any;
type GroupingData = any;

const UPCOMING_PER_PAGE = 4;
const AUTO_ADVANCE_MS = 12000;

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

function getInitials(name: string): string {
  const parts = String(name || "").trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "GL";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

function getTeeColorDot(gender?: string | null, handicap?: number | null) {
  const g = String(gender || "MALE").toUpperCase();
  if (g === "FEMALE") return { label: "Red", dotClass: "bg-[#F87171]" };
  if (Number(handicap ?? 18) <= 6) return { label: "Blue", dotClass: "bg-[#38BDF8]" };
  return { label: "White", dotClass: "bg-white" };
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

  // Auto-scroll + Pause state
  const [currentPage, setCurrentPage] = useState(0);
  const [isPaused, setIsPaused] = useState(false);
  const [progressPct, setProgressPct] = useState(0);

  useEffect(() => {
    const updateClock = () =>
      setClock(new Date().toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" }));
    updateClock();
    const t = setInterval(updateClock, 15000);
    return () => clearInterval(t);
  }, []);

  const totalDays = useMemo(() => computeTournamentDays(tournament), [tournament]);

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
          if (d === 1) resolvedData = gData;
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
    [tournamentId],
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
    setProgressPct(0);
    await fetchSelectedDay(dayNum);
  };

  const groups: any[] = groupingsData?.groups || [];
  const heroPrimary = groups[0] || null;
  const heroSecondary = groups[1] || null;
  const onDeckGroup = groups[2] || null;
  const upcomingGroups = groups.length > 2 ? groups.slice(2) : groups;
  const totalPages = Math.max(1, Math.ceil(upcomingGroups.length / UPCOMING_PER_PAGE));
  const safePage = currentPage < totalPages ? currentPage : 0;

  useEffect(() => {
    if (currentPage >= totalPages) setCurrentPage(0);
  }, [currentPage, totalPages]);

  // Auto-advance pages with 2px lime progress bar (stops cleanly when Paused!)
  useEffect(() => {
    if (loading || isPaused || totalPages <= 1) {
      if (totalPages <= 1) setProgressPct(100);
      return;
    }

    const stepMs = 200;
    let elapsed = 0;
    setProgressPct(0);

    const timer = setInterval(() => {
      elapsed += stepMs;
      const pct = Math.min(100, (elapsed / AUTO_ADVANCE_MS) * 100);
      setProgressPct(pct);
      if (elapsed >= AUTO_ADVANCE_MS) {
        elapsed = 0;
        setProgressPct(0);
        setCurrentPage((prev) => (prev + 1) % totalPages);
      }
    }, stepMs);

    return () => clearInterval(timer);
  }, [loading, isPaused, totalPages, safePage]);

  const handlePrevPage = () => {
    setProgressPct(0);
    setCurrentPage((prev) => (prev - 1 + totalPages) % totalPages);
  };

  const handleNextPage = () => {
    setProgressPct(0);
    setCurrentPage((prev) => (prev + 1) % totalPages);
  };

  if (loading && !tournament) {
    return (
      <div className="fixed inset-0 bg-[#0A111F] text-white flex flex-col items-center justify-center z-50">
        <Loader2 className="w-14 h-14 animate-spin text-[#C9F26B] mb-5" />
        <h2 className="text-2xl font-semibold tracking-wider text-slate-200 uppercase">
          Loading Tee-Off Display...
        </h2>
      </div>
    );
  }

  if (error && !tournament) {
    return (
      <div className="fixed inset-0 bg-[#0A111F] text-white flex items-center justify-center z-50 p-8">
        <div className="bg-rose-950/60 border border-rose-500/40 text-rose-200 p-10 rounded-3xl max-w-xl text-center shadow-2xl">
          <h2 className="text-3xl font-semibold mb-3 text-white">Connection Error</h2>
          <p className="text-lg text-rose-200/90">{error}</p>
        </div>
      </div>
    );
  }

  const pageUpcoming = upcomingGroups.slice(
    safePage * UPCOMING_PER_PAGE,
    (safePage + 1) * UPCOMING_PER_PAGE,
  );
  const leftWaveGroups = pageUpcoming.filter((_, i) => i % 2 === 0);
  const rightWaveGroups = pageUpcoming.filter((_, i) => i % 2 === 1);
  const waveTitle = safePage === 0 ? "MORNING WAVE" : "AFTERNOON WAVE";

  const parValue = Number(tournament?.course?.par || tournament?.par || 72);
  const clubName = tournament?.club?.name || tournament?.course?.name || "Openclub Golf";
  const formatName =
    String(tournament?.format || "STROKE_PLAY").toUpperCase() === "STABLEFORD"
      ? "Stableford"
      : "Stroke Play";
  const headerSubtitle = `${clubName} · Round ${selectedDay} of ${totalDays} · Par ${parValue} · ${formatName}`;

  const renderHeroPlayers = (regs: any[]) => (
    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 mt-4">
      {regs.slice(0, 4).map((reg: any, i: number) => {
        const user = reg.user;
        const name =
          formatPlayerName(`${user?.firstName || ""} ${user?.lastName || ""}`.trim(), user) ||
          "Golfer";
        const tee = getTeeColorDot(user?.gender, user?.handicap);
        const isCheckedIn =
          String(reg.status || "").toUpperCase() === "APPROVED" ||
          String(reg.paymentStatus || "").toUpperCase() === "PAID";
        return (
          <div
            key={reg.id || i}
            className="rounded-xl bg-[#0E1F20]/85 border border-[#1E3A36] p-3 flex flex-col justify-between gap-2.5"
          >
            <div className="flex items-center gap-2.5 min-w-0">
              {user?.profilePhoto ? (
                <img
                  src={user.profilePhoto}
                  alt=""
                  className="w-8 h-8 rounded-full object-cover border border-white/15 shrink-0"
                />
              ) : (
                <div className="w-8 h-8 rounded-full bg-[#13382B] border border-[#225944] text-[#4ADE80] text-[11px] font-bold flex items-center justify-center shrink-0">
                  {getInitials(name)}
                </div>
              )}
              <div className="min-w-0">
                <p className="text-[13px] font-semibold text-white truncate leading-tight">
                  {name}
                </p>
                <p className="text-[11px] text-[#8A99B2] tabular-nums mt-0.5">
                  HCP {formatHandicap(user?.handicap)}
                </p>
              </div>
            </div>
            <div className="flex items-center justify-between text-[11px] pt-1 border-t border-white/5">
              <span className="inline-flex items-center gap-1.5 text-slate-300">
                <span className={cn("w-2 h-2 rounded-full", tee.dotClass)} />
                {tee.label}
              </span>
              {isCheckedIn ? (
                <span className="inline-flex items-center gap-1 text-[#22C55E] font-medium">
                  <CheckCircle2 className="w-3 h-3" />
                  Checked In
                </span>
              ) : (
                <span className="inline-flex items-center gap-1 text-[#F59E0B] font-medium">
                  <Clock className="w-3 h-3" />
                  Pending
                </span>
              )}
            </div>
          </div>
        );
      })}
    </div>
  );

  const renderFlightCard = (group: any, holeNum: number, cardIdx: number) => {
    const regs = group.registrations || [];
    const flightName = group.name || `Flight #${safePage * UPCOMING_PER_PAGE + cardIdx + 1}`;
    const teeTime = formatTeeTime(group.startTime);
    const isCardPaused = isPaused && holeNum === 10 && cardIdx === 0;

    return (
      <div
        key={group.id || `${holeNum}-${cardIdx}`}
        className="rounded-2xl bg-[#111927] border border-[#1E293B] p-5 flex flex-col justify-between gap-4 shadow-lg"
      >
        {/* Header */}
        <div className="flex items-start justify-between gap-3">
          <div>
            <div className="text-[22px] font-extrabold text-[#C9F26B] tabular-nums leading-none">
              {teeTime}
            </div>
            <div className="text-[12.5px] text-[#8A99B2] font-medium mt-1.5">
              {flightName} · Hole {holeNum}
            </div>
          </div>
          {isCardPaused ? (
            <span className="px-2.5 py-1 rounded-lg bg-[#2A2312] border border-[#7C5E1A] text-[#F5C451] text-[11px] font-bold uppercase tracking-wider">
              PAUSED
            </span>
          ) : (
            <span className="px-2.5 py-1 rounded-lg bg-[#1A2438] border border-[#2B3954] text-[#CBD5E1] text-[11px] font-bold uppercase tracking-wider">
              SCHEDULED
            </span>
          )}
        </div>

        {/* 2×2 Player Grid */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-2.5">
          {regs.map((reg: any) => {
            const user = reg.user;
            const name =
              formatPlayerName(`${user?.firstName || ""} ${user?.lastName || ""}`.trim(), user) ||
              "Golfer";
            const isCheckedIn =
              String(reg.status || "").toUpperCase() === "APPROVED" ||
              String(reg.paymentStatus || "").toUpperCase() === "PAID";
            return (
              <div
                key={reg.id}
                className="flex items-center justify-between gap-2 text-[13.5px]"
              >
                <span className="inline-flex items-center gap-2 text-white font-medium min-w-0 truncate">
                  <span
                    className={cn(
                      "w-2 h-2 rounded-full shrink-0",
                      isCheckedIn ? "bg-[#22C55E]" : "border border-slate-500 bg-transparent",
                    )}
                  />
                  <span className="truncate">{name}</span>
                </span>
                <span className="text-[12px] text-[#7F8EA8] tabular-nums shrink-0">
                  HCP {formatHandicap(user?.handicap)}
                </span>
              </div>
            );
          })}
        </div>

        {/* Starter 1-Hour NR Footer */}
        <div className="pt-3 border-t border-white/5 flex items-center gap-2 text-[11.5px] text-[#7F8EA8]">
          <Info className="w-3.5 h-3.5 text-[#64748B] shrink-0" />
          <span>
            Players must report to the starter 10 minutes before tee time · Official 1-hour
            No-Return (NR) rule applies.
          </span>
        </div>
      </div>
    );
  };

  return (
    <div className="fixed inset-0 z-50 bg-[#0A111F] text-slate-200 font-sans flex flex-col overflow-hidden">
      {/* Shared Broadcast Top Header (with PAUSED pill + Pause/Play icon button) */}
      <TvDisplayHeader
        tournamentId={tournamentId}
        tournamentName={tournament?.name || "Tournament Tee Times"}
        subtitle={headerSubtitle}
        clubLogo={tournament?.club?.logo}
        activeMode="tee-off"
        isLive={tournament?.status === "ONGOING"}
        clock={clock}
        isPaused={isPaused}
        onTogglePause={() => setIsPaused((p) => !p)}
        showPausedPillInHeader
        currentPage={safePage}
        totalPages={totalPages}
        onPrevPage={handlePrevPage}
        onNextPage={handleNextPage}
        progressPct={progressPct}
        sponsors={tournament?.sponsors}
        tvSponsorSettings={tournament?.tvSponsorSettings}
      />

      {/* Multi-Day Switcher Strip (only when >1 day) */}
      {totalDays > 1 && (
        <div className="px-6 xl:px-8 py-2 bg-[#0E1626] border-b border-[#1A2438] flex items-center justify-between gap-3 shrink-0">
          <div className="inline-flex items-center gap-1.5">
            {Array.from({ length: totalDays }, (_, i) => i + 1).map((d) => (
              <button
                key={d}
                type="button"
                onClick={() => handleSelectDay(d)}
                className={cn(
                  "px-3.5 py-1 rounded-xl text-[12.5px] font-semibold transition-colors cursor-pointer",
                  selectedDay === d
                    ? "bg-[#009A60] text-white"
                    : "text-[#94A3B8] hover:text-white hover:bg-white/5",
                )}
              >
                Round {d}
              </button>
            ))}
          </div>
          <span className="text-[12px] text-[#8A99B2] tabular-nums">
            {groups.length} {groups.length === 1 ? "Flight" : "Flights"} Scheduled
          </span>
        </div>
      )}

      {/* Main Content */}
      <main className="flex-1 overflow-y-auto px-6 xl:px-8 py-5 space-y-6">
        {groups.length === 0 ? (
          <div className="h-full flex items-center justify-center py-20">
            <div className="bg-[#111927] border border-[#1E293B] p-12 rounded-3xl text-center max-w-xl shadow-2xl">
              <Flag className="w-14 h-14 text-[#C9F26B]/70 mx-auto mb-4" />
              <h2 className="text-2xl font-semibold text-white mb-2">
                No Pairings Available for Round {selectedDay}
              </h2>
              <p className="text-[14px] text-[#8A99B2]">
                Tee times have not been generated for this round yet. This display refreshes
                automatically every 30 seconds.
              </p>
            </div>
          </div>
        ) : (
          <>
            {/* HERO SECTION: 1st Tee & 10th Tee Split Banner */}
            <section className="grid grid-cols-1 xl:grid-cols-2 gap-5">
              {/* Left Hero Card: NOW ON THE TEE · HOLE 1 */}
              {heroPrimary && (
                <div className="rounded-2xl bg-gradient-to-br from-[#102C24] via-[#0E2421] to-[#0D1E22] border border-[#1F4D3A] p-5 shadow-xl">
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#C9F26B] text-[#0B1220] text-[11px] font-extrabold uppercase tracking-wider">
                      <span className="w-2 h-2 rounded-full bg-[#0B1220]" />
                      NOW ON THE TEE · HOLE 1
                    </span>
                    <span className="text-[12px] font-medium text-[#8A99B2]">1st Tee</span>
                  </div>

                  <div className="mt-3 flex items-center justify-between gap-3">
                    <div className="text-[32px] font-extrabold text-white tabular-nums leading-none">
                      {formatTeeTime(heroPrimary.startTime)}
                    </div>
                    <span className="px-3 py-1 rounded-xl bg-[#0D1C1F] border border-[#1F4D3A] text-white text-[13px] font-semibold">
                      {heroPrimary.name || "Flight #1"}
                    </span>
                  </div>

                  {renderHeroPlayers(heroPrimary.registrations || [])}

                  {onDeckGroup && (
                    <div className="mt-4 pt-3 border-t border-white/10 flex items-center gap-2 text-[12.5px] text-emerald-100/80 truncate">
                      <ChevronsRight className="w-4 h-4 text-[#C9F26B] shrink-0" />
                      <span className="truncate">
                        <strong className="text-white font-semibold">ON DECK</strong> →{" "}
                        {onDeckGroup.name || "Next Flight"} ({formatTeeTime(onDeckGroup.startTime)}
                        ):{" "}
                        {(onDeckGroup.registrations || [])
                          .map((r: any) =>
                            formatPlayerName(
                              `${r.user?.firstName || ""} ${r.user?.lastName || ""}`.trim(),
                              r.user,
                            ),
                          )
                          .join(", ")}
                      </span>
                    </div>
                  )}
                </div>
              )}

              {/* Right Hero Card: 10th Tee (or PAUSED Weather Hold state when paused) */}
              {heroSecondary && (
                <div
                  className={cn(
                    "rounded-2xl p-5 shadow-xl border",
                    isPaused
                      ? "bg-[#141B29] border-[#5C4B1E]"
                      : "bg-gradient-to-br from-[#10242A] to-[#0D1924] border-[#1E3A4A]",
                  )}
                >
                  <div className="flex items-center justify-between gap-2">
                    {isPaused ? (
                      <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#2E2614] border border-[#7C6220] text-[#F5C451] text-[11px] font-extrabold uppercase tracking-wider">
                        <Pause className="w-3 h-3 fill-current" />
                        TEE-OFF PAUSED · DISPLAY HOLD
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#193342] border border-[#2A546B] text-[#7DD3FC] text-[11px] font-extrabold uppercase tracking-wider">
                        <span className="w-2 h-2 rounded-full bg-[#38BDF8]" />
                        ON DECK · HOLE 10
                      </span>
                    )}
                    <span className="text-[12px] font-medium text-[#8A99B2]">10th Tee</span>
                  </div>

                  <div className="mt-3 flex items-center justify-between gap-3">
                    <div className="text-[32px] font-extrabold text-white tabular-nums leading-none">
                      {formatTeeTime(heroSecondary.startTime)}
                    </div>
                    <span className="px-3 py-1 rounded-xl bg-[#111927] border border-[#23304A] text-white text-[13px] font-semibold">
                      {heroSecondary.name || "Flight #2"}
                    </span>
                  </div>

                  {renderHeroPlayers(heroSecondary.registrations || [])}

                  <div className="mt-4 pt-3 border-t border-white/10 flex items-center gap-2 text-[12.5px]">
                    {isPaused ? (
                      <>
                        <CloudLightning className="w-4 h-4 text-[#F5C451] shrink-0" />
                        <span className="text-[#F5C451] font-medium">
                          Auto-rotation paused — tap Paused in the top bar to resume live cycling
                        </span>
                      </>
                    ) : (
                      <>
                        <Clock className="w-4 h-4 text-[#38BDF8] shrink-0" />
                        <span className="text-slate-300">
                          Reporting window open · Starter check-in required 10 mins prior
                        </span>
                      </>
                    )}
                  </div>
                </div>
              )}
            </section>

            {/* UPCOMING FLIGHTS 2-COLUMN WAVE SECTION */}
            <section className="space-y-4">
              <h2 className="text-[11.5px] font-bold uppercase tracking-[0.16em] text-[#7F8EA8]">
                UPCOMING FLIGHTS
              </h2>

              <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
                {/* Left Column: 1st Tee Wave */}
                <div className="space-y-3.5">
                  <div className="flex items-center gap-2.5">
                    <span className="w-4 h-px bg-[#334155]" />
                    <span className="text-[11px] font-bold uppercase tracking-[0.14em] text-[#94A3B8]">
                      {waveTitle} · 1ST TEE
                    </span>
                  </div>
                  <div className="space-y-4">
                    {leftWaveGroups.map((g, i) => renderFlightCard(g, 1, i))}
                  </div>
                </div>

                {/* Right Column: 10th Tee Wave */}
                <div className="space-y-3.5">
                  <div className="flex items-center gap-2.5">
                    <span className="w-4 h-px bg-[#334155]" />
                    <span className="text-[11px] font-bold uppercase tracking-[0.14em] text-[#94A3B8]">
                      {waveTitle} · 10TH TEE
                    </span>
                  </div>
                  <div className="space-y-4">
                    {rightWaveGroups.map((g, i) => renderFlightCard(g, 10, i))}
                  </div>
                </div>
              </div>
            </section>
          </>
        )}
      </main>

      <TvSponsorFooterBar
        sponsors={tournament?.sponsors}
        settings={tournament?.tvSponsorSettings}
      />
    </div>
  );
}

export default function TVDisplayPage() {
  return (
    <Suspense
      fallback={
        <div className="fixed inset-0 bg-[#0A111F] text-white flex flex-col items-center justify-center z-50">
          <Loader2 className="w-14 h-14 animate-spin text-[#C9F26B] mb-5" />
          <h2 className="text-2xl font-semibold tracking-wider text-slate-200 uppercase">
            Loading Tee-Off Display...
          </h2>
        </div>
      }
    >
      <TVGroupingsContent />
    </Suspense>
  );
}
