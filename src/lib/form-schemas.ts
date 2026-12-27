import { formatDateIST } from "@/lib/date-ist";
export type FormLifecycleStatus =
  | "PENDING"
  | "SUBMITTED"
  | "FORWARDED_TO_STATE"
  | "FORWARDED_TO_ADMIN"
  | "REJECTED"
  | "COMPLETED";

export interface CanonicalMeetingIdentity {
  meetingId: string | null;
  meetingReferenceId: string | null;
  meetingReportId: string;
  reportId: string;
  verificationSheetId?: string | null;
  attendanceRecordId?: string | null;
  afterMeetingReportId?: string | null;
}

export interface MediaItem {
  id?: string;
  fileName: string;
  storagePath: string;
  fileUrl: string;
  fileSize: number;
  mimeType: string;
  mediaType?: "IMAGE" | "VIDEO";
}

export interface MeetingAttachmentItem {
  id: string;
  meetingId: string;
  fileName: string;
  storagePath: string;
  fileUrl: string;
  fileSize: number;
  mimeType: string;
  createdAt?: string;
}

export interface VerificationFormData {
  convenerName: string;
  churchMinistryName: string;
  stateDistrictCity: string;
  contactNumber: string;
  meetingDates: string;
  numberOfDays: number;
  expectedAttendance: number;
  meetingSession: "Morning" | "Afternoon" | "Evening" | string;
  travelMode: "Car" | "Flight" | "Train" | "Bus" | "Other" | string;
  travelOtherDetails: string;
  stayLocation: string;
  arrangedByPersonId: string | null;
  arrangedByName: string;
  arrangedByPhone: string;
  arrangedByNotes: string;
  yearsOfMinistry: number;
  churchMembers: number;
  workersLeaders: number;
  knowAboutWcm: string;
  readWcmBooks: boolean;
  attendedProphetMeeting: boolean;
  meetingHallStage: string;
  soundSystem: string;
  accommodationTeam: string;
  volunteerSupport: string;
  images: MediaItem[];
}

export interface AttendanceFormData {
  date: string;
  location: string;
  fieldExecuter: string;
  coordinator: string;
  membersAttended: number;
  pastorsAttended: number;
  remarks: string;
}

export interface EvaluationFormData {
  overallMeetingOutcome: string;
  congregationResponse: string;
  continueFellowship: boolean;
  futureOpportunities: string[];
  localChurchInfluence: string;
  networkOfPastors: string;
  followingWcmMembersCount: number;
  strengthsObserved: string;
  challengesObserved: string;
  opportunityForWcm: string;
  coordinatorName: string;
  designation: string;
  signature: string;
  submissionDate: string;
  images: MediaItem[];
  videos: MediaItem[];
}

export const MEETING_SESSIONS = [
  { value: "Morning", label: "Morning", timing: "09:00 AM – 12:00 PM" },
  { value: "Afternoon", label: "Afternoon", timing: "01:00 PM – 04:00 PM" },
  { value: "Evening", label: "Evening", timing: "05:00 PM – 09:00 PM" },
] as const;

export const TRAVEL_MODES = ["Car", "Flight", "Train", "Bus", "Other"] as const;

export const KNOW_ABOUT_WCM_OPTIONS = [
  "YouTube Messages",
  "WCM Books",
  "Friends / Relatives",
  "Church Leaders",
  "Social Media",
  "Other Church Ministers",
  "Other",
] as const;

export const HALL_STAGE_OPTIONS = ["Good", "Average", "Poor", "Arranged By Host"] as const;
export const SOUND_SYSTEM_OPTIONS = ["Good", "Average", "Poor", "Arranged By Host"] as const;
export const ACCOMMODATION_OPTIONS = ["Arranged", "Not Arranged", "Good", "Poor", "Arranged By Host"] as const;
export const VOLUNTEER_SUPPORT_OPTIONS = ["Strong", "Moderate", "Weak", "Needs Help", "Arranged By Host"] as const;

export const OUTCOME_OPTIONS = [
  "Exceptional",
  "Very Good",
  "Good",
  "Satisfactory",
  "Challenging",
] as const;

export const CONGREGATION_RESPONSE_OPTIONS = [
  "Highly Receptive",
  "Positive & Engaged",
  "Moderate",
  "Reserved",
] as const;

export const FUTURE_OPPORTUNITIES_OPTIONS = [
  "Monthly Meeting",
  "Youth Meeting",
  "Women Meeting",
  "Pastor Meeting",
  "Couple Meeting",
  "Kids Meeting",
  "Fasting Prayer",
  "Vigil Prayer",
  "Special Event",
] as const;

export const LOCAL_INFLUENCE_OPTIONS = ["High", "Medium", "Low", "Growing"] as const;
export const PASTOR_NETWORK_OPTIONS = ["Extensive", "Moderate", "Limited"] as const;

/**
 * Authoritative predicate: dependent forms (Attendance & Evaluation) unlock ONLY
 * when Verification Sheet has received final Admin approval (FormStatus.COMPLETED).
 */
export function isVerificationFinallyApproved(status?: string | null): boolean {
  return (status || "").toUpperCase() === "COMPLETED";
}

