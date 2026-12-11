import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireActiveSession } from "@/lib/auth-guards";
import { normalizePhoneNumber } from "@/lib/omnidimension";
import { resolveAuthoritativeGeography } from "@/lib/geographic";
import { buildZonePartMap, resolveAuthoritativeCoordinator, resolveMeetingDisplayTitle } from "@/lib/meeting-workflow";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  try {
    const authRes = await requireActiveSession(["ADMIN"]);
    if (!authRes.ok) return authRes.response;

    const { searchParams } = new URL(request.url);
    const search = searchParams.get("search")?.toLowerCase().trim() || "";
    const callStatusFilter = searchParams.get("callStatus") || "ALL";
    const filterState = searchParams.get("state") || undefined;
    const filterZone = searchParams.get("zone") || undefined;
    const filterDistrict = searchParams.get("district") || undefined;
    const filterPart = searchParams.get("part") || undefined;

    const whereClause: any = {
      status: "COMPLETED",
      ...(filterDistrict ? { district: filterDistrict } : {}),
    };

    const zonePartMap = await buildZonePartMap();

    // Query all Completed/Approved Verification Sheets
    const verificationSheets: any[] = await (prisma as any).verificationSheet.findMany({
      where: whereClause,
      include: {
        media: true,
        meetingReport: {
          include: {
            meetingAssignment: {
              select: {
                id: true,
                referenceId: true,
                meetingDate: true,
                organizerName: true,
                state: true,
                district: true,
                villagePlace: true,
                status: true,
                remarks: true,
                currentAssignee: {
                  select: {
                    id: true,
                    username: true,
                    name: true,
                    role: true,
                    state: true,
                    zone: true,
                    part: true,
                    zoneId: true,
                  },
                },
              },
            },
            leader: {
              select: {
                id: true,
                name: true,
                username: true,
                role: true,
                state: true,
                zone: true,
                part: true,
              },
            },
          },
        },
        callAttempts: {
          orderBy: { createdAt: "desc" },
          include: {
            initiatedBy: {
              select: {
                id: true,
                username: true,
                name: true,
              },
            },
          },
        },
      },
      orderBy: [
        { approvedAt: "desc" },
        { updatedAt: "desc" },
      ],
    });

    // Format and enrich records
    const records = verificationSheets.map((sheet: any) => {
      const latestAttempt = sheet.callAttempts?.[0] || null;
      const phoneValidation = normalizePhoneNumber(sheet.contactNumber);
      
      const totalAttempts = sheet.callAttempts.length;
      const isCurrentlyCalling = latestAttempt?.status === "DISPATCHED" || latestAttempt?.status === "IN_PROGRESS";
      const isCallCompleted = latestAttempt?.status === "COMPLETED";
      const isCallLocked = Boolean(sheet.isCallLocked);

      // Eligibility check for AI calling: Must NOT be currently calling, and NOT locked
      const isEligibleForCall = 
        Boolean(sheet.contactNumber && phoneValidation.isValid && !isCurrentlyCalling && !isCallLocked);

      const coordinator = resolveAuthoritativeCoordinator(sheet.meetingReport);
      const geography = resolveAuthoritativeGeography({
        meeting: sheet.meetingReport?.meetingAssignment,
        leader: coordinator,
        sheet,
        zonePartMap,
      });

      return {
        id: sheet.id,
        meetingId: sheet.meetingReport?.meetingAssignment?.id || null,
        meetingReferenceId: sheet.meetingReport?.meetingAssignment?.referenceId || null,
        meetingReportId: sheet.meetingReportId,
        reportId: sheet.meetingReport.reportId,
        reportTitle: resolveMeetingDisplayTitle({
          churchMinistryName: sheet.churchMinistryName,
          convenerName: sheet.convenerName,
          organizerName: sheet.meetingReport?.meetingAssignment?.organizerName,
          title: sheet.meetingReport?.title,
          referenceId: sheet.meetingReport?.meetingAssignment?.referenceId,
          reportId: sheet.meetingReport?.reportId,
        }),
        status: sheet.status,
        coordinatorName: coordinator.name,
        convenerName: sheet.convenerName,
        churchMinistryName: sheet.churchMinistryName,
        stateDistrictCity: geography.fullLocationLabel,
        state: geography.state,
        zone: geography.zone || "General Zone",
        district: geography.district || "General District",
        part: geography.part || "",
        village: geography.village || "",
        areaLabel: geography.areaLabel,
        geography,
        isCallLocked,
        callLockedReason: sheet.callLockedReason || null,
        callAnsweredAt: sheet.callAnsweredAt || null,
        contactNumber: sheet.contactNumber,
        formattedPhone: phoneValidation.formattedNumber || sheet.contactNumber,
        isPhoneValid: phoneValidation.isValid,
        phoneError: phoneValidation.error,
        meetingDates: sheet.meetingDates,
        numberOfDays: sheet.numberOfDays,
        expectedAttendance: sheet.expectedAttendance,
        meetingSession: sheet.meetingSession || null,
        travelMode: sheet.travelMode || null,
        travelOtherDetails: sheet.travelOtherDetails || null,
        stayLocation: sheet.stayLocation || null,
        yearsOfMinistry: sheet.yearsOfMinistry,
        churchMembers: sheet.churchMembers,
        workersLeaders: sheet.workersLeaders,
        knowAboutWcm: sheet.knowAboutWcm,
        readWcmBooks: sheet.readWcmBooks,
        attendedProphetMeeting: sheet.attendedProphetMeeting,
        meetingHallStage: sheet.meetingHallStage,
        soundSystem: sheet.soundSystem,
        accommodationTeam: sheet.accommodationTeam,
        volunteerSupport: sheet.volunteerSupport,
        media: sheet.media || [],
        submittedAt: sheet.submittedAt,
        approvedAt: sheet.approvedAt || sheet.meetingReport.updatedAt,
        leader: sheet.meetingReport.leader,
        meetingAssignment: sheet.meetingReport.meetingAssignment || null,
        latestCallAttempt: latestAttempt,
        totalAttempts,
        isEligibleForCall,
        isCurrentlyCalling,
        isCallCompleted,
      };
    });

    // Apply in-memory geographic, search and status filters
    let filtered = records;

    if (filterState) {
      filtered = filtered.filter((r) => r.state.toLowerCase() === filterState.toLowerCase());
    }
    if (filterZone) {
      filtered = filtered.filter((r) => r.zone.toLowerCase() === filterZone.toLowerCase());
    }
    if (filterPart) {
      filtered = filtered.filter((r) => (r.part || "").toLowerCase() === filterPart.toLowerCase());
    }

    if (search) {
      filtered = filtered.filter((r) =>
        (r.meetingReferenceId || "").toLowerCase().includes(search) ||
        r.coordinatorName.toLowerCase().includes(search) ||
        r.convenerName.toLowerCase().includes(search) ||
        r.churchMinistryName.toLowerCase().includes(search) ||
        r.stateDistrictCity.toLowerCase().includes(search) ||
        r.state.toLowerCase().includes(search) ||
        r.zone.toLowerCase().includes(search) ||
        r.district.toLowerCase().includes(search) ||
        r.contactNumber.includes(search) ||
        r.reportId.toLowerCase().includes(search)
      );
    }

    if (callStatusFilter !== "ALL") {
      filtered = filtered.filter((r) => {
        const status = r.latestCallAttempt?.status;
        if (callStatusFilter === "NOT_CALLED") return !r.latestCallAttempt;
        if (callStatusFilter === "LOCKED") return r.isCallLocked;
        if (callStatusFilter === "COMPLETED") return status === "COMPLETED";
        if (callStatusFilter === "DISPATCHED" || callStatusFilter === "IN_PROGRESS") {
          return status === "DISPATCHED" || status === "IN_PROGRESS";
        }
        if (callStatusFilter === "FAILED_OR_BUSY") {
          return status === "FAILED" || status === "BUSY" || status === "NO_ANSWER";
        }
        return status === callStatusFilter;
      });
    }

    return NextResponse.json({
      verifications: filtered,
      total: filtered.length,
    });
  } catch (error: any) {
    console.error("Failed to fetch completed verifications:", error);
    return NextResponse.json(
      { error: "Internal server error fetching completed verifications" },
      { status: 500 }
    );
  }
}
