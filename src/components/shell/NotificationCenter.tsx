"use client";

import React, { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { Bell, CheckCheck, ExternalLink, Search } from "lucide-react";
import { AppBottomSheet } from "@/components/ui/app-primitives";
import { resolveNotificationRoute } from "@/lib/notifications/notification-events";
import { useUIStore } from "@/store/ui-store";

interface NotificationCenterProps {
  open: boolean;
  onClose: () => void;
  notifications: any[];
  onMarkAsRead: (id: string) => void;
  onMarkAllAsRead: () => void;
}

const CATEGORIES = [
  { id: "ALL", label: "All" },
  { id: "UNREAD", label: "Unread" },
  { id: "ASSIGNMENTS", label: "Assignments" },
  { id: "APPROVALS", label: "Approvals" },
  { id: "MESSAGES", label: "Messages" },
  { id: "REMINDERS", label: "Reminders" },
  { id: "OPERATIONS", label: "Operations" },
] as const;

function formatRelativeTime(iso: string): string {
  const d = new Date(iso);
  const diffSec = Math.floor((Date.now() - d.getTime()) / 1000);
  if (diffSec < 60) return "Just now";
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `${diffMin}m ago`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${diffHr}h ago`;
  return d.toLocaleDateString([], { month: "short", day: "numeric" });
}

function getDateGroupLabel(iso: string): string {
  const d = new Date(iso);
  const now = new Date();
  const todayStr = now.toDateString();
  const yestStr = new Date(now.getTime() - 86_400_000).toDateString();
  if (d.toDateString() === todayStr) return "Today";
  if (d.toDateString() === yestStr) return "Yesterday";
  return "Earlier";
}

export function NotificationCenter({
  open,
  onClose,
  notifications,
  onMarkAsRead,
  onMarkAllAsRead,
}: NotificationCenterProps) {
  const router = useRouter();
  const { user } = useUIStore();
  const [activeCategory, setActiveCategory] = useState<string>("ALL");
  const [search, setSearch] = useState("");

  const unreadCount = notifications.filter((n) => !n.read).length;

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return notifications.filter((n) => {
      if (activeCategory === "UNREAD" && n.read) return false;
      if (
        activeCategory !== "ALL" &&
        activeCategory !== "UNREAD" &&
        (n.category || "MESSAGES").toUpperCase() !== activeCategory
      ) {
        return false;
      }
      if (q) {
        const hay = `${n.title || ""} ${n.message || ""} ${n.meetingReferenceId || ""}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [notifications, activeCategory, search]);

  const grouped = useMemo(() => {
    const groups: { label: string; items: any[] }[] = [];
    const map = new Map<string, any[]>();
    for (const item of filtered) {
      const lbl = getDateGroupLabel(item.createdAt);
      if (!map.has(lbl)) {
        const arr: any[] = [];
        map.set(lbl, arr);
        groups.push({ label: lbl, items: arr });
      }
      map.get(lbl)!.push(item);
    }
    return groups;
  }, [filtered]);

  const handleOpenItem = (n: any) => {
    if (!n.read) {
      onMarkAsRead(n.id);
    }
    fetch(`/api/notifications/${n.id}/open`, { method: "POST" }).catch(() => {});
    const route = resolveNotificationRoute({
      role: user?.role,
      targetUrl: n.targetUrl,
      eventType: n.eventType,
      meetingId: n.meetingId,
      formType: n.formType,
    });
    if (route && route !== "/login") {
      onClose();
      router.push(route);
    }
  };

  const listContent = (
    <div className="space-y-3">
      {/* Search & Category Pills */}
      <div className="space-y-2">
        <div className="relative">
          <Search className="h-3.5 w-3.5 text-muted-foreground absolute left-2.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search notifications..."
            className="w-full h-8 pl-8 pr-3 rounded-lg border border-border bg-background text-xs text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-1 focus:ring-primary"
          />
        </div>
        <div className="flex items-center gap-1 overflow-x-auto pb-1 no-scrollbar">
          {CATEGORIES.map((c) => {
            const active = activeCategory === c.id;
            return (
              <button
                key={c.id}
                type="button"
                onClick={() => setActiveCategory(c.id)}
                className={`shrink-0 px-2.5 py-1 rounded-md text-[11px] font-semibold transition-colors cursor-pointer ${
                  active
                    ? "bg-[#173B70] text-white dark:bg-[#B99A60] dark:text-[#101F33]"
                    : "bg-muted/70 text-muted-foreground hover:text-foreground"
                }`}
              >
                {c.label}
              </button>
            );
          })}
        </div>
      </div>

      {filtered.length === 0 ? (
        <div className="py-10 text-center text-xs text-muted-foreground font-medium">
          No notifications match this filter
        </div>
      ) : (
        <div className="space-y-3 max-h-[55vh] overflow-y-auto pr-0.5">
          {grouped.map((g) => (
            <div key={g.label} className="space-y-1">
              <p className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground px-1">
                {g.label}
              </p>
              <div className="divide-y divide-border/50 space-y-1">
                {g.items.map((n) => (
                  <div
                    key={n.id}
                    role="button"
                    tabIndex={0}
                    onClick={() => handleOpenItem(n)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter" || e.key === " ") {
                        e.preventDefault();
                        handleOpenItem(n);
                      }
                    }}
                    className={`py-2.5 px-2.5 flex flex-col gap-1 rounded-xl transition-colors cursor-pointer text-left ${
                      n.read
                        ? "hover:bg-accent/60"
                        : "bg-primary/5 hover:bg-primary/10 border-l-2 border-primary"
                    }`}
                  >
                    <div className="flex justify-between items-start gap-2">
                      <span
                        className={`text-xs font-semibold ${
                          !n.read ? "text-[#173B70] dark:text-[#E8D5AE]" : "text-foreground"
                        }`}
                      >
                        {n.title}
                      </span>
                      <span className="text-[10px] text-muted-foreground font-mono whitespace-nowrap">
                        {formatRelativeTime(n.createdAt)}
                      </span>
                    </div>
                    <p className="text-xs text-muted-foreground line-clamp-3">{n.message}</p>
                    <div className="flex items-center justify-between text-[10px] text-muted-foreground/80 font-medium pt-0.5">
                      <span>From: {n.sender?.username || "System"}</span>
                      <span className="inline-flex items-center gap-0.5 text-[#173B70] dark:text-[#E8D5AE]">
                        Open <ExternalLink className="h-2.5 w-2.5" />
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );

  return (
    <>
      {/* Mobile & Narrow Tablet (< 768px) */}
      <div className="md:hidden">
        <AppBottomSheet
          open={open}
          onClose={onClose}
          title={`Notifications (${unreadCount} unread)`}
          footer={
            unreadCount > 0 ? (
              <button
                type="button"
                onClick={onMarkAllAsRead}
                className="w-full h-11 rounded-xl border border-border bg-background hover:bg-accent text-xs font-semibold text-primary inline-flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <CheckCheck className="h-4 w-4" />
                <span>Mark all as read</span>
              </button>
            ) : undefined
          }
        >
          {listContent}
        </AppBottomSheet>
      </div>

      {/* Desktop / Tablet (>= 768px) Popover */}
      {open && (
        <div className="hidden md:block">
          <div className="fixed inset-0 z-40" onClick={onClose} aria-hidden="true" />
          <div
            role="dialog"
            aria-label="Notifications"
            className="fixed right-6 top-14 z-[var(--z-popover,50)] w-[420px] rounded-2xl border border-border bg-popover text-popover-foreground shadow-2xl p-4 text-left"
          >
            <div className="flex items-center justify-between border-b border-border pb-3 mb-3">
              <div className="flex items-center gap-2">
                <Bell className="h-4 w-4 text-primary" />
                <span className="text-xs font-bold text-foreground">
                  Notifications ({unreadCount} unread)
                </span>
              </div>
              {unreadCount > 0 && (
                <button
                  type="button"
                  onClick={onMarkAllAsRead}
                  className="text-[11px] font-semibold text-primary hover:text-primary-hover flex items-center gap-1 cursor-pointer"
                >
                  <CheckCheck className="h-3.5 w-3.5" />
                  <span>Mark all read</span>
                </button>
              )}
            </div>
            {listContent}
          </div>
        </div>
      )}
    </>
  );
}
