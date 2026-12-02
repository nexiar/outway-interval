# Outway Interval — Implementation Plan

A mobile-first interval training countdown timer webapp designed to guide intensity switches during workouts (such as treadmill running sessions), backed by Python (FastAPI), a TypeScript/React PWA frontend, flat JSON schedule files, and Docker Compose.

---

## 1. Core Decisions & Scope (v1)

- **Schedules**: Stored as flat JSON files on disk (one file per workout in `data/schedules/`), starting with `interval1.json` converted from [interval1.txt](./interval1.txt). No schedule editor UI in v1 — edit or add JSON files directly and refresh.
- **Database readiness**: Backend reads schedules through a `ScheduleRepository` interface so swapping flat JSON for SQLite/PostgreSQL later only requires a new repository implementation.
- **Workout cues**:
  - **Pre-start "Get Ready" countdown**: 3-2-1 countdown with beeps before Segment 1 begins, showing the first segment name and target speed so you can get set before the clock starts.
  - **Web Audio API** synthesized 3-2-1 countdown beeps and distinct segment-transition chimes (no external audio assets; unlocked on the Start button tap for iOS/Android Safari & Chrome).
  - **Screen Wake Lock API** to keep the phone display awake while a timer is running (with automatic re-acquisition on tab visibility change and graceful degradation when unavailable).
  - **High-contrast color-coded phases** (`warmup`, `work`, `recovery`, `cooldown`) across the full screen for effortless glancing mid-run.
- **Stack**: FastAPI (Python 3.14 managed with `uv`) + React, Vite, TypeScript, Tailwind CSS (PWA) running in Docker containers orchestrated by `docker-compose.yml`.
- **Language**: English UI chrome; workout titles, segment names, and target speeds display verbatim as stored in JSON (e.g., Swedish text from `interval1.txt`).

---

## 2. Project Structure

```text
outway-interval/
├── interval1.txt                    # Original reference schedule
├── PLAN.md                          # This implementation plan
├── docker-compose.yml               # Production-like single-command stack (port 8080)
├── docker-compose.dev.yml           # Optional hot-reload override for local dev
├── data/
│   └── schedules/
│       └── interval1.json           # Seed workout converted from interval1.txt
├── backend/
│   ├── Dockerfile                   # Python 3.14 + uv (uv sync --frozen --no-dev)
│   ├── pyproject.toml               # FastAPI, Pydantic v2, Uvicorn, Pytest
│   ├── uv.lock                      # Locked dependencies managed by uv
│   ├── app/
│   │   ├── main.py                  # FastAPI app factory & router registration
│   │   ├── config.py                # Env settings (SCHEDULES_DIR, etc.)
│   │   ├── models.py                # Pydantic schemas (Segment, Schedule, Summary)
│   │   ├── repositories/
│   │   │   ├── base.py              # ScheduleRepository protocol/interface
│   │   │   └── json_repo.py         # Flat JSON file repository implementation
│   │   └── routers/
│   │       └── schedules.py         # GET /api/v1/schedules & /{id}
│   └── tests/
│       └── test_schedules.py        # Repository & API endpoint tests
└── frontend/
    ├── Dockerfile                   # Multi-stage: Node build -> Nginx static + /api proxy
    ├── nginx.conf                   # Serves SPA + proxies /api/* to backend:8000
    ├── package.json
    ├── vite.config.ts               # Vite + Tailwind + vite-plugin-pwa
    ├── tsconfig.json
    ├── index.html
    └── src/
        ├── main.tsx
        ├── App.tsx
        ├── types/schedule.ts        # Shared TypeScript interfaces
        ├── api/schedules.ts         # Typed fetch client
        ├── engine/
        │   ├── timer.ts             # Pure drift-free wall-clock timer engine
        │   └── timer.test.ts        # Vitest unit tests
        ├── audio/
        │   └── soundEngine.ts       # Web Audio 3-2-1 beeps & transition chimes
        ├── hooks/
        │   ├── useWakeLock.ts       # Screen Wake Lock management
        │   └── useIntervalTimer.ts  # Connects timer engine + audio + wake lock
        └── components/
            ├── WorkoutList.tsx      # Home screen: select a workout
            ├── WorkoutPreview.tsx   # Full segment breakdown + Start button
            ├── ActiveTimer.tsx      # Full-screen color-coded live workout view
            ├── UpNextBanner.tsx     # Preview of next segment (highlights in last 10s)
            ├── TimerControls.tsx    # Thumb-friendly Prev / Play-Pause / Next
            └── WorkoutComplete.tsx  # Summary screen + Run Again / Back
```

---

## 3. Data Model & JSON Format

