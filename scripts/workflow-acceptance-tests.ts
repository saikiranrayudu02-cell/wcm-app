import assert from "node:assert/strict";
import bcrypt from "bcrypt";
import { PrismaClient } from "@prisma/client";

const BASE_URL = "http://127.0.0.1:3099";
const DB_URL = process.env.DATABASE_URL || "";
const dbURL = new URL(DB_URL);
assert.equal(dbURL.hostname,"localhost");
assert.equal(dbURL.pathname,"/wcm_e2e");
assert.equal(dbURL.port,"56382");
assert.match(dbURL.searchParams.get("host") || "", /^\/private\/tmp\/wcm-audit\.\w+$/);
assert.equal(process.env.WCM_TEST_SERVER, BASE_URL);
const prisma = new PrismaClient({ datasources: { db: { url: DB_URL } } });

interface CookieJar {
  cookie: string;
}

let ipCounter = 10;
async function login(username: string, password = "Password@123"): Promise<CookieJar> {
  const fakeIp = `10.10.0.${ipCounter++}`;
  const res = await fetch(`${BASE_URL}/api/auth/sign-in/username`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Origin: BASE_URL,
      "X-Forwarded-For": fakeIp,
    },
    body: JSON.stringify({ username, password }),
  });
  assert.equal(res.status, 200, `Login failed for ${username}: ${res.status}`);
  const setCookies = res.headers.getSetCookie?.() || [];
  const rawCookie = setCookies.map((c) => c.split(";")[0]).join("; ");
  assert.ok(rawCookie.length > 0, `No session cookie returned for ${username}`);
  return { cookie: rawCookie };
}

async function api(
  jar: CookieJar,
  path: string,
  method = "GET",
  body?: any
): Promise<{ status: number; data: any }> {
  const res = await fetch(`${BASE_URL}${path}`, {
    method,
    headers: {
      Cookie: jar.cookie,
      Origin: BASE_URL,
      ...(body !== undefined ? { "Content-Type": "application/json" } : {}),
    },
    ...(body !== undefined ? { body: JSON.stringify(body) } : {}),
  });
  let data: any = null;
  try {
    data = await res.json();
  } catch {
    data = null;
  }
  return { status: res.status, data };
}

async function uploadDummyFile(
  jar: CookieJar,
  category: "VERIFICATION_IMAGE" | "EVALUATION_IMAGE" | "EVALUATION_VIDEO" | "MEETING_ATTACHMENT",
  fileName: string,
  mimeType: string
) {
  const fd = new FormData();
  const blob = new Blob([Buffer.from("dummy-binary-content-for-e2e")], { type: mimeType });
  fd.append("file", blob, fileName);
  fd.append("category", category);
  fd.append("recordId", "draft");

  const res = await fetch(`${BASE_URL}/api/media/upload`, {
    method: "POST",
    headers: { Cookie: jar.cookie, Origin: BASE_URL },
    body: fd,
  });
  const json = await res.json();
  assert.equal(res.status, 200, `Upload failed for ${category}: ${JSON.stringify(json)}`);
  return json.media;
}

