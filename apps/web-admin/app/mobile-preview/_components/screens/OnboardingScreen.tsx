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
              isActive ? "w-6 bg-[#0f3d2e]" : "w-[6px] bg-[#0f3d2e]/20"
            }`}
          />
        );
      })}
    </div>
  );

  return (
    <div
      className="flex-1 flex flex-col justify-between bg-[#f5f1e6] px-5 pt-5 pb-7 select-none overflow-y-auto"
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
            className="text-[13.5px] font-medium text-[#5E6B63] hover:text-[#0f3d2e] transition-colors px-1 py-1 cursor-pointer"
          >
            Skip
          </button>
        ) : (
          <span className="w-8" aria-hidden="true" />
        )}
      </header>

      {/* Main Slide Body */}
      <div className="flex-1 flex flex-col">
        {/* HERO PHOTOGRAPH CAROUSEL TRACK (Smooth spring slide transition) */}
        <div
          dir="ltr"
          className="w-full h-[305px] rounded-[24px] overflow-hidden relative shrink-0 bg-[#0f3d2e] shadow-[0_12px_28px_rgba(15,61,46,0.14)]"
        >
          <div
            className="flex h-full w-[300%] transition-transform duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] will-change-transform"
            style={{ transform: `translate3d(-${currentSlide * (100 / 3)}%, 0, 0)` }}
          >
            {/* SLIDE 1 HERO */}
            <div className="w-1/3 h-full relative shrink-0 overflow-hidden">
              <img
                src="/images/onboarding/slide-1-tournaments.webp"
                alt="Championship golf course green with tournament flagstick"
                loading="eager"
                decoding="async"
                className={`absolute inset-0 w-full h-full object-cover object-center transition-transform duration-700 ease-out ${
                  currentSlide === 0 ? "scale-100" : "scale-105"
                }`}
              />
              <div
                className="absolute inset-0 pointer-events-none"
                style={{
                  background:
                    "linear-gradient(180deg, rgba(15,61,46,0.06) 0%, rgba(15,61,46,0.12) 55%, rgba(15,61,46,0.58) 100%)",
                }}
              />

              {/* Bottom-Left Floating Pill: LIVE LEADERBOARD / -4 · THRU 14 */}
              <div
                className={`absolute left-3.5 bottom-3.5 rounded-[16px] bg-[#fffdf7]/95 backdrop-blur-xs px-3.5 py-2.5 shadow-[0_10px_24px_rgba(7,34,21,0.3)] border border-white/60 flex items-center gap-2.5 transition-all duration-500 ease-out ${
                  currentSlide === 0 ? "opacity-100 translate-y-0" : "opacity-0 translate-y-3"
                }`}
              >
                <span className="w-2.5 h-2.5 rounded-full bg-[#c9f26b] ring-2 ring-[#0f3d2e] shrink-0" />
                <div className="leading-tight">
                  <p className="text-[9.5px] font-semibold tracking-[0.08em] uppercase text-[#5E6B63]">
                    LIVE LEADERBOARD
                  </p>
                  <p className="text-[13.5px] mt-0.5">
                    <span className="font-bold text-[#0f3d2e]">-4</span>{" "}
                    <span className="font-normal text-[#5E6B63]">· THRU 14</span>
                  </p>
                </div>
              </div>
            </div>

            {/* SLIDE 2 HERO */}
            <div className="w-1/3 h-full relative shrink-0 overflow-hidden flex flex-col items-center justify-center">
              <img
                src="/images/onboarding/slide-2-scoring.webp"
                alt="Golfers walking down a sunlit emerald fairway"
                loading="eager"
                decoding="async"
                className={`absolute inset-0 w-full h-full object-cover object-top transition-transform duration-700 ease-out ${
                  currentSlide === 1 ? "scale-100" : "scale-105"
                }`}
              />
              <div
                className="absolute inset-0 pointer-events-none"
                style={{
                  background:
                    "linear-gradient(180deg, rgba(15,61,46,0.18) 0%, rgba(15,61,46,0.34) 55%, rgba(15,61,46,0.62) 100%)",
                }}
              />

              {/* Centered Floating White Mini-Scorecard */}
              <div
                className={`relative z-10 w-[232px] -mt-9 rounded-[18px] bg-[#fffdf7]/95 backdrop-blur-xs p-4 shadow-[0_14px_30px_rgba(8,38,24,0.32)] border border-white/60 transition-all duration-500 ease-out ${
                  currentSlide === 1 ? "opacity-100 translate-y-0 scale-100" : "opacity-0 translate-y-3 scale-95"
                }`}
              >
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-bold tracking-[0.04em] text-[#0f3d2e]">
                    HOLE 12
                  </span>
                  <span className="text-[10.5px] font-medium text-[#6B756E]">
                    Par 4 · 412 yds
                  </span>
                </div>

                {/* 6 Score Cells */}
                <div className="grid grid-cols-6 gap-1.5 my-3.5">
                  <div className="h-9 rounded-[10px] bg-[#c9f26b] text-[#0f3d2e] text-[12.5px] font-bold flex items-center justify-center">
                    3
                  </div>
                  <div className="h-9 rounded-[10px] bg-[#f5f1e6] text-[#0f3d2e] text-[12.5px] font-semibold flex items-center justify-center">
                    4
                  </div>
                  <div className="h-9 rounded-[10px] bg-[#FDE8C8] text-[#9A5B13] text-[12.5px] font-bold flex items-center justify-center">
                    5
                  </div>
                  <div className="h-9 rounded-[10px] bg-[#f5f1e6] text-[#0f3d2e] text-[12.5px] font-semibold flex items-center justify-center">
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
                  <span className="w-5 h-5 rounded-full bg-[#0f3d2e] flex items-center justify-center">
                    <Check className="w-3 h-3 text-[#c9f26b] stroke-[3]" />
                  </span>
                </div>
              </div>

              {/* Bottom-Left Floating Chip: WHS HANDICAP / 10.4 · Verified */}
              <div
                className={`absolute left-3.5 bottom-3.5 z-10 rounded-[16px] bg-[#fffdf7]/95 backdrop-blur-xs px-3 py-2 shadow-[0_10px_24px_rgba(7,34,21,0.28)] border border-white/60 flex items-center gap-2.5 transition-all duration-500 delay-75 ease-out ${
                  currentSlide === 1 ? "opacity-100 translate-y-0" : "opacity-0 translate-y-3"
                }`}
              >
                <span className="w-7 h-7 rounded-full bg-[#c9f26b] flex items-center justify-center shrink-0">
                  <Check className="w-3.5 h-3.5 text-[#0f3d2e] stroke-[3]" />
                </span>
                <div className="leading-tight">
                  <p className="text-[9.5px] font-semibold tracking-[0.08em] uppercase text-[#5E6B63]">
                    WHS HANDICAP
                  </p>
                  <p className="text-[13px] mt-0.5">
                    <span className="font-bold text-[#0f3d2e]">10.4</span>{" "}
                    <span className="font-semibold text-[#1f6b4f]">· Verified</span>
                  </p>
                </div>
              </div>
            </div>

            {/* SLIDE 3 HERO */}
            <div className="w-1/3 h-full relative shrink-0 overflow-hidden flex flex-col items-center justify-start pt-6">
              <img
                src="/images/onboarding/slide-3-coaching.webp"
                alt="Golf friends and club pro on a sunlit golf course"
                loading="eager"
                decoding="async"
                className={`absolute inset-0 w-full h-full object-cover object-center transition-transform duration-700 ease-out ${
                  currentSlide === 2 ? "scale-100" : "scale-105"
                }`}
              />
              <div
                className="absolute inset-0 pointer-events-none"
                style={{
                  background:
                    "linear-gradient(180deg, rgba(15,61,46,0.22) 0%, rgba(15,61,46,0.28) 55%, rgba(15,61,46,0.68) 100%)",
                }}
              />

              {/* Centered Floating White Lesson Card */}
              <div
                className={`relative z-10 w-[232px] rounded-[18px] bg-[#fffdf7]/95 backdrop-blur-xs p-3.5 shadow-[0_14px_28px_rgba(13,59,38,0.28)] border border-white/60 transition-all duration-500 ease-out ${
                  currentSlide === 2 ? "opacity-100 translate-y-0 scale-100" : "opacity-0 translate-y-3 scale-95"
                }`}
              >
                <div className="flex items-center gap-2.5">
                  <div className="w-[38px] h-[38px] rounded-[12px] bg-[#c9f26b] flex items-center justify-center shrink-0">
                    <UserIcon className="w-5 h-5 text-[#0f3d2e]" />
                  </div>
                  <div className="min-w-0 leading-tight">
                    <p className="text-[13px] font-bold text-[#0f3d2e] truncate">
                      Full swing lesson
                    </p>
                    <p className="text-[11px] font-normal text-[#6B756E] mt-0.5 truncate">
                      With your club pro
                    </p>
                  </div>
                </div>

                <div className="mt-3 rounded-[10px] bg-[#f5f1e6] px-2.5 py-2 flex items-center gap-2">
                  <CalendarDaysIcon className="w-3.5 h-3.5 text-[#0f3d2e] shrink-0" />
                  <span className="text-[11px] font-medium text-[#0f3d2e]">
                    Thu, 3:00 PM · 60 min
                  </span>
                </div>
              </div>

              {/* Bottom-Left Dark Forest Floating Chip: VERIFIED CLUB PROS / Book lessons */}
              <div
                className={`absolute left-3.5 bottom-3.5 z-10 rounded-[16px] bg-[#0f3d2e]/95 backdrop-blur-xs px-3 py-2 shadow-[0_10px_24px_rgba(13,59,38,0.35)] border border-[#c9f26b]/25 flex items-center gap-2.5 transition-all duration-500 delay-75 ease-out ${
                  currentSlide === 2 ? "opacity-100 translate-y-0" : "opacity-0 translate-y-3"
                }`}
              >
                <span className="w-7 h-7 rounded-full bg-[#c9f26b] flex items-center justify-center shrink-0">
                  <Award className="w-3.5 h-3.5 text-[#0f3d2e] stroke-[2.5]" />
                </span>
                <div className="leading-tight">
                  <p className="text-[9px] font-bold tracking-[0.08em] uppercase text-[#c9f26b]">
                    VERIFIED CLUB PROS
                  </p>
                  <p className="text-[13px] font-bold text-white mt-0.5">
                    Book lessons
                  </p>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* CONTENT BLOCK (Smooth crossfade + subtle rise on slide change) */}
        <div
          key={`onboarding-copy-${currentSlide}`}
          className="mt-6 text-left animate-in fade-in slide-in-from-bottom-2 duration-300"
        >
          {currentSlide === 0 && (
            <>
              <span className="inline-block rounded-full bg-[#c9f26b] border border-[#0f3d2e]/10 px-3 py-1.5 text-[10px] font-bold tracking-[0.08em] uppercase text-[#0f3d2e]">
                OFFICIAL TOURNAMENTS
              </span>
              <h2 className="text-[26px] font-bold leading-[1.18] tracking-[-0.02em] text-[#0f3d2e] mt-3.5">
                Compete in club &amp; open tournaments
              </h2>
              <p className="text-[14px] leading-[1.52] text-[#5E6B63] mt-3">
                Register in seconds, view your tee time and flight pairings, and follow live leaderboards hole by hole.
              </p>
            </>
          )}

          {currentSlide === 1 && (
            <>
              <span className="inline-block rounded-full bg-[#c9f26b] border border-[#0f3d2e]/10 px-3 py-1.5 text-[10px] font-bold tracking-[0.08em] uppercase text-[#0f3d2e]">
                LIVE SCORING &amp; PLAY GOLF
              </span>
              <h2 className="text-[26px] font-bold leading-[1.18] tracking-[-0.02em] text-[#0f3d2e] mt-3.5">
                Score every round &amp; track your handicap
              </h2>
              <p className="text-[14px] leading-[1.52] text-[#5E6B63] mt-3">
                Play solo rounds, host group games with friends, attest group scorecards, and watch your WHS index update automatically.
              </p>
            </>
          )}

          {currentSlide === 2 && (
            <>
              <span className="inline-block rounded-full bg-[#c9f26b] border border-[#0f3d2e]/10 px-3 py-1.5 text-[10px] font-bold tracking-[0.08em] uppercase text-[#0f3d2e]">
                COACHING &amp; FRIENDS
              </span>
              <h2 className="text-[26px] font-bold leading-[1.18] tracking-[-0.02em] text-[#0f3d2e] mt-3.5">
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
              className="rounded-[14px] bg-[#0f3d2e] hover:bg-[#1f6b4f] text-white text-[14px] font-semibold px-6 py-3 inline-flex items-center gap-2 transition-colors shadow-[0_6px_16px_rgba(15,61,46,0.18)] cursor-pointer"
            >
              <span>Next</span>
              <ArrowRight className="w-4 h-4 text-[#c9f26b]" />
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
                className="w-11 h-11 rounded-[14px] bg-white border border-[#0f3d2e]/12 hover:border-[#0f3d2e]/30 text-[#0f3d2e] flex items-center justify-center transition-colors cursor-pointer"
              >
                <ArrowLeft className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => setSlide(2)}
                className="rounded-[14px] bg-[#0f3d2e] hover:bg-[#1f6b4f] text-white text-[14px] font-semibold px-6 py-3 inline-flex items-center gap-2 transition-colors shadow-[0_6px_16px_rgba(15,61,46,0.18)] cursor-pointer"
              >
                <span>Next</span>
                <ArrowRight className="w-4 h-4 text-[#c9f26b]" />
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
              className="w-full h-[50px] mt-4 rounded-[14px] bg-[#0f3d2e] hover:bg-[#1f6b4f] text-white text-[14.5px] font-semibold flex items-center justify-center gap-2 transition-colors shadow-[0_8px_20px_rgba(15,61,46,0.2)] cursor-pointer"
            >
              <span>Get started</span>
              <ArrowRight className="w-4 h-4 text-[#c9f26b]" />
            </button>
            <p className="mt-3.5 text-[13px] text-[#5E6B63]">
              Already have an account?{" "}
              <button
                type="button"
                onClick={onSignIn}
                className="font-semibold text-[#0f3d2e] underline underline-offset-2 hover:text-[#1f6b4f] cursor-pointer"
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
