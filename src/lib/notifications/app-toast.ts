"use client";

import React from "react";
import { toast, type ExternalToast } from "sonner";
import { isCapacitorNative } from "@/lib/native/platform";
import {
  SoftNativeToast,
  resolveToastContent,
  type SoftToastVariant,
} from "@/components/ui/soft-native-toast";

export type AppNotificationType = SoftToastVariant;

export const NOTIFICATION_DURATIONS: Record<AppNotificationType, number> = {
  success: 2000,
  saved: 2000,
  info: 2500,
  deleted: 2500,
  warning: 3000,
  error: 4000,
  loading: Number.POSITIVE_INFINITY,
  uploading: Number.POSITIVE_INFINITY,
};

const DEDUPE_WINDOW_MS = 900;
const recentNotifications = new Map<string, number>();
const toastRevisions = new Map<string | number, number>();
let syntheticIdCounter = 1;

function nextSyntheticId(): string {
  syntheticIdCounter += 1;
  return `wcm-toast-${syntheticIdCounter}`;
}

function nextRevision(id: string | number): number {
  if (toastRevisions.size > 60) {
    const oldestKey = toastRevisions.keys().next().value;
    if (oldestKey !== undefined) toastRevisions.delete(oldestKey);
  }
  const next = (toastRevisions.get(id) ?? 0) + 1;
  toastRevisions.set(id, next);
  return next;
}

function clearRevision(id: string | number): void {
  toastRevisions.delete(id);
}

function normalizeMessage(message: unknown): string {
  if (typeof message === "string") return message.trim();
  if (typeof message === "number") return String(message);
  return "";
}

function shouldDedupe(
  type: AppNotificationType,
  message: unknown,
  data?: ExternalToast
): boolean {
  // Never dedupe explicit-ID in-place updates or error notifications
  if (data?.id !== undefined || type === "error") return false;
  const text = normalizeMessage(message);
  if (!text) return false;

  const key = `${type}:${text}`;
  const now = Date.now();
  const prev = recentNotifications.get(key);

  if (recentNotifications.size > 40) {
    for (const [k, ts] of recentNotifications.entries()) {
      if (now - ts > DEDUPE_WINDOW_MS * 2) recentNotifications.delete(k);
    }
  }

  if (prev !== undefined && now - prev < DEDUPE_WINDOW_MS) {
    return true;
  }
  recentNotifications.set(key, now);
  return false;
}

async function triggerSemanticHaptic(type: AppNotificationType): Promise<void> {
  if (typeof window === "undefined") return;
  if (type !== "success" && type !== "saved" && type !== "error" && type !== "warning") {
    return;
  }
  if (!isCapacitorNative()) return;

  try {
    const { Haptics, NotificationType } = await import("@capacitor/haptics");
    const mapped =
      type === "error"
        ? NotificationType.Error
        : type === "warning"
          ? NotificationType.Warning
          : NotificationType.Success;
    await Haptics.notification({ type: mapped });
  } catch {
    // Haptics are optional and must fail gracefully on unsupported devices
  }
}

type ToastMessageInput = React.ReactNode | (() => React.ReactNode);

let patched = false;
let rawToastMethods: {
  custom: typeof toast.custom;
  success: typeof toast.success;
  error: typeof toast.error;
  warning: typeof toast.warning;
  info: typeof toast.info;
  loading: typeof toast.loading;
  message: typeof toast.message;
  promise: typeof toast.promise;
  dismiss: typeof toast.dismiss;
} | null = null;

function getRawMethods() {
  if (!rawToastMethods) {
    rawToastMethods = {
      custom: toast.custom.bind(toast),
      success: toast.success.bind(toast),
      error: toast.error.bind(toast),
      warning: toast.warning.bind(toast),
      info: toast.info.bind(toast),
      loading: toast.loading.bind(toast),
      message: toast.message.bind(toast),
      promise: toast.promise.bind(toast),
      dismiss: toast.dismiss.bind(toast),
    };
  }
  return rawToastMethods;
}

