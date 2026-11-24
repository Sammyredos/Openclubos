"use client";

import React from "react";
import { Modal } from "@/components/ui/modal";
import { Info } from "lucide-react";
import {
  ShieldExclamationIcon,
  ExclamationTriangleIcon,
} from "@heroicons/react/24/solid";

export interface HandicapIneligibleModalProps {
  isOpen: boolean;
  onClose: () => void;
  playerName?: string;
  userHandicap?: number;
  maxHandicap?: number;
  minHandicap?: number;
  message?: string;
}

export function HandicapIneligibleModal({
  isOpen,
  onClose,
  playerName,
  userHandicap = 36,
  maxHandicap = 15,
  minHandicap,
  message,
}: HandicapIneligibleModalProps) {
  const isOverMax = userHandicap > maxHandicap;
  const difference = Math.abs(userHandicap - (isOverMax ? maxHandicap : (minHandicap ?? 0)));

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={
        <div className="flex items-center gap-2.5">
          <div className="w-9 h-9 rounded-xl bg-rose-50 text-rose-600 flex items-center justify-center shrink-0">
            <ShieldExclamationIcon className="w-4 h-4" />
          </div>
          <div>
            <h3 className="text-[18px] font-semibold text-[#0F172A]">Handicap Eligibility Restriction</h3>
            <p className="text-[14px] font-normal text-[#64748B]">Tournament Division Criterion Not Met</p>
          </div>
        </div>
      }
      size="md"
    >
      <div className="space-y-5 p-1 font-sans">
        {/* Prominent Error Highlight Banner */}
        <div className="p-4 rounded-2xl bg-rose-50/80 border border-rose-200/80 flex items-start gap-3.5">
          <ExclamationTriangleIcon className="w-5 h-5 text-rose-600 shrink-0 mt-0.5" />
          <div>
            <h4 className="text-[16px] font-semibold text-rose-950">
              {playerName ? `${playerName}'s Handicap Exceeds Limit` : "Handicap Exceeds Maximum Limit"}
            </h4>
            <p className="text-[14px] font-normal text-rose-800 mt-1 leading-relaxed">
              {message || `Your handicap (${userHandicap}) exceeds the maximum allowed (${maxHandicap})`}
            </p>
          </div>
        </div>

        {/* Visual Metric Comparison Grid */}
        <div className="grid grid-cols-2 gap-3 sm:gap-4">
          <div className="bg-[#FAFCFB] border border-rose-200/70 rounded-2xl p-4 flex flex-col items-center justify-center text-center shadow-xs">
            <span className="text-[11px] font-medium text-rose-600 uppercase tracking-[0.14em]">Player Handicap</span>
            <span className="text-3xl sm:text-4xl font-semibold text-rose-600 mt-1">
              {Number(userHandicap).toFixed(1)}
            </span>
            <span className="text-[12px] text-[#94A3B8] font-normal mt-0.5">Current Index</span>
          </div>

          <div className="bg-[#FAFCFB] border border-[#E1EFE5] rounded-2xl p-4 flex flex-col items-center justify-center text-center shadow-xs">
            <span className="text-[11px] font-medium text-[#009A60] uppercase tracking-[0.14em]">Tournament Maximum</span>
            <span className="text-3xl sm:text-4xl font-semibold text-[#009A60] mt-1">
              {Number(maxHandicap).toFixed(1)}
            </span>
            <span className="text-[12px] text-[#94A3B8] font-normal mt-0.5">Allowed Cap</span>
          </div>
        </div>

        {/* Difference callout */}
        <div className="px-4 py-2.5 rounded-xl bg-amber-50/70 border border-amber-200/80 flex items-center justify-between text-[14px]">
          <span className="font-normal text-amber-900">Over-the-limit Variance:</span>
          <span className="font-semibold text-amber-800">+{difference.toFixed(1)} strokes higher</span>
        </div>

        {/* Detailed Explanation Section */}
        <div className="bg-[#F8FBF9] border border-[#E1EFE5] rounded-2xl p-4 space-y-3">
          <div className="flex items-center gap-2">
            <Info className="w-4 h-4 text-[#009A60]" />
            <h5 className="text-[16px] font-semibold text-[#0F172A]">Why is this restriction enforced?</h5>
          </div>
          <p className="text-[15px] font-normal text-[#64748B] leading-relaxed">
            This tournament event sets a strict handicap threshold to ensure competitive balance and adhere to official division ranking criteria. Players whose handicap index exceeds the tournament cap cannot register for this specific division bracket.
          </p>

          <div className="pt-2 border-t border-[#E1EFE5]/70 space-y-1.5">
            <p className="text-[11px] font-medium text-[#94A3B8] uppercase tracking-[0.14em]">Recommended Next Steps:</p>
            <ul className="text-[14px] font-normal text-[#64748B] space-y-1.5 list-disc pl-4 leading-normal">
              <li>
                <strong className="font-semibold text-[#0F172A]">Verify Profile Handicap:</strong> Ensure your World Handicap System (WHS) index is current and updated in your golfer profile.
              </li>
              <li>
                <strong className="font-semibold text-[#0F172A]">Inquire About Open Flights:</strong> Check with the tournament director or committee if alternative flight divisions (such as Open, Net, or Social brackets) are available for this event.
              </li>
              <li>
                <strong className="font-semibold text-[#0F172A]">Tournament Admin Adjustments:</strong> If you are an administrator enrolling players, you can adjust the tournament maximum handicap settings in tournament details to permit higher indices.
              </li>
            </ul>
          </div>
        </div>

        {/* Primary Action Button */}
        <div className="flex justify-end pt-1">
          <button
            type="button"
            onClick={onClose}
            className="w-full sm:w-auto px-6 py-2.5 rounded-xl bg-[#009A60] hover:bg-[#008754] text-white text-[14px] font-medium shadow-lg shadow-[#009A60]/25 transition-all cursor-pointer"
          >
            Understood
          </button>
        </div>
      </div>
    </Modal>
  );
}
