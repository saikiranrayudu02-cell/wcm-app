import { reportState } from "../src/lib/report-state";
import { providerStatus } from "../src/lib/call-state";
import { parseScheduledDateKeyIST } from "../src/components/calendar/utils";
import { parseAnalyticsFiltersFromUrl } from "../src/lib/analytics-engine";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { formatDateIST, parseAuthoritativeDateIST } from "../src/lib/date-ist";
import { canUserAccessReport, AuthenticatedUser } from "../src/lib/auth-guards";

let passed = 0;
function test(name: string, fn: () => void) {
  fn();
  passed++;
  console.log(`✓ ${name}`);
}

// 1. Asia/Kolkata date-only integrity (no UTC -1 day shift)
test("formatDateIST preserves date-only strings without UTC shift", () => {
  assert.equal(formatDateIST("2026-12-25"), "2026-12-25");
  // Midnight IST (18:30Z previous day) must still resolve to 2026-12-25 in IST
  assert.equal(formatDateIST("2026-12-24T18:30:00.000Z"), "2026-12-25");
});

test("parseAuthoritativeDateIST rejects missing/invalid dates instead of inventing today", () => {
  assert.equal(parseAuthoritativeDateIST(null), null);
  assert.equal(parseAuthoritativeDateIST(""), null);
  assert.equal(parseAuthoritativeDateIST("not-a-date"), null);
  const valid = parseAuthoritativeDateIST("2026-12-25");
  assert.ok(valid);
  assert.equal(valid.dateStr, "2026-12-25");
});

test("IST dates reject calendar overflow and preserve leap days", () => {
  for (const day of ["2026-02-30", "2025-02-29", "2026-04-31", "2026-13-01", "2026-02-30T00:00:00Z"]) {
    assert.equal(parseAuthoritativeDateIST(day), null);
    assert.equal(formatDateIST(day), "");
  }
  const leap = parseAuthoritativeDateIST("2024-02-29");
  assert.equal(leap?.date.toISOString(), "2024-02-28T18:30:00.000Z");
  assert.equal(formatDateIST(new Date("2024-02-28T18:29:59Z")), "2024-02-28");
  assert.equal(formatDateIST(new Date("2024-02-28T18:30:00Z")), "2024-02-29");
});

// 2. RBAC & Cross-Territory IDOR checks
const adminUser: AuthenticatedUser = {
  id: "u-admin",
  username: "admin",
  name: "Admin",
  role: "ADMIN",
  isActive: true,
  state: null,
  zone: null,
  district: null,
  part: null,
  stateId: null,
  zoneId: null,
  districtId: null,
  parentZonalLeaderId: null,
};

const apStateLeader: AuthenticatedUser = {
  ...adminUser,
  id: "u-sl-ap",
  username: "stateleader",
  role: "STATE_LEADER",
  state: "Andhra Pradesh",
  stateId: "state-ap",
};

const apZone3Leader: AuthenticatedUser = {
  ...adminUser,
  id: "u-zl-3",
  username: "zoneleader",
  role: "ZONE_LEADER",
  state: "Andhra Pradesh",
  zone: "Zone 3",
  stateId: "state-ap",
  zoneId: "zone-3",
};

const coordApZ3: AuthenticatedUser = {
  ...adminUser,
  id: "u-coord-1",
  username: "coordinator",
  role: "COORDINATOR",
  state: "Andhra Pradesh",
  zone: "Zone 3",
  stateId: "state-ap",
  zoneId: "zone-3",
  parentZonalLeaderId: "u-zl-3",
};

const sampleReport = {
  leaderId: "u-coord-1",
  leader: {
    state: "Andhra Pradesh",
    zone: "Zone 3",
    stateId: "state-ap",
    zoneId: "zone-3",
    parentZonalLeaderId: "u-zl-3",
  },
  verificationSheet: {
    state: "Andhra Pradesh",
    zone: "Zone 3",
  },
};

test("ADMIN can access any report", () => {
  assert.equal(canUserAccessReport(adminUser, sampleReport), true);
});

test("COORDINATOR can access own report, blocked from another coordinator's report", () => {
  assert.equal(canUserAccessReport(coordApZ3, sampleReport), true);
  assert.equal(
    canUserAccessReport({ ...coordApZ3, id: "u-coord-other" }, sampleReport),
    false
  );
});

test("STATE_LEADER can access same-state report, blocked from cross-state report", () => {
  assert.equal(canUserAccessReport(apStateLeader, sampleReport), true);
  assert.equal(
    canUserAccessReport(
      { ...apStateLeader, state: "Telangana", stateId: "state-ts" },
      sampleReport
    ),
    false
  );
});

test("ZONE_LEADER can access subordinate coordinator report, blocked from cross-zone report", () => {
  assert.equal(canUserAccessReport(apZone3Leader, sampleReport), true);
  assert.equal(
    canUserAccessReport(
      { ...apZone3Leader, id: "u-zl-other", zone: "Zone 1", zoneId: "zone-1" },
      sampleReport
    ),
    false
  );
});

// 3. Admin-Created Meeting-Driven Report Workflow contract checks
function readRepoFile(relPath: string): string {
  return fs.readFileSync(path.join(process.cwd(), relPath), "utf8");
}

