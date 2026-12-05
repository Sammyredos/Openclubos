"use client";

import React from "react";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";

const BAR_HEIGHTS = ["h-16", "h-24", "h-20", "h-32", "h-28", "h-40", "h-36", "h-44", "h-32", "h-48"];

export function AnalyticsPageSkeleton() {
  return (
    <div className="space-y-8 w-full pb-10 font-sans animate-in fade-in duration-200">
      {/* Top Header & Filter Controls */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="space-y-2">
          <Skeleton className="h-6 w-52 rounded-lg" />
          <Skeleton className="h-4 w-80 max-w-full rounded-md" />
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          <div className="p-1 bg-[#F4F7F5] rounded-xl border border-[#E1EFE5] inline-flex items-center gap-1">
            <Skeleton className="h-7 w-16 rounded-lg bg-white" />
            <Skeleton className="h-7 w-20 rounded-lg" />
            <Skeleton className="h-7 w-16 rounded-lg" />
            <Skeleton className="h-7 w-16 rounded-lg" />
          </div>
          <Skeleton className="h-10 w-24 rounded-xl" />
          <Skeleton className="h-10 w-32 rounded-xl" />
        </div>
      </div>

      {/* Unified 2x4 Divided KPI Strip */}
      <div className="bg-white border border-[#E1EFE5] rounded-2xl overflow-hidden shadow-xs">
        <div className="grid grid-cols-2 lg:grid-cols-4 divide-y lg:divide-y-0 divide-[#E1EFE5]/70">
          {Array.from({ length: 8 }).map((_, idx) => (
            <div
              key={idx}
              className={cn(
                "p-5 space-y-3",
                idx >= 4 && "lg:border-t lg:border-[#E1EFE5]/70",
                idx % 4 !== 0 && "lg:border-l lg:border-[#E1EFE5]/70",
              )}
            >
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Skeleton className="h-4 w-4 rounded-md" />
                  <Skeleton className="h-3.5 w-24 rounded-md" />
                </div>
                <Skeleton className="h-5 w-12 rounded-md" />
              </div>
              <Skeleton className="h-8 w-28 rounded-lg" />
              <Skeleton className="h-3 w-36 rounded-md" />
            </div>
          ))}
        </div>
      </div>

      {/* Row 1: Revenue Chart (8 cols) + Payment Funnel (4 cols) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-8 bg-white border border-[#E1EFE5] rounded-3xl p-6 shadow-xs flex flex-col justify-between space-y-6">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="space-y-2">
              <Skeleton className="h-5 w-48 rounded-md" />
              <Skeleton className="h-3.5 w-72 max-w-full rounded-md" />
            </div>
            <div className="flex items-center gap-3">
              <Skeleton className="h-6 w-20 rounded-full" />
              <Skeleton className="h-6 w-20 rounded-full" />
            </div>
          </div>

          {/* Chart plot area */}
          <div className="h-56 w-full flex items-end justify-between gap-3 pt-4 px-2 border-b border-[#E1EFE5]/80">
            {BAR_HEIGHTS.map((hClass, idx) => (
              <div key={idx} className="flex-1 flex flex-col items-center gap-2">
                <Skeleton className={cn("w-full max-w-[36px] rounded-t-xl", hClass)} />
              </div>
            ))}
          </div>
          <div className="flex items-center justify-between px-2">
            {Array.from({ length: 6 }).map((_, idx) => (
              <Skeleton key={idx} className="h-3 w-10 rounded-md" />
            ))}
          </div>
        </div>

        <div className="lg:col-span-4 bg-white border border-[#E1EFE5] rounded-3xl p-6 shadow-xs space-y-6">
          <div className="space-y-2">
            <Skeleton className="h-5 w-44 rounded-md" />
            <Skeleton className="h-3.5 w-56 rounded-md" />
          </div>
          <div className="space-y-5 pt-2">
            {["w-full", "w-4/5", "w-3/5"].map((wClass, idx) => (
              <div key={idx} className="space-y-2">
                <div className="flex items-center justify-between">
                  <Skeleton className="h-3.5 w-28 rounded-md" />
                  <Skeleton className="h-3.5 w-16 rounded-md" />
                </div>
                <div className="h-3 w-full rounded-full bg-[#F4F7F5] overflow-hidden">
                  <Skeleton className={cn("h-full rounded-full", wClass)} />
                </div>
              </div>
            ))}
          </div>
          <div className="pt-2 border-t border-[#E1EFE5]/70 flex items-center justify-between">
            <Skeleton className="h-4 w-32 rounded-md" />
            <Skeleton className="h-6 w-16 rounded-full" />
          </div>
        </div>
      </div>

      {/* Row 2: Breakdown Table (8 cols) + Donut Distribution (4 cols) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-8 bg-white border border-[#E1EFE5] rounded-3xl shadow-xs overflow-hidden">
          <div className="p-6 flex flex-wrap items-center justify-between gap-4 border-b border-[#E1EFE5]/70">
            <div className="space-y-2">
              <Skeleton className="h-5 w-44 rounded-md" />
              <Skeleton className="h-3.5 w-64 rounded-md" />
            </div>
            <Skeleton className="h-9 w-56 rounded-xl" />
          </div>
          <div className="bg-[#FAFCFB] border-b border-[#E1EFE5]/70 px-6 py-3.5 grid grid-cols-12 gap-4">
            <Skeleton className="col-span-5 h-3 w-24 rounded-md" />
            <Skeleton className="col-span-2 h-3 w-14 rounded-md" />
            <Skeleton className="col-span-2 h-3 w-16 rounded-md" />
            <Skeleton className="col-span-3 h-3 w-16 rounded-md ml-auto" />
          </div>
          <div className="divide-y divide-[#E1EFE5]/60">
            {Array.from({ length: 5 }).map((_, idx) => (
              <div key={idx} className="px-6 py-4 grid grid-cols-12 gap-4 items-center">
                <div className="col-span-5 flex items-center gap-3">
                  <Skeleton className="h-9 w-9 rounded-xl shrink-0" />
                  <div className="space-y-1.5 flex-1">
                    <Skeleton className="h-4 w-36 rounded-md" />
                    <Skeleton className="h-3 w-24 rounded-md" />
                  </div>
                </div>
                <Skeleton className="col-span-2 h-4 w-12 rounded-md" />
                <Skeleton className="col-span-2 h-5 w-16 rounded-full" />
                <Skeleton className="col-span-3 h-4 w-20 rounded-md ml-auto" />
              </div>
            ))}
          </div>
        </div>

        <div className="lg:col-span-4 bg-white border border-[#E1EFE5] rounded-3xl p-6 shadow-xs flex flex-col justify-between space-y-6">
          <div className="space-y-2">
            <Skeleton className="h-5 w-40 rounded-md" />
            <Skeleton className="h-3.5 w-52 rounded-md" />
          </div>
          <div className="flex items-center justify-center py-2">
            <div className="relative w-40 h-40 rounded-full border-[16px] border-[#E8F5ED] flex items-center justify-center">
              <div className="space-y-1.5 flex flex-col items-center">
                <Skeleton className="h-6 w-14 rounded-md" />
                <Skeleton className="h-3 w-16 rounded-md" />
              </div>
            </div>
          </div>
          <div className="space-y-2.5">
            {Array.from({ length: 4 }).map((_, idx) => (
              <div key={idx} className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Skeleton className="h-3 w-3 rounded-full" />
                  <Skeleton className="h-3.5 w-24 rounded-md" />
                </div>
                <Skeleton className="h-3.5 w-12 rounded-md" />
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
