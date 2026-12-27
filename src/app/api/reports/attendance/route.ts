import { NextResponse } from "next/server";
import { requireActiveSession } from "@/lib/auth-guards";
import {
  buildCanonicalIdentity,
  resolveMeetingReport,
  saveAttendanceForm,
  WorkflowError,
} from "@/lib/meeting-workflow";

export async function POST(request: Request) {
  try {
    const authRes = await requireActiveSession(["COORDINATOR"]);
    if (!authRes.ok) return authRes.response;
    const user = authRes.user;

    const body = await request.json();
    const { meetingId, submit = false, ...aData } = body;

    if (!meetingId || typeof meetingId !== "string") {
      return NextResponse.json(
        { error: "meetingId is required to associate Attendance Form with a meeting." },
        { status: 400 }
      );
    }

    const report = await resolveMeetingReport(meetingId);
    if (!report) {
      return NextResponse.json(
        { error: "Meeting not found or you are not authorized" },
        { status: 404 }
      );
    }

    if (body.expectedVersion !== undefined && report.version !== body.expectedVersion)
      return NextResponse.json({error:"Report changed. Reload before saving."},{status:409});
    const result = await saveAttendanceForm({
      report,
      user,
      aData,
      submit: Boolean(submit),
    });

    const identity = buildCanonicalIdentity(report);
    return NextResponse.json({
      message: submit
        ? "Attendance Form submitted successfully"
        : "Attendance Form saved successfully",
      meetingId: identity.meetingId,
      meetingReferenceId: identity.meetingReferenceId,
      meetingReportId: identity.meetingReportId,
      reportId: identity.reportId,
      identity,
      status: result.status,
    });
  } catch (err: any) {
    if (err instanceof WorkflowError) {
      return NextResponse.json(
        { error: err.message, ...(err.details ? { details: err.details } : {}) },
        { status: err.status }
      );
    }
    console.error("POST /api/reports/attendance error:", err);
    return NextResponse.json({ error: "Something went wrong" }, { status: 500 });
  }
}
