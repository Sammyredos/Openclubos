"use client";

import React from "react";
import { CalendarDaysIcon, XMarkIcon } from "@heroicons/react/24/solid";
import { getCurrencySymbol } from "@/lib/utils";

export interface ScheduleClashInfo {
  code?: string;
  conflictType: "TOURNAMENT" | "COACHING_BOOKING";
  id: string;
  title: string;
  proName?: string | null;
  startDate: string | Date;
  endDate?: string | Date | null;
  amount: number;
  currency?: string | null;
  status?: string | null;
  isOngoing?: boolean;
  message?: string;
}

function toUtcDayKey(raw?: string | Date | null): number | null {
  if (!raw) return null;
  const d = raw instanceof Date ? raw : new Date(raw);
  if (isNaN(d.getTime())) return null;
  return Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate());
}

export function formatClashDateRange(
  startRaw: string | Date,
  endRaw?: string | Date | null,
  includeTime = false,
): string {
  const s = startRaw instanceof Date ? startRaw : new Date(startRaw);
  if (isNaN(s.getTime())) return "Scheduled date";
  if (includeTime) {
    const datePart = s.toLocaleDateString("en-US", {
      weekday: "short",
      month: "short",
      day: "numeric",
    });
    const timePart = s.toLocaleTimeString("en-US", {
      hour: "numeric",
      minute: "2-digit",
      hour12: true,
    });
    return `${datePart} · ${timePart}`;
  }
  const startLabel = s.toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
    timeZone: "UTC",
  });
  if (!endRaw) return startLabel;
  const e = endRaw instanceof Date ? endRaw : new Date(endRaw);
  if (isNaN(e.getTime())) return startLabel;
  if (toUtcDayKey(s) === toUtcDayKey(e)) return startLabel;
  const startShort = s.toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    timeZone: "UTC",
  });
  const endLabel = e.toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
    timeZone: "UTC",
  });
  return `${startShort} – ${endLabel}`;
}

export function formatClashAmount(amount: number, currency?: string | null): string {
  const num = Number(amount || 0);
  if (!Number.isFinite(num) || num <= 0) return "Free";
  const sym = getCurrencySymbol(currency || "NGN");
  return `${sym}${num.toLocaleString("en-US", { maximumFractionDigits: 0 })}`;
}

/**
 * Checks whether a target tournament overlaps any of the player's already-registered tournaments
 * or active Pro Coaching bookings.
 */
export function findScheduleClashForTournament(params: {
  targetTournament: {
    id: string;
    startDate?: string | Date | null;
    endDate?: string | Date | null;
    rawStartDate?: string | Date | null;
    rawEndDate?: string | Date | null;
  };
  liveTournaments: any[];
  registeredTournamentIds: string[];
  proBookings?: any[];
}): ScheduleClashInfo | null {
  const { targetTournament, liveTournaments, registeredTournamentIds, proBookings = [] } = params;
  const targetStart = toUtcDayKey(targetTournament.rawStartDate ?? targetTournament.startDate);
  const targetEnd =
    toUtcDayKey(targetTournament.rawEndDate ?? targetTournament.endDate) ?? targetStart;
  if (targetStart === null || targetEnd === null) return null;

  const regSet = new Set(registeredTournamentIds || []);
  for (const t of liveTournaments || []) {
    if (!t?.id || t.id === targetTournament.id || !regSet.has(t.id)) continue;
    const rawSt = String(t.rawStatus || t.status || "").toUpperCase();
    if (rawSt === "COMPLETED" || rawSt === "CANCELLED" || rawSt === "ARCHIVED") continue;
    const tStart = toUtcDayKey(t.rawStartDate ?? t.startDate);
    const tEnd = toUtcDayKey(t.rawEndDate ?? t.endDate) ?? tStart;
    if (tStart === null || tEnd === null) continue;
    if (targetStart <= tEnd && tStart <= targetEnd) {
      const isOngoing = rawSt === "ONGOING" || rawSt === "LIVE" || rawSt === "IN_PROGRESS";
      const numericFee =
        typeof t.rawEntryFee === "number"
          ? t.rawEntryFee
          : typeof t.entryFee === "number"
            ? t.entryFee
            : Number(String(t.fee || t.entryFee || "0").replace(/[^0-9.]/g, "")) || 0;
      return {
        code: "SCHEDULE_CONFLICT",
        conflictType: "TOURNAMENT",
        id: t.id,
        title: t.name || "Registered Tournament",
        startDate: t.rawStartDate ?? t.startDate,
        endDate: t.rawEndDate ?? t.endDate ?? t.rawStartDate ?? t.startDate,
        amount: numericFee,
        currency: t.currency || "NGN",
        status: isOngoing ? "ONGOING" : "REGISTERED",
        isOngoing,
      };
    }
  }

  for (const b of proBookings || []) {
    if (!b?.scheduledStart) continue;
    const st = String(b.status || "").toUpperCase();
    if (st !== "CONFIRMED" && st !== "PENDING_PAYMENT") continue;
    const bDay = toUtcDayKey(b.scheduledStart);
    if (bDay === null) continue;
    if (bDay >= targetStart && bDay <= targetEnd) {
      const proName =
        `${b.pro?.firstName || ""} ${b.pro?.lastName || ""}`.trim() || "Club Pro";
      return {
        code: "SCHEDULE_CONFLICT",
        conflictType: "COACHING_BOOKING",
        id: b.id,
        title: b.service?.title || "Pro Coaching Session",
        proName,
        startDate: b.scheduledStart,
        endDate: b.scheduledEnd,
        amount: Number(b.totalPaidAmount ?? b.grossAmount ?? b.totalAmount ?? 0),
        currency: b.currency || "NGN",
        status: st,
        isOngoing: false,
      };
    }
  }

  return null;
}

