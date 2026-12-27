"use client";

import { canLeaveForm } from "@/lib/leave-form";
import React, { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import {
  AlertTriangle,
  ArrowLeft,
  Calendar,
  CheckCircle2,
  ClipboardList,
  Download,
  Eye,
  FileSpreadsheet,
  FileText,
  Loader2,
  Lock,
  MapPin,
  MessageSquare,
  Paperclip,
  User,
} from "lucide-react";
import { FormStatusBadge } from "@/components/form-status-badge";
import { VerificationForm } from "@/components/forms/VerificationForm";
import { AttendanceForm } from "@/components/forms/AttendanceForm";
import { EvaluationForm } from "@/components/forms/EvaluationForm";
import { isVerificationFinallyApproved } from "@/lib/form-schemas";
import { formatDateIST } from "@/lib/date-ist";

interface MeetingWorkspaceProps {
  targetId: string;
  initialStep?: 1 | 2 | 3;
  backHref?: string;
}

export function MeetingWorkspace({
  targetId,
  initialStep = 1,
  backHref = "/coordinator/dashboard",
}: MeetingWorkspaceProps) {
  const router = useRouter();
  const dirty = useRef(false);
  useEffect(() => {
    const warn = (event: BeforeUnloadEvent) => {
      if (dirty.current) { event.preventDefault(); event.returnValue = ""; }
    };
    window.addEventListener("beforeunload", warn);
    const confirmLeave = (event: Event) => {
      if (!dirty.current) return;
      if (!window.confirm("Discard unsaved changes?")) event.preventDefault();
      else dirty.current = false;
    };
    const checkLink = (event: MouseEvent) => {
      const link = event.target instanceof Element ? event.target.closest("a[href]") : null;
      if (!(link instanceof HTMLAnchorElement) || link.target === "_blank" || link.download ||
          event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || event.button !== 0 ||
          link.href.split("#")[0] === location.href.split("#")[0]) return;
      if (!canLeaveForm()) {
        event.preventDefault();
        event.stopPropagation();
      }
    };
    window.addEventListener("wcm:leave-form", confirmLeave);
    document.addEventListener("click", checkLink, true);
    return () => {
      window.removeEventListener("beforeunload", warn);
      window.removeEventListener("wcm:leave-form", confirmLeave);
      document.removeEventListener("click", checkLink, true);
    };
  }, []);
  const changeStep = (step: 1 | 2 | 3) => {
    if (step === activeStep) return;
    if (dirty.current && !window.confirm("Discard unsaved changes?")) return;
    dirty.current = false;
    setActiveStep(step);
  };
  const [activeStep, setActiveStep] = useState<1 | 2 | 3>(initialStep);
  const [data, setData] = useState<any | null>(null);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const requestSeqRef = useRef(0);

  useEffect(() => {
    setActiveStep(initialStep);
  }, [initialStep]);

  const fetchReport = useCallback(
    async (signal?: AbortSignal) => {
      if (!targetId) {
        setData(null);
        setErrorMsg("No Meeting identifier was provided.");
        setLoading(false);
        return;
      }

      const seq = ++requestSeqRef.current;
      setLoading(true);
      setErrorMsg(null);
      setData(null);

      try {
        const res = await fetch(`/api/reports/${encodeURIComponent(targetId)}`, {
          signal,
        });
        const json = await res.json();

        if (seq !== requestSeqRef.current) return;

        if (!res.ok) {
          setErrorMsg(json.error || "Unable to load Meeting workspace.");
          setData(null);
          return;
        }

        setData(json);
      } catch (err: any) {
        if (err?.name === "AbortError") return;
        if (seq !== requestSeqRef.current) return;
        setErrorMsg("Network error loading Meeting workspace.");
        setData(null);
      } finally {
        if (seq === requestSeqRef.current) {
          setLoading(false);
        }
      }
    },
    [targetId]
  );

  useEffect(() => {
    const controller = new AbortController();
    fetchReport(controller.signal);
    return () => controller.abort();
  }, [fetchReport]);

  if (loading) {
    return (
      <div className="py-20 flex flex-col items-center justify-center gap-3">
        <Loader2 className="h-8 w-8 text-primary animate-spin" />
        <p className="text-xs font-medium text-muted-foreground">
          Loading Meeting workspace...
        </p>
      </div>
    );
  }

  if (errorMsg || !data) {
    return (
      <div className="adaptive-panel p-6 rounded-2xl border border-red-500/30 bg-red-500/5 text-left space-y-3">
        <div className="flex items-center gap-2 text-red-600 dark:text-red-400 font-semibold text-sm">
          <AlertTriangle className="h-4 w-4 shrink-0" />
          <span>{errorMsg || "Meeting workspace not found."}</span>
        </div>
        <p className="text-xs text-muted-foreground">
          Please return to Received Meetings or your Dashboard and select an authorized Meeting.
        </p>
        <button
          type="button"
          onClick={() => { if (canLeaveForm()) router.push(backHref); }}
          className="inline-flex items-center gap-1.5 h-9 px-3.5 rounded-xl border border-border bg-card hover:bg-accent text-xs font-semibold text-foreground cursor-pointer"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          <span>Go Back</span>
        </button>
      </div>
    );
  }

  const vStatus = data.verificationStatus || data.verification?.status || "PENDING";
  const aStatus = data.attendanceStatus || data.attendance?.status || "PENDING";
  const eStatus = data.evaluationStatus || data.report?.status || "PENDING";
  const unlocked = isVerificationFinallyApproved(vStatus);

  const officialRef =
    data.meetingReferenceId ||
    data.meetingAssignment?.referenceId ||
    data.reportId;

  const parentMeeting = data.meetingAssignment;
  const scheduledDateIST = parentMeeting?.meetingDate
    ? formatDateIST(parentMeeting.meetingDate)
    : data.verification?.meetingDates || "";

  const attachments: any[] = data.attachments || parentMeeting?.attachments || [];
  const reviewerComments: any[] = data.reviewerComments || [];

  return (
    <div onChangeCapture={() => { dirty.current = true; }} className="meeting-workspace space-y-4 text-left pb-10">
      {/* Back + Canonical Identity Header */}
      <div className="adaptive-panel rounded-2xl border border-border bg-card p-4 sm:p-5 space-y-3 shadow-2xs">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <button
            type="button"
            onClick={() => { if (canLeaveForm()) router.push(backHref); }}
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-muted-foreground hover:text-foreground cursor-pointer"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            <span>Back</span>
          </button>

          <div className="flex items-center gap-2 flex-wrap">
            <span className="text-xs font-mono font-bold text-primary bg-primary/10 px-2.5 py-1 rounded-lg">
              {officialRef}
            </span>
            <FormStatusBadge status={data.status === "DRAFT" && [vStatus, aStatus, eStatus].includes("COMPLETED") ? "IN_PROGRESS" : data.status} />
          </div>
        </div>

        <div>
          <h1 className="text-lg font-bold text-foreground">
            {data.verification?.churchMinistryName || data.title || parentMeeting?.organizerName || officialRef}
          </h1>
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted-foreground mt-1.5">
            {scheduledDateIST && (
              <span className="inline-flex items-center gap-1">
                <Calendar className="h-3.5 w-3.5 text-primary" />
                {scheduledDateIST}
              </span>
            )}
            <span className="inline-flex items-center gap-1">
              <User className="h-3.5 w-3.5 text-primary" />
              Convener: {parentMeeting?.organizerName || data.verification?.convenerName || "N/A"}
            </span>
            <span className="inline-flex items-center gap-1">
              <MapPin className="h-3.5 w-3.5 text-primary" />
              {parentMeeting
                ? [parentMeeting.villagePlace, parentMeeting.district, parentMeeting.state]
                    .filter(Boolean)
                    .join(", ")
                : data.verification?.stateDistrictCity || "Location"}
            </span>
          </div>
        </div>

        {/* Simple Admin Attached Documents */}
        {attachments.length > 0 && parentMeeting?.id && (
          <div className="pt-3 border-t border-border/70 space-y-2">
            <span className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground flex items-center gap-1.5">
              <Paperclip className="h-3.5 w-3.5" />
              Admin Attached Documents ({attachments.length})
            </span>
            <div className="flex flex-wrap gap-2">
              {attachments.map((att) => {
                const viewUrl = `/api/meetings/${parentMeeting.id}/attachments/${att.id}`;
                const downloadUrl = `${viewUrl}?download=1`;
                return (
                  <div
                    key={att.id}
                    className="inline-flex items-center gap-2 px-3 py-1.5 rounded-xl border border-border bg-background text-xs"
                  >
                    <FileText className="h-3.5 w-3.5 text-primary shrink-0" />
                    <span className="font-medium text-foreground max-w-44 truncate">
                      {att.fileName}
                    </span>
                    <a
                      href={viewUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 text-primary hover:underline font-semibold"
                    >
                      <Eye className="h-3 w-3" />
                      View
                    </a>
                    <a
                      href={downloadUrl}
                      className="inline-flex items-center gap-1 text-muted-foreground hover:text-foreground font-semibold"
                    >
                      <Download className="h-3 w-3" />
                      Download
                    </a>
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </div>

      {/* 3-Form Stepper Tabs */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
        <button
          type="button"
          onClick={() => changeStep(1)}
          className={`p-3 rounded-2xl border flex items-center justify-between gap-2 text-left transition-all cursor-pointer ${
            activeStep === 1
              ? "border-primary bg-primary/10 ring-1 ring-primary/30"
              : "border-border bg-card hover:bg-accent/50"
          }`}
        >
          <div className="min-w-0">
            <span className="text-xs font-bold text-foreground flex items-center gap-1.5">
              <ClipboardList className="h-3.5 w-3.5 text-primary shrink-0" />
              1. Verification
            </span>
            <span className="text-[11px] text-muted-foreground block mt-0.5">
              Outreach details & media
            </span>
          </div>
          <FormStatusBadge status={vStatus} size="sm" />
        </button>

        <button
          type="button"
          onClick={() => changeStep(2)}
          className={`p-3 rounded-2xl border flex items-center justify-between gap-2 text-left transition-all cursor-pointer ${
            activeStep === 2
              ? "border-primary bg-primary/10 ring-1 ring-primary/30"
              : !unlocked
              ? "border-border/50 bg-muted/40 opacity-80"
              : "border-border bg-card hover:bg-accent/50"
          }`}
        >
          <div className="min-w-0">
            <span className="text-xs font-bold text-foreground flex items-center gap-1.5">
              {unlocked ? (
                <FileSpreadsheet className="h-3.5 w-3.5 text-emerald-600 shrink-0" />
              ) : (
                <Lock className="h-3.5 w-3.5 text-muted-foreground shrink-0" />
              )}
              2. Attendance
            </span>
            <span className="text-[11px] text-muted-foreground block mt-0.5">
              {unlocked ? "Members & pastors" : "Locked until approved"}
            </span>
          </div>
          <FormStatusBadge status={aStatus} isLocked={!unlocked} size="sm" />
        </button>

        <button
          type="button"
          onClick={() => changeStep(3)}
          className={`p-3 rounded-2xl border flex items-center justify-between gap-2 text-left transition-all cursor-pointer ${
            activeStep === 3
              ? "border-primary bg-primary/10 ring-1 ring-primary/30"
              : !unlocked
              ? "border-border/50 bg-muted/40 opacity-80"
              : "border-border bg-card hover:bg-accent/50"
          }`}
        >
          <div className="min-w-0">
            <span className="text-xs font-bold text-foreground flex items-center gap-1.5">
              {unlocked ? (
                <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600 shrink-0" />
              ) : (
                <Lock className="h-3.5 w-3.5 text-muted-foreground shrink-0" />
              )}
              3. Evaluation
            </span>
            <span className="text-[11px] text-muted-foreground block mt-0.5">
              {unlocked ? "Outcomes & media" : "Locked until approved"}
            </span>
          </div>
          <FormStatusBadge status={eStatus} isLocked={!unlocked} size="sm" />
        </button>
      </div>

      {/* Reviewer Comments */}
      {reviewerComments.length > 0 && (
        <div className="adaptive-panel rounded-2xl border border-border bg-card p-4 space-y-2">
          <h3 className="text-xs font-bold uppercase tracking-wider text-muted-foreground flex items-center gap-1.5">
            <MessageSquare className="h-3.5 w-3.5 text-primary" />
            Reviewer Feedback
          </h3>
          <div className="space-y-2">
            {reviewerComments.slice(0, 5).map((c: any) => (
              <div
                key={c.id}
                className="p-2.5 rounded-xl bg-muted/40 border border-border/60 text-xs"
              >
                <div className="flex items-center justify-between text-[11px] text-muted-foreground">
                  <span className="font-semibold text-foreground">
                    {c.reviewer?.name || c.reviewer?.username} ({c.formType})
                  </span>
                  <span>{new Date(c.createdAt).toLocaleDateString()}</span>
                </div>
                <p className="mt-1 text-foreground">{c.comment}</p>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Active Form Body */}
      <div>
        {activeStep === 1 && (
          <VerificationForm
            meetingReportId={data.id}
            meetingReferenceId={officialRef}
            status={vStatus}
            initialData={data.verification || data.verificationSheet}
            prefill={{
              convenerName: parentMeeting?.organizerName || "",
              contactNumber: parentMeeting?.organizerPhone || "",
              stateDistrictCity: parentMeeting
                ? [parentMeeting.state, parentMeeting.district, parentMeeting.villagePlace]
                    .filter(Boolean)
                    .join(", ")
                : "",
              meetingDates: scheduledDateIST,
              meetingSession: parentMeeting?.meetingSession || "Morning",
              travelMode: parentMeeting?.travelMode || "",
              stayLocation: parentMeeting?.stayLocation || "",
            }}
            documentMeta={{
              meetingReferenceId: officialRef,
              churchMinistryName: data.verification?.churchMinistryName || "",
              scheduledDate: scheduledDateIST,
              coordinatorName: data.leader?.name || data.leader?.username || "",
              state: data.geography?.state || parentMeeting?.state || "",
              region: data.geography?.part || "",
              zone: data.geography?.zone || "",
              district: data.geography?.district || parentMeeting?.district || "",
            }}
            onDirty={() => { dirty.current = true; }}
            expectedVersion={data.version}
            onSaved={() => { dirty.current = false; return fetchReport(); }}
            onSubmitted={() => { dirty.current = false; return fetchReport(); }}
          />
        )}

        {activeStep === 2 && (
          <AttendanceForm
            meetingReportId={data.id}
            meetingReferenceId={officialRef}
            verificationStatus={vStatus}
            status={aStatus}
            initialData={data.attendance || data.attendanceRecord}
            scheduledDateIST={scheduledDateIST}
            defaultLocation={
              data.verification?.stateDistrictCity ||
              (parentMeeting
                ? [parentMeeting.villagePlace, parentMeeting.district, parentMeeting.state]
                    .filter(Boolean)
                    .join(", ")
                : "")
            }
            assignedCoordinatorName={data.leader?.name || data.leader?.username || ""}
            documentMeta={{
              meetingReferenceId: officialRef,
              churchMinistryName: data.verification?.churchMinistryName || "",
              scheduledDate: scheduledDateIST,
              coordinatorName: data.leader?.name || data.leader?.username || "",
              state: data.geography?.state || parentMeeting?.state || "",
              region: data.geography?.part || "",
              zone: data.geography?.zone || "",
              district: data.geography?.district || parentMeeting?.district || "",
            }}
            onDirty={() => { dirty.current = true; }}
            expectedVersion={data.version}
            onSaved={() => { dirty.current = false; return fetchReport(); }}
            onSubmitted={() => { dirty.current = false; return fetchReport(); }}
          />
        )}

        {activeStep === 3 && (
          <EvaluationForm
            meetingReportId={data.id}
            meetingReferenceId={officialRef}
            verificationStatus={vStatus}
            status={eStatus}
            initialData={data.report || data.afterMeetingReport}
            assignedCoordinatorName={data.leader?.name || data.leader?.username || ""}
            documentMeta={{
              meetingReferenceId: officialRef,
              churchMinistryName: data.verification?.churchMinistryName || "",
              scheduledDate: scheduledDateIST,
              coordinatorName: data.leader?.name || data.leader?.username || "",
              state: data.geography?.state || parentMeeting?.state || "",
              region: data.geography?.part || "",
              zone: data.geography?.zone || "",
              district: data.geography?.district || parentMeeting?.district || "",
            }}
            onDirty={() => { dirty.current = true; }}
            expectedVersion={data.version}
            onSaved={() => { dirty.current = false; return fetchReport(); }}
            onSubmitted={() => { dirty.current = false; return fetchReport(); }}
          />
        )}
      </div>
    </div>
  );
}
