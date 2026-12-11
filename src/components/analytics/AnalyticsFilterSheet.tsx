"use client";

import React from "react";
import { RotateCcw, X } from "lucide-react";
import { AnalyticsFilterOptions, AnalyticsQueryFilters, UserRole } from "@/lib/analytics-types";

interface AnalyticsFilterSheetProps {
  open: boolean;
  onClose: () => void;
  role: UserRole;
  filters: AnalyticsQueryFilters;
  options: AnalyticsFilterOptions;
  onChangeFilters: (next: Partial<AnalyticsQueryFilters>) => void;
  onResetFilters: () => void;
}

export function AnalyticsFilterSheet({
  open,
  onClose,
  role,
  filters,
  options,
  onChangeFilters,
  onResetFilters,
}: AnalyticsFilterSheetProps) {
  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/60 backdrop-blur-xs p-0 sm:p-4 animate-fadeIn">
      <div className="w-full max-w-2xl bg-card border-t sm:border border-border rounded-t-2xl sm:rounded-2xl shadow-2xl max-h-[90dvh] flex flex-col overflow-hidden pb-[var(--sab)] sm:pb-0">
        <div className="px-5 py-3.5 border-b border-border flex items-center justify-between">
          <div>
            <h3 className="text-sm font-bold text-foreground">Analytics Filters</h3>
            <p className="text-[11px] text-muted-foreground">
              Restricted to your authorized organizational territory
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close Filters"
            className="h-8 w-8 rounded-lg text-muted-foreground hover:bg-muted hover:text-foreground flex items-center justify-center cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="p-5 overflow-y-auto grid grid-cols-1 sm:grid-cols-2 gap-3.5 text-left">
          {/* Geography */}
          {role === "ADMIN" && (
            <FilterSelect
              label="State"
              value={filters.state || ""}
              onChange={(v) =>
                onChangeFilters({ state: v || undefined, part: undefined, zone: undefined, district: undefined, village: undefined })
              }
              options={options.states}
              placeholder="All States"
            />
          )}

          {(role === "ADMIN" || role === "STATE_LEADER") && (
            <FilterSelect
              label="Region / Part"
              value={filters.part || ""}
              onChange={(v) => onChangeFilters({ part: v || undefined })}
              options={options.parts}
              placeholder="All Regions"
            />
          )}

          {(role === "ADMIN" || role === "STATE_LEADER") && (
            <FilterSelect
              label="Zone"
              value={filters.zone || ""}
              onChange={(v) => onChangeFilters({ zone: v || undefined, district: undefined, village: undefined })}
              options={options.zones}
              placeholder="All Zones"
            />
          )}

          <FilterSelect
            label="District"
            value={filters.district || ""}
            onChange={(v) => onChangeFilters({ district: v || undefined, village: undefined })}
            options={options.districts}
            placeholder="All Districts"
          />

          <FilterSelect
            label="Village"
            value={filters.village || ""}
            onChange={(v) => onChangeFilters({ village: v || undefined })}
            options={options.villages}
            placeholder="All Villages"
          />

          {/* Leaders */}
          {role === "ADMIN" && options.stateLeaders.length > 0 && (
            <FilterSelectObjects
              label="State Leader"
              value={filters.stateLeaderId || ""}
              onChange={(v) => onChangeFilters({ stateLeaderId: v || undefined })}
              items={options.stateLeaders.map((l) => ({ id: l.id, label: l.name }))}
              placeholder="All State Leaders"
            />
          )}

          {(role === "ADMIN" || role === "STATE_LEADER") && options.zonalLeaders.length > 0 && (
            <FilterSelectObjects
              label="Zonal Leader"
              value={filters.zonalLeaderId || ""}
              onChange={(v) => onChangeFilters({ zonalLeaderId: v || undefined })}
              items={options.zonalLeaders.map((l) => ({ id: l.id, label: `${l.name}${l.zone ? ` (${l.zone})` : ""}` }))}
              placeholder="All Zonal Leaders"
            />
          )}

          {role !== "COORDINATOR" && options.coordinators.length > 0 && (
            <FilterSelectObjects
              label="Coordinator"
              value={filters.coordinatorId || ""}
              onChange={(v) => onChangeFilters({ coordinatorId: v || undefined })}
              items={options.coordinators.map((c) => ({ id: c.id, label: c.name }))}
              placeholder="All Coordinators"
            />
          )}

          {/* Lifecycle & Form Statuses */}
          <FilterSelectObjects
            label="Meeting Lifecycle Status"
            value={filters.meetingStatus || "ALL"}
            onChange={(v) => onChangeFilters({ meetingStatus: v === "ALL" ? undefined : v })}
            items={[
              { id: "ALL", label: "All Lifecycle Statuses" },
              { id: "FULLY_COMPLETED", label: "Fully Completed" },
              { id: "UNDER_REVIEW", label: "Under Review" },
              { id: "ATTENDANCE_PENDING", label: "Attendance Pending" },
              { id: "EVALUATION_PENDING", label: "Evaluation Pending" },
              { id: "VERIFICATION_IN_PROGRESS", label: "Verification In Progress" },
              { id: "REJECTED_OR_RETURNED", label: "Returned / Rejected" },
              { id: "NOT_STARTED", label: "Not Started" },
            ]}
            placeholder="All Lifecycle Statuses"
            noEmptyOption
          />

          <FilterSelectObjects
            label="Verification Status"
            value={filters.verificationStatus || "ALL"}
            onChange={(v) => onChangeFilters({ verificationStatus: v === "ALL" ? undefined : v })}
            items={[
              { id: "ALL", label: "All Verification Statuses" },
              { id: "COMPLETED", label: "Approved" },
              { id: "SUBMITTED", label: "Submitted" },
              { id: "FORWARDED_TO_STATE", label: "Forwarded to State" },
              { id: "FORWARDED_TO_ADMIN", label: "Forwarded to Admin" },
              { id: "REJECTED", label: "Rejected" },
              { id: "PENDING", label: "Pending" },
            ]}
            placeholder="All"
            noEmptyOption
          />

          <FilterSelectObjects
            label="Attendance Status"
            value={filters.attendanceStatus || "ALL"}
            onChange={(v) => onChangeFilters({ attendanceStatus: v === "ALL" ? undefined : v })}
            items={[
              { id: "ALL", label: "All Attendance Statuses" },
              { id: "COMPLETED", label: "Approved" },
              { id: "SUBMITTED", label: "Submitted" },
              { id: "FORWARDED_TO_STATE", label: "Forwarded to State" },
              { id: "FORWARDED_TO_ADMIN", label: "Forwarded to Admin" },
              { id: "REJECTED", label: "Rejected" },
              { id: "PENDING", label: "Pending" },
            ]}
            placeholder="All"
            noEmptyOption
          />

          <FilterSelectObjects
            label="Evaluation Status"
            value={filters.evaluationStatus || "ALL"}
            onChange={(v) => onChangeFilters({ evaluationStatus: v === "ALL" ? undefined : v })}
            items={[
              { id: "ALL", label: "All Evaluation Statuses" },
              { id: "COMPLETED", label: "Approved" },
              { id: "SUBMITTED", label: "Submitted" },
              { id: "FORWARDED_TO_STATE", label: "Forwarded to State" },
              { id: "FORWARDED_TO_ADMIN", label: "Forwarded to Admin" },
              { id: "REJECTED", label: "Rejected" },
              { id: "PENDING", label: "Pending" },
            ]}
            placeholder="All"
            noEmptyOption
          />

          <FilterSelect
            label="Meeting Outcome"
            value={filters.outcome || ""}
            onChange={(v) => onChangeFilters({ outcome: v || undefined })}
            options={options.outcomes}
            placeholder="All Outcomes"
          />

          <FilterSelectObjects
            label="Fellowship Interest"
            value={filters.fellowship || "ALL"}
            onChange={(v) => onChangeFilters({ fellowship: v as any })}
            items={[
              { id: "ALL", label: "All" },
              { id: "YES", label: "Interested (Yes)" },
              { id: "NO", label: "Not Interested (No)" },
              { id: "NOT_EVALUATED", label: "Not Yet Evaluated" },
            ]}
            placeholder="All"
            noEmptyOption
          />
        </div>

        <div className="px-5 py-3.5 border-t border-border bg-muted/30 flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={onResetFilters}
            className="h-9 px-3.5 rounded-xl border border-border bg-card hover:bg-muted text-xs font-semibold text-foreground inline-flex items-center gap-1.5 cursor-pointer"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            Reset Filters
          </button>
          <button
            type="button"
            onClick={onClose}
            className="h-9 px-5 rounded-xl bg-[#1D4ED8] hover:bg-blue-700 text-white text-xs font-semibold cursor-pointer"
          >
            Apply
          </button>
        </div>
      </div>
    </div>
  );
}

