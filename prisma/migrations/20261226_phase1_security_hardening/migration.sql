-- WCM Mission & Outreach — Phase 1 Security & Data Protection Hardening
-- Non-destructive, additive & FK-retention migration.
-- DO NOT apply automatically without explicit operator approval and Neon recovery point.

-- 1. HIST-01: Protect historical ministry records from accidental User cascade deletion
-- Drops existing ON DELETE CASCADE foreign keys on historical user-owned records and recreates them as ON DELETE RESTRICT.

ALTER TABLE "meeting_reports" DROP CONSTRAINT IF EXISTS "meeting_reports_leader_id_fkey";
ALTER TABLE "meeting_reports"
  ADD CONSTRAINT "meeting_reports_leader_id_fkey"
  FOREIGN KEY ("leader_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "reviewer_comments" DROP CONSTRAINT IF EXISTS "reviewer_comments_reviewer_id_fkey";
ALTER TABLE "reviewer_comments"
  ADD CONSTRAINT "reviewer_comments_reviewer_id_fkey"
  FOREIGN KEY ("reviewer_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "meeting_confirmations" DROP CONSTRAINT IF EXISTS "meeting_confirmations_leader_id_fkey";
ALTER TABLE "meeting_confirmations"
  ADD CONSTRAINT "meeting_confirmations_leader_id_fkey"
  FOREIGN KEY ("leader_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "report_audit_logs" DROP CONSTRAINT IF EXISTS "report_audit_logs_actor_id_fkey";
ALTER TABLE "report_audit_logs"
  ADD CONSTRAINT "report_audit_logs_actor_id_fkey"
  FOREIGN KEY ("actor_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "notifications" DROP CONSTRAINT IF EXISTS "notifications_sender_id_fkey";
ALTER TABLE "notifications"
  ADD CONSTRAINT "notifications_sender_id_fkey"
  FOREIGN KEY ("sender_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- 2. SEC-07: Durable PostgreSQL distributed rate limiting table
CREATE TABLE IF NOT EXISTS "rate_limits" (
  "key" TEXT NOT NULL,
  "count" INTEGER NOT NULL DEFAULT 1,
  "reset_at" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "rate_limits_pkey" PRIMARY KEY ("key")
);

CREATE INDEX IF NOT EXISTS "rate_limits_reset_at_idx" ON "rate_limits"("reset_at");

-- 3. DLP-01: Retryable post-commit media cleanup queue
CREATE TABLE IF NOT EXISTS "pending_media_cleanups" (
  "id" TEXT NOT NULL,
  "storage_path" TEXT NOT NULL,
  "attempts" INTEGER NOT NULL DEFAULT 0,
  "last_error" TEXT,
  "next_retry_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "pending_media_cleanups_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX IF NOT EXISTS "pending_media_cleanups_storage_path_key" ON "pending_media_cleanups"("storage_path");
CREATE INDEX IF NOT EXISTS "pending_media_cleanups_next_retry_at_idx" ON "pending_media_cleanups"("next_retry_at");
