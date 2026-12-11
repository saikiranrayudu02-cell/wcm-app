import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireActiveSession } from "@/lib/auth-guards";
import { parseAuthoritativeDateIST, formatDateIST } from "@/lib/date-ist";

export const dynamic = "force-dynamic";

export async function GET(
  request: Request,
  props: { params: Promise<{ id: string }> }
) {
  try {
    const authRes = await requireActiveSession(["ADMIN"]);
    if (!authRes.ok) return authRes.response;

    const { id: personId } = await props.params;
    const db = prisma as any;

    const person = await db.meetingPerson.findUnique({
      where: { id: personId },
      include: {
        verificationSheets: {
          include: {
            meetingReport: {
              include: {
                leader: {
                  select: {
                    id: true,
                    name: true,
                    username: true,
                    role: true,
                  },
                },
                attendanceRecord: {
                  select: {
                    id: true,
                    status: true,
                    date: true,
                    location: true,
                    membersAttended: true,
                    pastorsAttended: true,
                  },
                },
                afterMeetingReport: {
                  select: {
                    id: true,
                    status: true,
                    submissionDate: true,
                    coordinatorName: true,
                    _count: {
                      select: { media: true },
                    },
                  },
                },
              },
            },
            meetingBookings: {
              select: {
                id: true,
                status: true,
                priority: true,
                queuePosition: true,
                meetingSession: true,
                travelMode: true,
                stayLocation: true,
              },
            },
            _count: {
              select: { media: true },
            },
          },
          orderBy: {
            createdAt: "desc",
          },
        },
      },
    });

    if (!person) {
      return NextResponse.json({ error: "Person not found" }, { status: 404 });
    }

    // Dynamic Statistics Calculation
    const sheets = person.verificationSheets || [];
    const totalMeetings = sheets.length;

    let completedMeetings = 0;
    let upcomingMeetings = 0;
    let cancelledMeetings = 0;
    let onHoldMeetings = 0;
    const meetingDatesList: Date[] = [];

    const formattedMeetings = sheets.map((sheet: any) => {
      const meeting = sheet.meetingReport;
      const booking = sheet.meetingBookings?.[0];

      // Form statuses
      const vStatus = sheet.status || "PENDING";
      const aStatus = meeting?.attendanceRecord?.status || "PENDING";
      const eStatus = meeting?.afterMeetingReport?.status || "PENDING";

      // Overall booking status
      const bookingStatus = booking?.status || (vStatus === "COMPLETED" ? "CONFIRMED" : vStatus === "REJECTED" ? "CANCELLED" : "ON_HOLD");
      const todayIST = formatDateIST(new Date());
      const resolvedDate = parseAuthoritativeDateIST(booking?.meetingDateStr || sheet.meetingDates);

      if (vStatus === "COMPLETED" && aStatus === "COMPLETED" && eStatus === "COMPLETED") {
        completedMeetings++;
      } else if (bookingStatus === "CANCELLED") {
        cancelledMeetings++;
      } else if (bookingStatus === "ON_HOLD") {
        onHoldMeetings++;
      } else if (!resolvedDate || resolvedDate.dateStr >= todayIST) {
        upcomingMeetings++;
      }

      // Collect meeting date
      let parsedDate = null;
      if (resolvedDate) {
        parsedDate = resolvedDate.date;
        meetingDatesList.push(resolvedDate.date);
      } else if (sheet.createdAt) {
        meetingDatesList.push(new Date(sheet.createdAt));
      }

      return {
        meetingId: meeting?.id || sheet.meetingReportId,
        reportId: meeting?.reportId || "N/A",
        title: (sheet.churchMinistryName || "").trim() || sheet.convenerName || meeting?.title || "Meeting",
        meetingStatus: meeting?.status || "DRAFT",
        bookingStatus,
        convenerName: sheet.convenerName,
        churchMinistryName: sheet.churchMinistryName,
        meetingCity: sheet.stateDistrictCity,
        state: sheet.state,
        zone: sheet.zone,
        district: sheet.district,
        meetingDates: sheet.meetingDates,
        meetingSession: sheet.meetingSession || booking?.meetingSession || "Morning",
        travelMode: sheet.travelMode || booking?.travelMode || "Not Specified",
        stayLocation: sheet.stayLocation || booking?.stayLocation || null,
        verificationStatus: vStatus,
        attendanceStatus: aStatus,
        evaluationStatus: eStatus,
        verificationMediaCount: sheet._count?.media || 0,
        evaluationMediaCount: meeting?.afterMeetingReport?._count?.media || 0,
        createdAt: sheet.createdAt,
        leaderName: meeting?.leader?.name || meeting?.leader?.username || "Leader",
      };
    });

    meetingDatesList.sort((a, b) => a.getTime() - b.getTime());
    const firstMeetingDate = meetingDatesList.length > 0 ? meetingDatesList[0] : null;
    const latestMeetingDate = meetingDatesList.length > 0 ? meetingDatesList[meetingDatesList.length - 1] : null;

    return NextResponse.json({
      person: {
        id: person.id,
        name: person.name,
        phoneNumber: person.phoneNumber,
        notes: person.notes,
        createdAt: person.createdAt,
        updatedAt: person.updatedAt,
      },
      stats: {
        totalMeetings,
        completedMeetings,
        upcomingMeetings,
        cancelledMeetings,
        onHoldMeetings,
        firstMeetingDate,
        latestMeetingDate,
      },
      meetings: formattedMeetings,
    });
  } catch (error: any) {
    console.error("GET /api/admin/persons/[id] error:", error);
    return NextResponse.json({ error: error.message || "Failed to fetch person details" }, { status: 500 });
  }
}

export async function PATCH(
  request: Request,
  props: { params: Promise<{ id: string }> }
) {
  try {
    const authRes = await requireActiveSession(["ADMIN"]);
    if (!authRes.ok) return authRes.response;

    const { id } = await props.params;
    let body: any;
    try {
      body = await request.json();
    } catch {
      return NextResponse.json({ error: "Invalid JSON payload" }, { status: 400 });
    }
    const { name, phoneNumber, notes } = body;

    if (name !== undefined && (typeof name !== "string" || !name.trim())) {
      return NextResponse.json({ error: "name must be a non-empty string" }, { status: 400 });
    }
    if (phoneNumber !== undefined && phoneNumber !== null && typeof phoneNumber !== "string") {
      return NextResponse.json({ error: "phoneNumber must be a string or null" }, { status: 400 });
    }
    if (notes !== undefined && notes !== null && typeof notes !== "string") {
      return NextResponse.json({ error: "notes must be a string or null" }, { status: 400 });
    }

    const db = prisma as any;
    const updated = await db.meetingPerson.update({
      where: { id },
      data: {
        name: typeof name === "string" ? name.trim() : undefined,
        phoneNumber:
          phoneNumber !== undefined
            ? typeof phoneNumber === "string"
              ? phoneNumber.trim() || null
              : null
            : undefined,
        notes:
          notes !== undefined
            ? typeof notes === "string"
              ? notes.trim() || null
              : null
            : undefined,
      },
    });

    return NextResponse.json({ person: updated, message: "Person updated successfully" });
  } catch (error: any) {
    if (error?.code === "P2025") {
      return NextResponse.json({ error: "Person not found" }, { status: 404 });
    }
    console.error("PATCH /api/admin/persons/[id] error:", error);
    return NextResponse.json({ error: error.message || "Failed to update person" }, { status: 500 });
  }
}

