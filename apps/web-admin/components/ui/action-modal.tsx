"use client";

import React, { useEffect } from "react";
import { X, ArrowRight, Loader2 } from "lucide-react";
import {
  ExclamationTriangleIcon,
  InformationCircleIcon,
  CheckCircleIcon,
  TrashIcon,
  Square3Stack3DIcon,
  UsersIcon,
  LockClosedIcon,
  ArrowPathIcon,
  NoSymbolIcon,
  FlagIcon,
  UserMinusIcon,
} from "@heroicons/react/24/solid";
import { cn } from "@/lib/utils";

export type IconType = "warning" | "danger" | "info" | "success" | "flights" | "reset" | "remove" | "lock" | "forfeit" | "disqualify";
export type ButtonVariant = "default" | "destructive" | "outline" | "secondary" | "ghost" | "link" | "warning";

export interface ActionModalMetric {
  label: string;
  value: React.ReactNode;
  highlight?: boolean;
}

export interface ActionModalProps {
  isOpen: boolean;
  onClose: () => void;
  title: string;
  subtitle?: string;
  iconType?: IconType;
  headerIcon?: React.ReactNode;
  heroIcon?: React.ReactNode;
  heading: string;
  description: React.ReactNode;
  metrics?: ActionModalMetric[];
  contextNote?: {
    left: React.ReactNode;
    right?: React.ReactNode;
  };
  children?: React.ReactNode;
  actionLabel?: string;
  cancelLabel?: string;
  onAction?: () => void;
  actionVariant?: ButtonVariant;
  isActionLoading?: boolean;
  actionDisabled?: boolean;
  hideAction?: boolean;
  showArrow?: boolean;
}

