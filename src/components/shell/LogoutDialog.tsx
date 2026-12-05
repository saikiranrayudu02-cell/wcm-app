"use client";

import React, { useEffect, useRef } from "react";
import { createPortal } from "react-dom";
import { LogOut } from "lucide-react";
import { translate } from "@/lib/translations";

interface LogoutDialogProps {
  open: boolean;
  isLoggingOut: boolean;
  language: string;
  onCancel: () => void;
  onConfirm: () => void;
}

export function LogoutDialog({
  open,
  isLoggingOut,
  language,
  onCancel,
  onConfirm,
}: LogoutDialogProps) {
  const dialogRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!open) return;
    const prevFocus = document.activeElement as HTMLElement | null;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    requestAnimationFrame(() => dialogRef.current?.focus());

    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !isLoggingOut) onCancel();
    };
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("keydown", onKey);
      document.body.style.overflow = prevOverflow;
      if (prevFocus && typeof prevFocus.focus === "function") prevFocus.focus();
    };
  }, [open, isLoggingOut, onCancel]);

  if (!open || typeof document === "undefined") return null;

  return createPortal(
    <div className="fixed inset-0 z-[var(--z-dialog,80)] flex items-center justify-center p-4">
      <div
        className="fixed inset-0 bg-black/70 backdrop-blur-xs"
        onClick={() => !isLoggingOut && onCancel()}
        aria-hidden="true"
      />
      <div
        ref={dialogRef}
        tabIndex={-1}
        role="dialog"
        aria-modal="true"
        aria-labelledby="logout-title"
        className="relative z-10 w-full max-w-sm rounded-2xl bg-card border border-border shadow-2xl p-6 text-center focus:outline-none"
      >
        <div className="h-12 w-12 rounded-xl bg-red-500/10 border border-red-500/20 text-red-500 flex items-center justify-center mx-auto mb-4">
          <LogOut className="h-6 w-6" />
        </div>
        <h3 id="logout-title" className="text-base font-bold text-foreground text-center mb-1.5">
          {translate("Logout", language as any)}
        </h3>
        <p className="text-xs text-muted-foreground leading-relaxed text-center mb-6">
          {language === "te"
            ? "మీరు ఖచ్చితంగా లాగ్ అవుట్ చేయాలనుకుంటున్నారా? నివేదికలను యాక్సెస్ చేయడానికి మీరు మళ్లీ సైన్ ఇన్ చేయాలి."
            : language === "hi"
            ? "क्या आप निश्चित रूप से लॉग आउट करना चाहते हैं? रिपोर्ट्स तक पहुंचने के लिए आपको फिर से साइन इन करना होगा।"
            : "Are you sure you want to sign out? You will need to log in again to access reports, forms, and ministry tools."}
        </p>
        <div className="grid grid-cols-2 gap-3">
          <button
            type="button"
            disabled={isLoggingOut}
            onClick={onCancel}
            className="w-full min-h-11 px-3 rounded-xl border border-border bg-card hover:bg-accent text-foreground text-xs font-semibold transition-colors cursor-pointer disabled:opacity-50"
          >
            {translate("Cancel", language as any) || "Cancel"}
          </button>
          <button
            type="button"
            disabled={isLoggingOut}
            onClick={onConfirm}
            className="w-full min-h-11 px-3 rounded-xl bg-red-600 hover:bg-red-700 text-white text-xs font-semibold transition-colors cursor-pointer shadow-xs flex items-center justify-center gap-1.5 disabled:opacity-50"
          >
            {isLoggingOut ? (
              <>
                <div className="h-3.5 w-3.5 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                <span>Signing out...</span>
              </>
            ) : (
              <>
                <LogOut className="h-3.5 w-3.5" />
                <span>{translate("Logout", language as any) || "Sign Out"}</span>
              </>
            )}
          </button>
        </div>
      </div>
    </div>,
    document.body
  );
}
