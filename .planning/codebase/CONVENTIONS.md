# Coding Conventions

**Analysis Date:** 2026-08-30

## Naming Patterns

**Files:**
- Components: PascalCase matching component name, co-located with a same-named `.css` file — `src/components/ui/Button.tsx` + `src/components/ui/Button.css`
- Pages: PascalCase directory per page under `src/pages/`, e.g. `src/pages/Today/Today.tsx`, `src/pages/Today/Today.css`
- Services: PascalCase or camelCase depending on whether the module exports a singleton object/class vs. plain functions — `src/services/CycleEngine.ts` (pure function module), `src/services/SupabaseSyncService.ts` (exported object namespace), `src/services/coupleService.ts` (camelCase, plain async functions)
- Stores: camelCase, suffixed `Store` — `src/stores/cycleStore.ts`, `src/stores/uiStore.ts`
- Hooks: camelCase, prefixed `use` — `src/hooks/useSupabaseClient.ts`

**Functions:**
- camelCase verbs — `detectCycles`, `generatePrediction`, `getCurrentPhase`, `calculateInsights`, `syncCycleLog`
- Pure helper functions in `CycleEngine.ts` favor single-responsibility verbs: `parseDate`, `formatDate`, `addDays`, `daysBetween`

**Variables:**
- camelCase throughout; `SCREAMING_SNAKE_CASE` reserved for module-level constant collections, e.g. `SYMPTOM_CATEGORIES`, `ALL_SYMPTOMS` in `src/services/CycleEngine.ts`

**Types:**
- PascalCase interfaces/type aliases co-located with the module that owns the domain concept — `DayLog`, `CyclePeriod`, `Prediction`, `PhaseInfo`, `CycleInsights` all defined in `src/services/CycleEngine.ts`; `UserSettings`, `CycleState` in `src/stores/cycleStore.ts`
- Union string literal types used for enums instead of TS `enum` — `export type FlowIntensity = 'spotting' | 'light' | 'medium' | 'heavy'`, `export type CyclePhase = 'menstrual' | 'follicular' | 'ovulation' | 'luteal'` (`src/services/CycleEngine.ts:8-10`)

## Code Style

**Formatting:**
- No Prettier config present. Formatting is implicit/manual — 2-space indentation, single quotes, semicolons used consistently, trailing commas in multiline object/array literals.

**Linting:**
- `oxlint` is the sole linter (`.oxlintrc.json`), run via `npm run lint`
- Plugins enabled: `react`, `typescript`, `oxc`
- Rules configured: `"react/rules-of-hooks": "error"`, `"react/only-export-components": ["warn", { "allowConstantExport": true }]`
- TypeScript compiler enforces additional hygiene via `tsconfig.app.json`: `noUnusedLocals`, `noUnusedParameters`, `noFallthroughCasesInSwitch`, `verbatimModuleSyntax`, `erasableSyntaxOnly`

## Import Organization

**Order (observed convention, not enforced by tooling):**
1. External packages (`react`, `framer-motion`, `@clerk/react`, `@supabase/supabase-js`)
2. Internal absolute imports via `@/` alias (hooks, services, components, stores)
3. Local relative CSS import last (e.g. `import './Button.css';`)

**Path Aliases:**
- `@/*` maps to `src/*` (`tsconfig.app.json:22`, mirrored in `vite.config.ts`)
- All cross-module imports use the `@/` alias rather than relative `../../` paths, e.g. `import { useCycleStore } from '@/stores/cycleStore';` in `src/services/coupleService.ts`

## Error Handling

**Patterns:**
- Supabase-backed service functions (`src/services/SupabaseSyncService.ts`, `src/services/coupleService.ts`) wrap calls in `try { ... } catch (err) { console.error(...); return fallback; }` and return a boolean/null/empty-collection sentinel rather than rethrowing, e.g. `syncCycleLog`, `fetchCycleLogs`, `deleteAllUserData` in `src/services/SupabaseSyncService.ts:122-278`
- One notable exception: `getPairingProfile` in `src/services/coupleService.ts:20-30` throws `new Error(...)` on Supabase fetch error instead of swallowing it — callers must handle this differently from the sync-service pattern
- Non-fatal/expected Supabase errors (e.g. RLS denial, missing row) are logged via `console.warn` with a "notice" suffix; unexpected/caught exceptions are logged via `console.error`
- Pure functions in `src/services/CycleEngine.ts` never throw — they return safe defaults for empty/invalid input (e.g. `detectCycles` returns `[]` for no logs, `generatePrediction` returns `null` when insufficient data, `weightedAverage` defaults to `28`)