function showSoftToast(
  variant: AppNotificationType,
  message: ToastMessageInput,
  data?: ExternalToast
): string | number {
  const raw = getRawMethods();
  if (shouldDedupe(variant, message, data)) {
    return data?.id ?? "deduped";
  }

  void triggerSemanticHaptic(variant);

  const id = data?.id ?? nextSyntheticId();
  const duration =
    typeof data?.duration === "number" ? data.duration : NOTIFICATION_DURATIONS[variant];
  const revision = nextRevision(id);
  const { title, description } = resolveToastContent(message, data);
  const dismissFn = (targetId: string | number) => {
    clearRevision(targetId);
    raw.dismiss(targetId);
  };

  // Strip fields rendered by SoftNativeToast so Sonner does not duplicate them outside the card
  const {
    action: toastAction,
    cancel: toastCancel,
    actionButtonStyle,
    cancelButtonStyle,
    icon: customIcon,
    closeButton,
    onAutoClose: originalOnAutoClose,
    onDismiss: originalOnDismiss,
    ...sonnerRest
  } = data ?? {};
  delete sonnerRest.description;

  return raw.custom(
    (toastId) =>
      React.createElement(SoftNativeToast, {
        toastId,
        variant,
        title,
        description,
        duration,
        revision,
        customIcon,
        action: toastAction,
        cancel: toastCancel,
        actionButtonStyle,
        cancelButtonStyle,
        closeButton,
        onDismissClick: dismissFn,
      }),
    {
      ...sonnerRest,
      id,
      duration,
      unstyled: true,
      className: sonnerRest.className
        ? `wcm-toast-outer ${sonnerRest.className}`
        : "wcm-toast-outer",
      onAutoClose: (t) => {
        clearRevision(t.id);
        originalOnAutoClose?.(t);
      },
      onDismiss: (t) => {
        clearRevision(t.id);
        originalOnDismiss?.(t);
      },
    }
  );
}

function isHttpResponse(value: unknown): value is Response {
  return (
    typeof value === "object" &&
    value !== null &&
    "ok" in value &&
    "status" in value &&
    typeof (value as Response).ok === "boolean" &&
    typeof (value as Response).status === "number"
  );
}

function toExternalOptions(
  result: unknown,
  fallbackDescription: React.ReactNode | undefined,
  id: string | number
): { message: ToastMessageInput; data: ExternalToast } {
  if (
    typeof result === "object" &&
    result !== null &&
    !React.isValidElement(result) &&
    "message" in result
  ) {
    const ext = result as ExternalToast & { message: ToastMessageInput };
    return {
      message: ext.message,
      data: {
        description: fallbackDescription,
        ...ext,
        id,
      },
    };
  }
  return {
    message: result as ToastMessageInput,
    data: {
      id,
      description: fallbackDescription,
    },
  };
}

/**
 * Enhances Sonner's global `toast` singleton once (from NotificationProvider's effect)
 * so every existing `toast.*` call renders the soft-colored WCM native notification card
 * with synchronized 2px progress bar, deduplication, and optional native haptics.
 */