export function isFormEditableByCoordinator(status?: string | null): boolean {
  const s = (status || "PENDING").toUpperCase();
  return s === "PENDING" || s === "REJECTED";
}

export function isFormInReviewOrCompleted(status?: string | null): boolean {
  const s = (status || "").toUpperCase();
  return ["SUBMITTED", "FORWARDED_TO_STATE", "FORWARDED_TO_ADMIN", "COMPLETED"].includes(s);
}

export function createEmptyVerificationForm(prefill?: Partial<VerificationFormData>): VerificationFormData {
  return {
    convenerName: prefill?.convenerName || "",
    churchMinistryName: prefill?.churchMinistryName || "",
    stateDistrictCity: prefill?.stateDistrictCity || "",
    contactNumber: prefill?.contactNumber || "",
    meetingDates: prefill?.meetingDates || "",
    numberOfDays: prefill?.numberOfDays ?? 1,
    expectedAttendance: prefill?.expectedAttendance ?? 100,
    meetingSession: prefill?.meetingSession || "Morning",
    travelMode: prefill?.travelMode || "",
    travelOtherDetails: prefill?.travelOtherDetails || "",
    stayLocation: prefill?.stayLocation || "",
    arrangedByPersonId: prefill?.arrangedByPersonId || null,
    arrangedByName: prefill?.arrangedByName || "",
    arrangedByPhone: prefill?.arrangedByPhone || "",
    arrangedByNotes: prefill?.arrangedByNotes || "",
    yearsOfMinistry: prefill?.yearsOfMinistry ?? 0,
    churchMembers: prefill?.churchMembers ?? 0,
    workersLeaders: prefill?.workersLeaders ?? 0,
    knowAboutWcm: prefill?.knowAboutWcm || "YouTube Messages",
    readWcmBooks: prefill?.readWcmBooks ?? false,
    attendedProphetMeeting: prefill?.attendedProphetMeeting ?? false,
    meetingHallStage: prefill?.meetingHallStage || "Good",
    soundSystem: prefill?.soundSystem || "Good",
    accommodationTeam: prefill?.accommodationTeam || "Arranged",
    volunteerSupport: prefill?.volunteerSupport || "Strong",
    images: prefill?.images || [],
  };
}

export function createEmptyAttendanceForm(prefill?: Partial<AttendanceFormData>): AttendanceFormData {
  return {
    date: prefill?.date || "",
    location: prefill?.location || "",
    fieldExecuter: prefill?.fieldExecuter || "",
    coordinator: prefill?.coordinator || "",
    membersAttended: prefill?.membersAttended ?? 0,
    pastorsAttended: prefill?.pastorsAttended ?? 0,
    remarks: prefill?.remarks || "",
  };
}

export function createEmptyEvaluationForm(prefill?: Partial<EvaluationFormData>): EvaluationFormData {
  return {
    overallMeetingOutcome: prefill?.overallMeetingOutcome || "Good",
    congregationResponse: prefill?.congregationResponse || "Positive & Engaged",
    continueFellowship: prefill?.continueFellowship ?? true,
    futureOpportunities: prefill?.futureOpportunities || [],
    localChurchInfluence: prefill?.localChurchInfluence || "Medium",
    networkOfPastors: prefill?.networkOfPastors || "Moderate",
    followingWcmMembersCount: prefill?.followingWcmMembersCount ?? 0,
    strengthsObserved: prefill?.strengthsObserved || "",
    challengesObserved: prefill?.challengesObserved || "",
    opportunityForWcm: prefill?.opportunityForWcm || "",
    coordinatorName: prefill?.coordinatorName || "",
    designation: prefill?.designation || "Coordinator",
    signature: prefill?.signature || "",
    submissionDate: prefill?.submissionDate || formatDateIST(new Date()),
    images: prefill?.images || [],
    videos: prefill?.videos || [],
  };
}

export function normalizeVerificationMediaPayload(body: any): MediaItem[] | undefined {
  if (body?.images === undefined && body?.media === undefined) return undefined;
  const raw = Array.isArray(body.images) ? body.images : Array.isArray(body.media) ? body.media : [];
  return raw
    .filter((m: any) => m && m.storagePath && m.fileUrl)
    .map((m: any) => ({ ...m, mediaType: "IMAGE" as const }));
}

export function normalizeEvaluationMediaPayload(body: any): MediaItem[] | undefined {
  const hasExplicit =
    body?.images !== undefined ||
    body?.video !== undefined ||
    body?.videos !== undefined ||
    body?.media !== undefined;
  if (!hasExplicit) return undefined;

  const seenPaths = new Set<string>();
  const result: MediaItem[] = [];

  const pushUnique = (item: any, mediaType: "IMAGE" | "VIDEO") => {
    if (!item || !item.storagePath || !item.fileUrl) return;
    if (seenPaths.has(item.storagePath)) return;
    seenPaths.add(item.storagePath);
    result.push({ ...item, mediaType });
  };

  if (Array.isArray(body.images)) {
    body.images.forEach((i: any) => pushUnique(i, "IMAGE"));
  }
  if (Array.isArray(body.videos)) {
    body.videos.forEach((v: any) => pushUnique(v, "VIDEO"));
  }
  if (body.video && typeof body.video === "object") {
    pushUnique(body.video, "VIDEO");
  }
  if (Array.isArray(body.media)) {
    body.media.forEach((m: any) =>
      pushUnique(m, m?.mediaType === "VIDEO" ? "VIDEO" : "IMAGE")
    );
  }

  return result;
}

