"use client";

import React, { useRef, useState } from "react";
import { RefreshCw } from "lucide-react";

interface PullToRefreshProps {
  onRefresh: () => Promise<void> | void;
  children: React.ReactNode;
}

export function PullToRefresh({ onRefresh, children }: PullToRefreshProps) {
  const startY = useRef<number | null>(null);
  const [pullDist, setPullDist] = useState(0);
  const [refreshing, setRefreshing] = useState(false);

  const handleTouchStart = (e: React.TouchEvent) => {
    if (window.scrollY <= 2 && !refreshing) {
      startY.current = e.touches[0].clientY;
    } else {
      startY.current = null;
    }
  };

  const handleTouchMove = (e: React.TouchEvent) => {
    if (startY.current === null || refreshing) return;
    const dy = e.touches[0].clientY - startY.current;
    if (dy > 0 && window.scrollY <= 2) {
      setPullDist(Math.min(dy * 0.45, 72));
    }
  };

  const handleTouchEnd = async () => {
    if (startY.current === null) return;
    startY.current = null;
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
          className="flex items-center justify-center overflow-hidden transition-all duration-150 md:hidden"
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