/**
 * Checks whether a chosen Pro lesson date overlaps any of the player's registered tournaments.
 */
export function findTournamentClashForDate(params: {
  lessonDateIso: string | Date;
  liveTournaments: any[];
  registeredTournamentIds: string[];
}): ScheduleClashInfo | null {
  const { lessonDateIso, liveTournaments, registeredTournamentIds } = params;
  const lessonDay = toUtcDayKey(lessonDateIso);
  if (lessonDay === null) return null;

  const regSet = new Set(registeredTournamentIds || []);
  for (const t of liveTournaments || []) {
    if (!t?.id || !regSet.has(t.id)) continue;
    const rawSt = String(t.rawStatus || t.status || "").toUpperCase();
    if (rawSt === "COMPLETED" || rawSt === "CANCELLED" || rawSt === "ARCHIVED") continue;
    const tStart = toUtcDayKey(t.rawStartDate ?? t.startDate);
    const tEnd = toUtcDayKey(t.rawEndDate ?? t.endDate) ?? tStart;
    if (tStart === null || tEnd === null) continue;
    if (lessonDay >= tStart && lessonDay <= tEnd) {
      const isOngoing = rawSt === "ONGOING" || rawSt === "LIVE" || rawSt === "IN_PROGRESS";
      const numericFee =
        typeof t.rawEntryFee === "number"
          ? t.rawEntryFee
          : typeof t.entryFee === "number"
            ? t.entryFee
            : Number(String(t.fee || t.entryFee || "0").replace(/[^0-9.]/g, "")) || 0;
      return {
        code: "SCHEDULE_CONFLICT",
        conflictType: "TOURNAMENT",
        id: t.id,
        title: t.name || "Registered Tournament",
        startDate: t.rawStartDate ?? t.startDate,
        endDate: t.rawEndDate ?? t.endDate ?? t.rawStartDate ?? t.startDate,
        amount: numericFee,
        currency: t.currency || "NGN",
        status: isOngoing ? "ONGOING" : "REGISTERED",
        isOngoing,
      };
    }
  }
  return null;
}

