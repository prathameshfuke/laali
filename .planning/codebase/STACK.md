# Technology Stack

**Analysis Date:** 2026-08-30

## Languages

**Primary:**
- TypeScript (~6.0.2) - Frontend SPA (`src/`), strict-ish config via `tsconfig.app.json`
- JavaScript (ESM) - Backend microservice (`server/index.js`)

**Secondary:**
- SQL - Supabase schema and migrations (`supabase/*.sql`)

## Runtime

**Environment:**
- Node.js 20 (per `server/Dockerfile`: `node:20-alpine`)
- Browser (Vite-built SPA, ESM `"type": "module"` in `package.json`)

**Package Manager:**
- npm
- Lockfile: present at `package-lock.json` (root frontend). No separate lockfile found for `server/`.

## Frameworks

**Core:**
- React 19.2.8 - UI library (`react`, `react-dom`)
- React Router DOM 7.18.2 - Client-side routing (`react-router-dom`), used in `src/App.tsx`
- Zustand 5.0.14 - State management (`src/stores/cycleStore.ts`, `src/stores/uiStore.ts`), with `zustand/middleware` `persist` + `createJSONStorage` for localStorage persistence
- Framer Motion 12.43.0 - Animation

**Testing:**
- Not detected. No test runner, test config, or `*.test.*`/`*.spec.*` files found in the repo.

**Build/Dev:**
- Vite 8.2.0 - Dev server and bundler (`vite.config.ts`), React plugin via `@vitejs/plugin-react`
- TypeScript project references build (`tsc -b`) - `npm run build` runs `tsc -b && vite build`
- oxlint 1.75.0 - Linter (`npm run lint`), config at `.oxlintrc.json` with `react`, `typescript`, `oxc` plugins; enforces `react/rules-of-hooks` as error

## Key Dependencies

**Critical (frontend, `package.json`):**
- `@clerk/react` ^6.12.10 - Authentication UI/hooks (SSO, sign-in/sign-up, session)
- `@supabase/supabase-js` ^2.112.0 - Database client (PostgreSQL via Supabase), configured for Clerk JWT-based auth
- `zustand` ^5.0.14 - App state (cycle data, UI state)

**Backend (`server/package.json`):**
- `express` ^4.21.2 - HTTP server framework
- `@clerk/backend` ^1.24.1 - Server-side Clerk token verification (`verifyToken`)
- `cors` ^2.8.5 - CORS middleware
- `dotenv` ^16.4.7 - Env var loading

**Infrastructure:**
- `@types/node`, `@types/react`, `@types/react-dom` - Type definitions (devDependencies)

## Configuration

**Environment:**
- Frontend env vars loaded via Vite's `import.meta.env` (must be prefixed `VITE_`):
  - `VITE_CLERK_PUBLISHABLE_KEY` - required, app throws at startup in `src/main.tsx` if missing
  - `VITE_SUPABASE_URL` - falls back to placeholder if unset (`src/services/supabaseClient.ts`)
  - `VITE_SUPABASE_ANON_KEY` - falls back to placeholder if unset
- Backend env vars loaded via `dotenv` in `server/index.js`:
  - `CLERK_SECRET_KEY` - optional; if unset, auth middleware falls back to a mock user id (`mock_user_id`)
  - `PORT` - defaults to `8080`
- `.env.example` present at repo root documenting expected variable names (contents not read — treated as a forbidden/secret-adjacent file per policy).

**Build:**
- `vite.config.ts` - defines `@` path alias to `src/` (mirrored in `tsconfig.app.json` `paths`)
- `tsconfig.json` - root solution file referencing `tsconfig.app.json` (app code, `src/`) and `tsconfig.node.json` (Vite config)
- `tsconfig.app.json` - target `es2023`, `moduleResolution: bundler`, `jsx: react-jsx`, strict-ish lint options (`noUnusedLocals`, `noUnusedParameters`, `noFallthroughCasesInSwitch`)
- `vercel.json` - Vercel SPA config: `framework: vite`, `buildCommand: npm run build`, `outputDirectory: dist`, SPA rewrite of all routes to `/index.html`

## Platform Requirements

**Development:**
- Node.js (version implied by devDependency types `@types/node` ^24, though Docker runtime targets Node 20 for backend)
- npm for dependency installation
- Local `.env` file with Clerk publishable key and Supabase URL/anon key (frontend); `server/.env` with `CLERK_SECRET_KEY` (backend)

**Production:**
- Frontend: static SPA deployed to Vercel (`vercel.json`, `dist/` output)
- Backend: containerized Node.js/Express service (`server/Dockerfile`, Node 20 Alpine), intended for Railway deployment per code comments in `server/index.js` and `README.md` (README also mentions Render/Vercel Functions as alternative free backend hosting)
- Database: Supabase-hosted PostgreSQL (`supabase/schema.sql`, `supabase/migration.sql`, `supabase/20260804_pairing_rebuild.sql`, `supabase/20260807_rls_fix.sql`)

---

*Stack analysis: 2026-08-30*
