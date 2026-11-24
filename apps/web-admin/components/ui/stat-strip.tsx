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
    <div className={cn("p-5 flex flex-col flex-1 min-w-[160px]", className)}>
      <div className="flex items-center gap-2">
        <span className="text-[13px] font-medium text-[#64748B] whitespace-nowrap">{label}</span>
        {badge}
      </div>
      <div className="text-3xl font-semibold mt-3 text-[#009A60]">{value}</div>
      {caption && <div className="text-[12px] text-[#94A3B8] mt-1 font-normal">{caption}</div>}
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
        "w-full bg-white rounded-2xl border border-[#E1EFE5] shadow-xs flex flex-col md:flex-row items-stretch divide-y md:divide-y-0 md:divide-x divide-[#E1EFE5]/70 overflow-x-auto font-sans",
        className
      )}
    >
      {children}
    </div>
  );
}
