"use client";

import React from "react";

interface SplashScreenProps {
  splashProgress: number;
}

export const SplashScreen: React.FC<SplashScreenProps> = ({ splashProgress }) => {
  const clampedProgress = Math.max(12, Math.min(100, splashProgress || 12));

  return (
    <div
      className="flex-1 relative flex flex-col justify-between overflow-hidden select-none"
      style={{
        background: "linear-gradient(180deg, #17593A 0%, #0D3B26 52%, #082417 100%)",
      }}
    >
      {/* Subtle radial lime glow behind lower fairway hill */}
      <div
        className="absolute inset-x-0 bottom-0 h-[42%] pointer-events-none"
        style={{
          background:
            "radial-gradient(ellipse 75% 55% at 50% 82%, rgba(184, 240, 96, 0.14) 0%, rgba(184, 240, 96, 0) 72%)",
        }}
      />

      {/* Curved fairway hill silhouette arc across lower ~20% */}
      <svg
        viewBox="0 0 375 180"
        preserveAspectRatio="none"
        className="absolute inset-x-0 bottom-0 w-full h-[22%] pointer-events-none"
        aria-hidden="true"
      >
        <path
          d="M0,78 Q187.5,-10 375,78 L375,180 L0,180 Z"
          fill="rgba(255, 255, 255, 0.045)"
        />
      </svg>

      {/* Top Spacer */}
      <div className="pt-14 shrink-0" />

      {/* Center Brand Identity — Dead-Center Transparent Mobile App Logo */}
      <div className="relative z-10 flex-1 flex flex-col items-center justify-center px-6 text-center">
        <img
          src="/images/brand/openclub-golf-mobile-logo.png"
          alt="Openclub Golf"
          loading="eager"
          decoding="async"
          className="w-[184px] h-[184px] mx-auto object-contain bg-transparent drop-shadow-[0_12px_28px_rgba(8,36,23,0.45)]"
        />

        {/* Tagline */}
        <p className="text-[13px] font-normal text-white/80 mt-4 tracking-[0.01em] text-center">
          Your club. Your game. Live.
        </p>
      </div>

      {/* Bottom Progress Bar & Version */}
      <div className="relative z-10 flex flex-col items-center pb-10 shrink-0">
        <div className="w-[152px] h-[3px] rounded-full bg-white/18 overflow-hidden">
          <div
            className="h-full rounded-full bg-[#B8F060] transition-all duration-75 ease-linear"
            style={{ width: `${clampedProgress}%` }}
          />
        </div>
        <p className="text-[11px] font-medium text-white/45 mt-3.5 tracking-wide">
          v1.0
        </p>
      </div>
    </div>
  );
};
