-- CreateEnum
CREATE TYPE "Role" AS ENUM ('ADMIN', 'COORDINATOR', 'STATE_LEADER', 'ZONE_LEADER');

-- CreateEnum
CREATE TYPE "ReportStatus" AS ENUM ('DRAFT', 'SUBMITTED', 'ZONE_LEADER_REVIEW', 'STATE_LEADER_REVIEW', 'ADMIN_REVIEW', 'STATE_AND_ADMIN_REVIEW', 'APPROVED', 'REJECTED', 'REQUEST_CHANGES');

-- CreateEnum
CREATE TYPE "FormStatus" AS ENUM ('PENDING', 'SUBMITTED', 'FORWARDED_TO_STATE', 'FORWARDED_TO_ADMIN', 'REJECTED', 'COMPLETED');

-- CreateEnum
CREATE TYPE "MeetingAssignmentStatus" AS ENUM ('CREATED_AND_PENDING_ASSIGNMENT', 'ASSIGNED_TO_LEADER', 'ACCEPTED_BY_LEADER', 'SELF_HANDLED_BY_LEADER', 'PENDING_COORDINATOR_SELECTION', 'FORWARDED_TO_COORDINATOR', 'RECEIVED_BY_COORDINATOR', 'IN_PROGRESS', 'COMPLETED', 'CANCELLED');

