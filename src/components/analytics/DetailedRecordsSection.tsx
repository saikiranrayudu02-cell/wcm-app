"use client";

import React, { useEffect, useMemo, useState } from "react";
import {
  AlertCircle,
  ArrowUpDown,
  Calendar,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  Columns3,
  Eye,
  FileText,
  MapPin,
  Search,
} from "lucide-react";
import { DetailedMeetingRecord } from "@/lib/analytics-types";

interface DetailedRecordsSectionProps {
  records: DetailedMeetingRecord[];
  periodLabel: string;
  onViewForm: (recordId: string) => void;
  onVisibleRecordsChange?: (visible: DetailedMeetingRecord[]) => void;
}

type SortField = "date" | "church" | "totalAttended" | "followers" | "coordinator";

export function DetailedRecordsSection({
  records,
  periodLabel,
  onViewForm,
  onVisibleRecordsChange,
}: DetailedRecordsSectionProps) {
  const [search, setSearch] = useState("");
  const [sortField, setSortField] = useState<SortField>("date");
  const [sortDir, setSortDir] = useState<"desc" | "asc">("desc");
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(15);
  const [expandedMobileIds, setExpandedMobileIds] = useState<Record<string, boolean>>({});
  const [showColumnMenu, setShowColumnMenu] = useState(false);

  const [visibleCols, setVisibleCols] = useState({
    dateVenue: true,
    coordinator: true,
    members: true,
    pastors: true,
    total: true,
    outcome: true,
    followers: true,
    fellowship: true,
  });

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = !q
      ? records
      : records.filter((m) =>
          [
            m.meetingReferenceId || "",
            m.reportId,
            m.churchMinistryName,
            m.convenerName,
            m.location,
            m.areaLabel,
            m.coordinatorName,
            m.fieldExecuter,
            m.overallMeetingOutcome,
          ]
            .join(" ")
            .toLowerCase()
            .includes(q)
        );

    return [...list].sort((a, b) => {
      let cmp = 0;
      if (sortField === "date") cmp = a.istDateStr.localeCompare(b.istDateStr);
      else if (sortField === "church") cmp = a.churchMinistryName.localeCompare(b.churchMinistryName);
      else if (sortField === "coordinator") cmp = a.coordinatorName.localeCompare(b.coordinatorName);
      else if (sortField === "totalAttended") cmp = (a.totalAttended ?? -1) - (b.totalAttended ?? -1);
      else if (sortField === "followers") cmp = (a.followingWcmMembersCount ?? -1) - (b.followingWcmMembersCount ?? -1);
      return sortDir === "desc" ? -cmp : cmp;
    });
  }, [records, search, sortField, sortDir]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize));
  const safePage = Math.min(page, totalPages);
  const paginated = useMemo(() => {
    const start = (safePage - 1) * pageSize;
    return filtered.slice(start, start + pageSize);
  }, [filtered, safePage, pageSize]);

  useEffect(() => {
    onVisibleRecordsChange?.(paginated);
  }, [paginated, onVisibleRecordsChange]);

  const toggleSort = (field: SortField) => {
    if (sortField === field) setSortDir((d) => (d === "desc" ? "asc" : "desc"));
    else {
      setSortField(field);
      setSortDir("desc");
    }
  };

  return (
    <div className="adaptive-panel rounded-2xl border border-border bg-card p-4 sm:p-5 space-y-4 text-left">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 pb-3 border-b border-border">
        <div>
          <div className="flex items-center gap-2 flex-wrap">
            <h3 className="text-sm font-bold text-foreground flex items-center gap-2">
              <FileText className="h-4 w-4 text-primary" />
              Meeting Records
            </h3>
            <span className="px-2 py-0.5 rounded-full bg-primary/10 text-primary text-xs font-bold tabular-nums">
              {filtered.length} {filtered.length === 1 ? "Meeting" : "Meetings"}
            </span>
          </div>
          <p className="text-[11px] text-muted-foreground mt-0.5">
            Period: {periodLabel} • Approval-aware Attendance &amp; Evaluation values
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="relative flex-1 md:flex-initial md:w-64">
            <Search className="h-3.5 w-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
            <input
              type="text"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              placeholder="Search ID, church, convener..."
              className="w-full h-9 pl-8 pr-3 rounded-xl border border-input bg-background text-xs text-foreground focus:outline-none"
            />
          </div>

          <div className="relative hidden md:block">
            <button
              type="button"
              onClick={() => setShowColumnMenu((v) => !v)}
              className="h-9 px-3 rounded-xl border border-border bg-background hover:bg-muted text-xs font-semibold text-foreground inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Columns3 className="h-3.5 w-3.5" />
              <span>Columns</span>
            </button>
            {showColumnMenu && (
              <div className="absolute right-0 mt-1.5 w-48 rounded-xl border border-border bg-popover p-2 shadow-xl z-20 space-y-1">
                {(
                  [
                    ["dateVenue", "Date & Venue"],
                    ["coordinator", "Coordinator / Area"],
                    ["members", "Members"],
                    ["pastors", "Pastors"],
                    ["total", "Total Attendance"],
                    ["outcome", "Outcome & Response"],
                    ["followers", "WCM Followers"],
                    ["fellowship", "Fellowship"],
                  ] as const
                ).map(([key, label]) => (
                  <label key={key} className="flex items-center gap-2 px-2 py-1 rounded hover:bg-muted text-xs cursor-pointer">
                    <input
                      type="checkbox"
                      checked={visibleCols[key]}
                      onChange={(e) =>
                        setVisibleCols((prev) => ({ ...prev, [key]: e.target.checked }))
                      }
                    />
                    <span className="text-foreground">{label}</span>
                  </label>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Empty State */}
      {paginated.length === 0 ? (
        <div className="py-14 text-center text-muted-foreground flex flex-col items-center gap-2">
          <AlertCircle className="h-9 w-9 text-muted-foreground/50" />
          <p className="text-sm font-bold">No Meeting records found</p>
          <p className="text-xs max-w-md">
            Adjust the reporting period or active filters to inspect other Meetings.
          </p>
        </div>
      ) : (
        <>
          {/* Mobile Expandable Cards (< md) — Zero horizontal scroll */}
          <div className="md:hidden space-y-2.5">
            {paginated.map((m) => {
              const expanded = Boolean(expandedMobileIds[m.id]);
              return (
                <div
                  key={m.id}
                  className="rounded-xl border border-border bg-background/60 p-3.5 space-y-2.5"
                >
                  <div
                    onClick={() =>
                      setExpandedMobileIds((prev) => ({ ...prev, [m.id]: !prev[m.id] }))
                    }
                    className="flex items-start justify-between gap-2 cursor-pointer"
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="font-mono text-[11px] font-bold text-primary">
                          {m.meetingReferenceId || m.reportId}
                        </span>
                        <span className="text-[10px] font-semibold text-muted-foreground">
                          {m.istDateStr}
                        </span>
                      </div>
                      <h4 className="text-sm font-bold text-foreground truncate mt-0.5">
                        {m.churchMinistryName}
                      </h4>
                      <p className="text-[11px] text-muted-foreground truncate">
                        {m.location}
                      </p>
                    </div>
                    <div className="text-right shrink-0 flex flex-col items-end gap-1">
                      <span className="text-sm font-bold text-foreground tabular-nums">
                        {m.totalAttended !== null ? m.totalAttended : "—"}
                      </span>
                      <span className="text-[10px] text-muted-foreground">Attended</span>
                      {expanded ? (
                        <ChevronUp className="h-4 w-4 text-muted-foreground" />
                      ) : (
                        <ChevronDown className="h-4 w-4 text-muted-foreground" />
                      )}
                    </div>
                  </div>

                  {expanded && (
                    <div className="pt-2.5 border-t border-border space-y-2 text-xs">
                      <div className="grid grid-cols-2 gap-2">
                        <div>
                          <span className="text-[10px] text-muted-foreground block">Convener</span>
                          <span className="font-semibold text-foreground">{m.convenerName}</span>
                        </div>
                        <div>
                          <span className="text-[10px] text-muted-foreground block">Coordinator</span>
                          <span className="font-semibold text-foreground">{m.coordinatorName}</span>
                        </div>
                        <div>
                          <span className="text-[10px] text-muted-foreground block">Area</span>
                          <span className="font-semibold text-foreground">{m.areaLabel}</span>
                        </div>
                        <div>
                          <span className="text-[10px] text-muted-foreground block">Field Executer</span>
                          <span className="font-semibold text-foreground">{m.fieldExecuter}</span>
                        </div>
                        <div>
                          <span className="text-[10px] text-muted-foreground block">Members / Pastors</span>
                          <span className="font-semibold text-foreground tabular-nums">
                            {m.membersAttended ?? "—"} / {m.pastorsAttended ?? "—"}
                          </span>
                        </div>
                        <div>
                          <span className="text-[10px] text-muted-foreground block">Followers / Fellowship</span>
                          <span className="font-semibold text-foreground">
                            {m.followingWcmMembersCount ?? "—"} •{" "}
                            {m.continueFellowship === true ? "Yes" : m.continueFellowship === false ? "No" : "—"}
                          </span>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => onViewForm(m.id)}
                        className="w-full h-9 rounded-lg bg-[#1D4ED8] text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer"
                      >
                        <Eye className="h-3.5 w-3.5" />
                        View Form
                      </button>
                    </div>
                  )}
                </div>
              );
            })}
          </div>

          {/* Desktop Table (>= md) */}
          <div className="hidden md:block overflow-x-auto rounded-xl border border-border">
            <table className="w-full text-xs text-left">
              <thead>
                <tr className="border-b border-border bg-muted/40 text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
                  <th className="px-4 py-3">
                    <button type="button" onClick={() => toggleSort("church")} className="inline-flex items-center gap-1 cursor-pointer">
                      Meeting / Church <ArrowUpDown className="h-3 w-3" />
                    </button>
                  </th>
                  {visibleCols.dateVenue && (
                    <th className="px-4 py-3">
                      <button type="button" onClick={() => toggleSort("date")} className="inline-flex items-center gap-1 cursor-pointer">
                        Date &amp; Venue <ArrowUpDown className="h-3 w-3" />
                      </button>
                    </th>
                  )}
                  {visibleCols.coordinator && (
                    <th className="px-4 py-3">
                      <button type="button" onClick={() => toggleSort("coordinator")} className="inline-flex items-center gap-1 cursor-pointer">
                        Coordinator / Area <ArrowUpDown className="h-3 w-3" />
                      </button>
                    </th>
                  )}
                  {visibleCols.members && <th className="px-3 py-3 text-center">Members</th>}
                  {visibleCols.pastors && <th className="px-3 py-3 text-center">Pastors</th>}
                  {visibleCols.total && (
                    <th className="px-3 py-3 text-center">
                      <button type="button" onClick={() => toggleSort("totalAttended")} className="inline-flex items-center gap-1 cursor-pointer">
                        Total <ArrowUpDown className="h-3 w-3" />
                      </button>
                    </th>
                  )}
                  {visibleCols.outcome && <th className="px-4 py-3">Outcome &amp; Response</th>}
                  {visibleCols.followers && (
                    <th className="px-3 py-3 text-center">
                      <button type="button" onClick={() => toggleSort("followers")} className="inline-flex items-center gap-1 cursor-pointer">
                        Followers <ArrowUpDown className="h-3 w-3" />
                      </button>
                    </th>
                  )}
                  {visibleCols.fellowship && <th className="px-3 py-3 text-center">Fellowship</th>}
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {paginated.map((m) => (
                  <tr key={m.id} className="hover:bg-muted/30 transition-colors">
                    <td className="px-4 py-3">
                      <span className="font-mono text-[11px] font-bold text-primary block">
                        {m.meetingReferenceId || m.reportId}
                      </span>
                      <span className="font-bold text-foreground block">{m.churchMinistryName}</span>
                      <span className="text-[10px] text-muted-foreground block">
                        Convener: {m.convenerName}
                      </span>
                    </td>
                    {visibleCols.dateVenue && (
                      <td className="px-4 py-3">
                        <span className="font-semibold text-foreground flex items-center gap-1">
                          <Calendar className="h-3 w-3 text-muted-foreground" />
                          {m.istDateStr}
                        </span>
                        <span className="text-[11px] text-muted-foreground flex items-center gap-1 truncate max-w-44">
                          <MapPin className="h-3 w-3 shrink-0" />
                          {m.location}
                        </span>
                      </td>
                    )}
                    {visibleCols.coordinator && (
                      <td className="px-4 py-3">
                        <span className="font-bold text-foreground block">{m.coordinatorName}</span>
                        <span className="text-[10px] text-muted-foreground block">{m.areaLabel}</span>
                        {m.fieldExecuter !== "N/A" && (
                          <span className="text-[10px] text-muted-foreground block">Field: {m.fieldExecuter}</span>
                        )}
                      </td>
                    )}
                    {visibleCols.members && (
                      <td className="px-3 py-3 text-center tabular-nums font-semibold">
                        {m.membersAttended !== null ? m.membersAttended : "—"}
                      </td>
                    )}
                    {visibleCols.pastors && (
                      <td className="px-3 py-3 text-center tabular-nums font-semibold text-primary">
                        {m.pastorsAttended !== null ? m.pastorsAttended : "—"}
                      </td>
                    )}
                    {visibleCols.total && (
                      <td className="px-3 py-3 text-center tabular-nums font-bold text-foreground">
                        {m.totalAttended !== null ? m.totalAttended : "—"}
                      </td>
                    )}
                    {visibleCols.outcome && (
                      <td className="px-4 py-3">
                        <span className="font-semibold text-foreground block truncate max-w-36">
                          {m.overallMeetingOutcome}
                        </span>
                        <span className="text-[10px] text-muted-foreground block truncate max-w-36">
                          {m.congregationResponse}
                        </span>
                      </td>
                    )}
                    {visibleCols.followers && (
                      <td className="px-3 py-3 text-center tabular-nums font-bold">
                        {m.followingWcmMembersCount !== null ? m.followingWcmMembersCount : "—"}
                      </td>
                    )}
                    {visibleCols.fellowship && (
                      <td className="px-3 py-3 text-center">
                        {m.continueFellowship === true ? (
                          <span className="px-2 py-0.5 rounded bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 text-[10px] font-bold">
                            Yes
                          </span>
                        ) : m.continueFellowship === false ? (
                          <span className="px-2 py-0.5 rounded bg-muted text-muted-foreground text-[10px] font-bold">
                            No
                          </span>
                        ) : (
                          <span className="text-muted-foreground">—</span>
                        )}
                      </td>
                    )}
                    <td className="px-4 py-3 text-right">
                      <button
                        type="button"
                        onClick={() => onViewForm(m.id)}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-muted hover:bg-accent text-foreground text-[11px] font-semibold cursor-pointer"
                      >
                        <Eye className="h-3.5 w-3.5" />
                        View Form
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Pagination */}
          {filtered.length > pageSize && (
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pt-2 border-t border-border text-xs text-muted-foreground">
              <div className="flex items-center gap-2">
                <span>
                  Page <strong className="text-foreground">{safePage}</strong> of{" "}
                  <strong className="text-foreground">{totalPages}</strong>
                </span>
                <select
                  aria-label="Rows per page"
                  value={pageSize}
                  onChange={(e) => {
                    setPageSize(Number(e.target.value));
                    setPage(1);
                  }}
                  className="h-7 rounded border border-border bg-background px-1.5 text-xs text-foreground"
                >
                  <option value={15}>15 / page</option>
                  <option value={30}>30 / page</option>
                  <option value={50}>50 / page</option>
                </select>
              </div>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  disabled={safePage <= 1}
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                  className="h-8 px-2.5 rounded-lg border border-border bg-background hover:bg-muted disabled:opacity-40 inline-flex items-center gap-1 cursor-pointer"
                >
                  <ChevronLeft className="h-3.5 w-3.5" /> Prev
                </button>
                <button
                  type="button"
                  disabled={safePage >= totalPages}
                  onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                  className="h-8 px-2.5 rounded-lg border border-border bg-background hover:bg-muted disabled:opacity-40 inline-flex items-center gap-1 cursor-pointer"
                >
                  Next <ChevronRight className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
}
