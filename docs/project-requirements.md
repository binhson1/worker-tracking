/**
 * Worker Tracking — vision occupancy & PPE console.
 *
 * Data: AI camera WebSocket (`CLIENT_PAYLOAD.md`) + PostgreSQL telemetry.
 * Not HR attendance / MES productivity.
 *
 * Stack: Next.js 15, Fastify, PostgreSQL, optional Redis, R3F visualization.
 *
 * Live JSON: occupancy, world_point map, PPE worn/missing/unknown, line-cross, proximity.
 * PostgreSQL: hourly occupancy/PPE/line-cross, ppe_alerts, zone/camera config.
 *
 * Routes: / overview, /analytics stats, /visualization 3D tracks, /reports PPE alerts.
 *
 * Realtime is opt-in (Connect). Offline = frozen sampleFrames.
 */
