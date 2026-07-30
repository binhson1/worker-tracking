/**
 * # Worker Tracking Dashboard — Project Requirements
 *
 * Cyber-tech / holographic monitoring console for factory / warehouse labor tracking.
 * Data originates from AI camera pipeline (WebSocket frame stream) + aggregated site JSON.
 *
 * ## Tech stack
 * - Next.js 15 (App Router) + TypeScript strict
 * - Tailwind CSS + shadcn-style primitives
 * - Zustand (global UI + live metrics)
 * - Recharts (2D charts)
 * - Framer Motion (page / panel transitions)
 * - Three.js + R3F (Phase 2 — 3D Visualization)
 *
 * ## Data sources
 *
 * ### 1. Static / simulated aggregate — `/data/worker-data.json`
 * Loaded async on app boot. Contains:
 * - `meta` — site identity + simulation interval
 * - `shifts`, `floors`, `zones`, `workers`
 * - `incidents`, `hourlyMetrics`, `dailyTrends`
 * - `sampleFrames` — realistic `type: "frame"` payloads for offline demo
 *
 * ### 2. Live WebSocket — see `CLIENT_PAYLOAD.md`
 * Channel: `ws://host:8765` (default). One JSON message per frame / camera.
 *
 * Envelope (`type: "frame"`):
 * | Field | Meaning |
 * |-------|---------|
 * | `camera_id` | Source camera |
 * | `occupancy` | People currently tracked |
 * | `tracks` | Per-person bbox + 3D foot position |
 * | `tasks.ppe` | Helmet / gloves detection per track_id |
 * | `pose_position` | Compact 3D positions |
 *
 * PPE helpers (client-safe):
 * - Helmet present: `helmet != null && helmet.detected`
 * - Glove count: left + right + other.length
 * - Mode `part` separates left/right hands; mode `person` uses `gloves.other`
 *
 * ### Business aggregations
 * - **Attendance**: derived from `workers[].status`
 * - **Safety compliance**: share of live tracks with required PPE
 * - **Zone density**: occupancy / capacity per zone (mapped via camera → zone)
 * - **Productivity**: shift-hour weighted score from hourlyMetrics + worker scores
 * - **Incidents**: filtered by day / month from `incidents[]`
 *
 * ### Realtime mode (opt-in)
 * Default: offline simulation only.
 * User clicks **Connect realtime** → client connects to `NEXT_PUBLIC_WS_URL`
 * (default `ws://192.168.1.29:8765`). Auto-reconnect max 5 attempts, then stop.
 * On `type: "frame"` / legacy `type: "pose"`: update live cameras, PPE, zone density.
 * When realtime is off / failed: mutate occupancy / PPE / productivity every
 * `meta.simulationIntervalMs` using `sampleFrames` as seeds.
 *
 * ## Routes
 * | Path | Purpose |
 * |------|---------|
 * | `/` | Overview 2D dashboard (priority) |
 * | `/analytics` | Deep charts & trends |
 * | `/visualization` | 3D view (Phase 2) |
 * | `/reports` | Incident & compliance reports |
 *
 * ## Phase status
 * - **Phase 1:** Full 2D cyber dashboard + data layer + simulation
 * - **Phase 2:** Holographic 3D view at `/visualization` (R3F) — lab room, store floor,
 *   terrace heatmap from zone density, attendance donut, hourly bars, flow ribbons,
 *   metrics from `useDashboardStore` (roster + live)
 */
