import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireActiveSession } from "@/lib/auth-guards";
import { z } from "zod";
import { dispatchPushForNotifications } from "@/lib/notifications/push-notification-service";
import { resolveNotificationRoute } from "@/lib/notifications/notification-events";

export const dynamic = "force-dynamic";

const forwardSchema = z
  .object({
    targetUserId: z.string().uuid("Invalid target user ID").optional(),
    coordinatorId: z.string().uuid("Invalid coordinator ID").optional(),
    remarks: z.string().trim().max(500).optional(),
  })
  .refine((d) => Boolean(d.targetUserId || d.coordinatorId), {
    message: "Target assignee ID is required",
  });

export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id: meetingId } = await params;

    const authRes = await requireActiveSession(["STATE_LEADER", "ZONE_LEADER", "ADMIN"]);
    if (!authRes.ok) return authRes.response;

    const { role, id: userId, name: userName, state: userState, zone: userZone, stateId: userStateId, zoneId: userZoneId } =
      authRes.user;

    let body: any = {};
    try {
      body = await request.json();
    } catch {
      return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
    }

    const parsed = forwardSchema.safeParse(body);
    if (!parsed.success) {
      const msg = parsed.error.issues[0]?.message || "Invalid input";
      return NextResponse.json({ error: msg }, { status: 400 });
    }

    const assigneeId = (parsed.data.targetUserId || parsed.data.coordinatorId)!;
    const { remarks } = parsed.data;

    const meeting = await prisma.meeting.findUnique({
      where: { id: meetingId },
    });

    if (!meeting) {
      return NextResponse.json({ error: "Meeting not found" }, { status: 404 });
    }

    // Caller must be current assignee or Admin
    if (meeting.currentAssigneeId !== userId && role !== "ADMIN") {
      return NextResponse.json(
        { error: "Forbidden: Only the currently assigned leader can forward this meeting" },
        { status: 403 }
      );
    }

    if (
      ![
        "ASSIGNED_TO_LEADER",
        "ACCEPTED_BY_LEADER",
        "PENDING_COORDINATOR_SELECTION",
        "FORWARDED_TO_COORDINATOR",
      ].includes(meeting.status)
    ) {
      return NextResponse.json(
        { error: `Cannot forward meeting with status "${meeting.status}"` },
        { status: 400 }
      );
    }

    const targetUser = await prisma.user.findUnique({
      where: { id: assigneeId },
      select: {
        id: true,
        name: true,
        username: true,
        role: true,
        isActive: true,
        state: true,
        zone: true,
        part: true,
        stateId: true,
        zoneId: true,
        parentZonalLeaderId: true,
        email: true,
      },
    });

    if (!targetUser) {
      return NextResponse.json({ error: "Target user not found" }, { status: 404 });
    }

    if (!targetUser.isActive) {
      return NextResponse.json(
        { error: "Target assignee account is deactivated" },
        { status: 400 }
      );
    }

    // Enforce hierarchical role & geographic eligibility
    if (role === "STATE_LEADER") {
      if (targetUser.role !== "ZONE_LEADER" && targetUser.role !== "COORDINATOR") {
        return NextResponse.json(
          { error: "State Leader can only forward to a Zonal Leader or Coordinator" },
          { status: 400 }
        );
      }
      const sameState =
        (userStateId && targetUser.stateId === userStateId) ||
        (userState && targetUser.state?.toLowerCase() === userState.toLowerCase());
      if (!sameState) {
        return NextResponse.json(
          { error: "Forbidden: Target assignee must belong to your State" },
          { status: 403 }
        );
      }
    } else if (role === "ZONE_LEADER") {
      if (targetUser.role !== "COORDINATOR") {
        return NextResponse.json(
          { error: "Zonal Leader can only forward to a Coordinator" },
          { status: 400 }
        );
      }
      const sameZone =
        targetUser.parentZonalLeaderId === userId ||
        (userZoneId && targetUser.zoneId === userZoneId) ||
        (userZone && targetUser.zone?.toLowerCase() === userZone.toLowerCase());
      if (!sameZone) {
        return NextResponse.json(
          { error: "Forbidden: Target Coordinator must belong to your Zone" },
          { status: 403 }
        );
      }
    } else if (role === "ADMIN") {
      if (
        targetUser.role !== "STATE_LEADER" &&
        targetUser.role !== "ZONE_LEADER" &&
        targetUser.role !== "COORDINATOR"
      ) {
        return NextResponse.json(
          { error: "Target assignee must be a State Leader, Zonal Leader, or Coordinator" },
          { status: 400 }
        );
      }
    }

    const nextStatus =
      targetUser.role === "COORDINATOR" ? "FORWARDED_TO_COORDINATOR" : "ASSIGNED_TO_LEADER";
    const actionName =
      targetUser.role === "COORDINATOR" ? "FORWARDED_TO_COORDINATOR" : "FORWARDED_TO_LEADER";

    const updated = await prisma.$transaction(async (tx: any) => {
      const m = await tx.meeting.update({
        where: { id: meetingId, updatedAt:meeting.updatedAt, status:meeting.status },
        data: {
          currentAssigneeId: targetUser.id,
          currentAssigneeRole: targetUser.role,
          status: nextStatus,
        },
      });

      const notifTargetUrl = resolveNotificationRoute({
        role: targetUser.role,
        eventType: "MEETING_REASSIGNED",
        meetingId: meeting.id,
      });
      const notifTitle = `New Meeting Forwarded: ${meeting.referenceId}`;
      const notifBody = `${userName} has forwarded outreach meeting ${meeting.referenceId} (${meeting.organizerName} in ${meeting.district}, ${meeting.state}) to you.`;

      let createdNotifId = "";
      await Promise.all([
        tx.meetingAssignmentHistory.create({
          data: {
            meetingId: m.id,
            previousAssigneeId: meeting.currentAssigneeId,
            previousRole: meeting.currentAssigneeRole,
            newAssigneeId: targetUser.id,
            newRole: targetUser.role,
            assignedById: userId,
            assignmentAction: actionName,
            status: nextStatus,
            remarks: remarks || `Forwarded to ${targetUser.name} (${targetUser.role}) by ${userName}`,
          },
        }),
        tx.notification
          .create({
            data: {
              recipientId: targetUser.id,
              senderId: userId,
              title: notifTitle,
              message: notifBody,
              category: "ASSIGNMENTS",
              eventType: "MEETING_REASSIGNED",
              eventKey: `MEETING_FWD_${m.id}_${targetUser.id}_${Date.now()}`,
              meetingId: meeting.id,
              meetingReferenceId: meeting.referenceId,
              targetUrl: notifTargetUrl,
              deliveryStatus: "QUEUED",
            },
            select: { id: true },
          })
          .then((n: { id: string }) => {
            createdNotifId = n.id;
          }),
      ]);

      return { m, createdNotifId };
    }, { maxWait: 10000, timeout: 30000 });

    if (updated.createdNotifId) {
      await dispatchPushForNotifications([
        {
          notificationId: updated.createdNotifId,
          recipientId: targetUser.id,
          title: `New Meeting Forwarded: ${meeting.referenceId}`,
          body: `${userName} has forwarded outreach meeting ${meeting.referenceId} (${meeting.organizerName} in ${meeting.district}, ${meeting.state}) to you.`,
          category: "ASSIGNMENTS",
          eventType: "MEETING_REASSIGNED",
          meetingId: meeting.id,
          meetingReferenceId: meeting.referenceId,
          targetUrl: resolveNotificationRoute({
            role: targetUser.role,
            eventType: "MEETING_REASSIGNED",
            meetingId: meeting.id,
          }),
        },
      ]).catch((err) => console.warn("Forward push warning:", err));
    }

    return NextResponse.json({
      success: true,
      message: `Meeting successfully forwarded to ${targetUser.name}`,
      meeting: {
        ...updated.m,
        meetingId: updated.m.id,
        meetingReferenceId: updated.m.referenceId,
      },
    });
  } catch (error: any) {
    if (error.code === "P2025") return NextResponse.json({error:"Assignment changed. Refresh first."},{status:409});
    console.error("POST forward error:", error);
    return NextResponse.json(
      { error: "Internal server error forwarding meeting" },
      { status: 500 }
    );
  }
}
