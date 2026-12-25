"use client";

import React, { useEffect } from "react";
import { X } from "lucide-react";

interface BottomSheetProps {
  open: boolean;
  onClose: () => void;
  title?: React.ReactNode;
  subtitle?: React.ReactNode;
  children: React.ReactNode;
  footer?: React.ReactNode;
  maxWidthClass?: string;
}

export function BottomSheet({
  open,
  onClose,
  title,
  subtitle,
  children,
  footer,
  maxWidthClass = "sm:max-w-xl",
}: BottomSheetProps) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    document.addEventListener("keydown", onKey);
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = prevOverflow;
    };
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center sm:p-4"
      role="dialog"
      aria-modal="true"
    >
      <div
        className="fixed inset-0 bg-black/60 backdrop-blur-xs animate-fadeIn"
        onClick={onClose}
      />
      <div
        className={`app-sheet relative z-10 w-full ${maxWidthClass} bg-card text-card-foreground border-t sm:border border-border rounded-t-3xl sm:rounded-2xl shadow-2xl flex flex-col max-h-[92dvh] sm:max-h-[88dvh] animate-sheetSlideUp sm:animate-modal overflow-hidden`}
      >
        <div className="sm:hidden pt-2.5 pb-1 flex justify-center shrink-0">
          <div className="h-1.5 w-11 rounded-full bg-border-elevated" />
        </div>

        {(title || subtitle) && (
          <div className="flex items-start justify-between gap-3 px-4 sm:px-6 py-3 sm:py-4 border-b border-border shrink-0">
            <div className="min-w-0 flex-1">
              {title && (
                <div className="text-base sm:text-lg font-bold text-foreground truncate">
                  {title}
                </div>
              )}
              {subtitle && (
                <div className="text-xs text-muted-foreground mt-0.5">
                  {subtitle}
                </div>
              )}
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close"
              className="p-2 -mr-1 rounded-xl text-muted-foreground hover:text-foreground hover:bg-accent active:scale-95 transition-all cursor-pointer shrink-0 min-h-10 min-w-10 flex items-center justify-center"
            >
              <X className="h-4.5 w-4.5" />
            </button>
          </div>
        )}

        <div className="flex-1 overflow-y-auto overscroll-contain scroll-touch px-4 sm:px-6 py-4">
          {children}
        </div>

        {footer && (
          <div className="px-4 sm:px-6 py-3 border-t border-border bg-card/95 backdrop-blur-xs pb-[max(0.75rem,var(--sab))] sm:pb-3 shrink-0">
            {footer}
          </div>
        )}
      </div>
    </div>
  );
}
