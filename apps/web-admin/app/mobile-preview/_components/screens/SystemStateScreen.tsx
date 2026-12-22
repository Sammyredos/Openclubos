"use client";

import React from "react";
import {
  ArrowDownTrayIcon,
  ArrowPathIcon,
  ArrowRightIcon,
  ClockIcon,
  CloudArrowUpIcon,
  ExclamationCircleIcon,
  ExclamationTriangleIcon,
  HomeIcon,
  KeyIcon,
  LockClosedIcon,
  MagnifyingGlassCircleIcon,
  ShieldCheckIcon,
  SignalSlashIcon,
  SparklesIcon,
  WrenchScrewdriverIcon,
} from "@heroicons/react/24/solid";
import type { ScreenId } from "../../_lib/types";

export type SystemStateVariant =
  | "offline"
  | "not-found"
  | "error-state"
  | "session-expired"
  | "maintenance"
  | "update-required";

export interface SystemStateScreenProps {
  variant: SystemStateVariant;
  switchScreen: (screen: ScreenId) => void;
  showToast: (msg: string, type?: "success" | "error" | "info" | "warning", title?: string) => void;
  onRetry?: () => void;
  onSecondary?: () => void;
  secondaryLabelOverride?: string | null;
  hideSecondary?: boolean;
}

const STATE_CONFIG: Record<
  SystemStateVariant,
  {
    eyebrow: string;
    title: string;
    description: string;
    badge: string;
    primaryLabel: string;
    secondaryLabel?: string;
    secondaryScreen?: ScreenId;
    HeroIcon: React.ComponentType<{ className?: string }>;
    BadgeIcon: React.ComponentType<{ className?: string }>;
  }
> = {
  offline: {
    eyebrow: "NO INTERNET CONNECTION",
    title: "You're offline",
    description:
      "Signal can drop out on the back nine. Any hole scores you record stay safely saved on your device and will sync automatically once you're back online.",
    badge: "Auto-sync enabled",
    primaryLabel: "Retry connection",
    secondaryLabel: "Continue offline scoring",
    secondaryScreen: "scoring",
    HeroIcon: SignalSlashIcon,
    BadgeIcon: CloudArrowUpIcon,
  },
  "not-found": {
    eyebrow: "ERROR 404 · OUT OF BOUNDS",
    title: "Page not found",
    description:
      "We couldn't find that tournament, invite, or screen on our course map. It may have been moved or ended.",
    badge: "Link unavailable",
    primaryLabel: "Back to home",
    secondaryLabel: "Browse tournaments",
    secondaryScreen: "tournaments",
    HeroIcon: MagnifyingGlassCircleIcon,
    BadgeIcon: ExclamationCircleIcon,
  },
  "error-state": {
    eyebrow: "UNEXPECTED ERROR",
    title: "Something went wrong",
    description:
      "We hit a snag loading this screen. Your account and saved tournament entries are safe—try refreshing to get right back on the fairway.",
    badge: "Data protected",
    primaryLabel: "Try again",
    secondaryLabel: "Back to home",
    secondaryScreen: "hub",
    HeroIcon: ExclamationTriangleIcon,
    BadgeIcon: ShieldCheckIcon,
  },
  "session-expired": {
    eyebrow: "SECURITY CHECK",
    title: "Session expired",
    description:
      "For your account security, you've been signed out after a period of inactivity. Sign back in to continue where you left off.",
    badge: "Sign in required",
    primaryLabel: "Sign in again",
    secondaryLabel: "Browse public tournaments",
    secondaryScreen: "tournaments",
    HeroIcon: LockClosedIcon,
    BadgeIcon: KeyIcon,
  },
  maintenance: {
    eyebrow: "SCHEDULED UPGRADE · 503",
    title: "Clubhouse maintenance",
    description:
      "We're grooming the greens and upgrading Openclub Golf for faster Golfing. We'll be back online shortly.",
    badge: "Back in ~15 mins",
    primaryLabel: "Check status",
    secondaryLabel: "Back to home",
    secondaryScreen: "hub",
    HeroIcon: WrenchScrewdriverIcon,
    BadgeIcon: ClockIcon,
  },
  "update-required": {
    eyebrow: "NEW VERSION AVAILABLE",
    title: "Update Openclub Golf",
    description:
      "A newer version of Openclub Golf is required for live scoring, WHS handicap updates, and tournament check-in.",
    badge: "Latest build ready",
    primaryLabel: "Update now",
    secondaryLabel: "Not now",
    secondaryScreen: "hub",
    HeroIcon: ArrowDownTrayIcon,
    BadgeIcon: SparklesIcon,
  },
};

