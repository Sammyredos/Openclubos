import { Metadata } from "next";
import { Suspense } from "react";

export const metadata: Metadata = {
  title: "Mobile App Preview",
  description: "Interactive preview of the Openclub Golf golfer mobile experience.",
};

export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <div className="mobile-preview-editorial font-sans text-[#0f3d2e]">
      <style>{`
        .mobile-preview-editorial,
        .mobile-preview-editorial .font-sans,
        .mobile-preview-editorial .font-serif,
        .mobile-preview-editorial h1,
        .mobile-preview-editorial h2,
        .mobile-preview-editorial h3,
        .mobile-preview-editorial h4,
        .mobile-preview-editorial [style*="font-family"] {
          font-family: 'TikTok Sans Variable', 'TikTok Sans', -apple-system, BlinkMacSystemFont, sans-serif !important;
        }
        .mobile-preview-editorial .font-serif,
        .mobile-preview-editorial h1,
        .mobile-preview-editorial h2,
        .mobile-preview-editorial h3,
        .mobile-preview-editorial h4 {
          letter-spacing: -0.02em;
        }
        .mobile-preview-editorial .font-bold {
          font-weight: 700 !important;
        }
        .mobile-preview-editorial .font-extrabold {
          font-weight: 800 !important;
        }
        .mobile-preview-editorial .font-black {
          font-weight: 800 !important;
        }
        .mobile-preview-editorial span.rounded-full:not(.whitespace-normal),
        .mobile-preview-editorial .tabular-nums:not(.whitespace-normal) {
          white-space: nowrap;
        }
      `}</style>
      <Suspense fallback={<div className="min-h-screen bg-[#f5f1e6]" />}>
        {children}
      </Suspense>
    </div>
  );
}
