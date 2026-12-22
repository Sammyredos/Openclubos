"use client";

import React from "react";
import Link from "next/link";
import {
  Trophy,
  Users,
  CheckCircle2,
  ShieldCheck,
  QrCode,
  ArrowRight,
  Calendar,
  Award,
  Sparkles,
} from "lucide-react";

const COMPARISON_ROWS: Array<{
  feature: string;
  official: string;
  mini: string;
}> = [
  {
    feature: "Who creates & hosts",
    official: "Club Admins & Tournament Organizers (Web Admin)",
    mini: "Any golfer in 30 seconds inside the mobile app",
  },
  {
    feature: "How players join",
    official: "Public Discover feed with eligibility, waitlist & approval",
    mini: "Private Join Code, QR scan, or WhatsApp invite link",
  },
  {
    feature: "Entry fees & payouts",
    official: "Paid via Paystack (with receipts & club ledger) or Free",
    mini: "Always Free — instant lobby join",
  },
  {
    feature: "Field size & rounds",
    official: "Club-wide fields (multi-day 1–4 rounds, Gross/Net divisions)",
    mini: "2 to 65 friends · Single round (Full 18, Front 9, or Back 9)",
  },
  {
    feature: "WHS Handicap impact",
    official: "Counts toward official WHS Handicap Index & club records",
    mini: "Non-handicap social competition — zero WHS pressure",
  },
  {
    feature: "Tee times & NR rules",
    official: "Official flights, 1-hour start window, NR / WD / DQ & Day Lock",
    mini: "Flexible lobby — host taps Start Tournament when ready",
  },
  {
    feature: "Schedule clash guard",
    official: "Hard-blocked from clashing with other official events or Pro lessons",
    mini: "Protected — blocks starting/joining a Mini Tour or Normal Round on a day with an Official Event or Pro lesson",
  },
  {
    feature: "Live leaderboards",
    official: "Public web leaderboard, Clubhouse TV mode & On-the-Course strip",
    mini: "Live group leaderboard, On-the-Course strip & PNG/PDF share",
  },
];

