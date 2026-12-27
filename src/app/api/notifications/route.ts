import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireActiveSession } from "@/lib/auth-guards";
import { z } from "zod";
import { dispatchPushForNotifications } from "@/lib/notifications/push-notification-service";
import { NotificationCategory } from "@/lib/notifications/notification-events";

export const dynamic = "force-dynamic";

const createNotificationSchema = z.object({
  recipientId: z.string().uuid().optional(),
  targetGroup: z.enum(["COORDINATOR", "STATE_LEADER", "ADMIN", "BOTH"]).optional(),
  title: z.string().min(1).max(100).default("Message Notification"),
  message: z.string().min(1).max(1000),
});

export async function GET(request: Request) {
  try {
    const authRes = await requireActiveSession();
    if (!authRes.ok) return authRes.response;
    const currentUser = authRes.user;

    const { searchParams } = new URL(request.url);
    const category = searchParams.get("category")?.toUpperCase();
    const unreadOnly = searchParams.get("unreadOnly") === "true";
    const limit = Number(searchParams.get("limit") || 40);
    const takeParam = Number.isInteger(limit) ? Math.min(100, Math.max(1, limit)) : 40;

    // All users see notifications sent TO them OR sent BY them
    const notifications = await prisma.notification.findMany({
      where: {
        ...(searchParams.get("inbox") === "true" ? {recipientId:currentUser.id} : {}),
        OR: [
          { recipientId: currentUser.id },
          { senderId: currentUser.id },
        ],
        ...(category && category !== "ALL" ? { category } : {}),
        ...(unreadOnly ? { read: false, recipientId: currentUser.id } : {}),
      },
      take: takeParam,
      orderBy: { createdAt: "desc" },
      include: {
        sender: {
          select: {
            username: true,
            name: true,
            role: true,
          },
        },
        recipient: {
          select: {
            username: true,
            name: true,
            role: true,
          },
        },
      },
    });

    const unread = await prisma.notification.count({where:{recipientId:currentUser.id,read:false}});
    return NextResponse.json(notifications,{headers:{"X-Unread-Count":String(unread),"Cache-Control":"private, no-store"}});
  } catch (err) {
    console.warn("GET /api/notifications error:", err);
    return NextResponse.json({error:"Notifications unavailable"}, { status: 503 });
  }
}

