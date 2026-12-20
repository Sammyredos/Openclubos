"use client";

import React, { useRef, useState, useEffect, useMemo } from "react";
import {
  ArrowLeft,
  ArrowRight,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ClipboardList,
  Compass,
  Flag,
  HelpCircle,
  Minus,
  Plus,
  Pointer,
  X,
} from "lucide-react";
import { formatTitleCase } from "@/lib/utils";
import type { RealTournament, CourseHole, HoleScore, ScreenId } from "../_lib/types";
import { CountryFlag, resolvePlayerCountryIso } from "./CountryFlag";
import { SmartImage } from "@/components/ui/smart-image";
import { getInMemoryMobileToken } from "../_lib/auth-memory";

export interface ScoringScreenProps {
  activeTournament: RealTournament | null;
  courseHoles: CourseHole[];
  holeScores: Record<number, HoleScore>;
  setHoleScores: React.Dispatch<React.SetStateAction<Record<number, HoleScore>>>;
  currentHoleIndex: number;
  setCurrentHoleIndex: (idx: number) => void;
  switchScreen: (screen: ScreenId) => void;
  setShowScorecardModal: (show: boolean) => void;
  showToast: (msg: string, type?: "success" | "error" | "info" | "warning", title?: string) => void;
  authenticatedPlayer?: any;
  registeredPlayers?: any[];
  tournamentGroupings?: any;
  onScoreSaved?: () => void;
}

type ScoringSheetType =
  | null
  | "scorecard"
  | "scale"
  | "distance"
  | "difficulty";

function getScoreWordMeta(strokes: number, par: number): {
  label: string;
  explanation: string;
  pillClass: string;
} {
  const diff = strokes - par;
  if (strokes === 1) {
    return {
      label: "Hole-in-one",
      explanation: "Ace! Straight into the cup",
      pillClass: "bg-[#c9f26b] text-[#0f3d2e]",
    };
  }
  if (diff <= -3) {
    return {
      label: "Albatross",
      explanation: `${Math.abs(diff)} under par`,
      pillClass: "bg-[#c9f26b] text-[#0f3d2e]",
    };
  }
  if (diff === -2) {
    return {
      label: "Eagle",
      explanation: "2 under par",
      pillClass: "bg-[#c9f26b] text-[#0f3d2e]",
    };
  }
  if (diff === -1) {
    return {
      label: "Birdie",
      explanation: "1 under par",
      pillClass: "bg-[#1f6b4f]/15 text-[#1f6b4f]",
    };
  }
  if (diff === 0) {
    return {
      label: "Par",
      explanation: "Even with par",
      pillClass: "bg-[#0f3d2e]/10 text-[#0f3d2e]",
    };
  }
  if (diff === 1) {
    return {
      label: "Bogey",
      explanation: "1 over par",
      pillClass: "bg-amber-100 text-amber-800",
    };
  }
  if (diff === 2) {
    return {
      label: "Double bogey",
      explanation: "2 over par",
      pillClass: "bg-orange-100 text-orange-800",
    };
  }
  return {
    label: `+${diff} over par`,
    explanation: `${diff} shots over par`,
    pillClass: "bg-rose-100 text-rose-700",
  };
}

function formatToParDisplay(diff: number): string {
  if (diff === 0) return "E";
  return diff > 0 ? `+${diff}` : `−${Math.abs(diff)}`;
}

function toParTextClass(diff: number): string {
  if (diff < 0) return "text-[#1f6b4f]";
  if (diff > 0) return "text-[#c2410c]";
  return "text-[#0f3d2e]";
}

