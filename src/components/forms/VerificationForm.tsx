"use client";

import React, { useEffect, useMemo, useState } from "react";
import {
  CheckCircle2,
  Loader2,
  Save,
  Send,
  Car,
  Plane,
  Train,
  Bus,
  Navigation,
  Clock,
  Lock,
  AlertCircle,
} from "lucide-react";
import { toast } from "sonner";
import { MediaUploader } from "@/components/media-uploader";
import { PersonSearchSelect } from "@/components/person-search-select";
import { FormStatusBadge } from "@/components/form-status-badge";
import {
  ACCOMMODATION_OPTIONS,
  createEmptyVerificationForm,
  HALL_STAGE_OPTIONS,
  isFormEditableByCoordinator,
  KNOW_ABOUT_WCM_OPTIONS,
  MEETING_SESSIONS,
  SOUND_SYSTEM_OPTIONS,
  TRAVEL_MODES,
  validateVerificationForSubmission,
  VerificationFormData,
  VOLUNTEER_SUPPORT_OPTIONS,
} from "@/lib/form-schemas";

interface VerificationFormProps {
  meetingReportId: string;
  meetingReferenceId?: string | null;
  status: string;
  initialData: any;
  prefill?: Partial<VerificationFormData>;
  onSaved?: () => Promise<void> | void;
  onSubmitted?: () => Promise<void> | void;
}

function getTravelIcon(mode: string) {
  switch (mode) {
    case "Car":
      return <Car className="h-3.5 w-3.5" />;
    case "Flight":
      return <Plane className="h-3.5 w-3.5" />;
    case "Train":
      return <Train className="h-3.5 w-3.5" />;
    case "Bus":
      return <Bus className="h-3.5 w-3.5" />;
    default:
      return <Navigation className="h-3.5 w-3.5" />;
  }
}