export function ClubEventVsMiniTourSection() {
  return (
    <section id="play-modes" className="py-24 bg-white">
      <div className="max-w-7xl mx-auto px-6">
        {/* Header */}
        <div className="max-w-3xl mx-auto text-center mb-14">
          <span className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#E8F5ED] text-[#009A60] text-[11px] font-semibold uppercase tracking-[0.14em] mb-4">
            <Sparkles className="w-3.5 h-3.5" />
            Two Ways to Compete
          </span>
          <h2 className="text-3xl sm:text-4xl font-semibold text-[#0F172A] tracking-tight leading-tight">
            Official Club Events vs. Mini Tours
          </h2>
          <p className="text-[15px] text-[#64748B] mt-3 leading-relaxed">
            Whether you are running a 200-player club championship with Paystack entry fees and WHS
            handicaps, or hosting a Saturday morning fourball with friends via QR code, Openclub Golf
            powers both seamlessly.
          </p>
        </div>

        {/* Two Highlight Cards */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 mb-10">
          {/* Card 1: Official Club Event */}
          <div className="rounded-3xl bg-[#0F172A] text-white p-8 border border-[#0F172A] flex flex-col justify-between">
            <div>
              <div className="flex items-center justify-between gap-3 mb-6">
                <div className="w-12 h-12 rounded-2xl bg-[#009A60] flex items-center justify-center text-white">
                  <Trophy className="w-6 h-6" />
                </div>
                <span className="px-3 py-1 rounded-full bg-white/10 text-[#4ADE80] text-[11px] font-semibold uppercase tracking-[0.12em]">
                  WHS Official · Club Governed
                </span>
              </div>
              <h3 className="text-2xl font-semibold text-white">Official Club Event</h3>
              <p className="text-[14px] text-white/70 mt-2 leading-relaxed">
                Built for golf clubs, captains, and tour organizers. Full tournament lifecycle with
                verified eligibility, automated flight pairings, Paystack collections, WHS handicap
                updates, and Clubhouse TV leaderboards.
              </p>

              <ul className="mt-6 space-y-3 text-[14px] text-white/90">
                <li className="flex items-start gap-2.5">
                  <ShieldCheck className="w-4.5 h-4.5 text-[#4ADE80] shrink-0 mt-0.5" />
                  <span>
                    Verified WHS Handicap Index updates, SHA-256 scorecard integrity &amp; peer
                    attestation
                  </span>
                </li>
                <li className="flex items-start gap-2.5">
                  <Calendar className="w-4.5 h-4.5 text-[#4ADE80] shrink-0 mt-0.5" />
                  <span>
                    Multi-day tournaments (1–4 rounds), official tee times, 1-hour No-Return (NR)
                    cutoff &amp; Day Lock
                  </span>
                </li>
                <li className="flex items-start gap-2.5">
                  <Award className="w-4.5 h-4.5 text-[#4ADE80] shrink-0 mt-0.5" />
                  <span>
                    Paid or free entry with Paystack receipts, Gross/Net divisions &amp; TV mode
                  </span>
                </li>
              </ul>
            </div>

            <div className="mt-8 pt-6 border-t border-white/10 flex flex-wrap gap-3">
              <Link
                href="/signup-organisation"
                className="px-5 py-3 rounded-xl bg-[#009A60] hover:bg-[#008754] text-white text-sm font-medium inline-flex items-center gap-2 transition-colors no-underline"
              >
                Host a Club Event
                <ArrowRight className="w-4 h-4" />
              </Link>
              <Link
                href="/mobile-preview?screen=tournaments"
                className="px-5 py-3 rounded-xl bg-white/10 hover:bg-white/15 text-white text-sm font-medium transition-colors no-underline"
              >
                Explore Discover Events
              </Link>
            </div>
          </div>

          {/* Card 2: Mini Tour */}
          <div className="rounded-3xl bg-[#F5FAF6] text-[#0F172A] p-8 border border-[#E1EFE5] flex flex-col justify-between">
            <div>
              <div className="flex items-center justify-between gap-3 mb-6">
                <div className="w-12 h-12 rounded-2xl bg-[#E8F5ED] border border-[#009A60]/20 flex items-center justify-center text-[#009A60]">
                  <Users className="w-6 h-6" />
                </div>
                <span className="px-3 py-1 rounded-full bg-[#E8F5ED] text-[#009A60] text-[11px] font-semibold uppercase tracking-[0.12em]">
                  Player Hosted · Always Free
                </span>
              </div>
              <h3 className="text-2xl font-semibold text-[#0F172A]">Mini Tour (Play Golf)</h3>
              <p className="text-[14px] text-[#64748B] mt-2 leading-relaxed">
                Built for golfers and weekend groups. Spin up a private mini tournament at any
                course in seconds, invite 2 to 65 friends with a join code or QR, and track a live
                leaderboard hole-by-hole.
              </p>

              <ul className="mt-6 space-y-3 text-[14px] text-[#0F172A]">
                <li className="flex items-start gap-2.5">
                  <QrCode className="w-4.5 h-4.5 text-[#009A60] shrink-0 mt-0.5" />
                  <span>
                    Instant Join Code, QR Code &amp; WhatsApp invite link — friends join in one tap
                  </span>
                </li>
                <li className="flex items-start gap-2.5">
                  <CheckCircle2 className="w-4.5 h-4.5 text-[#009A60] shrink-0 mt-0.5" />
                  <span>
                    Choose Full 18, Front 9, or Back 9 in Stroke Play or Stableford — host starts
                    when everyone arrives
                  </span>
                </li>
                <li className="flex items-start gap-2.5">
                  <Users className="w-4.5 h-4.5 text-[#009A60] shrink-0 mt-0.5" />
                  <span>
                    Non-handicap friendly scoring — live &ldquo;On the Course&rdquo; visibility for
                    friends &amp; shareable PNG/PDF scorecards
                  </span>
                </li>
              </ul>
            </div>

            <div className="mt-8 pt-6 border-t border-[#E1EFE5] flex flex-wrap gap-3">
              <Link
                href="/mobile-preview?screen=play-golf"
                className="px-5 py-3 rounded-xl bg-[#0F172A] hover:bg-[#1E293B] text-white text-sm font-medium inline-flex items-center gap-2 transition-colors no-underline"
              >
                Launch a Mini Tour
                <ArrowRight className="w-4 h-4" />
              </Link>
              <Link
                href="#leaderboards"
                className="px-5 py-3 rounded-xl bg-white hover:bg-[#E8F5ED] border border-[#E1EFE5] text-[#009A60] text-sm font-medium transition-colors no-underline"
              >
                View Live Boards
              </Link>
            </div>
          </div>
        </div>

        {/* Full Feature Comparison Table */}
        <div className="rounded-3xl bg-white border border-[#E1EFE5] overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-[#FAFCFB] border-b border-[#E1EFE5] text-[12px] font-medium uppercase tracking-[0.14em] text-[#94A3B8]">
                  <th className="px-6 py-4 w-1/4">Capability</th>
                  <th className="px-6 py-4 text-[#009A60]">Official Club Event</th>
                  <th className="px-6 py-4 text-[#0F172A]">Mini Tour (Play Golf)</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E1EFE5]/60 text-[14px]">
                {COMPARISON_ROWS.map((row) => (
                  <tr key={row.feature} className="hover:bg-[#F8FBF9] transition-colors">
                    <td className="px-6 py-4 font-semibold text-[#0F172A] normal-case">
                      {row.feature}
                    </td>
                    <td className="px-6 py-4 text-[#475569] normal-case">{row.official}</td>
                    <td className="px-6 py-4 text-[#475569] normal-case">{row.mini}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </section>
  );
}
