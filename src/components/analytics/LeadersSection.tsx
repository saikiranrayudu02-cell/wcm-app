"use client";

import React, { useMemo, useState } from "react";
import { ArrowUpDown, Users } from "lucide-react";
import { LeaderAnalyticsItem, UserRole } from "@/lib/analytics-types";

interface LeadersSectionProps {
  role: UserRole;
  leaders: {
    stateLeaders: LeaderAnalyticsItem[];
    zonalLeaders: LeaderAnalyticsItem[];
    coordinators: LeaderAnalyticsItem[];
  };
  onInspectLeader: (leader: LeaderAnalyticsItem) => void;
}

type SortKey = "assignedMeetings" | "completedMeetings" | "totalAttendance" | "followers" | "completionRate";

export function LeadersSection({ role, leaders, onInspectLeader }: LeadersSectionProps) {
  const defaultTab: "COORDINATOR" | "ZONE_LEADER" | "STATE_LEADER" =
    role === "ADMIN" ? "STATE_LEADER" : role === "STATE_LEADER" ? "ZONE_LEADER" : "COORDINATOR";

  const [leaderTab, setLeaderTab] = useState<"COORDINATOR" | "ZONE_LEADER" | "STATE_LEADER">(defaultTab);
  const [sortBy, setSortBy] = useState<SortKey>("assignedMeetings");
  const [sortDir, setSortDir] = useState<"desc" | "asc">("desc");

  const activeList = useMemo(() => {
    const raw =
      leaderTab === "STATE_LEADER"
        ? leaders.stateLeaders
        : leaderTab === "ZONE_LEADER"
        ? leaders.zonalLeaders
        : leaders.coordinators;
    return [...raw].sort((a, b) => {
      const diff = Number(a[sortBy]) - Number(b[sortBy]);
      return sortDir === "desc" ? -diff : diff;
    });
  }, [leaders, leaderTab, sortBy, sortDir]);

  const toggleSort = (key: SortKey) => {
    if (sortBy === key) setSortDir((d) => (d === "desc" ? "asc" : "desc"));
    else {
      setSortBy(key);
      setSortDir("desc");
    }
  };

  return (
    <div className="adaptive-panel rounded-2xl border border-border bg-card p-4 sm:p-5 space-y-4 text-left">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-border">
        <div>
          <h3 className="text-xs font-bold uppercase tracking-[0.14em] text-muted-foreground flex items-center gap-1.5">
            <Users className="h-4 w-4 text-primary" />
            Leader &amp; Coordinator Operational Contribution
          </h3>
          <p className="text-[11px] text-muted-foreground mt-0.5">
            Objective assigned, completed, attendance, and review workload metrics. Click a row to inspect records.
          </p>
        </div>

        <div className="flex flex-wrap gap-1.5">
          {(role === "ADMIN" || role === "STATE_LEADER") && leaders.stateLeaders.length > 0 && (
            <button
              type="button"
              onClick={() => setLeaderTab("STATE_LEADER")}
              className={`h-8 px-3 rounded-lg text-xs font-semibold cursor-pointer ${
                leaderTab === "STATE_LEADER"
                  ? "bg-[#1D4ED8] text-white"
                  : "border border-border bg-background text-muted-foreground"
              }`}
            >
              State Leaders ({leaders.stateLeaders.length})
            </button>
          )}
          {role !== "COORDINATOR" && leaders.zonalLeaders.length > 0 && (
            <button
              type="button"
              onClick={() => setLeaderTab("ZONE_LEADER")}
              className={`h-8 px-3 rounded-lg text-xs font-semibold cursor-pointer ${
                leaderTab === "ZONE_LEADER"
                  ? "bg-[#1D4ED8] text-white"
                  : "border border-border bg-background text-muted-foreground"
              }`}
            >
              Zonal Leaders ({leaders.zonalLeaders.length})
            </button>
          )}
          <button
            type="button"
            onClick={() => setLeaderTab("COORDINATOR")}
            className={`h-8 px-3 rounded-lg text-xs font-semibold cursor-pointer ${
              leaderTab === "COORDINATOR"
                ? "bg-[#1D4ED8] text-white"
                : "border border-border bg-background text-muted-foreground"
            }`}
          >
            Coordinators ({leaders.coordinators.length})
          </button>
        </div>
      </div>

      {activeList.length === 0 ? (
        <div className="py-10 text-center text-xs text-muted-foreground">
          No leader data available in this scope.
        </div>
      ) : (
        <div className="overflow-x-auto rounded-xl border border-border">
          <table className="w-full text-xs text-left">
            <thead>
              <tr className="border-b border-border bg-muted/40 text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
                <th className="px-4 py-3">Leader / Territory</th>
                <th className="px-3 py-3 text-center">Network</th>
                <th className="px-3 py-3 text-center">
                  <button type="button" onClick={() => toggleSort("assignedMeetings")} className="inline-flex items-center gap-1 cursor-pointer">
                    Assigned <ArrowUpDown className="h-3 w-3" />
                  </button>
                </th>
                <th className="px-3 py-3 text-center">
                  <button type="button" onClick={() => toggleSort("completedMeetings")} className="inline-flex items-center gap-1 cursor-pointer">
                    Completed <ArrowUpDown className="h-3 w-3" />
                  </button>
                </th>
                <th className="px-3 py-3 text-center">Pending</th>
                <th className="px-3 py-3 text-center">Pending Reviews</th>
                <th className="px-3 py-3 text-center">
                  <button type="button" onClick={() => toggleSort("totalAttendance")} className="inline-flex items-center gap-1 cursor-pointer">
                    Attendance <ArrowUpDown className="h-3 w-3" />
                  </button>
                </th>
                <th className="px-3 py-3 text-center">
                  <button type="button" onClick={() => toggleSort("followers")} className="inline-flex items-center gap-1 cursor-pointer">
                    Followers <ArrowUpDown className="h-3 w-3" />
                  </button>
                </th>
                <th className="px-3 py-3 text-center">
                  <button type="button" onClick={() => toggleSort("completionRate")} className="inline-flex items-center gap-1 cursor-pointer">
                    Rate <ArrowUpDown className="h-3 w-3" />
                  </button>
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {activeList.map((l) => (
                <tr
                  key={l.id}
                  onClick={() => onInspectLeader(l)}
                  className="hover:bg-muted/40 transition-colors cursor-pointer"
                >
                  <td className="px-4 py-3">
                    <div className="font-bold text-foreground">{l.name}</div>
                    <div className="text-[10px] text-muted-foreground">
                      @{l.username} • {l.state}
                      {l.part ? ` • ${l.part}` : ""}
                      {l.zone ? ` • ${l.zone}` : ""}
                      {l.district ? ` • ${l.district}` : ""}
                    </div>
                  </td>
                  <td className="px-3 py-3 text-center text-[11px] text-muted-foreground tabular-nums">
                    {l.role === "STATE_LEADER"
                      ? `${l.assignedZones}Z / ${l.coordinatorNetworkSize}C`
                      : l.role === "ZONE_LEADER"
                      ? `${l.assignedDistricts}D / ${l.coordinatorNetworkSize}C`
                      : l.district || "—"}
                  </td>
                  <td className="px-3 py-3 text-center font-bold tabular-nums">{l.assignedMeetings}</td>
                  <td className="px-3 py-3 text-center font-semibold text-emerald-600 dark:text-emerald-400 tabular-nums">
                    {l.completedMeetings}
                  </td>
                  <td className="px-3 py-3 text-center font-semibold text-amber-600 dark:text-amber-400 tabular-nums">
                    {l.pendingMeetings}
                  </td>
                  <td className="px-3 py-3 text-center tabular-nums">{l.pendingReviews}</td>
                  <td className="px-3 py-3 text-center font-bold tabular-nums">{l.totalAttendance.toLocaleString()}</td>
                  <td className="px-3 py-3 text-center tabular-nums">{l.followers.toLocaleString()}</td>
                  <td className="px-3 py-3 text-center font-bold tabular-nums">{l.completionRate}%</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
