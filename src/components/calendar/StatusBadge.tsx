"use client";

import React from "react";

export function BookingStatusBadge({
  status,
  holdPriority,
}: {
  status: string;
  holdPriority?: number | null;
}) {
  if (status === "COMPLETED") {
    return (
      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border border-emerald-500/30 whitespace-nowrap">
        <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
        Completed
      </span>
    );
  }
  if (status === "CONFIRMED") {
    return (
      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold bg-blue-500/15 text-blue-700 dark:text-blue-300 border border-blue-500/30 whitespace-nowrap">
        <span className="h-1.5 w-1.5 rounded-full bg-blue-500" />
        Confirmed
      </span>
    );
  }
  if (status === "WORK_IN_PROGRESS") {
    return (
      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold bg-sky-500/15 text-sky-700 dark:text-sky-300 border border-sky-500/30 whitespace-nowrap">
        <span className="h-1.5 w-1.5 rounded-full bg-sky-500" />
        Work in Progress
      </span>
    );
  }
  if (status === "ON_HOLD") {
    return (
      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold bg-amber-500/15 text-amber-700 dark:text-amber-300 border border-amber-500/30 whitespace-nowrap">
        <span className="h-1.5 w-1.5 rounded-full bg-amber-500" />
        {holdPriority ? `On Hold #${holdPriority}` : "On Hold"}
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold bg-rose-500/10 text-rose-600 dark:text-rose-400 border border-rose-500/20 whitespace-nowrap">
      <span className="h-1.5 w-1.5 rounded-full bg-rose-500" />
      Cancelled
    </span>
  );
}
