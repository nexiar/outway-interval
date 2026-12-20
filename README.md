# Outway Interval

A mobile-first interval training countdown timer webapp designed to guide intensity switches during workouts (such as treadmill running sessions).

## Stack
- **Backend**: Python 3.14 + FastAPI + Pydantic v2, managed with [`uv`](https://docs.astral.sh/uv/)
- **Frontend**: React + Vite + TypeScript + Tailwind CSS (PWA)
- **Storage**: Flat JSON files in `data/schedules/` behind a DB-ready `ScheduleRepository` interface
- **Containers**: Docker + Docker Compose (Nginx serving the PWA and proxying `/api/*` to FastAPI on port `8080`)

## Quick Start (Docker)

```bash
make up
```

Open `http://localhost:8080` (or `http://<your-mac-ip>:8080` from your phone on the same Wi-Fi).

Useful Docker commands:
```bash
make ps     # Check container health
make logs   # Follow logs
make down   # Stop containers
```

## Local Development (Hot-Reload)

```bash
make install        # Sync Python 3.14 venv via uv + npm install
make dev-backend    # Terminal 1: FastAPI with --reload on :8000
make dev-frontend   # Terminal 2: Vite dev server on :5173 (proxies /api -> :8000)
```

## Running Tests

```bash
make test               # All backend + frontend tests
make test-backend       # All pytest tests
make test-backend-unit  # Models & JSON repository unit tests
make test-backend-api   # FastAPI HTTP endpoint tests
make test-frontend      # Vitest timer engine tests
make typecheck          # TypeScript strict check
```

## Adding or Editing Workouts

Each workout lives in its own JSON file under `data/schedules/` (see [data/schedules/fast_finish_ladder.json](./data/schedules/fast_finish_ladder.json)). That directory is mounted read-only into the backend container, so edits or new `*.json` files show up immediately when you tap **Refresh** in the app — no rebuild or restart needed.

Each segment takes:
- `name` — display title (e.g. `"Fartblock 1"`)
- `duration_seconds` — positive integer (timestamps are calculated automatically)
- `target_speed` — free-text intensity/speed cue (e.g. `"12,5 km/h"` or `"6,0 eller 9,5 km/h"`)
- `phase` — one of `"warmup"`, `"work"`, `"recovery"`, `"cooldown"` (drives full-screen colors and transition chimes)
- `notes` *(optional)* — extra cue such as incline or form reminder

## Mobile Phone Access & HTTPS Note

- **Free HTTPS via GitHub Pages**: Pushing to `main` automatically runs all tests, exports `data/schedules/*.json` via Python, and deploys the PWA to `https://interval.outway.se/` (with full HTTPS, **Screen Wake Lock**, and **Add to Home Screen** support).
- **Local Wi-Fi (`http://<your-mac-ip>:8080`)**: The timer, phase colors, and Web Audio 3-2-1 beeps/chimes all work over plain HTTP; browsers restrict Screen Wake Lock and PWA install to `localhost` or HTTPS.
