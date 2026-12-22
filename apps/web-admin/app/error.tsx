"use client";

import { useEffect } from "react";
import Link from "next/link";
import {
  ArrowPathIcon,
  ExclamationTriangleIcon,
  HomeIcon,
} from "@heroicons/react/24/solid";
import { BrandLogo } from "@/components/ui/brand-logo";

export default function GlobalAppError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error("Openclub Golf App Error:", error);
  }, [error]);

  return (
    <div className="min-h-screen bg-[#F4F7F5] text-[#0F172A] flex flex-col">
      <nav className="bg-white border-b border-[#E1EFE5] h-20 px-6 flex items-center justify-between">
        <Link href="/" className="no-underline">
          <BrandLogo size="md" variant="full" />
        </Link>
        <Link
          href="/"
          className="text-sm font-medium text-[#475569] hover:text-[#009A60] transition-colors no-underline"
        >
          Back to Home
        </Link>
      </nav>

      <main className="flex-1 flex items-center justify-center p-6">
        <div className="max-w-md w-full bg-white rounded-3xl border border-[#E1EFE5] p-8 text-center shadow-xs">
          <div className="w-16 h-16 rounded-2xl bg-amber-50 border border-amber-100 text-amber-600 grid place-items-center mx-auto mb-5">
            <ExclamationTriangleIcon className="w-8 h-8" />
          </div>
          <span className="text-[11px] font-medium uppercase tracking-[0.14em] text-[#94A3B8] block">
            UNEXPECTED ERROR
          </span>
          <h1 className="text-[20px] font-semibold text-[#0F172A] mt-2">
            Something went wrong
          </h1>
          <p className="text-[14px] text-[#64748B] mt-2 leading-relaxed">
            An unexpected error interrupted this page. Your data is safe—try reloading the view or returning to your dashboard.
          </p>
          <div className="mt-6 flex flex-col sm:flex-row gap-3">
            <button
              type="button"
              onClick={() => reset()}
              className="flex-1 h-11 rounded-xl bg-[#009A60] hover:bg-[#008754] text-white text-[14px] font-medium inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
            >
              <ArrowPathIcon className="w-4 h-4" />
              <span>Try again</span>
            </button>
            <Link
              href="/"
              className="flex-1 h-11 rounded-xl border border-[#E1EFE5] bg-white hover:bg-[#F5FAF6] text-[#334155] text-[14px] font-medium inline-flex items-center justify-center gap-2 transition-colors no-underline"
            >
              <HomeIcon className="w-4 h-4 text-[#009A60]" />
              <span>Go home</span>
            </Link>
          </div>
        </div>
      </main>
    </div>
  );
}
