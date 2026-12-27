"use client";

import { canLeaveForm } from "@/lib/leave-form";
import React, { useEffect, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import { WifiOff } from "lucide-react";
import { App as CapApp } from "@capacitor/app";
import { Network } from "@capacitor/network";
import { StatusBar, Style } from "@capacitor/status-bar";
import { isCapacitorNative, isNativeAndroid } from "@/lib/native/platform";
import {
  consumePendingNotificationRoute,
  requestAndRegisterNativePush,
} from "@/lib/native/native-notification-manager";
import { getRoleHomeRoute } from "@/lib/notifications/notification-events";

export function NativeBridgeProvider({
  user,
  theme,
  onRefreshNotifications,
}: {
  user: { id: string; role: string } | null;
  theme: "light" | "dark";
  onRefreshNotifications: () => void;
}) {
  const router = useRouter();
  const pathname = usePathname();
  const [isOffline, setIsOffline] = useState(false);

  // 1. Register native push notifications when authenticated
  useEffect(() => {
    if (!user?.id || !isCapacitorNative()) return;

    requestAndRegisterNativePush({
      userRole: user.role,
      onNavigate: (route) => { if (canLeaveForm()) router.push(route); },
      onRefresh: onRefreshNotifications,
      promptIfNeeded: true,
    }).catch(() => {});

    const pending = consumePendingNotificationRoute();
    if (pending) {
      if (canLeaveForm()) router.push(pending);
    }
  }, [user?.id, user?.role, router, onRefreshNotifications]);

  // 2. Sync Android StatusBar theme
  useEffect(() => {
    if (!isNativeAndroid()) return;
    StatusBar.setStyle({
      style: theme === "dark" ? Style.Dark : Style.Light,
    }).catch(() => {});
  }, [theme]);

  // 3. Network connectivity detection (web + native)
  useEffect(() => {
    let removeNativeListener: (() => Promise<void>) | null = null;

    if (isCapacitorNative()) {
      Network.getStatus()
        .then((s) => setIsOffline(!s.connected))
        .catch(() => {});

      Network.addListener("networkStatusChange", (s) => {
        setIsOffline(!s.connected);
        if (s.connected) {
          onRefreshNotifications();
        }
      })
        .then((h) => {
          removeNativeListener = () => h.remove();
        })
        .catch(() => {});
    } else if (typeof window !== "undefined") {
      setIsOffline(!navigator.onLine);
      const onOff = () => setIsOffline(true);
      const onOn = () => {
        setIsOffline(false);
        onRefreshNotifications();
      };
      window.addEventListener("offline", onOff);
      window.addEventListener("online", onOn);
      return () => {
        window.removeEventListener("offline", onOff);
        window.removeEventListener("online", onOn);
      };
    }

    return () => {
      removeNativeListener?.().catch(() => {});
    };
  }, [onRefreshNotifications]);

  // 4. App Lifecycle (Native + Browser Tab/PWA Resume) & Hardware Back Button
  useEffect(() => {
    if (!isCapacitorNative()) {
      const onResume = () => {
        if (document.visibilityState === "visible") {
          onRefreshNotifications();
        }
      };
      document.addEventListener("visibilitychange", onResume);
      window.addEventListener("focus", onResume);
      return () => {
        document.removeEventListener("visibilitychange", onResume);
        window.removeEventListener("focus", onResume);
      };
    }

    const handles: Array<{ remove: () => Promise<void> }> = [];

    CapApp.addListener("appStateChange", ({ isActive }) => {
      if (isActive) {
        onRefreshNotifications();
        const pending = consumePendingNotificationRoute();
        if (pending) {
          if (canLeaveForm()) router.push(pending);
        }
      }
    })
      .then((h) => handles.push(h))
      .catch(() => {});

    CapApp.addListener("backButton", ({ canGoBack }) => {
      // Priority 1: Close open modal/lightbox/dialog if present
      const openDialog = document.querySelector('[role="dialog"] button[aria-label*="Close"]');
      if (openDialog instanceof HTMLElement) {
        openDialog.click();
        return;
      }

      // Priority 2: Navigate back from inner pages instead of exiting app
      const home = getRoleHomeRoute(user?.role);
      if (pathname !== home && pathname !== "/login") {
        if (!canLeaveForm()) return;
        if (canGoBack || window.history.length > 1) {
          router.back();
        } else {
          router.push(home);
        }
        return;
      }

      // Priority 3: On root dashboard, minimize app instead of killing process
      CapApp.minimizeApp().catch(() => {});
    })
      .then((h) => handles.push(h))
      .catch(() => {});

    return () => {
      handles.forEach((h) => h.remove().catch(() => {}));
    };
  }, [pathname, router, user?.role, onRefreshNotifications]);

  if (!isOffline) return null;

  return (
    <div
      role="status"
      className="fixed top-0 left-0 right-0 z-[90] bg-amber-600 text-white px-4 py-1.5 text-xs font-semibold flex items-center justify-center gap-2 shadow-sm"
    >
      <WifiOff className="h-3.5 w-3.5 shrink-0" />
      <span>You are offline. Unsaved form entries are preserved until connection returns.</span>
    </div>
  );
}
