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

function autoMatchTeeForDivision(
  div: string,
  teeBoxes: TeeBox[],
  genderRestriction?: string,
): TeeBox | undefined {
  const valid = teeBoxes.filter((t) => Boolean(t.id));
  if (!valid.length) return undefined;
  const d = div.toLowerCase();
  const wantsWomen =
    genderRestriction === "FEMALE_ONLY" || /lad(y|ies)|women|female/.test(d);
  const targetTier = /pro|champ|tour/.test(d)
    ? "PRO"
    : /junior|beginner|youth/.test(d)
      ? "JUNIOR"
      : /senior|veteran|forward/.test(d)
        ? "SENIOR"
        : "AMATEUR";

  const genderPool = valid.filter((tb) => {
    const g = (tb.gender || "Mixed").toLowerCase();
    return wantsWomen ? g === "women" || g === "mixed" : g === "men" || g === "mixed";
  });
  const pool = genderPool.length > 0 ? genderPool : valid;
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
  // Automatically sync division -> teeBoxId whenever divisions or course teeBoxes change
  useEffect(() => {
    if (!formData.divisions.length || !courseTeeBoxes.length) return;
    const validIds = new Set(courseTeeBoxes.map((t) => t.id).filter(Boolean));
    const currentMap = formData.divisionTeeMap || {};
    const nextMap: Record<string, string> = {};
    let changed = false;

    for (const div of formData.divisions) {
      const existingId = currentMap[div];
      if (existingId && validIds.has(existingId)) {
        nextMap[div] = existingId;
      } else {
        const matched = autoMatchTeeForDivision(
          div,
          courseTeeBoxes,
          formData.genderRestriction,
        );
        if (matched?.id) {
          nextMap[div] = matched.id;
          changed = true;
        }
      }
    }

    if (
      changed ||
      Object.keys(currentMap).some((k) => !formData.divisions.includes(k))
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
              <div className="space-y-2">
                {formData.divisions.map((div) => {
                  const selectedTeeId = formData.divisionTeeMap?.[div] || "";
                  const selectedTee = courseTeeBoxes.find((t) => t.id === selectedTeeId);
                  return (
                    <div
                      key={div}
                      className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 rounded-xl bg-white border border-[#E1EFE5] px-3.5 py-2.5"
                    >
                      <div className="min-w-0">
                        <span className="text-[13px] font-semibold text-[#0F172A]">{div}</span>
                        {selectedTee && (
                          <p className="text-[11px] text-[#64748B]">
                            {selectedTee.gender || "Mixed"} · {getTeeDivisionLabel(selectedTee.division)} ·{" "}
                            {selectedTee.yardage ? `${Number(selectedTee.yardage).toLocaleString()} yd` : "—"}
                            {selectedTee.rating ? ` · CR ${selectedTee.rating}` : ""}
                            {selectedTee.slope ? ` / Slope ${selectedTee.slope}` : ""}
                          </p>
                        )}
                      </div>
                      <select
                        value={selectedTeeId}
                        onChange={(e) =>
                          set("divisionTeeMap", {
                            ...(formData.divisionTeeMap || {}),
                            [div]: e.target.value,
                          })
                        }
                        className="h-9 px-3 rounded-lg border border-[#E1EFE5] bg-[#FAFCFB] text-[13px] font-medium text-[#0F172A] focus:outline-none focus:border-[#009A60] focus:ring-2 focus:ring-[#E8F5ED] sm:w-64"
                      >
                        {courseTeeBoxes
                          .filter((t) => Boolean(t.id))
                          .map((tb) => (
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
            <div className="flex items-start gap-2.5 rounded-xl bg-[#F5FAF6] border border-[#E1EFE5] px-4 py-3 text-[13px] text-[#334155]">
              <ShieldCheckIcon className="w-4.5 h-4.5 text-[#009A60] shrink-0 mt-0.5" />
              <span>
                <strong className="font-semibold text-[#0F172A]">PRO Tour Event:</strong> Verified Professionals and eligible Amateurs (controlled via Handicap Restrictions &amp; Visibility) can register. Under R&amp;A/USGA rules, Amateur entrants compete for trophy/Low Amateur honours and do not receive cash prize money.
              </span>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
