import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireActiveSession } from "@/lib/auth-guards";
import { isVerificationFinallyApproved } from "@/lib/form-schemas";
import { resolveAuthoritativeGeography } from "@/lib/geographic";
import { buildCanonicalIdentity, buildZonePartMap, resolveAuthoritativeCoordinator, resolveMeetingDisplayTitle } from "@/lib/meeting-workflow";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  try {
    const authRes = await requireActiveSession();
    if (!authRes.ok) return authRes.response;

    const { role, state: userState, zone: userZone, stateId: userStateId, zoneId: userZoneId, id: userId } = authRes.user;

    const { searchParams } = new URL(request.url);
    const filterState = searchParams.get("state") || undefined;
    const filterZone = searchParams.get("zone") || undefined;
    const filterDistrict = searchParams.get("district") || undefined;
    const filterPart = searchParams.get("part") || undefined;

    let whereClause: any = {};

    if (role === "COORDINATOR" || role === "LEADER") {
      whereClause = { leaderId: userId };
    } else if (role === "ZONE_LEADER") {
      if (!userZone && !userZoneId) return NextResponse.json([]);
      whereClause = {
        OR: [
          ...(userZoneId ? [{ leader: { zoneId: userZoneId } }] : [{ leader: { zone: userZone } }]),
          { leader: { parentZonalLeaderId: userId } },
        ],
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
      if (!userState && !userStateId) return NextResponse.json([]);
      whereClause = {
        ...(userStateId
          ? { leader: { stateId: userStateId } }
          : { OR: [{ leader: { state: userState } }, { meetingAssignment: { state: userState } }] }),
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

    const db = prisma as any;
    const zonePartMap = await buildZonePartMap();

    const page = Number(searchParams.get("page") || 1);
    const size = Number(searchParams.get("limit") || 150);
    if (!Number.isSafeInteger(page) || page < 1 || !Number.isInteger(size) || size < 1 || size > 500) {
      return NextResponse.json({ error: "Invalid pagination" }, { status: 400 });
    }
    const paged = searchParams.has("page") || searchParams.has("limit");
    const result: any[] = [];
    const batch = searchParams.get("batch") === "1";
    let cursor = batch ? searchParams.get("after") || undefined : undefined;

    while (true) {
      const dbReports: any[] = await db.meetingReport.findMany({
        ...(cursor ? { cursor: { id: cursor }, skip: 1 } : {}),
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
            stateId: true,
            zoneId: true,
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
            currentAssignee: {
              select: {
                id: true,
                username: true,
                name: true,
                role: true,
                state: true,
                part: true,
                zone: true,
                stateId: true,
                zoneId: true,
              },
            },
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
      orderBy: [{ createdAt: "desc" }, { id: "desc" }],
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
      const coordinator = resolveAuthoritativeCoordinator(r);
      const geography = resolveAuthoritativeGeography({
        meeting: r.meetingAssignment,
        leader: coordinator,
        sheet,
        zonePartMap,
      });

      return {
        id: r.id,
        reportId: r.reportId,
        meetingId: identity.meetingId,
        meetingReferenceId: identity.meetingReferenceId,
        meetingReportId: identity.meetingReportId,
        identity,
        meetingAssignment: r.meetingAssignment || null,
        attachments: r.meetingAssignment?.attachments || [],
        title: resolveMeetingDisplayTitle({
          churchMinistryName: sheet?.churchMinistryName,
          convenerName: sheet?.convenerName,
          organizerName: r.meetingAssignment?.organizerName,
          title: r.title,
          referenceId: identity.meetingReferenceId,
          reportId: r.reportId,
        }),
        submissionDate: r.submittedAt ?? null,
        createdAt: r.createdAt,
        coordinatorName: coordinator.name,
        convenerName: sheet?.convenerName || r.meetingAssignment?.organizerName || null,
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
        location: r.attendanceRecord?.location || geography.fullLocationLabel,
        state: geography.state,
        zone: geography.zone || "General Zone",
        district: geography.district || "General District",
        part: geography.part || "",
        village: geography.village || "",
        areaLabel: geography.areaLabel,
        geography,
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

    const filteredReports = reports.filter((r: any) => {
      if (filterState && r.state.toLowerCase() !== filterState.toLowerCase()) return false;
      if (filterZone && (r.zone || "").toLowerCase() !== filterZone.toLowerCase()) return false;
      if (filterDistrict && (r.district || "").toLowerCase() !== filterDistrict.toLowerCase()) return false;
      if (filterPart && (r.part || "").toLowerCase() !== filterPart.toLowerCase()) return false;
      return true;
    });

      if (batch) {
        return NextResponse.json(filteredReports, {
          headers: { "X-Next-Report": dbReports.length === 150 ? dbReports[149].id : "" },
        });
      }
      result.push(...filteredReports);
      if (dbReports.length < 150 || (paged && result.length > page * size)) break;
      cursor = dbReports[dbReports.length - 1].id;
    }

    return NextResponse.json(paged ? result.slice((page - 1) * size, page * size) : result, {
      headers: { "X-Has-More": String(paged && result.length > page * size) },
    });
  } catch (err) {
    console.error("GET /api/reports error:", err);
    return NextResponse.json({ error: "Something went wrong" }, { status: 500 });
  }
}
