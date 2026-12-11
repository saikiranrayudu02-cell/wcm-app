import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireActiveSession } from "@/lib/auth-guards";
import { z } from "zod";
import { isValidState, isValidDistrict } from "@/lib/geographic";
import { parseAuthoritativeDateIST } from "@/lib/date-ist";
import { dispatchPushForNotifications } from "@/lib/notifications/push-notification-service";
import { resolveNotificationRoute } from "@/lib/notifications/notification-events";

export const dynamic = "force-dynamic";

const attachmentSchema = z.object({
  fileName: z.string().min(1),
  storagePath: z.string().min(1),
  fileUrl: z.string().min(1),
  fileSize: z.number().nonnegative(),
  mimeType: z.string().min(1),
});

const createMeetingSchema = z.object({
  meetingDate: z.string().min(1, "Meeting date is required"),
  organizerName: z.string().trim().min(2, "Organizer name must be at least 2 characters"),
  organizerPhone: z.string().trim().max(30).optional().nullable(),
  state: z.string().trim().min(1, "State is required"),
  district: z.string().trim().min(1, "District is required"),
  villagePlace: z.string().trim().max(200).optional().nullable(),
  meetingSession: z.enum(["Morning", "Afternoon", "Evening"]).optional().default("Morning"),
  travelMode: z.string().trim().max(40).optional().default("Car"),
  stayLocation: z.string().trim().max(200).optional().nullable(),
  leaderId: z.string().uuid("Invalid leader ID format"),
  remarks: z.string().trim().max(500).optional(),
  holdIfOccupied: z.boolean().optional().default(false),
  holdReason: z.string().trim().max(300).optional().nullable(),
  attachments: z.array(attachmentSchema).max(5).optional().default([]),
});

