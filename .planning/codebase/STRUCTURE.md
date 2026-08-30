# Codebase Structure

**Analysis Date:** 2026-08-30

## Directory Layout

```
laali/
├── src/                    # Vite React SPA source
│   ├── App.tsx              # Root component: auth/onboarding gates, page switch, sync effects
│   ├── main.tsx              # App bootstrap: ClerkProvider mount
│   ├── pages/                # Top-level screens, one folder per page
│   ├── components/           # Reusable UI components & modals, one folder per component
│   │   └── ui/                 # Low-level design-system primitives (Button, Card, Toggle, BottomSheet)
│   ├── stores/                # Zustand global state (cycleStore, uiStore)
│   ├── services/               # Business logic + I/O (CycleEngine, Supabase, storage, export)
│   ├── hooks/                   # Custom React hooks (useSupabaseClient)
│   ├── styles/                   # Global CSS
│   └── assets/                    # Static assets bundled by Vite
├── server/                  # Standalone Express microservice (separate deploy, Railway)
│   ├── index.js               # Clerk-token-verified example API
│   ├── package.json            # Independent dependency set from root
│   └── Dockerfile              # Container build for this service
├── supabase/                # SQL schema, migrations, RLS policies
├── public/                  # Static files served as-is (favicon, mascot images)
├── assests/                 # Source design assets (note: misspelled directory name, not `assets/`)
├── scratch/                 # Ad hoc/scratch working files (not part of build)
├── .planning/                # GSD planning artifacts (this document lives here)
├── package.json              # Root app manifest (Vite, React, Clerk, Supabase, Zustand)
├── vite.config.ts            # Vite config; defines `@` → `src/` path alias
└── tsconfig*.json            # TypeScript project references (app/node split)
```

## Directory Purposes

**`src/pages/`:**
- Purpose: One top-level screen per user-facing tab or flow.
- Contains: `<PageName>/<PageName>.tsx` + `<PageName>.css` pairs.
- Key files: `src/pages/Home/Home.tsx`, `src/pages/Onboarding/Onboarding.tsx`, `src/pages/Today/Today.tsx`, `src/pages/PartnerDashboard/PartnerDashboard.tsx`.

**`src/components/`:**
- Purpose: Reusable UI building blocks and feature-specific modals shared across pages.
- Contains: `<ComponentName>/<ComponentName>.tsx` + `.css`; feature folders (`CouplePairing/`, `DoctorReport/`, `auth/`) group related pieces.
- Key files: `src/components/Header/Header.tsx`, `src/components/BottomNav/BottomNav.tsx`, `src/components/CycleRing/CycleRing.tsx`.

**`src/components/ui/`:**
- Purpose: Generic, app-agnostic design-system primitives.
- Contains: `Button.tsx`, `Card.tsx`, `Toggle.tsx`, `BottomSheet.tsx` (flat, not folder-per-component like the rest of `components/`).

**`src/stores/`:**
- Purpose: Global client state via Zustand.
- Contains: `cycleStore.ts` (domain data/settings/derived predictions, persisted), `uiStore.ts` (ephemeral UI state, not persisted).

**`src/services/`:**
- Purpose: Business logic and I/O boundaries, no React imports.
- Contains: `CycleEngine.ts` (pure cycle math), `SupabaseSyncService.ts` (cloud sync CRUD), `coupleService.ts` (pairing), `StorageService.ts` (encrypted localStorage), `supabaseClient.ts` (client factory), `ExportService.ts` (data export).

**`src/hooks/`:**
- Purpose: Custom React hooks bridging external SDKs into app state.
- Contains: `useSupabaseClient.ts` (Clerk token → authenticated Supabase client).

**`src/styles/`:**
- Purpose: Global CSS (design tokens, resets, shared classes) imported once in `main.tsx`.

**`server/`:**
- Purpose: Independently deployable Node/Express microservice, not part of the Vite build graph.
- Contains: `index.js` entry, its own `package.json`, `Dockerfile` for Railway deployment.

**`supabase/`:**
- Purpose: SQL source of truth for schema, RLS, and pairing logic, applied manually/via Supabase tooling (no migration runner detected in this repo).
- Contains: `schema.sql`, `migration.sql`, dated one-off migration files (`20260804_pairing_rebuild.sql`, `20260807_rls_fix.sql`).

**`public/`:**
- Purpose: Statically served files, unprocessed by Vite (referenced by absolute path, e.g., `/logo.png` in `src/App.tsx:106`).
- Contains: `mascot/` image assets.

**`assests/`:**
- Purpose: Source/original design assets (note the misspelling — differs from `src/assets/` and `public/`).
- Contains: `mascot/` subfolder.

**`scratch/`:**
- Purpose: Working/temporary files outside the build; not imported by app code.

