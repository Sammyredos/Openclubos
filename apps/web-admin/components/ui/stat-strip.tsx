import React, { type ReactNode } from "react";
import { cn } from "@/lib/utils";

export interface VerticalDividerProps {
  className?: string;
  height?: string;
}

export function VerticalDivider({ className, height = "h-16" }: VerticalDividerProps) {
  return (
    <div
      className={cn(
        "hidden md:block w-px bg-[#E1EFE5] shrink-0 self-center",
        height,
        className
      )}
    />
  );
}

export interface StatItemProps {
  label: ReactNode;
  value: ReactNode;
  caption?: ReactNode;
  badge?: ReactNode;
  className?: string;
}

export function StatItem({ label, value, caption, badge, className }: StatItemProps) {
  return (
    <div className={cn("flex flex-col justify-start items-start gap-2.5 flex-1 min-w-[160px]", className)}>
      <div className="flex justify-start items-center gap-2.5">
        <span className="text-[#64748B] text-[13px] sm:text-[14px] font-semibold whitespace-nowrap">{label}</span>
        {badge}
      </div>
      <div className="text-[#009A60] text-3xl sm:text-4xl font-extrabold tracking-tight">{value}</div>
      {caption && <div className="text-[#94A3B8] text-xs sm:text-sm font-normal">{caption}</div>}
    </div>
  );
}

export interface StatStripProps {
  children: ReactNode;
  className?: string;
}

export function StatStrip({ children, className }: StatStripProps) {
  return (
    <div
      className={cn(
        "w-full bg-white rounded-3xl border border-[#E1EFE5] shadow-xs p-6 sm:p-8 flex flex-col md:flex-row items-stretch md:items-center justify-between gap-6 md:gap-8 overflow-x-auto font-sans",
        className
      )}
    >
      {children}
    </div>
  );
}
