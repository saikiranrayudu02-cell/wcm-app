import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireActiveSession } from "@/lib/auth-guards";
import { formatDateIST, parseAuthoritativeDateIST } from "@/lib/date-ist";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  try {
    const authRes = await requireActiveSession(["ADMIN", "STATE_LEADER", "ZONE_LEADER", "COORDINATOR"]);
    if (!authRes.ok) return authRes.response;
    const sessionUser = authRes.user;

    const { searchParams } = new URL(request.url);
    const dateStr = searchParams.get("date"); // YYYY-MM-DD
    const monthStr = searchParams.get("month"); // YYYY-MM
    const status = searchParams.get("status") || "ALL";
    const sessionFilter = searchParams.get("session") || "ALL";
    const search = searchParams.get("search")?.toLowerCase().trim() || "";

    const where: any = {};

    if (dateStr) {
      where.meetingDateStr = dateStr;
    } else if (monthStr) {
      where.meetingDateStr = {
        startsWith: monthStr,
      };
    }

    if (status !== "ALL") {
      where.status = status;
    }

    if (sessionFilter !== "ALL") {
      where.meetingSession = sessionFilter;
    }

    if (search) {
      where.OR = [
        { clientName: { contains: search, mode: "insensitive" } },
        { phoneNumber: { contains: search, mode: "insensitive" } },
        { meetingCity: { contains: search, mode: "insensitive" } },
        { stayLocation: { contains: search, mode: "insensitive" } },
      ];
    }

    // Scope bookings for non-ADMIN roles to their authorized state/zone/assignment
    if (sessionUser.role === "COORDINATOR" || sessionUser.role === "LEADER") {
      where.AND = [
        ...(where.AND || []),
        {
          OR: [
            { meeting: { currentAssigneeId: sessionUser.id } },
            { meeting: { originalLeaderId: sessionUser.id } },
            { verificationSheet: { meetingReport: { leaderId: sessionUser.id } } },
          ],
        },
      ];
    } else if (sessionUser.role === "ZONE_LEADER") {
      where.AND = [
        ...(where.AND || []),
        {
          OR: [
            ...(sessionUser.zoneId ? [{ meeting: { currentAssignee: { zoneId: sessionUser.zoneId } } }] : []),
            ...(sessionUser.zone ? [{ meeting: { currentAssignee: { zone: sessionUser.zone } } }] : []),
            { verificationSheet: { meetingReport: { leader: { parentZonalLeaderId: sessionUser.id } } } },
          ],
        },
      ];
    } else if (sessionUser.role === "STATE_LEADER") {
      where.AND = [
        ...(where.AND || []),
        {
          OR: [
            ...(sessionUser.stateId ? [{ meeting: { currentAssignee: { stateId: sessionUser.stateId } } }] : []),
            ...(sessionUser.state ? [{ meeting: { state: sessionUser.state } }] : []),
          ],
        },
      ];
    }

    const bookings = await prisma.meetingBooking.findMany({
      where,
      orderBy: [
        { meetingDateStr: "asc" },
        { priority: "desc" },
        { queuePosition: "asc" },
        { createdAt: "desc" },
      ],
      include: {
        meeting: {
          select: {
            id: true,
            referenceId: true,
            state: true,
            district: true,
            villagePlace: true,
          },
        },
        verificationSheet: {
          select: {
            id: true,
            convenerName: true,
            churchMinistryName: true,
            contactNumber: true,
            meetingDates: true,
            numberOfDays: true,
            expectedAttendance: true,
            status: true,
            state: true,
            zone: true,
            district: true,
            part: true,
            stateDistrictCity: true,
            meetingSession: true,
            travelMode: true,
            stayLocation: true,
            isCallLocked: true,
            meetingReport: {
              select: {
                reportId: true,
                title: true,
                leader: {
                  select: {
                    id: true,
                    name: true,
                    username: true,
                    role: true,
                    state: true,
                    zone: true,
                    part: true,
                    phoneNumber: true,
                  },
                },
              },
            },
            callAttempts: sessionUser.role === "ADMIN" ? {
              orderBy: { createdAt: "desc" },
              take: 1,
            } : false,
          },
        },
        auditLogs: sessionUser.role === "ADMIN" ? {
          orderBy: { createdAt: "desc" },
          take: 5,
          include: {
            changedBy: {
              select: {
                name: true,
                username: true,
              },
            },
          },
        } : false,
      },
    });

    // Also include Admin-created Meetings that don't yet have a MeetingBooking row
    // so every scheduled meeting immediately appears as WORK_IN_PROGRESS / COMPLETED on the calendar.
    const existingMeetingIds = new Set(
      bookings.map((b: any) => b.meetingId).filter(Boolean) as string[]
    );
    const existingRefMarkers = new Set(
      bookings
        .map((b) => {
          const m = b.additionalNotes?.match(/MTG:[A-Z0-9-]+/);
          return m ? m[0].replace("MTG:", "") : null;
        })
        .filter(Boolean) as string[]
    );

    const activeMeetingWhere: any = { status: { not: "CANCELLED" }, meetingBooking: null };
    if (sessionUser.role === "COORDINATOR" || sessionUser.role === "LEADER") {
      activeMeetingWhere.OR = [
        { currentAssigneeId: sessionUser.id },
        { originalLeaderId: sessionUser.id },
      ];
    } else if (sessionUser.role === "ZONE_LEADER") {
      activeMeetingWhere.OR = [
        ...(sessionUser.zoneId ? [{ currentAssignee: { zoneId: sessionUser.zoneId } }] : []),
        ...(sessionUser.zone ? [{ currentAssignee: { zone: sessionUser.zone } }] : []),
        { currentAssigneeId: sessionUser.id },
      ];
    } else if (sessionUser.role === "STATE_LEADER") {
      activeMeetingWhere.OR = [
        ...(sessionUser.stateId ? [{ currentAssignee: { stateId: sessionUser.stateId } }] : []),
        ...(sessionUser.state ? [{ state: sessionUser.state }] : []),
      ];
    }

    const activeMeetings = await prisma.meeting.findMany({
      where: activeMeetingWhere,
      select: {
        id: true,
        referenceId: true,
        meetingDate: true,
        organizerName: true,
        state: true,
        district: true,
        villagePlace: true,
        meetingSession: true,
        travelMode: true,
        stayLocation: true,
        status: true,
        meetingReport: {
          select: {
            id: true,
            reportId: true,
            status: true,
            verificationSheet: { select: { status: true } },
          },
        },
      },
    });

    const synthesizedBookings = activeMeetings
      .filter((m: any) => !existingMeetingIds.has(m.id) && !existingRefMarkers.has(m.referenceId))
      .map((m: any) => {
        const mDateStr = formatDateIST(m.meetingDate);
        const derivedStatus =
          m.status === "COMPLETED" || m.meetingReport?.status === "APPROVED"
            ? "COMPLETED"
            : m.meetingReport?.verificationSheet?.status === "COMPLETED"
            ? "CONFIRMED"
            : "WORK_IN_PROGRESS";

        return {
          id: `mtg-${m.id}`,
          meetingId: m.id,
          referenceId: m.referenceId,
          clientName: m.organizerName,
          phoneNumber: "N/A",
          meetingDate: m.meetingDate,
          meetingDateStr: mDateStr,
          village: m.villagePlace || null,
          district: m.district,
          state: m.state,
          meetingCity: m.villagePlace ? `${m.villagePlace}, ${m.district}` : `${m.district}, ${m.state}`,
          meetingSession: m.meetingSession || "Morning",
          travelMode: m.travelMode || "",
          stayLocation: m.stayLocation || null,
          status: derivedStatus,
          priority: "MEDIUM",
          queuePosition: 0,
          additionalNotes: `MTG:${m.referenceId}`,
          isSynthesizedMeeting: true,
        };
      })
      .filter((b: any) => {
        if (dateStr && b.meetingDateStr !== dateStr) return false;
        if (monthStr && !b.meetingDateStr.startsWith(monthStr)) return false;
        if (sessionFilter !== "ALL" && b.meetingSession !== sessionFilter) return false;
        if (status !== "ALL" && b.status !== status) return false;
        if (search) {
          const hay = `${b.clientName} ${b.meetingCity} ${b.referenceId}`.toLowerCase();
          if (!hay.includes(search)) return false;
        }
        return true;
      });

    const enrichedBookings = bookings.map((b: any) => ({
      ...b,
      village: b.meeting?.villagePlace || null,
      district: b.meeting?.district || b.verificationSheet?.district || null,
      state: b.meeting?.state || b.verificationSheet?.state || null,
    }));

    const combinedBookings = [...enrichedBookings, ...synthesizedBookings].sort((a, b) =>
      a.meetingDateStr.localeCompare(b.meetingDateStr)
    );

    return NextResponse.json({
      bookings: combinedBookings,
      total: combinedBookings.length,
    });
  } catch (error: any) {
    console.error("GET /api/admin/bookings error:", error);
    return NextResponse.json(
      { error: "Internal server error fetching bookings" },
      { status: 500 }
    );
  }
}

