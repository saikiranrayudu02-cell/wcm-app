import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireActiveSession, canUserAccessReport } from "@/lib/auth-guards";
import { isVerificationFinallyApproved } from "@/lib/form-schemas";
import { resolveAuthoritativeGeography } from "@/lib/geographic";
import {
  buildCanonicalIdentity,
  buildZonePartMap,
  normalizeEvaluationMediaPayload,
  normalizeVerificationMediaPayload,
  resolveAuthoritativeCoordinator,
  resolveMeetingDisplayTitle,
  resolveMeetingReport,
  lockDraft,
  saveAttendanceForm,
  saveEvaluationForm,
  saveVerificationForm,
  WorkflowError,
} from "@/lib/meeting-workflow";

export const dynamic = "force-dynamic";

export async function GET(
  _request: Request,
  props: { params: Promise<{ id: string }> }
) {
  try {
    const authRes = await requireActiveSession();
    if (!authRes.ok) return authRes.response;
    const user = authRes.user;

    const { id: reportId } = await props.params;
    const report = await resolveMeetingReport(reportId);

    if (!report) {
      return NextResponse.json({ error: "Report not found" }, { status: 404 });
    }

    const hasSubmittedForms =
      Boolean(report.verificationSheet && report.verificationSheet.status !== "PENDING") ||
      Boolean(report.attendanceRecord && report.attendanceRecord.status !== "PENDING") ||
      Boolean(report.afterMeetingReport && report.afterMeetingReport.status !== "PENDING");

    let allowed = false;
    if (user.id === report.leaderId) {
      allowed = true;
    } else if (
      ["ADMIN", "STATE_LEADER", "ZONE_LEADER"].includes(user.role) &&
      canUserAccessReport(user, report)
    ) {
      allowed = hasSubmittedForms || report.status !== "DRAFT";
    }

    if (!allowed) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    const vStatus = report.verificationSheet?.status || "PENDING";
    const aStatus = report.attendanceRecord?.status || "PENDING";
    const rStatus = report.afterMeetingReport?.status || "PENDING";

    const unlocked = isVerificationFinallyApproved(vStatus);
    const identity = buildCanonicalIdentity(report);
    const coordinator = resolveAuthoritativeCoordinator(report);
    const zonePartMap = await buildZonePartMap();
    const geography = resolveAuthoritativeGeography({
      meeting: report.meetingAssignment,
      leader: coordinator,
      sheet: report.verificationSheet,
      zonePartMap,
    });

    return NextResponse.json({
      id: report.id,
      reportId: report.reportId,
      meetingId: identity.meetingId,
      meetingReferenceId: identity.meetingReferenceId,
      meetingReportId: identity.meetingReportId,
      identity,
      coordinatorName: coordinator.name,
      convenerName: report.verificationSheet?.convenerName || report.meetingAssignment?.organizerName || null,
      geography,
      state: geography.state,
      part: geography.part || "",
      zone: geography.zone || "",
      district: geography.district || "",
      village: geography.village || "",
      areaLabel: geography.areaLabel,
      meetingAssignment: report.meetingAssignment || null,
      attachments: report.meetingAssignment?.attachments || [],
      title: resolveMeetingDisplayTitle({
        churchMinistryName: report.verificationSheet?.churchMinistryName,
        convenerName: report.verificationSheet?.convenerName,
        organizerName: report.meetingAssignment?.organizerName,
        title: report.title,
        referenceId: identity.meetingReferenceId,
        reportId: report.reportId,
      }),
      status: report.status,
      version: report.version,
      submittedAt: report.submittedAt,
      leader: report.leader,
      verification: report.verificationSheet,
      verificationSheet: report.verificationSheet,
      attendance: report.attendanceRecord,
      attendanceRecord: report.attendanceRecord,
      report: report.afterMeetingReport,
      afterMeetingReport: report.afterMeetingReport,
      verificationStatus: vStatus,
      attendanceStatus: aStatus,
      evaluationStatus: rStatus,
      isAttendanceLocked: !unlocked,
      isEvaluationLocked: !unlocked,
      auditLogs: report.auditLogs,
      reviewerComments: report.reviewerComments,
    });
  } catch (err) {
    console.error("GET /api/reports/[id] error:", err);
    return NextResponse.json({ error: "Something went wrong" }, { status: 500 });
  }
}

