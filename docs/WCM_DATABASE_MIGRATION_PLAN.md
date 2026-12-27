# WCM Database Migration Plan

## 1. Migration Sequence (5 Migrations)
1. `prisma/migrations/20261201_initial/migration.sql` — Baseline schema (for empty/new databases only; **do NOT execute against populated Neon production**).
2. `prisma/migrations/20261204_add_user_address_blood_group/migration.sql` — Adds `users.address` and `users.blood_group`.
3. `prisma/migrations/20261211_add_push_devices_and_notification_metadata/migration.sql` — Adds `push_devices` table and `notifications` delivery metadata.
4. `prisma/migrations/20261224_booking_index/migration.sql` — Adds `meeting_bookings(meeting_date_str, status, queue_position)` index and sets `meetings.travel_mode` default to `''`.
5. `prisma/migrations/20261226_phase1_security_hardening/migration.sql` — Converts 5 historical user-referenced FKs from `ON DELETE CASCADE` to `ON DELETE RESTRICT` and creates `rate_limits` and `pending_media_cleanups`.

## 2. Isolated Verification
- Tested all 5 migrations sequentially on an empty disposable PostgreSQL instance (`/private/tmp/wcm-audit.run1`, port `56382`).
- `npx prisma migrate diff --from-url ... --to-schema-datamodel prisma/schema.prisma --exit-code` exited with code `0` (`No difference detected.`).

## 3. Production Neon Execution Plan (Pending Approval)
- Production Neon (`floral-fire-24602907` / `br-silent-water-bepzqa0w`) was previously synced without `_prisma_migrations`.
- Before applying changes: create a Neon recovery branch/snapshot, apply only pending incremental SQL (`20261224_booking_index` if not present + `20261226_phase1_security_hardening`), and verify row counts and FK constraints.
- **No production database modifications were executed during this transfer.**
