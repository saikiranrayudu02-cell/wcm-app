import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { auth } from "@/lib/auth";
import { headers } from "next/headers";
import { parseGeographicLocation } from "@/lib/geographic";
import { syncVerificationMedia, syncEvaluationMedia } from "@/lib/media-sync";
import { findOrCreateMeetingPerson } from "@/lib/person-service";

export const dynamic = "force-dynamic";

export async function GET(
  request: Request,
  props: { params: Promise<{ id: string }> }
) {
  try {
    const session = await auth.api.getSession({
      headers: await headers(),
    });

    if (!session || !session.user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { id: reportId } = await props.params;

    const report: any = await (prisma as any).meetingReport.findUnique({
      where: { id: reportId },
      include: {
        leader: {
          select: {
            username: true,
            role: true,
            state: true,
            part: true,
            zone: true,
            name: true,
          },
        },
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
        auditLogs: {
          include: {
            actor: {
              select: {
                username: true,
                role: true,
                name: true,
              },
            },
          },
          orderBy: {
            createdAt: "asc",
          },
        },
        reviewerComments: {
          include: {
            reviewer: {
              select: {
                username: true,
                role: true,
                name: true,
              },
            },
          },
          orderBy: {
            createdAt: "desc",
          },
        },
      },
    });

    if (!report) {
      return NextResponse.json({ error: "Report not found" }, { status: 404 });
    }

    const { role } = session.user;
    let allowed = false;

    const hasSubmittedForms =
      Boolean(report.verificationSheet && report.verificationSheet.status !== "PENDING") ||
      Boolean(report.attendanceRecord && report.attendanceRecord.status !== "PENDING") ||
      Boolean(report.afterMeetingReport && report.afterMeetingReport.status !== "PENDING");

    if (session.user.id === report.leaderId) {
      allowed = true;
    } else if (role === "ADMIN") {
      allowed = hasSubmittedForms || report.status !== "DRAFT";
    } else if (role === "STATE_LEADER") {
      allowed = Boolean(session.user.state && (report.leader.state === session.user.state || report.verificationSheet?.state === session.user.state)) && (hasSubmittedForms || report.status !== "DRAFT");
    } else if (role === "ZONE_LEADER") {
      allowed = Boolean(session.user.zone && (report.leader.zone === session.user.zone || report.verificationSheet?.zone === session.user.zone)) && (hasSubmittedForms || report.status !== "DRAFT");
    }

    if (!allowed) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    const vStatus = report.verificationSheet?.status || "PENDING";
    const aStatus = report.attendanceRecord?.status || "PENDING";
    const rStatus = report.afterMeetingReport?.status || "PENDING";

    const isAttendanceLocked = vStatus !== "COMPLETED";
    const isEvaluationLocked = vStatus !== "COMPLETED";

    return NextResponse.json({
      id: report.id,
      reportId: report.reportId,
      title: report.title || `Outreach Meeting ${report.reportId}`,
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
      isAttendanceLocked,
      isEvaluationLocked,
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
    const session = await auth.api.getSession({
      headers: await headers(),
    });

    if (!session || !session.user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { id: reportId } = await props.params;

    const report: any = await (prisma as any).meetingReport.findUnique({
      where: { id: reportId },
      include: {
        leader: true,
        meetingAssignment: true,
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
      },
    });

    if (!report) {
      return NextResponse.json({ error: "Report not found" }, { status: 404 });
    }

    const user = session.user as any;
    const isOwner = report.leaderId === user.id;
    const isZoneLeader = user.role === "ZONE_LEADER" && Boolean(user.zone && (report.leader.zone === user.zone || report.verificationSheet?.zone === user.zone));
    const isAdmin = user.role === "ADMIN";

    if (!isOwner && !isZoneLeader && !isAdmin) {
      return NextResponse.json({ error: "Forbidden: You do not have permission to edit this report" }, { status: 403 });
    }

    if (user.role === "COORDINATOR" && !report.meetingAssignment) {
      return NextResponse.json(
        { error: "Forbidden: Reports must be linked to an Admin-created Meeting assignment." },
        { status: 403 }
      );
    }

    const body = await request.json();
    const { title, verification: vData, attendance: aData, report: rData } = body;

    // Strict Lock Enforcement: Attendance and Evaluation cannot be edited/saved until Verification is COMPLETED
    const vStatus = report.verificationSheet?.status || "PENDING";
    if (aData && vStatus !== "COMPLETED") {
      return NextResponse.json({
        error: "Attendance Form is locked until Verification Form receives final Admin approval.",
      }, { status: 400 });
    }

    if (rData && vStatus !== "COMPLETED") {
      return NextResponse.json({
        error: "After-Meeting Evaluation Form is locked until Verification Form receives final Admin approval.",
      }, { status: 400 });
    }

    // Check if forms can be edited based on their individual status
    if (isOwner && !isZoneLeader && !isAdmin) {
      if (vData && report.verificationSheet && ["SUBMITTED", "FORWARDED_TO_STATE", "FORWARDED_TO_ADMIN", "COMPLETED"].includes(report.verificationSheet.status)) {
        return NextResponse.json({ error: "Verification Form is currently under review or completed and cannot be edited." }, { status: 400 });
      }
      if (aData && report.attendanceRecord && ["SUBMITTED", "FORWARDED_TO_STATE", "FORWARDED_TO_ADMIN", "COMPLETED"].includes(report.attendanceRecord.status)) {
        return NextResponse.json({ error: "Attendance Form is currently under review or completed and cannot be edited." }, { status: 400 });
      }
      if (rData && report.afterMeetingReport && ["SUBMITTED", "FORWARDED_TO_STATE", "FORWARDED_TO_ADMIN", "COMPLETED"].includes(report.afterMeetingReport.status)) {
        return NextResponse.json({ error: "Evaluation Form is currently under review or completed and cannot be edited." }, { status: 400 });
      }
    }

    await (prisma as any).$transaction(async (tx: any) => {
      // 0. Update title if provided
      if (title && typeof title === "string" && title.trim()) {
        await tx.meetingReport.update({
          where: { id: reportId },
          data: { title: title.trim() },
        });
      }

      // 1. Update/Create VerificationSheet
      if (vData) {
        let person: any = null;
        if (vData.arrangedByName || vData.arrangedByPersonId) {
          try {
            person = await findOrCreateMeetingPerson({
              personId: vData.arrangedByPersonId,
              name: vData.arrangedByName,
              phoneNumber: vData.arrangedByPhone,
              notes: vData.arrangedByNotes,
            });
          } catch (personErr) {
            console.warn("Meeting person link warning in PUT /api/reports/[id]:", personErr);
          }
        }

        const geo = parseGeographicLocation(vData.stateDistrictCity, report.leader);
        await (tx as any).verificationSheet.upsert({
          where: { meetingReportId: reportId },
          create: {
            meetingReportId: reportId,
            status: "PENDING",
            convenerName: vData.convenerName || "",
            churchMinistryName: vData.churchMinistryName || "",
            stateDistrictCity: vData.stateDistrictCity || "",
            state: geo.state,
            zone: geo.zone,
            district: geo.district,
            part: geo.part,
            meetingSession: vData.meetingSession || null,
            travelMode: vData.travelMode || null,
            travelOtherDetails: vData.travelOtherDetails || null,
            stayLocation: vData.stayLocation || null,
            arrangedByPersonId: person ? person.id : vData.arrangedByPersonId || null,
            arrangedByName: person ? person.name : vData.arrangedByName || null,
            arrangedByPhone: person ? person.phoneNumber : vData.arrangedByPhone || null,
            arrangedByNotes: person ? person.notes : vData.arrangedByNotes || null,
            contactNumber: vData.contactNumber || "",
            meetingDates: vData.meetingDates || "",
            numberOfDays: vData.numberOfDays !== undefined ? Number(vData.numberOfDays) : 0,
            expectedAttendance: vData.expectedAttendance !== undefined ? Number(vData.expectedAttendance) : 0,
            yearsOfMinistry: vData.yearsOfMinistry !== undefined ? Number(vData.yearsOfMinistry) : 0,
            churchMembers: vData.churchMembers !== undefined ? Number(vData.churchMembers) : 0,
            workersLeaders: vData.workersLeaders !== undefined ? Number(vData.workersLeaders) : 0,
            knowAboutWcm: vData.knowAboutWcm || "",
            readWcmBooks: vData.readWcmBooks === true || vData.readWcmBooks === "true",
            attendedProphetMeeting: vData.attendedProphetMeeting === true || vData.attendedProphetMeeting === "true",
            meetingHallStage: vData.meetingHallStage || "",
            soundSystem: vData.soundSystem || "",
            accommodationTeam: vData.accommodationTeam || "",
            volunteerSupport: vData.volunteerSupport || "",
          },
          update: {
            convenerName: vData.convenerName,
            churchMinistryName: vData.churchMinistryName,
            stateDistrictCity: vData.stateDistrictCity,
            state: geo.state,
            zone: geo.zone,
            district: geo.district,
            part: geo.part,
            meetingSession: vData.meetingSession !== undefined ? vData.meetingSession : undefined,
            travelMode: vData.travelMode !== undefined ? vData.travelMode : undefined,
            travelOtherDetails: vData.travelOtherDetails !== undefined ? vData.travelOtherDetails : undefined,
            stayLocation: vData.stayLocation !== undefined ? vData.stayLocation : undefined,
            arrangedByPersonId: person ? person.id : vData.arrangedByPersonId !== undefined ? vData.arrangedByPersonId : undefined,
            arrangedByName: person ? person.name : vData.arrangedByName !== undefined ? vData.arrangedByName : undefined,
            arrangedByPhone: person ? person.phoneNumber : vData.arrangedByPhone !== undefined ? vData.arrangedByPhone : undefined,
            arrangedByNotes: person ? person.notes : vData.arrangedByNotes !== undefined ? vData.arrangedByNotes : undefined,
            contactNumber: vData.contactNumber,
            meetingDates: vData.meetingDates,
            numberOfDays: vData.numberOfDays !== undefined ? Number(vData.numberOfDays) : undefined,
            expectedAttendance: vData.expectedAttendance !== undefined ? Number(vData.expectedAttendance) : undefined,
            yearsOfMinistry: vData.yearsOfMinistry !== undefined ? Number(vData.yearsOfMinistry) : undefined,
            churchMembers: vData.churchMembers !== undefined ? Number(vData.churchMembers) : undefined,
            workersLeaders: vData.workersLeaders !== undefined ? Number(vData.workersLeaders) : undefined,
            knowAboutWcm: vData.knowAboutWcm,
            readWcmBooks: vData.readWcmBooks === true || vData.readWcmBooks === "true",
            attendedProphetMeeting: vData.attendedProphetMeeting === true || vData.attendedProphetMeeting === "true",
            meetingHallStage: vData.meetingHallStage,
            soundSystem: vData.soundSystem,
            accommodationTeam: vData.accommodationTeam,
            volunteerSupport: vData.volunteerSupport,
          },
        });
      }

      // 2. Update/Create AttendanceRecord
      if (aData) {
        await tx.attendanceRecord.upsert({
          where: { meetingReportId: reportId },
          create: {
            meetingReportId: reportId,
            status: "PENDING",
            date: aData.date ? new Date(aData.date) : new Date(),
            location: aData.location || "",
            fieldExecuter: aData.fieldExecuter || "",
            coordinator: aData.coordinator || "",
            membersAttended: aData.membersAttended !== undefined ? Number(aData.membersAttended) : 0,
            pastorsAttended: aData.pastorsAttended !== undefined ? Number(aData.pastorsAttended) : 0,
            remarks: aData.remarks || "",
          },
          update: {
            date: aData.date ? new Date(aData.date) : undefined,
            location: aData.location,
            fieldExecuter: aData.fieldExecuter,
            coordinator: aData.coordinator,
            membersAttended: aData.membersAttended !== undefined ? Number(aData.membersAttended) : undefined,
            pastorsAttended: aData.pastorsAttended !== undefined ? Number(aData.pastorsAttended) : undefined,
            remarks: aData.remarks,
          },
        });
      }

      // 3. Update/Create AfterMeetingReport
      if (rData) {
        await tx.afterMeetingReport.upsert({
          where: { meetingReportId: reportId },
          create: {
            meetingReportId: reportId,
            status: "PENDING",
            overallMeetingOutcome: rData.overallMeetingOutcome || "",
            congregationResponse: rData.congregationResponse || "",
            continueFellowship: rData.continueFellowship === true || rData.continueFellowship === "true",
            futureOpportunities: rData.futureOpportunities || [],
            localChurchInfluence: rData.localChurchInfluence || "",
            networkOfPastors: rData.networkOfPastors || "",
            strengthsObserved: rData.strengthsObserved || "",
            challengesObserved: rData.challengesObserved || "",
            opportunityForWcm: rData.opportunityForWcm || "",
            coordinatorName: rData.coordinatorName || "",
            designation: rData.designation || "",
            signature: rData.signature || "",
            submissionDate: rData.submissionDate ? new Date(rData.submissionDate) : new Date(),
            followingWcmMembersCount: rData.followingWcmMembersCount !== undefined ? Number(rData.followingWcmMembersCount) : 0,
          },
          update: {
            overallMeetingOutcome: rData.overallMeetingOutcome,
            congregationResponse: rData.congregationResponse,
            continueFellowship: rData.continueFellowship === true || rData.continueFellowship === "true",
            futureOpportunities: rData.futureOpportunities,
            localChurchInfluence: rData.localChurchInfluence,
            networkOfPastors: rData.networkOfPastors,
            strengthsObserved: rData.strengthsObserved,
            challengesObserved: rData.challengesObserved,
            opportunityForWcm: rData.opportunityForWcm,
            coordinatorName: rData.coordinatorName,
            designation: rData.designation,
            signature: rData.signature,
            submissionDate: rData.submissionDate ? new Date(rData.submissionDate) : undefined,
            followingWcmMembersCount: rData.followingWcmMembersCount !== undefined ? Number(rData.followingWcmMembersCount) : undefined,
          },
        });
      }

      // Log the update action
      const targetForm = vData ? "VERIFICATION" : aData ? "ATTENDANCE" : rData ? "EVALUATION" : "MEETING";
      const auditAction = isZoneLeader ? "ZONE_LEADER_EDITED" : "DRAFT_SAVED";
      const auditDetails = isZoneLeader
        ? `Zonal Leader ${user.username} edited details for ${targetForm}.`
        : `Draft form details saved by coordinator.`;

      await tx.reportAuditLog.create({
        data: {
          meetingReportId: reportId,
          actorId: user.id,
          action: auditAction,
          details: auditDetails,
          formType: targetForm,
        },
      });
    }, { maxWait: 20000, timeout: 30000 });

    // Synchronize media if provided in vData or rData
    try {
      if (vData && (vData.images !== undefined || vData.media !== undefined)) {
        const vMedia = vData.images || vData.media || [];
        const sheet = await (prisma as any).verificationSheet.findUnique({
          where: { meetingReportId: reportId },
        });
        if (sheet) {
          await syncVerificationMedia(sheet.id, vMedia);
        }
      }

      if (rData && (rData.images !== undefined || rData.video !== undefined || rData.videos !== undefined || rData.media !== undefined)) {
        const rMedia = [
          ...(Array.isArray(rData.images) ? rData.images.map((i: any) => ({ ...i, mediaType: "IMAGE" as const })) : []),
          ...(rData.video ? [{ ...rData.video, mediaType: "VIDEO" as const }] : []),
          ...(Array.isArray(rData.videos) ? rData.videos.map((v: any) => ({ ...v, mediaType: "VIDEO" as const })) : []),
          ...(Array.isArray(rData.media) ? rData.media : []),
        ];
        const aReport = await (prisma as any).afterMeetingReport.findUnique({
          where: { meetingReportId: reportId },
        });
        if (aReport) {
          await syncEvaluationMedia(aReport.id, rMedia);
        }
      }
    } catch (syncErr) {
      console.warn("Media synchronization warning in PUT /api/reports/[id]:", syncErr);
    }

    return NextResponse.json({ message: "Form saved successfully" });
  } catch (err) {
    console.error("PUT /api/reports/[id] error:", err);
    return NextResponse.json({ error: "Something went wrong" }, { status: 500 });
  }
}

export async function DELETE(
  request: Request,
  props: { params: Promise<{ id: string }> }
) {
  try {
    const session = await auth.api.getSession({
      headers: await headers(),
    });

    if (!session || !session.user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { id: reportId } = await props.params;

    const report: any = await (prisma as any).meetingReport.findUnique({
      where: { id: reportId },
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
      },
    });

    if (!report) {
      return NextResponse.json({ error: "Report not found" }, { status: 404 });
    }

    const user = session.user as any;
    if (report.leaderId !== user.id && user.role !== "ADMIN") {
      return NextResponse.json({ error: "Forbidden: You do not have permission to delete this meeting" }, { status: 403 });
    }

    const hasSubmitted = 
      (report.verificationSheet && report.verificationSheet.status !== "PENDING") ||
      (report.attendanceRecord && report.attendanceRecord.status !== "PENDING") ||
      (report.afterMeetingReport && report.afterMeetingReport.status !== "PENDING");

    if (hasSubmitted && user.role !== "ADMIN") {
      return NextResponse.json({ error: "Cannot delete meetings with submitted forms" }, { status: 400 });
    }

    await (prisma as any).meetingReport.delete({
      where: { id: reportId },
    });

    return NextResponse.json({ message: "Meeting deleted successfully" });
  } catch (err) {
    console.error("DELETE /api/reports/[id] error:", err);
    return NextResponse.json({ error: "Something went wrong" }, { status: 500 });
  }
}

