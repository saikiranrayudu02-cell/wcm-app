import { prisma } from "@/lib/prisma";
import { getFirebaseAdminMessaging } from "./firebase-admin";
import {
  AndroidChannelId,
  CATEGORY_TO_CHANNEL,
  NotificationCategory,
  sanitizeLockScreenPushText,
} from "./notification-events";

const TRANSIENT_ERROR_CODES = new Set([
  "messaging/internal-error",
  "messaging/server-unavailable",
  "messaging/unknown-error",
]);

const INVALID_TOKEN_CODES = new Set([
  "messaging/registration-token-not-registered",
  "messaging/invalid-registration-token",
]);

function sleep(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export interface PushDispatchTarget {
  notificationId: string;
  recipientId: string;
  title: string;
  body: string;
  category: NotificationCategory;
  eventType?: string | null;
  meetingId?: string | null;
  meetingReferenceId?: string | null;
  formType?: string | null;
  targetUrl?: string | null;
}

export async function dispatchPushForNotifications(
  targets: PushDispatchTarget[]
): Promise<{
  configured: boolean;
  sentCount: number;
  failedCount: number;
  deactivatedTokens: number;
}> {
  if (targets.length === 0) {
    return { configured: true, sentCount: 0, failedCount: 0, deactivatedTokens: 0 };
  }

  const messaging = getFirebaseAdminMessaging();
  if (!messaging) {
    return { configured: false, sentCount: 0, failedCount: 0, deactivatedTokens: 0 };
  }

  const recipientIds = Array.from(new Set(targets.map((t) => t.recipientId)));
  const activeDevices = await prisma.pushDevice.findMany({
    where: {
      userId: { in: recipientIds },
      isActive: true,
      user: { isActive: true },
    },
    select: { id: true, userId: true, token: true },
  });

  const devicesByUser = new Map<string, { id: string; token: string }[]>();
  for (const d of activeDevices) {
    const arr = devicesByUser.get(d.userId) || [];
    arr.push({ id: d.id, token: d.token });
    devicesByUser.set(d.userId, arr);
  }

  let sentCount = 0;
  let failedCount = 0;
  const invalidTokens = new Set<string>();

  for (const target of targets) {
    const userDevices = devicesByUser.get(target.recipientId) || [];
    if (userDevices.length === 0) {
      continue;
    }

    const channelId: AndroidChannelId =
      CATEGORY_TO_CHANNEL[target.category] || "wcm_assignments";
    const highPriority =
      target.category === "ASSIGNMENTS" || target.category === "APPROVALS";

    let tokens = userDevices.map((d) => d.token);
    const safeTitle = sanitizeLockScreenPushText(target.title, 80);
    const safeBody = sanitizeLockScreenPushText(target.body, 140);

    let acceptedForTarget = false;
    let lastError = "";
    let attempts = 0;

    for (let retry = 0; retry < 3; retry++) {
      attempts = retry + 1;
      try {
        const res = await messaging.sendEachForMulticast({
          tokens,
          notification: {
            title: safeTitle,
            body: safeBody,
          },
          data: {
            notificationId: target.notificationId,
            category: target.category,
            eventType: target.eventType || "",
            meetingId: target.meetingId || "",
            meetingReferenceId: target.meetingReferenceId || "",
            formType: target.formType || "",
            targetUrl: target.targetUrl || "",
          },
          android: {
            priority: highPriority ? "high" : "normal",
            notification: {
              channelId,
              icon: "ic_stat_wcm",
              color: "#173B70",
              tag: target.meetingReferenceId || target.eventType || target.notificationId,
              clickAction: "FCM_PLUGIN_ACTIVITY",
              visibility: "private",
            },
          },
        });

        const retryTokens: string[] = [];
        res.responses.forEach((r, idx) => {
          if (r.success) {
            acceptedForTarget = true;
            sentCount += 1;
          } else {
            const code = r.error?.code || "";
            lastError = r.error?.message || code || "FCM error";
            if (INVALID_TOKEN_CODES.has(code)) {
              invalidTokens.add(tokens[idx]);
            } else if (TRANSIENT_ERROR_CODES.has(code)) {
              retryTokens.push(tokens[idx]);
            }
          }
        });

        tokens = retryTokens;
        if (!tokens.length) {
          break;
        }
      } catch (err: any) {
        lastError = err?.message || "FCM dispatch error";
      }

      if (retry < 2) {
        await sleep(200 * Math.pow(3, retry));
      }
    }

    if (!acceptedForTarget) {
      failedCount += 1;
    }

    await prisma.notification
      .update({
        where: { id: target.notificationId },
        data: {
          deliveryStatus: acceptedForTarget ? "ACCEPTED_BY_FCM" : "FAILED",
          deliveryAttempts: attempts,
          lastDeliveryError: acceptedForTarget ? null : lastError.slice(0, 300),
          fcmAcceptedAt: acceptedForTarget ? new Date() : undefined,
        },
      })
      .catch(() => {});
  }

  let deactivatedTokens = 0;
  if (invalidTokens.size > 0) {
    const upd = await prisma.pushDevice
      .updateMany({
        where: { token: { in: Array.from(invalidTokens) } },
        data: { isActive: false },
      })
      .catch(() => ({ count: 0 }));
    deactivatedTokens = upd.count;
  }

  return { configured: true, sentCount, failedCount, deactivatedTokens };
}
