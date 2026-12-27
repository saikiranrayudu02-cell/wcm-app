"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import { AlertTriangle, Lock } from "lucide-react";
import { toast } from "sonner";
import {
  CONGREGATION_RESPONSE_OPTIONS,
  FUTURE_OPPORTUNITIES_OPTIONS,
  LOCAL_INFLUENCE_OPTIONS,
  MediaItem,
  OUTCOME_OPTIONS,
  PASTOR_NETWORK_OPTIONS,
  EvaluationFormData,
  isVerificationFinallyApproved,
  validateEvaluationForSubmission,
} from "@/lib/form-schemas";
import { formatDateIST } from "@/lib/date-ist";
import {
  DocumentActionBar,
  DocumentChoiceField,
  DocumentDateField,
  DocumentHeaderMeta,
  DocumentMode,
  DocumentMultiCheckField,
  DocumentNumberField,
  DocumentSection,
  DocumentSelectField,
  DocumentTextArea,
  DocumentTextField,
  MinistryDocumentLayout,
} from "@/components/documents/MinistryDocumentPrimitives";
import { DocumentMediaGallery } from "@/components/documents/DocumentMediaGallery";
import { DocumentVideoUploader } from "@/components/documents/DocumentVideoUploader";

interface EvaluationFormProps {
  meetingReportId: string;
  meetingReferenceId?: string;
  verificationStatus: string;
  status: string;
  initialData?: any;
  assignedCoordinatorName?: string;
  documentMeta?: Partial<DocumentHeaderMeta>;
  onDirty?: () => void;
  expectedVersion?: number;
  onSaved?: () => void;
  onSubmitted?: () => void;
}

const EVALUATION_SECTIONS = [
  { id: "e-sec-01", num: "01", label: "Assessment" },
  { id: "e-sec-02", num: "02", label: "Opportunities" },
  { id: "e-sec-03", num: "03", label: "Observations" },
  { id: "e-sec-04", num: "04", label: "Evidence" },
  { id: "e-sec-05", num: "05", label: "Sign-Off" },
];

function mapEvaluationErrorToKey(err: string): string {
  const low = err.toLowerCase();
  if (low.includes("outcome")) return "overallMeetingOutcome";
  if (low.includes("congregation")) return "congregationResponse";
  if (low.includes("following wcm")) return "followingWcmMembersCount";
  if (low.includes("strengths")) return "strengthsObserved";
  if (low.includes("challenges")) return "challengesObserved";
  if (low.includes("opportunity for wcm")) return "opportunityForWcm";
  if (low.includes("coordinator")) return "coordinatorName";
  if (low.includes("designation")) return "designation";
  if (low.includes("signature")) return "signature";
  if (low.includes("photo") || low.includes("image")) return "images";
  if (low.includes("video")) return "videos";
  return "general";
}

