"use client";

import React from "react";
import { Input, SearchableSelect } from "@/components/ui/input";
import { TimePicker } from "@/components/ui/time-picker";
import { cn } from "@/lib/utils";
import { InformationCircleIcon } from "@heroicons/react/24/solid";
import { LayoutGrid, Lock } from "lucide-react";
import { Field } from "./FormPrimitives";
import type { RuleModalState, TournamentEditLocks, TournamentFormData } from "./tournamentFormTypes";

export interface Step6TeeTimesProps {
  formData: TournamentFormData;
  set: (field: string, value: any) => void;
  formatFriendlyDate: (dateStr: string) => string;
  editLocks?: TournamentEditLocks | null;
  setRuleModal?: React.Dispatch<React.SetStateAction<RuleModalState | null>>;
}

export function Step6TeeTimes({
  formData,
  set,
  formatFriendlyDate,
  editLocks,
  setRuleModal,
}: Step6TeeTimesProps) {
  const groupsCount = editLocks?.groupsCount ?? 0;
  const hasGroups = groupsCount > 0;
  const tournamentLabel = formData.name.trim() || "Tournament Setup";

  const showFlightsLockModal = (title: string, heading: string, description: React.ReactNode) => {
    setRuleModal?.({
      title,
      subtitle: `Start Tee Times · ${tournamentLabel}`,
      iconType: "warning",
      heading,
      description,
      metrics: [
        { label: "Active Flights", value: groupsCount, highlight: true },
        { label: "Status", value: "Locked" },
      ],
      contextNote: {
        left: (
          <>
            To change this, <strong className="font-semibold text-[#0F172A]">Reset All Flights</strong> in the Flights tab first
          </>
        ),
        right: "FLIGHTS ACTIVE",
      },
      cancelLabel: "Got It",
      hideAction: true,
    });
  };

  return (
    <div className="animate-in fade-in slide-in-from-bottom-4 duration-300">
      <div className="px-6 py-4 border-b border-[#E1EFE5] bg-[#FAFCFB] flex items-center justify-between">
        <div className="flex items-center gap-3.5">
          <div className="w-10 h-10 rounded-xl bg-[#E8F5ED] flex items-center justify-center text-[#009A60] shrink-0">
            <LayoutGrid className="w-4.5 h-4.5" />
          </div>
          <div>
            <h4 className="text-[16px] font-semibold text-[#0F172A]">
              Tee Off Date on <span className="font-normal">{formatFriendlyDate(formData.startDate)}</span>
            </h4>
            <p className="text-[14px] font-normal text-[#64748B]">
              How to automatically group players into Tee/Flight times
            </p>
          </div>
        </div>
      </div>

      <div className="p-6 space-y-5">
        {hasGroups && (
          <div className="rounded-2xl bg-amber-50/90 border border-amber-200/80 px-4 py-3 flex items-center gap-2.5 text-[13px] text-amber-900">
            <Lock className="w-4 h-4 text-amber-600 shrink-0" />
            <span>
              Start Type and Players Per Tee Flight are locked because{" "}
              <strong className="font-semibold">{groupsCount}</strong>{" "}
              flight{groupsCount === 1 ? "" : "s"} have already been generated. Reset flights first to change them.
            </span>
          </div>
        )}

        {/* ── Start Type & Tee Off Configuration ── */}
        <div className="space-y-4">
          <div>
            <h4 className="text-[16px] font-semibold text-[#0F172A]">Start Type</h4>
            <p className="text-[14px] font-normal text-[#64748B]">
              Specify if this tournament uses sequential tee times or a shotgun start.
            </p>
          </div>
          <div className="flex p-1.5 rounded-2xl bg-[#F5F7F6] border border-[#E8ECEA] gap-1">
            <button
              type="button"
              onClick={() => {
                if (hasGroups && formData.startType !== "TEE_TIMES") {
                  showFlightsLockModal(
                    "Start Type Locked",
                    "Cannot switch to Sequential Tee Start",
                    <>
                      <strong className="font-semibold text-[#0F172A]">{groupsCount} flight{groupsCount === 1 ? "" : "s"}</strong>{" "}
                      are already assigned under Shotgun Start. Reset flights in the Flights &amp; Tee Times tab before changing the start type.
                    </>,
                  );
                  return;
                }
                set("startType", "TEE_TIMES");
              }}
              className={cn(
                "flex-1 flex items-center justify-center gap-1.5 py-2.5 rounded-xl text-[14px] transition-all cursor-pointer",
                formData.startType === "TEE_TIMES"
                  ? "bg-[#009A60] text-white font-semibold shadow-xs"
                  : "bg-transparent text-[#475569] hover:text-[#0F172A] font-medium",
                hasGroups && formData.startType !== "TEE_TIMES" && "opacity-60",
              )}
            >
              {hasGroups && formData.startType === "TEE_TIMES" && <Lock className="w-3.5 h-3.5 text-white/85" />}
              <span>Sequential Tee Start</span>
            </button>
            <button
              type="button"
              onClick={() => {
                if (hasGroups && formData.startType !== "SHOTGUN") {
                  showFlightsLockModal(
                    "Start Type Locked",
                    "Cannot switch to Shotgun Tee Start",
                    <>
                      <strong className="font-semibold text-[#0F172A]">{groupsCount} flight{groupsCount === 1 ? "" : "s"}</strong>{" "}
                      are already assigned under Sequential Tee Start. Reset flights in the Flights &amp; Tee Times tab before changing the start type.
                    </>,
                  );
                  return;
                }
                set("startType", "SHOTGUN");
              }}
              className={cn(
                "flex-1 flex items-center justify-center gap-1.5 py-2.5 rounded-xl text-[14px] transition-all cursor-pointer",
                formData.startType === "SHOTGUN"
                  ? "bg-[#009A60] text-white font-semibold shadow-xs"
                  : "bg-transparent text-[#475569] hover:text-[#0F172A] font-medium",
                hasGroups && formData.startType !== "SHOTGUN" && "opacity-60",
              )}
            >
              {hasGroups && formData.startType === "SHOTGUN" && <Lock className="w-3.5 h-3.5 text-white/85" />}
              <span>Shotgun Tee Start</span>
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-5 pt-2">
            <Field
              label="Players Per Tee Flight"
              required
              helperText={
                hasGroups
                  ? "Locked while flights are generated. Reset flights to change group size."
                  : Number(formData.maxPlayersPerGroup) === 1
                    ? "Single player per tee time (individual or marker play)."
                    : Number(formData.maxPlayersPerGroup) === 2
                      ? "Two-ball pairing — standard for match play and final rounds."
                      : Number(formData.maxPlayersPerGroup) === 3
                        ? "Three-ball flight — common for pro tours and faster pace of play."
                        : Number(formData.maxPlayersPerGroup) === 4
                          ? "Four-ball flight — standard club tournament grouping."
                          : Number(formData.maxPlayersPerGroup) === 5
                            ? "Five-ball flight — typically reserved for casual scrambles."
                            : undefined
              }
            >
              {hasGroups ? (
                <button
                  type="button"
                  onClick={() =>
                    showFlightsLockModal(
                      "Flight Size Locked",
                      "Cannot change players per tee flight",
                      <>
                        <strong className="font-semibold text-[#0F172A]">{groupsCount} flight{groupsCount === 1 ? "" : "s"}</strong>{" "}
                        have already been generated with{" "}
                        <strong className="font-semibold text-[#0F172A]">{formData.maxPlayersPerGroup} players per flight</strong>.
                        Reset flights first before changing group size.
                      </>,
                    )
                  }
                  className="flex items-center justify-between h-11 w-full rounded-xl border border-[#E8ECEA] bg-[#F4F7F5] px-4 text-[15px] text-[#64748B] cursor-not-allowed opacity-80"
                >
                  <span>
                    {formData.maxPlayersPerGroup === 1
                      ? "1 Ball - (Single / Solo)"
                      : formData.maxPlayersPerGroup === 2
                        ? "2 Balls - (Twosome)"
                        : formData.maxPlayersPerGroup === 3
                          ? "3 Balls - (Threesome)"
                          : formData.maxPlayersPerGroup === 5
                            ? "5 Balls - (Fivesome)"
                            : "4 Balls - (Foursome)"}
                  </span>
                  <Lock className="w-3.5 h-3.5 text-[#94A3B8] shrink-0" />
                </button>
              ) : (
                <SearchableSelect
                  value={formData.maxPlayersPerGroup ? String(formData.maxPlayersPerGroup) : "4"}
                  onValueChange={(v) => set("maxPlayersPerGroup", Number(v))}
                  placeholder="Select players per tee flight..."
                  options={[
                    { value: "1", label: "1 Ball - (Single / Solo)" },
                    { value: "2", label: "2 Balls - (Twosome)" },
                    { value: "3", label: "3 Balls - (Threesome)" },
                    { value: "4", label: "4 Balls - (Foursome)" },
                    { value: "5", label: "5 Balls - (Fivesome)" },
                  ]}
                />
              )}
            </Field>
            {formData.startType === "TEE_TIMES" && (
              <Field label="Tee Interval (min)" required>
                <Input
                  type="number"
                  value={formData.teeIntervalMinutes}
                  min={1}
                  onChange={(e) =>
                    set("teeIntervalMinutes", e.target.value === "" ? "" : Number(e.target.value))
                  }
                />
              </Field>
            )}
            <Field label="Tee Off Start Time" required>
              <TimePicker
                value={formData.teeStartTime}
                onValueChange={(v) => set("teeStartTime", v)}
                placeholder="Select start time..."
              />
            </Field>
          </div>

          <div className="rounded-2xl bg-[#F4FBF7] border border-[#E1EFE5] px-4 py-3.5 flex items-center gap-2.5">
            <InformationCircleIcon className="w-4 h-4 text-[#009A60] shrink-0" />
            <p className="text-[13px] font-medium text-[#009A60]">
              {formData.startType === "TEE_TIMES"
                ? "Players will be assigned sequential tee times based on these settings."
                : "All flights will be assigned the Tee Off Start Time and placed on different holes."}
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
