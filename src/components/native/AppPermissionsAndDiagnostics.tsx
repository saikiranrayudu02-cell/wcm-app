"use client";

import React, { useCallback, useEffect, useState } from "react";
import {
  Bell,
  Camera,
  CheckCircle2,
  FolderDown,
  Image as ImageIcon,
  Loader2,
  Mic,
  RefreshCw,
  Send,
  ShieldCheck,
  Smartphone,
} from "lucide-react";
import { toast } from "sonner";
import { App as CapApp } from "@capacitor/app";
import { isCapacitorNative } from "@/lib/native/platform";
import {
  getNativeNotificationPermission,
  requestAndRegisterNativePush,
  requestWebNotificationPermission,
  showWebForegroundNotification,
} from "@/lib/native/native-notification-manager";
import {
  getCameraPermissionStatus,
  requestCameraPermissionStatus,
} from "@/lib/native/native-media";

function formatPermissionBadge(status: string): { label: string; cls: string } {
  switch (status) {
    case "granted":
      return {
        label: "Allowed",
        cls: "bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/40 dark:text-emerald-300 dark:border-emerald-800/60",
      };
    case "limited":
      return {
        label: "Limited Access",
        cls: "bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-950/40 dark:text-amber-300 dark:border-amber-800/60",
      };
    case "denied":
      return {
        label: "Not Allowed",
        cls: "bg-red-50 text-red-700 border-red-200 dark:bg-red-950/40 dark:text-red-300 dark:border-red-800/60",
      };
    case "prompt":
    case "prompt-with-rationale":
      return {
        label: "Not Requested",
        cls: "bg-slate-100 text-slate-700 border-slate-300 dark:bg-slate-800 dark:text-slate-300 dark:border-slate-700",
      };
    case "picker":
      return {
        label: "System Picker",
        cls: "bg-blue-50 text-[#173B70] border-blue-200 dark:bg-blue-950/40 dark:text-blue-300 dark:border-blue-800/60",
      };
    default:
      return {
        label: "Not Supported",
        cls: "bg-slate-100 text-slate-600 border-slate-200 dark:bg-slate-800 dark:text-slate-400 dark:border-slate-700",
      };
  }
}

