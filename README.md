# FITTRACK — Personal Fitness Tracker & Smart Workout Planner

A fully working fitness web app: personalised workout generation, set-by-set workout logging with a rest timer, a 150+ exercise library, equipment-aware programming, progress charts, body measurements, progress photos, nutrition tracking and progressive-overload recommendations.

Built with **React 18 + TypeScript + Vite + Tailwind CSS + Recharts + Lucide**, with an optional **Supabase (PostgreSQL + Auth + Storage)** backend.

---

## Quick start

```bash
npm install
npm run dev        # http://localhost:5173
npm run build      # type-check + production build into dist/
```

With no configuration the app runs in **local mode**: everything works and is saved privately in the browser (localStorage, with progress photos in IndexedDB). To get real accounts, login, password recovery and cloud sync, connect Supabase (below).

## Features

| Area | What it does |
|---|---|
| **Onboarding** | 6-step wizard: personal info (validated), goal, experience, days/week, session length, location, equipment presets, limitations. Shows BMI (with disclaimer), weight-to-target, estimated maintenance calories and protein before generating a plan. |
| **Smart workout generator** | Chooses a split for your experience *and* schedule (Full Body, Upper/Lower, PPL, PPL+UL hybrid, Arnold, Bro). Beginners never get advanced splits and are capped at 4 lifting days (extra days become light conditioning). Fills movement-pattern slots (squat, hinge, push, pull…) only with exercises your equipment supports and your limitations allow, sets reps/rest by goal, trims volume to fit your session length, schedules rest days, and adds warm-up/cool-down. |
| **Plan editing** | Generate new routine, regenerate a single day, replace exercises (ranked alternatives), edit sets/reps/rest/notes, reorder, add library or custom exercises, add/move/rename/remove days, change split, reset schedule. Auto-saved. |
| **Equipment** | 23 items in 5 categories with quantities and notes. Owning **one** dumbbell unlocks single-arm/goblet/single-leg work and excludes exercises needing a pair. Detects plan exercises you can no longer do and offers auto-replace or regenerate. |
| **Exercise library** | 152 exercises across 13 categories, each with muscles, equipment, difficulty, step-by-step instructions, sets/reps guidance, common mistakes and alternatives, plus a front/back anatomy illustration highlighting target muscles. Search, filters (muscle, equipment, difficulty, type), favourites, custom exercises. |
| **Workout tracker** | Live session timer, set table with previous performance, weight/reps entry, complete/undo sets, add/remove sets, skip, replace, add exercises, report pain, rest timer (start/pause/±15s/reset, auto-start, sound + vibration). Survives page reloads. Post-workout feedback → summary with duration, sets, reps, volume, new PRs and an **estimated** calorie figure. |
| **Smart progression** | Per exercise: increase load when the top of the rep range is hit on all sets, add reps when within range, add a set / harder variation for bodyweight, hold or deload (~10%) when the range is missed repeatedly, rest-time advice when reps fall off. **Never** progresses after reported pain, poor recovery or a session marked too hard. |
| **Progress** | Week / Month / 3M / 6M / Year ranges; workouts, sets, volume and minutes charts; body-weight trend and log; strength chart (Epley e1RM or reps) per exercise; personal-records table with trend; weekly streaks; workout history with details and delete. |
| **Body measurements** | 10 measurements by date, edit/delete, history table, per-measurement charts, private progress photos (compressed client-side). |
| **Nutrition** | Goal-based estimated targets (Mifflin–St Jeor × activity), fully customisable; food log by meal with quick re-add; calorie ring, macro bars, water tracker; 7-day chart; educational notes with a clear "not medical advice" disclaimer. |
| **Dashboard** | Greeting, date, goal, current/target weight, weekly workouts, streak, total volume, weekly completion ring, today's workout with Start button (or rest-day options), recovery reminder, upcoming workout, tip of the day, weight chart, recent PRs, weekly activity, body overview. Updates live. |
| **Settings** | Edit profile (offers plan regeneration when training-relevant fields change), dark/light theme, rest-timer preferences, JSON export/import, delete all data, logout. |

## Connecting Supabase