function titleCaseName(raw: string): string {
  return String(raw || "")
    .trim()
    .replace(/\s+/g, " ")
    .replace(/(^|[\s'-])([a-zA-Z])/g, (_: string, sep: string, ch: string) => `${sep}${ch.toUpperCase()}`);
}

function getTwoInitials(name?: string | null): string {
  const parts = String(name || "")
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (parts.length === 0) return "PL";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

function getHoleDifficultyFromIndex(strokeIndex: number): {
  label: string;
  description: string;
} {
  const si = Math.max(1, Math.min(18, Number(strokeIndex) || 9));
  if (si <= 4) {
    return {
      label: "Very Hard",
      description: "One of the toughest holes on the course (Stroke Index 1–4).",
    };
  }
  if (si <= 9) {
    return {
      label: "Hard",
      description: "Above-average test requiring accurate shot placement (Stroke Index 5–9).",
    };
  }
  if (si <= 14) {
    return {
      label: "Moderate",
      description: "Balanced risk-and-reward hole (Stroke Index 10–14).",
    };
  }
  return {
    label: "Easy",
    description: "One of the best scoring opportunities on the course (Stroke Index 15–18).",
  };
}

function SolidInfoBadge({ className = "w-4 h-4 text-[10px]" }: { className?: string }) {
  return (
    <span
      aria-hidden="true"
      className={`${className} rounded-full bg-[#c9f26b] text-[#0f3d2e] inline-grid place-items-center font-extrabold leading-none shrink-0 select-none`}
    >
      i
    </span>
  );
}

export function ScoringScreen({
  activeTournament,
  courseHoles,
  holeScores,
  setHoleScores,
  currentHoleIndex,
  setCurrentHoleIndex,
  switchScreen,
  showToast,
  authenticatedPlayer,
  registeredPlayers = [],
  tournamentGroupings,
  onScoreSaved,
}: ScoringScreenProps) {
  const holeScrollRef = useRef<HTMLDivElement>(null);
  const [isDraggingHoles, setIsDraggingHoles] = useState(false);
  const [startX, setStartX] = useState(0);
  const [scrollLeftState, setScrollLeftState] = useState(0);

  const [savedHoleIndices, setSavedHoleIndices] = useState<Record<number, boolean>>(() => {
    const initial: Record<number, boolean> = {};
    Object.keys(holeScores || {}).forEach((k) => {
      initial[Number(k)] = true;
    });
    return initial;
  });
  const [expandedGroupPlayerId, setExpandedGroupPlayerId] = useState<string | null>(null);
  const [activeSheet, setActiveSheet] = useState<ScoringSheetType>(null);
  const [inlineToast, setInlineToast] = useState<string | null>(null);
  const [isSavingHole, setIsSavingHole] = useState(false);
  const [liveBackendScores, setLiveBackendScores] = useState<any[]>([]);
  const inlineToastTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Resolve the signed-in player's assigned group (flight) & round from tournamentGroupings
  const matchedPlayerGroup = useMemo(() => {
    const groups = Array.isArray(tournamentGroupings?.groups) ? tournamentGroupings.groups : [];
    const authId = String((authenticatedPlayer as any)?.id || "");
    const authEmail = String((authenticatedPlayer as any)?.email || "").toLowerCase();
    if (!authId && !authEmail) return null;
    return (
      groups.find((g: any) =>
        Array.isArray(g.players) &&
        g.players.some(
          (p: any) =>
            (authId && (String(p.userId || p.id || "") === authId || String(p.user?.id || "") === authId)) ||
            (authEmail && String(p.email || p.user?.email || "").toLowerCase() === authEmail)
        )
      ) || null
    );
  }, [tournamentGroupings, authenticatedPlayer]);

  const activePlayerGroupId: string | undefined = matchedPlayerGroup?.id || undefined;

  const holesList: CourseHole[] = useMemo(() => {
    if (Array.isArray(courseHoles) && courseHoles.length > 0) return courseHoles;
    return Array.from({ length: 18 }, (_, i) => ({
      number: i + 1,
      par: i % 5 === 2 ? 3 : i % 5 === 4 ? 5 : 4,
      yards: i % 5 === 2 ? 175 : i % 5 === 4 ? 515 : 384,
      hcp: ((i * 7) % 18) + 1,
    }));
  }, [courseHoles]);

  const safeHoleIndex = Math.max(0, Math.min(currentHoleIndex, holesList.length - 1));
  const currentHole = holesList[safeHoleIndex] || holesList[0];

  const activeHoleScore: HoleScore = holeScores[safeHoleIndex] || {
    strokes: currentHole.par,
    putts: 2,
    fairway: "CENTER",
    gir: true,
  };

  useEffect(() => {
    if (holeScrollRef.current) {
      const activeEl = holeScrollRef.current.children[safeHoleIndex] as HTMLElement | undefined;
      if (activeEl) {
        activeEl.scrollIntoView({ behavior: "smooth", inline: "center", block: "nearest" });
      }
    }
  }, [safeHoleIndex]);

  useEffect(() => {
    return () => {
      if (inlineToastTimerRef.current) clearTimeout(inlineToastTimerRef.current);
    };
  }, []);

  // Hydrate live saved scores for the signed-in player & group from backend
  useEffect(() => {
    const tournamentId = activeTournament?.id;
    if (!tournamentId) return;
    let mounted = true;
    const backendBase = process.env.NEXT_PUBLIC_API_URL || "http://localhost:3001/api";
    fetch(`${backendBase}/scores/tournament/${tournamentId}/leaderboard-data`)
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (!mounted || !data) return;
        const scoresArr = Array.isArray(data.scores) ? data.scores : [];
        setLiveBackendScores(scoresArr);

        const authId = String((authenticatedPlayer as any)?.id || "");
        if (!authId) return;

        const myScores = scoresArr.filter(
          (s: any) =>
            String(s.userId || "") === authId &&
            (!activePlayerGroupId || !s.groupId || String(s.groupId) === String(activePlayerGroupId))
        );
        if (myScores.length > 0) {
          const nextSaved: Record<number, boolean> = {};
          const nextHoleScores: Record<number, HoleScore> = {};
          myScores.forEach((s: any) => {
            const holeNum = Number(s.hole?.number ?? s.holeNumber);
            if (!(holeNum >= 1 && holeNum <= holesList.length)) return;
            const idx = holeNum - 1;
            nextSaved[idx] = true;
            nextHoleScores[idx] = {
              strokes: Number(s.strokes) || holesList[idx]?.par || 4,
              putts: Number(s.putts ?? 2),
              fairway: "CENTER",
              gir: true,
            };
          });
          setSavedHoleIndices((prev) => ({ ...prev, ...nextSaved }));
          setHoleScores((prev) => ({ ...prev, ...nextHoleScores }));
        }
      })
      .catch(() => null);
    return () => {
      mounted = false;
    };
  }, [activeTournament?.id, authenticatedPlayer?.id, activePlayerGroupId, holesList.length]);

  const showFloatingSavedPill = (msg: string) => {
    setInlineToast(msg);
    if (inlineToastTimerRef.current) clearTimeout(inlineToastTimerRef.current);
    inlineToastTimerRef.current = setTimeout(() => setInlineToast(null), 2400);
  };

  const handleHoleMouseDown = (e: React.MouseEvent<HTMLDivElement>) => {
    if (!holeScrollRef.current) return;
    setIsDraggingHoles(true);
    setStartX(e.pageX - holeScrollRef.current.offsetLeft);
    setScrollLeftState(holeScrollRef.current.scrollLeft);
  };

  const handleHoleMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    if (!isDraggingHoles || !holeScrollRef.current) return;
    e.preventDefault();
    const x = e.pageX - holeScrollRef.current.offsetLeft;
    holeScrollRef.current.scrollLeft = scrollLeftState - (x - startX) * 1.4;
  };

  const handleHoleMouseUpOrLeave = () => setIsDraggingHoles(false);

  const handleHoleWheel = (e: React.WheelEvent<HTMLDivElement>) => {
    if (holeScrollRef.current) {
      holeScrollRef.current.scrollLeft += e.deltaY;
    }
  };

  const setDraftStrokes = (nextStrokes: number) => {
    const clamped = Math.max(1, Math.min(15, nextStrokes));
    setHoleScores((prev) => ({
      ...prev,
      [safeHoleIndex]: {
        ...(prev[safeHoleIndex] || {
          strokes: currentHole.par,
          putts: 2,
          fairway: "CENTER",
          gir: true,
        }),
        strokes: clamped,
      },
    }));
  };

  const handleSaveAndAdvance = async () => {
    if (isSavingHole) return;
    const strokesToSave = activeHoleScore.strokes;
    const token = getInMemoryMobileToken();

    // Persist live to backend POST /api/scores using HttpOnly cookie (+ optional in-memory JWT)
    if (currentHole.id && (token || authenticatedPlayer?.id)) {
      setIsSavingHole(true);
      try {
        const backendBase = process.env.NEXT_PUBLIC_API_URL || "http://localhost:3001/api";
        const headers: Record<string, string> = {
          "Content-Type": "application/json",
          "x-idempotency-key": `score-${activeTournament?.id || "t"}-${currentHole.id}-${activePlayerGroupId || "nogrp"}-${strokesToSave}`,
        };
        if (token) headers.Authorization = `Bearer ${token}`;
        const res = await fetch(`${backendBase}/scores`, {
          method: "POST",
          credentials: "include",
          headers,
          body: JSON.stringify({
            holeId: currentHole.id,
            strokes: strokesToSave,
            ...(activePlayerGroupId ? { groupId: activePlayerGroupId } : {}),
          }),
        });
        if (!res.ok) {
          const errBody = await res.json().catch(() => null);
          const msg = Array.isArray(errBody?.message)
            ? errBody.message.join(", ")
            : errBody?.message || "Could not save hole score.";
          showToast(msg, "error", "SCORE NOT SAVED");
          setIsSavingHole(false);
          return;
        }
        const savedRecord = await res.json().catch(() => null);
        if (savedRecord) {
          setLiveBackendScores((prev) => {
            const authId = String((authenticatedPlayer as any)?.id || "");
            const filtered = prev.filter(
              (s: any) =>
                !(
                  String(s.userId || "") === authId &&
                  Number(s.hole?.number ?? s.holeNumber) === currentHole.number &&
                  (!activePlayerGroupId || !s.groupId || String(s.groupId) === String(activePlayerGroupId))
                )
            );
            return [
              ...filtered,
              {
                ...savedRecord,
                userId: authId,
                holeNumber: currentHole.number,
                hole: { number: currentHole.number, par: currentHole.par },
                strokes: strokesToSave,
                groupId: activePlayerGroupId || null,
              },
            ];
          });
        }
        onScoreSaved?.();
      } catch {
        showToast("Network error while saving score. Please try again.", "error", "OFFLINE");
        setIsSavingHole(false);
        return;
      } finally {
        setIsSavingHole(false);
      }
    }

    setHoleScores((prev) => ({
      ...prev,
      [safeHoleIndex]: {
        ...(prev[safeHoleIndex] || {
          strokes: currentHole.par,
          putts: 2,
          fairway: "CENTER",
          gir: true,
        }),
        strokes: strokesToSave,
      },
    }));
    setSavedHoleIndices((prev) => ({ ...prev, [safeHoleIndex]: true }));

    const word = getScoreWordMeta(strokesToSave, currentHole.par).label;
    showFloatingSavedPill(`Hole ${currentHole.number} saved · ${word}`);

    const maxIdx = holesList.length - 1;
    if (safeHoleIndex < maxIdx) {
      const nextIdx = safeHoleIndex + 1;
      setCurrentHoleIndex(nextIdx);
    } else {
      showToast("All 18 holes recorded! Review your scorecard before attesting.", "success", "ROUND COMPLETE");
      setActiveSheet("scorecard");
    }
  };

  const scoreWord = getScoreWordMeta(activeHoleScore.strokes, currentHole.par);

  // Round summary stats (across saved holes)
  const { savedCount, totalSavedStrokes, totalSavedToPar, holesLeft } = useMemo(() => {
    let count = 0;
    let strokesSum = 0;
    let parSum = 0;
    holesList.forEach((h, idx) => {
      if (savedHoleIndices[idx] && holeScores[idx]) {
        count += 1;
        strokesSum += holeScores[idx].strokes;
        parSum += h.par;
      }
    });
    return {
      savedCount: count,
      totalSavedStrokes: strokesSum,
      totalSavedToPar: count > 0 ? strokesSum - parSum : 0,
      holesLeft: Math.max(0, holesList.length - count),
    };
  }, [holesList, savedHoleIndices, holeScores]);

  // Sponsor label for current hole
  // Current user + playing group list
  const groupMembers = useMemo(() => {
    const authNameRaw =
      (authenticatedPlayer as any)?.name ||
      `${(authenticatedPlayer as any)?.firstName || ""} ${(authenticatedPlayer as any)?.lastName || ""}`.trim() ||
      "You";
    const authName = titleCaseName(authNameRaw);
    const authId = String((authenticatedPlayer as any)?.id || "current-user");
    const authCountryIso = resolvePlayerCountryIso(authenticatedPlayer);

    const selfMember = {
      id: authId,
      name: authName,
      isYou: true,
      initials: getTwoInitials(authName),
      avatar: (authenticatedPlayer as any)?.profilePhoto || (authenticatedPlayer as any)?.avatar,
      countryIso: authCountryIso,
      toPar: totalSavedToPar,
      thru: savedCount,
      strokes: totalSavedStrokes,
    };

    // Prefer the player's actual assigned flight members when groupings exist
    const flightSource =
      Array.isArray(matchedPlayerGroup?.players) && matchedPlayerGroup.players.length > 0
        ? matchedPlayerGroup.players.map((gp: any) => ({
          id: gp.userId || gp.user?.id || gp.id,
          name:
            gp.name ||
            `${gp.user?.firstName || ""} ${gp.user?.lastName || ""}`.trim() ||
            "Player",
          profilePhoto: gp.profilePhoto || gp.user?.profilePhoto || gp.avatar,
          country: gp.country || gp.user?.country,
          phone: gp.phone || gp.user?.phone,
        }))
        : Array.isArray(registeredPlayers)
          ? registeredPlayers
          : [];

    const others = flightSource
      .filter((p: any) => {
        const pid = String(p?.id || "");
        const pname = String(p?.name || "").toLowerCase();
        return pid !== authId && pname !== authName.toLowerCase();
      })
      .slice(0, 3)
      .map((p: any, idx: number) => {
        const pid = String(p?.id || `group-${idx}`);
        const name = titleCaseName(p?.name || `Player ${idx + 2}`);
        const playerScores = liveBackendScores.filter(
          (s: any) =>
            String(s.userId || "") === pid &&
            (!activePlayerGroupId || !s.groupId || String(s.groupId) === String(activePlayerGroupId))
        );
        const thru = playerScores.length > 0 ? playerScores.length : Number(p?.thru || 0);
        const strokes =
          playerScores.length > 0
            ? playerScores.reduce((acc: number, s: any) => acc + (Number(s.strokes) || 0), 0)
            : Number.isFinite(Number(p?.gross)) && Number(p?.gross) > 0
              ? Number(p?.gross)
              : 0;
        const parSum =
          playerScores.length > 0
            ? playerScores.reduce((acc: number, s: any) => {
              const hNum = Number(s.hole?.number ?? s.holeNumber);
              const hPar =
                Number(s.hole?.par) || holesList.find((h) => h.number === hNum)?.par || 4;
              return acc + hPar;
            }, 0)
            : thru * 4;
        const toPar = strokes > 0 && parSum > 0 ? strokes - parSum : 0;
        return {
          id: pid,
          name,
          isYou: false,
          initials: p?.initials || getTwoInitials(name),
          avatar: p?.profilePhoto || p?.avatar,
          countryIso: resolvePlayerCountryIso(p),
          toPar,
          thru,
          strokes,
        };
      });

    return [selfMember, ...others];
  }, [
    authenticatedPlayer,
    registeredPlayers,
    matchedPlayerGroup,
    liveBackendScores,
    activePlayerGroupId,
    holesList,
    totalSavedToPar,
    savedCount,
    totalSavedStrokes,
  ]);

  const roundNumber = Number((activeTournament as any)?.currentRound || 1);
  const tournamentShortName = formatTitleCase(activeTournament?.name || "OpenClub Tournament");

  const quickPickOptions = [
    { label: "Birdie", strokes: Math.max(1, currentHole.par - 1) },
    { label: "Par", strokes: currentHole.par },
    { label: "Bogey", strokes: currentHole.par + 1 },
    { label: "Double", strokes: currentHole.par + 2 },
  ];

  const isLastHole = safeHoleIndex >= holesList.length - 1;

  return (
    <div className="flex-1 flex flex-col bg-[#f5f1e6] text-[#0f3d2e] h-full relative overflow-hidden">
      {/* Floating Inline Saved Toast Pill */}
      {inlineToast && (
        <div className="absolute top-4 left-1/2 -translate-x-1/2 z-40 pointer-events-none animate-in fade-in slide-in-from-top-2 duration-200">
          <div className="bg-[#0f3d2e] text-[#f5f1e6] text-[12px] font-bold px-4 py-2 rounded-full shadow-lg shadow-[#0f3d2e]/25 whitespace-nowrap flex items-center gap-2">
            <span className="w-2 h-2 rounded-full bg-[#c9f26b]" />
            <span>{inlineToast}</span>
          </div>
        </div>
      )}

      {/* Scrollable Body */}
      <div className="flex-1 overflow-y-auto scrollbar-hide pb-24">
        {/* 1. Top Header Bar */}
        <header className="flex items-center justify-between px-4 pt-5 pb-3">
          <button
            type="button"
            onClick={() => switchScreen("hub")}
            className="w-10 h-10 rounded-full bg-[#fffdf7] border border-[#0f3d2e]/20 shadow-xs grid place-items-center text-[#0f3d2e] hover:bg-white hover:border-[#0f3d2e]/30 active:scale-95 transition-all cursor-pointer shrink-0"
            aria-label="Go back"
          >
            <ArrowLeft className="w-4 h-4 stroke-[2.2]" />
          </button>

          <div className="text-center min-w-0 px-2">
            <h1
              className="font-serif text-[19px] font-bold text-[#0f3d2e] leading-tight"
              style={{ fontFamily: "'Fraunces', Georgia, Cambria, serif" }}
            >
              Live Scoring
            </h1>
            <p className="text-[10px] font-bold tracking-[0.16em] text-[#1f6b4f] uppercase truncate max-w-[185px] mx-auto mt-0.5">
              ROUND {roundNumber} · {tournamentShortName}
            </p>
          </div>

          <div className="inline-flex items-center gap-1.5 bg-[#0f3d2e] text-[#f5f1e6] text-[10px] font-bold tracking-[0.16em] uppercase px-2.5 py-1.5 rounded-full shrink-0">
            <span className="w-1.5 h-1.5 rounded-full bg-[#22c55e] animate-pulse" />
            <span>LIVE</span>
          </div>
        </header>

        {/* 2. Horizontal 18-Hole Selector Strip */}
        <div
          ref={holeScrollRef}
          onWheel={handleHoleWheel}
          onMouseDown={handleHoleMouseDown}
          onMouseMove={handleHoleMouseMove}
          onMouseUp={handleHoleMouseUpOrLeave}
          onMouseLeave={handleHoleMouseUpOrLeave}
          className="mt-1 flex items-center gap-2 overflow-x-auto scrollbar-hide px-4 py-1.5 select-none cursor-grab active:cursor-grabbing"
        >
          {holesList.map((h, idx) => {
            const isActive = idx === safeHoleIndex;
            const isSaved = Boolean(savedHoleIndices[idx]);
            return (
              <button
                key={h.number}
                type="button"
                onClick={() => setCurrentHoleIndex(idx)}
                className={`w-10 h-10 rounded-xl text-[13.5px] font-bold shrink-0 grid place-items-center transition-all cursor-pointer ${isActive
                  ? "bg-[#22c55e] text-[#0f3d2e] ring-4 ring-[#22c55e]/20 shadow-sm scale-[1.03]"
                  : isSaved
                    ? "bg-[#0f3d2e] text-[#f5f1e6]"
                    : "bg-[#fffdf7] text-[#0f3d2e]/50 border border-[#0f3d2e]/10 hover:text-[#0f3d2e]"
                  }`}
              >
                {h.number}
              </button>
            );
          })}
        </div>

        {/* 3. Dark Forest Hole Hero Card */}
        <section className="px-4 mt-3.5">
          <div className="rounded-[24px] bg-[#0f3d2e] text-[#f5f1e6] p-5 relative overflow-hidden shadow-lg shadow-[#0f3d2e]/15">
            <div className="absolute -right-10 -bottom-12 w-40 h-40 rounded-full bg-[#c9f26b]/10 pointer-events-none" />

            {/* Top Row: HOLE X + Par + Prev/Next */}
            <div className="relative flex items-start justify-between gap-3">
              <div>
                <span className="text-[10px] font-bold tracking-[0.16em] text-[#c9f26b] uppercase block">
                  HOLE {currentHole.number}
                </span>
                <button
                  type="button"
                  onClick={() => setActiveSheet("scale")}
                  className="inline-flex items-center gap-2 font-serif text-[34px] font-bold text-[#f5f1e6] leading-none mt-1.5 cursor-pointer hover:opacity-90 transition-opacity"
                  style={{ fontFamily: "'Fraunces', Georgia, Cambria, serif" }}
                >
                  <span>Par {currentHole.par}</span>
                  <SolidInfoBadge className="w-5 h-5 text-[11px]" />
                </button>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  disabled={safeHoleIndex === 0}
                  onClick={() => setCurrentHoleIndex(Math.max(0, safeHoleIndex - 1))}
                  className="w-10 h-10 rounded-full bg-[#f5f1e6]/10 hover:bg-[#f5f1e6]/18 disabled:opacity-35 grid place-items-center text-[#f5f1e6] transition-colors cursor-pointer disabled:cursor-not-allowed"
                  aria-label="Previous hole"
                >
                  <ChevronLeft className="w-4 h-4 stroke-[2.2]" />
                </button>
                <button
                  type="button"
                  disabled={isLastHole}
                  onClick={() => setCurrentHoleIndex(Math.min(holesList.length - 1, safeHoleIndex + 1))}
                  className="w-10 h-10 rounded-full bg-[#f5f1e6]/10 hover:bg-[#f5f1e6]/18 disabled:opacity-35 grid place-items-center text-[#f5f1e6] transition-colors cursor-pointer disabled:cursor-not-allowed"
                  aria-label="Next hole"
                >
                  <ChevronRight className="w-4 h-4 stroke-[2.2]" />
                </button>
              </div>
            </div>

            {/* 2-Column Info Tiles (Verified Saved Course Data Only) */}
            {(() => {
              const difficulty = getHoleDifficultyFromIndex(currentHole.hcp);
              return (
                <div className="relative grid grid-cols-2 gap-2.5 mt-5">
                  <button
                    type="button"
                    onClick={() => setActiveSheet("distance")}
                    className="relative rounded-2xl bg-[#f5f1e6]/10 hover:bg-[#f5f1e6]/15 p-3.5 text-left transition-colors cursor-pointer"
                  >
                    <SolidInfoBadge className="w-4 h-4 text-[10px] absolute top-3 right-3" />
                    <span className="text-[9.5px] font-bold tracking-wider text-[#f5f1e6]/60 uppercase block pr-5">
                      DISTANCE
                    </span>
                    <span className="text-[15px] font-bold text-[#f5f1e6] mt-1 block tabular-nums">
                      {currentHole.yards} yds
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setActiveSheet("difficulty")}
                    className="relative rounded-2xl bg-[#f5f1e6]/10 hover:bg-[#f5f1e6]/15 p-3.5 text-left transition-colors cursor-pointer"
                  >
                    <SolidInfoBadge className="w-4 h-4 text-[10px] absolute top-3 right-3" />
                    <span className="text-[9.5px] font-bold tracking-wider text-[#f5f1e6]/60 uppercase block pr-5">
                      DIFFICULTY
                    </span>
                    <span className="text-[15px] font-bold text-[#f5f1e6] mt-1 block">
                      {difficulty.label}
                    </span>
                    <span className="text-[10px] text-[#f5f1e6]/65 block mt-0.5 tabular-nums">
                      Index {currentHole.hcp} of 18
                    </span>
                  </button>
                </div>
              );
            })()}
          </div>

          <p className="text-[11px] text-[#0f3d2e]/55 text-center mt-2 flex items-center justify-center gap-1.5">
            <Pointer className="w-3 h-3 shrink-0" />
            <span>Tap any box to learn more</span>
          </p>
        </section>

        {/* 4. Stroke Entry Card */}
        <section className="px-4 mt-4">
          <div className="bg-[#fffdf7] rounded-[24px] shadow-md shadow-[#0f3d2e]/8 border border-[#0f3d2e]/8 p-5">
            <h2
              className="font-serif text-[20px] font-bold text-[#0f3d2e] leading-snug"
              style={{ fontFamily: "'Fraunces', Georgia, Cambria, serif" }}
            >
              How many strokes?
            </h2>
            <p className="text-[13.5px] text-[#0f3d2e]/60 mt-1 leading-relaxed">
              Count every shot, including putts and penalties.
            </p>

            {/* Stepper Row */}
            <div className="flex items-center justify-between mt-5">
              <button
                type="button"
                onClick={() => setDraftStrokes(activeHoleScore.strokes - 1)}
                disabled={activeHoleScore.strokes <= 1}
                className="w-16 h-16 rounded-2xl bg-[#f5f1e6] hover:bg-[#ebe5d5] disabled:opacity-40 grid place-items-center text-[#0f3d2e] active:scale-95 transition-all cursor-pointer disabled:cursor-not-allowed"
                aria-label="Decrease strokes"
              >
                <Minus className="w-5 h-5 stroke-[2.5]" />
              </button>

              <div className="text-center px-2">
                <div
                  className="font-serif text-[68px] font-bold text-[#0f3d2e] leading-none tabular-nums"
                  style={{ fontFamily: "'Fraunces', Georgia, Cambria, serif" }}
                >
                  {activeHoleScore.strokes}
                </div>
                <button
                  type="button"
                  onClick={() => setActiveSheet("scale")}
                  className={`inline-block mt-2.5 text-[11.5px] font-bold px-3 py-1 rounded-full cursor-pointer transition-opacity hover:opacity-85 ${scoreWord.pillClass}`}
                >
                  {scoreWord.label}
                </button>
                <button
                  type="button"
                  onClick={() => setActiveSheet("scale")}
                  className="block mx-auto text-[11.5px] text-[#0f3d2e]/60 mt-1.5 underline decoration-dotted underline-offset-4 cursor-pointer hover:text-[#0f3d2e]"
                >
                  {scoreWord.explanation}
                </button>
              </div>

              <button
                type="button"
                onClick={() => setDraftStrokes(activeHoleScore.strokes + 1)}
                className="w-16 h-16 rounded-2xl bg-[#0f3d2e] hover:bg-[#1f6b4f] text-[#f5f1e6] grid place-items-center active:scale-95 transition-all cursor-pointer shadow-md shadow-[#0f3d2e]/15"
                aria-label="Increase strokes"
              >
                <Plus className="w-5 h-5 stroke-[2.5]" />
              </button>
            </div>

            {/* Quick Pick Chips */}
            <p className="text-[10px] font-bold tracking-[0.16em] text-[#0f3d2e]/50 uppercase mt-6">
              QUICK PICK
            </p>
            <div className="grid grid-cols-4 gap-2 mt-2">
              {quickPickOptions.map((opt) => {
                const isSelected = activeHoleScore.strokes === opt.strokes;
                return (
                  <button
                    key={opt.label}
                    type="button"
                    onClick={() => setDraftStrokes(opt.strokes)}
                    className={`py-2.5 rounded-xl border text-[12px] font-bold transition-all cursor-pointer active:scale-95 ${isSelected
                      ? "bg-[#0f3d2e] text-[#f5f1e6] border-[#0f3d2e] shadow-xs"
                      : "bg-[#fffdf7] text-[#0f3d2e] border-[#0f3d2e]/12 hover:bg-[#f5f1e6]"
                      }`}
                  >
                    {opt.label}
                  </button>
                );
              })}
            </div>
          </div>
        </section>

        {/* 5. "Your round so far" Summary Card */}
        <section className="px-4 mt-4">
          <div className="bg-[#fffdf7] rounded-[24px] border border-[#0f3d2e]/8 p-4 shadow-xs">
            <div className="flex items-center justify-between">
              <span className="text-[14px] font-bold text-[#0f3d2e]">Your round so far</span>
              <span className="text-[12px] font-semibold text-[#0f3d2e]/60 tabular-nums">
                {savedCount} of {holesList.length} holes
              </span>
            </div>

            <div className="h-1.5 rounded-full bg-[#0f3d2e]/10 mt-3 overflow-hidden">
              <div
                className="h-full bg-[#1f6b4f] rounded-full transition-all duration-300"
                style={{ width: `${Math.round((savedCount / holesList.length) * 100)}%` }}
              />
            </div>

            <div className="grid grid-cols-3 gap-2 mt-4">
              <button
                type="button"
                onClick={() => setActiveSheet("scorecard")}
                className="rounded-2xl bg-[#f5f1e6] hover:bg-[#ebe5d5] p-3 text-center transition-colors cursor-pointer"
              >
                <span className="text-[9.5px] font-bold tracking-wider text-[#0f3d2e]/50 uppercase block">
                  STROKES
                </span>
                <span
                  className="font-serif text-[24px] font-bold text-[#0f3d2e] mt-1 block leading-none tabular-nums"
                  style={{ fontFamily: "'Fraunces', Georgia, Cambria, serif" }}
                >
                  {savedCount > 0 ? totalSavedStrokes : "—"}
                </span>
              </button>

              <button
                type="button"
                onClick={() => setActiveSheet("scorecard")}
                className="rounded-2xl bg-[#f5f1e6] hover:bg-[#ebe5d5] p-3 text-center transition-colors cursor-pointer"
              >
                <span className="text-[9.5px] font-bold tracking-wider text-[#0f3d2e]/50 uppercase block">
                  TO PAR
                </span>
                <span
                  className={`font-serif text-[24px] font-bold mt-1 block leading-none tabular-nums ${savedCount > 0 ? toParTextClass(totalSavedToPar) : "text-[#0f3d2e]"
                    }`}
                  style={{ fontFamily: "'Fraunces', Georgia, Cambria, serif" }}
                >
                  {savedCount > 0 ? formatToParDisplay(totalSavedToPar) : "E"}
                </span>
              </button>

              <button
                type="button"
                onClick={() => setActiveSheet("scorecard")}
                className="rounded-2xl bg-[#f5f1e6] hover:bg-[#ebe5d5] p-3 text-center transition-colors cursor-pointer"
              >
                <span className="text-[9.5px] font-bold tracking-wider text-[#0f3d2e]/50 uppercase block">
                  HOLES LEFT
                </span>
                <span
                  className="font-serif text-[24px] font-bold text-[#0f3d2e] mt-1 block leading-none tabular-nums"
                  style={{ fontFamily: "'Fraunces', Georgia, Cambria, serif" }}
                >
                  {holesLeft}
                </span>
              </button>
            </div>

            <button
              type="button"
              onClick={() => setActiveSheet("scorecard")}
              className="w-full mt-3 text-[11px] text-[#0f3d2e]/55 hover:text-[#0f3d2e] flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
            >
              <ClipboardList className="w-3.5 h-3.5 shrink-0" />
              <span>Tap a box to see your hole-by-hole scorecard</span>
            </button>
          </div>
        </section>

        {/* 6. "YOUR GROUP" Section */}
        <section className="px-4 mt-6">
          <div className="flex items-center justify-between mb-3">
            <span className="text-[10px] font-bold tracking-[0.16em] text-[#0f3d2e]/50 uppercase">
              YOUR GROUP
            </span>
            <span className="text-[12px] font-semibold text-[#1f6b4f]">Tap a player</span>
          </div>

          <div className="space-y-2">
            {groupMembers.map((member) => {
              const isExpanded = expandedGroupPlayerId === member.id;
              return (
                <div
                  key={member.id}
                  className="bg-[#fffdf7] rounded-2xl border border-[#0f3d2e]/8 px-4 py-3 shadow-2xs"
                >
                  <button
                    type="button"
                    onClick={() =>
                      setExpandedGroupPlayerId((prev) => (prev === member.id ? null : member.id))
                    }
                    className="w-full flex items-center justify-between gap-3 text-left cursor-pointer"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="w-9 h-9 rounded-full bg-[#0f3d2e] text-white text-[11.5px] font-bold grid place-items-center shrink-0 overflow-hidden uppercase">
                        <SmartImage
                          src={member.avatar}
                          alt={member.name}
                          shimmerTheme="editorial"
                          className="w-full h-full object-cover"
                          fallback={<span>{member.initials}</span>}
                        />
                      </div>
                      <div className="flex items-center gap-2 min-w-0">
                        <CountryFlag iso={member.countryIso} className="w-[18px] h-[13px]" />
                        <span className="text-[14px] font-bold text-[#0f3d2e] truncate">
                          {member.name}
                          {member.isYou ? " (you)" : ""}
                        </span>
                      </div>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      <span
                        className={`font-serif text-[18px] font-bold tabular-nums ${member.thru > 0 ? toParTextClass(member.toPar) : "text-[#0f3d2e]/50"
                          }`}
                        style={{ fontFamily: "'Fraunces', Georgia, Cambria, serif" }}
                      >
                        {member.thru > 0 ? formatToParDisplay(member.toPar) : "E"}
                      </span>
                      <ChevronDown
                        className={`w-4 h-4 text-[#0f3d2e]/40 transition-transform duration-200 ${isExpanded ? "rotate-180" : ""
                          }`}
                      />
                    </div>
                  </button>

                  {isExpanded && (
                    <div className="bg-[#f5f1e6] rounded-xl px-3 py-2 mt-2.5 text-[12px] font-semibold text-[#0f3d2e]/80 flex items-center justify-between">
                      <span>
                        {member.thru > 0
                          ? `Thru ${member.thru} · ${member.strokes} strokes`
                          : "Not started yet"}
                      </span>
                      {member.isYou && (
                        <button
                          type="button"
                          onClick={() => setActiveSheet("scorecard")}
                          className="text-[#1f6b4f] font-bold hover:underline cursor-pointer"
                        >
                          View card
                        </button>
                      )}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </section>
      </div>

      {/* 8. Pinned Floating Save CTA */}
      <div className="absolute bottom-0 inset-x-0 z-30 pointer-events-none">
        <div className="px-4 pb-5 pt-5 bg-gradient-to-t from-[#f5f1e6] via-[#f5f1e6]/95 to-transparent pointer-events-auto">
          <button
            type="button"
            disabled={isSavingHole}
            onClick={() => void handleSaveAndAdvance()}
            className="w-full py-3.5 rounded-2xl bg-[#0f3d2e] hover:bg-[#1f6b4f] disabled:opacity-65 active:scale-[0.99] text-[#f5f1e6] font-bold text-[14px] shadow-xl shadow-[#0f3d2e]/20 flex items-center justify-center gap-2 transition-all cursor-pointer"
          >
            <span>
              {isSavingHole
                ? "Saving score..."
                : isLastHole
                  ? "Save & review scorecard"
                  : `Save & go to hole ${currentHole.number + 1}`}
            </span>
            <ArrowRight className="w-4 h-4 text-[#c9f26b] stroke-[2.5]" />
          </button>
        </div>
      </div>

      {/* 9. Reusable Editorial Bottom Sheet Drawer */}
      {activeSheet && (
        <div
          className="absolute inset-0 z-50 bg-[#0F172A]/50 backdrop-blur-[2px] flex flex-col justify-end animate-in fade-in duration-150"
          onClick={() => setActiveSheet(null)}
        >
          <div
            className="w-full max-w-[560px] mx-auto rounded-t-[28px] bg-[#fffdf7] border-t border-[#0f3d2e]/12 shadow-2xl px-5 pt-3 pb-6 animate-in slide-in-from-bottom duration-200 max-h-[82%] flex flex-col"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="w-10 h-1 rounded-full bg-[#0f3d2e]/15 mx-auto mb-3 shrink-0" />

            {/* Sheet Header */}
            <div className="flex items-start justify-between gap-3 pb-3.5 border-b border-[#0f3d2e]/10 shrink-0">
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-10 h-10 rounded-xl bg-[#c9f26b] border border-[#0f3d2e]/10 grid place-items-center text-[#0f3d2e] shrink-0">
                  {activeSheet === "scorecard" ? (
                    <ClipboardList className="w-5 h-5" />
                  ) : activeSheet === "scale" ? (
                    <HelpCircle className="w-5 h-5" />
                  ) : activeSheet === "distance" ? (
                    <Compass className="w-5 h-5" />
                  ) : (
                    <Flag className="w-5 h-5" />
                  )}
                </div>
                <div className="min-w-0">
                  <span className="text-[10px] font-bold tracking-[0.16em] text-[#1f6b4f] uppercase block">
                    {activeSheet === "scorecard"
                      ? `ROUND ${roundNumber} · ${savedCount} OF ${holesList.length} SAVED`
                      : activeSheet === "scale"
                        ? "HOW SCORES ARE NAMED"
                        : `HOLE ${currentHole.number} · PAR ${currentHole.par}`}
                  </span>
                  <h3
                    className="font-serif text-[20px] font-bold text-[#0f3d2e] leading-snug"
                    style={{ fontFamily: "'Fraunces', Georgia, Cambria, serif" }}
                  >
                    {activeSheet === "scorecard"
                      ? "Your scorecard"
                      : activeSheet === "scale"
                        ? "Score words"
                        : activeSheet === "distance"
                          ? "Hole distance"
                          : "Hole difficulty"}
                  </h3>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setActiveSheet(null)}
                className="w-9 h-9 rounded-full bg-[#f5f1e6] border border-[#0f3d2e]/10 grid place-items-center text-[#0f3d2e]/70 hover:text-[#0f3d2e] cursor-pointer shrink-0"
                aria-label="Close"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Sheet Body */}
            <div className="pt-4 overflow-y-auto scrollbar-hide flex-1">
              {activeSheet === "scorecard" && (
                <>
                  <p className="text-[12.5px] text-[#0f3d2e]/60 mb-3">
                    Tap a hole to jump straight to it.
                  </p>
                  <div className="space-y-2">
                    {holesList.map((h, idx) => {
                      const isSaved = Boolean(savedHoleIndices[idx] && holeScores[idx]);
                      const strokes = isSaved ? holeScores[idx].strokes : null;
                      const word = strokes !== null ? getScoreWordMeta(strokes, h.par) : null;
                      const isCurrent = idx === safeHoleIndex;
                      return (
                        <button
                          key={h.number}
                          type="button"
                          onClick={() => {
                            setCurrentHoleIndex(idx);
                            setActiveSheet(null);
                          }}
                          className={`w-full rounded-xl px-3.5 py-2.5 flex items-center justify-between gap-3 transition-all cursor-pointer ${isCurrent
                            ? "bg-[#c9f26b]/25 border border-[#22c55e]"
                            : "bg-[#f5f1e6] border border-transparent hover:border-[#0f3d2e]/15"
                            }`}
                        >
                          <div className="flex items-center gap-3">
                            <span className="w-7 h-7 rounded-lg bg-[#0f3d2e] text-[#f5f1e6] text-[12px] font-bold grid place-items-center">
                              {h.number}
                            </span>
                            <div className="text-left">
                              <span className="text-[13px] font-bold text-[#0f3d2e] block leading-tight">
                                Hole {h.number}
                              </span>
                              <span className="text-[11px] text-[#0f3d2e]/55">
                                Par {h.par} · {h.yards} yds
                              </span>
                            </div>
                          </div>

                          <div className="flex items-center gap-2.5">
                            {word ? (
                              <span className={`text-[10.5px] font-bold px-2.5 py-0.5 rounded-full ${word.pillClass}`}>
                                {word.label}
                              </span>
                            ) : (
                              <span className="text-[10.5px] font-semibold text-[#0f3d2e]/45">
                                Not saved
                              </span>
                            )}
                            <span
                              className="font-serif text-[20px] font-bold text-[#0f3d2e] w-6 text-right tabular-nums"
                              style={{ fontFamily: "'Fraunces', Georgia, Cambria, serif" }}
                            >
                              {strokes ?? "–"}
                            </span>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </>
              )}

              {activeSheet === "scale" && (
                <div className="space-y-2">
                  {[
                    { name: "Hole-in-one", target: 1, desc: "Ball goes in on the very first shot" },
                    { name: "Eagle", target: Math.max(1, currentHole.par - 2), desc: "2 shots under par" },
                    { name: "Birdie", target: Math.max(1, currentHole.par - 1), desc: "1 shot under par" },
                    { name: "Par", target: currentHole.par, desc: "Target score for this hole" },
                    { name: "Bogey", target: currentHole.par + 1, desc: "1 shot over par" },
                    { name: "Double bogey", target: currentHole.par + 2, desc: "2 shots over par" },
                    { name: "Triple bogey+", target: currentHole.par + 3, desc: "3 or more shots over par" },
                  ]
                    .filter((t, i, arr) => i === 0 || t.target !== arr[i - 1].target)
                    .map((tier) => {
                      const isCurrentTier =
                        tier.name === "Triple bogey+"
                          ? activeHoleScore.strokes >= currentHole.par + 3
                          : activeHoleScore.strokes === tier.target;
                      return (
                        <div
                          key={tier.name}
                          className={`rounded-xl px-4 py-3 flex items-center justify-between gap-3 ${isCurrentTier
                            ? "bg-[#0f3d2e] text-[#f5f1e6]"
                            : "bg-[#f5f1e6] text-[#0f3d2e]"
                            }`}
                        >
                          <div>
                            <span className="text-[13.5px] font-bold block">{tier.name}</span>
                            <span
                              className={`text-[11.5px] ${isCurrentTier ? "text-[#f5f1e6]/75" : "text-[#0f3d2e]/60"
                                }`}
                            >
                              {tier.desc}
                            </span>
                          </div>
                          <span
                            className="font-serif text-[20px] font-bold tabular-nums shrink-0"
                            style={{ fontFamily: "'Fraunces', Georgia, Cambria, serif" }}
                          >
                            {tier.name === "Triple bogey+" ? `${tier.target}+` : tier.target}
                          </span>
                        </div>
                      );
                    })}
                </div>
              )}

              {activeSheet === "distance" && (
                <div className="rounded-2xl bg-[#f5f1e6] p-4 space-y-2 text-[13.5px] text-[#0f3d2e]/80 leading-relaxed">
                  <p className="font-bold text-[#0f3d2e] text-[15px]">
                    {currentHole.yards} yards from your tee box
                  </p>
                  <p>
                    Measured from the tee markers to the center of the green. Elevation, wind, and pin position can make the hole play slightly longer or shorter.
                  </p>
                </div>
              )}

              {activeSheet === "difficulty" && (() => {
                const diff = getHoleDifficultyFromIndex(currentHole.hcp);
                return (
                  <div className="rounded-2xl bg-[#f5f1e6] p-4 space-y-2 text-[13.5px] text-[#0f3d2e]/80 leading-relaxed">
                    <p className="font-bold text-[#0f3d2e] text-[15px]">
                      {diff.label} · Stroke Index {currentHole.hcp} of 18
                    </p>
                    <p>{diff.description}</p>
                    <p>
                      Every hole is ranked from <strong>1 (hardest)</strong> to <strong>18 (easiest)</strong>. Your handicap strokes are automatically allocated to the hardest holes first in net scoring.
                    </p>
                  </div>
                );
              })()}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
