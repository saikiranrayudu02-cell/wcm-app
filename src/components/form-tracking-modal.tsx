"use client";

import React, { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { 
  X, FileCheck, ClipboardList, FileSpreadsheet, Lock, CheckCircle2, 
  ArrowUpRight, AlertCircle, Loader2, Send, MessageSquare, History, Pencil, ExternalLink
} from "lucide-react";
import { toast } from "sonner";
import { FormStatusBadge } from "@/components/form-status-badge";
import { WorkflowTimeline } from "@/components/workflow-timeline";

export interface FormTrackingModalProps {
  isOpen: boolean;
  onClose: () => void;
  reportId: string | null;
  currentRole: "COORDINATOR" | "ZONE_LEADER" | "STATE_LEADER" | "ADMIN" | "LEADER";
  currentUsername?: string;
  onUpdated?: () => void;
}

export function FormTrackingModal({
  isOpen,
  onClose,
  reportId,
  currentRole,
  currentUsername,
  onUpdated,
}: FormTrackingModalProps) {
  const router = useRouter();
  const [loading, setLoading] = useState(true);
  const [report, setReport] = useState<any | null>(null);
  const [activeTab, setActiveTab] = useState<1 | 2 | 3>(1);
  const [commentText, setCommentText] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const fetchMeeting = async () => {
    if (!reportId) return;
    setLoading(true);
    try {
      const res = await fetch(`/api/reports/${reportId}`);
      if (res.ok) {
        const data = await res.json();
        setReport(data);
      } else {
        toast.error("Failed to load meeting details");
        onClose();
      }
    } catch {
      toast.error("An error occurred loading meeting details");
      onClose();
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (isOpen && reportId) {
      fetchMeeting();
      setCommentText("");
      setActiveTab(1);
    }
  }, [isOpen, reportId]);

  if (!isOpen || !reportId) return null;

  const handleReviewAction = async (formType: "VERIFICATION" | "ATTENDANCE" | "EVALUATION", action: "FORWARD" | "APPROVE" | "REJECT") => {
    if (action === "REJECT" && !commentText.trim()) {
      toast.error("A comment is required to reject or request corrections.");
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch(`/api/reports/${reportId}/review`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          formType,
          action,
          comment: commentText.trim() || undefined,
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Failed to submit review");
      }

      toast.success(`${formType} Form review recorded successfully`);
      setCommentText("");
      await fetchMeeting();
      if (onUpdated) onUpdated();
    } catch (err: any) {
      toast.error(err.message || "An error occurred");
    } finally {
      setSubmitting(false);
    }
  };

  const vStatus = report?.verificationStatus || report?.verification?.status || "PENDING";
  const aStatus = report?.attendanceStatus || report?.attendance?.status || "PENDING";
  const rStatus = report?.evaluationStatus || report?.report?.status || "PENDING";

  const isAttendanceLocked = vStatus !== "COMPLETED";
  const isEvaluationLocked = vStatus !== "COMPLETED";

  // Check if current user role can review the active form at its current stage
  const canReview = (status: string) => {
    if (currentRole === "ZONE_LEADER") {
      return status === "SUBMITTED";
    }
    if (currentRole === "STATE_LEADER") {
      return status === "FORWARDED_TO_STATE";
    }
    if (currentRole === "ADMIN") {
      return status === "FORWARDED_TO_ADMIN" || status === "SUBMITTED" || status === "FORWARDED_TO_STATE";
    }
    return false;
  };

  const getForwardButtonLabel = () => {
    if (currentRole === "ZONE_LEADER") return "Forward to State Leader";
    if (currentRole === "STATE_LEADER") return "Forward to Admin";
    if (currentRole === "ADMIN") return "Approve & Mark Completed";
    return "Approve";
  };

  const currentFormType: "VERIFICATION" | "ATTENDANCE" | "EVALUATION" =
    activeTab === 1 ? "VERIFICATION" : activeTab === 2 ? "ATTENDANCE" : "EVALUATION";
  const currentStatus = activeTab === 1 ? vStatus : activeTab === 2 ? aStatus : rStatus;
  const isCurrentLocked = activeTab === 2 ? isAttendanceLocked : activeTab === 3 ? isEvaluationLocked : false;

  const currentFormData = activeTab === 1 ? report?.verification : activeTab === 2 ? report?.attendance : report?.report;

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/60 backdrop-blur-sm p-0 sm:p-4 overflow-y-auto animate-fadeIn">
      <div className="relative w-full max-w-4xl bg-card border-t sm:border border-border rounded-t-3xl sm:rounded-2xl shadow-2xl max-h-[92dvh] flex flex-col text-left sm:my-auto overflow-hidden animate-sheetSlideUp sm:animate-modal pb-[var(--sab)] sm:pb-0">
        <div className="sm:hidden pt-2.5 pb-1 flex justify-center shrink-0 bg-muted/40">
          <div className="h-1.5 w-11 rounded-full bg-border" />
        </div>
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-border shrink-0 bg-muted/40">
          <div>
            <div className="flex items-center gap-2.5 flex-wrap">
              <span className="font-mono text-xs font-black px-2.5 py-0.5 rounded-lg bg-indigo-500/15 text-indigo-700 dark:text-indigo-300 border border-indigo-500/30">
                {report?.meetingReferenceId || report?.identity?.meetingReferenceId || report?.reportId || "..."}
              </span>
              <h3 className="text-base font-black text-foreground uppercase tracking-wider">
                {report?.title || `Outreach Meeting ${report?.meetingReferenceId || report?.reportId}`}
              </h3>
              <span className="inline-flex rounded-full bg-blue-500/10 px-2 py-0.5 text-[10px] font-bold text-blue-700 dark:text-blue-400 border border-blue-500/20">
                Status: {report?.status?.replace(/_/g, " ")} (v{report?.version || 1})
              </span>
            </div>
            <p className="text-[11px] text-muted-foreground mt-1">
              Coordinator: <strong className="text-foreground">{report?.coordinatorName || report?.leader?.name || report?.leader?.username || "Coordinator"}</strong>
              {(report?.geography?.areaLabel || report?.areaLabel || report?.leader?.zone) && ` • Area: ${report?.geography?.areaLabel || report?.areaLabel || report?.leader?.zone}`}
              {(report?.geography?.state || report?.state || report?.leader?.state) && ` • State: ${report?.geography?.state || report?.state || report?.leader?.state}`}
              {(report?.geography?.district || report?.district || report?.verification?.district) && ` • District: ${report?.geography?.district || report?.district || report?.verification?.district}`}
              {(report?.geography?.village || report?.village || report?.meetingAssignment?.villagePlace) && ` • Village: ${report?.geography?.village || report?.village || report?.meetingAssignment?.villagePlace}`}
            </p>
          </div>
          <button
            onClick={onClose}
            className="rounded-xl p-2 text-muted-foreground hover:bg-muted hover:text-foreground transition-colors cursor-pointer"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* 3 Forms Navigation Tabs */}
        <div className="grid grid-cols-3 border-b border-border bg-muted/30 px-4 pt-2 gap-2 shrink-0">
          <button
            onClick={() => setActiveTab(1)}
            className={`flex items-center justify-center gap-2 py-3 px-3 rounded-t-xl text-xs font-bold uppercase tracking-wider transition-all cursor-pointer border-b-2 ${
              activeTab === 1
                ? "bg-card text-foreground border-indigo-500 shadow-sm"
                : "text-muted-foreground hover:text-foreground border-transparent"
            }`}
          >
            <FileCheck className="h-4 w-4" />
            <span className="truncate">1. Verification</span>
            <FormStatusBadge status={vStatus} size="sm" />
          </button>

          <button
            onClick={() => setActiveTab(2)}
            className={`flex items-center justify-center gap-2 py-3 px-3 rounded-t-xl text-xs font-bold uppercase tracking-wider transition-all cursor-pointer border-b-2 ${
              activeTab === 2
                ? "bg-card text-foreground border-indigo-500 shadow-sm"
                : "text-muted-foreground hover:text-foreground border-transparent"
            }`}
          >
            {isAttendanceLocked ? <Lock className="h-4 w-4 text-amber-500 dark:text-amber-400" /> : <FileSpreadsheet className="h-4 w-4" />}
            <span className="truncate">2. Attendance</span>
            <FormStatusBadge status={aStatus} isLocked={isAttendanceLocked} size="sm" />
          </button>

          <button
            onClick={() => setActiveTab(3)}
            className={`flex items-center justify-center gap-2 py-3 px-3 rounded-t-xl text-xs font-bold uppercase tracking-wider transition-all cursor-pointer border-b-2 ${
              activeTab === 3
                ? "bg-card text-foreground border-indigo-500 shadow-sm"
                : "text-muted-foreground hover:text-foreground border-transparent"
            }`}
          >
            {isEvaluationLocked ? <Lock className="h-4 w-4 text-amber-500 dark:text-amber-400" /> : <ClipboardList className="h-4 w-4" />}
            <span className="truncate">3. Evaluation</span>
            <FormStatusBadge status={rStatus} isLocked={isEvaluationLocked} size="sm" />
          </button>
        </div>

        {/* Content Body */}
        <div className="flex-1 overflow-y-auto p-6 space-y-6">
          {loading ? (
            <div className="py-16 flex flex-col items-center justify-center gap-2 text-muted-foreground">
              <Loader2 className="h-8 w-8 animate-spin text-primary" />
              <span className="text-xs font-bold uppercase tracking-wider">Loading tracking details...</span>
            </div>
          ) : report ? (
            <div className="space-y-6 animate-fadeIn">
              {/* 1. WORKFLOW TIMELINE COMPONENT (Identical across all 3 roles) */}
              <WorkflowTimeline
                formType={currentFormType}
                status={currentStatus}
                isLocked={isCurrentLocked}
                auditLogs={report.auditLogs || []}
                submittedAt={currentFormData?.submittedAt}
                approvedAt={currentFormData?.approvedAt}
                rejectedAt={currentFormData?.rejectedAt}
                coordinatorName={report.leader?.name || report.leader?.username}
                reviewerComments={report.reviewerComments || []}
              />

              {/* 2. Review Action Toolbar (If user has authority to review current form at this stage) */}
              {canReview(currentStatus) && (
                <div className="p-4 rounded-2xl bg-indigo-500/10 border border-indigo-500/30 space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-black uppercase tracking-wider text-indigo-700 dark:text-indigo-300 flex items-center gap-1.5">
                      <Send className="h-3.5 w-3.5 text-primary" />
                      Review Decision Action Required
                    </span>
                    <span className="text-[10px] font-mono text-indigo-700/70 dark:text-indigo-300/60 font-bold">
                      Your Role: {currentRole}
                    </span>
                  </div>

                  <div>
                    <label className="block text-[10px] font-bold text-muted-foreground uppercase tracking-widest mb-1.5">
                      Feedback / Remarks / Revision Notes (Required for Rejection)
                    </label>
                    <textarea
                      rows={2}
                      value={commentText}
                      onChange={(e) => setCommentText(e.target.value)}
                      placeholder="Add review notes, instructions, or reason for return..."
                      className="w-full rounded-xl border border-input bg-background px-3.5 py-2 text-xs text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-indigo-400/40"
                    />
                  </div>

                  <div className="flex items-center justify-end gap-2.5 pt-1">
                    <button
                      type="button"
                      disabled={submitting}
                      onClick={() => handleReviewAction(currentFormType, "REJECT")}
                      className="px-4 py-2 rounded-xl border border-rose-500/40 bg-rose-500/15 hover:bg-rose-500/25 text-rose-700 dark:text-rose-300 text-xs font-bold uppercase tracking-wider transition-colors cursor-pointer disabled:opacity-50"
                    >
                      {submitting ? "Processing..." : "Return for Corrections"}
                    </button>
                    <button
                      type="button"
                      disabled={submitting}
                      onClick={() => handleReviewAction(currentFormType, "FORWARD")}
                      className="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-bold uppercase tracking-wider transition-colors cursor-pointer shadow-sm disabled:opacity-50 flex items-center gap-1.5"
                    >
                      {submitting ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <ArrowUpRight className="h-3.5 w-3.5" />}
                      {getForwardButtonLabel()}
                    </button>
                  </div>
                </div>
              )}

              {/* 3. Form Data Details for Active Tab */}
              {activeTab === 1 && (
                <div className="space-y-4">
                  <h4 className="text-xs font-black text-foreground uppercase tracking-wider flex items-center gap-2 border-b border-border pb-2">
                    <FileCheck className="h-4 w-4 text-primary" />
                    Verification Sheet Data
                  </h4>

                  {report.verification ? (
                    <div className="space-y-3 bg-muted/40 border border-border rounded-xl p-4 text-xs font-semibold">
                      {/* Basic & Meeting */}
                      <div>
                        <span className="text-[10px] font-black uppercase tracking-wider text-primary block mb-2 border-b border-border pb-1">Basic & Meeting Details</span>
                        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                          <div><span className="text-muted-foreground uppercase text-[9px] font-bold block mb-0.5">Convener Name</span><span className="text-foreground font-bold">{report.verification.convenerName || "N/A"}</span></div>
                          <div><span className="text-muted-foreground uppercase text-[9px] font-bold block mb-0.5">Church Ministry</span><span className="text-foreground font-bold">{report.verification.churchMinistryName || "N/A"}</span></div>
                          <div><span className="text-muted-foreground uppercase text-[9px] font-bold block mb-0.5">Location</span><span className="text-foreground">{report.verification.stateDistrictCity || "N/A"}</span></div>
                          <div><span className="text-muted-foreground uppercase text-[9px] font-bold block mb-0.5">Contact</span><span className="text-primary">{report.verification.contactNumber || "N/A"}</span></div>
                          <div><span className="text-muted-foreground uppercase text-[9px] font-bold block mb-0.5">Dates / Days</span><span className="text-foreground">{report.verification.meetingDates || "N/A"} ({report.verification.numberOfDays || 0} days)</span></div>
                          <div><span className="text-muted-foreground uppercase text-[9px] font-bold block mb-0.5">Expected Attendance</span><span className="text-emerald-600 dark:text-emerald-400 font-bold">{report.verification.expectedAttendance || 0} attendees</span></div>
                        </div>
                      </div>

                      {/* Ministry Background */}
                      <div>
                        <span className="text-[10px] font-black uppercase tracking-wider text-primary block mb-2 border-b border-border pb-1">Ministry Background</span>
                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                          <div><span className="text-muted-foreground uppercase text-[9px] font-bold block mb-0.5">Years of Ministry</span><span className="text-foreground font-bold">{report.verification.yearsOfMinistry || 0} Years</span></div>
                          <div><span className="text-muted-foreground uppercase text-[9px] font-bold block mb-0.5">Church Members</span><span className="text-foreground font-bold">{report.verification.churchMembers || 0}</span></div>
                          <div><span className="text-muted-foreground uppercase text-[9px] font-bold block mb-0.5">Workers & Leaders</span><span className="text-foreground font-bold">{report.verification.workersLeaders || 0}</span></div>
                        </div>
                      </div>

                      {/* WCM Connection */}
                      <div>
                        <span className="text-[10px] font-black uppercase tracking-wider text-primary block mb-2 border-b border-border pb-1">WCM Connection</span>
                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                          <div><span className="text-muted-foreground uppercase text-[9px] font-bold block mb-0.5">Know About WCM</span><span className="text-foreground">{report.verification.knowAboutWcm || "N/A"}</span></div>
                          <div><span className="text-muted-foreground uppercase text-[9px] font-bold block mb-0.5">Read WCM Books?</span><span className="text-foreground font-bold">{report.verification.readWcmBooks ? "Yes" : "No"}</span></div>
                          <div><span className="text-muted-foreground uppercase text-[9px] font-bold block mb-0.5">Attended Prophet Kiran Meeting?</span><span className="text-foreground font-bold">{report.verification.attendedProphetMeeting ? "Yes" : "No"}</span></div>
                        </div>
                      </div>

                      {/* Arrangements */}
                      <div>
                        <span className="text-[10px] font-black uppercase tracking-wider text-primary block mb-2 border-b border-border pb-1">Arrangements</span>
                        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                          <div><span className="text-muted-foreground uppercase text-[9px] font-bold block mb-0.5">Hall & Stage</span><span className="text-foreground">{report.verification.meetingHallStage || "N/A"}</span></div>
                          <div><span className="text-muted-foreground uppercase text-[9px] font-bold block mb-0.5">Sound System</span><span className="text-foreground">{report.verification.soundSystem || "N/A"}</span></div>
                          <div><span className="text-muted-foreground uppercase text-[9px] font-bold block mb-0.5">Accommodation</span><span className="text-foreground">{report.verification.accommodationTeam || "N/A"}</span></div>
                          <div><span className="text-muted-foreground uppercase text-[9px] font-bold block mb-0.5">Volunteer Support</span><span className="text-foreground">{report.verification.volunteerSupport || "N/A"}</span></div>
                        </div>
                      </div>
                    </div>
                  ) : (
                    <p className="text-xs text-muted-foreground italic">No verification sheet entered yet.</p>
                  )}
                </div>
              )}

              {activeTab === 2 && (
                <div className="space-y-4">
                  <h4 className="text-xs font-black text-foreground uppercase tracking-wider flex items-center gap-2 border-b border-border pb-2">
                    <FileSpreadsheet className="h-4 w-4 text-primary" />
                    Attendance Record Data
                  </h4>

                  {isAttendanceLocked ? (
                    <div className="p-4 rounded-xl bg-amber-500/10 border border-amber-500/30 text-amber-700 dark:text-amber-300 text-xs flex items-center gap-2 font-medium">
                      <Lock className="h-4 w-4 shrink-0" />
                      <span>This form is locked until the Verification Form completes the approval sequence and receives final approval.</span>
                    </div>
                  ) : report.attendance ? (
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 text-xs bg-muted/40 border border-border rounded-xl p-4 font-semibold">
                      <div><span className="text-muted-foreground uppercase block font-black text-[9px] tracking-wider mb-0.5">Meeting Date</span><span className="text-foreground font-bold">{new Date(report.attendance.date).toLocaleDateString()}</span></div>
                      <div><span className="text-muted-foreground uppercase block font-black text-[9px] tracking-wider mb-0.5">Location</span><span className="text-foreground font-bold">{report.attendance.location || "N/A"}</span></div>
                      <div><span className="text-muted-foreground uppercase block font-black text-[9px] tracking-wider mb-0.5">Field Executer</span><span className="text-foreground">{report.attendance.fieldExecuter || "N/A"}</span></div>
                      <div><span className="text-muted-foreground uppercase block font-black text-[9px] tracking-wider mb-0.5">Coordinator</span><span className="text-foreground">{report.attendance.coordinator || "N/A"}</span></div>
                      <div><span className="text-muted-foreground uppercase block font-black text-[9px] tracking-wider mb-0.5">Members Attended</span><span className="text-emerald-600 dark:text-emerald-400 font-bold">{report.attendance.membersAttended || 0}</span></div>
                      <div><span className="text-muted-foreground uppercase block font-black text-[9px] tracking-wider mb-0.5">Pastors Attended</span><span className="text-primary font-bold">{report.attendance.pastorsAttended || 0}</span></div>
                      <div><span className="text-muted-foreground uppercase block font-black text-[9px] tracking-wider mb-0.5">Total Attended</span><span className="text-foreground font-black text-sm">{(report.attendance.membersAttended || 0) + (report.attendance.pastorsAttended || 0)}</span></div>
                      <div className="sm:col-span-2 lg:col-span-3"><span className="text-muted-foreground uppercase block font-black text-[9px] tracking-wider mb-0.5">Remarks</span><p className="text-foreground whitespace-pre-wrap">{report.attendance.remarks || "None"}</p></div>
                    </div>
                  ) : (
                    <p className="text-xs text-muted-foreground italic">No attendance record submitted yet.</p>
                  )}
                </div>
              )}

              {activeTab === 3 && (
                <div className="space-y-4">
                  <h4 className="text-xs font-black text-foreground uppercase tracking-wider flex items-center gap-2 border-b border-border pb-2">
                    <ClipboardList className="h-4 w-4 text-primary" />
                    After-Meeting Evaluation Data
                  </h4>

                  {isEvaluationLocked ? (
                    <div className="p-4 rounded-xl bg-amber-500/10 border border-amber-500/30 text-amber-700 dark:text-amber-300 text-xs flex items-center gap-2 font-medium">
                      <Lock className="h-4 w-4 shrink-0" />
                      <span>This form is locked until the Verification Form completes the approval sequence and receives final approval.</span>
                    </div>
                  ) : report.report ? (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs bg-muted/40 border border-border rounded-xl p-4 font-semibold">
                      <div className="sm:col-span-2"><span className="text-muted-foreground uppercase block font-black text-[9px] tracking-wider mb-0.5">Overall Outcome</span><p className="text-foreground font-bold">{report.report.overallMeetingOutcome || "N/A"}</p></div>
                      <div className="sm:col-span-2"><span className="text-muted-foreground uppercase block font-black text-[9px] tracking-wider mb-0.5">Congregation Response</span><p className="text-foreground">{report.report.congregationResponse || "N/A"}</p></div>
                      <div><span className="text-muted-foreground uppercase block font-black text-[9px] tracking-wider mb-0.5">Continue Fellowship?</span><span className="text-foreground font-bold">{report.report.continueFellowship ? "Yes" : "No"}</span></div>
                      <div><span className="text-muted-foreground uppercase block font-black text-[9px] tracking-wider mb-0.5">Following WCM Members</span><span className="text-primary font-bold">{report.report.followingWcmMembersCount || 0}</span></div>
                      <div><span className="text-muted-foreground uppercase block font-black text-[9px] tracking-wider mb-0.5">Local Church Influence</span><span className="text-foreground">{report.report.localChurchInfluence || "N/A"}</span></div>
                      <div><span className="text-muted-foreground uppercase block font-black text-[9px] tracking-wider mb-0.5">Network of Pastors</span><span className="text-foreground">{report.report.networkOfPastors || "N/A"}</span></div>
                      <div><span className="text-muted-foreground uppercase block font-black text-[9px] tracking-wider mb-0.5">Strengths</span><p className="text-foreground whitespace-pre-wrap">{report.report.strengthsObserved || "None"}</p></div>
                      <div><span className="text-muted-foreground uppercase block font-black text-[9px] tracking-wider mb-0.5">Challenges</span><p className="text-foreground whitespace-pre-wrap">{report.report.challengesObserved || "None"}</p></div>
                      <div className="sm:col-span-2"><span className="text-muted-foreground uppercase block font-black text-[9px] tracking-wider mb-0.5">Opportunity for WCM</span><p className="text-foreground whitespace-pre-wrap">{report.report.opportunityForWcm || "None"}</p></div>
                      <div className="sm:col-span-2"><span className="text-muted-foreground uppercase block font-black text-[9px] tracking-wider mb-0.5">Future Opportunities</span><p className="text-foreground">{report.report.futureOpportunities?.join(", ") || "None"}</p></div>
                      <div><span className="text-muted-foreground uppercase block font-black text-[9px] tracking-wider mb-0.5">Coordinator</span><span className="text-foreground font-bold">{report.report.coordinatorName || "N/A"} ({report.report.designation || "N/A"})</span></div>
                      <div><span className="text-muted-foreground uppercase block font-black text-[9px] tracking-wider mb-0.5">Signature</span><span className="font-mono text-primary font-bold">{report.report.signature || "N/A"}</span></div>
                    </div>
                  ) : (
                    <p className="text-xs text-muted-foreground italic">No evaluation report submitted yet.</p>
                  )}
                </div>
              )}

              {/* 4. Complete Activity Log & Audit History */}
              <div className="space-y-3 pt-2">
                <h4 className="font-black text-xs text-muted-foreground uppercase tracking-wider border-b border-border pb-2 flex items-center gap-1.5">
                  <History className="h-3.5 w-3.5 text-primary" />
                  Complete Activity Log & Audit History
                </h4>
                <div className="space-y-2 max-h-48 overflow-y-auto pr-1">
                  {report.auditLogs && report.auditLogs.length > 0 ? (
                    report.auditLogs.map((log: any) => (
                      <div
                        key={log.id}
                        className="text-xs font-semibold text-foreground flex flex-col sm:flex-row justify-between gap-1 p-2.5 rounded-xl bg-muted/40 border border-border"
                      >
                        <div>
                          <strong className="text-foreground font-bold">{log.action?.replace(/_/g, " ")}:</strong>{" "}
                          <span className="text-muted-foreground">{log.details}</span>
                          {log.actor && (
                            <span className="text-[10px] text-primary block mt-0.5">
                              Actor: {log.actor.username} ({log.actor.role})
                            </span>
                          )}
                        </div>
                        <span className="text-[10px] text-muted-foreground font-mono shrink-0 self-start sm:self-center">
                          {new Date(log.createdAt).toLocaleDateString([], { month: "short", day: "numeric", year: "numeric" })}{" "}
                          {new Date(log.createdAt).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}
                        </span>
                      </div>
                    ))
                  ) : (
                    <p className="text-xs text-muted-foreground italic">No audit records logged yet.</p>
                  )}
                </div>
              </div>
            </div>
          ) : null}
        </div>

        {/* Footer */}
        <div className="flex items-center justify-between px-6 py-4 border-t border-border bg-muted/40 shrink-0">
          <div>
            {(currentRole === "COORDINATOR" || currentRole === "LEADER") && report && (
              <button
                type="button"
                onClick={() => {
                  onClose();
                  router.push(`/coordinator/report/${report.id}`);
                }}
                className="inline-flex items-center gap-1.5 text-xs font-bold text-primary hover:underline uppercase tracking-wider cursor-pointer"
              >
                <Pencil className="h-3.5 w-3.5" />
                Open Form Editor
              </button>
            )}
          </div>
          <button
            onClick={onClose}
            className="rounded-xl border border-border px-5 py-2 text-xs font-bold uppercase tracking-wider text-foreground hover:bg-muted transition-colors cursor-pointer"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
}
