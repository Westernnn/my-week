# My week

A small personal weekly schedule app: a live "Now" screen with a countdown, a timeline you can
drag and a route map, and a Week view that shows where your hours go.
It runs in the browser and can be added to a phone's home screen.

## Accounts and sync
Sign in with email and password to keep your schedule in sync on all your devices. Accounts and data are
stored in Supabase (`src/cloud.ts`): one row per account in a `schedules` table, protected by Row Level Security
so each account can only read and write its own row. A copy is kept on each device, so the app opens instantly
and works offline; changes sync when the connection is back. You can also use the app without an account
(data stays on that device only).

## It starts empty
The app contains no schedule. On first open it shows a start screen where you paste your week as text
(JSON in the app's format). The start screen has a **Copy AI prompt** button: paste that prompt into an AI
assistant, describe your week, and paste its answer back. The format itself is in `src/format.ts`.

Later you can change your schedule with
**Week → Schedule and account**: **Edit as text**, **Add block**, **Export** a backup file, or **Reset** to start empty again.

On iPhone: add the site to the Home Screen first and paste your schedule inside the home-screen app,
because Safari and home-screen apps keep separate storage.

## Develop
```
npm install
npm run dev        # http://localhost:5173
npm run build:pages
```
Pushing to `main` deploys to GitHub Pages through `.github/workflows/deploy.yml`.

Map tiles are from OpenStreetMap; road routes come from the public OSRM demo server.
