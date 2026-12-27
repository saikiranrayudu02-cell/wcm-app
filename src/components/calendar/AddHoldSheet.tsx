"use client";

import React, { useState, useEffect } from "react";
import { toast } from "sonner";
import { AppBottomSheet } from "@/components/ui/app-primitives";

interface AddHoldSheetProps {
  open: boolean;
  defaultDate: string;
  onClose: () => void;
  onCreated: () => Promise<void> | void;
}

export function AddHoldSheet({ open, defaultDate, onClose, onCreated }: AddHoldSheetProps) {
  const [clientName, setClientName] = useState("");
  const [phoneNumber, setPhoneNumber] = useState("");
  const [meetingDateStr, setMeetingDateStr] = useState(defaultDate);
  const [meetingCity, setMeetingCity] = useState("");
  const [meetingSession, setMeetingSession] = useState("Morning");
  const [travelMode, setTravelMode] = useState("");
  const [stayLocation, setStayLocation] = useState("");
  const [notes, setNotes] = useState("");
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (open) setMeetingDateStr(defaultDate);
  }, [open, defaultDate]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!clientName.trim() || !phoneNumber.trim() || !meetingDateStr || !meetingCity.trim()) {
      toast.error("Please fill all required Hold request fields");
      return;
    }
    setSubmitting(true);
    try {
      const res = await fetch("/api/admin/bookings", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          clientName: clientName.trim(),
          phoneNumber: phoneNumber.trim(),
          meetingDateStr,
          meetingCity: meetingCity.trim(),
          meetingSession,
          travelMode,
          stayLocation: stayLocation.trim() || null,
          additionalNotes: notes.trim() || null,
          status: "ON_HOLD",
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        toast.error(data.error || "Failed to add request to Hold queue");
        return;
      }
      toast.success("Added to Hold queue");
      setClientName("");
      setPhoneNumber("");
      setMeetingCity("");
      setStayLocation("");
      setNotes("");
      await onCreated();
      onClose();
    } catch {
      toast.error("Network error while adding Hold request");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <AppBottomSheet
      open={open}
      onClose={onClose}
      title="Add Request to Hold Queue"
      subtitle="Add a tentative or waitlist request for a date"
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
            form="add-hold-form"
            disabled={submitting}
            className="flex-1 h-11 rounded-xl bg-amber-500 hover:bg-amber-600 text-white text-xs font-semibold cursor-pointer disabled:opacity-50"
          >
            {submitting ? "Adding..." : "Add to Hold"}
          </button>
        </div>
      }
    >
      <form id="add-hold-form" onSubmit={handleSubmit} className="space-y-3">
        <div>
          <label className="block text-xs font-medium text-muted-foreground mb-1">Organizer / Client Name *</label>
          <input
            type="text"
            required
            value={clientName}
            onChange={(e) => setClientName(e.target.value)}
            placeholder="e.g. Pastor Samuel"
            className="w-full h-11 rounded-xl border border-border bg-background px-3 text-sm text-foreground"
          />
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className="block text-xs font-medium text-muted-foreground mb-1">Phone Number *</label>
            <input
              type="tel"
              required
              value={phoneNumber}
              onChange={(e) => setPhoneNumber(e.target.value)}
              placeholder="+91 98480..."
              className="w-full h-11 rounded-xl border border-border bg-background px-3 text-sm text-foreground"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-muted-foreground mb-1">Requested Date *</label>
            <input
              type="date"
              required
              value={meetingDateStr}
              onChange={(e) => setMeetingDateStr(e.target.value)}
              className="w-full h-11 rounded-xl border border-border bg-background px-3 text-sm text-foreground"
            />
          </div>
        </div>
        <div>
          <label className="block text-xs font-medium text-muted-foreground mb-1">Village / Town & District *</label>
          <input
            type="text"
            required
            value={meetingCity}
            onChange={(e) => setMeetingCity(e.target.value)}
            placeholder="e.g. Amalapuram, Konaseema"
            className="w-full h-11 rounded-xl border border-border bg-background px-3 text-sm text-foreground"
          />
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="block text-xs font-medium text-muted-foreground mb-1">Session</label>
            <select
              value={meetingSession}
              onChange={(e) => setMeetingSession(e.target.value)}
              className="w-full h-11 rounded-xl border border-border bg-background px-3 text-sm text-foreground"
            >
              <option value="Morning">Morning</option>
              <option value="Afternoon">Afternoon</option>
              <option value="Evening">Evening</option>
            </select>
          </div>
          <div>
            <label className="block text-xs font-medium text-muted-foreground mb-1">Travel Mode</label>
            <select
              value={travelMode}
              onChange={(e) => setTravelMode(e.target.value)}
              className="w-full h-11 rounded-xl border border-border bg-background px-3 text-sm text-foreground"
            >
              <option value="">Pending</option>
              <option value="Car">Car</option>
              <option value="Flight">Flight</option>
              <option value="Train">Train</option>
              <option value="Bus">Bus</option>
            </select>
          </div>
        </div>
        <div>
          <label className="block text-xs font-medium text-muted-foreground mb-1">Stay / Hotel (Optional)</label>
          <input
            type="text"
            value={stayLocation}
            onChange={(e) => setStayLocation(e.target.value)}
            placeholder="e.g. Church Guest House"
            className="w-full h-11 rounded-xl border border-border bg-background px-3 text-sm text-foreground"
          />
        </div>
        <div>
          <label className="block text-xs font-medium text-muted-foreground mb-1">Notes (Optional)</label>
          <input
            type="text"
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="Additional request context"
            className="w-full h-11 rounded-xl border border-border bg-background px-3 text-sm text-foreground"
          />
        </div>
      </form>
    </AppBottomSheet>
  );
}
