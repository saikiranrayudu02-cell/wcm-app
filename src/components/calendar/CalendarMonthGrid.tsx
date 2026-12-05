"use client";

import React, { useEffect, useRef, useState } from "react";
import type { CalendarDay, DateBookingsBucket } from "./types";
import { WEEKDAYS } from "./utils";
import { CalendarDayCell } from "./CalendarDayCell";

interface CalendarMonthGridProps {
  calendarDays: CalendarDay[];
  dateBookingsMap: Map<string, DateBookingsBucket>;
  todayKey: string;
  selectedDateKey: string | null;
  mobileSelectedDateKey: string;
  onSelectDate: (key: string) => void;
}

const REFERENCE_GRID_WIDTH = 760;

export function CalendarMonthGrid({
  calendarDays,
  dateBookingsMap,
  todayKey,
  selectedDateKey,
  mobileSelectedDateKey,
  onSelectDate,
}: CalendarMonthGridProps) {
  const activeKey = selectedDateKey || mobileSelectedDateKey;
  const outerRef = useRef<HTMLDivElement | null>(null);
  const innerRef = useRef<HTMLDivElement | null>(null);
  const [scale, setScale] = useState(1);
  const [scaledHeight, setScaledHeight] = useState<number | undefined>(undefined);

  useEffect(() => {
    const updateScale = () => {
      const outer = outerRef.current;
      const inner = innerRef.current;
      if (!outer || !inner) return;
      const availableW = outer.clientWidth;
      if (availableW > 0 && availableW < REFERENCE_GRID_WIDTH) {
        const s = availableW / REFERENCE_GRID_WIDTH;
        setScale(s);
        setScaledHeight(Math.ceil(inner.offsetHeight * s));
      } else {
        setScale(1);
        setScaledHeight(undefined);
      }
    };

    updateScale();
    const ro = new ResizeObserver(updateScale);
    if (outerRef.current) ro.observe(outerRef.current);
    if (innerRef.current) ro.observe(innerRef.current);
    window.addEventListener("resize", updateScale);
    return () => {
      ro.disconnect();
      window.removeEventListener("resize", updateScale);
    };
  }, [calendarDays.length]);

  const isScaled = scale < 1;

  return (
    <div
      ref={outerRef}
      className="w-full lg:max-w-[920px] mx-auto overflow-hidden"
      style={isScaled && scaledHeight ? { height: `${scaledHeight}px` } : undefined}
    >
      <div
        ref={innerRef}
        className="rounded-xl border border-slate-300 dark:border-slate-700 bg-card overflow-hidden shadow-xs"
        style={
          isScaled
            ? {
                width: `${REFERENCE_GRID_WIDTH}px`,
                transform: `scale(${scale})`,
                transformOrigin: "top left",
              }
            : { width: "100%" }
        }
      >
        {/* Dark Navy Weekday Header Bar */}
        <div className="grid grid-cols-7 bg-[#0f172a] dark:bg-[#090d16] text-white border-b border-slate-700">
          {WEEKDAYS.map((day) => (
            <div
              key={day}
              className="py-2 text-center text-xs font-bold tracking-wide uppercase border-r border-slate-700/70 last:border-r-0"
            >
              {day}
            </div>
          ))}
        </div>

        {/* Equal-width 7-column monthly grid */}
        <div className="grid grid-cols-7">
          {calendarDays.map((dayItem) => (
            <CalendarDayCell
              key={dayItem.key}
              dayItem={dayItem}
              bucket={dateBookingsMap.get(dayItem.key)}
              isToday={dayItem.key === todayKey}
              isSelected={dayItem.key === activeKey}
              onSelect={onSelectDate}
            />
          ))}
        </div>
      </div>
    </div>
  );
}
