"use client";

import React from "react";
import { Calendar as CalendarIcon, Hotel, MapPin } from "lucide-react";
import type { CalendarBooking } from "./types";
import { extractDistrictName, extractVillageTownName } from "./utils";
import { BookingStatusBadge } from "./StatusBadge";
import { TravelModeIcon } from "./TravelModeIcon";

interface CalendarAgendaProps {
  bookings: CalendarBooking[];
  monthName: string;
  onSelectDate: (key: string) => void;
}

export function CalendarAgenda({
  bookings,
  monthName,
  onSelectDate,
}: CalendarAgendaProps) {
  const sorted = [...bookings].sort((a, b) =>
    (a.meetingDateStr || "").localeCompare(b.meetingDateStr || "")
  );

  if (sorted.length === 0) {
    return (
      <div className="rounded-2xl border border-border/70 bg-card p-10 text-center space-y-2">
        <CalendarIcon className="h-8 w-8 text-muted-foreground/40 mx-auto" />
        <p className="text-sm font-semibold text-foreground">No meetings in {monthName}</p>
        <p className="text-xs text-muted-foreground">Try clearing active filters or switching months.</p>
      </div>
    );
  }

  return (
    <div className="rounded-2xl border border-border/70 bg-card divide-y divide-border/60 overflow-hidden">
      {sorted.map((b) => (
        <button
          key={b.id}
          type="button"
          onClick={() => onSelectDate(b.meetingDateStr)}
          className="w-full p-3.5 sm:p-4 flex items-center justify-between gap-3 text-left hover:bg-accent/40 transition-colors cursor-pointer"
        >
          <div className="flex items-center gap-3 min-w-0 flex-1">
            <TravelModeIcon mode={b.travelMode} size="lg" />
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-2 flex-wrap">
                <span className="text-xs font-mono font-semibold text-primary">
                  {b.meetingDateStr}
                </span>
                <BookingStatusBadge status={b.status} holdPriority={b.holdPriority} />
              </div>
              <p className="text-sm font-semibold text-foreground truncate mt-0.5">
                {extractVillageTownName(b)}
              </p>
              <p className="text-xs text-muted-foreground truncate">
                {[extractDistrictName(b), b.meetingSession, b.clientName].filter(Boolean).join(" • ")}
              </p>
              {b.stayLocation && (
                <p className="text-[11px] text-rose-600 dark:text-rose-400 flex items-center gap-1 mt-0.5 truncate">
                  <Hotel className="h-3 w-3 shrink-0" />
                  <span className="truncate">{b.stayLocation}</span>
                </p>
              )}
            </div>
          </div>
        </button>
      ))}
    </div>
  );
}
