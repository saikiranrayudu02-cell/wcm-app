# WCM Remaining Requirements & Genuine Blockers

1. **Neon Production Database Migration (Pending Operator Approval):**
   - Apply `prisma/migrations/20261224_booking_index/migration.sql` (check index/default first) and `prisma/migrations/20261226_phase1_security_hardening/migration.sql` after creating a Neon recovery branch/snapshot.
2. **Vercel Production Environment Variables:**
   - Ensure `BETTER_AUTH_SECRET`, `BETTER_AUTH_URL`, `NEXT_PUBLIC_APP_URL`, `OMNIDIM_WEBHOOK_SECRET`, and `CRON_SECRET` are configured in Vercel Project Settings (plus `BETTER_AUTH_URL`, `NEXT_PUBLIC_APP_URL`, `OMNIDIM_WEBHOOK_SECRET` in local `.env`).
3. **iOS Native Push Prerequisites:**
   - In Xcode, add `FirebaseCore` and `FirebaseMessaging` to the App target, configure `GoogleService-Info.plist`, enable Push Notifications capability, and upload APNs key to Firebase.
4. **Deployment & Physical Device QA:**
   - Git commit/push, Vercel production deployment, physical Android/iOS login/logout/push verification, and live multi-viewport browser E2E verification remain pending operator approval.