export async function PUT(
  request: Request,
  props: { params: Promise<{ id: string }> }
) {
  try {
    const authRes = await requireActiveSession(["COORDINATOR"]);
    if (!authRes.ok) return authRes.response;
    const user = authRes.user;

    const { id: reportId } = await props.params;
    const report = await resolveMeetingReport(reportId);

    if (!report) {
      return NextResponse.json({ error: "Report not found" }, { status: 404 });
    }

    if (report.leaderId !== user.id) {
      return NextResponse.json(
        { error: "Forbidden: You can only update your own assigned report." },
        { status: 403 }
      );
    }

    let body: any;
    try {
      body = await request.json();
    } catch {
      return NextResponse.json({ error: "Invalid JSON payload" }, { status: 400 });
    }
    const { title, verification: vData, attendance: aData, report: rData } = body;

    if (body.expectedVersion !== undefined && body.expectedVersion !== report.version)
      return NextResponse.json({error:"Report changed. Reload before saving."},{status:409});
    await prisma.$transaction(async tx => {
      if (title && typeof title === "string" && title.trim()) {
        await lockDraft(tx,report,user);
        await tx.meetingReport.update({
          where: { id: report.id },
          data: { title: title.trim() },
        });
        report.version++;
      }

      if (vData) {
        await saveVerificationForm({
          report,
          user,
          vData,
          mediaList: normalizeVerificationMediaPayload(vData),
          transaction:tx, submit: false,
        });
        report.version++;
      }

      if (aData) {
        await saveAttendanceForm({
          report,
          user,
          aData,
          transaction:tx, submit: false,
        });
        report.version++;
      }

      if (rData) {
        await saveEvaluationForm({
          report,
          user,
          rData,
          mediaList: normalizeEvaluationMediaPayload(rData),
          transaction:tx, submit: false,
        });
        report.version++;
      }

    }, {timeout:20000});

    return NextResponse.json({
      message: "Form saved successfully",
      identity: buildCanonicalIdentity(report),
    });
  } catch (err: any) {
    if (err instanceof WorkflowError) {
      return NextResponse.json(
        { error: err.message, ...(err.details ? { details: err.details } : {}) },
        { status: err.status }
      );
    }
    console.error("PUT /api/reports/[id] error:", err);
    return NextResponse.json({ error: "Something went wrong" }, { status: 500 });
  }
}

export async function DELETE(
  _request: Request,
  props: { params: Promise<{ id: string }> }
) {
  try {
    const authRes = await requireActiveSession(["ADMIN"]);
    if (!authRes.ok) return authRes.response;

    const { id: reportId } = await props.params;
    const report = await resolveMeetingReport(reportId);

    if (!report) {
      return NextResponse.json({ error: "Report not found" }, { status: 404 });
    }

    const hasSubmitted =
      (report.verificationSheet && report.verificationSheet.status !== "PENDING") ||
      (report.attendanceRecord && report.attendanceRecord.status !== "PENDING") ||
      (report.afterMeetingReport && report.afterMeetingReport.status !== "PENDING");

    if (hasSubmitted) {
      return NextResponse.json(
        { error: "Cannot delete meetings with submitted or approved forms" },
        { status: 400 }
      );
    }

    const deleted = await prisma.$transaction(async tx => {
      // Do not permit destructive draft removal on a partially migrated installation.
      const [state] = await tx.$queryRaw<{ready:boolean}[]>`
        SELECT count(*)=9 AS ready FROM pg_trigger WHERE tgname='archive_deleted'
          AND tgenabled IN ('O','A') AND tgrelid IN (
            'public.meeting_reports'::regclass,'public.verification_sheets'::regclass,
            'public.attendance_records'::regclass,'public.after_meeting_reports'::regclass,
            'public.verification_media'::regclass,'public.evaluation_media'::regclass,
            'public.reviewer_comments'::regclass,'public.report_audit_logs'::regclass,
            'public.call_attempts'::regclass)`;
      if (!state.ready) throw new WorkflowError("Recovery migration required before deletion",503);
      return tx.meetingReport.deleteMany({
        where: { id:report.id, version:report.version, status:"DRAFT", submittedAt:null,
          reviewerComments:{none:{}}, callAttempts:{none:{}},
          AND:[
            {OR:[{verificationSheet:null},{verificationSheet:{status:"PENDING"}}]},
            {OR:[{attendanceRecord:null},{attendanceRecord:{status:"PENDING"}}]},
            {OR:[{afterMeetingReport:null},{afterMeetingReport:{status:"PENDING"}}]},
          ] },
      });
    });
    if (!deleted.count) return NextResponse.json({error:"Draft changed. Refresh first."},{status:409});

    return NextResponse.json({ message: "Unsubmitted draft report deleted by Admin" });
  } catch (err) {
    if (err instanceof WorkflowError) return NextResponse.json({error:err.message},{status:err.status});
    console.error("DELETE /api/reports/[id] error:", err);
    return NextResponse.json({ error: "Something went wrong" }, { status: 500 });
  }
}
