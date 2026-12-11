"use client";

import { Capacitor } from "@capacitor/core";

export function isCapacitorNative(): boolean {
  if (typeof window === "undefined") return false;
  try {
    return Capacitor.isNativePlatform();
  } catch {
    return false;
  }
}

export function getNativePlatform(): "android" | "ios" | "web" {
  if (typeof window === "undefined") return "web";
  try {
    const p = Capacitor.getPlatform();
    if (p === "android" || p === "ios") return p;
    return "web";
  } catch {
    return "web";
  }
}

export function isNativeAndroid(): boolean {
  return isCapacitorNative() && getNativePlatform() === "android";
}

const INSTALL_ID_KEY = "wcm_device_install_id";

export function getOrCreateInstallationId(): string {
  if (typeof window === "undefined") return "server";
  try {
    let existing = window.localStorage.getItem(INSTALL_ID_KEY);
    if (!existing) {
      existing =
        typeof crypto !== "undefined" && crypto.randomUUID
          ? crypto.randomUUID()
          : `wcm-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
      window.localStorage.setItem(INSTALL_ID_KEY, existing);
    }
    return existing;
  } catch {
    return `wcm-${Date.now()}`;
  }
}
