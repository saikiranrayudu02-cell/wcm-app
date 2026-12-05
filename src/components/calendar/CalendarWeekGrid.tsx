"use client";

import React from "react";
import { Hotel } from "lucide-react";
import type { CalendarDay, DateBookingsBucket } from "./types";
import { WEEKDAYS, extractDistrictName, extractVillageTownName } from "./utils";
import { BookingStatusBadge } from "./StatusBadge";
import { TravelModeIcon } from "./TravelModeIcon";

interface CalendarWeekGridProps {
  weekDays: CalendarDay[];
  dateBookingsMap: Map<string, DateBookingsBucket>;
  todayKey: string;
  selectedDateKey: string | null;
  onSelectDate: (key: string) => void;
}

/**
 * Expanded square-based Week View for narrow mobile screens and desktop:
 * keeps equal square tiles on mobile (2-col / 3-col / 7-col responsive square grid)
 * with full readable meeting details (village, district, transport, session, status, hold count).
 */
export function CalendarWeekGrid({
  weekDays,
  dateBookingsMap,
  todayKey,
  selectedDateKey,
  onSelectDate,
}: CalendarWeekGridProps) {
  return (
    <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-2.5">
      {weekDays.map((dayItem) => {
        const bucket = dateBookingsMap.get(dayItem.key);
        const active = bucket?.active || [];
        const hold = bucket?.hold || [];
        const primary = active[0] || hold[0] || null;
        const isToday = dayItem.key === todayKey;
        const isSelected = dayItem.key === selectedDateKey;
        const dayLabel = WEEKDAYS[dayItem.date.getDay()];

        return (
          <button
            key={dayItem.key}
            type="button"
            onClick={() => onSelectDate(dayItem.key)}
            className={`aspect-square p-3 rounded-2xl border text-left flex flex-col justify-between transition-colors cursor-pointer bg-card ${
              isSelected
                ? "border-primary ring-2 ring-primary/30"
                : isToday
                ? "border-primary/60"
                : "border-border/70 hover:bg-accent/40"
            }`}
          >
            <div className="flex items-start justify-between gap-1 w-full">
              <div>
                <span className="text-[11px] font-medium text-muted-foreground block">
                  {dayLabel}
                </span>
                <span
                  className={`inline-flex items-center justify-center text-base font-bold ${
                    isToday
                      ? "h-7 w-7 rounded-full bg-primary text-primary-foreground mt-0.5"
                      : "text-foreground"
                  }`}
                >
                  {dayItem.dayNum}
                </span>
              </div>
              {hold.length > 0 && (
                <span className="px-1.5 py-0.5 rounded-full bg-amber-500/20 text-amber-700 dark:text-amber-300 text-[10px] font-bold">
                  +{hold.length} Hold
                </span>
              )}
            </div>

            {primary ? (
              <div className="space-y-1.5 min-w-0 w-full mt-auto">
                <div className="flex items-center justify-between gap-1.5">
                  <BookingStatusBadge status={primary.status} holdPriority={primary.holdPriority} />
                  <TravelModeIcon mode={primary.travelMode} size="md" />
                </div>
                <div className="min-w-0">
                  <p className="text-xs font-semibold text-foreground truncate">
                    {extractVillageTownName(primary)}
                  </p>
                  <p className="text-[11px] text-muted-foreground truncate">
                    {[extractDistrictName(primary), primary.meetingSession].filter(Boolean).join(" • ")}
                  </p>
                </div>
                {primary.stayLocation && (
                  <p className="text-[10px] text-rose-600 dark:text-rose-400 flex items-center gap-1 truncate">
                    <Hotel className="h-3 w-3 shrink-0" />
                    <span className="truncate">{primary.stayLocation}</span>
                  </p>
                )}
              </div>
            ) : (
              <span className="text-xs text-muted-foreground/50 mt-auto">Available</span>
            )}
          </button>
        );
      })}
    </div>
  );
}
