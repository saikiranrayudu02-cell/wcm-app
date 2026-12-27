"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import { CalendarPlus, CheckCircle2, Clock, Hotel, MapPin, Phone, Plus, ShieldCheck, X } from "lucide-react";
import { AppBottomSheet } from "@/components/ui/app-primitives";
import type { CalendarBooking, DateBookingsBucket, NextTravelStop } from "./types";
import { extractDistrictName, extractMeetingDuration, extractVillageTownName } from "./utils";
import { BookingStatusBadge } from "./StatusBadge";
import { TravelModeIcon } from "./TravelModeIcon";

interface DateDetailsSheetProps {
  dateKey: string | null;
  bucket?: DateBookingsBucket;
  nextTravelMap: Map<string, NextTravelStop>;
  canEdit: boolean;
  onClose: () => void;
  onOpenAddHold: (dateKey: string) => void;
  onOpenReassignHold: (booking: CalendarBooking) => void;
  onOpenAction: (booking: CalendarBooking, type: "CONFIRM" | "CANCEL") => void;
}

export function DateDetailsSheet({
  dateKey,
  bucket,
  nextTravelMap,
  canEdit,
  onClose,
  onOpenAddHold,
  onOpenReassignHold,
  onOpenAction,
}: DateDetailsSheetProps) {
  const router = useRouter();
  const [activeTab, setActiveTab] = useState<"active" | "hold" | "cancelled">("active");

  const activeList = bucket?.active || [];
  const holdList = bucket?.hold || [];
  const cancelledList = bucket?.cancelled || [];

  const formattedDate = dateKey
    ? new Date(`${dateKey}T12:00:00+05:30`).toLocaleDateString("en-IN", {
        weekday: "long",
        day: "numeric",
        month: "long",
        year: "numeric",
      })
    : "";

  const isVerificationHold = (b: CalendarBooking) =>
    Boolean(
      b.verificationSheetId ||
        b.additionalNotes?.includes("Hold Request") ||
        b.additionalNotes?.includes("MTG:")
    );

  return (
    <AppBottomSheet
      open={!!dateKey}
      onClose={onClose}
      title={formattedDate || "Date Details"}
      subtitle={`${activeList.length} Scheduled • ${holdList.length} On Hold`}
      footer={
        canEdit && dateKey ? (
          <button
            type="button"
            onClick={() => onOpenAddHold(dateKey)}
            className="w-full h-11 rounded-xl bg-amber-500 hover:bg-amber-600 text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer"
          >
            <Plus className="h-4 w-4" />
            <span>Add Request to Hold Queue</span>
          </button>
        ) : undefined
      }
    >
      {/* Tabs */}
      <div className="flex items-center gap-1.5 border-b border-border/60 pb-2">
        <button
          type="button"
          onClick={() => setActiveTab("active")}
          className={`h-8 px-3 rounded-lg text-xs font-semibold cursor-pointer ${
            activeTab === "active"
              ? "bg-primary/10 text-primary"
              : "text-muted-foreground hover:text-foreground"
          }`}
        >
          Scheduled ({activeList.length})
        </button>
        <button
          type="button"
          onClick={() => setActiveTab("hold")}
          className={`h-8 px-3 rounded-lg text-xs font-semibold cursor-pointer ${
            activeTab === "hold"
              ? "bg-amber-500/15 text-amber-700 dark:text-amber-300"
              : "text-muted-foreground hover:text-foreground"
          }`}
        >
          On Hold ({holdList.length})
        </button>
        {cancelledList.length > 0 && (
          <button
            type="button"
            onClick={() => setActiveTab("cancelled")}
            className={`h-8 px-3 rounded-lg text-xs font-semibold cursor-pointer ${
              activeTab === "cancelled"
                ? "bg-rose-500/15 text-rose-600"
                : "text-muted-foreground hover:text-foreground"
            }`}
          >
            Cancelled ({cancelledList.length})
          </button>
        )}
      </div>

      {/* Scheduled List */}
      {activeTab === "active" && (
        <div className="space-y-3">
          {activeList.length === 0 ? (
            <div className="py-8 text-center text-xs text-muted-foreground">
              No active meetings scheduled for this date.
            </div>
          ) : (
            activeList.map((b) => {
              const duration = extractMeetingDuration(b);
              const nextStop = nextTravelMap.get(b.id);
              const village = extractVillageTownName(b);
              const district = extractDistrictName(b);
              return (
                <div
                  key={b.id}
                  className="p-3.5 rounded-2xl border border-border/70 bg-background space-y-3"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <MapPin className="h-4 w-4 text-primary shrink-0" />
                        <h4 className="text-sm font-semibold text-foreground">{village}</h4>
                        <BookingStatusBadge status={b.status} />
                      </div>
                      <p className="text-xs text-muted-foreground mt-0.5">
                        {[district, b.state || b.verificationSheet?.state].filter(Boolean).join(", ") || "Location details"}
                      </p>
                    </div>
                    <TravelModeIcon mode={b.travelMode} size="md" />
                  </div>

                  <div className="grid grid-cols-2 gap-2 text-xs p-2.5 rounded-xl bg-muted/40">
                    <div>
                      <span className="text-[10px] text-muted-foreground block">Organizer / Client</span>
                      <span className="font-semibold text-foreground">{b.clientName}</span>
                    </div>
                    <div>
                      <span className="text-[10px] text-muted-foreground block">Session & Duration</span>
                      <span className="font-semibold text-foreground">
                        {b.meetingSession || "Morning"} • {duration.numberOfDays} Day
                      </span>
                    </div>
                    {b.phoneNumber && b.phoneNumber !== "N/A" && (
                      <div>
                        <span className="text-[10px] text-muted-foreground block">Phone</span>
                        <a href={`tel:${b.phoneNumber}`} className="font-semibold text-primary inline-flex items-center gap-1">
                          <Phone className="h-3 w-3" />
                          {b.phoneNumber}
                        </a>
                      </div>
                    )}
                    {b.stayLocation && (
                      <div>
                        <span className="text-[10px] text-muted-foreground block">Stay / Hotel</span>
                        <span className="font-semibold text-rose-600 dark:text-rose-400 inline-flex items-center gap-1">
                          <Hotel className="h-3 w-3 shrink-0" />
                          {b.stayLocation}
                        </span>
                      </div>
                    )}
                  </div>

                  {nextStop && (
                    <p className="text-[11px] text-muted-foreground">
                      Next stop: <strong className="text-foreground">{nextStop.villageTown}</strong> ({nextStop.dateStr})
                    </p>
                  )}

                  {canEdit && !String(b.id).startsWith("vsheet-") && (
                    <div className="flex items-center justify-end gap-2 pt-1">
                      {b.meetingReportId && (
                        <button
                          type="button"
                          onClick={() => {
                            onClose();
                            router.push(canEdit ? `/admin/dashboard?tab=reports&reportId=${encodeURIComponent(b.meetingReportId!)}` : `/coordinator/report/${b.meetingReportId}`);
                          }}
                          className="h-9 px-3 rounded-xl border border-border bg-card hover:bg-accent text-xs font-semibold text-foreground cursor-pointer"
                        >
                          View Report
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => onOpenAction(b, "CANCEL")}
                        className="h-9 px-3 rounded-xl bg-rose-500/10 hover:bg-rose-500/20 text-rose-600 dark:text-rose-400 text-xs font-semibold cursor-pointer"
                      >
                        Cancel
                      </button>
                    </div>
                  )}
                </div>
              );
            })
          )}
        </div>
      )}

      {/* On Hold List */}
      {activeTab === "hold" && (
        <div className="space-y-3">
          {holdList.length === 0 ? (
            <div className="py-8 text-center text-xs text-muted-foreground">
              No Hold requests on this date.
            </div>
          ) : (
            holdList.map((b) => {
              const verificationHold = isVerificationHold(b);
              return (
                <div
                  key={b.id}
                  className="p-3.5 rounded-2xl border border-amber-500/30 bg-amber-500/5 space-y-2.5"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="text-sm font-semibold text-foreground">{b.clientName}</span>
                        <BookingStatusBadge status="ON_HOLD" holdPriority={b.holdPriority} />
                      </div>
                      <p className="text-xs text-muted-foreground mt-0.5">
                        {extractVillageTownName(b)} {extractDistrictName(b) ? `• ${extractDistrictName(b)}` : ""} • {b.meetingSession || "Morning"}
                      </p>
                      {b.additionalNotes && (
                        <p className="text-[11px] text-muted-foreground mt-1">{b.additionalNotes}</p>
                      )}
                    </div>
                    <TravelModeIcon mode={b.travelMode} size="md" />
                  </div>

                  {canEdit && (
                    <div className="flex flex-wrap items-center justify-end gap-2 pt-1">
                      <button
                        type="button"
                        onClick={() => onOpenReassignHold(b)}
                        className="h-9 px-3 rounded-xl bg-primary text-primary-foreground hover:bg-primary/90 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                      >
                        <CalendarPlus className="h-3.5 w-3.5" />
                        <span>Assign Available Date</span>
                      </button>

                      {/* Preserve legitimate manual booking confirmation ONLY for non-verification holds */}
                      {!verificationHold && activeList.length === 0 && (
                        <button
                          type="button"
                          onClick={() => onOpenAction(b, "CONFIRM")}
                          className="h-9 px-3 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                        >
                          <CheckCircle2 className="h-3.5 w-3.5" />
                          <span>Confirm</span>
                        </button>
                      )}

                      <button
                        type="button"
                        onClick={() => onOpenAction(b, "CANCEL")}
                        className="h-9 px-3 rounded-xl bg-rose-500/10 hover:bg-rose-500/20 text-rose-600 dark:text-rose-400 text-xs font-semibold cursor-pointer"
                      >
                        Cancel
                      </button>
                    </div>
                  )}
                </div>
              );
            })
          )}
        </div>
      )}

      {/* Cancelled List */}
      {activeTab === "cancelled" && (
        <div className="space-y-2.5">
          {cancelledList.map((b) => (
            <div key={b.id} className="p-3 rounded-xl border border-border/60 bg-muted/30 space-y-1 text-xs">
              <div className="flex items-center justify-between gap-2">
                <span className="font-semibold text-foreground line-through">{b.clientName}</span>
                <BookingStatusBadge status="CANCELLED" />
              </div>
              <p className="text-muted-foreground">
                {extractVillageTownName(b)} • {b.meetingSession || "Morning"}
              </p>
              {(b.cancelledReason || b.cancellationReason) && (
                <p className="text-[11px] text-rose-500">
                  Reason: {b.cancelledReason || b.cancellationReason}
                </p>
              )}
            </div>
          ))}
        </div>
      )}
    </AppBottomSheet>
  );
}
