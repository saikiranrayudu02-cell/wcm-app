"use client";

import { PushNotifications, PermissionStatus } from "@capacitor/push-notifications";
import { toast } from "sonner";
import { getNativePlatform, getOrCreateInstallationId, isCapacitorNative } from "./platform";
import { resolveNotificationRoute } from "@/lib/notifications/notification-events";

const PENDING_ROUTE_KEY = "wcm_pending_notification_route";
const LAST_TOKEN_KEY = "wcm_last_fcm_token";

let listenersAttached = false;
let registration: AbortController | null = null;
const pendingRegistrations = new Set<(ok: boolean) => void>();
function completeRegistration(ok: boolean) {
  for (const finish of pendingRegistrations) finish(ok);
  pendingRegistrations.clear();
}
let currentRole: string | null = null;
let onNavigateCb: ((route: string) => void) | null = null;
let onRefreshCb: (() => void) | null = null;

export async function ensureAndroidNotificationChannels(): Promise<void> {
  if (!isCapacitorNative() || getNativePlatform() !== "android") return;
  const channels = [
    {
      id: "wcm_assignments",
      name: "Meeting Assignments",
      description: "New and reassigned outreach meetings",
      importance: 4 as const,
      visibility: 0 as const,
      sound: "default",
      vibration: true,
    },
    {
      id: "wcm_approvals",
      name: "Form Approvals & Reviews",
      description: "Verification, Attendance, and Evaluation reviews",
      importance: 4 as const,
      visibility: 0 as const,
      sound: "default",
      vibration: true,
    },
    {
      id: "wcm_reminders",
      name: "Meeting Reminders",
      description: "Upcoming scheduled meeting alerts",
      importance: 3 as const,
      visibility: 0 as const,
      sound: "default",
      vibration: true,
    },
    {
      id: "wcm_messages",
      name: "Direct Ministry Messages",
      description: "Direct messages from ministry leaders",
      importance: 3 as const,
      visibility: 0 as const,
      sound: "default",
      vibration: true,
    },
    {
      id: "wcm_operations",
      name: "Operations & Calling Center",
      description: "Call reminders and operational alerts",
      importance: 3 as const,
      visibility: 0 as const,
      sound: "default",
      vibration: false,
    },
    {
      id: "wcm_announcements",
      name: "Ministry Announcements",
      description: "General ministry updates and notices",
      importance: 2 as const,
      visibility: 0 as const,
      vibration: false,
    },
  ];

  for (const ch of channels) {
    await PushNotifications.createChannel(ch).catch(() => {});
  }
}

export async function getNativeNotificationPermission(): Promise<
  "granted" | "denied" | "prompt" | "prompt-with-rationale" | "unsupported"
> {
  if (!isCapacitorNative()) {
    if (typeof window === "undefined" || typeof Notification === "undefined") {
      return "unsupported";
    }
    if (Notification.permission === "granted") return "granted";
    if (Notification.permission === "denied") return "denied";
    return "prompt";
  }
  try {
    const status: PermissionStatus = await PushNotifications.checkPermissions();
    return status.receive;
  } catch {
    return "unsupported";
  }
}

export async function requestWebNotificationPermission(): Promise<
  "granted" | "denied" | "prompt" | "unsupported"
> {
  if (typeof window === "undefined" || typeof Notification === "undefined") {
    return "unsupported";
  }
  try {
    const result = await Notification.requestPermission();
    if (result === "granted") return "granted";
    if (result === "denied") return "denied";
    return "prompt";
  } catch {
    return "unsupported";
  }
}

export function showWebForegroundNotification(title: string, body: string): void {
  if (isCapacitorNative()) return;
  if (typeof window === "undefined" || typeof Notification === "undefined") return;
  if (Notification.permission !== "granted") return;
  try {
    new Notification(title, {
      body,
      icon: "/icons/icon-192x192.png",
    });
  } catch {}
}

