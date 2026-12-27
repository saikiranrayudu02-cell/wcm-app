import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { sanitizeTranscriptToText } from "../src/lib/safe-text";
import { validateRecordingDestinationUrl } from "../src/lib/omnidimension";
import { checkRateLimit, getTrustedRateLimitKey, rateLimitExceededResponse } from "../src/lib/rate-limit";
import { resolveAuthSecret, resolveTrustedOrigins } from "../src/lib/auth";
import { canUserAccessReport, type AuthenticatedUser } from "../src/lib/auth-guards";

const root = process.cwd();
const read = (rel: string) => fs.readFileSync(path.join(root, rel), "utf8");

function test(name: string, fn: () => void) {
  try {
    fn();
    console.log(`✓ ${name}`);
  } catch (err) {
    console.error(`✗ ${name}`);
    throw err;
  }
}

async function testAsync(name: string, fn: () => Promise<void>) {
  try {
    await fn();
    console.log(`✓ ${name}`);
  } catch (err) {
    console.error(`✗ ${name}`);
    throw err;
  }
}

async function main() {
  // SEC-02: Calling Transcript XSS Prevention
  test("SEC-02: sanitizeTranscriptToText strips script/onerror XSS while preserving line breaks", () => {
    const malicious =
      '<p>Hello</p><script>alert("xss")</script><img src=x onerror="fetch(\'https://evil.com\')"><br/>Line 2';
    const clean = sanitizeTranscriptToText(malicious);
    assert.ok(!clean.includes("<script"), "Must strip <script> tag");
    assert.ok(!clean.includes("onerror"), "Must strip event handler attributes");
    assert.ok(!clean.includes("<img"), "Must strip <img> tag");
    assert.ok(clean.includes("Hello\n") && clean.includes("Line 2"), "Must preserve readable line breaks");
  });

  // SEC-03: Authentication Origin Security
  test("SEC-03: resolveTrustedOrigins rejects attacker *.vercel.app & unrelated origins", () => {
    const env = {
      NODE_ENV: "production",
      BETTER_AUTH_SECRET: "a".repeat(32),
      BETTER_AUTH_URL: "https://wcm-app-six.vercel.app",
      VERCEL_PROJECT_PRODUCTION_URL: "wcm-app-six.vercel.app",
    } as unknown as NodeJS.ProcessEnv;

    const evilReq = new Request("https://wcm-app-six.vercel.app/api/auth/sign-in", {
      headers: {
        origin: "https://wcm-app-attacker.vercel.app",
        host: "wcm-app-six.vercel.app",
      },
    });
    const origins = resolveTrustedOrigins(evilReq, env);
    assert.ok(origins.includes("https://wcm-app-six.vercel.app"), "Must trust configured production origin");
    assert.ok(origins.includes("capacitor://localhost"), "Must preserve Capacitor origin");
    assert.ok(!origins.includes("https://wcm-app-attacker.vercel.app"), "Must reject unrelated vercel.app subdomain");
    assert.ok(!origins.includes("http://localhost:3000"), "Must not trust localhost:3000 in production");
  });

  // SEC-09: Authentication Secret Protection
  test("SEC-09: resolveAuthSecret refuses DATABASE_URL fallback in production", () => {
    assert.throws(
      () =>
        resolveAuthSecret({
          NODE_ENV: "production",
          DATABASE_URL: "postgresql://user:pass@host/db",
        } as unknown as NodeJS.ProcessEnv),
      /BETTER_AUTH_SECRET/
    );
    const explicit = resolveAuthSecret({
      NODE_ENV: "production",
      BETTER_AUTH_SECRET: "explicit-production-secret-value-32chars",
    } as unknown as NodeJS.ProcessEnv);
    assert.equal(explicit, "explicit-production-secret-value-32chars");
  });

  // SEC-06: Recording SSRF Protection
  test("SEC-06: validateRecordingDestinationUrl blocks loopback, link-local, HTTP, and non-omnidim hosts", () => {
    assert.ok(validateRecordingDestinationUrl("https://omnidim.io/api/v1/recording/abc_123"));
    assert.ok(validateRecordingDestinationUrl("https://api.omnidim.io/recordings/1.mp3"));
    assert.equal(validateRecordingDestinationUrl("http://omnidim.io/api/v1/recording/abc"), null);
    assert.equal(validateRecordingDestinationUrl("https://127.0.0.1/recording.mp3"), null);
    assert.equal(validateRecordingDestinationUrl("https://169.254.169.254/latest/meta-data/"), null);
    assert.equal(validateRecordingDestinationUrl("https://10.0.0.5/internal.mp3"), null);
    assert.equal(validateRecordingDestinationUrl("https://evil.example.com/recording.mp3"), null);
    assert.equal(validateRecordingDestinationUrl("https://user:pass@omnidim.io/recording.mp3"), null);
  });

  // SEC-07: Rate Limiting & Trusted IP Extraction
  await testAsync("SEC-07: checkRateLimit enforces threshold and returns 429 with Retry-After", async () => {
    const id = `test-user-${Date.now()}`;
    const cfg = { namespace: "phase1-test", max: 2, windowSeconds: 60 };
    const noDb = { pgQueryRaw: (async () => null) as any };
    const r1 = await checkRateLimit(id, cfg, noDb);
    const r2 = await checkRateLimit(id, cfg, noDb);
    const r3 = await checkRateLimit(id, cfg, noDb);
    assert.equal(r1.allowed, true);
    assert.equal(r2.allowed, true);
    assert.equal(r3.allowed, false);
    assert.ok(r3.retryAfterSeconds >= 1);

    const resp = rateLimitExceededResponse(r3);
    assert.equal(resp.status, 429);
    assert.ok(resp.headers.get("Retry-After"));

    const req = new Request("https://wcm-app-six.vercel.app/api/test", {
      headers: {
        "x-forwarded-for": "1.2.3.4, 5.6.7.8",
        "x-vercel-forwarded-for": "9.9.9.9",
      },
    });
    assert.equal(getTrustedRateLimitKey(req), "ip:9.9.9.9");
  });

  // SEC-08: Four-Role RBAC Authorization Matrix
  test("SEC-08: Four-role authorization matrix enforces stateId/zoneId/ownership boundaries", () => {
    const mkUser = (overrides: Partial<AuthenticatedUser>): AuthenticatedUser => ({
      id: "u",
      role: "COORDINATOR",
      state: null,
      zone: null,
      district: null,
      part: null,
      stateId: null,
      zoneId: null,
      districtId: null,
      parentZonalLeaderId: null,
      name: "User",
      username: "user",
      isActive: true,
      ...overrides,
    });
    const admin = mkUser({ id: "u-admin", role: "ADMIN", name: "Admin", username: "admin" });
    const stateA = mkUser({ id: "u-sl-a", role: "STATE_LEADER", state: "Andhra Pradesh", stateId: "st-ap", name: "SL A", username: "sla" });
    const zoneA3 = mkUser({ id: "u-zl-a3", role: "ZONE_LEADER", state: "Andhra Pradesh", zone: "Zone 3", stateId: "st-ap", zoneId: "zn-ap-3", name: "ZL 3", username: "zl3" });
    const coord1 = mkUser({ id: "u-c1", role: "COORDINATOR", state: "Andhra Pradesh", zone: "Zone 3", stateId: "st-ap", zoneId: "zn-ap-3", name: "C1", username: "c1" });
    const coordOther = mkUser({ id: "u-c2", role: "COORDINATOR", state: "Telangana", zone: "Zone 3", stateId: "st-ts", zoneId: "zn-ts-3", name: "C2", username: "c2" });

    const reportAPZ3 = {
      leaderId: "u-c1",
      leader: { stateId: "st-ap", zoneId: "zn-ap-3", state: "Andhra Pradesh", zone: "Zone 3", parentZonalLeaderId: "u-zl-a3" },
      verificationSheet: { state: "Andhra Pradesh", zone: "Zone 3" },
    };

    assert.equal(canUserAccessReport(admin, reportAPZ3), true);
    assert.equal(canUserAccessReport(stateA, reportAPZ3), true);
    assert.equal(canUserAccessReport(zoneA3, reportAPZ3), true);
    assert.equal(canUserAccessReport(coord1, reportAPZ3), true);
    assert.equal(canUserAccessReport(coordOther, reportAPZ3), false);

    // Ambiguous same zone name ("Zone 3") in different state must be denied
    const zoneTS3 = mkUser({ id: "u-zl-ts3", role: "ZONE_LEADER", state: "Telangana", zone: "Zone 3", stateId: "st-ts", zoneId: "zn-ts-3", name: "ZL TS", username: "zlts" });
    assert.equal(canUserAccessReport(zoneTS3, reportAPZ3), false);
  });

  // Structural guards: Media Auth, Media DLP, Historical Records, Webhook, Headers, Demo Accounts
  test("SEC-01 & Media DLP: media file route enforces authorizeStoredMediaAccess and galleries defer saved deletions", () => {
    const mediaFileRoute = read("src/app/api/media/file/[id]/route.ts");
    assert.ok(mediaFileRoute.includes("authorizeStoredMediaAccess"));
    assert.ok(mediaFileRoute.includes("export async function HEAD"));
    assert.ok(mediaFileRoute.includes("private, no-store"));

    const gallery = read("src/components/documents/DocumentMediaGallery.tsx");
    assert.ok(gallery.includes("!target.id && target.storagePath.includes(\"/draft_\")"));

    const videoUploader = read("src/components/documents/DocumentVideoUploader.tsx");
    assert.ok(videoUploader.includes("!currentVideo.id && currentVideo.storagePath.includes(\"/draft_\")"));

    const mediaSync = read("src/lib/media-sync.ts");
    assert.ok(!mediaSync.includes("deleteFromStorage"));
    assert.ok(read("src/app/api/media/upload/route.ts").includes("isStoragePathReferenced"));
    assert.ok(!read("src/lib/storage.ts").includes("storedMedia.delete"));
  });

  test("Historical Records, Webhook, Headers, and Demo Accounts protections are active", () => {
    const legacyDelete = read("src/app/api/users/[id]/route.ts");
    assert.ok(!legacyDelete.includes("prisma.user.delete"), "Legacy DELETE /api/users/[id] must not call prisma.user.delete");

    const schema = read("prisma/schema.prisma");
    assert.ok(!schema.includes("User                @relation(fields: [leaderId], references: [id], onDelete: Cascade)"));
    assert.ok(schema.includes("User                @relation(fields: [leaderId], references: [id], onDelete: Restrict)"));

    const webhook = read("src/app/api/webhooks/omnidimension/route.ts");
    assert.ok(webhook.includes("timingSafeSecretMatch"));
    assert.ok(!webhook.includes('process.env.NODE_ENV === "production")'));

    const nextConfig = read("next.config.ts");
    assert.ok(nextConfig.includes("camera=(self)"));
    assert.ok(nextConfig.includes("Content-Security-Policy-Report-Only"));

    const login = read("src/app/login/page.tsx");
    assert.ok(login.includes('process.env.NODE_ENV !== "production"'));
  });

  console.log("\n✅ All Phase 1 security & data protection tests passed.");
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
