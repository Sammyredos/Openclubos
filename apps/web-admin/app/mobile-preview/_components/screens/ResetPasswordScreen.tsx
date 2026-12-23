"use client";

import React from "react";
import { Loader2 } from "lucide-react";
import {
  ArrowRightIcon,
  CheckCircleIcon,
  EyeIcon,
  EyeSlashIcon,
  InformationCircleIcon,
} from "@heroicons/react/24/solid";
import {
  MobileAuthShell,
  AUTH_INPUT_CLS,
  AUTH_LABEL_CLS,
  AUTH_PRIMARY_BTN_BASE,
  AUTH_PRIMARY_BTN_ACTIVE,
  AUTH_PRIMARY_BTN_DISABLED,
} from "../auth/MobileAuthShell";

export function ResetPasswordScreen({ ctx }: { ctx: any }) {
  const {
    targetScreen,
    phoneIdx,
    openVirtualKeyboard,
    switchScreen,
    goBack,
    newResetPassword,
    setNewResetPassword,
    confirmResetPassword,
    setConfirmResetPassword,
    showNewResetPassword,
    setShowNewResetPassword,
    showConfirmResetPassword,
    setShowConfirmResetPassword,
    isSubmittingReset,
    handleResetPasswordSubmit,
    calcPasswordStrength,
  } = ctx;

  if (targetScreen !== "reset-password") return null;

  const strength = calcPasswordStrength(newResetPassword);
  const hasMinLen = newResetPassword.length >= 8;
  const hasNumber = /\d/.test(newResetPassword);
  const hasSymbol = /[^A-Za-z0-9]/.test(newResetPassword);
  const passwordsMatch =
    Boolean(confirmResetPassword) && confirmResetPassword === newResetPassword;
  const canSubmit = Boolean(
    hasMinLen && strength === 4 && passwordsMatch && !isSubmittingReset,
  );

  const handleBack = () =>
    typeof goBack === "function" ? goBack("login") : switchScreen("login");

  return (
    <MobileAuthShell
      onBack={handleBack}
      backLabel="Back to sign in"
      title="Set new password"
      subtitle="Create a strong password to secure your account. It must be different from previous ones."
      bottomNote={
        <div className="rounded-[16px] bg-white border border-[#E5E1D8] px-4 py-3 flex items-start gap-2.5">
          <InformationCircleIcon className="w-4 h-4 text-[#0F3D2E] shrink-0 mt-0.5" />
          <p className="text-[12px] text-[#5E6660] leading-relaxed">
            Resetting your password signs you out of all other active devices for your security.
          </p>
        </div>
      }
      footer={
        <div className="space-y-2.5">
          {!canSubmit && (
            <p className="text-center text-[11.5px] text-[#8B918B]">
              {!hasMinLen || strength < 4
                ? "Add uppercase, a number, and a symbol to continue."
                : !passwordsMatch
                  ? "Confirm your new password to continue."
                  : ""}
            </p>
          )}
          <button
            type="button"
            disabled={!canSubmit}
            onClick={handleResetPasswordSubmit}
            className={`${AUTH_PRIMARY_BTN_BASE} ${
              canSubmit ? AUTH_PRIMARY_BTN_ACTIVE : AUTH_PRIMARY_BTN_DISABLED
            }`}
          >
            {isSubmittingReset ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin text-white" />
                <span>Updating password...</span>
              </>
            ) : (
              <>
                <span>Update password</span>
                <ArrowRightIcon className="w-4 h-4 text-[#c9f26b]" />
              </>
            )}
          </button>
        </div>
      }
    >
      <div className="space-y-4">
        {/* New Password */}
        <div>
          <label className={AUTH_LABEL_CLS}>New password</label>
          <div className="relative flex items-center">
            <input
              type={showNewResetPassword ? "text" : "password"}
              value={newResetPassword}
              onFocus={() => {
                openVirtualKeyboard({
                  phoneIndex: phoneIdx,
                  type: "text",
                  title: "New password",
                  onInput: (char: any) => setNewResetPassword((prev: any) => prev + char),
                  onBackspace: () => setNewResetPassword((prev: any) => prev.slice(0, -1)),
                });
              }}
              onChange={(e) => setNewResetPassword(e.target.value)}
              placeholder="Create a password"
              className={`${AUTH_INPUT_CLS} pr-11`}
            />
            <button
              type="button"
              onClick={() => setShowNewResetPassword(!showNewResetPassword)}
              aria-label={showNewResetPassword ? "Hide password" : "Show password"}
              className="absolute right-3.5 text-[#5E6660] hover:text-[#0F3D2E] cursor-pointer p-1"
            >
              {showNewResetPassword ? <EyeSlashIcon className="h-4 w-4" /> : <EyeIcon className="h-4 w-4" />}
            </button>
          </div>

          {/* 4-segment strength bar + 3 sand requirement chips (matching UX Pilot Step 1) */}
          <div className="mt-2.5 space-y-2">
            <div className="grid grid-cols-4 gap-1.5">
              {[1, 2, 3, 4].map((bar) => (
                <div
                  key={bar}
                  className={`h-[3px] rounded-full transition-colors duration-300 ${
                    bar <= strength
                      ? strength === 4
                        ? "bg-[#0F3D2E]"
                        : "bg-[#1f6b4f]"
                      : "bg-[#0f3d2e]/12"
                  }`}
                />
              ))}
            </div>
            <div className="flex flex-wrap gap-1.5">
              {[
                { label: "8+ characters", ok: hasMinLen },
                { label: "A number", ok: hasNumber },
                { label: "A symbol", ok: hasSymbol },
              ].map((chip) => (
                <span
                  key={chip.label}
                  className={`px-2.5 py-1 rounded-full text-[11px] font-medium transition-colors ${
                    chip.ok
                      ? "bg-[#c9f26b]/55 border border-[#0f3d2e]/12 text-[#0F3D2E] font-semibold"
                      : "bg-white border border-[#0f3d2e]/10 text-[#5E6660]"
                  }`}
                >
                  {chip.label}
                </span>
              ))}
            </div>
          </div>
        </div>

        {/* Confirm Password */}
        <div>
          <label className={AUTH_LABEL_CLS}>Confirm password</label>
          <div className="relative flex items-center">
            <input
              type={showConfirmResetPassword ? "text" : "password"}
              value={confirmResetPassword}
              onFocus={() => {
                openVirtualKeyboard({
                  phoneIndex: phoneIdx,
                  type: "text",
                  title: "Confirm password",
                  onInput: (char: any) => setConfirmResetPassword((prev: any) => prev + char),
                  onBackspace: () => setConfirmResetPassword((prev: any) => prev.slice(0, -1)),
                });
              }}
              onChange={(e) => setConfirmResetPassword(e.target.value)}
              placeholder="Re-enter your password"
              className={`${AUTH_INPUT_CLS} pr-11`}
            />
            {passwordsMatch && strength === 4 ? (
              <div className="absolute right-3.5 text-[#1F6B4F]">
                <CheckCircleIcon className="h-4 w-4" />
              </div>
            ) : (
              <button
                type="button"
                onClick={() => setShowConfirmResetPassword(!showConfirmResetPassword)}
                aria-label={showConfirmResetPassword ? "Hide password" : "Show password"}
                className="absolute right-3.5 text-[#5E6660] hover:text-[#0F3D2E] cursor-pointer p-1"
              >
                {showConfirmResetPassword ? <EyeSlashIcon className="h-4 w-4" /> : <EyeIcon className="h-4 w-4" />}
              </button>
            )}
          </div>
        </div>
      </div>
    </MobileAuthShell>
  );
}