## Key File Locations

**Entry Points:**
- `src/main.tsx`: React root render, ClerkProvider setup.
- `src/App.tsx`: Root component — auth/onboarding gates and page routing.
- `server/index.js`: Standalone backend microservice entry.

**Configuration:**
- `vite.config.ts`: Build config, `@` alias to `src/`.
- `tsconfig.json` / `tsconfig.app.json` / `tsconfig.node.json`: TypeScript project references.
- `.env` (not committed): `VITE_CLERK_PUBLISHABLE_KEY` and Supabase env vars consumed via `import.meta.env`.

**Core Logic:**
- `src/services/CycleEngine.ts`: Cycle prediction/phase/insight algorithms.
- `src/stores/cycleStore.ts`: Central domain state.
- `src/services/SupabaseSyncService.ts`: Cloud persistence.
- `src/services/coupleService.ts`: Partner pairing flow.

**Testing:**
- No test runner, test config, or test files detected anywhere in the repository (`*.test.*`/`*.spec.*` not present, no Jest/Vitest config).

## Naming Conventions

**Files:**
- Components/pages: PascalCase matching the exported component and containing folder, e.g., `src/pages/Insights/Insights.tsx`, `src/components/DoctorReport/DoctorReportModal.tsx`.
- Each component/page has a co-located same-named `.css` file (e.g., `Home.tsx` + `Home.css`).
- Services: PascalCase for larger service modules (`CycleEngine.ts`, `SupabaseSyncService.ts`, `StorageService.ts`, `ExportService.ts`), camelCase for smaller/utility-style ones (`coupleService.ts`, `supabaseClient.ts`).
- Stores/hooks: camelCase (`cycleStore.ts`, `uiStore.ts`, `useSupabaseClient.ts`).

**Directories:**
- One directory per component/page, PascalCase, matching the primary file inside it: `src/components/<Name>/<Name>.tsx`.
- Exception: `src/components/ui/` is flat (lowercase folder, no per-component subfolders) and `src/components/auth/` is lowercase (contains `LaaliAuthModal.tsx`, `LaaliUserMenu.tsx`).

## Where to Add New Code

**New Feature (new screen/tab):**
- Primary code: `src/pages/<NewPage>/<NewPage>.tsx` + `<NewPage>.css`.
- Register it: add a case to the relevant `switch` in `src/App.tsx` (`PrimaryAppContent` or `PartnerAppContent`) and a tab entry wherever `BottomNav` defines tabs (`src/components/BottomNav/BottomNav.tsx`).
- Tests: none exist yet; if adding, colocate as `<NewPage>.test.tsx` next to the page (no established pattern to follow).

**New Component:**
- Implementation: `src/components/<NewComponent>/<NewComponent>.tsx` + `.css`, following the folder-per-component pattern.
- Generic/reusable primitive: place flat in `src/components/ui/` instead.

**New domain/service logic:**
- Pure calculation: add to `src/services/CycleEngine.ts` or a new pure module in `src/services/` if unrelated to cycle math.
- Supabase I/O: extend `SupabaseSyncService.ts` (profile/logs) or `coupleService.ts` (pairing-specific), keeping the Supabase client passed in as a parameter (not imported globally) to match existing signatures.

**New global state:**
- Add fields/actions to `src/stores/cycleStore.ts` for persisted domain data, or `src/stores/uiStore.ts` for ephemeral UI flags.

**Utilities:**
- No dedicated `utils/` directory exists; small helpers currently live inside the relevant service file (e.g., `today()` in `CycleEngine.ts`). Follow this pattern unless a shared need across many services arises, in which case create `src/services/utils.ts`.

**Schema/DB changes:**
- Add a new dated migration file to `supabase/` (matching existing `YYYYMMDD_description.sql` naming) rather than editing `schema.sql` in place.

## Special Directories

**`public/`:**
- Purpose: Static assets served verbatim at the site root.
- Generated: No.
- Committed: Yes.

**`assests/`:**
- Purpose: Source design assets (pre-processed originals), separate from both `src/assets/` (bundled) and `public/` (served as-is).
- Generated: No.
- Committed: Yes.

**`scratch/`:**
- Purpose: Temporary/working files, not referenced by the build.
- Generated: No (manually created working files).
- Committed: Check `.gitignore` before adding sensitive content here.

**`.claude/worktrees/`:**
- Purpose: Isolated git worktrees for parallel agent sessions (not application code).
- Generated: Yes, by the agent tooling.
- Committed: No (worktree-local).

**`supabase/`:**
- Purpose: SQL source of truth, not a generated Supabase CLI project structure (no `supabase/functions/` or `config.toml` observed).
- Generated: No.
- Committed: Yes.

---

*Structure analysis: 2026-08-30*
