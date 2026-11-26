"use client";

import React, { useEffect } from "react";
import { Ban, X } from "lucide-react";
import { ExclamationTriangleIcon } from "@heroicons/react/24/solid";

export interface HandicapIneligibleModalProps {
  isOpen: boolean;
  onClose: () => void;
  playerName?: string;
  tournamentName?: string;
  userHandicap?: number;
  maxHandicap?: number;
  minHandicap?: number;
  message?: string;
  onBrowseEligible?: () => void;
}

export function HandicapIneligibleModal({
  isOpen,
  onClose,
  playerName,
  tournamentName,
  userHandicap = 36,
  maxHandicap = 15,
  minHandicap,
  message,
  onBrowseEligible,
}: HandicapIneligibleModalProps) {
  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const isUnderMin = minHandicap !== undefined && userHandicap < minHandicap;
  const isOverMax = !isUnderMin && userHandicap > maxHandicap;
  const limitValue = isUnderMin ? (minHandicap ?? 0) : maxHandicap;
  const rawDiff = Math.abs(userHandicap - limitValue);
  const diffLabel = Number.isInteger(rawDiff) ? String(rawDiff) : rawDiff.toFixed(1);
  const scaleMax = Math.max(userHandicap, limitValue) > 36 ? 54 : 36;
  const limitPct = Math.min(100, Math.max(0, (limitValue / scaleMax) * 100));
  const userPct = Math.min(100, Math.max(0, (userHandicap / scaleMax) * 100));
  const displayUserHcp = Number.isInteger(userHandicap)
    ? String(userHandicap)
    : Number(userHandicap).toFixed(1);
  const displayLimit = Number.isInteger(limitValue)
    ? String(limitValue)
    : Number(limitValue).toFixed(1);

  return (
    <div
      className="fixed inset-0 z-50 bg-[#0F172A]/50 backdrop-blur-sm flex items-center justify-center p-4 font-sans"
      onClick={onClose}
    >
      <div
        className="w-full max-w-[440px] max-h-[90vh] flex flex-col rounded-[28px] bg-white border border-[#E1EFE5] shadow-2xl overflow-hidden animate-in fade-in zoom-in-95 duration-200"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-6 py-4 border-b border-[#E1EFE5] flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-xl bg-amber-50 text-amber-600 flex items-center justify-center shrink-0">
              <Ban className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h3 className="text-[16px] font-semibold text-[#0F172A] leading-snug">
                Registration blocked
              </h3>
              <p className="text-[12px] font-normal text-[#94A3B8] leading-snug mt-0.5">
                {tournamentName
                  ? `${tournamentName} · Eligibility`
                  : playerName
                    ? `${playerName} · Eligibility`
                    : "Tournament Eligibility"}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-9 h-9 rounded-xl border border-[#E1EFE5] bg-white hover:bg-slate-50 flex items-center justify-center text-[#64748B] shrink-0 cursor-pointer transition-colors"
            aria-label="Close"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body */}
        <div className="px-6 pt-6 pb-5 text-center overflow-y-auto">
          {/* Soft Nested Pastel Hero Badge */}
          <div className="w-16 h-16 rounded-3xl bg-amber-50/70 mx-auto flex items-center justify-center mb-4">
            <div className="w-12 h-12 rounded-2xl bg-amber-100 text-amber-600 flex items-center justify-center">
              <ExclamationTriangleIcon className="w-6 h-6" />
            </div>
          </div>

          <h4 className="text-[18px] font-semibold text-[#0F172A] leading-snug">
            {playerName
              ? `${playerName} can't join this tournament`
              : "You can't join this tournament"}
          </h4>

          <p className="text-[14px] font-normal text-[#64748B] leading-relaxed mt-2">
            {message ||
              (isUnderMin
                ? "This handicap is lower than the minimum this tournament requires."
                : "This handicap is higher than the maximum this tournament allows.")}
          </p>

          {/* Handicap Comparison Card with Visual Range Bar */}
          <div className="mt-5 rounded-2xl border border-[#E1EFE5] bg-white p-4 text-left shadow-2xs">
            <div className="grid grid-cols-2 divide-x divide-[#E1EFE5]">
              <div className="pr-3">
                <p className="text-[12px] font-normal text-[#64748B]">
                  {playerName ? "Player handicap" : "Your handicap"}
                </p>
                <p className="text-[24px] font-semibold text-amber-600 mt-0.5 leading-tight">
                  {displayUserHcp}
                </p>
              </div>
              <div className="pl-4">
                <p className="text-[12px] font-normal text-[#64748B]">
                  {isUnderMin ? "Minimum required" : "Maximum allowed"}
                </p>
                <p className="text-[24px] font-semibold text-[#0F172A] mt-0.5 leading-tight">
                  {displayLimit}
                </p>
              </div>
            </div>

            {/* Visual Range Progress Bar */}
            <div className="relative mt-4 h-3.5 flex items-center">
              <div className="w-full h-1.5 rounded-full bg-slate-100 overflow-hidden relative">
                <div
                  className="absolute left-0 top-0 bottom-0 rounded-full bg-amber-400"
                  style={{ width: `${userPct}%` }}
                />
                <div
                  className="absolute left-0 top-0 bottom-0 rounded-full bg-[#009A60]"
                  style={{ width: `${limitPct}%` }}
                />
              </div>
              <div
                className="absolute top-0 bottom-0 w-[3px] rounded-full bg-[#0F172A]"
                style={{ left: `calc(${limitPct}% - 1.5px)` }}
              />
            </div>

            <div className="mt-2.5 flex items-center justify-between text-[11.5px]">
              <span className="text-[#94A3B8]">0</span>
              {rawDiff > 0 && (
                <span className="px-2.5 py-0.5 rounded-full bg-amber-50 text-amber-700 font-semibold">
                  {isOverMax
                    ? `${diffLabel} over the limit`
                    : `${diffLabel} below the minimum`}
                </span>
              )}
              <span className="text-[#94A3B8]">{scaleMax}</span>
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="px-6 py-4 border-t border-[#E1EFE5] bg-white space-y-3 shrink-0 text-center">
          <button
            type="button"
            onClick={onClose}
            className="w-full h-11 rounded-2xl bg-[#009A60] hover:bg-[#008754] text-white text-[14px] font-semibold cursor-pointer transition-colors"
          >
            Got it
          </button>
          {onBrowseEligible && (
            <button
              type="button"
              onClick={() => {
                onClose();
                onBrowseEligible();
              }}
              className="w-full text-[13.5px] font-semibold text-[#009A60] hover:text-[#008754] cursor-pointer py-1"
            >
              Browse Tournaments →
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