Storing `duration_seconds` as the source of truth lets the backend automatically compute cumulative `start_seconds`, `end_seconds`, and `total_duration_seconds`. That way, tweaking one segment's duration never requires manually recalculating every `Klockslag` timestamp.

`target_speed` is kept as a string so both single values (`"12,5 km/h"`) and alternatives/ranges (`"6,0 eller 9,5 km/h"`) render cleanly.

### Example: `data/schedules/interval1.json`

```json
{
  "id": "interval1",
  "name": "Interval 1 — Progressive Speed Blocks",
  "description": "38 min running workout with 4 progressive speed blocks",
  "segments": [
    { "name": "Uppvärmning: Rask gång", "duration_seconds": 240, "target_speed": "6,0 km/h", "phase": "warmup" },
    { "name": "Uppvärmning: Lugn jogg", "duration_seconds": 480, "target_speed": "10,6 km/h", "phase": "warmup" },
    { "name": "Fartblock 1", "duration_seconds": 240, "target_speed": "12,5 km/h", "phase": "work" },
    { "name": "Aktiv vila (gång eller lugn jogg)", "duration_seconds": 90, "target_speed": "6,0 eller 9,5 km/h", "phase": "recovery" },
    { "name": "Fartblock 2", "duration_seconds": 180, "target_speed": "13,2 km/h", "phase": "work" },
    { "name": "Aktiv vila (gång eller lugn jogg)", "duration_seconds": 90, "target_speed": "6,0 eller 9,5 km/h", "phase": "recovery" },
    { "name": "Fartblock 3", "duration_seconds": 120, "target_speed": "14,0 km/h", "phase": "work" },
    { "name": "Aktiv vila (gång eller lugn jogg)", "duration_seconds": 120, "target_speed": "6,0 eller 9,5 km/h", "phase": "recovery" },
    { "name": "Fartblock 4", "duration_seconds": 120, "target_speed": "14,2 km/h", "phase": "work" },
    { "name": "Nedvarvning: Lugn jogg", "duration_seconds": 420, "target_speed": "10,0 km/h", "phase": "cooldown" },
    { "name": "Nedvarvning: Lugn gång", "duration_seconds": 180, "target_speed": "6,0 km/h", "phase": "cooldown" }
  ]
}
```

Optional future-friendly fields on each segment: `notes?: string` (e.g., incline or form cue).

---

## 4. Backend Design (Python + FastAPI)

### Endpoints
- `GET /api/v1/health` — returns `{ "status": "ok" }` for Docker healthcheck.
- `GET /api/v1/schedules` — returns a list of workout summaries (`id`, `name`, `description`, `total_duration_seconds`, `segment_count`, and segment phase proportions for a mini timeline preview bar).
- `GET /api/v1/schedules/{schedule_id}` — returns the full schedule with computed `start_seconds` and `end_seconds` on each segment (404 if not found).

### Repository Abstraction
- `ScheduleRepository` (Python `Protocol`):
  - `list_schedules() -> list[ScheduleSummary]`
  - `get_schedule(schedule_id: str) -> ScheduleDetail | None`
- `JsonFileScheduleRepository`:
  - Reads `*.json` files from `SCHEDULES_DIR` on request (with Pydantic validation and safe path sanitization on `schedule_id`), so editing or dropping in a new JSON file on the host takes effect immediately without restarting the container.
  - Invalid JSON files are logged clearly and skipped rather than crashing the whole list endpoint.

---

## 5. Frontend Design & Mobile UX

### Architecture Diagram

```mermaid
flowchart LR
    Phone["Mobile Browser / PWA"] -->|"HTTP :8080"| Nginx["frontend container (Nginx)"]
    Nginx -->|"Static React/TS PWA"| Phone
    Nginx -->|"/api/*"| FastAPI["backend container (FastAPI)"]
    FastAPI --> Repo["ScheduleRepository (JSON)"]
    Repo --> Volume[("./data/schedules/*.json")]
```

### Screens & Interactions
1. **Workout List (Home)**:
   - Displays available schedules with total duration (`38 min`), segment count (`11`), and a color-coded proportional phase bar.
2. **Workout Preview**:
   - Shows the full schedule table/timeline (`00:00–04:00`, segment name, target speed, duration) with phase badges.
   - Sticky bottom **"Start Workout"** button (unlocks Web Audio on the tap gesture and enters the **Get Ready** 3-2-1 countdown).
3. **Get Ready Countdown (3s)**:
   - Brief full-screen 3 → 2 → 1 countdown with beeps, displaying the upcoming first segment and target speed (plus a Skip button if you want to jump straight in), followed by a start chime into Segment 1.
