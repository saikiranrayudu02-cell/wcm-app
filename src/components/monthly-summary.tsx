"use client";

import React, { lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Loader2, X } from "lucide-react";
import { toast } from "sonner";
import {
  AnalyticsQueryFilters,
  DetailedMeetingRecord,
  EnterpriseAnalyticsPayload,
  UserRole,
} from "@/lib/analytics-types";
import { AnalyticsHeader } from "@/components/analytics/AnalyticsHeader";
import { AnalyticsFilterSheet } from "@/components/analytics/AnalyticsFilterSheet";
import { AnalyticsExportDialog } from "@/components/analytics/AnalyticsExportDialog";
import { OverviewSection } from "@/components/analytics/OverviewSection";
import { MeetingReviewModal } from "@/components/meeting-review-modal";
import { FormTrackingModal } from "@/components/form-tracking-modal";

const GeographySection = lazy(() =>
  import("@/components/analytics/GeographySection").then((m) => ({ default: m.GeographySection }))
);
const LeadersSection = lazy(() =>
  import("@/components/analytics/LeadersSection").then((m) => ({ default: m.LeadersSection }))
);
const MinistryImpactSection = lazy(() =>
  import("@/components/analytics/MinistryImpactSection").then((m) => ({
    default: m.MinistryImpactSection,
  }))
);
const OperationsSection = lazy(() =>
  import("@/components/analytics/OperationsSection").then((m) => ({ default: m.OperationsSection }))
);
const DetailedRecordsSection = lazy(() =>
  import("@/components/analytics/DetailedRecordsSection").then((m) => ({
    default: m.DetailedRecordsSection,
  }))
);

interface MonthlySummaryProps {
  role: UserRole;
  user: any;
  language: "en" | "hi" | "te";
}

type AnalyticsTab =
  | "overview"
  | "geography"
  | "leaders"
  | "impact"
  | "operations"
  | "records";

function buildQueryString(f: AnalyticsQueryFilters): string {
  const params = new URLSearchParams();
  params.set("periodMode", f.periodMode);
  params.set("month", String(f.month));
  params.set("year", String(f.year));
  if (f.quarter) params.set("quarter", String(f.quarter));
  if (f.half) params.set("half", String(f.half));
  if (f.startDate) params.set("startDate", f.startDate);
  if (f.endDate) params.set("endDate", f.endDate);
  if (f.state) params.set("state", f.state);
  if (f.part) params.set("part", f.part);
  if (f.zone) params.set("zone", f.zone);
  if (f.district) params.set("district", f.district);
  if (f.village) params.set("village", f.village);
  if (f.stateLeaderId) params.set("stateLeaderId", f.stateLeaderId);
  if (f.zonalLeaderId) params.set("zonalLeaderId", f.zonalLeaderId);
  if (f.coordinatorId) params.set("coordinatorId", f.coordinatorId);
  if (f.meetingStatus) params.set("meetingStatus", f.meetingStatus);
  if (f.verificationStatus) params.set("verificationStatus", f.verificationStatus);
  if (f.attendanceStatus) params.set("attendanceStatus", f.attendanceStatus);
  if (f.evaluationStatus) params.set("evaluationStatus", f.evaluationStatus);
  if (f.outcome) params.set("outcome", f.outcome);
  if (f.fellowship && f.fellowship !== "ALL") params.set("fellowship", f.fellowship);
  if (f.groupBy) params.set("groupBy", f.groupBy);
  return params.toString();
}

