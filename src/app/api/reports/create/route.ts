import { NextResponse } from "next/server";
import { requireActiveSession } from "@/lib/auth-guards";
import { initializeMeetingWorkflow, WorkflowError } from "@/lib/meeting-workflow";

export async function POST(request: Request) {
  try {
    const authRes = await requireActiveSession(["COORDINATOR"]);
    if (!authRes.ok) return authRes.response;

    let body: any = {};
    try {
      body = await request.json();
    } catch {
      body = {};
    }

    const targetMeetingId = body.parentMeetingId || body.meetingId;
    if (!targetMeetingId || typeof targetMeetingId !== "string") {
      return NextResponse.json(
        {
          error:
            "A valid Admin-created Meeting ID is required. Standalone reports cannot be created without an assigned Meeting.",
        },
        { status: 400 }
      );
    }

    const result = await initializeMeetingWorkflow({
      meetingId: targetMeetingId,
      user: authRes.user,
    });

    return NextResponse.json({
      message: result.alreadyInitialized
        ? "Meeting Report already exists for this Meeting"
        : "Meeting Report Created Successfully",
      id: result.meetingReportId,
      meetingId: result.meetingId,
      meetingReferenceId: result.meetingReferenceId,
      meetingReportId: result.meetingReportId,
      reportId: result.reportId,
    });
  } catch (err: any) {
    if (err instanceof WorkflowError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    console.error("POST /api/reports/create error:", err);
    return NextResponse.json({ error: "Something went wrong" }, { status: 500 });
  }
}
