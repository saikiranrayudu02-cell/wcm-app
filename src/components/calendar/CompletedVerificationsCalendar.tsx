"use client";

import React, { useEffect, useMemo, useState } from "react";
import { AlertCircle } from "lucide-react";
import type {
  CalendarBooking,
  CalendarDay,
  CalendarMonthlyStats,
  CalendarViewMode,
  CompletedVerificationsCalendarProps,
  DateBookingsBucket,
  NextTravelStop,
} from "./types";
import {
  MONTH_NAMES,
  extractVillageTownName,
  getTodayISTKey,
  parseScheduledDateKeyIST,
} from "./utils";
import { useCalendarData } from "./use-calendar-data";
import { CalendarToolbar } from "./CalendarToolbar";
import { CalendarStats } from "./CalendarStats";
import { CalendarMonthGrid } from "./CalendarMonthGrid";
import { CalendarWeekGrid } from "./CalendarWeekGrid";
import { CalendarAgenda } from "./CalendarAgenda";
import { DateDetailsSheet } from "./DateDetailsSheet";
import { AddHoldSheet } from "./AddHoldSheet";
import { ReassignHoldSheet } from "./ReassignHoldSheet";
import { BookingActionDialog } from "./BookingActionDialog";

export function CompletedVerificationsCalendar({
  verifications,
  loading = false,
  canEdit = false,
  onRefreshVerifications,
}: CompletedVerificationsCalendarProps) {
  const {
    bookings,
    loadingBookings,
    refreshing,
    fetchError,
    geoData,
    refreshAll,
  } = useCalendarData(onRefreshVerifications);

  const [todayKey, setTodayKey] = useState(getTodayISTKey);
  const [currentDate, setCurrentDate] = useState<Date>(() => new Date(todayKey+"T12:00:00"));
  const [viewMode, setViewMode] = useState<CalendarViewMode>("month");
  const [selectedDateKey, setSelectedDateKey] = useState<string | null>(null);
  const [mobileSelectedDateKey, setMobileSelectedDateKey] = useState<string>(todayKey);
  useEffect(() => {
    const refresh = () => {
      const next = getTodayISTKey();
      if (next === todayKey) return;
      if (mobileSelectedDateKey === todayKey && !selectedDateKey && currentDate.getFullYear() === Number(todayKey.slice(0,4)) && currentDate.getMonth()+1 === Number(todayKey.slice(5,7))) {
        setMobileSelectedDateKey(next);
        setCurrentDate(new Date(next+"T12:00:00"));
      }
      setTodayKey(next);
    };
    const timer = setInterval(refresh, 30000);
    document.addEventListener("visibilitychange", refresh);
    return () => { clearInterval(timer); document.removeEventListener("visibilitychange", refresh); };
  }, [todayKey, mobileSelectedDateKey, selectedDateKey, currentDate]);

  // Filters
  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [sessionFilter, setSessionFilter] = useState("ALL");
  const [selectedState, setSelectedState] = useState("ALL");
  const [selectedDistrict, setSelectedDistrict] = useState("ALL");
  const [showMobileFilters, setShowMobileFilters] = useState(false);

  // Mutation Sheets & Dialogs
  const [addHoldOpen, setAddHoldOpen] = useState(false);
  const [addHoldDefaultDate, setAddHoldDefaultDate] = useState(todayKey);
  const [reassignBooking, setReassignBooking] = useState<CalendarBooking | null>(null);
  const [actionTarget, setActionTarget] = useState<CalendarBooking | null>(null);
  const [actionType, setActionType] = useState<"CONFIRM" | "CANCEL" | null>(null);

  // Merge authoritative bookings with any completed verification records lacking a booking row.
  // NEVER fall back to approvedAt/submittedAt/createdAt, and NEVER hardcode CONFIRMED if lifecycle status differs.
  const allEvents: CalendarBooking[] = useMemo(() => {
    const list: CalendarBooking[] = [...bookings];
    const existingSheetIds = new Set(
      bookings.map((b) => b.verificationSheetId).filter(Boolean)
    );
    const existingReportIds = new Set(
      bookings.map((b) => b.meetingReportId).filter(Boolean)
    );

    for (const v of verifications) {
      if (!v?.id) continue;
      if (existingSheetIds.has(v.id)) continue;
      if (v.meetingReportId && existingReportIds.has(v.meetingReportId)) continue;

      const dKey = parseScheduledDateKeyIST(v.meetingDates, v.meetingDate);
      if (!dKey) continue;

      const authoritativeStatus =
        v.status === "APPROVED"
          ? "CONFIRMED"
          : v.status === "COMPLETED"
          ? "COMPLETED"
          : "WORK_IN_PROGRESS";

      list.push({
        id: `vsheet-${v.id}`,
        verificationSheetId: v.id,
        meetingReportId: v.meetingReportId || null,
        clientName: v.convenerName || "Outreach Client",
        phoneNumber: v.contactNumber || "N/A",
        meetingDateStr: dKey,
        meetingDate: dKey,
        meetingCity: v.stateDistrictCity || v.district || null,
        district: v.district || null,
        state: v.state || null,
        meetingSession: v.meetingSession || "Morning",
        travelMode: v.travelMode || null,
        travelOtherDetails: v.travelOtherDetails || null,
        stayLocation: v.stayLocation || null,
        additionalNotes: v.reportTitle || `Verification Sheet ${v.reportId || ""}`,
        status: authoritativeStatus,
        verificationSheet: v,
      });
      existingSheetIds.add(v.id);
    }

    return list;
  }, [bookings, verifications]);

  // Filter Events
  const filteredEvents = useMemo(() => {
    return allEvents.filter((b) => {
      if (statusFilter !== "ALL" && b.status !== statusFilter) return false;
      if (sessionFilter !== "ALL" && b.meetingSession !== sessionFilter) return false;

      if (selectedState !== "ALL") {
        const bState = (b.state || b.verificationSheet?.state || "").toLowerCase();
        const cityLower = (b.meetingCity || "").toLowerCase();
        const stateLower = selectedState.toLowerCase();
        if (bState !== stateLower && !cityLower.includes(stateLower)) return false;
      }

      if (selectedDistrict !== "ALL") {
        const bDist = (b.district || b.verificationSheet?.district || "").toLowerCase();
        const cityLower = (b.meetingCity || "").toLowerCase();
        const distLower = selectedDistrict.toLowerCase();
        if (bDist !== distLower && !cityLower.includes(distLower)) return false;
      }

      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase().trim();
        const matches =
          b.clientName?.toLowerCase().includes(q) ||
          b.meetingCity?.toLowerCase().includes(q) ||
          extractVillageTownName(b).toLowerCase().includes(q) ||
          b.phoneNumber?.toLowerCase().includes(q) ||
          b.stayLocation?.toLowerCase().includes(q) ||
          b.travelMode?.toLowerCase().includes(q);
        if (!matches) return false;
      }

      return true;
    });
  }, [allEvents, statusFilter, sessionFilter, selectedState, selectedDistrict, searchQuery]);

  const year = currentDate.getFullYear();
  const month = currentDate.getMonth();
  const currentMonthPrefix = `${year}-${String(month + 1).padStart(2, "0")}`;

  // Independent Monthly Statistics (Hold requests never counted as travel commitments)
  const monthlyStats: CalendarMonthlyStats = useMemo(() => {
    const inMonth = allEvents.filter((b) =>
      b.meetingDateStr?.startsWith(currentMonthPrefix)
    );
    const workInProgress = inMonth.filter((b) => b.status === "WORK_IN_PROGRESS");
    const confirmed = inMonth.filter((b) => b.status === "CONFIRMED");
    const completed = inMonth.filter((b) => b.status === "COMPLETED");
    const onHold = inMonth.filter((b) => b.status === "ON_HOLD");
    const cancelled = inMonth.filter((b) => b.status === "CANCELLED");

    const scheduledTravel = [...workInProgress, ...confirmed, ...completed];
    const travelDaysSet = new Set(scheduledTravel.map((b) => b.meetingDateStr));
    const flights = scheduledTravel.filter((b) => b.travelMode?.toLowerCase().includes("flight")).length;
    const cars = scheduledTravel.filter((b) => b.travelMode?.toLowerCase().includes("car")).length;
    const trains = scheduledTravel.filter((b) => b.travelMode?.toLowerCase().includes("train")).length;
    const buses = scheduledTravel.filter((b) => b.travelMode?.toLowerCase().includes("bus")).length;
    const others = scheduledTravel.filter(
      (b) => !["flight", "car", "train", "bus"].some((k) => (b.travelMode || "").toLowerCase().includes(k)) && b.travelMode
    ).length;
    const stayCount = scheduledTravel.filter((b) => b.stayLocation && b.stayLocation.trim().length > 0).length;
    const citiesSet = new Set(
      scheduledTravel
        .map((b) => extractVillageTownName(b))
        .filter((c) => c && c !== "Location Not Specified")
    );

    return {
      totalScheduled: scheduledTravel.length,
      workInProgress: workInProgress.length,
      confirmed: confirmed.length,
      completed: completed.length,
      onHold: onHold.length,
      cancelled: cancelled.length,
      totalTravelDays: travelDaysSet.size,
      flights,
      cars,
      trains,
      buses,
      others,
      trainBus: trains + buses,
      stayCount,
      citiesCount: citiesSet.size,
      citiesList: Array.from(citiesSet).slice(0, 4),
    };
  }, [allEvents, currentMonthPrefix]);

  // Group filtered events by YYYY-MM-DD
  const dateBookingsMap = useMemo(() => {
    const map = new Map<string, DateBookingsBucket>();
    for (const b of filteredEvents) {
      const dKey = b.meetingDateStr;
      if (!dKey) continue;
      if (!map.has(dKey)) map.set(dKey, { active: [], hold: [], cancelled: [] });
      const bucket = map.get(dKey)!;
      if (b.status === "ON_HOLD") bucket.hold.push(b);
      else if (b.status === "CANCELLED") bucket.cancelled.push(b);
      else bucket.active.push(b);
    }
    return map;
  }, [filteredEvents]);

  // Next chronological travel stop
  const nextTravelMap = useMemo(() => {
    const map = new Map<string, NextTravelStop>();
    const scheduled = allEvents
      .filter((b) => ["WORK_IN_PROGRESS", "CONFIRMED", "COMPLETED"].includes(b.status) && b.meetingDateStr)
      .sort((a, b) => a.meetingDateStr.localeCompare(b.meetingDateStr));

    for (let i = 0; i < scheduled.length; i++) {
      const cur = scheduled[i];
      const curTown = extractVillageTownName(cur);
      const next = scheduled.find(
        (c, idx) => idx > i && c.meetingDateStr >= cur.meetingDateStr && extractVillageTownName(c) !== curTown
      );
      if (next && cur.id) {
        map.set(cur.id, { villageTown: extractVillageTownName(next), dateStr: next.meetingDateStr });
      }
    }
    return map;
  }, [allEvents]);

  // Build 35/42 square calendar cells
  const calendarDays: CalendarDay[] = useMemo(() => {
    const firstDay = new Date(year, month, 1);
    const lastDay = new Date(year, month + 1, 0);
    const startDow = firstDay.getDay();
    const daysInMonth = lastDay.getDate();
    const prevLast = new Date(year, month, 0).getDate();

    const days: CalendarDay[] = [];
    for (let i = startDow - 1; i >= 0; i--) {
      const dayNum = prevLast - i;
      const d = new Date(year, month - 1, dayNum);
      days.push({
        date: d,
        dayNum,
        isCurrentMonth: false,
        key: `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(dayNum).padStart(2, "0")}`,
      });
    }
    for (let dNum = 1; dNum <= daysInMonth; dNum++) {
      days.push({
        date: new Date(year, month, dNum),
        dayNum: dNum,
        isCurrentMonth: true,
        key: `${year}-${String(month + 1).padStart(2, "0")}-${String(dNum).padStart(2, "0")}`,
      });
    }
    const rem = (7 - (days.length % 7)) % 7;
    for (let i = 1; i <= rem; i++) {
      const d = new Date(year, month + 1, i);
      days.push({
        date: d,
        dayNum: i,
        isCurrentMonth: false,
        key: `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(i).padStart(2, "0")}`,
      });
    }
    return days;
  }, [year, month]);

  function navigate(direction: number) {
    if (viewMode !== "week") {
      const next = new Date(year, month + direction, 1, 12);
      setSelectedDateKey(null);
      setMobileSelectedDateKey(`${next.getFullYear()}-${String(next.getMonth()+1).padStart(2,"0")}-01`);
      setCurrentDate(next);
      return;
    }
    const anchor = new Date((selectedDateKey || mobileSelectedDateKey || todayKey)+"T12:00:00");
    anchor.setDate(anchor.getDate()+7*direction);
    setSelectedDateKey(null);
    setMobileSelectedDateKey([anchor.getFullYear(),String(anchor.getMonth()+1).padStart(2,"0"),String(anchor.getDate()).padStart(2,"0")].join("-"));
    setCurrentDate(anchor);
  }

  // Current week slice (7 days containing mobileSelectedDateKey or today)
  const weekDays: CalendarDay[] = useMemo(() => {
    const anchorKey = selectedDateKey || mobileSelectedDateKey || todayKey;
    const idx = calendarDays.findIndex((d) => d.key === anchorKey);
    const weekStart = idx >= 0 ? Math.floor(idx / 7) * 7 : 0;
    return calendarDays.slice(weekStart, weekStart + 7);
  }, [calendarDays, selectedDateKey, mobileSelectedDateKey, todayKey]);

  const handleSelectDate = (key: string) => {
    setMobileSelectedDateKey(key);
    setSelectedDateKey(key);
  };

  const monthBookingsFiltered = useMemo(
    () => filteredEvents.filter((b) => b.meetingDateStr?.startsWith(currentMonthPrefix)),
    [filteredEvents, currentMonthPrefix]
  );

  return (
    <div className="space-y-4 text-left">
      <CalendarToolbar
        monthLabel={`${MONTH_NAMES[month]} ${year}`}
        onPrev={() => navigate(-1)}
        onNext={() => navigate(1)}
        onToday={() => {
          setSelectedDateKey(null);
          setCurrentDate(new Date(todayKey+"T12:00:00"));
          setMobileSelectedDateKey(todayKey);
        }}
        viewMode={viewMode}
        onViewModeChange={setViewMode}
        statusFilter={statusFilter}
        onStatusFilterChange={setStatusFilter}
        sessionFilter={sessionFilter}
        onSessionFilterChange={setSessionFilter}
        selectedState={selectedState}
        onStateChange={setSelectedState}
        selectedDistrict={selectedDistrict}
        onDistrictChange={setSelectedDistrict}
        availableStates={geoData.states}
        availableDistricts={selectedState !== "ALL" ? geoData.districtsByState[selectedState] || [] : []}
        searchQuery={searchQuery}
        onSearchChange={setSearchQuery}
        stats={monthlyStats}
        canEdit={canEdit}
        onOpenAddHold={() => {
          setAddHoldDefaultDate(selectedDateKey || mobileSelectedDateKey || todayKey);
          setAddHoldOpen(true);
        }}
        onRefresh={refreshAll}
        refreshing={refreshing || loading}
        showMobileFilters={showMobileFilters}
        onToggleMobileFilters={() => setShowMobileFilters((v) => !v)}
      />

      {fetchError && (
        <div className="p-3 rounded-xl border border-rose-500/30 bg-rose-500/10 text-rose-600 dark:text-rose-400 text-xs flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <AlertCircle className="h-4 w-4 shrink-0" />
            <span>{fetchError}</span>
          </div>
          <button
            type="button"
            onClick={refreshAll}
            className="px-2.5 py-1 rounded-lg bg-rose-600 text-white text-xs font-semibold cursor-pointer"
          >
            Retry
          </button>
        </div>
      )}

      {loadingBookings && bookings.length === 0 ? (
        <div className="rounded-2xl border border-border/70 bg-card p-10 text-center text-xs text-muted-foreground">
          Loading outreach calendar...
        </div>
      ) : (
        <>
          {viewMode === "month" && (
            <CalendarMonthGrid
              calendarDays={calendarDays}
              dateBookingsMap={dateBookingsMap}
              todayKey={todayKey}
              selectedDateKey={selectedDateKey}
              mobileSelectedDateKey={mobileSelectedDateKey}
              onSelectDate={handleSelectDate}
            />
          )}
          {viewMode === "week" && (
            <CalendarWeekGrid
              weekDays={weekDays}
              dateBookingsMap={dateBookingsMap}
              todayKey={todayKey}
              selectedDateKey={selectedDateKey}
              onSelectDate={handleSelectDate}
            />
          )}
          {viewMode === "agenda" && (
            <CalendarAgenda
              bookings={monthBookingsFiltered}
              monthName={MONTH_NAMES[month]}
              onSelectDate={handleSelectDate}
            />
          )}
        </>
      )}

      <CalendarStats monthName={MONTH_NAMES[month]} stats={monthlyStats} />

      <DateDetailsSheet
        dateKey={selectedDateKey}
        bucket={selectedDateKey ? dateBookingsMap.get(selectedDateKey) : undefined}
        nextTravelMap={nextTravelMap}
        canEdit={canEdit}
        onClose={() => setSelectedDateKey(null)}
        onOpenAddHold={(dk) => {
          setAddHoldDefaultDate(dk);
          setAddHoldOpen(true);
        }}
        onOpenReassignHold={(b) => setReassignBooking(b)}
        onOpenAction={(b, t) => {
          setActionTarget(b);
          setActionType(t);
        }}
      />

      {canEdit && (
        <>
          <AddHoldSheet
            open={addHoldOpen}
            defaultDate={addHoldDefaultDate}
            onClose={() => setAddHoldOpen(false)}
            onCreated={refreshAll}
          />
          <ReassignHoldSheet
            booking={reassignBooking}
            dateBookingsMap={dateBookingsMap}
            states={geoData.states}
            districtsByState={geoData.districtsByState}
            onClose={() => setReassignBooking(null)}
            onAssigned={refreshAll}
          />
          <BookingActionDialog
            booking={actionTarget}
            actionType={actionType}
            onClose={() => {
              setActionTarget(null);
              setActionType(null);
            }}
            onCompleted={refreshAll}
          />
        </>
      )}
    </div>
  );
}
