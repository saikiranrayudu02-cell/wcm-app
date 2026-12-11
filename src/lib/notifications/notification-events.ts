export type NotificationCategory =
  | "ASSIGNMENTS"
  | "APPROVALS"
  | "MESSAGES"
  | "REMINDERS"
  | "OPERATIONS"
  | "ANNOUNCEMENTS";

export type AndroidChannelId =
  | "wcm_assignments"
  | "wcm_approvals"
  | "wcm_reminders"
  | "wcm_messages"
  | "wcm_operations"
  | "wcm_announcements";

export type NotificationEventType =
  | "MEETING_ASSIGNED"
  | "MEETING_REASSIGNED"
  | "MEETING_UPDATED"
  | "MEETING_HELD"
  | "MEETING_CANCELLED"
  | "MEETING_REACTIVATED"
  | "VERIFICATION_SUBMITTED"
  | "VERIFICATION_FORWARDED_TO_STATE"
  | "VERIFICATION_FORWARDED_TO_ADMIN"
  | "VERIFICATION_APPROVED"
  | "VERIFICATION_REJECTED"
  | "VERIFICATION_RESUBMITTED"
  | "ATTENDANCE_SUBMITTED"
  | "ATTENDANCE_FORWARDED"
  | "ATTENDANCE_APPROVED"
  | "ATTENDANCE_REJECTED"
  | "EVALUATION_SUBMITTED"
  | "EVALUATION_FORWARDED"
  | "EVALUATION_APPROVED"
  | "EVALUATION_REJECTED"
  | "MEETING_COMPLETED"
  | "DIRECT_MESSAGE"
  | "ANNOUNCEMENT"
  | "CONFIRMATION_REQUESTED"
  | "CONFIRMATION_APPROVED"
  | "CONFIRMATION_REJECTED"
  | "CALL_FOLLOW_UP_DUE"
  | "CALL_RETRY_REQUIRED"
  | "CALL_FAILED"
  | "CALL_COMPLETED"
  | "MEETING_REMINDER_TODAY"
  | "MEETING_REMINDER_TOMORROW"
  | "PENDING_REVIEW_REMINDER"
  | "TEST_NOTIFICATION";

export const CATEGORY_TO_CHANNEL: Record<NotificationCategory, AndroidChannelId> = {
  ASSIGNMENTS: "wcm_assignments",
  APPROVALS: "wcm_approvals",
  REMINDERS: "wcm_reminders",
  MESSAGES: "wcm_messages",
  OPERATIONS: "wcm_operations",
  ANNOUNCEMENTS: "wcm_announcements",
};

const ALLOWED_ROUTE_PREFIXES = [
  "/admin/",
  "/state-leader/",
  "/zone-leader/",
  "/coordinator/",
  "/profile",
  "/find-people",
];

export function getRoleHomeRoute(role?: string | null): string {
  switch ((role || "").toUpperCase()) {
    case "ADMIN":
      return "/admin/dashboard";
    case "STATE_LEADER":
      return "/state-leader/dashboard";
    case "ZONE_LEADER":
      return "/zone-leader/dashboard";
    case "COORDINATOR":
      return "/coordinator/dashboard";
    default:
      return "/login";
  }
}

export function isAllowlistedInternalRoute(route?: string | null): boolean {
  if (!route || typeof route !== "string") return false;
  const trimmed = route.trim();
  if (!trimmed.startsWith("/") || trimmed.startsWith("//")) return false;
  if (trimmed.includes("://") || trimmed.toLowerCase().includes("javascript:")) return false;
  return ALLOWED_ROUTE_PREFIXES.some((prefix) => trimmed.startsWith(prefix));
}

export function resolveNotificationRoute(input: {
  role?: string | null;
  targetUrl?: string | null;
  eventType?: string | null;
  meetingId?: string | null;
  formType?: string | null;
}): string {
  if (isAllowlistedInternalRoute(input.targetUrl)) {
    return input.targetUrl!.trim();
  }

  const role = (input.role || "").toUpperCase();
  const ev = (input.eventType || "").toUpperCase();
  const formType = (input.formType || "").toUpperCase();

  if (role === "COORDINATOR") {
    if (ev.startsWith("MEETING_ASSIGNED") || ev.startsWith("MEETING_REASSIGNED") || ev.startsWith("MEETING_")) {
      return "/coordinator/received-meetings";
    }
    if (formType === "VERIFICATION" || ev.startsWith("VERIFICATION_")) {
      return input.meetingId ? `/coordinator/report/${input.meetingId}` : "/coordinator/verification";
    }
    if (formType === "ATTENDANCE" || ev.startsWith("ATTENDANCE_")) {
      return input.meetingId ? `/coordinator/report/${input.meetingId}` : "/coordinator/attendance";
    }
    if (formType === "EVALUATION" || ev.startsWith("EVALUATION_")) {
      return input.meetingId ? `/coordinator/report/${input.meetingId}` : "/coordinator/after-meeting";
    }
    if (ev.startsWith("CONFIRMATION_")) {
      return "/coordinator/confirmations";
    }
    return "/coordinator/dashboard";
  }

  if (role === "ZONE_LEADER") {
    if (ev.startsWith("MEETING_ASSIGNED") || ev.startsWith("MEETING_REASSIGNED")) {
      return "/zone-leader/assigned-meetings";
    }
    return "/zone-leader/dashboard";
  }

  if (role === "STATE_LEADER") {
    if (ev.startsWith("MEETING_ASSIGNED") || ev.startsWith("MEETING_REASSIGNED")) {
      return "/state-leader/assigned-meetings";
    }
    return "/state-leader/dashboard";
  }

  if (role === "ADMIN") {
    if (ev.startsWith("CALL_")) return "/admin/calling-center";
    if (ev.startsWith("MEETING_REMINDER")) return "/admin/calendar";
    if (ev === "MEETING_COMPLETED") return "/admin/completed-verifications";
    return "/admin/dashboard";
  }

  return getRoleHomeRoute(role);
}

/**
 * Ensures Android lock-screen push text never leaks phone numbers, raw URLs, or verbose sensitive notes.
 */
export function sanitizeLockScreenPushText(text: string, maxLen = 140): string {
  const redacted = (text || "")
    .replace(/\b(\+?\d[\d\s-]{7,}\d)\b/g, "[phone]")
    .replace(/https?:\/\/\S+/gi, "[link]")
    .replace(/\s+/g, " ")
    .trim();
  if (redacted.length <= maxLen) return redacted;
  return `${redacted.slice(0, maxLen - 1)}…`;
}
