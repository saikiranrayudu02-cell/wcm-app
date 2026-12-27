"use client";

import React, { useEffect, useState } from "react";
import { 
  X, FileCheck, ClipboardList, FileSpreadsheet, Lock, CheckCircle2, 
  ArrowUpRight, AlertCircle, Loader2, Send, MessageSquare 
} from "lucide-react";
import { toast } from "sonner";
import { FormStatusBadge } from "@/components/form-status-badge";
import { SubmittedDocumentView } from "@/components/documents/SubmittedDocumentView";

interface MeetingReviewModalProps {
  isOpen: boolean;
  onClose: () => void;
  reportId: string | null;
  role: "ZONE_LEADER" | "STATE_LEADER" | "ADMIN";
  username: string;
  onUpdated?: () => void;
}

export function MeetingReviewModal({
  isOpen,
  onClose,
  reportId,
  role,
  username,
  onUpdated,
}: MeetingReviewModalProps) {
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
      toast.error("An error occurred loading meeting");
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
      toast.error("A comment is required to reject a form.");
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

  // Check if current user role can review a form at its current stage
  const canReview = (status: string) => {
    if (role === "ZONE_LEADER") {
      return status === "SUBMITTED";
    }
    if (role === "STATE_LEADER") {
      return status === "FORWARDED_TO_STATE";
    }
    if (role === "ADMIN") {
      return status === "FORWARDED_TO_ADMIN";
    }
    return false;
  };

  const getForwardButtonLabel = () => {
    if (role === "ZONE_LEADER") return "Forward to State Leader";
    if (role === "STATE_LEADER") return "Forward to Admin";
    if (role === "ADMIN") return "Approve & Mark Completed";
    return "Approve";
  };

  const comments = report?.reviewerComments || [];
  const vComments = comments.filter((c: any) => c.formType === "VERIFICATION" || !c.formType);
  const aComments = comments.filter((c: any) => c.formType === "ATTENDANCE");
  const rComments = comments.filter((c: any) => c.formType === "EVALUATION" || c.formType === "AFTER_MEETING");

  return (
    <div className="form-overlay fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/60 backdrop-blur-sm p-0 sm:p-4 overflow-y-auto animate-fadeIn">
      <div className="relative w-full max-w-5xl bg-card border-t sm:border border-border rounded-none sm:rounded-2xl shadow-2xl h-dvh sm:h-auto sm:max-h-[92dvh] flex flex-col text-left sm:my-auto overflow-hidden animate-sheetSlideUp sm:animate-modal pb-[var(--sab)] sm:pb-0">
        <div className="sm:hidden pt-2.5 pb-1 flex justify-center shrink-0 bg-muted/40">
          <div className="h-1.5 w-11 rounded-full bg-border" />
        </div>
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-border shrink-0 bg-muted/40">
          <div>
            <div className="flex items-center gap-2.5">
              <span className="font-mono text-xs font-black px-2.5 py-0.5 rounded-lg bg-indigo-500/15 text-indigo-700 dark:text-indigo-300 border border-indigo-500/30">
                {report?.meetingReferenceId || report?.identity?.meetingReferenceId || report?.reportId || "..."}
              </span>
              <h3 className="text-base font-black text-foreground uppercase tracking-wider">
                {report?.verification?.churchMinistryName || report?.title || report?.convenerName || report?.meetingReferenceId || report?.reportId}
              </h3>
            </div>
            <p className="text-[11px] text-muted-foreground mt-1">
              Coordinator: <strong className="text-foreground">{report?.coordinatorName || report?.leader?.name || report?.leader?.username}</strong>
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

        {/* 3 Forms Tabs */}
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
              <span className="text-xs font-bold uppercase tracking-wider">Loading form details...</span>
            </div>
          ) : report ? (
            <>
              {/* TAB 1: VERIFICATION SHEET */}
              {activeTab === 1 && (
                <div className="space-y-5 animate-fadeIn">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between pb-3 border-b border-border gap-2">
                    <div>
                      <h4 className="text-sm font-black text-foreground uppercase tracking-wider flex items-center gap-2">
                        <FileCheck className="h-4.5 w-4.5 text-primary" />
                        Verification Sheet — Complete Record
                      </h4>
                      {report.verification?.submittedAt && (
                        <span className="text-[10px] text-muted-foreground block mt-0.5">
                          Submitted on: <strong className="text-foreground">{new Date(report.verification.submittedAt).toLocaleDateString()} {new Date(report.verification.submittedAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</strong>
                        </span>
                      )}
                    </div>
                    <FormStatusBadge status={vStatus} />
                  </div>

                  {report.verification ? (
                    <SubmittedDocumentView report={report} formType="VERIFICATION" />
                  ) : (
                    <p className="text-xs text-muted-foreground italic">Verification form not filled yet.</p>
                  )}

                  {/* Comments for Verification */}
                  {vComments.length > 0 && (
                    <div className="space-y-2">
                      <span className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">Review Comments</span>
                      <div className="space-y-1.5">
                        {vComments.map((c: any, i: number) => (
                          <div key={i} className="text-xs p-3 rounded-xl bg-muted/40 border border-border text-muted-foreground">
                            <span className="font-bold text-foreground block text-[10px] uppercase">{c.reviewer?.username || "Reviewer"}</span>
                            "{c.comment}"
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* Review Action Controls */}
                  {canReview(vStatus) && (
                    <div className="adaptive-panel rounded-2xl border border-indigo-500/30 bg-indigo-500/10 p-5 space-y-4">
                      <h5 className="text-xs font-black text-foreground uppercase tracking-wider">
                        Action Required: Review Verification Form
                      </h5>
                      <textarea
                        rows={2}
                        value={commentText}
                        onChange={(e) => setCommentText(e.target.value)}
                        placeholder="Feedback or reason (required if rejecting)..."
                        className="w-full rounded-xl border border-input bg-background px-4 py-2.5 text-xs text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-indigo-400/20"
                      />
                      <div className="flex items-center justify-end gap-3">
                        <button
                          onClick={() => handleReviewAction("VERIFICATION", "REJECT")}
                          disabled={submitting}
                          className="px-4 py-2 rounded-xl bg-rose-500/15 hover:bg-rose-500/25 text-rose-700 dark:text-rose-300 text-xs font-bold uppercase tracking-wider transition-colors cursor-pointer border border-rose-500/30"
                        >
                          Reject
                        </button>
                        <button
                          onClick={() => handleReviewAction("VERIFICATION", role === "ADMIN" ? "APPROVE" : "FORWARD")}
                          disabled={submitting}
                          className="px-5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-bold uppercase tracking-wider transition-colors cursor-pointer shadow-md"
                        >
                          {submitting ? <Loader2 className="h-4 w-4 animate-spin" /> : getForwardButtonLabel()}
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              )}

              {/* TAB 2: ATTENDANCE RECORD */}
              {activeTab === 2 && (
                <div className="space-y-5 animate-fadeIn">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between pb-3 border-b border-border gap-2">
                    <div>
                      <h4 className="text-sm font-black text-foreground uppercase tracking-wider flex items-center gap-2">
                        <FileSpreadsheet className="h-4.5 w-4.5 text-primary" />
                        Attendance Form — Complete Record
                      </h4>
                      {report.attendance?.submittedAt && (
                        <span className="text-[10px] text-muted-foreground block mt-0.5">
                          Submitted on: <strong className="text-foreground">{new Date(report.attendance.submittedAt).toLocaleDateString()} {new Date(report.attendance.submittedAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</strong>
                        </span>
                      )}
                    </div>
                    <FormStatusBadge status={aStatus} isLocked={isAttendanceLocked} />
                  </div>

                  {isAttendanceLocked ? (
                    <div className="adaptive-panel rounded-2xl border border-amber-500/30 bg-amber-500/10 p-8 text-center space-y-3">
                      <Lock className="h-8 w-8 text-amber-500 dark:text-amber-400 mx-auto" />
                      <h5 className="text-sm font-bold text-foreground uppercase tracking-wider">Attendance Form Locked</h5>
                      <p className="text-xs text-muted-foreground max-w-md mx-auto">
                        This form is locked until the Verification Form completes the full approval sequence and receives final Admin approval.
                      </p>
                      <div className="inline-flex items-center gap-2 pt-1">
                        <span className="text-xs text-muted-foreground">Current Verification Status:</span>
                        <FormStatusBadge status={vStatus} size="sm" />
                      </div>
                    </div>
                  ) : report.attendance ? (
                    <SubmittedDocumentView report={report} formType="ATTENDANCE" />
                  ) : (
                    <p className="text-xs text-muted-foreground italic">Attendance form not submitted yet.</p>
                  )}

                  {/* Comments */}
                  {aComments.length > 0 && (
                    <div className="space-y-2">
                      <span className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">Review Comments</span>
                      <div className="space-y-1.5">
                        {aComments.map((c: any, i: number) => (
                          <div key={i} className="text-xs p-3 rounded-xl bg-muted/40 border border-border text-muted-foreground">
                            <span className="font-bold text-foreground block text-[10px] uppercase">{c.reviewer?.username || "Reviewer"}</span>
                            "{c.comment}"
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* Review Action Controls */}
                  {!isAttendanceLocked && canReview(aStatus) && (
                    <div className="adaptive-panel rounded-2xl border border-indigo-500/30 bg-indigo-500/10 p-5 space-y-4">
                      <h5 className="text-xs font-black text-foreground uppercase tracking-wider">
                        Action Required: Review Attendance Form
                      </h5>
                      <textarea
                        rows={2}
                        value={commentText}
                        onChange={(e) => setCommentText(e.target.value)}
                        placeholder="Feedback or reason (required if rejecting)..."
                        className="w-full rounded-xl border border-input bg-background px-4 py-2.5 text-xs text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-indigo-400/20"
                      />
                      <div className="flex items-center justify-end gap-3">
                        <button
                          onClick={() => handleReviewAction("ATTENDANCE", "REJECT")}
                          disabled={submitting}
                          className="px-4 py-2 rounded-xl bg-rose-500/15 hover:bg-rose-500/25 text-rose-700 dark:text-rose-300 text-xs font-bold uppercase tracking-wider transition-colors cursor-pointer border border-rose-500/30"
                        >
                          Reject
                        </button>
                        <button
                          onClick={() => handleReviewAction("ATTENDANCE", role === "ADMIN" ? "APPROVE" : "FORWARD")}
                          disabled={submitting}
                          className="px-5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-bold uppercase tracking-wider transition-colors cursor-pointer shadow-md"
                        >
                          {submitting ? <Loader2 className="h-4 w-4 animate-spin" /> : getForwardButtonLabel()}
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              )}

              {/* TAB 3: AFTER-MEETING EVALUATION */}
              {activeTab === 3 && (
                <div className="space-y-5 animate-fadeIn">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between pb-3 border-b border-border gap-2">
                    <div>
                      <h4 className="text-sm font-black text-foreground uppercase tracking-wider flex items-center gap-2">
                        <ClipboardList className="h-4.5 w-4.5 text-primary" />
                        After-Meeting Evaluation — Complete Record
                      </h4>
                      {report.report?.submittedAt && (
                        <span className="text-[10px] text-muted-foreground block mt-0.5">
                          Submitted on: <strong className="text-foreground">{new Date(report.report.submittedAt).toLocaleDateString()} {new Date(report.report.submittedAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</strong>
                        </span>
                      )}
                    </div>
                    <FormStatusBadge status={rStatus} isLocked={isEvaluationLocked} />
                  </div>

                  {isEvaluationLocked ? (
                    <div className="adaptive-panel rounded-2xl border border-amber-500/30 bg-amber-500/10 p-8 text-center space-y-3">
                      <Lock className="h-8 w-8 text-amber-500 dark:text-amber-400 mx-auto" />
                      <h5 className="text-sm font-bold text-foreground uppercase tracking-wider">Evaluation Form Locked</h5>
                      <p className="text-xs text-muted-foreground max-w-md mx-auto">
                        This form is locked until the Verification Form completes the full approval sequence and receives final Admin approval.
                      </p>
                      <div className="inline-flex items-center gap-2 pt-1">
                        <span className="text-xs text-muted-foreground">Current Verification Status:</span>
                        <FormStatusBadge status={vStatus} size="sm" />
                      </div>
                    </div>
                  ) : report.report ? (
                    <SubmittedDocumentView report={report} formType="EVALUATION" />
                  ) : (
                    <p className="text-xs text-muted-foreground italic">Evaluation form not submitted yet.</p>
                  )}

                  {/* Comments */}
                  {rComments.length > 0 && (
                    <div className="space-y-2">
                      <span className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">Review Comments</span>
                      <div className="space-y-1.5">
                        {rComments.map((c: any, i: number) => (
                          <div key={i} className="text-xs p-3 rounded-xl bg-muted/40 border border-border text-muted-foreground">
                            <span className="font-bold text-foreground block text-[10px] uppercase">{c.reviewer?.username || "Reviewer"}</span>
                            "{c.comment}"
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* Review Action Controls */}
                  {!isEvaluationLocked && canReview(rStatus) && (
                    <div className="adaptive-panel rounded-2xl border border-indigo-500/30 bg-indigo-500/10 p-5 space-y-4">
                      <h5 className="text-xs font-black text-foreground uppercase tracking-wider">
                        Action Required: Review Evaluation Form
                      </h5>
                      <textarea
                        rows={2}
                        value={commentText}
                        onChange={(e) => setCommentText(e.target.value)}
                        placeholder="Feedback or reason (required if rejecting)..."
                        className="w-full rounded-xl border border-input bg-background px-4 py-2.5 text-xs text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-indigo-400/20"
                      />
                      <div className="flex items-center justify-end gap-3">
                        <button
                          onClick={() => handleReviewAction("EVALUATION", "REJECT")}
                          disabled={submitting}
                          className="px-4 py-2 rounded-xl bg-rose-500/15 hover:bg-rose-500/25 text-rose-700 dark:text-rose-300 text-xs font-bold uppercase tracking-wider transition-colors cursor-pointer border border-rose-500/30"
                        >
                          Reject
                        </button>
                        <button
                          onClick={() => handleReviewAction("EVALUATION", role === "ADMIN" ? "APPROVE" : "FORWARD")}
                          disabled={submitting}
                          className="px-5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-bold uppercase tracking-wider transition-colors cursor-pointer shadow-md"
                        >
                          {submitting ? <Loader2 className="h-4 w-4 animate-spin" /> : getForwardButtonLabel()}
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              )}
            </>
          ) : null}
        </div>

        {/* Footer */}
        <div className="px-6 py-4 border-t border-border bg-muted/40 flex justify-end shrink-0">
          <button
            onClick={onClose}
            className="px-5 py-2 rounded-xl border border-border hover:bg-muted text-xs font-bold uppercase tracking-wider text-foreground transition-colors cursor-pointer"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
}
