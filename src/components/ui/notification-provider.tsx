"use client";

import React, { useEffect, useState } from "react";
import { useTheme } from "next-themes";
import { Toaster } from "sonner";
import { SoftToastIcon } from "./soft-native-toast";
import { installGlobalToastEnhancements } from "@/lib/notifications/app-toast";

/**
 * Single global WCM soft native notification provider.
 * Preserves Sonner's API, positioning, and swipe handling while rendering
 * light/dark tinted floating notifications that never block app interaction.
 */
export function NotificationProvider() {
  const { resolvedTheme } = useTheme();
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
    installGlobalToastEnhancements();
  }, []);

  const theme = mounted && resolvedTheme === "dark" ? "dark" : "light";

  return (
    <Toaster
      position="top-center"
      duration={2000}
      visibleToasts={1}
      gap={10}
      closeButton={false}
      theme={theme}
      offset={{ top: 12, left: 16, right: 16 }}
      mobileOffset={{ top: 12, left: 16, right: 16 }}
      icons={{
        success: <SoftToastIcon variant="success" />,
        error: <SoftToastIcon variant="error" />,
        warning: <SoftToastIcon variant="warning" />,
        info: <SoftToastIcon variant="info" />,
        loading: <SoftToastIcon variant="loading" />,
      }}
      toastOptions={{
        unstyled: true,
        className: "wcm-toast-outer",
      }}
    />
  );
}
