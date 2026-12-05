import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireActiveSession } from "@/lib/auth-guards";
import { formatDateIST } from "@/lib/date-ist";

export const dynamic = "force-dynamic";

export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id: meetingId } = await params;

    const authResult = await requireActiveSession(["COORDINATOR", "ADMIN"]);
    if (!authResult.ok) return authResult.response;
    const { role, id: userId, name: userName } = authResult.user;

    // Retrieve meeting record
    const meeting = await prisma.meeting.findUnique({
      where: { id: meetingId },
      include: {
        meetingReport: true,
      },
    });

    if (!meeting) {
      return NextResponse.json({ error: "Meeting not found" }, { status: 404 });
    }

    // Must be the assigned person or Admin
    if (meeting.currentAssigneeId !== userId && role !== "ADMIN") {
      return NextResponse.json(
        { error: "Forbidden: Only the assigned worker or Administrator can begin this meeting" },
        { status: 403 }
      );
    }

    const year = new Date().getFullYear();

    const result = await prisma.$transaction(async (tx: any) => {
      let linkedReportId = meeting.meetingReportId;
      let linkedReportModel = meeting.meetingReport;

      if (!linkedReportId) {
        const count = await tx.meetingReport.count();
        const candidateReportId = `MR-${year}-${String(count + 1).padStart(5, "0")}`;

        const createdReport = await tx.meetingReport.create({
          data: {
            reportId: candidateReportId,
            title: `Outreach: ${meeting.organizerName} (${meeting.district})`,
            leaderId: userId,
            status: "DRAFT",
            version: 1,
            verificationSheet: {
              create: {
                status: "PENDING",
                convenerName: meeting.organizerName,
                churchMinistryName: "",
                stateDistrictCity: `${meeting.state}, ${meeting.district}`,
                state: meeting.state,
                district: meeting.district,
                contactNumber: "",
                meetingDates: formatDateIST(meeting.meetingDate),
                numberOfDays: 1,
                expectedAttendance: 0,
                yearsOfMinistry: 0,
                churchMembers: 0,
                workersLeaders: 0,
                knowAboutWcm: "Admin Assignment",
                readWcmBooks: false,
                attendedProphetMeeting: false,
                meetingHallStage: "",
                soundSystem: "",
                accommodationTeam: "",
                volunteerSupport: "",
              },
            },
          },
        });

        linkedReportId = createdReport.id;
        linkedReportModel = createdReport as any;
      }

      const updatedMeeting = await tx.meeting.update({
        where: { id: meetingId },
        data: {
          meetingReportId: linkedReportId,
          status: "IN_PROGRESS",
        },
      });

      await tx.meetingAssignmentHistory.create({
        data: {
          meetingId: meeting.id,
          previousAssigneeId: meeting.currentAssigneeId,
          previousRole: meeting.currentAssigneeRole,
          newAssigneeId: userId,
          newRole: role,
          assignedById: userId,
          assignmentAction: "STATUS_CHANGE",
          status: "IN_PROGRESS",
          remarks: `Workflow initiated by ${userName}`,
        },
      });

      return {
        meeting: updatedMeeting,
        meetingReportId: linkedReportId,
        reportId: linkedReportModel?.reportId,
      };
    });

    return NextResponse.json({
      success: true,
      message: "Meeting workflow started",
      ...result,
    });
  } catch (error: any) {
    console.error("POST start-workflow error:", error);
    return NextResponse.json(
      { error: "Internal server error starting meeting workflow" },
      { status: 500 }
    );
  }
}
