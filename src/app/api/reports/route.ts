import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireActiveSession } from "@/lib/auth-guards";
import { isVerificationFinallyApproved } from "@/lib/form-schemas";
import { buildCanonicalIdentity } from "@/lib/meeting-workflow";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  try {
    const authRes = await requireActiveSession();
    if (!authRes.ok) return authRes.response;

    const { role, state: userState, zone: userZone, id: userId } = authRes.user;

    const { searchParams } = new URL(request.url);
    const filterState = searchParams.get("state") || undefined;
    const filterZone = searchParams.get("zone") || undefined;
    const filterDistrict = searchParams.get("district") || undefined;
    const filterPart = searchParams.get("part") || undefined;

    let whereClause: any = {};

    if (role === "COORDINATOR" || role === "LEADER") {
      whereClause = { leaderId: userId };
    } else if (role === "ZONE_LEADER") {
      if (!userZone) return NextResponse.json([]);
      whereClause = {
        OR: [{ leader: { zone: userZone } }, { verificationSheet: { zone: userZone } }],
        AND: [
          {
            OR: [
              { status: { not: "DRAFT" } },
              { verificationSheet: { status: { not: "PENDING" } } },
              { attendanceRecord: { status: { not: "PENDING" } } },
              { afterMeetingReport: { status: { not: "PENDING" } } },
            ],
          },
        ],
      };
    } else if (role === "STATE_LEADER") {
      if (!userState) return NextResponse.json([]);
      whereClause = {
        OR: [{ leader: { state: userState } }, { verificationSheet: { state: userState } }],
        AND: [
          {
            OR: [
              { status: { not: "DRAFT" } },
              { verificationSheet: { status: { not: "PENDING" } } },
              { attendanceRecord: { status: { not: "PENDING" } } },
              { afterMeetingReport: { status: { not: "PENDING" } } },
            ],
          },
        ],
      };
    } else if (role === "ADMIN") {
      whereClause = {
        OR: [
          { status: { not: "DRAFT" } },
          { verificationSheet: { status: { not: "PENDING" } } },
          { attendanceRecord: { status: { not: "PENDING" } } },
          { afterMeetingReport: { status: { not: "PENDING" } } },
        ],
      };
    } else {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    const effectiveState = role === "STATE_LEADER" ? userState : filterState;
    const effectiveZone = role === "ZONE_LEADER" ? userZone : filterZone;

    const andConditions: any[] = [];

    if (effectiveState) {
      andConditions.push({
        OR: [
          { verificationSheet: { state: effectiveState } },
          { leader: { state: effectiveState } },
        ],
      });
    }

    if (effectiveZone) {
      andConditions.push({
        OR: [
          { verificationSheet: { zone: effectiveZone } },
          { leader: { zone: effectiveZone } },
        ],
      });
    }

    if (filterDistrict) {
      andConditions.push({
        verificationSheet: { district: filterDistrict },
      });
    }

    if (filterPart) {
      andConditions.push({
        OR: [
          { verificationSheet: { part: filterPart } },
          { leader: { part: filterPart } },
        ],
      });
    }

    if (andConditions.length > 0) {
      whereClause = {
        AND: [whereClause, ...andConditions],
      };
    }

    const db = prisma as any;

    const dbReports = await db.meetingReport.findMany({
      where: whereClause,
      include: {
        leader: {
          select: {
            id: true,
            username: true,
            name: true,
            role: true,
            state: true,
            part: true,
            zone: true,
          },
        },
        meetingAssignment: {
          select: {
            id: true,
            referenceId: true,
            meetingDate: true,
            organizerName: true,
            organizerPhone: true,
            state: true,
            district: true,
            villagePlace: true,
            meetingSession: true,
            travelMode: true,
            stayLocation: true,
            status: true,
            attachments: {
              select: {
                id: true,
                meetingId: true,
                fileName: true,
                fileUrl: true,
                fileSize: true,
                mimeType: true,
              },
            },
          },
        },
        verificationSheet: {
          select: {
            id: true,
            status: true,
            convenerName: true,
            churchMinistryName: true,
            stateDistrictCity: true,
            state: true,
            zone: true,
            district: true,
            part: true,
            isCallLocked: true,
            callLockedReason: true,
            callAnsweredAt: true,
            contactNumber: true,
            meetingDates: true,
            numberOfDays: true,
            expectedAttendance: true,
            meetingSession: true,
            travelMode: true,
            travelOtherDetails: true,
            stayLocation: true,
            submittedAt: true,
            approvedAt: true,
            rejectedAt: true,
            media: {
              take: 2,
              select: {
                id: true,
                fileUrl: true,
                fileName: true,
                mediaType: true,
              },
            },
            callAttempts: {
              take: 1,
              select: {
                id: true,
                status: true,
                duration: true,
                durationFormatted: true,
                attemptNumber: true,
                createdAt: true,
              },
              orderBy: { createdAt: "desc" },
            },
          },
        },
        attendanceRecord: {
          select: {
            id: true,
            status: true,
            location: true,
            date: true,
            submittedAt: true,
            approvedAt: true,
            rejectedAt: true,
          },
        },
        afterMeetingReport: {
          select: {
            id: true,
            status: true,
            coordinatorName: true,
            submissionDate: true,
            submittedAt: true,
            approvedAt: true,
            rejectedAt: true,
            media: {
              take: 2,
              select: {
                id: true,
                fileUrl: true,
                fileName: true,
                mediaType: true,
              },
            },
          },
        },
        auditLogs: {
          take: 2,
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
            createdAt: "desc",
          },
        },
      },
      take: 150,
      orderBy: {
        createdAt: "desc",
      },
    });

    const reports = dbReports.map((r: any) => {
      const vStatus = r.verificationSheet?.status || "PENDING";
      const aStatus = r.attendanceRecord?.status || "PENDING";
      const rStatus = r.afterMeetingReport?.status || "PENDING";

      const unlocked = isVerificationFinallyApproved(vStatus);
      const lastAudit = r.auditLogs?.[0];
      const forwardedByText = lastAudit
        ? `${lastAudit.actor?.username || "Leader"} (${lastAudit.actor?.role?.replace(/_/g, " ") || ""})`
        : null;

      const sheet = r.verificationSheet;
      const identity = buildCanonicalIdentity(r);

      return {
        id: r.id,
        reportId: r.reportId,
        meetingId: identity.meetingId,
        meetingReferenceId: identity.meetingReferenceId,
        meetingReportId: identity.meetingReportId,
        identity,
        meetingAssignment: r.meetingAssignment || null,
        attachments: r.meetingAssignment?.attachments || [],
        title: r.title || `Outreach Meeting ${identity.meetingReferenceId || r.reportId}`,
        submissionDate: r.submittedAt || r.createdAt,
        coordinatorName: sheet?.convenerName || r.leader.name || r.leader.username,
        status: r.status,
        rawStatus: r.status,
        version: r.version,
        leader: r.leader,
        verificationStatus: vStatus,
        attendanceStatus: aStatus,
        evaluationStatus: rStatus,
        isAttendanceLocked: !unlocked,
        isEvaluationLocked: !unlocked,
        meetingDates: sheet?.meetingDates || "N/A",
        location: r.attendanceRecord?.location || sheet?.stateDistrictCity || "N/A",
        state: sheet?.state || r.leader?.state || "Location Not Assigned",
        zone: sheet?.zone || r.leader?.zone || "General Zone",
        district: sheet?.district || r.meetingAssignment?.district || "General District",
        part: sheet?.part || r.leader?.part || "General Unit",
        isCallLocked: Boolean(sheet?.isCallLocked),
        callLockedReason: sheet?.callLockedReason || null,
        callAnsweredAt: sheet?.callAnsweredAt || null,
        verificationSheetId: sheet?.id || null,
        callAttempts: sheet?.callAttempts || [],
        forwardedBy: forwardedByText,
        lastAuditDetails: lastAudit?.details || null,
        auditLogs: r.auditLogs,
        verification: sheet,
        verificationSheet: sheet,
        attendance: r.attendanceRecord,
        attendanceRecord: r.attendanceRecord,
        report: r.afterMeetingReport,
        afterMeetingReport: r.afterMeetingReport,
      };
    });

    return NextResponse.json(reports);
  } catch (err) {
    console.error("GET /api/reports error:", err);
    return NextResponse.json({ error: "Something went wrong" }, { status: 500 });
  }
}
