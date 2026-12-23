import * as React from "react";
import { cn } from "@/lib/utils";

interface BrandLogoProps extends React.HTMLAttributes<HTMLDivElement> {
  size?: "xs" | "sm" | "md" | "lg" | "xl";
  variant?: "icon" | "full";
  badgeClassName?: string;
  textClassName?: string;
  theme?: "light" | "dark";
}

const sizeConfig = {
  xs: {
    iconBox: "w-6 h-6 rounded-[7px]",
    fullHeight: "h-6",
  },
  sm: {
    iconBox: "w-8 h-8 rounded-[10px]",
    fullHeight: "h-8",
  },
  md: {
    iconBox: "w-10 h-10 rounded-[12px]",
    fullHeight: "h-10",
  },
  lg: {
    iconBox: "w-12 h-12 rounded-[15px]",
    fullHeight: "h-12",
  },
  xl: {
    iconBox: "w-16 h-16 rounded-[20px]",
    fullHeight: "h-16",
  },
};

export function BrandLogoIcon({
  className,
  size = 32,
}: {
  className?: string;
  size?: number;
}) {
  return (
    <img
      src="/images/brand/favicon.png"
      alt="Openclub Golf"
      width={size}
      height={size}
      className={cn("object-cover rounded-[10px] shrink-0", className)}
    />
  );
}

export function BrandLogo({
  size = "md",
  variant = "full",
  badgeClassName,
  textClassName,
  theme = "light",
  className,
  ...props
}: BrandLogoProps) {
  const config = sizeConfig[size] || sizeConfig.md;

  if (variant === "icon") {
    return (
      <div className={cn("inline-flex items-center select-none", className)} {...props}>
        <img
          src="/images/brand/favicon.png"
          alt="Openclub Golf"
          className={cn(
            "object-cover shrink-0 shadow-xs transition-transform",
            config.iconBox,
            badgeClassName
          )}
        />
      </div>
    );
  }

  // Transparent background-free web app logo (dark ink on light backgrounds, light stacked on dark)
  const logoSrc =
    theme === "dark"
      ? "/images/brand/openclub-golf-mobile-logo.png"
      : "/images/brand/openclub-golf-web-logo.png";

  return (
    <div className={cn("inline-flex items-center select-none bg-transparent", className)} {...props}>
      <img
        src={logoSrc}
        alt="Openclub Golf"
        className={cn(
          "w-auto object-contain shrink-0 bg-transparent transition-transform",
          config.fullHeight,
          textClassName
        )}
      />
    </div>
  );
}
