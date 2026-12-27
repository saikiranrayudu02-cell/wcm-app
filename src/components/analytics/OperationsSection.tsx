"use client";

import React from "react";
import {
  Activity,
  AlertTriangle,
  Clock,
  Lightbulb,
  PhoneCall,
  TrendingUp,
} from "lucide-react";
import { EnterpriseAnalyticsPayload } from "@/lib/analytics-types";

interface OperationsSectionProps {
  data: EnterpriseAnalyticsPayload;
  onInspectMeeting: (meetingId: string) => void;
}

export function OperationsSection({ data, onInspectMeeting }: OperationsSectionProps) {
  const { operations, insights, anomalies, forecast } = data;

  return (
    <div className="space-y-5 text-left">
      {/* 1. 3-Form Approval Pipeline */}
      <div className="adaptive-panel rounded-2xl border border-border bg-card p-4 sm:p-5 space-y-3">
        <h3 className="text-xs font-bold uppercase tracking-[0.14em] text-muted-foreground flex items-center gap-1.5">
          <Activity className="h-4 w-4 text-primary" />
          3-Form Approval Pipeline (Coordinator → Zonal → State → Admin)
        </h3>
        <div className="overflow-x-auto rounded-xl border border-border">
          <table className="w-full text-xs text-left">
            <thead>
              <tr className="border-b border-border bg-muted/40 text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
                <th className="px-4 py-3">Form</th>
                <th className="px-3 py-3 text-center">Pending</th>
                <th className="px-3 py-3 text-center">Zonal Review</th>
                <th className="px-3 py-3 text-center">State Review</th>
                <th className="px-3 py-3 text-center">Admin Review</th>
                <th className="px-3 py-3 text-center">Completed</th>
                <th className="px-3 py-3 text-center">Rejected</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {operations.pipeline.map((p) => (
                <tr key={p.formType} className="hover:bg-muted/30">
                  <td className="px-4 py-3 font-bold text-foreground">{p.label}</td>
                  <td className="px-3 py-3 text-center tabular-nums">{p.pending}</td>
                  <td className="px-3 py-3 text-center font-semibold text-blue-600 dark:text-blue-400 tabular-nums">{p.submitted}</td>
                  <td className="px-3 py-3 text-center font-semibold text-indigo-600 dark:text-indigo-400 tabular-nums">{p.forwardedToState}</td>
                  <td className="px-3 py-3 text-center font-semibold text-purple-600 dark:text-purple-400 tabular-nums">{p.forwardedToAdmin}</td>
                  <td className="px-3 py-3 text-center font-bold text-emerald-600 dark:text-emerald-400 tabular-nums">{p.completed}</td>
                  <td className="px-3 py-3 text-center font-bold text-rose-600 dark:text-rose-400 tabular-nums">{p.rejected}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* 2. Processing Times + Calling Center */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <div className="adaptive-panel rounded-2xl border border-border bg-card p-4 sm:p-5 space-y-3">
          <h3 className="text-xs font-bold uppercase tracking-[0.14em] text-muted-foreground flex items-center gap-1.5">
            <Clock className="h-4 w-4 text-primary" />
            Workflow Processing Time
          </h3>
          <div className="space-y-2.5">
            {operations.processingTimes.map((pt) => (
              <div key={pt.stage} className="p-3 rounded-xl border border-border bg-background/60 flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <p className="text-xs font-bold text-foreground">{pt.stage}</p>
                  <p className="text-[11px] text-muted-foreground">{pt.note}</p>
                </div>
                <span className="text-sm font-bold text-primary tabular-nums shrink-0">
                  {pt.avgHours !== null ? `${pt.avgHours}h` : "—"}
                </span>
              </div>
            ))}
          </div>
        </div>

        <div className="adaptive-panel rounded-2xl border border-border bg-card p-4 sm:p-5 space-y-3">
          <h3 className="text-xs font-bold uppercase tracking-[0.14em] text-muted-foreground flex items-center gap-1.5">
            <PhoneCall className="h-4 w-4 text-primary" />
            AI Calling Center Analytics (Read-Only)
          </h3>
          {!operations.callingCenter.authorized ? (
            <div className="py-8 text-center text-xs text-muted-foreground">
              Calling Center attempt logs are restricted to Administrators.
            </div>
          ) : (
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
              <StatMini label="Total Attempts" value={operations.callingCenter.totalAttempts} />
              <StatMini label="Unique Contacts" value={operations.callingCenter.uniqueContacts} />
              <StatMini label="Answered" value={operations.callingCenter.answeredCalls} />
              <StatMini label="Missed / No Ans." value={operations.callingCenter.missedCalls} />
              <StatMini label="Locked Answered" value={operations.callingCenter.lockedAnsweredCalls} />
              <StatMini label="Retry Eligible" value={operations.callingCenter.retryEligibleCalls} />
              <StatMini label="Pending Initial" value={operations.callingCenter.pendingInitialCalls} />
              <StatMini label="Scheduled Follow-Ups" value={operations.callingCenter.scheduledFollowUps} />
              <div className="p-2.5 rounded-xl border border-border bg-background/60">
                <p className="text-[10px] font-bold uppercase text-muted-foreground">Avg Duration</p>
                <p className="text-base font-bold text-foreground mt-0.5 tabular-nums">
                  {operations.callingCenter.avgDurationSeconds !== null
                    ? `${operations.callingCenter.avgDurationSeconds}s`
                    : "—"}
                </p>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* 3. Smart Insights + Anomalies + Statistical Forecast */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        {/* Smart Insights */}
        <div className="adaptive-panel rounded-2xl border border-border bg-card p-4 sm:p-5 space-y-3">
          <h3 className="text-xs font-bold uppercase tracking-[0.14em] text-muted-foreground flex items-center gap-1.5">
            <Lightbulb className="h-4 w-4 text-[#C8A45D]" />
            Deterministic Data Insights
          </h3>
          {insights.length === 0 ? (
            <p className="text-xs text-muted-foreground py-6 text-center">No insights available for this period.</p>
          ) : (
            <div className="space-y-2">
              {insights.map((ins) => (
                <div key={ins.id} className="p-3 rounded-xl border border-border bg-background/60 space-y-1">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-bold text-foreground">{ins.title}</span>
                    {ins.metricValue && (
                      <span className="text-[11px] font-bold text-primary tabular-nums">{ins.metricValue}</span>
                    )}
                  </div>
                  <p className="text-[11px] text-muted-foreground">{ins.detail}</p>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Anomaly Indicators */}
        <div className="adaptive-panel rounded-2xl border border-border bg-card p-4 sm:p-5 space-y-3">
          <h3 className="text-xs font-bold uppercase tracking-[0.14em] text-muted-foreground flex items-center gap-1.5">
            <AlertTriangle className="h-4 w-4 text-amber-500" />
            Data Quality &amp; Workload Anomalies
          </h3>
          {anomalies.length === 0 ? (
            <p className="text-xs text-emerald-600 dark:text-emerald-400 py-6 text-center font-semibold">
              No anomalies detected in this period.
            </p>
          ) : (
            <div className="space-y-2">
              {anomalies.map((a) => (
                <button
                  key={a.id}
                  type="button"
                  onClick={() => a.affectedMeetingIds[0] && onInspectMeeting(a.affectedMeetingIds[0])}
                  className="w-full text-left p-3 rounded-xl border border-amber-500/25 bg-amber-500/5 hover:bg-amber-500/10 space-y-1 transition-colors cursor-pointer"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-bold text-foreground">{a.title}</span>
                    <span className="text-[11px] font-bold text-amber-700 dark:text-amber-300 tabular-nums">
                      {a.count}
                    </span>
                  </div>
                  <p className="text-[11px] text-muted-foreground">{a.detail}</p>
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Statistical Forecast */}
        <div className="adaptive-panel rounded-2xl border border-border bg-card p-4 sm:p-5 space-y-3">
          <h3 className="text-xs font-bold uppercase tracking-[0.14em] text-muted-foreground flex items-center gap-1.5">
            <TrendingUp className="h-4 w-4 text-primary" />
            Statistical Outlook
          </h3>
          {!forecast.available ? (
            <div className="p-3.5 rounded-xl border border-border bg-muted/30 space-y-1.5">
              <p className="text-xs font-bold text-foreground">Forecast Unavailable</p>
              <p className="text-[11px] text-muted-foreground">{forecast.reason}</p>
              <p className="text-[10px] text-muted-foreground pt-1">
                Methodology: {forecast.methodology}
              </p>
            </div>
          ) : (
            <div className="space-y-2.5">
              <div className="p-3 rounded-xl border border-primary/25 bg-primary/5 space-y-1">
                <p className="text-[10px] font-bold uppercase tracking-wider text-primary">
                  Projected for {forecast.nextMonthLabel} (Estimate)
                </p>
                <div className="flex justify-between text-xs pt-1">
                  <span className="text-muted-foreground">Meetings:</span>
                  <strong className="text-foreground tabular-nums">
                    {forecast.projectedMeetings} ({forecast.meetingRange?.[0]}–{forecast.meetingRange?.[1]})
                  </strong>
                </div>
                <div className="flex justify-between text-xs">
                  <span className="text-muted-foreground">Attendance:</span>
                  <strong className="text-foreground tabular-nums">
                    {forecast.projectedAttendance?.toLocaleString()} ({forecast.attendanceRange?.[0].toLocaleString()}–{forecast.attendanceRange?.[1].toLocaleString()})
                  </strong>
                </div>
              </div>
              <p className="text-[10px] text-muted-foreground">{forecast.methodology}</p>
              <ul className="list-disc pl-4 text-[10px] text-muted-foreground space-y-0.5">
                {forecast.assumptions.map((as, idx) => (
                  <li key={idx}>{as}</li>
                ))}
              </ul>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

function StatMini({ label, value }: { label: string; value: number }) {
  return (
    <div className="p-2.5 rounded-xl border border-border bg-background/60">
      <p className="text-[10px] font-bold uppercase text-muted-foreground truncate">{label}</p>
      <p className="text-base font-bold text-foreground mt-0.5 tabular-nums">{value.toLocaleString()}</p>
    </div>
  );
}
