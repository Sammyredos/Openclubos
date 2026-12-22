"use client";

import React from "react";
import { ArrowLeft } from "lucide-react";

interface MobileBackButtonProps {
  onClick: () => void;
  ariaLabel?: string;
  title?: string;
  variant?: "light" | "glass";
  className?: string;
}

/**
 * Standardized 44x44px circular back button for the entire Openclub Golf mobile app.
 * Enforces `shrink-0 aspect-square` so long club or tournament names can never
 * squish the button into an oval on narrow phones.
 */
export function MobileBackButton({
  onClick,
  ariaLabel = "Back",
  title = "Back",
  variant = "light",
  className = "",
}: MobileBackButtonProps) {
  const surface =
    variant === "glass"
      ? "bg-white/15 hover:bg-white/25 border border-white/25 text-white backdrop-blur-md"
      : "bg-[#fffdf7] hover:bg-white border border-[#0f3d2e]/15 text-[#0f3d2e] shadow-2xs";

  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={ariaLabel}
      title={title}
      className={`w-11 h-11 shrink-0 aspect-square rounded-full inline-flex items-center justify-center active:scale-95 transition-all cursor-pointer ${surface} ${className}`}
    >
      <ArrowLeft className="w-5 h-5 stroke-[2.2]" />
    </button>
  );
}
