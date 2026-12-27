import { reportState } from "@/lib/report-state";
import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireActiveSession } from "@/lib/auth-guards";
import {
  isFormEditableByCoordinator,
  isVerificationFinallyApproved,
  validateAttendanceForSubmission,
  validateEvaluationForSubmission,
  validateVerificationForSubmission,
} from "@/lib/form-schemas";
import {
  lockDraft,
  assertCoordinatorCanEditReport,
  buildCanonicalIdentity,
  resolveMeetingReport,
  WorkflowError,
} from "@/lib/meeting-workflow";

export async function POST(
  request: Request,
  props: { params: Promise<{ id: string }> }
) {
  try {
    const authRes = await requireActiveSession(["COORDINATOR"]);
    if (!authRes.ok) return authRes.response;
    const user = authRes.user;

    const { id: reportId } = await props.params;

    let body: any = {};
    try {
      body = await request.json();
    } catch {
      body = {};
    }

    const formType = (body.formType || "").toUpperCase();
    const report = await resolveMeetingReport(reportId);

    if (!report) {
      return NextResponse.json({ error: "Report not found" }, { status: 404 });
    }

    assertCoordinatorCanEditReport(user, report);

    const targetForms: string[] = [];
    if (formType === "VERIFICATION") {
      targetForms.push("VERIFICATION");
    } else if (formType === "ATTENDANCE") {
      targetForms.push("ATTENDANCE");
    } else if (formType === "EVALUATION" || formType === "AFTER_MEETING") {
      targetForms.push("EVALUATION");
    } else if (!formType || formType === "ALL") {
      if (isFormEditableByCoordinator(report.verificationSheet?.status)) {
        targetForms.push("VERIFICATION");
      }
      if (isVerificationFinallyApproved(report.verificationSheet?.status)) {
        if (
          report.attendanceRecord &&
          isFormEditableByCoordinator(report.attendanceRecord.status)
        ) {
          targetForms.push("ATTENDANCE");
        }
        if (
          report.afterMeetingReport &&
          isFormEditableByCoordinator(report.afterMeetingReport.status)
        ) {
          targetForms.push("EVALUATION");
        }
      }
    } else {
      return NextResponse.json({ error: `Invalid formType: ${formType}` }, { status: 400 });
    }

    if (targetForms.length === 0) {
      return NextResponse.json(
        { error: "No pending or rejected forms found to submit." },
        { status: 400 }
      );
    }

    // Prevent resetting already submitted, forwarded, or completed forms
    if (
      targetForms.includes("VERIFICATION") &&
      report.verificationSheet &&
      !isFormEditableByCoordinator(report.verificationSheet.status)
    ) {
      return NextResponse.json(
        {
          error: `Verification Form cannot be resubmitted while its status is ${report.verificationSheet.status}.`,
        },
        { status: 400 }
      );
    }
    if (
      targetForms.includes("ATTENDANCE") &&
      report.attendanceRecord &&
      !isFormEditableByCoordinator(report.attendanceRecord.status)
    ) {
      return NextResponse.json(
        {
          error: `Attendance Form cannot be resubmitted while its status is ${report.attendanceRecord.status}.`,
        },
        { status: 400 }
      );
    }
    if (
      targetForms.includes("EVALUATION") &&
      report.afterMeetingReport &&
      !isFormEditableByCoordinator(report.afterMeetingReport.status)
    ) {
      return NextResponse.json(
        {
          error: `Evaluation Form cannot be resubmitted while its status is ${report.afterMeetingReport.status}.`,
        },
        { status: 400 }
      );
    }

    const isVerificationApproved = isVerificationFinallyApproved(
      report.verificationSheet?.status
    );

    if (targetForms.includes("ATTENDANCE") && !isVerificationApproved) {
      return NextResponse.json(
        {
          error: "Attendance Form is locked until Verification Form receives final Admin approval.",
        },
        { status: 400 }
      );
    }

    if (targetForms.includes("EVALUATION") && !isVerificationApproved) {
      return NextResponse.json(
        {
          error:
            "After-Meeting Evaluation Form is locked until Verification Form receives final Admin approval.",
        },
        { status: 400 }
      );
    }

    const errors: string[] = [];

    if (targetForms.includes("VERIFICATION")) {
      errors.push(
        ...validateVerificationForSubmission(
          report.verificationSheet,
          report.verificationSheet?.media || []
        )
      );
    }

    if (targetForms.includes("ATTENDANCE")) {
      errors.push(...validateAttendanceForSubmission(report.attendanceRecord));
    }

    if (targetForms.includes("EVALUATION")) {
      const rMedia = report.afterMeetingReport?.media || [];
      errors.push(
        ...validateEvaluationForSubmission(
          report.afterMeetingReport,
          rMedia.filter((m: any) => m.mediaType !== "VIDEO"),
          rMedia.filter((m: any) => m.mediaType === "VIDEO")
        )
      );
    }

    if (errors.length > 0) {
      return NextResponse.json({ error: "Validation Failed", details: errors }, { status: 400 });
    }

    const now = new Date();

    await (prisma as any).$transaction(
      async (tx: any) => {
        if (body.expectedVersion !== undefined && body.expectedVersion !== report.version)
          throw new WorkflowError("Report has changed. Reload first.",409);
        await lockDraft(tx,report,user);
        if (targetForms.includes("VERIFICATION") && report.verificationSheet) {
          const upd = await tx.verificationSheet.updateMany({
            where: {
              meetingReportId: report.id,
              status: { in: ["PENDING", "REJECTED"] },
            },
            data: {
              status: "SUBMITTED",
              submittedAt: now,
              rejectedAt: null,
            },
          });
          if (upd.count !== 1) {
            throw new WorkflowError("Verification Form was already submitted.", 409);
          }

          await tx.reportAuditLog.create({
            data: {
              meetingReportId: report.id,
              actorId: user.id,
              action: "VERIFICATION_SUBMITTED",
              details: `Verification Form submitted by Coordinator ${user.username}`,
              formType: "VERIFICATION",
            },
          });
        }

        if (targetForms.includes("ATTENDANCE") && report.attendanceRecord) {
          const upd = await tx.attendanceRecord.updateMany({
            where: {
              meetingReportId: report.id,
              status: { in: ["PENDING", "REJECTED"] },
            },
            data: {
              status: "SUBMITTED",
              submittedAt: now,
              rejectedAt: null,
            },
          });
          if (upd.count !== 1) {
            throw new WorkflowError("Attendance Form was already submitted.", 409);
          }

          await tx.reportAuditLog.create({
            data: {
              meetingReportId: report.id,
              actorId: user.id,
              action: "ATTENDANCE_SUBMITTED",
              details: `Attendance Form submitted by Coordinator ${user.username}`,
              formType: "ATTENDANCE",
            },
          });
        }

        if (targetForms.includes("EVALUATION") && report.afterMeetingReport) {
          const upd = await tx.afterMeetingReport.updateMany({
            where: {
              meetingReportId: report.id,
              status: { in: ["PENDING", "REJECTED"] },
            },
            data: {
              status: "SUBMITTED",
              submittedAt: now,
              rejectedAt: null,
            },
          });
          if (upd.count !== 1) {
            throw new WorkflowError("Evaluation Form was already submitted.", 409);
          }

          await tx.reportAuditLog.create({
            data: {
              meetingReportId: report.id,
              actorId: user.id,
              action: "EVALUATION_SUBMITTED",
              details: `After-Meeting Evaluation Form submitted by Coordinator ${user.username}`,
              formType: "EVALUATION",
            },
          });
        }

        await tx.meetingReport.update({
          where: { id: report.id },
          data: {
            status: reportState([
              targetForms.includes("VERIFICATION") ? "SUBMITTED" : report.verificationSheet?.status,
              targetForms.includes("ATTENDANCE") ? "SUBMITTED" : report.attendanceRecord?.status,
              targetForms.includes("EVALUATION") ? "SUBMITTED" : report.afterMeetingReport?.status,
            ]),
            submittedAt: report.submittedAt || now,
          },
        });
      },
      { maxWait: 20000, timeout: 30000 }
    );

    return NextResponse.json({
      message: `Form(s) [${targetForms.join(", ")}] submitted successfully`,
      submittedForms: targetForms,
      identity: buildCanonicalIdentity(report),
    });
  } catch (err: any) {
    if (err instanceof WorkflowError) {
      return NextResponse.json(
        { error: err.message, ...(err.details ? { details: err.details } : {}) },
        { status: err.status }
      );
    }
    console.error("POST /api/reports/[id]/submit error:", err);
    return NextResponse.json({ error: "Something went wrong" }, { status: 500 });
  }
}