export function ScheduleClashModal({
  clash,
  onClose,
  onPrimaryAction,
}: {
  clash: ScheduleClashInfo | null;
  onClose: () => void;
  onPrimaryAction?: (clash: ScheduleClashInfo) => void;
}) {
  if (!clash) return null;

  const isBooking = clash.conflictType === "COACHING_BOOKING";
  const isOngoing = Boolean(clash.isOngoing);

  const heading = isBooking
    ? "Pro Lesson Schedule Clash"
    : isOngoing
      ? "Ongoing Tournament on This Day"
      : "Tournament Already Scheduled";

  const bodyCopy = isBooking
    ? "You already have a Pro Coaching lesson booked on this date. Reschedule or cancel that lesson first to avoid a clash."
    : isOngoing
      ? "You currently have an ongoing tournament running on this date and cannot double-book another event or lesson."
      : "You are already registered for another tournament that overlaps this date.";

  const badgeLabel = isBooking
    ? "PRO LESSON"
    : isOngoing
      ? "ONGOING TOURNAMENT"
      : "REGISTERED TOURNAMENT";

  const primaryLabel = isBooking
    ? "View / Reschedule Lesson"
    : isOngoing
      ? "View Ongoing Tournament"
      : "View Registered Tournament";

  const amountLabel = formatClashAmount(clash.amount, clash.currency);
  const dateLabel = formatClashDateRange(clash.startDate, clash.endDate, isBooking);

  return (
    <div
      className="absolute inset-0 z-[120] bg-[#0f3d2e]/55 backdrop-blur-[2px] flex flex-col justify-end animate-in fade-in duration-150"
      onClick={onClose}
    >
      <div
        className="w-full max-w-[560px] mx-auto rounded-t-[28px] bg-[#fffdf7] border-t border-[#0f3d2e]/12 px-5 pt-3 pb-6 shadow-2xl relative max-h-[88%] overflow-y-auto animate-in slide-in-from-bottom duration-200"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Sheet Drag Handle */}
        <div className="w-10 h-1 rounded-full bg-[#0f3d2e]/20 mx-auto mb-3.5" />

        <button
          type="button"
          onClick={onClose}
          aria-label="Close schedule clash dialog"
          className="absolute top-4 right-4 w-8 h-8 rounded-full bg-[#f5f1e6] border border-[#0f3d2e]/10 flex items-center justify-center text-[#0f3d2e] cursor-pointer"
        >
          <XMarkIcon className="w-4 h-4" />
        </button>

        {/* Double-halo Lime Editorial Hero Badge */}
        <div className="w-16 h-16 mx-auto rounded-[22px] bg-[#c9f26b]/35 flex items-center justify-center mb-3.5">
          <div className="w-12 h-12 rounded-[16px] bg-[#c9f26b] border border-[#0f3d2e]/10 flex items-center justify-center text-[#0f3d2e]">
            <CalendarDaysIcon className="w-6 h-6" />
          </div>
        </div>

        <h3 className="font-serif text-[21px] font-bold text-[#0f3d2e] text-center leading-tight px-2">
          {heading}
        </h3>
        <p className="text-[13px] text-[#0f3d2e]/70 text-center leading-relaxed mt-1.5 px-1">
          {bodyCopy}
        </p>

        {/* Conflicting Event / Booking Details Card */}
        <div className="mt-4 rounded-[20px] bg-[#f5f1e6] border border-[#0f3d2e]/10 p-4">
          <div className="flex items-start justify-between gap-2">
            <span className="inline-flex items-center px-2.5 py-0.5 rounded-full bg-[#c9f26b] text-[#0f3d2e] text-[10px] font-bold uppercase tracking-[0.1em] max-w-full truncate">
              {badgeLabel}
            </span>
          </div>

          <div className="mt-2.5 min-w-0">
            <p className="text-[15.5px] font-bold text-[#0f3d2e] leading-snug break-words">
              {clash.title}
            </p>
            {isBooking && clash.proName && (
              <p className="text-[12.5px] text-[#1f6b4f] font-medium mt-0.5">
                with Pro {clash.proName}
              </p>
            )}
          </div>

          <div className="mt-3 pt-2.5 border-t border-[#0f3d2e]/10 flex items-center justify-between gap-3">
            <span className="text-[12px] font-medium text-[#0f3d2e]/70 min-w-0 truncate">
              {dateLabel}
            </span>
            <span className="font-serif text-[17px] font-bold text-[#0f3d2e] tabular-nums shrink-0">
              {amountLabel}
            </span>
          </div>
        </div>

        {/* Footer Actions */}
        <div className="mt-4 space-y-2">
          {onPrimaryAction && (
            <button
              type="button"
              onClick={() => onPrimaryAction(clash)}
              className="w-full h-11 rounded-full bg-[#0f3d2e] hover:bg-[#1f6b4f] text-white text-[13.5px] font-semibold cursor-pointer transition-colors px-4 truncate"
            >
              {primaryLabel}
            </button>
          )}
          <button
            type="button"
            onClick={onClose}
            className="w-full h-10 rounded-full bg-white border border-[#0f3d2e]/15 text-[#0f3d2e] text-[13px] font-semibold cursor-pointer px-4"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
}
