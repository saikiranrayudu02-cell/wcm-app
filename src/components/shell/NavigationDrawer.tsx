"use client";

import React, { useEffect, useRef } from "react";
import { createPortal } from "react-dom";
import Link from "next/link";
import { ChevronDown, ChevronRight, Download, Globe, LogOut, Moon, Sun, X } from "lucide-react";
import { type NavLinkItem, isLinkActive } from "./nav-config";
import { translate } from "@/lib/translations";
import { RoleBadge } from "@/components/role-badge";

interface NavigationDrawerProps {
  open: boolean;
  onClose: () => void;
  links: NavLinkItem[];
  pathname: string;
  searchParams: URLSearchParams | null;
  language: string;
  onCycleLanguage: () => void;
  theme: string;
  onToggleTheme: () => void;
  afterMeetingOpen: boolean;
  onToggleAfterMeeting: () => void;
  user: any;
  isStandalone: boolean;
  onInstallApp: () => void;
  onOpenProfile: () => void;
  onOpenLogout: () => void;
}

export function NavigationDrawer({
  open,
  onClose,
  links,
  pathname,
  searchParams,
  language,
  onCycleLanguage,
  theme,
  onToggleTheme,
  afterMeetingOpen,
  onToggleAfterMeeting,
  user,
  isStandalone,
  onInstallApp,
  onOpenProfile,
  onOpenLogout,
}: NavigationDrawerProps) {
  const drawerRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    if (!open) return;
    const prevFocus = document.activeElement as HTMLElement | null;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    requestAnimationFrame(() => drawerRef.current?.focus());

    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("keydown", onKey);
      document.body.style.overflow = prevOverflow;
      if (prevFocus && typeof prevFocus.focus === "function") prevFocus.focus();
    };
  }, [open, onClose]);

  if (!open || typeof document === "undefined") return null;

  return createPortal(
    <div className="fixed inset-0 z-[var(--z-drawer,60)] flex">
      <div
        className="fixed inset-0 bg-black/60 backdrop-blur-xs"
        onClick={onClose}
        aria-hidden="true"
      />
      <aside
        ref={drawerRef}
        tabIndex={-1}
        role="dialog"
        aria-modal="true"
        aria-label="Navigation Menu"
        className="mobile-drawer relative z-10 flex w-72 max-w-[85vw] flex-col justify-between bg-sidebar text-sidebar-foreground p-4 shadow-2xl h-dvh border-r border-border pb-[max(1rem,var(--sab))] focus:outline-none"
      >
        <div className="space-y-4 overflow-y-auto overscroll-contain pr-1 no-scrollbar">
          {/* Header */}
          <div className="flex items-center justify-between border-b border-border pb-3">
            <div className="flex items-center gap-2.5">
              <img src="/wcm-logo.png" alt="WCM Logo" className="h-8 w-auto object-contain rounded-lg" />
              <div className="text-left">
                <span className="text-sm font-bold tracking-tight text-foreground block leading-tight">
                  WCM Outreach
                </span>
                <span className="text-[10px] font-medium text-muted-foreground tracking-wider uppercase block">
                  Ministry Menu
                </span>
              </div>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close Navigation Menu"
              className="h-11 w-11 -mr-2 rounded-xl flex items-center justify-center text-muted-foreground hover:text-foreground hover:bg-accent cursor-pointer"
            >
              <X className="h-5 w-5" />
            </button>
          </div>

          {/* Secondary Settings Row (Language + Theme) */}
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={onCycleLanguage}
              className="h-10 px-3 rounded-xl border border-border bg-card hover:bg-accent text-xs font-semibold text-foreground inline-flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <Globe className="h-3.5 w-3.5 text-primary" />
              <span>{language === "en" ? "English" : language === "te" ? "తెలుగు" : "हिंदी"}</span>
            </button>
            <button
              type="button"
              onClick={onToggleTheme}
              className="h-10 px-3 rounded-xl border border-border bg-card hover:bg-accent text-xs font-semibold text-foreground inline-flex items-center justify-center gap-1.5 cursor-pointer"
            >
              {theme === "dark" ? (
                <>
                  <Sun className="h-3.5 w-3.5 text-amber-400" />
                  <span>Light</span>
                </>
              ) : (
                <>
                  <Moon className="h-3.5 w-3.5 text-blue-600" />
                  <span>Dark</span>
                </>
              )}
            </button>
          </div>

          {/* Navigation Links */}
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
                      className={`flex w-full items-center justify-between gap-2.5 rounded-xl px-3 min-h-11 text-xs font-medium transition-colors cursor-pointer ${
                        isParentActive
                          ? "bg-primary/10 text-primary dark:bg-primary/15 font-semibold"
                          : "text-muted-foreground hover:bg-accent/60 hover:text-foreground"
                      }`}
                    >
                      <div className="flex items-center gap-2.5">
                        <Icon className={`h-4 w-4 shrink-0 ${isParentActive ? "text-primary" : "text-muted-foreground"}`} />
                        <span>{translate(link.name, language as any)}</span>
                      </div>
                      {afterMeetingOpen ? (
                        <ChevronDown className="h-3.5 w-3.5 text-muted-foreground" />
                      ) : (
                        <ChevronRight className="h-3.5 w-3.5 text-muted-foreground" />
                      )}
                    </button>
                    {afterMeetingOpen && (
                      <div className="pl-3 space-y-1 pt-0.5 border-l border-border ml-4">
                        {link.subItems.map((sub) => {
                          const subActive = isLinkActive(sub.href, pathname, searchParams);
                          const SubIcon = sub.icon;
                          return (
                            <Link
                              key={sub.name}
                              href={sub.href}
                              prefetch={true}
                              onClick={onClose}
                              className={`flex items-center gap-2 rounded-lg px-2.5 min-h-10 text-xs font-medium transition-colors ${
                                subActive
                                  ? "bg-primary/10 text-primary dark:bg-primary/15 font-semibold"
                                  : "text-muted-foreground hover:text-foreground hover:bg-accent/60"
                              }`}
                            >
                              <SubIcon className={`h-3.5 w-3.5 ${subActive ? "text-primary" : "text-muted-foreground"}`} />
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
                  {link.sectionHeader && (
                    <div className="pt-3 pb-1 px-3 first:pt-0">
                      <p className="text-[10px] font-bold tracking-wider text-muted-foreground/70 uppercase">
                        {translate(link.sectionHeader, language as any)}
                      </p>
                    </div>
                  )}
                  <Link
                    href={link.href}
                    prefetch={true}
                    onClick={onClose}
                    className={`flex items-center gap-2.5 rounded-xl px-3 min-h-11 text-xs font-medium tracking-wide transition-colors ${
                      active
                        ? "bg-primary/10 text-primary dark:bg-primary/15 font-semibold"
                        : "text-muted-foreground hover:bg-accent/60 hover:text-foreground"
                    }`}
                  >
                    <Icon className={`h-4 w-4 shrink-0 ${active ? "text-primary" : "text-muted-foreground"}`} />
                    <span className="truncate">{translate(link.name, language as any)}</span>
                    {link.badge && (
                      <span className="ml-auto text-[9px] font-bold uppercase tracking-wider px-1.5 py-0.5 rounded-md bg-primary/10 text-primary border border-primary/20 shrink-0">
                        {link.badge}
                      </span>
                    )}
                  </Link>
                </div>
              );
            })}
          </nav>
        </div>

        {/* Bottom User & Actions */}
        <div className="border-t border-border pt-3 space-y-2.5 shrink-0">
          <button
            type="button"
            onClick={() => {
              onClose();
              onOpenProfile();
            }}
            className="w-full p-2.5 rounded-xl bg-accent/40 border border-border/80 flex items-center justify-between gap-2 text-left cursor-pointer"
          >
            <div className="flex items-center gap-2.5 min-w-0 flex-1">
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
              <div className="min-w-0 flex-1">
                <p className="text-xs font-semibold text-foreground truncate">{user?.name || user?.username}</p>
                <p className="text-[10px] text-muted-foreground truncate">@{user?.username}</p>
              </div>
            </div>
            <RoleBadge role={user?.role} size="xs" />
          </button>

          {!isStandalone && (
            <button
              type="button"
              onClick={() => {
                onClose();
                onInstallApp();
              }}
              className="flex w-full items-center justify-center gap-2 rounded-xl bg-primary hover:bg-primary-hover text-primary-foreground px-3 min-h-11 text-xs font-semibold cursor-pointer transition-colors"
            >
              <Download className="h-4 w-4" />
              <span>Install Mobile App</span>
            </button>
          )}

          <button
            type="button"
            onClick={() => {
              onClose();
              onOpenLogout();
            }}
            className="flex w-full items-center justify-center gap-2 rounded-xl bg-red-500/10 hover:bg-red-500 text-red-600 dark:text-red-400 hover:text-white px-3 min-h-11 text-xs font-semibold border border-red-500/20 cursor-pointer transition-colors"
          >
            <LogOut className="h-4 w-4" />
            <span>{translate("Logout", language as any)}</span>
          </button>
        </div>
      </aside>
    </div>,
    document.body
  );
}
