"use client";

import { useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import { getAuthToken } from "@/lib/api/auth";

const API_BASE = process.env.NEXT_PUBLIC_API_URL || "/api";

export function LiveTickerStrip() {
  const pathname = usePathname();
  const isDashboard =
    pathname === "/super-admin/dashboard" ||
    pathname === "/organizer-admin/dashboard";

  const [ongoing, setOngoing] = useState(0);
  const [scores, setScores] = useState(0);
  const [activePlayers, setActivePlayers] = useState(0);
  const [liveNames, setLiveNames] = useState("");

  useEffect(() => {
    if (!isDashboard) return;
    let active = true;

    const fetchStats = async () => {
      try {
        const token = getAuthToken();
        const headers: HeadersInit = token ? { Authorization: `Bearer ${token}` } : {};
        const res = await fetch(`${API_BASE}/tournaments/live-summary`, {
          credentials: "include",
          headers,
        });
        if (!res.ok || !active) return;

        const data = await res.json();
        const nextOngoing = Number(data.activeTournaments ?? 0);
        const nextScores = Number(data.scoresLastHour ?? 0);
        const nextPlayers = Number(data.activePlayers ?? 0);

        setOngoing(nextOngoing);
        setScores(nextScores);
        setActivePlayers(nextPlayers);

        const names = Array.isArray(data.activeTournamentNames)
          ? data.activeTournamentNames.filter(Boolean)
          : [];

        if (nextOngoing > 0 && names.length > 0) {
          setLiveNames(
            nextOngoing > 1 ? `${names[0]} · +${nextOngoing - 1} live` : names[0],
          );
        } else if (nextOngoing > 0) {
          setLiveNames(
            `${nextOngoing} ongoing tournament${nextOngoing === 1 ? "" : "s"}`,
          );
        } else {
          setLiveNames("");
        }
      } catch {
        // Keep current verified state on transient network error
      }
    };

    fetchStats();
    const interval = setInterval(() => {
      if (typeof document !== "undefined" && document.visibilityState === "hidden") return;
      fetchStats();
    }, 30000);
    return () => {
      active = false;
      clearInterval(interval);
    };
  }, [isDashboard]);

  if (!isDashboard) return null;

  return (
    <div className="w-full h-10 bg-[#0F172A] text-white px-6 lg:px-10 text-[12px] font-normal flex items-center justify-between border-b border-slate-800 shrink-0 select-none">
      <div className="flex items-center gap-6">
        <div className="inline-flex items-center gap-1.5 bg-[#DC2626] text-white px-2.5 py-0.5 rounded-full font-semibold tracking-[0.14em] uppercase text-[11px]">
          <span
            className={`w-1.5 h-1.5 rounded-full bg-white ${ongoing > 0 ? "animate-pulse" : "opacity-60"}`}
          />
          <span>LIVE NOW</span>
        </div>

        <div className="flex items-center gap-5">
          <div className="flex items-center gap-1.5">
            <span className="font-semibold text-white">{ongoing.toLocaleString()}</span>
            <span className="text-white/60 font-normal">
              {ongoing === 1 ? "Tournament ongoing" : "Tournaments ongoing"}
            </span>
          </div>

          <div className="flex items-center gap-1.5">
            <span className="font-semibold text-white">{scores.toLocaleString()}</span>
            <span className="text-white/60 font-normal">
              {scores === 1 ? "Score last hour" : "Scores last hour"}
            </span>
          </div>

          <div className="flex items-center gap-1.5">
            <span className="font-semibold text-white">{activePlayers.toLocaleString()}</span>
            <span className="text-white/60 font-normal">
              {activePlayers === 1 ? "Active player" : "Active players"}
            </span>
          </div>
        </div>
      </div>

      <div
        className={
          liveNames
            ? "text-white/80 font-medium max-w-sm sm:max-w-md truncate hidden md:block"
            : "text-white/50 font-normal max-w-sm sm:max-w-md truncate hidden md:block"
        }
        title={liveNames || "No ongoing tournaments"}
      >
        {liveNames || "No ongoing tournaments"}
      </div>
    </div>
  );
}