export function MonthlySummary({ role, user }: MonthlySummaryProps) {
  const now = new Date();
  const [filters, setFilters] = useState<AnalyticsQueryFilters>({
    periodMode: "monthly",
    month: now.getMonth() + 1,
    year: now.getFullYear(),
    quarter: Math.ceil((now.getMonth() + 1) / 3),
    half: now.getMonth() + 1 <= 6 ? 1 : 2,
    groupBy: "zone",
    fellowship: "ALL",
  });

  const [activeTab, setActiveTab] = useState<AnalyticsTab>("overview");
  const [loading, setLoading] = useState(true);
  const [data, setData] = useState<EnterpriseAnalyticsPayload | null>(null);
  const [showFilterSheet, setShowFilterSheet] = useState(false);
  const [showExportDialog, setShowExportDialog] = useState(false);
  const [visiblePageRecords, setVisiblePageRecords] = useState<DetailedMeetingRecord[]>([]);

  // Modal state for View Form / Inspect Meeting
  const [selectedReportId, setSelectedReportId] = useState<string | null>(null);
  const [showDetailModal, setShowDetailModal] = useState(false);

  const abortRef = useRef<AbortController | null>(null);

  const fetchSummaryData = useCallback(async (currentFilters: AnalyticsQueryFilters) => {
    if (
      currentFilters.periodMode === "custom" &&
      (!currentFilters.startDate || !currentFilters.endDate || currentFilters.startDate > currentFilters.endDate)
    ) {
      setLoading(false);
      return;
    }
    if (abortRef.current) abortRef.current.abort();
    const controller = new AbortController();
    abortRef.current = controller;

    setLoading(true);
    try {
      const qs = buildQueryString(currentFilters);
      const res = await fetch(`/api/analytics/monthly-summary?${qs}`, {
        signal: controller.signal,
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.error || "Failed to load analytics");
      }
      const payload: EnterpriseAnalyticsPayload = await res.json();
      setData(payload);
      setVisiblePageRecords(payload.meetings.slice(0, 15));
    } catch (err: any) {
      if (err?.name === "AbortError") return;
      toast.error(err?.message || "Failed to load ministry analytics");
    } finally {
      if (!controller.signal.aborted) {
        setLoading(false);
      }
    }
  }, []);

  useEffect(() => {
    fetchSummaryData(filters);
    return () => {
      if (abortRef.current) abortRef.current.abort();
    };
  }, [filters, fetchSummaryData]);

  const updateFilters = (patch: Partial<AnalyticsQueryFilters>) => {
    setFilters((prev) => ({ ...prev, ...patch }));
  };

  const resetFilters = () => {
    setFilters((prev) => ({
      periodMode: prev.periodMode,
      month: prev.month,
      year: prev.year,
      quarter: prev.quarter,
      half: prev.half,
      startDate: prev.startDate,
      endDate: prev.endDate,
      groupBy: "zone",
      fellowship: "ALL",
    }));
  };

  const activeFilterPills = useMemo(() => {
    const pills: { key: keyof AnalyticsQueryFilters; label: string }[] = [];
    if (filters.state) pills.push({ key: "state", label: `State: ${filters.state}` });
    if (filters.part) pills.push({ key: "part", label: `Region: ${filters.part}` });
    if (filters.zone) pills.push({ key: "zone", label: `Zone: ${filters.zone}` });
    if (filters.district) pills.push({ key: "district", label: `District: ${filters.district}` });
    if (filters.village) pills.push({ key: "village", label: `Village: ${filters.village}` });
    if (filters.meetingStatus) pills.push({ key: "meetingStatus", label: `Status: ${filters.meetingStatus.replace(/_/g, " ")}` });
    if (filters.verificationStatus) pills.push({ key: "verificationStatus", label: `Verification: ${filters.verificationStatus}` });
    if (filters.attendanceStatus) pills.push({ key: "attendanceStatus", label: `Attendance: ${filters.attendanceStatus}` });
    if (filters.evaluationStatus) pills.push({ key: "evaluationStatus", label: `Evaluation: ${filters.evaluationStatus}` });
    if (filters.outcome) pills.push({ key: "outcome", label: `Outcome: ${filters.outcome}` });
    if (filters.fellowship && filters.fellowship !== "ALL") pills.push({ key: "fellowship", label: `Fellowship: ${filters.fellowship}` });
    if (filters.coordinatorId) pills.push({ key: "coordinatorId", label: "Coordinator Filtered" });
    if (filters.zonalLeaderId) pills.push({ key: "zonalLeaderId", label: "Zonal Leader Filtered" });
    if (filters.stateLeaderId) pills.push({ key: "stateLeaderId", label: "State Leader Filtered" });
    return pills;
  }, [filters]);

  const openMeetingDetail = (id: string) => {
    setSelectedReportId(id);
    setShowDetailModal(true);
  };

  return (
    <div className="space-y-5 text-left animate-fadeIn">
      {/* Executive Header */}
      <AnalyticsHeader
        filters={filters}
        onChangeFilters={updateFilters}
        periodLabel={data?.period?.label || `${filters.month}/${filters.year}`}
        scopeLabel={data?.scopeLabel || role.replace(/_/g, " ")}
        activeFilterCount={activeFilterPills.length}
        onOpenFilters={() => setShowFilterSheet(true)}
        onOpenExport={() => setShowExportDialog(true)}
        onRefresh={() => fetchSummaryData(filters)}
        loading={loading}
        lastUpdated={data?.lastUpdated}
      />

      {/* Active Filter Pills */}
      {activeFilterPills.length > 0 && (
        <div className="flex flex-wrap items-center gap-1.5">
          {activeFilterPills.map((p) => (
            <button
              key={p.key}
              type="button"
              onClick={() => updateFilters({ [p.key]: p.key === "fellowship" ? "ALL" : undefined })}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-primary/10 border border-primary/25 text-[11px] font-semibold text-primary cursor-pointer"
            >
              <span>{p.label}</span>
              <X className="h-3 w-3" />
            </button>
          ))}
          <button
            type="button"
            onClick={resetFilters}
            className="text-[11px] font-semibold text-muted-foreground hover:text-foreground underline px-1.5 cursor-pointer"
          >
            Reset all
          </button>
        </div>
      )}

      {/* Segmented Navigation Tabs */}
      <div
        role="tablist"
        aria-label="Analytics Sections"
        className="flex items-center gap-1.5 overflow-x-auto pb-1 no-scrollbar"
      >
        {(
          [
            { id: "overview", label: "Overview" },
            { id: "geography", label: "Geography" },
            { id: "leaders", label: "Leaders" },
            { id: "impact", label: "Ministry Impact" },
            { id: "operations", label: "Operations" },
            {
              id: "records",
              label: `Detailed Records${data ? ` (${data.meetings.length})` : ""}`,
            },
          ] as { id: AnalyticsTab; label: string }[]
        ).map((tab) => {
          const active = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              role="tab"
              type="button"
              aria-selected={active}
              onClick={() => setActiveTab(tab.id)}
              className={`h-9 px-3.5 rounded-xl text-xs font-semibold whitespace-nowrap transition-colors cursor-pointer shrink-0 ${
                active
                  ? "bg-[#0B1221] text-white dark:bg-[#1D4ED8]"
                  : "bg-card border border-border text-muted-foreground hover:text-foreground"
              }`}
            >
              {tab.label}
            </button>
          );
        })}
      </div>

      {/* Main Content Area */}
      {loading && !data ? (
        <div className="py-20 flex flex-col items-center justify-center gap-3 text-muted-foreground">
          <Loader2 className="h-7 w-7 animate-spin text-primary" />
          <span className="text-xs font-semibold uppercase tracking-widest">
            Loading WCM Ministry Intelligence...
          </span>
        </div>
      ) : data ? (
        <Suspense
          fallback={
            <div className="py-16 flex items-center justify-center text-xs text-muted-foreground">
              <Loader2 className="h-5 w-5 animate-spin mr-2 text-primary" />
              Loading section...
            </div>
          }
        >
          {activeTab === "overview" && (
            <OverviewSection
              data={data}
              onSelectMonth={(m) => {
                updateFilters({ periodMode: "monthly", month: m });
                setActiveTab("records");
              }}
              onSelectStatus={(status) => {
                updateFilters({ meetingStatus: status });
                setActiveTab("records");
              }}
              onChangeGroupBy={(groupBy) => updateFilters({ groupBy })}
              onDrillDownGeo={(item) => {
                const patch: Partial<AnalyticsQueryFilters> = {};
                if (data.geographicGroupBy === "state") patch.state = item.state;
                else if (data.geographicGroupBy === "part" && item.part) patch.part = item.part;
                else if (data.geographicGroupBy === "zone" && item.zone) patch.zone = item.zone;
                else if (data.geographicGroupBy === "district" && item.district) patch.district = item.district;
                else if (data.geographicGroupBy === "village" && item.village) patch.village = item.village;
                updateFilters(patch);
                setActiveTab("records");
              }}
            />
          )}

          {activeTab === "geography" && (
            <GeographySection
              meetings={data.meetings}
              onFilterByGeo={(geoPatch) => {
                updateFilters(geoPatch);
                setActiveTab("records");
              }}
            />
          )}

          {activeTab === "leaders" && (
            <LeadersSection
              role={role}
              leaders={data.leaders}
              onInspectLeader={(leader) => {
                if (leader.role === "COORDINATOR") updateFilters({ coordinatorId: leader.id });
                else if (leader.role === "ZONE_LEADER") updateFilters({ zonalLeaderId: leader.id });
                else updateFilters({ stateLeaderId: leader.id });
                setActiveTab("records");
              }}
            />
          )}

          {activeTab === "impact" && (
            <MinistryImpactSection impact={data.impact} onInspectMeeting={openMeetingDetail} />
          )}

          {activeTab === "operations" && (
            <OperationsSection data={data} onInspectMeeting={openMeetingDetail} />
          )}

          {activeTab === "records" && (
            <DetailedRecordsSection
              records={data.meetings}
              periodLabel={data.period.label}
              onViewForm={openMeetingDetail}
              onVisibleRecordsChange={setVisiblePageRecords}
            />
          )}
        </Suspense>
      ) : null}

      {/* Filter Sheet */}
      {data && (
        <AnalyticsFilterSheet
          open={showFilterSheet}
          onClose={() => setShowFilterSheet(false)}
          role={role}
          filters={filters}
          options={data.filterOptions}
          onChangeFilters={updateFilters}
          onResetFilters={resetFilters}
        />
      )}

      {/* Export Dialog */}
      {data && (
        <AnalyticsExportDialog
          open={showExportDialog}
          onClose={() => setShowExportDialog(false)}
          data={data}
          filters={filters}
          visiblePageRecords={visiblePageRecords}
          buildQueryString={buildQueryString}
        />
      )}

      {/* Role-Aware Form / Meeting Detail Modal */}
      {showDetailModal && selectedReportId && (
        role === "COORDINATOR" ? (
          <FormTrackingModal
            isOpen={showDetailModal}
            onClose={() => {
              setShowDetailModal(false);
              setSelectedReportId(null);
            }}
            reportId={selectedReportId}
            currentRole="COORDINATOR"
            currentUsername={user?.username}
            onUpdated={() => fetchSummaryData(filters)}
          />
        ) : (
          <MeetingReviewModal
            isOpen={showDetailModal}
            onClose={() => {
              setShowDetailModal(false);
              setSelectedReportId(null);
            }}
            reportId={selectedReportId}
            role={role}
            username={user?.username || "Viewer"}
            onUpdated={() => fetchSummaryData(filters)}
          />
        )
      )}
    </div>
  );
}
