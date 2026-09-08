import { config as loadEnv } from "dotenv";

loadEnv({ path: [".env.local", ".env"], quiet: true });

function positiveInteger(value: string | undefined, fallback: number): number {
  const parsed = Number(value);
  return Number.isInteger(parsed) && parsed > 0 ? parsed : fallback;
}

export const config = {
  host: process.env.HOST?.trim() || "0.0.0.0",
  port: positiveInteger(process.env.PORT, 4000),
  siteCode: process.env.SITE_CODE?.trim() || "NF-A-01",
  databaseUrl:
    process.env.DATABASE_URL?.trim() ||
    "postgresql://postgres:Admin%40123@localhost:5432/86CreativWorkerTracking",
  redisUrl: process.env.REDIS_URL?.trim() || "redis://localhost:6379",
  aiWsUrl: process.env.AI_WS_URL?.trim() || null,
  corsOrigins: (process.env.CORS_ORIGINS || "http://localhost:3000")
    .split(",")
    .map((origin) => origin.trim())
    .filter(Boolean),
  snapshotIntervalMs: positiveInteger(process.env.SNAPSHOT_INTERVAL_MS, 1000),
  redisLatestTtlSeconds: positiveInteger(
    process.env.REDIS_LATEST_TTL_SECONDS,
    15,
  ),
  redisRingMaxLength: positiveInteger(process.env.REDIS_RING_MAX_LENGTH, 600),
  enableSampleFrames:
    (process.env.ENABLE_SAMPLE_FRAMES || "true").toLowerCase() === "true",
};
