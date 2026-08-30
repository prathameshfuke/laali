# External Integrations

**Analysis Date:** 2026-08-30

## APIs & External Services

**Authentication:**
- Clerk - Full authentication (email/password + OAuth/SSO), session management
  - SDK/Client (frontend): `@clerk/react` — wired in `src/main.tsx` via `<ClerkProvider publishableKey={PUBLISHABLE_KEY}>`
  - SDK/Client (backend): `@clerk/backend` — `createClerkClient` + `verifyToken` in `server/index.js`
  - Auth (frontend): `VITE_CLERK_PUBLISHABLE_KEY` env var
  - Auth (backend): `CLERK_SECRET_KEY` env var
  - Custom SSO handling: `src/App.tsx` special-cases the `/sso-callback` route (see "Gate 0" comment) to always render Clerk's SSO callback handler; `src/components/auth/LaaliAuthModal.tsx` calls `authenticateWithRedirect({ redirectUrl: '/sso-callback', ... })` with fallbacks across `clerk`, `signIn`, and `clerk.client.signIn` objects

**Database (as a service):**
- Supabase (PostgreSQL) - primary application data store
  - SDK/Client: `@supabase/supabase-js`, wrapped in `src/services/supabaseClient.ts` (`createClerkSupabaseClient`)
  - Auth: Native Supabase "Third-Party Auth" integration with Clerk — every Supabase request injects the Clerk session JWT as `Authorization: Bearer <token>` via a custom `fetch` override; RLS policies check `user_id = (auth.jwt() ->> 'sub')` (see `supabase/schema.sql`)
  - Env vars: `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`

## Data Storage

**Databases:**
- Supabase PostgreSQL
  - Connection: `VITE_SUPABASE_URL` + `VITE_SUPABASE_ANON_KEY`
  - Client: `@supabase/supabase-js`, custom wrapper at `src/services/supabaseClient.ts`
  - Auth hook: `src/hooks/useSupabaseClient.ts` — pulls Clerk `getToken({ template: 'supabase' })` (falls back to default `getToken()` if no template configured), memoizes an authenticated Supabase client
  - Sync layer: `src/services/SupabaseSyncService.ts` (278 lines) — handles cloud persistence/sync of cycle data
  - Pairing logic: `src/services/coupleService.ts` (82 lines) — partner/couple linking, likely reads/writes `sharing_code`/`partner_id` fields
  - Schema/migrations: `supabase/schema.sql` (base schema — `user_profiles`, `cycle_logs` tables with RLS), `supabase/migration.sql`, `supabase/20260804_pairing_rebuild.sql`, `supabase/20260807_rls_fix.sql`

**File Storage:**
- Local filesystem only, via browser storage — `src/services/StorageService.ts` (190 lines) handles local persistence (likely localStorage-based, alongside Zustand's `persist` middleware in `src/stores/cycleStore.ts`)
- No cloud file/blob storage service detected (no S3, Supabase Storage, Cloudinary, etc.)

**Caching:**
- None detected (no Redis, no CDN-level caching config beyond Vercel defaults)

## Authentication & Identity

**Auth Provider:**
- Clerk (`@clerk/react` frontend, `@clerk/backend` backend)
  - Implementation: Frontend uses `ClerkProvider` + hooks (`useAuth`) for session/token; custom auth modal at `src/components/auth/LaaliAuthModal.tsx` and user menu at `src/components/auth/LaaliUserMenu.tsx`
  - Token bridging: Clerk JWT (with `supabase` JWT template, if configured in Clerk dashboard) is passed to Supabase for RLS enforcement — no separate Supabase Auth user accounts are used
  - Backend token verification: `server/index.js` `verifyAuth` middleware validates `Authorization: Bearer <token>` via `clerkClient.verifyToken()`; falls back to an unauthenticated mock user (`mock_user_id`) if `CLERK_SECRET_KEY` is not set — a permissive fallback developers should be aware of for production deployments

## Monitoring & Observability

**Error Tracking:**
- None detected (no Sentry, Bugsnag, or similar SDK in dependencies)

**Logs:**
- Console-based only — e.g. `console.log`/`console.warn`/`console.error` calls (`src/main.tsx` logs Clerk env/key info at startup including partial key value; `server/index.js` logs token verification errors to console)

## CI/CD & Deployment

**Hosting:**
- Frontend: Vercel (static SPA) — `vercel.json` configures `framework: vite`, build via `npm run build`, output `dist/`, and SPA catch-all rewrite to `/index.html`
- Backend: Containerized Node/Express service, `server/Dockerfile` (Node 20 Alpine) — intended for Railway per in-code comments in `server/index.js` ("Railway Deployment"); README also mentions Render/Vercel Functions as alternative
- Database: Supabase-hosted (managed PostgreSQL)

**CI Pipeline:**
- None detected — no `.github/workflows/`, no other CI config found

## Environment Configuration

**Required env vars:**
- Frontend (Vite, root `.env`): `VITE_CLERK_PUBLISHABLE_KEY` (required, hard fails at boot), `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY` (both optional with placeholder fallbacks)
- Backend (`server/.env`): `CLERK_SECRET_KEY` (optional but effectively required for real auth verification), `PORT` (defaults to `8080`)

**Secrets location:**
- `.env` (frontend, gitignored) and `server/.env` (backend, gitignored) — templated by `.env.example` at repo root (contents not read per security policy, existence only noted)

## Webhooks & Callbacks

**Incoming:**
- None detected — no webhook endpoint routes found in `server/index.js` (only `/health` and `/api/user/insights`); no Clerk or Supabase webhook handlers present

**Outgoing:**
- None detected

---

*Integration audit: 2026-08-30*
