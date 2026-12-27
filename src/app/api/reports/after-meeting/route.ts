import { NextResponse } from "next/server";
import { requireActiveSession, canUserAccessReport } from "@/lib/auth-guards";
import {
  buildCanonicalIdentity,
  normalizeEvaluationMediaPayload,
  resolveMeetingReport,
  saveEvaluationForm,
  WorkflowError,
} from "@/lib/meeting-workflow";

export async function GET(request: Request) {
  try {
    const authRes = await requireActiveSession();
    if (!authRes.ok) return authRes.response;
    const user = authRes.user;

    const { searchParams } = new URL(request.url);
    const meetingId =
      searchParams.get("meetingId") ||
      searchParams.get("id") ||
      searchParams.get("reportId");

    if (!meetingId) {
      return NextResponse.json({ error: "meetingId parameter is required" }, { status: 400 });
    }

    const meeting = await resolveMeetingReport(meetingId);
    if (!meeting || !meeting.afterMeetingReport) {
      return NextResponse.json({ error: "Evaluation report not found" }, { status: 404 });
    }

    if (!canUserAccessReport(user, meeting)) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    const identity = buildCanonicalIdentity(meeting);
    return NextResponse.json({
      meetingId: identity.meetingId,
      meetingReferenceId: identity.meetingReferenceId,
      meetingReportId: identity.meetingReportId,
      reportId: identity.reportId,
      identity,
      status: meeting.status,
      afterMeetingReport: meeting.afterMeetingReport,
    });
  } catch (err) {
    console.error("GET /api/reports/after-meeting error:", err);
    return NextResponse.json({ error: "Something went wrong" }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    const authRes = await requireActiveSession(["COORDINATOR"]);
    if (!authRes.ok) return authRes.response;
    const user = authRes.user;

    const body = await request.json();
    const { meetingId, submit = false, ...rData } = body;

    if (!meetingId || typeof meetingId !== "string") {
      return NextResponse.json(
        {
          error:
            "meetingId is required to associate After-Meeting Evaluation Form with a meeting.",
        },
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
    const result = await saveEvaluationForm({
      report,
      user,
      rData,
      mediaList: normalizeEvaluationMediaPayload(body),
      submit: Boolean(submit),
    });

    const identity = buildCanonicalIdentity(report);
    return NextResponse.json({
      message: submit
        ? "After-Meeting Evaluation Form submitted successfully"
        : "After-Meeting Evaluation Form saved successfully",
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
    console.error("POST /api/reports/after-meeting error:", err);
    return NextResponse.json({ error: "Something went wrong" }, { status: 500 });
  }
}
