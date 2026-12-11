# CS205 Final Project (Fall 2026): AI-Assisted Feature Development - HealthTrack

## Overview

For my final project, I used an **AI coding agent** (_Claude_) to extend a simple Mood Tracking web application into a more full-featured health and wellness platform. The base app lets users log their mood on a 1-5 scale, view daily/weekly graphs, and import/export data as JSON.

HealthTrack now has user accounts, a cloud database, a FastAPI backend, custom trackers, an analytics page, and a hosted deployment on Vercel.

**Live site:** https://cs205-healthtrack.vercel.app  
**API health check:** https://cs205-healthtrack-api.vercel.app/health

---

## Table of Contents
- [Run Locally](#run-locally)
- [Base App Overview](#base-app-overview)
- [Features Added](#features-added)
- [Architecture](#architecture)
- [Project Structure](#project-structure)
- [Data Format](#data-format)
- [Backend API](#backend-api)
- [Security](#security)
- [Testing](#testing)
- [Deploying to Vercel](#deploying-to-vercel)
- [Dependencies](#dependencies)
- [License](#license)

---

## Run Locally

The easiest way to try the app is the hosted site: **https://cs205-healthtrack.vercel.app**. To run your own copy, you need:
- Node.js 18+
- Python 3.11+
- A free [Supabase](https://supabase.com) project (email login and database)

**1. Frontend.** Create `.env.local` in the project root. Both values are public:

```bash
VITE_SUPABASE_URL=https://YOUR-PROJECT.supabase.co
VITE_SUPABASE_PUBLISHABLE_KEY=sb_publishable_...
```

```bash
npm install
npm run dev          # http://localhost:5173
```

**2. Backend.** Create `backend/.env`:

```bash
SUPABASE_URL=https://YOUR-PROJECT.supabase.co
SUPABASE_PUBLISHABLE_KEY=sb_publishable_...
NOTES_ENCRYPTION_KEYS=...     # generate with the command below
CORS_ORIGINS=http://localhost:5173
```

```bash
cd backend
python -m venv .venv
.venv\Scripts\activate        # macOS / Linux: source .venv/bin/activate
pip install -r requirements-dev.txt
python -c "from cryptography.fernet import Fernet; print(Fernet.generate_key().decode())"
uvicorn server:app --reload --port 8000
```

Check `http://localhost:8000/health`. Keep the frontend and the API running in separate terminals.

**3. Supabase.** Turn on Email sign-in, and add `http://localhost:5173` to the Redirect URLs (Authentication → URL Configuration). The database needs the `trackers`, `entries` and `goals` tables with row-level security.

Then sign up in the app. To see the analytics with a lot of data, import `example-data.json` from **Data Management**.

> Never commit `.env` or `.env.local`, and never put a secret in a `VITE_` variable, because those are public.

---

## Base App Overview

The starter app is a **Mood Tracking** web app with the following features:

- **Mood Logging** - Record mood on a 1-5 scale with automatic timestamps
- **Daily Graph** - Line chart of mood entries throughout the current day
- **Weekly Graph** - Bar chart of average daily mood over the last 7 days
- **History View** - All-time mood entries organized by date
- **Data Management** - Export/import mood data as JSON files
- **Local Persistence** - Data saved to browser localStorage (no backend)

### Tech Stack

| Layer | Starter | Now |
|-------|---------|-----|
| UI Framework | React 18 | React 18 |
| Build Tool | Vite | Vite |
| Styling | Tailwind CSS | Tailwind CSS, with themes and dark mode |
| Charts | Recharts | Recharts |
| Storage | Browser localStorage | Supabase Postgres, with a local copy in the browser |
| Login | None | Supabase Auth (email and password) |
| Backend | None | FastAPI (Python) |
| Hosting | Local only | Vercel (site and API) |

---

## Features Added

The base app was intentionally minimal. I added the following:

### Trackers
- **Five starter trackers**: Mood, Sleep, Exercise, Nutrition and Weight (that are modifiable/deletable).
- **Custom trackers**: build your own with any mix of fields: number, scale, checkbox, duration, text, date, time and dropdown. Each tracker has its own name, emoji and color.
- **Number kinds and units**: fields can be a weight, distance, length, volume, temperature, energy or time, and are shown in metric or imperial based on an account setting.
- **Notes**: every entry can carry a private, encrypted note.

### Customizable Dashboard
- A summary card and graph for each tracker.
- **Daily / Weekly / Monthly / Yearly** graph timelines.
- A configurable summary card: choose the field, the statistic and the period for each tracker.
- **Favorites and pins**, a "See all" view, and choose which analytics you want to see.
- **Whimsy Aspect**: Confetti plays when a daily goal is reached!

### Analytics page
Each tracker has an Analytics panel with five sections:
- **Trends**: Today (per entry), Daily, Weekly, Monthly, Yearly and a custom date range, with a trend line, averages and comparison with the previous period.
- **Goals and streaks**: daily "at least / at most" goals on any field, with progress bars and logging streaks.
- **Heatmap**: a calendar grid for scale fields.
- **Correlation**: compare any two variables across trackers.
- **Prediction**: forecast the next value from other selected variables.

### Accounts and cloud sync
- Email and password sign-up and login through Supabase Auth.
- An Account page for name, theme (primary and secondary colors, light, dark or system) and units.
- Data is saved to the cloud through the FastAPI backend. It keeps a copy in the browser, shows a sync status indicator, and keeps working when offline. Unsynced changes upload when the connection returns.
- Large imports are sent in slices so that big files (years of data) upload reliably.

### Data management
- Export and import all data as JSON, and an optional backup file on your computer.
- A History view with a tracker picker and "show older" paging for long histories.

### Design and mobile
- A skippable 10-step tutorial for new accounts (replayable from the Account page).
- Responsive phone layout: compact header, scrolling tab row with a "More" menu, larger touch targets and a bottom-sheet tutorial.
- Custom logo images, with background colors taken from the user's selected theme.

---

## Architecture

```
Browser (React + Vite)  ──login──►  Supabase Auth
        │                                │ access token (JWT)
        └──────── HTTPS + token ───►  FastAPI  ──same token──►  Supabase Postgres
                                         │                        (row-level security)
                                         └─ checks the token, validates input, encrypts notes
```

- The browser signs in with Supabase and sends the access token with each API request.
- The API verifies the token against Supabase's public signing keys, then forwards the user's own token to the database, so row-level security decides what each person can see. The API holds no database password or admin key.
- Entry **notes** are encrypted with Fernet before they are stored. Everything else is stored as normal columns.

---

## Project Structure

```
src/
├── modules/
│   └── Tracker.jsx               # One tracker's entry form, list and graph
├── components/                   # Reusable UI components
│   ├── analytics/                # Trends, Goals, Heatmap, Correlation, Prediction
│   ├── Dashboard.jsx             # Summary cards and graphs for all trackers
│   ├── TrackerEditor.jsx         # Create and edit custom trackers
│   ├── TrackerGraph.jsx          # Daily / Weekly / Monthly / Yearly graphs
│   ├── HistoryView.jsx           # All-time history
│   ├── FileManager.jsx           # Data import/export UI
│   ├── AccountPage.jsx           # Name, theme, units, tutorial
│   ├── AuthScreen.jsx            # Log in / sign up
│   ├── Tour.jsx                  # First-run tutorial
│   ├── TabBar.jsx, SyncStatus.jsx, Celebration.jsx, Logo.jsx, ...
├── context/                      # State management (React Context)
│   ├── AuthContext.jsx           # The signed-in user
│   ├── HealthDataContext.jsx     # Central data store and cloud sync
│   ├── DashboardContext.jsx      # Favorites, pins and summary settings
│   └── ThemeContext.jsx          # Colors and dark mode
├── lib/
│   ├── supabase.js               # Supabase client
│   └── api.js                    # Calls to the FastAPI backend
├── utils/                        # Helper functions
│   ├── storage.js, sync.js       # Local copy and cloud sync
│   ├── trackers.js, starters.js  # Tracker definitions and starter trackers
│   ├── variables.js, stats.js    # Analytics maths
│   ├── units.js, theme.js, ...   # Units, themes and layout helpers
├── App.jsx                       # Main app with tab navigation
├── main.jsx                      # Entry point
└── index.css                     # Global styles

backend/
├── server.py                     # Entry point: uvicorn server:app
├── pyproject.toml                # Tells Vercel where the app is and what it needs
├── requirements.txt              # Python dependencies
├── requirements-dev.txt          # Plus pytest and httpx
├── app/
│   ├── main.py                   # App factory, CORS, error handling
│   ├── routes.py                 # The API routes
│   ├── auth.py                   # Verifies Supabase login tokens
│   ├── crypto.py                 # Encrypts and decrypts notes
│   ├── db.py                     # Talks to Supabase as the user
│   ├── mapping.py, models.py     # App data <-> database rows, request validation
│   └── config.py, deps.py, errors.py
└── tests/                        # pytest suite

public/                           # Logo and icon images
example-data.json                 # Two years of sample data to import
```

---

## Data Format

Data is a single JSON object with three lists. This is what Export produces and what Import (and `example-data.json`) accepts:

```json
{
  "trackers": [
    {
      "id": "4da4119c-e59e-47a6-a1ed-1a5d31fb5cb6",
      "name": "Water",
      "icon": "💧",
      "color": "#0ea5e9",
      "fields": [
        { "id": 1, "label": "Glasses", "type": "number", "required": true, "options": [] }
      ],
      "graph": { "source": 1, "agg": "sum", "days": 7 },
      "createdAt": "2024-12-09T12:00:00.000Z"
    }
  ],
  "entries": [
    {
      "id": "d3a8f201-0613-41d1-acbd-61f1afc8977f",
      "trackerId": "4da4119c-e59e-47a6-a1ed-1a5d31fb5cb6",
      "date": "12/10/2026",
      "values": { "1": 6 },
      "note": "Hot day, drank a lot.",
      "createdAt": "2026-12-10T09:00:00.000Z"
    }
  ],
  "goals": [
    {
      "id": "a0e3ae80-5f13-4a99-ab13-81d2073ac24f",
      "tracker": "4da4119c-e59e-47a6-a1ed-1a5d31fb5cb6",
      "variable": "4da4119c-e59e-47a6-a1ed-1a5d31fb5cb6.1",
      "comparator": "atLeast",
      "target": 6
    }
  ]
}
```

- Entry `values` are keyed by the field's `id`. Dropdown and scale values store the option's `id`.
- Dates are `M/D/YYYY`. All ids are UUIDs.
- A goal's `variable` is `<tracker id>.<field id>`, or `<tracker id>.count` for entries per day.
- Files from earlier versions of the app (numeric ids, or separate `moodEntries` and `sleepEntries` lists) are converted automatically on import.

`example-data.json` holds eight trackers, about 5,500 entries over two years (with gaps, trips and a few sick days) and eleven goals. Import it from **Data Management** to try the analytics.

---

## Backend API

All routes except `/health` need `Authorization: Bearer <Supabase access token>`.

| Method | Path | Purpose |
|---|---|---|
| GET | `/health` | liveness check |
| GET | `/me` | who the token says you are |
| GET | `/data` | trackers, entries and goals in one call |
| GET / POST | `/trackers`, `/entries`, `/goals` | list / create |
| PUT / DELETE | `/trackers/{id}`, `/entries/{id}`, `/goals/{id}` | update / delete |
| GET | `/entries?tracker_id=&start=&end=` | filter entries (dates `M/D/YYYY`) |
| POST | `/import` | upload `{trackers, entries, goals}`; safe to repeat |

The interactive docs are at `/docs`.

---

## Security

- **Row-level security**: the database only lets a person read or change their own rows. Even a bug in the API cannot show one user another user's data.
- **No privileged keys on the server**: the API uses the public (publishable) key plus the user's own token. There is no service-role key or database password anywhere in this project.
- **Token checks**: access tokens are verified against Supabase's public signing keys.
- **Encrypted notes**: notes are encrypted with Fernet. The key supports rotation (`NOTES_ENCRYPTION_KEYS` accepts several keys, newest first).
- **Input validation**: the API rejects malformed ids, dates, values and oversized payloads before they reach the database.
- **CORS**: only the sites listed in `CORS_ORIGINS` may call the API from a browser.
- **Secrets stay out of git**: `.env` and `.env.local` are git-ignored.

---

## Testing

```bash
cd backend
python -m pytest -q
```

The backend tests cover token checks, validation, encryption, the database layer and every route, using fakes so no real Supabase project is needed.

---

## Deploying to Vercel

The site and the API are two Vercel projects imported from the same GitHub repository. The reason for separate deployment was to make debugging simpler and allow front-end and API requests to have their own dedicated projects/logs.

**API project**
1. Import the repo and set **Root Directory** to `backend`. Vercel detects FastAPI by itself, and `backend/pyproject.toml` points it at `server:app`.
2. Add the environment variables `SUPABASE_URL`, `SUPABASE_PUBLISHABLE_KEY`, `NOTES_ENCRYPTION_KEYS` (the same key as local, or older notes become unreadable) and `CORS_ORIGINS` (the site's URL).
3. Check `https://<api-project>.vercel.app/health`.

**Site project**
1. Import the repo again with the repo root as the Root Directory. Vercel detects Vite.
2. Add `VITE_SUPABASE_URL`, `VITE_SUPABASE_PUBLISHABLE_KEY` and `VITE_API_URL` (the API's URL, with no trailing slash).
3. Redeploy whenever a `VITE_` value changes, because they are built into the site.

Then set `CORS_ORIGINS` on the API to the site's URL, redeploy the API, and add the site's URL to Supabase's Redirect URLs. Pushing to `main` redeploys both projects.

---

## Dependencies

| Where | Package | Used for |
|---|---|---|
| npm | `react`, `react-dom` | UI (from the starter) |
| npm | `recharts` | Charts (from the starter) |
| npm | `vite`, `@vitejs/plugin-react` | Build tool and dev server (from the starter) |
| npm | `tailwindcss`, `postcss`, `autoprefixer` | Styling (from the starter) |
| npm | `@supabase/supabase-js` | **Added.** Login and sessions |
| pip | `fastapi`, `uvicorn[standard]` | **Added.** The API and its server |
| pip | `pydantic` | **Added.** Validating requests |
| pip | `pyjwt[crypto]` | **Added.** Checking login tokens |
| pip | `cryptography` | **Added.** Encrypting notes |
| pip | `requests` | **Added.** Calling Supabase's database |
| pip | `python-dotenv` | **Added.** Reading `backend/.env` |
| pip (dev) | `pytest`, `httpx` | **Added.** Backend tests |

**Services:** Supabase (Auth and Postgres), Vercel (hosting), Google Fonts (Outfit and Bpmf Huninn).

---

## License

This project is for educational purposes as part of UCR CS205 (Fall 2026).
