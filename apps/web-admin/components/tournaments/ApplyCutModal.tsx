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
    const rows: CutBucketRow[] = [];

    for (const division of activeDivisions) {
      for (const gender of genders) {
        const key = `${division}:${gender}`;
        const players = leaderboardData.filter((entry) => {
          if (entry.status === "DISQUALIFIED") return false;
          const g = String(entry.user?.gender || "MALE").toUpperCase();
          if (g !== gender) return false;
          return matchesTournamentDivision(entry, division);
        });
        const savedVal = savedMap[key];
        const defaultCutLine =
          typeof savedVal === "number" && savedVal > 0 ? savedVal : defaultBaseCut;

        rows.push({
          key,
          division,
          gender,
          genderLabel: gender === "FEMALE" ? "Female" : "Male",
          players,
          defaultCutLine,
        });
      }
    }
    return rows;
  }, [tournament, leaderboardData, defaultBaseCut]);

  const [selectedKeys, setSelectedKeys] = useState<Record<string, boolean>>({});
  const [cutValues, setCutValues] = useState<Record<string, string>>({});

  useEffect(() => {
    if (!isOpen) return;
    const nextSelected: Record<string, boolean> = {};
    const nextValues: Record<string, string> = {};
    for (const b of buckets) {
      nextSelected[b.key] = b.players.length > 0;
      nextValues[b.key] = String(b.defaultCutLine);
    }
    setSelectedKeys(nextSelected);
    setCutValues(nextValues);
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
    const sorted = [...bucket.players].sort((a, b) => getScore(a) - getScore(b));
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
      if (!Number.isFinite(parsed) || parsed < 1) {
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
      if (Number.isFinite(parsed) && parsed >= 1) {
        cuts.push({
          division: b.division,
          gender: b.gender,
          cutLine: parsed,
        });
      }
    }
    if (cuts.length === 0) return;
    onConfirm(cuts);
  };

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
          const proj =
            isChecked && Number.isFinite(parsedVal) && parsedVal >= 1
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
                      "w-16 h-8 rounded-lg border px-2 text-center text-[13px] font-semibold text-[#0F172A] bg-white focus:outline-none focus:border-[#009A60] focus:ring-2 focus:ring-[#009A60]/15",
                      !isChecked ? "border-[#E1EFE5] text-[#94A3B8] bg-slate-50 cursor-not-allowed" : "border-[#C6E4D1]"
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