export function VerificationForm({
  meetingReportId,
  meetingReferenceId,
  status,
  initialData,
  prefill,
  onSaved,
  onSubmitted,
}: VerificationFormProps) {
  const isEditable = isFormEditableByCoordinator(status);

  const buildInitialState = useMemo(() => {
    return () => {
      if (!initialData) {
        return createEmptyVerificationForm(prefill);
      }
      return createEmptyVerificationForm({
        convenerName: initialData.convenerName || prefill?.convenerName || "",
        churchMinistryName: initialData.churchMinistryName || "",
        stateDistrictCity: initialData.stateDistrictCity || prefill?.stateDistrictCity || "",
        contactNumber: initialData.contactNumber || prefill?.contactNumber || "",
        meetingDates: initialData.meetingDates || prefill?.meetingDates || "",
        numberOfDays: initialData.numberOfDays ?? 1,
        expectedAttendance: initialData.expectedAttendance ?? 100,
        meetingSession: initialData.meetingSession || prefill?.meetingSession || "Morning",
        travelMode: initialData.travelMode || prefill?.travelMode || "Car",
        travelOtherDetails: initialData.travelOtherDetails || "",
        stayLocation: initialData.stayLocation || prefill?.stayLocation || "",
        arrangedByPersonId: initialData.arrangedByPersonId || null,
        arrangedByName: initialData.arrangedByName || "",
        arrangedByPhone: initialData.arrangedByPhone || "",
        arrangedByNotes: initialData.arrangedByNotes || "",
        yearsOfMinistry: initialData.yearsOfMinistry ?? 0,
        churchMembers: initialData.churchMembers ?? 0,
        workersLeaders: initialData.workersLeaders ?? 0,
        knowAboutWcm: initialData.knowAboutWcm || "YouTube Messages",
        readWcmBooks: Boolean(initialData.readWcmBooks),
        attendedProphetMeeting: Boolean(initialData.attendedProphetMeeting),
        meetingHallStage: initialData.meetingHallStage || "Good",
        soundSystem: initialData.soundSystem || "Good",
        accommodationTeam: initialData.accommodationTeam || "Arranged",
        volunteerSupport: initialData.volunteerSupport || "Strong",
        images: Array.isArray(initialData.media)
          ? initialData.media
          : Array.isArray(initialData.images)
          ? initialData.images
          : [],
      });
    };
  }, [initialData, prefill]);

  const [form, setForm] = useState<VerificationFormData>(buildInitialState);
  const [saving, setSaving] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [validationErrors, setValidationErrors] = useState<string[]>([]);

  useEffect(() => {
    setForm(buildInitialState());
    setValidationErrors([]);
  }, [meetingReportId, buildInitialState]);

  const updateField = <K extends keyof VerificationFormData>(
    key: K,
    value: VerificationFormData[K]
  ) => {
    setForm((prev) => ({ ...prev, [key]: value }));
  };

  const handleSaveOrSubmit = async (submit: boolean) => {
    if (!isEditable) {
      toast.error(`Verification Form cannot be modified while status is ${status}.`);
      return;
    }

    if (submit) {
      const errs = validateVerificationForSubmission(form, form.images);
      if (errs.length > 0) {
        setValidationErrors(errs);
        toast.error(errs[0]);
        return;
      }
    }

    setValidationErrors([]);
    if (submit) setSubmitting(true);
    else setSaving(true);

    try {
      const res = await fetch("/api/reports/verification", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          meetingId: meetingReportId,
          submit,
          ...form,
          images: form.images,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        if (Array.isArray(data.details) && data.details.length > 0) {
          setValidationErrors(data.details);
          toast.error(data.details[0]);
        } else {
          toast.error(data.error || "Failed to save Verification Form");
        }
        return;
      }

      toast.success(
        submit
          ? "Verification Form submitted for Zonal Leader → State Leader → Admin review!"
          : "Verification draft saved!"
      );
      if (submit && onSubmitted) await onSubmitted();
      else if (!submit && onSaved) await onSaved();
    } catch {
      toast.error("Network error while saving Verification Form");
    } finally {
      setSaving(false);
      setSubmitting(false);
    }
  };

  const knowOptions = useMemo(() => {
    const base = [...KNOW_ABOUT_WCM_OPTIONS] as string[];
    if (form.knowAboutWcm && !base.includes(form.knowAboutWcm)) {
      base.push(form.knowAboutWcm);
    }
    return base;
  }, [form.knowAboutWcm]);

  return (
    <div className="space-y-6 text-left">
      {/* Form Header & Status */}
      <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-border/70">
        <div>
          <div className="flex items-center gap-2">
            <h2 className="text-base font-bold text-foreground">
              Verification Form
            </h2>
            {meetingReferenceId && (
              <span className="text-xs font-mono font-semibold text-primary bg-primary/10 px-2 py-0.5 rounded">
                {meetingReferenceId}
              </span>
            )}
          </div>
          <p className="text-xs text-muted-foreground mt-0.5">
            Must be approved through Zonal Leader → State Leader → Admin before Attendance & Evaluation unlock.
          </p>
        </div>
        <FormStatusBadge status={status} />
      </div>

      {!isEditable && (
        <div className="p-3.5 rounded-xl bg-amber-500/10 border border-amber-500/30 flex items-center gap-2.5 text-xs text-amber-700 dark:text-amber-300">
          <Lock className="h-4 w-4 shrink-0" />
          <span>
            This Verification Form is currently <strong>{status.replace(/_/g, " ")}</strong> and is read-only.
          </span>
        </div>
      )}

      {validationErrors.length > 0 && (
        <div className="p-3.5 rounded-xl bg-red-500/10 border border-red-500/30 space-y-1 text-xs text-red-600 dark:text-red-400">
          <div className="flex items-center gap-1.5 font-semibold">
            <AlertCircle className="h-4 w-4" />
            <span>Please fix the following before submitting:</span>
          </div>
          <ul className="list-disc pl-5 space-y-0.5">
            {validationErrors.map((err, i) => (
              <li key={i}>{err}</li>
            ))}
          </ul>
        </div>
      )}

      {/* Section 1: Basic Outreach Details */}
      <section className="space-y-4">
        <h3 className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
          Section 1 — Basic Outreach Details
        </h3>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-medium text-foreground mb-1.5">
              Convener Name *
            </label>
            <input
              type="text"
              disabled={!isEditable}
              value={form.convenerName}
              onChange={(e) => updateField("convenerName", e.target.value)}
              className="w-full h-11 rounded-xl border border-border bg-input px-3.5 text-sm text-foreground disabled:opacity-60"
              placeholder="Convener full name"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-foreground mb-1.5">
              Church / Ministry Name *
            </label>
            <input
              type="text"
              disabled={!isEditable}
              value={form.churchMinistryName}
              onChange={(e) => updateField("churchMinistryName", e.target.value)}
              className="w-full h-11 rounded-xl border border-border bg-input px-3.5 text-sm text-foreground disabled:opacity-60"
              placeholder="Church or ministry name"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-foreground mb-1.5">
              State / District / City *
            </label>
            <input
              type="text"
              disabled={!isEditable}
              value={form.stateDistrictCity}
              onChange={(e) => updateField("stateDistrictCity", e.target.value)}
              className="w-full h-11 rounded-xl border border-border bg-input px-3.5 text-sm text-foreground disabled:opacity-60"
              placeholder="e.g. Andhra Pradesh, Konaseema, Amalapuram"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-foreground mb-1.5">
              Contact Number *
            </label>
            <input
              type="tel"
              disabled={!isEditable}
              value={form.contactNumber}
              onChange={(e) => updateField("contactNumber", e.target.value)}
              className="w-full h-11 rounded-xl border border-border bg-input px-3.5 text-sm text-foreground disabled:opacity-60"
              placeholder="10-digit mobile or +91..."
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-foreground mb-1.5">
              Meeting Dates *
            </label>
            <input
              type="text"
              disabled={!isEditable}
              value={form.meetingDates}
              onChange={(e) => updateField("meetingDates", e.target.value)}
              className="w-full h-11 rounded-xl border border-border bg-input px-3.5 text-sm text-foreground disabled:opacity-60"
              placeholder="YYYY-MM-DD"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-foreground mb-1.5">
                Number of Days *
              </label>
              <input
                type="number"
                min={1}
                disabled={!isEditable}
                value={form.numberOfDays}
                onChange={(e) => updateField("numberOfDays", Number(e.target.value) || 0)}
                className="w-full h-11 rounded-xl border border-border bg-input px-3.5 text-sm text-foreground disabled:opacity-60"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-foreground mb-1.5">
                Expected Attendance *
              </label>
              <input
                type="number"
                min={1}
                disabled={!isEditable}
                value={form.expectedAttendance}
                onChange={(e) => updateField("expectedAttendance", Number(e.target.value) || 0)}
                className="w-full h-11 rounded-xl border border-border bg-input px-3.5 text-sm text-foreground disabled:opacity-60"
              />
            </div>
          </div>
        </div>

        {/* Meeting Session */}
        <div>
          <label className="block text-xs font-medium text-foreground mb-2">
            Meeting Session / Time of Day *
          </label>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
            {MEETING_SESSIONS.map((s) => {
              const active = form.meetingSession === s.value;
              return (
                <button
                  key={s.value}
                  type="button"
                  disabled={!isEditable}
                  onClick={() => updateField("meetingSession", s.value)}
                  className={`p-3 rounded-xl border text-left transition-all cursor-pointer disabled:opacity-60 ${
                    active
                      ? "border-primary bg-primary/10 text-foreground ring-1 ring-primary/40"
                      : "border-border bg-card hover:bg-accent text-muted-foreground"
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold text-foreground">{s.label}</span>
                    <Clock className="h-3.5 w-3.5 text-primary" />
                  </div>
                  <span className="text-[11px] text-muted-foreground block mt-0.5">
                    {s.timing}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Travel Mode & Stay Location */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="space-y-2">
            <label className="block text-xs font-medium text-foreground">
              Travel Mode to Location *
            </label>
            <div className="flex flex-wrap gap-2">
              {TRAVEL_MODES.map((mode) => {
                const active = form.travelMode === mode;
                return (
                  <button
                    key={mode}
                    type="button"
                    disabled={!isEditable}
                    onClick={() => updateField("travelMode", mode)}
                    className={`inline-flex items-center gap-1.5 px-3 h-10 rounded-xl border text-xs font-semibold transition-all cursor-pointer disabled:opacity-60 ${
                      active
                        ? "border-primary bg-primary text-white"
                        : "border-border bg-card hover:bg-accent text-foreground"
                    }`}
                  >
                    {getTravelIcon(mode)}
                    <span>{mode}</span>
                  </button>
                );
              })}
            </div>
            {form.travelMode === "Other" && (
              <div className="pt-1">
                <label className="block text-xs font-medium text-foreground mb-1">
                  Please Specify Travel Details *
                </label>
                <input
                  type="text"
                  disabled={!isEditable}
                  value={form.travelOtherDetails}
                  onChange={(e) => updateField("travelOtherDetails", e.target.value)}
                  className="w-full h-11 rounded-xl border border-border bg-input px-3.5 text-sm text-foreground disabled:opacity-60"
                  placeholder="Describe travel arrangement"
                />
              </div>
            )}
          </div>

          <div>
            <label className="block text-xs font-medium text-foreground mb-1.5">
              Stay Location *
            </label>
            <input
              type="text"
              disabled={!isEditable}
              value={form.stayLocation}
              onChange={(e) => updateField("stayLocation", e.target.value)}
              className="w-full h-11 rounded-xl border border-border bg-input px-3.5 text-sm text-foreground disabled:opacity-60"
              placeholder="Hotel / Guest house / Church stay details"
            />
          </div>
        </div>

        {/* Meeting Arranged By / Referred By */}
        <div className="pt-2">
          <PersonSearchSelect
            disabled={!isEditable}
            value={{
              personId: form.arrangedByPersonId,
              name: form.arrangedByName,
              phoneNumber: form.arrangedByPhone,
              notes: form.arrangedByNotes,
            }}
            onChange={(val) => {
              setForm((prev) => ({
                ...prev,
                arrangedByPersonId: val.personId || null,
                arrangedByName: val.name || "",
                arrangedByPhone: val.phoneNumber || "",
                arrangedByNotes: val.notes || "",
              }));
            }}
          />
        </div>
      </section>

      {/* Section 2: Ministry Background */}
      <section className="space-y-3 pt-4 border-t border-border/70">
        <h3 className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
          Section 2 — Ministry Background
        </h3>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div>
            <label className="block text-xs font-medium text-foreground mb-1.5">
              Years of Ministry *
            </label>
            <input
              type="number"
              min={0}
              disabled={!isEditable}
              value={form.yearsOfMinistry}
              onChange={(e) => updateField("yearsOfMinistry", Number(e.target.value) || 0)}
              className="w-full h-11 rounded-xl border border-border bg-input px-3.5 text-sm text-foreground disabled:opacity-60"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-foreground mb-1.5">
              Church Members *
            </label>
            <input
              type="number"
              min={0}
              disabled={!isEditable}
              value={form.churchMembers}
              onChange={(e) => updateField("churchMembers", Number(e.target.value) || 0)}
              className="w-full h-11 rounded-xl border border-border bg-input px-3.5 text-sm text-foreground disabled:opacity-60"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-foreground mb-1.5">
              Workers / Leaders *
            </label>
            <input
              type="number"
              min={0}
              disabled={!isEditable}
              value={form.workersLeaders}
              onChange={(e) => updateField("workersLeaders", Number(e.target.value) || 0)}
              className="w-full h-11 rounded-xl border border-border bg-input px-3.5 text-sm text-foreground disabled:opacity-60"
            />
          </div>
        </div>
      </section>

      {/* Section 3: Connection with WCM */}
      <section className="space-y-4 pt-4 border-t border-border/70">
        <h3 className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
          Section 3 — Connection with WCM
        </h3>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div>
            <label className="block text-xs font-medium text-foreground mb-1.5">
              How did you come to know about WCM?
            </label>
            <select
              disabled={!isEditable}
              value={form.knowAboutWcm}
              onChange={(e) => updateField("knowAboutWcm", e.target.value)}
              className="w-full h-11 rounded-xl border border-border bg-input px-3.5 text-sm text-foreground disabled:opacity-60"
            >
              {knowOptions.map((opt) => (
                <option key={opt} value={opt}>
                  {opt}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-medium text-foreground mb-1.5">
              Have you read WCM books?
            </label>
            <select
              disabled={!isEditable}
              value={String(form.readWcmBooks)}
              onChange={(e) => updateField("readWcmBooks", e.target.value === "true")}
              className="w-full h-11 rounded-xl border border-border bg-input px-3.5 text-sm text-foreground disabled:opacity-60"
            >
              <option value="false">No</option>
              <option value="true">Yes</option>
            </select>
          </div>

          <div>
            <label className="block text-xs font-medium text-foreground mb-1.5">
              Attended Prophet Kiran Paul Garu&apos;s meeting?
            </label>
            <select
              disabled={!isEditable}
              value={String(form.attendedProphetMeeting)}
              onChange={(e) =>
                updateField("attendedProphetMeeting", e.target.value === "true")
              }
              className="w-full h-11 rounded-xl border border-border bg-input px-3.5 text-sm text-foreground disabled:opacity-60"
            >
              <option value="false">No</option>
              <option value="true">Yes</option>
            </select>
          </div>
        </div>
      </section>

      {/* Section 4: Meeting Arrangements & Verification Images */}
      <section className="space-y-4 pt-4 border-t border-border/70">
        <h3 className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
          Section 4 — Meeting Arrangements & Media
        </h3>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <div>
            <label className="block text-xs font-medium text-foreground mb-1.5">
              Meeting Hall / Stage
            </label>
            <select
              disabled={!isEditable}
              value={form.meetingHallStage}
              onChange={(e) => updateField("meetingHallStage", e.target.value)}
              className="w-full h-11 rounded-xl border border-border bg-input px-3.5 text-sm text-foreground disabled:opacity-60"
            >
              {HALL_STAGE_OPTIONS.map((opt) => (
                <option key={opt} value={opt}>
                  {opt}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-medium text-foreground mb-1.5">
              Sound System
            </label>
            <select
              disabled={!isEditable}
              value={form.soundSystem}
              onChange={(e) => updateField("soundSystem", e.target.value)}
              className="w-full h-11 rounded-xl border border-border bg-input px-3.5 text-sm text-foreground disabled:opacity-60"
            >
              {SOUND_SYSTEM_OPTIONS.map((opt) => (
                <option key={opt} value={opt}>
                  {opt}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-medium text-foreground mb-1.5">
              Accommodation for Team
            </label>
            <select
              disabled={!isEditable}
              value={form.accommodationTeam}
              onChange={(e) => updateField("accommodationTeam", e.target.value)}
              className="w-full h-11 rounded-xl border border-border bg-input px-3.5 text-sm text-foreground disabled:opacity-60"
            >
              {ACCOMMODATION_OPTIONS.map((opt) => (
                <option key={opt} value={opt}>
                  {opt}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-medium text-foreground mb-1.5">
              Volunteer Support
            </label>
            <select
              disabled={!isEditable}
              value={form.volunteerSupport}
              onChange={(e) => updateField("volunteerSupport", e.target.value)}
              className="w-full h-11 rounded-xl border border-border bg-input px-3.5 text-sm text-foreground disabled:opacity-60"
            >
              {VOLUNTEER_SUPPORT_OPTIONS.map((opt) => (
                <option key={opt} value={opt}>
                  {opt}
                </option>
              ))}
            </select>
          </div>
        </div>

        <MediaUploader
          category="VERIFICATION_IMAGE"
          recordId={meetingReportId}
          minCount={1}
          maxCount={5}
          disabled={!isEditable}
          value={form.images}
          onChange={(files) => updateField("images", files)}
        />
      </section>

      {/* Action Buttons */}
      {isEditable && (
        <div className="flex flex-wrap items-center justify-end gap-3 pt-4 border-t border-border/70">
          <button
            type="button"
            disabled={saving || submitting}
            onClick={() => handleSaveOrSubmit(false)}
            className="inline-flex items-center gap-2 h-11 px-4 rounded-xl border border-border bg-card hover:bg-accent text-sm font-semibold text-foreground cursor-pointer disabled:opacity-50"
          >
            {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
            <span>Save Draft</span>
          </button>

          <button
            type="button"
            disabled={saving || submitting}
            onClick={() => handleSaveOrSubmit(true)}
            className="inline-flex items-center gap-2 h-11 px-5 rounded-xl bg-primary hover:bg-primary-hover text-sm font-semibold text-white cursor-pointer disabled:opacity-50"
          >
            {submitting ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Send className="h-4 w-4" />
            )}
            <span>Submit Verification</span>
          </button>
        </div>
      )}
    </div>
  );
}
