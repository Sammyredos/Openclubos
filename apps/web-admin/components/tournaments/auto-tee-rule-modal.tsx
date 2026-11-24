"use client";

import React, { useEffect } from "react";
import { X, Shuffle, Scale, ArrowUpDown } from "lucide-react";
import {
  AdjustmentsHorizontalIcon,
  LockClosedIcon,
  CheckCircleIcon,
  InformationCircleIcon,
} from "@heroicons/react/24/solid";
import { cn } from "@/lib/utils";

export interface AutoTeeRuleModalProps {
  isOpen: boolean;
  onClose: () => void;
  selectedDay: number;
  selectedRule: string | null;
  onSelectRule: (rule: string) => void;
  onConfirm: () => void | Promise<void>;
  isLoading?: boolean;
}

const RULES = [
  {
    value: "RANDOM",
    label: "Random Grouping",
    desc: "Mixes all players randomly. Great for fun and social games.",
    icon: Shuffle,
    day2Only: false,
  },
  {
    value: "CATEGORY_RANDOM",
    label: "Category Balanced",
    desc: "Evenly spreads top players and amateurs across flights so every group has a fair, balanced mix of skill levels.",
    icon: Scale,
    day2Only: false,
  },
  {
    value: "LEADERBOARD_REVERSE_GROSS",
    label: "Leaderboard Reversed",
    desc: "Leaders tee off last: best performers from previous rounds play in the final flights so the champions finish last.",
    icon: ArrowUpDown,
    day2Only: true,
  },
] as const;

