import { prisma } from "@/lib/prisma";
import {
  NotificationCategory,
  NotificationEventType,
  resolveNotificationRoute,
} from "./notification-events";
import { dispatchPushForNotifications, PushDispatchTarget } from "./push-notification-service";

export interface WorkflowNotificationInput {
  recipientIds: string[];
  senderId: string;
  title: string;
  message: string;
  category: NotificationCategory;
  eventType: NotificationEventType;
  eventKey?: string;
  meetingId?: string | null;
  meetingReferenceId?: string | null;
  formType?: "VERIFICATION" | "ATTENDANCE" | "EVALUATION" | null;
  targetUrl?: string | null;
  sendPush?: boolean;
}

/**
 * Central notification engine:
 * - Resolves only active recipients
 * - Deduplicates via (recipientId, eventKey)
 * - Persists canonical Notification records in PostgreSQL
 * - Dispatches targeted FCM push notifications safely (never failing the caller transaction)
 */
export async function dispatchWorkflowNotification(
  input: WorkflowNotificationInput
): Promise<{ createdIds: string[]; pushResult?: Awaited<ReturnType<typeof dispatchPushForNotifications>> }> {
  const uniqueIds = Array.from(new Set(input.recipientIds.filter(Boolean)));
  if (uniqueIds.length === 0) {
    return { createdIds: [] };
  }

  const activeUsers = await prisma.user.findMany({
    where: { id: { in: uniqueIds }, isActive: true },
    select: { id: true, role: true },
  });

  if (activeUsers.length === 0) {
    return { createdIds: [] };
  }

  const pushTargets: PushDispatchTarget[] = [];
  const createdIds: string[] = [];

  for (const u of activeUsers) {
    const resolvedRoute = resolveNotificationRoute({
      role: u.role,
      targetUrl: input.targetUrl,
      eventType: input.eventType,
      meetingId: input.meetingId,
      formType: input.formType,
    });

    try {
      const created = await prisma.notification.create({
        data: {
          recipientId: u.id,
          senderId: input.senderId,
          title: input.title,
          message: input.message,
          category: input.category,
          eventType: input.eventType,
          eventKey: input.eventKey || null,
          meetingId: input.meetingId || null,
          meetingReferenceId: input.meetingReferenceId || null,
          formType: input.formType || null,
          targetUrl: resolvedRoute,
          deliveryStatus: input.sendPush === false ? "CREATED" : "QUEUED",
        },
        select: { id: true },
      });

      createdIds.push(created.id);
      if (input.sendPush !== false) {
        pushTargets.push({
          notificationId: created.id,
          recipientId: u.id,
          title: input.title,
          body: input.message,
          category: input.category,
          eventType: input.eventType,
          meetingId: input.meetingId,
          meetingReferenceId: input.meetingReferenceId,
          formType: input.formType,
          targetUrl: resolvedRoute,
        });
      }
    } catch (err: any) {
      // P2002 = unique constraint on (recipientId, eventKey) -> idempotent duplicate skip
      if (err?.code === "P2002") {
        continue;
      }
      console.error("Notification persistence warning:", err?.message || err);
    }
  }

  let pushResult;
  if (pushTargets.length > 0) {
    try {
      pushResult = await dispatchPushForNotifications(pushTargets);
    } catch (err) {
      console.error("Push dispatch warning:", err instanceof Error ? err.message : err);
    }
  }

  return { createdIds, pushResult };
}

export async function resolveStateLeadersForGeo(options: {
  stateId?: string | null;
  stateName?: string | null;
}): Promise<string[]> {
  if (!options.stateId && !options.stateName) return [];
  const rows = await prisma.user.findMany({
    where: {
      role: "STATE_LEADER",
      isActive: true,
      OR: [
        ...(options.stateId ? [{ stateId: options.stateId }] : []),
        ...(options.stateName
          ? [{ state: { equals: options.stateName, mode: "insensitive" as const } }]
          : []),
      ],
    },
    select: { id: true },
  });
  return rows.map((r) => r.id);
}

export async function resolveZoneLeadersForGeo(options: {
  parentZonalLeaderId?: string | null;
  zoneId?: string | null;
  stateId?: string | null;
  stateName?: string | null;
  zoneName?: string | null;
}): Promise<string[]> {
  if (options.parentZonalLeaderId) {
    const direct = await prisma.user.findFirst({
      where: { id: options.parentZonalLeaderId, role: "ZONE_LEADER", isActive: true },
      select: { id: true },
    });
    if (direct) return [direct.id];
  }

  if (options.zoneId) {
    const byZoneId = await prisma.user.findMany({
      where: { role: "ZONE_LEADER", isActive: true, zoneId: options.zoneId },
      select: { id: true },
    });
    if (byZoneId.length > 0) return byZoneId.map((u) => u.id);
  }

  // Only match zoneName scoped within the same state to prevent cross-state leakage!
  if (options.zoneName && (options.stateId || options.stateName)) {
    const scoped = await prisma.user.findMany({
      where: {
        role: "ZONE_LEADER",
        isActive: true,
        zone: { equals: options.zoneName, mode: "insensitive" },
        OR: [
          ...(options.stateId ? [{ stateId: options.stateId }] : []),
          ...(options.stateName
            ? [{ state: { equals: options.stateName, mode: "insensitive" as const } }]
            : []),
        ],
      },
      select: { id: true },
    });
    return scoped.map((u) => u.id);
  }

  return [];
}
