"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Bus, Car, Compass, Plane, Train, AlertTriangle } from "lucide-react";
import { toast } from "sonner";
import {
  ACCOMMODATION_OPTIONS,
  HALL_STAGE_OPTIONS,
  KNOW_ABOUT_WCM_OPTIONS,
  MEETING_SESSIONS,
  SOUND_SYSTEM_OPTIONS,
  TRAVEL_MODES,
  VOLUNTEER_SUPPORT_OPTIONS,
  VerificationFormData,
  MediaItem,
  validateVerificationForSubmission,
} from "@/lib/form-schemas";
import { PersonSearchSelect } from "@/components/person-search-select";
import {
  DocumentActionBar,
  DocumentChoiceField,
  DocumentHeaderMeta,
  DocumentMode,
  DocumentNumberField,
  DocumentReadOnlyValue,
  DocumentSection,
  DocumentSelectField,
  DocumentTextField,
  MinistryDocumentLayout,
} from "@/components/documents/MinistryDocumentPrimitives";
import { DocumentMediaGallery } from "@/components/documents/DocumentMediaGallery";

interface VerificationFormProps {
  meetingReportId: string;
  meetingReferenceId?: string;
  status: string;
  initialData?: any;
  prefill?: {
    convenerName?: string;
    contactNumber?: string;
    stateDistrictCity?: string;
    meetingDates?: string;
    meetingSession?: string;
    travelMode?: string;
    stayLocation?: string;
  };
  documentMeta?: Partial<DocumentHeaderMeta>;
  onDirty?: () => void;
  expectedVersion?: number;
  onSaved?: () => void;
  onSubmitted?: () => void;
}

const SESSION_HINTS: Record<string, string> = {
  Morning: "09:00 AM – 12:00 PM",
  Afternoon: "01:00 PM – 04:00 PM",
  Evening: "05:00 PM – 09:00 PM",
};

const TRAVEL_ICONS: Record<string, React.ReactNode> = {
  Car: <Car className="h-3.5 w-3.5" />,
  Flight: <Plane className="h-3.5 w-3.5" />,
  Train: <Train className="h-3.5 w-3.5" />,
  Bus: <Bus className="h-3.5 w-3.5" />,
  Other: <Compass className="h-3.5 w-3.5" />,
};

const VERIFICATION_SECTIONS = [
  { id: "v-sec-01", num: "01", label: "Particulars" },
  { id: "v-sec-02", num: "02", label: "Travel & Hospitality" },
  { id: "v-sec-03", num: "03", label: "Ministry" },
  { id: "v-sec-04", num: "04", label: "WCM Connection" },
  { id: "v-sec-05", num: "05", label: "Arrangements" },
  { id: "v-sec-06", num: "06", label: "Photos" },
];

function mapVerificationErrorToKey(err: string): string {
  const low = err.toLowerCase();
  if (low.includes("convener")) return "convenerName";
  if (low.includes("church")) return "churchMinistryName";
  if (low.includes("state") || low.includes("district")) return "stateDistrictCity";
  if (low.includes("contact")) return "contactNumber";
  if (low.includes("meeting date")) return "meetingDates";
  if (low.includes("days")) return "numberOfDays";
  if (low.includes("expected attendance")) return "expectedAttendance";
  if (low.includes("session")) return "meetingSession";
  if (low.includes("other travel")) return "travelOtherDetails";
  if (low.includes("travel")) return "travelMode";
  if (low.includes("stay")) return "stayLocation";
  if (low.includes("photo") || low.includes("image")) return "images";
  return "general";
}

