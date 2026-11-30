import { Metadata } from "next";
import { Suspense } from "react";

export const metadata: Metadata = {
  title: "Mobile App Preview",
};

export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <div className="mobile-preview-dm-sans font-sans">
      <style>{`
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
