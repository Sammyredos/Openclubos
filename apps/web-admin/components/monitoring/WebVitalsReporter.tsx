"use client";

import { useReportWebVitals } from "next/web-vitals";

export interface WebVitalEntry {
  name: string;
  value: number;
  rating: string;
  navigationType?: string;
  path: string;
  recordedAt: number;
}

declare global {
  interface Window {
    __OPENCLUB_WEB_VITALS__?: Record<string, WebVitalEntry>;
  }
}

/**
 * Lightweight real-user speed monitor (Core Web Vitals: LCP, INP, CLS, FCP, TTFB).
 * Stores latest metrics on window.__OPENCLUB_WEB_VITALS__ for instant diagnostics
 * and forwards to Sentry / PostHog automatically when configured in production.
 */
export function WebVitalsReporter() {
  useReportWebVitals((metric) => {
    if (typeof window === "undefined") return;
    const entry: WebVitalEntry = {
      name: metric.name,
      value: Math.round(metric.name === "CLS" ? metric.value * 1000 : metric.value) / (metric.name === "CLS" ? 1000 : 1),
      rating: metric.rating,
      navigationType: metric.navigationType,
      path: window.location.pathname,
      recordedAt: Date.now(),
    };

    window.__OPENCLUB_WEB_VITALS__ = {
      ...(window.__OPENCLUB_WEB_VITALS__ || {}),
      [metric.name]: entry,
    };

    // Forward to PostHog if loaded on window
    const ph = (window as any).posthog;
    if (ph && typeof ph.capture === "function") {
      ph.capture("web_vital", entry);
    }

    // Forward to Sentry browser SDK if loaded on window
    const sentry = (window as any).Sentry;
    if (sentry && typeof sentry.setMeasurement === "function") {
      sentry.setMeasurement(
        metric.name,
        metric.value,
        metric.name === "CLS" ? "" : "millisecond",
      );
    }
  });

  return null;
}
