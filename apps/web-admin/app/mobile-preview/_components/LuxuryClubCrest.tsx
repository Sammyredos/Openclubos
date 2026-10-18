import React from "react";

/**
 * Luxury Club Crest SVG Badge
 * Renders a high-end luxury golf club crest matching the design specification.
 */
export function LuxuryClubCrest({ className, name }: { className?: string; name?: string }) {
  return (
    <svg viewBox="0 0 100 100" className={className || "w-full h-full"} fill="none" xmlns="http://www.w3.org/2000/svg">
      <circle cx="50" cy="50" r="46" fill="#0D1B2A" stroke="#D4AF37" strokeWidth="2.5" />
      <circle cx="50" cy="50" r="41" fill="none" stroke="#D4AF37" strokeWidth="1" strokeDasharray="2 1.5" opacity="0.75" />

      {/* Laurel wreath left */}
      <path d="M22 56 C20 46 25 36 34 30 C32 35 32 42 36 47 C34 50 31 53 28 58 Z" fill="#D4AF37" opacity="0.85" />
      {/* Laurel wreath right */}
      <path d="M78 56 C80 46 75 36 66 30 C68 35 68 42 64 47 C66 50 69 53 72 58 Z" fill="#D4AF37" opacity="0.85" />

      {/* Crossed Golf Clubs */}
      <line x1="32" y1="65" x2="68" y2="29" stroke="#E2C974" strokeWidth="2.5" strokeLinecap="round" />
      <line x1="68" y1="65" x2="32" y2="29" stroke="#E2C974" strokeWidth="2.5" strokeLinecap="round" />
      {/* Club Heads */}
      <path d="M29 67 C27 69 31 71 34 68 Z" fill="#D4AF37" />
      <path d="M71 67 C73 69 69 71 66 68 Z" fill="#D4AF37" />

      {/* Central Star */}
      <polygon points="50,22 52,26.5 57,27 53,30.5 54.5,35 50,32.5 45.5,35 47,30.5 43,27 48,26.5" fill="#FCE588" />

      {/* Golf Ball with Dimples */}
      <circle cx="50" cy="46" r="11" fill="#FFFFFF" stroke="#D4AF37" strokeWidth="1.2" />
      <circle cx="47" cy="43" r="1.1" fill="#CBD5E1" />
      <circle cx="53" cy="43" r="1.1" fill="#CBD5E1" />
      <circle cx="50" cy="46" r="1.1" fill="#CBD5E1" />
      <circle cx="47" cy="49" r="1.1" fill="#CBD5E1" />
      <circle cx="53" cy="49" r="1.1" fill="#CBD5E1" />

      {/* Golden Banner Ribbon */}
      <path d="M20 73 L26 66 L74 66 L80 73 L74 80 L26 80 Z" fill="#D4AF37" stroke="#AA820A" strokeWidth="1" />
      <text x="50" y="74.5" textAnchor="middle" fontSize="6.2" fontWeight="700" fill="#0D1B2A" fontFamily="sans-serif" letterSpacing="0.08em">
        {name ? (name.length > 14 ? name.split(" ").slice(0, 2).join(" ").toUpperCase() : name.toUpperCase()) : "GOLF CLUB"}
      </text>
    </svg>
  );
}
