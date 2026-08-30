# Codebase Concerns

**Analysis Date:** 2026-08-30

## Tech Debt

**Dead encryption layer (StorageService is never used):**
- Issue: `src/services/StorageService.ts` implements a full AES-256-GCM + PBKDF2 encrypted localStorage wrapper (PIN-based), but nothing in the app imports `StorageService`. All app state — including cycle logs, symptoms, moods, BBT, and the `pinEnabled`/`pin` fields themselves — is actually persisted via Zustand's `persist` middleware directly to `localStorage['laali-cycle-store']` in **plaintext** (`src/stores/cycleStore.ts:222-238`).
- Files: `src/services/StorageService.ts`, `src/stores/cycleStore.ts`
- Impact: Sensitive reproductive-health data (period logs, symptoms, moods, notes) sits unencrypted in browser localStorage. If a PIN feature is presented to users as a security control, it is not actually protecting anything — a false sense of privacy for a highly sensitive data category.
- Fix approach: Either wire `StorageService` into the Zustand persist layer (custom `storage` adapter that encrypts `partialize`d state before write) or remove the unused encryption code and any PIN UI/settings that imply data-at-rest protection, and document plaintext storage clearly to users.

**Duplicate/ambiguous local persistence keys:**
- Issue: Pairing-related state is scattered across multiple raw `localStorage` keys (`laali_paired_partner_name`, `laali_partner_code`, `laali_share_symptoms`, `laali_share_moods`, `laali_share_predictions`) outside the Zustand store, manually cleared in `deleteAllData()` (`src/stores/cycleStore.ts:201-209`).
- Files: `src/stores/cycleStore.ts:201-209`, `src/components/CouplePairing/CouplePairingModal.tsx`
- Impact: Easy to miss a key when adding new pairing/sharing state, leading to partial data wipes on "delete all data" (a broken privacy guarantee).
- Fix approach: Consolidate all pairing/sharing preferences into the single Zustand store so `deleteAllData()` can rely on one `persist` reset call instead of an enumerated key list.

**Widespread `as any` / untyped Clerk API access:**
- Issue: `LaaliAuthModal.tsx` casts `useSignIn()`, `useSignUp()`, and `useClerk()` results to `any` and probes multiple fallback shapes (`clerkAny?.authenticateWithRedirect`, `signInAny?.authenticateWithRedirect`, `clerkAny?.client?.signIn?.authenticateWithRedirect`) to find a working OAuth redirect method.
- Files: `src/components/auth/LaaliAuthModal.tsx:36-41,160-181`
- Impact: Indicates uncertainty about the actual `@clerk/react` API surface/version; type safety is lost and the multi-fallback branching is fragile against Clerk SDK upgrades.
- Fix approach: Pin down the exact Clerk hook return shape for the installed `@clerk/react` version, remove the `any` casts, and use a single documented API path.

**Multiple unordered SQL migration files with manual apply workflow:**
- Issue: `supabase/schema.sql`, `supabase/migration.sql`, `supabase/20260804_pairing_rebuild.sql`, `supabase/20260807_rls_fix.sql` exist with no migration tool (no Supabase CLI migrations directory, no numbering scheme beyond loose dates) and comments instructing manual execution in the Supabase SQL Editor ("Run this in Supabase SQL Editor").
- Files: `supabase/*.sql`
- Impact: No single source of truth for current schema/RLS state; easy for local dev, staging, and production databases to drift. The existence of an `_rls_fix` migration on top of a `_pairing_rebuild` migration on top of `schema.sql`/`migration.sql` suggests this has already happened once.
- Fix approach: Adopt `supabase migration` CLI workflow (or equivalent) with a linear, checked-in migration history and a documented "always run schema.sql fresh, then migrations in order" bootstrap procedure.

**Backend microservice appears disconnected from the frontend:**
- Issue: `server/` is a small Express service (`server/index.js`) exposing `/health` and `/api/user/insights`, deployed via `server/Dockerfile` (implies Railway per comments). No code in `src/` references this backend's URL, `/api/user/insights`, or any Railway endpoint — the frontend talks to Supabase and Clerk directly.
- Files: `server/index.js`, `server/Dockerfile`, `server/package.json`
- Impact: Either dead infrastructure incurring hosting cost with no consumer, or an integration that was never finished/wired up. Unclear ownership and unclear whether it's safe to remove.
- Fix approach: Confirm with product/infra whether `server/` is still needed; if not, remove it. If needed, wire the frontend to call it and document the split responsibilities in STACK.md/INTEGRATIONS.md.

**Large, monolithic page/component files:**
- Issue: Several files exceed 300-500 lines mixing data-fetching, form state, and presentation in one component: `src/pages/Onboarding/Onboarding.tsx` (544 lines), `src/services/CycleEngine.ts` (463 lines), `src/pages/Insights/Insights.tsx` (418 lines), `src/pages/Settings/Settings.tsx` (356 lines), `src/components/CycleRing/CycleRing.tsx` (355 lines), `src/App.tsx` (326 lines).
- Files: as listed above
- Impact: Harder to test in isolation, higher risk of merge conflicts and regressions when multiple features touch the same file.
- Fix approach: Extract data/sync side effects (especially the Supabase sync `useEffect` chain in `App.tsx:135-238`) into dedicated hooks; split `Onboarding.tsx` into step-specific subcomponents.

