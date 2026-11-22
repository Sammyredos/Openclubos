"use client";

import { useEffect, useState } from "react";
import { usePathname } from "next/navigation";

const API_BASE = process.env.NEXT_PUBLIC_API_URL || "/api";

export function LiveTickerStrip() {
  const [ongoing, setOngoing] = useState(1);
  const [scores, setScores] = useState(0);
  const [spectators, setSpectators] = useState(145);
  const [liveNames, setLiveNames] = useState("OpenClub Golf Club 17 Tournament 1");
  const pathname = usePathname();

  useEffect(() => {
    const fetchStats = async () => {
      try {
        const res = await fetch(`${API_BASE}/super-admin/dashboard/stats`, {
          credentials: "include",
        });
        if (res.ok) {
          const data = await res.json();
          if (data.activeTournaments !== undefined) {
            setOngoing(data.activeTournaments);
          }
          if (data.scoresLastHour !== undefined) {
            setScores(data.scoresLastHour);
          }
          if (data.spectatorsWatching !== undefined) {
            setSpectators(data.spectatorsWatching);
          }

          if (
            data.activeTournamentNames &&
            Array.isArray(data.activeTournamentNames) &&
            data.activeTournamentNames.length > 0
          ) {
            const names = data.activeTournamentNames;
            if (data.activeTournaments > 1) {
              setLiveNames(`${names[0]} · +${data.activeTournaments - 1} live`);
            } else {
              setLiveNames(names[0]);
            }
          } else if (data.activeTournaments > 0) {
            setLiveNames(`${data.activeTournaments} active tournament${data.activeTournaments > 1 ? "s" : ""}`);
          }
        }
      } catch (e) {
        // Retain default active demonstration
      }
    };

    fetchStats();
    const interval = setInterval(fetchStats, 30000);
    return () => clearInterval(interval);
  }, []);

  return (
    <div className="w-full h-10 bg-[#0F172A] text-white px-6 lg:px-10 text-[11px] font-semibold flex items-center justify-between border-b border-slate-800 shrink-0 select-none">
      <div className="flex items-center gap-6">
        <div className="flex items-center gap-2 text-[#009A60] font-bold tracking-wide uppercase text-[11px]">
          <span className="w-1.5 h-1.5 rounded-full bg-[#009A60] animate-pulse" />
          <span>LIVE NOW</span>
        </div>

        <div className="flex items-center gap-5">
          <div className="flex items-center gap-1.5">
            <span className="font-extrabold text-white">{ongoing}</span>
            <span className="text-white/60 font-semibold">Tournament ongoing</span>
          </div>

          <div className="flex items-center gap-1.5">
            <span className="font-extrabold text-white">{scores.toLocaleString()}</span>
            <span className="text-white/60 font-semibold">Scores last hour</span>
          </div>

          <div className="flex items-center gap-1.5">
            <span className="font-extrabold text-white">{spectators.toLocaleString()}</span>
            <span className="text-white/60 font-semibold">Spectators watching</span>
          </div>
        </div>
      </div>

      <div className="text-white/80 font-semibold max-w-sm sm:max-w-md truncate hidden md:block" title={liveNames}>
        {liveNames}
      </div>
    </div>
  );
}
