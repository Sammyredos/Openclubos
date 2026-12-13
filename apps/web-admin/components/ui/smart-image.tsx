"use client";

import React, { useEffect, useRef, useState } from "react";
import { cn } from "@/lib/utils";

export interface SmartImageProps
  extends Omit<React.ImgHTMLAttributes<HTMLImageElement>, "onLoad" | "onError"> {
  /** Fallback rendered when `src` is empty or fails to load (e.g. initials, club monogram, or gradient). */
  fallback?: React.ReactNode;
  /** Optional container classes applied to the wrapper div. */
  containerClassName?: string;
  /** Visual theme for the shimmer skeleton ("editorial" for mobile cream, "admin" for web admin). */
  shimmerTheme?: "editorial" | "admin" | "dark";
}

export function resolveMediaUrl(src?: string | null): string {
  const rawSrc = typeof src === "string" ? src.trim() : "";
  if (!rawSrc) return "";
  const apiBase = (process.env.NEXT_PUBLIC_API_URL || "").trim().replace(/\/+$/, "");
  const apiOrigin = apiBase.replace(/\/api$/i, "");
  if ((rawSrc.startsWith("/api/") || rawSrc.startsWith("/uploads/")) && apiOrigin) {
    return `${apiOrigin}${rawSrc}`;
  }
  return rawSrc;
}

export function SmartImage({
  src,
  alt = "",
  className,
  containerClassName,
  fallback,
  shimmerTheme = "editorial",
  loading = "lazy",
  decoding = "async",
  ...rest
}: SmartImageProps) {
  const imgRef = useRef<HTMLImageElement | null>(null);
  const [loaded, setLoaded] = useState(false);
  const [failed, setFailed] = useState(false);

  const rawSrc = typeof src === "string" ? src.trim() : "";
  const apiBase = (process.env.NEXT_PUBLIC_API_URL || "").trim().replace(/\/+$/, "");
  const apiOrigin = apiBase.replace(/\/api$/i, "");
  const normalizedSrc =
    (rawSrc.startsWith("/api/") || rawSrc.startsWith("/uploads/")) && apiOrigin
      ? `${apiOrigin}${rawSrc}`
      : rawSrc;

  useEffect(() => {
    setFailed(false);
    // Data URIs or already-cached images may be complete immediately
    if (
      normalizedSrc &&
      imgRef.current &&
      imgRef.current.complete &&
      imgRef.current.naturalWidth > 0
    ) {
      setLoaded(true);
    } else {
      setLoaded(false);
    }
  }, [normalizedSrc]);

  if (!normalizedSrc || failed) {
    if (fallback !== undefined) {
      return <>{fallback}</>;
    }
    return (
      <div
        aria-label={alt || undefined}
        className={cn(
          "w-full h-full",
          shimmerTheme === "dark"
            ? "bg-gradient-to-br from-[#0f3d2e] via-[#0d4a36] to-[#06241a]"
            : shimmerTheme === "admin"
              ? "bg-[#E8F5ED]"
              : "bg-[#0f3d2e]/10",
          containerClassName
        )}
      />
    );
  }

  const shimmerBg =
    shimmerTheme === "dark"
      ? "bg-gradient-to-br from-[#0f3d2e] via-[#0d4a36] to-[#06241a]"
      : shimmerTheme === "admin"
        ? "bg-[#E1EFE5]/80"
        : "bg-[#0f3d2e]/10";

  return (
    <div className={cn("relative w-full h-full overflow-hidden", containerClassName)}>
      {!loaded && (
        <div
          aria-hidden="true"
          className={cn("absolute inset-0 animate-pulse", shimmerBg)}
        >
          {fallback ? (
            <div className="w-full h-full flex items-center justify-center opacity-70">
              {fallback}
            </div>
          ) : null}
        </div>
      )}
      <img
        ref={imgRef}
        src={normalizedSrc}
        alt={alt}
        loading={loading}
        decoding={decoding}
        onLoad={() => setLoaded(true)}
        onError={() => {
          setFailed(true);
          setLoaded(false);
        }}
        className={cn(
          "transition-opacity duration-200 ease-out",
          loaded ? "opacity-100" : "opacity-0",
          className
        )}
        {...rest}
      />
    </div>
  );
}
