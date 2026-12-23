"use client";

import React from "react";
import { Loader2 } from "lucide-react";
import { ArrowRightIcon } from "@heroicons/react/24/solid";
import {
  MobileAuthShell,
  AUTH_INPUT_CLS,
  AUTH_LABEL_CLS,
  AUTH_PRIMARY_BTN_BASE,
  AUTH_PRIMARY_BTN_ACTIVE,
  AUTH_PRIMARY_BTN_DISABLED,
} from "../auth/MobileAuthShell";

export function ForgotPasswordScreen({ ctx }: { ctx: any }) {
  const {
    targetScreen,
    phoneIdx,
    openVirtualKeyboard,
    switchScreen,
    goBack,
    forgotEmail,
    setForgotEmail,
    isSubmittingForgot,
    handleForgotSubmit,
  } = ctx;

  if (targetScreen !== "forgot-password") return null;

  const canSubmit = Boolean(forgotEmail.trim() && !isSubmittingForgot);
  const handleBack = () =>
    typeof goBack === "function" ? goBack("login") : switchScreen("login");

  return (
    <MobileAuthShell
      onBack={handleBack}
      backLabel="Back to sign in"
      title="Forgot password?"
      subtitle="Enter the email associated with your account and we'll send instructions to reset your password."
      footer={
        <div className="space-y-3">
          {!forgotEmail.trim() && (
            <p className="text-center text-[11.5px] text-[#8B918B]">
              Enter your email address to continue.
            </p>
          )}
          <button
            type="button"
            disabled={!canSubmit}
            onClick={() => handleForgotSubmit()}
            className={`${AUTH_PRIMARY_BTN_BASE} ${
              canSubmit ? AUTH_PRIMARY_BTN_ACTIVE : AUTH_PRIMARY_BTN_DISABLED
            }`}
          >
            {isSubmittingForgot ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin text-white" />
                <span>Sending reset link...</span>
              </>
            ) : (
              <>
                <span>Send reset link</span>
                <ArrowRightIcon className="w-4 h-4 text-[#c9f26b]" />
              </>
            )}
          </button>
          <p className="text-center text-[13px] text-[#6E756F]">
            Remember your password?{" "}
            <button
              type="button"
              onClick={handleBack}
              className="font-semibold text-[#0F3D2E] underline underline-offset-2 hover:text-[#1F6B4F] cursor-pointer"
            >
              Sign in
            </button>
          </p>
        </div>
      }
    >
      <div className="space-y-4">
        <div>
          <label className={AUTH_LABEL_CLS}>Email address</label>
          <input
            type="email"
            value={forgotEmail}
            onFocus={() => {
              openVirtualKeyboard({
                phoneIndex: phoneIdx,
                type: "text",
                title: "Email address",
                onInput: (char: any) => setForgotEmail((prev: any) => prev + char),
                onBackspace: () => setForgotEmail((prev: any) => prev.slice(0, -1)),
              });
            }}
            onChange={(e) => setForgotEmail(e.target.value)}
            placeholder="you@example.com"
            className={AUTH_INPUT_CLS}
          />
        </div>
      </div>
    </MobileAuthShell>
  );
}
