"use client";

import React from "react";
import { Input, SearchableSelect } from "@/components/ui/input";
import { TimePicker } from "@/components/ui/time-picker";
import { cn } from "@/lib/utils";
import { InformationCircleIcon } from "@heroicons/react/24/solid";
import { LayoutGrid } from "lucide-react";
import { Field } from "./FormPrimitives";
import type { TournamentFormData } from "./tournamentFormTypes";

export interface Step6TeeTimesProps {
  formData: TournamentFormData;
  set: (field: string, value: any) => void;
  formatFriendlyDate: (dateStr: string) => string;
}

export function Step6TeeTimes({
  formData,
  set,
  formatFriendlyDate,
}: Step6TeeTimesProps) {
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
              onClick={() => set("startType", "TEE_TIMES")}
              className={cn(
                "flex-1 flex flex-col items-center justify-center py-2.5 rounded-xl text-[14px] transition-all cursor-pointer",
                formData.startType === "TEE_TIMES"
                  ? "bg-[#009A60] text-white font-semibold shadow-xs"
                  : "bg-transparent text-[#475569] hover:text-[#0F172A] font-medium",
              )}
            >
              Sequential Tee Start
            </button>
            <button
              type="button"
              onClick={() => set("startType", "SHOTGUN")}
              className={cn(
                "flex-1 flex flex-col items-center justify-center py-2.5 rounded-xl text-[14px] transition-all cursor-pointer",
                formData.startType === "SHOTGUN"
                  ? "bg-[#009A60] text-white font-semibold shadow-xs"
                  : "bg-transparent text-[#475569] hover:text-[#0F172A] font-medium",
              )}
            >
              Shotgun Tee Start
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-5 pt-2">
            <Field
              label="Players Per Tee Flight"
              required
              helperText={
                Number(formData.maxPlayersPerGroup) === 1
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
