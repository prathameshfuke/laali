# Testing Patterns

**Analysis Date:** 2026-08-30

## Test Framework

**Runner:**
- Not detected. No test runner (Vitest, Jest, etc.) is present in `package.json` (`dependencies`/`devDependencies`) or `server/package.json`.
- No test config files exist (`vitest.config.*`, `jest.config.*` not found anywhere in the repo).

**Assertion Library:**
- Not applicable — no testing library installed.

**Run Commands:**
- None defined. `package.json` scripts are limited to:
```bash
npm run dev       # vite dev server
npm run build     # tsc -b && vite build
npm run lint      # oxlint
npm run preview   # vite preview
```
- There is no `npm test` / `npm run test` script.

## Test File Organization

**Location:**
- Not applicable — zero `*.test.*` or `*.spec.*` files exist anywhere in the repo (verified via repo-wide search).

**Naming:**
- No convention established since no tests exist yet.

**Structure:**
- No test directory structure exists. If tests are introduced, the codebase's file-organization convention (co-located `ComponentName.tsx` + `ComponentName.css` pairs, see `.planning/codebase/STRUCTURE.md` / `CONVENTIONS.md`) suggests co-located `*.test.ts`/`*.test.tsx` files next to source would fit existing patterns better than a separate `__tests__/` tree, but this is not yet decided in-repo.

## Test Structure

Not applicable — no existing suite to reference.

## Mocking

Not applicable — no mocking library or patterns exist in the codebase.

**What to Mock (recommendation for future test authoring):**
- The `SupabaseClient` passed into every `src/services/SupabaseSyncService.ts` and `src/services/coupleService.ts` function is the natural mock boundary — all Supabase-dependent functions accept `supabase: SupabaseClient` as an explicit parameter rather than importing a singleton client directly inside the function body, which makes them straightforward to unit test with a stub/mock client.
- `src/hooks/useSupabaseClient.ts` wraps Clerk-authenticated Supabase client creation — this hook itself would need mocking for any component-level tests that touch auth-gated data.

**What NOT to Mock (recommendation):**
- `src/services/CycleEngine.ts` is explicitly documented as "Pure functions: no UI dependency, fully testable" (file header comment, `src/services/CycleEngine.ts:1-4`) — these functions (`detectCycles`, `generatePrediction`, `getCurrentPhase`, `calculateInsights`, date helpers) take plain data in and return plain data out with no I/O, so they are the highest-value, lowest-effort target for a first unit test suite and require no mocking at all.

## Fixtures and Factories

Not applicable — none exist. `src/services/CycleEngine.ts` types (`DayLog`, `CyclePeriod`, `Prediction`) define the shape any future fixtures would need to satisfy.

## Coverage

**Requirements:** None enforced — no coverage tooling configured.

## Test Types

**Unit Tests:** Not present. Highest-value candidates if introduced: the pure prediction/insight/date-math functions in `src/services/CycleEngine.ts` (`detectCycles`, `weightedAverage`, `standardDeviation`, `generatePrediction`, `getCurrentPhase`, `calculateInsights`, `getCalendarGrid`) since they have no external dependencies and encode significant domain logic (cycle detection gap tolerance, weighted rolling averages, phase boundary math).

**Integration Tests:** Not present. Would need to cover the Zustand store (`src/stores/cycleStore.ts`) `recalculate()` flow (log mutation → derived state update → persistence) and the Supabase sync round-trip (`src/services/SupabaseSyncService.ts`, `src/services/coupleService.ts`) against a test Supabase project or local Postgres via `supabase/` migrations.

**E2E Tests:** Not used. No Playwright/Cypress/Puppeteer config or dependency found.

## Common Patterns

Not applicable — no existing async or error-path test patterns to reference. Any future tests exercising `src/services/SupabaseSyncService.ts` should account for its convention of catching all errors internally and returning `false`/`null`/`[]` rather than throwing (see `CONVENTIONS.md`), so assertions must check return values, not thrown exceptions, except for `coupleService.ts#getPairingProfile` which does throw on Supabase fetch failure (`src/services/coupleService.ts:20-30`).

---

*Testing analysis: 2026-08-30*
</content>
