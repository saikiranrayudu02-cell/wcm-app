"use client";

import React from "react";
import { Car, Plane, Train, Bus, Navigation } from "lucide-react";

interface TravelModeIconProps {
  mode?: string | null;
  size?: "sm" | "md" | "lg" | "xl";
}

export function TravelModeIcon({ mode, size = "md" }: TravelModeIconProps) {
  const m = (mode || "").toLowerCase();
  const dims =
    size === "sm"
      ? "h-4 w-4"
      : size === "md"
      ? "h-5 w-5"
      : size === "lg"
      ? "h-6 w-6"
      : "h-7 w-7";

  const boxDims =
    size === "sm"
      ? "h-6 w-6 rounded-md"
      : size === "md"
      ? "h-8 w-8 rounded-lg"
      : size === "lg"
      ? "h-9 w-9 rounded-xl"
      : "h-10 w-10 rounded-xl";

  if (m.includes("flight") || m.includes("air") || m.includes("plane")) {
    return (
      <span
        className={`inline-flex items-center justify-center shrink-0 bg-indigo-500/15 text-indigo-600 dark:text-indigo-400 border border-indigo-500/25 ${boxDims}`}
        title="Flight"
      >
        <Plane className={dims} />
      </span>
    );
  }
  if (m.includes("train")) {
    return (
      <span
        className={`inline-flex items-center justify-center shrink-0 bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 border border-emerald-500/25 ${boxDims}`}
        title="Train"
      >
        <Train className={dims} />
      </span>
    );
  }
  if (m.includes("bus")) {
    return (
      <span
        className={`inline-flex items-center justify-center shrink-0 bg-amber-500/15 text-amber-600 dark:text-amber-400 border border-amber-500/25 ${boxDims}`}
        title="Bus"
      >
        <Bus className={dims} />
      </span>
    );
  }
  if (m.includes("car") || m.includes("cab") || m.includes("road") || !m) {
    return (
      <span
        className={`inline-flex items-center justify-center shrink-0 bg-sky-500/15 text-sky-600 dark:text-sky-400 border border-sky-500/25 ${boxDims}`}
        title="Car"
      >
        <Car className={dims} />
      </span>
    );
  }
  return (
    <span
      className={`inline-flex items-center justify-center shrink-0 bg-slate-500/15 text-slate-600 dark:text-slate-300 border border-slate-500/25 ${boxDims}`}
      title={mode || "Travel"}
    >
      <Navigation className={dims} />
    </span>
  );
}
