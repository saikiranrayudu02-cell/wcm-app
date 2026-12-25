"use client";

import React, { Suspense, useEffect, useState } from "react";
import { useRouter, usePathname, useSearchParams } from "next/navigation";
import { useTheme } from "next-themes";
import { Menu, Bell, Sun, Moon } from "lucide-react";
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
import { DesktopSidebar } from "./DesktopSidebar";
import { TabletNavigation } from "./TabletNavigation";
import { MobileHeader } from "./MobileHeader";
import { MobileBottomNavigation } from "./MobileBottomNavigation";
import { NavigationDrawer } from "./NavigationDrawer";
import { NotificationCenter } from "./NotificationCenter";
import { UserMenu } from "./UserMenu";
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
    sidebarOpen,
    toggleSidebar,
  } = useUIStore();
  const { resolvedTheme, setTheme } = useTheme();
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);
  const theme: "light" | "dark" = mounted && resolvedTheme === "dark" ? "dark" : "light";
  const toggleTheme = () => setTheme(theme === "dark" ? "light" : "dark");
  const { isStandalone, installApp } = usePwa();

  const [mobileOpen, setMobileOpen] = useState(false);
  const [showUserMenu, setShowUserMenu] = useState(false);
  const [showLogoutConfirmModal, setShowLogoutConfirmModal] = useState(false);
  const [isLoggingOut, setIsLoggingOut] = useState(false);
  const [loading, setLoading] = useState(!user);
  const [notifications, setNotifications] = useState<any[]>([]);
  const [showNotifDropdown, setShowNotifDropdown] = useState(false);
  const [afterMeetingOpen, setAfterMeetingOpen] = useState(
    pathname.includes("/coordinator/attendance") ||
      pathname.includes("/coordinator/after-meeting")
  );

  useEffect(() => {
    setMobileOpen(false);
    setShowUserMenu(false);
  }, [pathname, searchParams]);

  const fetchNotifications = async (signal?: AbortSignal) => {
    try {
      const res = await fetch("/api/notifications", { signal, cache: "no-store" });
      if (res.status === 401) {
        lastSessionVerifiedAt = 0;
        setUser(null);
        router.replace("/login");
        return;
      }
      if (res.ok) {
        const data = await res.json();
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
        const { data: session } = await authClient.getSession();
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
        console.warn("Session check error:", err);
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
      router.replace("/login");
      router.refresh();
    } catch {
      toast.error("Logout failed. Please check your connection and try again.");
    } finally {
      setIsLoggingOut(false);
    }
  };

  if (loading) {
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
  const unreadCount = notifications.filter((n) => !n.read).length;

  const cycleLanguage = () => {
    const next = language === "en" ? "te" : language === "te" ? "hi" : "en";
    setLanguage(next);
  };

  return (
    <div className="flex min-h-dvh w-full bg-background text-foreground transition-colors duration-200">
      <DesktopSidebar
        links={links}
        pathname={pathname}
        searchParams={searchParams}
        language={language}
        sidebarOpen={sidebarOpen}
        afterMeetingOpen={afterMeetingOpen}
        onToggleAfterMeeting={() => setAfterMeetingOpen((v) => !v)}
        user={user}
        isStandalone={isStandalone}
        onInstallApp={installApp}
        onOpenProfile={() => router.push("/profile")}
        onOpenLogout={() => setShowLogoutConfirmModal(true)}
      />

      <TabletNavigation
        links={links}
        pathname={pathname}
        searchParams={searchParams}
        language={language}
        user={user}
        onOpenProfile={() => router.push("/profile")}
        onOpenDrawer={() => setMobileOpen(true)}
        onOpenLogout={() => setShowLogoutConfirmModal(true)}
      />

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
        onOpenProfile={() => router.push("/profile")}
        onOpenLogout={() => setShowLogoutConfirmModal(true)}
      />

      {/* Main Content Area */}
      <div className="flex flex-1 flex-col min-w-0">
        <NativeBridgeProvider
          user={user}
          theme={theme}
          onRefreshNotifications={() => fetchNotifications()}
        />
        {/* Top App Bar */}
        <header className="mobile-toolbar sticky top-0 z-[var(--z-header,20)] border-b border-border bg-background/95 dark:bg-[#111114]/95 backdrop-blur-xl pt-[var(--sat)]">
          <MobileHeader
            title={pageTitle}
            roleLabel={formatRoleBadge(role)}
            isRootHome={isRootHome}
            onBack={() => router.back()}
            onOpenDrawer={() => setMobileOpen(true)}
            unreadCount={unreadCount}
            onToggleNotifications={() => setShowNotifDropdown((v) => !v)}
            user={user}
            onOpenProfile={() => router.push("/profile")}
          />

          {/* Desktop / Tablet Toolbar (>= md) */}
          <div className="hidden md:flex h-14 w-full items-center justify-between px-4 lg:px-6">
            <div className="flex items-center gap-3 min-w-0">
              <button
                type="button"
                onClick={toggleSidebar}
                className="hidden lg:inline-flex text-muted-foreground hover:text-foreground rounded-lg p-1.5 hover:bg-accent transition-colors cursor-pointer"
                aria-label="Toggle Sidebar"
              >
                <Menu className="h-4.5 w-4.5" />
              </button>
              <div className="flex items-center gap-2 min-w-0">
                <img src="/wcm-logo.png" alt="WCM Logo" className="h-6 w-auto object-contain rounded-md shrink-0" />
                <h1 className="text-xs font-bold tracking-wide text-foreground truncate">
                  WCM Outreach Ministry Platform
                </h1>
              </div>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <select
                value={language}
                onChange={(e) => setLanguage(e.target.value as any)}
                aria-label="Language"
                className="rounded-lg border border-border bg-card px-2 py-1.5 text-xs font-semibold text-foreground hover:bg-accent transition-colors focus:outline-none cursor-pointer"
              >
                <option value="en">English</option>
                <option value="te">తెలుగు (Telugu)</option>
                <option value="hi">हिंदी (Hindi)</option>
              </select>

              <button
                type="button"
                onClick={toggleTheme}
                className="p-2 rounded-lg text-muted-foreground hover:bg-accent hover:text-foreground transition-colors cursor-pointer"
                aria-label="Toggle Theme"
              >
                {theme === "dark" ? (
                  <Sun className="h-4 w-4 text-amber-400" />
                ) : (
                  <Moon className="h-4 w-4 text-blue-600" />
                )}
              </button>

              <button
                type="button"
                onClick={() => setShowNotifDropdown((v) => !v)}
                className="relative p-2 rounded-lg text-muted-foreground hover:bg-accent hover:text-foreground transition-colors cursor-pointer"
                aria-label="Notifications"
              >
                <Bell className="h-4 w-4" />
                {unreadCount > 0 && (
                  <span className="absolute top-1.5 right-1.5 h-2 w-2 rounded-full bg-primary" />
                )}
              </button>

              <UserMenu
                open={showUserMenu}
                onToggle={() => setShowUserMenu((v) => !v)}
                onClose={() => setShowUserMenu(false)}
                user={user}
                language={language}
                onOpenProfile={() => router.push("/profile")}
                onOpenLogout={() => setShowLogoutConfirmModal(true)}
              />
            </div>
          </div>
        </header>

        <NotificationCenter
          open={showNotifDropdown}
          onClose={() => setShowNotifDropdown(false)}
          notifications={notifications}
          onMarkAsRead={markAsRead}
          onMarkAllAsRead={markAllAsRead}
        />

        {/* Predictable Scrolling Main Content (single bottom clearance, zero transform ancestor) */}
        <main className="app-content flex-1 p-2.5 sm:p-4 lg:p-5 max-w-[1440px] w-full mx-auto animate-slideUp pb-[calc(5rem+var(--sab))] md:pb-6 min-w-0">
          {children}
        </main>

        <footer className="hidden md:block py-4 border-t border-border text-center text-[11px] font-medium text-muted-foreground">
          &copy; {new Date().getFullYear()} WCM Outreach Platform. All rights reserved.
        </footer>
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