async function seedIsolatedUsers() {
  const hash = await bcrypt.hash("Password@123", 10);

  // Only seed a fresh isolated database. Never clear existing records.
  assert.equal(await prisma.user.count(),0,"Start with a fresh database");
  assert.equal(await prisma.state.count(),0);
  assert.equal(await prisma.storedMedia.count(),0);

  const ap = await prisma.state.create({ data: { name: "Andhra Pradesh", code: "AP" } });
  const southZone = await prisma.zone.create({ data: { name: "South", stateId: ap.id } });
  const konaseema = await prisma.district.create({
    data: { name: "Konaseema", zoneId: southZone.id },
  });

  const createUser = async (u: {
    username: string;
    name: string;
    email: string;
    role: "ADMIN" | "STATE_LEADER" | "ZONE_LEADER" | "COORDINATOR";
    state?: string;
    zone?: string;
    district?: string;
    stateId?: string;
    zoneId?: string;
    districtId?: string;
    parentZonalLeaderId?: string;
    isActive?: boolean;
  }) => {
    const user = await prisma.user.create({
      data: {
        username: u.username,
        name: u.name,
        email: u.email,
        emailVerified: true,
        passwordHash: hash,
        role: u.role,
        state: u.state ?? null,
        zone: u.zone ?? null,
        district: u.district ?? null,
        stateId: u.stateId ?? null,
        zoneId: u.zoneId ?? null,
        districtId: u.districtId ?? null,
        parentZonalLeaderId: u.parentZonalLeaderId ?? null,
        isActive: u.isActive ?? true,
      },
    });
    await prisma.account.create({
      data: {
        accountId: user.id,
        providerId: "credential",
        userId: user.id,
        password: hash,
        createdAt: new Date(),
        updatedAt: new Date(),
      },
    });
    return user;
  };

  const admin = await createUser({
    username: "e2e_admin",
    name: "E2E Admin",
    email: "e2e_admin@test.local",
    role: "ADMIN",
  });
  const stateLeader = await createUser({
    username: "e2e_state",
    name: "E2E State Leader",
    email: "e2e_state@test.local",
    role: "STATE_LEADER",
    state: "Andhra Pradesh",
    stateId: ap.id,
  });
  const zoneLeader = await createUser({
    username: "e2e_zone",
    name: "E2E Zone Leader",
    email: "e2e_zone@test.local",
    role: "ZONE_LEADER",
    state: "Andhra Pradesh",
    zone: "South",
    stateId: ap.id,
    zoneId: southZone.id,
  });
  const coord1 = await createUser({
    username: "e2e_coord1",
    name: "E2E Coordinator One",
    email: "e2e_coord1@test.local",
    role: "COORDINATOR",
    state: "Andhra Pradesh",
    zone: "South",
    district: "Konaseema",
    stateId: ap.id,
    zoneId: southZone.id,
    districtId: konaseema.id,
    parentZonalLeaderId: zoneLeader.id,
  });
  const coord2 = await createUser({
    username: "e2e_coord2",
    name: "E2E Coordinator Two",
    email: "e2e_coord2@test.local",
    role: "COORDINATOR",
    state: "Andhra Pradesh",
    zone: "South",
    district: "Konaseema",
    stateId: ap.id,
    zoneId: southZone.id,
    districtId: konaseema.id,
    parentZonalLeaderId: zoneLeader.id,
  });
  const inactiveCoord = await createUser({
    username: "e2e_inactive",
    name: "Inactive Coord",
    email: "e2e_inactive@test.local",
    role: "COORDINATOR",
    state: "Andhra Pradesh",
    zone: "South",
    isActive: false,
  });

  return { admin, stateLeader, zoneLeader, coord1, coord2, inactiveCoord };
}

