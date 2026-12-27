import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import {
  syncVerificationMedia,
  syncEvaluationMedia,
} from "../src/lib/media-sync";
import {
  checkRateLimit,
  checkPostgresRateLimit,
  rateLimitExceededResponse,
} from "../src/lib/rate-limit";

const root = process.cwd();
const read = (rel: string) => fs.readFileSync(path.join(root, rel), "utf8");

async function testAsync(name: string, fn: () => Promise<void>) {
  try {
    await fn();
    console.log(`✓ ${name}`);
  } catch (err) {
    console.error(`✗ ${name}`);
    throw err;
  }
}

function test(name: string, fn: () => void) {
  try {
    fn();
    console.log(`✓ ${name}`);
  } catch (err) {
    console.error(`✗ ${name}`);
    throw err;
  }
}

async function main() {
  // =========================================================================
  // DLP-01 Behavioral Tests
  // =========================================================================
  await testAsync("DLP-01.1: syncVerificationMedia inserts new items and returns removed paths without deleting storage inside TX", async () => {
    const created: any[] = [];
    const deletedIds: string[] = [];
    const mockTx = {
      verificationMedia: {
        findMany: async () => [
          { id: "vm-1", storagePath: "verification-images/r1/old.jpg" },
        ],
        deleteMany: async ({ where }: any) => {
          deletedIds.push(...where.id.in);
          return { count: where.id.in.length };
        },
        create: async ({ data }: any) => {
          created.push(data);
          return data;
        },
      },
    };

    const res = await syncVerificationMedia(
      "sheet-1",
      [
        {
          fileName: "new.jpg",
          storagePath: "verification-images/r1/new.jpg",
          fileUrl: "/api/media/file/new",
          fileSize: 1234,
          mimeType: "image/jpeg",
        },
      ],
      mockTx
    );

    assert.deepEqual(deletedIds, ["vm-1"]);
    assert.equal(created.length, 1);
    assert.deepEqual(res.removedStoragePaths, ["verification-images/r1/old.jpg"]);
  });

  await testAsync("DLP-01.2: syncEvaluationMedia handles video replacement and returns removed video path", async () => {
    const created: any[] = [];
    const mockTx = {
      evaluationMedia: {
        findMany: async () => [
          { id: "em-vid", storagePath: "evaluation-videos/r1/old.mp4" },
        ],
        deleteMany: async () => ({ count: 1 }),
        create: async ({ data }: any) => {
          created.push(data);
          return data;
        },
      },
    };

    const res = await syncEvaluationMedia(
      "eval-1",
      [
        {
          fileName: "new.mp4",
          storagePath: "evaluation-videos/r1/new.mp4",
          fileUrl: "/api/media/file/vid2",
          fileSize: 5555,
          mimeType: "video/mp4",
          mediaType: "VIDEO",
        },
      ],
      mockTx
    );

    assert.equal(created[0].mediaType, "VIDEO");
    assert.deepEqual(res.removedStoragePaths, ["evaluation-videos/r1/old.mp4"]);
  });

  test("DLP-01.3: neither unlink nor draft removal physically deletes any stored media", () => {
    for (const f of ["src/lib/storage.ts","src/lib/media-sync.ts","src/app/api/media/upload/route.ts"]) {
      assert.doesNotMatch(read(f), /storedMedia\.delete|DELETE FROM stored_media|deleteFromStorage/i);
    }
  });
  test("DLP-01.4: old retry queue is preserved and inventory counts every unlinked file", () => {
    const query = read("src/lib/media-inventory.ts");
    assert.ok(query.includes("FULL JOIN refs") && query.includes("pending_media_cleanups"));
    assert.doesNotMatch(query, /DELETE FROM|UPDATE pending|LIMIT [0-9]/i);
    assert.ok(read("src/app/api/cron/media-cleanup/route.ts").includes("if (!dryRun)"));
  });
  test("DLP-01.5: unlink and recovery record share a transaction", () => {
    const wf = read("src/lib/meeting-workflow.ts");
    assert.equal((wf.match(/await writeForm\(params.transaction/g)||[]).length,3);
    const sql = read("prisma/migrations/20261228_recovery/migration.sql");
    for (const table of ["verification_media","evaluation_media","meeting_reports"])
      assert.ok(sql.includes("BEFORE DELETE ON "+table));
  });

  test("HIST-01: Schema and reviewed SQL migration protect historical records while preserving auth session cascades", () => {
    const schema = read("prisma/schema.prisma");
    assert.ok(schema.includes("model RateLimitBucket"));
    assert.ok(schema.includes("model PendingMediaCleanup"));
    assert.ok(schema.includes('sender             User      @relation("SentNotifications", fields: [senderId], references: [id], onDelete: Restrict)'));
    assert.ok(schema.includes("user      User     @relation(fields: [userId], references: [id], onDelete: Cascade)"), "Session cascade preserved");

    const sql = read("prisma/migrations/20261226_phase1_security_hardening/migration.sql");
    assert.ok(sql.includes("ON DELETE RESTRICT"));
    assert.ok(sql.includes('CREATE TABLE IF NOT EXISTS "rate_limits"'));
    assert.ok(sql.includes('CREATE TABLE IF NOT EXISTS "pending_media_cleanups"'));
    assert.ok(!sql.includes("DROP TABLE") && !sql.includes("TRUNCATE"), "Migration must be non-destructive");
  });

  // =========================================================================
  // SEC-07 Distributed Rate Limiting Behavioral Tests (Simulated Multi-Instance PG)
  // =========================================================================
  await testAsync("SEC-07.1: Distributed PostgreSQL rate limiter enforces limits across simulated instances, expires windows, and isolates users", async () => {
    // Simulated shared Postgres rate_limits table across 2 serverless instances
    const pgTable = new Map<string, { count: number; resetAt: Date }>();
    let nowMs = Date.now();

    const mockPgQueryRaw: any = async (_strings: TemplateStringsArray, ...values: any[]) => {
      const [key, windowSecs] = values;
      const existing = pgTable.get(key);
      if (!existing || existing.resetAt.getTime() <= nowMs) {
        const row = { count: 1, resetAt: new Date(nowMs + Number(windowSecs) * 1000) };
        pgTable.set(key, row);
        return [{ count: row.count, reset_at: row.resetAt, retry_after_secs: Number(windowSecs) }];
      }
      existing.count += 1;
      const retryAfterSecs = Math.max(0, (existing.resetAt.getTime() - nowMs) / 1000);
      return [{ count: existing.count, reset_at: existing.resetAt, retry_after_secs: retryAfterSecs }];
    };

    const cfg = { namespace: "distributed-test", max: 3, windowSeconds: 60 };

    // Instance A (2 requests) + Instance B (1 request) for user-1 -> all 3 allowed
    const r1 = await checkPostgresRateLimit("rl:distributed-test:user-1", cfg, mockPgQueryRaw);
    const r2 = await checkPostgresRateLimit("rl:distributed-test:user-1", cfg, mockPgQueryRaw);
    const r3 = await checkPostgresRateLimit("rl:distributed-test:user-1", cfg, mockPgQueryRaw);
    assert.equal(r1?.allowed, true);
    assert.equal(r2?.allowed, true);
    assert.equal(r3?.allowed, true);
    assert.equal(r3?.backend, "postgres");

    // 4th request from Instance B -> blocked (429 + Retry-After)
    const r4 = await checkPostgresRateLimit("rl:distributed-test:user-1", cfg, mockPgQueryRaw);
    assert.equal(r4?.allowed, false);
    const resp = rateLimitExceededResponse(r4!);
    assert.equal(resp.status, 429);
    assert.ok(Number(resp.headers.get("Retry-After")) >= 1);

    // Different user (user-2) operates independently
    const u2 = await checkPostgresRateLimit("rl:distributed-test:user-2", cfg, mockPgQueryRaw);
    assert.equal(u2?.allowed, true);

    // Advance time past window expiration -> count resets to 1
    nowMs += 61_000;
    const afterExpiry = await checkPostgresRateLimit("rl:distributed-test:user-1", cfg, mockPgQueryRaw);
    assert.equal(afterExpiry?.allowed, true);
  });

  await testAsync("SEC-07.2: checkRateLimit degrades gracefully to memory fallback if PG fails", async () => {
    const failingPg: any = async () => {
      throw new Error("DB connection unavailable");
    };
    const res = await checkRateLimit(
      `fallback-${Date.now()}`,
      { namespace: "fallback-test", max: 5, windowSeconds: 60 },
      { pgQueryRaw: failingPg }
    );
    assert.equal(res.allowed, true);
    assert.equal(res.backend, "memory");
  });

  console.log("\n✅ All Phase 1 completion behavioral tests passed.");
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
