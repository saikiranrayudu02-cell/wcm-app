"use client";

import React, { useMemo, useState } from "react";
import { ChevronRight, Globe2, Info, MapPin } from "lucide-react";
import { DetailedMeetingRecord, GeoGroupBy } from "@/lib/analytics-types";

interface GeographySectionProps {
  meetings: DetailedMeetingRecord[];
  onFilterByGeo: (filters: {
    state?: string;
    part?: string;
    zone?: string;
    district?: string;
    village?: string;
  }) => void;
}

interface DrillRow {
  key: string;
  label: string;
  meetings: number;
  completed: number;
  attendance: number;
  pastors: number;
  followers: number;
  fellowshipYes: number;
  pendingWorkload: number;
}

const LEVELS: { id: GeoGroupBy; label: string }[] = [
  { id: "state", label: "State" },
  { id: "part", label: "Region / Part" },
  { id: "zone", label: "Zone" },
  { id: "district", label: "District" },
  { id: "village", label: "Village" },
];

export function GeographySection({ meetings, onFilterByGeo }: GeographySectionProps) {
  const [trail, setTrail] = useState<{
    state?: string;
    part?: string;
    zone?: string;
    district?: string;
  }>({});

  const currentLevel: GeoGroupBy = !trail.state
    ? "state"
    : !trail.part
    ? "part"
    : !trail.zone
    ? "zone"
    : !trail.district
    ? "district"
    : "village";

  const scopedMeetings = useMemo(() => {
    return meetings.filter((m) => {
      if (trail.state && m.state !== trail.state) return false;
      if (trail.part && (m.part || "Unassigned Region") !== trail.part) return false;
      if (trail.zone && (m.zone || "Unassigned Zone") !== trail.zone) return false;
      if (trail.district && (m.district || "Unassigned District") !== trail.district) return false;
      return true;
    });
  }, [meetings, trail]);

  const rows: DrillRow[] = useMemo(() => {
    const map = new Map<string, DrillRow>();
    for (const m of scopedMeetings) {
      let label = "";
      let key = "";
      if (currentLevel === "state") {
        label = m.state || "Location Not Assigned";
        key = label.toLowerCase();
      } else if (currentLevel === "part") {
        label = m.part || "Unassigned Region";
        key = `${m.state.toLowerCase()}::${label.toLowerCase()}`;
      } else if (currentLevel === "zone") {
        label = m.zone || "Unassigned Zone";
        key = `${m.state.toLowerCase()}::${(m.part || "").toLowerCase()}::${label.toLowerCase()}`;
      } else if (currentLevel === "district") {
        label = m.district || "Unassigned District";
        key = `${m.state.toLowerCase()}::${(m.zone || "").toLowerCase()}::${label.toLowerCase()}`;
      } else {
        label = m.village || "Unassigned Village";
        key = `${m.state.toLowerCase()}::${(m.district || "").toLowerCase()}::${label.toLowerCase()}`;
      }

      const cur = map.get(key) || {
        key,
        label,
        meetings: 0,
        completed: 0,
        attendance: 0,
        pastors: 0,
        followers: 0,
        fellowshipYes: 0,
        pendingWorkload: 0,
      };
      cur.meetings += 1;
      if (m.operationalStatus === "FULLY_COMPLETED") cur.completed += 1;
      else cur.pendingWorkload += 1;
      cur.attendance += m.totalAttended ?? 0;
      cur.pastors += m.pastorsAttended ?? 0;
      cur.followers += m.followingWcmMembersCount ?? 0;
      if (m.continueFellowship === true) cur.fellowshipYes += 1;
      map.set(key, cur);
    }
    return Array.from(map.values()).sort((a, b) => b.meetings - a.meetings);
  }, [scopedMeetings, currentLevel]);

  const maxMeetings = Math.max(...rows.map((r) => r.meetings), 1);

  const handleDrill = (label: string) => {
    if (currentLevel === "state") setTrail({ state: label });
    else if (currentLevel === "part") setTrail({ ...trail, part: label });
    else if (currentLevel === "zone") setTrail({ ...trail, zone: label });
    else if (currentLevel === "district") setTrail({ ...trail, district: label });
    else {
      onFilterByGeo({
        state: trail.state,
        part: trail.part === "Unassigned Region" ? undefined : trail.part,
        zone: trail.zone === "Unassigned Zone" ? undefined : trail.zone,
        district: trail.district === "Unassigned District" ? undefined : trail.district,
        village: label === "Unassigned Village" ? undefined : label,
      });
    }
  };

  return (
    <div className="space-y-5 text-left">
      <div className="adaptive-panel rounded-2xl border border-border bg-card p-4 sm:p-5 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3 border-b border-border">
          <div>
            <h3 className="text-xs font-bold uppercase tracking-[0.14em] text-muted-foreground flex items-center gap-1.5">
              <Globe2 className="h-4 w-4 text-primary" />
              Hierarchical Geographic Intelligence (State → Region → Zone → District → Village)
            </h3>
            <p className="text-[11px] text-muted-foreground mt-0.5">
              Click any territory row to drill into subordinate organizational levels.
            </p>
          </div>
          {Object.keys(trail).length > 0 && (
            <button
              type="button"
              onClick={() =>
                onFilterByGeo({
                  state: trail.state,
                  part: trail.part === "Unassigned Region" ? undefined : trail.part,
                  zone: trail.zone === "Unassigned Zone" ? undefined : trail.zone,
                  district: trail.district === "Unassigned District" ? undefined : trail.district,
                })
              }
              className="h-8 px-3 rounded-lg bg-[#1D4ED8] text-white text-xs font-semibold cursor-pointer self-start"
            >
              View Records for Scope
            </button>
          )}
        </div>

        {/* Breadcrumb */}
        <div className="flex flex-wrap items-center gap-1.5 text-xs">
          <button
            type="button"
            onClick={() => setTrail({})}
            className={`px-2 py-1 rounded-md font-semibold cursor-pointer ${
              !trail.state ? "bg-primary/10 text-primary" : "text-muted-foreground hover:text-foreground"
            }`}
          >
            All States
          </button>
          {trail.state && (
            <>
              <ChevronRight className="h-3.5 w-3.5 text-muted-foreground" />
              <button
                type="button"
                onClick={() => setTrail({ state: trail.state })}
                className={`px-2 py-1 rounded-md font-semibold cursor-pointer ${
                  !trail.part ? "bg-primary/10 text-primary" : "text-muted-foreground hover:text-foreground"
                }`}
              >
                {trail.state}
              </button>
            </>
          )}
          {trail.part && (
            <>
              <ChevronRight className="h-3.5 w-3.5 text-muted-foreground" />
              <button
                type="button"
                onClick={() => setTrail({ state: trail.state, part: trail.part })}
                className={`px-2 py-1 rounded-md font-semibold cursor-pointer ${
                  !trail.zone ? "bg-primary/10 text-primary" : "text-muted-foreground hover:text-foreground"
                }`}
              >
                {trail.part}
              </button>
            </>
          )}
          {trail.zone && (
            <>
              <ChevronRight className="h-3.5 w-3.5 text-muted-foreground" />
              <button
                type="button"
                onClick={() => setTrail({ state: trail.state, part: trail.part, zone: trail.zone })}
                className={`px-2 py-1 rounded-md font-semibold cursor-pointer ${
                  !trail.district ? "bg-primary/10 text-primary" : "text-muted-foreground hover:text-foreground"
                }`}
              >
                {trail.zone}
              </button>
            </>
          )}
          {trail.district && (
            <>
              <ChevronRight className="h-3.5 w-3.5 text-muted-foreground" />
              <span className="px-2 py-1 rounded-md font-semibold bg-primary/10 text-primary">
                {trail.district}
              </span>
            </>
          )}
        </div>

        {/* Drilldown Table */}
        {rows.length === 0 ? (
          <div className="py-12 text-center text-xs text-muted-foreground">
            No geographic records found at this level.
          </div>
        ) : (
          <div className="overflow-x-auto rounded-xl border border-border">
            <table className="w-full text-xs text-left">
              <thead>
                <tr className="border-b border-border bg-muted/40 text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
                  <th className="px-4 py-3">{LEVELS.find((l) => l.id === currentLevel)?.label}</th>
                  <th className="px-3 py-3 text-center">Meetings</th>
                  <th className="px-3 py-3 text-center">Completed</th>
                  <th className="px-3 py-3 text-center">Pending</th>
                  <th className="px-3 py-3 text-center">Attendance</th>
                  <th className="px-3 py-3 text-center">Pastors</th>
                  <th className="px-3 py-3 text-center">Followers</th>
                  <th className="px-3 py-3 text-center">Fellowship</th>
                  <th className="px-4 py-3">Share</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {rows.map((r) => (
                  <tr
                    key={r.key}
                    onClick={() => handleDrill(r.label)}
                    className="hover:bg-muted/40 transition-colors cursor-pointer"
                  >
                    <td className="px-4 py-3 font-bold text-foreground flex items-center gap-1.5">
                      <MapPin className="h-3.5 w-3.5 text-primary shrink-0" />
                      <span>{r.label}</span>
                    </td>
                    <td className="px-3 py-3 text-center font-bold tabular-nums">{r.meetings}</td>
                    <td className="px-3 py-3 text-center font-semibold text-emerald-600 dark:text-emerald-400 tabular-nums">
                      {r.completed}
                    </td>
                    <td className="px-3 py-3 text-center font-semibold text-amber-600 dark:text-amber-400 tabular-nums">
                      {r.pendingWorkload}
                    </td>
                    <td className="px-3 py-3 text-center font-bold tabular-nums">{r.attendance.toLocaleString()}</td>
                    <td className="px-3 py-3 text-center tabular-nums">{r.pastors.toLocaleString()}</td>
                    <td className="px-3 py-3 text-center tabular-nums">{r.followers.toLocaleString()}</td>
                    <td className="px-3 py-3 text-center tabular-nums">{r.fellowshipYes}</td>
                    <td className="px-4 py-3 w-32">
                      <div className="h-2 w-full rounded-full bg-muted overflow-hidden">
                        <div
                          className="h-full bg-[#1D4ED8]"
                          style={{ width: `${Math.round((r.meetings / maxMeetings) * 100)}%` }}
                        />
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        <div className="p-3 rounded-xl border border-border bg-muted/30 flex items-start gap-2 text-[11px] text-muted-foreground">
          <Info className="h-4 w-4 text-primary shrink-0 mt-0.5" />
          <span>
            Boundary/coordinate map visualization is omitted because GeoJSON polygons and district/village coordinates are not stored in the current database schema; hierarchical organizational coverage is displayed accurately above without fabricated coordinates.
          </span>
        </div>
      </div>
    </div>
  );
}