-- CreateTable
CREATE TABLE "users" (
    "id" TEXT NOT NULL,
    "username" TEXT NOT NULL,
    "password_hash" TEXT NOT NULL,
    "role" "Role" NOT NULL,
    "state" TEXT,
    "part" TEXT,
    "zone" TEXT,
    "name" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "email_verified" BOOLEAN NOT NULL,
    "image" TEXT,
    "district" TEXT,
    "phone_number" TEXT,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,
    "parent_zonal_leader_id" TEXT,
    "state_id" TEXT,
    "zone_id" TEXT,
    "district_id" TEXT,

    CONSTRAINT "users_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "sessions" (
    "id" TEXT NOT NULL,
    "expires_at" TIMESTAMP(3) NOT NULL,
    "token" TEXT NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL,
    "updated_at" TIMESTAMP(3) NOT NULL,
    "ip_address" TEXT,
    "user_agent" TEXT,
    "user_id" TEXT NOT NULL,

    CONSTRAINT "sessions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "accounts" (
    "id" TEXT NOT NULL,
    "account_id" TEXT NOT NULL,
    "provider_id" TEXT NOT NULL,
    "user_id" TEXT NOT NULL,
    "access_token" TEXT,
    "refresh_token" TEXT,
    "id_token" TEXT,
    "access_token_expires_at" TIMESTAMP(3),
    "refresh_token_expires_at" TIMESTAMP(3),
    "scope" TEXT,
    "password" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "accounts_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "verifications" (
    "id" TEXT NOT NULL,
    "identifier" TEXT NOT NULL,
    "value" TEXT NOT NULL,
    "expires_at" TIMESTAMP(3) NOT NULL,
    "created_at" TIMESTAMP(3),
    "updated_at" TIMESTAMP(3),

    CONSTRAINT "verifications_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "meeting_reports" (
    "id" TEXT NOT NULL,
    "report_id" TEXT NOT NULL,
    "title" TEXT,
    "leader_id" TEXT NOT NULL,
    "status" "ReportStatus" NOT NULL DEFAULT 'DRAFT',
    "version" INTEGER NOT NULL DEFAULT 1,
    "submitted_at" TIMESTAMP(3),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,
    "requested_changes_by" TEXT,

    CONSTRAINT "meeting_reports_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "reviewer_comments" (
    "id" TEXT NOT NULL,
    "meeting_report_id" TEXT NOT NULL,
    "reviewer_id" TEXT NOT NULL,
    "form_type" TEXT NOT NULL DEFAULT 'VERIFICATION',
    "comment" TEXT NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "reviewer_comments_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "verification_sheets" (
    "id" TEXT NOT NULL,
    "meeting_report_id" TEXT NOT NULL,
    "status" "FormStatus" NOT NULL DEFAULT 'PENDING',
    "submitted_at" TIMESTAMP(3),
    "approved_at" TIMESTAMP(3),
    "rejected_at" TIMESTAMP(3),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,
    "convener_name" TEXT NOT NULL,
    "church_ministry_name" TEXT NOT NULL,
    "state_district_city" TEXT NOT NULL,
    "contact_number" TEXT NOT NULL,
    "meeting_dates" TEXT NOT NULL,
    "number_of_days" INTEGER NOT NULL,
    "expected_attendance" INTEGER NOT NULL,
    "years_of_ministry" INTEGER NOT NULL,
    "church_members" INTEGER NOT NULL,
    "workers_leaders" INTEGER NOT NULL,
    "know_about_wcm" TEXT NOT NULL,
    "read_wcm_books" BOOLEAN NOT NULL,
    "attended_prophet_kiran_meeting" BOOLEAN NOT NULL,
    "meeting_hall_stage" TEXT NOT NULL,
    "sound_system" TEXT NOT NULL,
    "accommodation_team" TEXT NOT NULL,
    "volunteer_support" TEXT NOT NULL,
    "is_call_locked" BOOLEAN NOT NULL DEFAULT false,
    "call_locked_reason" TEXT,
    "call_answered_at" TIMESTAMP(3),
    "state" TEXT,
    "zone" TEXT,
    "district" TEXT,
    "part" TEXT,
    "meeting_session" TEXT,
    "travel_mode" TEXT,
    "travel_other_details" TEXT,
    "stay_location" TEXT,
    "arranged_by_person_id" TEXT,
    "arranged_by_name" TEXT,
    "arranged_by_phone" TEXT,
    "arranged_by_notes" TEXT,

    CONSTRAINT "verification_sheets_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "meeting_persons" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "phone_number" TEXT,
    "notes" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "meeting_persons_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "attendance_records" (
    "id" TEXT NOT NULL,
    "meeting_report_id" TEXT NOT NULL,
    "status" "FormStatus" NOT NULL DEFAULT 'PENDING',
    "submitted_at" TIMESTAMP(3),
    "approved_at" TIMESTAMP(3),
    "rejected_at" TIMESTAMP(3),
    "date" DATE NOT NULL,
    "location" TEXT NOT NULL,
    "field_executer" TEXT NOT NULL,
    "coordinator" TEXT NOT NULL DEFAULT '',
    "members_attended" INTEGER NOT NULL,
    "pastors_attended" INTEGER NOT NULL,
    "remarks" TEXT NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "attendance_records_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "after_meeting_reports" (
    "id" TEXT NOT NULL,
    "meeting_report_id" TEXT NOT NULL,
    "status" "FormStatus" NOT NULL DEFAULT 'PENDING',
    "submitted_at" TIMESTAMP(3),
    "approved_at" TIMESTAMP(3),
    "rejected_at" TIMESTAMP(3),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,
    "overall_meeting_outcome" TEXT NOT NULL,
    "congregation_response" TEXT NOT NULL,
    "continue_fellowship" BOOLEAN NOT NULL,
    "future_opportunities" TEXT[],
    "local_church_influence" TEXT NOT NULL,
    "network_of_pastors" TEXT NOT NULL,
    "strengths_observed" TEXT NOT NULL,
    "challenges_observed" TEXT NOT NULL,
    "opportunity_for_wcm" TEXT NOT NULL,
    "coordinator_name" TEXT NOT NULL,
    "designation" TEXT NOT NULL,
    "signature" TEXT NOT NULL,
    "submission_date" DATE NOT NULL,
    "following_wcm_members_count" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "after_meeting_reports_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "notifications" (
    "id" TEXT NOT NULL,
    "recipient_id" TEXT NOT NULL,
    "sender_id" TEXT NOT NULL,
    "title" TEXT NOT NULL DEFAULT 'New Message',
    "message" TEXT NOT NULL,
    "read" BOOLEAN NOT NULL DEFAULT false,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "notifications_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "meeting_confirmations" (
    "id" TEXT NOT NULL,
    "leader_id" TEXT NOT NULL,
    "meeting_dates" TEXT NOT NULL,
    "location" TEXT NOT NULL,
    "expected_attendance" INTEGER NOT NULL,
    "message" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'PENDING',
    "admin_feedback" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "meeting_confirmations_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "report_audit_logs" (
    "id" TEXT NOT NULL,
    "meeting_report_id" TEXT NOT NULL,
    "actor_id" TEXT NOT NULL,
    "form_type" TEXT NOT NULL DEFAULT 'VERIFICATION',
    "action" TEXT NOT NULL,
    "details" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "report_audit_logs_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "call_attempts" (
    "id" TEXT NOT NULL,
    "verification_sheet_id" TEXT NOT NULL,
    "meeting_report_id" TEXT NOT NULL,
    "initiated_by_id" TEXT,
    "provider_request_id" TEXT,
    "provider_call_id" TEXT,
    "agent_id" INTEGER NOT NULL,
    "from_number" TEXT,
    "to_number" TEXT NOT NULL,
    "contact_name" TEXT NOT NULL,
    "church_name" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'DISPATCHED',
    "duration" INTEGER,
    "duration_formatted" TEXT,
    "recording_url" TEXT,
    "transcript" TEXT,
    "summary" TEXT,
    "sentiment" TEXT,
    "attempt_number" INTEGER NOT NULL DEFAULT 1,
    "parent_attempt_id" TEXT,
    "error_code" TEXT,
    "error_message" TEXT,
    "metadata" JSONB,
    "initiated_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "answered_at" TIMESTAMP(3),
    "ended_at" TIMESTAMP(3),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "call_attempts_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "meetings" (
    "id" TEXT NOT NULL,
    "reference_id" TEXT NOT NULL,
    "meeting_date" TIMESTAMP(3) NOT NULL,
    "organizer_name" TEXT NOT NULL,
    "organizer_phone" TEXT,
    "state" TEXT NOT NULL,
    "district" TEXT NOT NULL,
    "village_place" TEXT,
    "meeting_session" TEXT NOT NULL DEFAULT 'Morning',
    "travel_mode" TEXT NOT NULL DEFAULT 'Car',
    "stay_location" TEXT,
    "created_by_id" TEXT NOT NULL,
    "current_assignee_id" TEXT,
    "current_assignee_role" "Role",
    "original_leader_id" TEXT,
    "status" "MeetingAssignmentStatus" NOT NULL DEFAULT 'ASSIGNED_TO_LEADER',
    "meeting_report_id" TEXT,
    "remarks" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "meetings_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "meeting_attachments" (
    "id" TEXT NOT NULL,
    "meeting_id" TEXT NOT NULL,
    "file_name" TEXT NOT NULL,
    "storage_path" TEXT NOT NULL,
    "file_url" TEXT NOT NULL,
    "file_size" INTEGER NOT NULL,
    "mime_type" TEXT NOT NULL,
    "uploaded_by_id" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "meeting_attachments_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "meeting_assignment_histories" (
    "id" TEXT NOT NULL,
    "meeting_id" TEXT NOT NULL,
    "previous_assignee_id" TEXT,
    "previous_role" "Role",
    "new_assignee_id" TEXT NOT NULL,
    "new_role" "Role" NOT NULL,
    "assigned_by_id" TEXT NOT NULL,
    "assignment_action" TEXT NOT NULL,
    "status" "MeetingAssignmentStatus" NOT NULL,
    "remarks" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "meeting_assignment_histories_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ministry_states" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "code" TEXT,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ministry_states_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ministry_zones" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "state_id" TEXT NOT NULL,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ministry_zones_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ministry_districts" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "zone_id" TEXT NOT NULL,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ministry_districts_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "organization_audit_logs" (
    "id" TEXT NOT NULL,
    "action" TEXT NOT NULL,
    "actor_id" TEXT NOT NULL,
    "target_user_id" TEXT,
    "entity_type" TEXT,
    "entity_id" TEXT,
    "previous_state" JSONB,
    "new_state" JSONB,
    "remarks" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "organization_audit_logs_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "meeting_bookings" (
    "id" TEXT NOT NULL,
    "meeting_id" TEXT,
    "verification_sheet_id" TEXT,
    "client_name" TEXT NOT NULL,
    "phone_number" TEXT NOT NULL,
    "email" TEXT,
    "meeting_date" TIMESTAMP(3) NOT NULL,
    "meeting_date_str" TEXT NOT NULL,
    "meeting_city" TEXT NOT NULL,
    "meeting_session" TEXT NOT NULL DEFAULT 'Morning',
    "travel_mode" TEXT,
    "travel_other_details" TEXT,
    "stay_location" TEXT,
    "additional_notes" TEXT,
    "hold_reason" TEXT,
    "priority" TEXT NOT NULL DEFAULT 'MEDIUM',
    "queue_position" INTEGER NOT NULL DEFAULT 1,
    "status" TEXT NOT NULL DEFAULT 'ON_HOLD',
    "confirmed_at" TIMESTAMP(3),
    "cancelled_at" TIMESTAMP(3),
    "cancelled_reason" TEXT,
    "created_by_id" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "meeting_bookings_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "meeting_booking_audits" (
    "id" TEXT NOT NULL,
    "meeting_booking_id" TEXT NOT NULL,
    "previous_status" TEXT,
    "new_status" TEXT NOT NULL,
    "changed_by_id" TEXT,
    "reason" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "meeting_booking_audits_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "verification_media" (
    "id" TEXT NOT NULL,
    "verification_sheet_id" TEXT NOT NULL,
    "media_type" TEXT NOT NULL DEFAULT 'IMAGE',
    "file_name" TEXT NOT NULL,
    "storage_path" TEXT NOT NULL,
    "file_url" TEXT NOT NULL,
    "file_size" INTEGER NOT NULL,
    "mime_type" TEXT NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "verification_media_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "evaluation_media" (
    "id" TEXT NOT NULL,
    "after_meeting_report_id" TEXT NOT NULL,
    "media_type" TEXT NOT NULL,
    "file_name" TEXT NOT NULL,
    "storage_path" TEXT NOT NULL,
    "file_url" TEXT NOT NULL,
    "file_size" INTEGER NOT NULL,
    "mime_type" TEXT NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "evaluation_media_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "stored_media" (
    "id" TEXT NOT NULL,
    "storage_path" TEXT NOT NULL,
    "file_name" TEXT NOT NULL,
    "mime_type" TEXT NOT NULL,
    "file_size" INTEGER NOT NULL,
    "data" BYTEA NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "stored_media_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "users_username_key" ON "users"("username");

-- CreateIndex
CREATE UNIQUE INDEX "users_email_key" ON "users"("email");

-- CreateIndex
CREATE INDEX "users_username_idx" ON "users"("username");

-- CreateIndex
CREATE INDEX "users_role_idx" ON "users"("role");

-- CreateIndex
CREATE INDEX "users_state_idx" ON "users"("state");

-- CreateIndex
CREATE INDEX "users_part_idx" ON "users"("part");

-- CreateIndex
CREATE INDEX "users_zone_idx" ON "users"("zone");

-- CreateIndex
CREATE INDEX "users_district_idx" ON "users"("district");

-- CreateIndex
CREATE INDEX "users_phone_number_idx" ON "users"("phone_number");

-- CreateIndex
CREATE INDEX "users_state_id_idx" ON "users"("state_id");

-- CreateIndex
CREATE INDEX "users_zone_id_idx" ON "users"("zone_id");

-- CreateIndex
CREATE INDEX "users_district_id_idx" ON "users"("district_id");

-- CreateIndex
CREATE INDEX "users_parent_zonal_leader_id_idx" ON "users"("parent_zonal_leader_id");

-- CreateIndex
CREATE INDEX "users_is_active_idx" ON "users"("is_active");

-- CreateIndex
CREATE UNIQUE INDEX "sessions_token_key" ON "sessions"("token");

-- CreateIndex
CREATE UNIQUE INDEX "meeting_reports_report_id_key" ON "meeting_reports"("report_id");

-- CreateIndex
CREATE INDEX "meeting_reports_leader_id_idx" ON "meeting_reports"("leader_id");

-- CreateIndex
CREATE INDEX "meeting_reports_status_idx" ON "meeting_reports"("status");

-- CreateIndex
CREATE INDEX "reviewer_comments_meeting_report_id_idx" ON "reviewer_comments"("meeting_report_id");

-- CreateIndex
CREATE INDEX "reviewer_comments_reviewer_id_idx" ON "reviewer_comments"("reviewer_id");

-- CreateIndex
CREATE UNIQUE INDEX "verification_sheets_meeting_report_id_key" ON "verification_sheets"("meeting_report_id");

-- CreateIndex
CREATE INDEX "verification_sheets_is_call_locked_idx" ON "verification_sheets"("is_call_locked");

-- CreateIndex
CREATE INDEX "verification_sheets_state_idx" ON "verification_sheets"("state");

-- CreateIndex
CREATE INDEX "verification_sheets_zone_idx" ON "verification_sheets"("zone");

-- CreateIndex
CREATE INDEX "verification_sheets_district_idx" ON "verification_sheets"("district");

-- CreateIndex
CREATE INDEX "verification_sheets_part_idx" ON "verification_sheets"("part");

-- CreateIndex
CREATE INDEX "verification_sheets_arranged_by_person_id_idx" ON "verification_sheets"("arranged_by_person_id");

-- CreateIndex
CREATE INDEX "meeting_persons_name_idx" ON "meeting_persons"("name");

-- CreateIndex
CREATE INDEX "meeting_persons_phone_number_idx" ON "meeting_persons"("phone_number");

-- CreateIndex
CREATE UNIQUE INDEX "attendance_records_meeting_report_id_key" ON "attendance_records"("meeting_report_id");

-- CreateIndex
CREATE INDEX "attendance_records_date_idx" ON "attendance_records"("date");

-- CreateIndex
CREATE UNIQUE INDEX "after_meeting_reports_meeting_report_id_key" ON "after_meeting_reports"("meeting_report_id");

-- CreateIndex
CREATE INDEX "notifications_recipient_id_idx" ON "notifications"("recipient_id");

-- CreateIndex
CREATE INDEX "notifications_sender_id_idx" ON "notifications"("sender_id");

-- CreateIndex
CREATE INDEX "notifications_created_at_idx" ON "notifications"("created_at");

-- CreateIndex
CREATE INDEX "meeting_confirmations_leader_id_idx" ON "meeting_confirmations"("leader_id");

-- CreateIndex
CREATE INDEX "meeting_confirmations_status_idx" ON "meeting_confirmations"("status");

-- CreateIndex
CREATE INDEX "report_audit_logs_meeting_report_id_idx" ON "report_audit_logs"("meeting_report_id");

-- CreateIndex
CREATE INDEX "report_audit_logs_actor_id_idx" ON "report_audit_logs"("actor_id");

-- CreateIndex
CREATE INDEX "report_audit_logs_created_at_idx" ON "report_audit_logs"("created_at");

-- CreateIndex
CREATE INDEX "call_attempts_verification_sheet_id_idx" ON "call_attempts"("verification_sheet_id");

-- CreateIndex
CREATE INDEX "call_attempts_meeting_report_id_idx" ON "call_attempts"("meeting_report_id");

-- CreateIndex
CREATE INDEX "call_attempts_provider_request_id_idx" ON "call_attempts"("provider_request_id");

-- CreateIndex
CREATE INDEX "call_attempts_provider_call_id_idx" ON "call_attempts"("provider_call_id");

-- CreateIndex
CREATE INDEX "call_attempts_status_idx" ON "call_attempts"("status");

-- CreateIndex
CREATE INDEX "call_attempts_created_at_idx" ON "call_attempts"("created_at");

-- CreateIndex
CREATE UNIQUE INDEX "meetings_reference_id_key" ON "meetings"("reference_id");

-- CreateIndex
CREATE UNIQUE INDEX "meetings_meeting_report_id_key" ON "meetings"("meeting_report_id");

-- CreateIndex
CREATE INDEX "meetings_state_idx" ON "meetings"("state");

-- CreateIndex
CREATE INDEX "meetings_district_idx" ON "meetings"("district");

-- CreateIndex
CREATE INDEX "meetings_current_assignee_id_idx" ON "meetings"("current_assignee_id");

-- CreateIndex
CREATE INDEX "meetings_original_leader_id_idx" ON "meetings"("original_leader_id");

-- CreateIndex
CREATE INDEX "meetings_status_idx" ON "meetings"("status");

-- CreateIndex
CREATE INDEX "meetings_meeting_date_idx" ON "meetings"("meeting_date");

-- CreateIndex
CREATE INDEX "meeting_attachments_meeting_id_idx" ON "meeting_attachments"("meeting_id");

-- CreateIndex
CREATE INDEX "meeting_assignment_histories_meeting_id_idx" ON "meeting_assignment_histories"("meeting_id");

-- CreateIndex
CREATE INDEX "meeting_assignment_histories_new_assignee_id_idx" ON "meeting_assignment_histories"("new_assignee_id");

-- CreateIndex
CREATE INDEX "meeting_assignment_histories_assigned_by_id_idx" ON "meeting_assignment_histories"("assigned_by_id");

-- CreateIndex
CREATE INDEX "meeting_assignment_histories_created_at_idx" ON "meeting_assignment_histories"("created_at");

-- CreateIndex
CREATE UNIQUE INDEX "ministry_states_name_key" ON "ministry_states"("name");

-- CreateIndex
CREATE INDEX "ministry_zones_state_id_idx" ON "ministry_zones"("state_id");

-- CreateIndex
CREATE UNIQUE INDEX "ministry_zones_state_id_name_key" ON "ministry_zones"("state_id", "name");

-- CreateIndex
CREATE INDEX "ministry_districts_zone_id_idx" ON "ministry_districts"("zone_id");

-- CreateIndex
CREATE UNIQUE INDEX "ministry_districts_zone_id_name_key" ON "ministry_districts"("zone_id", "name");

-- CreateIndex
CREATE INDEX "organization_audit_logs_actor_id_idx" ON "organization_audit_logs"("actor_id");

-- CreateIndex
CREATE INDEX "organization_audit_logs_target_user_id_idx" ON "organization_audit_logs"("target_user_id");

-- CreateIndex
CREATE INDEX "organization_audit_logs_action_idx" ON "organization_audit_logs"("action");

-- CreateIndex
CREATE INDEX "organization_audit_logs_created_at_idx" ON "organization_audit_logs"("created_at");

-- CreateIndex
CREATE UNIQUE INDEX "meeting_bookings_meeting_id_key" ON "meeting_bookings"("meeting_id");

-- CreateIndex
CREATE INDEX "meeting_bookings_meeting_date_str_idx" ON "meeting_bookings"("meeting_date_str");

-- CreateIndex
CREATE INDEX "meeting_bookings_status_idx" ON "meeting_bookings"("status");

-- CreateIndex
CREATE INDEX "meeting_bookings_meeting_session_idx" ON "meeting_bookings"("meeting_session");

-- CreateIndex
CREATE INDEX "meeting_bookings_verification_sheet_id_idx" ON "meeting_bookings"("verification_sheet_id");

-- CreateIndex
CREATE INDEX "meeting_booking_audits_meeting_booking_id_idx" ON "meeting_booking_audits"("meeting_booking_id");

-- CreateIndex
CREATE INDEX "meeting_booking_audits_created_at_idx" ON "meeting_booking_audits"("created_at");

-- CreateIndex
CREATE INDEX "verification_media_verification_sheet_id_idx" ON "verification_media"("verification_sheet_id");

-- CreateIndex
CREATE INDEX "evaluation_media_after_meeting_report_id_idx" ON "evaluation_media"("after_meeting_report_id");

-- CreateIndex
CREATE INDEX "evaluation_media_media_type_idx" ON "evaluation_media"("media_type");

-- CreateIndex
CREATE UNIQUE INDEX "stored_media_storage_path_key" ON "stored_media"("storage_path");

-- CreateIndex
CREATE INDEX "stored_media_storage_path_idx" ON "stored_media"("storage_path");

-- AddForeignKey
ALTER TABLE "users" ADD CONSTRAINT "users_parent_zonal_leader_id_fkey" FOREIGN KEY ("parent_zonal_leader_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "users" ADD CONSTRAINT "users_state_id_fkey" FOREIGN KEY ("state_id") REFERENCES "ministry_states"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "users" ADD CONSTRAINT "users_zone_id_fkey" FOREIGN KEY ("zone_id") REFERENCES "ministry_zones"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "users" ADD CONSTRAINT "users_district_id_fkey" FOREIGN KEY ("district_id") REFERENCES "ministry_districts"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "sessions" ADD CONSTRAINT "sessions_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "accounts" ADD CONSTRAINT "accounts_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "meeting_reports" ADD CONSTRAINT "meeting_reports_leader_id_fkey" FOREIGN KEY ("leader_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "reviewer_comments" ADD CONSTRAINT "reviewer_comments_meeting_report_id_fkey" FOREIGN KEY ("meeting_report_id") REFERENCES "meeting_reports"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "reviewer_comments" ADD CONSTRAINT "reviewer_comments_reviewer_id_fkey" FOREIGN KEY ("reviewer_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "verification_sheets" ADD CONSTRAINT "verification_sheets_meeting_report_id_fkey" FOREIGN KEY ("meeting_report_id") REFERENCES "meeting_reports"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "verification_sheets" ADD CONSTRAINT "verification_sheets_arranged_by_person_id_fkey" FOREIGN KEY ("arranged_by_person_id") REFERENCES "meeting_persons"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "attendance_records" ADD CONSTRAINT "attendance_records_meeting_report_id_fkey" FOREIGN KEY ("meeting_report_id") REFERENCES "meeting_reports"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "after_meeting_reports" ADD CONSTRAINT "after_meeting_reports_meeting_report_id_fkey" FOREIGN KEY ("meeting_report_id") REFERENCES "meeting_reports"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "notifications" ADD CONSTRAINT "notifications_recipient_id_fkey" FOREIGN KEY ("recipient_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "notifications" ADD CONSTRAINT "notifications_sender_id_fkey" FOREIGN KEY ("sender_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "meeting_confirmations" ADD CONSTRAINT "meeting_confirmations_leader_id_fkey" FOREIGN KEY ("leader_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "report_audit_logs" ADD CONSTRAINT "report_audit_logs_meeting_report_id_fkey" FOREIGN KEY ("meeting_report_id") REFERENCES "meeting_reports"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "report_audit_logs" ADD CONSTRAINT "report_audit_logs_actor_id_fkey" FOREIGN KEY ("actor_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "call_attempts" ADD CONSTRAINT "call_attempts_verification_sheet_id_fkey" FOREIGN KEY ("verification_sheet_id") REFERENCES "verification_sheets"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "call_attempts" ADD CONSTRAINT "call_attempts_meeting_report_id_fkey" FOREIGN KEY ("meeting_report_id") REFERENCES "meeting_reports"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "call_attempts" ADD CONSTRAINT "call_attempts_initiated_by_id_fkey" FOREIGN KEY ("initiated_by_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "call_attempts" ADD CONSTRAINT "call_attempts_parent_attempt_id_fkey" FOREIGN KEY ("parent_attempt_id") REFERENCES "call_attempts"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "meetings" ADD CONSTRAINT "meetings_created_by_id_fkey" FOREIGN KEY ("created_by_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "meetings" ADD CONSTRAINT "meetings_current_assignee_id_fkey" FOREIGN KEY ("current_assignee_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "meetings" ADD CONSTRAINT "meetings_original_leader_id_fkey" FOREIGN KEY ("original_leader_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "meetings" ADD CONSTRAINT "meetings_meeting_report_id_fkey" FOREIGN KEY ("meeting_report_id") REFERENCES "meeting_reports"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "meeting_attachments" ADD CONSTRAINT "meeting_attachments_meeting_id_fkey" FOREIGN KEY ("meeting_id") REFERENCES "meetings"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "meeting_assignment_histories" ADD CONSTRAINT "meeting_assignment_histories_meeting_id_fkey" FOREIGN KEY ("meeting_id") REFERENCES "meetings"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "meeting_assignment_histories" ADD CONSTRAINT "meeting_assignment_histories_previous_assignee_id_fkey" FOREIGN KEY ("previous_assignee_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "meeting_assignment_histories" ADD CONSTRAINT "meeting_assignment_histories_new_assignee_id_fkey" FOREIGN KEY ("new_assignee_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "meeting_assignment_histories" ADD CONSTRAINT "meeting_assignment_histories_assigned_by_id_fkey" FOREIGN KEY ("assigned_by_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ministry_zones" ADD CONSTRAINT "ministry_zones_state_id_fkey" FOREIGN KEY ("state_id") REFERENCES "ministry_states"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ministry_districts" ADD CONSTRAINT "ministry_districts_zone_id_fkey" FOREIGN KEY ("zone_id") REFERENCES "ministry_zones"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "organization_audit_logs" ADD CONSTRAINT "organization_audit_logs_actor_id_fkey" FOREIGN KEY ("actor_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "organization_audit_logs" ADD CONSTRAINT "organization_audit_logs_target_user_id_fkey" FOREIGN KEY ("target_user_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "meeting_bookings" ADD CONSTRAINT "meeting_bookings_meeting_id_fkey" FOREIGN KEY ("meeting_id") REFERENCES "meetings"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "meeting_bookings" ADD CONSTRAINT "meeting_bookings_verification_sheet_id_fkey" FOREIGN KEY ("verification_sheet_id") REFERENCES "verification_sheets"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "meeting_bookings" ADD CONSTRAINT "meeting_bookings_created_by_id_fkey" FOREIGN KEY ("created_by_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "meeting_booking_audits" ADD CONSTRAINT "meeting_booking_audits_meeting_booking_id_fkey" FOREIGN KEY ("meeting_booking_id") REFERENCES "meeting_bookings"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "meeting_booking_audits" ADD CONSTRAINT "meeting_booking_audits_changed_by_id_fkey" FOREIGN KEY ("changed_by_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "verification_media" ADD CONSTRAINT "verification_media_verification_sheet_id_fkey" FOREIGN KEY ("verification_sheet_id") REFERENCES "verification_sheets"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "evaluation_media" ADD CONSTRAINT "evaluation_media_after_meeting_report_id_fkey" FOREIGN KEY ("after_meeting_report_id") REFERENCES "after_meeting_reports"("id") ON DELETE CASCADE ON UPDATE CASCADE;

