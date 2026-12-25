"use client";

import React from "react";
import { Download, Eye, FileText, Paperclip, Share2 } from "lucide-react";
import { saveOrShareBinaryFile, triggerNativeHaptic } from "@/lib/native/native-downloads";
import { FUTURE_OPPORTUNITIES_OPTIONS } from "@/lib/form-schemas";
import { formatDateIST } from "@/lib/date-ist";
import {
  DocumentHeaderMeta,
  DocumentMultiCheckField,
  DocumentReadOnlyValue,
  DocumentSection,
  MinistryDocumentLayout,
} from "@/components/documents/MinistryDocumentPrimitives";
import { MediaViewer } from "@/components/media-viewer";

const SESSION_TIMINGS: Record<string, string> = {
  Morning: "Morning (09:00 AM – 12:00 PM)",
  Afternoon: "Afternoon (01:00 PM – 04:00 PM)",
  Evening: "Evening (05:00 PM – 09:00 PM)",
};

export function SubmittedDocumentView({
  report,
  formType,
}: {
  report: any;
  formType: "VERIFICATION" | "ATTENDANCE" | "EVALUATION";
}) {
  const v = report?.verification || report?.verificationSheet || {};
  const a = report?.attendance || report?.attendanceRecord || {};
  const e = report?.report || report?.afterMeetingReport || {};
  const parentMeeting = report?.meetingAssignment;
  const attachments: any[] = Array.isArray(report?.attachments)
    ? report.attachments
    : Array.isArray(parentMeeting?.attachments)
    ? parentMeeting.attachments
    : [];

  const scheduledDate = parentMeeting?.meetingDate
    ? formatDateIST(parentMeeting.meetingDate)
    : v?.meetingDates || "";

  const baseMeta: Omit<DocumentHeaderMeta, "title" | "subtitle" | "status"> = {
    meetingReferenceId:
      report?.meetingReferenceId ||
      report?.identity?.meetingReferenceId ||
      parentMeeting?.referenceId ||
      report?.reportId,
    churchMinistryName:
      v?.churchMinistryName ||
      report?.identity?.churchMinistryName ||
      "",
    scheduledDate,
    coordinatorName:
      report?.coordinator?.name ||
      report?.leader?.name ||
      report?.leader?.username ||
      "",
    state: report?.geography?.state || parentMeeting?.state || v?.state || "",
    region: report?.geography?.part || v?.part || "",
    zone: report?.geography?.zone || v?.zone || "",
    district: report?.geography?.district || parentMeeting?.district || v?.district || "",
  };

  if (formType === "VERIFICATION") {
    const vMedia = Array.isArray(v?.media) ? v.media : Array.isArray(v?.images) ? v.images : [];
    const sessionLabel = v?.meetingSession
      ? SESSION_TIMINGS[v.meetingSession] || v.meetingSession
      : null;

    return (
      <MinistryDocumentLayout
        mode="submitted"
        header={{
          ...baseMeta,
          title: "OUTREACH VERIFICATION",
          subtitle: "Pre-Meeting Documentation",
          status: report?.verificationStatus || v?.status || "PENDING",
          submittedAt: v?.submittedAt,
        }}
      >
        <DocumentSection number="01" title="Meeting Particulars">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-x-6 gap-y-4">
            <DocumentReadOnlyValue label="Convener Name" value={v?.convenerName} />
            <DocumentReadOnlyValue label="Church / Ministry Name" value={v?.churchMinistryName} />
            <DocumentReadOnlyValue label="State / District / City" value={v?.stateDistrictCity} />
            <DocumentReadOnlyValue label="Contact Number" value={v?.contactNumber} />
            <DocumentReadOnlyValue label="Meeting Dates" value={v?.meetingDates} />
            <div className="grid grid-cols-2 gap-4">
              <DocumentReadOnlyValue label="Number of Days" value={v?.numberOfDays} />
              <DocumentReadOnlyValue label="Expected Attendance" value={v?.expectedAttendance} />
            </div>
          </div>
        </DocumentSection>

        <DocumentSection number="02" title="Travel & Hospitality">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-x-6 gap-y-4">
            <DocumentReadOnlyValue label="Meeting Session" value={sessionLabel} />
            <DocumentReadOnlyValue label="Travel Mode" value={v?.travelMode} />
            {v?.travelMode === "Other" && (
              <DocumentReadOnlyValue label="Other Travel Details" value={v?.travelOtherDetails} />
            )}
            <DocumentReadOnlyValue label="Stay Location" value={v?.stayLocation} />
            <DocumentReadOnlyValue
              label="Meeting Arranged By"
              value={v?.arrangedByPerson?.name || v?.arrangedByName}
            />
            <DocumentReadOnlyValue
              label="Arranged By Phone"
              value={v?.arrangedByPerson?.phoneNumber || v?.arrangedByPhone}
            />
            <DocumentReadOnlyValue
              label="Arranged By Notes"
              value={v?.arrangedByPerson?.notes || v?.arrangedByNotes}
              multiline
              className="md:col-span-2"
            />
          </div>
        </DocumentSection>

        <DocumentSection number="03" title="Ministry Background">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-x-6 gap-y-4">
            <DocumentReadOnlyValue label="Years of Ministry" value={v?.yearsOfMinistry} highlight />
            <DocumentReadOnlyValue label="Church Members" value={v?.churchMembers} highlight />
            <DocumentReadOnlyValue label="Workers / Leaders" value={v?.workersLeaders} highlight />
          </div>
        </DocumentSection>

        <DocumentSection number="04" title="Connection with WCM">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-x-6 gap-y-4">
            <DocumentReadOnlyValue label="How did you come to know about WCM?" value={v?.knowAboutWcm} />
            <DocumentReadOnlyValue
              label="Have you read WCM Books?"
              value={v?.readWcmBooks !== undefined ? Boolean(v.readWcmBooks) : null}
            />
            <DocumentReadOnlyValue
              label="Attended Prophet Kiran Paul Garu's Meeting?"
              value={
                v?.attendedProphetMeeting !== undefined ? Boolean(v.attendedProphetMeeting) : null
              }
            />
          </div>
        </DocumentSection>

        <DocumentSection number="05" title="Meeting Arrangements">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-x-6 gap-y-4">
            <DocumentReadOnlyValue label="Meeting Hall / Stage" value={v?.meetingHallStage} />
            <DocumentReadOnlyValue label="Sound System" value={v?.soundSystem} />
            <DocumentReadOnlyValue label="Accommodation for Team" value={v?.accommodationTeam} />
            <DocumentReadOnlyValue label="Volunteer Support" value={v?.volunteerSupport} />
          </div>
        </DocumentSection>

        <DocumentSection number="06" title="Photographic Evidence">
          <MediaViewer media={vMedia} kind="IMAGES" />
        </DocumentSection>

        {attachments.length > 0 && parentMeeting?.id && (
          <DocumentSection number="07" title="Admin Attached Documents">
            <div className="flex flex-wrap gap-2">
              {attachments.map((att: any) => {
                const viewUrl = `/api/meetings/${parentMeeting.id}/attachments/${att.id}`;
                return (
                  <div
                    key={att.id}
                    className="inline-flex items-center gap-2 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-xs"
                  >
                    <Paperclip className="h-3.5 w-3.5 text-[#B99A60]" />
                    <FileText className="h-3.5 w-3.5 text-[#173B70] dark:text-slate-300" />
                    <span className="font-medium max-w-48 truncate">{att.fileName}</span>
                    <a
                      href={viewUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 text-[#173B70] dark:text-[#E8D5AE] font-semibold hover:underline"
                    >
                      <Eye className="h-3 w-3" />
                      View
                    </a>
                    <a
                      href={`${viewUrl}?download=1`}
                      className="inline-flex items-center gap-1 text-slate-600 dark:text-slate-400 hover:underline font-semibold"
                    >
                      <Download className="h-3 w-3" />
                      Download
                    </a>
                    <button
                      type="button"
                      onClick={async () => {
                        try {
                          const res = await fetch(viewUrl);
                          if (!res.ok) return;
                          const blob = await res.blob();
                          await saveOrShareBinaryFile({
                            blob,
                            fileName: att.fileName || "attachment",
                            shareTitle: att.fileName || "WCM Document",
                            preferShare: true,
                          });
                          await triggerNativeHaptic("light");
                        } catch {}
                      }}
                      className="inline-flex items-center gap-1 text-slate-600 dark:text-slate-400 hover:underline font-semibold cursor-pointer"
                    >
                      <Share2 className="h-3 w-3" />
                      Share
                    </button>
                  </div>
                );
              })}
            </div>
          </DocumentSection>
        )}
      </MinistryDocumentLayout>
    );
  }

  if (formType === "ATTENDANCE") {
    const members = Number(a?.membersAttended ?? 0);
    const pastors = Number(a?.pastorsAttended ?? 0);
    const total = members + pastors;
    const attendanceDate = a?.date
      ? formatDateIST(a.date)
      : null;

    return (
      <MinistryDocumentLayout
        mode="submitted"
        header={{
          ...baseMeta,
          title: "ATTENDANCE REGISTER",
          subtitle: "Official Meeting Participation Record",
          status: report?.attendanceStatus || a?.status || "PENDING",
          submittedAt: a?.submittedAt,
        }}
      >
        <DocumentSection number="01" title="Meeting Information">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-x-6 gap-y-4">
            <DocumentReadOnlyValue label="Meeting Date" value={attendanceDate} />
            <DocumentReadOnlyValue label="Location / Venue" value={a?.location} />
            <DocumentReadOnlyValue label="Field Executer" value={a?.fieldExecuter} />
            <DocumentReadOnlyValue label="Coordinator Name" value={a?.coordinator} />
          </div>
        </DocumentSection>

        <DocumentSection number="02" title="Participation Record">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 items-center">
            <DocumentReadOnlyValue
              label="Members Attended"
              value={a?.membersAttended !== undefined ? members : null}
              highlight
            />
            <DocumentReadOnlyValue
              label="Pastors Attended"
              value={a?.pastorsAttended !== undefined ? pastors : null}
              highlight
            />
            <div className="rounded-xl border border-[#B99A60]/50 bg-[#101F33] text-white px-4 py-3 flex items-center justify-between">
              <div>
                <p className="text-[10px] font-bold uppercase tracking-wider text-[#E8D5AE]">
                  Total Headcount
                </p>
                <p className="text-[10px] text-slate-300">Members + Pastors</p>
              </div>
              <p className="text-2xl font-bold tabular-nums">{total}</p>
            </div>
          </div>
        </DocumentSection>

        <DocumentSection number="03" title="Remarks & Highlights">
          <DocumentReadOnlyValue label="Remarks / Highlights" value={a?.remarks} multiline />
        </DocumentSection>
      </MinistryDocumentLayout>
    );
  }

  // EVALUATION
  const eMedia = Array.isArray(e?.media) ? e.media : [];
  const subDate = e?.submissionDate
    ? formatDateIST(e.submissionDate)
    : null;

  return (
    <MinistryDocumentLayout
      mode="submitted"
      header={{
        ...baseMeta,
        title: "AFTER-MEETING EVALUATION",
        subtitle: "Ministry Assessment & Follow-up Documentation",
        status: report?.evaluationStatus || e?.status || "PENDING",
        submittedAt: e?.submittedAt,
      }}
    >
      <DocumentSection number="01" title="Meeting Assessment">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-x-6 gap-y-4">
          <DocumentReadOnlyValue label="Overall Meeting Outcome" value={e?.overallMeetingOutcome} />
          <DocumentReadOnlyValue label="Congregation Response" value={e?.congregationResponse} />
          <DocumentReadOnlyValue
            label="Desire to Continue Fellowship"
            value={
              e?.continueFellowship !== undefined
                ? e.continueFellowship
                  ? "Yes, Highly Interested"
                  : "No / Undecided"
                : null
            }
          />
          <DocumentReadOnlyValue
            label="Following WCM Members Count"
            value={e?.followingWcmMembersCount !== undefined ? Number(e.followingWcmMembersCount) : null}
            highlight
          />
          <DocumentReadOnlyValue label="Local Church Influence" value={e?.localChurchInfluence} />
          <DocumentReadOnlyValue label="Network of Pastors" value={e?.networkOfPastors} />
        </div>
      </DocumentSection>

      <DocumentSection number="02" title="Future Opportunities">
        <DocumentMultiCheckField
          fieldKey="futureOpportunities"
          label="Selected Follow-Up Opportunities"
          values={Array.isArray(e?.futureOpportunities) ? e.futureOpportunities : []}
          options={FUTURE_OPPORTUNITIES_OPTIONS}
          onToggle={() => {}}
          mode="submitted"
        />
      </DocumentSection>

      <DocumentSection number="03" title="Detailed Observations">
        <div className="space-y-4">
          <DocumentReadOnlyValue label="Strengths Observed" value={e?.strengthsObserved} multiline />
          <DocumentReadOnlyValue label="Challenges Observed" value={e?.challengesObserved} multiline />
          <DocumentReadOnlyValue label="Opportunity for WCM" value={e?.opportunityForWcm} multiline />
        </div>
      </DocumentSection>

      <DocumentSection number="04" title="Meeting Evidence">
        <MediaViewer media={eMedia} kind="ALL" />
      </DocumentSection>

      <DocumentSection number="05" title="Declaration & Sign-Off">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-x-6 gap-y-4">
          <DocumentReadOnlyValue label="Coordinator Name" value={e?.coordinatorName} />
          <DocumentReadOnlyValue label="Designation" value={e?.designation} />
          <DocumentReadOnlyValue label="Signature / Consent" value={e?.signature} />
          <DocumentReadOnlyValue label="Submission Date" value={subDate} />
        </div>
      </DocumentSection>
    </MinistryDocumentLayout>
  );
}