function FilterSelect({
  label,
  value,
  onChange,
  options,
  placeholder,
}: {
  label: string;
  value: string;
  onChange: (val: string) => void;
  options: string[];
  placeholder: string;
}) {
  return (
    <div>
      <label className="block text-[10px] font-bold uppercase tracking-wider text-muted-foreground mb-1">
        {label}
      </label>
      <select
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="w-full h-9 rounded-xl border border-input bg-background px-2.5 text-xs text-foreground focus:outline-none focus:ring-2 focus:ring-primary/30"
      >
        <option value="">{placeholder}</option>
        {options.map((opt) => (
          <option key={opt} value={opt}>
            {opt}
          </option>
        ))}
      </select>
    </div>
  );
}

function FilterSelectObjects({
  label,
  value,
  onChange,
  items,
  placeholder,
  noEmptyOption = false,
}: {
  label: string;
  value: string;
  onChange: (val: string) => void;
  items: { id: string; label: string }[];
  placeholder: string;
  noEmptyOption?: boolean;
}) {
  return (
    <div>
      <label className="block text-[10px] font-bold uppercase tracking-wider text-muted-foreground mb-1">
        {label}
      </label>
      <select
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="w-full h-9 rounded-xl border border-input bg-background px-2.5 text-xs text-foreground focus:outline-none focus:ring-2 focus:ring-primary/30"
      >
        {!noEmptyOption && <option value="">{placeholder}</option>}
        {items.map((item) => (
          <option key={item.id} value={item.id}>
            {item.label}
          </option>
        ))}
      </select>
    </div>
  );
}
