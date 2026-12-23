"use client";

import React, { useRef } from "react";
import { ArrowLeft, ArrowRight, Check, Award } from "lucide-react";
import { CalendarDaysIcon, UserIcon } from "@heroicons/react/24/solid";

interface OnboardingScreenProps {
  slide: number;
  setSlide: React.Dispatch<React.SetStateAction<number>>;
  onSkip: () => void;
  onGetStarted: () => void;
  onSignIn: () => void;
}

export const ONBOARDING_SEEN_STORAGE_KEY = "openclub_onboarding_seen_v1";

function GolfBallOnTeeSolidIcon({ className = "w-8 h-8" }: { className?: string }) {
  return (
    <svg viewBox="0 0 36 36" fill="none" className={className} aria-hidden="true">
      {/* Golf ball */}
      <circle cx="18" cy="13.5" r="8.5" fill="currentColor" />
      {/* Subtle dimples */}
      <circle cx="15" cy="11.2" r="1.05" fill="#C6F16B" />
      <circle cx="18.2" cy="10.2" r="1.05" fill="#C6F16B" />
      <circle cx="21" cy="12.2" r="1.05" fill="#C6F16B" />
      <circle cx="16.8" cy="14.2" r="1.05" fill="#C6F16B" />
      <circle cx="20.2" cy="15.2" r="1.05" fill="#C6F16B" />
      {/* Tee cup */}
      <path
        d="M13 24.5C13 23.7 13.7 23 14.5 23H21.5C22.3 23 23 23.7 23 24.5C23 25.1 22.6 25.6 22 25.8L20 26.5V31.5C20 32.6 19.1 33.5 18 33.5C16.9 33.5 16 32.6 16 31.5V26.5L14 25.8C13.4 25.6 13 25.1 13 24.5Z"
        fill="currentColor"
      />
    </svg>
  );
}

