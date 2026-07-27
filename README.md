# NEXUS Worker Tracking Dashboard

Cyber-tech / holographic workforce intelligence console for factory & warehouse labor tracking.

## Stack

- Next.js 15 (App Router) + TypeScript
- Tailwind CSS 4 + custom glass / neon UI
- Zustand · Framer Motion · Recharts · Lucide
- Three.js + R3F (deps installed — **Phase 2**)

## Quick start

```bash
cd worker-tracking
npm install
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

## Routes

| Path | Description |
|------|-------------|
| `/` | Overview 2D dashboard |
| `/analytics` | Deep charts by role / floor |
| `/visualization` | 3D view (placeholder until Phase 2) |
| `/reports` | Incidents & PPE audit |

## Data

- Aggregate + sample frames: `data/worker-data.json` (also served at `/data/worker-data.json`)
- WebSocket frame schema: `CLIENT_PAYLOAD.md`
- Sample live frame: `web-socket.json`
- Business rules: `docs/project-requirements.md`

Offline simulation mutates occupancy / productivity / PPE every ~7s.

## Phase status

1. **Done — 2D Dashboard** metrics, gauges, donut, bars, heatmap, trends, live camera panel
2. **Next — 3D Visualization** multi-floor cubes, curved heatmap, particles

## Toggle 2D/3D

Top-right **3D View / 2D Dash** button, or click a zone on the heatmap / density bars.