export function EvaluationForm({
  meetingReportId,
  meetingReferenceId,
  verificationStatus,
  status,
  initialData,
  assignedCoordinatorName,
  documentMeta,
  onDirty,
  expectedVersion,
  onSaved,
  onSubmitted,
}: EvaluationFormProps) {
  const isLocked = !isVerificationFinallyApproved(verificationStatus);
  const canEdit = !isLocked && (status === "PENDING" || status === "REJECTED");

  const buildInitialState = useCallback((): EvaluationFormData => {
    const rawMedia: any[] = Array.isArray(initialData?.media) ? initialData.media : [];
    const existingImages: MediaItem[] = rawMedia
      .filter((m) => m.mediaType !== "VIDEO")
      .map((m) => ({
        id: m.id,
        fileName: m.fileName || "photo.jpg",
        storagePath: m.storagePath || m.fileUrl,
        fileUrl: m.fileUrl,
        fileSize: m.fileSize || 0,
        mimeType: m.mimeType || "image/jpeg",
        mediaType: "IMAGE" as const,
      }));
    const existingVideos: MediaItem[] = rawMedia
      .filter((m) => m.mediaType === "VIDEO")
      .map((m) => ({
        id: m.id,
        fileName: m.fileName || "video.mp4",
        storagePath: m.storagePath || m.fileUrl,
        fileUrl: m.fileUrl,
        fileSize: m.fileSize || 0,
        mimeType: m.mimeType || "video/mp4",
        mediaType: "VIDEO" as const,
      }));

    const subDate = initialData?.submissionDate
      ? formatDateIST(initialData.submissionDate)
      : formatDateIST(new Date());

    return {
      overallMeetingOutcome: initialData?.overallMeetingOutcome ?? "Good",
      congregationResponse: initialData?.congregationResponse ?? "Positive & Engaged",
      continueFellowship:
        initialData?.continueFellowship !== undefined ? Boolean(initialData.continueFellowship) : true,
      futureOpportunities: Array.isArray(initialData?.futureOpportunities)
        ? initialData.futureOpportunities
        : [],
      localChurchInfluence: initialData?.localChurchInfluence ?? "Medium",
      networkOfPastors: initialData?.networkOfPastors ?? "Moderate",
      followingWcmMembersCount: initialData?.followingWcmMembersCount ?? 0,
      strengthsObserved: initialData?.strengthsObserved ?? "",
      challengesObserved: initialData?.challengesObserved ?? "",
      opportunityForWcm: initialData?.opportunityForWcm ?? "",
      coordinatorName: initialData?.coordinatorName || assignedCoordinatorName || "",
      designation: initialData?.designation ?? "Coordinator",
      signature: initialData?.signature ?? "",
      submissionDate: subDate,
      images: existingImages.length > 0 ? existingImages : initialData?.images || [],
      videos: existingVideos.length > 0 ? existingVideos : initialData?.videos || [],
    };
  }, [initialData, assignedCoordinatorName]);

  const [form, setForm] = useState<EvaluationFormData>(() => buildInitialState());
  const [followersDraftEmpty, setFollowersDraftEmpty] = useState(false);
  const [mode, setMode] = useState<DocumentMode>(() => (canEdit ? "edit" : "submitted"));
  const [photoBlocked, setPhotoBlocked] = useState(false);
  const [videoBlocked, setVideoBlocked] = useState(false);
  const mediaBlocked = photoBlocked || videoBlocked;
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
      setFollowersDraftEmpty(false);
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

  const updateField = <K extends keyof EvaluationFormData>(
    key: K,
    val: EvaluationFormData[K]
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

  const toggleOpportunity = (opt: string) => {
    isDirtyRef.current = true; onDirty?.();
    setForm((prev) => {
      const exists = prev.futureOpportunities.includes(opt);
      return {
        ...prev,
        futureOpportunities: exists
          ? prev.futureOpportunities.filter((x) => x !== opt)
          : [...prev.futureOpportunities, opt],
      };
    });
  };

  const runValidation = (): boolean => {
    const errors = validateEvaluationForSubmission(form, form.images, form.videos);
    if (errors.length === 0) {
      setValidationErrors([]);
      setFieldErrors({});
      return true;
    }
    const mapped: Record<string, string> = {};
    let firstKey: string | null = null;
    for (const err of errors) {
      const k = mapEvaluationErrorToKey(err);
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
      const res = await fetch("/api/reports/after-meeting", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          expectedVersion,
          meetingId: meetingReportId,
          submit,
          ...form,
          images: form.images,
          videos: form.videos,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        if (Array.isArray((json.errors ?? json.details))) setValidationErrors((json.errors ?? json.details));
        throw new Error(json.error || "Failed to save Evaluation Form");
      }

      isDirtyRef.current = false;
      setValidationErrors([]);
      setFieldErrors({});
      if (submit) {
        toast.success("After-Meeting Evaluation submitted for Zonal Leader review.");
        onSubmitted?.();
      } else {
        toast.success("Evaluation draft saved.");
        onSaved?.();
      }
    } catch (err: any) {
      toast.error(err.message || "Error saving evaluation document.");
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
          After-Meeting Evaluation Locked
        </h3>
        <p className="text-xs text-slate-600 dark:text-slate-400 max-w-md mx-auto">
          The Verification Document must receive final Admin approval before the Evaluation unlocks.
        </p>
      </div>
    );
  }

  const headerMeta: DocumentHeaderMeta = {
    title: "AFTER-MEETING EVALUATION",
    subtitle: "Ministry Assessment & Follow-up Documentation",
    meetingReferenceId: meetingReferenceId || documentMeta?.meetingReferenceId,
    churchMinistryName: documentMeta?.churchMinistryName,
    scheduledDate: documentMeta?.scheduledDate,
    coordinatorName: documentMeta?.coordinatorName || form.coordinatorName,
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
      sections={EVALUATION_SECTIONS}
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
          submitLabel="Submit Evaluation"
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

      {/* Section 01 — Meeting Assessment */}
      <DocumentSection id="e-sec-01" number="01" title="Meeting Assessment">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-x-6 gap-y-4">
          <DocumentSelectField
            fieldKey="overallMeetingOutcome"
            label="Overall Meeting Outcome"
            value={form.overallMeetingOutcome}
            options={OUTCOME_OPTIONS.map((o) => ({ value: o, label: o }))}
            onChange={(v) => updateField("overallMeetingOutcome", v)}
            required
            mode={mode}
            error={fieldErrors.overallMeetingOutcome}
          />
          <DocumentSelectField
            fieldKey="congregationResponse"
            label="Congregation Response"
            value={form.congregationResponse}
            options={CONGREGATION_RESPONSE_OPTIONS.map((o) => ({ value: o, label: o }))}
            onChange={(v) => updateField("congregationResponse", v)}
            required
            mode={mode}
            error={fieldErrors.congregationResponse}
          />
          <DocumentChoiceField
            fieldKey="continueFellowship"
            label="Desire to Continue Fellowship"
            value={form.continueFellowship ? "true" : "false"}
            options={[
              { value: "true", label: "Yes, Highly Interested" },
              { value: "false", label: "No / Undecided" },
            ]}
            onChange={(v) => updateField("continueFellowship", v === "true")}
            required
            mode={mode}
          />
          <DocumentNumberField
            fieldKey="followingWcmMembersCount"
            label="Following WCM Members Count"
            value={followersDraftEmpty ? "" : form.followingWcmMembersCount}
            onChange={(v) => {
              if (v === "") {
                setFollowersDraftEmpty(true);
                updateField("followingWcmMembersCount", 0);
              } else {
                setFollowersDraftEmpty(false);
                updateField("followingWcmMembersCount", v);
              }
            }}
            min={0}
            large
            mode={mode}
            error={fieldErrors.followingWcmMembersCount}
          />
          <DocumentSelectField
            fieldKey="localChurchInfluence"
            label="Local Church Influence"
            value={form.localChurchInfluence}
            options={LOCAL_INFLUENCE_OPTIONS.map((o) => ({ value: o, label: o }))}
            onChange={(v) => updateField("localChurchInfluence", v)}
            mode={mode}
          />
          <DocumentSelectField
            fieldKey="networkOfPastors"
            label="Network of Pastors"
            value={form.networkOfPastors}
            options={PASTOR_NETWORK_OPTIONS.map((o) => ({ value: o, label: o }))}
            onChange={(v) => updateField("networkOfPastors", v)}
            mode={mode}
          />
        </div>
      </DocumentSection>

      {/* Section 02 — Future Opportunities */}
      <DocumentSection id="e-sec-02" number="02" title="Future Opportunities">
        <DocumentMultiCheckField
          fieldKey="futureOpportunities"
          label="Select all applicable follow-up opportunities"
          values={form.futureOpportunities}
          options={FUTURE_OPPORTUNITIES_OPTIONS}
          onToggle={toggleOpportunity}
          mode={mode}
        />
      </DocumentSection>

      {/* Section 03 — Detailed Observations */}
      <DocumentSection id="e-sec-03" number="03" title="Detailed Observations">
        <div className="space-y-4">
          <DocumentTextArea
            fieldKey="strengthsObserved"
            label="Strengths Observed"
            value={form.strengthsObserved}
            onChange={(v) => updateField("strengthsObserved", v)}
            required
            minRows={3}
            placeholder="Describe key spiritual strengths, hospitality, and coordination observed..."
            mode={mode}
            error={fieldErrors.strengthsObserved}
          />
          <DocumentTextArea
            fieldKey="challengesObserved"
            label="Challenges Observed"
            value={form.challengesObserved}
            onChange={(v) => updateField("challengesObserved", v)}
            required
            minRows={3}
            placeholder="Describe logistical, spiritual, or follow-up challenges..."
            mode={mode}
            error={fieldErrors.challengesObserved}
          />
          <DocumentTextArea
            fieldKey="opportunityForWcm"
            label="Opportunity for WCM"
            value={form.opportunityForWcm}
            onChange={(v) => updateField("opportunityForWcm", v)}
            required
            minRows={3}
            placeholder="Describe ministry expansion or follow-up opportunities for WCM..."
            mode={mode}
            error={fieldErrors.opportunityForWcm}
          />
        </div>
      </DocumentSection>

      {/* Section 04 — Meeting Evidence */}
      <DocumentSection id="e-sec-04" number="04" title="Meeting Evidence" subtitle="1–5 Photos & 1 Video">
        <div className="space-y-5">
          <div data-field-key="images">
            <DocumentMediaGallery onBlocked={setPhotoBlocked}
              images={form.images}
              onChange={(imgs) => updateField("images", imgs)}
              category="EVALUATION_IMAGE"
              recordId={meetingReportId || "draft"}
              minImages={1}
              maxImages={5}
              editable={mode === "edit"}
              label="Evaluation Photographs"
              error={fieldErrors.images}
            />
          </div>
          <div data-field-key="videos">
            <DocumentVideoUploader onBlocked={setVideoBlocked}
              videos={form.videos}
              onChange={(vids) => updateField("videos", vids)}
              recordId={meetingReportId || "draft"}
              editable={mode === "edit"}
              label="Evaluation Video Recording"
              error={fieldErrors.videos}
            />
          </div>
        </div>
      </DocumentSection>

      {/* Section 05 — Declaration & Sign-Off */}
      <DocumentSection id="e-sec-05" number="05" title="Declaration & Sign-Off">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-x-6 gap-y-4">
          <DocumentTextField
            fieldKey="coordinatorName"
            label="Coordinator Name"
            value={form.coordinatorName}
            onChange={(v) => updateField("coordinatorName", v)}
            required
            placeholder="Full name of submitting coordinator"
            mode={mode}
            error={fieldErrors.coordinatorName}
          />
          <DocumentTextField
            fieldKey="designation"
            label="Designation"
            value={form.designation}
            onChange={(v) => updateField("designation", v)}
            required
            placeholder="e.g. Coordinator"
            mode={mode}
            error={fieldErrors.designation}
          />
          <DocumentTextField
            fieldKey="signature"
            label="Signature / Consent"
            value={form.signature}
            onChange={(v) => updateField("signature", v)}
            required
            placeholder="Type your full name to confirm submission"
            mode={mode}
            error={fieldErrors.signature}
          />
          <DocumentDateField
            fieldKey="submissionDate"
            label="Submission Date"
            value={form.submissionDate}
            onChange={(v) => updateField("submissionDate", v)}
            mode={mode}
          />
        </div>
      </DocumentSection>
    </MinistryDocumentLayout>
  );
}
