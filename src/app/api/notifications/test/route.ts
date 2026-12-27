import { NextResponse } from "next/server";
import { requireActiveSession } from "@/lib/auth-guards";
import { dispatchWorkflowNotification } from "@/lib/notifications/notification-service";
import { getFirebaseConfigStatus } from "@/lib/notifications/firebase-admin";
import { checkRateLimit, rateLimitExceededResponse } from "@/lib/rate-limit";

export const dynamic = "force-dynamic";

export async function POST() {
  try {
    const authRes = await requireActiveSession();
    if (!authRes.ok) return authRes.response;
    const user = authRes.user;

    const rl = await checkRateLimit(`user:${user.id}`, {
      namespace: "notif-test",
      max: 1,
      windowSeconds: 30,
    });
    if (!rl.allowed) {
      return rateLimitExceededResponse(
        rl,
        `Please wait ${rl.retryAfterSeconds}s before sending another test notification.`
      );
    }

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
