"use client";

import React from "react";
import {
  Calendar,
  Download,
  Filter,
  RefreshCw,
  ChevronLeft,
  ChevronRight,
  Clock,
} from "lucide-react";
import { AnalyticsPeriodMode, AnalyticsQueryFilters } from "@/lib/analytics-types";

interface AnalyticsHeaderProps {
  filters: AnalyticsQueryFilters;
  onChangeFilters: (next: Partial<AnalyticsQueryFilters>) => void;
  periodLabel: string;
  scopeLabel: string;
  activeFilterCount: number;
  onOpenFilters: () => void;
  onOpenExport: () => void;
  onRefresh: () => void;
  loading: boolean;
  lastUpdated?: string;
}

const MONTHS_SHORT = [
  "Jan", "Feb", "Mar", "Apr", "May", "Jun",
  "Jul", "Aug", "Sep", "Oct", "Nov", "Dec",
];

export function AnalyticsHeader({
  filters,
  onChangeFilters,
  periodLabel,
  scopeLabel,
  activeFilterCount,
  onOpenFilters,
  onOpenExport,
  onRefresh,
  loading,
  lastUpdated,
}: AnalyticsHeaderProps) {
  const now = new Date();
  const years = Array.from({ length: 5 }, (_, i) => now.getFullYear() - 2 + i);

  const stepMonth = (delta: number) => {
    let m = filters.month + delta;
    let y = filters.year;
    if (m < 1) {
      m = 12;
      y -= 1;
    } else if (m > 12) {
      m = 1;
      y += 1;
    }
    onChangeFilters({ month: m, year: y });
  };

  return (
    <div className="rounded-2xl border border-border bg-[#FAF9F5] dark:bg-[#14161B] overflow-hidden shadow-xs">
      {/* Top WCM Institutional Strip */}
      <div className="bg-[#0B1221] text-white px-4 sm:px-5 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-[#C8A45D]/40">
        <div className="flex items-center gap-2.5 min-w-0">
          <img
            src="/wcm-logo.png"
            alt="WCM"
            className="h-7 w-7 rounded object-cover border border-[#C8A45D]/50 shrink-0"
          />
          <div className="min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <h2 className="text-sm sm:text-base font-bold tracking-tight text-white">
                WCM Ministry Intelligence
              </h2>
              <span className="text-[10px] font-semibold uppercase tracking-[0.14em] text-[#E6CFA0] border border-[#C8A45D]/40 rounded px-1.5 py-0.5">
                {scopeLabel}
              </span>
            </div>
            <p className="text-[10px] text-slate-300/80 truncate">
              WCM — The War of Carmel Ministries • The Man on God&apos;s Mission
            </p>
          </div>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={onOpenFilters}
            className="h-9 px-3 rounded-lg bg-white/10 hover:bg-white/15 border border-white/15 text-xs font-semibold text-white inline-flex items-center gap-1.5 transition-colors cursor-pointer"
          >
            <Filter className="h-3.5 w-3.5 text-[#E6CFA0]" />
            <span>Filters</span>
            {activeFilterCount > 0 && (
              <span className="px-1.5 py-0.2 rounded-full bg-[#1D4ED8] text-white text-[10px] font-bold">
                {activeFilterCount}
              </span>
            )}
          </button>

          <button
            type="button"
            onClick={onRefresh}
            disabled={loading}
            aria-label="Refresh analytics"
            className="h-9 w-9 rounded-lg bg-white/10 hover:bg-white/15 border border-white/15 text-white flex items-center justify-center transition-colors cursor-pointer disabled:opacity-50"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} />
          </button>

          <button
            type="button"
            onClick={onOpenExport}
            className="h-9 px-3 rounded-lg bg-[#1D4ED8] hover:bg-blue-700 text-white text-xs font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer"
          >
            <Download className="h-3.5 w-3.5" />
            <span>Export</span>
          </button>
        </div>
      </div>

      {/* Period Controls Row */}
      <div className="px-4 sm:px-5 py-3 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-1.5">
          {(
            [
              { id: "monthly", label: "Monthly" },
              { id: "quarterly", label: "Quarterly" },
              { id: "half_yearly", label: "Half-Year" },
              { id: "annual", label: "Annual" },
              { id: "custom", label: "Custom" },
            ] as { id: AnalyticsPeriodMode; label: string }[]
          ).map((mode) => {
            const active = filters.periodMode === mode.id;
            return (
              <button
                key={mode.id}
                type="button"
                onClick={() => {
                  if (mode.id === "custom" && (!filters.startDate || !filters.endDate)) {
                    const ym = `${filters.year}-${String(filters.month).padStart(2, "0")}`;
                    const lastDay = String(new Date(filters.year, filters.month, 0).getDate()).padStart(2, "0");
                    onChangeFilters({
                      periodMode: "custom",
                      startDate: filters.startDate || `${ym}-01`,
                      endDate: filters.endDate || `${ym}-${lastDay}`,
                    });
                  } else {
                    onChangeFilters({ periodMode: mode.id });
                  }
                }}
                className={`h-8 px-2.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                  active
                    ? "bg-[#1D4ED8] text-white"
                    : "bg-card border border-border text-muted-foreground hover:text-foreground"
                }`}
              >
                {mode.label}
              </button>
            );
          })}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {filters.periodMode === "monthly" && (
            <div className="inline-flex items-center gap-1 bg-card border border-border rounded-lg p-0.5">
              <button
                type="button"
                onClick={() => stepMonth(-1)}
                aria-label="Previous Month"
                className="h-7 w-7 rounded flex items-center justify-center text-muted-foreground hover:text-foreground hover:bg-muted cursor-pointer"
              >
                <ChevronLeft className="h-4 w-4" />
              </button>
              <select
                aria-label="Select Month"
                value={filters.month}
                onChange={(e) => onChangeFilters({ month: Number(e.target.value) })}
                className="h-7 bg-transparent px-1.5 text-xs font-semibold text-foreground focus:outline-none cursor-pointer"
              >
                {MONTHS_SHORT.map((m, idx) => (
                  <option key={m} value={idx + 1}>
                    {m}
                  </option>
                ))}
              </select>
              <button
                type="button"
                onClick={() => stepMonth(1)}
                aria-label="Next Month"
                className="h-7 w-7 rounded flex items-center justify-center text-muted-foreground hover:text-foreground hover:bg-muted cursor-pointer"
              >
                <ChevronRight className="h-4 w-4" />
              </button>
            </div>
          )}

          {filters.periodMode === "quarterly" && (
            <select
              aria-label="Select Quarter"
              value={filters.quarter || 1}
              onChange={(e) => onChangeFilters({ quarter: Number(e.target.value) })}
              className="h-8 rounded-lg border border-border bg-card px-2.5 text-xs font-semibold text-foreground focus:outline-none cursor-pointer"
            >
              <option value={1}>Q1 (Jan–Mar)</option>
              <option value={2}>Q2 (Apr–Jun)</option>
              <option value={3}>Q3 (Jul–Sep)</option>
              <option value={4}>Q4 (Oct–Dec)</option>
            </select>
          )}

          {filters.periodMode === "half_yearly" && (
            <select
              aria-label="Select Half Year"
              value={filters.half || 1}
              onChange={(e) => onChangeFilters({ half: Number(e.target.value) })}
              className="h-8 rounded-lg border border-border bg-card px-2.5 text-xs font-semibold text-foreground focus:outline-none cursor-pointer"
            >
              <option value={1}>H1 (Jan–Jun)</option>
              <option value={2}>H2 (Jul–Dec)</option>
            </select>
          )}

          {filters.periodMode !== "custom" && (
            <select
              aria-label="Select Year"
              value={filters.year}
              onChange={(e) => onChangeFilters({ year: Number(e.target.value) })}
              className="h-8 rounded-lg border border-border bg-card px-2.5 text-xs font-semibold text-foreground focus:outline-none cursor-pointer"
            >
              {years.map((y) => (
                <option key={y} value={y}>
                  {y}
                </option>
              ))}
            </select>
          )}

          {filters.periodMode === "custom" && (
            <div className="flex flex-wrap items-center gap-1.5">
              <input
                type="date"
                aria-label="Start Date"
                value={filters.startDate || `${filters.year}-${String(filters.month).padStart(2, "0")}-01`}
                onChange={(e) => onChangeFilters({ startDate: e.target.value })}
                className="h-8 rounded-lg border border-border bg-card px-2 text-xs text-foreground focus:outline-none"
              />
              <span className="text-xs text-muted-foreground">to</span>
              <input
                type="date"
                aria-label="End Date"
                value={filters.endDate || `${filters.year}-${String(filters.month).padStart(2, "0")}-28`}
                onChange={(e) => onChangeFilters({ endDate: e.target.value })}
                className="h-8 rounded-lg border border-border bg-card px-2 text-xs text-foreground focus:outline-none"
              />
            </div>
          )}

          <div className="flex flex-wrap items-center gap-1.5 text-[11px] text-muted-foreground sm:pl-2 sm:border-l sm:border-border">
            <Calendar className="h-3.5 w-3.5 text-primary" />
            <span className="font-semibold text-foreground">{periodLabel}</span>
            {lastUpdated && (
              <span className="inline-flex items-center gap-1 text-[10px] text-muted-foreground ml-1">
                <Clock className="h-3 w-3" />
                {new Date(lastUpdated).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}
              </span>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
