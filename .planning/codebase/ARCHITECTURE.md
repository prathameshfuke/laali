<!-- refreshed: 2026-08-30 -->
# Architecture

**Analysis Date:** 2026-08-30

## System Overview

```text
┌─────────────────────────────────────────────────────────────┐
│                     React SPA (Vite + TS)                    │
│                        `src/App.tsx`                         │
├──────────────────┬──────────────────┬───────────────────────┤
│      Pages       │    Components    │     Zustand Stores     │
│  `src/pages/*`    │ `src/components/*`│ `src/stores/*.ts`     │
└────────┬─────────┴────────┬─────────┴──────────┬────────────┘
         │                  │                     │
         ▼                  ▼                     ▼
┌─────────────────────────────────────────────────────────────┐
│                        Services Layer                        │
│   CycleEngine (pure) · SupabaseSyncService · coupleService    │
│   StorageService · supabaseClient                             │
│                     `src/services/*.ts`                       │
└────────┬───────────────────────────────────┬──────────────────┘
         │                                   │
         ▼                                   ▼
┌────────────────────────┐        ┌───────────────────────────┐
│   Supabase (Postgres)   │        │  Clerk (Auth / Identity)   │
│  `supabase/*.sql` RLS   │        │  `@clerk/react` provider   │
└────────────────────────┘        └───────────────────────────┘
         ▲
         │ Bearer token verified
┌────────────────────────┐
│  Node/Express backend   │
│      `server/index.js`  │
│ (auxiliary microservice,│
│  not on main data path) │
└────────────────────────┘
```

## Component Responsibilities

| Component | Responsibility | File |
|-----------|----------------|------|
| App shell / router | Auth gating, onboarding gating, tab-based page switching, Supabase cloud sync orchestration | `src/App.tsx` |
| Zustand cycle store | Client-side source of truth for logs, settings, predictions, insights (persisted to localStorage) | `src/stores/cycleStore.ts` |
| Zustand UI store | Ephemeral UI state (active tab, modal flags) | `src/stores/uiStore.ts` |
| Cycle engine | Pure functions for cycle detection, prediction, phase calculation, insights | `src/services/CycleEngine.ts` |
| Supabase sync service | Upsert/fetch of user profile, cycle logs, imported cycles to/from Supabase | `src/services/SupabaseSyncService.ts` |
| Couple/pairing service | Pairing-code fetch, pair-with-code RPC, code regeneration (all codes DB-generated) | `src/services/coupleService.ts` |
| Storage service | Encrypted (PIN + AES-GCM) localStorage envelope, fallback to plain persistence | `src/services/StorageService.ts` |
| Supabase client factory | Builds a Supabase client that injects Clerk JWT per request | `src/services/supabaseClient.ts` |
| useSupabaseClient hook | Bridges Clerk `useAuth()` token retrieval into a memoized Supabase client | `src/hooks/useSupabaseClient.ts` |
| Export service | Data export (e.g., doctor report / CSV) | `src/services/ExportService.ts` |
| Backend microservice | Clerk token verification example API, deployed separately (Railway) | `server/index.js` |
| Supabase schema/migrations | Postgres schema, RLS policies, pairing triggers/RPCs | `supabase/*.sql` |

## Pattern Overview

**Overall:** Client-heavy SPA with "local-first, cloud-synced" state. Zustand store is the single source of truth in the browser; Supabase is treated as a sync target, not a request/response API server. There is no client-side router library usage for page navigation — page switching is done via a `activeTab` string in `uiStore` and a `switch` statement in `App.tsx` (react-router-dom is a dependency but navigation is currently tab-based, not route-based, aside from the Clerk `/sso-callback` path check).

**Key Characteristics:**
- Auth (Clerk) and data (Supabase) are decoupled: Clerk issues a JWT with a `supabase` template, exchanged per-request via `useSupabaseClient` to authenticate Supabase queries under RLS.
- Business/domain logic (cycle math) lives in pure, UI-free functions in `CycleEngine.ts`, deliberately testable in isolation.
- Sync is push-on-change: `useEffect` hooks in `App.tsx` watch `settings`/`logs` and fire `SupabaseSyncService` calls whenever they change, rather than using an explicit save action.
- Local persistence (`zustand/persist` + `StorageService`) allows the app to function offline/before sign-in; cloud data overwrites local on sign-in if `onboardingComplete` is true server-side.

## Layers

**Presentation (Pages):**
- Purpose: Top-level screens, one per tab/feature (Home, Calendar, LogEntry, Insights, Settings, Today, PhaseGuide, PartnerDashboard, Onboarding, Landing).
- Location: `src/pages/<PageName>/<PageName>.tsx` + co-located `.css`.
- Contains: Screen composition, reads from stores, calls services.
- Depends on: `src/components/*`, `src/stores/*`, `src/services/*`.
- Used by: `src/App.tsx` render switch.

**Presentation (Components):**
- Purpose: Reusable/composable UI pieces and modals.
- Location: `src/components/<ComponentName>/<ComponentName>.tsx`; low-level primitives in `src/components/ui/`.
- Contains: Presentational + some local-state logic (modals, forms).
- Depends on: `src/stores/*`, `src/services/*` (for pairing/export), `src/components/ui/*`.
- Used by: Pages and `App.tsx`.

**State (Stores):**
- Purpose: Central client state container.
- Location: `src/stores/cycleStore.ts` (domain data + settings + derived predictions/insights), `src/stores/uiStore.ts` (UI-only state).
- Contains: Zustand `create`/`persist` stores, action creators that call into `CycleEngine` to recompute derived state.
- Depends on: `src/services/CycleEngine.ts`.
- Used by: Pages, components, `App.tsx`.

**Domain/Services:**
- Purpose: Business logic and I/O boundary (Supabase, localStorage, export).
- Location: `src/services/*.ts`.
- Contains: Pure calculation (`CycleEngine.ts`), Supabase CRUD (`SupabaseSyncService.ts`, `coupleService.ts`), storage encryption (`StorageService.ts`), Supabase client construction (`supabaseClient.ts`).
- Depends on: `@supabase/supabase-js`, Web Crypto API, browser `localStorage`.
- Used by: Stores, `App.tsx`, components (pairing modal, doctor report modal).

**Auxiliary backend (separate deployable):**
- Purpose: Standalone Express microservice for Clerk-token-verified API calls, deployed independently (Railway) via `server/Dockerfile`.
- Location: `server/index.js`.
- Contains: `verifyAuth` middleware, `/health`, `/api/user/insights` example endpoint.
- Depends on: `@clerk/backend`.
- Used by: Not currently called from `src/` — appears to be a scaffold/example service, not wired into the main app's data flow.

**Data layer:**
- Purpose: Postgres schema, row-level security, pairing logic.
- Location: `supabase/schema.sql`, `supabase/migration.sql`, `supabase/20260804_pairing_rebuild.sql`, `supabase/20260807_rls_fix.sql`.
- Contains: Table definitions (`user_profiles`, cycle logs, imported cycles), RLS policies, `pair_with_code`/`regenerate_pairing_code` RPCs, `set_pairing_code` trigger.

## Data Flow

### Primary Request Path (sign-in → data hydration)

1. `main.tsx` wraps `App` in `ClerkProvider` (`src/main.tsx:23-29`).
2. `App()` reads Clerk `useUser()`/`isSignedIn` and a memoized Supabase client via `useSupabaseClient()` (`src/App.tsx:116-117`).
3. On `isSignedIn` transition, `SupabaseSyncService.fetchUserProfile` and `fetchCycleLogs`/`fetchImportedCycles` run in parallel; results hydrate `useCycleStore` and trigger `recalculate()` (`src/App.tsx:153-207`).
4. `recalculate()` (in `cycleStore.ts`) calls into `CycleEngine.ts` (`detectCycles`, `generatePrediction`, `getCurrentPhase`, `calculateInsights`) to derive cycles/prediction/phaseInfo/insights from raw logs.
5. Gated render: SSO callback → loading splash → signed-out Landing → onboarding → main app shell with `Header`/`BottomNav` and tab content (`src/App.tsx:257-326`).

### Outbound Sync Flow (local change → cloud)

1. User action in a page/component calls a `cycleStore` action (e.g., log a day, update settings).
2. `cycleStore` mutates state and persists to `localStorage` via `zustand/persist` (backed by `StorageService.ts` encryption where PIN is set).
3. `App.tsx` `useEffect`s watching `settings` and `logs` detect the change and call `SupabaseSyncService.syncUserProfile` / `syncCycleLog` per changed log entry (`src/App.tsx:209-223`).
4. Supabase applies the write under RLS policies scoped to the authenticated `user_id` from the Clerk-issued JWT.

**State Management:**
- Global state: two Zustand stores (`cycleStore`, `uiStore`), no React Context for domain data.
- `cycleStore` is persisted (`zustand/middleware` `persist` + `createJSONStorage`) so state survives reloads before cloud sync completes.
- Hydration flag `_hydrated` gates rendering until localStorage read completes or a 200ms timeout fallback fires (`src/App.tsx:142-151`).

## Key Abstractions

**CyclePhase / Prediction / PhaseInfo / CycleInsights:**
- Purpose: Typed domain model for menstrual cycle tracking (phases, predictions, day logs).
- Examples: `src/services/CycleEngine.ts`
- Pattern: Pure TypeScript types + pure functions, no side effects, designed for independent testability.

**UserRole ('primary' | 'partner' | null):**
- Purpose: Drives conditional rendering (primary vs. partner dashboard/tabs) throughout `App.tsx` and pages.
- Examples: `src/stores/cycleStore.ts`, `src/App.tsx:295-309`, `src/pages/PartnerDashboard/`

**Pairing code (DB-generated only):**
- Purpose: Couple linking mechanism; codes are never generated client-side, only via Supabase trigger/RPC.
- Examples: `src/services/coupleService.ts`, `supabase/20260804_pairing_rebuild.sql`

## Entry Points

**Web app bootstrap:**
- Location: `src/main.tsx`
- Triggers: Vite dev server / built bundle load (`index.html` root div).
- Responsibilities: Validate `VITE_CLERK_PUBLISHABLE_KEY` env var, mount `ClerkProvider` + `App`.

**App shell / gate controller:**
- Location: `src/App.tsx`
- Triggers: Every render after mount; reacts to Clerk auth state and store hydration.
- Responsibilities: Route between SSO callback, loading, landing, onboarding, and the primary/partner app content; owns Supabase sync `useEffect`s.

**Backend microservice entry:**
- Location: `server/index.js`
- Triggers: Standalone `node server/index.js` / Docker container start (`server/Dockerfile`), independent from the Vite app.
- Responsibilities: Expose `/health` and example authenticated `/api/user/insights` endpoint; verifies Clerk bearer tokens.

## Architectural Constraints

- **Threading:** Single-threaded browser SPA; no web workers observed. Backend is a standard single-process Node/Express server (`server/index.js`).
- **Global state:** Two Zustand singleton stores (`src/stores/cycleStore.ts`, `src/stores/uiStore.ts`) are module-level and shared across the whole app.
- **Circular imports:** None observed; dependency direction is consistently pages/components → stores → services → external SDKs.
- **Client/server split:** `server/` is a separate deployable (Railway, own `package.json`/`Dockerfile`) not imported by or coupled to the Vite build; it is not currently invoked anywhere in `src/`.
- **Auth-to-DB coupling:** Every Supabase call depends on a fresh Clerk JWT (`getToken({ template: 'supabase' })`); if the Clerk `supabase` JWT template is missing/misconfigured, `useSupabaseClient.ts` falls back to the default Clerk token, which may fail RLS checks.

## Anti-Patterns

### Effect-driven auto-sync without debouncing/batching

**What happens:** `App.tsx` has a `useEffect` that iterates `Object.entries(logs)` and calls `SupabaseSyncService.syncCycleLog` for every log entry whenever `logs` changes (`src/App.tsx:216-223`), and a separate effect syncs the whole profile whenever `settings` changes (`src/App.tsx:209-214`).
**Why it's wrong:** Every log mutation re-syncs all logs (not just the changed one), and every settings field change fires a full profile upsert; no debounce means rapid edits (e.g., typing PIN or dragging a slider) can trigger many redundant Supabase writes.
**Do this instead:** Track dirty/changed log dates explicitly (e.g., pass changed date from the store action) and debounce settings sync, syncing only the delta.

### Direct DOM style mutation for a settings toggle

**What happens:** `reduceMotion` setting is applied by directly calling `document.documentElement.style.setProperty` for four CSS custom properties inside a `useEffect` in `App.tsx` (`src/App.tsx:237-250`).
**Why it's wrong:** Bypasses the CSS/theme system (`src/styles/`) and couples global App logic to specific low-level CSS variable names, making it easy for the two to drift.
**Do this instead:** Toggle a `data-reduce-motion` attribute or class on `<html>`/`<body>` and let `src/styles/global.css` define the corresponding variable overrides declaratively.

## Error Handling

**Strategy:** Defensive/best-effort — most service calls swallow or log errors without surfacing them to the user (e.g., `SupabaseSyncService` and background sync effects in `App.tsx` do not display error UI). `coupleService.ts` functions throw or return `{ success: false, message }` objects for pairing flows, which are handled by the calling modal.

**Patterns:**
- Domain services (`coupleService.ts`) return typed result objects (`{ success, message }`) for user-facing flows.
- Sync services (`SupabaseSyncService.ts`) primarily used with `.then()/.finally()` in `App.tsx`; failures are not always surfaced (e.g., `syncCycleLog` calls in the logs effect have no `.catch`).
- Auth failures in `server/index.js` return structured JSON (`401` with `{ error }`).

## Cross-Cutting Concerns

**Logging:** `console.log`/`console.error` only (e.g., Clerk env check in `src/main.tsx:16-21`, token verification errors in `server/index.js`). No structured logging framework.
**Validation:** Minimal — mostly TypeScript types at compile time; Supabase RLS policies enforce data-level authorization server-side (`supabase/*.sql`).
**Authentication:** Clerk (`@clerk/react` on frontend, `@clerk/backend` on the auxiliary server) is the sole identity provider; Supabase RLS trusts the Clerk-issued JWT passed through `useSupabaseClient`.

---

*Architecture analysis: 2026-08-30*
