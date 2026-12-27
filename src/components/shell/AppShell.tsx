"use client";

import { canLeaveForm } from "@/lib/leave-form";
import React, { Suspense, useEffect, useState } from "react";
import { useRouter, usePathname, useSearchParams } from "next/navigation";
import { useTheme } from "next-themes";
import { authClient } from "@/lib/auth-client";
import { useUIStore } from "@/store/ui-store";
import { toast } from "sonner";
import { formatRoleBadge } from "@/lib/translations";
import { PageSkeleton } from "@/components/ui/skeleton";
import { usePwa } from "@/components/pwa-provider";
import {
  getSidebarLinks,
  getBottomNavTabs,
  getPageTitle,
  isRootHomePath,
} from "./nav-config";
import { MobileHeader } from "./MobileHeader";
import { MobileBottomNavigation } from "./MobileBottomNavigation";
import { NavigationDrawer } from "./NavigationDrawer";
import { NotificationCenter } from "./NotificationCenter";
import { LogoutDialog } from "./LogoutDialog";
import { NativeBridgeProvider } from "@/components/native/NativeBridgeProvider";
import { deregisterPushDeviceOnLogout } from "@/lib/native/native-notification-manager";

// Module-level timestamp to avoid redundant session calls across rapid client-side route transitions
let lastSessionVerifiedAt = 0;
const SESSION_REVALIDATE_MS = 30_000;

export function DashboardLayout({ children }: { children: React.ReactNode }) {
  return (
    <Suspense
      fallback={
        <div className="min-h-dvh bg-background p-4 md:p-8 max-w-7xl mx-auto">
          <PageSkeleton />
        </div>
      }
    >
      <AppShellContent>{children}</AppShellContent>
    </Suspense>
  );
}

