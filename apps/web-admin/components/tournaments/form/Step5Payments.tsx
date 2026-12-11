"use client";

import React from "react";
import { SearchableSelect } from "@/components/ui/input";
import { cn, getCurrencySymbol } from "@/lib/utils";
import { InformationCircleIcon } from "@heroicons/react/24/solid";
import { CreditCard, Lock } from "lucide-react";
import { Field } from "./FormPrimitives";
import type { RuleModalState, TournamentEditLocks, TournamentFormData } from "./tournamentFormTypes";

export interface Step5PaymentsProps {
  formData: TournamentFormData;
  set: (field: string, value: any) => void;
  currencyOptions: { value: string; label: string }[];
  editLocks?: TournamentEditLocks | null;
  setRuleModal?: React.Dispatch<React.SetStateAction<RuleModalState | null>>;
}

export function Step5Payments({
  formData,
  set,
  currencyOptions,
  editLocks,
  setRuleModal,
}: Step5PaymentsProps) {
  const registrationsCount = editLocks?.registrationsCount ?? 0;
  const hasRegistrations = registrationsCount > 0;
  const tournamentLabel = formData.name.trim() || "Tournament Setup";

  const showPaymentLockModal = () => {
    setRuleModal?.({
      title: "Entry Fee & Currency Locked",
      subtitle: `Payments · ${tournamentLabel}`,
      iconType: "danger",
      heading: "Cannot modify fee after registration starts",
      description: (
        <>
          <strong className="font-semibold text-[#0F172A]">
            {registrationsCount} player{registrationsCount === 1 ? "" : "s"}
          </strong>{" "}
          have already registered under the published entry fee (
          <strong className="font-semibold text-[#0F172A]">
            {Number(formData.entryFee || 0) > 0
              ? `${getCurrencySymbol(formData.currency)}${Number(formData.entryFee).toLocaleString("en-US")}`
              : "Free"}
          </strong>
          ). Changing fees or currency mid-registration breaks billing reconciliation and fairness.
        </>
      ),
      metrics: [
        { label: "Registered Players", value: registrationsCount, highlight: true },
        { label: "Currency", value: formData.currency || "NGN" },
      ],
      contextNote: {
        left: (
          <>
            Locked to protect <strong className="font-semibold text-[#0F172A]">paid &amp; pending entries</strong>
          </>
        ),
        right: "FEE LOCKED",
      },
      cancelLabel: "Got It",
      hideAction: true,
    });
  };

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
        {hasRegistrations && (
          <div className="rounded-2xl bg-amber-50/90 border border-amber-200/80 px-4 py-3 flex items-center gap-2.5 text-[13px] text-amber-900">
            <Lock className="w-4 h-4 text-amber-600 shrink-0" />
            <span>
              Entry fee and currency are locked because{" "}
              <strong className="font-semibold">{registrationsCount}</strong>{" "}
              player{registrationsCount === 1 ? "" : "s"} have already registered.
            </span>
          </div>
        )}

        <div>
          <h4 className="text-[16px] font-semibold text-[#0F172A]">Registration Entry Fee</h4>
          <p className="text-[14px] font-normal text-[#64748B]">
            Set the required entry fee for players registering for this tournament.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          <Field label="Entry Fee">
            <div
              onClick={() => {
                if (hasRegistrations) showPaymentLockModal();
              }}
              className={cn(
                "flex items-center h-11 w-full rounded-xl border border-[#E8ECEA] shadow-xs px-4 gap-2 transition-all",
                hasRegistrations
                  ? "bg-[#F4F7F5] cursor-not-allowed opacity-80"
                  : "bg-[#F5F7F6] focus-within:bg-white focus-within:border-[#12A862] focus-within:ring-[3px] focus-within:ring-[#12A862]/25",
              )}
            >
              <span className="text-[#64748B] text-[15px] font-medium select-none shrink-0">
                {getCurrencySymbol(formData.currency)}
              </span>
              <input
                type="text"
                readOnly={hasRegistrations}
                value={formData.entryFee ? Number(formData.entryFee).toLocaleString("en-US") : ""}
                onChange={(e) => {
                  if (hasRegistrations) return;
                  const rawValue = e.target.value.replace(/\D/g, "");
                  set("entryFee", rawValue);
                  set("requiresPayment", Boolean(rawValue && Number(rawValue) > 0));
                }}
                placeholder="- Free -"
                className={cn(
                  "w-full bg-transparent border-none p-0 text-[15px] font-normal text-[#334155] placeholder:text-[#94A3B8] focus:outline-none focus:ring-0",
                  hasRegistrations && "cursor-not-allowed text-[#64748B]",
                )}
              />
              {hasRegistrations && <Lock className="w-3.5 h-3.5 text-[#94A3B8] shrink-0" />}
            </div>
            <p className="text-[12px] font-normal text-[#94A3B8] mt-1.5">
              {hasRegistrations
                ? "Locked while players are registered."
                : "Leave blank or enter 0 for a free tournament."}
            </p>
          </Field>
          <Field label="Currency" required>
            {hasRegistrations ? (
              <button
                type="button"
                onClick={showPaymentLockModal}
                className="flex items-center justify-between h-11 w-full rounded-xl border border-[#E8ECEA] bg-[#F4F7F5] px-4 text-[15px] text-[#64748B] cursor-not-allowed opacity-80"
              >
                <span className="truncate">
                  {currencyOptions.find((c) => c.value === formData.currency)?.label || formData.currency}
                </span>
                <Lock className="w-3.5 h-3.5 text-[#94A3B8] shrink-0" />
              </button>
            ) : (
              <SearchableSelect
                value={formData.currency}
                onValueChange={(v) => set("currency", v.toUpperCase())}
                options={currencyOptions}
                placeholder="Select currency..."
              />
            )}
          </Field>
        </div>

        {Boolean(formData.entryFee && Number(formData.entryFee) > 0) && (
          <div className="pt-2 space-y-4 animate-in slide-in-from-top-2 fade-in duration-200">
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
