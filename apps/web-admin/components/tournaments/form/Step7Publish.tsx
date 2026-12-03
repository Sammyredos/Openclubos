"use client";

import React from "react";
import { cn } from "@/lib/utils";
import { Eye, Send } from "lucide-react";
import type { TournamentFormData } from "./tournamentFormTypes";

export interface Step7PublishProps {
  formData: TournamentFormData;
  set: (field: string, value: any) => void;
  originalStatus: string | null;
}

export function Step7Publish({
  formData,
  set,
  originalStatus,
}: Step7PublishProps) {
  return (
    <div className="animate-in fade-in slide-in-from-bottom-4 duration-300">
      <div className="px-6 py-4 border-b border-[#E1EFE5] bg-[#FAFCFB] flex items-center gap-3.5">
        <div className="w-10 h-10 rounded-xl bg-[#E8F5ED] flex items-center justify-center text-[#009A60] shrink-0">
          <Eye className="w-4.5 h-4.5" />
        </div>
        <div>
          <h4 className="text-[16px] font-semibold text-[#0F172A]">Visibility Status</h4>
          <p className="text-[14px] font-normal text-[#64748B]">
            Control who can see and discover this tournament
          </p>
        </div>
      </div>

      <div className="p-6 space-y-6">
        {/* ── Visibility Status ── */}
        <div className="space-y-3">
          <div>
            <h4 className="text-[16px] font-semibold text-[#0F172A]">Visibility Setting</h4>
            <p className="text-[14px] font-normal text-[#64748B]">
              Control who can see and discover this tournament on the platform.
            </p>
          </div>

          <div className="space-y-2.5">
            {[
              {
                value: "PUBLIC",
                label: "Public",
                desc: "Visible to everyone on the platform. Anyone can search for this tournament.",
              },
              {
                value: "PRIVATE",
                label: "Private",
                desc: "Hidden from search. Only accessible via direct URL link.",
              },
              {
                value: "INVITE_ONLY",
                label: "Invite Only / Closed Tournament",
                desc: "Strictly restricted. Only invited players can register.",
              },
            ].map(({ value, label, desc }) => {
              const active = formData.visibility === value;
              return (
                <button
                  key={value}
                  type="button"
                  onClick={() => set("visibility", value)}
                  className={cn(
                    "w-full text-left rounded-2xl border px-4 py-3.5 flex items-start gap-3 transition-all cursor-pointer",
                    active
                      ? "border-[#009A60] bg-[#F4FDF8] ring-1 ring-[#009A60]/15"
                      : "border-[#E1EFE5] bg-white hover:border-emerald-200 hover:bg-[#F8FBF9]",
                  )}
                >
                  <div
                    className={cn(
                      "w-5 h-5 rounded-full border-2 flex items-center justify-center flex-shrink-0 mt-0.5 transition-colors",
                      active ? "border-[#009A60] bg-white" : "border-[#E1EFE5] bg-white",
                    )}
                  >
                    {active && <div className="w-2.5 h-2.5 rounded-full bg-[#009A60]" />}
                  </div>
                  <div className="flex-1 min-w-0">
                    <span className="text-[14px] font-semibold text-[#0F172A]">{label}</span>
                    <p className="text-[13px] font-normal text-[#64748B] mt-0.5 leading-snug">
                      {desc}
                    </p>
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        <hr className="border-t border-[#E1EFE5]" />

        {/* ── Publish Controls ── */}
        <div className="space-y-3">
          {(!originalStatus || originalStatus === "DRAFT") && (
            <>
              <div
                className={cn(
                  "rounded-2xl border px-5 py-4 cursor-pointer select-none transition-all bg-[#F5F7F6] flex items-center justify-between gap-4",
                  formData.publishImmediately
                    ? "border-[#009A60] ring-1 ring-[#009A60]/15"
                    : "border-[#E8ECEA] hover:border-[#D1E5D8]",
                )}
                onClick={() => {
                  if (originalStatus && originalStatus !== "DRAFT") return;
                  set("publishImmediately", !formData.publishImmediately);
                }}
              >
                <div className="flex items-center gap-3.5 min-w-0">
                  <div
                    className={cn(
                      "w-10 h-10 rounded-xl flex items-center justify-center shrink-0 transition-colors",
                      formData.publishImmediately
                        ? "bg-[#E8F5ED] text-[#009A60]"
                        : "bg-white border border-[#E1EFE5] text-[#009A60]",
                    )}
                  >
                    <Send className="w-4.5 h-4.5" />
                  </div>
                  <div className="min-w-0">
                    <h4 className="text-[14px] font-semibold text-[#0F172A]">Publish immediately</h4>
                    <p className="text-[13px] font-normal text-[#64748B] mt-0.5 leading-snug">
                      Make the tournament active and open for registration.
                    </p>
                  </div>
                </div>
                <div
                  className={cn(
                    "relative w-11 h-6 rounded-full transition-colors flex-shrink-0",
                    formData.publishImmediately ? "bg-[#009A60]" : "bg-[#94A3B8]",
                  )}
                >
                  <div
                    className={cn(
                      "absolute top-1 w-4 h-4 rounded-full bg-white shadow-sm transition-all",
                      formData.publishImmediately ? "left-6" : "left-1",
                    )}
                  />
                </div>
              </div>

              {!formData.publishImmediately && (
                <div className="rounded-2xl bg-[#F4FBF7] border border-[#E1EFE5] px-5 py-4">
                  <p className="text-[13.5px] text-[#009A60] font-medium text-center leading-relaxed">
                    This tournament will be saved as an <strong className="font-semibold">unpublished DRAFT</strong>.
                    <br />
                    Players cannot see or register for it until you manually publish it.
                  </p>
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
}