export function AutoTeeRuleModal({
  isOpen,
  onClose,
  selectedDay,
  selectedRule,
  onSelectRule,
  onConfirm,
  isLoading = false,
}: AutoTeeRuleModalProps) {
  useEffect(() => {
    const handleEscape = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    if (isOpen) {
      document.body.style.overflow = "hidden";
      window.addEventListener("keydown", handleEscape);
    }
    return () => {
      document.body.style.overflow = "unset";
      window.removeEventListener("keydown", handleEscape);
    };
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const activeRuleObj = RULES.find((r) => r.value === selectedRule);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#0F172A]/50 backdrop-blur-sm animate-in fade-in duration-200 font-sans"
      onClick={onClose}
    >
      <div
        className="w-full max-w-2xl bg-white rounded-3xl border border-[#E1EFE5] shadow-2xl overflow-hidden animate-in zoom-in-95 duration-200 max-h-[90vh] flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-6 py-5 bg-white border-b border-[#E1EFE5] flex items-start justify-between gap-4 shrink-0">
          <div>
            <p className="text-[11px] font-medium uppercase tracking-[0.14em] text-[#009A60]">
              AUTO TEE SHEET
            </p>
            <h3 className="text-[18px] font-semibold text-[#0F172A] mt-0.5">
              Select Auto Tee Rule
            </h3>
            <p className="text-[14px] font-normal text-[#64748B] mt-1">
              Choose how players are distributed into flights.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="w-9 h-9 rounded-xl border border-[#E1EFE5] bg-white hover:bg-[#F8FBF9] text-[#64748B] hover:text-[#0F172A] flex items-center justify-center transition-colors shadow-2xs shrink-0 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body */}
        <div className="p-6 overflow-y-auto custom-scrollbar">
          <div className="bg-[#F5FAF6] border border-[#E1EFE5] rounded-2xl p-5 space-y-4">
            {/* Inner Header */}
            <div className="flex items-center gap-3.5 pb-4 border-b border-[#E1EFE5]">
              <div className="w-10 h-10 rounded-xl bg-[#E8F5ED] text-[#009A60] flex items-center justify-center shrink-0">
                <AdjustmentsHorizontalIcon className="w-5 h-5 text-[#009A60]" />
              </div>
              <div className="min-w-0">
                <h4 className="text-[16px] font-semibold text-[#0F172A]">
                  Grouping &amp; Flight Rules
                </h4>
                <p className="text-[14px] font-normal text-[#64748B] mt-0.5">
                  Choose the algorithm to automatically distribute players into flights
                </p>
              </div>
            </div>

            {/* Rule Option Cards */}
            <div className="space-y-3">
              {RULES.map((rule) => {
                const Icon = rule.icon;
                const isDisabled = rule.day2Only && selectedDay === 1;
                const isSelected = selectedRule === rule.value && !isDisabled;

                return (
                  <button
                    key={rule.value}
                    type="button"
                    disabled={isDisabled}
                    onClick={() => onSelectRule(rule.value)}
                    className={cn(
                      "w-full text-left p-4 rounded-2xl transition-all duration-200 flex items-start gap-4 relative",
                      isDisabled
                        ? "border border-dashed border-[#E1EFE5] bg-white/55 cursor-not-allowed"
                        : isSelected
                          ? "border-2 border-[#009A60] bg-white shadow-sm ring-4 ring-[#009A60]/10 cursor-pointer"
                          : "border border-[#E1EFE5] bg-white hover:border-[#009A60]/50 hover:shadow-xs cursor-pointer"
                    )}
                  >
                    <div
                      className={cn(
                        "w-10 h-10 rounded-xl flex items-center justify-center shrink-0 transition-colors mt-0.5",
                        isDisabled
                          ? "bg-slate-100/90 text-[#94A3B8]"
                          : isSelected
                            ? "bg-[#009A60] text-white shadow-sm shadow-[#009A60]/25"
                            : "bg-[#E8F5ED] text-[#009A60]"
                      )}
                    >
                      <Icon className="w-5 h-5" strokeWidth={2.4} />
                    </div>

                    <div className="min-w-0 flex-1 pr-6">
                      <div className="flex items-center gap-2 flex-wrap">
                        <h5
                          className={cn(
                            "text-[16px] font-semibold",
                            isDisabled ? "text-[#94A3B8]" : "text-[#0F172A]"
                          )}
                        >
                          {rule.label}
                        </h5>
                        {rule.day2Only && (
                          <span
                            className={cn(
                              "inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-semibold uppercase tracking-[0.12em]",
                              isDisabled
                                ? "bg-slate-100 text-[#64748B]"
                                : "bg-[#E8F5ED] text-[#009A60]"
                            )}
                          >
                            <LockClosedIcon className="w-2.5 h-2.5" />
                            DAY 2+ ONLY
                          </span>
                        )}
                      </div>
                      <p
                        className={cn(
                          "text-[15px] font-normal mt-1 leading-relaxed",
                          isDisabled ? "text-[#94A3B8]" : "text-[#64748B]"
                        )}
                      >
                        {rule.desc}
                      </p>
                    </div>

                    {isSelected && (
                      <div className="absolute top-4 right-4">
                        <CheckCircleIcon className="w-5 h-5 text-[#009A60]" />
                      </div>
                    )}
                  </button>
                );
              })}
            </div>

            {/* Helper Callout */}
            <div className="flex items-center gap-2 pt-1">
              <InformationCircleIcon className="w-4 h-4 text-[#009A60] shrink-0" />
              <p className="text-[14px] font-normal text-[#64748B]">
                {activeRuleObj
                  ? `${activeRuleObj.label} selected. Click Confirm Selection to generate flights.`
                  : "Select a rule to continue."}
              </p>
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="px-6 py-4 bg-[#FAFCFB] border-t border-[#E1EFE5] flex items-center justify-end gap-3 shrink-0">
          <button
            type="button"
            onClick={onClose}
            className="px-5 py-2.5 rounded-xl border border-[#E1EFE5] bg-white hover:bg-slate-50 text-[14px] font-medium text-[#334155] hover:text-[#0F172A] transition-colors shadow-2xs cursor-pointer"
          >
            Cancel
          </button>
          <button
            type="button"
            disabled={!selectedRule || isLoading}
            onClick={onConfirm}
            className={cn(
              "px-5 py-2.5 rounded-xl text-[14px] font-medium inline-flex items-center gap-2 transition-all",
              !selectedRule || isLoading
                ? "bg-slate-100 text-[#94A3B8] border border-slate-200/70 cursor-not-allowed"
                : "bg-[#009A60] hover:bg-[#008754] text-white shadow-lg shadow-[#009A60]/25 cursor-pointer"
            )}
          >
            <CheckCircleIcon className="w-4 h-4" />
            <span>{isLoading ? "Processing..." : "Confirm Selection"}</span>
          </button>
        </div>
      </div>
    </div>
  );
}
