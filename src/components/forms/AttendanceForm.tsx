"use client";

import React, { useEffect, useMemo, useState } from "react";
import { Loader2, Lock, Save, Send, Users, AlertCircle } from "lucide-react";
import { toast } from "sonner";
import { FormStatusBadge } from "@/components/form-status-badge";
import {
  AttendanceFormData,
  createEmptyAttendanceForm,
  isFormEditableByCoordinator,
  isVerificationFinallyApproved,
  validateAttendanceForSubmission,
} from "@/lib/form-schemas";

interface AttendanceFormProps {
  meetingReportId: string;
  meetingReferenceId?: string | null;
  verificationStatus: string;
  status: string;
  initialData: any;
  scheduledDateIST?: string;
  defaultLocation?: string;
  assignedCoordinatorName?: string;
  onSaved?: () => Promise<void> | void;
  onSubmitted?: () => Promise<void> | void;
}

export function AttendanceForm({
  meetingReportId,
  meetingReferenceId,
  verificationStatus,
  status,
  initialData,
  scheduledDateIST,
  defaultLocation,
  assignedCoordinatorName,
  onSaved,
  onSubmitted,
}: AttendanceFormProps) {
  const isUnlocked = isVerificationFinallyApproved(verificationStatus);
  const isEditable = isUnlocked && isFormEditableByCoordinator(status);

  const buildInitial = useMemo(() => {
    return () => {
      const dateStr = initialData?.date
        ? new Date(initialData.date).toISOString().split("T")[0]
        : scheduledDateIST || "";

      return createEmptyAttendanceForm({
        date: dateStr,
        location: initialData?.location || defaultLocation || "",
        fieldExecuter: initialData?.fieldExecuter || "",
        coordinator: initialData?.coordinator || assignedCoordinatorName || "",
        membersAttended: initialData?.membersAttended ?? 0,
        pastorsAttended: initialData?.pastorsAttended ?? 0,
        remarks: initialData?.remarks || "",
      });
    };
  }, [initialData, scheduledDateIST, defaultLocation, assignedCoordinatorName]);

  const [form, setForm] = useState<AttendanceFormData>(buildInitial);
  const [saving, setSaving] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [validationErrors, setValidationErrors] = useState<string[]>([]);

  useEffect(() => {
    setForm(buildInitial());
    setValidationErrors([]);
  }, [meetingReportId, buildInitial]);

  const totalHeadcount =
    (Number(form.membersAttended) || 0) + (Number(form.pastorsAttended) || 0);

  const handleSaveOrSubmit = async (submit: boolean) => {
    if (!isUnlocked) {
      toast.error("Attendance Form is locked until Verification receives final Admin approval.");
      return;
    }
    if (!isEditable) {
      toast.error(`Attendance Form cannot be edited while status is ${status}.`);
      return;
    }

    if (submit) {
      const errs = validateAttendanceForSubmission(form);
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
      const res = await fetch("/api/reports/attendance", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          meetingId: meetingReportId,
          submit,
          ...form,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        if (Array.isArray(data.details) && data.details.length > 0) {
          setValidationErrors(data.details);
          toast.error(data.details[0]);
        } else {
          toast.error(data.error || "Failed to save Attendance Form");
        }
        return;
      }

      toast.success(
        submit
          ? "Attendance Form submitted for Zonal Leader → State Leader → Admin review!"
          : "Attendance draft saved!"
      );
      if (submit && onSubmitted) await onSubmitted();
      else if (!submit && onSaved) await onSaved();
    } catch {
      toast.error("Network error saving Attendance Form");
    } finally {
      setSaving(false);
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-5 text-left">
      <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-border/70">
        <div>
          <div className="flex items-center gap-2">
            <h2 className="text-base font-bold text-foreground">
              Attendance Form
            </h2>
            {meetingReferenceId && (
              <span className="text-xs font-mono font-semibold text-primary bg-primary/10 px-2 py-0.5 rounded">
                {meetingReferenceId}
              </span>
            )}
          </div>
          <p className="text-xs text-muted-foreground mt-0.5">
            Record exact member and pastor attendance for the scheduled outreach meeting.
          </p>
        </div>
        <FormStatusBadge status={status} isLocked={!isUnlocked} />
      </div>

      {!isUnlocked ? (
        <div className="p-4 rounded-xl bg-muted/60 border border-border flex items-start gap-3 text-xs text-muted-foreground">
          <Lock className="h-4 w-4 shrink-0 mt-0.5" />
          <div>
            <p className="font-semibold text-foreground">Attendance Form Locked</p>
            <p className="mt-0.5">
              This form unlocks only after the Verification Form receives final Admin approval (current Verification status:{" "}
              <strong>{verificationStatus.replace(/_/g, " ")}</strong>).
            </p>
          </div>
        </div>
      ) : !isEditable ? (
        <div className="p-3.5 rounded-xl bg-amber-500/10 border border-amber-500/30 flex items-center gap-2.5 text-xs text-amber-700 dark:text-amber-300">
          <Lock className="h-4 w-4 shrink-0" />
          <span>
            Attendance Form is currently <strong>{status.replace(/_/g, " ")}</strong> and is read-only.
          </span>
        </div>
      ) : null}

      {validationErrors.length > 0 && (
        <div className="p-3.5 rounded-xl bg-red-500/10 border border-red-500/30 space-y-1 text-xs text-red-600 dark:text-red-400">
          <div className="flex items-center gap-1.5 font-semibold">
            <AlertCircle className="h-4 w-4" />
            <span>Please fix the following:</span>
          </div>
          <ul className="list-disc pl-5 space-y-0.5">
            {validationErrors.map((err, i) => (
              <li key={i}>{err}</li>
            ))}
          </ul>
        </div>
      )}

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div>
          <label className="block text-xs font-medium text-foreground mb-1.5">
            Meeting Date *
          </label>
          <input
            type="date"
            disabled={!isEditable}
            value={form.date}
            onChange={(e) => setForm((p) => ({ ...p, date: e.target.value }))}
            className="w-full h-11 rounded-xl border border-border bg-input px-3.5 text-sm text-foreground disabled:opacity-60"
          />
        </div>

        <div>
          <label className="block text-xs font-medium text-foreground mb-1.5">
            Location / Venue *
          </label>
          <input
            type="text"
            disabled={!isEditable}
            value={form.location}
            onChange={(e) => setForm((p) => ({ ...p, location: e.target.value }))}
            className="w-full h-11 rounded-xl border border-border bg-input px-3.5 text-sm text-foreground disabled:opacity-60"
            placeholder="Venue / Village / District"
          />
        </div>

        <div>
          <label className="block text-xs font-medium text-foreground mb-1.5">
            Field Executer *
          </label>
          <input
            type="text"
            disabled={!isEditable}
            value={form.fieldExecuter}
            onChange={(e) => setForm((p) => ({ ...p, fieldExecuter: e.target.value }))}
            className="w-full h-11 rounded-xl border border-border bg-input px-3.5 text-sm text-foreground disabled:opacity-60"
            placeholder="Field executer name"
          />
        </div>

        <div>
          <label className="block text-xs font-medium text-foreground mb-1.5">
            Coordinator Name *
          </label>
          <input
            type="text"
            disabled={!isEditable}
            value={form.coordinator}
            onChange={(e) => setForm((p) => ({ ...p, coordinator: e.target.value }))}
            className="w-full h-11 rounded-xl border border-border bg-input px-3.5 text-sm text-foreground disabled:opacity-60"
            placeholder="Assigned Coordinator name"
          />
        </div>

        <div>
          <label className="block text-xs font-medium text-foreground mb-1.5">
            Members Attended
          </label>
          <input
            type="number"
            min={0}
            step={1}
            disabled={!isEditable}
            value={form.membersAttended}
            onChange={(e) =>
              setForm((p) => ({ ...p, membersAttended: Math.max(0, parseInt(e.target.value || "0", 10) || 0) }))
            }
            className="w-full h-11 rounded-xl border border-border bg-input px-3.5 text-sm text-foreground disabled:opacity-60"
          />
        </div>

        <div>
          <label className="block text-xs font-medium text-foreground mb-1.5">
            Pastors Attended
          </label>
          <input
            type="number"
            min={0}
            step={1}
            disabled={!isEditable}
            value={form.pastorsAttended}
            onChange={(e) =>
              setForm((p) => ({ ...p, pastorsAttended: Math.max(0, parseInt(e.target.value || "0", 10) || 0) }))
            }
            className="w-full h-11 rounded-xl border border-border bg-input px-3.5 text-sm text-foreground disabled:opacity-60"
          />
        </div>
      </div>

      {/* Calculated Total Headcount */}
      <div className="p-3.5 rounded-xl bg-primary/5 border border-primary/20 flex items-center justify-between">
        <span className="text-xs font-semibold text-foreground flex items-center gap-2">
          <Users className="h-4 w-4 text-primary" />
          Total Headcount
        </span>
        <span className="text-lg font-bold text-primary">{totalHeadcount}</span>
      </div>

      <div>
        <label className="block text-xs font-medium text-foreground mb-1.5">
          Remarks / Highlights *
        </label>
        <textarea
          rows={3}
          disabled={!isEditable}
          value={form.remarks}
          onChange={(e) => setForm((p) => ({ ...p, remarks: e.target.value }))}
          className="w-full rounded-xl border border-border bg-input p-3.5 text-sm text-foreground disabled:opacity-60"
          placeholder="Attendance observations and meeting highlights"
        />
      </div>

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
            <span>Submit Attendance</span>
          </button>
        </div>
      )}
    </div>
  );
}
