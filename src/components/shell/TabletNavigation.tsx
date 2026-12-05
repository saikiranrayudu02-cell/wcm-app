"use client";

import React from "react";
import Link from "next/link";
import { LogOut, MoreHorizontal } from "lucide-react";
import { type NavLinkItem, isLinkActive } from "./nav-config";
import { translate } from "@/lib/translations";

interface TabletNavigationProps {
  links: NavLinkItem[];
  pathname: string;
  searchParams: URLSearchParams | null;
  language: string;
  user: any;
  onOpenProfile: () => void;
  onOpenDrawer: () => void;
  onOpenLogout: () => void;
}

/**
 * Dedicated 72px collapsed icon rail for tablet viewports (768px - 1023px).
 */
export function TabletNavigation({
  links,
  pathname,
  searchParams,
  language,
  user,
  onOpenProfile,
  onOpenDrawer,
  onOpenLogout,
}: TabletNavigationProps) {
  return (
    <aside
      aria-label="Tablet Navigation Rail"
      className="hidden md:flex lg:hidden w-[72px] shrink-0 flex-col justify-between border-r border-border bg-sidebar text-sidebar-foreground py-3 px-2 h-dvh sticky top-0"
    >
      <div className="space-y-3 flex flex-col items-center overflow-y-auto no-scrollbar">
        <Link href={links[0]?.href || "/"} className="p-1.5 rounded-xl hover:bg-accent transition-colors">
          <img src="/wcm-logo.png" alt="WCM Logo" className="h-9 w-9 object-contain rounded-lg" />
        </Link>

        <nav className="flex flex-col items-center gap-1.5 w-full">
          {links.map((link) => {
            const Icon = link.icon;
            const active = link.subItems
              ? link.subItems.some((s) => isLinkActive(s.href, pathname, searchParams))
              : isLinkActive(link.href, pathname, searchParams);
            return (
              <Link
                key={link.name}
                href={link.href}
                prefetch={true}
                title={translate(link.name, language as any)}
                aria-label={translate(link.name, language as any)}
                className={`h-11 w-11 rounded-xl flex items-center justify-center transition-colors ${
                  active
                    ? "bg-primary/10 text-primary dark:bg-primary/15"
                    : "text-muted-foreground hover:bg-accent/60 hover:text-foreground"
                }`}
              >
                <Icon className="h-5 w-5" />
              </Link>
            );
          })}
          <button
            type="button"
            onClick={onOpenDrawer}
            title="Full Menu"
            aria-label="Full Menu"
            className="h-11 w-11 rounded-xl flex items-center justify-center text-muted-foreground hover:bg-accent/60 hover:text-foreground transition-colors cursor-pointer"
          >
            <MoreHorizontal className="h-5 w-5" />
          </button>
        </nav>
      </div>

      <div className="flex flex-col items-center gap-2 pt-3 border-t border-border">
        <button
          type="button"
          onClick={onOpenProfile}
          title={user?.name || user?.username || "Profile"}
          aria-label="Profile"
          className="h-10 w-10 rounded-xl overflow-hidden border border-border cursor-pointer"
        >
          {user?.image ? (
            <img src={user.image} alt={user.username || "Avatar"} className="h-full w-full object-cover" />
          ) : (
            <div className="h-full w-full flex items-center justify-center font-bold text-xs uppercase bg-primary text-primary-foreground">
              {user?.username?.[0]?.toUpperCase() || "U"}
            </div>
          )}
        </button>

        <button
          type="button"
          onClick={onOpenLogout}
          title={translate("Logout", language as any)}
          aria-label="Logout"
          className="h-11 w-11 rounded-xl flex items-center justify-center text-red-500 hover:bg-red-500/10 transition-colors cursor-pointer"
        >
          <LogOut className="h-4.5 w-4.5" />
        </button>
      </div>
    </aside>
  );
}
