import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireActiveSession, canUserAccessReport } from "@/lib/auth-guards";
import { parseGeographicLocation } from "@/lib/geographic";
import { syncVerificationMedia } from "@/lib/media-sync";
import { findOrCreateMeetingPerson } from "@/lib/person-service";
import { syncBookingForVerification } from "@/lib/booking-sync";

function safeNumber(val: any): number | undefined {
  if (val === undefined || val === null || val === "") return undefined;
  const num = Number(val);
  return isNaN(num) ? undefined : num;
}

function safeBoolean(val: any): boolean | undefined {
  if (val === undefined || val === null) return undefined;
  return val === true || val === "true" || val === 1 || val === "1";
}

export async function GET(request: Request) {
  try {
    const authRes = await requireActiveSession();
    if (!authRes.ok) return authRes.response;
    const user = authRes.user;

    const { searchParams } = new URL(request.url);
    const meetingId = searchParams.get("meetingId") || searchParams.get("id") || searchParams.get("reportId");

    if (!meetingId) {
      return NextResponse.json({ error: "meetingId parameter is required" }, { status: 400 });
    }

    const meeting: any = await (prisma as any).meetingReport.findFirst({
      where: {
        OR: [{ id: meetingId }, { reportId: meetingId }],
      },
      include: {
        verificationSheet: {
          include: {
            media: true,
            arrangedByPerson: true,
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
            stateId: true,
            zoneId: true,
            parentZonalLeaderId: true,
          },
        },
      },
    });

    if (!meeting) {
      return NextResponse.json({ error: "Meeting not found" }, { status: 404 });
    }

    if (!canUserAccessReport(user, meeting)) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    return NextResponse.json({
      meetingId: meeting.id,
      reportId: meeting.reportId,
      status: meeting.status,
      verificationSheet: meeting.verificationSheet,
    });
  } catch (err) {
    console.error("GET /api/reports/verification error:", err);
    return NextResponse.json({ error: "Something went wrong" }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    const authRes = await requireActiveSession(["COORDINATOR", "LEADER", "ADMIN", "STATE_LEADER", "ZONE_LEADER"]);
    if (!authRes.ok) return authRes.response;
    const user = authRes.user;

    const body = await request.json();
    const { meetingId, submit = false, images, media, ...vData } = body;
    const mediaList = Array.isArray(images) ? images : Array.isArray(media) ? media : [];

    if (!meetingId || typeof meetingId !== "string") {
      return NextResponse.json(
        {
          error:
            "A valid parent Meeting ID is required. Standalone verification reports are not permitted.",
        },
        { status: 400 }
      );
    }

    // Verification Images Validation
    if (submit) {
      if (mediaList.length < 1) {
        return NextResponse.json(
          { error: "Verification Images required: Please upload at least 1 image (up to 5)." },
          { status: 400 }
        );
      }
    }
    if (mediaList.length > 5) {
      return NextResponse.json(
        { error: "Maximum of 5 Verification Images allowed." },
        { status: 400 }
      );
    }

    const geo = parseGeographicLocation(vData.stateDistrictCity, user);

    const isPrivileged = ["ADMIN", "STATE_LEADER", "ZONE_LEADER"].includes(user.role);
    const meeting: any = await (prisma as any).meetingReport.findFirst({
      where: {
        OR: [{ id: meetingId }, { reportId: meetingId }],
        leaderId: isPrivileged ? undefined : user.id,
      },
      include: {
        verificationSheet: true,
        meetingAssignment: true,
        leader: {
          select: {
            state: true,
            zone: true,
            stateId: true,
            zoneId: true,
            parentZonalLeaderId: true,
          },
        },
      },
    });

    if (!meeting || !canUserAccessReport(user, meeting)) {
      return NextResponse.json({ error: "Meeting not found or you are not authorized" }, { status: 404 });
    }

    if (user.role === "COORDINATOR" && !meeting.meetingAssignment) {
      return NextResponse.json(
        { error: "Forbidden: Reports must be linked to an Admin-created Meeting assignment." },
        { status: 403 }
      );
    }

    // Approved / in-review edit protection
    const currentVStatus = meeting.verificationSheet?.status || "PENDING";
    if (
      user.role !== "ADMIN" &&
      ["SUBMITTED", "FORWARDED_TO_STATE", "FORWARDED_TO_ADMIN", "COMPLETED"].includes(currentVStatus)
    ) {
      return NextResponse.json(
        {
          error: `Verification Form cannot be edited while its status is ${currentVStatus}.`,
        },
        { status: 403 }
      );
    }

    // Find or create Meeting Person (Arranged By / Referred By)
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
        console.warn("Meeting person link warning in POST /api/reports/verification:", personErr);
      }
    }

    // Upsert verification sheet
    const updatedSheet: any = await (prisma as any).verificationSheet.upsert({
      where: { meetingReportId: meeting.id },
      create: {
        meetingReportId: meeting.id,
        status: submit ? "SUBMITTED" : "PENDING",
        submittedAt: submit ? new Date() : undefined,
        convenerName: vData.convenerName || "",
        churchMinistryName: vData.churchMinistryName || "",
        stateDistrictCity: vData.stateDistrictCity || "",
        state: geo.state || null,
        zone: geo.zone || null,
        district: geo.district || null,
        part: geo.part || null,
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
        numberOfDays: safeNumber(vData.numberOfDays) ?? 0,
        expectedAttendance: safeNumber(vData.expectedAttendance) ?? 0,
        yearsOfMinistry: safeNumber(vData.yearsOfMinistry) ?? 0,
        churchMembers: safeNumber(vData.churchMembers) ?? 0,
        workersLeaders: safeNumber(vData.workersLeaders) ?? 0,
        knowAboutWcm: vData.knowAboutWcm || "",
        readWcmBooks: safeBoolean(vData.readWcmBooks) ?? false,
        attendedProphetMeeting: safeBoolean(vData.attendedProphetMeeting) ?? false,
        meetingHallStage: vData.meetingHallStage || "",
        soundSystem: vData.soundSystem || "",
        accommodationTeam: vData.accommodationTeam || "",
        volunteerSupport: vData.volunteerSupport || "",
      },
      update: {
        status: submit ? "SUBMITTED" : undefined,
        submittedAt: submit ? new Date() : undefined,
        convenerName: vData.convenerName !== undefined ? vData.convenerName : undefined,
        churchMinistryName: vData.churchMinistryName !== undefined ? vData.churchMinistryName : undefined,
        stateDistrictCity: vData.stateDistrictCity !== undefined ? vData.stateDistrictCity : undefined,
        state: geo.state || undefined,
        zone: geo.zone || undefined,
        district: geo.district || undefined,
        part: geo.part || undefined,
        meetingSession: vData.meetingSession !== undefined ? vData.meetingSession : undefined,
        travelMode: vData.travelMode !== undefined ? vData.travelMode : undefined,
        travelOtherDetails: vData.travelOtherDetails !== undefined ? vData.travelOtherDetails : undefined,
        stayLocation: vData.stayLocation !== undefined ? vData.stayLocation : undefined,
        arrangedByPersonId: person ? person.id : vData.arrangedByPersonId !== undefined ? vData.arrangedByPersonId : undefined,
        arrangedByName: person ? person.name : vData.arrangedByName !== undefined ? vData.arrangedByName : undefined,
        arrangedByPhone: person ? person.phoneNumber : vData.arrangedByPhone !== undefined ? vData.arrangedByPhone : undefined,
        arrangedByNotes: person ? person.notes : vData.arrangedByNotes !== undefined ? vData.arrangedByNotes : undefined,
        contactNumber: vData.contactNumber !== undefined ? vData.contactNumber : undefined,
        meetingDates: vData.meetingDates !== undefined ? vData.meetingDates : undefined,
        numberOfDays: safeNumber(vData.numberOfDays),
        expectedAttendance: safeNumber(vData.expectedAttendance),
        yearsOfMinistry: safeNumber(vData.yearsOfMinistry),
        churchMembers: safeNumber(vData.churchMembers),
        workersLeaders: safeNumber(vData.workersLeaders),
        knowAboutWcm: vData.knowAboutWcm !== undefined ? vData.knowAboutWcm : undefined,
        readWcmBooks: safeBoolean(vData.readWcmBooks),
        attendedProphetMeeting: safeBoolean(vData.attendedProphetMeeting),
        meetingHallStage: vData.meetingHallStage !== undefined ? vData.meetingHallStage : undefined,
        soundSystem: vData.soundSystem !== undefined ? vData.soundSystem : undefined,
        accommodationTeam: vData.accommodationTeam !== undefined ? vData.accommodationTeam : undefined,
        volunteerSupport: vData.volunteerSupport !== undefined ? vData.volunteerSupport : undefined,
      },
    });

    // Synchronize Verification Media (Images)
    if (mediaList && (mediaList.length > 0 || body.images !== undefined || body.media !== undefined)) {
      try {
        await syncVerificationMedia(updatedSheet.id, mediaList);
      } catch (mediaErr) {
        console.warn("Verification media sync warning:", mediaErr);
      }
    }

    if (submit) {
      await (prisma as any).meetingReport.update({
        where: { id: meeting.id },
        data: {
          status: "SUBMITTED",
          submittedAt: new Date(),
          title: vData.churchMinistryName ? `${vData.churchMinistryName} Outreach` : undefined,
        },
      });
    }

    const actorName = user.username || user.name || "User";
    await (prisma as any).reportAuditLog.create({
      data: {
        meetingReportId: meeting.id,
        actorId: user.id,
        action: submit ? "VERIFICATION_SUBMITTED" : "VERIFICATION_SAVED",
        details: submit ? `Verification Form submitted for review by ${actorName}` : `Verification Form draft saved by ${actorName}`,
        formType: "VERIFICATION",
      },
    });

    // Sync into MeetingBooking as ON_HOLD only (never CONFIRMED until final Admin approval)
    try {
      await syncBookingForVerification(prisma, {
        verificationSheet: updatedSheet,
        meetingReport: { id: meeting.id, reportId: meeting.reportId },
        parentMeeting: meeting.meetingAssignment,
        actorId: user.id,
        isApproved: updatedSheet.status === "COMPLETED",
      });
    } catch (syncErr) {
      console.warn("Meeting booking sync warning:", syncErr);
    }

    return NextResponse.json({
      message: submit ? "Verification Form submitted successfully" : "Verification Form saved successfully",
      meetingId: meeting.id,
      reportId: meeting.reportId,
      status: updatedSheet.status,
    });
  } catch (err) {
    console.error("POST /api/reports/verification error:", err);
    return NextResponse.json({ error: "Something went wrong" }, { status: 500 });
  }
}