## Known Bugs

**Silent placeholder Supabase credentials mask misconfiguration:**
- Symptoms: If `VITE_SUPABASE_URL` / `VITE_SUPABASE_ANON_KEY` are missing at build/runtime, the client silently falls back to `'https://placeholder.supabase.co'` / `'placeholder-anon-key'` instead of failing fast (`src/services/supabaseClient.ts:8-9`).
- Files: `src/services/supabaseClient.ts:8-9`
- Trigger: Deploy/build without the two env vars set.
- Workaround: None currently — the app will run and make network calls to a non-existent Supabase project, producing confusing downstream errors (caught only as generic `console.warn`/`console.error` in `SupabaseSyncService.ts`) rather than a clear "missing configuration" failure.

**Backend auth verification silently degrades to a mock user when unconfigured:**
- Symptoms: In `server/index.js:20-40`, if `CLERK_SECRET_KEY` is not set, `clerkClient` is `null` and `verifyAuth` sets `req.userId = 'mock_user_id'` for **any** bearer token, still returning 200 from protected routes.
- Files: `server/index.js:19-40`
- Trigger: Deploy the Express server without `CLERK_SECRET_KEY` configured.
- Workaround: None — this is a fail-open authorization bypass. Any request with an `Authorization: Bearer <anything>` header is treated as an authenticated user if the env var is absent.

## Security Considerations

**Fail-open auth in `server/index.js`:**
- Risk: As above — missing `CLERK_SECRET_KEY` turns the backend into an unauthenticated pass-through that still reports success, rather than refusing to start or returning 500/401.
- Files: `server/index.js:19-40`
- Current mitigation: None.
- Recommendations: Fail fast at process startup if `CLERK_SECRET_KEY` is missing (throw / `process.exit(1)`), or explicitly gate the mock path behind a `NODE_ENV !== 'production'` check with a loud warning.

**Unencrypted storage of reproductive health data:**
- Risk: See "Dead encryption layer" above — plaintext localStorage persistence of cycle/symptom/mood data is a meaningful privacy exposure for this app's domain (any XSS, shared/public device use, or browser extension with storage access can read full cycle history).
- Files: `src/stores/cycleStore.ts`, `src/services/StorageService.ts` (unused)
- Current mitigation: None active (encryption code exists but is not wired in).
- Recommendations: Wire up encryption-at-rest for local persistence, or clearly document/gate this in Settings ("Data is stored on this device only" is not the same as "Data is stored securely").

**`pair_with_code` RPC granted to `anon` role:**
- Risk: `supabase/20260807_rls_fix.sql:130` grants `EXECUTE` on `pair_with_code(text, text)` to both `authenticated` AND `anon`. If this function is `SECURITY DEFINER` (implied by the comment "Insert and Update/Delete are handled exclusively by the pair_with_code RPC (security definer)"), unauthenticated callers may be able to invoke pairing logic.
- Files: `supabase/20260807_rls_fix.sql:128-134`
- Current mitigation: The RPC likely validates `caller_user_id` internally (per `src/services/coupleService.ts:62-76`, which passes `caller_user_id: userId || null`), but this is not visible in the reviewed SQL files (the function body is not in `20260807_rls_fix.sql`).
- Recommendations: Verify the `pair_with_code` function body enforces `auth.jwt() ->> 'sub'` checks (not just a client-supplied `caller_user_id` parameter, which could be spoofed by an anon caller) and confirm the `anon` grant is intentional (e.g. needed for an unauthenticated invite-acceptance flow) rather than left over from testing.

**No `.env.example` / secret-existence check surfaced:**
- Risk: Not directly inspected (forbidden per policy), but combined with the placeholder-credential fallback above, there's no visible fail-fast validation that required env vars (`VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`, `VITE_CLERK_PUBLISHABLE_KEY`, `CLERK_SECRET_KEY`) are present before the app/server starts.
- Files: `src/services/supabaseClient.ts`, `server/index.js`
- Recommendations: Add a startup env validation step (e.g. throw on missing required vars) for both the Vite app and the Express server.

## Performance Bottlenecks

**Full recalculation on every log mutation:**
- Problem: `logDay`, `updateLog`, `deleteLog`, and `importHistory` in `cycleStore.ts` each call `get().recalculate()`, which re-runs `detectCycles`, `generatePrediction`, `getCurrentPhase`, and `calculateInsights` over the entire `logs` map on every single keystroke/save (`src/stores/cycleStore.ts:120-146,190-198`).
- Files: `src/stores/cycleStore.ts`, `src/services/CycleEngine.ts`
- Cause: No memoization/incremental update — `CycleEngine.ts` (463 lines) appears to do full-history cycle detection each call.
- Improvement path: For small per-user datasets this is likely fine today, but if `logs` grows large (years of daily entries) this becomes O(n) recompute per edit; consider memoizing `detectCycles` on unchanged log ranges or debouncing recalculation on rapid edits (e.g. onboarding history import loops).

