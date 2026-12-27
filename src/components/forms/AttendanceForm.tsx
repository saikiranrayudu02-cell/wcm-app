"use client";

import { formatDateIST } from "@/lib/date-ist";
import React, { useCallback, useEffect, useRef, useState } from "react";
import { AlertTriangle, Lock } from "lucide-react";
import { toast } from "sonner";
import {
  AttendanceFormData,
  isVerificationFinallyApproved,
  validateAttendanceForSubmission,
} from "@/lib/form-schemas";
import {
  DocumentActionBar,
  DocumentDateField,
  DocumentHeaderMeta,
  DocumentMode,
  DocumentNumberField,
  DocumentSection,
  DocumentTextArea,
  DocumentTextField,
  MinistryDocumentLayout,
} from "@/components/documents/MinistryDocumentPrimitives";

interface AttendanceFormProps {
  meetingReportId: string;
  meetingReferenceId?: string;
  verificationStatus: string;
  status: string;
  initialData?: any;
  scheduledDateIST?: string;
  defaultLocation?: string;
  assignedCoordinatorName?: string;
  documentMeta?: Partial<DocumentHeaderMeta>;
  onDirty?: () => void;
  expectedVersion?: number;
  onSaved?: () => void;
  onSubmitted?: () => void;
}

function mapAttendanceErrorToKey(err: string): string {
  const low = err.toLowerCase();
  if (low.includes("date")) return "date";
  if (low.includes("location") || low.includes("venue")) return "location";
  if (low.includes("field executer")) return "fieldExecuter";
  if (low.includes("coordinator")) return "coordinator";
  if (low.includes("members")) return "membersAttended";
  if (low.includes("pastors")) return "pastorsAttended";
  if (low.includes("headcount")) return "membersAttended";
  if (low.includes("remarks")) return "remarks";
  return "general";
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
  documentMeta,
  onDirty,
  expectedVersion,
  onSaved,
  onSubmitted,
}: AttendanceFormProps) {
  const isLocked = !isVerificationFinallyApproved(verificationStatus);
  const canEdit = !isLocked && (status === "PENDING" || status === "REJECTED");

  const buildInitialState = useCallback((): AttendanceFormData => {
    const initialDate = initialData?.date
      ? formatDateIST(initialData.date)
      : scheduledDateIST || "";

    return {
      date: initialDate,
      location: initialData?.location ?? defaultLocation ?? "",
      fieldExecuter: initialData?.fieldExecuter ?? "",
      coordinator: initialData?.coordinator || assignedCoordinatorName || "",
      membersAttended: initialData?.membersAttended ?? 0,
      pastorsAttended: initialData?.pastorsAttended ?? 0,
      remarks: initialData?.remarks ?? "",
    };
  }, [initialData, scheduledDateIST, defaultLocation, assignedCoordinatorName]);

  const [form, setForm] = useState<AttendanceFormData>(() => buildInitialState());
  const [numericDrafts, setNumericDrafts] = useState<{
    membersAttended?: "";
    pastorsAttended?: "";
  }>({});
  const [mode, setMode] = useState<DocumentMode>(() => (canEdit ? "edit" : "submitted"));
  const [saving, setSaving] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [validationErrors, setValidationErrors] = useState<string[]>([]);

  const isDirtyRef = useRef(false);
  const loadedSyncKeyRef = useRef<string>("");

  const syncKey = `${meetingReportId}::${initialData?.id || "new"}::${status}`;
  useEffect(() => {
    if (loadedSyncKeyRef.current !== syncKey && !isDirtyRef.current) {
      loadedSyncKeyRef.current = syncKey;
      setForm(buildInitialState());
      setNumericDrafts({});
      setFieldErrors({});
      setValidationErrors([]);
    }
  }, [syncKey, buildInitialState]);

  useEffect(() => {
    setMode((prev) => {
      if (!canEdit) return "submitted";
      return prev === "submitted" ? "edit" : prev;
    });
  }, [canEdit]);

  useEffect(() => {
    const handler = (e: BeforeUnloadEvent) => {
      if (isDirtyRef.current && canEdit) {
        e.preventDefault();
        e.returnValue = "";
      }
    };
    window.addEventListener("beforeunload", handler);
    return () => window.removeEventListener("beforeunload", handler);
  }, [canEdit]);

  const updateField = <K extends keyof AttendanceFormData>(
    key: K,
    val: AttendanceFormData[K]
  ) => {
    isDirtyRef.current = true; onDirty?.();
    setForm((prev) => ({ ...prev, [key]: val }));
    if (fieldErrors[key as string]) {
      setFieldErrors((prev) => {
        const next = { ...prev };
        delete next[key as string];
        return next;
      });
    }
  };

  const updateCount = (key: "membersAttended" | "pastorsAttended", val: number | "") => {
    isDirtyRef.current = true; onDirty?.();
    if (val === "") {
      setNumericDrafts((prev) => ({ ...prev, [key]: "" }));
      setForm((prev) => ({ ...prev, [key]: 0 }));
    } else {
      setNumericDrafts((prev) => {
        const next = { ...prev };
        delete next[key];
        return next;
      });
      setForm((prev) => ({ ...prev, [key]: val }));
    }
    if (fieldErrors[key]) {
      setFieldErrors((prev) => {
        const next = { ...prev };
        delete next[key];
        return next;
      });
    }
  };

  const totalHeadcount = (Number(form.membersAttended) || 0) + (Number(form.pastorsAttended) || 0);

  const runValidation = (): boolean => {
    const errors = validateAttendanceForSubmission(form);
    if (errors.length === 0) {
      setValidationErrors([]);
      setFieldErrors({});
      return true;
    }
    const mapped: Record<string, string> = {};
    let firstKey: string | null = null;
    for (const err of errors) {
      const k = mapAttendanceErrorToKey(err);
      if (!mapped[k]) mapped[k] = err;
      if (!firstKey && k !== "general") firstKey = k;
    }
    setValidationErrors(errors);
    setFieldErrors(mapped);
    toast.error(`Please fix ${errors.length} validation issue(s) before submitting.`);
    if (firstKey) {
      setTimeout(() => {
        document
          .querySelector(`[data-field-key="${firstKey}"]`)
          ?.scrollIntoView({ behavior: "smooth", block: "center" });
      }, 50);
    }
    return false;
  };

  const handleSave = async (submit: boolean) => {
    if (saving || submitting) return;
    if (submit && !runValidation()) {
      setMode("edit");
      return;
    }
    if (submit) setSubmitting(true);
    else setSaving(true);

    try {
      const res = await fetch("/api/reports/attendance", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          expectedVersion,
          meetingId: meetingReportId,
          submit,
          ...form,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        if (Array.isArray((json.errors ?? json.details))) setValidationErrors((json.errors ?? json.details));
        throw new Error(json.error || "Failed to save Attendance Register");
      }

      isDirtyRef.current = false;
      setValidationErrors([]);
      setFieldErrors({});
      if (submit) {
        toast.success("Attendance Register submitted for Zonal Leader review.");
        onSubmitted?.();
      } else {
        toast.success("Attendance draft saved.");
        onSaved?.();
      }
    } catch (err: any) {
      toast.error(err.message || "Error saving attendance register.");
    } finally {
      setSaving(false);
      setSubmitting(false);
    }
  };

  if (isLocked) {
    return (
      <div className="max-w-4xl mx-auto p-6 rounded-xl border border-amber-300 dark:border-amber-800/60 bg-amber-50/70 dark:bg-amber-950/20 text-center space-y-2">
        <Lock className="h-7 w-7 text-amber-600 dark:text-amber-400 mx-auto" />
        <h3 className="text-sm font-bold text-[#101F33] dark:text-slate-100">
          Attendance Register Locked
        </h3>
        <p className="text-xs text-slate-600 dark:text-slate-400 max-w-md mx-auto">
          The Verification Document must receive final Admin approval before the Attendance Register unlocks.
        </p>
      </div>
    );
  }

  const headerMeta: DocumentHeaderMeta = {
    title: "ATTENDANCE REGISTER",
    subtitle: "Official Meeting Participation Record",
    meetingReferenceId: meetingReferenceId || documentMeta?.meetingReferenceId,
    churchMinistryName: documentMeta?.churchMinistryName,
    scheduledDate: documentMeta?.scheduledDate || form.date,
    coordinatorName: documentMeta?.coordinatorName || form.coordinator,
    state: documentMeta?.state,
    region: documentMeta?.region,
    zone: documentMeta?.zone,
    district: documentMeta?.district,
    status,
  };

  return (
    <MinistryDocumentLayout
      header={headerMeta}
      mode={mode}
      footer={
        <DocumentActionBar
          mode={mode}
          canEdit={canEdit}
          saving={saving}
          submitting={submitting}
          onSaveDraft={() => handleSave(false)}
          onPreview={() => {
            if (runValidation()) {
              setMode("preview");
              window.scrollTo({ top: 0, behavior: "smooth" });
            }
          }}
          onBackToEdit={() => setMode("edit")}
          onSubmit={() => handleSave(true)}
          submitLabel="Submit Attendance"
        />
      }
    >
      {validationErrors.length > 0 && mode === "edit" && (
        <div className="p-3.5 rounded-lg bg-red-50 dark:bg-red-950/30 border border-red-200 dark:border-red-900/60 space-y-1">
          <div className="flex items-center gap-1.5 text-red-700 dark:text-red-300 font-bold text-xs">
            <AlertTriangle className="h-4 w-4 shrink-0" />
            <span>Please complete the required fields:</span>
          </div>
          <ul className="list-disc list-inside text-xs text-red-600 dark:text-red-300 space-y-0.5 pl-1">
            {validationErrors.map((err, i) => (
              <li key={i}>{err}</li>
            ))}
          </ul>
        </div>
      )}

      {/* Section 01 — Meeting Information */}
      <DocumentSection number="01" title="Meeting Information">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-x-6 gap-y-4">
          <DocumentDateField
            fieldKey="date"
            label="Meeting Date"
            value={form.date}
            onChange={(v) => updateField("date", v)}
            required
            mode={mode}
            error={fieldErrors.date}
          />
          <DocumentTextField
            fieldKey="location"
            label="Location / Venue"
            value={form.location}
            onChange={(v) => updateField("location", v)}
            required
            placeholder="Village, church hall, or venue address"
            mode={mode}
            error={fieldErrors.location}
          />
          <DocumentTextField
            fieldKey="fieldExecuter"
            label="Field Executer"
            value={form.fieldExecuter}
            onChange={(v) => updateField("fieldExecuter", v)}
            required
            placeholder="Name of field executer"
            mode={mode}
            error={fieldErrors.fieldExecuter}
          />
          <DocumentTextField
            fieldKey="coordinator"
            label="Coordinator Name"
            value={form.coordinator}
            onChange={(v) => updateField("coordinator", v)}
            required
            placeholder="Assigned coordinator name"
            mode={mode}
            error={fieldErrors.coordinator}
          />
        </div>
      </DocumentSection>

      {/* Section 02 — Participation Record */}
      <DocumentSection number="02" title="Participation Record">
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 items-end">
          <DocumentNumberField
            fieldKey="membersAttended"
            label="Members Attended"
            value={numericDrafts.membersAttended === "" ? "" : form.membersAttended}
            onChange={(v) => updateCount("membersAttended", v)}
            min={0}
            required
            large
            mode={mode}
            error={fieldErrors.membersAttended}
          />
          <DocumentNumberField
            fieldKey="pastorsAttended"
            label="Pastors Attended"
            value={numericDrafts.pastorsAttended === "" ? "" : form.pastorsAttended}
            onChange={(v) => updateCount("pastorsAttended", v)}
            min={0}
            required
            large
            mode={mode}
            error={fieldErrors.pastorsAttended}
          />
          <div className="rounded-xl border border-[#B99A60]/50 bg-[#101F33] text-white px-4 py-3 flex items-center justify-between">
            <div>
              <p className="text-[10px] font-bold uppercase tracking-wider text-[#E8D5AE]">
                Total Headcount
              </p>
              <p className="text-[10px] text-slate-300">Members + Pastors</p>
            </div>
            <p className="text-2xl font-bold tabular-nums text-white">{totalHeadcount}</p>
          </div>
        </div>
      </DocumentSection>

      {/* Section 03 — Remarks & Highlights */}
      <DocumentSection number="03" title="Remarks & Highlights">
        <DocumentTextArea
          fieldKey="remarks"
          label="Remarks / Highlights"
          value={form.remarks}
          onChange={(v) => updateField("remarks", v)}
          required
          minRows={4}
          placeholder="Record key meeting highlights, testimonies, and attendance notes..."
          mode={mode}
          error={fieldErrors.remarks}
        />
      </DocumentSection>
    </MinistryDocumentLayout>
  );
}
