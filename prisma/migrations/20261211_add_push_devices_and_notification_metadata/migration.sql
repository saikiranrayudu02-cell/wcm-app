-- Safe, non-destructive additive migration for WCM Native Push Notifications
-- Preserves all existing users, meetings, forms, media, and notifications.

-- 1. Add additive metadata & delivery tracking columns to notifications
ALTER TABLE "notifications"
ADD COLUMN     "category" TEXT NOT NULL DEFAULT 'MESSAGES',
ADD COLUMN     "delivery_attempts" INTEGER NOT NULL DEFAULT 0,
ADD COLUMN     "delivery_status" TEXT NOT NULL DEFAULT 'CREATED',
ADD COLUMN     "event_key" TEXT,
ADD COLUMN     "event_type" TEXT,
ADD COLUMN     "fcm_accepted_at" TIMESTAMP(3),
ADD COLUMN     "form_type" TEXT,
ADD COLUMN     "last_delivery_error" TEXT,
ADD COLUMN     "meeting_id" TEXT,
ADD COLUMN     "meeting_reference_id" TEXT,
ADD COLUMN     "opened_at" TIMESTAMP(3),
ADD COLUMN     "target_url" TEXT;

-- 2. Create push_devices table for FCM device token registration & multi-device support
CREATE TABLE "push_devices" (
    "id" TEXT NOT NULL,
    "user_id" TEXT NOT NULL,
    "token" TEXT NOT NULL,
    "installation_id" TEXT,
    "platform" TEXT NOT NULL DEFAULT 'android',
    "app_version" TEXT,
    "device_name" TEXT,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "last_seen_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "push_devices_pkey" PRIMARY KEY ("id")
);

-- 3. Indexes & Foreign Key
CREATE UNIQUE INDEX "push_devices_token_key" ON "push_devices"("token");
CREATE INDEX "push_devices_user_id_is_active_idx" ON "push_devices"("user_id", "is_active");
CREATE INDEX "push_devices_installation_id_idx" ON "push_devices"("installation_id");
CREATE INDEX "notifications_recipient_id_read_idx" ON "notifications"("recipient_id", "read");
CREATE INDEX "notifications_category_idx" ON "notifications"("category");
CREATE UNIQUE INDEX "notifications_recipient_id_event_key_key" ON "notifications"("recipient_id", "event_key");

ALTER TABLE "push_devices"
ADD CONSTRAINT "push_devices_user_id_fkey"
FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;
