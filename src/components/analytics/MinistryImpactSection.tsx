"use client";

import React, { useMemo, useState } from "react";
import { HeartHandshake, Search, Sparkles } from "lucide-react";
import { MinistryImpactAnalytics } from "@/lib/analytics-types";

interface MinistryImpactSectionProps {
  impact: MinistryImpactAnalytics;
  onInspectMeeting: (meetingId: string) => void;
}

export function MinistryImpactSection({ impact, onInspectMeeting }: MinistryImpactSectionProps) {
  const [search, setSearch] = useState("");

  const filteredQualitative = useMemo(() => {
    if (!search.trim()) return impact.qualitativeEntries;
    const q = search.toLowerCase();
    return impact.qualitativeEntries.filter((e) =>
      [
        e.meetingReferenceId,
        e.churchMinistryName,
        e.coordinatorName,
        e.localChurchInfluence,
        e.networkOfPastors,
        e.congregationResponse,
        e.strengthsObserved,
        e.challengesObserved,
        e.opportunityForWcm,
      ]
        .join(" ")
        .toLowerCase()
        .includes(q)
    );
  }, [impact.qualitativeEntries, search]);

  return (
    <div className="space-y-5 text-left">
      {/* Row 1: Fellowship + Outcomes + Congregation Response */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        {/* Fellowship Interest */}
        <div className="adaptive-panel rounded-2xl border border-border bg-card p-4 sm:p-5 space-y-3">
          <h3 className="text-xs font-bold uppercase tracking-[0.14em] text-muted-foreground flex items-center gap-1.5">
            <HeartHandshake className="h-4 w-4 text-primary" />
            Fellowship Continuation
          </h3>
          <div className="grid grid-cols-3 gap-2 text-center">
            <div className="p-2.5 rounded-xl border border-emerald-500/25 bg-emerald-500/10">
              <p className="text-lg font-bold text-emerald-700 dark:text-emerald-300 tabular-nums">
                {impact.fellowship.interested}
              </p>
              <p className="text-[10px] font-semibold text-muted-foreground">Interested</p>
            </div>
            <div className="p-2.5 rounded-xl border border-border bg-muted/40">
              <p className="text-lg font-bold text-foreground tabular-nums">
                {impact.fellowship.notInterested}
              </p>
              <p className="text-[10px] font-semibold text-muted-foreground">No</p>
            </div>
            <div className="p-2.5 rounded-xl border border-border bg-muted/20">
              <p className="text-lg font-bold text-muted-foreground tabular-nums">
                {impact.fellowship.notEvaluated}
              </p>
              <p className="text-[10px] font-semibold text-muted-foreground">Not Eval.</p>
            </div>
          </div>
          <p className="text-xs text-muted-foreground">
            Interest among evaluated Meetings:{" "}
            <strong className="text-foreground">
              {impact.fellowship.interestRateAmongEvaluated !== null
                ? `${impact.fellowship.interestRateAmongEvaluated}%`
                : "N/A"}
            </strong>
          </p>
        </div>

        {/* Meeting Outcomes */}
        <div className="adaptive-panel rounded-2xl border border-border bg-card p-4 sm:p-5 space-y-3">
          <h3 className="text-xs font-bold uppercase tracking-[0.14em] text-muted-foreground">
            Approved Meeting Outcomes
          </h3>
          {impact.outcomes.length === 0 ? (
            <p className="text-xs text-muted-foreground py-6 text-center">No approved outcomes yet.</p>
          ) : (
            <div className="space-y-2">
              {impact.outcomes.map((o) => (
                <div key={o.name} className="space-y-1">
                  <div className="flex justify-between text-xs">
                    <span className="font-semibold text-foreground truncate">{o.name}</span>
                    <span className="font-bold text-muted-foreground tabular-nums">
                      {o.count} ({o.percentage}%)
                    </span>
                  </div>
                  <div className="h-1.5 w-full rounded-full bg-muted overflow-hidden">
                    <div className="h-full bg-[#1D4ED8]" style={{ width: `${o.percentage}%` }} />
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Congregation Responses */}
        <div className="adaptive-panel rounded-2xl border border-border bg-card p-4 sm:p-5 space-y-3">
          <h3 className="text-xs font-bold uppercase tracking-[0.14em] text-muted-foreground">
            Congregation Response
          </h3>
          {impact.congregationResponses.length === 0 ? (
            <p className="text-xs text-muted-foreground py-6 text-center">No approved responses yet.</p>
          ) : (
            <div className="space-y-2 max-h-48 overflow-y-auto pr-1">
              {impact.congregationResponses.map((c) => (
                <div key={c.name} className="flex items-center justify-between text-xs p-2 rounded-lg bg-muted/40 border border-border">
                  <span className="font-medium text-foreground truncate">{c.name}</span>
                  <span className="font-bold text-muted-foreground tabular-nums shrink-0 ml-2">
                    {c.count} ({c.percentage}%)
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Future Opportunities (Multi-select overlap explicit) */}
      <div className="adaptive-panel rounded-2xl border border-border bg-card p-4 sm:p-5 space-y-3">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1">
          <h3 className="text-xs font-bold uppercase tracking-[0.14em] text-muted-foreground flex items-center gap-1.5">
            <Sparkles className="h-4 w-4 text-[#C8A45D]" />
            Future Ministry Opportunities
          </h3>
          <span className="text-[10px] text-muted-foreground">
            Note: Opportunity counts may overlap because one Meeting can select multiple opportunities.
          </span>
        </div>
        {impact.futureOpportunities.length === 0 ? (
          <p className="text-xs text-muted-foreground py-4 text-center">No opportunities recorded in approved evaluations.</p>
        ) : (
          <div className="flex flex-wrap gap-2">
            {impact.futureOpportunities.map((op) => (
              <div
                key={op.name}
                className="px-3 py-1.5 rounded-xl border border-border bg-muted/40 text-xs font-semibold text-foreground inline-flex items-center gap-2"
              >
                <span>{op.name}</span>
                <span className="px-1.5 py-0.5 rounded bg-[#1D4ED8]/15 text-primary text-[11px] font-bold tabular-nums">
                  {op.count}
                </span>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Qualitative Evaluation Insights */}
      <div className="adaptive-panel rounded-2xl border border-border bg-card p-4 sm:p-5 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3 border-b border-border">
          <div>
            <h3 className="text-xs font-bold uppercase tracking-[0.14em] text-muted-foreground">
              Submitted Evaluation Insights (Influence, Pastors Network, Strengths &amp; Challenges)
            </h3>
          </div>
          <div className="relative w-full sm:w-64">
            <Search className="h-3.5 w-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search insights..."
              className="w-full h-8 pl-8 pr-3 rounded-lg border border-input bg-background text-xs text-foreground focus:outline-none"
            />
          </div>
        </div>

        {filteredQualitative.length === 0 ? (
          <p className="text-xs text-muted-foreground py-8 text-center">
            No approved qualitative insights match your filter.
          </p>
        ) : (
          <div className="space-y-3">
            {filteredQualitative.map((entry) => (
              <div
                key={entry.meetingId}
                onClick={() => onInspectMeeting(entry.meetingId)}
                className="p-3.5 rounded-xl border border-border bg-background/60 hover:bg-muted/40 transition-colors cursor-pointer space-y-2"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className="font-mono text-[11px] font-bold text-primary">
                      {entry.meetingReferenceId}
                    </span>
                    <span className="text-xs font-bold text-foreground">
                      {entry.churchMinistryName}
                    </span>
                  </div>
                  <span className="text-[11px] text-muted-foreground">
                    {entry.date} • Coordinator: {entry.coordinatorName}
                  </span>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2 text-xs">
                  {entry.localChurchInfluence && (
                    <div>
                      <span className="text-[10px] font-bold uppercase text-muted-foreground block">Local Influence</span>
                      <span className="text-foreground">{entry.localChurchInfluence}</span>
                    </div>
                  )}
                  {entry.networkOfPastors && (
                    <div>
                      <span className="text-[10px] font-bold uppercase text-muted-foreground block">Pastors Network</span>
                      <span className="text-foreground">{entry.networkOfPastors}</span>
                    </div>
                  )}
                  {entry.strengthsObserved && (
                    <div>
                      <span className="text-[10px] font-bold uppercase text-muted-foreground block">Strengths</span>
                      <span className="text-foreground">{entry.strengthsObserved}</span>
                    </div>
                  )}
                  {entry.challengesObserved && (
                    <div>
                      <span className="text-[10px] font-bold uppercase text-muted-foreground block">Challenges</span>
                      <span className="text-foreground">{entry.challengesObserved}</span>
                    </div>
                  )}
                  {entry.opportunityForWcm && (
                    <div className="sm:col-span-2">
                      <span className="text-[10px] font-bold uppercase text-muted-foreground block">Opportunity for WCM</span>
                      <span className="text-foreground">{entry.opportunityForWcm}</span>
                    </div>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
