"use client";

import React from "react";
import { Car, Plane, Train, Bus, Navigation, Hotel } from "lucide-react";
import type { CalendarDay, DateBookingsBucket } from "./types";
import { extractDistrictName, extractVillageTownName } from "./utils";

interface CalendarDayCellProps {
  dayItem: CalendarDay;
  bucket?: DateBookingsBucket;
  isToday: boolean;
  isSelected: boolean;
  onSelect: (key: string) => void;
}

function CompactTravelIcon({ mode }: { mode?: string | null }) {
  const m = (mode || "").toLowerCase();
  const cls = "h-4.5 w-4.5 shrink-0";
  if (m.includes("flight") || m.includes("air") || m.includes("plane")) {
    return <Plane className={`${cls} text-indigo-600 dark:text-indigo-400`} aria-label="Flight" />;
  }
  if (m.includes("train")) {
    return <Train className={`${cls} text-emerald-600 dark:text-emerald-400`} aria-label="Train" />;
  }
  if (m.includes("bus")) {
    return <Bus className={`${cls} text-amber-600 dark:text-amber-400`} aria-label="Bus" />;
  }
  if (m.includes("car") || m.includes("cab") || m.includes("road") || !m) {
    return <Car className={`${cls} text-sky-600 dark:text-sky-400`} aria-label="Car" />;
  }
  return <Navigation className={`${cls} text-slate-600 dark:text-slate-300`} aria-label={mode || "Travel"} />;
}

function getStatusMeta(status?: string) {
  if (status === "COMPLETED") {
    return {
      bg: "bg-emerald-50/90 dark:bg-emerald-950/30",
      label: "Completed",
      textCls: "text-emerald-700 dark:text-emerald-300",
    };
  }
  if (status === "CONFIRMED") {
    return {
      bg: "bg-blue-50/90 dark:bg-blue-950/30",
      label: "Confirmed",
      textCls: "text-blue-700 dark:text-blue-300",
    };
  }
  if (status === "WORK_IN_PROGRESS") {
    return {
      bg: "bg-sky-50/90 dark:bg-sky-950/30",
      label: "In Progress",
      textCls: "text-sky-700 dark:text-sky-300",
    };
  }
  if (status === "ON_HOLD") {
    return {
      bg: "bg-amber-50/90 dark:bg-amber-950/30",
      label: "On Hold",
      textCls: "text-amber-700 dark:text-amber-300",
    };
  }
  return {
    bg: "bg-card",
    label: "",
    textCls: "text-muted-foreground",
  };
}

export function CalendarDayCell({
  dayItem,
  bucket,
  isToday,
  isSelected,
  onSelect,
}: CalendarDayCellProps) {
  const activeBookings = bucket?.active || [];
  const holdBookings = bucket?.hold || [];
  const primaryBooking = activeBookings[0] || holdBookings[0] || null;
  const meta = primaryBooking ? getStatusMeta(primaryBooking.status) : getStatusMeta();

  const village = primaryBooking ? extractVillageTownName(primaryBooking) : "";
  const district = primaryBooking ? extractDistrictName(primaryBooking) : "";
  const stay = primaryBooking?.stayLocation?.trim() || "";
  const session = primaryBooking?.meetingSession || "";

  return (
    <button
      type="button"
      data-date-key={dayItem.key}
      onClick={() => onSelect(dayItem.key)}
      className={`w-full h-full min-h-[118px] p-2 text-left flex flex-col items-stretch justify-start gap-1 transition-colors cursor-pointer relative border-r border-b border-slate-300 dark:border-slate-700 last:border-r-0 ${
        !dayItem.isCurrentMonth
          ? "opacity-40 bg-slate-100/70 dark:bg-slate-900/40"
          : primaryBooking
          ? meta.bg
          : "bg-card hover:bg-accent/40"
      } ${isSelected ? "ring-2 ring-primary ring-inset z-10" : ""} ${
        isToday && !isSelected ? "ring-2 ring-blue-600/70 ring-inset" : ""
      }`}
    >
      {/* Top Row: Date Number + Hold Count */}
      <div className="flex items-center justify-between gap-1 w-full min-w-0 shrink-0">
        <span
          className={`inline-flex items-center justify-center text-sm font-extrabold leading-none ${
            isToday
              ? "h-6 w-6 rounded-full bg-primary text-primary-foreground"
              : "text-slate-900 dark:text-slate-100"
          }`}
        >
          {dayItem.dayNum}
        </span>

        {holdBookings.length > 0 && (
          <span className="px-1.5 py-0.5 rounded bg-amber-500/20 text-amber-800 dark:text-amber-300 text-[10px] font-bold leading-none shrink-0">
            +{holdBookings.length}H
          </span>
        )}
      </div>

      {/* Meeting Information (1440-style clean stacked layout) */}
      {primaryBooking ? (
        <div className="flex flex-col items-start gap-0.5 w-full min-w-0">
          <CompactTravelIcon mode={primaryBooking.travelMode} />

          <span className="w-full min-w-0 text-xs font-bold text-slate-900 dark:text-white leading-tight whitespace-normal [overflow-wrap:anywhere] max-md:text-[14px] max-md:font-extrabold max-md:leading-[15px] max-md:tracking-tight">
            {village}
          </span>

          {district && (
            <span className="w-full min-w-0 text-[11px] text-slate-600 dark:text-slate-300 leading-tight whitespace-normal [overflow-wrap:anywhere]">
              {district}
            </span>
          )}

          <span className={`w-full min-w-0 text-[10px] font-bold leading-tight whitespace-normal [overflow-wrap:anywhere] ${meta.textCls}`}>
            {meta.label}
          </span>

          {session && (
            <span className="w-full min-w-0 text-[10px] font-medium text-slate-500 dark:text-slate-400 leading-tight whitespace-normal [overflow-wrap:anywhere]">
              {session}
            </span>
          )}

          {stay && (
            <div className="flex items-start gap-1 w-full min-w-0 text-[10px] text-rose-700 dark:text-rose-400 leading-tight">
              <Hotel className="h-3 w-3 shrink-0 mt-0.5" />
              <span className="min-w-0 whitespace-normal [overflow-wrap:anywhere]">{stay}</span>
            </div>
          )}
        </div>
      ) : null}
    </button>
  );
}
