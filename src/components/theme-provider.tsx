"use client";

import * as React from "react";
import { ThemeProvider as NextThemesProvider } from "next-themes";
import { CapacitorSystemBarsSync } from "./capacitor-system-bars";
import { NotificationProvider } from "./ui/notification-provider";

export function ThemeProvider({
  children,
  ...props
}: React.ComponentProps<typeof NextThemesProvider>) {
  return (
    <NextThemesProvider {...props}>
      <CapacitorSystemBarsSync />
      {children}
      <NotificationProvider />
    </NextThemesProvider>
  );
}