export function SystemStateScreen({
  variant,
  switchScreen,
  showToast,
  onRetry,
  onSecondary,
  secondaryLabelOverride,
  hideSecondary,
}: SystemStateScreenProps) {
  const cfg = STATE_CONFIG[variant];
  const HeroIcon = cfg.HeroIcon;
  const BadgeIcon = cfg.BadgeIcon;
  const effectiveSecondaryLabel =
    secondaryLabelOverride !== undefined ? secondaryLabelOverride : cfg.secondaryLabel;

  const handlePrimary = () => {
    if (variant === "offline") {
      if (typeof navigator !== "undefined" && !navigator.onLine) {
        showToast("Still offline — check your mobile data or Wi-Fi.", "warning", "OFFLINE");
        return;
      }
      showToast("Connection restored!", "success", "BACK ONLINE");
      if (onRetry) onRetry();
      else switchScreen("hub");
      return;
    }
    if (variant === "not-found") {
      switchScreen("hub");
      return;
    }
    if (variant === "session-expired") {
      switchScreen("login");
      return;
    }
    if (variant === "update-required") {
      showToast("Opening app store update...", "info", "UPDATE");
      return;
    }
    if (onRetry) onRetry();
    else switchScreen("hub");
  };

  return (
    <div className="flex-1 flex flex-col bg-[#f5f1e6] text-[#0f3d2e] h-full relative overflow-hidden">
      <div className="flex-1 overflow-y-auto scrollbar-hide px-5 py-8 flex flex-col items-center justify-center text-center">
        {/* Double-Halo Editorial Lime Icon Badge with Solid Filled Icon */}
        <div className="w-[100px] h-[100px] rounded-[32px] bg-[#c9f26b]/35 grid place-items-center mb-6">
          <div className="w-[76px] h-[76px] rounded-[24px] bg-[#c9f26b] border border-[#0f3d2e]/10 grid place-items-center text-[#0f3d2e] shadow-xs">
            <HeroIcon className="w-8 h-8" />
          </div>
        </div>

        <span className="text-[10px] font-bold tracking-[0.18em] text-[#1f6b4f] uppercase">
          {cfg.eyebrow}
        </span>

        <h1
          className="font-serif text-[28px] font-bold text-[#0f3d2e] mt-2 leading-tight"
          style={{ fontFamily: "'Fraunces', Georgia, Cambria, serif" }}
        >
          {cfg.title}
        </h1>

        <p className="text-[14px] text-[#0f3d2e]/65 mt-3 max-w-[300px] leading-relaxed">
          {cfg.description}
        </p>

        {/* Purpose-Fit Status Pill with Solid Filled Icon */}
        <div className="mt-5 inline-flex items-center gap-2 px-4 py-2 rounded-full bg-[#fffdf7] border border-[#0f3d2e]/10 text-[12px] font-semibold text-[#1f6b4f] shadow-2xs">
          <BadgeIcon className="w-4 h-4 text-[#1f6b4f] shrink-0" />
          <span>{cfg.badge}</span>
        </div>

        {/* Actions */}
        <div className="mt-8 w-full max-w-[320px] space-y-3">
          <button
            type="button"
            onClick={handlePrimary}
            className="w-full h-14 rounded-full bg-[#0f3d2e] hover:bg-[#1f6b4f] active:scale-[0.99] text-white font-semibold text-[15px] shadow-xl shadow-[#0f3d2e]/20 flex items-center justify-center gap-2.5 cursor-pointer transition-all"
          >
            {variant === "offline" || variant === "error-state" || variant === "maintenance" ? (
              <ArrowPathIcon className="w-4 h-4 text-[#c9f26b]" />
            ) : variant === "not-found" ? (
              <HomeIcon className="w-4 h-4 text-[#c9f26b]" />
            ) : null}
            <span>{cfg.primaryLabel}</span>
            {variant === "session-expired" || variant === "update-required" ? (
              <ArrowRightIcon className="w-4 h-4 text-[#c9f26b]" />
            ) : null}
          </button>

          {!hideSecondary && effectiveSecondaryLabel && (onSecondary || cfg.secondaryScreen) && (
            <button
              type="button"
              onClick={() => {
                if (onSecondary) onSecondary();
                else if (cfg.secondaryScreen) switchScreen(cfg.secondaryScreen);
              }}
              className="w-full h-12 rounded-full bg-[#fffdf7] hover:bg-white border border-[#0f3d2e]/15 text-[14px] font-semibold text-[#0f3d2e] flex items-center justify-center gap-2 cursor-pointer transition-colors"
            >
              <span>{effectiveSecondaryLabel}</span>
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