export function VerificationForm({
  meetingReportId,
  meetingReferenceId,
  status,
  initialData,
  prefill,
  documentMeta,
  onDirty,
  expectedVersion,
  onSaved,
  onSubmitted,
}: VerificationFormProps) {
  const canEdit = status === "PENDING" || status === "REJECTED";

  const buildInitialState = useCallback((): VerificationFormData => {
    const rawMedia: MediaItem[] = Array.isArray(initialData?.media)
      ? initialData.media
      : Array.isArray(initialData?.images)
      ? initialData.images
      : [];

    const validImages = rawMedia.map((m: any) => ({
      id: m.id,
      fileName: m.fileName || "photo.jpg",
      storagePath: m.storagePath || m.fileUrl,
      fileUrl: m.fileUrl,
      fileSize: m.fileSize || 0,
      mimeType: m.mimeType || "image/jpeg",
      mediaType: "IMAGE" as const,
    }));

    return {
      convenerName: initialData?.convenerName ?? prefill?.convenerName ?? "",
      churchMinistryName: initialData?.churchMinistryName ?? "",
      stateDistrictCity: initialData?.stateDistrictCity ?? prefill?.stateDistrictCity ?? "",
      contactNumber: initialData?.contactNumber ?? prefill?.contactNumber ?? "",
      meetingDates: initialData?.meetingDates || prefill?.meetingDates || "",
      numberOfDays: initialData?.numberOfDays ?? 1,
      expectedAttendance: initialData?.expectedAttendance ?? 100,
      meetingSession: initialData?.meetingSession ?? prefill?.meetingSession ?? "Morning",
      travelMode: initialData?.travelMode ?? prefill?.travelMode ?? "",
      travelOtherDetails: initialData?.travelOtherDetails ?? "",
      stayLocation: initialData?.stayLocation ?? prefill?.stayLocation ?? "",
      arrangedByPersonId: initialData?.arrangedByPersonId ?? null,
      arrangedByName: initialData?.arrangedByName ?? "",
      arrangedByPhone: initialData?.arrangedByPhone ?? "",
      arrangedByNotes: initialData?.arrangedByNotes ?? "",
      yearsOfMinistry: initialData?.yearsOfMinistry ?? 0,
      churchMembers: initialData?.churchMembers ?? 0,
      workersLeaders: initialData?.workersLeaders ?? 0,
      knowAboutWcm: initialData?.knowAboutWcm ?? "YouTube Messages",
      readWcmBooks: Boolean(initialData?.readWcmBooks ?? false),
      attendedProphetMeeting: Boolean(initialData?.attendedProphetMeeting ?? false),
      meetingHallStage: initialData?.meetingHallStage ?? "Good",
      soundSystem: initialData?.soundSystem ?? "Good",
      accommodationTeam: initialData?.accommodationTeam ?? "Arranged",
      volunteerSupport: initialData?.volunteerSupport ?? "Strong",
      images: validImages,
    };
  }, [initialData, prefill]);

  const [form, setForm] = useState<VerificationFormData>(() => buildInitialState());
  const [numericDrafts, setNumericDrafts] = useState<{
    numberOfDays?: "";
    expectedAttendance?: "";
    yearsOfMinistry?: "";
    churchMembers?: "";
    workersLeaders?: "";
  }>({});
  const [mode, setMode] = useState<DocumentMode>(() => (canEdit ? "edit" : "submitted"));
  const [photoBlocked, setPhotoBlocked] = useState(false);
  const mediaBlocked = photoBlocked;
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

  const updateField = <K extends keyof VerificationFormData>(
    key: K,
    val: VerificationFormData[K]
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

  const numVal = (
    key: "numberOfDays" | "expectedAttendance" | "yearsOfMinistry" | "churchMembers" | "workersLeaders"
  ): number | "" => {
    if (numericDrafts[key] === "") return "";
    return form[key];
  };

  const updateNumField = (
    key: "numberOfDays" | "expectedAttendance" | "yearsOfMinistry" | "churchMembers" | "workersLeaders",
    val: number | ""
  ) => {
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

  const runValidation = (): boolean => {
    const errors = validateVerificationForSubmission(form, form.images);
    if (errors.length === 0) {
      setValidationErrors([]);
      setFieldErrors({});
      return true;
    }
    const mapped: Record<string, string> = {};
    let firstKey: string | null = null;
    for (const err of errors) {
      const k = mapVerificationErrorToKey(err);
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
    if (saving || submitting || mediaBlocked) return;
    if (submit && !runValidation()) {
      setMode("edit");
      return;
    }

    if (submit) setSubmitting(true);
    else setSaving(true);

    try {
      const res = await fetch("/api/reports/verification", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          expectedVersion,
          meetingId: meetingReportId,
          submit,
          ...form,
          images: form.images,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        if (Array.isArray((json.errors ?? json.details))) {
          setValidationErrors((json.errors ?? json.details));
        }
        throw new Error(json.error || "Failed to save Verification Form");
      }

      isDirtyRef.current = false;
      setValidationErrors([]);
      setFieldErrors({});
      if (submit) {
        toast.success("Verification Document submitted for Zonal Leader review.");
        onSubmitted?.();
      } else {
        toast.success("Verification draft saved.");
        onSaved?.();
      }
    } catch (err: any) {
      toast.error(err.message || "Error saving verification document.");
    } finally {
      setSaving(false);
      setSubmitting(false);
    }
  };

  const knowAboutOptions = useMemo(() => {
    const base = [...KNOW_ABOUT_WCM_OPTIONS];
    if (form.knowAboutWcm && !base.includes(form.knowAboutWcm as any)) {
      base.push(form.knowAboutWcm as any);
    }
    return base.map((o) => ({ value: o, label: o }));
  }, [form.knowAboutWcm]);

  const headerMeta: DocumentHeaderMeta = {
    title: "OUTREACH VERIFICATION",
    subtitle: "Pre-Meeting Documentation",
    meetingReferenceId: meetingReferenceId || documentMeta?.meetingReferenceId,
    churchMinistryName: form.churchMinistryName || documentMeta?.churchMinistryName,
    scheduledDate: documentMeta?.scheduledDate || form.meetingDates,
    coordinatorName: documentMeta?.coordinatorName,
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
      sections={VERIFICATION_SECTIONS}
      footer={
        <DocumentActionBar
          mode={mode}
          canEdit={canEdit}
          blocked={mediaBlocked}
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
          submitLabel="Submit Verification"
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

      {/* Section 01 — Meeting Particulars */}
      <DocumentSection id="v-sec-01" number="01" title="Meeting Particulars">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-x-6 gap-y-4">
          <DocumentTextField
            fieldKey="convenerName"
            label="Convener Name"
            value={form.convenerName}
            onChange={(v) => updateField("convenerName", v)}
            required
            placeholder="Full name of host pastor / convener"
            mode={mode}
            error={fieldErrors.convenerName}
          />
          <DocumentTextField
            fieldKey="churchMinistryName"
            label="Church / Ministry Name"
            value={form.churchMinistryName}
            onChange={(v) => updateField("churchMinistryName", v)}
            required
            placeholder="Exact church or ministry name"
            mode={mode}
            error={fieldErrors.churchMinistryName}
          />
          <DocumentTextField
            fieldKey="stateDistrictCity"
            label="State / District / City"
            value={form.stateDistrictCity}
            onChange={(v) => updateField("stateDistrictCity", v)}
            required
            placeholder="e.g. Andhra Pradesh, Konaseema, Amalapuram"
            mode={mode}
            error={fieldErrors.stateDistrictCity}
          />
          <DocumentTextField
            fieldKey="contactNumber"
            label="Contact Number"
            type="tel"
            value={form.contactNumber}
            onChange={(v) => updateField("contactNumber", v)}
            required
            placeholder="10-digit mobile number"
            mode={mode}
            error={fieldErrors.contactNumber}
          />
          <DocumentTextField
            fieldKey="meetingDates"
            label="Meeting Dates"
            value={form.meetingDates}
            onChange={(v) => updateField("meetingDates", v)}
            required
            placeholder="YYYY-MM-DD"
            mode={mode}
            error={fieldErrors.meetingDates}
          />
          <div className="grid grid-cols-2 gap-4">
            <DocumentNumberField
              fieldKey="numberOfDays"
              label="Number of Days"
              value={numVal("numberOfDays")}
              onChange={(v) => updateNumField("numberOfDays", v)}
              min={1}
              required
              mode={mode}
              error={fieldErrors.numberOfDays}
            />
            <DocumentNumberField
              fieldKey="expectedAttendance"
              label="Expected Attendance"
              value={numVal("expectedAttendance")}
              onChange={(v) => updateNumField("expectedAttendance", v)}
              min={1}
              required
              mode={mode}
              error={fieldErrors.expectedAttendance}
            />
          </div>
        </div>
      </DocumentSection>

      {/* Section 02 — Travel & Hospitality */}
      <DocumentSection id="v-sec-02" number="02" title="Travel & Hospitality">
        <div className="space-y-4">
          <DocumentChoiceField
            fieldKey="meetingSession"
            label="Meeting Session"
            value={form.meetingSession}
            options={MEETING_SESSIONS.map((s) => ({
              value: s.value,
              label: s.label,
              hint: SESSION_HINTS[s.value],
            }))}
            onChange={(v) => updateField("meetingSession", v)}
            required
            mode={mode}
            error={fieldErrors.meetingSession}
          />

          <DocumentChoiceField
            fieldKey="travelMode"
            label="Travel Mode"
            value={form.travelMode}
            options={TRAVEL_MODES.map((m) => ({
              value: m,
              label: m,
              icon: TRAVEL_ICONS[m],
            }))}
            onChange={(v) => updateField("travelMode", v)}
            required
            mode={mode}
            error={fieldErrors.travelMode}
          />

          <div className="grid grid-cols-1 md:grid-cols-2 gap-x-6 gap-y-4">
            {form.travelMode === "Other" && (
              <DocumentTextField
                fieldKey="travelOtherDetails"
                label="Other Travel Details"
                value={form.travelOtherDetails || ""}
                onChange={(v) => updateField("travelOtherDetails", v)}
                required
                placeholder="Specify travel arrangements"
                mode={mode}
                error={fieldErrors.travelOtherDetails}
              />
            )}
            <DocumentTextField
              fieldKey="stayLocation"
              label="Stay Location"
              value={form.stayLocation}
              onChange={(v) => updateField("stayLocation", v)}
              required
              placeholder="Hotel, guesthouse, or host residence"
              mode={mode}
              error={fieldErrors.stayLocation}
              className={form.travelMode === "Other" ? "" : "md:col-span-2"}
            />
          </div>

          {mode === "edit" ? (
            <div className="pt-1">
              <PersonSearchSelect
                value={{
                  personId: form.arrangedByPersonId || null,
                  name: form.arrangedByName || "",
                  phoneNumber: form.arrangedByPhone || "",
                  notes: form.arrangedByNotes || "",
                }}
                onChange={(val) => {
                  isDirtyRef.current = true; onDirty?.();
                  setForm((prev) => ({
                    ...prev,
                    arrangedByPersonId: val.personId ?? null,
                    arrangedByName: val.name || "",
                    arrangedByPhone: val.phoneNumber || "",
                    arrangedByNotes: val.notes || "",
                  }));
                }}
                disabled={false}
              />
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-3 gap-x-6 gap-y-3 pt-1">
              <DocumentReadOnlyValue label="Meeting Arranged By" value={form.arrangedByName} />
              <DocumentReadOnlyValue label="Arranged By Phone" value={form.arrangedByPhone} />
              <DocumentReadOnlyValue label="Arranged By Notes" value={form.arrangedByNotes} multiline />
            </div>
          )}
        </div>
      </DocumentSection>

      {/* Section 03 — Ministry Background */}
      <DocumentSection id="v-sec-03" number="03" title="Ministry Background">
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-x-6 gap-y-4">
          <DocumentNumberField
            fieldKey="yearsOfMinistry"
            label="Years of Ministry"
            value={numVal("yearsOfMinistry")}
            onChange={(v) => updateNumField("yearsOfMinistry", v)}
            min={0}
            large
            mode={mode}
          />
          <DocumentNumberField
            fieldKey="churchMembers"
            label="Church Members"
            value={numVal("churchMembers")}
            onChange={(v) => updateNumField("churchMembers", v)}
            min={0}
            large
            mode={mode}
          />
          <DocumentNumberField
            fieldKey="workersLeaders"
            label="Workers / Leaders"
            value={numVal("workersLeaders")}
            onChange={(v) => updateNumField("workersLeaders", v)}
            min={0}
            large
            mode={mode}
          />
        </div>
      </DocumentSection>

      {/* Section 04 — Connection with WCM */}
      <DocumentSection id="v-sec-04" number="04" title="Connection with WCM">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-x-6 gap-y-4">
          <DocumentSelectField
            fieldKey="knowAboutWcm"
            label="How did you come to know about WCM?"
            value={form.knowAboutWcm}
            options={knowAboutOptions}
            onChange={(v) => updateField("knowAboutWcm", v)}
            mode={mode}
          />
          <DocumentChoiceField
            fieldKey="readWcmBooks"
            label="Have you read WCM Books?"
            value={form.readWcmBooks ? "true" : "false"}
            options={[
              { value: "true", label: "Yes" },
              { value: "false", label: "No" },
            ]}
            onChange={(v) => updateField("readWcmBooks", v === "true")}
            mode={mode}
          />
          <DocumentChoiceField
            fieldKey="attendedProphetMeeting"
            label="Attended Prophet Kiran Paul Garu's Meeting?"
            value={form.attendedProphetMeeting ? "true" : "false"}
            options={[
              { value: "true", label: "Yes" },
              { value: "false", label: "No" },
            ]}
            onChange={(v) => updateField("attendedProphetMeeting", v === "true")}
            mode={mode}
          />
        </div>
      </DocumentSection>

      {/* Section 05 — Meeting Arrangements */}
      <DocumentSection id="v-sec-05" number="05" title="Meeting Arrangements">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-x-6 gap-y-4">
          <DocumentSelectField
            fieldKey="meetingHallStage"
            label="Meeting Hall / Stage"
            value={form.meetingHallStage}
            options={HALL_STAGE_OPTIONS.map((o) => ({ value: o, label: o }))}
            onChange={(v) => updateField("meetingHallStage", v)}
            mode={mode}
          />
          <DocumentSelectField
            fieldKey="soundSystem"
            label="Sound System"
            value={form.soundSystem}
            options={SOUND_SYSTEM_OPTIONS.map((o) => ({ value: o, label: o }))}
            onChange={(v) => updateField("soundSystem", v)}
            mode={mode}
          />
          <DocumentSelectField
            fieldKey="accommodationTeam"
            label="Accommodation for Team"
            value={form.accommodationTeam}
            options={ACCOMMODATION_OPTIONS.map((o) => ({ value: o, label: o }))}
            onChange={(v) => updateField("accommodationTeam", v)}
            mode={mode}
          />
          <DocumentSelectField
            fieldKey="volunteerSupport"
            label="Volunteer Support"
            value={form.volunteerSupport}
            options={VOLUNTEER_SUPPORT_OPTIONS.map((o) => ({ value: o, label: o }))}
            onChange={(v) => updateField("volunteerSupport", v)}
            mode={mode}
          />
        </div>
      </DocumentSection>

      {/* Section 06 — Photographic Evidence */}
      <DocumentSection id="v-sec-06" number="06" title="Photographic Evidence" subtitle="1–5 Photographs">
        <div data-field-key="images">
          <DocumentMediaGallery onBlocked={setPhotoBlocked}
            images={form.images}
            onChange={(imgs) => updateField("images", imgs)}
            category="VERIFICATION_IMAGE"
            recordId={meetingReportId || "draft"}
            minImages={1}
            maxImages={5}
            editable={mode === "edit"}
            label="Verification Photographs"
            error={fieldErrors.images}
          />
        </div>
      </DocumentSection>
    </MinistryDocumentLayout>
  );
}