export function ActionModal({
  isOpen,
  onClose,
  title,
  subtitle = "Tournament Management · Openclub Golf",
  iconType = "warning",
  headerIcon,
  heroIcon,
  heading,
  description,
  metrics,
  contextNote,
  children,
  actionLabel = "Proceed",
  cancelLabel = "Cancel",
  onAction,
  actionVariant,
  isActionLoading = false,
  actionDisabled = false,
  hideAction = false,
  showArrow = true,
}: ActionModalProps) {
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

  const getThemeConfig = (type: IconType) => {
    switch (type) {
      case "danger":
        return {
          headerTile: "bg-rose-50 text-rose-600",
          outerRing: "bg-rose-50/60",
          innerTile: "bg-rose-100/80 text-rose-600",
          defaultHeaderIcon: <TrashIcon className="w-5 h-5" />,
          defaultHeroIcon: <TrashIcon className="w-6 h-6" />,
          btn: "bg-rose-600 hover:bg-rose-700 text-white shadow-md shadow-rose-600/20",
        };
      case "remove":
        return {
          headerTile: "bg-rose-50 text-rose-600",
          outerRing: "bg-rose-50/60",
          innerTile: "bg-rose-100/80 text-rose-600",
          defaultHeaderIcon: <UserMinusIcon className="w-5 h-5" />,
          defaultHeroIcon: <UserMinusIcon className="w-6 h-6" />,
          btn: "bg-rose-600 hover:bg-rose-700 text-white shadow-md shadow-rose-600/20",
        };
      case "reset":
        return {
          headerTile: "bg-rose-50 text-rose-600",
          outerRing: "bg-rose-50/60",
          innerTile: "bg-rose-100/80 text-rose-600",
          defaultHeaderIcon: <ArrowPathIcon className="w-5 h-5" />,
          defaultHeroIcon: <ArrowPathIcon className="w-6 h-6" />,
          btn: "bg-rose-600 hover:bg-rose-700 text-white shadow-md shadow-rose-600/20",
        };
      case "forfeit":
        return {
          headerTile: "bg-rose-50 text-rose-600",
          outerRing: "bg-rose-50/60",
          innerTile: "bg-rose-100/80 text-rose-600",
          defaultHeaderIcon: <FlagIcon className="w-5 h-5" />,
          defaultHeroIcon: <FlagIcon className="w-6 h-6" />,
          btn: "bg-rose-600 hover:bg-rose-700 text-white shadow-md shadow-rose-600/20",
        };
      case "disqualify":
        return {
          headerTile: "bg-amber-50 text-amber-600",
          outerRing: "bg-amber-50/60",
          innerTile: "bg-amber-100/80 text-amber-600",
          defaultHeaderIcon: <NoSymbolIcon className="w-5 h-5" />,
          defaultHeroIcon: <NoSymbolIcon className="w-6 h-6" />,
          btn: "bg-amber-500 hover:bg-amber-600 text-white shadow-md shadow-amber-500/20",
        };
      case "lock":
        return {
          headerTile: "bg-amber-50 text-amber-600",
          outerRing: "bg-amber-50/60",
          innerTile: "bg-amber-100/80 text-amber-600",
          defaultHeaderIcon: <LockClosedIcon className="w-5 h-5" />,
          defaultHeroIcon: <LockClosedIcon className="w-6 h-6" />,
          btn: "bg-amber-500 hover:bg-amber-600 text-white shadow-md shadow-amber-500/20",
        };
      case "warning":
        return {
          headerTile: "bg-amber-50 text-amber-600",
          outerRing: "bg-amber-50/60",
          innerTile: "bg-amber-100/80 text-amber-600",
          defaultHeaderIcon: <ExclamationTriangleIcon className="w-5 h-5" />,
          defaultHeroIcon: <ExclamationTriangleIcon className="w-6 h-6" />,
          btn: "bg-[#009A60] hover:bg-[#008754] text-white shadow-md shadow-[#009A60]/20",
        };
      case "flights":
        return {
          headerTile: "bg-[#E8F5ED] text-[#009A60]",
          outerRing: "bg-[#F5FAF6]",
          innerTile: "bg-[#E8F5ED] text-[#009A60]",
          defaultHeaderIcon: <Square3Stack3DIcon className="w-5 h-5" />,
          defaultHeroIcon: <UsersIcon className="w-6 h-6" />,
          btn: "bg-[#009A60] hover:bg-[#008754] text-white shadow-md shadow-[#009A60]/20",
        };
      case "info":
      case "success":
      default:
        return {
          headerTile: "bg-[#E8F5ED] text-[#009A60]",
          outerRing: "bg-[#F5FAF6]",
          innerTile: "bg-[#E8F5ED] text-[#009A60]",
          defaultHeaderIcon: <Square3Stack3DIcon className="w-5 h-5" />,
          defaultHeroIcon: type === "success" ? <CheckCircleIcon className="w-6 h-6" /> : <InformationCircleIcon className="w-6 h-6" />,
          btn: "bg-[#009A60] hover:bg-[#008754] text-white shadow-md shadow-[#009A60]/20",
        };
    }
  };

  const theme = getThemeConfig(iconType);
  const resolvedBtnClass =
    actionVariant === "destructive"
      ? "bg-rose-600 hover:bg-rose-700 text-white shadow-md shadow-rose-600/20"
      : actionVariant === "warning"
        ? "bg-amber-500 hover:bg-amber-600 text-white shadow-md shadow-amber-500/20"
        : theme.btn;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#0F172A]/50 backdrop-blur-sm animate-in fade-in duration-200 font-sans"
      onClick={onClose}
    >
      <div
        className="w-full max-w-lg bg-white rounded-3xl border border-[#E1EFE5] shadow-2xl overflow-hidden animate-in zoom-in-95 duration-200 max-h-[90vh] flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Top Header */}
        <div className="px-6 py-4 bg-white border-b border-[#E1EFE5] flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-3.5 min-w-0">
            <div className={cn("w-10 h-10 rounded-xl flex items-center justify-center shrink-0", theme.headerTile)}>
              {headerIcon || theme.defaultHeaderIcon}
            </div>
            <div className="min-w-0">
              <h3 className="text-[18px] font-semibold text-[#0F172A] truncate leading-snug">
                {title}
              </h3>
              {subtitle && (
                <p className="text-[14px] font-normal text-[#94A3B8] truncate mt-0.5">
                  {subtitle}
                </p>
              )}
            </div>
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

        {/* Center Body */}
        <div className="px-6 py-6 overflow-y-auto custom-scrollbar flex flex-col items-center text-center">
          {/* Double-Layered Hero Icon Badge */}
          <div className={cn("w-16 h-16 rounded-2xl p-2 flex items-center justify-center mb-4 shrink-0", theme.outerRing)}>
            <div className={cn("w-full h-full rounded-xl flex items-center justify-center", theme.innerTile)}>
              {heroIcon || theme.defaultHeroIcon}
            </div>
          </div>

          <h4 className="text-[16px] font-semibold text-[#0F172A] mb-2">
            {heading}
          </h4>

          <div className="text-[15px] font-normal text-[#64748B] leading-relaxed max-w-md">
            {description}
          </div>

          {/* Optional 3-Column Metrics Strip */}
          {metrics && metrics.length > 0 && (
            <div
              className={cn(
                "w-full mt-5 rounded-2xl border border-[#E1EFE5] bg-white grid divide-x divide-[#E1EFE5] overflow-hidden shadow-2xs",
                metrics.length === 2 ? "grid-cols-2" : "grid-cols-3"
              )}
            >
              {metrics.map((m, idx) => (
                <div key={idx} className="py-3.5 px-3 flex flex-col items-center justify-center text-center">
                  <span
                    className={cn(
                      "text-[18px] font-semibold leading-none",
                      m.highlight ? "text-[#009A60]" : "text-[#0F172A]"
                    )}
                  >
                    {m.value}
                  </span>
                  <span className="text-[12px] font-normal text-[#94A3B8] mt-1.5">
                    {m.label}
                  </span>
                </div>
              ))}
            </div>
          )}

          {/* Optional Context Pill Bar */}
          {contextNote && (
            <div className="w-full mt-3.5 px-4 py-3 rounded-xl bg-[#F8FBF9] border border-[#E1EFE5]/80 flex flex-wrap items-center justify-between gap-x-3 gap-y-2 text-[14px]">
              <div className="flex items-start gap-2 text-left text-[#64748B] font-normal leading-snug">
                <InformationCircleIcon className="w-4 h-4 text-[#009A60] shrink-0 mt-0.5" />
                <span>{contextNote.left}</span>
              </div>
              {contextNote.right && (
                <div className="flex items-center gap-1.5 shrink-0 text-[11px] font-medium uppercase tracking-[0.14em] text-[#64748B]">
                  <LockClosedIcon className="w-3 h-3 text-[#64748B] shrink-0" />
                  <span>{contextNote.right}</span>
                </div>
              )}
            </div>
          )}

          {children && <div className="w-full mt-5 text-left">{children}</div>}
        </div>

        {/* Footer */}
        <div
          className={cn(
            "px-6 py-4 bg-white border-t border-[#E1EFE5] grid gap-3 shrink-0",
            hideAction ? "grid-cols-1" : "grid-cols-2"
          )}
        >
          <button
            type="button"
            onClick={onClose}
            disabled={isActionLoading}
            className="w-full py-2.5 px-4 rounded-xl border border-[#E1EFE5] bg-white hover:bg-[#F8FBF9] text-[14px] font-medium text-[#334155] transition-colors cursor-pointer disabled:opacity-50"
          >
            {cancelLabel}
          </button>
          {!hideAction && onAction && (
            <button
              type="button"
              onClick={onAction}
              disabled={isActionLoading || actionDisabled}
              className={cn(
                "w-full py-2.5 px-4 rounded-xl text-[14px] font-medium flex items-center justify-center gap-1.5 transition-all cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed",
                resolvedBtnClass
              )}
            >
              {isActionLoading ? (
                <>
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  <span>Processing...</span>
                </>
              ) : (
                <>
                  <span>{actionLabel}</span>
                  {showArrow && <ArrowRight className="w-3.5 h-3.5" />}
                </>
              )}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
