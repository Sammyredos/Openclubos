"use client";

import React, { useState } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";

interface ConventionalCalendarModalProps {
  open: boolean;
  valueIso: string; // "YYYY-MM-DD" or ""
  title?: string;
  subtitle?: string;
  minDate?: Date;
  maxDate?: Date;
  minYear?: number;
  maxYear?: number;
  onSelect: (isoDate: string) => void;
  onClose: () => void;
}

const MONTHS = [
  "January", "February", "March", "April", "May", "June",
  "July", "August", "September", "October", "November", "December",
];

/**
 * Shared conventional month-grid calendar bottom sheet matching the Registration DOB calendar.
 * Replaces native browser `<input type="date" />` across mobile-preview for consistent UX.
 */
export function ConventionalCalendarModal({
  open,
  valueIso,
  title = "Select Date of Birth",
  subtitle = "Choose year, month, and day",
  minDate,
  maxDate,
  minYear,
  maxYear,
  onSelect,
  onClose,
}: ConventionalCalendarModalProps) {
  const today = new Date();
  const effectiveMax = maxDate ?? today;
  const effectiveMin = minDate
    ? new Date(minDate.getFullYear(), minDate.getMonth(), minDate.getDate())
    : null;
  const parsedInitial = (() => {
    if (valueIso && /^\d{4}-\d{2}-\d{2}$/.test(valueIso)) {
      const [yy, mm, dd] = valueIso.split("-").map(Number);
      const d = new Date(yy, mm - 1, dd);
      if (!Number.isNaN(d.getTime())) return d;
    }
    return new Date(Math.min(today.getFullYear(), 2000), 0, 1);
  })();

  const [viewMonth, setViewMonth] = useState<Date>(
    () => new Date(parsedInitial.getFullYear(), parsedInitial.getMonth(), 1),
  );

  if (!open) return null;

  const y = viewMonth.getFullYear();
  const m = viewMonth.getMonth();
  const daysInMonth = new Date(y, m + 1, 0).getDate();
  const startDay = new Date(y, m, 1).getDay();
  const cells: Array<number | null> = [
    ...Array.from({ length: startDay }, () => null),
    ...Array.from({ length: daysInMonth }, (_, i) => i + 1),
  ];

  const endYear = maxYear ?? effectiveMax.getFullYear();
  const startYear = minYear ?? endYear - 99;
  const yearOptions = Array.from(
    { length: Math.max(1, endYear - startYear + 1) },
    (_, i) => endYear - i,
  );
  const nextDisabled =
    y > effectiveMax.getFullYear() ||
    (y === effectiveMax.getFullYear() && m >= effectiveMax.getMonth());

  return (
    <div className="absolute inset-0 z-[95] flex flex-col justify-end">
      <div
        className="absolute inset-0 bg-[#0f3d2e]/55 backdrop-blur-[2px]"
        onClick={onClose}
      />
      <div className="relative z-10 w-full max-w-[560px] mx-auto bg-white rounded-t-[28px] border-t border-[#0f3d2e]/12 shadow-2xl p-5 pb-6 max-h-[92%] overflow-y-auto scrollbar-hide">
        <div className="w-10 h-1 rounded-full bg-slate-300 mx-auto mb-3" />

        <div className="flex items-center justify-between pb-3 border-b border-[#f1f5f9] mb-3">
          <div>
            <h3
              className="font-serif text-[19px] font-bold text-[#0f3d2e] leading-snug"
              style={{ fontFamily: "'Plus Jakarta Sans Variable', 'Plus Jakarta Sans', sans-serif" }}
            >
              {title}
            </h3>
            <p className="text-[11px] text-[#64748B] mt-0.5 font-normal">
              {subtitle}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close calendar"
            className="h-8 w-8 rounded-full bg-[#f5f1e6] border border-[#0f3d2e]/12 flex items-center justify-center text-slate-500 hover:text-slate-800 cursor-pointer"
          >
            <span className="text-sm font-semibold">✕</span>
          </button>
        </div>

        <div className="flex items-center justify-between gap-2 p-2 bg-[#f5f1e6] border border-[#0f3d2e]/12 rounded-2xl mb-3.5">
          <button
            type="button"
            onClick={() => setViewMonth(new Date(y, m - 1, 1))}
            className="h-10 w-10 rounded-xl bg-white border border-[#0f3d2e]/12 flex items-center justify-center text-slate-700 hover:text-[#1f6b4f] shadow-2xs cursor-pointer shrink-0"
            title="Previous Month"
          >
            <ChevronLeft className="h-5 w-5 stroke-[2.5]" />
          </button>

          <div className="flex items-center gap-2 flex-1 justify-center min-w-0">
            <div className="relative flex-1 min-w-0">
              <select
                value={m}
                onChange={(e) => setViewMonth(new Date(y, parseInt(e.target.value, 10), 1))}
                className="w-full h-10 bg-white border border-[#0f3d2e]/12 rounded-xl text-[13.5px] font-medium text-[#0f3d2e] px-3 pr-7 focus:outline-none focus:border-[#1f6b4f] shadow-2xs cursor-pointer appearance-none truncate"
              >
                {MONTHS.map((mName, idx) => (
                  <option key={mName} value={idx}>
                    {mName}
                  </option>
                ))}
              </select>
              <span className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none text-xs">
                ▼
              </span>
            </div>

            <div className="relative w-24 shrink-0">
              <select
                value={y}
                onChange={(e) => setViewMonth(new Date(parseInt(e.target.value, 10), m, 1))}
                className="w-full h-10 bg-white border border-[#0f3d2e]/12 rounded-xl text-[13.5px] font-medium text-[#0f3d2e] px-3 pr-7 focus:outline-none focus:border-[#1f6b4f] shadow-2xs cursor-pointer appearance-none"
              >
                {yearOptions.map((yr) => (
                  <option key={yr} value={yr}>
                    {yr}
                  </option>
                ))}
              </select>
              <span className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none text-xs">
                ▼
              </span>
            </div>
          </div>

          <button
            type="button"
            disabled={nextDisabled}
            onClick={() => setViewMonth(new Date(y, m + 1, 1))}
            className={`h-10 w-10 rounded-xl bg-white border border-[#0f3d2e]/12 flex items-center justify-center shadow-2xs shrink-0 ${
              nextDisabled
                ? "opacity-30 cursor-not-allowed text-slate-300"
                : "text-slate-700 hover:text-[#1f6b4f] cursor-pointer"
            }`}
            title="Next Month"
          >
            <ChevronRight className="h-5 w-5 stroke-[2.5]" />
          </button>
        </div>

        <div className="grid grid-cols-7 gap-1 text-center mb-1.5">
          {["Su", "Mo", "Tu", "We", "Th", "Fr", "Sa"].map((dow) => (
            <span
              key={dow}
              className="text-[11px] font-bold uppercase tracking-wider text-[#64748B] py-1"
            >
              {dow}
            </span>
          ))}
        </div>

        <div className="grid grid-cols-7 gap-1">
          {cells.map((day, idx) => {
            if (day === null) return <div key={`empty-${idx}`} className="h-10" />;
            const cellDate = new Date(y, m, day);
            const isOutOfRange =
              cellDate.getTime() > effectiveMax.getTime() ||
              (effectiveMin !== null && cellDate.getTime() < effectiveMin.getTime());
            const iso = `${y}-${String(m + 1).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
            const isSelected = valueIso === iso;
            return (
              <button
                key={iso}
                type="button"
                disabled={isOutOfRange}
                onClick={() => {
                  onSelect(iso);
                  onClose();
                }}
                className={`h-10 rounded-xl text-[13.5px] font-semibold transition-all ${
                  isSelected
                    ? "bg-[#0f3d2e] text-[#c9f26b] shadow-xs"
                    : isOutOfRange
                      ? "text-slate-300 cursor-not-allowed"
                      : "text-[#0f3d2e] hover:bg-[#f5f1e6] cursor-pointer"
                }`}
              >
                {day}
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}