export async function requestAndRegisterNativePush(options: {
  userRole: string;
  onNavigate?: (route: string) => void;
  onRefresh?: () => void;
  promptIfNeeded?: boolean;
}): Promise<{ permission: string; registered: boolean }> {
  currentRole = options.userRole;
  if (options.onNavigate) onNavigateCb = options.onNavigate;
  if (options.onRefresh) onRefreshCb = options.onRefresh;

  if (!isCapacitorNative()) {
    return { permission: "unsupported", registered: false };
  }

  await ensureAndroidNotificationChannels();

  if (!listenersAttached) {
    listenersAttached = true;

    await PushNotifications.addListener("registration", async (token) => {
      if (!currentRole) return;
      registration?.abort();
      const controller = (registration = new AbortController());
      try {
        window.localStorage.setItem(LAST_TOKEN_KEY, token.value);
      } catch {}

      for (let attempt = 0; attempt < 3; attempt++) {
        if (controller.signal.aborted) return;
        const response = await fetch("/api/notifications/devices", {
          signal: controller.signal,
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            token: token.value,
            installationId: getOrCreateInstallationId(),
            platform: getNativePlatform(),
            appVersion: "1.1",
          }),
        }).catch(() => null);
        if (controller.signal.aborted) return;
        if (response?.ok) return completeRegistration(true);
        if (response?.status === 401 || response?.status === 403) break;
        if (attempt < 2) await new Promise((resolve) => setTimeout(resolve, 500 * (attempt + 1)));
        else console.warn("Device token sync failed", response?.status);
      }
      completeRegistration(false);
    });

    await PushNotifications.addListener("registrationError", (err) => {
      completeRegistration(false);
      console.warn("Native push registration error:", err?.error || err);
    });

    await PushNotifications.addListener("pushNotificationReceived", (notif) => {
      if (notif.title || notif.body) {
        toast.info(notif.title || "WCM Notification", {
          description: notif.body || undefined,
        });
      }
      onRefreshCb?.();
    });

    await PushNotifications.addListener("pushNotificationActionPerformed", (action) => {
      const data = action.notification?.data || {};
      const notifId = data.notificationId;
      if (notifId) {
        fetch(`/api/notifications/${notifId}/open`, { method: "POST" }).catch(() => {});
      }
      const route = resolveNotificationRoute({
        role: currentRole,
        targetUrl: data.targetUrl,
        eventType: data.eventType,
        meetingId: data.meetingId,
        formType: data.formType,
      });

      if (route && route !== "/login") {
        if (onNavigateCb) {
          onNavigateCb(route);
        } else {
          try {
            window.sessionStorage.setItem(PENDING_ROUTE_KEY, route);
          } catch {}
        }
      }
    });
  }

  let perm = await PushNotifications.checkPermissions();
  if (perm.receive === "prompt" || perm.receive === "prompt-with-rationale") {
    if (options.promptIfNeeded !== false) {
      perm = await PushNotifications.requestPermissions();
    }
  }

  if (perm.receive === "granted") {
    const result = new Promise<boolean>((resolve) => {
      const finish = (ok: boolean) => {
        clearTimeout(timer);
        pendingRegistrations.delete(finish);
        resolve(ok);
      };
      const timer = setTimeout(() => finish(false), 15000);
      pendingRegistrations.add(finish);
    });
    void PushNotifications.register().catch(() => completeRegistration(false));
    return { permission: "granted", registered: await result };
  }

  return { permission: perm.receive, registered: false };
}

export function consumePendingNotificationRoute(): string | null {
  if (typeof window === "undefined") return null;
  try {
    const r = window.sessionStorage.getItem(PENDING_ROUTE_KEY);
    if (r) {
      window.sessionStorage.removeItem(PENDING_ROUTE_KEY);
      return r;
    }
    return null;
  } catch {
    return null;
  }
}

export async function deregisterPushDeviceOnLogout(): Promise<void> {
  if (typeof window === "undefined") return;
  currentRole = null;
  registration?.abort();
  completeRegistration(false);
  let token: string | null = null;
  try {
    token = window.localStorage.getItem(LAST_TOKEN_KEY);
    window.localStorage.removeItem(LAST_TOKEN_KEY);
    window.sessionStorage.removeItem(PENDING_ROUTE_KEY);
  } catch {}

  try {
    await fetch("/api/notifications/devices", {
      method: "DELETE",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        ...(token ? { token } : {}),
        installationId: getOrCreateInstallationId(),
      }),
    });
  } catch {}

  if (isCapacitorNative()) {
    await PushNotifications.removeAllDeliveredNotifications().catch(() => {});
  }
}
