import Link from "next/link";
import { AlertTriangle, Home, Trophy } from "lucide-react";
import { BrandLogo } from "@/components/ui/brand-logo";

export default function NotFound() {
  return (
    <div className="bg-white text-[#111827] font-sans selection:bg-[#009A60]/20 selection:text-[#008754] min-h-screen flex flex-col">
      {/* 1. Header Navigation */}
      <nav className="sticky top-0 z-50 glass border-b border-[#E1EFE5]">
        <div className="max-w-7xl mx-auto px-6 h-20 flex items-center justify-between">
          <div className="flex items-center gap-12">
            <Link href="/" className="no-underline group">
              <BrandLogo size="md" variant="full" className="group-hover:scale-105 transition-transform" />
            </Link>
          </div>
          <div className="flex items-center gap-6">
            <Link
              href="/"
              className="text-sm font-bold text-[#0F172A] hover:text-[#009A60] transition-colors no-underline"
            >
              Return to Home
            </Link>
          </div>
        </div>
      </nav>

      {/* 2. 404 Main Content */}
      <main className="relative flex-1 flex items-center justify-center overflow-hidden py-16 px-6">
        {/* Background Decorative Gradients */}
        <div className="absolute inset-0 -z-10 bg-[radial-gradient(45%_45%_at_50%_50%,#F5FAF6_0%,#FFFFFF_100%)] pointer-events-none" />
        <div className="absolute inset-0 -z-10 pattern-grid opacity-40 pointer-events-none" />
        <div className="absolute -bottom-24 -right-24 w-96 h-96 bg-[#009A60]/5 rounded-full blur-[100px] pointer-events-none" />
        <div className="absolute -top-24 -left-24 w-96 h-96 bg-[#009A60]/5 rounded-full blur-[100px] pointer-events-none" />

        <div className="max-w-4xl w-full text-center">
          {/* Large Error Illustration & Floating Ball */}
          <div className="relative inline-block mb-12 sm:mb-16">
            <div className="text-[170px] sm:text-[220px] font-bold leading-none text-[#E8F5ED]/85 select-none tracking-tighter">
              404
            </div>

            {/* Floating Golf Card */}
            <div className="absolute inset-0 flex items-center justify-center">
              <div className="floating w-36 h-36 sm:w-40 sm:h-40 bg-white rounded-[36px] sm:rounded-[40px] shadow-[0_32px_64px_-16px_rgba(0,154,96,0.2)] border border-[#E1EFE5] flex flex-col items-center justify-center gap-3">
                <div className="w-14 h-14 sm:w-16 sm:h-16 bg-[#009A60]/10 text-[#009A60] rounded-2xl flex items-center justify-center">
                  <i className="fa-solid fa-flag-checkered text-2xl sm:text-3xl text-[#009A60]" />
                </div>
                <span className="text-[10px] font-bold text-[#009A60] uppercase tracking-[0.2em]">
                  Ball Not Found
                </span>
              </div>
            </div>

            {/* Sand Trap Shadow */}
            <div className="absolute -bottom-6 left-1/2 -translate-x-1/2 w-48 h-8 bg-[#0F172A]/5 rounded-[100%] blur-xl -z-10" />
          </div>

          {/* Typography & Explanatory Copy */}
          <div className="space-y-6 relative z-10">
            <div>
              <div className="inline-flex items-center gap-2 bg-[#0F172A] text-white px-4 py-2 rounded-full mb-5 shadow-xl">
                <AlertTriangle className="w-3.5 h-3.5 text-[#009A60]" />
                <span className="text-[10px] font-bold uppercase tracking-[0.25em]">
                  Status: Out of Bounds
                </span>
              </div>

              <h1 className="text-4xl sm:text-5xl md:text-6xl font-bold text-[#0F172A] tracking-tight leading-tight uppercase">
                Looks Like You&apos;ve Hit <br className="hidden sm:inline" />
                A <span className="text-[#009A60] italic">Sand Trap</span>
              </h1>
            </div>

            <p className="text-base sm:text-lg md:text-xl text-[#5B6B7F] max-w-2xl mx-auto font-medium leading-relaxed">
              The hole you&apos;re looking for isn&apos;t on our course map. It might have been
              moved to a different fairway or retired from the tournament.
            </p>

            {/* Action Buttons */}
            <div className="pt-6 sm:pt-8 flex flex-col sm:flex-row items-center justify-center gap-4">
              <Link
                href="/"
                className="w-full sm:w-auto bg-[#009A60] hover:bg-[#008754] text-white px-8 sm:px-10 py-4 sm:py-5 rounded-2xl font-bold text-sm uppercase tracking-[0.18em] transition-all shadow-2xl shadow-[#009A60]/20 flex items-center justify-center gap-2 group no-underline active:scale-95"
              >
                <span>Return to Clubhouse</span>
                <Home className="w-4 h-4 group-hover:-translate-y-0.5 transition-transform" />
              </Link>
              <Link
                href="/mobile-preview"
                className="w-full sm:w-auto bg-white border border-[#E1EFE5] hover:border-[#009A60] px-8 sm:px-10 py-4 sm:py-5 rounded-2xl font-bold text-sm uppercase tracking-[0.18em] hover:bg-[#F5FAF6] transition-all flex items-center justify-center gap-2 text-[#0F172A] no-underline active:scale-95 shadow-xs"
              >
                <span>Find a Tournament</span>
                <Trophy className="w-4 h-4 text-[#009A60]" />
              </Link>
            </div>
          </div>

          {/* Subtle Course Grid Decorative Indicator */}
          <div className="mt-20 pt-10 border-t border-[#E1EFE5]">
            <div className="grid grid-cols-2 md:grid-cols-4 gap-8 opacity-50">
              <div className="space-y-2 text-left">
                <div className="h-1 bg-[#009A60]/20 rounded-full w-full" />
                <p className="text-[9px] font-bold text-[#5B6B7F] uppercase tracking-widest">
                  Hole 01–09
                </p>
              </div>
              <div className="space-y-2 text-left">
                <div className="h-1 bg-[#009A60] rounded-full w-2/3" />
                <p className="text-[9px] font-bold text-[#009A60] uppercase tracking-widest">
                  In the Rough
                </p>
              </div>
              <div className="space-y-2 text-left">
                <div className="h-1 bg-[#009A60]/20 rounded-full w-full" />
                <p className="text-[9px] font-bold text-[#5B6B7F] uppercase tracking-widest">
                  Hole 10–18
                </p>
              </div>
              <div className="space-y-2 text-left">
                <div className="h-1 bg-[#009A60]/20 rounded-full w-full" />
                <p className="text-[9px] font-bold text-[#5B6B7F] uppercase tracking-widest">
                  Clubhouse
                </p>
              </div>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}

