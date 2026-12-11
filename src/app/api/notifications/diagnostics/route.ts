import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireActiveSession } from "@/lib/auth-guards";
import { getFirebaseConfigStatus } from "@/lib/notifications/firebase-admin";

export const dynamic = "force-dynamic";

const CHANNELS = [
  { id: "wcm_assignments", name: "Meeting Assignments", importance: "HIGH" },
  { id: "wcm_approvals", name: "Form Approvals & Reviews", importance: "HIGH" },
  { id: "wcm_reminders", name: "Meeting Reminders", importance: "DEFAULT" },
  { id: "wcm_messages", name: "Direct Ministry Messages", importance: "DEFAULT" },
  { id: "wcm_operations", name: "Operations & Calling Center", importance: "DEFAULT" },
  { id: "wcm_announcements", name: "Ministry Announcements", importance: "LOW" },
];

export async function GET() {
  try {
    const authRes = await requireActiveSession();
    if (!authRes.ok) return authRes.response;
    const user = authRes.user;

    const [devices, latestNotification] = await Promise.all([
      prisma.pushDevice.findMany({
        where: { userId: user.id, isActive: true },
        orderBy: { lastSeenAt: "desc" },
        select: {
          id: true,
          platform: true,
          appVersion: true,
          deviceName: true,
          isActive: true,
          lastSeenAt: true,
          createdAt: true,
        },
      }),
      prisma.notification.findFirst({
        where: { recipientId: user.id },
        orderBy: { createdAt: "desc" },
        select: {
          id: true,
          title: true,
          deliveryStatus: true,
          deliveryAttempts: true,
          lastDeliveryError: true,
          fcmAcceptedAt: true,
          createdAt: true,
        },
      }),
    ]);

    return NextResponse.json({
      firebase: getFirebaseConfigStatus(),
      activeDevicesCount: devices.length,
      devices,
      lastRegistrationSync: devices[0]?.lastSeenAt || null,
      lastDispatchAttempt: latestNotification,
      channels: CHANNELS,
    });
  } catch (err) {
    console.error("GET /api/notifications/diagnostics error:", err);
    return NextResponse.json({ error: "Failed to load notification diagnostics" }, { status: 500 });
  }
}
