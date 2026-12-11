"use client";

import React, { useEffect } from "react";
import { Input, SearchableSelect } from "@/components/ui/input";
import { cn, GOLF_DIVISIONS, isProOnlyTournament } from "@/lib/utils";
import { ListOrdered, Lock, RefreshCw } from "lucide-react";
import { Field } from "./FormPrimitives";
import type { RuleModalState, TournamentEditLocks, TournamentFormData } from "./tournamentFormTypes";
import type { TeeBox } from "@/lib/api/courses";

function getTeeDivisionLabel(div?: string | null) {
  const key = String(div || "AMATEUR").toUpperCase();
  if (key === "PRO") return "Championship / Pro";
  if (key === "SENIOR") return "Forward / Senior";
  if (key === "JUNIOR") return "Forward / Junior";
  return "Club / Amateur";
}

type TeeGenderSlot = "MALE" | "FEMALE";

function getActiveGenderSlotsForDivision(
  div: string,
  genderRestriction?: string,
): TeeGenderSlot[] {
  const restriction = String(genderRestriction || "ALL").toUpperCase();
  const d = div.toLowerCase();
  if (restriction === "MALE_ONLY") return ["MALE"];
  if (restriction === "FEMALE_ONLY" || /lad(y|ies)|women|female/.test(d)) {
    return ["FEMALE"];
  }
  if (/\bmen'?s?\b|\bmale\b/.test(d)) return ["MALE"];
  return ["MALE", "FEMALE"];
}

function autoMatchTeeForDivision(
  div: string,
  teeBoxes: TeeBox[],
  genderSlot: TeeGenderSlot,
): TeeBox | undefined {
  const valid = teeBoxes.filter((t) => Boolean(t.id));
  if (!valid.length) return undefined;
  const d = div.toLowerCase();
  const wantsWomen = genderSlot === "FEMALE";
  const targetTier = /pro|champ|tour/.test(d)
    ? "PRO"
    : /junior|beginner|youth/.test(d)
      ? "JUNIOR"
      : /senior|veteran|forward/.test(d)
        ? "SENIOR"
        : "AMATEUR";

  const exactGenderPool = valid.filter((tb) => {
    const g = (tb.gender || "Mixed").toLowerCase();
    return wantsWomen ? g === "women" : g === "men";
  });
  const genderOrMixedPool = valid.filter((tb) => {
    const g = (tb.gender || "Mixed").toLowerCase();
    return wantsWomen ? g === "women" || g === "mixed" : g === "men" || g === "mixed";
  });
  const pool =
    exactGenderPool.length > 0
      ? exactGenderPool
      : genderOrMixedPool.length > 0
        ? genderOrMixedPool
        : valid;
  const byTier = (tier: string) =>
    pool.find((tb) => String(tb.division || "AMATEUR").toUpperCase() === tier);

  return (
    byTier(targetTier) ||
    (targetTier === "JUNIOR" ? byTier("SENIOR") : undefined) ||
    (targetTier === "PRO"
      ? [...pool].sort((a, b) => (b.yardage || 0) - (a.yardage || 0))[0]
      : undefined) ||
    (targetTier === "SENIOR"
      ? [...pool].sort((a, b) => (a.yardage || 99999) - (b.yardage || 99999))[0]
      : undefined) ||
    byTier("AMATEUR") ||
    pool[0]
  );
}

function sortTeeBoxesForGender(teeBoxes: TeeBox[], genderSlot: TeeGenderSlot): TeeBox[] {
  const valid = teeBoxes.filter((t) => Boolean(t.id));
  const preferred = genderSlot === "FEMALE" ? "women" : "men";
  return [...valid].sort((a, b) => {
    const ga = (a.gender || "mixed").toLowerCase();
    const gb = (b.gender || "mixed").toLowerCase();
    const rank = (g: string) => (g === preferred ? 0 : g === "mixed" ? 1 : 2);
    return rank(ga) - rank(gb);
  });
}

export interface Step3FormatDivisionsProps {
  formData: TournamentFormData;
  set: (field: string, value: any) => void;
  tournamentId?: string;
  showValidation: boolean;
  courseTeeBoxes?: TeeBox[];
  editLocks?: TournamentEditLocks | null;
  setRuleModal?: React.Dispatch<React.SetStateAction<RuleModalState | null>>;
}

export function Step3FormatDivisions({
  formData,
  set,
  tournamentId,
  showValidation,
  courseTeeBoxes = [],
  editLocks,
  setRuleModal,
}: Step3FormatDivisionsProps) {
  const registrationsCount = editLocks?.registrationsCount ?? 0;
  const hasRegistrations = Boolean(tournamentId && registrationsCount > 0);
  const proOnly = isProOnlyTournament(formData.divisions);
  const publishedDivSet = new Set(
    (editLocks?.publishedDivisions || []).map((d) => String(d).trim().toLowerCase()),
  );
  const tournamentLabel = formData.name.trim() || "Tournament Setup";

  // Pro-Only tournaments are strictly Gross (scratch) with no handicap restrictions
  useEffect(() => {
    if (!proOnly) return;
    if (formData.scoringType !== "GROSS") {
      set("scoringType", "GROSS");
    }
    if (formData.hasHandicapRestriction) {
      set("hasHandicapRestriction", false);
    }
    if (formData.minHandicap !== "") {
      set("minHandicap", "");
    }
    if (formData.maxHandicap !== "") {
      set("maxHandicap", "");
    }
  }, [proOnly, formData.scoringType, formData.hasHandicapRestriction, formData.minHandicap, formData.maxHandicap, set]);

  const showLockError = (title: string, heading: string, description: React.ReactNode, rightTag: string) => {
    setRuleModal?.({
      title,
      subtitle: `Format & Divisions · ${tournamentLabel}`,
      iconType: "danger",
      heading,
      description,
      metrics: [
        { label: "Registered Players", value: registrationsCount, highlight: true },
        { label: "Status", value: "Locked" },
      ],
      contextNote: {
        left: (
          <>
            Protection active once <strong className="font-semibold text-[#0F172A]">players begin registering</strong>
          </>
        ),
        right: rightTag,
      },
      cancelLabel: "Got It",
      hideAction: true,
    });
  };
  // Automatically sync division -> teeBoxId (including Men & Women slots for mixed divisions)
  useEffect(() => {
    if (!formData.divisions.length || !courseTeeBoxes.length) return;
    const validIds = new Set(courseTeeBoxes.map((t) => t.id).filter(Boolean));
    const currentMap = formData.divisionTeeMap || {};
    const nextMap: Record<string, string> = {};
    const expectedKeys = new Set<string>();
    let changed = false;

    for (const div of formData.divisions) {
      const slots = getActiveGenderSlotsForDivision(div, formData.genderRestriction);
      if (slots.length === 2) {
        const maleKey = `${div}::MALE`;
        const femaleKey = `${div}::FEMALE`;
        expectedKeys.add(maleKey);
        expectedKeys.add(femaleKey);
        expectedKeys.add(div);

        const existingMale = currentMap[maleKey] || currentMap[div];
        if (existingMale && validIds.has(existingMale)) {
          nextMap[maleKey] = existingMale;
          nextMap[div] = existingMale;
        } else {
          const matchedMale = autoMatchTeeForDivision(div, courseTeeBoxes, "MALE");
          if (matchedMale?.id) {
            nextMap[maleKey] = matchedMale.id;
            nextMap[div] = matchedMale.id;
            changed = true;
          }
        }

        const existingFemale = currentMap[femaleKey];
        if (existingFemale && validIds.has(existingFemale)) {
          nextMap[femaleKey] = existingFemale;
        } else {
          const matchedFemale = autoMatchTeeForDivision(div, courseTeeBoxes, "FEMALE");
          if (matchedFemale?.id) {
            nextMap[femaleKey] = matchedFemale.id;
            changed = true;
          }
        }

        if (currentMap[maleKey] !== nextMap[maleKey] || currentMap[femaleKey] !== nextMap[femaleKey]) {
          changed = true;
        }
      } else {
        const singleSlot = slots[0];
        expectedKeys.add(div);
        const existingId = currentMap[div] || currentMap[`${div}::${singleSlot}`];
        if (existingId && validIds.has(existingId)) {
          nextMap[div] = existingId;
        } else {
          const matched = autoMatchTeeForDivision(div, courseTeeBoxes, singleSlot);
          if (matched?.id) {
            nextMap[div] = matched.id;
            changed = true;
          }
        }
        if (currentMap[div] !== nextMap[div]) {
          changed = true;
        }
      }
    }

    if (
      changed ||
      Object.keys(currentMap).some((k) => !expectedKeys.has(k))
    ) {
      set("divisionTeeMap", nextMap);
    }
  }, [formData.divisions, courseTeeBoxes, formData.genderRestriction]);
  return (
    <div className="animate-in fade-in slide-in-from-bottom-4 duration-300">
      <div className="px-6 py-4 border-b border-[#E1EFE5] bg-[#FAFCFB] flex items-center gap-3.5">
        <div className="w-10 h-10 rounded-xl bg-[#E8F5ED] flex items-center justify-center text-[#009A60] shrink-0">
          <ListOrdered className="w-4.5 h-4.5" />
        </div>
        <div>
          <h4 className="text-[16px] font-semibold text-[#0F172A]">Format &amp; Rules</h4>
          <p className="text-[14px] font-normal text-[#64748B]">
            Configure how the tournament will be played and scored
          </p>
        </div>
      </div>

      <div className="p-6 space-y-6">
        {/* ── Tournament Format ── */}
        <div className="space-y-3">
          <div>
            <h4 className="text-[16px] font-semibold text-[#0F172A]">
              Tournament Format <span className="text-red-500">*</span>
            </h4>
            <p className="text-[14px] font-normal text-[#64748B]">
              Select the competitive playing format for this event.
            </p>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {[
              {
                value: "STROKE_PLAY",
                label: "Stroke Play",
                desc: "Each player counts every stroke over the full round. Lowest total wins. The standard format used in most professional and amateur tournaments.",
                fullWidth: true,
              },
              {
                value: "MATCH_PLAY",
                label: "Match Play",
                desc: "Two players (or teams) compete hole-by-hole. Whoever wins the most holes wins the match.",
              },
              {
                value: "BEST_BALL",
                label: "Four-Ball (Best Ball)",
                desc: "Two-player teams, each golfer plays their own ball. The lower score of the partners on each hole counts.",
              },
              {
                value: "SCRAMBLE",
                label: "Scramble",
                desc: "Team members each tee off, select the best shot, and all play their next stroke from that spot.",
              },
              {
                value: "STABLEFORD",
                label: "Stableford",
                desc: "Points are awarded on each hole relative to par (Eagle 4, Birdie 3, Par 2, Bogey 1). Highest total wins.",
              },
            ].map(({ value, label, desc, fullWidth }) => {
              const active = formData.format === value;
              return (
                <button
                  key={value}
                  type="button"
                  onClick={() => {
                    if (hasRegistrations && value !== formData.format) {
                      showLockError(
                        "Tournament Format Locked",
                        "Cannot change playing format",
                        <>
                          <strong className="font-semibold text-[#0F172A]">{registrationsCount} player{registrationsCount === 1 ? "" : "s"}</strong>{" "}
                          already registered for this tournament under the published format. Changing it now would invalidate player entries and scoring rules.
                        </>,
                        "FORMAT LOCKED",
                      );
                      return;
                    }
                    if (tournamentId) return;
                    set("format", value);
                  }}
                  className={cn(
                    "w-full text-left rounded-2xl border px-4 py-3.5 flex items-start gap-3 transition-all cursor-pointer",
                    fullWidth && "md:col-span-2",
                    active
                      ? "border-[#009A60] bg-[#F4FDF8] ring-1 ring-[#009A60]/15"
                      : "border-[#E1EFE5] bg-white hover:border-emerald-200 hover:bg-[#F8FBF9]",
                    !!tournamentId && !hasRegistrations && "opacity-60 cursor-not-allowed",
                    hasRegistrations && !active && "opacity-65",
                  )}
                >
                  <div
                    className={cn(
                      "w-5 h-5 rounded-full border-2 flex items-center justify-center flex-shrink-0 mt-0.5 transition-colors",
                      active ? "border-[#009A60] bg-white" : "border-[#E1EFE5] bg-white",
                    )}
                  >
                    {active && <div className="w-2.5 h-2.5 rounded-full bg-[#009A60]" />}
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="text-[14px] font-semibold text-[#0F172A]">{label}</span>
                    </div>
                    <p className="text-[13px] font-normal text-[#64748B] mt-1 leading-snug">
                      {desc}
                    </p>
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        <hr className="border-t border-[#E1EFE5]" />

        {/* ── Scoring & Holes ── */}
        <div className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            <div className="space-y-2">
              <p className="text-[11px] font-medium uppercase tracking-[0.14em] text-[#64748B]">
                Scoring Type <span className="text-red-500">*</span>
              </p>
              <div className="flex p-1.5 rounded-2xl bg-[#F5F7F6] border border-[#E8ECEA] gap-1">
                {[
                  { value: "BOTH", label: "Both", desc: "Gross & Net" },
                  { value: "GROSS", label: "Gross", desc: "Actual strokes" },
                  { value: "NET", label: "Net", desc: "After handicap" },
                ].map(({ value, label, desc }) => {
                  const active = formData.scoringType === value;
                  const disabledByProOnly = proOnly && value !== "GROSS";
                  return (
                    <button
                      key={value}
                      type="button"
                      onClick={() => {
                        if (disabledByProOnly) {
                          setRuleModal?.({
                            title: "Pro-Only Scoring Rule",
                            subtitle: `Format & Divisions · ${tournamentLabel}`,
                            iconType: "warning",
                            heading: "Pro-Only tournaments are Gross only",
                            description: (
                              <>
                                Professional divisions compete off scratch with{" "}
                                <strong className="font-semibold text-[#0F172A]">Gross scoring only</strong>.
                                To enable Net or Both (handicap-adjusted scoring), include an Amateur or Category division.
                              </>
                            ),
                            contextNote: {
                              left: (
                                <>
                                  Active Division: <strong className="font-semibold text-[#0F172A]">Professional Only</strong>
                                </>
                              ),
                              right: "GROSS ONLY",
                            },
                            cancelLabel: "Got It",
                            hideAction: true,
                          });
                          return;
                        }
                        if (hasRegistrations && value !== formData.scoringType) {
                          showLockError(
                            "Scoring Type Locked",
                            "Cannot change scoring type",
                            <>
                              <strong className="font-semibold text-[#0F172A]">{registrationsCount} player{registrationsCount === 1 ? "" : "s"}</strong>{" "}
                              have already registered. Switching between Gross, Net, and Both after registration begins breaks leaderboard and handicap expectations.
                            </>,
                            "SCORING LOCKED",
                          );
                          return;
                        }
                        if (tournamentId) return;
                        set("scoringType", value);
                      }}
                      className={cn(
                        "flex-1 flex flex-col items-center justify-center py-2.5 rounded-xl gap-0.5 text-[14px] transition-all cursor-pointer",
                        active
                          ? "bg-[#009A60] text-white font-semibold shadow-xs"
                          : "bg-transparent text-[#475569] hover:text-[#0F172A] font-medium",
                        disabledByProOnly && "opacity-50 cursor-not-allowed",
                        !!tournamentId && !hasRegistrations && "opacity-60 cursor-not-allowed",
                        hasRegistrations && !active && "opacity-65",
                      )}
                    >
                      <span className="inline-flex items-center gap-1">
                        {disabledByProOnly && <Lock className="w-3 h-3 text-[#94A3B8]" />}
                        <span>{label}</span>
                      </span>
                      <span
                        className={cn(
                          "text-[12px] font-normal",
                          active ? "text-emerald-100" : "text-[#94A3B8]",
                        )}
                      >
                        {desc}
                      </span>
                    </button>
                  );
                })}
              </div>
              {proOnly && (
                <p className="text-[12px] text-[#009A60] font-medium flex items-center gap-1.5 pt-0.5">
                  <Lock className="w-3 h-3 shrink-0" />
                  <span>Locked to Gross for Pro-Only tournaments (professionals play off scratch).</span>
                </p>
              )}
            </div>

            <Field label="Holes Per Round (Daily)" required>
              <div
                className={cn(hasRegistrations && "cursor-pointer")}
                onClick={() => {
                  if (hasRegistrations) {
                    showLockError(
                      "Holes Per Round Locked",
                      "Cannot change daily holes",
                      <>
                        <strong className="font-semibold text-[#0F172A]">{registrationsCount} player{registrationsCount === 1 ? "" : "s"}</strong>{" "}
                        have already registered for a{" "}
                        <strong className="font-semibold text-[#0F172A]">{editLocks?.originalHoles || formData.holes}-hole</strong>{" "}
                        round. Holes per round cannot be changed once registration has started.
                      </>,
                      "HOLES LOCKED",
                    );
                  }
                }}
              >
                <Input
                  type="number"
                  value={formData.holes}
                  min={1}
                  max={18}
                  readOnly={hasRegistrations}
                  onChange={(e) => {
                    if (hasRegistrations) return;
                    set("holes", Number(e.target.value));
                  }}
                  className={cn(hasRegistrations && "bg-[#F4F7F5] text-[#64748B] cursor-not-allowed")}
                />
              </div>
              <p className="text-[12px] font-normal text-[#94A3B8] mt-1.5 leading-tight">
                {hasRegistrations
                  ? "Locked because players have already registered."
                  : "For multi-day events, this is the played holes per day."}
              </p>
            </Field>
          </div>
        </div>

        <hr className="border-t border-[#E1EFE5]" />

        {/* ── Divisions ── */}
        <div className="space-y-6">
          {/* Section 1: Divisions Selection */}
          <div className="space-y-3.5">
            <div>
              <h4 className="text-[16px] font-semibold text-[#0F172A]">
                Divisions <span className="text-[#009A60]">*</span>
              </h4>
              <p className="text-[14px] font-normal text-[#64748B] mt-1 leading-relaxed">
                Select the divisions competing in this tournament. Handicap categories 1–5/6 are classed under{" "}
                <span className="font-semibold text-[#0F172A]">Amateur</span>. Only selected divisions appear in the leaderboard filter.
              </p>
            </div>

            <div className="flex flex-wrap gap-2.5">
              {GOLF_DIVISIONS.map((div) => {
                const selected = formData.divisions.includes(div);
                const isPublishedLocked =
                  hasRegistrations && selected && publishedDivSet.has(div.toLowerCase());
                return (
                  <button
                    key={div}
                    type="button"
                    onClick={() => {
                      if (isPublishedLocked) {
                        showLockError(
                          "Published Division Locked",
                          `Cannot remove ${div} division`,
                          <>
                            The <strong className="font-semibold text-[#0F172A]">{div}</strong> division is already published and{" "}
                            <strong className="font-semibold text-[#0F172A]">{registrationsCount} player{registrationsCount === 1 ? "" : "s"}</strong>{" "}
                            have started registering. Removing it would strand registered players from leaderboards, flights, and tee box assignments. You can still add new divisions.
                          </>,
                          "ADD NEW ONLY",
                        );
                        return;
                      }
                      set(
                        "divisions",
                        selected
                          ? formData.divisions.filter((d) => d !== div)
                          : [...formData.divisions, div],
                      );
                    }}
                    className={cn(
                      "px-4 py-2 rounded-full text-[13.5px] font-medium border transition-all cursor-pointer inline-flex items-center gap-1.5",
                      selected
                        ? "bg-[#009A60] border-[#009A60] text-white font-semibold shadow-xs"
                        : "bg-white border-[#E1EFE5] text-[#334155] hover:border-[#009A60]/50 hover:text-[#0F172A]",
                    )}
                    title={isPublishedLocked ? "Published division locked while players are registered" : undefined}
                  >
                    {isPublishedLocked && <Lock className="w-3.5 h-3.5 text-white/85 shrink-0" />}
                    <span>{div}</span>
                  </button>
                );
              })}
            </div>

            {hasRegistrations && (
              <div className="rounded-xl bg-[#F4F7F5] border border-[#E1EFE5] px-3.5 py-2.5 flex items-center gap-2 text-[12.5px] text-[#64748B]">
                <Lock className="w-3.5 h-3.5 text-[#009A60] shrink-0" />
                <span>
                  Published divisions are locked while{" "}
                  <strong className="font-semibold text-[#0F172A]">{registrationsCount}</strong>{" "}
                  player{registrationsCount === 1 ? "" : "s"} are registered. You can still add new divisions.
                </span>
              </div>
            )}

            {formData.divisions.length === 0 && showValidation && (
              <p className="text-[12px] font-medium text-rose-500">
                Please select at least one division.
              </p>
            )}
          </div>

          {/* Section 2: Tee boxes by division */}
          {formData.divisions.length > 0 && courseTeeBoxes.length > 0 && (
            <div className="space-y-3.5 pt-2">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <h5 className="text-[15px] font-semibold text-[#0F172A]">
                    Tee boxes by division
                  </h5>
                  <p className="text-[13px] font-normal text-[#64748B] mt-0.5">
                    Matched automatically to the selected course for handicap and scoring. Override any division below.
                  </p>
                </div>
                <span className="inline-flex items-center gap-1.5 text-[12px] font-medium text-[#009A60] bg-[#E8F5ED] px-3 py-1 rounded-full shrink-0">
                  <RefreshCw className="w-3.5 h-3.5 text-[#009A60]" />
                  <span>Synced from course</span>
                </span>
              </div>

              <div className="space-y-3">
                {formData.divisions.map((div) => {
                  const slots = getActiveGenderSlotsForDivision(div, formData.genderRestriction);
                  if (slots.length === 2) {
                    const maleKey = `${div}::MALE`;
                    const femaleKey = `${div}::FEMALE`;
                    const maleTeeId = formData.divisionTeeMap?.[maleKey] || formData.divisionTeeMap?.[div] || "";
                    const femaleTeeId = formData.divisionTeeMap?.[femaleKey] || "";
                    const maleTee = courseTeeBoxes.find((t) => t.id === maleTeeId);
                    const femaleTee = courseTeeBoxes.find((t) => t.id === femaleTeeId);
                    const maleOptions = sortTeeBoxesForGender(courseTeeBoxes, "MALE");
                    const femaleOptions = sortTeeBoxesForGender(courseTeeBoxes, "FEMALE");

                    return (
                      <div
                        key={div}
                        className="grid grid-cols-1 lg:grid-cols-[150px_minmax(0,1fr)] items-start lg:items-center gap-4 rounded-2xl bg-white border border-[#E1EFE5] p-4 sm:p-5"
                      >
                        <div className="min-w-0">
                          <span className="text-[14.5px] font-semibold text-[#0F172A] block truncate">
                            {div}
                          </span>
                          <span className="text-[12.5px] font-normal text-[#64748B] block mt-0.5">
                            Men &amp; Women
                          </span>
                        </div>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 min-w-0">
                          {/* Men's Tee */}
                          <div className="min-w-0">
                            <label className="text-[11px] font-medium uppercase tracking-[0.14em] text-[#94A3B8] mb-1.5 block">
                              Men&apos;s Tee
                            </label>
                            <SearchableSelect
                              value={maleTeeId}
                              onValueChange={(v) =>
                                set("divisionTeeMap", {
                                  ...(formData.divisionTeeMap || {}),
                                  [maleKey]: v,
                                  [div]: v,
                                })
                              }
                              options={maleOptions.map((tb) => ({
                                value: tb.id!,
                                label: `${tb.name} · ${getTeeDivisionLabel(tb.division)}`,
                              }))}
                              placeholder="Select men's tee..."
                            />
                            {maleTee && (
                              <p className="text-[12px] font-normal text-[#94A3B8] mt-1.5 truncate">
                                {maleTee.yardage ? `${Number(maleTee.yardage).toLocaleString()} yd` : "—"}
                                {maleTee.rating ? ` · CR ${maleTee.rating}` : ""}
                                {maleTee.slope ? ` · Slope ${maleTee.slope}` : ""}
                              </p>
                            )}
                          </div>

                          {/* Women's Tee */}
                          <div className="min-w-0">
                            <label className="text-[11px] font-medium uppercase tracking-[0.14em] text-[#94A3B8] mb-1.5 block">
                              Women&apos;s Tee
                            </label>
                            <SearchableSelect
                              value={femaleTeeId}
                              onValueChange={(v) =>
                                set("divisionTeeMap", {
                                  ...(formData.divisionTeeMap || {}),
                                  [femaleKey]: v,
                                })
                              }
                              options={femaleOptions.map((tb) => ({
                                value: tb.id!,
                                label: `${tb.name} · ${getTeeDivisionLabel(tb.division)}`,
                              }))}
                              placeholder="Select women's tee..."
                            />
                            {femaleTee && (
                              <p className="text-[12px] font-normal text-[#94A3B8] mt-1.5 truncate">
                                {femaleTee.yardage ? `${Number(femaleTee.yardage).toLocaleString()} yd` : "—"}
                                {femaleTee.rating ? ` · CR ${femaleTee.rating}` : ""}
                                {femaleTee.slope ? ` · Slope ${femaleTee.slope}` : ""}
                              </p>
                            )}
                          </div>
                        </div>
                      </div>
                    );
                  }

                  const singleSlot = slots[0];
                  const selectedTeeId = formData.divisionTeeMap?.[div] || "";
                  const selectedTee = courseTeeBoxes.find((t) => t.id === selectedTeeId);
                  const options = sortTeeBoxesForGender(courseTeeBoxes, singleSlot);

                  return (
                    <div
                      key={div}
                      className="grid grid-cols-1 sm:grid-cols-[150px_minmax(0,1fr)] items-start sm:items-center gap-4 rounded-2xl bg-white border border-[#E1EFE5] p-4 sm:p-5"
                    >
                      <div className="min-w-0">
                        <span className="text-[14.5px] font-semibold text-[#0F172A] block truncate">
                          {div}
                        </span>
                        <span className="text-[12.5px] font-normal text-[#64748B] block mt-0.5">
                          {singleSlot === "FEMALE" ? "Women" : "Men"}
                        </span>
                      </div>
                      <div className="min-w-0">
                        <label className="text-[11px] font-medium uppercase tracking-[0.14em] text-[#94A3B8] mb-1.5 block">
                          {singleSlot === "FEMALE" ? "Women's Tee" : "Men's Tee"}
                        </label>
                        <SearchableSelect
                          value={selectedTeeId}
                          onValueChange={(v) =>
                            set("divisionTeeMap", {
                              ...(formData.divisionTeeMap || {}),
                              [div]: v,
                            })
                          }
                          options={options.map((tb) => ({
                            value: tb.id!,
                            label: `${tb.name} · ${getTeeDivisionLabel(tb.division)}`,
                          }))}
                          placeholder={singleSlot === "FEMALE" ? "Select women's tee..." : "Select men's tee..."}
                        />
                        {selectedTee && (
                          <p className="text-[12px] font-normal text-[#94A3B8] mt-1.5 truncate">
                            {selectedTee.yardage ? `${Number(selectedTee.yardage).toLocaleString()} yd` : "—"}
                            {selectedTee.rating ? ` · CR ${selectedTee.rating}` : ""}
                            {selectedTee.slope ? ` · Slope ${selectedTee.slope}` : ""}
                          </p>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* Section 3: Pro Tour entry eligibility */}
          {isProOnlyTournament(formData.divisions) && (
            <div className="space-y-3.5 pt-2">
              <div>
                <h5 className="text-[15px] font-semibold text-[#0F172A]">
                  Pro Tour entry eligibility
                </h5>
                <p className="text-[13px] font-normal text-[#64748B] mt-0.5">
                  Allow elite Category 1 amateurs alongside verified professionals, or restrict to professionals only.
                </p>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
                <button
                  type="button"
                  onClick={() => {
                    if (hasRegistrations && formData.strictProOnly) {
                      showLockError(
                        "Pro Tour Eligibility Locked",
                        "Cannot change Pro Tour eligibility",
                        <>
                          <strong className="font-semibold text-[#0F172A]">{registrationsCount} player{registrationsCount === 1 ? "" : "s"}</strong>{" "}
                          have already registered. Pro Tour entry eligibility cannot be modified after registration begins.
                        </>,
                        "ELIGIBILITY LOCKED",
                      );
                      return;
                    }
                    set("strictProOnly", false);
                  }}
                  className={cn(
                    "text-left rounded-2xl bg-white p-4 sm:p-5 transition-all cursor-pointer",
                    !formData.strictProOnly
                      ? "border-2 border-[#009A60] shadow-xs"
                      : "border border-[#E1EFE5] hover:border-[#009A60]/50",
                    hasRegistrations && formData.strictProOnly && "opacity-65",
                  )}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[14.5px] font-semibold text-[#0F172A]">
                      Pros &amp; Category 1 Amateurs
                    </span>
                    <span className="text-[11.5px] font-medium px-2.5 py-0.5 rounded-full bg-[#E8F5ED] text-[#009A60] shrink-0">
                      Recommended
                    </span>
                  </div>
                  <p className="text-[13px] font-normal text-[#64748B] mt-2 leading-relaxed">
                    Verified Professionals and Category 1 Amateurs (HCP ≤ 5.0). Amateurs play scratch for trophy honours and waive cash purses. Category 2–6 are blocked.
                  </p>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    if (hasRegistrations && !formData.strictProOnly) {
                      showLockError(
                        "Pro Tour Eligibility Locked",
                        "Cannot tighten to Strict Pro-Only",
                        <>
                          <strong className="font-semibold text-[#0F172A]">{registrationsCount} player{registrationsCount === 1 ? "" : "s"}</strong>{" "}
                          have already registered. Switching to Strict Pro-Only after registration begins could invalidate registered Category 1 amateurs.
                        </>,
                        "ELIGIBILITY LOCKED",
                      );
                      return;
                    }
                    set("strictProOnly", true);
                  }}
                  className={cn(
                    "text-left rounded-2xl bg-white p-4 sm:p-5 transition-all cursor-pointer",
                    formData.strictProOnly
                      ? "border-2 border-[#009A60] shadow-xs"
                      : "border border-[#E1EFE5] hover:border-[#009A60]/50",
                    hasRegistrations && !formData.strictProOnly && "opacity-65",
                  )}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[14.5px] font-semibold text-[#0F172A]">
                      Strict Pro-Only
                    </span>
                    <span className="text-[11.5px] font-medium px-2.5 py-0.5 rounded-full bg-[#F4F7F5] text-[#64748B] shrink-0">
                      Closed tour
                    </span>
                  </div>
                  <p className="text-[13px] font-normal text-[#64748B] mt-2 leading-relaxed">
                    Verified Professionals only. All amateur entries, including Category 1 scratch players, are blocked at registration.
                  </p>
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
