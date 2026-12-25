"use client";

import React from "react";
import { ChevronLeft, Bell, Menu } from "lucide-react";

interface MobileHeaderProps {
  title: string;
  roleLabel: string;
  isRootHome: boolean;
  onBack: () => void;
  onOpenDrawer: () => void;
  unreadCount: number;
  onToggleNotifications: () => void;
  user: any;
  onOpenProfile: () => void;
}

export function MobileHeader({
  title,
  roleLabel,
  isRootHome,
  onBack,
  onOpenDrawer,
  unreadCount,
  onToggleNotifications,
  user,
  onOpenProfile,
}: MobileHeaderProps) {
  return (
    <div className="md:hidden flex h-15 w-full items-center justify-between gap-2 px-3">
      {/* Left: Back or Drawer Trigger + Title */}
      <div className="flex items-center gap-2 min-w-0 flex-1">
        {!isRootHome ? (
          <button
            type="button"
            onClick={onBack}
            aria-label="Go Back"
            className="h-11 w-11 -ml-1.5 rounded-full flex items-center justify-center text-muted-foreground hover:text-foreground hover:bg-accent active:scale-95 transition-colors cursor-pointer shrink-0"
          >
            <ChevronLeft className="size-6" />
          </button>
        ) : (
          <button
            type="button"
            onClick={onOpenDrawer}
            aria-label="Open Navigation Menu"
            className="h-11 w-11 -ml-1.5 rounded-full flex items-center justify-center text-foreground hover:bg-accent active:scale-95 transition-colors cursor-pointer shrink-0"
          >
            <Menu className="size-6" />
          </button>
        )}

        <img
          src="/wcm-logo.png"
          alt="WCM Logo"
          className="hidden min-[370px]:block size-8 rounded-full object-contain border border-border/60 shrink-0"
        />

        <div className="min-w-0 flex-1">
          <h1 className="text-[16px] tracking-tight font-semibold text-foreground leading-tight truncate">
            {title}
          </h1>
          <p className="mt-0.5 text-[12px] font-medium text-muted-foreground leading-tight truncate">
            {roleLabel}
          </p>
        </div>
      </div>

      {/* Right: Notification & Profile Controls (44px touch targets) */}
      <div className="flex items-center gap-1 shrink-0">
        <button
          type="button"
          onClick={onToggleNotifications}
          aria-label="Notifications"
          className="relative h-11 w-11 rounded-full flex items-center justify-center text-muted-foreground hover:text-foreground hover:bg-accent active:scale-95 transition-colors cursor-pointer"
        >
          <Bell className="size-[22px]" />
          {unreadCount > 0 && (
            <span className="absolute top-2.5 right-2.5 h-2 w-2 rounded-full bg-primary ring-2 ring-background" />
          )}
        </button>

        <button
          type="button"
          onClick={onOpenProfile}
          aria-label="Profile"
          className="h-11 w-11 rounded-full flex items-center justify-center active:scale-95 transition-transform cursor-pointer"
        >
          {user?.image ? (
            <img
              src={user.image}
              alt={user.username || "Profile"}
              className="size-9 rounded-full ring-2 ring-primary/15 ring-offset-2 ring-offset-card object-cover border border-border"
            />
          ) : (
            <div className="size-9 rounded-full ring-2 ring-primary/15 ring-offset-2 ring-offset-card flex items-center justify-center font-bold text-xs uppercase bg-primary text-primary-foreground">
              {user?.username?.[0]?.toUpperCase() || "U"}
            </div>
          )}
        </button>
      </div>
    </div>
  );
}