export function AppPermissionsAndDiagnostics({ userRole }: { userRole: string }) {
  const [notifPerm, setNotifPerm] = useState<string>("unsupported");
  const [cameraPerm, setCameraPerm] = useState<string>("unsupported");
  const [diagnostics, setDiagnostics] = useState<any | null>(null);
  const [loadingDiag, setLoadingDiag] = useState(true);
  const [sendingTest, setSendingTest] = useState(false);

  const refreshAll = useCallback(async () => {
    const [np, cp] = await Promise.all([
      getNativeNotificationPermission(),
      getCameraPermissionStatus(),
    ]);
    setNotifPerm(np);
    setCameraPerm(cp);

    try {
      const res = await fetch("/api/notifications/diagnostics", { cache: "no-store" });
      if (res.ok) {
        setDiagnostics(await res.json());
      }
    } catch {}
    setLoadingDiag(false);
  }, []);

  useEffect(() => {
    refreshAll();
    if (!isCapacitorNative()) return;
    let removeFn: (() => Promise<void>) | null = null;
    CapApp.addListener("appStateChange", ({ isActive }) => {
      if (isActive) refreshAll();
    })
      .then((h) => {
        removeFn = () => h.remove();
      })
      .catch(() => {});
    return () => {
      removeFn?.().catch(() => {});
    };
  }, [refreshAll]);

  const handleRequestNotifications = async () => {
    if (!isCapacitorNative()) {
      const perm = await requestWebNotificationPermission();
      setNotifPerm(perm);
      if (perm === "denied") {
        toast.info("Browser notification permission is blocked. Enable it in your browser site settings.");
      } else if (perm === "granted") {
        toast.success("Browser notifications enabled.");
      } else if (perm === "unsupported") {
        toast.info("This browser does not support desktop/web notifications. In-app notifications remain active.");
      }
      refreshAll();
      return;
    }

    const res = await requestAndRegisterNativePush({
      userRole,
      promptIfNeeded: true,
    });
    setNotifPerm(res.permission);
    if (res.permission === "denied") {
      toast.info("Notification permission is blocked. Enable it in Android App Settings.");
    } else if (res.permission === "granted") {
      toast.success("Notifications enabled.");
    }
    refreshAll();
  };

  const handleRequestCamera = async () => {
    const res = await requestCameraPermissionStatus();
    setCameraPerm(res);
    if (res === "granted") toast.success("Camera permission granted.");
    else if (res === "denied") toast.info("Enable Camera permission in your device or browser site settings.");
  };

  const handleSendTest = async () => {
    setSendingTest(true);
    try {
      const res = await fetch("/api/notifications/test", { method: "POST" });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Test notification failed");
      if (!isCapacitorNative()) {
        showWebForegroundNotification(
          "WCM Test Notification",
          "Your WCM Mission & Outreach notification channel is active and ready."
        );
      }
      if (json.firebaseConfigured) {
        toast.success("Test notification dispatched via FCM & in-app.");
      } else {
        toast.info("In-app test notification created.");
      }
      refreshAll();
    } catch (err: any) {
      toast.error(err.message || "Failed to send test notification");
    } finally {
      setSendingTest(false);
    }
  };

  const native = isCapacitorNative();
  const permRows = [
    {
      icon: <Bell className="h-4 w-4 text-[#173B70] dark:text-[#E8D5AE]" />,
      name: "Push Notifications",
      desc: "Real-time meeting assignments, approvals, and reminders",
      status: notifPerm,
      action:
        notifPerm !== "granted" && notifPerm !== "unsupported"
          ? { label: notifPerm === "denied" ? "Retry Request" : "Allow", onClick: handleRequestNotifications }
          : null,
    },
    {
      icon: <Camera className="h-4 w-4 text-[#173B70] dark:text-[#E8D5AE]" />,
      name: "Camera",
      desc: "Capture meeting photographs directly inside forms",
      status: cameraPerm,
      action:
        cameraPerm !== "granted" && cameraPerm !== "unsupported" && cameraPerm !== "picker"
          ? { label: "Allow", onClick: handleRequestCamera }
          : null,
    },
    {
      icon: <ImageIcon className="h-4 w-4 text-[#173B70] dark:text-[#E8D5AE]" />,
      name: "Photos & Video Selection",
      desc: "Select individual photos and videos without full-gallery permission",
      status: "picker",
      action: null,
    },
    {
      icon: <Mic className="h-4 w-4 text-[#173B70] dark:text-[#E8D5AE]" />,
      name: "Microphone",
      desc: "Not requested unless recording video directly",
      status: "prompt",
      action: null,
    },
    {
      icon: <FolderDown className="h-4 w-4 text-[#173B70] dark:text-[#E8D5AE]" />,
      name: "Downloads & Document Sharing",
      desc: "Save & share PDF, Excel, and CSV reports via scoped storage",
      status: native ? "granted" : "picker",
      action: null,
    },
  ];

  return (
    <div className="space-y-4">
      {/* App Permissions */}
      <div className="rounded-xl border border-border bg-card p-4 space-y-3">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <ShieldCheck className="h-4 w-4 text-[#173B70] dark:text-[#B99A60]" />
            <h3 className="text-xs font-bold uppercase tracking-wider text-foreground">
              App Permissions
            </h3>
          </div>
          <button
            type="button"
            onClick={refreshAll}
            className="text-[11px] font-semibold text-primary hover:underline inline-flex items-center gap-1 cursor-pointer"
          >
            <RefreshCw className="h-3 w-3" />
            Refresh
          </button>
        </div>

        <div className="divide-y divide-border/70">
          {permRows.map((row) => {
            const badge = formatPermissionBadge(row.status);
            return (
              <div key={row.name} className="py-2.5 flex items-center justify-between gap-3">
                <div className="flex items-start gap-2.5 min-w-0">
                  <div className="mt-0.5 shrink-0">{row.icon}</div>
                  <div className="min-w-0">
                    <p className="text-xs font-semibold text-foreground">{row.name}</p>
                    <p className="text-[11px] text-muted-foreground">{row.desc}</p>
                  </div>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <span className={`px-2 py-0.5 rounded-full text-[10px] font-semibold border ${badge.cls}`}>
                    {badge.label}
                  </span>
                  {row.action && (
                    <button
                      type="button"
                      onClick={row.action.onClick}
                      className="px-2.5 py-1 rounded-md bg-[#173B70] text-white text-[10px] font-semibold cursor-pointer"
                    >
                      {row.action.label}
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Notification Diagnostics */}
      <div className="rounded-xl border border-border bg-card p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Smartphone className="h-4 w-4 text-[#173B70] dark:text-[#B99A60]" />
            <h3 className="text-xs font-bold uppercase tracking-wider text-foreground">
              Notification Diagnostics
            </h3>
          </div>
          <button
            type="button"
            disabled={sendingTest}
            onClick={handleSendTest}
            className="h-8 px-3 rounded-lg bg-[#173B70] hover:bg-[#102A52] text-white text-xs font-semibold inline-flex items-center gap-1.5 disabled:opacity-50 cursor-pointer"
          >
            {sendingTest ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Send className="h-3.5 w-3.5" />}
            <span>Test Notification</span>
          </button>
        </div>

        {loadingDiag ? (
          <p className="text-xs text-muted-foreground">Loading diagnostics...</p>
        ) : diagnostics ? (
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs pt-1">
            <div>
              <p className="text-[10px] uppercase text-muted-foreground font-semibold">Firebase FCM</p>
              <p className="font-semibold text-foreground inline-flex items-center gap-1 mt-0.5">
                <CheckCircle2
                  className={`h-3.5 w-3.5 ${
                    diagnostics.firebase?.configured ? "text-emerald-600" : "text-amber-500"
                  }`}
                />
                {diagnostics.firebase?.configured ? "Configured" : "Pending Keys"}
              </p>
            </div>
            <div>
              <p className="text-[10px] uppercase text-muted-foreground font-semibold">Active Devices</p>
              <p className="font-semibold text-foreground mt-0.5">
                {diagnostics.activeDevicesCount ?? 0} registered
              </p>
            </div>
            <div>
              <p className="text-[10px] uppercase text-muted-foreground font-semibold">Last Sync</p>
              <p className="font-semibold text-foreground mt-0.5">
                {diagnostics.lastRegistrationSync
                  ? new Date(diagnostics.lastRegistrationSync).toLocaleDateString()
                  : "Not synced"}
              </p>
            </div>
            <div>
              <p className="text-[10px] uppercase text-muted-foreground font-semibold">Last Dispatch</p>
              <p className="font-semibold text-foreground mt-0.5">
                {diagnostics.lastDispatchAttempt?.deliveryStatus || "None"}
              </p>
            </div>
          </div>
        ) : null}
      </div>
    </div>
  );
}
