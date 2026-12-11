"use client";

import { useEffect, useRef } from "react";
import { io } from "socket.io-client";

interface UseTournamentLiveSocketOptions {
  tournamentId?: string | null;
  enabled?: boolean;
  /** Called (debounced) whenever live score/leaderboard/grouping events arrive over WebSocket or when the tab becomes visible again. */
  onUpdate: () => void;
  /** Coalesce bursts of hole updates into a single refresh (ms). Default: 300ms. */
  debounceMs?: number;
}

/**
 * Real-time Socket.IO room subscription for tournament leaderboards & scores.
 * Zero setInterval polling — updates strictly on server push or tab focus return.
 */
export function useTournamentLiveSocket({
  tournamentId,
  enabled = true,
  onUpdate,
  debounceMs = 300,
}: UseTournamentLiveSocketOptions) {
  const onUpdateRef = useRef(onUpdate);
  onUpdateRef.current = onUpdate;

  useEffect(() => {
    if (!enabled || !tournamentId || typeof window === "undefined") return;

    let timer: ReturnType<typeof setTimeout> | null = null;
    const scheduleRefresh = () => {
      if (timer) clearTimeout(timer);
      timer = setTimeout(() => {
        timer = null;
        onUpdateRef.current();
      }, debounceMs);
    };

    const rawApiBase = (
      process.env.NEXT_PUBLIC_WS_URL ||
      process.env.NEXT_PUBLIC_API_URL ||
      ""
    ).replace(/\/api\/?$/, "");

    const socketUrl = /^https?:\/\//i.test(rawApiBase)
      ? rawApiBase
      : typeof window !== "undefined" && window.location.hostname === "localhost"
        ? "http://localhost:3001"
        : rawApiBase || undefined;

    const socket = io(socketUrl, {
      withCredentials: true,
      transports: ["websocket", "polling"],
    });

    const joinRoom = () => {
      socket.emit("joinTournament", tournamentId);
    };

    socket.on("connect", joinRoom);
    socket.on(`leaderboard:${tournamentId}`, scheduleRefresh);
    socket.on(`scores:${tournamentId}`, scheduleRefresh);
    socket.on(`groupings:${tournamentId}`, scheduleRefresh);

    const handleVisibility = () => {
      if (document.visibilityState === "visible") {
        scheduleRefresh();
      }
    };
    document.addEventListener("visibilitychange", handleVisibility);

    return () => {
      if (timer) clearTimeout(timer);
      document.removeEventListener("visibilitychange", handleVisibility);
      socket.off("connect", joinRoom);
      socket.off(`leaderboard:${tournamentId}`, scheduleRefresh);
      socket.off(`scores:${tournamentId}`, scheduleRefresh);
      socket.off(`groupings:${tournamentId}`, scheduleRefresh);
      try {
        socket.emit("leaveTournament", tournamentId);
      } catch {
        // Ignore disconnect errors on teardown
      }
      socket.disconnect();
    };
  }, [tournamentId, enabled, debounceMs]);
}
