import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireActiveSession, canUserAccessReport } from "@/lib/auth-guards";

export const dynamic = "force-dynamic";

export async function GET(
  request: Request,
  props: { params: Promise<{ id: string }> }
) {
  try {
    const authRes = await requireActiveSession(["ADMIN", "STATE_LEADER", "ZONE_LEADER", "COORDINATOR"]);
    if (!authRes.ok) return authRes.response;
    const user = authRes.user;

    const { id: meetingId } = await props.params;
    const db = prisma as any;

    const meeting = await db.meetingReport.findFirst({
      where: {
        OR: [{ id: meetingId }, { reportId: meetingId }],
      },
      include: {
        leader: {
          select: {
            id: true,
            name: true,
            username: true,
            role: true,
            phoneNumber: true,
            state: true,
            zone: true,
            stateId: true,
            zoneId: true,
            parentZonalLeaderId: true,
          },
        },
        verificationSheet: {
          include: {
            media: true,
            arrangedByPerson: true,
            meetingBookings: true,
            callAttempts: {
              orderBy: { createdAt: "desc" },
            },
          },
        },
        attendanceRecord: true,
        afterMeetingReport: {
          include: {
            media: true,
          },
        },
        auditLogs: {
          include: {
            actor: {
              select: {
                id: true,
                name: true,
                username: true,
                role: true,
              },
            },
          },
          orderBy: { createdAt: "desc" },
        },
        reviewerComments: {
          include: {
            reviewer: {
              select: {
                id: true,
                name: true,
                username: true,
                role: true,
              },
            },
          },
          orderBy: { createdAt: "desc" },
        },
      },
    });

    if (!meeting) {
      return NextResponse.json({ error: "Meeting record not found" }, { status: 404 });
    }

    if (!canUserAccessReport(user, meeting)) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    return NextResponse.json({ meeting });
  } catch (error: any) {
    console.error("GET /api/admin/meetings/[id]/full-history error:", error);
    return NextResponse.json({ error: error.message || "Failed to fetch meeting history" }, { status: 500 });
  }
}