## Fragile Areas

**Multi-effect Supabase sync chain in `App.tsx`:**
- Files: `src/App.tsx:135-238`
- Why fragile: Five separate `useEffect` hooks coordinate Clerk auth state → Zustand `setAuthenticated` → Supabase profile fetch → settings sync → cycle-log sync, each with overlapping dependency arrays (`isSignedIn`, `user?.id`, `settings`, `logs`, `supabase`). Ordering bugs (e.g., syncing settings before profile fetch completes, or syncing on every `settings` change including transient UI state) are easy to introduce and hard to trace.
- Safe modification: Any change to auth/sync effects should be tested with cold-start (unauthenticated), first sign-in (profile creation race), and returning-user (profile already exists) scenarios explicitly, given the recent commit history ("Refactor pairing flow, UI safe-area & data handling", "Improve auth loading logic and SSO redirect handling", "Unify authenticateWithRedirect lookup") shows this area has already needed repeated fixes.
- Test coverage: No test files found in the repository (`find` for `*.test.*`/`*.spec.*` returned none) — this logic has zero automated regression protection.

**Pairing/RLS policy history shows repeated rework:**
- Files: `supabase/20260804_pairing_rebuild.sql`, `supabase/20260807_rls_fix.sql`, most recent commit `d3c91ec Fix onboarding scroll and reset Supabase RLS`
- Why fragile: RLS policies for `user_profiles`, `cycle_logs`, `imported_cycles`, and `couple_pairings` have been dropped and recreated at least twice within days of each other, indicating the permission model was initially wrong (likely partner-visibility rules) and is still being iterated on.
- Safe modification: Any RLS change should be validated against both roles (primary tracker and paired partner) for each table, since partner-visibility logic (`user_profiles_select` policy referencing `couple_pairings`) is the most complex policy and most likely to have edge cases (e.g., unpaired user, pending-not-yet-paired status).
- Test coverage: No automated RLS/policy tests found.

## Scaling Limits

**Client-side-only cycle computation:**
- Current capacity: All cycle detection/prediction/insights run in the browser over the full `logs` object held in memory and Zustand-persisted state.
- Limit: Not a near-term concern at typical personal-tracking data volumes (thousands of daily entries at most), but there is no pagination or windowing if historical data import grows large (e.g., bulk multi-year imports via `importHistory`, `src/stores/cycleStore.ts:149-173`).
- Scaling path: If bulk import/export volume grows, move heavy recompute to a Web Worker or paginate `detectCycles` by year.

## Dependencies at Risk

**No lockfile visibility confirmed / mixed dependency surfaces:**
- Risk: Two independent `package.json` files (root `package.json` and `server/package.json`) with separate dependency trees but no visible shared tooling (no monorepo workspace config observed, e.g. no `workspaces` field in root `package.json`).
- Impact: Version drift between root and `server/` dependencies (e.g., separate `@clerk/react` vs `@clerk/backend` major versions) must be tracked manually.
- Migration plan: If both are actively maintained, consider a workspace setup (npm/pnpm workspaces) for unified dependency management; otherwise resolve the "is `server/` still used" question first (see Tech Debt above).

## Missing Critical Features

**No automated test suite:**
- Problem: No `*.test.*` or `*.spec.*` files exist anywhere in the repository, and no test runner (Jest/Vitest/Playwright) is configured in `package.json` scripts (only `dev`, `build`, `lint`, `preview`).
- Blocks: Safe refactoring of the fragile auth/sync (`App.tsx`) and pairing/RLS logic described above; regressions can only be caught manually.

**No environment/config validation:**
- Problem: Neither the Vite app nor the Express server validates required environment variables at startup (see Security Considerations above).
- Blocks: Confident deployment — misconfiguration currently fails silently or fails open rather than fast.

## Test Coverage Gaps

**Entire application has zero automated test coverage:**
- What's not tested: `src/services/CycleEngine.ts` (cycle detection/prediction math — the core domain logic), `src/services/coupleService.ts` and `src/services/SupabaseSyncService.ts` (sync/pairing correctness), `src/stores/cycleStore.ts` (state transitions, `deleteAllData` completeness), Supabase RLS policies (`supabase/*.sql`).
- Files: entire `src/` and `supabase/` trees
- Risk: Cycle prediction math errors, data-loss bugs in sync/delete flows, and RLS policy regressions (already shown to be an iterated-on area) can ship unnoticed.
- Priority: High — `CycleEngine.ts` (core prediction logic) and RLS policies (privacy-critical, partner-data-sharing) are the highest-value targets given the domain sensitivity and recent churn in the pairing/RLS area.

---

*Concerns audit: 2026-08-30*
