"use client";

import { useEffect, useRef, useState, type RefObject } from "react";

/**
 * Progressive auto-reveal hook backed by IntersectionObserver.
 * Eliminates manual "See More" buttons while keeping long lists fast on mobile & simulator.
 */
export function useAutoRevealCount(
  totalCount: number,
  options?: {
    initialCount?: number;
    step?: number;
    resetKey?: string | number;
    rootRef?: RefObject<HTMLElement | null>;
  },
) {
  const initialCount = options?.initialCount ?? 15;
  const step = options?.step ?? 15;
  const resetKey = options?.resetKey ?? "";
  const rootRef = options?.rootRef;

  const [visibleCount, setVisibleCount] = useState<number>(initialCount);
  const sentinelRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    setVisibleCount(initialCount);
  }, [initialCount, resetKey]);

  useEffect(() => {
    if (visibleCount >= totalCount) return;
    const node = sentinelRef.current;
    if (!node || typeof IntersectionObserver === "undefined") {
      setVisibleCount(totalCount);
      return;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          setVisibleCount((prev) => Math.min(totalCount, prev + step));
        }
      },
      {
        root: rootRef?.current ?? null,
        rootMargin: "200px 0px",
      },
    );
    observer.observe(node);
    return () => observer.disconnect();
  }, [visibleCount, totalCount, step, rootRef]);

  return {
    visibleCount: Math.min(visibleCount, totalCount),
    hasMore: visibleCount < totalCount,
    sentinelRef,
  };
}
