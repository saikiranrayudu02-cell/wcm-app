"use client";

import React from "react";
import { ChevronDown, LogOut, User as UserIcon } from "lucide-react";
import { translate } from "@/lib/translations";

interface UserMenuProps {
  open: boolean;
  onToggle: () => void;
  onClose: () => void;
  user: any;
  language: string;
  onOpenProfile: () => void;
  onOpenLogout: () => void;
}

export function UserMenu({
  open,
  onToggle,
  onClose,
  user,
  language,
  onOpenProfile,
  onOpenLogout,
}: UserMenuProps) {
  return (
    <div className="relative">
      <button
        type="button"
        onClick={onToggle}
        className="flex items-center gap-2 rounded-xl px-2 py-1.5 hover:bg-accent transition-colors cursor-pointer"
        aria-label="User Menu"
      >
        {user?.image ? (
          <img
            src={user.image}
            alt={user.username || "Avatar"}
            className="h-7 w-7 rounded-lg object-cover border border-border"
          />
        ) : (
          <div className="h-7 w-7 rounded-lg flex items-center justify-center font-bold text-xs uppercase bg-primary text-primary-foreground">
            {user?.username?.[0]?.toUpperCase() || "U"}
          </div>
        )}
        <span className="text-xs font-semibold text-foreground max-w-28 truncate hidden lg:inline">
          {user?.name || user?.username}
        </span>
        <ChevronDown className="h-3.5 w-3.5 text-muted-foreground" />
      </button>

      {open && (
        <>
          <div className="fixed inset-0 z-40" onClick={onClose} aria-hidden="true" />
          <div className="absolute right-0 mt-2 z-[var(--z-popover,50)] w-56 rounded-2xl border border-border bg-popover text-popover-foreground shadow-xl p-2 text-left">
            <div className="px-3 py-2 border-b border-border/60 mb-1">
              <p className="text-xs font-semibold text-foreground truncate">{user?.name || user?.username}</p>
              <p className="text-[11px] text-muted-foreground truncate">@{user?.username}</p>
            </div>
            <button
              type="button"
              onClick={() => {
                onClose();
                onOpenProfile();
              }}
              className="w-full h-10 px-3 rounded-xl flex items-center gap-2.5 text-xs font-medium text-foreground hover:bg-accent transition-colors cursor-pointer"
            >
              <UserIcon className="h-4 w-4 text-primary" />
              <span>{translate("My Profile", language as any) || "My Profile"}</span>
            </button>
            <button
              type="button"
              onClick={() => {
                onClose();
                onOpenLogout();
              }}
              className="w-full h-10 px-3 rounded-xl flex items-center gap-2.5 text-xs font-medium text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/30 transition-colors cursor-pointer"
            >
              <LogOut className="h-4 w-4" />
              <span>{translate("Logout", language as any) || "Sign Out"}</span>
            </button>
          </div>
        </>
      )}
    </div>
  );
}
