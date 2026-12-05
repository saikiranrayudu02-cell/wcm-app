# WCM Regression Test Report

## Automated Checks Executed
1. `npx tsx scripts/regression-tests.ts`: **6 / 6 passed**
   - `formatDateIST` preserves date-only strings and `2026-12-24T18:30:00.000Z` -> `2026-12-25` IST.
   - `parseAuthoritativeDateIST` rejects null/empty/invalid dates.
   - `canUserAccessReport` enforces Admin, Coordinator ownership, State Leader state scope, and Zone Leader zone/subordinate scope.
2. `npx tsc --noEmit`: **Passed (0 errors)**
3. `npm run lint`: **Passed (0 errors)**
4. `npm run build`: **Passed (`28/28` static pages)**
5. `npx tsx scripts/db-integrity-audit.ts`: **Passed** (read-only audit against Neon DB)

## Not Executed in This Turn
- Headless browser E2E click-through across all 4 roles and viewport screenshots (`360x640` to `1440x900`).
