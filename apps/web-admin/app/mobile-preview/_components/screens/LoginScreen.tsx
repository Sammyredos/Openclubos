"use client";

import React from "react";
import { Loader2 } from "lucide-react";
import { ClockIcon, EyeIcon, EyeSlashIcon, ArrowRightIcon } from "@heroicons/react/24/solid";
import {
  MobileAuthShell,
  AUTH_INPUT_CLS,
  AUTH_LABEL_CLS,
  AUTH_PRIMARY_BTN_BASE,
  AUTH_PRIMARY_BTN_ACTIVE,
  AUTH_PRIMARY_BTN_DISABLED,
  AUTH_GOOGLE_BTN_CLS,
} from "../auth/MobileAuthShell";
import { useMobileI18n } from "../../_lib/i18n";

export function LoginScreen({ ctx }: { ctx: any }) {
  const {
    targetScreen,
    phoneIdx,
    openVirtualKeyboard,
    showToast,
    switchScreen,
    loginEmail,
    setLoginEmail,
    loginPassword,
    setLoginPassword,
    loginError,
    setLoginError,
    isLoggingIn,
    showPassword,
    setShowPassword,
    isCurrentMobileEmailLocked,
    formattedMobileLockTimer,
    handleLoginSubmit,
  } = ctx;

  const { t } = useMobileI18n();
  if (targetScreen !== "login") return null;

  const canSubmit = Boolean(
    loginEmail.trim() && loginPassword.trim() && !isLoggingIn && !isCurrentMobileEmailLocked,
  );

  return (
    <MobileAuthShell
      showBrandLockup
      title={t("auth.welcomeBack", "Welcome back")}
      subtitle={t("auth.signInSub", "Sign in to see your tournaments and scores.")}
      bottomNote={
        <div className="text-center pb-1">
          <span className="text-[13px] text-[#6E756F] font-normal">
            {t("auth.newHere", "New to Openclub Golf?")}{" "}
          </span>
          <button
            type="button"
            disabled={isLoggingIn}
            onClick={() => !isLoggingIn && switchScreen("register")}
            className={`text-[13px] font-semibold text-[#0F3D2E] underline underline-offset-2 hover:text-[#1F6B4F] ${
              isLoggingIn ? "opacity-50 pointer-events-none" : "cursor-pointer"
            }`}
          >
            {t("auth.createAccount", "Create account")}
          </button>
        </div>
      }
    >
      <div className="space-y-5">
        {/* Google OAuth Button */}
        <button
          type="button"
          disabled={isLoggingIn}
          onClick={() => {
            if (!isLoggingIn) showToast("Please sign in with your email and password below");
          }}
          className={`${AUTH_GOOGLE_BTN_CLS} ${
            isLoggingIn ? "opacity-50 cursor-not-allowed pointer-events-none" : "cursor-pointer"
          }`}
        >
          <span className="text-[15px] font-bold text-[#111814] leading-none">G</span>
          <span>{t("auth.continueGoogle", "Continue with Google")}</span>
        </button>

        {/* OR Divider */}
        <div className="flex items-center gap-3">
          <div className="flex-1 h-px bg-[#E8E4DC]" />
          <span className="text-[10px] font-semibold tracking-[0.08em] text-[#8B918B] uppercase">
            OR
          </span>
          <div className="flex-1 h-px bg-[#E8E4DC]" />
        </div>

        {/* Form Inputs */}
        <div className="space-y-4">
          {/* Email Address */}
          <div>
            <label className={AUTH_LABEL_CLS}>Email address</label>
            <input
              type="email"
              disabled={isLoggingIn}
              value={loginEmail}
              onFocus={() => {
                openVirtualKeyboard({
                  phoneIndex: phoneIdx,
                  type: "text",
                  title: "Email address",
                  onInput: (char: any) => setLoginEmail((prev: any) => prev + char),
                  onBackspace: () => setLoginEmail((prev: any) => prev.slice(0, -1)),
                });
              }}
              onChange={(e) => {
                setLoginEmail(e.target.value);
                if (loginError) setLoginError(null);
              }}
              placeholder="you@example.com"
              className={`${AUTH_INPUT_CLS} ${isLoggingIn ? "opacity-60 cursor-not-allowed" : ""}`}
            />
          </div>

          {/* Password */}
          <div>
            <label className={AUTH_LABEL_CLS}>Password</label>
            <div className="relative flex items-center">
              <input
                type={showPassword ? "text" : "password"}
                disabled={isLoggingIn}
                value={loginPassword}
                onFocus={() => {
                  openVirtualKeyboard({
                    phoneIndex: phoneIdx,
                    type: "text",
                    title: "Password",
                    onInput: (char: any) => setLoginPassword((prev: any) => prev + char),
                    onBackspace: () => setLoginPassword((prev: any) => prev.slice(0, -1)),
                  });
                }}
                onChange={(e) => setLoginPassword(e.target.value)}
                placeholder="Enter your password"
                className={`${AUTH_INPUT_CLS} pr-11 ${isLoggingIn ? "opacity-60 cursor-not-allowed" : ""}`}
              />
              <button
                type="button"
                disabled={isLoggingIn}
                onClick={() => setShowPassword(!showPassword)}
                aria-label={showPassword ? "Hide password" : "Show password"}
                className={`absolute right-3.5 text-[#5E6660] hover:text-[#0F3D2E] focus:outline-hidden p-1 ${
                  isLoggingIn ? "opacity-50 pointer-events-none" : "cursor-pointer"
                }`}
              >
                {showPassword ? <EyeSlashIcon className="w-4 h-4" /> : <EyeIcon className="w-4 h-4" />}
              </button>
            </div>
          </div>

          {/* Remember me + Forgot password row */}
          <div className="flex items-center justify-between pt-0.5">
            <label className="inline-flex items-center gap-2 text-[12.5px] text-[#5E6660] select-none cursor-pointer">
              <input
                type="checkbox"
                defaultChecked
                className="w-4 h-4 rounded border-[#D5D0C5] accent-[#0F3D2E] cursor-pointer"
              />
              <span>{t("auth.rememberMe", "Remember me")}</span>
            </label>
            <button
              type="button"
              disabled={isLoggingIn}
              onClick={() => !isLoggingIn && switchScreen("forgot-password")}
              className={`text-[12.5px] font-semibold text-[#0F3D2E] hover:underline ${
                isLoggingIn ? "opacity-50 pointer-events-none" : "cursor-pointer"
              }`}
            >
              {t("auth.forgotPassword", "Forgot password?")}
            </button>
          </div>
        </div>

        {/* Sign In Primary Button */}
        <div className="pt-1 space-y-3">
          <button
            type="button"
            disabled={!canSubmit}
            onClick={() => handleLoginSubmit(loginEmail)}
            className={`${AUTH_PRIMARY_BTN_BASE} ${
              canSubmit ? AUTH_PRIMARY_BTN_ACTIVE : AUTH_PRIMARY_BTN_DISABLED
            }`}
          >
            {isLoggingIn ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin text-white" />
                <span>{t("auth.signingIn", "Signing in...")}</span>
              </>
            ) : isCurrentMobileEmailLocked ? (
              <>
                <ClockIcon className="w-4 h-4 text-white shrink-0" />
                <span className="tabular-nums text-[13.5px]">
                  Locked · Try again in {formattedMobileLockTimer}
                </span>
              </>
            ) : (
              <>
                <span>{t("auth.signIn", "Sign in")}</span>
                <ArrowRightIcon className="w-4 h-4 text-[#c9f26b]" />
              </>
            )}
          </button>

          {/* Starter's Tent Quick Entry for Official Tournament Markers */}
          <button
            type="button"
            onClick={() => switchScreen("tournament-marker")}
            className="w-full h-11 rounded-full bg-[#fffdf7] hover:bg-[#f0ede4] border border-[#0f3d2e]/15 text-[#0f3d2e] text-[12.5px] font-semibold inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
          >
            <span className="w-2 h-2 rounded-full bg-[#c9f26b] ring-2 ring-[#0f3d2e]/20" />
            <span>Tournament Marker? Enter Flight Code / Scan QR</span>
          </button>
        </div>
      </div>
    </MobileAuthShell>
  );
}