export function validateVerificationForSubmission(v: any, images: MediaItem[]): string[] {
  const errors: string[] = [];
  if (!v) {
    return ["Verification Sheet is missing."];
  }
  if (!v.convenerName?.trim()) errors.push("Convener Name is required.");
  if (!v.churchMinistryName?.trim() || v.churchMinistryName === "Not Specified") {
    errors.push("Church / Ministry Name is required.");
  }
  if (!v.stateDistrictCity?.trim() || v.stateDistrictCity === "Not Specified") {
    errors.push("State / District / City is required.");
  }
  if (!v.contactNumber?.trim() || v.contactNumber === "Not Specified") {
    errors.push("Contact Number is required.");
  }
  if (!v.meetingDates?.trim()) errors.push("Meeting Dates is required.");
  if (Number(v.numberOfDays) <= 0 || !Number.isFinite(Number(v.numberOfDays))) {
    errors.push("Number of Days must be greater than 0.");
  }
  if (Number(v.expectedAttendance) <= 0 || !Number.isFinite(Number(v.expectedAttendance))) {
    errors.push("Expected Attendance must be greater than 0.");
  }
  if (!v.meetingSession?.trim()) errors.push("Meeting Session is required.");
  if (!v.travelMode?.trim()) errors.push("Travel Mode is required.");
  if (v.travelMode === "Other" && !v.travelOtherDetails?.trim()) {
    errors.push("Please specify travel details when Travel Mode is Other.");
  }
  if (!v.stayLocation?.trim()) errors.push("Stay Location is required.");

  const vImages = (images || []).filter((m) => !m.mediaType || m.mediaType === "IMAGE");
  if (vImages.length < 1) {
    errors.push("Verification Images required: Please upload at least 1 image (up to 5).");
  }
  if (vImages.length > 5) {
    errors.push("Maximum of 5 Verification Images allowed.");
  }
  return errors;
}

export function validateAttendanceForSubmission(a: any): string[] {
  const errors: string[] = [];
  if (!a) {
    return ["Attendance Record section is missing."];
  }
  if (!a.date || !formatDateIST(a.date)) errors.push("Valid Attendance Date is required.");
  if (!a.location?.trim()) errors.push("Attendance Location is required.");
  if (!a.fieldExecuter?.trim()) errors.push("Field Executer is required.");
  if (!a.coordinator?.trim()) errors.push("Coordinator Name in Attendance is required.");

  const members = Number(a.membersAttended ?? 0);
  const pastors = Number(a.pastorsAttended ?? 0);
  if (!Number.isInteger(members) || members < 0) {
    errors.push("Members Attended must be a non-negative whole number.");
  }
  if (!Number.isInteger(pastors) || pastors < 0) {
    errors.push("Pastors Attended must be a non-negative whole number.");
  }
  if (members <= 0 && pastors <= 0) {
    errors.push("Attendance count (members or pastors) must be greater than 0.");
  }
  if (!a.remarks?.trim()) errors.push("Remarks are required in Attendance.");
  return errors;
}

export function validateEvaluationForSubmission(
  r: any,
  images: MediaItem[],
  videos: MediaItem[]
): string[] {
  const errors: string[] = [];
  if (!r) {
    return ["After-Meeting Evaluation section is missing."];
  }
  if (r.submissionDate && !formatDateIST(r.submissionDate)) errors.push("Invalid submission date.");
  if (!r.overallMeetingOutcome?.trim()) errors.push("Overall Meeting Outcome is required.");
  if (!r.congregationResponse?.trim()) errors.push("Congregation Response is required.");
  if (!r.strengthsObserved?.trim()) errors.push("Strengths Observed is required.");
  if (!r.challengesObserved?.trim()) errors.push("Challenges Observed is required.");
  if (!r.opportunityForWcm?.trim()) errors.push("Opportunity for WCM is required.");
  if (!r.coordinatorName?.trim()) errors.push("Coordinator Name in After Meeting Report is required.");
  if (!r.designation?.trim()) errors.push("Designation is required.");
  if (!r.signature?.trim()) errors.push("Signature is required.");

  const count = Number(r.followingWcmMembersCount ?? 0);
  if (!Number.isInteger(count) || count < 0) {
    errors.push("Following WCM Members Count must be a non-negative whole number.");
  }

  if ((images || []).length < 1) {
    errors.push("Evaluation Images required: Please upload at least 1 image (up to 5).");
  }
  if ((images || []).length > 5) {
    errors.push("Maximum of 5 Evaluation Images allowed.");
  }
  if ((videos || []).length < 1) {
    errors.push("Evaluation Video required: Please upload at least 1 video.");
  }
  return errors;
}
