"use client";

import React, { useEffect, useMemo, useState } from "react";
import { ActionModal } from "@/components/ui/action-modal";
import {
  cn,
  GOLF_DIVISIONS,
  matchesTournamentDivision,
  normalizeTournamentDivisions,
} from "@/lib/utils";
import type { DivisionCutRule } from "@/lib/api/tournaments";
import { Check } from "lucide-react";

interface ApplyCutModalProps {
  isOpen: boolean;
  onClose: () => void;
  tournament: {
    id: string;
    name: string;
    divisions?: string[];
    genderRestriction?: string;
    cutAfterRound?: number;
    cutLine?: number | null;
    divisionCutLines?: Record<string, number> | null;
  };
  leaderboardData: any[];
  leaderboardSortBy: "NET" | "GROSS";
  applyingCut: boolean;
  onConfirm: (cuts: DivisionCutRule[]) => void;
}

interface CutBucketRow {
  key: string;
  division: string;
  gender: "MALE" | "FEMALE";
  genderLabel: string;
  players: any[];
  defaultCutLine: number;
  autoAdjustedFrom?: number | null;
}

export function ApplyCutModal({
  isOpen,
  onClose,
  tournament,
  leaderboardData,
  leaderboardSortBy,
  applyingCut,
  onConfirm,
}: ApplyCutModalProps) {
  const defaultBaseCut = Math.max(1, Math.abs(Number(tournament.cutLine) || 10));

  const buckets: CutBucketRow[] = useMemo(() => {
    const normalized = normalizeTournamentDivisions(tournament.divisions);
    const activeDivisions =
      normalized.length > 0 ? normalized : ([...GOLF_DIVISIONS.slice(0, 2)] as string[]);

    const restriction = String(tournament.genderRestriction || "MIXED").toUpperCase();
    const genders: Array<"MALE" | "FEMALE"> =
      restriction === "MALE_ONLY"
        ? ["MALE"]
        : restriction === "FEMALE_ONLY"
          ? ["FEMALE"]
          : ["MALE", "FEMALE"];

    const savedMap = tournament.divisionCutLines || {};
    const hasCategoryCuts = Object.keys(savedMap).some((k) =>
      /^category\s*[1-4]:/i.test(k)
    );
    const expandedDivisions: string[] = [];
    for (const d of activeDivisions) {
      if (d === "Amateur" && hasCategoryCuts) {
        expandedDivisions.push("Category 1", "Category 2", "Category 3", "Category 4");
      } else {
        expandedDivisions.push(d);
      }
    }

    const rows: CutBucketRow[] = [];

    for (const division of expandedDivisions) {
      for (const gender of genders) {
        const key = `${division}:${gender}`;
        const players = leaderboardData.filter((entry) => {
          if (entry.status === "DISQUALIFIED") return false;
          const g = String(entry.user?.gender || "MALE").toUpperCase();
          if (g !== gender) return false;
          return matchesTournamentDivision(entry, division);
        });
        const savedVal = savedMap[key];
        const hasSaved = typeof savedVal === "number" && savedVal > 0;
        let defaultCutLine = hasSaved ? savedVal : defaultBaseCut;
        let autoAdjustedFrom: number | null = null;

        // If the tournament's default cut line doesn't fit this division's field size,
        // auto-adjust to half the available players so the cut actually works out of the box
        if (!hasSaved && players.length > 1 && defaultCutLine >= players.length) {
          autoAdjustedFrom = defaultCutLine;
          defaultCutLine = Math.max(1, Math.floor(players.length / 2));
        }

        rows.push({
          key,
          division,
          gender,
          genderLabel: gender === "FEMALE" ? "Female" : "Male",
          players,
          defaultCutLine,
          autoAdjustedFrom,
        });
      }
    }
    // Float divisions with available players to the top so active groups are immediately visible
    rows.sort((a, b) => {
      const aHas = a.players.length > 0 ? 1 : 0;
      const bHas = b.players.length > 0 ? 1 : 0;
      return bHas - aHas;
    });
    return rows;
  }, [tournament, leaderboardData, defaultBaseCut]);

  const [selectedKeys, setSelectedKeys] = useState<Record<string, boolean>>({});
  const [cutValues, setCutValues] = useState<Record<string, string>>({});
  const [forcePerDivision, setForcePerDivision] = useState(false);
  const wasOpenRef = React.useRef(false);

  useEffect(() => {
    if (!isOpen) {
      wasOpenRef.current = false;
      setForcePerDivision(false);
      return;
    }

    if (!wasOpenRef.current) {
      // First frame modal opens: initialize selections and pre-saved cut numbers
      const savedMap = tournament.divisionCutLines || {};
      const hasSavedMap = Object.keys(savedMap).some(
        (k) => !k.startsWith("__") && typeof savedMap[k] === "number" && savedMap[k] > 0
      );
      const nextSelected: Record<string, boolean> = {};
      const nextValues: Record<string, string> = {};
      for (const b of buckets) {
        const isExplicitlySaved = typeof savedMap[b.key] === "number" && savedMap[b.key] > 0;
        nextSelected[b.key] = hasSavedMap
          ? isExplicitlySaved && b.players.length > 0
          : b.players.length > 0;
        nextValues[b.key] = String(b.defaultCutLine);
      }
      setSelectedKeys(nextSelected);
      setCutValues(nextValues);
      wasOpenRef.current = true;
    } else {
      // While modal stays open, preserve user-edited cutValues and only auto-enable
      // newly loaded buckets if their players just finished fetching
      setSelectedKeys((prev) => {
        let changed = false;
        const next = { ...prev };
        for (const b of buckets) {
          if (next[b.key] === undefined && b.players.length > 0) {
            next[b.key] = true;
            changed = true;
          }
        }
        return changed ? next : prev;
      });
      setCutValues((prev) => {
        let changed = false;
        const next = { ...prev };
        for (const b of buckets) {
          if (next[b.key] === undefined) {
            next[b.key] = String(b.defaultCutLine);
            changed = true;
          }
        }
        return changed ? next : prev;
      });
    }
  }, [isOpen, buckets]);

  const toggleBucket = (key: string, hasPlayers: boolean) => {
    if (!hasPlayers) return;
    setSelectedKeys((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  const computeBucketProjection = (bucket: CutBucketRow, cutNum: number) => {
    const total = bucket.players.length;
    if (total === 0 || !Number.isFinite(cutNum) || cutNum <= 0) {
      return { advancing: 0, missed: 0 };
    }
    const getScore = (e: any) =>
      leaderboardSortBy === "NET"
        ? (e.netStrokes ?? e.netTotal ?? e.grossStrokes ?? e.grossTotal ?? 0)
        : (e.grossStrokes ?? e.grossTotal ?? 0);
    const scored = bucket.players.filter((e) => (e.grossStrokes ?? e.grossTotal ?? 0) > 0);
    if (scored.length === 0) {
      const adv = Math.min(Math.floor(cutNum), total);
      return { advancing: adv, missed: Math.max(0, total - adv) };
    }
    const sorted = [...scored].sort((a, b) => getScore(a) - getScore(b));
    const idx = Math.min(Math.floor(cutNum) - 1, sorted.length - 1);
    const threshold = getScore(sorted[idx]);
    let advancing = 0;
    for (const p of sorted) {
      if (getScore(p) <= threshold) advancing++;
    }
    return { advancing, missed: Math.max(0, total - advancing) };
  };

  const summary = useMemo(() => {
    let selectedCount = 0;
    let totalAdvancing = 0;
    let totalMissed = 0;
    let hasInvalid = false;

    for (const b of buckets) {
      if (!selectedKeys[b.key] || b.players.length === 0) continue;
      selectedCount++;
      const parsed = Math.floor(Number(cutValues[b.key]));
      if (!Number.isFinite(parsed) || parsed < 1 || parsed > b.players.length) {
        hasInvalid = true;
        continue;
      }
      const { advancing, missed } = computeBucketProjection(b, parsed);
      totalAdvancing += advancing;
      totalMissed += missed;
    }

    return { selectedCount, totalAdvancing, totalMissed, hasInvalid };
  }, [buckets, selectedKeys, cutValues, leaderboardSortBy]);

  const handleConfirm = () => {
    const cuts: DivisionCutRule[] = [];
    for (const b of buckets) {
      if (!selectedKeys[b.key] || b.players.length === 0) continue;
      const parsed = Math.floor(Number(cutValues[b.key]));
      if (!Number.isFinite(parsed) || parsed < 1 || parsed > b.players.length) {
        return;
      }
      cuts.push({
        division: b.division,
        gender: b.gender,
        cutLine: parsed,
      });
    }
    if (cuts.length === 0) return;
    onConfirm(cuts);
  };

  const savedMapRoot = tournament.divisionCutLines || {};
  const withinStrokesLimit =
    typeof savedMapRoot.__withinStrokesOfLead === "number" &&
    savedMapRoot.__withinStrokesOfLead > 0
      ? savedMapRoot.__withinStrokesOfLead
      : null;
  const targetScoreToPar =
    typeof savedMapRoot.__targetScoreToPar === "number" &&
    Number.isFinite(savedMapRoot.__targetScoreToPar)
      ? savedMapRoot.__targetScoreToPar
      : null;
  const targetStablefordPoints =
    typeof savedMapRoot.__targetStablefordPoints === "number" &&
    savedMapRoot.__targetStablefordPoints > 0
      ? savedMapRoot.__targetStablefordPoints
      : null;
  const hasSavedDivisionKeys = Object.keys(savedMapRoot).some(
    (k) => !k.startsWith("__") && typeof savedMapRoot[k] === "number" && savedMapRoot[k] > 0
  );

  if ((targetScoreToPar !== null || targetStablefordPoints !== null) && !hasSavedDivisionKeys) {
    const activePlayers = leaderboardData.filter((e) => e.status !== "DISQUALIFIED");
    const isStablefordCut = targetStablefordPoints !== null;
    const scoreLabel = isStablefordCut
      ? `${targetStablefordPoints}+ pts`
      : targetScoreToPar === 0
        ? "Even Par (E)"
        : targetScoreToPar! > 0
          ? `+${targetScoreToPar}`
          : String(targetScoreToPar);

    let advancingCount = 0;
    for (const p of activePlayers) {
      const hasScore = (p.grossStrokes ?? p.grossTotal ?? p.points ?? 0) > 0 || p.thru > 0;
      if (!hasScore) continue;
      if (isStablefordCut) {
        if ((p.points ?? p.totalPoints ?? 0) >= targetStablefordPoints!) advancingCount++;
      } else {
        const toPar =
          leaderboardSortBy === "NET"
            ? (p.netToPar ?? p.toPar ?? 0)
            : (p.grossToPar ?? p.toPar ?? 0);
        if (toPar <= targetScoreToPar!) advancingCount++;
      }
    }
    const missedCount = Math.max(0, activePlayers.length - advancingCount);

    return (
      <ActionModal
        isOpen={isOpen}
        onClose={onClose}
        title={`Apply Round ${tournament.cutAfterRound ?? 2} Cut-Off`}
        subtitle={`Flights & Tee Times · ${tournament.name}`}
        iconType="warning"
        heading={`Cut by Score (${scoreLabel} or Better)`}
        description={
          isStablefordCut ? (
            <>
              All players with <strong className="font-semibold text-[#0F172A]">{targetStablefordPoints} points or more</strong>{" "}
              after Round {tournament.cutAfterRound ?? 2} will advance. Players below {targetStablefordPoints} points will miss the cut.
            </>
          ) : (
            <>
              All players shooting <strong className="font-semibold text-[#0F172A]">{scoreLabel} or better</strong>{" "}
              after Round {tournament.cutAfterRound ?? 2} will advance. Players above {scoreLabel} will miss the cut.
            </>
          )
        }
        metrics={[
          { label: "Cut Score", value: scoreLabel },
          { label: "Advancing", value: String(advancingCount), highlight: true },
          { label: "Missed Cut", value: String(missedCount) },
        ]}
        contextNote={{
          left: (
            <>
              Cut Method: <strong className="font-semibold text-[#0F172A]">Cut by Score ({scoreLabel})</strong>
            </>
          ),
          right: "SCORE CUT",
        }}
        cancelLabel="Cancel"
        actionLabel={applyingCut ? "Applying Cut..." : "Apply Cut-Off"}
        isActionLoading={applyingCut}
        showArrow
        onAction={() => onConfirm([])}
      />
    );
  }

  if (withinStrokesLimit !== null && !hasSavedDivisionKeys) {
    const rankCap = tournament.cutLine && tournament.cutLine > 0 ? tournament.cutLine : null;
    const activePlayers = leaderboardData.filter((e) => e.status !== "DISQUALIFIED");
    const getScore = (e: any) =>
      leaderboardSortBy === "NET"
        ? (e.netStrokes ?? e.netTotal ?? e.grossStrokes ?? e.grossTotal ?? 0)
        : (e.grossStrokes ?? e.grossTotal ?? 0);
    const scored = activePlayers
      .filter((e) => (e.grossStrokes ?? e.grossTotal ?? 0) > 0)
      .sort((a, b) => getScore(a) - getScore(b));
    const leaderScore = scored.length > 0 ? getScore(scored[0]) : 0;
    const rankThreshold =
      rankCap && scored.length > 0
        ? getScore(scored[Math.min(rankCap - 1, scored.length - 1)])
        : null;
    let advancingCount = 0;
    for (const p of scored) {
      const s = getScore(p);
      const passesLead = s <= leaderScore + withinStrokesLimit;
      const passesRank = rankThreshold !== null && s <= rankThreshold;
      if (passesLead || passesRank) advancingCount++;
    }
    const missedCount = Math.max(0, activePlayers.length - advancingCount);

    return (
      <ActionModal
        isOpen={isOpen}
        onClose={onClose}
        title={`Apply Round ${tournament.cutAfterRound ?? 2} Cut-Off`}
        subtitle={`Flights & Tee Times · ${tournament.name}`}
        iconType="warning"
        heading={`Within ${withinStrokesLimit} Strokes of the Leader`}
        description={
          <>
            {rankCap ? (
              <>
                All players in the <strong className="font-semibold text-[#0F172A]">Top {rankCap} &amp; Ties</strong>{" "}
                <strong className="font-semibold text-[#0F172A]">or within {withinStrokesLimit} strokes of the leader</strong>{" "}
                will advance to future rounds. Everyone else will miss the cut.
              </>
            ) : (
              <>
                Every player <strong className="font-semibold text-[#0F172A]">within {withinStrokesLimit} strokes of the leader</strong>{" "}
                after Round {tournament.cutAfterRound ?? 2} will advance. Players further behind will miss the cut.
              </>
            )}
          </>
        }
        metrics={[
          { label: "Lead Rule", value: `≤ +${withinStrokesLimit}` },
          { label: "Advancing", value: String(advancingCount), highlight: true },
          { label: "Missed Cut", value: String(missedCount) },
        ]}
        contextNote={{
          left: (
            <>
              Cut Method: <strong className="font-semibold text-[#0F172A]">Within {withinStrokesLimit} Strokes of Lead</strong>
            </>
          ),
          right: "LEAD CUT",
        }}
        cancelLabel="Cancel"
        actionLabel={applyingCut ? "Applying Cut..." : "Apply Cut-Off"}
        isActionLoading={applyingCut}
        showArrow
        onAction={() => onConfirm([])}
      />
    );
  }

  if (!hasSavedDivisionKeys && !forcePerDivision && tournament.cutLine && tournament.cutLine > 0) {
    const overallCut = Math.floor(tournament.cutLine);
    const activePlayers = leaderboardData.filter((e) => e.status !== "DISQUALIFIED");
    const getScore = (e: any) =>
      leaderboardSortBy === "NET"
        ? (e.netStrokes ?? e.netTotal ?? e.grossStrokes ?? e.grossTotal ?? 0)
        : (e.grossStrokes ?? e.grossTotal ?? 0);
    const scored = activePlayers
      .filter((e) => (e.grossStrokes ?? e.grossTotal ?? 0) > 0)
      .sort((a, b) => getScore(a) - getScore(b));
    let advancingCount = 0;
    if (scored.length > 0) {
      const idx = Math.min(overallCut - 1, scored.length - 1);
      const threshold = getScore(scored[idx]);
      for (const p of scored) {
        if (getScore(p) <= threshold) advancingCount++;
      }
    }
    const missedCount = Math.max(0, activePlayers.length - advancingCount);

    return (
      <ActionModal
        isOpen={isOpen}
        onClose={onClose}
        title={`Apply Round ${tournament.cutAfterRound ?? 2} Cut-Off`}
        subtitle={`Flights & Tee Times · ${tournament.name}`}
        iconType="warning"
        heading={`Top ${overallCut} Players & Ties (Overall)`}
        description={
          <>
            The <strong className="font-semibold text-[#0F172A]">Top {overallCut} players &amp; ties</strong> across the entire field
            after Round {tournament.cutAfterRound ?? 2} will advance to future rounds. Players below the cut line will miss the cut.
          </>
        }
        metrics={[
          { label: "Active Field", value: String(activePlayers.length) },
          { label: "Advancing", value: String(advancingCount), highlight: true },
          { label: "Missed Cut", value: String(missedCount) },
        ]}
        contextNote={{
          left: (
            <>
              Cut Method: <strong className="font-semibold text-[#0F172A]">Top {overallCut} &amp; Ties (Overall)</strong>
            </>
          ),
          right: "OVERALL CUT",
        }}
        cancelLabel="Cancel"
        actionLabel={applyingCut ? "Applying Cut..." : "Apply Cut-Off"}
        isActionLoading={applyingCut}
        showArrow
        onAction={() => onConfirm([])}
      >
        <div className="text-center">
          <button
            type="button"
            onClick={() => setForcePerDivision(true)}
            className="text-[12px] font-medium text-[#009A60] hover:text-[#008754] underline underline-offset-2 cursor-pointer"
          >
            Or switch to Cut by Division / Category →
          </button>
        </div>
      </ActionModal>
    );
  }

  return (
    <ActionModal
      isOpen={isOpen}
      onClose={() => !applyingCut && onClose()}
      title="Apply Tournament Cut"
      subtitle={`Leaderboard · ${tournament.name}`}
      iconType="danger"
      heading="Select divisions & cut-off limits"
      description={
        <>
          Choose which divisions to cut after{" "}
          <strong className="font-semibold text-[#0F172A]">
            Round {tournament.cutAfterRound ?? 2}
          </strong>{" "}
          and adjust each division&apos;s cut number if needed. Edited limits are saved automatically.
        </>
      }
      metrics={[
        {
          label: "Selected Groups",
          value: String(summary.selectedCount),
        },
        {
          label: "Advancing",
          value: String(summary.totalAdvancing),
          highlight: true,
        },
        {
          label: "Missed Cut",
          value: String(summary.totalMissed),
        },
      ]}
      contextNote={{
        left: (
          <>
            Edits are <strong className="font-semibold text-[#0F172A]">saved to tournament</strong>
          </>
        ),
        right: "PER-DIVISION CUT",
      }}
      cancelLabel="Cancel"
      actionLabel={applyingCut ? "Applying Cut..." : "Apply Cut-Off"}
      isActionLoading={applyingCut}
      actionDisabled={summary.selectedCount === 0 || summary.hasInvalid}
      showArrow
      onAction={handleConfirm}
    >
      <div className="space-y-2 max-h-[240px] overflow-y-auto pr-0.5 text-left">
        {buckets.map((bucket) => {
          const hasPlayers = bucket.players.length > 0;
          const isChecked = Boolean(selectedKeys[bucket.key] && hasPlayers);
          const rawVal = cutValues[bucket.key] ?? String(bucket.defaultCutLine);
          const parsedVal = Math.floor(Number(rawVal));
          const exceedsBucket =
            hasPlayers &&
            isChecked &&
            Number.isFinite(parsedVal) &&
            parsedVal > bucket.players.length;
          const proj =
            isChecked && Number.isFinite(parsedVal) && parsedVal >= 1 && !exceedsBucket
              ? computeBucketProjection(bucket, parsedVal)
              : null;

          return (
            <div
              key={bucket.key}
              className={cn(
                "rounded-xl border px-3.5 py-2.5 transition-all flex items-center justify-between gap-3",
                !hasPlayers
                  ? "border-[#E1EFE5]/70 bg-[#FAFCFB] opacity-75"
                  : isChecked
                    ? "border-[#009A60]/40 bg-[#F5FAF6]"
                    : "border-[#E1EFE5] bg-white"
              )}
            >
              <button
                type="button"
                disabled={!hasPlayers}
                onClick={() => toggleBucket(bucket.key, hasPlayers)}
                className={cn(
                  "flex items-center gap-2.5 min-w-0 flex-1 text-left",
                  hasPlayers ? "cursor-pointer" : "cursor-not-allowed"
                )}
              >
                <div
                  className={cn(
                    "w-4.5 h-4.5 rounded-md border flex items-center justify-center shrink-0 transition-colors",
                    !hasPlayers
                      ? "border-[#CBD5E1] bg-slate-100"
                      : isChecked
                        ? "border-[#009A60] bg-[#009A60] text-white"
                        : "border-[#CBD5E1] bg-white"
                  )}
                >
                  {isChecked && <Check className="w-3 h-3 stroke-[3]" />}
                </div>
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5 flex-wrap">
                    <span className="text-[13px] font-semibold text-[#0F172A] truncate">
                      {bucket.division}
                    </span>
                    <span className="text-[11px] font-medium px-1.5 py-0.5 rounded-md bg-white border border-[#E1EFE5] text-[#475569]">
                      {bucket.genderLabel}
                    </span>
                  </div>
                  <p className="text-[11px] font-normal text-[#64748B] mt-0.5">
                    {!hasPlayers
                      ? "No players registered"
                      : proj
                        ? `${bucket.players.length} players · ${proj.advancing} advance, ${proj.missed} MC`
                        : `${bucket.players.length} players`}
                  </p>
                  {exceedsBucket ? (
                    <p className="text-[11px] font-semibold text-rose-600 mt-0.5">
                      Cannot exceed {bucket.players.length} {bucket.players.length === 1 ? "player" : "players"} in this category
                    </p>
                  ) : hasPlayers && isChecked && Number.isFinite(parsedVal) && parsedVal === bucket.players.length ? (
                    <p className="text-[10.5px] font-medium text-amber-600 mt-0.5">
                      Limit equals {bucket.players.length} players — 0 will miss cut
                    </p>
                  ) : null}
                  {hasPlayers && bucket.autoAdjustedFrom && String(bucket.defaultCutLine) === rawVal && (
                    <p className="text-[10.5px] font-medium text-[#009A60] mt-0.5">
                      Auto-adjusted from {bucket.autoAdjustedFrom} to fit {bucket.players.length} players
                    </p>
                  )}
                </div>
              </button>

              {!hasPlayers ? (
                <span className="px-2.5 py-1 rounded-lg bg-slate-100 text-[#94A3B8] text-[11px] font-semibold uppercase tracking-wide shrink-0">
                  None
                </span>
              ) : (
                <div className="flex items-center gap-1.5 shrink-0">
                  <span className="text-[11px] font-medium text-[#64748B]">Top</span>
                  <input
                    type="number"
                    min={1}
                    max={Math.max(1, bucket.players.length)}
                    disabled={!isChecked}
                    value={rawVal}
                    onChange={(e) =>
                      setCutValues((prev) => ({
                        ...prev,
                        [bucket.key]: e.target.value,
                      }))
                    }
                    className={cn(
                      "w-16 h-8 rounded-lg border px-2 text-center text-[13px] font-semibold bg-white focus:outline-none focus:ring-2",
                      !isChecked
                        ? "border-[#E1EFE5] text-[#94A3B8] bg-slate-50 cursor-not-allowed"
                        : exceedsBucket
                          ? "border-rose-500 text-rose-600 bg-rose-50/40 focus:border-rose-500 focus:ring-rose-500/15"
                          : "border-[#C6E4D1] text-[#0F172A] focus:border-[#009A60] focus:ring-[#009A60]/15"
                    )}
                    aria-label={`Cut-off for ${bucket.division} ${bucket.genderLabel}`}
                  />
                </div>
              )}
            </div>
          );
        })}
      </div>
    </ActionModal>
  );
}
