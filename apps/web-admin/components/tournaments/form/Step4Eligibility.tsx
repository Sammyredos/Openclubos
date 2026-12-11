"use client";

import React, { useEffect } from "react";
import { Input, SearchableSelect } from "@/components/ui/input";
import { cn, isProOnlyTournament, normalizeTournamentDivisions } from "@/lib/utils";
import { InformationCircleIcon } from "@heroicons/react/24/solid";
import { Lock, Users } from "lucide-react";
import { Field } from "./FormPrimitives";
import type { RuleModalState, TournamentEditLocks, TournamentFormData } from "./tournamentFormTypes";

export interface Step4EligibilityProps {
  formData: TournamentFormData;
  setFormData: React.Dispatch<React.SetStateAction<TournamentFormData>>;
  set: (field: string, value: any) => void;
  isMultiDay: boolean;
  setRuleModal: React.Dispatch<React.SetStateAction<RuleModalState | null>>;
  setStep: React.Dispatch<React.SetStateAction<number>>;
  editLocks?: TournamentEditLocks | null;
}

export function Step4Eligibility({
  formData,
  setFormData,
  set,
  isMultiDay,
  setRuleModal,
  setStep,
  editLocks,
}: Step4EligibilityProps) {
  const registrationsCount = editLocks?.registrationsCount ?? 0;
  const hasRegistrations = registrationsCount > 0;
  const proOnly = isProOnlyTournament(formData.divisions);
  const tournamentLabel = formData.name.trim() || "Tournament Setup";

  useEffect(() => {
    if (!proOnly) return;
    if (formData.hasHandicapRestriction || formData.minHandicap !== "" || formData.maxHandicap !== "") {
      setFormData((prev) => ({
        ...prev,
        hasHandicapRestriction: false,
        minHandicap: "",
        maxHandicap: "",
      }));
    }
  }, [proOnly, formData.hasHandicapRestriction, formData.minHandicap, formData.maxHandicap, setFormData]);

  const showEligibilityLockModal = (
    title: string,
    heading: string,
    description: React.ReactNode,
    rightTag: string,
  ) => {
    setRuleModal({
      title,
      subtitle: `Eligibility & Capacity · ${tournamentLabel}`,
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
  return (
    <div className="animate-in fade-in slide-in-from-bottom-4 duration-300">
      <div className="px-6 py-4 border-b border-[#E1EFE5] bg-[#FAFCFB] flex items-center gap-3.5">
        <div className="w-10 h-10 rounded-xl bg-[#E8F5ED] flex items-center justify-center text-[#009A60] shrink-0">
          <Users className="w-4.5 h-4.5" />
        </div>
        <div>
          <h4 className="text-[16px] font-semibold text-[#0F172A]">Eligibility &amp; Capacity</h4>
          <p className="text-[14px] font-normal text-[#64748B]">
            Configure who can participate in this tournament and set capacity limits
          </p>
        </div>
      </div>

      <div className="p-6 space-y-6">
        {/* ── Player Capacity & Waitlist ── */}
        <div className="space-y-4">
          <div>
            <h4 className="text-[16px] font-semibold text-[#0F172A]">Player Capacity</h4>
            <p className="text-[14px] font-normal text-[#64748B]">
              Set maximum player limits and configure queue overflow.
            </p>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            <Field label="Max Total Players">
              <Input
                type="number"
                min={hasRegistrations ? registrationsCount : 1}
                value={formData.maxPlayers}
                placeholder="e.g. 144"
                onChange={(e) => set("maxPlayers", e.target.value)}
                onBlur={() => {
                  if (
                    hasRegistrations &&
                    formData.maxPlayers !== "" &&
                    Number(formData.maxPlayers) > 0 &&
                    Number(formData.maxPlayers) < registrationsCount
                  ) {
                    const attempted = Number(formData.maxPlayers);
                    set("maxPlayers", String(registrationsCount));
                    showEligibilityLockModal(
                      "Capacity Too Low",
                      "Cannot set capacity below registered players",
                      <>
                        You entered <strong className="font-semibold text-[#0F172A]">{attempted}</strong>, but{" "}
                        <strong className="font-semibold text-[#0F172A]">{registrationsCount} player{registrationsCount === 1 ? "" : "s"}</strong>{" "}
                        are already registered. Max capacity has been set to the minimum allowed ({registrationsCount}).
                      </>,
                      "CAPACITY FLOOR",
                    );
                  }
                }}
              />
              <div className="mt-2.5 rounded-2xl bg-[#F4FBF7] border border-[#E1EFE5] px-4 py-3.5 flex items-center gap-2.5">
                <InformationCircleIcon className="w-4 h-4 text-[#009A60] shrink-0" />
                <p className="text-[13px] font-medium text-[#009A60]">
                  {hasRegistrations
                    ? `Minimum allowed: ${registrationsCount} (currently registered). Leave empty for unlimited.`
                    : "Leave empty for unlimited players."}
                </p>
              </div>
            </Field>
          </div>

          <div
            className={cn(
              "rounded-2xl border px-5 py-4 cursor-pointer transition-all bg-white flex items-center justify-between gap-4",
              formData.enableWaitlist
                ? "border-[#009A60] bg-[#F4FDF8]"
                : "border-[#E1EFE5] hover:border-[#D1E5D8]",
            )}
            onClick={() => set("enableWaitlist", !formData.enableWaitlist)}
          >
            <div>
              <p className="text-[14px] font-semibold text-[#0F172A]">Enable waitlist</p>
              <p className="text-[13px] font-normal text-[#64748B] leading-snug mt-0.5">
                Allow players to join a queue if the tournament reaches max capacity.
              </p>
            </div>
            <div
              className={cn(
                "relative w-11 h-6 rounded-full transition-colors flex-shrink-0",
                formData.enableWaitlist ? "bg-[#009A60]" : "bg-[#D1DDD6]",
              )}
            >
              <div
                className={cn(
                  "absolute top-1 w-4 h-4 rounded-full bg-white shadow transition-all",
                  formData.enableWaitlist ? "left-6" : "left-1",
                )}
              />
            </div>
          </div>
        </div>

        <hr className="border-t border-[#E1EFE5]" />

        {/* ── Gender Restrictions ── */}
        <div className="space-y-4">
          <div>
            <h4 className="text-[16px] font-semibold text-[#0F172A]">Gender Restriction</h4>
            <p className="text-[14px] font-normal text-[#64748B]">
              Specify if this tournament is restricted to a specific gender.
            </p>
          </div>
          <div className="flex p-1.5 rounded-2xl bg-[#F5F7F6] border border-[#E8ECEA] gap-1">
            {[
              { value: "MIXED", label: "Mixed (Everyone)" },
              { value: "MALE_ONLY", label: "Male Only" },
              { value: "FEMALE_ONLY", label: "Female Only" },
            ].map(({ value, label }) => {
              const active = formData.genderRestriction === value;
              return (
                <button
                  key={value}
                  type="button"
                  onClick={() => {
                    if (hasRegistrations && value !== formData.genderRestriction) {
                      showEligibilityLockModal(
                        "Gender Restriction Locked",
                        "Cannot change gender restriction",
                        <>
                          <strong className="font-semibold text-[#0F172A]">{registrationsCount} player{registrationsCount === 1 ? "" : "s"}</strong>{" "}
                          have already registered. Changing the gender restriction now could disqualify already-registered players.
                        </>,
                        "GENDER LOCKED",
                      );
                      return;
                    }
                    set("genderRestriction", value);
                  }}
                  className={cn(
                    "flex-1 flex flex-col items-center justify-center py-2.5 rounded-xl text-[14px] transition-all cursor-pointer",
                    active
                      ? "bg-[#009A60] text-white font-semibold shadow-xs"
                      : "bg-transparent text-[#475569] hover:text-[#0F172A] font-medium",
                    hasRegistrations && !active && "opacity-60",
                  )}
                >
                  <span className="inline-flex items-center gap-1.5">
                    {hasRegistrations && active && <Lock className="w-3.5 h-3.5 text-white/85" />}
                    <span>{label}</span>
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        <hr className="border-t border-[#E1EFE5]" />

        {/* Handicap Restrictions Section */}
        <div className="space-y-5">
          <div
            className={cn(
              "flex items-center justify-between cursor-pointer",
              proOnly && "opacity-65",
            )}
            onClick={() => {
              if (proOnly) {
                setRuleModal({
                  title: "Handicap Restrictions Disabled",
                  subtitle: `Eligibility & Capacity · ${tournamentLabel}`,
                  iconType: "warning",
                  heading: "Not available for Pro-Only tournaments",
                  description: (
                    <>
                      <strong className="font-semibold text-[#0F172A]">Professional Only</strong> tournaments are played off scratch (Gross) with no handicap limits. To enable handicap restrictions, include an Amateur or Category division in Step 3.
                    </>
                  ),
                  contextNote: {
                    left: (
                      <>
                        Active Division: <strong className="font-semibold text-[#0F172A]">Professional Only</strong>
                      </>
                    ),
                    right: "NO HANDICAP LIMIT",
                  },
                  cancelLabel: "Got It",
                  hideAction: true,
                });
                return;
              }
              const next = !formData.hasHandicapRestriction;
              if (hasRegistrations && !editLocks?.originalHasHandicapRestriction && next) {
                showEligibilityLockModal(
                  "Handicap Restriction Locked",
                  "Cannot enable handicap restrictions",
                  <>
                    <strong className="font-semibold text-[#0F172A]">{registrationsCount} player{registrationsCount === 1 ? "" : "s"}</strong>{" "}
                    have already registered without a handicap limit. Enabling restrictions now would retroactively disqualify existing registrants.
                  </>,
                  "ELIGIBILITY LOCKED",
                );
                return;
              }
              set("hasHandicapRestriction", next);
              if (next && formData.minHandicap === "") {
                set("minHandicap", "0");
              }
            }}
          >
            <div>
              <div className="flex items-center gap-2">
                <h4 className="text-[16px] font-semibold text-[#0F172A]">Handicap Restrictions</h4>
                {proOnly && (
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-slate-100 text-[#64748B] text-[11px] font-semibold uppercase tracking-wide">
                    <Lock className="w-3 h-3" />
                    Disabled for Pro Only
                  </span>
                )}
              </div>
              <p className="text-[14px] font-normal text-[#64748B]">
                {proOnly
                  ? "Disabled for Pro-Only tournaments — professionals compete off scratch with no handicap restrictions."
                  : "Restrict entry based on player skill level."}
              </p>
            </div>
            <div
              className={cn(
                "relative w-11 h-6 rounded-full transition-colors flex-shrink-0",
                !proOnly && formData.hasHandicapRestriction ? "bg-[#009A60]" : "bg-[#D1DDD6]",
              )}
            >
              <div
                className={cn(
                  "absolute top-1 w-4 h-4 rounded-full bg-white shadow transition-all",
                  !proOnly && formData.hasHandicapRestriction ? "left-6" : "left-1",
                )}
              />
            </div>
          </div>

          {!proOnly && formData.hasHandicapRestriction && (
            <div className="pt-4 border-t border-[#E1EFE5] animate-in slide-in-from-top-2 fade-in duration-200">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                <Field label="Minimum Handicap" required>
                  <Input
                    type="number"
                    min={-10}
                    max={54}
                    step="0.1"
                    value={formData.minHandicap}
                    onChange={(e) => set("minHandicap", e.target.value)}
                    onBlur={() => {
                      if (
                        hasRegistrations &&
                        editLocks?.originalHasHandicapRestriction &&
                        editLocks.originalMinHandicap !== null &&
                        formData.minHandicap !== "" &&
                        Number(formData.minHandicap) > editLocks.originalMinHandicap
                      ) {
                        set("minHandicap", String(editLocks.originalMinHandicap));
                        showEligibilityLockModal(
                          "Cannot Tighten Minimum Handicap",
                          "Minimum handicap cannot be raised",
                          <>
                            Minimum handicap was published at{" "}
                            <strong className="font-semibold text-[#0F172A]">{editLocks.originalMinHandicap}</strong>{" "}
                            and players have already registered. You can widen the range (lower the minimum), but not tighten it.
                          </>,
                          "NO TIGHTENING",
                        );
                      }
                    }}
                    placeholder="0"
                  />
                </Field>
                <Field label="Maximum Handicap" required>
                  <Input
                    type="number"
                    min={-10}
                    max={54}
                    step="0.1"
                    value={formData.maxHandicap}
                    onChange={(e) => set("maxHandicap", e.target.value)}
                    onBlur={() => {
                      if (
                        hasRegistrations &&
                        editLocks?.originalHasHandicapRestriction &&
                        editLocks.originalMaxHandicap !== null &&
                        formData.maxHandicap !== "" &&
                        Number(formData.maxHandicap) < editLocks.originalMaxHandicap
                      ) {
                        set("maxHandicap", String(editLocks.originalMaxHandicap));
                        showEligibilityLockModal(
                          "Cannot Tighten Maximum Handicap",
                          "Maximum handicap cannot be lowered",
                          <>
                            Maximum handicap was published at{" "}
                            <strong className="font-semibold text-[#0F172A]">{editLocks.originalMaxHandicap}</strong>{" "}
                            and players have already registered. You can widen the range (raise the maximum), but not tighten it.
                          </>,
                          "NO TIGHTENING",
                        );
                      }
                    }}
                    placeholder="54"
                  />
                </Field>
              </div>
              <div className="mt-3 rounded-2xl bg-[#F4FBF7] border border-[#E1EFE5] px-4 py-3.5 flex items-center gap-2.5">
                <InformationCircleIcon className="w-4 h-4 text-[#009A60] shrink-0" />
                <p className="text-[13px] font-medium text-[#009A60]">
                  Only players with a handicap within this range will be allowed to register.
                </p>
              </div>
            </div>
          )}
        </div>

        <hr className="border-t border-[#E1EFE5]" />

        {/* Cut Rules */}
        <div className="space-y-5">
          <div
            className="flex items-center justify-between cursor-pointer"
            onClick={() => {
              if (!isMultiDay) {
                setRuleModal({
                  title: "Multi-Day Tournament Required",
                  subtitle: `Eligibility & Capacity · ${formData.name.trim() || "Tournament Setup"}`,
                  iconType: "warning",
                  heading: "Make Cut requires a multi-day schedule",
                  description: (
                    <>
                      <strong className="font-semibold text-[#0F172A]">Make Cut</strong> is only available for multi-day tournaments. Switch your tournament duration to{" "}
                      <strong className="font-semibold text-[#0F172A]">Multi-Day</strong> in the Schedule step to enable cut rules.
                    </>
                  ),
                  contextNote: {
                    left: (
                      <>
                        Required: <strong className="font-semibold text-[#0F172A]">Select Multi-Day in Schedule</strong>
                      </>
                    ),
                    right: "MULTI-DAY ONLY",
                  },
                  cancelLabel: "Stay Here",
                  actionLabel: "Go to Schedule",
                  onAction: () => {
                    setRuleModal(null);
                    setStep(2);
                  },
                });
                return;
              }
              set("enableCut", !formData.enableCut);
            }}
          >
            <div>
              <h4
                className={cn(
                  "text-[16px] font-semibold",
                  !isMultiDay ? "text-[#94A3B8]" : "text-[#0F172A]",
                )}
              >
                Make Cut
              </h4>
              <p
                className={cn(
                  "text-[14px] font-normal",
                  !isMultiDay ? "text-[#94A3B8]" : "text-[#64748B]",
                )}
              >
                Automatically eliminate players after a specific round{" "}
                {!isMultiDay && "(Requires Multi-Day)"}
              </p>
            </div>
            <div
              className={cn(
                "relative w-11 h-6 rounded-full transition-colors flex-shrink-0",
                formData.enableCut && isMultiDay ? "bg-[#009A60]" : "bg-[#D1DDD6]",
                !isMultiDay && "opacity-60",
              )}
            >
              <div
                className={cn(
                  "absolute top-1 w-4 h-4 rounded-full bg-white shadow transition-all",
                  formData.enableCut && isMultiDay ? "left-6" : "left-1",
                )}
              />
            </div>
          </div>

          {formData.enableCut && isMultiDay && (
            <div className="pt-4 border-t border-[#E1EFE5] animate-in slide-in-from-top-2 fade-in duration-200">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                <Field label="Cut After What Day" required>
                  <Input
                    type="number"
                    value={formData.cutAfterRound}
                    onChange={(e) => set("cutAfterRound", e.target.value)}
                    placeholder="e.g. 2"
                    min="1"
                    max={(() => {
                      if (!formData.startDate) return undefined;
                      const start = new Date(formData.startDate);
                      const end = formData.endDate ? new Date(formData.endDate) : start;
                      return Math.max(
                        1,
                        Math.round((end.getTime() - start.getTime()) / (1000 * 60 * 60 * 24)),
                      );
                    })()}
                  />
                </Field>
                <Field label="Cut Method" required>
                  <SearchableSelect
                    value={formData.cutMethod === "DIVISION" ? "OVERALL" : formData.cutMethod}
                    onValueChange={(v) => {
                      if (v === "OVERALL") {
                        set("cutMethod", formData.cutMethod === "DIVISION" ? "DIVISION" : "OVERALL");
                      } else {
                        set("cutMethod", v as "WITHIN_STROKES" | "TARGET_SCORE");
                      }
                    }}
                    options={[
                      { value: "OVERALL", label: "Top Players & Ties" },
                      { value: "WITHIN_STROKES", label: "Within Strokes of the Leader" },
                      { value: "TARGET_SCORE", label: "Cut by Score (e.g. +8 or Better)" },
                    ]}
                    searchable={false}
                    className="w-full"
                  />
                </Field>
              </div>

              {formData.cutMethod === "TARGET_SCORE" ? (
                <div className="mt-4 space-y-3 animate-in slide-in-from-top-2 fade-in duration-200">
                  <Field
                    label={
                      formData.format === "STABLEFORD"
                        ? "Minimum Points to Advance"
                        : "Maximum Score to Advance (To Par)"
                    }
                    required
                  >
                    {formData.format === "STABLEFORD" ? (
                      <div className="flex items-center h-11 rounded-xl border border-[#E8ECEA] shadow-xs bg-[#F5F7F6] focus-within:bg-white focus-within:border-[#12A862] focus-within:ring-[3px] focus-within:ring-[#12A862]/25 transition-all overflow-hidden">
                        <span className="px-3.5 h-full flex items-center text-[13px] font-semibold text-[#009A60] bg-[#E8F5ED] border-r border-[#E1EFE5] select-none shrink-0">
                          At least
                        </span>
                        <input
                          type="number"
                          value={formData.targetCutScore}
                          onChange={(e) => set("targetCutScore", e.target.value)}
                          placeholder="60"
                          min={1}
                          max={200}
                          className="flex-1 min-w-0 h-full px-3.5 bg-transparent text-[15px] font-medium text-[#0F172A] placeholder:text-[#94A3B8] focus:outline-none"
                        />
                        <span className="px-3.5 h-full flex items-center text-[13px] font-medium text-[#64748B] bg-[#FAFCFB] border-l border-[#E1EFE5] select-none shrink-0">
                          Points or More
                        </span>
                      </div>
                    ) : (
                      (() => {
                        const rawStr = String(formData.targetCutScore ?? "");
                        const parsed = Number(rawStr);
                        const isNeg =
                          rawStr.startsWith("-") || (rawStr !== "" && !isNaN(parsed) && parsed < 0);
                        const isZero = rawStr !== "" && !isNaN(parsed) && parsed === 0;
                        const displayVal =
                          rawStr === ""
                            ? ""
                            : rawStr === "-"
                              ? "-"
                              : isZero
                                ? "E"
                                : parsed > 0
                                  ? `+${parsed}`
                                  : String(parsed);

                        return (
                          <div className="flex items-center h-11 rounded-xl border border-[#E8ECEA] shadow-xs bg-[#F5F7F6] focus-within:bg-white focus-within:border-[#12A862] focus-within:ring-[3px] focus-within:ring-[#12A862]/25 transition-all overflow-hidden">
                            <span className="px-3.5 h-full flex items-center text-[13px] font-semibold text-[#009A60] bg-[#E8F5ED] border-r border-[#E1EFE5] select-none shrink-0">
                              Score
                            </span>
                            <div className="h-full flex items-center px-1.5 gap-1 bg-[#FAFCFB] border-r border-[#E1EFE5] shrink-0">
                              <button
                                type="button"
                                onClick={() => {
                                  const absVal = Math.abs(Number(rawStr) || 0);
                                  set("targetCutScore", String(absVal));
                                }}
                                className={cn(
                                  "w-7 h-7 rounded-lg text-[14px] font-semibold flex items-center justify-center transition-colors cursor-pointer",
                                  !isNeg && !isZero
                                    ? "bg-[#009A60] text-white shadow-xs"
                                    : "bg-transparent text-[#64748B] hover:bg-[#E8F5ED] hover:text-[#009A60]",
                                )}
                                title="Over Par (+)"
                              >
                                +
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  const absVal = Math.abs(Number(rawStr) || 0);
                                  set("targetCutScore", absVal === 0 ? "-" : String(-absVal));
                                }}
                                className={cn(
                                  "w-7 h-7 rounded-lg text-[14px] font-semibold flex items-center justify-center transition-colors cursor-pointer",
                                  isNeg
                                    ? "bg-[#009A60] text-white shadow-xs"
                                    : "bg-transparent text-[#64748B] hover:bg-[#E8F5ED] hover:text-[#009A60]",
                                )}
                                title="Under Par (−)"
                              >
                                −
                              </button>
                            </div>
                            <input
                              type="text"
                              inputMode="numeric"
                              value={displayVal}
                              onChange={(e) => {
                                const input = e.target.value.trim();
                                if (input === "") {
                                  set("targetCutScore", "");
                                  return;
                                }
                                if (input.toUpperCase() === "E") {
                                  set("targetCutScore", "0");
                                  return;
                                }
                                if (input === "-" || input === "+") {
                                  set("targetCutScore", input === "-" ? "-" : "");
                                  return;
                                }
                                const cleaned = input.replace(/[^0-9+-]/g, "");
                                const num = parseInt(cleaned, 10);
                                if (!isNaN(num)) {
                                  const clamped = Math.max(-30, Math.min(100, num));
                                  set("targetCutScore", String(clamped));
                                }
                              }}
                              placeholder="+8"
                              className="flex-1 min-w-0 h-full px-3.5 bg-transparent text-[15px] font-semibold text-[#0F172A] placeholder:text-[#94A3B8] focus:outline-none"
                            />
                            <span className="px-3.5 h-full flex items-center text-[13px] font-medium text-[#64748B] bg-[#FAFCFB] border-l border-[#E1EFE5] select-none shrink-0">
                              to Par or Better
                            </span>
                          </div>
                        );
                      })()
                    )}
                  </Field>
                  <div className="rounded-2xl bg-[#F4FBF7] border border-[#E1EFE5] px-4 py-3.5 flex items-center gap-2.5">
                    <InformationCircleIcon className="w-4 h-4 text-[#009A60] shrink-0" />
                    <p className="text-[13px] font-medium text-[#009A60]">
                      {formData.format === "STABLEFORD"
                        ? `Anyone with ${formData.targetCutScore || 60} points or more after Day ${formData.cutAfterRound || 2} advances; anyone below misses the cut.`
                        : (() => {
                            const n = Number(formData.targetCutScore);
                            const formatted =
                              formData.targetCutScore === "" ||
                              formData.targetCutScore === "-" ||
                              isNaN(n)
                                ? "+8"
                                : n === 0
                                  ? "Even Par (E)"
                                  : n > 0
                                    ? `+${n}`
                                    : `${n}`;
                            return `Anyone shooting ${formatted} or better after Day ${formData.cutAfterRound || 2} advances; anyone above ${formatted} misses the cut.`;
                          })()}
                    </p>
                  </div>
                </div>
              ) : formData.cutMethod === "WITHIN_STROKES" ? (
                <div className="mt-4 space-y-4 animate-in slide-in-from-top-2 fade-in duration-200">
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                    <Field label="Strokes Behind Leader" required>
                      <div className="flex items-center h-11 rounded-xl border border-[#E8ECEA] shadow-xs bg-[#F5F7F6] focus-within:bg-white focus-within:border-[#12A862] focus-within:ring-[3px] focus-within:ring-[#12A862]/25 transition-all overflow-hidden">
                        <span className="px-3.5 h-full flex items-center text-[13px] font-semibold text-[#009A60] bg-[#E8F5ED] border-r border-[#E1EFE5] select-none shrink-0">
                          Within
                        </span>
                        <input
                          type="number"
                          value={formData.strokesFromLead}
                          onChange={(e) => set("strokesFromLead", e.target.value)}
                          placeholder="10"
                          min="1"
                          className="flex-1 min-w-0 h-full px-3.5 bg-transparent text-[15px] font-medium text-[#0F172A] placeholder:text-[#94A3B8] focus:outline-none"
                        />
                        <span className="px-3.5 h-full flex items-center text-[13px] font-medium text-[#64748B] bg-[#FAFCFB] border-l border-[#E1EFE5] select-none shrink-0">
                          Strokes of Lead
                        </span>
                      </div>
                    </Field>
                    <Field label="Also Include Top Position" optional>
                      <div className="flex items-center h-11 rounded-xl border border-[#E8ECEA] shadow-xs bg-[#F5F7F6] focus-within:bg-white focus-within:border-[#12A862] focus-within:ring-[3px] focus-within:ring-[#12A862]/25 transition-all overflow-hidden">
                        <span className="px-3.5 h-full flex items-center text-[13px] font-semibold text-[#009A60] bg-[#E8F5ED] border-r border-[#E1EFE5] select-none shrink-0">
                          Top
                        </span>
                        <input
                          type="number"
                          value={formData.cutLine}
                          onChange={(e) => set("cutLine", e.target.value)}
                          placeholder="e.g. 50"
                          min="1"
                          className="flex-1 min-w-0 h-full px-3.5 bg-transparent text-[15px] font-medium text-[#0F172A] placeholder:text-[#94A3B8] focus:outline-none"
                        />
                        <span className="px-3.5 h-full flex items-center text-[13px] font-medium text-[#64748B] bg-[#FAFCFB] border-l border-[#E1EFE5] select-none shrink-0">
                          &amp; Ties
                        </span>
                      </div>
                    </Field>
                  </div>
                  <div className="rounded-2xl bg-[#F4FBF7] border border-[#E1EFE5] px-4 py-3.5 flex items-center gap-2.5">
                    <InformationCircleIcon className="w-4 h-4 text-[#009A60] shrink-0" />
                    <p className="text-[13px] font-medium text-[#009A60]">
                      {formData.cutLine && Number(formData.cutLine) > 0
                        ? `Masters Rule: Everyone in the Top ${formData.cutLine} & Ties OR within ${formData.strokesFromLead || 10} strokes of the leader will advance.`
                        : `Everyone within ${formData.strokesFromLead || 10} strokes of the leader after Round ${formData.cutAfterRound || 2} will advance; players further behind will miss the cut.`}
                    </p>
                  </div>
                </div>
              ) : (
                <div className="mt-4 space-y-4 animate-in slide-in-from-top-2 fade-in duration-200">
                  <div className="flex p-1.5 rounded-2xl bg-[#F5F7F6] border border-[#E8ECEA] gap-1">
                    <button
                      type="button"
                      onClick={() => set("cutMethod", "OVERALL")}
                      className={cn(
                        "flex-1 flex flex-col items-center justify-center py-2.5 rounded-xl text-[14px] transition-all cursor-pointer",
                        formData.cutMethod === "OVERALL"
                          ? "bg-[#009A60] text-white font-semibold shadow-xs"
                          : "bg-transparent text-[#475569] hover:text-[#0F172A] font-medium",
                      )}
                    >
                      Overall Field
                    </button>
                    <button
                      type="button"
                      onClick={() => set("cutMethod", "DIVISION")}
                      className={cn(
                        "flex-1 flex flex-col items-center justify-center py-2.5 rounded-xl text-[14px] transition-all cursor-pointer",
                        formData.cutMethod === "DIVISION"
                          ? "bg-[#009A60] text-white font-semibold shadow-xs"
                          : "bg-transparent text-[#475569] hover:text-[#0F172A] font-medium",
                      )}
                    >
                      By Division / Category
                    </button>
                  </div>

                  {formData.cutMethod === "OVERALL" ? (
                    <>
                      <Field label="Cut-Off Position (Top N & Ties)" required>
                        <div className="flex items-center h-11 rounded-xl border border-[#E8ECEA] shadow-xs bg-[#F5F7F6] focus-within:bg-white focus-within:border-[#12A862] focus-within:ring-[3px] focus-within:ring-[#12A862]/25 transition-all overflow-hidden">
                          <span className="px-3.5 h-full flex items-center text-[13px] font-semibold text-[#009A60] bg-[#E8F5ED] border-r border-[#E1EFE5] select-none shrink-0">
                            Top
                          </span>
                          <input
                            type="number"
                            value={formData.cutLine}
                            onChange={(e) => set("cutLine", e.target.value)}
                            placeholder="30"
                            min="1"
                            className="flex-1 min-w-0 h-full px-3.5 bg-transparent text-[15px] font-medium text-[#0F172A] placeholder:text-[#94A3B8] focus:outline-none"
                          />
                          <span className="px-3.5 h-full flex items-center text-[13px] font-medium text-[#64748B] bg-[#FAFCFB] border-l border-[#E1EFE5] select-none shrink-0">
                            &amp; Ties
                          </span>
                        </div>
                      </Field>
                      <div className="rounded-2xl bg-[#F4FBF7] border border-[#E1EFE5] px-4 py-3.5 flex items-center gap-2.5">
                        <InformationCircleIcon className="w-4 h-4 text-[#009A60] shrink-0" />
                        <p className="text-[13px] font-medium text-[#009A60]">
                          {formData.cutLine && Number(formData.cutLine) > 0
                            ? `Top ${formData.cutLine} players — including all ties at the cut line — will advance to future rounds; players below the cut line will miss the cut.`
                            : "Top players through this position — including all ties at the cut line — will advance to future rounds; players below the cut line will miss the cut."}
                        </p>
                      </div>
                    </>
                  ) : (
                    (() => {
                      const selectedDivs = normalizeTournamentDivisions(formData.divisions);
                      const hasAmateur = selectedDivs.includes("Amateur");
                      const activeDivs: Array<{ id: string; label: string; sub?: string }> = [];
                      for (const d of selectedDivs) {
                        if (d === "Amateur" && formData.splitAmateurCategories) {
                          activeDivs.push(
                            { id: "Category 1", label: "Amateur — Category 1", sub: "HCP ≤ 5" },
                            { id: "Category 2", label: "Amateur — Category 2", sub: "HCP 5.1 – 12" },
                            { id: "Category 3", label: "Amateur — Category 3", sub: "HCP 12.1 – 20" },
                            { id: "Category 4", label: "Amateur — Category 4", sub: "HCP > 20" },
                          );
                        } else {
                          activeDivs.push({ id: d, label: d });
                        }
                      }
                      const activeGenders: Array<{ key: "MALE" | "FEMALE"; label: string }> =
                        formData.genderRestriction === "MALE_ONLY"
                          ? [{ key: "MALE", label: "Male" }]
                          : formData.genderRestriction === "FEMALE_ONLY"
                            ? [{ key: "FEMALE", label: "Female" }]
                            : [
                                { key: "MALE", label: "Male" },
                                { key: "FEMALE", label: "Female" },
                              ];

                      return (
                        <div className="space-y-3">
                          {hasAmateur && (
                            <div
                              onClick={() =>
                                set("splitAmateurCategories", !formData.splitAmateurCategories)
                              }
                              className={cn(
                                "rounded-xl border px-4 py-3 flex items-center justify-between gap-3 cursor-pointer select-none transition-all bg-[#F5F7F6]",
                                formData.splitAmateurCategories
                                  ? "border-[#009A60] ring-1 ring-[#009A60]/15"
                                  : "border-[#E8ECEA] hover:border-[#D1E5D8]",
                              )}
                            >
                              <div className="min-w-0">
                                <p className="text-[13px] font-semibold text-[#0F172A]">
                                  Split Amateur by Handicap Category (Cat 1 – Cat 4)
                                </p>
                                <p className="text-[12px] text-[#64748B] font-normal mt-0.5">
                                  Set separate cut lines for Category 1, 2, 3, and 4 instead of one combined Amateur cut.
                                </p>
                              </div>
                              <div
                                className={cn(
                                  "relative w-10 h-5 rounded-full transition-colors flex-shrink-0",
                                  formData.splitAmateurCategories ? "bg-[#009A60]" : "bg-[#94A3B8]",
                                )}
                              >
                                <div
                                  className={cn(
                                    "absolute top-0.5 w-4 h-4 rounded-full bg-white shadow-sm transition-all",
                                    formData.splitAmateurCategories ? "left-5" : "left-0.5",
                                  )}
                                />
                              </div>
                            </div>
                          )}

                          <div className="rounded-2xl border border-[#E1EFE5] bg-white overflow-hidden">
                            <div className="bg-[#FAFCFB] border-b border-[#E1EFE5] px-4 py-2.5 grid grid-cols-12 gap-3 text-[11px] font-medium uppercase tracking-[0.14em] text-[#94A3B8]">
                              <div className={activeGenders.length === 2 ? "col-span-4" : "col-span-6"}>
                                Selected Division
                              </div>
                              {activeGenders.map((g) => (
                                <div
                                  key={g.key}
                                  className={activeGenders.length === 2 ? "col-span-4" : "col-span-6"}
                                >
                                  {g.label} Cut Line
                                </div>
                              ))}
                            </div>
                            <div className="divide-y divide-[#E1EFE5]/70">
                              {activeDivs.map((div) => (
                                <div
                                  key={div.id}
                                  className="px-4 py-3 grid grid-cols-12 gap-3 items-center"
                                >
                                  <div className={activeGenders.length === 2 ? "col-span-4" : "col-span-6"}>
                                    <p className="text-[14px] font-medium text-[#0F172A] leading-tight">
                                      {div.label}
                                    </p>
                                    {div.sub && (
                                      <p className="text-[11px] text-[#94A3B8] font-normal mt-0.5">
                                        {div.sub}
                                      </p>
                                    )}
                                  </div>
                                  {activeGenders.map((g) => {
                                    const cellKey = `${div.id}:${g.key}`;
                                    const cellVal = formData.divisionCutLines?.[cellKey] ?? "";
                                    return (
                                      <div
                                        key={cellKey}
                                        className={activeGenders.length === 2 ? "col-span-4" : "col-span-6"}
                                      >
                                        <div className="flex items-center h-11 rounded-xl border border-[#E8ECEA] shadow-xs bg-[#F5F7F6] focus-within:bg-white focus-within:border-[#12A862] focus-within:ring-[3px] focus-within:ring-[#12A862]/25 transition-all overflow-hidden">
                                          <span className="px-3 h-full flex items-center text-[12px] font-semibold text-[#009A60] bg-[#E8F5ED] border-r border-[#E1EFE5] select-none shrink-0">
                                            Top
                                          </span>
                                          <input
                                            type="number"
                                            min="1"
                                            value={cellVal}
                                            placeholder="—"
                                            onChange={(e) => {
                                              const nextVal = e.target.value;
                                              setFormData((prev) => ({
                                                ...prev,
                                                divisionCutLines: {
                                                  ...prev.divisionCutLines,
                                                  [cellKey]: nextVal,
                                                },
                                              }));
                                            }}
                                            className="flex-1 min-w-0 h-full px-3 bg-transparent text-[15px] font-medium text-[#0F172A] placeholder:text-[#94A3B8] focus:outline-none"
                                          />
                                          <span className="px-3 h-full flex items-center text-[12px] font-medium text-[#64748B] bg-[#FAFCFB] border-l border-[#E1EFE5] select-none shrink-0">
                                            &amp; Ties
                                          </span>
                                        </div>
                                      </div>
                                    );
                                  })}
                                </div>
                              ))}
                            </div>
                            {(() => {
                              let totalAdvancing = 0;
                              for (const d of activeDivs) {
                                for (const g of activeGenders) {
                                  const val = Math.floor(
                                    Number(formData.divisionCutLines?.[`${d.id}:${g.key}`] || 0),
                                  );
                                  if (Number.isFinite(val) && val > 0) totalAdvancing += val;
                                }
                              }
                              const maxPlayersNum =
                                formData.maxPlayers && Number(formData.maxPlayers) > 0
                                  ? Number(formData.maxPlayers)
                                  : null;
                              const exceedsMax =
                                maxPlayersNum !== null &&
                                totalAdvancing > 0 &&
                                (maxPlayersNum > 1
                                  ? totalAdvancing >= maxPlayersNum
                                  : totalAdvancing > maxPlayersNum);

                              return (
                                <div
                                  className={cn(
                                    "px-4 py-3 border-t flex flex-wrap items-center justify-between gap-2",
                                    exceedsMax
                                      ? "bg-rose-50/70 border-rose-200"
                                      : "bg-[#FAFCFB] border-[#E1EFE5]",
                                  )}
                                >
                                  <span className="text-[13px] font-semibold text-[#0F172A]">
                                    Total Players to Advance
                                  </span>
                                  <div className="flex items-center gap-2">
                                    <span
                                      className={cn(
                                        "text-[14px] font-semibold",
                                        exceedsMax ? "text-rose-600" : "text-[#009A60]",
                                      )}
                                    >
                                      {totalAdvancing} {totalAdvancing === 1 ? "player" : "players"}
                                    </span>
                                    {maxPlayersNum !== null && (
                                      <span
                                        className={cn(
                                          "text-[12px] font-medium",
                                          exceedsMax ? "text-rose-600" : "text-[#64748B]",
                                        )}
                                      >
                                        / {maxPlayersNum} max
                                        {exceedsMax ? " (exceeds limit)" : ""}
                                      </span>
                                    )}
                                  </div>
                                </div>
                              );
                            })()}
                          </div>

                          <div className="rounded-2xl bg-[#F4FBF7] border border-[#E1EFE5] px-4 py-3.5 flex items-center gap-2.5">
                            <InformationCircleIcon className="w-4 h-4 text-[#009A60] shrink-0" />
                            <p className="text-[13px] font-medium text-[#009A60]">
                              Only divisions selected in Format &amp; Divisions are shown. Leave any box blank to skip cutting that group; all ties at each cut line advance.
                            </p>
                          </div>
                        </div>
                      );
                    })()
                  )}
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
