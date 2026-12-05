import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireActiveSession } from "@/lib/auth-guards";
import { formatDateIST } from "@/lib/date-ist";

export async function POST(request: Request) {
  try {
    const authRes = await requireActiveSession(["COORDINATOR", "LEADER", "ADMIN"]);
    if (!authRes.ok) return authRes.response;
    const user = authRes.user;

    let body: any = {};
    try {
      body = await request.json();
    } catch {
      body = {};
    }

    const { title, meetingId, parentMeetingId } = body;
    const targetMeetingId = parentMeetingId || meetingId;

    if (!targetMeetingId || typeof targetMeetingId !== "string") {
      return NextResponse.json(
        {
          error:
            "A valid Admin-created Meeting ID is required. Standalone reports cannot be created without an assigned Meeting.",
        },
        { status: 400 }
      );
    }

    const parentMeeting = await prisma.meeting.findUnique({
      where: { id: targetMeetingId },
      include: { meetingReport: true },
    });

    if (!parentMeeting) {
      return NextResponse.json(
        { error: "Parent Meeting not found." },
        { status: 404 }
      );
    }

    if (user.role !== "ADMIN" && parentMeeting.currentAssigneeId !== user.id) {
      return NextResponse.json(
        {
          error:
            "Forbidden: You can only start a report for a Meeting assigned to you.",
        },
        { status: 403 }
      );
    }

    if (parentMeeting.meetingReportId && parentMeeting.meetingReport) {
      return NextResponse.json({
        message: "Meeting Report already exists for this Meeting",
        id: parentMeeting.meetingReport.id,
        reportId: parentMeeting.meetingReport.reportId,
        title: parentMeeting.meetingReport.title,
      });
    }

    const year = new Date().getFullYear();
    const count = await prisma.meetingReport.count();
    const reportId = `MR-${year}-${String(count + 1).padStart(5, "0")}`;

    const report = await prisma.$transaction(async (tx) => {
      const createdReport = await tx.meetingReport.create({
        data: {
          reportId,
          title:
            title?.trim() ||
            `Outreach: ${parentMeeting.organizerName} (${parentMeeting.district})`,
          leaderId: parentMeeting.currentAssigneeId || user.id,
          status: "DRAFT",
          version: 1,
        },
      });

      await tx.verificationSheet.create({
        data: {
          meetingReportId: createdReport.id,
          status: "PENDING",
          convenerName: parentMeeting.organizerName,
          churchMinistryName: "",
          stateDistrictCity: `${parentMeeting.state}, ${parentMeeting.district}`,
          state: parentMeeting.state,
          district: parentMeeting.district,
          contactNumber: "",
          meetingDates: formatDateIST(parentMeeting.meetingDate),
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
      });

      await tx.meeting.update({
        where: { id: parentMeeting.id },
        data: {
          meetingReportId: createdReport.id,
          status:
            parentMeeting.status === "FORWARDED_TO_COORDINATOR"
              ? "IN_PROGRESS"
              : parentMeeting.status,
        },
      });

      await tx.reportAuditLog.create({
        data: {
          meetingReportId: createdReport.id,
          actorId: user.id,
          action: "MEETING_CREATED",
          details: `Meeting Report ${reportId} linked to Admin Meeting ${parentMeeting.id} by ${user.username}`,
          formType: "MEETING",
        },
      });

      return createdReport;
    });

    return NextResponse.json({
      message: "Meeting Report Created Successfully",
      id: report.id,
      reportId: report.reportId,
      title: report.title,
    });
  } catch (err) {
    console.error("POST /api/reports/create error:", err);
    return NextResponse.json({ error: "Something went wrong" }, { status: 500 });
  }
}
