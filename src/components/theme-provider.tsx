"use client";

import * as React from "react";
import { ThemeProvider as NextThemesProvider, useTheme } from "next-themes";
import { Toaster } from "sonner";
import { CapacitorSystemBarsSync } from "./capacitor-system-bars";

function ThemedToaster() {
  const { resolvedTheme } = useTheme();
  return (
    <Toaster
      position="top-right"
      richColors
      theme={resolvedTheme === "dark" ? "dark" : "light"}
      toastOptions={{
        style: {
          borderRadius: "16px",
          fontSize: "13px",
          fontWeight: "600",
        },
      }}
    />
  );
}

export function ThemeProvider({
  children,
  ...props
}: React.ComponentProps<typeof NextThemesProvider>) {
  return (
    <NextThemesProvider {...props}>
      <CapacitorSystemBarsSync />
      {children}
      <ThemedToaster />
    </NextThemesProvider>
  );
}
