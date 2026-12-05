"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import type { CalendarBooking } from "./types";

interface GeoState {
  states: { id: string; name: string }[];
  districtsByState: Record<string, string[]>;
}

export function useCalendarData(onRefreshVerifications?: () => Promise<void> | void) {
  const [bookings, setBookings] = useState<CalendarBooking[]>([]);
  const [loadingBookings, setLoadingBookings] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [fetchError, setFetchError] = useState<string | null>(null);
  const [geoData, setGeoData] = useState<GeoState>({ states: [], districtsByState: {} });

  const inFlightRef = useRef(false);

  const fetchBookings = useCallback(async (isManualRefresh = false) => {
    if (inFlightRef.current) return;
    inFlightRef.current = true;
    if (isManualRefresh) setRefreshing(true);
    else setLoadingBookings(true);
    setFetchError(null);

    try {
      const [bookingsRes] = await Promise.all([
        fetch("/api/admin/bookings", { cache: "no-store" }),
        isManualRefresh && onRefreshVerifications ? Promise.resolve(onRefreshVerifications()) : Promise.resolve(),
      ]);

      if (!bookingsRes.ok) {
        const errBody = await bookingsRes.json().catch(() => ({}));
        throw new Error(errBody.error || `Failed to load calendar bookings (${bookingsRes.status})`);
      }

      const data = await bookingsRes.json();
      setBookings(Array.isArray(data.bookings) ? data.bookings : []);
    } catch (err: any) {
      const msg = err?.message || "Failed to load calendar data";
      setFetchError(msg);
      if (isManualRefresh) toast.error(msg);
    } finally {
      setLoadingBookings(false);
      setRefreshing(false);
      inFlightRef.current = false;
    }
  }, [onRefreshVerifications]);

  const fetchGeoOptions = useCallback(async () => {
    try {
      const res = await fetch("/api/admin/geographic-options", { cache: "no-store" });
      if (!res.ok) return;
      const data = await res.json();
      const rawStates = Array.isArray(data.states) ? data.states : [];
      const states = rawStates
        .map((s: any) =>
          typeof s === "string"
            ? { id: s, name: s }
            : s?.name
            ? { id: s.id || s.name, name: s.name }
            : null
        )
        .filter(Boolean) as { id: string; name: string }[];
      const districtsByState: Record<string, string[]> = {};
      if (Array.isArray(data.districts)) {
        for (const d of data.districts) {
          if (typeof d === "string") continue;
          const stName = d.state?.name || d.stateName;
          const dName = d.name;
          if (!stName || !dName) continue;
          if (!districtsByState[stName]) districtsByState[stName] = [];
          if (!districtsByState[stName].includes(dName)) districtsByState[stName].push(dName);
        }
      }
      setGeoData({ states, districtsByState });
    } catch {
      // Non-fatal; selectors fall back cleanly
    }
  }, []);

  useEffect(() => {
    fetchBookings(false);
    fetchGeoOptions();
  }, [fetchBookings, fetchGeoOptions]);

  return {
    bookings,
    loadingBookings,
    refreshing,
    fetchError,
    geoData,
    refreshAll: () => fetchBookings(true),
  };
}
