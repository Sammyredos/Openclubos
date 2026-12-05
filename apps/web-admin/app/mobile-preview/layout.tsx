import { Metadata } from "next";
import { Suspense } from "react";

export const metadata: Metadata = {
  title: "Mobile App Preview",
  description: "Interactive preview of the OpenClubOS golfer mobile experience.",
};

export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <div className="mobile-preview-inter mobile-preview-editorial font-sans text-[#0f3d2e]">
      <link rel="preconnect" href="https://fonts.googleapis.com" />
      <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
      <link
        href="https://fonts.googleapis.com/css2?family=Fraunces:opsz,wght@9..144,600;9..144,700&family=Inter:wght@400;500;600;700&display=swap"
        rel="stylesheet"
      />
      <style>{`
        .mobile-preview-inter .font-bold {
          font-weight: 700 !important;
        }
        .mobile-preview-inter .font-extrabold {
          font-weight: 800 !important;
        }
        .mobile-preview-inter .font-black {
          font-weight: 900 !important;
        }
        .mobile-preview-editorial .font-serif,
        .mobile-preview-editorial h1,
        .mobile-preview-editorial h2,
        .mobile-preview-editorial h3,
        .mobile-preview-editorial h4 {
          font-family: 'Fraunces', Georgia, Cambria, serif !important;
        }
      `}</style>
      <Suspense fallback={<div className="min-h-screen bg-[#f5f1e6]" />}>
        {children}
      </Suspense>
    </div>
  );
}
