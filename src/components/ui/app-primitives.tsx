"use client";

import React, { useEffect, useRef } from "react";
import { createPortal } from "react-dom";
import { X } from "lucide-react";

/**
 * Page actions wrap below long titles on narrow screens.
 */
export function AppPageHeader({
  title,
  subtitle,
  icon,
  actions,
}: {
  title: string;
  subtitle?: string;
  icon?: React.ReactNode;
  actions?: React.ReactNode;
}) {
  return (
    <div className="page-heading flex items-center justify-between gap-3 pb-2 border-b border-border/60">
      <div className="flex items-center gap-2.5 min-w-0">
        {icon && (
          <div className="h-9 w-9 rounded-xl bg-primary/10 text-primary flex items-center justify-center shrink-0">
            {icon}
          </div>
        )}
        <div className="min-w-0">
          <h1 className="text-base sm:text-lg font-semibold text-foreground tracking-tight truncate">
            {title}
          </h1>
          {subtitle && (
            <p className="text-xs text-muted-foreground truncate">{subtitle}</p>
          )}
        </div>
      </div>
      {actions && <div className="flex items-center gap-2 shrink-0">{actions}</div>}
    </div>
  );
}

/**
 * Native-style Bottom Sheet on mobile (< md), centered modal dialog on md+.
 */
export function AppBottomSheet({
  open,
  onClose,
  title,
  subtitle,
  children,
  footer,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  subtitle?: string;
  children: React.ReactNode;
  footer?: React.ReactNode;
}) {
  const dialogRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!open) return;
    const prevFocus = document.activeElement as HTMLElement | null;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    // Move focus into the dialog for keyboard & screen-reader accessibility
    requestAnimationFrame(() => {
      dialogRef.current?.focus();
    });

    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("keydown", onKey);
      document.body.style.overflow = prevOverflow;
      if (prevFocus && typeof prevFocus.focus === "function") {
        prevFocus.focus();
      }
    };
  }, [open, onClose]);

  if (!open || typeof document === "undefined") return null;

  return createPortal(
    <div className="fixed inset-0 z-[70] flex items-end md:items-center justify-center">
      <div
        className="fixed inset-0 bg-black/50 backdrop-blur-[2px]"
        onClick={onClose}
        aria-hidden="true"
      />
      <div
        ref={dialogRef}
        tabIndex={-1}
        role="dialog"
        aria-modal="true"
        aria-label={title}
        className="app-sheet relative z-10 w-full md:max-w-lg max-h-[88dvh] flex flex-col bg-card text-card-foreground border-t md:border border-border rounded-t-3xl md:rounded-2xl shadow-2xl overflow-hidden pb-[var(--sab)] focus:outline-none"
      >
        {/* Mobile drag handle */}
        <div className="flex justify-center pt-2.5 pb-1 md:hidden shrink-0">
          <span className="h-1 w-10 rounded-full bg-muted-foreground/30" />
        </div>

        {/* Header */}
        <div className="flex items-center justify-between gap-3 px-4 py-3 border-b border-border/60 shrink-0">
          <div className="min-w-0">
            <h2 className="text-sm sm:text-base font-semibold text-foreground truncate">
              {title}
            </h2>
            {subtitle && (
              <p className="text-xs text-muted-foreground truncate mt-0.5">{subtitle}</p>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="h-9 w-9 rounded-xl flex items-center justify-center text-muted-foreground hover:text-foreground hover:bg-accent transition-colors cursor-pointer shrink-0"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Scrollable body */}
        <div className="flex-1 overflow-y-auto overscroll-contain p-4 space-y-4">{children}</div>

        {/* Optional sticky footer */}
        {footer && (
          <div className="px-4 py-3 border-t border-border/60 bg-card shrink-0">
            {footer}
          </div>
        )}
      </div>
    </div>,
    document.body
  );
}

/**
 * Clean segmented control that never clips labels on narrow viewports.
 */
export function AppSegmentedTabs<T extends string>({
  tabs,
  value,
  onChange,
}: {
  tabs: { id: T; label: string; count?: number; icon?: React.ReactNode }[];
  value: T;
  onChange: (id: T) => void;
}) {
  const strip = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = strip.current;
    const current = el?.querySelector("button[aria-pressed=true]");
    if (!el || !current || !window.matchMedia("(width < 48rem)").matches) return;
    const bounds = el.getBoundingClientRect();
    const tab = current.getBoundingClientRect();
    const offset = Math.max(0, tab.right - bounds.right) + Math.min(0, tab.left - bounds.left);
    if (offset) el.scrollBy({ left: offset, behavior: "auto" });
  }, [value]);

  return (
    <div ref={strip} className="app-tabs w-full sm:w-fit max-w-full overflow-x-auto no-scrollbar">
      <div className="inline-flex items-center p-1 rounded-xl bg-muted/70 border border-border/60 gap-0.5 sm:gap-1 min-w-max">
        {tabs.map((t) => {
          const active = t.id === value;
          return (
            <button
              key={t.id}
              aria-pressed={active}
              type="button"
              onClick={() => onChange(t.id)}
              className={`inline-flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap transition-colors cursor-pointer min-h-8 shrink-0 ${
                active
                  ? "bg-background text-foreground shadow-xs font-semibold"
                  : "text-muted-foreground hover:text-foreground"
              }`}
            >
              {t.icon}
              <span>{t.label}</span>
              {t.count !== undefined && (
                <span
                  className={`px-1.5 py-0.2 rounded-full text-[10px] font-semibold ${
                    active ? "bg-primary/10 text-primary" : "bg-muted text-muted-foreground"
                  }`}
                >
                  {t.count}
                </span>
              )}
            </button>
          );
        })}
      </div>
    </div>
  );
}