export async function GET(request: Request) {
  try {
    const authRes = await requireActiveSession();
    if (!authRes.ok) return authRes.response;

    const { role, id: userId, state: userState } = authRes.user;
    const { searchParams } = new URL(request.url);

    const filterState = searchParams.get("state")?.trim() || undefined;
    const filterDistrict = searchParams.get("district")?.trim() || undefined;
    const filterStatus = searchParams.get("status")?.trim() || undefined;
    const filterLeaderId = searchParams.get("leaderId")?.trim() || undefined;
    const filterCoordinatorId = searchParams.get("coordinatorId")?.trim() || undefined;
    const searchQuery = searchParams.get("search")?.trim() || undefined;
    const filterTab = searchParams.get("tab")?.trim() || undefined;

    // Strict RBAC base scope (never overwritten by query filters)
    let rbacWhere: any = {};

    if (role === "ADMIN") {
      rbacWhere = {};
    } else if (role === "STATE_LEADER") {
      rbacWhere = {
        OR: [
          { currentAssigneeId: userId },
          { originalLeaderId: userId },
          ...(userState ? [{ state: { equals: userState, mode: "insensitive" } }] : []),
        ],
      };
    } else if (role === "ZONE_LEADER") {
      rbacWhere = {
        OR: [{ currentAssigneeId: userId }, { originalLeaderId: userId }],
      };
    } else if (role === "COORDINATOR") {
      rbacWhere = {
        currentAssigneeId: userId,
      };
    } else {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    // Narrowing filter conditions (always combined via AND with rbacWhere)
    const filterConditions: any[] = [];

    if (filterState) {
      filterConditions.push({ state: { equals: filterState, mode: "insensitive" } });
    }
    if (filterDistrict) {
      filterConditions.push({ district: { equals: filterDistrict, mode: "insensitive" } });
    }
    if (filterStatus) {
      filterConditions.push({ status: filterStatus });
    }
    if (filterLeaderId) {
      filterConditions.push({ originalLeaderId: filterLeaderId });
    }
    if (filterCoordinatorId && role !== "COORDINATOR") {
      filterConditions.push({ currentAssigneeId: filterCoordinatorId });
    }

    if (filterTab === "assigned") {
      filterConditions.push({ currentAssigneeId: userId });
    } else if (filterTab === "received") {
      filterConditions.push({ currentAssigneeId: userId });
      filterConditions.push({
        status: {
          in: [
            "ASSIGNED_TO_LEADER",
            "FORWARDED_TO_COORDINATOR",
            "RECEIVED_BY_COORDINATOR",
            "IN_PROGRESS",
            "COMPLETED",
          ],
        },
      });
    } else if (filterTab === "self-handled") {
      filterConditions.push({ status: "SELF_HANDLED_BY_LEADER" });
    } else if (filterTab === "forwarded") {
      filterConditions.push({ status: "FORWARDED_TO_COORDINATOR" });
    }

    if (searchQuery) {
      filterConditions.push({
        OR: [
          { referenceId: { contains: searchQuery, mode: "insensitive" } },
          { organizerName: { contains: searchQuery, mode: "insensitive" } },
          { state: { contains: searchQuery, mode: "insensitive" } },
          { district: { contains: searchQuery, mode: "insensitive" } },
          { villagePlace: { contains: searchQuery, mode: "insensitive" } },
        ],
      });
    }

    const whereClause =
      filterConditions.length > 0 ? { AND: [rbacWhere, ...filterConditions] } : rbacWhere;

    const meetings = await (prisma as any).meeting.findMany({
      where: whereClause,
      orderBy: { createdAt: "desc" },
      include: {
        createdBy: {
          select: { id: true, name: true, username: true, role: true },
        },
        currentAssignee: {
          select: { id: true, name: true, username: true, role: true, phoneNumber: true, email: true },
        },
        originalLeader: {
          select: { id: true, name: true, username: true, role: true, phoneNumber: true, email: true },
        },
        attachments: {
          orderBy: { createdAt: "asc" },
          select: {
            id: true,
            meetingId: true,
            fileName: true,
            storagePath: true,
            fileUrl: true,
            fileSize: true,
            mimeType: true,
            createdAt: true,
          },
        },
        meetingReport: {
          select: {
            id: true,
            reportId: true,
            status: true,
            verificationSheet: {
              select: { id: true, status: true, isCallLocked: true },
            },
            attendanceRecord: {
              select: { id: true, status: true },
            },
            afterMeetingReport: {
              select: { id: true, status: true },
            },
          },
        },
        assignmentHistory: {
          orderBy: { createdAt: "desc" },
          take: 5,
          include: {
            previousAssignee: { select: { id: true, name: true, username: true, role: true } },
            newAssignee: { select: { id: true, name: true, username: true, role: true } },
            assignedBy: { select: { id: true, name: true, username: true, role: true } },
          },
        },
      },
    });

    const mappedMeetings = meetings.map((m: any) => ({
      ...m,
      meetingId: m.id,
      meetingReferenceId: m.referenceId,
    }));

    // If Admin, compute summary counts
    let stats = null;
    if (role === "ADMIN") {
      const allMeetings = await prisma.meeting.findMany({
        select: { status: true },
      });

      stats = {
        total: allMeetings.length,
        assignedToLeaders: allMeetings.filter((m: { status: string }) =>
          ["ASSIGNED_TO_LEADER", "ACCEPTED_BY_LEADER"].includes(m.status)
        ).length,
        selfHandled: allMeetings.filter((m: { status: string }) => m.status === "SELF_HANDLED_BY_LEADER").length,
        forwardedToCoordinators: allMeetings.filter((m: { status: string }) =>
          ["FORWARDED_TO_COORDINATOR", "RECEIVED_BY_COORDINATOR"].includes(m.status)
        ).length,
        inProgress: allMeetings.filter((m: { status: string }) => m.status === "IN_PROGRESS").length,
        completed: allMeetings.filter((m: { status: string }) => m.status === "COMPLETED").length,
        cancelled: allMeetings.filter((m: { status: string }) => m.status === "CANCELLED").length,
      };
    }

    return NextResponse.json({
      meetings: mappedMeetings,
      stats,
      scopedRole: role,
    });
  } catch (error: any) {
    console.error("GET /api/meetings error:", error);
    return NextResponse.json(
      { error: "Internal server error fetching meetings" },
      { status: 500 }
    );
  }
}

export async function POST(request: Request) {
  try {
    const authRes = await requireActiveSession(["ADMIN"]);
    if (!authRes.ok) return authRes.response;

    const { id: adminId } = authRes.user;

    let rawBody: any = {};
    try {
      rawBody = await request.json();
    } catch {
      return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
    }

    const parsed = createMeetingSchema.safeParse(rawBody);
    if (!parsed.success) {
      const firstError = parsed.error.issues[0]?.message || "Invalid input data";
      return NextResponse.json({ error: firstError }, { status: 400 });
    }

    const {
      meetingDate,
      organizerName,
      organizerPhone,
      state,
      district,
      villagePlace,
      meetingSession,
      travelMode,
      stayLocation,
      leaderId,
      remarks,
      holdIfOccupied,
      holdReason,
      attachments,
    } = parsed.data;

    // Validate meetingDate in IST
    const parsedIST = parseAuthoritativeDateIST(meetingDate);
    if (!parsedIST) {
      return NextResponse.json(
        { error: "Invalid meeting date format" },
        { status: 400 }
      );
    }
    const parsedDate = parsedIST.date;
    const meetingDateStr = parsedIST.dateStr;

    // Validate state and district
    const dbState = await prisma.state.findFirst({
      where: { name: { equals: state, mode: "insensitive" } },
    });
    const dbDistrict = await prisma.district.findFirst({
      where: {
        name: { equals: district, mode: "insensitive" },
        ...(dbState ? { zone: { stateId: dbState.id } } : {}),
      },
    });

    if (!dbState && !isValidState(state)) {
      return NextResponse.json(
        { error: `Invalid state: "${state}"` },
        { status: 400 }
      );
    }

    if (!dbDistrict && !isValidDistrict(state, district)) {
      return NextResponse.json(
        { error: `Invalid district "${district}" for state "${state}"` },
        { status: 400 }
      );
    }

    // Verify assignee exists, is active, and has an eligible role
    const selectedLeader = await prisma.user.findUnique({
      where: { id: leaderId },
      select: {
        id: true,
        name: true,
        username: true,
        role: true,
        isActive: true,
        state: true,
        district: true,
        part: true,
        zone: true,
      },
    });

    if (!selectedLeader) {
      return NextResponse.json(
        { error: "Selected assignee was not found" },
        { status: 404 }
      );
    }

    if (!selectedLeader.isActive) {
      return NextResponse.json(
        { error: "Selected assignee account is deactivated" },
        { status: 400 }
      );
    }

    if (
      selectedLeader.role !== "STATE_LEADER" &&
      selectedLeader.role !== "ZONE_LEADER" &&
      selectedLeader.role !== "COORDINATOR"
    ) {
      return NextResponse.json(
        { error: "Selected assignee must be a State Leader, Zonal Leader, or Coordinator" },
        { status: 400 }
      );
    }

    const initialAssignmentStatus =
      selectedLeader.role === "COORDINATOR"
        ? "FORWARDED_TO_COORDINATOR"
        : "ASSIGNED_TO_LEADER";

    // Generate unique reference ID (e.g. MTG-YYYY-XXXXX)
    const year = new Date().getFullYear();
    let referenceId = "";
    let attempts = 0;

    while (attempts < 5) {
      const count = await prisma.meeting.count();
      const candidateRef =
        attempts === 0
          ? `MTG-${year}-${String(count + 1).padStart(5, "0")}`
          : `MTG-${year}-${String(count + 1).padStart(5, "0")}-${Math.floor(100 + Math.random() * 900)}`;

      const exists = await prisma.meeting.findUnique({ where: { referenceId: candidateRef } });
      if (!exists) {
        referenceId = candidateRef;
        break;
      }
      attempts++;
    }

    if (!referenceId) {
      referenceId = `MTG-${year}-${Date.now().toString().slice(-6)}`;
    }

    // Execute atomic transaction with PostgreSQL advisory lock on scheduled IST date
    const txResult: any = await prisma.$transaction(async (tx: any) => {
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${meetingDateStr}))`;

      const [existingActiveBookings, existingHoldCount, existingMeetingsOnDay] = await Promise.all([
        tx.meetingBooking.count({
          where: {
            meetingDateStr,
            status: { in: ["CONFIRMED", "WORK_IN_PROGRESS", "COMPLETED"] },
          },
        }),
        tx.meetingBooking.count({
          where: {
            meetingDateStr,
            status: "ON_HOLD",
          },
        }),
        tx.meeting.findMany({
          where: {
            status: { not: "CANCELLED" },
          },
          select: { id: true, meetingDate: true },
        }),
      ]);

      const activeMeetingsForDate = existingMeetingsOnDay.filter((m: any) => {
        const d = parseAuthoritativeDateIST(m.meetingDate);
        return d?.dateStr === meetingDateStr;
      }).length;

      const totalActiveOnDate = Math.max(existingActiveBookings, activeMeetingsForDate);

      if (totalActiveOnDate > 0) {
        if (!holdIfOccupied) {
          return {
            conflict: true,
            activeCount: totalActiveOnDate,
            holdCount: existingHoldCount,
          };
        }

        const cityLabel = villagePlace ? `${villagePlace}, ${district}` : `${district}, ${state}`;
        const holdBooking = await tx.meetingBooking.create({
          data: {
            clientName: organizerName,
            phoneNumber: organizerPhone || "N/A",
            meetingDate: parsedDate,
            meetingDateStr,
            meetingCity: cityLabel,
            meetingSession: meetingSession || "Morning",
            travelMode: travelMode || "Car",
            stayLocation: stayLocation || null,
            status: "ON_HOLD",
            holdReason: holdReason || `Requested date ${meetingDateStr} already has an active meeting`,
            priority: "HIGH",
            queuePosition: existingHoldCount + 1,
            additionalNotes: `Hold Request | Convener: ${organizerName} | District: ${district} | State: ${state}`,
            createdById: adminId,
          },
        });

        return {
          placedOnHold: true,
          holdPosition: existingHoldCount + 1,
          booking: holdBooking,
        };
      }

      const createdMeeting = await tx.meeting.create({
        data: {
          referenceId,
          meetingDate: parsedDate,
          organizerName,
          organizerPhone: organizerPhone || null,
          state,
          district,
          villagePlace: villagePlace || null,
          meetingSession: meetingSession || "Morning",
          travelMode: travelMode || "Car",
          stayLocation: stayLocation || null,
          createdById: adminId,
          currentAssigneeId: selectedLeader.id,
          currentAssigneeRole: selectedLeader.role,
          originalLeaderId: selectedLeader.id,
          status: initialAssignmentStatus,
          remarks: remarks || null,
        },
      });

      const cityLabel = villagePlace ? `${villagePlace}, ${district}` : `${district}, ${state}`;
      const notifTargetUrl = resolveNotificationRoute({
        role: selectedLeader.role,
        eventType: "MEETING_ASSIGNED",
        meetingId: createdMeeting.id,
      });
      const notifTitle = `New Meeting Assigned: ${referenceId}`;
      const notifBody = `Admin assigned you a new outreach meeting organized by "${organizerName}" in ${district}, ${state} scheduled for ${parsedDate.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" })}.`;

      let createdNotifId = "";
      const postCreateOps: Promise<any>[] = [
        tx.meetingAssignmentHistory.create({
          data: {
            meetingId: createdMeeting.id,
            newAssigneeId: selectedLeader.id,
            newRole: selectedLeader.role,
            assignedById: adminId,
            assignmentAction: "INITIAL_ADMIN_ASSIGNMENT",
            status: initialAssignmentStatus,
            remarks: remarks || `Assigned to ${String(selectedLeader.role).replace(/_/g, " ")} by Admin`,
          },
        }),
        tx.notification
          .create({
            data: {
              recipientId: selectedLeader.id,
              senderId: adminId,
              title: notifTitle,
              message: notifBody,
              category: "ASSIGNMENTS",
              eventType: "MEETING_ASSIGNED",
              eventKey: `MEETING_ASSIGNED_${createdMeeting.id}_${selectedLeader.id}`,
              meetingId: createdMeeting.id,
              meetingReferenceId: referenceId,
              targetUrl: notifTargetUrl,
              deliveryStatus: "QUEUED",
            },
            select: { id: true },
          })
          .then((n: { id: string }) => {
            createdNotifId = n.id;
          }),
        tx.meetingBooking.create({
          data: {
            meetingId: createdMeeting.id,
            clientName: organizerName,
            phoneNumber: organizerPhone || "N/A",
            meetingDate: parsedDate,
            meetingDateStr,
            meetingCity: cityLabel,
            meetingSession: meetingSession || "Morning",
            travelMode: travelMode || "Car",
            stayLocation: stayLocation || null,
            status: "WORK_IN_PROGRESS",
            priority: "MEDIUM",
            queuePosition: 0,
            additionalNotes: `MTG:${referenceId} | Convener: ${organizerName} | District: ${district} | State: ${state}`,
            createdById: adminId,
          },
        }),
      ];

      if (attachments && attachments.length > 0) {
        postCreateOps.push(
          tx.meetingAttachment.createMany({
            data: attachments.map((att) => ({
              meetingId: createdMeeting.id,
              fileName: att.fileName,
              storagePath: att.storagePath,
              fileUrl: att.fileUrl,
              fileSize: Math.trunc(att.fileSize),
              mimeType: att.mimeType,
              uploadedById: adminId,
            })),
          })
        );
      }

      await Promise.all(postCreateOps);

      return {
        meeting: createdMeeting,
        pushTarget: createdNotifId
          ? {
              notificationId: createdNotifId,
              recipientId: selectedLeader.id,
              title: notifTitle,
              body: notifBody,
              category: "ASSIGNMENTS" as const,
              eventType: "MEETING_ASSIGNED",
              meetingId: createdMeeting.id,
              meetingReferenceId: referenceId,
              targetUrl: notifTargetUrl,
            }
          : null,
      };
    }, { maxWait: 10000, timeout: 30000 });

    if (txResult.pushTarget) {
      await dispatchPushForNotifications([txResult.pushTarget]).catch((err) =>
        console.warn("Meeting assignment push warning:", err)
      );
    }

    if (txResult.conflict) {
      return NextResponse.json(
        {
          error: `Date ${meetingDateStr} is already occupied by an active meeting. Place this request on Hold or choose another date.`,
          occupied: true,
          activeCount: txResult.activeCount,
          holdCount: txResult.holdCount,
        },
        { status: 409 }
      );
    }

    if (txResult.placedOnHold) {
      return NextResponse.json(
        {
          success: true,
          placedOnHold: true,
          message: `Date ${meetingDateStr} is occupied. Request for "${organizerName}" placed on Hold (#${txResult.holdPosition}).`,
          booking: txResult.booking,
        },
        { status: 201 }
      );
    }

    return NextResponse.json(
      {
        success: true,
        message: `Meeting ${referenceId} created and assigned to ${selectedLeader.name}`,
        meeting: {
          ...txResult.meeting,
          meetingId: txResult.meeting.id,
          meetingReferenceId: txResult.meeting.referenceId,
        },
      },
      { status: 201 }
    );
  } catch (error: any) {
    console.error("POST /api/meetings error:", error);
    return NextResponse.json(
      { error: error?.message || "Internal server error creating meeting" },
      { status: 500 }
    );
  }
}
