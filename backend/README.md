# Health Tracker API (FastAPI)

Put this `backend/` folder next to your React app's `src/` (inside the project root).

## One-time setup (Windows, PowerShell or cmd)

```
cd backend
python -m venv .venv
.venv\Scripts\activate
pip install -r requirements-dev.txt
copy .env.example .env
```

Then:

1. Make an encryption key and keep it safe (password manager):
   `python -c "from cryptography.fernet import Fernet; print(Fernet.generate_key().decode())"`
2. Open `backend\.env` in an editor and fill in `SUPABASE_URL`, `SUPABASE_PUBLISHABLE_KEY` and `NOTES_ENCRYPTION_KEYS`.
   Never paste the key or any secret into a chat, a commit, or a `VITE_` variable.

## Run

```
.venv\Scripts\activate
uvicorn server:app --reload --port 8000
```

Open http://localhost:8000/health (should show `{"status":"ok"}`) and http://localhost:8000/docs (interactive docs).

## Test

```
python -m pytest -q
```

## Routes (all but /health need `Authorization: Bearer <Supabase access token>`)

| Method | Path | Purpose |
|---|---|---|
| GET | /health | liveness check |
| GET | /me | who the token says you are |
| GET | /data | trackers + entries + goals in one call |
| GET/POST | /trackers, /entries, /goals | list / create |
| PUT/DELETE | /trackers/{id}, /entries/{id}, /goals/{id} | update / delete |
| GET | /entries?tracker_id=&start=&end= | filter (dates M/D/YYYY) |
| POST | /import | upload `{trackers, entries, goals}` (repeat-safe) |

Only entry **notes** are encrypted (Fernet). Everything else is stored as normal columns, protected by Supabase row-level security.
