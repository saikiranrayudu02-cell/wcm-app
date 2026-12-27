CREATE INDEX IF NOT EXISTS "meeting_bookings_meeting_date_str_status_queue_position_idx" ON "meeting_bookings"("meeting_date_str","status","queue_position");
ALTER TABLE "meetings" ALTER COLUMN "travel_mode" SET DEFAULT '';
