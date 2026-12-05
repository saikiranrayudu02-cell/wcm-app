"use client";

import React, { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { AlertCircle, CheckCircle2 } from "lucide-react";
import { toast } from "sonner";
import type { CalendarBooking } from "./types";

interface BookingActionDialogProps {
  booking: CalendarBooking | null;
  actionType: "CONFIRM" | "CANCEL" | null;
  onClose: () => void;
  onCompleted: () => Promise<void> | void;
}

export function BookingActionDialog({
  booking,
  actionType,
  onClose,
  onCompleted,
}: BookingActionDialogProps) {
  const [reason, setReason] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const dialogRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!booking || !actionType) return;
    setReason("");
    const prevFocus = document.activeElement as HTMLElement | null;
    requestAnimationFrame(() => dialogRef.current?.focus());

    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !submitting) onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("keydown", onKey);
      if (prevFocus && typeof prevFocus.focus === "function") prevFocus.focus();
    };
  }, [booking, actionType, submitting, onClose]);

  if (!booking || !actionType || typeof document === "undefined") return null;

  const execute = async () => {
    setSubmitting(true);
    try {
      const res = await fetch(`/api/admin/bookings/${booking.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: actionType,
          reason: reason.trim() || undefined,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        toast.error(data.error || `Failed to ${actionType.toLowerCase()} booking`);
        return;
      }
      toast.success(
        actionType === "CONFIRM" ? "Manual booking confirmed" : "Booking cancelled"
      );
      await onCompleted();
      onClose();
    } catch {
      toast.error("Network error updating booking");
    } finally {
      setSubmitting(false);
    }
  };

  return createPortal(
    <div className="fixed inset-0 z-[var(--z-dialog,80)] bg-black/60 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4">
      <div className="fixed inset-0" onClick={() => !submitting && onClose()} aria-hidden="true" />
      <div
        ref={dialogRef}
        tabIndex={-1}
        role="dialog"
        aria-modal="true"
        className="relative z-10 bg-card text-foreground rounded-t-3xl sm:rounded-3xl border-t sm:border border-border shadow-2xl max-w-md w-full p-5 pb-[max(1.25rem,var(--sab))] sm:pb-5 space-y-4 focus:outline-none"
      >
        <div className="flex items-center gap-3">
          <div
            className={`p-2.5 rounded-2xl ${
              actionType === "CONFIRM"
                ? "bg-emerald-500/10 text-emerald-500"
                : "bg-rose-500/10 text-rose-500"
            }`}
          >
            {actionType === "CONFIRM" ? (
              <CheckCircle2 className="h-5 w-5" />
            ) : (
              <AlertCircle className="h-5 w-5" />
            )}
          </div>
          <div>
            <h3 className="text-base font-semibold text-foreground">
              {actionType === "CONFIRM" ? "Confirm Manual Booking" : "Cancel Meeting Booking"}
            </h3>
            <p className="text-xs text-muted-foreground">
              {actionType === "CONFIRM"
                ? `Promote "${booking.clientName}" to Confirmed for ${booking.meetingDateStr}?`
                : `Cancel booking for "${booking.clientName}" on ${booking.meetingDateStr}?`}
            </p>
          </div>
        </div>

        {actionType === "CANCEL" && (
          <div className="space-y-1">
            <label className="text-xs font-medium text-muted-foreground">
              Cancellation Reason (Optional)
            </label>
            <input
              type="text"
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder="e.g. Client requested postponement"
              className="w-full h-11 px-3 text-sm rounded-xl border border-border bg-background text-foreground"
            />
          </div>
        )}

        <div className="flex items-center justify-end gap-2.5 pt-2">
          <button
            type="button"
            disabled={submitting}
            onClick={onClose}
            className="h-11 px-4 rounded-xl border border-border hover:bg-accent text-foreground text-xs font-semibold cursor-pointer"
          >
            Back
          </button>
          <button
            type="button"
            disabled={submitting}
            onClick={execute}
            className={`h-11 px-5 rounded-xl text-white font-semibold text-xs cursor-pointer disabled:opacity-50 ${
              actionType === "CONFIRM"
                ? "bg-emerald-600 hover:bg-emerald-700"
                : "bg-rose-600 hover:bg-rose-700"
            }`}
          >
            {submitting
              ? "Processing..."
              : actionType === "CONFIRM"
              ? "Yes, Confirm"
              : "Yes, Cancel"}
          </button>
        </div>
      </div>
    </div>,
    document.body
  );
}
