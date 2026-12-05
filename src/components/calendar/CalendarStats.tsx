"use client";

import React from "react";
import { CalendarDays, CheckCircle2, Clock, Hotel, MapPin, Plane, Car, Train, ShieldCheck } from "lucide-react";
import type { CalendarMonthlyStats } from "./types";

interface CalendarStatsProps {
  monthName: string;
  stats: CalendarMonthlyStats;
}

export function CalendarStats({ monthName, stats }: CalendarStatsProps) {
  return (
    <div className="space-y-2.5">
      {/* Independent Status Counts Strip */}
      <div className="flex flex-wrap items-center gap-2 px-3 py-2.5 rounded-2xl bg-card border border-border/70 text-xs shadow-2xs">
        <span className="text-[11px] font-semibold text-muted-foreground mr-1">
          {monthName}:
        </span>
        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-sky-500/10 text-sky-700 dark:text-sky-300 font-semibold">
          <span className="h-2 w-2 rounded-full bg-sky-500" />
          Work in Progress: {stats.workInProgress}
        </span>
        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-blue-500/10 text-blue-700 dark:text-blue-300 font-semibold">
          <span className="h-2 w-2 rounded-full bg-blue-500" />
          Confirmed: {stats.confirmed}
        </span>
        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 font-semibold">
          <span className="h-2 w-2 rounded-full bg-emerald-500" />
          Completed: {stats.completed}
        </span>
        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-amber-500/10 text-amber-700 dark:text-amber-300 font-semibold">
          <span className="h-2 w-2 rounded-full bg-amber-500" />
          On Hold: {stats.onHold}
        </span>
        {stats.cancelled > 0 && (
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-rose-500/10 text-rose-600 dark:text-rose-400 font-semibold">
            <span className="h-2 w-2 rounded-full bg-rose-500" />
            Cancelled: {stats.cancelled}
          </span>
        )}
      </div>

      {/* Scheduled Travel Commitments (excludes On Hold & Cancelled) */}
      <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
        <div className="p-3 rounded-2xl bg-card border border-border/70">
          <div className="flex items-center justify-between text-muted-foreground mb-1">
            <span className="text-[11px] font-medium">Travel Days</span>
            <CalendarDays className="h-3.5 w-3.5 text-primary" />
          </div>
          <p className="text-lg font-semibold text-foreground">{stats.totalTravelDays}</p>
        </div>

        <div className="p-3 rounded-2xl bg-card border border-border/70">
          <div className="flex items-center justify-between text-muted-foreground mb-1">
            <span className="text-[11px] font-medium">Flights</span>
            <Plane className="h-3.5 w-3.5 text-indigo-500" />
          </div>
          <p className="text-lg font-semibold text-foreground">{stats.flights}</p>
        </div>

        <div className="p-3 rounded-2xl bg-card border border-border/70">
          <div className="flex items-center justify-between text-muted-foreground mb-1">
            <span className="text-[11px] font-medium">Car Rides</span>
            <Car className="h-3.5 w-3.5 text-sky-500" />
          </div>
          <p className="text-lg font-semibold text-foreground">{stats.cars}</p>
        </div>

        <div className="p-3 rounded-2xl bg-card border border-border/70">
          <div className="flex items-center justify-between text-muted-foreground mb-1">
            <span className="text-[11px] font-medium">Train / Bus</span>
            <Train className="h-3.5 w-3.5 text-emerald-500" />
          </div>
          <p className="text-lg font-semibold text-foreground">{stats.trainBus}</p>
        </div>

        <div className="p-3 rounded-2xl bg-card border border-border/70 col-span-2 sm:col-span-1">
          <div className="flex items-center justify-between text-muted-foreground mb-1">
            <span className="text-[11px] font-medium">Stay / Hotels</span>
            <Hotel className="h-3.5 w-3.5 text-rose-500" />
          </div>
          <p className="text-lg font-semibold text-foreground">{stats.stayCount}</p>
        </div>
      </div>

      {stats.citiesCount > 0 && (
        <div className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-card border border-border/60 text-xs text-muted-foreground">
          <MapPin className="h-3.5 w-3.5 text-primary shrink-0" />
          <span>Scheduled Destinations ({stats.citiesCount}):</span>
          <span className="font-semibold text-foreground truncate">
            {stats.citiesList.join(", ")}
            {stats.citiesCount > 4 ? ` +${stats.citiesCount - 4} more` : ""}
          </span>
        </div>
      )}
    </div>
  );
}