1. Create a project at [supabase.com](https://supabase.com).
2. In **SQL Editor**, run `supabase/schema.sql`, then `supabase/seed.sql` (equipment catalogue + 152 exercises). Both are idempotent and can be re-run.
3. In **Authentication → URL Configuration**, set *Site URL* to your app URL and add `<your-url>/reset-password` to *Redirect URLs* (needed for password recovery emails).
4. Copy `.env.example` to `.env` and fill in **Project URL** and **anon public key** (Project Settings → API):
   ```
   VITE_SUPABASE_URL=https://xxxx.supabase.co
   VITE_SUPABASE_ANON_KEY=eyJ...
   ```
5. Restart `npm run dev`. The app now shows sign-up / sign-in / forgot-password screens and syncs to the database.

**Security:** the anon key is designed to be public; all protection comes from Row Level Security. Every user-owned table has an "owner only" policy (`user_id = auth.uid()`), child rows (plan days, plan exercises, session exercises, sets) can only be attached to parents you own, and the `progress-photos` storage bucket is private with per-user folder policies. **Never** put the `service_role` key in the frontend or `.env` of this app.

### Database tables

`users`, `user_profiles`, `equipment`, `user_equipment`, `exercises` (built-in rows have `user_id = null`; custom ones belong to a user), `workout_plans → workout_days → workout_exercises`, `workout_sessions → session_exercises → exercise_sets`, `body_measurements`, `weight_history`, `nutrition_logs`, `water_logs`, `personal_records`, `favourite_exercises`, `progress_photos`.

The client keeps an in-memory copy of your data and syncs changes with a debounced diff (upserts parents first, deletes children first), so the UI stays instant.

## Project structure

```
src/
  App.tsx                 auth gate → onboarding → routed app
  types.ts                domain model
  data/                   exercise library, equipment catalogue, tips
  lib/
    generator.ts          split selection, slot filling, prescriptions, duration fitting
    progression.ts        progressive-overload recommendations
    stats.ts              volume, PRs, streaks, chart series, recovery reminders
    calculations.ts       BMI, BMR/TDEE, protein & macro targets, e1RM, calorie estimate
    exerciseDb.ts         lookups, limitation filtering, alternatives
    repository.ts         local + Supabase repositories (normalized-table sync)
    supabase.ts, idb.ts
  store/                  auth, data (debounced persistence), toasts
  components/             UI kit, layout, charts, body-map illustration, shared views
  pages/                  Dashboard, Plan, Workout, Library, Equipment, Progress,
                          Measurements, Nutrition, Settings, Auth, Onboarding
supabase/                 schema.sql (tables + RLS + storage), seed.sql (generated)
scripts/generate-seed.ts  regenerates seed.sql from src/data (npm run seed:sql)
```

## Health & safety notes

BMI is shown only as a general screening number with a disclaimer and is never used to set workout difficulty. Limitations filter exercises out; the app does not diagnose conditions or prescribe rehabilitation. Calorie, macro and calories-burned figures are labelled as estimates.

## Deploying as a website

FITTRACK is a static single-page app — `npm run build` produces `dist/`, which any static host can serve. Routes like `/plan` must fall back to `index.html`; the included configs handle this.

- **Vercel:** import the GitHub repo at vercel.com/new — `vercel.json` sets the build and SPA rewrites. Click Deploy.
- **Netlify:** "Add new site → Import from Git" — `netlify.toml` sets the build and redirects.
- **Supabase (optional):** add `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` as environment variables in the host's project settings, redeploy, and add your live URL (plus `/reset-password`) to Supabase → Authentication → URL Configuration.

Without the Supabase variables the live site runs in local mode: each visitor's data stays in their own browser.

## Install as an app (PWA)

FITTRACK is an installable Progressive Web App. Once it's deployed over HTTPS (Netlify/Vercel):

- **Android / Chrome / Edge:** open the site, then tap **Install** in Settings → *Install app*, or use the browser menu → *Install app* / *Add to Home screen*.
- **iPhone / iPad:** open the site in **Safari**, tap **Share**, then **Add to Home Screen**.

The installed app opens full-screen with its own icon and works offline. Workouts are logged locally and sync to Supabase once you're back online (in cloud mode). When a new version is deployed, a "New version available — Reload" banner appears.

The service worker caches only the app's own files and Google Fonts. Supabase API, auth and storage requests are never cached. The icons are in `public/`, and the manifest and caching rules are in `vite.config.ts`.

## Exercise photos

124 of the 152 exercises show start and end position photos, which alternate like a slow animation. The photos come from [free-exercise-db](https://github.com/yuhonas/free-exercise-db), which is released into the public domain under the Unlicense. They are stored as compressed WebP files in `public/exercises/`, and `src/data/exerciseImages.ts` maps each exercise to its photos. Some exercises show a close variation, and those are labelled "Similar variation shown". Exercises without a photo show the muscle map. Photos are cached for offline use as they're viewed.

## Staying signed in and offline use

- **Sign-in:** you sign in once per device and stay signed in. If the sign-in can't be renewed because the device is offline or on a weak connection, the app keeps you signed in and renews it once the connection returns. You only see the login screen if the sign-in is truly invalid, for example after a password change. **Log out** now signs out only the device you're using.
- **Offline (cloud mode):** a copy of your data is kept on the device. The app opens from it straight away, syncs in the background, and shows "Offline — will sync when back online" when the server can't be reached. When it reconnects, the app uploads only the changes made on that device, so changes made on your other devices are kept.
- **Storage:** the app asks the browser to keep its stored data, so the browser doesn't clear it when space runs low. On iPhone, add FITTRACK to the home screen, because Safari can clear a website's saved data after 7 days without a visit, but not data for a home-screen app.
- **Supabase settings:** for sessions that never expire, keep *Authentication → Sessions → Time-box user sessions* and *Inactivity timeout* turned off. They're off by default.

## Rugby training

The **Rugby** page has a separate 4-session weekly programme for each position: **Forwards**, **Scrum-half** and **Backline**. It mixes rugby drills, with and without a ball, with gym lifts chosen for that position. You can start any session straight away or use the whole programme as your weekly plan. Gym lifts your equipment can't support are swapped automatically. Drills that need a ball are flagged until you add a **Rugby ball** in Equipment.

Rugby drill pictures:

- **Real photos** for 16 drills, from [Wikimedia Commons](https://commons.wikimedia.org), each used under its free licence (CC0, public domain, CC BY or CC BY-SA). The photographer and licence are credited on the photo in the app and listed with source links in `src/data/rugbyPhotos.ts`. Photos were resized and converted to WebP (`public/rugby/<id>/photo.webp`).
- **Start/End diagrams** for all 27 drills (`public/rugby/<id>/{0,1}.svg`), generated by `npm run rugby:art`. Drills with no suitable free photo (box kick, punt, lineout throw, bronco and others) show only these.

**Using Supabase?** Re-run `supabase/seed.sql` once in the SQL editor. It adds the rugby drills and the rugby-ball equipment, which workouts and equipment rows reference. The seed is safe to re-run.
