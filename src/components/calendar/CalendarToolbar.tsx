"use client";

import React from "react";
import { ChevronLeft, ChevronRight, Filter, Plus, Search } from "lucide-react";
import type { CalendarMonthlyStats, CalendarViewMode } from "./types";

interface CalendarToolbarProps {
  monthLabel: string;
  onPrev: () => void;
  onNext: () => void;
  onToday: () => void;
  viewMode: CalendarViewMode;
  onViewModeChange: (m: CalendarViewMode) => void;
  statusFilter: string;
  onStatusFilterChange: (s: string) => void;
  sessionFilter: string;
  onSessionFilterChange: (s: string) => void;
  selectedState: string;
  onStateChange: (s: string) => void;
  selectedDistrict: string;
  onDistrictChange: (d: string) => void;
  availableStates: { id: string; name: string }[];
  availableDistricts: string[];
  searchQuery: string;
  onSearchChange: (q: string) => void;
  stats: CalendarMonthlyStats;
  canEdit: boolean;
  onOpenAddHold: () => void;
  onRefresh: () => void;
  refreshing: boolean;
  showMobileFilters: boolean;
  onToggleMobileFilters: () => void;
}

export function CalendarToolbar({
  monthLabel,
  onPrev,
  onNext,
  onToday,
  viewMode,
  onViewModeChange,
  statusFilter,
  onStatusFilterChange,
  sessionFilter,
  onSessionFilterChange,
  selectedState,
  onStateChange,
  selectedDistrict,
  onDistrictChange,
  availableStates,
  availableDistricts,
  searchQuery,
  onSearchChange,
  stats,
  canEdit,
  onOpenAddHold,
  onRefresh,
  refreshing,
  showMobileFilters,
  onToggleMobileFilters,
}: CalendarToolbarProps) {
  const statusOptions = [
    { id: "ALL", label: "All" },
    { id: "WORK_IN_PROGRESS", label: `Work in Progress (${stats.workInProgress})` },
    { id: "CONFIRMED", label: `Confirmed (${stats.confirmed})` },
    { id: "COMPLETED", label: `Completed (${stats.completed})` },
    { id: "ON_HOLD", label: `On Hold (${stats.onHold})` },
    { id: "CANCELLED", label: `Cancelled (${stats.cancelled})` },
  ];

  return (
    <div className="p-2 sm:p-3 rounded-xl bg-card border border-border/70 shadow-2xs space-y-2">
      {/* Compact Single-Cluster Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-1.5">
        <div className="flex items-center gap-1.5">
          <div className="inline-flex items-center rounded-lg border border-border bg-background p-0.5">
            <button
              type="button"
              onClick={onPrev}
              aria-label="Previous Month"
              className="h-7 w-7 rounded flex items-center justify-center text-muted-foreground hover:text-foreground hover:bg-accent cursor-pointer"
            >
              <ChevronLeft className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={onToday}
              className="h-7 px-2 rounded text-[11px] font-semibold text-foreground hover:bg-accent cursor-pointer"
            >
              Today
            </button>
            <button
              type="button"
              onClick={onNext}
              aria-label="Next Month"
              className="h-7 w-7 rounded flex items-center justify-center text-muted-foreground hover:text-foreground hover:bg-accent cursor-pointer"
            >
              <ChevronRight className="h-3.5 w-3.5" />
            </button>
          </div>
          <h2 className="text-xs sm:text-sm font-bold text-foreground whitespace-nowrap">
            {monthLabel}
          </h2>
        </div>

        <div className="flex items-center gap-1.5">
          <div className="inline-flex items-center rounded-lg bg-muted/70 border border-border/60 p-0.5">
            {(["month", "week", "agenda"] as const).map((m) => (
              <button
                key={m}
                type="button"
                onClick={() => onViewModeChange(m)}
                className={`h-7 px-2 sm:px-2.5 rounded text-[11px] font-medium capitalize transition-colors cursor-pointer ${
                  viewMode === m
                    ? "bg-primary text-primary-foreground shadow-2xs font-semibold"
                    : "text-muted-foreground hover:text-foreground"
                }`}
              >
                {m}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={onToggleMobileFilters}
            aria-label="Toggle Filters"
            className="sm:hidden h-8 w-8 rounded-lg border border-border bg-background text-foreground flex items-center justify-center cursor-pointer"
          >
            <Filter className="h-3.5 w-3.5 text-primary" />
          </button>

          {canEdit && (
            <button
              type="button"
              onClick={onOpenAddHold}
              className="h-8 px-2.5 rounded-lg bg-amber-500 hover:bg-amber-600 text-white text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer shadow-2xs"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>Hold</span>
            </button>
          )}
        </div>
      </div>

      {/* Expandable Filter Row */}
      <div className={`${showMobileFilters ? "flex" : "hidden sm:flex"} flex-col lg:flex-row lg:items-center justify-between gap-2 pt-2 border-t border-border/50`}>
        <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
          {statusOptions.map((opt) => (
            <button
              key={opt.id}
              type="button"
              onClick={() => onStatusFilterChange(opt.id)}
              className={`h-7 px-2.5 rounded-full text-[11px] font-medium whitespace-nowrap transition-colors cursor-pointer shrink-0 border ${
                statusFilter === opt.id
                  ? "bg-primary/10 text-primary border-primary/30 font-semibold"
                  : "bg-background text-muted-foreground border-border/70 hover:text-foreground"
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <div className="relative flex-1 sm:flex-initial">
            <Search className="h-3.5 w-3.5 text-muted-foreground absolute left-2.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => onSearchChange(e.target.value)}
              placeholder="Search town..."
              className="h-8 pl-8 pr-2.5 rounded-lg border border-border bg-background text-xs text-foreground placeholder:text-muted-foreground w-full sm:w-40"
            />
          </div>

          <select
            value={sessionFilter}
            onChange={(e) => onSessionFilterChange(e.target.value)}
            aria-label="Filter by Session"
            className="h-8 px-2 rounded-lg border border-border bg-background text-xs font-medium text-foreground cursor-pointer"
          >
            <option value="ALL">All Sessions</option>
            <option value="Morning">Morning</option>
            <option value="Afternoon">Afternoon</option>
            <option value="Evening">Evening</option>
          </select>

          <select
            value={selectedState}
            onChange={(e) => {
              onStateChange(e.target.value);
              onDistrictChange("ALL");
            }}
            aria-label="Filter by State"
            className="h-8 px-2 rounded-lg border border-border bg-background text-xs font-medium text-foreground cursor-pointer"
          >
            <option value="ALL">All States</option>
            {availableStates.map((s, idx) => (
              <option key={s.id || s.name || idx} value={s.name}>
                {s.name}
              </option>
            ))}
          </select>

          {selectedState !== "ALL" && availableDistricts.length > 0 && (
            <select
              value={selectedDistrict}
              onChange={(e) => onDistrictChange(e.target.value)}
              aria-label="Filter by District"
              className="h-8 px-2 rounded-lg border border-border bg-background text-xs font-medium text-foreground cursor-pointer"
            >
              <option value="ALL">All Districts</option>
              {availableDistricts.map((d) => (
                <option key={d} value={d}>
                  {d}
                </option>
              ))}
            </select>
          )}
        </div>
      </div>
    </div>
  );
}