export async function POST(request: Request) {
  try {
    const authRes = await requireActiveSession(["ADMIN"]);
    if (!authRes.ok) return authRes.response;
    const user = authRes.user;
    const body = await request.json();

    const {
      clientName,
      phoneNumber,
      email,
      meetingDateStr,
      meetingCity,
      meetingSession = "Morning",
      travelMode,
      travelOtherDetails,
      stayLocation,
      additionalNotes,
      holdReason,
      priority = "MEDIUM",
      status = "ON_HOLD", // "CONFIRMED" | "ON_HOLD"
      verificationSheetId,
    } = body;

    if (!clientName || !phoneNumber || !meetingDateStr || !meetingCity) {
      return NextResponse.json(
        { error: "Missing required fields: Client Name, Phone, Date, and Location are required." },
        { status: 400 }
      );
    }

    const parsedIST = parseAuthoritativeDateIST(meetingDateStr);
    if (!parsedIST) {
      return NextResponse.json({ error: "Invalid meetingDateStr format (expected YYYY-MM-DD)." }, { status: 400 });
    }
    if (parsedIST.dateStr !== meetingDateStr || !["ON_HOLD", "CONFIRMED"].includes(status)) {
      return NextResponse.json({ error: "Invalid booking date or status" }, { status: 400 });
    }
    const meetingDate = parsedIST.date;

    const txResult: any = await prisma.$transaction(async (tx) => {
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${meetingDateStr}))`;

      if (status === "CONFIRMED") {
        const existingConfirmed = await tx.meetingBooking.findFirst({
          where: {
            meetingDateStr,
            status: { in: ["CONFIRMED", "WORK_IN_PROGRESS", "COMPLETED"] },
          },
        });

        const occupied = await tx.meeting.findFirst({
          where: {
            meetingDate: { gte: meetingDate, lt: new Date(meetingDate.getTime() + 86400000) },
            status: { not: "CANCELLED" },
            meetingBooking: null,
          },
          select: { organizerName: true, status: true },
        });
        if (occupied) {
          return { conflict: { meetingDateStr, clientName: occupied.organizerName, status: occupied.status } };
        }
        if (existingConfirmed) {
          return { conflict: existingConfirmed };
        }
      }

      let queuePosition = 0;
      if (status === "ON_HOLD") {
        const existingHoldCount = await tx.meetingBooking.count({
          where: {
            meetingDateStr,
            status: "ON_HOLD",
          },
        });
        queuePosition = existingHoldCount + 1;
      }

      const newBooking = await tx.meetingBooking.create({
        data: {
          clientName: clientName.trim(),
          phoneNumber: phoneNumber.trim(),
          email: email?.trim() || null,
          meetingDate,
          meetingDateStr,
          meetingCity: meetingCity.trim(),
          meetingSession,
          travelMode: travelMode || null,
          travelOtherDetails: travelOtherDetails || null,
          stayLocation: stayLocation?.trim() || null,
          additionalNotes: additionalNotes?.trim() || null,
          holdReason: holdReason?.trim() || null,
          priority,
          queuePosition,
          status,
          confirmedAt: status === "CONFIRMED" ? new Date() : null,
          verificationSheetId: verificationSheetId || null,
          createdById: user.id,
        },
      });

      // Audit log entry
      await tx.meetingBookingAudit.create({
        data: {
          meetingBookingId: newBooking.id,
          previousStatus: null,
          newStatus: status,
          changedById: user.id,
          reason: status === "ON_HOLD" ? (holdReason || "Added to Hold List") : "Created directly as Confirmed",
        },
      });

      return { booking: newBooking };
    }, { maxWait: 10000, timeout: 30000 });

    if (txResult.conflict) {
      return NextResponse.json(
        {
          error: `Conflict: ${txResult.conflict.meetingDateStr} already has an active meeting for ${txResult.conflict.clientName} (${txResult.conflict.status}).`,
          conflict: true,
          existingBooking: txResult.conflict,
          suggestion: "You can add this client to the Hold List for this date.",
        },
        { status: 409 }
      );
    }

    return NextResponse.json({
      message: status === "CONFIRMED" ? "Meeting booking confirmed successfully" : "Client successfully added to Hold List",
      booking: txResult.booking,
    });
  } catch (error: any) {
    console.error("POST /api/admin/bookings error:", error);
    return NextResponse.json(
      { error: "Failed to create meeting booking: " + error.message },
      { status: 500 }
    );
  }
}

