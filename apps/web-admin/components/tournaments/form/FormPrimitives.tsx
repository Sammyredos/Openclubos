"use client";

import React from "react";
import { Label } from "@/components/ui/label";
import { cn } from "@/lib/utils";

export const Toggle = ({
  label,
  checked,
  onChange,
  disabled,
  onClickDisabled,
}: {
  label: string;
  checked: boolean;
  onChange: (v: boolean) => void;
  disabled?: boolean;
  onClickDisabled?: () => void;
}) => (
  <div
    onClick={() => {
      if (disabled) {
        if (onClickDisabled) onClickDisabled();
        return;
      }
      onChange(!checked);
    }}
    className={cn(
      "flex items-center gap-3 select-none group",
      disabled ? "cursor-not-allowed opacity-60" : "cursor-pointer",
    )}
  >
    <div
      className={cn(
        "relative w-11 h-6 rounded-full transition-colors flex-shrink-0",
        checked ? (disabled ? "bg-emerald-400" : "bg-[#009A60]") : "bg-[#D1DDD6]",
      )}
    >
      <div
        className={cn(
          "absolute top-1 w-4 h-4 rounded-full bg-white shadow transition-all",
          checked ? "left-6" : "left-1",
        )}
      />
    </div>
    <span className="text-[14px] font-normal text-[#334155] group-hover:text-[#0F172A]">
      {label}
    </span>
  </div>
);

export const Field = ({
  label,
  required,
  children,
  error,
  helperText,
  optional,
  className,
}: {
  label: string;
  required?: boolean;
  children: React.ReactNode;
  error?: string;
  helperText?: string;
  optional?: boolean;
  className?: string;
}) => (
  <div className={cn("space-y-1.5", className)}>
    <Label className="text-[11px] font-medium uppercase tracking-[0.14em] text-[#64748B]">
      {label}
      {required && <span className="text-red-500 ml-0.5">*</span>}
      {optional && (
        <span className="text-[#94A3B8] font-normal ml-1 normal-case tracking-normal">
          (Optional)
        </span>
      )}
    </Label>
    {children}
    {helperText && !error && (
      <p className="text-[12px] text-[#64748B] font-normal">{helperText}</p>
    )}
    {error && <p className="text-[12px] text-rose-500 font-medium">{error}</p>}
  </div>
);
