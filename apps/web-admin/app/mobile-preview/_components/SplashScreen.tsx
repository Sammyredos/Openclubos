import React from "react";

interface SplashScreenProps {
  splashProgress: number;
}

export const SplashScreen: React.FC<SplashScreenProps> = ({ splashProgress }) => {
  return (
    <div className="flex-1 relative flex flex-col justify-between overflow-hidden select-none bg-gradient-to-b from-[#FFFFFF] via-[#F3FAF6] to-[#E2F4EA]">
      {/* Ambient soft glowing aura and bokeh blooms over green gradient */}
      <div className="absolute inset-0 pointer-events-none overflow-hidden">
        <div className="absolute top-[38%] left-1/2 -translate-x-1/2 -translate-y-1/2 w-[280px] h-[280px] rounded-full bg-[#009A60]/[0.05] blur-3xl pointer-events-none" />
        <div className="absolute top-[45%] -left-12 w-[220px] h-[220px] rounded-full bg-[#009A60]/[0.035] blur-2xl pointer-events-none" />
        <div className="absolute bottom-[20%] -right-12 w-[240px] h-[240px] rounded-full bg-[#009A60]/[0.045] blur-2xl pointer-events-none" />
      </div>

      {/* Top Spacer */}
      <div className="pt-16 shrink-0" />

      {/* Center Brand Identity Section */}
      <div className="relative z-10 flex flex-col items-center justify-center px-6 text-center my-auto">
        {/* Squircle Emblem with soft organic outer ring */}
        <div className="relative mb-7">
          {/* Soft organic outer contour ring */}
          <div className="absolute -inset-3 rounded-[44px] border border-[#A7DEC0]/55 rotate-[5deg] pointer-events-none" />

          {/* Squircle Container */}
          <div className="relative w-[124px] h-[124px] rounded-[34px] bg-[#009A60] shadow-[0_16px_40px_rgba(0,154,96,0.22)] flex items-center justify-center">
            {/* Stylized Golf Ball on Tee Vector Icon */}
            <svg viewBox="0 0 100 100" className="w-[68px] h-[68px]" fill="none">
              {/* Golf Ball (Pure White Circle) */}
              <circle cx="50" cy="40" r="17" fill="white" />

              {/* Dimple Accents (3 crescent curves on the right half) */}
              <path
                d="M54 33 C56.5 34.5 56.5 37.5 54 39"
                stroke="#009A60"
                strokeWidth="2"
                strokeLinecap="round"
              />
              <path
                d="M58 39 C60.5 40.5 60.5 43.5 58 45"
                stroke="#009A60"
                strokeWidth="2"
                strokeLinecap="round"
              />
              <path
                d="M52 44 C54.5 45.5 54.5 48 52 49"
                stroke="#009A60"
                strokeWidth="2"
                strokeLinecap="round"
              />

              {/* Golf Tee */}
              <path
                d="M43 57 C45 59 47.5 60 50 60 C52.5 60 55 59 57 57 Z"
                fill="white"
              />
              <rect x="42" y="56" width="16" height="2.5" rx="1.2" fill="white" />
              <path
                d="M47.5 58.5 L47.5 66.5 H44.5 V68.5 H47.5 L48 76 C48.5 77 51.5 77 52 76 L52.5 68.5 H55.5 V66.5 H52.5 L52.5 58.5 Z"
                fill="white"
              />
            </svg>
          </div>
        </div>

        {/* Main Brand Title */}
        <h1 className="text-[29px] font-bold tracking-tight text-[#0F172A] leading-none mb-3">
          OPENCLUB<span className="text-[#009A60]">OS</span>
        </h1>

        {/* Sub-tagline: — EVOLUTION OF GOLF — */}
        <div className="flex items-center justify-center gap-3">
          <div className="h-[1px] w-12 bg-[#A7DEC0]/80" />
          <p className="text-[10.5px] font-bold tracking-[0.28em] text-[#52796F] uppercase">
            EVOLUTION OF GOLF
          </p>
          <div className="h-[1px] w-12 bg-[#A7DEC0]/80" />
        </div>
      </div>

      {/* Lower Section: Centralized System Load Bar & Precision Tagline & 3 Loading Dots */}
      <div className="relative z-10 flex flex-col items-center pb-8 shrink-0">
        <p className="text-[10.5px] font-bold tracking-[0.2em] text-[#7E9892] uppercase mb-2.5">
          SYSTEM LOAD
        </p>

        {/* Centralized 2-Second Smooth Progress Bar */}
        <div className="w-[220px] h-[2.5px] bg-[#CCEBD8] rounded-full overflow-hidden mb-8 shadow-2xs">
          <div
            className="h-full bg-[#009A60] rounded-full transition-all ease-linear"
            style={{ width: `${splashProgress}%` }}
          />
        </div>

        {/* Precision Management for the Modern Golfers */}
        <p className="text-[9.5px] font-bold tracking-[0.22em] text-[#7E9892] uppercase mb-2.5 text-center px-4 max-w-[340px]">
          PRECISION MANAGEMENT FOR THE MODERN GOLFERS
        </p>

        {/* 3 Animated Loading State Dots */}
        <div className="flex items-center justify-center gap-1.5 pb-2">
          <span className="w-1.5 h-1.5 rounded-full bg-[#009A60] animate-bounce [animation-delay:-0.3s]" />
          <span className="w-1.5 h-1.5 rounded-full bg-[#009A60] animate-bounce [animation-delay:-0.15s]" />
          <span className="w-1.5 h-1.5 rounded-full bg-[#009A60] animate-bounce" />
        </div>
      </div>
    </div>
  );
};