function AppShellContent({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const {
    language,
    setLanguage,
    user,
    setUser,
  } = useUIStore();
  const { resolvedTheme, setTheme } = useTheme();
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);
  const theme: "light" | "dark" = mounted && resolvedTheme === "dark" ? "dark" : "light";
  const toggleTheme = () => setTheme(theme === "dark" ? "light" : "dark");
  const { isStandalone, installApp } = usePwa();

  const [mobileOpen, setMobileOpen] = useState(false);
  const [showLogoutConfirmModal, setShowLogoutConfirmModal] = useState(false);
  const [isLoggingOut, setIsLoggingOut] = useState(false);
  const [sessionError, setSessionError] = useState(false);
  const [loading, setLoading] = useState(!user);
  const [extraUnread, setExtraUnread] = useState(0);
  const [notifications, setNotifications] = useState<any[]>([]);
  const [showNotifDropdown, setShowNotifDropdown] = useState(false);
  const [afterMeetingOpen, setAfterMeetingOpen] = useState(
    pathname.includes("/coordinator/attendance") ||
      pathname.includes("/coordinator/after-meeting")
  );

  useEffect(() => {
    setMobileOpen(false);
  }, [pathname, searchParams]);

  const fetchNotifications = async (signal?: AbortSignal) => {
    try {
      const res = await fetch("/api/notifications?inbox=true", { signal, cache: "no-store" });
      if (res.status === 401) {
        lastSessionVerifiedAt = 0;
        setUser(null);
        router.replace("/login");
        return;
      }
      if (res.ok) {
        const data = await res.json();
        setExtraUnread(Math.max(0, Number(res.headers.get("X-Unread-Count")) - data.filter((n: any) => !n.read).length));
        setNotifications(data);
      }
    } catch (err: any) {
      if (err?.name === "AbortError") return;
      console.warn("Notifications polling paused:", err?.message || err);
    }
  };

  const markAsRead = async (id: string) => {
    try {
      const res = await fetch(`/api/notifications/${id}/read`, { method: "POST" });
      if (res.ok) {
        setNotifications((prev) =>
          prev.map((n) => (n.id === id ? { ...n, read: true } : n))
        );
      }
    } catch {
      toast.error("Failed to update notification");
    }
  };

  const markAllAsRead = async () => {
    try {
      const res = await fetch(`/api/notifications/all/read`, { method: "POST" });
      if (res.ok) {
        setExtraUnread(0);
        setNotifications((prev) => prev.map((n) => ({ ...n, read: true })));
        toast.success("All notifications marked as read");
      }
    } catch {
      toast.error("Failed to update notifications");
    }
  };

  // Session verification with 30s revalidation cache (prevents redundant calls on navigation while rejecting invalidated sessions)
  useEffect(() => {
    let isMounted = true;
    const now = Date.now();
    if (user && now - lastSessionVerifiedAt < SESSION_REVALIDATE_MS) {
      setLoading(false);
      return;
    }

    const checkSession = async () => {
      try {
        const { data: session, error } = await authClient.getSession();
        if (error && error.status !== 401) throw error;
        if (!isMounted) return;
        if (!session) {
          lastSessionVerifiedAt = 0;
          setUser(null);
          toast.error("Session expired. Please login to access the system.");
          router.replace("/login");
          router.refresh();
        } else {
          lastSessionVerifiedAt = Date.now();
          setUser(session.user);
        }
      } catch (err) {
        if (isMounted) setSessionError(true);
      } finally {
        if (isMounted) setLoading(false);
      }
    };
    checkSession();
    return () => {
      isMounted = false;
    };
  }, [router, setUser, user]);

  useEffect(() => {
    if (!user?.id) return;
    const controller = new AbortController();
    fetchNotifications(controller.signal);
    const interval = setInterval(() => fetchNotifications(controller.signal), 60000);
    return () => {
      controller.abort();
      clearInterval(interval);
    };
  }, [user?.id]);

  useEffect(() => {
    if (!user || loading) return;
    try {
      if (sessionStorage.getItem("wcm:welcome") === "1") {
        sessionStorage.removeItem("wcm:welcome");
        toast.success("Signed in successfully");
      }
    } catch { /* No welcome message when storage is unavailable. */ }
  }, [user, loading]);

  const handleLogout = async () => {
    if (isLoggingOut) return;
    try {
      setIsLoggingOut(true);
      await deregisterPushDeviceOnLogout().catch(() => {});
      const res: any = await authClient.signOut();
      if (res?.error) {
        toast.error(res.error.message || "Logout failed. Please try again.");
        return;
      }
      lastSessionVerifiedAt = 0;
      setUser(null);
      setShowLogoutConfirmModal(false);
      window.location.replace("/login");
    } catch {
      toast.error("Logout failed. Please check your connection and try again.");
    } finally {
      setIsLoggingOut(false);
    }
  };

  if (sessionError) return (
    <main className="grid min-h-dvh place-content-center gap-4 text-center">
      <p>Could not verify your session. Check your connection.</p>
      <button type="button" onClick={() => location.reload()}>Retry</button>
    </main>
  );
  if (loading || !user) {
    return (
      <div className="min-h-dvh bg-background p-4 md:p-8 max-w-7xl mx-auto">
        <PageSkeleton />
      </div>
    );
  }

  const role = user?.role || "COORDINATOR";
  const links = getSidebarLinks(role);
  const bottomTabs = getBottomNavTabs(role);
  const pageTitle = getPageTitle(pathname, searchParams);
  const isRootHome = isRootHomePath(pathname);
  const unreadCount = notifications.filter((n) => !n.read).length + extraUnread;

  const cycleLanguage = () => {
    const next = language === "en" ? "te" : language === "te" ? "hi" : "en";
    setLanguage(next);
  };

  return (
    <div className="flex min-h-dvh w-full bg-background text-foreground transition-colors duration-200">
      <NavigationDrawer
        open={mobileOpen}
        onClose={() => setMobileOpen(false)}
        links={links}
        pathname={pathname}
        searchParams={searchParams}
        language={language}
        onCycleLanguage={cycleLanguage}
        theme={theme}
        onToggleTheme={toggleTheme}
        afterMeetingOpen={afterMeetingOpen}
        onToggleAfterMeeting={() => setAfterMeetingOpen((v) => !v)}
        user={user}
        isStandalone={isStandalone}
        onInstallApp={installApp}
        onOpenProfile={() => { if (canLeaveForm()) router.push("/profile"); }}
        onOpenLogout={() => setShowLogoutConfirmModal(true)}
      />

      {/* Main Content Area — Unified APK Shell across mobile, iPad, tablet, and desktop */}
      <div className="flex flex-1 flex-col min-w-0">
        <NativeBridgeProvider
          user={user}
          theme={theme}
          onRefreshNotifications={() => fetchNotifications()}
        />
        {/* Top App Bar */}
        <header className="mobile-toolbar sticky top-0 z-[var(--z-header,20)] border-b border-border bg-background/95 dark:bg-[#111114]/95 backdrop-blur-xl pt-[var(--sat)]">
          <div className="max-w-[1440px] w-full mx-auto">
            <MobileHeader
              title={pageTitle}
              roleLabel={formatRoleBadge(role)}
              isRootHome={isRootHome}
              onBack={() => { if (canLeaveForm()) router.back(); }}
              onOpenDrawer={() => setMobileOpen(true)}
              unreadCount={unreadCount}
              onToggleNotifications={() => setShowNotifDropdown((v) => !v)}
              user={user}
              onOpenProfile={() => { if (canLeaveForm()) router.push("/profile"); }}
            />
          </div>
        </header>

        <NotificationCenter
          open={showNotifDropdown}
          onClose={() => setShowNotifDropdown(false)}
          notifications={notifications}
          totalUnread={unreadCount}
          onMarkAsRead={markAsRead}
          onMarkAllAsRead={markAllAsRead}
        />

        {/* Predictable Scrolling Main Content (single bottom clearance, zero transform ancestor) */}
        <main className="app-content flex-1 p-2.5 sm:p-4 lg:p-5 max-w-[1440px] w-full mx-auto pb-[calc(6.5rem+var(--sab))] min-w-0">
          {children}
        </main>
      </div>

      <MobileBottomNavigation
        tabs={bottomTabs}
        pathname={pathname}
        searchParams={searchParams}
        drawerOpen={mobileOpen}
        onOpenDrawer={() => setMobileOpen(true)}
      />

      <LogoutDialog
        open={showLogoutConfirmModal}
        isLoggingOut={isLoggingOut}
        language={language}
        onCancel={() => setShowLogoutConfirmModal(false)}
        onConfirm={handleLogout}
      />
    </div>
  );
}
