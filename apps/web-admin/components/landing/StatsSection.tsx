"use client";

import { Shield, Crown, Trophy, Landmark } from "lucide-react";

export function StatsSection() {
  return (
    <>
      {/* 3. Social Proof & Trust Bar */}
      <section className="py-12 border-y border-[#E1EFE5] bg-[#F5FAF6]/30">
        <div className="max-w-7xl mx-auto px-6">
          <p className="text-center text-[10px] font-bold text-[#5B6B7F] uppercase tracking-[0.3em] mb-10">
            Trusted by Premier Clubs & Regional Tours
          </p>
          <div className="flex flex-wrap justify-center items-center gap-12 md:gap-24 opacity-50 grayscale hover:grayscale-0 transition-all">
            <div className="flex items-center gap-3">
              <Shield className="w-6 h-6 text-[#009A60]" />
              <span className="font-bold text-xl tracking-tighter text-[#0F172A]">OAKWOOD CC</span>
            </div>
            <div className="flex items-center gap-3">
              <Crown className="w-6 h-6 text-[#009A60]" />
              <span className="font-bold text-xl tracking-tighter text-[#0F172A]">PGA REGIONAL</span>
            </div>
            <div className="flex items-center gap-3">
              <Trophy className="w-6 h-6 text-[#009A60]" />
              <span className="font-bold text-xl tracking-tighter text-[#0F172A]">MASTERS SERIES</span>
            </div>
            <div className="flex items-center gap-3">
              <Landmark className="w-6 h-6 text-[#009A60]" />
              <span className="font-bold text-xl tracking-tighter text-[#0F172A]">STATE ASSOC.</span>
            </div>
          </div>
        </div>
      </section>

      {/* 4. Metrics & Impact Stats */}
      <section className="py-20 bg-white">
        <div className="max-w-7xl mx-auto px-6">
          <div className="w-full bg-white rounded-3xl border border-[#E1EFE5] shadow-xs p-8 sm:p-10 flex flex-col md:flex-row items-center justify-between gap-8 md:gap-0 font-sans">
            <div className="flex flex-col items-center md:items-start text-center md:text-left gap-2.5 flex-1 md:px-6 w-full">
              <div className="text-[#64748B] text-[13px] sm:text-[14px] font-semibold uppercase tracking-wider">
                Pairing Efficiency
              </div>
              <div className="text-4xl sm:text-5xl font-extrabold text-[#009A60] tracking-tight">90%</div>
              <div className="text-[#94A3B8] text-xs sm:text-sm font-normal">
                Less time spent on manual pairings & data entry
              </div>
            </div>

            <div className="hidden md:block w-px h-16 bg-[#E1EFE5] shrink-0 self-center" />

            <div className="flex flex-col items-center md:items-start text-center md:text-left gap-2.5 flex-1 md:px-6 w-full">
              <div className="text-[#64748B] text-[13px] sm:text-[14px] font-semibold uppercase tracking-wider">
                Broadcast Latency
              </div>
              <div className="text-4xl sm:text-5xl font-extrabold text-[#009A60] tracking-tight">&lt; 1 sec</div>
              <div className="text-[#94A3B8] text-xs sm:text-sm font-normal">
                Live score broadcast latency to clubhouse TVs
              </div>
            </div>

            <div className="hidden md:block w-px h-16 bg-[#E1EFE5] shrink-0 self-center" />

            <div className="flex flex-col items-center md:items-start text-center md:text-left gap-2.5 flex-1 md:px-6 w-full">
              <div className="text-[#64748B] text-[13px] sm:text-[14px] font-semibold uppercase tracking-wider">
                Attestation
              </div>
              <div className="text-4xl sm:text-5xl font-extrabold text-[#009A60] tracking-tight">100%</div>
              <div className="text-[#94A3B8] text-xs sm:text-sm font-normal">
                Tamper-evident verification on all scorecards
              </div>
            </div>

            <div className="hidden md:block w-px h-16 bg-[#E1EFE5] shrink-0 self-center" />

            <div className="flex flex-col items-center md:items-start text-center md:text-left gap-2.5 flex-1 md:px-6 w-full">
              <div className="text-[#64748B] text-[13px] sm:text-[14px] font-semibold uppercase tracking-wider">
                Purse Leakage
              </div>
              <div className="text-4xl sm:text-5xl font-extrabold text-[#009A60] tracking-tight">$0</div>
              <div className="text-[#94A3B8] text-xs sm:text-sm font-normal">
                Revenue leakage with automated fee tracking
              </div>
            </div>
          </div>
        </div>
      </section>
    </>
  );
}
