"use client";

import React from "react";
import Link from "next/link";
import { type BottomTabItem, isLinkActive } from "./nav-config";

interface MobileBottomNavigationProps {
  tabs: BottomTabItem[];
  pathname: string;
  searchParams: URLSearchParams | null;
  drawerOpen: boolean;
  onOpenDrawer: () => void;
}

export function MobileBottomNavigation({
  tabs,
  pathname,
  searchParams,
  drawerOpen,
  onOpenDrawer,
}: MobileBottomNavigationProps) {
  return (
    <nav
      className="fixed bottom-0 left-0 right-0 z-[var(--z-nav,30)] md:hidden bg-background/95 dark:bg-[#111114]/95 backdrop-blur-xl border-t border-border shadow-[0_-4px_24px_rgba(0,0,0,0.06)] dark:shadow-[0_-4px_24px_rgba(0,0,0,0.5)] select-none"
      aria-label="Mobile Bottom Navigation"
    >
      <div className="grid grid-cols-5 h-16 items-center px-1 pb-[var(--sab)]">
        {tabs.map((tab) => {
          const Icon = tab.icon;
          const active = tab.isMore
            ? drawerOpen
            : isLinkActive(tab.href, pathname, searchParams);

          const tabContent = (
            <>
              <div className="relative">
                <Icon
                  className={`h-5 w-5 transition-transform duration-150 ${
                    active ? "scale-110" : ""
                  }`}
                />
                {tab.badge && (
                  <span className="absolute -top-1 -right-2 px-1 py-0.2 text-[8px] font-black rounded-full bg-primary text-white leading-none">
                    {tab.badge}
                  </span>
                )}
              </div>
              <span
                className={`text-[10px] tracking-tight leading-none truncate max-w-full ${
                  active ? "font-bold text-foreground" : "font-medium"
                }`}
              >
                {tab.name}
              </span>
              <span
                className={`h-1 w-1 rounded-full mt-0.5 ${
                  active ? "bg-primary" : "bg-transparent"
                }`}
              />
            </>
          );

          if (tab.isMore) {
            return (
              <button
                key={tab.name}
                type="button"
                onClick={onOpenDrawer}
                className={`min-h-11 flex flex-col items-center justify-center gap-0.5 py-1 px-1 rounded-xl transition-colors cursor-pointer select-none active:scale-95 ${
                  active
                    ? "text-primary font-bold"
                    : "text-muted-foreground hover:text-foreground"
                }`}
              >
                {tabContent}
              </button>
            );
          }

          return (
            <Link
              key={tab.name}
              href={tab.href || "/"}
              prefetch={true}
              className={`min-h-11 flex flex-col items-center justify-center gap-0.5 py-1 px-1 rounded-xl transition-colors cursor-pointer select-none active:scale-95 ${
                active
                  ? "text-primary font-bold"
                  : "text-muted-foreground hover:text-foreground"
              }`}
            >
              {tabContent}
            </Link>
          );
        })}
      </div>
    </nav>
  );
}
