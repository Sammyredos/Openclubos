"use client";

import React, { useEffect } from "react";
import { X } from "lucide-react";
import { cn } from "@/lib/utils";
import { Button } from "./button";

interface ModalProps {
  isOpen: boolean;
  onClose: () => void;
  title: React.ReactNode;
  children: React.ReactNode;
  footer?: React.ReactNode;
  className?: string;
  size?: "md" | "lg" | "xl";
  headerClassName?: string;
  contentClassName?: string;
  hideHeaderBorder?: boolean;
}

export function Modal({
  isOpen,
  onClose,
  title,
  children,
  footer,
  className,
  size = "md",
  headerClassName,
  contentClassName,
  hideHeaderBorder = false,
}: ModalProps) {
  useEffect(() => {
    const handleEscape = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    if (isOpen) {
      document.body.style.overflow = "hidden";
      window.addEventListener("keydown", handleEscape);
    }
    return () => {
      document.body.style.overflow = "unset";
      window.removeEventListener("keydown", handleEscape);
    };
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#0F172A]/50 backdrop-blur-sm animate-in fade-in duration-200 font-sans"
      onClick={onClose}
    >
      <div
        className={cn(
          "bg-white rounded-3xl border border-[#E1EFE5] shadow-2xl w-full overflow-hidden animate-in zoom-in-95 duration-200 max-h-[90vh] flex flex-col font-sans",
          size === "md" ? "max-w-lg" : size === "lg" ? "max-w-2xl" : "max-w-4xl",
          className
        )}
        onClick={(e) => e.stopPropagation()}
      >
        <div
          className={cn(
            "flex items-center justify-between gap-3 px-6 py-4 bg-white shrink-0",
            !hideHeaderBorder && "border-b border-[#E1EFE5]",
            headerClassName
          )}
        >
          {typeof title === "string" ? (
            <h3 className="text-[18px] font-semibold text-[#0F172A] leading-snug truncate">{title}</h3>
          ) : (
            <div className="flex items-center flex-1 min-w-0">{title}</div>
          )}
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="w-9 h-9 rounded-xl border border-[#E1EFE5] bg-white hover:bg-[#F8FBF9] text-[#64748B] hover:text-[#0F172A] flex items-center justify-center transition-colors shadow-2xs ml-3 shrink-0 cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className={cn("px-6 py-6 overflow-y-auto scrollbar-hide text-[15px] font-normal text-[#64748B] leading-relaxed flex-1", contentClassName)}>
          {children}
        </div>

        {footer && (
          <div className="px-6 py-4 bg-white border-t border-[#E1EFE5] grid grid-cols-2 gap-3 w-full shrink-0">
            {footer}
          </div>
        )}
      </div>
    </div>
  );
}
