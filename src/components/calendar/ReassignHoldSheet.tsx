"use client";

import React, { useEffect, useState } from "react";
import { AlertTriangle, CalendarCheck, CheckCircle2, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { AppBottomSheet } from "@/components/ui/app-primitives";
import type { CalendarBooking, DateBookingsBucket } from "./types";
import { extractDistrictName, extractVillageTownName } from "./utils";

interface ReassignHoldSheetProps {
  booking: CalendarBooking | null;
  dateBookingsMap: Map<string, DateBookingsBucket>;
  states: { id: string; name: string }[];
  districtsByState: Record<string, string[]>;
  onClose: () => void;
  onAssigned: () => Promise<void> | void;
}

export function ReassignHoldSheet({
  booking,
  dateBookingsMap,
  states,
  districtsByState,
  onClose,
  onAssigned,
}: ReassignHoldSheetProps) {
  const [targetDate, setTargetDate] = useState("");
  const [targetSession, setTargetSession] = useState("Morning");
  const [selectedState, setSelectedState] = useState("");
  const [selectedDistrict, setSelectedDistrict] = useState("");
  const [leaderId, setLeaderId] = useState("");
  const [leaders, setLeaders] = useState<any[]>([]);
  const [loadingLeaders, setLoadingLeaders] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!booking) return;
    setTargetDate(booking.meetingDateStr || "");
    setTargetSession(booking.meetingSession || "Morning");
    const initState = booking.state || booking.verificationSheet?.state || states[0]?.name || "";
    const initDist = extractDistrictName(booking) || "";
    setSelectedState(initState);
    setSelectedDistrict(initDist);
    setLeaderId("");
  }, [booking, states]);

  useEffect(() => {
    if (!booking || !selectedState) {
      setLeaders([]);
      return;
    }
    let active = true;
    const loadLeaders = async () => {
      setLoadingLeaders(true);
      try {
        const params = new URLSearchParams({ state: selectedState });
        if (selectedDistrict) params.set("district", selectedDistrict);
        const res = await fetch(`/api/meetings/eligible-leaders?${params.toString()}`, { cache: "no-store" });
        if (!active) return;
        if (res.ok) {
          const data = await res.json();
          const list = Array.isArray(data.leaders) ? data.leaders : [];
          setLeaders(list);
          if (list.length > 0) setLeaderId(list[0].id);
        }
      } catch {
        if (active) setLeaders([]);
      } finally {
        if (active) setLoadingLeaders(false);
      }
    };
    loadLeaders();
    return () => {
      active = false;
    };
  }, [booking, selectedState, selectedDistrict]);

  const bucket = targetDate ? dateBookingsMap.get(targetDate) : undefined;
  const dateOccupied = Boolean(bucket && bucket.active.length > 0);
  const availableDistricts = selectedState ? districtsByState[selectedState] || [] : [];

  const handleAssign = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!booking || !targetDate) return;
    if (dateOccupied) {
      toast.error(`Date ${targetDate} is already occupied. Choose an available date.`);
      return;
    }
    if (!selectedState || !selectedDistrict || !leaderId) {
      toast.error("Please select State, District, and an Eligible Leader.");
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch(`/api/admin/bookings/${booking.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "ASSIGN_DATE",
          meetingDateStr: targetDate,
          meetingSession: targetSession,
          state: selectedState,
          district: selectedDistrict,
          leaderId,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        toast.error(data.error || "Failed to reassign Hold request");
        return;
      }
      toast.success(`Assigned to ${targetDate} as Work in Progress`);
      await onAssigned();
      onClose();
    } catch {
      toast.error("Network error during Hold reassignment");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <AppBottomSheet
      open={!!booking}
      onClose={onClose}
      title="Reassign Hold Request"
      subtitle="Assign an available date and start the normal Meeting workflow"
      footer={
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onClose}
            className="flex-1 h-11 rounded-xl border border-border bg-background hover:bg-accent text-xs font-semibold text-foreground cursor-pointer"
          >
            Cancel
          </button>
          <button
            type="submit"
            form="reassign-hold-form"
            disabled={submitting || dateOccupied || !targetDate || !leaderId}
            className="flex-1 h-11 rounded-xl bg-primary hover:bg-primary/90 text-primary-foreground text-xs font-semibold cursor-pointer disabled:opacity-50"
          >
            {submitting ? "Assigning..." : "Assign Meeting"}
          </button>
        </div>
      }
    >
      {booking && (
        <form id="reassign-hold-form" onSubmit={handleAssign} className="space-y-3.5">
          {/* Existing Request Details + Original Requested Date */}
          <div className="p-3 rounded-2xl bg-muted/50 border border-border/70 space-y-1 text-xs">
            <div className="flex items-center justify-between gap-2">
              <span className="font-semibold text-foreground">{booking.clientName}</span>
              <span className="px-2 py-0.5 rounded-full bg-amber-500/15 text-amber-700 dark:text-amber-300 text-[10px] font-semibold">
                Originally requested: {booking.meetingDateStr}
              </span>
            </div>
            <p className="text-muted-foreground">
              {extractVillageTownName(booking)} • {booking.phoneNumber}
            </p>
          </div>

          {/* Available Date Selector & Live Availability Check */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-muted-foreground mb-1">
                New Available Date *
              </label>
              <input
                type="date"
                required
                value={targetDate}
                onChange={(e) => setTargetDate(e.target.value)}
                className="w-full h-11 rounded-xl border border-border bg-background px-3 text-sm text-foreground"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-muted-foreground mb-1">
                Session
              </label>
              <select
                value={targetSession}
                onChange={(e) => setTargetSession(e.target.value)}
                className="w-full h-11 rounded-xl border border-border bg-background px-3 text-sm text-foreground"
              >
                <option value="Morning">Morning</option>
                <option value="Afternoon">Afternoon</option>
                <option value="Evening">Evening</option>
              </select>
            </div>
          </div>

          {targetDate && (
            <div
              className={`p-2.5 rounded-xl border text-xs flex items-center gap-2 ${
                dateOccupied
                  ? "bg-rose-500/10 border-rose-500/30 text-rose-600 dark:text-rose-400"
                  : "bg-emerald-500/10 border-emerald-500/30 text-emerald-700 dark:text-emerald-300"
              }`}
            >
              {dateOccupied ? (
                <>
                  <AlertTriangle className="h-4 w-4 shrink-0" />
                  <span>Date {targetDate} already has a scheduled meeting. Select another date.</span>
                </>
              ) : (
                <>
                  <CheckCircle2 className="h-4 w-4 shrink-0" />
                  <span>Date {targetDate} is available (will reserve as Work in Progress).</span>
                </>
              )}
            </div>
          )}

          {/* State & District */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-muted-foreground mb-1">State *</label>
              <select
                required
                value={selectedState}
                onChange={(e) => {
                  setSelectedState(e.target.value);
                  setSelectedDistrict("");
                }}
                className="w-full h-11 rounded-xl border border-border bg-background px-3 text-sm text-foreground"
              >
                <option value="">Select State</option>
                {states.map((s, idx) => (
                  <option key={s.id || s.name || idx} value={s.name}>
                    {s.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-muted-foreground mb-1">District *</label>
              {availableDistricts.length > 0 ? (
                <select
                  required
                  value={selectedDistrict}
                  onChange={(e) => setSelectedDistrict(e.target.value)}
                  className="w-full h-11 rounded-xl border border-border bg-background px-3 text-sm text-foreground"
                >
                  <option value="">Select District</option>
                  {availableDistricts.map((d) => (
                    <option key={d} value={d}>
                      {d}
                    </option>
                  ))}
                </select>
              ) : (
                <input
                  type="text"
                  required
                  value={selectedDistrict}
                  onChange={(e) => setSelectedDistrict(e.target.value)}
                  placeholder="Enter District"
                  className="w-full h-11 rounded-xl border border-border bg-background px-3 text-sm text-foreground"
                />
              )}
            </div>
          </div>

          {/* Eligible Leader */}
          <div>
            <label className="block text-xs font-medium text-muted-foreground mb-1">
              Eligible Regional Leader *
            </label>
            {loadingLeaders ? (
              <div className="h-11 rounded-xl border border-border bg-muted/30 px-3 flex items-center gap-2 text-xs text-muted-foreground">
                <Loader2 className="h-4 w-4 animate-spin text-primary" />
                <span>Finding eligible leaders...</span>
              </div>
            ) : (
              <select
                required
                value={leaderId}
                onChange={(e) => setLeaderId(e.target.value)}
                className="w-full h-11 rounded-xl border border-border bg-background px-3 text-sm text-foreground"
              >
                <option value="">Select Leader</option>
                {leaders.map((l) => (
                  <option key={l.id} value={l.id}>
                    {l.name || l.username} ({l.role}) {l.zone ? `• ${l.zone}` : ""}
                  </option>
                ))}
              </select>
            )}
          </div>
        </form>
      )}
    </AppBottomSheet>
  );
}
