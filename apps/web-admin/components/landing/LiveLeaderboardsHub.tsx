"use client";

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  Trophy,
  Tv,
  Smartphone,
  ExternalLink,
  Search,
  MapPin,
  Calendar,
  RefreshCw,
  Users,
} from "lucide-react";
import { formatTournamentFee } from "@/lib/utils";

const API_BASE = process.env.NEXT_PUBLIC_API_URL || "/api";

interface PublicTournamentItem {
  id: string;
  name: string;
  venue?: string | null;
  status: string;
  startDate?: string | null;
  endDate?: string | null;
  entryFee?: number | null;
  currency?: string | null;
  format?: string | null;
  holes?: number | null;
  club?: { id: string; name: string } | null;
  course?: { id: string; name: string } | null;
  _count?: { registrations?: number };
}

interface LeaderboardRow {
  userId?: string;
  id?: string;
  playerName?: string;
  name?: string;
  position?: number | null;
  thru?: number;
  grossScore?: number;
  netScore?: number;
  toPar?: number | string;
  handicap?: number;
  status?: string;
}

function formatDateBadge(start?: string | null, end?: string | null): string {
  if (!start) return "Dates TBD";
  const s = new Date(start);
  if (isNaN(s.getTime())) return "Dates TBD";
  const sStr = s.toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    timeZone: "UTC",
  });
  if (!end) return sStr;
  const e = new Date(end);
  if (isNaN(e.getTime()) || e.toDateString() === s.toDateString()) return sStr;
  const eStr = e.toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
    timeZone: "UTC",
  });
  return `${sStr} – ${eStr}`;
}

function getStatusPill(rawStatus: string) {
  const st = String(rawStatus || "").toUpperCase();
  if (st === "ONGOING" || st === "LIVE") {
    return {
      label: "LIVE NOW",
      cls: "bg-[#E8F5ED] text-[#009A60] border border-[#009A60]/20",
      dot: "bg-[#009A60] animate-pulse",
    };
  }
  if (st === "COMPLETED") {
    return {
      label: "COMPLETED",
      cls: "bg-slate-100 text-[#64748B] border border-slate-200",
      dot: "bg-[#94A3B8]",
    };
  }
  return {
    label: "UPCOMING",
    cls: "bg-sky-50 text-sky-700 border border-sky-200/70",
    dot: "bg-sky-500",
  };
}

