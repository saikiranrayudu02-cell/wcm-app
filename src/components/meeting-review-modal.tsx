"use client";

import React, { useEffect, useState } from "react";
import { 
  X, FileCheck, ClipboardList, FileSpreadsheet, Lock, CheckCircle2, 
  ArrowUpRight, AlertCircle, Loader2, Send, MessageSquare 
} from "lucide-react";
import { toast } from "sonner";
import { MediaViewer } from "@/components/media-viewer";
import { FormStatusBadge } from "@/components/form-status-badge";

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
      return status === "FORWARDED_TO_ADMIN" || status === "SUBMITTED" || status === "FORWARDED_TO_STATE";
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
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/60 backdrop-blur-sm p-0 sm:p-4 overflow-y-auto animate-fadeIn">
      <div className="relative w-full max-w-4xl bg-card border-t sm:border border-border rounded-t-3xl sm:rounded-2xl shadow-2xl max-h-[92dvh] flex flex-col text-left sm:my-auto overflow-hidden animate-sheetSlideUp sm:animate-modal pb-[var(--sab)] sm:pb-0">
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
                {report?.title || `Outreach Meeting ${report?.meetingReferenceId || report?.reportId}`}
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
                    <div className="space-y-4">
                      {/* Section 1: Basic & Meeting Details */}
                      <div className="bg-muted/40 border border-border rounded-xl p-4 space-y-3">
                        <h5 className="text-[11px] font-black uppercase tracking-wider text-primary border-b border-border pb-1.5 flex items-center gap-1.5">
                          <span>1. Basic & Meeting Details</span>
                        </h5>
                        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 text-xs">
                          <div>
                            <span className="text-muted-foreground uppercase text-[9px] font-bold block mb-0.5">Convener Name</span>
                            <p className="font-bold text-foreground text-sm">{report.verification.convenerName || "N/A"}</p>
                          </div>
                          <div>
                            <span className="text-muted-foreground uppercase text-[9px] font-bold block mb-0.5">Church / Ministry Name</span>
                            <p className="font-bold text-foreground text-sm">{report.verification.churchMinistryName || "N/A"}</p>
                          </div>
                          <div>
                            <span className="text-muted-foreground uppercase text-[9px] font-bold block mb-0.5">Location (State/Dist/City)</span>
                            <p className="font-semibold text-foreground">{report.verification.stateDistrictCity || "N/A"}</p>
                          </div>
                          <div>
                            <span className="text-muted-foreground uppercase text-[9px] font-bold block mb-0.5">Contact Number</span>
                            <p className="font-semibold text-primary">{report.verification.contactNumber || "N/A"}</p>
                          </div>
                          <div>
                            <span className="text-muted-foreground uppercase text-[9px] font-bold block mb-0.5">Meeting Dates</span>
                            <p className="font-semibold text-foreground">{report.verification.meetingDates || "N/A"}</p>
                          </div>
                          <div>
                            <span className="text-muted-foreground uppercase text-[9px] font-bold block mb-0.5">Duration (Days)</span>
                            <p className="font-semibold text-foreground">{report.verification.numberOfDays || 0} Day(s)</p>
                          </div>
                          <div>
                            <span className="text-muted-foreground uppercase text-[9px] font-bold block mb-0.5">Expected Attendance</span>
                            <p className="font-bold text-emerald-600 dark:text-emerald-400 text-sm">{report.verification.expectedAttendance || 0} People</p>
                          </div>
                          <div>
                            <span className="text-muted-foreground uppercase text-[9px] font-bold block mb-0.5">Meeting Session</span>
                            <p className="font-bold text-amber-600 dark:text-amber-400 text-xs">
                              {report.verification.meetingSession || "Not Specified"}
                            </p>
                          </div>
                          <div>
                            <span className="text-muted-foreground uppercase text-[9px] font-bold block mb-0.5">Travel Mode</span>
                            <p className="font-semibold text-foreground text-xs">
                              {report.verification.travelMode || "Not Specified"}
                              {report.verification.travelMode === "Other" && report.verification.travelOtherDetails ? ` (${report.verification.travelOtherDetails})` : ""}
                            </p>
                          </div>
                          <div className="sm:col-span-2">
                            <span className="text-muted-foreground uppercase text-[9px] font-bold block mb-0.5">Stay Location</span>
                            <p className="font-semibold text-primary text-xs">
                              {report.verification.stayLocation || "Not Specified"}
                            </p>
                          </div>
                        </div>
                      </div>

                      {/* Section 2: Ministry Background */}
                      <div className="bg-muted/40 border border-border rounded-xl p-4 space-y-3">
                        <h5 className="text-[11px] font-black uppercase tracking-wider text-primary border-b border-border pb-1.5 flex items-center gap-1.5">
                          <span>2. Ministry Background</span>
                        </h5>
                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
                          <div>
                            <span className="text-muted-foreground uppercase text-[9px] font-bold block mb-0.5">Years of Ministry</span>
                            <p className="font-bold text-foreground text-sm">{report.verification.yearsOfMinistry || 0} Years</p>
                          </div>
                          <div>
                            <span className="text-muted-foreground uppercase text-[9px] font-bold block mb-0.5">Total Church Members</span>
                            <p className="font-bold text-foreground text-sm">{report.verification.churchMembers || 0}</p>
                          </div>
                          <div>
                            <span className="text-muted-foreground uppercase text-[9px] font-bold block mb-0.5">Workers & Leaders</span>
                            <p className="font-bold text-foreground text-sm">{report.verification.workersLeaders || 0}</p>
                          </div>
                        </div>
                      </div>

                      {/* Section 3: WCM Connection */}
                      <div className="bg-muted/40 border border-border rounded-xl p-4 space-y-3">
                        <h5 className="text-[11px] font-black uppercase tracking-wider text-primary border-b border-border pb-1.5 flex items-center gap-1.5">
                          <span>3. WCM Connection</span>
                        </h5>
                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
                          <div>
                            <span className="text-muted-foreground uppercase text-[9px] font-bold block mb-0.5">How they know about WCM</span>
                            <p className="font-semibold text-foreground">{report.verification.knowAboutWcm || "N/A"}</p>
                          </div>
                          <div>
                            <span className="text-muted-foreground uppercase text-[9px] font-bold block mb-0.5">Read WCM Books?</span>
                            <span className={`inline-flex items-center px-2 py-0.5 rounded-md text-[10px] font-black uppercase tracking-wider mt-0.5 ${
                              report.verification.readWcmBooks ? "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border border-emerald-500/30" : "bg-muted text-muted-foreground border border-border"
                            }`}>
                              {report.verification.readWcmBooks ? "Yes" : "No"}
                            </span>
                          </div>
                          <div>
                            <span className="text-muted-foreground uppercase text-[9px] font-bold block mb-0.5">Attended Prophet Kiran Meeting?</span>
                            <span className={`inline-flex items-center px-2 py-0.5 rounded-md text-[10px] font-black uppercase tracking-wider mt-0.5 ${
                              report.verification.attendedProphetMeeting ? "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border border-emerald-500/30" : "bg-muted text-muted-foreground border border-border"
                            }`}>
                              {report.verification.attendedProphetMeeting ? "Yes" : "No"}
                            </span>
                          </div>
                        </div>
                      </div>

                      {/* Section 4: Arrangements & Facilities */}
                      <div className="bg-muted/40 border border-border rounded-xl p-4 space-y-3">
                        <h5 className="text-[11px] font-black uppercase tracking-wider text-primary border-b border-border pb-1.5 flex items-center gap-1.5">
                          <span>4. Arrangements & Facilities</span>
                        </h5>
                        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
                          <div>
                            <span className="text-muted-foreground uppercase text-[9px] font-bold block mb-0.5">Meeting Hall / Stage</span>
                            <p className="font-semibold text-foreground">{report.verification.meetingHallStage || "N/A"}</p>
                          </div>
                          <div>
                            <span className="text-muted-foreground uppercase text-[9px] font-bold block mb-0.5">Sound System</span>
                            <p className="font-semibold text-foreground">{report.verification.soundSystem || "N/A"}</p>
                          </div>
                          <div>
                            <span className="text-muted-foreground uppercase text-[9px] font-bold block mb-0.5">Accommodation Team</span>
                            <p className="font-semibold text-foreground">{report.verification.accommodationTeam || "N/A"}</p>
                          </div>
                          <div>
                            <span className="text-muted-foreground uppercase text-[9px] font-bold block mb-0.5">Volunteer Support</span>
                            <p className="font-semibold text-foreground">{report.verification.volunteerSupport || "N/A"}</p>
                          </div>
                        </div>
                      </div>

                      {/* Verification Images Display */}
                      <div className="bg-muted/40 border border-border rounded-xl p-4 space-y-3">
                        <h5 className="text-[11px] font-black uppercase tracking-wider text-primary border-b border-border pb-1.5">
                          5. Verification Images
                        </h5>
                        <MediaViewer
                          media={report.verification.media}
                          kind="IMAGES"
                        />
                      </div>
                    </div>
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
                    <div className="rounded-2xl border border-indigo-500/30 bg-indigo-500/10 p-5 space-y-4">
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
                    <div className="rounded-2xl border border-amber-500/30 bg-amber-500/10 p-8 text-center space-y-3">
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
                    <div className="space-y-4">
                      {/* Attendance Details Grid */}
                      <div className="bg-muted/40 border border-border rounded-xl p-4 space-y-3">
                        <h5 className="text-[11px] font-black uppercase tracking-wider text-primary border-b border-border pb-1.5">
                          Session & Attendance Numbers
                        </h5>
                        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 text-xs">
                          <div>
                            <span className="text-muted-foreground uppercase text-[9px] font-bold block mb-0.5">Meeting Date</span>
                            <p className="font-bold text-foreground text-sm">{new Date(report.attendance.date).toLocaleDateString()}</p>
                          </div>
                          <div>
                            <span className="text-muted-foreground uppercase text-[9px] font-bold block mb-0.5">Location / Venue</span>
                            <p className="font-bold text-foreground text-sm">{report.attendance.location || "N/A"}</p>
                          </div>
                          <div>
                            <span className="text-muted-foreground uppercase text-[9px] font-bold block mb-0.5">Field Executer</span>
                            <p className="font-semibold text-foreground">{report.attendance.fieldExecuter || "N/A"}</p>
                          </div>
                          <div>
                            <span className="text-muted-foreground uppercase text-[9px] font-bold block mb-0.5">Coordinator</span>
                            <p className="font-semibold text-foreground">{report.attendance.coordinator || "N/A"}</p>
                          </div>
                          <div>
                            <span className="text-muted-foreground uppercase text-[9px] font-bold block mb-0.5">Members Attended</span>
                            <p className="font-black text-emerald-600 dark:text-emerald-400 text-base">{report.attendance.membersAttended || 0}</p>
                          </div>
                          <div>
                            <span className="text-muted-foreground uppercase text-[9px] font-bold block mb-0.5">Pastors Attended</span>
                            <p className="font-black text-primary text-base">{report.attendance.pastorsAttended || 0}</p>
                          </div>
                          <div className="sm:col-span-2">
                            <span className="text-muted-foreground uppercase text-[9px] font-bold block mb-0.5">Total Headcount</span>
                            <p className="font-black text-foreground text-base">
                              {(Number(report.attendance.membersAttended) || 0) + (Number(report.attendance.pastorsAttended) || 0)} Total
                            </p>
                          </div>
                        </div>
                      </div>

                      {/* Remarks */}
                      <div className="bg-muted/40 border border-border rounded-xl p-4 space-y-2">
                        <span className="text-muted-foreground uppercase text-[9px] font-bold block">Coordinator Remarks & Observations</span>
                        <p className="font-semibold text-foreground text-xs whitespace-pre-wrap leading-relaxed bg-background/60 p-3 rounded-lg border border-border">
                          {report.attendance.remarks || "No remarks entered."}
                        </p>
                      </div>
                    </div>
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
                    <div className="rounded-2xl border border-indigo-500/30 bg-indigo-500/10 p-5 space-y-4">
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
                    <div className="rounded-2xl border border-amber-500/30 bg-amber-500/10 p-8 text-center space-y-3">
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
                    <div className="space-y-4">
                      {/* Meeting Outcomes & Response */}
                      <div className="bg-muted/40 border border-border rounded-xl p-4 space-y-3">
                        <h5 className="text-[11px] font-black uppercase tracking-wider text-primary border-b border-border pb-1.5">
                          1. Outcomes & Fellowship
                        </h5>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
                          <div>
                            <span className="text-muted-foreground uppercase text-[9px] font-bold block mb-0.5">Overall Meeting Outcome</span>
                            <p className="font-bold text-foreground text-sm">{report.report.overallMeetingOutcome || "N/A"}</p>
                          </div>
                          <div>
                            <span className="text-muted-foreground uppercase text-[9px] font-bold block mb-0.5">Congregation Response</span>
                            <p className="font-bold text-foreground text-sm">{report.report.congregationResponse || "N/A"}</p>
                          </div>
                          <div>
                            <span className="text-muted-foreground uppercase text-[9px] font-bold block mb-0.5">Desire to Continue Fellowship</span>
                            <span className={`inline-flex items-center px-2.5 py-0.5 rounded-md text-[10px] font-black uppercase tracking-wider mt-0.5 ${
                              report.report.continueFellowship ? "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border border-emerald-500/30" : "bg-muted text-muted-foreground border border-border"
                            }`}>
                              {report.report.continueFellowship ? "Yes, Highly Interested" : "No / Undecided"}
                            </span>
                          </div>
                          <div>
                            <span className="text-muted-foreground uppercase text-[9px] font-bold block mb-0.5">Following WCM Members Count</span>
                            <p className="font-black text-primary text-sm">{report.report.followingWcmMembersCount || 0} Members</p>
                          </div>
                        </div>
                      </div>

                      {/* Church Influence & Network */}
                      <div className="bg-muted/40 border border-border rounded-xl p-4 space-y-3">
                        <h5 className="text-[11px] font-black uppercase tracking-wider text-primary border-b border-border pb-1.5">
                          2. Church Influence & Network
                        </h5>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
                          <div>
                            <span className="text-muted-foreground uppercase text-[9px] font-bold block mb-0.5">Local Church Influence</span>
                            <p className="font-semibold text-foreground">{report.report.localChurchInfluence || "N/A"}</p>
                          </div>
                          <div>
                            <span className="text-muted-foreground uppercase text-[9px] font-bold block mb-0.5">Network of Pastors</span>
                            <p className="font-semibold text-foreground">{report.report.networkOfPastors || "N/A"}</p>
                          </div>
                          <div className="sm:col-span-2">
                            <span className="text-muted-foreground uppercase text-[9px] font-bold block mb-1">Future Opportunities for WCM</span>
                            {Array.isArray(report.report.futureOpportunities) && report.report.futureOpportunities.length > 0 ? (
                              <div className="flex flex-wrap gap-1.5">
                                {report.report.futureOpportunities.map((op: string, idx: number) => (
                                  <span key={idx} className="px-2.5 py-1 rounded-lg bg-indigo-500/15 border border-indigo-500/30 text-indigo-700 dark:text-indigo-200 font-bold text-[10px]">
                                    {op}
                                  </span>
                                ))}
                              </div>
                            ) : (
                              <p className="text-muted-foreground italic text-[11px]">None specified</p>
                            )}
                          </div>
                        </div>
                      </div>

                      {/* Strengths & Observations */}
                      <div className="bg-muted/40 border border-border rounded-xl p-4 space-y-3">
                        <h5 className="text-[11px] font-black uppercase tracking-wider text-primary border-b border-border pb-1.5">
                          3. Observations & Strategic Opportunities
                        </h5>
                        <div className="space-y-3 text-xs">
                          <div>
                            <span className="text-muted-foreground uppercase text-[9px] font-bold block mb-1">Strengths Observed</span>
                            <p className="font-semibold text-foreground bg-background/60 p-2.5 rounded-lg border border-border whitespace-pre-wrap">
                              {report.report.strengthsObserved || "None"}
                            </p>
                          </div>
                          <div>
                            <span className="text-muted-foreground uppercase text-[9px] font-bold block mb-1">Challenges Observed</span>
                            <p className="font-semibold text-foreground bg-background/60 p-2.5 rounded-lg border border-border whitespace-pre-wrap">
                              {report.report.challengesObserved || "None"}
                            </p>
                          </div>
                          <div>
                            <span className="text-muted-foreground uppercase text-[9px] font-bold block mb-1">Specific Opportunity for WCM</span>
                            <p className="font-semibold text-emerald-700 dark:text-emerald-300 bg-background/60 p-2.5 rounded-lg border border-border whitespace-pre-wrap">
                              {report.report.opportunityForWcm || "None"}
                            </p>
                          </div>
                        </div>
                      </div>

                      {/* Sign-off & Submission */}
                      <div className="bg-muted/40 border border-border rounded-xl p-4 space-y-3">
                        <h5 className="text-[11px] font-black uppercase tracking-wider text-primary border-b border-border pb-1.5">
                          4. Sign-Off & Verification
                        </h5>
                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
                          <div>
                            <span className="text-muted-foreground uppercase text-[9px] font-bold block mb-0.5">Coordinator Name</span>
                            <p className="font-bold text-foreground text-sm">{report.report.coordinatorName || "N/A"}</p>
                          </div>
                          <div>
                            <span className="text-muted-foreground uppercase text-[9px] font-bold block mb-0.5">Designation</span>
                            <p className="font-semibold text-foreground">{report.report.designation || "N/A"}</p>
                          </div>
                          <div>
                            <span className="text-muted-foreground uppercase text-[9px] font-bold block mb-0.5">Digital Signature</span>
                            <p className="font-mono font-bold text-primary text-sm bg-background/60 px-2 py-1 rounded border border-border">{report.report.signature || "N/A"}</p>
                          </div>
                          <div>
                            <span className="text-muted-foreground uppercase text-[9px] font-bold block mb-0.5">Submission Date</span>
                            <p className="font-semibold text-foreground">
                              {report.report.submissionDate ? new Date(report.report.submissionDate).toLocaleDateString() : "N/A"}
                            </p>
                          </div>
                        </div>
                      </div>

                      {/* Evaluation Media (Images & Video) Display */}
                      <div className="bg-muted/40 border border-border rounded-xl p-4 space-y-3">
                        <h5 className="text-[11px] font-black uppercase tracking-wider text-primary border-b border-border pb-1.5">
                          5. Evaluation Media (Images & Video)
                        </h5>
                        <MediaViewer
                          media={report.report.media || report.afterMeetingReport?.media}
                          kind="ALL"
                        />
                      </div>
                    </div>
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
                    <div className="rounded-2xl border border-indigo-500/30 bg-indigo-500/10 p-5 space-y-4">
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
