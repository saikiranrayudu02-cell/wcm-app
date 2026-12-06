"use client";

import React, { useEffect, useMemo, useState } from "react";
import { Loader2, Lock, Save, Send, AlertCircle } from "lucide-react";
import { toast } from "sonner";
import { MediaUploader } from "@/components/media-uploader";
import { FormStatusBadge } from "@/components/form-status-badge";
import {
  CONGREGATION_RESPONSE_OPTIONS,
  createEmptyEvaluationForm,
  EvaluationFormData,
  FUTURE_OPPORTUNITIES_OPTIONS,
  isFormEditableByCoordinator,
  isVerificationFinallyApproved,
  LOCAL_INFLUENCE_OPTIONS,
  OUTCOME_OPTIONS,
  PASTOR_NETWORK_OPTIONS,
  validateEvaluationForSubmission,
} from "@/lib/form-schemas";

interface EvaluationFormProps {
  meetingReportId: string;
  meetingReferenceId?: string | null;
  verificationStatus: string;
  status: string;
  initialData: any;
  assignedCoordinatorName?: string;
  onSaved?: () => Promise<void> | void;
  onSubmitted?: () => Promise<void> | void;
}

export function EvaluationForm({
  meetingReportId,
  meetingReferenceId,
  verificationStatus,
  status,
  initialData,
  assignedCoordinatorName,
  onSaved,
  onSubmitted,
}: EvaluationFormProps) {
  const isUnlocked = isVerificationFinallyApproved(verificationStatus);
  const isEditable = isUnlocked && isFormEditableByCoordinator(status);

  const buildInitial = useMemo(() => {
    return () => {
      const media = Array.isArray(initialData?.media) ? initialData.media : [];
      const images = media.filter((m: any) => m.mediaType !== "VIDEO");
      const videos = media.filter((m: any) => m.mediaType === "VIDEO");

      return createEmptyEvaluationForm({
        overallMeetingOutcome: initialData?.overallMeetingOutcome || "Good",
        congregationResponse: initialData?.congregationResponse || "Positive & Engaged",
        continueFellowship:
          initialData?.continueFellowship !== undefined
            ? Boolean(initialData.continueFellowship)
            : true,
        futureOpportunities: Array.isArray(initialData?.futureOpportunities)
          ? initialData.futureOpportunities
          : [],
        localChurchInfluence: initialData?.localChurchInfluence || "Medium",
        networkOfPastors: initialData?.networkOfPastors || "Moderate",
        followingWcmMembersCount: initialData?.followingWcmMembersCount ?? 0,
        strengthsObserved: initialData?.strengthsObserved || "",
        challengesObserved: initialData?.challengesObserved || "",
        opportunityForWcm: initialData?.opportunityForWcm || "",
        coordinatorName: initialData?.coordinatorName || assignedCoordinatorName || "",
        designation: initialData?.designation || "Coordinator",
        signature: initialData?.signature || "",
        submissionDate: initialData?.submissionDate
          ? new Date(initialData.submissionDate).toISOString().split("T")[0]
          : new Date().toISOString().split("T")[0],
        images,
        videos,
      });
    };
  }, [initialData, assignedCoordinatorName]);

  const [form, setForm] = useState<EvaluationFormData>(buildInitial);
  const [saving, setSaving] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [validationErrors, setValidationErrors] = useState<string[]>([]);

  useEffect(() => {
    setForm(buildInitial());
    setValidationErrors([]);
  }, [meetingReportId, buildInitial]);

  const toggleOpportunity = (opt: string) => {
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

  const handleSaveOrSubmit = async (submit: boolean) => {
    if (!isUnlocked) {
      toast.error("Evaluation Form is locked until Verification receives final Admin approval.");
      return;
    }
    if (!isEditable) {
      toast.error(`Evaluation Form cannot be edited while status is ${status}.`);
      return;
    }

    if (submit) {
      const errs = validateEvaluationForSubmission(form, form.images, form.videos);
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
      const res = await fetch("/api/reports/after-meeting", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          meetingId: meetingReportId,
          submit,
          ...form,
          images: form.images,
          videos: form.videos,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        if (Array.isArray(data.details) && data.details.length > 0) {
          setValidationErrors(data.details);
          toast.error(data.details[0]);
        } else {
          toast.error(data.error || "Failed to save Evaluation Form");
        }
        return;
      }

      toast.success(
        submit
          ? "After-Meeting Evaluation Form submitted for Zonal Leader → State Leader → Admin review!"
          : "Evaluation draft saved!"
      );
      if (submit && onSubmitted) await onSubmitted();
      else if (!submit && onSaved) await onSaved();
    } catch {
      toast.error("Network error saving Evaluation Form");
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
              After-Meeting Evaluation Form
            </h2>
            {meetingReferenceId && (
              <span className="text-xs font-mono font-semibold text-primary bg-primary/10 px-2 py-0.5 rounded">
                {meetingReferenceId}
              </span>
            )}
          </div>
          <p className="text-xs text-muted-foreground mt-0.5">
            Document outcomes, follow-up opportunities, and upload meeting photos & video.
          </p>
        </div>
        <FormStatusBadge status={status} isLocked={!isUnlocked} />
      </div>

      {!isUnlocked ? (
        <div className="p-4 rounded-xl bg-muted/60 border border-border flex items-start gap-3 text-xs text-muted-foreground">
          <Lock className="h-4 w-4 shrink-0 mt-0.5" />
          <div>
            <p className="font-semibold text-foreground">After-Meeting Evaluation Locked</p>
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
            Evaluation Form is currently <strong>{status.replace(/_/g, " ")}</strong> and is read-only.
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
            Overall Meeting Outcome *
          </label>
          <select
            disabled={!isEditable}
            value={form.overallMeetingOutcome}
            onChange={(e) =>
              setForm((p) => ({ ...p, overallMeetingOutcome: e.target.value }))
            }
            className="w-full h-11 rounded-xl border border-border bg-input px-3.5 text-sm text-foreground disabled:opacity-60"
          >
            {OUTCOME_OPTIONS.map((opt) => (
              <option key={opt} value={opt}>
                {opt}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className="block text-xs font-medium text-foreground mb-1.5">
            Congregation Response *
          </label>
          <select
            disabled={!isEditable}
            value={form.congregationResponse}
            onChange={(e) =>
              setForm((p) => ({ ...p, congregationResponse: e.target.value }))
            }
            className="w-full h-11 rounded-xl border border-border bg-input px-3.5 text-sm text-foreground disabled:opacity-60"
          >
            {CONGREGATION_RESPONSE_OPTIONS.map((opt) => (
              <option key={opt} value={opt}>
                {opt}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className="block text-xs font-medium text-foreground mb-1.5">
            Desire to Continue Fellowship *
          </label>
          <select
            disabled={!isEditable}
            value={String(form.continueFellowship)}
            onChange={(e) =>
              setForm((p) => ({ ...p, continueFellowship: e.target.value === "true" }))
            }
            className="w-full h-11 rounded-xl border border-border bg-input px-3.5 text-sm text-foreground disabled:opacity-60"
          >
            <option value="true">Yes, Highly Interested</option>
            <option value="false">No / Undecided</option>
          </select>
        </div>

        <div>
          <label className="block text-xs font-medium text-foreground mb-1.5">
            Following WCM Members Count
          </label>
          <input
            type="number"
            min={0}
            step={1}
            disabled={!isEditable}
            value={form.followingWcmMembersCount}
            onChange={(e) =>
              setForm((p) => ({
                ...p,
                followingWcmMembersCount: Math.max(0, parseInt(e.target.value || "0", 10) || 0),
              }))
            }
            className="w-full h-11 rounded-xl border border-border bg-input px-3.5 text-sm text-foreground disabled:opacity-60"
          />
        </div>

        <div>
          <label className="block text-xs font-medium text-foreground mb-1.5">
            Local Church Influence
          </label>
          <select
            disabled={!isEditable}
            value={form.localChurchInfluence}
            onChange={(e) =>
              setForm((p) => ({ ...p, localChurchInfluence: e.target.value }))
            }
            className="w-full h-11 rounded-xl border border-border bg-input px-3.5 text-sm text-foreground disabled:opacity-60"
          >
            {LOCAL_INFLUENCE_OPTIONS.map((opt) => (
              <option key={opt} value={opt}>
                {opt}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className="block text-xs font-medium text-foreground mb-1.5">
            Network of Pastors
          </label>
          <select
            disabled={!isEditable}
            value={form.networkOfPastors}
            onChange={(e) =>
              setForm((p) => ({ ...p, networkOfPastors: e.target.value }))
            }
            className="w-full h-11 rounded-xl border border-border bg-input px-3.5 text-sm text-foreground disabled:opacity-60"
          >
            {PASTOR_NETWORK_OPTIONS.map((opt) => (
              <option key={opt} value={opt}>
                {opt}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Future Opportunities */}
      <div>
        <label className="block text-xs font-medium text-foreground mb-2">
          Future Opportunities for WCM
        </label>
        <div className="flex flex-wrap gap-2">
          {FUTURE_OPPORTUNITIES_OPTIONS.map((opt) => {
            const selected = form.futureOpportunities.includes(opt);
            return (
              <button
                key={opt}
                type="button"
                disabled={!isEditable}
                onClick={() => toggleOpportunity(opt)}
                className={`px-3 h-9 rounded-xl border text-xs font-semibold transition-all cursor-pointer disabled:opacity-60 ${
                  selected
                    ? "border-primary bg-primary text-white"
                    : "border-border bg-card hover:bg-accent text-foreground"
                }`}
              >
                {opt}
              </button>
            );
          })}
        </div>
      </div>

      {/* Qualitative Reflections */}
      <div className="grid grid-cols-1 gap-4">
        <div>
          <label className="block text-xs font-medium text-foreground mb-1.5">
            Strengths Observed *
          </label>
          <textarea
            rows={3}
            disabled={!isEditable}
            value={form.strengthsObserved}
            onChange={(e) => setForm((p) => ({ ...p, strengthsObserved: e.target.value }))}
            className="w-full rounded-xl border border-border bg-input p-3.5 text-sm text-foreground disabled:opacity-60"
          />
        </div>

        <div>
          <label className="block text-xs font-medium text-foreground mb-1.5">
            Challenges Observed *
          </label>
          <textarea
            rows={3}
            disabled={!isEditable}
            value={form.challengesObserved}
            onChange={(e) => setForm((p) => ({ ...p, challengesObserved: e.target.value }))}
            className="w-full rounded-xl border border-border bg-input p-3.5 text-sm text-foreground disabled:opacity-60"
          />
        </div>

        <div>
          <label className="block text-xs font-medium text-foreground mb-1.5">
            Opportunity for WCM *
          </label>
          <textarea
            rows={2}
            disabled={!isEditable}
            value={form.opportunityForWcm}
            onChange={(e) => setForm((p) => ({ ...p, opportunityForWcm: e.target.value }))}
            className="w-full rounded-xl border border-border bg-input p-3.5 text-sm text-foreground disabled:opacity-60"
          />
        </div>
      </div>

      {/* Sign-Off */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div>
          <label className="block text-xs font-medium text-foreground mb-1.5">
            Coordinator Name *
          </label>
          <input
            type="text"
            disabled={!isEditable}
            value={form.coordinatorName}
            onChange={(e) => setForm((p) => ({ ...p, coordinatorName: e.target.value }))}
            className="w-full h-11 rounded-xl border border-border bg-input px-3.5 text-sm text-foreground disabled:opacity-60"
          />
        </div>
        <div>
          <label className="block text-xs font-medium text-foreground mb-1.5">
            Designation *
          </label>
          <input
            type="text"
            disabled={!isEditable}
            value={form.designation}
            onChange={(e) => setForm((p) => ({ ...p, designation: e.target.value }))}
            className="w-full h-11 rounded-xl border border-border bg-input px-3.5 text-sm text-foreground disabled:opacity-60"
          />
        </div>
        <div>
          <label className="block text-xs font-medium text-foreground mb-1.5">
            Signature / Consent *
          </label>
          <input
            type="text"
            disabled={!isEditable}
            value={form.signature}
            onChange={(e) => setForm((p) => ({ ...p, signature: e.target.value }))}
            className="w-full h-11 rounded-xl border border-border bg-input px-3.5 text-sm text-foreground disabled:opacity-60"
          />
        </div>
        <div>
          <label className="block text-xs font-medium text-foreground mb-1.5">
            Submission Date
          </label>
          <input
            type="date"
            disabled={!isEditable}
            value={form.submissionDate}
            onChange={(e) => setForm((p) => ({ ...p, submissionDate: e.target.value }))}
            className="w-full h-11 rounded-xl border border-border bg-input px-3.5 text-sm text-foreground disabled:opacity-60"
          />
        </div>
      </div>

      {/* Media Uploads */}
      <div className="space-y-4 pt-2">
        <MediaUploader
          category="EVALUATION_IMAGE"
          recordId={meetingReportId}
          minCount={1}
          maxCount={5}
          disabled={!isEditable}
          value={form.images}
          onChange={(files) => setForm((p) => ({ ...p, images: files }))}
        />
        <MediaUploader
          category="EVALUATION_VIDEO"
          recordId={meetingReportId}
          minCount={1}
          maxCount={1}
          disabled={!isEditable}
          value={form.videos}
          onChange={(files) => setForm((p) => ({ ...p, videos: files }))}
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
            <span>Submit Evaluation</span>
          </button>
        </div>
      )}
    </div>
  );
}
