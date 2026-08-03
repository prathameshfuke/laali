# Laali Web Companion

> A private, elegant cycle tracking companion web app. Beautiful tracking, smart predictions, and total privacy.

---

## Tech Stack & Architecture

- **Frontend**: React 19, TypeScript, Vite, Framer Motion, Zustand
- **Authentication**: Clerk (`@clerk/react`) with native OAuth & Email/Password
- **Database & Security**: Supabase PostgreSQL with Row Level Security (RLS) policies mapping to Clerk JWT `sub` claims
- **Backend Service**: Node.js, Express microservice for Railway deployment (`@clerk/backend`)
- **Hosting**: Vercel (Frontend SPA) + Render / Vercel Functions (Free Backend) + Supabase (Database)

---

## Features

- **Auth-Gated Security**: Complete access control powered by Clerk. Unauthenticated users land on a beautifully crafted product landing page.
- **Guided Onboarding**: Smooth step-by-step setup for new users (cycle defaults & past period history import).
- **Cycle Engine & Ring**: Real-time phase determination, fertile window calculations, and prediction confidence metrics.
- **Clinical Summary Report**: Exportable Doctor Report with symptom frequency breakdowns, CSV/JSON data export, and clean PDF print layout.
- **Privacy-First Architecture**: End-to-end user isolation backed by Supabase Row Level Security (RLS).

---

## Project Structure

```text
laali/
├── src/
│   ├── components/       # Branded UI components, Header, Auth Modal, Doctor Report
│   ├── pages/            # Landing, Home, Calendar, LogEntry, Insights, Settings, Onboarding
│   ├── services/         # CycleEngine calculations, Supabase client, ExportService
│   ├── stores/           # Zustand cycleStore & uiStore
│   └── styles/           # Design system tokens, global styles, animations
├── server/               # Node.js/Express Railway backend service
├── supabase/             # SQL migration files & RLS policies
├── public/               # Logos, icons, and assets
├── vercel.json           # Vercel SPA routing configuration
└── package.json          # Dependencies & scripts
```

---

## Quick Start (Local Development)

### 1. Clone & Install Dependencies

```bash
# Install frontend dependencies
npm install

# Install backend dependencies (optional for backend development)
cd server && npm install && cd ..
```

### 2. Configure Environment Variables

Create `.env` in the project root:

```env
# Frontend (Vite)
VITE_CLERK_PUBLISHABLE_KEY=pk_test_...
VITE_SUPABASE_URL=https://your-project.supabase.co
VITE_SUPABASE_ANON_KEY=eyJ...
```

Create `server/.env` for backend testing:

```env
# Backend (Express / Railway)
CLERK_SECRET_KEY=sk_test_...
PORT=8080
```

> *Note: Never commit `.env` files to source control. Refer to `.env.example` for templates.*

### 3. Run Development Server

```bash
npm run dev
```

Open `http://localhost:5173` in your browser.

---

## Database Setup (Supabase)

1. Open your Supabase Dashboard → **SQL Editor**.
2. Run the SQL script from [`supabase/migration.sql`](./supabase/migration.sql) to create `user_profiles`, `cycle_entries`, and `cycle_periods` tables with RLS policies.
3. In Supabase Dashboard → **Authentication** → **Third Party Auth**, enable **Clerk** and add your Clerk domain (`https://<your-clerk-domain>.clerk.accounts.dev`).

---

## Deployment Guide

### Deploy Frontend to Vercel
1. Import repository to Vercel.
2. Set Environment Variables:
   - `VITE_CLERK_PUBLISHABLE_KEY`
   - `VITE_SUPABASE_URL`
   - `VITE_SUPABASE_ANON_KEY`
3. Deploy.

### Deploy Backend to Render (100% Free)
1. Create a free account on [render.com](https://render.com).
2. Click **New Web Service** connected to your repository.
3. Set Root Directory to `server`.
4. Add Environment Variables:
   - `CLERK_SECRET_KEY`
   - `SUPABASE_URL`
   - `SUPABASE_SERVICE_ROLE_KEY`
5. Deploy! Render builds and hosts your Node.js backend on their free tier.

---

## License

Made with care for personal health privacy. All rights reserved.
