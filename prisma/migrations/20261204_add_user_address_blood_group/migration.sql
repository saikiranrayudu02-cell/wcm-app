-- Additive migration for User residential address and blood group
-- Safe, backward-compatible nullable columns; apply only with approval.
ALTER TABLE "users"
  ADD COLUMN IF NOT EXISTS "address" TEXT,
  ADD COLUMN IF NOT EXISTS "blood_group" TEXT;

