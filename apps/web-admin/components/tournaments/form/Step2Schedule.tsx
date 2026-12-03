"use client";

import React from "react";
import { DatePicker } from "@/components/ui/date-picker";
import { cn } from "@/lib/utils";
import { CalendarDays } from "lucide-react";
import { Field } from "./FormPrimitives";
import type { TournamentFormData } from "./tournamentFormTypes";

export interface Step2ScheduleProps {
  formData: TournamentFormData;
  set: (field: string, value: any) => void;
  req: (val: any) => string;
  isMultiDay: boolean;
  setIsMultiDay: (val: boolean) => void;
  shiftDate: (dateStr: string, days: number) => string;
}

export function Step2Schedule({
  formData,
  set,
  req,
  isMultiDay,
  setIsMultiDay,
  shiftDate,
}: Step2ScheduleProps) {
  return (
    <div className="animate-in fade-in slide-in-from-bottom-4 duration-300">
      <div className="px-6 py-4 border-b border-[#E1EFE5] bg-[#FAFCFB] flex items-center gap-3.5">
        <div className="w-10 h-10 rounded-xl bg-[#E8F5ED] flex items-center justify-center text-[#009A60] shrink-0">
          <CalendarDays className="w-4.5 h-4.5" />
        </div>
        <div>
          <h4 className="text-[16px] font-semibold text-[#0F172A]">Tournament Schedule</h4>
          <p className="text-[14px] font-normal text-[#64748B]">
            Define the dates and registration window
          </p>
        </div>
      </div>

      <div className="p-6 space-y-6">
        {/* ── Tournament Duration & Dates ── */}
        <div className="space-y-4">
          <div>
            <h4 className="text-[16px] font-semibold text-[#0F172A]">
              Tournament Duration &amp; Dates
            </h4>
            <p className="text-[14px] font-normal text-[#64748B]">
              Specify if this tournament spans a single day or multiple days, and select tournament play dates.
            </p>
          </div>
          <div className="flex p-1.5 rounded-2xl bg-[#F5F7F6] border border-[#E8ECEA] gap-1">
            <button
              type="button"
              onClick={() => {
                setIsMultiDay(false);
                set("endDate", "");
              }}
              className={cn(
                "flex-1 flex flex-col items-center justify-center py-2.5 rounded-xl text-[14px] transition-all cursor-pointer",
                !isMultiDay
                  ? "bg-[#009A60] text-white font-semibold shadow-xs"
                  : "bg-transparent text-[#475569] hover:text-[#0F172A] font-medium",
              )}
            >
              One Day
            </button>
            <button
              type="button"
              onClick={() => setIsMultiDay(true)}
              className={cn(
                "flex-1 flex flex-col items-center justify-center py-2.5 rounded-xl text-[14px] transition-all cursor-pointer",
                isMultiDay
                  ? "bg-[#009A60] text-white font-semibold shadow-xs"
                  : "bg-transparent text-[#475569] hover:text-[#0F172A] font-medium",
              )}
            >
              Multi-Day
            </button>
          </div>

          <div
            className={cn(
              "grid gap-5 pt-1",
              isMultiDay ? "grid-cols-1 md:grid-cols-2" : "grid-cols-1",
            )}
          >
            <Field label={isMultiDay ? "Tournament Start Date" : "Tournament Date"} required>
              <DatePicker
                value={formData.startDate}
                onValueChange={(v) => {
                  set("startDate", v);
                  if (formData.endDate && formData.endDate <= v) set("endDate", "");
                  if (formData.registrationOpenAt && formData.registrationOpenAt >= v)
                    set("registrationOpenAt", "");
                  if (formData.registrationCloseAt && formData.registrationCloseAt >= v)
                    set("registrationCloseAt", "");
                }}
                buttonClassName={req(formData.startDate)}
                rangeStart={formData.startDate}
                rangeEnd={formData.endDate}
              />
            </Field>
            {isMultiDay && (
              <Field label="Tournament End Date" required>
                <DatePicker
                  value={formData.endDate}
                  onValueChange={(v) => set("endDate", v)}
                  minDate={formData.startDate ? shiftDate(formData.startDate, 1) : undefined}
                  buttonClassName={req(formData.endDate)}
                  disabled={!formData.startDate}
                  rangeStart={formData.startDate}
                  rangeEnd={formData.endDate}
                />
              </Field>
            )}
          </div>
        </div>

        <hr className="border-t border-[#E1EFE5]" />

        {/* ── Registration Window ── */}
        <div className="space-y-4">
          <div>
            <h4 className="text-[16px] font-semibold text-[#0F172A]">Registration Window</h4>
            <p className="text-[14px] font-normal text-[#64748B]">
              Define the date range during which players are permitted to sign up.
            </p>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            <Field label="Registration Opens" required>
              <DatePicker
                value={formData.registrationOpenAt}
                onValueChange={(v) => {
                  set("registrationOpenAt", v);
                  if (formData.registrationCloseAt && v && formData.registrationCloseAt < v) {
                    set("registrationCloseAt", "");
                  }
                }}
                maxDate={formData.startDate ? shiftDate(formData.startDate, -1) : undefined}
                buttonClassName={req(formData.registrationOpenAt)}
                disabled={!formData.startDate}
                rangeStart={formData.registrationOpenAt}
                rangeEnd={formData.registrationCloseAt}
              />
              <p className="text-[12px] font-normal text-[#94A3B8] mt-1">
                The date players can start signing up.
              </p>
            </Field>
            <Field label="Registration Closes" required>
              <DatePicker
                value={formData.registrationCloseAt}
                onValueChange={(v) => set("registrationCloseAt", v)}
                minDate={
                  formData.registrationOpenAt &&
                  (!formData.startDate ||
                    formData.registrationOpenAt <= shiftDate(formData.startDate, -1))
                    ? formData.registrationOpenAt
                    : undefined
                }
                maxDate={formData.startDate ? shiftDate(formData.startDate, -1) : undefined}
                buttonClassName={req(formData.registrationCloseAt)}
                disabled={!formData.registrationOpenAt}
                rangeStart={formData.registrationOpenAt}
                rangeEnd={formData.registrationCloseAt}
              />
              <p className="text-[12px] font-normal text-[#94A3B8] mt-1">
                Deadline for players to register — must be before the tournament starts.
              </p>
            </Field>
          </div>
        </div>
      </div>
    </div>
  );
}
