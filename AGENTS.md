# RoamNaija Stays (naijastays)

A Vite + React + TypeScript single-page app for a Nigeria-focused short-stay rental marketplace. Supabase is the backend (auth, Postgres, RLS).

## Cursor Cloud specific instructions

- Stack: Vite 5 + React 18 + TypeScript, `react-router-dom`, `@supabase/supabase-js`. Plain CSS in `src/index.css` (no Tailwind). Package manager: npm (`package-lock.json`).
- Scripts (see `package.json`): `npm run dev` (Vite dev server, default port 5173), `npm run build` (`tsc && vite build`, doubles as the typecheck), `npm run preview` (serve built output). There is no lint script and no ESLint config.
- Backend is a hosted Supabase project; credentials live in `.env` (`VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`). The `.env` is committed, so the app talks to the live Supabase instance out of the box — no local DB needed. The hosted DB already contains seed data (e.g. an approved property), so the Home page renders featured listings without any local migration step.
- `supabase/migrations/*.sql` document the schema but are NOT applied locally; they target the hosted project.
- To verify the app, run `npm run dev` and load `http://localhost:5173/`. Core flows depend on Supabase reads/writes and require outbound network access to `*.supabase.co`.
