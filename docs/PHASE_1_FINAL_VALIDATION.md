# WCM Mission & Outreach — Phase 1 Final Pre-Production Validation Report

**Production Activation Verdict: `BLOCKED` (awaiting operator approval for Neon migration, Vercel environment variable confirmation, and deployment)**

All local implementation, migration safety checks, isolated PostgreSQL migration tests, four-role workflow acceptance tests, and live HTTP security tests passed **after fixing 4 real defects caught during validation** (documented in Section 2).

---

## 1. Migration Safety Assessment (Read-Only Production Audit)

- **Verified Production Neon Target:** Project `floral-fire-24602907` (`wcm-sample-app`), branch `production` (`br-silent-water-bepzqa0w`), PostgreSQL 18, endpoint `ep-raspy-tree-bevfdudz-pooler.c-9.us-east-2.aws.neon.tech`, `server_timezone = GMT`.
- **Migration History State:** `_prisma_migrations` table does **not** exist in production (schema was previously applied via `prisma db push` / direct SQL). **Do NOT run `prisma migrate deploy` blindly.** Apply `migration.sql` directly via approved SQL execution after creating a Neon recovery branch/snapshot.
- **Orphaned FK Check (Read-Only):** `orphan_reports=0`, `orphan_comments=0`, `orphan_confirmations=0`, `orphan_audit_logs=0`, `orphan_notif_senders=0`.
- **Pre-Migration Production Record Counts (Baseline):**
  - `users`: `4`, `accounts`: `4`, `sessions`: `69`, `push_devices`: `5`
  - `meetings`: `3`, `meeting_assignment_histories`: `6`, `meeting_attachments`: `0`
  - `meeting_reports`: `2`, `verification_sheets`: `2`, `attendance_records`: `2`, `after_meeting_reports`: `2`
  - `reviewer_comments`: `0`, `report_audit_logs`: `27`, `notifications`: `50`
  - `stored_media`: `7`, `verification_media`: `2`, `evaluation_media`: `4`
  - `call_attempts`: `2`, `meeting_bookings`: `3`, `meeting_booking_audits`: `0`
  - `meeting_confirmations`: `0`, `organization_audit_logs`: `0`
- **Exact FK Changes Verified Against Live Production `pg_constraint`:**
  - `meeting_reports_leader_id_fkey`: `ON DELETE CASCADE` → **`ON DELETE RESTRICT`**
  - `reviewer_comments_reviewer_id_fkey`: `ON DELETE CASCADE` → **`ON DELETE RESTRICT`**
  - `meeting_confirmations_leader_id_fkey`: `ON DELETE CASCADE` → **`ON DELETE RESTRICT`**
  - `report_audit_logs_actor_id_fkey`: `ON DELETE CASCADE` → **`ON DELETE RESTRICT`**
  - `notifications_sender_id_fkey`: `ON DELETE CASCADE` → **`ON DELETE RESTRICT`**
  - Preserved `ON DELETE CASCADE`: `sessions_user_id_fkey`, `accounts_user_id_fkey`, `push_devices_user_id_fkey`, `notifications_recipient_id_fkey`.
- **New Tables (Confirmed Absent in Production):**
  - `rate_limits` (`key` PK, `count`, `reset_at` + index `rate_limits_reset_at_idx`)
  - `pending_media_cleanups` (`id` PK, `storage_path` UNIQUE, `attempts`, `last_error`, `next_retry_at`, `created_at`, `updated_at` + index `pending_media_cleanups_next_retry_at_idx`)
- **Destructive Operation Check:** Zero `DROP TABLE`, `TRUNCATE`, `DELETE`, or column drops in `migration.sql`. Brief `ACCESS EXCLUSIVE` metadata lock per altered table during FK constraint swap.

---

## 2. Defects Caught & Fixed During Pre-Production Validation

