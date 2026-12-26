<img src="docs/images/hero.jpg" alt="The Laali logo and the words 'Your cycle, understood', with the Laali mascot inside a ring of cycle phase colours" width="100%">

# Laali

Laali is a period tracker that gives you a next-period date with an honest range, and lets one partner see your phase without seeing your logs.

**Try it:** [laalii.vercel.app](https://laalii.vercel.app/)

## What it does

- Log periods, flow, symptoms, moods, notes and basal temperature each day.
- See your current cycle phase, cycle day and what that phase often feels like.
- Follow the whole cycle on a ring and a calendar.
- Read insights charts for your cycle lengths.
- Ask Laali questions about your cycle in a chat.
- Print a doctor report, or export your data as CSV or JSON.
- Import past periods during onboarding, so predictions start sooner.
- Install it to your home screen. The app shell loads offline.

<img src="docs/images/phases.jpg" alt="The Laali mascot in four poses: menstrual phase with the caption 'Warmth and rest', follicular with 'Energy returns', ovulation with 'Feeling the lift', and luteal with 'Slow it down'" width="100%">

## How predictions work

The prediction code lives in `src/services/CycleEngine.ts`. In short:

1. Implausible cycle lengths are dropped, so one missed or extra log does not skew the average.
2. Recent cycles count for more than older ones, so the estimate follows gradual change.
3. Your onboarding estimate is blended in. It matters most when you have only a few cycles.
4. If you log basal temperature, the length of your luteal phase is estimated from the temperature shift. That moves the predicted ovulation and fertile window.
5. A small trained model nudges the estimate. The server runs boosted trees (`api/predict.py`); if it cannot be reached, a ridge model does the same job on your device. Both learned from 1,665 cycles logged by 159 women.
6. The result is a date and an 80% range.

The honest part: the trained model helps only a little. On women it had not seen, the ridge model's mean error was 2.14 days, against 2.16 without it. Treat the range as the useful part of the forecast.

<img src="docs/images/prediction.jpg" alt="Five logged cycles of 29, 28, 58 (ignored, shown hatched because of a missed entry), 30 and 29 days, next to a ring that reads 29 days, give or take 1" width="100%">

## Sharing with a partner

- You create a pairing code in Settings, and your partner enters it on their own account.
- Your partner sees a small snapshot: your name, current phase and cycle day, next expected period, what you need today, and your recent cycle lengths.
- Today's moods and symptoms are shared only if you turn on "Also share how I feel today".
- They never see your daily logs or notes.
- You can turn sharing off, or disconnect, at any time.

<img src="docs/images/partner.jpg" alt="Two columns: 'Stays with you' lists daily logs, notes, flow and temperature; 'Your partner sees' lists phase and cycle day, next expected period, what you need today, and how you feel if you turn it on" width="100%">

## Privacy

- Your data is stored in Supabase. Row Level Security limits your logs to your own account. A paired partner can read only your profile row, which holds the shared snapshot.
- A copy also stays on the device.
- The prediction function receives your recent cycle lengths as numbers only. It stores nothing.
- Ask Laali sends your chat messages to Groq, together with your phase and cycle day. Messages about urgent symptoms, self-harm or medicines get fixed replies and never reach the model.
- Partner ideas are written by Groq from your phase, the days until your next period, and the date. No names, logs or IDs are sent.
- Laali does not use end-to-end encryption.
- Settings can export all your data as JSON or CSV. "Delete All Data" clears the device and deletes your logs, imported cycles and profile from the cloud.

Laali is not a medical device, and its predictions must not be used as contraception.

## Architecture

```mermaid
flowchart LR
  user["You, in the browser or installed app"] --> app["React app on Vercel"]
  app -->|sign in| clerk["Clerk"]
  app -->|"rows protected by RLS on the Clerk sub"| db[("Supabase Postgres")]
  app -->|"cycle lengths only"| predict["api/predict.py"]
  app -->|"chat, with phase and cycle day"| ask["api/ask.py"]
  app -->|"partner ideas, phase and dates only"| ideas["api/ideas.py"]
  ask --> groq["Groq"]
  ideas --> groq
  app -.->|"fallback if unreachable"| device["Ridge model on the device"]
  server["server/ Express, optional"] -.->|"verifies Clerk tokens"| clerk
```

| Layer | Technology |
| --- | --- |
| Interface | React 19, TypeScript, Vite, Framer Motion, Zustand, React Router |
| App shell | Installable PWA: web manifest and service worker (`public/sw.js`) |
| Sign-in | Clerk (`@clerk/react`) |
| Data | Supabase PostgreSQL with Row Level Security keyed to the Clerk `sub` claim |
| Functions | Python on Vercel in `api/`, standard library only, with Groq for chat and partner ideas |
| Optional service | Node.js and Express with `@clerk/backend`, in `server/` |
| Hosting | Vercel for the app and the functions |

## Run it locally

You need Node.js, npm, a Clerk application and a Supabase project. Python 3 is needed for the checks.

```bash
npm install
```

Create `.env` in the project root, using the values from `.env.example`:

```env
VITE_CLERK_PUBLISHABLE_KEY=pk_test_your_key
VITE_SUPABASE_URL=https://your-project.supabase.co
VITE_SUPABASE_ANON_KEY=your_anon_key
```

Start the app:

```bash
npm run dev
```

`npm run dev` serves only the Vite frontend. The `/api` functions need Vercel, so run `vercel dev` to test Ask Laali, partner ideas and predictions. Set `GROQ_API_KEY` for `api/ask.py` and `api/ideas.py`. Without it, Ask Laali cannot answer, and partner ideas fall back to the built-in set.

The optional backend in `server/` needs `CLERK_SECRET_KEY` and refuses to start without it. The web app does not call it. Copy the variable names from `server/index.js` and use your own values.

## Database setup

For a new Supabase database:

1. Open the SQL editor in your Supabase dashboard.
2. Run [`supabase/fresh_setup.sql`](supabase/fresh_setup.sql) once. It creates the Laali tables, the RLS policies and the sharing tables.
3. Under **Authentication**, open **Third Party Auth**, and enable **Clerk**.

## Deploy

1. Import the repository into Vercel. The build command is `npm run build` and the output directory is `dist`.
2. Add these environment variables: `VITE_CLERK_PUBLISHABLE_KEY`, `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`, and `GROQ_API_KEY`.
3. Deploy. `vercel.json` rewrites all routes to the single-page app, and the functions in `api/` deploy with it.

## Checks

```bash
npm run check          # cycle engine checks (scripts/check-cycle-engine.ts)
npm run lint           # oxlint
npm run build          # type check and production build
python3 scripts/check_ask.py   # Ask Laali guardrails
```

## Project layout

```text
laali/
├── api/        # Python functions: predict, ask (Groq chat), ideas (Groq)
├── server/     # Optional Express service that verifies Clerk tokens
├── src/
│   ├── components/   # UI pieces: cycle ring, Ask Laali, doctor report, pairing
│   ├── pages/        # Today, Calendar, Insights, Settings, Onboarding, partner view
│   ├── services/     # CycleEngine, Supabase client, sync, export
│   ├── stores/       # Zustand stores
│   └── styles/       # Design tokens and animations
├── supabase/   # Database setup and migrations
├── scripts/    # Model training, export and checks
├── public/     # Icons, manifest, service worker, mascot art
└── docs/       # README images
```

---

Made with care for personal health privacy. All rights reserved.
