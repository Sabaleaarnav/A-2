# A²

A mobile-first prototype of a shared restaurant journal and workout tracker. The three tabs are Us, Eats and Train. The screens use bundled photography from the concept designs, Newsreader, DM Sans and Lucide icons. Font and icon licenses are included under `dist/assets`.

## Run locally

Serve the static directory with `python3 -m http.server 8080 --directory dist` and open http://localhost:8080. The browser runs plain JavaScript and CSS without a build step. Run the tests with Node 20 or later using `node --test prototype.test.cjs`.

## Take a tour

- Open Settings from Us to change both display names, switch the active profile, change training units and goals, or see the welcome screen. The preview opens directly on Us.
- Choose Pick for us, reroll a restaurant and open it. Log a visit with dishes and a sample photo. Rate it, switch profiles, then open the same visit under Eats for a second review or photo.
- Under Eats, the map and Discover tabs use an illustrative neighborhood and fictional distances. The plus menu can add a new restaurant or a solo meal. A suggestion from a solo meal shares the place and a separate note.
- Under Train, select a routine or start an empty workout. Check completed sets, then finish and save. Review attendance, muscle groups and personal records.

## How the numbers work

Only checked sets count. Volume sums load times reps. Records compare the heaviest set per exercise, breaking ties by reps. Loads are stored in pounds and converted at display and entry time. Muscle summaries count a set under each muscle listed for its exercise. Attendance counts distinct local dates and weeks begin on Monday. A streak counts consecutive weeks with training, allowing the current week to be unfinished.

## Boundaries

This is a design prototype. The two profiles share a single local browser store. Solo and privacy filters demonstrate presentation only. Anyone with access can switch profiles and export both. Use fictional data. Images use browser storage with limited capacity. Reset demo clears local changes. No accounts, remote sharing, live location, cross-device sync, offline guarantee, API keys or backend services are configured. The manifest is for home-screen presentation.

## Files

- `app.js` provides shared views, navigation, bottom sheets and UI helpers.
- `data.js` holds fixtures, persistence and date utilities.
- `eats.js` handles dining, the map, suggestions, photos and reviews.
- `train.js` handles the exercise library, workouts, timers and analytics.
- `style.css` contains the responsive design system.

## Private beta

The [private release](beta/README.md) bundles the Us, Eats and Train screens with Google sign-in, a [Supabase backend](supabase/README.md) and private photo storage. The original files in `dist` remain a self-contained demo. Deploy only `beta/build` for the real journal.
