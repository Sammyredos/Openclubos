"use client";

import React, { useEffect } from "react";
import { Input } from "@/components/ui/input";
import { cn, GOLF_DIVISIONS, isProOnlyTournament } from "@/lib/utils";
import { ShieldCheckIcon } from "@heroicons/react/24/solid";
import { Flag, ListOrdered, X } from "lucide-react";
import { Field } from "./FormPrimitives";
import type { TournamentFormData } from "./tournamentFormTypes";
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
}

export function Step3FormatDivisions({
  formData,
  set,
  tournamentId,
  showValidation,
  courseTeeBoxes = [],
}: Step3FormatDivisionsProps) {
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
                  onClick={() => set("format", value)}
                  disabled={!!tournamentId}
                  className={cn(
                    "w-full text-left rounded-2xl border px-4 py-3.5 flex items-start gap-3 transition-all cursor-pointer",
                    fullWidth && "md:col-span-2",
                    active
                      ? "border-[#009A60] bg-[#F4FDF8] ring-1 ring-[#009A60]/15"
                      : "border-[#E1EFE5] bg-white hover:border-emerald-200 hover:bg-[#F8FBF9]",
                    !!tournamentId && "opacity-60 cursor-not-allowed pointer-events-none",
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
                  return (
                    <button
                      key={value}
                      type="button"
                      onClick={() => set("scoringType", value)}
                      disabled={!!tournamentId}
                      className={cn(
                        "flex-1 flex flex-col items-center justify-center py-2.5 rounded-xl gap-0.5 text-[14px] transition-all cursor-pointer",
                        active
                          ? "bg-[#009A60] text-white font-semibold shadow-xs"
                          : "bg-transparent text-[#475569] hover:text-[#0F172A] font-medium",
                        !!tournamentId && "opacity-60 cursor-not-allowed pointer-events-none",
                      )}
                    >
                      {label}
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
            </div>

            <Field label="Holes Per Round (Daily)" required>
              <Input
                type="number"
                value={formData.holes}
                min={1}
                max={18}
                onChange={(e) => set("holes", Number(e.target.value))}
              />
              <p className="text-[12px] font-normal text-[#94A3B8] mt-1.5 leading-tight">
                For multi-day events, this is the played holes per day.
              </p>
            </Field>
          </div>
        </div>

        <hr className="border-t border-[#E1EFE5]" />

        {/* ── Divisions ── */}
        <div className="space-y-3.5">
          <div>
            <h4 className="text-[16px] font-semibold text-[#0F172A]">
              Divisions <span className="text-red-500">*</span>
            </h4>
            <p className="text-[14px] font-normal text-[#64748B] mt-0.5">
              Select the golfing divisions competing in this tournament. All handicap categories (Category 1 – 5/6) are classed under{" "}
              <span className="font-medium text-[#0F172A]">Amateur</span>. Only selected divisions will appear on the leaderboard filter.
            </p>
          </div>

          <div className="flex flex-wrap gap-2">
            {GOLF_DIVISIONS.map((div) => {
              const selected = formData.divisions.includes(div);
              return (
                <button
                  key={div}
                  type="button"
                  onClick={() => {
                    set(
                      "divisions",
                      selected
                        ? formData.divisions.filter((d) => d !== div)
                        : [...formData.divisions, div],
                    );
                  }}
                  className={cn(
                    "px-4 py-2 rounded-full text-[13px] font-medium border transition-all cursor-pointer flex items-center gap-1.5",
                    selected
                      ? "bg-[#E8F5ED] border-[#009A60] text-[#009A60] font-semibold shadow-2xs"
                      : "bg-white border-[#E1EFE5] text-[#475569] hover:border-[#009A60]/50 hover:text-[#0F172A]",
                  )}
                >
                  <span>{div}</span>
                  {selected && <X className="w-3.5 h-3.5 text-[#009A60]" />}
                </button>
              );
            })}
          </div>

          {formData.divisions.length === 0 && showValidation && (
            <p className="text-[12px] font-medium text-rose-500">
              Please select at least one division.
            </p>
          )}

          {formData.divisions.length > 0 && courseTeeBoxes.length > 0 && (
            <div className="rounded-2xl bg-[#F5FAF6] border border-[#E1EFE5] p-4 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Flag className="w-4 h-4 text-[#009A60]" />
                  <span className="text-[13px] font-semibold text-[#0F172A]">
                    Assigned Tee Boxes by Division
                  </span>
                </div>
                <span className="text-[11px] font-semibold uppercase tracking-[0.12em] text-[#009A60] bg-[#E8F5ED] px-2.5 py-0.5 rounded-full">
                  Auto-Synced from Course
                </span>
              </div>
              <p className="text-[12px] text-[#64748B]">
                Each division is automatically matched to its corresponding tee box on the selected course for WHS Course Handicap &amp; scoring. You can override any division below.
              </p>
              <div className="space-y-2.5">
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
                        className="grid grid-cols-1 lg:grid-cols-[150px_auto_minmax(0,1fr)] items-center gap-3.5 lg:gap-5 rounded-xl bg-white border border-[#E1EFE5] px-4 py-3.5"
                      >
                        <div className="min-w-0">
                          <span className="text-[14px] font-semibold text-[#0F172A] block truncate">
                            {div}
                          </span>
                          <span className="text-[12px] font-normal text-[#64748B] block mt-0.5">
                            Men &amp; Women
                          </span>
                        </div>
                        <div className="hidden lg:block w-px self-stretch bg-[#E1EFE5] shrink-0" />
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 min-w-0">
                          {/* Men's Tee */}
                          <div className="min-w-0">
                            <label className="text-[11px] font-medium uppercase tracking-[0.14em] text-[#94A3B8] mb-1.5 block">
                              Men&apos;s Tee
                            </label>
                            <select
                              value={maleTeeId}
                              onChange={(e) =>
                                set("divisionTeeMap", {
                                  ...(formData.divisionTeeMap || {}),
                                  [maleKey]: e.target.value,
                                  [div]: e.target.value,
                                })
                              }
                              className="w-full h-11 px-3.5 rounded-xl border border-[#E1EFE5] bg-white text-[14px] font-medium text-[#0F172A] focus:outline-none focus:border-[#009A60] focus:ring-4 focus:ring-[#009A60]/10 transition-all"
                            >
                              {maleOptions.map((tb) => (
                                <option key={tb.id} value={tb.id}>
                                  {tb.name} ({tb.gender || "Mixed"} · {getTeeDivisionLabel(tb.division)})
                                </option>
                              ))}
                            </select>
                            {maleTee && (
                              <p className="text-[12px] text-[#64748B] mt-1 truncate">
                                {maleTee.yardage ? `${Number(maleTee.yardage).toLocaleString()} yd` : "—"}
                                {maleTee.rating ? ` · CR ${maleTee.rating}` : ""}
                                {maleTee.slope ? ` / Slope ${maleTee.slope}` : ""}
                              </p>
                            )}
                          </div>

                          {/* Women's Tee */}
                          <div className="min-w-0">
                            <label className="text-[11px] font-medium uppercase tracking-[0.14em] text-[#94A3B8] mb-1.5 block">
                              Women&apos;s Tee
                            </label>
                            <select
                              value={femaleTeeId}
                              onChange={(e) =>
                                set("divisionTeeMap", {
                                  ...(formData.divisionTeeMap || {}),
                                  [femaleKey]: e.target.value,
                                })
                              }
                              className="w-full h-11 px-3.5 rounded-xl border border-[#E1EFE5] bg-white text-[14px] font-medium text-[#0F172A] focus:outline-none focus:border-[#009A60] focus:ring-4 focus:ring-[#009A60]/10 transition-all"
                            >
                              {femaleOptions.map((tb) => (
                                <option key={tb.id} value={tb.id}>
                                  {tb.name} ({tb.gender || "Mixed"} · {getTeeDivisionLabel(tb.division)})
                                </option>
                              ))}
                            </select>
                            {femaleTee && (
                              <p className="text-[12px] text-[#64748B] mt-1 truncate">
                                {femaleTee.yardage ? `${Number(femaleTee.yardage).toLocaleString()} yd` : "—"}
                                {femaleTee.rating ? ` · CR ${femaleTee.rating}` : ""}
                                {femaleTee.slope ? ` / Slope ${femaleTee.slope}` : ""}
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
                      className="grid grid-cols-1 sm:grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-center gap-3 sm:gap-5 rounded-xl bg-white border border-[#E1EFE5] px-4 py-3"
                    >
                      <div className="min-w-0">
                        <span className="text-[14px] font-semibold text-[#0F172A] block truncate">{div}</span>
                        {selectedTee && (
                          <p className="text-[12px] text-[#64748B] mt-0.5 truncate">
                            {selectedTee.gender || "Mixed"} · {getTeeDivisionLabel(selectedTee.division)} ·{" "}
                            {selectedTee.yardage ? `${Number(selectedTee.yardage).toLocaleString()} yd` : "—"}
                            {selectedTee.rating ? ` · CR ${selectedTee.rating}` : ""}
                            {selectedTee.slope ? ` / Slope ${selectedTee.slope}` : ""}
                          </p>
                        )}
                      </div>
                      <div className="hidden sm:block w-px h-9 bg-[#E1EFE5] shrink-0" />
                      <select
                        value={selectedTeeId}
                        onChange={(e) =>
                          set("divisionTeeMap", {
                            ...(formData.divisionTeeMap || {}),
                            [div]: e.target.value,
                          })
                        }
                        className="w-full h-11 px-3.5 rounded-xl border border-[#E1EFE5] bg-white text-[14px] font-medium text-[#0F172A] focus:outline-none focus:border-[#009A60] focus:ring-4 focus:ring-[#009A60]/10 transition-all"
                      >
                        {options.map((tb) => (
                          <option key={tb.id} value={tb.id}>
                            {tb.name} ({tb.gender || "Mixed"} · {getTeeDivisionLabel(tb.division)})
                          </option>
                        ))}
                      </select>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {isProOnlyTournament(formData.divisions) && (
            <div className="rounded-2xl bg-[#F5FAF6] border border-[#E1EFE5] p-4 sm:p-5 space-y-3.5">
              <div className="flex items-start gap-2.5">
                <ShieldCheckIcon className="w-5 h-5 text-[#009A60] shrink-0 mt-0.5" />
                <div>
                  <h5 className="text-[14px] font-semibold text-[#0F172A]">
                    Pro Tour Entry Eligibility
                  </h5>
                  <p className="text-[13px] font-normal text-[#64748B] mt-0.5">
                    Choose whether elite Category 1 Amateurs may compete alongside Verified Professionals, or restrict registration strictly to Professionals.
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                <button
                  type="button"
                  onClick={() => set("strictProOnly", false)}
                  className={cn(
                    "text-left rounded-xl border p-3.5 transition-all cursor-pointer",
                    !formData.strictProOnly
                      ? "bg-white border-[#009A60] ring-2 ring-[#009A60]/15 shadow-2xs"
                      : "bg-white/70 border-[#E1EFE5] hover:border-[#009A60]/40",
                  )}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[13.5px] font-semibold text-[#0F172A]">
                      Pros &amp; Category 1 Amateurs
                    </span>
                    <span className="text-[10px] font-semibold uppercase tracking-[0.1em] px-2 py-0.5 rounded-full bg-[#E8F5ED] text-[#009A60]">
                      Recommended
                    </span>
                  </div>
                  <p className="text-[12.5px] font-normal text-[#64748B] mt-1.5 leading-relaxed">
                    Open to <strong className="font-medium text-[#0F172A]">Verified Professionals</strong> and{" "}
                    <strong className="font-medium text-[#0F172A]">Category 1 Amateurs (HCP ≤ 5.0)</strong>. Amateurs play scratch (gross) for trophy / Low Amateur honours and waive cash purse payouts above R&amp;A/USGA limits. Category 2–6 amateurs are automatically blocked.
                  </p>
                </button>

                <button
                  type="button"
                  onClick={() => set("strictProOnly", true)}
                  className={cn(
                    "text-left rounded-xl border p-3.5 transition-all cursor-pointer",
                    formData.strictProOnly
                      ? "bg-white border-[#009A60] ring-2 ring-[#009A60]/15 shadow-2xs"
                      : "bg-white/70 border-[#E1EFE5] hover:border-[#009A60]/40",
                  )}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[13.5px] font-semibold text-[#0F172A]">
                      Strict Pro-Only (No Amateurs)
                    </span>
                    <span className="text-[10px] font-semibold uppercase tracking-[0.1em] px-2 py-0.5 rounded-full bg-slate-100 text-[#475569]">
                      Closed Tour
                    </span>
                  </div>
                  <p className="text-[12.5px] font-normal text-[#64748B] mt-1.5 leading-relaxed">
                    Closed professional event. <strong className="font-medium text-[#0F172A]">Verified Professionals only</strong> — all Amateur entries (including Category 1 &amp; scratch amateurs) are blocked at registration.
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