export function installGlobalToastEnhancements(): void {
  if (patched) return;
  getRawMethods();
  patched = true;

  toast.success = ((message: ToastMessageInput, data?: ExternalToast) =>
    showSoftToast("success", message, data)) as typeof toast.success;

  toast.error = ((message: ToastMessageInput, data?: ExternalToast) =>
    showSoftToast("error", message, data)) as typeof toast.error;

  toast.warning = ((message: ToastMessageInput, data?: ExternalToast) =>
    showSoftToast("warning", message, data)) as typeof toast.warning;

  toast.info = ((message: ToastMessageInput, data?: ExternalToast) =>
    showSoftToast("info", message, data)) as typeof toast.info;

  toast.loading = ((message: ToastMessageInput, data?: ExternalToast) =>
    showSoftToast("loading", message, data)) as typeof toast.loading;

  toast.message = ((message: ToastMessageInput, data?: ExternalToast) =>
    showSoftToast("info", message, data)) as typeof toast.message;

  toast.promise = ((
    promiseInput: Promise<unknown> | (() => Promise<unknown>),
    data?: Record<string, unknown>
  ) => {
    if (!data) return undefined;
    const raw = getRawMethods();
    const id = (data.id as string | number | undefined) ?? nextSyntheticId();
    const baseDescription =
      typeof data.description !== "function"
        ? (data.description as React.ReactNode | undefined)
        : undefined;

    if (data.loading !== undefined) {
      showSoftToast("loading", data.loading as ToastMessageInput, {
        ...(data as ExternalToast),
        id,
        description: baseDescription,
      });
    }

    const p = Promise.resolve(
      typeof promiseInput === "function" ? promiseInput() : promiseInput
    );

    const handleResolve = async (response: unknown) => {
      try {
        if (isHttpResponse(response) && !response.ok) {
          const msg =
            typeof data.error === "function"
              ? await (data.error as (err: unknown) => unknown)(
                  `HTTP error! status: ${response.status}`
                )
              : data.error;
          const desc =
            typeof data.description === "function"
              ? await (data.description as (err: unknown) => React.ReactNode)(
                  `HTTP error! status: ${response.status}`
                )
              : baseDescription;
          if (msg !== undefined) {
            const next = toExternalOptions(msg, desc, id);
            showSoftToast("error", next.message, next.data);
          } else {
            raw.dismiss(id);
          }
          return response;
        }

        if (response instanceof Error) {
          const msg =
            typeof data.error === "function"
              ? await (data.error as (err: unknown) => unknown)(response)
              : data.error;
          const desc =
            typeof data.description === "function"
              ? await (data.description as (err: unknown) => React.ReactNode)(response)
              : baseDescription;
          if (msg !== undefined) {
            const next = toExternalOptions(msg, desc, id);
            showSoftToast("error", next.message, next.data);
          } else {
            raw.dismiss(id);
          }
          return response;
        }

        if (data.success !== undefined) {
          const msg =
            typeof data.success === "function"
              ? await (data.success as (res: unknown) => unknown)(response)
              : data.success;
          const desc =
            typeof data.description === "function"
              ? await (data.description as (res: unknown) => React.ReactNode)(response)
              : baseDescription;
          const next = toExternalOptions(msg, desc, id);
          showSoftToast("success", next.message, next.data);
        } else {
          raw.dismiss(id);
        }
      } finally {
        if (typeof data.finally === "function") {
          await (data.finally as () => void | Promise<void>)();
        }
      }
      return response;
    };

    const handleReject = async (error: unknown) => {
      try {
        if (data.error !== undefined) {
          const msg =
            typeof data.error === "function"
              ? await (data.error as (err: unknown) => unknown)(error)
              : data.error;
          const desc =
            typeof data.description === "function"
              ? await (data.description as (err: unknown) => React.ReactNode)(error)
              : baseDescription;
          const next = toExternalOptions(msg, desc, id);
          showSoftToast("error", next.message, next.data);
        } else {
          raw.dismiss(id);
        }
      } finally {
        if (typeof data.finally === "function") {
          await (data.finally as () => void | Promise<void>)();
        }
      }
      throw error;
    };

    const chained = p.then(handleResolve, handleReject);
    return { unwrap: () => chained };
  }) as typeof toast.promise;
}

/**
 * Centralized WCM soft native notification API with semantic helpers
 * for `saved`, `uploading`, and `deleted` alongside standard toast methods.
 */
export const appToast = {
  success: (message: ToastMessageInput, data?: ExternalToast) =>
    showSoftToast("success", message, data),
  error: (message: ToastMessageInput, data?: ExternalToast) =>
    showSoftToast("error", message, data),
  warning: (message: ToastMessageInput, data?: ExternalToast) =>
    showSoftToast("warning", message, data),
  info: (message: ToastMessageInput, data?: ExternalToast) =>
    showSoftToast("info", message, data),
  loading: (message: ToastMessageInput, data?: ExternalToast) =>
    showSoftToast("loading", message, data),
  saved: (message: ToastMessageInput, data?: ExternalToast) =>
    showSoftToast("saved", message, data),
  uploading: (message: ToastMessageInput, data?: ExternalToast) =>
    showSoftToast("uploading", message, data),
  deleted: (message: ToastMessageInput, data?: ExternalToast) =>
    showSoftToast("deleted", message, data),
  promise: toast.promise.bind(toast),
  dismiss: toast.dismiss.bind(toast),
};
