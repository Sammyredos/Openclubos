"use client";

import { useEffect } from "react";

interface ParsedSentryDsn {
  endpoint: string;
  publicKey: string;
}

function parseSentryDsn(dsn: string): ParsedSentryDsn | null {
  try {
    const u = new URL(dsn.trim());
    const publicKey = u.username;
    const projectId = u.pathname.replace(/^\/+/, "").split("/")[0];
    if (!publicKey || !projectId) return null;
    return {
      publicKey,
      endpoint: `${u.protocol}//${u.host}/api/${projectId}/store/?sentry_version=7&sentry_key=${encodeURIComponent(publicKey)}`,
    };
  } catch {
    return null;
  }
}

/**
 * Zero-dependency client runtime & unhandled rejection monitor.
 * When `NEXT_PUBLIC_SENTRY_DSN` is configured in production, automatically
 * forwards uncaught web & Capacitor mobile exceptions to Sentry.
 * When unset, stays completely silent with zero network overhead.
 */
export function ErrorMonitor() {
  useEffect(() => {
    const rawDsn = process.env.NEXT_PUBLIC_SENTRY_DSN || "";
    const parsed = rawDsn ? parseSentryDsn(rawDsn) : null;
    if (!parsed) return;

    const sendEvent = (message: string, stack?: string, extra?: Record<string, unknown>) => {
      try {
        const isCapacitor = Boolean(
          (window as unknown as { Capacitor?: { isNativePlatform?: () => boolean } })
            .Capacitor?.isNativePlatform?.()
        );
        const payload = {
          level: "error",
          platform: "javascript",
          environment: process.env.NODE_ENV || "production",
          tags: {
            runtime: isCapacitor ? "capacitor-mobile" : "web-admin",
            path: window.location.pathname,
          },
          exception: {
            values: [
              {
                type: "Error",
                value: message.slice(0, 500),
                ...(stack ? { stacktrace: { frames: [{ filename: stack.slice(0, 800) }] } } : {}),
              },
            ],
          },
          extra,
        };
        void fetch(parsed.endpoint, {
          method: "POST",
          mode: "cors",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
          keepalive: true,
        }).catch(() => {});
      } catch {
        // Never throw from error monitor
      }
    };

    const onError = (event: ErrorEvent) => {
      sendEvent(
        event.message || "Unhandled window error",
        event.error?.stack || `${event.filename}:${event.lineno}:${event.colno}`,
      );
    };

    const onUnhandledRejection = (event: PromiseRejectionEvent) => {
      const reason = event.reason;
      const msg =
        reason instanceof Error
          ? reason.message
          : typeof reason === "string"
            ? reason
            : "Unhandled promise rejection";
      sendEvent(msg, reason instanceof Error ? reason.stack : undefined);
    };

    window.addEventListener("error", onError);
    window.addEventListener("unhandledrejection", onUnhandledRejection);
    return () => {
      window.removeEventListener("error", onError);
      window.removeEventListener("unhandledrejection", onUnhandledRejection);
    };
  }, []);

  return null;
}
