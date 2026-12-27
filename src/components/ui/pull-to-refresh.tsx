"use client";

import React, { useRef, useState } from "react";
import { RefreshCw } from "lucide-react";

interface PullToRefreshProps {
  onRefresh: () => Promise<void> | void;
  children: React.ReactNode;
}

export function PullToRefresh({ onRefresh, children }: PullToRefreshProps) {
  const startY = useRef<number | null>(null);
  const startX = useRef<number | null>(null);
  const [pullDist, setPullDist] = useState(0);
  const [refreshing, setRefreshing] = useState(false);

  const handleTouchStart = (e: React.TouchEvent) => {
    const target = e.target as HTMLElement | null;
    if (
      target &&
      target.closest("input, textarea, select, button, a, [role='dialog'], .overflow-y-auto")
    ) {
      startY.current = null;
      startX.current = null;
      return;
    }
    if (window.scrollY <= 0 && !refreshing && e.touches.length === 1) {
      startY.current = e.touches[0].clientY;
      startX.current = e.touches[0].clientX;
    } else {
      startY.current = null;
      startX.current = null;
    }
  };

  const handleTouchMove = (e: React.TouchEvent) => {
    if (startY.current === null || startX.current === null || refreshing) return;
    const dy = e.touches[0].clientY - startY.current;
    const dx = e.touches[0].clientX - startX.current;
    // Cancel pull-to-refresh if scrolling up or swiping horizontally
    if (dy <= 0 || Math.abs(dx) > dy || window.scrollY > 0) {
      startY.current = null;
      startX.current = null;
      if (pullDist !== 0) setPullDist(0);
      return;
    }
    // Only engage after a clear 14px downward pull from top
    if (dy > 14) {
      setPullDist(Math.min((dy - 14) * 0.45, 72));
    }
  };

  const handleTouchEnd = async () => {
    if (startY.current === null) return;
    startY.current = null;
    startX.current = null;
    if (pullDist >= 52 && !refreshing) {
      setRefreshing(true);
      setPullDist(44);
      try {
        await onRefresh();
      } finally {
        setRefreshing(false);
        setPullDist(0);
      }
    } else {
      setPullDist(0);
    }
  };

  return (
    <div
      onTouchStart={handleTouchStart}
      onTouchMove={handleTouchMove}
      onTouchEnd={handleTouchEnd}
      className="relative"
    >
      {(pullDist > 0 || refreshing) && (
        <div
          className="flex items-center justify-center overflow-hidden transition-all duration-150"
          style={{ height: `${pullDist}px` }}
        >
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-card border border-border shadow-xs text-[11px] font-semibold text-primary">
            <RefreshCw className={`h-3.5 w-3.5 ${refreshing ? "animate-spin" : ""}`} />
            <span>{refreshing ? "Refreshing..." : pullDist >= 52 ? "Release to refresh" : "Pull to refresh"}</span>
          </div>
        </div>
      )}
      {children}
    </div>
  );
}
