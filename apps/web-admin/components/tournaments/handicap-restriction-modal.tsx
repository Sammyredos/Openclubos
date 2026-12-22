"use client";

import React from "react";
import { Modal } from "@/components/ui/modal";
import {
  AdjustmentsHorizontalIcon,
  ExclamationTriangleIcon,
  InformationCircleIcon,
} from "@heroicons/react/24/solid";
import { ArrowRight } from "lucide-react";

export interface HandicapRestrictionModalProps {
  isOpen: boolean;
  onClose: () => void;
  error?: string | null;
  minHandicap?: string | number;
  maxHandicap?: string | number;
  onApplyPreset?: (min: string, max: string) => void;
  onDisableRestriction?: () => void;
  onFocusField?: () => void;
}

export function HandicapRestrictionModal({
  isOpen,
  onClose,
  error = "Minimum handicap is required when restriction is enabled.",
  minHandicap = "",
  maxHandicap = "",
  onApplyPreset,
  onDisableRestriction,
  onFocusField,
}: HandicapRestrictionModalProps) {
  const isMinMissing = !error || error.toLowerCase().includes("minimum handicap is required");
  const isMaxMissing = error?.toLowerCase().includes("maximum handicap is required");
  const isExceeded = error?.toLowerCase().includes("cannot exceed");

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-[#E8F5ED] text-[#009A60] border border-[#E1EFE5] flex items-center justify-center shrink-0 shadow-2xs">
            <AdjustmentsHorizontalIcon className="w-5 h-5" />
          </div>
          <div>
            <h3 className="text-[18px] font-semibold text-[#0F172A]">
              Handicap Restriction Configuration
            </h3>
            <p className="text-[14px] font-normal text-[#64748B]">
              Tournament Eligibility &amp; Division Boundaries
            </p>
          </div>
        </div>
      }
      size="lg"
      className="max-w-2xl"
    >
      <div className="space-y-5 p-1 font-sans">
        {/* Prominent Error Highlight Banner */}
        <div className="p-4 rounded-2xl bg-amber-50/90 border border-amber-200/90 flex items-start gap-3.5 shadow-xs">
          <ExclamationTriangleIcon className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
          <div className="min-w-0">
            <h4 className="text-[16px] font-semibold text-amber-950">
              {isMinMissing
                ? "Minimum Handicap Threshold Required"
                : isMaxMissing
                ? "Maximum Handicap Threshold Required"
                : isExceeded
                ? "Invalid Handicap Range Thresholds"
                : "Handicap Restriction Incomplete"}
            </h4>
            <p className="text-[14px] font-normal text-amber-800 mt-1 leading-relaxed">
              {error || "Minimum handicap is required when restriction is enabled."}
            </p>
          </div>
        </div>

        {/* Explanatory Deep-Dive Section */}
        <div className="bg-[#F8FBF9] border border-[#E1EFE5] rounded-2xl p-4 sm:p-5 space-y-4 shadow-xs">
          <div className="flex items-center gap-2">
            <InformationCircleIcon className="w-4 h-4 text-[#009A60]" />
            <h5 className="text-[16px] font-semibold text-[#0F172A]">
              Why is a Minimum Handicap Required?
            </h5>
          </div>

          <p className="text-[15px] font-normal text-[#64748B] leading-relaxed">
            When you activate <strong className="font-semibold text-[#0F172A]">Handicap Restrictions</strong> for an Openclub Golf tournament, the tournament management engine enforces strict eligibility rules on all participant registrations. Both a lower bound (<strong className="font-semibold text-[#0F172A]">Minimum Handicap</strong>) and an upper bound (<strong className="font-semibold text-[#0F172A]">Maximum Handicap</strong>) must be explicitly stated to create a complete index bracket.
          </p>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-1">
            <div className="bg-white border border-[#E1EFE5] rounded-xl p-3.5 shadow-2xs space-y-1.5">
              <span className="text-[11px] font-medium text-[#009A60] uppercase tracking-[0.14em] block">1. Fair Divisions</span>
              <p className="text-[14px] text-[#64748B] leading-normal font-normal">
                Guarantees competitors strictly match the designated skill tier (e.g. Scratch, Mid-Am, Division B).
              </p>
            </div>

            <div className="bg-white border border-[#E1EFE5] rounded-xl p-3.5 shadow-2xs space-y-1.5">
              <span className="text-[11px] font-medium text-[#009A60] uppercase tracking-[0.14em] block">2. Registration Gates</span>
              <p className="text-[14px] text-[#64748B] leading-normal font-normal">
                Instantly validates public player signups and member invites before payment or tee assignment.
              </p>
            </div>

            <div className="bg-white border border-[#E1EFE5] rounded-xl p-3.5 shadow-2xs space-y-1.5">
              <span className="text-[11px] font-medium text-[#009A60] uppercase tracking-[0.14em] block">3. Auto Tee Times</span>
              <p className="text-[14px] text-[#64748B] leading-normal font-normal">
                Enables automated grouping algorithms to balance flight handicaps accurately without null values.
              </p>
            </div>
          </div>
        </div>

        {/* Standard Preset Examples & Recommended Values */}
        <div className="space-y-2.5">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-medium uppercase tracking-[0.14em] text-[#94A3B8]">
              Common Setup Scenarios &amp; Presets
            </span>
            <span className="text-[12px] font-normal text-[#94A3B8]">
              Click a preset to apply immediately
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <button
              type="button"
              onClick={() => {
                if (onApplyPreset) {
                  onApplyPreset("0", maxHandicap !== "" ? String(maxHandicap) : "54");
                }
                onClose();
              }}
              className="text-left p-3.5 rounded-xl border border-[#E1EFE5] bg-white hover:bg-[#F8FBF9] hover:border-[#009A60]/50 transition-all shadow-2xs group cursor-pointer"
            >
              <div className="flex items-center justify-between">
                <span className="text-[16px] font-semibold text-[#0F172A] group-hover:text-[#009A60] transition-colors">
                  Open / Standard Entry
                </span>
                <span className="text-[12px] font-semibold px-2 py-0.5 rounded-full bg-[#E8F5ED] text-[#009A60]">
                  Min: 0.0 • Max: {maxHandicap || "54"}
                </span>
              </div>
              <p className="text-[14px] font-normal text-[#64748B] mt-1.5 leading-normal">
                Permits scratch (0.0) and amateur golfers up to the max cap. Recommended if you only wish to restrict high handicaps.
              </p>
            </button>

            <button
              type="button"
              onClick={() => {
                if (onApplyPreset) {
                  onApplyPreset("10", maxHandicap !== "" ? String(maxHandicap) : "24");
                }
                onClose();
              }}
              className="text-left p-3.5 rounded-xl border border-[#E1EFE5] bg-white hover:bg-[#F8FBF9] hover:border-[#009A60]/50 transition-all shadow-2xs group cursor-pointer"
            >
              <div className="flex items-center justify-between">
                <span className="text-[16px] font-semibold text-[#0F172A] group-hover:text-[#009A60] transition-colors">
                  Intermediate Flight
                </span>
                <span className="text-[12px] font-semibold px-2 py-0.5 rounded-full bg-sky-50 text-sky-700">
                  Min: 10.0 • Max: {maxHandicap || "24"}
                </span>
              </div>
              <p className="text-[14px] font-normal text-[#64748B] mt-1.5 leading-normal">
                Restricts entry strictly to mid-handicappers (e.g. Category 2/3), excluding low scratch players.
              </p>
            </button>
          </div>
        </div>

        {/* Modal Action Controls */}
        <div className="pt-2 flex flex-col sm:flex-row items-center justify-between gap-3 border-t border-[#E1EFE5]">
          <div className="w-full sm:w-auto">
            {onDisableRestriction && (
              <button
                type="button"
                onClick={() => {
                  onDisableRestriction();
                  onClose();
                }}
                className="w-full sm:w-auto px-4 py-2.5 rounded-xl text-[14px] font-medium text-[#64748B] hover:text-[#0F172A] hover:bg-slate-100 transition-colors cursor-pointer"
              >
                Disable Handicap Restriction
              </button>
            )}
          </div>

          <div className="flex items-center gap-2.5 w-full sm:w-auto justify-end">
            <button
              type="button"
              onClick={() => {
                if (onApplyPreset) {
                  onApplyPreset("0", maxHandicap !== "" ? String(maxHandicap) : "54");
                }
                onClose();
              }}
              className="flex-1 sm:flex-initial px-4 py-2.5 rounded-xl border border-[#E1EFE5] bg-white hover:bg-[#E8F5ED] text-[14px] font-medium text-[#009A60] transition-colors cursor-pointer shadow-xs"
            >
              Set Minimum to 0.0
            </button>

            <button
              type="button"
              onClick={() => {
                onClose();
                if (onFocusField) {
                  onFocusField();
                }
              }}
              className="flex-1 sm:flex-initial px-5 py-2.5 rounded-xl bg-[#009A60] hover:bg-[#008754] text-white text-[14px] font-medium shadow-lg shadow-[#009A60]/25 transition-all cursor-pointer flex items-center justify-center gap-1.5"
            >
              <span>Configure in Form</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>
    </Modal>
  );
}