1. **PostgreSQL Timezone Bug in `rate-limit.ts` (`SEC-07`):** Passing JS `Date` into `TIMESTAMP(3)` on a non-UTC server (`Asia/Kolkata`) produced `Retry-After=19802s` (`+05:30` shift). Fixed in [src/lib/rate-limit.ts](file:///Users/maggi/Downloads/wcm-outreach-main/src/lib/rate-limit.ts) to compute `reset_at` and `retry_after_secs` entirely inside PostgreSQL using `(NOW() AT TIME ZONE 'UTC') + make_interval(secs => ...)`. Verified `Retry-After=2s` in `Asia/Kolkata`.
2. **Schema Drift on `pending_media_cleanups.updated_at` (`DLP-01`):** `migration.sql` had `DEFAULT CURRENT_TIMESTAMP` while Prisma `@updatedAt` omits the DB default. Removed the default in [migration.sql](file:///Users/maggi/Downloads/wcm-outreach-main/prisma/migrations/20261226_phase1_security_hardening/migration.sql). Verified `prisma migrate diff --exit-code` reports `No difference detected.`
3. **Vercel Cron HTTP Method & Schedule (`DLP-01`):** `/api/cron/media-cleanup` only handled `POST` and `vercel.json` was missing (Vercel Cron sends `GET` with `Authorization: Bearer $CRON_SECRET`). Added `GET` handler (rejecting cookie-auth mutating `GET` requests without `dryRun=true` to prevent CSRF) in [media-cleanup/route.ts](file:///Users/maggi/Downloads/wcm-outreach-main/src/app/api/cron/media-cleanup/route.ts) and created [vercel.json](file:///Users/maggi/Downloads/wcm-outreach-main/vercel.json) (`0 3 * * *`).
4. **Better Auth In-Memory Limiter Lockout & Cookieless `Origin` Gap (`SEC-03`, `SEC-07`):** Live testing caught Better Auth's process-local `rateLimit` returning non-standard `x-retry-after` and locking out a separate IP (`198.51.100.88`) due to shared fallback IP, AND skipping `validateOrigin` on cookieless `POST /sign-in/username`. Disabled Better Auth's process-local limiter in [auth.ts](file:///Users/maggi/Downloads/wcm-outreach-main/src/lib/auth.ts) in favor of our PostgreSQL-backed limiter, and added explicit `resolveTrustedOrigins()` enforcement on all `POST` requests with an `Origin` header in [auth/[...auth]/route.ts](file:///Users/maggi/Downloads/wcm-outreach-main/src/app/api/auth/[...auth]/route.ts).

---

## 3. Test & Validation Evidence

### A. Static, Unit & Build Suite (Run After Final Code Edits)
- `npx prisma validate`: **PASS** (exit code `0`)
- `npx prisma generate`: **PASS** (`v5.22.0`, exit code `0`)
- `npx tsc --noEmit`: **PASS** (exit code `0`)
- `npm run lint`: **PASS** (exit code `0`)
- `npm test`: **PASS** (`34/34` passed: `regression-tests.ts` `10/10`, `apk-parity-tests.ts` `8/8`, `phase1-security-tests.ts` `8/8`, `phase1-completion-tests.ts` `8/8`)
- `npm run build`: **PASS** (`28/28` static pages compiled, `/api/cron/media-cleanup` included, exit code `0`)

### B. Isolated PostgreSQL Migration Integration Tests (`127.0.0.1:55432`, PostgreSQL 16.14, TZ `Asia/Kolkata`)
- Pre-migration state verified: 5 historical FKs are `CASCADE`.
- Exact `migration.sql` applied cleanly and verified idempotent (`2x` execution).
- All synthetic record counts identical pre- and post-migration (`users: 4`, `meetings: 1`, `meetingReports: 1`, `verificationSheets: 1`, `verificationMedia: 1`, `storedMedia: 1`, `reviewerComments: 1`, `reportAuditLogs: 1`, `meetingConfirmations: 1`, `notifications: 1`, `bookings: 1`, `callAttempts: 1`).
- Post-migration FKs verified: 5 `RESTRICT`, 4 preserved `CASCADE`.
- PostgreSQL `RESTRICT` blocked hard-deletion of Coordinator, Zone Leader, and State Leader (`P2003`).
- User deactivation revoked sessions while preserving historical report and leader identity.
- Concurrent PostgreSQL rate limiting across 2 `PrismaClient` instances (`Asia/Kolkata` TZ): `4/10` allowed, `6/10` blocked, max `Retry-After=2s`, reset cleanly after 2s window expiry.
- `DLP-01` atomic transaction rollback preserved `VerificationMedia` and `StoredMedia`.
- `DLP-01` `pending_media_cleanups` retry queue, dry-run, abandoned draft GC (`>168h`), active draft (`2h`) & saved media protection, and `MEDIA_CLEANUP_RUN` audit log verified.
- `prisma migrate diff --from-url ... --to-schema-datamodel prisma/schema.prisma --exit-code`: **`No difference detected.` (exit code `0`)**.

### C. Four-Role Workflow Acceptance Suite (`scripts/workflow-acceptance-tests.ts` against migrated isolated DB)
- **`12/12` PASSED** (standalone report block, inactive user sign-in block, Admin meeting creation + attachment, concurrent double-booking prevention `201 + 409`, direct assignment & strict Coordinator scoping, multi-tier forwarding preserving `referenceId`, 5 concurrent idempotent `start-workflow` calls, dependent form locks & Coordinator draft delete block, Verification validation & submit, approval hierarchy + rejection/resubmit + unlocking, parent Meeting completion only after all 3 forms approved, Calendar + Monthly Summary + Calling Center + Confirmations).

### D. Live HTTP Security & Cron Verification (Production `next start` against isolated migrated DB)
- `SEC-05` & `DEMO-01`: `Permissions-Policy: camera=(self), microphone=(), geolocation=()`, `Content-Security-Policy-Report-Only`, `X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`, and no `Quick Demo Accounts` in `/login` HTML.
- Vercel Cron: `GET` & `POST /api/cron/media-cleanup` return `401` unauthenticated / wrong secret, `200` with valid `CRON_SECRET` (`dryRun=true`).
- `SEC-04`: Webhook returns `401` unauthenticated, `401` wrong secret, `400` malformed payload (`[]`).
- `SEC-03`: Untrusted `Origin: https://wcm-app-evil.vercel.app` rejected with `403` (both cookieless and with Cookie).
- `SEC-07`: Live PostgreSQL auth rate limit returned `429` with standard `Retry-After=299s` for attacker IP (`198.51.100.77`) while allowing separate IP (`198.51.100.88`, `200`).
- `HIST-01`: Live `DELETE /api/users/[id]` blocked with `409`.
- `SEC-01` & `SEC-06`: Unauthenticated `GET`/`HEAD /api/media/file/*` and `GET /api/calls/recording/*` return `401`; unauthorized Coordinator gets `403` on copied media UUID; owner gets `HEAD 200` (`Accept-Ranges: bytes`, `Cache-Control: private, no-store, max-age=0`) and `Range: bytes=0-4` (`206`).

---

## 4. Production Environment Variable Audit

| Variable | Local `.env` | Vercel Production |
|---|---|---|
| `DATABASE_URL` | SET | **NOT VERIFIED** (`vercel` CLI not installed) |
| `DIRECT_URL` | SET | **NOT VERIFIED** |
| `BETTER_AUTH_SECRET` | **MISSING/EMPTY** | **NOT VERIFIED** (mandatory — app fails closed in prod) |
| `BETTER_AUTH_URL` | **MISSING/EMPTY** | **NOT VERIFIED** |
| `NEXT_PUBLIC_APP_URL` | **MISSING/EMPTY** | **NOT VERIFIED** |
| `OMNIDIM_WEBHOOK_SECRET` | **MISSING/EMPTY** | **NOT VERIFIED** (mandatory for webhook) |
| `OMNIDIM_API_KEY` | SET | **NOT VERIFIED** |
| `FIREBASE_PROJECT_ID` | SET | **NOT VERIFIED** |
| `FIREBASE_CLIENT_EMAIL` | SET | **NOT VERIFIED** |
| `FIREBASE_PRIVATE_KEY` | SET | **NOT VERIFIED** |
| `CRON_SECRET` | **MISSING/EMPTY** | **NOT VERIFIED** (mandatory for Vercel Cron) |

*Note: No secret values were printed. `src/app/api/notifications/reminders/route.ts` remains `POST`-only (not modified in Phase 1 to avoid touching existing business logic).*

---

## 5. Backup, Rollback & Exact Production Activation Sequence

### Backup & Rollback Plan
1. Create a Neon recovery branch/snapshot of `floral-fire-24602907` / `br-silent-water-bepzqa0w` immediately before applying SQL.
2. Rollback SQL (only if required): recreate the 5 FKs (`meeting_reports_leader_id_fkey`, `reviewer_comments_reviewer_id_fkey`, `meeting_confirmations_leader_id_fkey`, `report_audit_logs_actor_id_fkey`, `notifications_sender_id_fkey`) with `ON DELETE CASCADE` and run `DROP TABLE IF EXISTS "rate_limits", "pending_media_cleanups";`.

### Activation Sequence (Requires Explicit Approval)
1. Confirm all 11 environment variables above (especially `BETTER_AUTH_SECRET`, `OMNIDIM_WEBHOOK_SECRET`, and `CRON_SECRET`) are set in Vercel Production.
2. Create a Neon recovery point / branch snapshot.
3. Apply `prisma/migrations/20261226_phase1_security_hardening/migration.sql` to `floral-fire-24602907` (`production` branch) and re-verify row counts match Section 1 and all 5 FKs are `RESTRICT`.
4. Commit and push changes to GitHub (`main`) and deploy to Vercel Production (`vercel.json` activates daily `GET /api/cron/media-cleanup` at `03:00 UTC`).
5. Run post-deploy smoke checks (login on web + Android APK, `/api/cron/media-cleanup?dryRun=true` with `CRON_SECRET`, webhook `401` without secret, media `401`/`403`/`200`).
6. Android APK rebuild: **Not required**.

### Remaining Blockers
- Explicit operator approval to execute `migration.sql` against Neon production.
- Verification that `BETTER_AUTH_SECRET`, `BETTER_AUTH_URL`, `NEXT_PUBLIC_APP_URL`, `OMNIDIM_WEBHOOK_SECRET`, and `CRON_SECRET` are configured in Vercel Production (and note missing locally in `.env`).
- Explicit approval to commit, push, and deploy to Vercel.
