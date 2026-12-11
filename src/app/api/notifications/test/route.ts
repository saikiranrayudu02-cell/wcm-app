import { NextResponse } from "next/server";
import { requireActiveSession } from "@/lib/auth-guards";
import { dispatchWorkflowNotification } from "@/lib/notifications/notification-service";
import { getFirebaseConfigStatus } from "@/lib/notifications/firebase-admin";

export const dynamic = "force-dynamic";

const lastTestByUser = new Map<string, number>();
const COOLDOWN_MS = 30_000;

export async function POST() {
  try {
    const authRes = await requireActiveSession();
    if (!authRes.ok) return authRes.response;
    const user = authRes.user;

    const now = Date.now();
    const last = lastTestByUser.get(user.id) || 0;
    if (now - last < COOLDOWN_MS) {
      const waitSecs = Math.ceil((COOLDOWN_MS - (now - last)) / 1000);
      return NextResponse.json(
        { error: `Please wait ${waitSecs}s before sending another test notification.` },
        { status: 429 }
      );
    }
    lastTestByUser.set(user.id, now);

    const fbStatus = getFirebaseConfigStatus();
    const res = await dispatchWorkflowNotification({
      recipientIds: [user.id],
      senderId: user.id,
      title: "WCM Test Notification",
      message: "Your WCM Mission & Outreach notification channel is active and ready.",
      category: "OPERATIONS",
      eventType: "TEST_NOTIFICATION",
      targetUrl: "/profile",
      sendPush: fbStatus.configured,
    });

    return NextResponse.json({
      success: true,
      firebaseConfigured: fbStatus.configured,
      notificationIds: res.createdIds,
      pushResult: res.pushResult || null,
    });
  } catch (err) {
    console.error("POST /api/notifications/test error:", err);
    return NextResponse.json({ error: "Failed to send test notification" }, { status: 500 });
  }
}