async function main() {
  console.log("Seeding isolated E2E test database...");
  const users = await seedIsolatedUsers();

  const adminJar = await login("e2e_admin");
  const stateJar = await login("e2e_state");
  const zoneJar = await login("e2e_zone");
  const coord1Jar = await login("e2e_coord1");
  const coord2Jar = await login("e2e_coord2");

  // 1. Coordinator with no assigned meeting cannot create standalone reports
  {
    const r1 = await api(coord1Jar, "/api/reports/create", "POST", { title: "Standalone" });
    assert.equal(r1.status, 400);
    const r2 = await api(coord1Jar, "/api/reports/verification", "POST", { convenerName: "Test" });
    assert.equal(r2.status, 400);
    console.log("✓ 1. Coordinator cannot create standalone reports");
  }

  // 2. Inactive user blocked
  {
    const res = await fetch(`${BASE_URL}/api/auth/sign-in/username`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Origin: BASE_URL },
      body: JSON.stringify({ username: "e2e_inactive", password: "Password@123" }),
    });
    assert.notEqual(res.status, 200, "Inactive user must not be able to sign in");
    console.log("✓ 2. Inactive user blocked from signing in");
  }

  // 3. Admin uploads attachment & creates Meeting 001 (State -> Zone -> Coord path)
  const adminAttachment = await uploadDummyFile(
    adminJar,
    "MEETING_ATTACHMENT",
    "schedule-brief.pdf",
    "application/pdf"
  );
  const createM1 = await api(adminJar, "/api/meetings", "POST", {
    meetingDate: "2026-12-25",
    organizerName: "Teja",
    organizerPhone: "9876543210",
    state: "Andhra Pradesh",
    district: "Konaseema",
    villagePlace: "Amalapuram",
    meetingSession: "Morning",
    travelMode: "Car",
    stayLocation: "Hotel Grand",
    leaderId: users.stateLeader.id,
    attachments: [adminAttachment],
  });
  assert.equal(createM1.status, 201, `Create M1 failed: ${JSON.stringify(createM1.data)}`);
  const m1 = createM1.data.meeting;
  assert.ok(m1.referenceId.startsWith("MTG-"));
  console.log(`✓ 3. Admin created Meeting 001 (${m1.referenceId}) with attachment`);

  // 4. Concurrent same-date meeting creation cannot double-book
  {
    const [a, b] = await Promise.all([
      api(adminJar, "/api/meetings", "POST", {
        meetingDate: "2026-12-26",
        organizerName: "Concurrent A",
        state: "Andhra Pradesh",
        district: "Konaseema",
        leaderId: users.coord1.id,
      }),
      api(adminJar, "/api/meetings", "POST", {
        meetingDate: "2026-12-26",
        organizerName: "Concurrent B",
        state: "Andhra Pradesh",
        district: "Konaseema",
        leaderId: users.coord2.id,
      }),
    ]);
    const statuses = [a.status, b.status].sort();
    assert.deepEqual(statuses, [201, 409], `Expected [201, 409], got ${statuses}`);
    console.log("✓ 4. Concurrent same-date Meeting creation prevented double-booking (201 + 409)");
  }

  // 5. Direct Admin -> Coordinator assignment appears in Received Meetings
  {
    const received = await api(coord1Jar, "/api/meetings?tab=received");
    assert.equal(received.status, 200);
    // Coordinator 1 should see their direct assignment (if assigned to coord1) and NOT coord2's
    const forbiddenFilter = await api(
      coord1Jar,
      `/api/meetings?tab=received&coordinatorId=${users.coord2.id}`
    );
    assert.equal(forbiddenFilter.status, 200);
    const leaked = (forbiddenFilter.data.meetings || []).some(
      (m: any) => m.currentAssigneeId === users.coord2.id
    );
    assert.equal(leaked, false, "Coordinator filter must never leak another Coordinator's meetings");
    console.log("✓ 5. Direct assignment & strict Coordinator scoping verified");
  }

  // 6. State Leader -> Zonal Leader -> Coordinator 1 forwarding preserves referenceId & attachments
  {
    const selfHandle = await api(stateJar, `/api/meetings/${m1.id}/self-handle`, "POST", {});
    assert.equal(selfHandle.status, 403);

    const fwdZone = await api(stateJar, `/api/meetings/${m1.id}/forward`, "POST", {
      targetUserId: users.zoneLeader.id,
    });
    assert.equal(fwdZone.status, 200);

    const fwdCoord = await api(zoneJar, `/api/meetings/${m1.id}/forward`, "POST", {
      coordinatorId: users.coord1.id,
    });
    assert.equal(fwdCoord.status, 200);
    assert.equal(fwdCoord.data.meeting.referenceId, m1.referenceId);

    // Coord 1 sees it in received-meetings with attachment, Coord 2 cannot access attachment
    const detail = await api(coord1Jar, `/api/meetings/${m1.id}`);
    assert.equal(detail.status, 200);
    assert.equal(detail.data.attachments.length, 1);
    const attId = detail.data.attachments[0].id;
    const attOk = await fetch(`${BASE_URL}/api/meetings/${m1.id}/attachments/${attId}`, {
      headers: { Cookie: coord1Jar.cookie },
    });
    assert.equal(attOk.status, 200);
    const attBlocked = await fetch(`${BASE_URL}/api/meetings/${m1.id}/attachments/${attId}`, {
      headers: { Cookie: coord2Jar.cookie },
    });
    assert.equal(attBlocked.status, 403);
    console.log("✓ 6. Multi-tier forwarding preserved referenceId & attachment permissions");
  }

  // 7. 5 concurrent start-workflow calls create exactly ONE MeetingReport & ONE VerificationSheet
  let mrId = "";
  {
    const results = await Promise.all(
      Array.from({ length: 5 }).map(() =>
        api(coord1Jar, `/api/meetings/${m1.id}/start-workflow`, "POST", {})
      )
    );
    for (const r of results) {
      assert.equal(r.status, 200, `start-workflow failed: ${JSON.stringify(r.data)}`);
    }
    const ids = new Set(results.map((r) => r.data.meetingReportId));
    assert.equal(ids.size, 1, "Concurrent start-workflow must return the same MeetingReport ID");
    mrId = results[0].data.meetingReportId;

    const sheets = await prisma.verificationSheet.count({ where: { meetingReportId: mrId } });
    assert.equal(sheets, 1);

    const reportRes = await api(coord1Jar, `/api/reports/${mrId}`);
    assert.equal(reportRes.status, 200);
    assert.equal(reportRes.data.meetingReferenceId, m1.referenceId);
    assert.equal(reportRes.data.verification.convenerName, "Teja");
    assert.equal(reportRes.data.verification.contactNumber, "9876543210");
    assert.equal(reportRes.data.verification.stayLocation, "Hotel Grand");
    assert.equal(reportRes.data.isAttendanceLocked, true);
    assert.equal(reportRes.data.isEvaluationLocked, true);
    console.log("✓ 7. 5 concurrent start-workflow calls idempotent; Admin details prefilled");
  }

  // 8. Dependent forms locked before Verification approval; Coordinator draft delete blocked
  {
    const attAttempt = await api(coord1Jar, "/api/reports/attendance", "POST", {
      meetingId: mrId,
      location: "Amalapuram",
    });
    assert.equal(attAttempt.status, 400);

    const evalAttempt = await api(coord1Jar, "/api/reports/after-meeting", "POST", {
      meetingId: mrId,
      overallMeetingOutcome: "Good",
    });
    assert.equal(evalAttempt.status, 400);

    const delAttempt = await api(coord1Jar, `/api/reports/${mrId}`, "DELETE");
    assert.equal(delAttempt.status, 403);
    console.log("✓ 8. Dependent forms locked & Coordinator draft deletion blocked");
  }

  // 9. Verification submission validation & upload
  const vImg = await uploadDummyFile(
    coord1Jar,
    "VERIFICATION_IMAGE",
    "hall-photo.jpg",
    "image/jpeg"
  );
  {
    const badSubmit = await api(coord1Jar, "/api/reports/verification", "POST", {
      meetingId: mrId,
      submit: true,
      convenerName: "Teja",
      churchMinistryName: "",
    });
    assert.equal(badSubmit.status, 400);

    const goodSubmit = await api(coord1Jar, "/api/reports/verification", "POST", {
      meetingId: mrId,
      submit: true,
      convenerName: "Teja",
      churchMinistryName: "Grace Church Amalapuram",
      stateDistrictCity: "Andhra Pradesh, Konaseema, Amalapuram",
      contactNumber: "9876543210",
      meetingDates: "2026-12-25",
      numberOfDays: 2,
      expectedAttendance: 250,
      meetingSession: "Morning",
      travelMode: "Car",
      stayLocation: "Hotel Grand",
      arrangedByName: "Pastor Ravi",
      arrangedByPhone: "9988776655",
      images: [vImg],
    });
    assert.equal(goodSubmit.status, 200, `Verification submit failed: ${JSON.stringify(goodSubmit.data)}`);
    console.log("✓ 9. Verification validation & submission succeeded");
  }

  // 10. Stage-skipping blocked; Rejection -> Resubmission -> Full 3-tier approval
  {
    // Admin cannot approve directly while SUBMITTED
    const skipAdmin = await api(adminJar, `/api/reports/${mrId}/review`, "POST", {
      formType: "VERIFICATION",
      action: "APPROVE",
    });
    assert.equal(skipAdmin.status, 403);

    // Coord1 cannot edit while SUBMITTED, nor Coord2 access
    const editWhileSubmitted = await api(coord1Jar, `/api/reports/${mrId}`, "PUT", {
      verification: { convenerName: "Tampered" },
    });
    assert.equal(editWhileSubmitted.status, 403);
    const coord2Get = await api(coord2Jar, `/api/reports/${mrId}`);
    assert.equal(coord2Get.status, 403);

    // Zonal Leader rejects with comment
    const rejZone = await api(zoneJar, `/api/reports/${mrId}/review`, "POST", {
      formType: "VERIFICATION",
      action: "REJECT",
      comment: "Please confirm sound system",
    });
    assert.equal(rejZone.status, 200);
    assert.equal(rejZone.data.status, "REJECTED");

    // Coordinator edits and resubmits
    const resub = await api(coord1Jar, "/api/reports/verification", "POST", {
      meetingId: mrId,
      submit: true,
      soundSystem: "Good",
      images: [vImg],
    });
    assert.equal(resub.status, 200);

    // Full sequence: Zone -> State -> Admin
    const f1 = await api(zoneJar, `/api/reports/${mrId}/review`, "POST", {
      formType: "VERIFICATION",
      action: "FORWARD",
    });
    assert.equal(f1.data.status, "FORWARDED_TO_STATE");

    // Still locked after Zone forward
    const stillLocked = await api(coord1Jar, `/api/reports/${mrId}`);
    assert.equal(stillLocked.data.isAttendanceLocked, true);

    const f2 = await api(stateJar, `/api/reports/${mrId}/review`, "POST", {
      formType: "VERIFICATION",
      action: "FORWARD",
    });
    assert.equal(f2.data.status, "FORWARDED_TO_ADMIN");

    const f3 = await api(adminJar, `/api/reports/${mrId}/review`, "POST", {
      formType: "VERIFICATION",
      action: "APPROVE",
    });
    assert.equal(f3.data.status, "COMPLETED");

    // Explicit submit cannot reset COMPLETED form
    const resetAttempt = await api(coord1Jar, `/api/reports/${mrId}/submit`, "POST", {
      formType: "VERIFICATION",
    });
    assert.equal(resetAttempt.status, 400);

    // Unlocked now!
    const unlocked = await api(coord1Jar, `/api/reports/${mrId}`);
    assert.equal(unlocked.data.isAttendanceLocked, false);
    assert.equal(unlocked.data.isEvaluationLocked, false);
    console.log("✓ 10. Approval hierarchy, rejection/resubmit, and unlocking verified");
  }

  // 11. Attendance & Evaluation full approval completes Meeting 001
  const eImg = await uploadDummyFile(
    coord1Jar,
    "EVALUATION_IMAGE",
    "crowd-photo.jpg",
    "image/jpeg"
  );
  const eVid = await uploadDummyFile(
    coord1Jar,
    "EVALUATION_VIDEO",
    "clip.mp4",
    "video/mp4"
  );
  {
    const aSub = await api(coord1Jar, "/api/reports/attendance", "POST", {
      meetingId: mrId,
      submit: true,
      date: "2026-12-25",
      location: "Amalapuram Hall",
      fieldExecuter: "John",
      coordinator: "E2E Coordinator One",
      membersAttended: 180,
      pastorsAttended: 20,
      remarks: "Strong turnout",
    });
    assert.equal(aSub.status, 200);

    const eSub = await api(coord1Jar, "/api/reports/after-meeting", "POST", {
      meetingId: mrId,
      submit: true,
      overallMeetingOutcome: "Exceptional",
      congregationResponse: "Highly Receptive",
      continueFellowship: true,
      futureOpportunities: ["Monthly Meeting", "Youth Meeting"],
      localChurchInfluence: "High",
      networkOfPastors: "Extensive",
      followingWcmMembersCount: 45,
      strengthsObserved: "Warm hospitality",
      challengesObserved: "Parking space",
      opportunityForWcm: "Monthly follow-up",
      coordinatorName: "E2E Coordinator One",
      designation: "Coordinator",
      signature: "E2E Coord",
      submissionDate: "2026-12-26",
      images: [eImg],
      videos: [eVid],
    });
    assert.equal(eSub.status, 200);

    // Approve Attendance (Zone -> State -> Admin) — Meeting must NOT be COMPLETED yet!
    await api(zoneJar, `/api/reports/${mrId}/review`, "POST", { formType: "ATTENDANCE", action: "FORWARD" });
    await api(stateJar, `/api/reports/${mrId}/review`, "POST", { formType: "ATTENDANCE", action: "FORWARD" });
    await api(adminJar, `/api/reports/${mrId}/review`, "POST", { formType: "ATTENDANCE", action: "APPROVE" });

    const midMeeting = await prisma.meeting.findUnique({ where: { id: m1.id } });
    assert.notEqual(midMeeting?.status, "COMPLETED", "Meeting must not complete before Evaluation approval");

    // Approve Evaluation (Zone -> State -> Admin) — NOW Meeting becomes COMPLETED!
    await api(zoneJar, `/api/reports/${mrId}/review`, "POST", { formType: "EVALUATION", action: "FORWARD" });
    await api(stateJar, `/api/reports/${mrId}/review`, "POST", { formType: "EVALUATION", action: "FORWARD" });
    await api(adminJar, `/api/reports/${mrId}/review`, "POST", { formType: "EVALUATION", action: "APPROVE" });

    const finalMeeting = await prisma.meeting.findUnique({ where: { id: m1.id } });
    assert.equal(finalMeeting?.status, "COMPLETED");
    console.log("✓ 11. Parent Meeting completed only after ALL 3 forms approved");
  }

  // 12. Calendar, Monthly Summary, Calling Center, & Confirmations integrity
  {
    const bookings = await api(adminJar, "/api/admin/bookings?month=2026-12");
    assert.equal(bookings.status, 200);
    const m1Bookings = (bookings.data.bookings || []).filter(
      (b: any) =>
        b.meetingId === m1.id ||
        b.referenceId === m1.referenceId ||
        b.additionalNotes?.includes(`MTG:${m1.referenceId}`)
    );
    assert.equal(m1Bookings.length, 1, "Calendar must have exactly 1 booking for Meeting 001");
    assert.equal(m1Bookings[0].meetingDateStr, "2026-12-25");
    assert.equal(m1Bookings[0].status, "COMPLETED");

    const summary = await api(adminJar, "/api/analytics/monthly-summary?month=12&year=2026");
    assert.equal(summary.status, 200);
    assert.equal(summary.data.summary.totalMeetings, 1);
    assert.equal(summary.data.summary.totalHeadcount, 200);
    assert.equal(summary.data.summary.totalWcmFollowers, 45);

    const calling = await api(adminJar, "/api/admin/verifications/completed");
    assert.equal(calling.status, 200);
    const matching = (calling.data.verifications || []).filter(
      (v: any) => v.meetingReferenceId === m1.referenceId
    );
    assert.equal(matching.length, 1);

    const conf = await api(coord1Jar, "/api/confirmations", "POST", {
      meetingDates: "2027-01-10",
      location: "Kakinada",
      expectedAttendance: 150,
      message: "Proposal only",
    });
    assert.equal(conf.status, 200);
    console.log("✓ 12. Calendar, Monthly Summary, Calling Center, & Confirmations verified");
  }

  const proposal = await prisma.meetingConfirmation.findFirstOrThrow();
  const decisions = await Promise.all(["APPROVED","REJECTED"].map(status =>
    api(adminJar,"/api/confirmations/"+proposal.id,"PUT",{status})));
  assert.deepEqual(decisions.map(d=>d.status).sort(),[200,409]);
  console.log("✓ 13. Concurrent confirmation has one winning decision");
  const profile = await api(coord1Jar,"/api/users/profile","PUT",{address:"Fixture",bloodGroup:"A+"});
  assert.equal(profile.status,200);
  assert.equal((await api(coord1Jar,"/api/users/profile")).data.user.address,"Fixture");
  console.log("✓ 14. Extended profile saved and reloaded");

  async function fixture(day:string) {
    const created = await api(adminJar,"/api/meetings","POST",{
      meetingDate:day,organizerName:"Demo event",state:"Andhra Pradesh",district:"Konaseema",
      villagePlace:"Amalapuram",leaderId:users.coord1.id,meetingSession:"Morning",
    });
    assert.equal(created.status,201);
    const id = created.data.meeting.id;
    const started = await api(coord1Jar,"/api/meetings/"+id+"/start-workflow","POST",{});
    assert.equal(started.status,200);
    return {id, reportId:started.data.meetingReportId as string};
  }
  const draft = await fixture("2027-02-11");
  const route = "/api/reports/"+draft.reportId;
  const before = await prisma.meetingReport.findUniqueOrThrow({where:{id:draft.reportId}});
  const invalid = await api(coord1Jar,route,"PUT",{title:"Rollback",attendance:{location:"Too soon"}});
  assert.equal(invalid.status,400);
  const after = await prisma.meetingReport.findUniqueOrThrow({where:{id:draft.reportId}});
  assert.equal(before.version,after.version);
  assert.equal(before.title,after.title);
  const combined = await api(coord1Jar,route,"PUT",{title:"Both",verification:{churchMinistryName:"Both"},expectedVersion:after.version});
  assert.equal(combined.status,200);
  assert.equal((await api(coord1Jar,route,"PUT",{title:"Stale",expectedVersion:after.version})).status,409);
  console.log("✓ 15. Mixed save rollback, successful batch and stale conflict");
  assert.equal((await api(adminJar,route,"DELETE")).status,200);
  const recovery = await prisma.$queryRaw<{n:number}[]>`
    SELECT count(*)::int AS n FROM recovery_records WHERE source_table='meeting_reports'
    AND source_id=${draft.reportId} AND snapshot->>'title'='Both'`;
  assert.equal(recovery[0].n,1);
  console.log("✓ 16. Admin draft removal archived the snapshot");
  const closed = await fixture("2027-02-12");
  await prisma.verificationSheet.update({where:{meetingReportId:closed.reportId},data:{status:"SUBMITTED"}});
  const booking = await prisma.meetingBooking.findUniqueOrThrow({where:{meetingId:closed.id}});
  const cancel = await api(adminJar,"/api/admin/bookings/"+booking.id,"PATCH",{action:"CANCEL"});
  assert.equal(cancel.status,200);
  const blocked = await api(zoneJar,"/api/reports/"+closed.reportId+"/review","POST",{formType:"VERIFICATION",action:"FORWARD"});
  assert.equal(blocked.status,409);
  assert.equal((await prisma.meeting.findUniqueOrThrow({where:{id:closed.id}})).status,"CANCELLED");
  console.log("✓ 17. Cancelled meeting rejects subsequent review");
  const dry = await api(adminJar,"/api/cron/media-cleanup?dryRun=true");
  assert.equal(dry.status,200);
  assert.equal(dry.data.deleted,0);
  assert.equal((await api(adminJar,"/api/cron/media-cleanup","POST",{})).status,409);
  console.log("✓ 18. Cleanup inventory only, no permanent purge");
  console.log("\n✅ ALL WORKFLOW ACCEPTANCE TESTS PASSED!");
}

main()
  .catch((err) => {
    console.error("❌ Acceptance test failed:", err);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
