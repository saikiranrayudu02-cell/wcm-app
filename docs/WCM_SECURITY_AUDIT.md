# WCM Security Audit

- **Session & Active User Enforcement:** `src/lib/auth.ts` (`session.create.before` hook), `src/middleware.ts` (`isActive === false` redirect), and `src/lib/auth-guards.ts` (`requireActiveSession()`).
- **Predictable Secret Removal:** Removed hardcoded fallback literal in `src/lib/auth.ts`; production throws if `BETTER_AUTH_SECRET` is unset.
- **IDOR Prevention:** `canUserAccessReport()` enforced on `GET /api/reports/verification`, `GET/POST /api/reports/after-meeting`, `POST /api/reports/attendance`, `POST/DELETE /api/media/upload`.
- **Media Storage Hardening:** `DELETE /api/media/upload` blocks `..` traversal and verifies `VerificationMedia`/`EvaluationMedia` ownership or `draft_<userId>` prefix.
- **OmniDimension Webhook Hardening:** `src/app/api/webhooks/omnidimension/route.ts` validates `OMNIDIM_WEBHOOK_SECRET` (when configured), rejects unknown statuses from being marked `COMPLETED`, removes phone-number-only matching, and guards terminal statuses idempotently.
- **Demo Account Protection:** Quick Demo buttons in `src/app/login/page.tsx` are hidden in production builds unless `NEXT_PUBLIC_ENABLE_DEMO_ACCOUNTS=true`.
