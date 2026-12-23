"use client";

import React from "react";
import { ArrowLeftIcon } from "@heroicons/react/24/solid";

/** Shared UX Pilot Auth Design System tokens (Login, Registration Steps 1–4, Forgot/Reset Password, Verify OTP) */
export const AUTH_INPUT_CLS =
  "w-full h-12 bg-white border border-[#0f3d2e]/12 hover:border-[#0f3d2e]/25 focus:bg-white focus:border-[#0F3D2E] focus:ring-2 focus:ring-[#c9f26b]/45 rounded-[14px] px-4 text-[14px] font-normal text-[#0F3D2E] placeholder:text-[#9B9A92] focus:outline-hidden transition-all";

export const AUTH_LABEL_CLS =
  "text-[13px] font-semibold text-[#11221B] block mb-1.5 text-left";

export const AUTH_PRIMARY_BTN_BASE =
  "w-full h-[50px] rounded-[14px] text-[15px] font-semibold transition-all flex items-center justify-center gap-2";

export const AUTH_PRIMARY_BTN_ACTIVE =
  "bg-[#0F3D2E] hover:bg-[#1F6B4F] text-white active:scale-[0.99] cursor-pointer shadow-xs";

export const AUTH_PRIMARY_BTN_DISABLED =
  "bg-[#C1CBC5] text-white/95 cursor-not-allowed shadow-none";

export const AUTH_GOOGLE_BTN_CLS =
  "w-full h-12 px-4 rounded-[14px] border border-[#0f3d2e]/12 hover:border-[#0f3d2e]/25 bg-white hover:bg-[#fffdf7] transition-all flex items-center justify-center gap-2.5 text-[14px] font-semibold text-[#111814]";

export interface MobileAuthShellProps {
  /** Optional back button callback (omit on Login where brand lockup sits at top-left) */
  onBack?: () => void;
  backLabel?: string;
  /** Optional multi-step indicator (e.g. step={1} totalSteps={4} for Registration) */
  step?: number;
  totalSteps?: number;
  /** Show top-left Openclub Golf brand badge lockup (Login screen) */
  showBrandLockup?: boolean;
  /** Left-aligned bold heading */
  title: string;
  /** Left-aligned supporting subtitle */
  subtitle?: React.ReactNode;
  /** Main scrollable form content */
  children: React.ReactNode;
  /** Optional sticky bottom footer area (hint + primary CTA + secondary links) */
  footer?: React.ReactNode;
  /** Optional extra bottom content inside scroll area */
  bottomNote?: React.ReactNode;
}

export function MobileAuthShell({
  onBack,
  backLabel = "Back",
  step,
  totalSteps,
  showBrandLockup = false,
  title,
  subtitle,
  children,
  footer,
  bottomNote,
}: MobileAuthShellProps) {
  const hasStepProgress = typeof step === "number" && typeof totalSteps === "number" && totalSteps > 1;

  return (
    <div className="h-full flex-1 bg-[#f5f1e6] text-[#0F3D2E] flex flex-col overflow-hidden relative">
      {/* Top Header Bar */}
      {(onBack || hasStepProgress || showBrandLockup) && (
        <div className="px-6 pt-4 pb-2 bg-[#f5f1e6] shrink-0 z-10">
          <div className="w-full max-w-sm mx-auto space-y-3">
            <div className="flex items-center justify-between min-h-[38px]">
              {onBack ? (
                <button
                  type="button"
                  onClick={onBack}
                  className="h-[38px] w-[38px] rounded-full border border-[#E5E1D8] bg-white flex items-center justify-center text-[#0F3D2E] hover:bg-[#F2EFE7] active:scale-95 transition-all cursor-pointer shrink-0"
                  title={backLabel}
                  aria-label={backLabel}
                >
                  <ArrowLeftIcon className="h-4.5 w-4.5 text-[#0F3D2E]" />
                </button>
              ) : showBrandLockup ? (
                <img
                  src="/images/brand/openclub-golf-web-logo.png"
                  alt="Openclub Golf"
                  loading="eager"
                  decoding="async"
                  className="h-8 w-auto object-contain bg-transparent shrink-0"
                />
              ) : (
                <div />
              )}

              {hasStepProgress && (
                <span className="inline-flex items-center rounded-full bg-[#c9f26b] border border-[#0f3d2e]/10 px-3 py-1 text-[10.5px] font-bold uppercase tracking-[0.06em] text-[#0F3D2E]">
                  Step {step} of {totalSteps}
                </span>
              )}
            </div>

            {hasStepProgress && (
              <div className="grid gap-1.5" style={{ gridTemplateColumns: `repeat(${totalSteps}, minmax(0, 1fr))` }}>
                {Array.from({ length: totalSteps }).map((_, idx) => (
                  <div
                    key={idx}
                    className={`h-[3.5px] rounded-full transition-colors duration-300 ${
                      idx + 1 < step
                        ? "bg-[#c9f26b]"
                        : idx + 1 === step
                          ? "bg-[#0F3D2E]"
                          : "bg-[#0f3d2e]/12"
                    }`}
                  />
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Scrollable Body */}
      <div
        className="flex-1 overflow-y-auto px-6 pt-3 pb-6 scrollbar-hide no-scrollbar flex flex-col"
        style={{ scrollbarWidth: "none", msOverflowStyle: "none" }}
      >
        <div className="w-full max-w-sm mx-auto flex-1 flex flex-col">
          {/* Left-Aligned Header */}
          <div className="text-left space-y-1.5 mb-6">
            <h1 className="text-[25px] font-bold tracking-[-0.02em] text-[#0F3D2E] leading-[1.15]">
              {title}
            </h1>
            {subtitle && (
              <div className="text-[13.5px] text-[#6E756F] font-normal leading-[1.45]">
                {subtitle}
              </div>
            )}
          </div>

          {/* Screen Form Body */}
          <div className="flex-1 flex flex-col">{children}</div>

          {bottomNote && <div className="mt-auto pt-6">{bottomNote}</div>}
        </div>
      </div>

      {/* Optional Sticky Footer */}
      {footer && (
        <div className="shrink-0 border-t border-[#0f3d2e]/10 bg-[#f5f1e6] px-6 pt-3.5 pb-6">
          <div className="w-full max-w-sm mx-auto">{footer}</div>
        </div>
      )}
    </div>
  );
}
