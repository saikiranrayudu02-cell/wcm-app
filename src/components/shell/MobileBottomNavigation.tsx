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
      className="mobile-tabbar fixed inset-x-0 bottom-0 z-[var(--z-nav,30)] md:hidden select-none"
      aria-label="Mobile Bottom Navigation"
    >
      <div className="grid grid-cols-5 h-16 items-stretch px-1">
        {tabs.map((tab) => {
          const Icon = tab.icon;
          const active = tab.isMore
            ? drawerOpen
            : isLinkActive(tab.href, pathname, searchParams);

          const itemClass = "flex min-w-0 flex-col items-center justify-center gap-1 rounded-2xl native-press " +
            (active ? "text-primary" : "text-muted-foreground");

          const tabContent = (
            <>
              <span className={`relative grid h-8 w-14 max-w-full place-items-center rounded-full transition-colors ${active ? "bg-primary/12" : ""}`}>
                <Icon className="size-[22px]" strokeWidth={active ? 2.35 : 1.85} />
                {tab.badge && (
                  <span className="absolute -top-0.5 right-0 rounded-full bg-primary px-1 text-[9px] font-bold leading-[14px] text-primary-foreground">
                    {tab.badge}
                  </span>
                )}
              </span>
              <span className={`max-w-full text-[clamp(10px,2.85vw,12px)] leading-tight tracking-tight ${active ? "font-bold" : "font-medium"}`}>
                {tab.name}
              </span>
            </>
          );

          return tab.isMore ? (
            <button key={tab.name} type="button" onClick={onOpenDrawer}
              aria-expanded={drawerOpen} className={itemClass}>
              {tabContent}
            </button>
          ) : (
            <Link key={tab.name} href={tab.href || "/"} prefetch={true}
              aria-current={active ? "page" : undefined} className={itemClass}>
              {tabContent}
            </Link>
          );
        })}
      </div>
    </nav>
  );
}