export const OnboardingScreen: React.FC<OnboardingScreenProps> = ({
  slide,
  setSlide,
  onSkip,
  onGetStarted,
  onSignIn,
}) => {
  const touchStartX = useRef<number | null>(null);
  const currentSlide = Math.max(0, Math.min(2, slide));

  const handleTouchStart = (e: React.TouchEvent) => {
    touchStartX.current = e.touches[0]?.clientX ?? null;
  };

  const handleTouchEnd = (e: React.TouchEvent) => {
    if (touchStartX.current === null) return;
    const endX = e.changedTouches[0]?.clientX ?? touchStartX.current;
    const dx = endX - touchStartX.current;
    touchStartX.current = null;
    if (dx < -45 && currentSlide < 2) {
      setSlide((s) => Math.min(2, s + 1));
    } else if (dx > 45 && currentSlide > 0) {
      setSlide((s) => Math.max(0, s - 1));
    }
  };

  const renderPagination = (centered = false) => (
    <div
      className={`flex items-center gap-1.5 ${centered ? "justify-center" : ""}`}
      role="tablist"
      aria-label="Onboarding progress"
    >
      {[0, 1, 2].map((idx) => {
        const isActive = idx === currentSlide;
        return (
          <button
            key={idx}
            type="button"
            onClick={() => setSlide(idx)}
            aria-label={`Slide ${idx + 1} of 3`}
            aria-selected={isActive}
            className={`h-[6px] rounded-full transition-all duration-200 ${
              isActive ? "w-6 bg-[#0D3B26]" : "w-[6px] bg-[#D8DDD6]"
            }`}
          />
        );
      })}
    </div>
  );

  return (
    <div
      className="flex-1 flex flex-col justify-between bg-[#FAFAF7] px-5 pt-5 pb-7 select-none overflow-y-auto"
      onTouchStart={handleTouchStart}
      onTouchEnd={handleTouchEnd}
    >
      {/* Top Header Bar */}
      <header className="flex items-center justify-between shrink-0 mb-4">
        <img
          src="/images/brand/openclub-golf-web-logo.png"
          alt="Openclub Golf"
          loading="eager"
          decoding="async"
          className="h-8 w-auto object-contain bg-transparent shrink-0"
        />

        {currentSlide < 2 ? (
          <button
            type="button"
            onClick={onSkip}
            className="text-[13.5px] font-medium text-[#6B756E] hover:text-[#0D3B26] transition-colors px-1 py-1"
          >
            Skip
          </button>
        ) : (
          <span className="w-8" aria-hidden="true" />
        )}
      </header>

      {/* Main Slide Body */}
      <div className="flex-1 flex flex-col">
        {/* HERO ILLUSTRATION CARD */}
        {currentSlide === 0 && (
          <div
            className="w-full h-[305px] rounded-[24px] overflow-hidden relative shrink-0"
            style={{
              background: "linear-gradient(160deg, #185C3C 0%, #0F3F29 100%)",
            }}
          >
            {/* Bright Lime Sun/Moon */}
            <div className="absolute top-6 right-7 w-[58px] h-[58px] rounded-full bg-[#B8F060]" />

            {/* Rolling Fairway Hills + Flagstick SVG */}
            <svg
              viewBox="0 0 335 305"
              preserveAspectRatio="none"
              className="absolute inset-0 w-full h-full pointer-events-none"
              aria-hidden="true"
            >
              {/* Back mid-green hill */}
              <path
                d="M-10,222 Q118,162 248,195 T345,212 L345,305 L-10,305 Z"
                fill="#2A744E"
              />
              {/* Foreground darker green hill */}
              <path
                d="M-10,270 Q135,172 345,220 L345,305 L-10,305 Z"
                fill="#144B31"
              />
              {/* Dark oval hole cup */}
              <ellipse cx="238" cy="222" rx="13" ry="4" fill="#072215" />
              {/* Vertical white flagstick */}
              <line
                x1="238"
                y1="222"
                x2="238"
                y2="132"
                stroke="#F5F6F2"
                strokeWidth="2.2"
                strokeLinecap="round"
              />
              {/* Wavy lime pennant flag */}
              <path
                d="M238,133 C231,130 225,136 218,133 L218,150 C225,153 231,147 238,150 Z"
                fill="#B8F060"
              />
            </svg>

            {/* Bottom-Left Floating Pill: LIVE LEADERBOARD / -4 · THRU 14 */}
            <div className="absolute left-3.5 bottom-3.5 rounded-[16px] bg-[#F5F6F2] px-3.5 py-2.5 shadow-[0_10px_24px_rgba(7,34,21,0.28)] flex items-center gap-2.5">
              <span className="w-2 h-2 rounded-full bg-[#166534] shrink-0" />
              <div className="leading-tight">
                <p className="text-[9.5px] font-semibold tracking-[0.08em] uppercase text-[#6B756E]">
                  LIVE LEADERBOARD
                </p>
                <p className="text-[13.5px] mt-0.5">
                  <span className="font-bold text-[#0D3B26]">-4</span>{" "}
                  <span className="font-normal text-[#5E6B63]">· THRU 14</span>
                </p>
              </div>
            </div>
          </div>
        )}

        {currentSlide === 1 && (
          <div
            className="w-full h-[305px] rounded-[24px] overflow-hidden relative shrink-0 flex flex-col items-center justify-center"
            style={{
              background: "linear-gradient(160deg, #226B46 0%, #13462D 100%)",
            }}
          >
            {/* Curved sage-green hill across bottom third */}
            <svg
              viewBox="0 0 335 130"
              preserveAspectRatio="none"
              className="absolute inset-x-0 bottom-0 w-full h-[42%] pointer-events-none"
              aria-hidden="true"
            >
              <path
                d="M-10,55 Q167.5,-22 345,55 L345,130 L-10,130 Z"
                fill="#408A60"
              />
            </svg>

            {/* Centered Floating White Mini-Scorecard */}
            <div className="relative z-10 w-[232px] -mt-9 rounded-[18px] bg-white p-4 shadow-[0_14px_30px_rgba(8,38,24,0.28)]">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-bold tracking-[0.04em] text-[#0D3B26]">
                  HOLE 12
                </span>
                <span className="text-[10.5px] font-medium text-[#6B756E]">
                  Par 4 · 412 yds
                </span>
              </div>

              {/* 6 Score Cells */}
              <div className="grid grid-cols-6 gap-1.5 my-3.5">
                <div className="h-9 rounded-[10px] bg-[#B8F060] text-[#0D3B26] text-[12.5px] font-bold flex items-center justify-center">
                  3
                </div>
                <div className="h-9 rounded-[10px] bg-[#F3F4F0] text-[#0D3B26] text-[12.5px] font-semibold flex items-center justify-center">
                  4
                </div>
                <div className="h-9 rounded-[10px] bg-[#FDE8C8] text-[#9A5B13] text-[12.5px] font-bold flex items-center justify-center">
                  5
                </div>
                <div className="h-9 rounded-[10px] bg-[#F3F4F0] text-[#0D3B26] text-[12.5px] font-semibold flex items-center justify-center">
                  4
                </div>
                <div className="h-9 rounded-[10px] bg-white border border-dashed border-[#D8DDD6] text-[#9AA39C] text-[12.5px] font-medium flex items-center justify-center">
                  ·
                </div>
                <div className="h-9 rounded-[10px] bg-white border border-dashed border-[#D8DDD6] text-[#9AA39C] text-[12.5px] font-medium flex items-center justify-center">
                  ·
                </div>
              </div>

              <div className="flex items-center justify-between pt-0.5">
                <span className="text-[10.5px] font-medium text-[#5E6B63]">
                  Attested by marker
                </span>
                <span className="w-5 h-5 rounded-full bg-[#0D3B26] flex items-center justify-center">
                  <Check className="w-3 h-3 text-white stroke-[3]" />
                </span>
              </div>
            </div>

            {/* Bottom-Left Floating Chip: WHS HANDICAP / 10.4 · Verified */}
            <div className="absolute left-3.5 bottom-3.5 z-10 rounded-[16px] bg-[#F5F6F2] px-3 py-2 shadow-[0_10px_24px_rgba(7,34,21,0.24)] flex items-center gap-2.5">
              <span className="w-7 h-7 rounded-full bg-[#0D3B26] flex items-center justify-center shrink-0">
                <Check className="w-3.5 h-3.5 text-white stroke-[3]" />
              </span>
              <div className="leading-tight">
                <p className="text-[9.5px] font-semibold tracking-[0.08em] uppercase text-[#6B756E]">
                  WHS HANDICAP
                </p>
                <p className="text-[13px] mt-0.5">
                  <span className="font-bold text-[#0D3B26]">10.4</span>{" "}
                  <span className="font-semibold text-[#1E6B45]">· Verified</span>
                </p>
              </div>
            </div>
          </div>
        )}

        {currentSlide === 2 && (
          <div
            className="w-full h-[305px] rounded-[24px] overflow-hidden relative shrink-0 flex flex-col items-center justify-start pt-8"
            style={{
              background: "linear-gradient(180deg, #E6FAA8 0%, #C6F16B 100%)",
            }}
          >
            {/* Bottom ~30% Turf-Green Band with Subtle Horizon Line */}
            <div className="absolute inset-x-0 bottom-0 h-[31%] bg-[#95CC52] border-t border-[#7FB83E]/45 pointer-events-none" />

            {/* Centered Floating White Lesson Card */}
            <div className="relative z-10 w-[232px] rounded-[18px] bg-white p-3.5 shadow-[0_14px_28px_rgba(13,59,38,0.14)]">
              <div className="flex items-center gap-2.5">
                <div className="w-[38px] h-[38px] rounded-[12px] bg-[#0D3B26] flex items-center justify-center shrink-0">
                  <UserIcon className="w-5 h-5 text-[#B8F060]" />
                </div>
                <div className="min-w-0 leading-tight">
                  <p className="text-[13px] font-bold text-[#0D3B26] truncate">
                    Full swing lesson
                  </p>
                  <p className="text-[11px] font-normal text-[#6B756E] mt-0.5 truncate">
                    With your club pro
                  </p>
                </div>
              </div>

              <div className="mt-3 rounded-[10px] bg-[#F2F0E8] px-2.5 py-2 flex items-center gap-2">
                <CalendarDaysIcon className="w-3.5 h-3.5 text-[#0D3B26] shrink-0" />
                <span className="text-[11px] font-medium text-[#0D3B26]">
                  Thu, 3:00 PM · 60 min
                </span>
              </div>
            </div>

            {/* Centered Golf Ball on Tee Icon over the Horizon */}
            <div className="relative z-10 mt-3 text-[#0D3B26]">
              <GolfBallOnTeeSolidIcon className="w-9 h-9" />
            </div>

            {/* Bottom-Left Dark Forest Floating Chip: VERIFIED CLUB PROS / Book lessons */}
            <div className="absolute left-3.5 bottom-3.5 z-10 rounded-[16px] bg-[#0D3B26] px-3 py-2 shadow-[0_10px_24px_rgba(13,59,38,0.28)] flex items-center gap-2.5">
              <span className="w-7 h-7 rounded-full bg-[#B8F060] flex items-center justify-center shrink-0">
                <Award className="w-3.5 h-3.5 text-[#0D3B26] stroke-[2.5]" />
              </span>
              <div className="leading-tight">
                <p className="text-[9px] font-bold tracking-[0.08em] uppercase text-[#B8F060]">
                  VERIFIED CLUB PROS
                </p>
                <p className="text-[13px] font-bold text-white mt-0.5">
                  Book lessons
                </p>
              </div>
            </div>
          </div>
        )}

        {/* CONTENT BLOCK */}
        <div className="mt-6 text-left">
          {currentSlide === 0 && (
            <>
              <span className="inline-block rounded-full bg-[#EFECE4] px-3 py-1.5 text-[10px] font-bold tracking-[0.08em] uppercase text-[#1E4D36]">
                OFFICIAL TOURNAMENTS
              </span>
              <h2 className="text-[26px] font-bold leading-[1.18] tracking-[-0.02em] text-[#0D3B26] mt-3.5">
                Compete in club &amp; open tournaments
              </h2>
              <p className="text-[14px] leading-[1.52] text-[#5E6B63] mt-3">
                Register in seconds, view your tee time and flight pairings, and follow live leaderboards hole by hole.
              </p>
            </>
          )}

          {currentSlide === 1 && (
            <>
              <span className="inline-block rounded-full bg-[#EFECE4] px-3 py-1.5 text-[10px] font-bold tracking-[0.08em] uppercase text-[#1E4D36]">
                LIVE SCORING &amp; PLAY GOLF
              </span>
              <h2 className="text-[26px] font-bold leading-[1.18] tracking-[-0.02em] text-[#0D3B26] mt-3.5">
                Score every round &amp; track your handicap
              </h2>
              <p className="text-[14px] leading-[1.52] text-[#5E6B63] mt-3">
                Play solo rounds, host mini tournaments with friends, attest group scorecards, and watch your WHS index update automatically.
              </p>
            </>
          )}

          {currentSlide === 2 && (
            <>
              <span className="inline-block rounded-full bg-[#EFECE4] px-3 py-1.5 text-[10px] font-bold tracking-[0.08em] uppercase text-[#1E4D36]">
                COACHING &amp; FRIENDS
              </span>
              <h2 className="text-[26px] font-bold leading-[1.18] tracking-[-0.02em] text-[#0D3B26] mt-3.5">
                Book verified pros &amp; play with friends
              </h2>
              <p className="text-[14px] leading-[1.52] text-[#5E6B63] mt-3">
                Book lessons with verified club professionals, get notified when friends tee off, and share your best rounds.
              </p>
            </>
          )}
        </div>
      </div>

      {/* FOOTER BAR */}
      <footer className="mt-6 pt-2 shrink-0">
        {currentSlide === 0 && (
          <div className="flex items-center justify-between">
            {renderPagination(false)}
            <button
              type="button"
              onClick={() => setSlide(1)}
              className="rounded-[14px] bg-[#0D3B26] hover:bg-[#145335] text-white text-[14px] font-semibold px-6 py-3 inline-flex items-center gap-2 transition-colors shadow-[0_6px_16px_rgba(13,59,38,0.18)]"
            >
              <span>Next</span>
              <ArrowRight className="w-4 h-4 text-[#B8F060]" />
            </button>
          </div>
        )}

        {currentSlide === 1 && (
          <div className="flex items-center justify-between">
            {renderPagination(false)}
            <div className="flex items-center gap-2.5">
              <button
                type="button"
                onClick={() => setSlide(0)}
                aria-label="Back"
                className="w-11 h-11 rounded-[14px] bg-white border border-[#E2E5DF] hover:border-[#0D3B26]/30 text-[#0D3B26] flex items-center justify-center transition-colors"
              >
                <ArrowLeft className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => setSlide(2)}
                className="rounded-[14px] bg-[#0D3B26] hover:bg-[#145335] text-white text-[14px] font-semibold px-6 py-3 inline-flex items-center gap-2 transition-colors shadow-[0_6px_16px_rgba(13,59,38,0.18)]"
              >
                <span>Next</span>
                <ArrowRight className="w-4 h-4 text-[#B8F060]" />
              </button>
            </div>
          </div>
        )}

        {currentSlide === 2 && (
          <div className="flex flex-col items-center">
            {renderPagination(true)}
            <button
              type="button"
              onClick={onGetStarted}
              className="w-full h-[50px] mt-4 rounded-[14px] bg-[#0D3B26] hover:bg-[#145335] text-white text-[14.5px] font-semibold flex items-center justify-center gap-2 transition-colors shadow-[0_8px_20px_rgba(13,59,38,0.2)]"
            >
              <span>Get started</span>
              <ArrowRight className="w-4 h-4 text-[#B8F060]" />
            </button>
            <p className="mt-3.5 text-[13px] text-[#5E6B63]">
              Already have an account?{" "}
              <button
                type="button"
                onClick={onSignIn}
                className="font-semibold text-[#0D3B26] underline underline-offset-2 hover:text-[#145335]"
              >
                Sign in
              </button>
            </p>
          </div>
        )}
      </footer>
    </div>
  );
};
