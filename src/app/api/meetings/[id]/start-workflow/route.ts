import { NextResponse } from "next/server";
import { requireActiveSession } from "@/lib/auth-guards";
import { initializeMeetingWorkflow, WorkflowError } from "@/lib/meeting-workflow";

export const dynamic = "force-dynamic";

export async function POST(
  _request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id: meetingId } = await params;

    const authResult = await requireActiveSession(["COORDINATOR"]);
    if (!authResult.ok) return authResult.response;

    const result = await initializeMeetingWorkflow({
      meetingId,
      user: authResult.user,
    });

    return NextResponse.json({
      success: true,
      message: result.alreadyInitialized
        ? "Meeting workflow already initialized"
        : "Meeting workflow started",
      ...result,
    });
  } catch (error: any) {
    if (error instanceof WorkflowError) {
      return NextResponse.json(
        { error: error.message, ...(error.details ? { details: error.details } : {}) },
        { status: error.status }
      );
    }
    console.error("POST start-workflow error:", error);
    return NextResponse.json(
      { error: "Internal server error starting meeting workflow" },
      { status: 500 }
    );
  }
}
