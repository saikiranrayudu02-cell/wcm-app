import { mediaInventory } from "../src/lib/media-inventory";
import { recordCall } from "../src/lib/call-state";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { prisma } from "../src/lib/prisma";
import { nextMeetingReference } from "../src/lib/meeting-reference";
import { resolveMeetingReport, saveVerificationForm } from "../src/lib/meeting-workflow";
import { uploadToStorage, buildRangeMediaResponse } from "../src/lib/storage";

async function run() {
  const url = new URL(process.env.DATABASE_URL!);
  assert.equal(url.hostname, "localhost");
  assert.match(url.searchParams.get("host") || "", /^\/private\/tmp\/wcm-audit\.\w+$/);
  assert.equal(url.port, "56382");
  const name = randomUUID();
  const user = await prisma.user.create({
    data: {
      name,
      username: name,
      email: name + "@example.invalid",
      role: "COORDINATOR",
      passwordHash: "disabled",
      emailVerified: false,
    },
  });
  const create = () =>
    prisma.$transaction(async (tx) =>
      tx.meeting.create({
        data: {
          referenceId: await nextMeetingReference(tx),
          meetingDate: new Date("2030-03-05T00:00:00+05:30"),
          organizerName: name,
          state: "Test",
          district: "Local",
          createdById: user.id,
          currentAssigneeId: user.id,
          currentAssigneeRole: "COORDINATOR",
          status: "FORWARDED_TO_COORDINATOR",
          travelMode: "",
        },
      }),
    );
  const [first, second] = await Promise.all([create(), create()]);
  assert.notEqual(first.referenceId, second.referenceId);
  const parent = await prisma.meetingReport.create({
    data: { reportId: name, leaderId: user.id, meetingAssignment: { connect: { id: first.id } } },
  });
  const load = () => resolveMeetingReport(parent.id);
  const report = await load();
  const save = (snapshot: any, mediaList?: any[]) =>
    saveVerificationForm({
      report: snapshot,
      user: user as any,
      vData: { churchMinistryName: name },
      mediaList,
    });
  const attempts = await Promise.allSettled([save(report), save(report)]);
  if (attempts[0].status === "rejected" && attempts[1].status === "rejected") throw attempts[0].reason;
  assert.equal(attempts.filter((r) => r.status === "fulfilled").length, 1);
  const updated = await load();
  assert.equal(updated.version, 2);
  await assert.rejects(
    save(updated, [{ storagePath: "verification-images/foreign/test", fileUrl: "bad" }]),
    /Invalid media owner/,
  );
  assert.equal((await load()).version, 2);
  const path = "verification-images/" + parent.id + "/" + name;
  const upload = await uploadToStorage(Buffer.from("abcdef"), path, "image/jpeg");
  const meta = await prisma.storedMedia.findUniqueOrThrow({
    where: { storagePath: path },
    select: { id: true, fileSize: true },
  });
  for (const [range, status, body] of [
    ["bytes=1-3", 206, "bcd"],
    ["bytes=-2", 206, "ef"],
    ["bytes=9-", 416, ""],
  ] as const) {
    const res = await buildRangeMediaResponse(
      new Request("http://localhost", { headers: { range } }),
      meta,
      {},
    );
    assert.equal(res.status, status);
    assert.equal(await res.text(), body);
  }
  await save(updated, [{ storagePath: path, fileUrl: upload.publicUrl }]);
  await save(await load(), []);
  assert.equal(await prisma.verificationMedia.count({ where: { storagePath: path } }), 0);
  assert.equal(await prisma.storedMedia.count({ where: { storagePath: path } }), 1);
  const archived = await prisma.$queryRaw<{n:number}[]>`
    SELECT count(*)::int AS n FROM recovery_records WHERE source_table='verification_media'
      AND snapshot->>'storage_path'=${path}`;
  assert.equal(archived[0].n,1);
  const draftPath = "verification-images/draft_"+user.id+"/expired";
  await prisma.storedMedia.create({data:{storagePath:draftPath,fileName:name,
    fileSize:1,mimeType:"image/jpeg",data:Buffer.from("x"),createdAt:new Date(0)}});
  const inventory = await mediaInventory();
  assert.ok(inventory.agedDrafts >= 1 && inventory.unlinked >= 2);
  assert.equal(inventory.deleted,0);
  assert.equal(await prisma.storedMedia.count({where:{storagePath:draftPath}}),1);
  const before = await load();
  await assert.rejects(prisma.$transaction(async transaction => {
    await saveVerificationForm({transaction,user:user as any,report:before,vData:{arrangedByName:name}});
    throw new Error("rollback second section");
  }), /rollback second section/);
  assert.equal((await load()).version,before.version);
  assert.equal(await prisma.meetingPerson.count({where:{name}}),0);
  const sheet = updated.verificationSheet.id;
  const attempt = await prisma.callAttempt.create({
    data: {
      verificationSheetId: sheet,
      meetingReportId: parent.id,
      agentId: 1,
      toNumber: "test",
      contactName: name,
      churchName: name,
    },
  });
  await recordCall(attempt, { status: "COMPLETED", duration: 0 });
  const current = () => prisma.callAttempt.findUniqueOrThrow({ where: { id: attempt.id } });
  await recordCall(await current(), { status: "COMPLETED", duration: 15, summary: "answered" });
  assert.equal(await recordCall(await current(), { status: "BUSY", duration: 0 }), false);
  assert.equal((await current()).duration, 15);
  assert.equal((await load()).verificationSheet.isCallLocked, true);
  await prisma.meeting.update({ where: { id: first.id }, data: { status: "CANCELLED" } });
  await assert.rejects(save(await load()), /cancelled/i);
  console.log(
    "Reference allocation, concurrent drafts, rollback, ranges, retention, call enrichment and cancellation passed",
  );
}
run()
  .catch((e) => {
    console.error(e);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