export function LiveLeaderboardsHub() {
  const [tournaments, setTournaments] = useState<PublicTournamentItem[]>([]);
  const [loadingList, setLoadingList] = useState(true);
  const [statusFilter, setStatusFilter] = useState<"ALL" | "LIVE" | "UPCOMING" | "COMPLETED">("ALL");
  const [search, setSearch] = useState("");
  const [selectedId, setSelectedId] = useState<string | null>(null);

  const [rows, setRows] = useState<LeaderboardRow[]>([]);
  const [loadingBoard, setLoadingBoard] = useState(false);
  const [lastUpdated, setLastUpdated] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    setLoadingList(true);
    fetch(`${API_BASE}/tournaments/public?take=50`, { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : []))
      .then((payload) => {
        if (!active) return;
        const list: PublicTournamentItem[] = Array.isArray(payload)
          ? payload
          : Array.isArray(payload?.items)
            ? payload.items
            : Array.isArray(payload?.data)
              ? payload.data
              : [];
        // Prioritize ONGOING first, then REGISTRATION_OPEN/UPCOMING, then COMPLETED
        const rank = (s: string) => {
          const u = String(s || "").toUpperCase();
          if (u === "ONGOING" || u === "LIVE") return 0;
          if (u === "REGISTRATION_OPEN" || u === "UPCOMING") return 1;
          return 2;
        };
        const sorted = [...list].sort((a, b) => rank(a.status) - rank(b.status));
        setTournaments(sorted);
        if (sorted.length > 0) {
          setSelectedId((prev) => prev || sorted[0].id);
        }
      })
      .catch(() => {
        if (active) setTournaments([]);
      })
      .finally(() => {
        if (active) setLoadingList(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const filteredTournaments = useMemo(() => {
    const q = search.trim().toLowerCase();
    return tournaments.filter((t) => {
      const st = String(t.status || "").toUpperCase();
      if (statusFilter === "LIVE" && st !== "ONGOING" && st !== "LIVE") return false;
      if (statusFilter === "UPCOMING" && st !== "REGISTRATION_OPEN" && st !== "UPCOMING") {
        return false;
      }
      if (statusFilter === "COMPLETED" && st !== "COMPLETED") return false;
      if (!q) return true;
      return (
        t.name.toLowerCase().includes(q) ||
        String(t.venue || "").toLowerCase().includes(q) ||
        String(t.club?.name || "").toLowerCase().includes(q) ||
        String(t.course?.name || "").toLowerCase().includes(q)
      );
    });
  }, [tournaments, statusFilter, search]);

  const selectedTournament = useMemo(
    () =>
      filteredTournaments.find((t) => t.id === selectedId) ||
      filteredTournaments[0] ||
      tournaments.find((t) => t.id === selectedId) ||
      null,
    [filteredTournaments, tournaments, selectedId],
  );

  const loadLeaderboard = (tournamentId: string) => {
    setLoadingBoard(true);
    fetch(`${API_BASE}/scores/tournament/${encodeURIComponent(tournamentId)}/leaderboard-data`, {
      cache: "no-store",
    })
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        const raw: any[] = Array.isArray(data?.scores)
          ? data.scores
          : Array.isArray(data?.leaderboard)
            ? data.leaderboard
            : Array.isArray(data)
              ? data
              : [];
        setRows(raw.slice(0, 12));
        setLastUpdated(
          new Date().toLocaleTimeString("en-US", {
            hour: "numeric",
            minute: "2-digit",
          }),
        );
      })
      .catch(() => {
        setRows([]);
      })
      .finally(() => setLoadingBoard(false));
  };

  useEffect(() => {
    if (!selectedTournament?.id) {
      setRows([]);
      return;
    }
    loadLeaderboard(selectedTournament.id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedTournament?.id]);

  return (
    <section
      id="leaderboards"
      className="py-24 bg-[#F4F7F5] border-y border-[#E1EFE5] relative overflow-hidden"
    >
      <div className="max-w-7xl mx-auto px-6">
        {/* Section Header */}
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6 mb-10">
          <div className="max-w-2xl">
            <span className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#E8F5ED] border border-[#009A60]/20 text-[#009A60] text-[11px] font-semibold uppercase tracking-[0.14em] mb-4">
              <span className="w-2 h-2 rounded-full bg-[#009A60] animate-pulse" />
              Live Public Leaderboards
            </span>
            <h2 className="text-3xl sm:text-4xl font-semibold text-[#0F172A] tracking-tight leading-tight">
              Follow every club tournament live — hole by hole.
            </h2>
            <p className="text-[15px] text-[#64748B] mt-3 leading-relaxed">
              Browse active, upcoming, and completed official tournaments across Openclub Golf.
              Inspect real-time standings, switch to Clubhouse TV mode, or jump straight into the
              Player App.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <Link
              href="/mobile-preview?screen=tournaments"
              className="px-5 py-2.5 rounded-xl bg-[#009A60] hover:bg-[#008754] text-white text-sm font-medium transition-colors inline-flex items-center gap-2 no-underline"
            >
              <Smartphone className="w-4 h-4" />
              Open Player App
            </Link>
            <Link
              href="/signup-organisation"
              className="px-5 py-2.5 rounded-xl bg-white hover:bg-[#F5FAF6] border border-[#E1EFE5] text-[#0F172A] text-sm font-medium transition-colors no-underline"
            >
              Host Your Club Event
            </Link>
          </div>
        </div>

        {/* Filter & Search Bar */}
        <div className="flex flex-col md:flex-row items-stretch md:items-center justify-between gap-3 mb-6">
          <div className="p-1 bg-white rounded-xl border border-[#E1EFE5] inline-flex items-center gap-1 self-start">
            {(
              [
                { id: "ALL", label: "All Events" },
                { id: "LIVE", label: "Live Now" },
                { id: "UPCOMING", label: "Upcoming" },
                { id: "COMPLETED", label: "Completed" },
              ] as const
            ).map((tab) => {
              const active = statusFilter === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setStatusFilter(tab.id)}
                  className={`px-3.5 py-2 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
                    active
                      ? "bg-[#E8F5ED] text-[#009A60]"
                      : "text-[#64748B] hover:text-[#0F172A]"
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>

          <div className="relative w-full md:w-72">
            <Search className="w-4 h-4 text-[#94A3B8] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search tournament or club..."
              className="w-full h-11 rounded-xl bg-white border border-[#E1EFE5] pl-10 pr-4 text-[14px] text-[#0F172A] placeholder:text-[#94A3B8] focus:outline-none focus:border-[#009A60]"
            />
          </div>
        </div>

        {/* 2-Column Live Board Layout */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Left: Tournament Directory List */}
          <div className="lg:col-span-5 bg-white rounded-3xl border border-[#E1EFE5] overflow-hidden">
            <div className="px-5 py-4 border-b border-[#E1EFE5] bg-[#FAFCFB] flex items-center justify-between">
              <span className="text-[12px] font-medium uppercase tracking-[0.14em] text-[#94A3B8]">
                Official Tournaments ({filteredTournaments.length})
              </span>
              <Trophy className="w-4 h-4 text-[#009A60]" />
            </div>

            <div className="divide-y divide-[#E1EFE5]/70 max-h-[520px] overflow-y-auto">
              {loadingList ? (
                <div className="p-5 space-y-3">
                  {[0, 1, 2, 3].map((i) => (
                    <div key={i} className="h-20 rounded-2xl bg-[#F4F7F5] animate-pulse" />
                  ))}
                </div>
              ) : filteredTournaments.length === 0 ? (
                <div className="p-10 text-center">
                  <p className="text-[15px] font-semibold text-[#0F172A]">
                    No tournaments match this filter
                  </p>
                  <p className="text-[13px] text-[#64748B] mt-1">
                    Try switching tabs or clearing your search query.
                  </p>
                </div>
              ) : (
                filteredTournaments.map((t) => {
                  const isSelected = selectedTournament?.id === t.id;
                  const pill = getStatusPill(t.status);
                  const clubLabel = t.course?.name || t.venue || t.club?.name || "Golf Club";
                  return (
                    <button
                      key={t.id}
                      type="button"
                      onClick={() => setSelectedId(t.id)}
                      className={`w-full text-left px-5 py-4 transition-colors cursor-pointer ${
                        isSelected ? "bg-[#F5FAF6]" : "hover:bg-[#F8FBF9]"
                      }`}
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div className="min-w-0">
                          <div className="flex items-center gap-2 mb-1.5">
                            <span
                              className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[10px] font-semibold uppercase tracking-wide ${pill.cls}`}
                            >
                              <span className={`w-1.5 h-1.5 rounded-full ${pill.dot}`} />
                              {pill.label}
                            </span>
                            {t.entryFee != null && Number(t.entryFee) > 0 ? (
                              <span className="text-[11px] font-semibold text-[#009A60]">
                                {formatTournamentFee(Number(t.entryFee), t.currency || "NGN")}
                              </span>
                            ) : (
                              <span className="text-[11px] font-medium text-[#64748B]">Free</span>
                            )}
                          </div>
                          <p className="text-[15px] font-semibold text-[#0F172A] truncate">
                            {t.name}
                          </p>
                          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[12px] text-[#64748B] mt-1">
                            <span className="inline-flex items-center gap-1 truncate">
                              <MapPin className="w-3.5 h-3.5 text-[#94A3B8] shrink-0" />
                              {clubLabel}
                            </span>
                            <span className="inline-flex items-center gap-1 shrink-0">
                              <Calendar className="w-3.5 h-3.5 text-[#94A3B8]" />
                              {formatDateBadge(t.startDate, t.endDate)}
                            </span>
                          </div>
                        </div>
                        {typeof t._count?.registrations === "number" && (
                          <span className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-[#F4F7F5] text-[11px] font-medium text-[#64748B] shrink-0">
                            <Users className="w-3 h-3" />
                            {t._count.registrations}
                          </span>
                        )}
                      </div>
                    </button>
                  );
                })
              )}
            </div>
          </div>

          {/* Right: Live Leaderboard Preview Panel */}
          <div className="lg:col-span-7 bg-white rounded-3xl border border-[#E1EFE5] overflow-hidden">
            {selectedTournament ? (
              <>
                <div className="px-6 py-5 border-b border-[#E1EFE5] bg-[#0F172A] text-white flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.14em] text-[#4ADE80]">
                      <span className="w-2 h-2 rounded-full bg-[#4ADE80] animate-pulse" />
                      {selectedTournament.status === "ONGOING"
                        ? "Live Leaderboard"
                        : "Official Standings"}
                      {lastUpdated && (
                        <span className="text-white/50 font-normal normal-case tracking-normal">
                          · Updated {lastUpdated}
                        </span>
                      )}
                    </div>
                    <h3 className="text-[20px] font-semibold text-white truncate mt-1">
                      {selectedTournament.name}
                    </h3>
                    <p className="text-[13px] text-white/65 truncate mt-0.5">
                      {selectedTournament.course?.name ||
                        selectedTournament.venue ||
                        selectedTournament.club?.name ||
                        "Golf Course"}{" "}
                      · {formatDateBadge(selectedTournament.startDate, selectedTournament.endDate)}
                    </p>
                  </div>

                  <button
                    type="button"
                    onClick={() => loadLeaderboard(selectedTournament.id)}
                    className="h-9 px-3.5 rounded-xl bg-white/10 hover:bg-white/15 text-white text-xs font-medium inline-flex items-center gap-1.5 self-start sm:self-center cursor-pointer shrink-0"
                  >
                    <RefreshCw className={`w-3.5 h-3.5 ${loadingBoard ? "animate-spin" : ""}`} />
                    Refresh
                  </button>
                </div>

                {/* Standings Table */}
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className="bg-[#FAFCFB] border-b border-[#E1EFE5] text-[12px] font-medium uppercase tracking-[0.14em] text-[#94A3B8]">
                        <th className="px-5 py-3.5 w-16">Pos</th>
                        <th className="px-4 py-3.5">Player</th>
                        <th className="px-4 py-3.5 text-center">Thru</th>
                        <th className="px-4 py-3.5 text-right">Gross</th>
                        <th className="px-5 py-3.5 text-right">Net</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#E1EFE5]/60">
                      {loadingBoard ? (
                        [0, 1, 2, 3, 4].map((i) => (
                          <tr key={i}>
                            <td colSpan={5} className="px-5 py-3.5">
                              <div className="h-6 rounded-lg bg-[#F4F7F5] animate-pulse" />
                            </td>
                          </tr>
                        ))
                      ) : rows.length === 0 ? (
                        <tr>
                          <td colSpan={5} className="px-6 py-12 text-center">
                            <p className="text-[15px] font-semibold text-[#0F172A]">
                              No scores posted yet
                            </p>
                            <p className="text-[13px] text-[#64748B] mt-1">
                              Standings update automatically in real time as players complete each
                              hole.
                            </p>
                          </td>
                        </tr>
                      ) : (
                        rows.map((r, idx) => {
                          const st = String(r.status || "").toUpperCase();
                          const isNr = st === "NO_RETURN" || st === "NR";
                          const isDq = st === "DISQUALIFIED" || st === "DQ";
                          const displayPos = isNr
                            ? "NR"
                            : isDq
                              ? "DQ"
                              : r.position ?? idx + 1;
                          return (
                            <tr
                              key={r.userId || r.id || idx}
                              className="hover:bg-[#F8FBF9] transition-colors"
                            >
                              <td className="px-5 py-3.5">
                                <span
                                  className={`inline-flex items-center justify-center min-w-[28px] h-7 px-2 rounded-lg text-xs font-semibold ${
                                    isNr || isDq
                                      ? "bg-rose-50 text-rose-600"
                                      : displayPos === 1
                                        ? "bg-[#E8F5ED] text-[#009A60]"
                                        : "bg-[#F4F7F5] text-[#0F172A]"
                                  }`}
                                >
                                  {displayPos}
                                </span>
                              </td>
                              <td className="px-4 py-3.5">
                                <p className="text-[15px] font-medium text-[#0F172A] normal-case">
                                  {r.playerName || r.name || "Golfer"}
                                </p>
                                {typeof r.handicap === "number" && (
                                  <p className="text-[12px] text-[#94A3B8]">
                                    HCP {r.handicap.toFixed(1)}
                                  </p>
                                )}
                              </td>
                              <td className="px-4 py-3.5 text-center text-[13px] font-medium text-[#64748B]">
                                {isNr ? "NR" : isDq ? "DQ" : r.thru ? (r.thru >= 18 ? "F" : r.thru) : "—"}
                              </td>
                              <td className="px-4 py-3.5 text-right text-[14px] font-semibold text-[#0F172A] tabular-nums">
                                {r.grossScore && r.grossScore > 0 ? r.grossScore : "—"}
                              </td>
                              <td className="px-5 py-3.5 text-right text-[14px] font-semibold text-[#009A60] tabular-nums">
                                {r.netScore && r.netScore > 0 ? r.netScore : "—"}
                              </td>
                            </tr>
                          );
                        })
                      )}
                    </tbody>
                  </table>
                </div>

                {/* Footer Actions */}
                <div className="px-6 py-4 bg-[#FAFCFB] border-t border-[#E1EFE5] flex flex-wrap items-center justify-between gap-3">
                  <div className="flex flex-wrap items-center gap-2.5">
                    <Link
                      href={`/tournaments/${selectedTournament.id}`}
                      className="px-4 py-2 rounded-xl bg-[#009A60] hover:bg-[#008754] text-white text-xs font-semibold inline-flex items-center gap-1.5 transition-colors no-underline"
                    >
                      <ExternalLink className="w-3.5 h-3.5" />
                      Full Leaderboard
                    </Link>
                    <Link
                      href={`/tv/leaderboard/${selectedTournament.id}`}
                      className="px-4 py-2 rounded-xl bg-white hover:bg-[#E8F5ED] border border-[#E1EFE5] text-[#009A60] text-xs font-semibold inline-flex items-center gap-1.5 transition-colors no-underline"
                    >
                      <Tv className="w-3.5 h-3.5" />
                      Clubhouse TV Mode
                    </Link>
                  </div>
                  <Link
                    href={`/mobile-preview?tournamentId=${encodeURIComponent(selectedTournament.id)}`}
                    className="text-xs font-semibold text-[#0F172A] hover:text-[#009A60] inline-flex items-center gap-1 no-underline"
                  >
                    <Smartphone className="w-3.5 h-3.5" />
                    Register / Score in Player App →
                  </Link>
                </div>
              </>
            ) : (
              <div className="p-12 text-center">
                <p className="text-[16px] font-semibold text-[#0F172A]">
                  Select a tournament to view its live leaderboard
                </p>
              </div>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
