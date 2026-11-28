import { Metadata } from "next";
import { Suspense } from "react";

export const metadata: Metadata = {
  title: "Mobile App Preview",
};

export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <div
      className="mobile-preview-dm-sans"
      style={
        {
          fontFamily: "'DM Sans', sans-serif",
          "--font-uncut-sans": "'DM Sans'",
          "--font-outfit": "'DM Sans'",
          "--font-sans": "'DM Sans'",
        } as React.CSSProperties
      }
    >
      <link rel="preconnect" href="https://fonts.googleapis.com" />
      <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
      <link
        rel="stylesheet"
        href="https://fonts.googleapis.com/css2?family=DM+Sans:ital,opsz,wght@0,9..40,400..900;1,9..40,400..900&display=swap"
      />
      <style>{`
        .mobile-preview-dm-sans,
        .mobile-preview-dm-sans * {
          font-family: 'DM Sans', -apple-system, BlinkMacSystemFont, sans-serif;
        }
        .mobile-preview-dm-sans .font-bold {
          font-weight: 700 !important;
        }
        .mobile-preview-dm-sans .font-extrabold {
          font-weight: 800 !important;
        }
        .mobile-preview-dm-sans .font-black {
          font-weight: 900 !important;
        }
      `}</style>
      <Suspense fallback={<div className="min-h-screen bg-[#070B12]" />}>
        {children}
      </Suspense>
    </div>
  );
}