export async function POST(request: Request) {
  try {
    const authRes = await requireActiveSession(["ADMIN", "STATE_LEADER", "ZONE_LEADER"]);
    if (!authRes.ok) return authRes.response;
    const currentUser = authRes.user;
    const sessionRole = currentUser.role;

    const body = await request.json();
    const validatedData = createNotificationSchema.parse(body);

    const { recipientId, targetGroup, title, message } = validatedData;

    if (!recipientId && !targetGroup) {
      return NextResponse.json({ error: "Either recipientId or targetGroup must be provided" }, { status: 400 });
    }

    let recipientIdsToNotify: string[] = [];

    if (targetGroup === "BOTH") {
      const stateLeaders =
        sessionRole === "ADMIN" || currentUser.state
          ? await prisma.user.findMany({
              where: {
                role: "STATE_LEADER",
                isActive: true,
                ...(currentUser.state && sessionRole !== "ADMIN" ? { state: currentUser.state } : {}),
              },
              select: { id: true },
            })
          : [];
      const admins = await prisma.user.findMany({
        where: { role: "ADMIN", isActive: true },
        select: { id: true },
      });
      recipientIdsToNotify = [
        ...stateLeaders.map((u) => u.id),
        ...admins.map((u) => u.id),
      ];
    } else if (targetGroup === "STATE_LEADER") {
      const stateLeaders =
        sessionRole === "ADMIN" || currentUser.state
          ? await prisma.user.findMany({
              where: {
                role: "STATE_LEADER",
                isActive: true,
                ...(currentUser.state && sessionRole !== "ADMIN" ? { state: currentUser.state } : {}),
              },
              select: { id: true },
            })
          : [];
      recipientIdsToNotify = stateLeaders.map((u) => u.id);
    } else if (targetGroup === "ADMIN") {
      const admins = await prisma.user.findMany({
        where: { role: "ADMIN", isActive: true },
        select: { id: true },
      });
      recipientIdsToNotify = admins.map((u) => u.id);
    } else if (targetGroup === "COORDINATOR") {
      const coordWhere: any = { role: "COORDINATOR", isActive: true };
      if (sessionRole === "STATE_LEADER") {
        if (!currentUser.state) {
          return NextResponse.json({ error: "State Leader account lacks assigned state" }, { status: 403 });
        }
        coordWhere.state = currentUser.state;
      } else if (sessionRole === "ZONE_LEADER") {
        coordWhere.OR = [
          { parentZonalLeaderId: currentUser.id },
          ...(currentUser.zone ? [{ zone: currentUser.zone }] : []),
        ];
      }
      const coordinators = await prisma.user.findMany({
        where: coordWhere,
        select: { id: true },
      });
      recipientIdsToNotify = coordinators.map((u) => u.id);
    } else if (recipientId) {
      const recipient = await prisma.user.findUnique({
        where: { id: recipientId },
        select: { id: true, isActive: true, state: true, zone: true, stateId: true, zoneId: true, parentZonalLeaderId: true },
      });
      if (!recipient || !recipient.isActive) {
        return NextResponse.json({ error: "Recipient not found or inactive" }, { status: 404 });
      }
      if (sessionRole === "STATE_LEADER") {
        const sameState = Boolean(
          (currentUser.stateId && recipient.stateId === currentUser.stateId) ||
          (currentUser.state && recipient.state === currentUser.state)
        );
        if (!sameState) {
          return NextResponse.json({ error: "Forbidden: Recipient is outside your assigned state" }, { status: 403 });
        }
      } else if (sessionRole === "ZONE_LEADER") {
        const sameZone = Boolean(
          recipient.parentZonalLeaderId === currentUser.id ||
          (currentUser.zoneId && recipient.zoneId === currentUser.zoneId) ||
          (currentUser.zone && recipient.zone === currentUser.zone)
        );
        if (!sameZone) {
          return NextResponse.json({ error: "Forbidden: Recipient is outside your assigned zone" }, { status: 403 });
        }
      }
      recipientIdsToNotify = [recipientId];
    }

    // Deduplicate recipient IDs and remove sender if present
    recipientIdsToNotify = Array.from(new Set(recipientIdsToNotify)).filter(
      (id) => id !== currentUser.id
    );

    if (recipientIdsToNotify.length === 0) {
      return NextResponse.json({ error: "No valid recipients found for this selection" }, { status: 400 });
    }

    const notifCategory: NotificationCategory = targetGroup ? "ANNOUNCEMENTS" : "MESSAGES";
    const notifEventType = targetGroup ? "ANNOUNCEMENT" : "DIRECT_MESSAGE";

    const createdNotifications = await prisma.$transaction(
      recipientIdsToNotify.map((recId) =>
        prisma.notification.create({
          data: {
            recipientId: recId,
            senderId: currentUser.id,
            title,
            message,
            category: notifCategory,
            eventType: notifEventType,
            deliveryStatus: "QUEUED",
          },
        })
      )
    );

    await dispatchPushForNotifications(
      createdNotifications.map((n) => ({
        notificationId: n.id,
        recipientId: n.recipientId,
        title,
        body: message,
        category: notifCategory,
        eventType: notifEventType,
      }))
    ).catch((err) => console.warn("Notification push warning:", err));

    return NextResponse.json({
      message: `Message sent to ${createdNotifications.length} recipient(s)`,
      count: createdNotifications.length,
    });
  } catch (err) {
    console.error("POST /api/notifications error:", err);
    if (err instanceof z.ZodError) {
      return NextResponse.json({ error: "Validation Error", details: err.issues }, { status: 400 });
    }
    return NextResponse.json({ error: "Something went wrong" }, { status: 500 });
  }
}
