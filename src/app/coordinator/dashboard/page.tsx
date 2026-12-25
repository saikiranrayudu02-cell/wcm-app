"use client";

import React, { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { DashboardLayout } from "@/components/dashboard-layout";
import { 
  FileText, CalendarCheck, Plus, Bell, Eye, Pencil, X, Loader2, Trash2, BarChart3, Inbox, Calendar as CalendarIcon,
  Lock, CheckCircle2, Clock, MapPin, ArrowRight, Play, ClipboardList, FileSpreadsheet
} from "lucide-react";
import { authClient } from "@/lib/auth-client";
import { useUIStore } from "@/store/ui-store";
import { isVerificationFinallyApproved } from "@/lib/form-schemas";
import { toast } from "sonner";
import { FormStatusBadge } from "@/components/form-status-badge";
import { FormTrackingTable } from "@/components/form-tracking-table";
import { MonthlySummary } from "@/components/monthly-summary";
import { CompletedVerificationsCalendar } from "@/components/completed-verifications-calendar";
import { PullToRefresh } from "@/components/ui/pull-to-refresh";
import { CardListSkeleton } from "@/components/ui/skeleton";
import { DashboardOverview } from "@/components/ui/dashboard-overview";
import { AppPageHeader, AppSegmentedTabs } from "@/components/ui/app-primitives";

export default function CoordinatorDashboardPage() {
  const { user, language } = useUIStore();
  const router = useRouter();
  const [username, setUsername] = useState("Coordinator");
  const [dashboardTab, setDashboardTab] = useState<"reports" | "calendar" | "analytics">("reports");
  
  // Announcements
  const [notifications, setNotifications] = useState<any[]>([]);
  const [notifsLoading, setNotifsLoading] = useState(true);

  // Reports & Assigned Meetings
  const [reports, setReports] = useState<any[]>([]);
  const [reportsLoading, setReportsLoading] = useState(true);
  const [assignedMeetings, setAssignedMeetings] = useState<any[]>([]);
  const [meetingsLoading, setMeetingsLoading] = useState(true);

  // Mapped verification records for Calendar View
  const calendarVerifications = React.useMemo(() => {
    return reports
      .filter((r) => r.verificationSheet)
      .map((r) => ({
        id: r.verificationSheet.id,
        meetingReportId: r.id,
        reportId: r.reportId,
        reportTitle: r.title,
        status: r.verificationSheet.status,
        convenerName: r.verificationSheet.convenerName,
        churchMinistryName: r.verificationSheet.churchMinistryName,
        stateDistrictCity: r.verificationSheet.stateDistrictCity,
        contactNumber: r.verificationSheet.contactNumber,
        formattedPhone: r.verificationSheet.contactNumber,
        meetingDates: r.verificationSheet.meetingDates,
        numberOfDays: r.verificationSheet.numberOfDays,
        expectedAttendance: r.verificationSheet.expectedAttendance,
        meetingSession: r.verificationSheet.meetingSession,
        travelMode: r.verificationSheet.travelMode,
        travelOtherDetails: r.verificationSheet.travelOtherDetails,
        stayLocation: r.verificationSheet.stayLocation,
        yearsOfMinistry: r.verificationSheet.yearsOfMinistry,
        churchMembers: r.verificationSheet.churchMembers,
        workersLeaders: r.verificationSheet.workersLeaders,
        meetingHallStage: r.verificationSheet.meetingHallStage,
        soundSystem: r.verificationSheet.soundSystem,
        accommodationTeam: r.verificationSheet.accommodationTeam,
        volunteerSupport: r.verificationSheet.volunteerSupport,
        submittedAt: r.verificationSheet.submittedAt,
        approvedAt: r.verificationSheet.approvedAt,
        latestCallAttempt: r.verificationSheet.callAttempts?.[0] || null,
        totalAttempts: r.verificationSheet.callAttempts?.length || 0,
      }));
  }, [reports]);

  const fetchReports = async () => {
    setReportsLoading(true);
    try {
      const res = await fetch("/api/reports");
      if (res.ok) {
        const data = await res.json();
        setReports(data);
      }
    } catch (err) {
      console.error("Failed to fetch reports", err);
    } finally {
      setReportsLoading(false);
    }
  };

  const fetchAssignedMeetings = async () => {
    setMeetingsLoading(true);
    try {
      const res = await fetch("/api/meetings");
      if (res.ok) {
        const data = await res.json();
        setAssignedMeetings(Array.isArray(data) ? data : data.meetings || []);
      }
    } catch (err) {
      console.error("Failed to fetch assigned meetings", err);
    } finally {
      setMeetingsLoading(false);
    }
  };

  const fetchNotifications = async () => {
    try {
      const res = await fetch("/api/notifications");
      if (res.ok) {
        const data = await res.json();
        setNotifications(data);
      }
    } catch (err) {
      console.error("Failed to load notifications", err);
    } finally {
      setNotifsLoading(false);
    }
  };

  useEffect(() => {
    const fetchUser = async () => {
      const { data: session } = await authClient.getSession();
      if (session?.user) {
        setUsername(session.user.name || session.user.username || "Coordinator");
      }
    };
    fetchUser();
    fetchNotifications();
    fetchReports();
    fetchAssignedMeetings();
  }, []);

  const handleMarkAsRead = async (id: string) => {
    try {
      const res = await fetch(`/api/notifications/${id}/read`, {
        method: "POST",
      });
      if (res.ok) {
        setNotifications((prev) =>
          prev.map((n) => (n.id === id ? { ...n, read: true } : n))
        );
        toast.success("Message marked as read");
      }
    } catch (err) {
      toast.error("Failed to update message status");
    }
  };



  const handleDeleteReport = async (id: string) => {
    if (!confirm("Are you sure you want to delete this draft report? This action cannot be undone.")) return;
    try {
      const res = await fetch(`/api/reports/${id}`, {
        method: "DELETE",
      });
      if (res.ok) {
        toast.success("Draft report deleted successfully");
        fetchReports();
      } else {
        const data = await res.json();
        toast.error(data.error || "Failed to delete report");
      }
    } catch (err) {
      toast.error("An error occurred while deleting the report");
    }
  };

  const deduplicatedReports = React.useMemo(() => {
    const seen = new Set<string>();
    return reports.filter((r) => {
      const key = r.meetingId || r.id;
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    });
  }, [reports]);

  const pendingAssignedMeetings = React.useMemo(() => {
    return assignedMeetings.filter((m) => !m.meetingReport && !m.report && !m.meetingReportId);
  }, [assignedMeetings]);

  const inReviewCount = reports.filter((r) => ["DRAFT", "SUBMITTED", "ZONE_LEADER_REVIEW", "STATE_LEADER_REVIEW", "ADMIN_REVIEW", "REQUEST_CHANGES"].includes(r.status)).length;
  const approvedCount = reports.filter((r) => r.status === "APPROVED").length;

  return (
    <DashboardLayout>
      <PullToRefresh onRefresh={async () => { await Promise.all([fetchReports(), fetchAssignedMeetings(), fetchNotifications()]); }}>
      <div className="role-dashboard space-y-3 text-left">
        {/* Compact Operational Header */}
        <DashboardOverview coordinator counts={[
          assignedMeetings.length,
          inReviewCount,
          approvedCount,
        ]}>
          <AppPageHeader
            title={username}
            subtitle="Coordinator workspace"
            actions={
              <>
                <button
                  onClick={() => router.push("/coordinator/received-meetings")}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-primary hover:bg-primary-hover px-3 h-9 text-xs font-semibold text-white transition-colors cursor-pointer"
                >
                  <Inbox className="h-3.5 w-3.5" />
                  <span>Received</span>
                </button>
                <button
                  aria-label="Confirmations"
                  onClick={() => router.push("/coordinator/confirmations")}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-border bg-card hover:bg-accent px-3 h-9 text-xs font-semibold text-foreground transition-colors cursor-pointer"
                >
                  <CalendarCheck className="h-3.5 w-3.5 text-amber-500" />
                  <span className="hidden sm:inline">Confirmations</span>
                </button>
              </>
            }
          />
        </DashboardOverview>

        {/* Compact 3-Metric Strip */}
        <div className="meeting-stats hidden md:grid grid-cols-3 gap-2">
          <div className="px-3 py-2 rounded-xl bg-card border border-border/70">
            <span className="text-[11px] font-medium text-muted-foreground block truncate">Assigned</span>
            <span className="text-lg font-semibold text-foreground">{assignedMeetings.length}</span>
          </div>
          <div className="px-3 py-2 rounded-xl bg-card border border-border/70">
            <span className="text-[11px] font-medium text-amber-600 dark:text-amber-400 block truncate">In Review</span>
            <span className="text-lg font-semibold text-amber-600 dark:text-amber-400">
              {inReviewCount}
            </span>
          </div>
          <div className="px-3 py-2 rounded-xl bg-card border border-border/70">
            <span className="text-[11px] font-medium text-emerald-600 dark:text-emerald-400 block truncate">Approved</span>
            <span className="text-lg font-semibold text-emerald-600 dark:text-emerald-400">
              {approvedCount}
            </span>
          </div>
        </div>

        {/* Prioritized Assigned Meetings & Pending Actions */}
        {pendingAssignedMeetings.length > 0 && (
          <div className="rounded-2xl border border-amber-500/30 bg-amber-500/5 p-3.5 space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Inbox className="h-4 w-4 text-amber-600 dark:text-amber-400" />
                <h2 className="text-xs font-semibold text-foreground">
                  Assigned Meetings Ready to Start ({pendingAssignedMeetings.length})
                </h2>
              </div>
              <button
                type="button"
                onClick={() => router.push("/coordinator/received-meetings")}
                className="text-xs font-semibold text-primary hover:underline cursor-pointer"
              >
                View all
              </button>
            </div>
            <div className="space-y-2">
              {pendingAssignedMeetings.slice(0, 3).map((m) => (
                <div
                  key={m.id}
                  className="p-3 rounded-xl bg-card border border-border/70 flex items-center justify-between gap-3"
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2">
                      <span className="text-[11px] font-mono font-semibold text-primary bg-primary/10 px-1.5 py-0.5 rounded">
                        {m.referenceId || m.meetingCode || "MEETING"}
                      </span>
                      <span className="text-xs font-semibold text-foreground truncate">
                        {m.organizerName ? `${m.organizerName} • ` : ""}
                        {[m.villagePlace, m.district, m.state].filter(Boolean).join(", ") || "Assigned Location"}
                      </span>
                    </div>
                    <p className="text-[11px] text-muted-foreground mt-0.5 truncate">
                      {m.meetingDate ? new Date(m.meetingDate).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" }) : "Scheduled"} • Verification Form pending
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => router.push("/coordinator/received-meetings")}
                    className="inline-flex items-center gap-1.5 h-9 px-3 rounded-xl bg-primary text-primary-foreground text-xs font-semibold hover:bg-primary/90 shrink-0 cursor-pointer"
                  >
                    <Play className="h-3 w-3" />
                    <span>Start Verification</span>
                  </button>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Clean Segmented Control */}
        <AppSegmentedTabs
          value={dashboardTab}
          onChange={(t) => setDashboardTab(t)}
          tabs={[
            { id: "reports", label: "Reports", count: deduplicatedReports.length, icon: <FileText className="h-3.5 w-3.5" /> },
            { id: "calendar", label: "Calendar", icon: <CalendarIcon className="h-3.5 w-3.5" /> },
            { id: "analytics", label: "Summary", icon: <BarChart3 className="h-3.5 w-3.5" /> },
          ]}
        />

        {/* Tab 1: Meeting Reports & Unified Form Tracking */}
        {dashboardTab === "reports" && (
          <div className="space-y-3 animate-fadeIn">
            {/* Dedicated 3-Form Assigned Meeting Workspace Cards */}
            {deduplicatedReports.length > 0 && (
              <div className="space-y-2.5">
                {deduplicatedReports.map((r) => {
                  const vStatus = (r.verificationSheet?.status || r.verificationStatus || "PENDING").toUpperCase();
                  const aStatus = (r.attendanceRecord?.status || r.attendanceStatus || "PENDING").toUpperCase();
                  const eStatus = (r.afterMeetingReport?.status || r.evaluationStatus || "PENDING").toUpperCase();
                  const unlocked = isVerificationFinallyApproved(vStatus);

                  const pendingStageLabel =
                    vStatus === "REJECTED" || vStatus === "REQUEST_CHANGES"
                      ? "Needs revision"
                      : vStatus === "FORWARDED_TO_ADMIN" || vStatus === "ADMIN_REVIEW"
                      ? "Pending Admin approval"
                      : vStatus === "FORWARDED_TO_STATE" || vStatus === "STATE_LEADER_REVIEW"
                      ? "Under State review"
                      : vStatus === "SUBMITTED" || vStatus === "ZONE_LEADER_REVIEW"
                      ? "Under Zone review"
                      : "Submit Verification first";

                  return (
                    <div
                      key={r.id}
                      className="meeting-item rounded-2xl bg-card border border-border/70 p-3.5 space-y-3 shadow-2xs"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className="text-[11px] font-mono font-semibold text-primary bg-primary/10 px-1.5 py-0.5 rounded">
                              {r.meetingReferenceId || r.reportId || "MTG"}
                            </span>
                            <h3 className="text-sm font-semibold text-foreground truncate">
                              {r.title || r.verificationSheet?.churchMinistryName || "Assigned Meeting"}
                            </h3>
                          </div>
                          <p className="text-xs text-muted-foreground mt-0.5 truncate">
                            {r.verificationSheet?.stateDistrictCity || r.location || "Location"} {r.verificationSheet?.meetingDates ? `• ${r.verificationSheet.meetingDates}` : ""}
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() => router.push(`/coordinator/report/${r.id}`)}
                          className="h-8 px-2.5 rounded-lg border border-border bg-background hover:bg-accent text-xs font-medium text-foreground inline-flex items-center gap-1 shrink-0 cursor-pointer"
                        >
                          <span>Workspace</span>
                          <ArrowRight className="h-3 w-3" />
                        </button>
                      </div>

                      {/* 3 Linked Forms: Verification, Attendance, After Meeting Evaluation */}
                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                        {/* 1. Verification */}
                        <button
                          type="button"
                          onClick={() => router.push(`/coordinator/report/${r.id}?step=1`)}
                          className="p-2.5 rounded-xl border border-border/70 bg-background hover:bg-accent/50 flex items-center justify-between gap-2 text-left cursor-pointer transition-colors"
                        >
                          <div className="min-w-0">
                            <span className="text-xs font-semibold text-foreground flex items-center gap-1.5">
                              <ClipboardList className="h-3.5 w-3.5 text-primary shrink-0" />
                              <span className="truncate">Verification</span>
                            </span>
                            <span className="text-[11px] text-muted-foreground block mt-0.5">Step 1</span>
                          </div>
                          <FormStatusBadge status={vStatus} size="sm" />
                        </button>

                        {/* 2. Attendance */}
                        <button
                          type="button"
                          disabled={!unlocked}
                          onClick={() => unlocked && router.push(`/coordinator/report/${r.id}?step=2`)}
                          className={`p-2.5 rounded-xl border flex items-center justify-between gap-2 text-left transition-colors ${
                            unlocked
                              ? "border-border/70 bg-background hover:bg-accent/50 cursor-pointer"
                              : "border-border/40 bg-muted/40 opacity-70 cursor-not-allowed"
                          }`}
                        >
                          <div className="min-w-0">
                            <span className="text-xs font-semibold text-foreground flex items-center gap-1.5">
                              {unlocked ? (
                                <FileSpreadsheet className="h-3.5 w-3.5 text-emerald-600 shrink-0" />
                              ) : (
                                <Lock className="h-3.5 w-3.5 text-muted-foreground shrink-0" />
                              )}
                              <span className="truncate">Attendance</span>
                            </span>
                            <span className="text-[11px] text-muted-foreground block mt-0.5">
                              {unlocked ? "Unlocked" : pendingStageLabel}
                            </span>
                          </div>
                          <FormStatusBadge status={aStatus} isLocked={!unlocked} size="sm" />
                        </button>

                        {/* 3. After-Meeting Evaluation */}
                        <button
                          type="button"
                          disabled={!unlocked}
                          onClick={() => unlocked && router.push(`/coordinator/report/${r.id}?step=3`)}
                          className={`p-2.5 rounded-xl border flex items-center justify-between gap-2 text-left transition-colors ${
                            unlocked
                              ? "border-border/70 bg-background hover:bg-accent/50 cursor-pointer"
                              : "border-border/40 bg-muted/40 opacity-70 cursor-not-allowed"
                          }`}
                        >
                          <div className="min-w-0">
                            <span className="text-xs font-semibold text-foreground flex items-center gap-1.5">
                              {unlocked ? (
                                <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600 shrink-0" />
                              ) : (
                                <Lock className="h-3.5 w-3.5 text-muted-foreground shrink-0" />
                              )}
                              <span className="truncate">Evaluation</span>
                            </span>
                            <span className="text-[11px] text-muted-foreground block mt-0.5">
                              {unlocked ? "Unlocked" : pendingStageLabel}
                            </span>
                          </div>
                          <FormStatusBadge status={eStatus} isLocked={!unlocked} size="sm" />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}

            <div className="glass-card rounded-2xl text-left p-4 sm:p-6">
              <FormTrackingTable
                reports={deduplicatedReports}
                loading={reportsLoading || meetingsLoading}
                currentRole="COORDINATOR"
                currentUsername={username}
                onRefresh={() => {
                  fetchReports();
                  fetchAssignedMeetings();
                }}
                title="My Meeting Reports & Form Tracking"
                subtitle="Track submitted forms through Coordinator → Zonal Leader → State Leader → Admin workflow stages."
              />
            </div>
          </div>
        )}

        {/* Tab 2: Meetings Calendar View */}
        {dashboardTab === "calendar" && (
          <div className="space-y-4 animate-fadeIn text-left">
            <CompletedVerificationsCalendar
              verifications={calendarVerifications}
              loading={reportsLoading}
              canEdit={true}
            />
          </div>
        )}

        {/* Tab 3: Monthly Summary & Charts */}
        {dashboardTab === "analytics" && (
          <div className="glass-card rounded-2xl text-left p-4 sm:p-6 animate-fadeIn">
            <MonthlySummary role="COORDINATOR" user={user} language={language} />
          </div>
        )}
      </div>
      </PullToRefresh>
    </DashboardLayout>
  );
}
