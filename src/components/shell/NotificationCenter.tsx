"use client";

import React from "react";
import { Bell, CheckCheck } from "lucide-react";
import { AppBottomSheet } from "@/components/ui/app-primitives";

interface NotificationCenterProps {
  open: boolean;
  onClose: () => void;
  notifications: any[];
  onMarkAsRead: (id: string) => void;
  onMarkAllAsRead: () => void;
}

/**
 * Unified NotificationCenter:
 * - Mobile (< 768px / md:hidden): Portaled AppBottomSheet so 320px-767px all work seamlessly.
 * - Desktop/Tablet (>= 768px): Header popover dropdown.
 */
export function NotificationCenter({
  open,
  onClose,
  notifications,
  onMarkAsRead,
  onMarkAllAsRead,
}: NotificationCenterProps) {
  const unreadCount = notifications.filter((n) => !n.read).length;

  const listContent =
    notifications.length === 0 ? (
      <div className="py-10 text-center text-xs text-muted-foreground font-medium">
        No notifications
      </div>
    ) : (
      <div className="divide-y divide-border/50 space-y-1">
        {notifications.map((n) => (
          <div
            key={n.id}
            role="button"
            tabIndex={0}
            onClick={() => {
              if (!n.read) onMarkAsRead(n.id);
            }}
            onKeyDown={(e) => {
              if ((e.key === "Enter" || e.key === " ") && !n.read) {
                e.preventDefault();
                onMarkAsRead(n.id);
              }
            }}
            className={`py-2.5 px-2.5 flex flex-col gap-1 rounded-xl transition-colors cursor-pointer text-left ${
              n.read
                ? "hover:bg-accent/60"
                : "bg-primary/5 hover:bg-primary/10 border-l-2 border-primary"
            }`}
          >
            <div className="flex justify-between items-start gap-2">
              <span className={`text-xs font-semibold ${!n.read ? "text-primary" : "text-foreground"}`}>
                {n.title}
              </span>
              <span className="text-[10px] text-muted-foreground font-mono whitespace-nowrap">
                {new Date(n.createdAt).toLocaleDateString([], { month: "short", day: "numeric" })}
              </span>
            </div>
            <p className="text-xs text-muted-foreground line-clamp-3">{n.message}</p>
            <span className="text-[10px] text-muted-foreground/80 font-medium">
              From: {n.sender?.username || "Admin"}
            </span>
          </div>
        ))}
      </div>
    );

  return (
    <>
      {/* Mobile & Narrow Tablet (< 768px) — matches md:hidden MobileHeader */}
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
            className="fixed right-6 top-14 z-[var(--z-popover,50)] w-96 rounded-2xl border border-border bg-popover text-popover-foreground shadow-2xl p-4 text-left"
          >
            <div className="flex items-center justify-between border-b border-border pb-3 mb-2">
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
            <div className="max-h-80 overflow-y-auto pr-1">{listContent}</div>
          </div>
        </div>
      )}
    </>
  );
}
