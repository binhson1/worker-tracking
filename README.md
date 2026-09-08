# Worker Tracking Dashboard

Camera occupancy, PPE, and zone-density console for factory floors. Live numbers
come from the Python AI WebSocket (`type: "frame"`). History and reports come
from PostgreSQL telemetry. This is **not** HR attendance or MES productivity.

## Stack

- Next.js 15 (App Router) + TypeScript
- Fastify backend + WebSocket ingest
- PostgreSQL 16 (durable operations and telemetry), TimescaleDB optional
- Redis 7 — optional cache for latest camera state and a short replay ring
- Tailwind CSS 4 + custom glass / neon UI
- Zustand · Framer Motion · Recharts · Lucide
- Three.js + R3F (deps installed — **Phase 2**)

## Quick start

Only PostgreSQL is required. Redis and the Python pipeline are optional.

```bash
npm install
copy .env.example .env.local   # then edit DATABASE_URL / AI_WS_URL
npm run db:migrate
npm run db:seed
npm run dev:all
```

Open [http://localhost:3000](http://localhost:3000) and click **Connect
realtime** to use the backend WebSocket. Offline mode shows a frozen sample
frame snapshot (no fake jitter).

`npm run dev:all` starts the Next.js frontend on `:3000` and the Fastify
backend on `:4000`.

### 1. PostgreSQL (required)

A native PostgreSQL on `localhost:5432` is expected. Create the database once,
then point `DATABASE_URL` at it (`@` must be escaped as `%40` in the URL):

```
DATABASE_URL=postgresql://postgres:Admin%40123@localhost:5432/86CreativWorkerTracking
```

`npm run db:migrate` applies `backend/migrations/*.sql` and records them in
`schema_migrations`, so it is safe to re-run. `003_timescale.sql` is skipped
automatically when the TimescaleDB extension is absent — telemetry then uses
plain tables plus SQL views. `npm run db:seed` loads `data/worker-data.json`
into the schema; the backend also seeds on first boot if the site row is
missing.

Do **not** run `npm run infra:up` with a native PostgreSQL: the compose
`postgres` service also binds `5432` and the two will conflict.

### 2. Redis (optional)

Redis only accelerates last-frame reads and the short replay ring. The backend
starts, serves `/live`, and streams Python frames without it — `/health` just
reports `degraded`. When Redis appears later the backend reconnects on its own
within ~15s; no restart needed.

```bash
docker compose up -d redis
```

### 3. Python AI pipeline (optional)

Set the backend-only `AI_WS_URL` to the pipeline WebSocket, for example
`AI_WS_URL=ws://192.168.1.10:8765`. The backend reconnects with backoff and
never fails startup when the pipeline is down.

If the real pipeline is offline or idle, replay the sample frames instead:

```bash
npm run mock:ai                 # publishes on ws://localhost:8765
# then start the backend with AI_WS_URL=ws://localhost:8765
```

To run the frontend alone with no backend at all, use `npm run dev`; it falls
back to `public/data/worker-data.json`.

## Verify the live path

```bash
curl http://localhost:4000/health
curl http://localhost:4000/api/dashboard
npm run probe:live              # prints frames arriving on ws://localhost:4000/live
npm run probe:ai                # prints raw messages from AI_WS_URL
npm run probe:db                # telemetry row counts, to confirm persistence
```

`/health` returns `ok` only when PostgreSQL, Redis, and the AI pipeline are all
connected, `degraded` when PostgreSQL is up but an optional dependency is not,
and `503` when PostgreSQL is unreachable:

```json
{
  "status": "degraded",
  "siteCode": "NF-A-01",
  "liveClients": 1,
  "lastFrameAt": "2026-09-07T04:48:01.045Z",
  "dependencies": { "database": true, "redis": false, "aiPipeline": true }
}
```

`lastFrameAt` is the best signal that Python frames are really arriving: a
connected pipeline that sends nothing leaves it `null`. `probe:live` counts more
frames than the initial per-camera snapshot only when frames are flowing.

## Routes

| Path | Description |
|------|-------------|
| `/` | Occupancy, PPE, zone density, line-cross, proximity |
| `/analytics` | Hourly occupancy / PPE / line-cross from PostgreSQL |
| `/visualization` | 3D map of `world_point` tracks |
| `/reports` | PPE alerts by camera + track |

Overview includes a **Raw WebSocket payload** panel for pipeline debugging.

Stats APIs (PostgreSQL):

- `GET /api/stats/occupancy`
- `GET /api/stats/ppe`
- `GET /api/stats/line-cross`
- `GET /api/stats/heatmap`
- `GET /api/ppe-alerts?open=true`

## Data

- Durable dashboard API: `NEXT_PUBLIC_API_URL` (default `http://localhost:4000`)
- Browser live WebSocket: `NEXT_PUBLIC_WS_URL` (default `ws://localhost:4000/live`)
- AI ingest source: backend-only `AI_WS_URL` (the Python pipeline)
- Initial seed + offline fallback: `data/worker-data.json`
- WebSocket frame schema: `CLIENT_PAYLOAD.md`
- Sample live frame: `web-socket.json`
- Business rules: `docs/project-requirements.md`

The backend receives AI frames, broadcasts them to dashboard clients, and — as
a best effort — writes the latest state plus a short ring to Redis and persists
snapshots/events to PostgreSQL. Broadcast happens first and does not depend on
Redis, so a cache outage cannot interrupt the live view. The browser no longer
connects directly to the Python pipeline.

Dashboard starts on a **frozen sample snapshot**. Click **Connect realtime** to
use the backend WebSocket. Reconnects up to 5 times, then stops until you click
Connect again.

PPE: **worn** / **missing** (no-helmet, no-glove on a track) / **unknown** (null).
Compliance % uses worn ÷ known only. `_unknown` boxes are HUD-only.

## Storage layout

- PostgreSQL: sites, floors, zones, cameras, shifts, workers, incidents, PPE alerts.
- PostgreSQL telemetry tables: occupancy/PPE snapshots, track samples,
  line-cross events, hourly/daily views.
- Optional TimescaleDB: converts telemetry tables to hypertables and views to
  continuous aggregates.
- Redis: `worker-tracking:{site}:camera:{id}:latest`, per-camera stream ring, and site live hash.

Snapshots retain 14 days, track samples 7 days, and typed line-cross events
one year. Continuous aggregates remain available after raw snapshots expire.

## Backend scope

The current milestone is the live path **Python AI → backend → dashboard**.
Everything else was deliberately left out to keep that path simple.

Implemented:

- Fastify backend on `:4000` with CORS restricted to `CORS_ORIGINS`.
- SQL migrations with a `schema_migrations` ledger and automatic TimescaleDB
  detection; JSON seeding.
- `GET /api/dashboard` site/zone/camera config (Redis frames or sample frames).
- `GET /live` WebSocket: snapshot then fan-out of AI frames.
- Telemetry persist: occupancy, PPE (worn/missing/unknown), tracks, line-cross, PPE alerts (explicit missing only).
- Stats APIs above. `PATCH /api/incidents/:id/resolve`.
- Dev tooling: `mock:ai`, `probe:live`, `probe:ai`, `probe:db`.

Deliberately deferred:

- TimescaleDB hypertables (migration `003` skipped without the extension).
- Unique multi-camera headcount / re-ID.
- Identity, clock-in, MES productivity.
- Vision event → business incident promotion.
- Trimmed Redis payloads, replay API, S3 archival.

## Toggle 2D/3D

Top-right **3D View / 2D Dash** button, or click a zone on the heatmap / density bars.
