"use client";

import React from "react";
import { Loader2 } from "lucide-react";
import {
  MobileAuthShell,
  AUTH_PRIMARY_BTN_BASE,
  AUTH_PRIMARY_BTN_ACTIVE,
  AUTH_PRIMARY_BTN_DISABLED,
} from "../auth/MobileAuthShell";

export function VerifyScreen({ ctx }: { ctx: any }) {
  const {
    targetScreen,
    phoneIdx,
    openVirtualKeyboard,
    switchScreen,
    verifyEmailTarget,
    otpDigits,
    resendCooldown,
    isVerifying,
    handleOtpChange,
    handleOtpKeyDown,
    handleResendCode,
    setRegStep,
    handleVerifySubmit,
  } = ctx;

  if (targetScreen !== "verify") return null;

  const isComplete = !otpDigits.some((d: any) => !d);
  const canSubmit = isComplete && !isVerifying;

  const handleBackToRegister = () => {
    setRegStep(1);
    switchScreen("register");
  };

  return (
    <MobileAuthShell
      onBack={handleBackToRegister}
      backLabel="Back to registration"
      step={4}
      totalSteps={4}
      title="Verify your email"
      subtitle={
        <div className="space-y-1.5">
          <p>
            Enter the 6-digit code we sent to
            <span className="block font-semibold text-[#0F3D2E] break-all mt-0.5">
              {verifyEmailTarget}
            </span>
          </p>
          <button
            type="button"
            onClick={handleBackToRegister}
            className="text-[12.5px] font-semibold text-[#0F3D2E] underline underline-offset-2 hover:text-[#1F6B4F] cursor-pointer"
          >
            Change email
          </button>
        </div>
      }
      footer={
        <div className="space-y-2.5">
          {!isComplete && (
            <p className="text-center text-[11.5px] text-[#8B918B]">
              Enter all six digits to continue.
            </p>
          )}
          <button
            type="button"
            onClick={handleVerifySubmit}
            disabled={!canSubmit}
            className={`${AUTH_PRIMARY_BTN_BASE} ${
              canSubmit ? AUTH_PRIMARY_BTN_ACTIVE : AUTH_PRIMARY_BTN_DISABLED
            }`}
          >
            {isVerifying ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin text-white" />
                <span>Verifying...</span>
              </>
            ) : (
              <span>Verify &amp; finish</span>
            )}
          </button>
        </div>
      }
    >
      <div className="space-y-5">
        {/* 6-Digit Sand OTP Boxes (matching UX Pilot Step 4) */}
        <div className="grid grid-cols-6 gap-2">
          {otpDigits.map((digit: any, idx: any) => (
            <input
              key={idx}
              id={`otp-box-${idx}`}
              type="text"
              inputMode="numeric"
              maxLength={1}
              value={digit}
              onFocus={() => {
                openVirtualKeyboard({
                  phoneIndex: phoneIdx,
                  type: "numeric",
                  allowDecimal: false,
                  allowPlus: false,
                  title: `Digit ${idx + 1} of 6`,
                  onInput: (char: any) => {
                    if (!/^\d$/.test(char)) return;
                    handleOtpChange(idx, char);
                  },
                  onBackspace: () => {
                    handleOtpKeyDown(idx, { key: "Backspace" } as any);
                  },
                });
              }}
              onChange={(e) => handleOtpChange(idx, e.target.value)}
              onKeyDown={(e) => handleOtpKeyDown(idx, e)}
              className="w-full h-[54px] text-center text-[20px] font-semibold bg-white border border-[#E5E1D8] hover:border-[#D2CCC0] focus:bg-white focus:border-[#0F3D2E] focus:ring-2 focus:ring-[#0F3D2E]/10 rounded-[14px] text-[#0F3D2E] focus:outline-hidden transition-all"
            />
          ))}
        </div>

        {/* Resend Bar */}
        <div className="rounded-[14px] bg-white border border-[#E5E1D8] px-4 py-3.5 flex items-center justify-between gap-3">
          <span className="text-[13px] text-[#6E756F]">Didn&apos;t get a code?</span>
          {resendCooldown > 0 ? (
            <span className="text-[13px] font-semibold text-[#5E6660] tabular-nums">
              0:{resendCooldown < 10 ? `0${resendCooldown}` : resendCooldown}
            </span>
          ) : (
            <button
              type="button"
              onClick={handleResendCode}
              className="text-[13px] font-semibold text-[#0F3D2E] hover:text-[#1F6B4F] cursor-pointer"
            >
              Resend code
            </button>
          )}
        </div>
      </div>
    </MobileAuthShell>
  );
}