## Logging

**Framework:** None — direct `console.warn`/`console.error` calls, no wrapper/logger utility.

**Patterns:**
- `console.warn('Supabase <operation> notice:', error.message)` for expected Supabase errors that are handled gracefully (`src/services/SupabaseSyncService.ts`)
- `console.error('Error <doing X>:', err)` for caught exceptions in service layer catch blocks
- No logging in pure `CycleEngine.ts` functions or UI components — logging is confined to the service layer that talks to Supabase/Clerk

## Comments

**When to Comment:**
- File-header banner comments describing module purpose, wrapped in `/* === ... === */`, at the top of nearly every source file, e.g.:
  ```ts
  /* ===========================
     Laali Cycle Engine
     Pure functions: no UI dependency, fully testable
     =========================== */
  ```
- Section divider comments using `// ── Section Name ──` to break up long files by concern (used extensively in `src/services/CycleEngine.ts` and `src/stores/cycleStore.ts`, e.g. `// ── Utility Functions ──`, `// ── Prediction Engine (Phase 1 — Statistical) ──`)
- Inline comments explain non-obvious domain logic/business rules (e.g. `// Allow 1-day gap (sometimes people skip logging a day)` in `src/services/CycleEngine.ts:160`, `// Ovulation ≈ next period − 14 days (luteal phase assumption)` at line 253)

**JSDoc/TSDoc:**
- `/** ... */` doc comments used above exported functions in `CycleEngine.ts` to describe purpose in one line, e.g. `/** Days between two ISO date strings */` above `daysBetween`
- Multi-paragraph JSDoc used for functions with important invariants/contracts, e.g. `getPairingProfile` in `src/services/coupleService.ts:8-19` documents that pairing codes are DB-generated only, never client-side

## Function Design

**Size:** Functions stay focused on one calculation/operation; larger orchestration functions (e.g. `generatePrediction`, `calculateInsights` in `src/services/CycleEngine.ts`) compose smaller pure helpers (`weightedAverage`, `standardDeviation`, `daysBetween`) rather than inlining logic.

**Parameters:** Positional parameters for pure domain functions (`cycles: CyclePeriod[], prediction: Prediction | null, dateStr?: string`); Supabase-backed service functions consistently take `supabase: SupabaseClient` as the first parameter, followed by `userId: string`, followed by payload data — see every method in `src/services/SupabaseSyncService.ts`.

**Return Values:** Functions that can fail return `null`/`false`/empty-collection sentinels instead of throwing (service layer), while pure `CycleEngine.ts` functions return well-typed domain objects or safe defaults. Async Supabase functions consistently resolve to `Promise<boolean>` for write operations and `Promise<T | null>` / `Promise<T[]>` for reads.

## Module Design

**Exports:** Named exports throughout — no default exports observed in `src/services/` or `src/stores/`. React components also use named exports, e.g. `export function Button(...)` in `src/components/ui/Button.tsx`.

**Namespace objects:** Some services group related async functions into a single exported const object acting as a namespace, e.g. `export const SupabaseSyncService = { syncUserProfile, fetchUserProfile, syncCycleLog, ... }` in `src/services/SupabaseSyncService.ts:46`. Other services (`coupleService.ts`) export loose top-level async functions instead — both patterns coexist; pick per file based on whether functions form a cohesive "service" object (namespace) or are more like independent utilities.

**Barrel Files:** None — no `index.ts` re-export barrels observed; every import references the concrete file path via the `@/` alias.

**State Management:** Global state lives in Zustand stores (`src/stores/cycleStore.ts`, `src/stores/uiStore.ts`) using the `create<T>()(persist(...))` pattern for state that must survive reloads (localStorage-backed via `createJSONStorage`). Derived/computed state (`cycles`, `prediction`, `phaseInfo`, `insights`) is cached in the store itself and recomputed via an explicit `recalculate()` action called after every mutation, rather than computed on read via selectors.

---

*Convention analysis: 2026-08-30*
</content>
