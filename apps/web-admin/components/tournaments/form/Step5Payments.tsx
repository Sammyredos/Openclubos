"use client";

import React from "react";
import { SearchableSelect } from "@/components/ui/input";
import { cn, getCurrencySymbol } from "@/lib/utils";
import { InformationCircleIcon } from "@heroicons/react/24/solid";
import { CreditCard } from "lucide-react";
import { Field } from "./FormPrimitives";
import type { TournamentFormData } from "./tournamentFormTypes";

export interface Step5PaymentsProps {
  formData: TournamentFormData;
  set: (field: string, value: any) => void;
  currencyOptions: { value: string; label: string }[];
}

export function Step5Payments({
  formData,
  set,
  currencyOptions,
}: Step5PaymentsProps) {
  return (
    <div className="animate-in fade-in slide-in-from-bottom-4 duration-300">
      <div className="px-6 py-4 border-b border-[#E1EFE5] bg-[#FAFCFB] flex items-center gap-3.5">
        <div className="w-10 h-10 rounded-xl bg-[#E8F5ED] flex items-center justify-center text-[#009A60] shrink-0">
          <CreditCard className="w-4.5 h-4.5" />
        </div>
        <div>
          <h4 className="text-[16px] font-semibold text-[#0F172A]">Registration Fees</h4>
          <p className="text-[14px] font-normal text-[#64748B]">Configure entry fees</p>
        </div>
      </div>

      <div className="p-6 space-y-5">
        <div>
          <h4 className="text-[16px] font-semibold text-[#0F172A]">Registration Entry Fee</h4>
          <p className="text-[14px] font-normal text-[#64748B]">
            Set the required entry fee for players registering for this tournament.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          <Field label="Entry Fee">
            <div className="flex items-center h-11 w-full rounded-xl border border-[#E8ECEA] shadow-xs bg-[#F5F7F6] px-4 gap-2 focus-within:bg-white focus-within:border-[#12A862] focus-within:ring-[3px] focus-within:ring-[#12A862]/25 transition-all">
              <span className="text-[#64748B] text-[15px] font-medium select-none shrink-0">
                {getCurrencySymbol(formData.currency)}
              </span>
              <input
                type="text"
                value={formData.entryFee ? Number(formData.entryFee).toLocaleString("en-US") : ""}
                onChange={(e) => {
                  const rawValue = e.target.value.replace(/\D/g, "");
                  set("entryFee", rawValue);
                  set("requiresPayment", Boolean(rawValue && Number(rawValue) > 0));
                }}
                placeholder="- Free -"
                className="w-full bg-transparent border-none p-0 text-[15px] font-normal text-[#334155] placeholder:text-[#94A3B8] focus:outline-none focus:ring-0"
              />
            </div>
            <p className="text-[12px] font-normal text-[#94A3B8] mt-1.5">
              Leave blank or enter 0 for a free tournament.
            </p>
          </Field>
          <Field label="Currency" required>
            <SearchableSelect
              value={formData.currency}
              onValueChange={(v) => set("currency", v.toUpperCase())}
              options={currencyOptions}
              placeholder="Select currency..."
            />
          </Field>
        </div>

        {Boolean(formData.entryFee && Number(formData.entryFee) > 0) && (
          <div className="pt-2 space-y-4 animate-in slide-in-from-top-2 fade-in duration-200">
            <div
              className={cn(
                "rounded-2xl border px-5 py-4 cursor-pointer transition-all bg-white flex items-center justify-between gap-4",
                formData.isRefundable
                  ? "border-[#009A60] bg-[#F4FDF8]"
                  : "border-[#E1EFE5] hover:border-[#D1E5D8]",
              )}
              onClick={() => set("isRefundable", !formData.isRefundable)}
            >
              <div>
                <p className="text-[14px] font-semibold text-[#0F172A]">Refundable entry fee</p>
                <p className="text-[13px] font-normal text-[#64748B] leading-snug mt-0.5">
                  Players who withdraw before the deadline receive a refund.
                </p>
              </div>
              <div
                className={cn(
                  "relative w-11 h-6 rounded-full transition-colors flex-shrink-0",
                  formData.isRefundable ? "bg-[#009A60]" : "bg-[#D1DDD6]",
                )}
              >
                <div
                  className={cn(
                    "absolute top-1 w-4 h-4 rounded-full bg-white shadow transition-all",
                    formData.isRefundable ? "left-6" : "left-1",
                  )}
                />
              </div>
            </div>
            <div className="rounded-2xl bg-[#F4FBF7] border border-[#E1EFE5] px-4 py-3.5 flex items-center gap-2.5">
              <InformationCircleIcon className="w-4 h-4 text-[#009A60] shrink-0" />
              <p className="text-[13px] font-medium text-[#009A60]">
                Players must complete payment during registration to secure their spot.
              </p>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