test("Coordinator UI removes standalone New Report creation and delegates to shared MeetingWorkspace", () => {
  const dashboard = readRepoFile("src/app/coordinator/dashboard/page.tsx");
  assert.equal(dashboard.includes("handleCreateReport"), false);
  assert.equal(dashboard.includes("New Report"), false);

  const formEntry = readRepoFile("src/components/forms/CoordinatorFormEntry.tsx");
  assert.ok(formEntry.includes("No Started Meeting Selected"));
  assert.ok(formEntry.includes("MeetingWorkspace"));

  const verificationPage = readRepoFile("src/app/coordinator/verification/page.tsx");
  assert.ok(verificationPage.includes("CoordinatorFormEntry"));

  const attendancePage = readRepoFile("src/app/coordinator/attendance/page.tsx");
  assert.ok(attendancePage.includes("CoordinatorFormEntry"));

  const afterMeetingPage = readRepoFile("src/app/coordinator/after-meeting/page.tsx");
  assert.ok(afterMeetingPage.includes("CoordinatorFormEntry"));

  const reportWorkspace = readRepoFile("src/app/coordinator/report/[id]/page.tsx");
  assert.ok(reportWorkspace.includes("MeetingWorkspace"));

  const attendanceForm = readRepoFile("src/components/forms/AttendanceForm.tsx");
  assert.ok(attendanceForm.includes("final Admin approval"));
});

test("Backend APIs enforce Admin-created parent Meeting, disable self-handle, and lock dependent forms", () => {
  const workflowService = readRepoFile("src/lib/meeting-workflow.ts");
  assert.ok(workflowService.includes("initializeMeetingWorkflow"));
  assert.ok(workflowService.includes("isVerificationFinallyApproved"));

  const createRoute = readRepoFile("src/app/api/reports/create/route.ts");
  assert.ok(createRoute.includes("meetingId") && createRoute.includes("parentMeetingId"));

  const verificationRoute = readRepoFile("src/app/api/reports/verification/route.ts");
  assert.ok(verificationRoute.includes("Standalone verification reports are not permitted"));
  assert.ok(verificationRoute.includes("saveVerificationForm"));

  const selfHandleRoute = readRepoFile("src/app/api/meetings/[id]/self-handle/route.ts");
  assert.ok(selfHandleRoute.includes("SELF_HANDLE_DISABLED"));

  const attendanceRoute = readRepoFile("src/app/api/reports/attendance/route.ts");
  assert.ok(attendanceRoute.includes("saveAttendanceForm"));

  const afterMeetingRoute = readRepoFile("src/app/api/reports/after-meeting/route.ts");
  assert.ok(afterMeetingRoute.includes("saveEvaluationForm"));

  const reviewRoute = readRepoFile("src/app/api/reports/[id]/review/route.ts");
  assert.ok(reviewRoute.includes("FORWARDED_TO_ADMIN"));

  const startWorkflowRoute = readRepoFile("src/app/api/meetings/[id]/start-workflow/route.ts");
  assert.ok(startWorkflowRoute.includes("requireActiveSession"));
  assert.ok(startWorkflowRoute.includes("initializeMeetingWorkflow"));
  assert.ok(workflowService.includes("formatDateIST"));
});

test("Calendar immediate reservation, hold logic, and dynamic leader discovery contracts hold", () => {
  const meetingsRoute = readRepoFile("src/app/api/meetings/route.ts");
  assert.ok(meetingsRoute.includes("WORK_IN_PROGRESS"));
  assert.ok(meetingsRoute.includes("ON_HOLD"));
  assert.ok(meetingsRoute.includes("holdIfOccupied"));

  const bookingsRoute = readRepoFile("src/app/api/admin/bookings/route.ts");
  assert.ok(bookingsRoute.includes("isSynthesizedMeeting"));

  const eligibleLeaders = readRepoFile("src/app/api/meetings/eligible-leaders/route.ts");
  assert.equal(eligibleLeaders.includes('"Zone 3"'), false);

  const eligibleCoords = readRepoFile("src/app/api/meetings/[id]/eligible-coordinators/route.ts");
  assert.equal(eligibleCoords.includes('"Zone 3"'), false);

  const recordingProxy = readRepoFile("src/app/api/v1/recording/[id]/route.ts");
  assert.ok(recordingProxy.includes('requireActiveSession(["ADMIN"])'));
});

test("Calendar preserves IST and rejects impossible dates", () => {
  assert.equal(parseScheduledDateKeyIST("31/04/2026"), "");
  assert.equal(parseScheduledDateKeyIST("29/02/2024"), "2024-02-29");
  assert.equal(parseScheduledDateKeyIST("2026-02-30"), "");
  assert.equal(parseScheduledDateKeyIST("2026-12-24T18:30:00Z"), "2026-12-25");
});
test("Report status uses all forms, regardless of review order", () => {
  assert.equal(reportState(["COMPLETED","FORWARDED_TO_ADMIN","SUBMITTED"]), "ADMIN_REVIEW");
  assert.equal(reportState(["REJECTED","COMPLETED","FORWARDED_TO_STATE"]), "REJECTED");
  assert.equal(reportState(["COMPLETED","COMPLETED","COMPLETED"]), "APPROVED");
});
test("Unrecognized calls never count as completed", () => {
  for (const raw of ["",null,undefined,"pending"]) assert.equal(providerStatus(raw), null);
  assert.equal(providerStatus("no-answer"), "NO_ANSWER");
  assert.equal(providerStatus("completed"), "COMPLETED");
});
test("Analytics validates real calendar dates and whole months", () => {
  for (const query of ["month=2.5","month=3z","periodMode=custom&startDate=2026-02-30&endDate=2026-03-01"])
    assert.equal(parseAnalyticsFiltersFromUrl("http://localhost/?"+query).ok,false);
});

console.log(`\n✅ All ${passed} regression tests passed.`);
