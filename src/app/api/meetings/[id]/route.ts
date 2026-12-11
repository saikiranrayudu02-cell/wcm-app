import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireActiveSession } from "@/lib/auth-guards";

export const dynamic = "force-dynamic";

export async function GET(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id: meetingId } = await params;

    const authRes = await requireActiveSession();
    if (!authRes.ok) return authRes.response;

    const { role, id: userId, state: userState } = authRes.user;

    const meeting = await (prisma as any).meeting.findFirst({
      where: {
        OR: [{ id: meetingId }, { referenceId: meetingId }],
      },
      include: {
        createdBy: {
          select: { id: true, name: true, username: true, role: true, email: true },
        },
        currentAssignee: {
          select: { id: true, name: true, username: true, role: true, phoneNumber: true, email: true },
        },
        originalLeader: {
          select: { id: true, name: true, username: true, role: true, phoneNumber: true, email: true },
        },
        attachments: {
          orderBy: { createdAt: "asc" },
        },
        meetingBooking: {
          select: { id: true, status: true, meetingDateStr: true, meetingSession: true },
        },
        meetingReport: {
          include: {
            verificationSheet: {
              include: {
                media: true,
                arrangedByPerson: true,
              },
            },
            attendanceRecord: true,
            afterMeetingReport: {
              include: {
                media: true,
              },
            },
            reviewerComments: {
              include: {
                reviewer: { select: { id: true, name: true, username: true, role: true } },
              },
            },
          },
        },
        assignmentHistory: {
          orderBy: { createdAt: "asc" },
          include: {
            previousAssignee: {
              select: { id: true, name: true, username: true, role: true },
            },
            newAssignee: {
              select: { id: true, name: true, username: true, role: true },
            },
            assignedBy: {
              select: { id: true, name: true, username: true, role: true },
            },
          },
        },
      },
    });

    if (!meeting) {
      return NextResponse.json({ error: "Meeting not found" }, { status: 404 });
    }

    // RBAC Authorization check
    let authorized = false;
    if (role === "ADMIN") {
      authorized = true;
    } else if (role === "STATE_LEADER") {
      if (
        meeting.currentAssigneeId === userId ||
        meeting.originalLeaderId === userId ||
        (userState && meeting.state.toLowerCase() === userState.toLowerCase())
      ) {
        authorized = true;
      }
    } else if (role === "ZONE_LEADER") {
      if (meeting.currentAssigneeId === userId || meeting.originalLeaderId === userId) {
        authorized = true;
      }
    } else if (role === "COORDINATOR") {
      if (meeting.currentAssigneeId === userId) {
        authorized = true;
      }
    }

    if (!authorized) {
      return NextResponse.json(
        { error: "Forbidden: You are not authorized to view this meeting" },
        { status: 403 }
      );
    }

    return NextResponse.json({
      ...meeting,
      meetingId: meeting.id,
      meetingReferenceId: meeting.referenceId,
    });
  } catch (error: any) {
    console.error("GET /api/meetings/[id] error:", error);
    return NextResponse.json(
      { error: "Internal server error fetching meeting details" },
      { status: 500 }
    );
  }
}
