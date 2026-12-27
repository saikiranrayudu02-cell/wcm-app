"use client";

import React, { useState } from "react";
import {
  ArrowDownRight,
  ArrowUpRight,
  BarChart3,
  CheckCircle2,
  Info,
  Minus,
  PieChart,
  Users,
} from "lucide-react";
import {
  EnterpriseAnalyticsPayload,
  GeoGroupBy,
  GrowthMetricDelta,
  OperationalMeetingStatus,
} from "@/lib/analytics-types";

interface OverviewSectionProps {
  data: EnterpriseAnalyticsPayload;
  onSelectMonth: (monthNum: number) => void;
  onSelectStatus: (status: OperationalMeetingStatus) => void;
  onChangeGroupBy: (groupBy: GeoGroupBy) => void;
  onDrillDownGeo: (item: EnterpriseAnalyticsPayload["geographicCoverage"][number]) => void;
}

type TrendMetricKey =
  | "attendees"
  | "meetings"
  | "members"
  | "pastors"
  | "followers"
  | "fellowshipInterested";

const SLICE_STROKE_COLORS = [
  "#1D4ED8",
  "#0EA5E9",
  "#C8A45D",
  "#10B981",
  "#8B5CF6",
  "#F59E0B",
  "#EC4899",
];

export function OverviewSection({
  data,
  onSelectMonth,
  onSelectStatus,
  onChangeGroupBy,
  onDrillDownGeo,
}: OverviewSectionProps) {
  const [trendMetric, setTrendMetric] = useState<TrendMetricKey>("attendees");
  const [growthMode, setGrowthMode] = useState<"previousPeriod" | "yearOverYear">("previousPeriod");
  const [activeSliceIdx, setActiveSliceIdx] = useState<number | null>(null);

  const { kpis, growth, barChartData, statusBreakdown, geographicCoverage } = data;
  const activeGrowth = growth[growthMode];

  const maxBarVal = Math.max(
    ...barChartData.map((d) => Number(d[trendMetric] || 0)),
    1
  );

  // Exact unrounded donut geometry
  const totalGeoCount = geographicCoverage.reduce((s, g) => s + g.count, 0);
  const circ = 251.32;
  let cumulativePct = 0;

  const totalCompAttendance = kpis.totalMembersAttended + kpis.totalPastorsAttended;
  const memberShare =
    totalCompAttendance > 0 ? Math.round((kpis.totalMembersAttended / totalCompAttendance) * 100) : 0;
  const pastorShare = totalCompAttendance > 0 ? 100 - memberShare : 0;

  return (
    <div className="space-y-6 text-left">
      {/* 1. Unified Ministry KPI Panel */}
      <div className="adaptive-panel rounded-2xl border border-border bg-card p-4 sm:p-5 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <h3 className="text-xs font-bold uppercase tracking-[0.14em] text-muted-foreground">
              Unified Ministry KPIs — Operational vs. Approved Impact
            </h3>
            <p className="text-[11px] text-muted-foreground mt-0.5">
              Attendance &amp; Follower figures aggregate <strong className="text-foreground">only officially approved</strong> forms ({kpis.approvedAttendanceCount} Attendance, {kpis.approvedEvaluationCount} Evaluation).
            </p>
          </div>
          {kpis.unlinkedLegacyCount > 0 && (
            <span className="text-[10px] font-semibold px-2 py-0.5 rounded bg-amber-500/10 text-amber-700 dark:text-amber-300 border border-amber-500/25 self-start">
              Includes {kpis.unlinkedLegacyCount} historical unlinked report(s)
            </span>
          )}
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5">
          <KpiTile
            label="Scheduled Meetings"
            value={kpis.totalAssignedMeetings}
            sub={`${kpis.completedMeetings} completed • ${kpis.pendingMeetings} pending`}
            tooltip="Distinct parent Meetings scheduled in the selected IST period."
          />
          <KpiTile
            label="In Progress / Review"
            value={kpis.inProgressMeetings}
            sub={`${kpis.verificationApprovedCount} verification approved`}
            tooltip="Meetings currently active in Verification, Attendance, or Evaluation workflow."
          />
          <KpiTile
            label="Approved Attendance"
            value={kpis.totalAttendance}
            sub={`${kpis.totalMembersAttended} members • ${kpis.totalPastorsAttended} pastors`}
            highlight
            tooltip={`Sum of Members + Pastors across ${kpis.approvedAttendanceCount} approved Attendance records.`}
          />
          <KpiTile
            label="Avg. Attendance"
            value={kpis.avgAttendance}
            sub={`Denominator: ${kpis.approvedAttendanceCount} approved`}
            tooltip="Total approved attendance divided by the number of approved Attendance records."
          />
          <KpiTile
            label="WCM Followers"
            value={kpis.totalWcmFollowers}
            sub={`From ${kpis.approvedEvaluationCount} approved evals`}
            tooltip="Total WCM Followers reported across officially approved Evaluation forms."
          />
          <KpiTile
            label="Fellowship Interest"
            value={kpis.fellowshipInterestedCount}
            sub={
              kpis.fellowshipInterestRate !== null
                ? `${kpis.fellowshipInterestRate}% of evaluated`
                : "No evaluated forms"
            }
            tooltip="Approved Evaluations indicating 'Yes' to continuing WCM fellowship."
          />
        </div>
      </div>

      {/* 2. Growth Comparisons */}
      <div className="adaptive-panel rounded-2xl border border-border bg-card p-4 sm:p-5 space-y-3.5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div className="flex items-center gap-2 flex-wrap">
            <h3 className="text-xs font-bold uppercase tracking-[0.14em] text-muted-foreground">
              Growth Comparisons
            </h3>
            <span className="text-[11px] font-semibold text-foreground">
              {activeGrowth.label}
            </span>
            {activeGrowth.isIncompleteCurrentPeriod && (
              <span className="text-[10px] font-semibold px-2 py-0.5 rounded bg-blue-500/10 text-blue-700 dark:text-blue-300 border border-blue-500/25">
                Current Period in Progress (MTD)
              </span>
            )}
          </div>

          <div className="inline-flex rounded-lg border border-border bg-muted/40 p-0.5 self-start">
            <button
              type="button"
              onClick={() => setGrowthMode("previousPeriod")}
              className={`px-2.5 py-1 rounded-md text-[11px] font-semibold cursor-pointer ${
                growthMode === "previousPeriod" ? "bg-card text-foreground shadow-xs" : "text-muted-foreground"
              }`}
            >
              vs Previous Period
            </button>
            <button
              type="button"
              onClick={() => setGrowthMode("yearOverYear")}
              className={`px-2.5 py-1 rounded-md text-[11px] font-semibold cursor-pointer ${
                growthMode === "yearOverYear" ? "bg-card text-foreground shadow-xs" : "text-muted-foreground"
              }`}
            >
              Year-over-Year
            </button>
          </div>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5">
          <GrowthCard label="Meetings" metric={activeGrowth.meetings} prevLabel={activeGrowth.previousLabel} />
          <GrowthCard label="Completed" metric={activeGrowth.completedMeetings} prevLabel={activeGrowth.previousLabel} />
          <GrowthCard label="Attendance" metric={activeGrowth.totalAttendance} prevLabel={activeGrowth.previousLabel} />
          <GrowthCard label="Pastors" metric={activeGrowth.pastorsAttended} prevLabel={activeGrowth.previousLabel} />
          <GrowthCard label="Followers" metric={activeGrowth.wcmFollowers} prevLabel={activeGrowth.previousLabel} />
          <GrowthCard label="Fellowship" metric={activeGrowth.fellowshipInterested} prevLabel={activeGrowth.previousLabel} />
        </div>
      </div>

      {/* 3. Monthly / Annual Trend + Location Coverage Donut */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* 12-Month Trend Bar Chart */}
        <div className="adaptive-panel lg:col-span-7 rounded-2xl border border-border bg-card p-4 sm:p-5 flex flex-col justify-between">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-4 border-b border-border">
            <div>
              <h3 className="text-xs font-bold uppercase tracking-[0.14em] text-muted-foreground flex items-center gap-1.5">
                <BarChart3 className="h-4 w-4 text-primary" />
                {data.period.year} Monthly Trend (Tap a month to inspect)
              </h3>
            </div>
            <select
              aria-label="Select trend metric"
              value={trendMetric}
              onChange={(e) => setTrendMetric(e.target.value as TrendMetricKey)}
              className="h-8 rounded-lg border border-border bg-background px-2.5 text-xs font-semibold text-foreground focus:outline-none cursor-pointer"
            >
              <option value="attendees">Total Attendance</option>
              <option value="meetings">Meeting Count</option>
              <option value="members">Member Attendance</option>
              <option value="pastors">Pastor Attendance</option>
              <option value="followers">WCM Followers</option>
              <option value="fellowshipInterested">Fellowship Interest</option>
            </select>
          </div>

          <div className="pt-6 pb-2">
            <div className="h-52 flex items-end justify-between gap-0.5 sm:gap-2.5 border-b border-border pb-2">
              {barChartData.map((d) => {
                const val = Number(d[trendMetric] || 0);
                const heightPct = val === 0 ? 0 : Math.max(4, Math.round((val / maxBarVal) * 100));
                const isSelected = d.monthNum === data.period.month && data.period.mode === "monthly";
                return (
                  <button
                    key={d.month}
                    type="button"
                    onClick={() => onSelectMonth(d.monthNum)}
                    title={`${d.month} ${data.period.year}: ${val.toLocaleString()}`}
                    className="flex-1 min-w-0 h-full flex flex-col items-center justify-end group cursor-pointer focus:outline-none"
                  >
                    <span className="text-[9px] sm:text-[10px] font-bold text-muted-foreground group-hover:text-foreground mb-1 tabular-nums">
                      {val > 0 ? val : ""}
                    </span>
                    <div className="w-full max-w-8 flex-1 flex items-end justify-center">
                      <div
                        style={{ height: `${heightPct}%` }}
                        className={`w-full rounded-t-md transition-all ${
                          isSelected
                            ? "bg-[#1D4ED8]"
                            : val > 0
                            ? "bg-primary/65 group-hover:bg-primary"
                            : "bg-transparent"
                        }`}
                      />
                    </div>
                  </button>
                );
              })}
            </div>
            <div className="flex items-center justify-between gap-0.5 sm:gap-2.5 pt-1.5">
              {barChartData.map((d) => {
                const isSelected = d.monthNum === data.period.month && data.period.mode === "monthly";
                return (
                  <span
                    key={d.month}
                    className={`flex-1 min-w-0 truncate text-center text-[9px] sm:text-[10px] font-semibold ${
                      isSelected ? "text-primary font-bold" : "text-muted-foreground"
                    }`}
                  >
                    {d.month}
                  </span>
                );
              })}
            </div>
          </div>
        </div>

        {/* Location Coverage Donut */}
        <div className="adaptive-panel lg:col-span-5 rounded-2xl border border-border bg-card p-4 sm:p-5 flex flex-col justify-between space-y-4">
          <div className="flex items-center justify-between gap-2 pb-3 border-b border-border">
            <h3 className="text-xs font-bold uppercase tracking-[0.14em] text-muted-foreground flex items-center gap-1.5">
              <PieChart className="h-4 w-4 text-primary" />
              Area Coverage
            </h3>
            <select
              aria-label="Group coverage by"
              value={data.geographicGroupBy}
              onChange={(e) => onChangeGroupBy(e.target.value as GeoGroupBy)}
              className="h-8 rounded-lg border border-border bg-background px-2 text-xs font-semibold text-foreground cursor-pointer"
            >
              <option value="zone">By Zone</option>
              <option value="part">By Region</option>
              <option value="state">By State</option>
              <option value="district">By District</option>
              <option value="village">By Village</option>
            </select>
          </div>

          {geographicCoverage.length === 0 ? (
            <div className="py-12 text-center text-xs text-muted-foreground">
              No geographic data in this period.
            </div>
          ) : (
            <div className="flex flex-col sm:flex-row lg:flex-col xl:flex-row items-center gap-5">
              <div className="relative w-36 h-36 shrink-0">
                <svg viewBox="0 0 100 100" className="w-full h-full -rotate-90">
                  <circle cx="50" cy="50" r="40" fill="transparent" stroke="currentColor" strokeWidth="14" className="text-muted/40" />
                  {geographicCoverage.slice(0, 7).map((item, idx) => {
                    const exactPct = totalGeoCount > 0 ? (item.count / totalGeoCount) * 100 : 0;
                    const dash = (exactPct / 100) * circ;
                    const offset = -(cumulativePct / 100) * circ;
                    cumulativePct += exactPct;
                    return (
                      <circle
                        key={item.key}
                        cx="50"
                        cy="50"
                        r="40"
                        fill="transparent"
                        stroke={SLICE_STROKE_COLORS[idx % SLICE_STROKE_COLORS.length]}
                        strokeWidth={activeSliceIdx === idx ? "17" : "14"}
                        strokeDasharray={`${dash} ${circ}`}
                        strokeDashoffset={offset}
                        className="cursor-pointer transition-all"
                        onClick={() => {
                          setActiveSliceIdx(idx);
                          onDrillDownGeo(item);
                        }}
                      />
                    );
                  })}
                </svg>
                <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none">
                  <span className="text-lg font-bold text-foreground tabular-nums">{totalGeoCount}</span>
                  <span className="text-[10px] uppercase tracking-wider text-muted-foreground">Meetings</span>
                </div>
              </div>

              <div className="flex-1 w-full space-y-1.5 max-h-44 overflow-y-auto pr-1">
                {geographicCoverage.map((item, idx) => (
                  <button
                    key={item.key}
                    type="button"
                    onClick={() => onDrillDownGeo(item)}
                    className="w-full flex items-center justify-between gap-2 px-2 py-1.5 rounded-lg hover:bg-muted text-left transition-colors cursor-pointer"
                  >
                    <span className="flex items-center gap-2 min-w-0">
                      <span
                        className="h-2.5 w-2.5 rounded-full shrink-0"
                        style={{ backgroundColor: SLICE_STROKE_COLORS[idx % SLICE_STROKE_COLORS.length] }}
                      />
                      <span className="text-xs font-semibold text-foreground truncate">{item.name}</span>
                    </span>
                    <span className="text-xs font-bold text-muted-foreground tabular-nums shrink-0">
                      {item.count} ({item.percentage}%)
                    </span>
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* 4. Meeting Status Breakdown + Attendance Composition */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        {/* Status Breakdown */}
        <div className="adaptive-panel rounded-2xl border border-border bg-card p-4 sm:p-5 space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-xs font-bold uppercase tracking-[0.14em] text-muted-foreground flex items-center gap-1.5">
              <CheckCircle2 className="h-4 w-4 text-primary" />
              Meeting Lifecycle Status (Tap to filter records)
            </h3>
            <span className="text-[11px] font-semibold text-muted-foreground">
              Total: {kpis.totalAssignedMeetings}
            </span>
          </div>

          {statusBreakdown.length === 0 ? (
            <p className="text-xs text-muted-foreground py-6 text-center">No Meetings in period.</p>
          ) : (
            <div className="space-y-2">
              {statusBreakdown.map((s) => (
                <button
                  key={s.status}
                  type="button"
                  onClick={() => onSelectStatus(s.status)}
                  className="w-full text-left space-y-1 p-2 rounded-xl hover:bg-muted/60 transition-colors cursor-pointer"
                >
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-semibold text-foreground">{s.label}</span>
                    <span className="font-bold text-muted-foreground tabular-nums">
                      {s.count} ({s.percentage}%)
                    </span>
                  </div>
                  <div className="h-1.5 w-full rounded-full bg-muted overflow-hidden">
                    <div
                      className="h-full bg-[#1D4ED8] rounded-full"
                      style={{ width: `${Math.min(100, s.percentage)}%` }}
                    />
                  </div>
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Attendance Composition */}
        <div className="adaptive-panel rounded-2xl border border-border bg-card p-4 sm:p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-xs font-bold uppercase tracking-[0.14em] text-muted-foreground flex items-center gap-1.5">
              <Users className="h-4 w-4 text-primary" />
              Approved Attendance Composition
            </h3>
            <span className="text-xs font-bold text-foreground tabular-nums">
              {totalCompAttendance.toLocaleString()} Total
            </span>
          </div>

          <div className="space-y-3">
            <div className="h-4 w-full rounded-full bg-muted overflow-hidden flex">
              {totalCompAttendance > 0 && (
                <>
                  <div
                    className="h-full bg-[#1D4ED8]"
                    style={{ width: `${memberShare}%` }}
                    title={`Members: ${kpis.totalMembersAttended} (${memberShare}%)`}
                  />
                  <div
                    className="h-full bg-[#C8A45D]"
                    style={{ width: `${pastorShare}%` }}
                    title={`Pastors: ${kpis.totalPastorsAttended} (${pastorShare}%)`}
                  />
                </>
              )}
            </div>

            <div className="grid grid-cols-2 gap-3 pt-1">
              <div className="p-3 rounded-xl border border-border bg-muted/30">
                <div className="flex items-center gap-2 text-xs text-muted-foreground">
                  <span className="h-2.5 w-2.5 rounded-full bg-[#1D4ED8]" />
                  <span>Members Attended</span>
                </div>
                <p className="text-lg font-bold text-foreground mt-1 tabular-nums">
                  {kpis.totalMembersAttended.toLocaleString()}{" "}
                  <span className="text-xs font-semibold text-muted-foreground">({memberShare}%)</span>
                </p>
              </div>
              <div className="p-3 rounded-xl border border-border bg-muted/30">
                <div className="flex items-center gap-2 text-xs text-muted-foreground">
                  <span className="h-2.5 w-2.5 rounded-full bg-[#C8A45D]" />
                  <span>Pastors Attended</span>
                </div>
                <p className="text-lg font-bold text-foreground mt-1 tabular-nums">
                  {kpis.totalPastorsAttended.toLocaleString()}{" "}
                  <span className="text-xs font-semibold text-muted-foreground">({pastorShare}%)</span>
                </p>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

function KpiTile({
  label,
  value,
  sub,
  tooltip,
  highlight = false,
}: {
  label: string;
  value: number;
  sub: string;
  tooltip: string;
  highlight?: boolean;
}) {
  return (
    <div
      title={tooltip}
      className={`p-3 rounded-xl border ${
        highlight
          ? "border-[#1D4ED8]/40 bg-[#1D4ED8]/5 dark:bg-[#1D4ED8]/10"
          : "border-border bg-background/60"
      }`}
    >
      <div className="flex items-center justify-between gap-1">
        <span className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground truncate">
          {label}
        </span>
        <Info className="h-3 w-3 text-muted-foreground/70 shrink-0" />
      </div>
      <p className="text-xl font-bold text-foreground mt-1 tabular-nums">
        {value.toLocaleString()}
      </p>
      <p className="text-[10px] text-muted-foreground mt-0.5 truncate">{sub}</p>
    </div>
  );
}

function GrowthCard({
  label,
  metric,
  prevLabel,
}: {
  label: string;
  metric: GrowthMetricDelta;
  prevLabel: string;
}) {
  const Icon =
    metric.direction === "up"
      ? ArrowUpRight
      : metric.direction === "down"
      ? ArrowDownRight
      : Minus;
  const color =
    metric.direction === "up"
      ? "text-emerald-600 dark:text-emerald-400"
      : metric.direction === "down"
      ? "text-rose-600 dark:text-rose-400"
      : "text-muted-foreground";

  return (
    <div className="p-3 rounded-xl border border-border bg-background/60 space-y-1">
      <span className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground block">
        {label}
      </span>
      <div className="flex items-baseline justify-between gap-1">
        <span className="text-base font-bold text-foreground tabular-nums">
          {metric.current.toLocaleString()}
        </span>
        <span className={`inline-flex items-center gap-0.5 text-[11px] font-bold ${color} tabular-nums`}>
          <Icon className="h-3.5 w-3.5" />
          {metric.hasBaseline && metric.percentChange !== null
            ? `${metric.percentChange > 0 ? "+" : ""}${metric.percentChange}%`
            : metric.delta > 0
            ? `+${metric.delta}`
            : "0"}
        </span>
      </div>
      <p className="text-[10px] text-muted-foreground truncate">
        {metric.hasBaseline ? `${prevLabel}: ${metric.previous.toLocaleString()}` : `No ${prevLabel} baseline`}
      </p>
    </div>
  );
}
