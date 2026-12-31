"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowLeft,
  ArrowRight,
  BarChart3,
  Camera,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  ClipboardCheck,
  Grid2x2,
  Loader2,
  Minus,
  PenLine,
  Plus,
  QrCode,
  RefreshCw,
  AlertTriangle,
  Wifi,
  WifiOff,
  X,
} from "lucide-react";
import {
  attestMarkerFlight,
  getMarkerSession,
  joinMarkerFlight,
  submitMarkerHoleScore,
  type MarkerSessionHole,
  type MarkerSessionPayload,
  type MarkerSessionPlayer,
  type MarkerSessionScore,
} from "@/lib/api/tournaments";
import { formatTeeTime } from "@/lib/utils";

type MarkerView = "entry" | "overview" | "scoring" | "attest" | "attested";

interface LocalScoreDraft {
  strokes: number | null;
  putts: number | null;
  fairway: "LEFT" | "HIT" | "RIGHT" | null;
  penaltyStrokes: number | null;
  holeStatus: "WD" | "NR" | null;
  dirty?: boolean;
}

const MARKER_SESSION_STORAGE_KEY = "oc_active_marker_code";
const MARKER_OFFLINE_PREFIX = "oc_marker_offline_v1_";

function getInitials(name: string): string {
  const parts = String(name || "").trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "GL";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

function formatToPar(diff: number | null): string {
  if (diff === null) return "—";
  if (diff === 0) return "E";
  return diff > 0 ? `+${diff}` : `${diff}`;
}

function relativeScoreLabel(strokes: number | null, par: number, holeStatus?: string | null): {
  text: string;
  tone: string;
} {
  if (holeStatus === "WD") return { text: "Withdrawn (WD)", tone: "text-rose-600" };
  if (holeStatus === "NR") return { text: "No Return (NR)", tone: "text-amber-700" };
  if (strokes === null) return { text: "Not scored yet", tone: "text-[#6E7B74]" };
  const diff = strokes - par;
  if (strokes === 1) return { text: "Hole-in-One!", tone: "text-[#0E3B2C] font-semibold" };
  if (diff <= -2) return { text: "Eagle", tone: "text-[#0E3B2C] font-semibold" };
  if (diff === -1) return { text: "Birdie", tone: "text-[#1F6B4F] font-semibold" };
  if (diff === 0) return { text: "Par", tone: "text-[#475569] font-medium" };
  if (diff === 1) return { text: "Bogey", tone: "text-amber-700 font-medium" };
  if (diff === 2) return { text: "Double Bogey", tone: "text-rose-600 font-medium" };
  return { text: `+${diff} Over Par`, tone: "text-rose-600 font-medium" };
}

function scoreKey(userId: string, holeId: string): string {
  return `${userId}::${holeId}`;
}

function formatFormatLabel(fmt?: string): string {
  const f = String(fmt || "STROKE_PLAY").toUpperCase();
  if (f === "STABLEFORD") return "Stableford";
  if (f === "MATCH_PLAY") return "Match Play";
  if (f === "SCRAMBLE") return "Scramble";
  if (f === "BEST_BALL") return "Best Ball";
  return "Stroke Play";
}

export function TournamentMarkerScreen({ ctx }: { ctx: any }) {
  const {
    authenticatedPlayer,
    isUserLoggedIn,
    switchScreen,
    goBack,
    showToast,
    getInMemoryMobileToken,
    pendingMarkerCode,
    setPendingMarkerCode,
    setSelectedTournamentId,
  } = ctx;

  const prefilledName = useMemo(() => {
    if (!authenticatedPlayer) return "";
    const n = `${authenticatedPlayer.firstName || ""} ${authenticatedPlayer.lastName || ""}`.trim();
    return n ? `${n} — Official Marker` : "";
  }, [authenticatedPlayer]);

  const [view, setView] = useState<MarkerView>("entry");
  const [entryMode, setEntryMode] = useState<"code" | "qr">("code");
  const [codeInput, setCodeInput] = useState<string>(pendingMarkerCode || "");
  const [markerNameInput, setMarkerNameInput] = useState<string>(prefilledName);
  const [markerPhoneInput, setMarkerPhoneInput] = useState<string>(
    authenticatedPlayer?.phone || "",
  );
  const [joining, setJoining] = useState(false);
  const [entryError, setEntryError] = useState<string>("");

  // Active flight session
  const [session, setSession] = useState<MarkerSessionPayload | null>(null);
  const [scoresMap, setScoresMap] = useState<Record<string, LocalScoreDraft>>({});
  const [activeHoleNum, setActiveHoleNum] = useState<number>(1);
  const [expandedPlayers, setExpandedPlayers] = useState<Record<string, boolean>>({});
  const [isOnline, setIsOnline] = useState<boolean>(
    typeof navigator !== "undefined" ? navigator.onLine : true,
  );
  const [syncing, setSyncing] = useState(false);
  const [showGridSheet, setShowGridSheet] = useState(false);

  // Attestation state (Screen 4)
  const [playerConfirmations, setPlayerConfirmations] = useState<Record<string, boolean>>({});
  const [isSigned, setIsSigned] = useState(false);
  const [certifiedRules, setCertifiedRules] = useState(false);
  const [attesting, setAttesting] = useState(false);

  // QR Camera refs
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [cameraError, setCameraError] = useState<string>("");
  const holeStripRef = useRef<HTMLDivElement | null>(null);

  // Track online/offline status
  useEffect(() => {
    const onOnline = () => setIsOnline(true);
    const onOffline = () => setIsOnline(false);
    window.addEventListener("online", onOnline);
    window.addEventListener("offline", onOffline);
    return () => {
      window.removeEventListener("online", onOnline);
      window.removeEventListener("offline", onOffline);
    };
  }, []);

  // Hydrate name if auth changes
  useEffect(() => {
    if (!markerNameInput && prefilledName) {
      setMarkerNameInput(prefilledName);
    }
  }, [prefilledName]);

  // If navigated with a pendingMarkerCode (e.g. from Home Hub "Marker Duty" card), auto-join it
  useEffect(() => {
    if (!pendingMarkerCode) return;
    const code = String(pendingMarkerCode).trim();
    setCodeInput(code);
    setPendingMarkerCode?.(null);
    if (code) {
      void handleJoinFlight(code, prefilledName || undefined, authenticatedPlayer?.phone || undefined);
    }
  }, [pendingMarkerCode]);

  // Hydrate score map from session payload
  const hydrateSession = (payload: MarkerSessionPayload, jumpToOverview = true) => {
    setSession(payload);
    const nextMap: Record<string, LocalScoreDraft> = {};
    for (const s of payload.scores || []) {
      nextMap[scoreKey(s.userId, s.holeId)] = {
        strokes: s.strokes,
        putts: s.putts ?? null,
        fairway: (s.fairway as any) || null,
        penaltyStrokes: s.penaltyStrokes ?? null,
        holeStatus: (s.holeStatus as any) || null,
        dirty: false,
      };
    }

    // Merge any unsynced offline scores saved locally for this flight
    try {
      const saved = localStorage.getItem(`${MARKER_OFFLINE_PREFIX}${payload.group.id}`);
      if (saved) {
        const parsed = JSON.parse(saved) as Record<string, LocalScoreDraft>;
        for (const [k, v] of Object.entries(parsed)) {
          if (v?.dirty) nextMap[k] = v;
        }
      }
      if (payload.group.markerCode) {
        localStorage.setItem(MARKER_SESSION_STORAGE_KEY, payload.group.markerCode);
      }
    } catch {
      // ignore storage errors
    }

    setScoresMap(nextMap);
    setPlayerConfirmations(payload.group.markerPlayerVerifications || {});
    setIsSigned(Boolean(payload.group.markerSignature));
    setCertifiedRules(payload.group.markerStatus === "ATTESTED");

    // Determine next unscored hole to resume
    const holes = payload.holes || [];
    const players = payload.players || [];
    let resumeHole = 1;
    for (const h of holes) {
      const allScored =
        players.length > 0 &&
        players.every((p) => {
          const d = nextMap[scoreKey(p.userId, h.id)];
          return d && (d.strokes !== null || d.holeStatus === "WD" || d.holeStatus === "NR");
        });
      if (allScored) {
        resumeHole = Math.min(holes.length || 18, h.holeNumber + 1);
      } else {
        resumeHole = h.holeNumber;
        break;
      }
    }
    setActiveHoleNum(resumeHole);

    if (jumpToOverview) {
      setView(payload.group.markerStatus === "ATTESTED" ? "attested" : "overview");
    }
  };

  const handleJoinFlight = async (
    overrideCode?: string,
    overrideName?: string,
    overridePhone?: string,
  ) => {
    const rawCode = String(overrideCode ?? codeInput).trim();
    if (!rawCode) {
      setEntryError("Please enter your 6-character Flight Marker Code (e.g. MKR-4829).");
      return;
    }
    setEntryError("");
    setJoining(true);
    try {
      const token = getInMemoryMobileToken?.() || undefined;
      const payload = await joinMarkerFlight(
        {
          code: rawCode,
          markerName: (overrideName ?? markerNameInput).trim() || undefined,
          markerPhone: (overridePhone ?? markerPhoneInput).trim() || undefined,
        },
        token,
      );
      hydrateSession(payload, true);
    } catch (err: any) {
      setEntryError(err?.message || "Invalid marker code. Check with the Starter's Tent.");
    } finally {
      setJoining(false);
    }
  };

  // QR Camera scanning when entryMode === "qr" and view === "entry"
  useEffect(() => {
    if (view !== "entry" || entryMode !== "qr") return;
    let stream: MediaStream | null = null;
    let rafId = 0;
    let stopped = false;
    setCameraError("");

    const startCamera = async () => {
      try {
        if (!navigator.mediaDevices?.getUserMedia) {
          setCameraError("Camera access is not available on this device. Switch to Enter Code.");
          return;
        }
        stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: "environment" },
        });
        if (stopped) {
          stream.getTracks().forEach((t) => t.stop());
          return;
        }
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          await videoRef.current.play();
        }
        const jsQR = (await import("jsqr")).default;
        const tick = () => {
          if (stopped) return;
          const video = videoRef.current;
          const canvas = canvasRef.current;
          if (video && canvas && video.readyState === video.HAVE_ENOUGH_DATA) {
            canvas.width = video.videoWidth;
            canvas.height = video.videoHeight;
            const c = canvas.getContext("2d");
            if (c) {
              c.drawImage(video, 0, 0, canvas.width, canvas.height);
              const imgData = c.getImageData(0, 0, canvas.width, canvas.height);
              const qr = jsQR(imgData.data, imgData.width, imgData.height);
              if (qr?.data) {
                const raw = qr.data.replace(/^OPENCLUBOS_MARKER:/i, "").trim();
                if (raw) {
                  setCodeInput(raw);
                  setEntryMode("code");
                  showToast?.(`Scanned code ${raw}`, "success");
                  void handleJoinFlight(raw);
                  return;
                }
              }
            }
          }
          rafId = requestAnimationFrame(tick);
        };
        rafId = requestAnimationFrame(tick);
      } catch {
        setCameraError("Camera permission denied. Use the Enter Code tab instead.");
      }
    };

    void startCamera();
    return () => {
      stopped = true;
      if (rafId) cancelAnimationFrame(rafId);
      if (stream) stream.getTracks().forEach((t) => t.stop());
    };
  }, [view, entryMode]);

  // Derived flight stats
  const holes: MarkerSessionHole[] = session?.holes || [];
  const players: MarkerSessionPlayer[] = session?.players || [];
  const totalHoles = holes.length || 18;

  const activeHole = useMemo(
    () => holes.find((h) => h.holeNumber === activeHoleNum) || holes[0] || null,
    [holes, activeHoleNum],
  );

  const completedHoleNumbers = useMemo(() => {
    const done = new Set<number>();
    if (!players.length) return done;
    for (const h of holes) {
      const allScored = players.every((p) => {
        const d = scoresMap[scoreKey(p.userId, h.id)];
        return d && (d.strokes !== null || d.holeStatus === "WD" || d.holeStatus === "NR");
      });
      if (allScored) done.add(h.holeNumber);
    }
    return done;
  }, [holes, players, scoresMap]);

  const holesScoredCount = completedHoleNumbers.size;
  const progressPct = totalHoles > 0 ? Math.round((holesScoredCount / totalHoles) * 100) : 0;

  const getPlayerSummary = (player: MarkerSessionPlayer) => {
    let out = 0;
    let inScore = 0;
    let gross = 0;
    let parPlayed = 0;
    let holesPlayed = 0;
    let missingHole: number | null = null;
    let isWdOrNr = false;

    for (const h of holes) {
      const d = scoresMap[scoreKey(player.userId, h.id)];
      if (d?.holeStatus === "WD" || d?.holeStatus === "NR") {
        isWdOrNr = true;
      }
      if (d && d.strokes !== null) {
        gross += d.strokes;
        parPlayed += h.par;
        holesPlayed++;
        if (h.holeNumber <= 9) out += d.strokes;
        else inScore += d.strokes;
      } else if (missingHole === null) {
        missingHole = h.holeNumber;
      }
    }

    const toPar = holesPlayed > 0 ? gross - parPlayed : null;
    const net = holesPlayed > 0 ? Math.max(0, Math.round(gross - (player.handicap || 0))) : null;
    return { out, inScore, gross, net, toPar, holesPlayed, missingHole, isWdOrNr };
  };

  const missingEntries = useMemo(() => {
    const list: Array<{ playerName: string; firstName: string; holeNumber: number }> = [];
    for (const p of players) {
      const summary = getPlayerSummary(p);
      if (!summary.isWdOrNr && summary.missingHole !== null) {
        list.push({
          playerName: p.fullName,
          firstName: p.firstName || p.fullName.split(" ")[0] || p.fullName,
          holeNumber: summary.missingHole,
        });
      }
    }
    return list;
  }, [players, holes, scoresMap]);

  // Persist a single player's hole score (optimistic + offline-safe)
  const updatePlayerHoleScore = async (
    player: MarkerSessionPlayer,
    hole: MarkerSessionHole,
    patch: Partial<LocalScoreDraft>,
  ) => {
    if (!session?.group.markerCode) return;
    if (session.group.markerStatus === "ATTESTED") {
      showToast?.("This flight is already attested and locked.", "error");
      return;
    }

    const key = scoreKey(player.userId, hole.id);
    const prev = scoresMap[key] || {
      strokes: null,
      putts: null,
      fairway: null,
      penaltyStrokes: null,
      holeStatus: null,
    };
    const next: LocalScoreDraft = {
      ...prev,
      ...patch,
      dirty: true,
    };

    const updatedMap = { ...scoresMap, [key]: next };
    setScoresMap(updatedMap);

    // Save locally immediately for offline resilience
    try {
      localStorage.setItem(`${MARKER_OFFLINE_PREFIX}${session.group.id}`, JSON.stringify(updatedMap));
    } catch {
      // ignore
    }

    if (next.strokes === null && !next.holeStatus) return;

    setSyncing(true);
    try {
      const token = getInMemoryMobileToken?.() || undefined;
      await submitMarkerHoleScore(
        session.group.markerCode,
        {
          userId: player.userId,
          holeId: hole.id,
          strokes: next.strokes ?? hole.par,
          putts: next.putts,
          fairway: next.fairway,
          penaltyStrokes: next.penaltyStrokes,
          holeStatus: next.holeStatus,
        },
        token,
      );
      setScoresMap((curr) => {
        const synced = {
          ...curr,
          [key]: { ...(curr[key] || next), dirty: false },
        };
        try {
          localStorage.setItem(`${MARKER_OFFLINE_PREFIX}${session.group.id}`, JSON.stringify(synced));
        } catch {
          // ignore
        }
        return synced;
      });
    } catch {
      // Keep dirty flag so marker knows it's saved locally
    } finally {
      setSyncing(false);
    }
  };

  // Flush any dirty offline scores when connection returns
  useEffect(() => {
    if (!isOnline || !session?.group.markerCode) return;
    const dirtyEntries = Object.entries(scoresMap).filter(([, v]) => v?.dirty && v.strokes !== null);
    if (dirtyEntries.length === 0) return;

    const flush = async () => {
      setSyncing(true);
      const token = getInMemoryMobileToken?.() || undefined;
      for (const [k, v] of dirtyEntries) {
        const [userId, holeId] = k.split("::");
        if (!userId || !holeId || v.strokes === null) continue;
        try {
          await submitMarkerHoleScore(
            session.group.markerCode!,
            {
              userId,
              holeId,
              strokes: v.strokes,
              putts: v.putts,
              fairway: v.fairway,
              penaltyStrokes: v.penaltyStrokes,
              holeStatus: v.holeStatus,
            },
            token,
          );
          setScoresMap((curr) => ({
            ...curr,
            [k]: { ...curr[k], dirty: false },
          }));
        } catch {
          break;
        }
      }
      setSyncing(false);
    };
    void flush();
  }, [isOnline]);

  const handleRefreshSession = async () => {
    if (!session?.group.markerCode) return;
    setSyncing(true);
    try {
      const token = getInMemoryMobileToken?.() || undefined;
      const fresh = await getMarkerSession(session.group.markerCode, token);
      hydrateSession(fresh, false);
      showToast?.("Flight scores synced", "success");
    } catch {
      showToast?.("Could not sync right now — working offline", "error");
    } finally {
      setSyncing(false);
    }
  };

  const allPlayersConfirmed =
    players.length > 0 && players.every((p) => Boolean(playerConfirmations[p.userId]));
  const canAttest =
    missingEntries.length === 0 && allPlayersConfirmed && isSigned && certifiedRules && !attesting;

  const handleAttestAndLock = async () => {
    if (!session?.group.markerCode || !canAttest) return;
    setAttesting(true);
    try {
      const token = getInMemoryMobileToken?.() || undefined;
      const markerLabel =
        session.group.markerName || markerNameInput.trim() || "Official Marker";
      const updated = await attestMarkerFlight(
        session.group.markerCode,
        {
          markerName: markerLabel,
          signature: `${markerLabel} · Verified ${new Date().toISOString()}`,
          playerVerifications: playerConfirmations,
          certified: true,
        },
        token,
      );
      setSession(updated);
      try {
        localStorage.removeItem(`${MARKER_OFFLINE_PREFIX}${session.group.id}`);
      } catch {
        // ignore
      }
      setView("attested");
      showToast?.(`${session.group.name} officially attested!`, "success");
    } catch (err: any) {
      showToast?.(err?.message || "Failed to attest flight scores", "error");
    } finally {
      setAttesting(false);
    }
  };

  const dirtyCount = useMemo(
    () => Object.values(scoresMap).filter((v) => v?.dirty).length,
    [scoresMap],
  );

  const handleExitMarkerMode = () => {
    if (isUserLoggedIn) {
      switchScreen("hub");
    } else {
      goBack("login");
    }
  };

  const handleOpenLeaderboard = () => {
    if (session?.tournament?.id) {
      setSelectedTournamentId?.(session.tournament.id);
      switchScreen("leaderboard");
    }
  };

  // =========================================================================
  // SCREEN 1: MARKER ENTRY (UX Pilot: ff28998a-5a34-4f63-80d1-fc7f3d87ea1a)
  // =========================================================================
  if (view === "entry") {
    return (
      <div className="min-h-full bg-[#F6F4ED] text-[#12261F] flex flex-col font-sans">
        {/* Header */}
        <div className="px-5 pt-4 pb-3 flex items-center justify-between">
          <button
            type="button"
            onClick={handleExitMarkerMode}
            aria-label="Back"
            className="w-10 h-10 rounded-full bg-white border border-[#EAE6DC] flex items-center justify-center text-[#12261F] shadow-2xs active:scale-95 transition-transform cursor-pointer"
          >
            <ArrowLeft className="w-4.5 h-4.5" />
          </button>
          <h1 className="text-[16px] font-bold text-[#12261F] tracking-tight">
            Tournament Marker
          </h1>
          <div className="w-10" />
        </div>

        <div className="flex-1 px-5 pb-28 space-y-4 overflow-y-auto">
          {/* Dark Forest Hero Card */}
          <div className="rounded-[22px] bg-[#0E3B2C] p-5 text-white shadow-sm">
            <div className="w-10 h-10 rounded-xl bg-[#C5F15B] text-[#0E3B2C] flex items-center justify-center">
              <ClipboardCheck className="w-5 h-5" />
            </div>
            <h2 className="text-[20px] font-bold mt-3.5 leading-tight tracking-tight">
              Official Flight Scoring
            </h2>
            <p className="text-[13px] text-white/80 mt-1.5 leading-relaxed">
              Enter the 6-character Flight Marker Code from the Starter&apos;s Tent or scan your
              flight QR card.
            </p>
          </div>

          {/* Segmented Toggle: Enter Code | Scan QR */}
          <div className="bg-white rounded-full p-1 border border-[#EAE6DC] grid grid-cols-2 gap-1">
            <button
              type="button"
              onClick={() => setEntryMode("code")}
              className={`h-10 rounded-full text-[13px] font-semibold transition-all cursor-pointer ${
                entryMode === "code"
                  ? "bg-[#0E3B2C] text-white shadow-xs"
                  : "text-[#6E7B74] hover:text-[#12261F]"
              }`}
            >
              Enter Code
            </button>
            <button
              type="button"
              onClick={() => setEntryMode("qr")}
              className={`h-10 rounded-full text-[13px] font-semibold inline-flex items-center justify-center gap-1.5 transition-all cursor-pointer ${
                entryMode === "qr"
                  ? "bg-[#0E3B2C] text-white shadow-xs"
                  : "text-[#6E7B74] hover:text-[#12261F]"
              }`}
            >
              <QrCode className="w-3.5 h-3.5" />
              <span>Scan QR</span>
            </button>
          </div>

          {entryMode === "code" ? (
            <div className="bg-white rounded-[20px] border border-[#EAE6DC] p-5 space-y-4">
              {/* Flight Marker Code */}
              <div>
                <label className="block text-center text-[10.5px] font-bold uppercase tracking-[0.12em] text-[#6E7B74] mb-2">
                  FLIGHT MARKER CODE
                </label>
                <input
                  value={codeInput}
                  onChange={(e) => {
                    setCodeInput(e.target.value.toUpperCase());
                    if (entryError) setEntryError("");
                  }}
                  placeholder="MKR-4829"
                  maxLength={12}
                  className="w-full h-14 rounded-2xl bg-[#F0EDE4] border border-transparent focus:border-[#0E3B2C] focus:bg-white text-center text-[20px] font-bold tracking-[0.22em] text-[#12261F] placeholder:text-[#9CA7A1] outline-none transition-all uppercase tabular-nums"
                />
              </div>

              {/* Marker Full Name */}
              <div>
                <label className="block text-[12.5px] font-semibold text-[#12261F] mb-1.5">
                  Marker full name
                </label>
                <input
                  value={markerNameInput}
                  onChange={(e) => setMarkerNameInput(e.target.value)}
                  placeholder="Chidi Okafor — Official Marker"
                  className="w-full h-11 px-3.5 rounded-xl bg-[#F0EDE4] border border-transparent focus:border-[#0E3B2C] focus:bg-white text-[13.5px] font-medium text-[#12261F] placeholder:text-[#8E9B94] outline-none transition-all"
                />
                <p className="text-[11px] text-[#6E7B74] mt-1">
                  {prefilledName ? "Prefilled from your account" : "Shown on official flight scorecards"}
                </p>
              </div>

              {/* Phone Number Optional */}
              <div>
                <label className="block text-[12.5px] font-semibold text-[#12261F] mb-1.5">
                  Phone number <span className="font-normal text-[#6E7B74]">· optional</span>
                </label>
                <input
                  type="tel"
                  value={markerPhoneInput}
                  onChange={(e) => setMarkerPhoneInput(e.target.value)}
                  placeholder="+234 803 000 0000"
                  className="w-full h-11 px-3.5 rounded-xl bg-[#F0EDE4] border border-transparent focus:border-[#0E3B2C] focus:bg-white text-[13.5px] font-medium text-[#12261F] placeholder:text-[#8E9B94] outline-none transition-all"
                />
                <p className="text-[11px] text-[#6E7B74] mt-1">
                  Used by the Tournament Committee to reach you
                </p>
              </div>

              {entryError && (
                <div className="rounded-xl bg-rose-50 border border-rose-200 px-3.5 py-2.5 text-[12px] font-medium text-rose-700 flex items-start gap-2">
                  <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>{entryError}</span>
                </div>
              )}
            </div>
          ) : (
            <div className="bg-white rounded-[20px] border border-[#EAE6DC] p-5 space-y-3 text-center">
              <div className="relative aspect-square max-h-64 mx-auto rounded-2xl bg-[#0E3B2C] overflow-hidden flex items-center justify-center">
                <video
                  ref={videoRef}
                  playsInline
                  muted
                  className="w-full h-full object-cover"
                />
                <canvas ref={canvasRef} className="hidden" />
                {/* Lime corner brackets */}
                <div className="pointer-events-none absolute inset-6">
                  <span className="absolute top-0 left-0 w-7 h-7 border-t-[3px] border-l-[3px] border-[#C5F15B] rounded-tl-lg" />
                  <span className="absolute top-0 right-0 w-7 h-7 border-t-[3px] border-r-[3px] border-[#C5F15B] rounded-tr-lg" />
                  <span className="absolute bottom-0 left-0 w-7 h-7 border-b-[3px] border-l-[3px] border-[#C5F15B] rounded-bl-lg" />
                  <span className="absolute bottom-0 right-0 w-7 h-7 border-b-[3px] border-r-[3px] border-[#C5F15B] rounded-br-lg" />
                </div>
                {cameraError && (
                  <div className="absolute inset-0 bg-[#0E3B2C]/90 p-5 flex flex-col items-center justify-center text-white">
                    <Camera className="w-8 h-8 text-[#C5F15B] mb-2" />
                    <p className="text-[12.5px] text-white/85 leading-relaxed">{cameraError}</p>
                  </div>
                )}
              </div>
              <p className="text-[12.5px] font-medium text-[#6E7B74]">
                Point camera at Flight Marker QR Card
              </p>
            </div>
          )}
        </div>

        {/* Sticky Bottom CTA */}
        <div className="sticky bottom-0 px-5 py-4 bg-[#F6F4ED]/95 backdrop-blur-md border-t border-[#EAE6DC]">
          <button
            type="button"
            disabled={joining || !codeInput.trim()}
            onClick={() => handleJoinFlight()}
            className="w-full h-12 rounded-full bg-[#0E3B2C] hover:bg-[#164A38] text-white text-[14px] font-bold inline-flex items-center justify-center gap-2 shadow-sm active:scale-[0.99] transition-all cursor-pointer disabled:opacity-50"
          >
            {joining ? (
              <Loader2 className="w-4 h-4 animate-spin text-[#C5F15B]" />
            ) : (
              <>
                <span>Start Scoring Flight</span>
                <ArrowRight className="w-4 h-4 text-[#C5F15B]" />
              </>
            )}
          </button>
        </div>
      </div>
    );
  }

  if (!session) return null;

  // =========================================================================
  // SCREEN 2: MARKER FLIGHT OVERVIEW (UX Pilot: 46e73e24-4758-4dcd-ae61-57743e3e5375)
  // =========================================================================
  if (view === "overview") {
    const teeLabel = session.group.startTime ? formatTeeTime(session.group.startTime) : "TBD";
    const resumeText =
      holesScoredCount === 0
        ? "Ready to tee off · Hole 1"
        : holesScoredCount >= totalHoles
          ? `All ${totalHoles} holes scored · Ready to attest`
          : `Resuming at Hole ${activeHoleNum} · ${holesScoredCount} ${
              holesScoredCount === 1 ? "hole" : "holes"
            } already synced`;

    return (
      <div className="min-h-full bg-[#F6F4ED] text-[#12261F] flex flex-col font-sans">
        {/* Header */}
        <div className="px-5 pt-4 pb-3 flex items-center justify-between gap-2.5">
          <button
            type="button"
            onClick={() => setView("entry")}
            aria-label="Back to marker entry"
            className="w-10 h-10 rounded-full bg-white border border-[#EAE6DC] flex items-center justify-center text-[#12261F] shrink-0 cursor-pointer"
          >
            <ArrowLeft className="w-4.5 h-4.5" />
          </button>
          <div className="flex-1 min-w-0">
            <h1 className="text-[14.5px] font-bold text-[#12261F] truncate leading-tight">
              {session.tournament.name}
            </h1>
            <p className="text-[11.5px] text-[#6E7B74]">Marker overview</p>
          </div>
          <button
            type="button"
            onClick={handleRefreshSession}
            className={`px-3 py-1.5 rounded-full text-[11px] font-bold inline-flex items-center gap-1.5 shrink-0 cursor-pointer ${
              isOnline
                ? "bg-[#C5F15B] text-[#0E3B2C]"
                : "bg-amber-100 text-amber-800 border border-amber-300"
            }`}
          >
            <span
              className={`w-1.5 h-1.5 rounded-full ${
                isOnline ? "bg-[#0E3B2C]" : "bg-amber-600"
              }`}
            />
            <span>{isOnline ? "Online" : "Offline"}</span>
          </button>
        </div>

        <div className="flex-1 px-5 pb-28 space-y-5 overflow-y-auto">
          {/* Dark Forest Flight Summary Hero Card */}
          <div className="rounded-[22px] bg-[#0E3B2C] p-5 text-white shadow-sm">
            <div className="flex flex-wrap items-center gap-2">
              <span className="px-2.5 py-1 rounded-full bg-[#C5F15B] text-[#0E3B2C] text-[10.5px] font-extrabold uppercase tracking-wider">
                ROUND {session.group.day}
              </span>
              <span className="px-2.5 py-1 rounded-full bg-white/15 text-white text-[10.5px] font-bold uppercase tracking-wider">
                {session.group.name} · {teeLabel}
              </span>
            </div>

            <h2 className="text-[19px] font-bold mt-3.5 leading-snug">
              {session.tournament.courseName}
            </h2>
            <p className="text-[12.5px] text-white/75 mt-0.5">
              {session.tournament.teeName} · Par {session.tournament.coursePar}
            </p>

            {/* Progress Bar */}
            <div className="mt-4">
              <div className="flex items-center justify-between text-[12px]">
                <span className="text-white/75">Holes scored</span>
                <span className="font-bold text-white tabular-nums">
                  {holesScoredCount} / {totalHoles}
                </span>
              </div>
              <div className="mt-1.5 h-2 rounded-full bg-white/15 overflow-hidden">
                <div
                  className="h-full rounded-full bg-[#C5F15B] transition-all duration-300"
                  style={{ width: `${progressPct}%` }}
                />
              </div>
              <p className="text-[11.5px] text-white/70 mt-2">{resumeText}</p>
            </div>
          </div>

          {/* Players in This Flight */}
          <div className="space-y-2.5">
            <p className="text-[10.5px] font-bold uppercase tracking-[0.12em] text-[#6E7B74] px-0.5">
              PLAYERS IN THIS FLIGHT
            </p>
            <div className="space-y-2">
              {players.map((p) => {
                const summary = getPlayerSummary(p);
                return (
                  <div
                    key={p.userId}
                    className="bg-white rounded-[18px] border border-[#EAE6DC] px-3.5 py-3 flex items-center justify-between gap-3"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="w-10 h-10 rounded-full bg-[#F0EDE4] text-[#0E3B2C] text-[12px] font-bold flex items-center justify-center shrink-0">
                        {getInitials(p.fullName)}
                      </div>
                      <div className="min-w-0">
                        <p className="text-[14px] font-bold text-[#12261F] truncate">
                          {p.fullName}
                        </p>
                        <div className="flex items-center gap-2 mt-0.5">
                          <span className="px-2 py-0.5 rounded-full bg-[#F0EDE4] text-[#12261F] text-[10.5px] font-semibold">
                            {p.division}
                          </span>
                          <span className="text-[11px] text-[#6E7B74] tabular-nums">
                            HCP {Number(p.handicap || 0).toFixed(1)}
                          </span>
                        </div>
                      </div>
                    </div>
                    <span className="min-w-[40px] h-8 px-2.5 rounded-xl bg-[#F0EDE4] text-[#12261F] text-[13px] font-bold inline-flex items-center justify-center tabular-nums shrink-0">
                      {formatToPar(summary.toPar)}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>
        </div>

        {/* Sticky Bottom Lime CTA */}
        <div className="sticky bottom-0 px-5 py-4 bg-[#F6F4ED]/95 backdrop-blur-md border-t border-[#EAE6DC]">
          <button
            type="button"
            onClick={() => setView(holesScoredCount >= totalHoles ? "attest" : "scoring")}
            className="w-full h-12 rounded-full bg-[#C5F15B] hover:bg-[#B8E64C] text-[#0E3B2C] text-[14.5px] font-bold inline-flex items-center justify-center gap-2 shadow-sm active:scale-[0.99] transition-all cursor-pointer"
          >
            <span>
              {holesScoredCount === 0
                ? "Start Hole 1"
                : holesScoredCount >= totalHoles
                  ? "Review & Attest"
                  : `Resume Hole ${activeHoleNum}`}
            </span>
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>
      </div>
    );
  }

  // =========================================================================
  // SCREEN 3: MARKER SCORING (UX Pilot: a498b55e-47ad-4a55-875a-fda2422d1494)
  // =========================================================================
  if (view === "scoring" && activeHole) {
    const isLastHole = activeHoleNum >= totalHoles;

    return (
      <div className="min-h-full bg-[#F6F4ED] text-[#12261F] flex flex-col font-sans">
        {/* Header */}
        <div className="px-4 pt-4 pb-2.5 flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={() => setView("overview")}
            aria-label="Flight overview"
            className="w-10 h-10 rounded-full bg-white border border-[#EAE6DC] flex items-center justify-center text-[#12261F] shrink-0 cursor-pointer"
          >
            <ArrowLeft className="w-4.5 h-4.5" />
          </button>

          <div className="text-center min-w-0">
            <h1 className="text-[14.5px] font-bold text-[#12261F] truncate leading-tight">
              {session.group.name} · Round {session.group.day}
            </h1>
            <p className="text-[11px] font-medium text-[#1F6B4F] inline-flex items-center justify-center gap-1 mt-0.5">
              {syncing ? (
                <>
                  <RefreshCw className="w-2.5 h-2.5 animate-spin" />
                  <span>Syncing...</span>
                </>
              ) : !isOnline || dirtyCount > 0 ? (
                <span className="text-amber-700 inline-flex items-center gap-1">
                  <WifiOff className="w-2.5 h-2.5" />
                  Saved locally ({dirtyCount})
                </span>
              ) : (
                <>
                  <span className="w-1.5 h-1.5 rounded-full bg-[#009A60]" />
                  <span>Synced</span>
                </>
              )}
            </p>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={() => setShowGridSheet(true)}
              aria-label="Scorecard grid"
              className="w-9 h-9 rounded-full bg-white border border-[#EAE6DC] flex items-center justify-center text-[#12261F] cursor-pointer"
            >
              <Grid2x2 className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={handleOpenLeaderboard}
              aria-label="Live leaderboard"
              className="w-9 h-9 rounded-full bg-white border border-[#EAE6DC] flex items-center justify-center text-[#12261F] cursor-pointer"
            >
              <BarChart3 className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Horizontal Hole Selector Strip (1–18) */}
        <div
          ref={holeStripRef}
          className="px-4 py-2 flex items-center gap-1.5 overflow-x-auto scrollbar-hide no-scrollbar"
        >
          {holes.map((h) => {
            const isActive = h.holeNumber === activeHoleNum;
            const isDone = completedHoleNumbers.has(h.holeNumber);
            return (
              <button
                key={h.id}
                type="button"
                onClick={() => setActiveHoleNum(h.holeNumber)}
                className={`h-9 min-w-[36px] px-2.5 rounded-full text-[12.5px] font-bold inline-flex items-center justify-center gap-1 shrink-0 transition-all tabular-nums cursor-pointer ${
                  isActive
                    ? "bg-[#0E3B2C] text-white shadow-xs"
                    : isDone
                      ? "bg-[#C5F15B] text-[#0E3B2C]"
                      : "bg-white border border-[#EAE6DC] text-[#12261F]"
                }`}
              >
                {isDone && !isActive && <Check className="w-3 h-3 stroke-[2.75]" />}
                <span>{h.holeNumber}</span>
              </button>
            );
          })}
        </div>

        <div className="flex-1 px-4 pb-28 pt-1.5 space-y-3 overflow-y-auto">
          {/* Active Hole Banner Card */}
          <div className="rounded-[20px] bg-[#0E3B2C] px-4 py-3.5 text-white flex items-center justify-between gap-3">
            <div>
              <h2 className="text-[20px] font-extrabold leading-tight tracking-tight">
                HOLE {activeHole.holeNumber}
              </h2>
              <p className="text-[12px] text-white/75 mt-0.5 tabular-nums">
                Par {activeHole.par} · SI {activeHole.strokeIndex} · {activeHole.yardage} yds
              </p>
            </div>
            <span className="px-3 py-1 rounded-full bg-[#C5F15B] text-[#0E3B2C] text-[11px] font-bold shrink-0">
              {formatFormatLabel(session.tournament.format)}
            </span>
          </div>

          {/* Stacked Player Scoring Cards */}
          <div className="space-y-2.5">
            {players.map((p) => {
              const key = scoreKey(p.userId, activeHole.id);
              const draft = scoresMap[key] || {
                strokes: null,
                putts: null,
                fairway: null,
                penaltyStrokes: null,
                holeStatus: null,
              };
              const summary = getPlayerSummary(p);
              const rel = relativeScoreLabel(draft.strokes, activeHole.par, draft.holeStatus);
              const isExpanded = Boolean(expandedPlayers[p.userId]);

              const handleDecrement = () => {
                const nextStrokes =
                  draft.strokes === null ? Math.max(1, activeHole.par - 1) : Math.max(1, draft.strokes - 1);
                void updatePlayerHoleScore(p, activeHole, { strokes: nextStrokes, holeStatus: null });
              };

              const handleIncrement = () => {
                const nextStrokes =
                  draft.strokes === null ? activeHole.par : Math.min(20, draft.strokes + 1);
                void updatePlayerHoleScore(p, activeHole, { strokes: nextStrokes, holeStatus: null });
              };

              const handleTapPar = () => {
                if (draft.strokes === null) {
                  void updatePlayerHoleScore(p, activeHole, { strokes: activeHole.par, holeStatus: null });
                }
              };

              return (
                <div
                  key={p.userId}
                  className="bg-white rounded-[18px] border border-[#EAE6DC] overflow-hidden"
                >
                  {/* Main Scoring Row */}
                  <div className="px-3.5 py-3 flex items-center justify-between gap-2.5">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <div className="w-10 h-10 rounded-full bg-[#F0EDE4] text-[#0E3B2C] text-[12px] font-bold flex items-center justify-center shrink-0">
                        {getInitials(p.fullName)}
                      </div>
                      <div className="min-w-0">
                        <p className="text-[13.5px] font-bold text-[#12261F] truncate leading-snug">
                          {p.fullName}
                        </p>
                        <p className="text-[11px] text-[#6E7B74] tabular-nums truncate">
                          HCP {Math.round(p.handicap || 0)} · Total {formatToPar(summary.toPar)}
                        </p>
                        <p className={`text-[11px] mt-0.5 ${rel.tone}`}>{rel.text}</p>
                      </div>
                    </div>

                    {/* Thumb Stepper */}
                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={handleDecrement}
                        aria-label={`Decrease score for ${p.fullName}`}
                        className="w-10 h-10 rounded-full bg-[#F0EDE4] hover:bg-[#E5E1D5] text-[#12261F] flex items-center justify-center active:scale-95 transition-transform cursor-pointer"
                      >
                        <Minus className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={handleTapPar}
                        title="Tap to fill Par"
                        className="w-9 text-center text-[22px] font-extrabold text-[#12261F] tabular-nums cursor-pointer"
                      >
                        {draft.strokes !== null ? draft.strokes : "–"}
                      </button>
                      <button
                        type="button"
                        onClick={handleIncrement}
                        aria-label={`Increase score for ${p.fullName}`}
                        className="w-10 h-10 rounded-full bg-[#0E3B2C] hover:bg-[#164A38] text-[#C5F15B] flex items-center justify-center active:scale-95 transition-transform cursor-pointer"
                      >
                        <Plus className="w-4 h-4" />
                      </button>
                    </div>
                  </div>

                  {/* Accordion Trigger: Hole details */}
                  <button
                    type="button"
                    onClick={() =>
                      setExpandedPlayers((prev) => ({ ...prev, [p.userId]: !prev[p.userId] }))
                    }
                    className="w-full px-3.5 py-2 border-t border-[#F1EFE8] flex items-center justify-between text-[11.5px] font-semibold text-[#6E7B74] hover:text-[#12261F] cursor-pointer"
                  >
                    <span>
                      Hole details
                      {draft.putts !== null ? ` · ${draft.putts} putts` : ""}
                      {draft.penaltyStrokes ? ` · +${draft.penaltyStrokes} pen` : ""}
                      {draft.holeStatus ? ` · ${draft.holeStatus}` : ""}
                    </span>
                    {isExpanded ? (
                      <ChevronUp className="w-3.5 h-3.5" />
                    ) : (
                      <ChevronDown className="w-3.5 h-3.5" />
                    )}
                  </button>

                  {/* Expanded Hole Details Drawer */}
                  {isExpanded && (
                    <div className="px-3.5 pb-3.5 pt-2 border-t border-[#F1EFE8] bg-[#FAF9F5] space-y-3">
                      {/* PUTTS */}
                      <div>
                        <p className="text-[10px] font-bold uppercase tracking-[0.1em] text-[#6E7B74] mb-1.5">
                          PUTTS
                        </p>
                        <div className="flex flex-wrap gap-1.5">
                          {[0, 1, 2, 3, 4].map((val) => {
                            const active = draft.putts === val;
                            return (
                              <button
                                key={val}
                                type="button"
                                onClick={() =>
                                  void updatePlayerHoleScore(p, activeHole, {
                                    strokes: draft.strokes ?? activeHole.par,
                                    putts: active ? null : val,
                                  })
                                }
                                className={`h-8 min-w-[38px] px-2.5 rounded-xl text-[12px] font-bold transition-colors cursor-pointer ${
                                  active
                                    ? "bg-[#0E3B2C] text-[#C5F15B]"
                                    : "bg-[#F0EDE4] text-[#12261F]"
                                }`}
                              >
                                {val === 4 ? "4+" : val}
                              </button>
                            );
                          })}
                        </div>
                      </div>

                      {/* FAIRWAY & PENALTY ROW */}
                      <div className="grid grid-cols-2 gap-3">
                        <div>
                          <p className="text-[10px] font-bold uppercase tracking-[0.1em] text-[#6E7B74] mb-1.5">
                            FAIRWAY
                          </p>
                          <div className="flex gap-1.5">
                            {(
                              [
                                { id: "LEFT", label: "←" },
                                { id: "HIT", label: "✓" },
                                { id: "RIGHT", label: "→" },
                              ] as const
                            ).map((fw) => {
                              const active = draft.fairway === fw.id;
                              return (
                                <button
                                  key={fw.id}
                                  type="button"
                                  onClick={() =>
                                    void updatePlayerHoleScore(p, activeHole, {
                                      strokes: draft.strokes ?? activeHole.par,
                                      fairway: active ? null : fw.id,
                                    })
                                  }
                                  className={`h-8 flex-1 rounded-xl text-[13px] font-bold transition-colors cursor-pointer ${
                                    active
                                      ? "bg-[#0E3B2C] text-[#C5F15B]"
                                      : "bg-[#F0EDE4] text-[#12261F]"
                                  }`}
                                >
                                  {fw.label}
                                </button>
                              );
                            })}
                          </div>
                        </div>

                        <div>
                          <p className="text-[10px] font-bold uppercase tracking-[0.1em] text-[#6E7B74] mb-1.5">
                            PENALTY
                          </p>
                          <div className="flex gap-1.5">
                            {[1, 2].map((pen) => {
                              const active = draft.penaltyStrokes === pen;
                              return (
                                <button
                                  key={pen}
                                  type="button"
                                  onClick={() =>
                                    void updatePlayerHoleScore(p, activeHole, {
                                      strokes: draft.strokes ?? activeHole.par + pen,
                                      penaltyStrokes: active ? null : pen,
                                    })
                                  }
                                  className={`h-8 flex-1 rounded-xl text-[12px] font-bold transition-colors cursor-pointer ${
                                    active
                                      ? "bg-rose-600 text-white"
                                      : "bg-[#F0EDE4] text-[#12261F]"
                                  }`}
                                >
                                  +{pen}
                                </button>
                              );
                            })}
                          </div>
                        </div>
                      </div>

                      {/* WITHDRAW / NO RETURN */}
                      <div>
                        <p className="text-[10px] font-bold uppercase tracking-[0.1em] text-[#6E7B74] mb-1.5">
                          WITHDRAW / NO RETURN
                        </p>
                        <div className="flex gap-1.5">
                          {(["WD", "NR"] as const).map((st) => {
                            const active = draft.holeStatus === st;
                            return (
                              <button
                                key={st}
                                type="button"
                                onClick={() =>
                                  void updatePlayerHoleScore(p, activeHole, {
                                    strokes: draft.strokes ?? activeHole.par,
                                    holeStatus: active ? null : st,
                                  })
                                }
                                className={`h-8 px-3.5 rounded-xl text-[12px] font-bold transition-colors cursor-pointer ${
                                  active
                                    ? "bg-rose-600 text-white"
                                    : "bg-[#F0EDE4] text-[#12261F]"
                                }`}
                              >
                                {st}
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>

        {/* Sticky Bottom Navigation Bar */}
        <div className="sticky bottom-0 px-4 py-3.5 bg-[#F6F4ED]/95 backdrop-blur-md border-t border-[#EAE6DC] flex items-center justify-between gap-2">
          <button
            type="button"
            disabled={activeHoleNum <= 1}
            onClick={() => setActiveHoleNum((n) => Math.max(1, n - 1))}
            className="h-11 px-4 rounded-full bg-white border border-[#EAE6DC] text-[#12261F] text-[13px] font-bold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-40"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Prev</span>
          </button>

          <span className="text-[12.5px] font-bold text-[#6E7B74] tabular-nums">
            {activeHoleNum} / {totalHoles}
          </span>

          {isLastHole ? (
            <button
              type="button"
              onClick={() => setView("attest")}
              className="h-11 px-5 rounded-full bg-[#C5F15B] hover:bg-[#B8E64C] text-[#0E3B2C] text-[13px] font-bold inline-flex items-center gap-1.5 shadow-xs cursor-pointer"
            >
              <span>Review &amp; Attest</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          ) : (
            <button
              type="button"
              onClick={() => setActiveHoleNum((n) => Math.min(totalHoles, n + 1))}
              className="h-11 px-5 rounded-full bg-[#0E3B2C] hover:bg-[#164A38] text-white text-[13px] font-bold inline-flex items-center gap-1.5 shadow-xs cursor-pointer"
            >
              <span>Save &amp; Next</span>
              <ArrowRight className="w-3.5 h-3.5 text-[#C5F15B]" />
            </button>
          )}
        </div>

        {/* Full 18-Hole Scorecard Grid Bottom Sheet */}
        {showGridSheet && (
          <div
            className="fixed inset-0 z-50 bg-[#0E3B2C]/50 backdrop-blur-xs flex items-end justify-center"
            onClick={() => setShowGridSheet(false)}
          >
            <div
              className="w-full max-w-[430px] max-h-[80vh] rounded-t-[26px] bg-[#FFFDF7] border-t border-[#EAE6DC] p-5 flex flex-col"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-center justify-between mb-3">
                <div>
                  <h3 className="text-[16px] font-bold text-[#12261F]">
                    {session.group.name} · 18-Hole Grid
                  </h3>
                  <p className="text-[11.5px] text-[#6E7B74]">Tap any hole to jump directly</p>
                </div>
                <button
                  type="button"
                  onClick={() => setShowGridSheet(false)}
                  className="w-8 h-8 rounded-full bg-[#F0EDE4] flex items-center justify-center text-[#12261F] cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <div className="overflow-auto flex-1">
                <table className="w-full text-[11.5px] tabular-nums">
                  <thead>
                    <tr className="text-[#6E7B74] border-b border-[#EAE6DC]">
                      <th className="py-2 text-left font-bold">Hole</th>
                      <th className="py-2 text-center font-bold">Par</th>
                      {players.map((p) => (
                        <th key={p.userId} className="py-2 text-center font-bold">
                          {getInitials(p.fullName)}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#F1EFE8]">
                    {holes.map((h) => (
                      <tr
                        key={h.id}
                        onClick={() => {
                          setActiveHoleNum(h.holeNumber);
                          setShowGridSheet(false);
                        }}
                        className={`cursor-pointer ${
                          h.holeNumber === activeHoleNum ? "bg-[#EDF7F1]" : "hover:bg-[#F6F4ED]"
                        }`}
                      >
                        <td className="py-2 font-bold text-[#12261F]">H{h.holeNumber}</td>
                        <td className="py-2 text-center text-[#6E7B74]">{h.par}</td>
                        {players.map((p) => {
                          const sc = scoresMap[scoreKey(p.userId, h.id)];
                          return (
                            <td key={p.userId} className="py-2 text-center font-bold text-[#12261F]">
                              {sc?.holeStatus || (sc?.strokes !== null && sc?.strokes !== undefined ? sc.strokes : "–")}
                            </td>
                          );
                        })}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}
      </div>
    );
  }

  // =========================================================================
  // SCREEN 4: MARKER ATTESTATION (UX Pilot: c338911a-dce6-4621-aeed-8b9c7f1252af)
  // =========================================================================
  if (view === "attest") {
    const markerDisplay =
      session.group.markerName || markerNameInput.trim() || "Official Marker";

    return (
      <div className="min-h-full bg-[#F6F4ED] text-[#12261F] flex flex-col font-sans">
        {/* Header */}
        <div className="px-5 pt-4 pb-3 flex items-center gap-3">
          <button
            type="button"
            onClick={() => {
              setActiveHoleNum(totalHoles);
              setView("scoring");
            }}
            aria-label="Back to Hole 18"
            className="w-10 h-10 rounded-full bg-white border border-[#EAE6DC] flex items-center justify-center text-[#12261F] shrink-0 cursor-pointer"
          >
            <ArrowLeft className="w-4.5 h-4.5" />
          </button>
          <div className="min-w-0">
            <p className="text-[11px] font-medium text-[#6E7B74]">Back to Hole {totalHoles}</p>
            <h1 className="text-[16px] font-bold text-[#12261F] truncate">
              Review &amp; Attest {session.group.name}
            </h1>
          </div>
        </div>

        <div className="flex-1 px-5 pb-32 space-y-4 overflow-y-auto">
          {/* Flight Summary Scorecard Table Card */}
          <div className="bg-white rounded-[20px] border border-[#EAE6DC] overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left tabular-nums">
                <thead>
                  <tr className="border-b border-[#EAE6DC] text-[10px] font-bold uppercase tracking-wider text-[#6E7B74]">
                    <th className="px-3.5 py-3">PLAYER</th>
                    <th className="px-2 py-3 text-center">OUT</th>
                    <th className="px-2 py-3 text-center">IN</th>
                    <th className="px-2 py-3 text-center">GROSS</th>
                    <th className="px-2 py-3 text-center">NET</th>
                    <th className="px-3 py-3 text-right">TO PAR</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#F1EFE8] text-[12.5px]">
                  {players.map((p) => {
                    const s = getPlayerSummary(p);
                    return (
                      <tr
                        key={p.userId}
                        onClick={() => {
                          if (s.missingHole) {
                            setActiveHoleNum(s.missingHole);
                            setView("scoring");
                          }
                        }}
                        className={s.missingHole ? "cursor-pointer hover:bg-amber-50/40" : ""}
                      >
                        <td className="px-3.5 py-3">
                          <p className="font-bold text-[#12261F] leading-tight truncate max-w-[115px]">
                            {p.fullName}
                          </p>
                          <p className="text-[10.5px] text-[#6E7B74]">
                            HCP {Math.round(p.handicap || 0)}
                          </p>
                        </td>
                        <td className="px-2 py-3 text-center text-[#6E7B74]">
                          {s.out > 0 ? s.out : "—"}
                        </td>
                        <td className="px-2 py-3 text-center text-[#6E7B74]">
                          {s.inScore > 0 ? s.inScore : "—"}
                        </td>
                        <td className="px-2 py-3 text-center font-bold text-[#12261F]">
                          {s.gross > 0 ? s.gross : "—"}
                        </td>
                        <td className="px-2 py-3 text-center text-[#6E7B74]">
                          {s.net !== null ? s.net : "—"}
                        </td>
                        <td className="px-3 py-3 text-right font-bold text-[#12261F]">
                          {formatToPar(s.toPar)}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {/* Missing Hole Alert Row */}
            {missingEntries.length > 0 && (
              <button
                type="button"
                onClick={() => {
                  setActiveHoleNum(missingEntries[0].holeNumber);
                  setView("scoring");
                }}
                className="w-full px-3.5 py-2.5 bg-amber-50 border-t border-amber-200/80 flex items-center gap-2 text-left text-[12px] font-semibold text-amber-800 cursor-pointer"
              >
                <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0" />
                <span>
                  Hole {missingEntries[0].holeNumber} missing for {missingEntries[0].firstName} —
                  tap to fix
                </span>
              </button>
            )}
          </div>

          {/* Player Verification Card */}
          <div className="bg-white rounded-[20px] border border-[#EAE6DC] p-4">
            <p className="text-[10.5px] font-bold uppercase tracking-[0.12em] text-[#6E7B74] mb-2">
              PLAYER VERIFICATION
            </p>
            <div className="divide-y divide-[#F1EFE8]">
              {players.map((p) => {
                const s = getPlayerSummary(p);
                const checked = Boolean(playerConfirmations[p.userId]);
                return (
                  <label
                    key={p.userId}
                    className="py-2.5 flex items-center gap-3 cursor-pointer select-none"
                  >
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={(e) =>
                        setPlayerConfirmations((prev) => ({
                          ...prev,
                          [p.userId]: e.target.checked,
                        }))
                      }
                      className="w-4.5 h-4.5 rounded border-[#CBD5E1] accent-[#0E3B2C] cursor-pointer"
                    />
                    <span className="text-[13px] text-[#12261F]">
                      <strong className="font-bold">{p.fullName}</strong>{" "}
                      <span className="text-[#6E7B74]">
                        confirmed · Gross {s.gross > 0 ? s.gross : "—"}
                      </span>
                    </span>
                  </label>
                );
              })}
            </div>
          </div>

          {/* Digital Marker Signature Card */}
          <div className="bg-white rounded-[20px] border border-[#EAE6DC] p-4 space-y-3">
            <p className="text-[10.5px] font-bold uppercase tracking-[0.12em] text-[#6E7B74]">
              DIGITAL MARKER SIGNATURE
            </p>
            <button
              type="button"
              onClick={() => setIsSigned((v) => !v)}
              className={`w-full py-5 px-4 rounded-xl border border-dashed flex flex-col items-center justify-center gap-1.5 transition-colors cursor-pointer ${
                isSigned
                  ? "bg-[#EDF7F1] border-[#0E3B2C] text-[#0E3B2C]"
                  : "bg-[#F5F2EA] border-[#C9C3B4] text-[#6E7B74]"
              }`}
            >
              {isSigned ? (
                <>
                  <CheckCircle2 className="w-5 h-5 text-[#0E3B2C]" />
                  <span className="text-[15px] font-bold italic text-[#0E3B2C]">
                    {markerDisplay}
                  </span>
                  <span className="text-[11px] text-[#1F6B4F]">
                    Signed · Tap to clear
                  </span>
                </>
              ) : (
                <>
                  <PenLine className="w-5 h-5" />
                  <span className="text-[13px] font-semibold">
                    Tap to sign as {markerDisplay}
                  </span>
                </>
              )}
            </button>

            <label className="flex items-start gap-2.5 cursor-pointer select-none pt-1">
              <input
                type="checkbox"
                checked={certifiedRules}
                onChange={(e) => setCertifiedRules(e.target.checked)}
                className="w-4.5 h-4.5 mt-0.5 rounded border-[#CBD5E1] accent-[#0E3B2C] cursor-pointer shrink-0"
              />
              <span className="text-[12px] text-[#6E7B74] leading-relaxed">
                I certify these scores were recorded accurately under R&amp;A / USGA Rules of Golf.
              </span>
            </label>
          </div>
        </div>

        {/* Sticky Bottom CTA */}
        <div className="sticky bottom-0 px-5 py-3.5 bg-[#F6F4ED]/95 backdrop-blur-md border-t border-[#EAE6DC] space-y-2">
          {!canAttest && (
            <p className="text-center text-[11.5px] font-medium text-[#6E7B74]">
              {missingEntries.length > 0
                ? `${missingEntries.length} missing ${
                    missingEntries.length === 1 ? "hole" : "holes"
                  } to fix before locking`
                : !allPlayersConfirmed
                  ? "Confirm all players above to unlock attestation"
                  : !isSigned
                    ? "Tap the signature box to sign as official marker"
                    : "Check the R&A / USGA certification box to continue"}
            </p>
          )}
          <button
            type="button"
            disabled={!canAttest}
            onClick={handleAttestAndLock}
            className={`w-full h-12 rounded-full text-[14px] font-bold inline-flex items-center justify-center gap-2 transition-all ${
              canAttest
                ? "bg-[#0E3B2C] hover:bg-[#164A38] text-white shadow-sm cursor-pointer"
                : "bg-[#9EB5A8] text-white/90 cursor-not-allowed"
            }`}
          >
            {attesting ? (
              <Loader2 className="w-4 h-4 animate-spin text-[#C5F15B]" />
            ) : (
              <>
                <Check className={`w-4 h-4 ${canAttest ? "text-[#C5F15B]" : "text-white/80"}`} />
                <span>Attest &amp; Lock Flight Scores</span>
              </>
            )}
          </button>
        </div>
      </div>
    );
  }

  // =========================================================================
  // POST-LOCK CONFIRMATION STATE
  // =========================================================================
  return (
    <div className="min-h-full bg-[#F6F4ED] text-[#12261F] flex flex-col items-center justify-center px-6 py-10 text-center font-sans">
      <div className="w-24 h-24 rounded-[30px] bg-[#C5F15B]/35 flex items-center justify-center">
        <div className="w-[76px] h-[76px] rounded-[24px] bg-[#C5F15B] border border-[#0E3B2C]/10 flex items-center justify-center text-[#0E3B2C]">
          <CheckCircle2 className="w-9 h-9" />
        </div>
      </div>

      <h1 className="text-[22px] font-bold text-[#12261F] mt-5">
        {session.group.name} Officially Attested!
      </h1>
      <p className="text-[13px] text-[#6E7B74] mt-2 max-w-[290px] leading-relaxed">
        All {players.length} scorecards for Round {session.group.day} at{" "}
        <strong className="text-[#12261F]">{session.tournament.name}</strong> are now locked and
        published to the live leaderboard.
      </p>

      <div className="w-full max-w-[330px] mt-6 bg-white rounded-[20px] border border-[#EAE6DC] divide-y divide-[#F1EFE8] text-left">
        {players.map((p) => {
          const s = getPlayerSummary(p);
          return (
            <div key={p.userId} className="px-4 py-3 flex items-center justify-between">
              <span className="text-[13.5px] font-bold text-[#12261F] truncate">{p.fullName}</span>
              <span className="text-[13px] font-bold text-[#0E3B2C] tabular-nums">
                {s.gross} ({formatToPar(s.toPar)})
              </span>
            </div>
          );
        })}
      </div>

      <div className="w-full max-w-[330px] mt-6 space-y-2.5">
        <button
          type="button"
          onClick={handleOpenLeaderboard}
          className="w-full h-12 rounded-full bg-[#0E3B2C] text-white text-[14px] font-bold inline-flex items-center justify-center gap-2 cursor-pointer"
        >
          <BarChart3 className="w-4 h-4 text-[#C5F15B]" />
          <span>View Live Leaderboard</span>
        </button>
        <button
          type="button"
          onClick={handleExitMarkerMode}
          className="w-full h-11 rounded-full bg-white border border-[#EAE6DC] text-[#12261F] text-[13.5px] font-bold cursor-pointer"
        >
          {isUserLoggedIn ? "Return to Hub" : "Done"}
        </button>
      </div>
    </div>
  );
}
