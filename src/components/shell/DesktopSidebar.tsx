"use client";

import React from "react";
import Link from "next/link";
import { ChevronDown, ChevronRight, Download, LogOut } from "lucide-react";
import { type NavLinkItem, isLinkActive } from "./nav-config";
import { translate, formatRoleBadge } from "@/lib/translations";

interface DesktopSidebarProps {
  links: NavLinkItem[];
  pathname: string;
  searchParams: URLSearchParams | null;
  language: string;
  sidebarOpen: boolean;
  afterMeetingOpen: boolean;
  onToggleAfterMeeting: () => void;
  user: any;
  isStandalone: boolean;
  onInstallApp: () => void;
  onOpenProfile: () => void;
  onOpenLogout: () => void;
}

export function DesktopSidebar({
  links,
  pathname,
  searchParams,
  language,
  sidebarOpen,
  afterMeetingOpen,
  onToggleAfterMeeting,
  user,
  isStandalone,
  onInstallApp,
  onOpenProfile,
  onOpenLogout,
}: DesktopSidebarProps) {
  return (
    <aside
      aria-label="Desktop Sidebar Navigation"
      className={`hidden lg:flex shrink-0 flex-col justify-between border-r border-border bg-sidebar text-sidebar-foreground transition-all duration-200 h-dvh sticky top-0 ${
        sidebarOpen ? "w-64 p-4" : "w-[72px] p-2.5 items-center"
      }`}
    >
      <div className="space-y-4 w-full overflow-y-auto no-scrollbar">
        {/* Brand Header */}
        <div
          className={`flex items-center gap-3 px-1 pb-3 border-b border-border ${
            !sidebarOpen ? "justify-center" : ""
          }`}
        >
          <img
            src="/wcm-logo.png"
            alt="WCM Logo"
            className="h-9 w-auto object-contain rounded-lg shrink-0"
          />
          {sidebarOpen && (
            <div className="min-w-0">
              <span className="text-sm font-bold tracking-tight block leading-tight text-foreground truncate">
                WCM Outreach
              </span>
              <span className="text-[10px] font-medium text-muted-foreground tracking-wider uppercase block">
                Ministry Platform
              </span>
            </div>
          )}
        </div>

        {/* Links */}
        <nav className="space-y-1">
          {links.map((link) => {
            const Icon = link.icon;

            if (link.subItems) {
              const isParentActive = link.subItems.some((sub) =>
                isLinkActive(sub.href, pathname, searchParams)
              );
              return (
                <div key={link.name} className="space-y-1">
                  <button
                    type="button"
                    onClick={onToggleAfterMeeting}
                    className={`flex w-full items-center justify-between gap-2.5 rounded-xl px-3 py-2.5 text-xs font-medium transition-colors cursor-pointer ${
                      isParentActive
                        ? "bg-primary/10 text-primary dark:bg-primary/15 font-semibold"
                        : "text-muted-foreground hover:bg-accent/60 hover:text-foreground"
                    } ${!sidebarOpen ? "justify-center px-0" : ""}`}
                    title={!sidebarOpen ? translate(link.name, language as any) : undefined}
                  >
                    <div className="flex items-center gap-2.5">
                      <Icon
                        className={`h-4 w-4 shrink-0 ${
                          isParentActive ? "text-primary" : "text-muted-foreground"
                        }`}
                      />
                      {sidebarOpen && (
                        <span className="truncate">{translate(link.name, language as any)}</span>
                      )}
                    </div>
                    {sidebarOpen &&
                      (afterMeetingOpen ? (
                        <ChevronDown className="h-3.5 w-3.5 text-muted-foreground" />
                      ) : (
                        <ChevronRight className="h-3.5 w-3.5 text-muted-foreground" />
                      ))}
                  </button>

                  {sidebarOpen && afterMeetingOpen && (
                    <div className="pl-3 space-y-1 pt-0.5 border-l border-border ml-4">
                      {link.subItems.map((sub) => {
                        const subActive = isLinkActive(sub.href, pathname, searchParams);
                        const SubIcon = sub.icon;
                        return (
                          <Link
                            key={sub.name}
                            href={sub.href}
                            prefetch={true}
                            className={`flex items-center gap-2 rounded-lg px-2.5 py-2 text-[11px] font-medium transition-colors ${
                              subActive
                                ? "bg-primary/10 text-primary dark:bg-primary/15 font-semibold"
                                : "text-muted-foreground hover:text-foreground hover:bg-accent/60"
                            }`}
                          >
                            <SubIcon
                              className={`h-3.5 w-3.5 ${
                                subActive ? "text-primary" : "text-muted-foreground"
                              }`}
                            />
                            <span className="truncate">{translate(sub.name, language as any)}</span>
                          </Link>
                        );
                      })}
                    </div>
                  )}
                </div>
              );
            }

            const active = isLinkActive(link.href, pathname, searchParams);
            return (
              <div key={link.name} className="space-y-1">
                {sidebarOpen && link.sectionHeader && (
                  <div className="pt-3 pb-1 px-3 first:pt-0">
                    <p className="text-[10px] font-bold tracking-wider text-muted-foreground/70 uppercase">
                      {translate(link.sectionHeader, language as any)}
                    </p>
                  </div>
                )}
                <Link
                  href={link.href}
                  prefetch={true}
                  title={!sidebarOpen ? translate(link.name, language as any) : undefined}
                  className={`flex items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-medium tracking-wide transition-colors ${
                    active
                      ? "bg-primary/10 text-primary dark:bg-primary/15 font-semibold"
                      : "text-muted-foreground hover:bg-accent/60 hover:text-foreground"
                  } ${!sidebarOpen ? "justify-center px-0 py-2.5" : ""}`}
                >
                  <Icon
                    className={`h-4 w-4 shrink-0 ${
                      active ? "text-primary" : "text-muted-foreground"
                    }`}
                  />
                  {sidebarOpen && (
                    <>
                      <span className="truncate">{translate(link.name, language as any)}</span>
                      {link.badge && (
                        <span className="ml-auto text-[9px] font-bold uppercase tracking-wider px-1.5 py-0.5 rounded-md bg-primary/10 text-primary border border-primary/20 shrink-0">
                          {link.badge}
                        </span>
                      )}
                    </>
                  )}
                </Link>
              </div>
            );
          })}
        </nav>
      </div>

      {/* Bottom User & Actions */}
      <div className="pt-3 border-t border-border space-y-2 w-full">
        {sidebarOpen ? (
          <button
            type="button"
            onClick={onOpenProfile}
            className="w-full p-2.5 rounded-xl bg-accent/40 hover:bg-accent/70 border border-border/80 flex items-center gap-2.5 text-left transition-colors cursor-pointer"
          >
            {user?.image ? (
              <img
                src={user.image}
                alt={user.username || "Avatar"}
                className="h-8 w-8 rounded-lg object-cover border border-border shrink-0"
              />
            ) : (
              <div className="h-8 w-8 rounded-lg flex items-center justify-center font-bold text-xs uppercase shrink-0 bg-primary text-primary-foreground">
                {user?.username?.[0]?.toUpperCase() || "U"}
              </div>
            )}
            <div className="flex-1 min-w-0">
              <p className="text-xs font-semibold text-foreground truncate">
                {user?.name || user?.username}
              </p>
              <p className="text-[10px] text-muted-foreground truncate">
                {formatRoleBadge(user?.role || "COORDINATOR")}
              </p>
            </div>
            <ChevronRight className="h-3.5 w-3.5 text-muted-foreground shrink-0" />
          </button>
        ) : (
          <button
            type="button"
            onClick={onOpenProfile}
            title="Profile"
            className="mx-auto h-10 w-10 rounded-xl overflow-hidden border border-border flex items-center justify-center cursor-pointer"
          >
            {user?.image ? (
              <img src={user.image} alt="Avatar" className="h-full w-full object-cover" />
            ) : (
              <div className="h-full w-full flex items-center justify-center font-bold text-xs uppercase bg-primary text-primary-foreground">
                {user?.username?.[0]?.toUpperCase() || "U"}
              </div>
            )}
          </button>
        )}

        {!isStandalone && sidebarOpen && (
          <button
            type="button"
            onClick={onInstallApp}
            className="flex w-full items-center justify-center gap-2 rounded-xl bg-primary hover:bg-primary-hover text-primary-foreground px-3 py-2 text-xs font-semibold cursor-pointer transition-colors"
          >
            <Download className="h-3.5 w-3.5" />
            <span>Download App</span>
          </button>
        )}

        <button
          type="button"
          onClick={onOpenLogout}
          title={!sidebarOpen ? translate("Logout", language as any) : undefined}
          className={`flex w-full items-center justify-center gap-2 rounded-xl bg-red-500/10 hover:bg-red-500 text-red-600 dark:text-red-400 hover:text-white px-3 py-2 text-xs font-semibold border border-red-500/20 cursor-pointer transition-colors ${
            !sidebarOpen ? "px-0 h-10" : ""
          }`}
        >
          <LogOut className="h-4 w-4" />
          {sidebarOpen && <span>{translate("Logout", language as any)}</span>}
        </button>
      </div>
    </aside>
  );
}