4. **Active Timer (Full-Screen Mobile View)**:
   - Viewport locked to `100dvh` with `env(safe-area-inset-*)` padding so nothing gets clipped by mobile notches or browser bars.
   - **Color-coded full-screen phase themes** (high contrast, legible at arm's length):
     - `warmup`: Warm Amber
     - `work`: Vibrant Crimson / Red
     - `recovery`: Emerald / Teal
     - `cooldown`: Calm Blue
   - **Top bar**: Exit button (with confirmation dialog when active), Audio Mute/Unmute toggle, Wake Lock status badge, overall workout progress bar + total elapsed/remaining (`12:00 / 38:00`).
   - **Center focus**: Phase pill (`WORK`), current segment title (`Fartblock 2`), giant `tabular-nums` countdown (`02:45`), prominent target speed card (`13,2 km/h`), current segment progress bar.
   - **Up Next card**: Always shows the upcoming segment name, target speed, and duration (or `"Finish"` on the final segment). Visually emphasizes/pulses during the **last 10 seconds** so you can prepare to adjust treadmill speed.
   - **Bottom thumb controls**: Large touch targets (`>= 56px`) for Previous Segment, Play / Pause, and Next Segment.
5. **Workout Complete**:
   - Celebration chime, workout summary (total duration, completed segments), and actions to **Run Again** or return to **All Workouts**.

### Drift-Free Timer & Cue Engine
- **Wall-clock anchored**: Tracks `status` (`"ready_countdown" | "running" | "paused" | "completed"`) and anchors active time to `Date.now()` + `accumulatedElapsedMs` rather than decrementing a counter on `setInterval`. If the mobile browser throttles background tabs or you switch apps briefly, returning immediately snaps to the true elapsed time and correct segment.
- **Audio cues (Web Audio API)**:
  - Get Ready `3`, `2`, `1` → countdown beeps, then start chime when Segment 1 begins.
  - Segment `3`, `2`, `1` seconds remaining → crisp short countdown beeps.
  - `0` seconds (segment switch) → distinct transition chime (higher pitch tone when ramping up into `work`, calmer tone when dropping into `recovery` or `cooldown`, celebratory triad on workout completion).
  - Deduplicated per second/segment transition so re-renders never double-fire tones.
- **Screen Wake Lock**:
  - Acquires wake lock while `status === "running"`, re-acquires on `visibilitychange` when returning to the foreground, releases on pause/exit/complete.

> [!NOTE]
> **Mobile HTTPS note**: Browsers allow Screen Wake Lock and full PWA home-screen installation on `localhost` or over **HTTPS**. When testing from your phone over local Wi-Fi (`http://<local-ip>:8080`), the timer and Web Audio will still work cleanly, while Wake Lock & PWA install require HTTPS (e.g., via Tailscale HTTPS, Caddy with a local cert, or a hosted domain). We will include a short section in `README.md` covering LAN and HTTPS access.

---

## 6. Docker & Compose Architecture

- **`backend` container**: `ghcr.io/astral-sh/uv:python3.14-bookworm-slim` (or `python:3.14-slim` with `uv` binary), installs locked dependencies via `uv sync --frozen --no-dev`, runs `uvicorn app.main:app --host 0.0.0.0 --port 8000` from the synced `.venv`, mounts `./data/schedules:/app/data/schedules:ro`, exposes internal port `8000` only, with healthcheck.
- **`frontend` container**: Multi-stage build (`node:22-alpine` builds the Vite TypeScript bundle → `nginx:alpine` serves the static SPA + PWA manifest/service worker and reverse-proxies `/api/` to `http://backend:8000`). Exposes port `8080:80` on the host.
- Single entry point (`http://localhost:8080`) eliminates CORS issues and keeps deployment trivial.

---

## 7. Verification Plan

1. **Backend unit & API tests (`uv run pytest`)**:
   - Loading `interval1.json`, verifying computed `start_seconds`/`end_seconds` and total duration (`2280s` = `38:00`).
   - Testing 404 handling, path-traversal protection on `schedule_id`, and resilience against malformed JSON files.
2. **Frontend unit tests (`vitest`) & typecheck (`tsc --noEmit`)**:
   - Timer engine accuracy across the 3-second Get Ready countdown, segment boundaries, pause/resume drift checks, skip next/previous behavior, background time jump, and 3-2-1 countdown trigger deduplication.
3. **Docker Compose end-to-end verification**:
   - Run `docker compose up --build -d` and verify both containers become healthy.
   - Verify API responses through Nginx proxy (`GET /api/v1/health`, `/api/v1/schedules`, `/api/v1/schedules/interval1`).
   - Verify the live app in a mobile viewport (`390×844`): inspect Workout List → Workout Preview → Get Ready 3-2-1 countdown → Active Timer countdown, phase color switching via Next/Prev, Pause/Resume, Mute toggle, and Workout Complete screen.
