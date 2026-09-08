import { createClient } from "redis";
import type { FramePayload } from "../src/types/worker";
import type { LiveCameraState } from "../src/types/dashboard";
import { config } from "./config";

const CONNECT_TIMEOUT_MS = 2_000;
const RETRY_INTERVAL_MS = 15_000;

// `reconnectStrategy: false` keeps retries under our control so a missing Redis
// never blocks startup: the live WebSocket fan-out does not need the cache.
export const redis = createClient({
  url: config.redisUrl,
  socket: { connectTimeout: CONNECT_TIMEOUT_MS, reconnectStrategy: false },
});

let retryTimer: NodeJS.Timeout | null = null;
let shuttingDown = false;
let outageLogged = false;

redis.on("ready", () => {
  outageLogged = false;
  console.log("Redis connected; live frame cache enabled");
});

redis.on("error", (error) => reportOutage(error));

redis.on("end", () => scheduleRetry());

function describe(error: unknown): string {
  if (error instanceof AggregateError && error.errors.length > 0) {
    return describe(error.errors[0]);
  }
  const message = error instanceof Error ? error.message : String(error);
  return message.trim() || "connection refused";
}

function reportOutage(error: unknown): void {
  if (!outageLogged) {
    outageLogged = true;
    console.warn(
      `Redis unavailable at ${config.redisUrl} (${describe(error)}); running without cache. Live frames still stream to /live.`,
    );
  }
  scheduleRetry();
}

function scheduleRetry(): void {
  if (shuttingDown || retryTimer || redis.isOpen) return;
  retryTimer = setTimeout(() => {
    retryTimer = null;
    void connectCache();
  }, RETRY_INTERVAL_MS);
  retryTimer.unref();
}

export function isCacheReady(): boolean {
  return redis.isReady;
}

function prefix(siteCode: string): string {
  return `worker-tracking:${siteCode}`;
}

export const cacheKeys = {
  latest: (siteCode: string, cameraId: string) =>
    `${prefix(siteCode)}:camera:${cameraId}:latest`,
  ring: (siteCode: string, cameraId: string) =>
    `${prefix(siteCode)}:camera:${cameraId}:ring`,
  cameras: (siteCode: string) => `${prefix(siteCode)}:cameras`,
  siteLive: (siteCode: string) => `${prefix(siteCode)}:live`,
};

export async function connectCache(): Promise<void> {
  if (shuttingDown || redis.isOpen) return;
  try {
    await redis.connect();
  } catch (error) {
    reportOutage(error);
  }
}

export async function writeLiveFrame(
  siteCode: string,
  frame: FramePayload,
  camera: LiveCameraState,
): Promise<void> {
  if (!isCacheReady()) return;

  const serializedFrame = JSON.stringify(frame);
  const serializedCamera = JSON.stringify(camera);
  const latestKey = cacheKeys.latest(siteCode, frame.camera_id);
  const ringKey = cacheKeys.ring(siteCode, frame.camera_id);

  const multi = redis.multi();
  multi.set(latestKey, serializedFrame, { EX: config.redisLatestTtlSeconds });
  multi.sAdd(cacheKeys.cameras(siteCode), frame.camera_id);
  multi.hSet(cacheKeys.siteLive(siteCode), frame.camera_id, serializedCamera);
  multi.expire(cacheKeys.siteLive(siteCode), config.redisLatestTtlSeconds);
  multi.sendCommand([
    "XADD",
    ringKey,
    "MAXLEN",
    "~",
    String(config.redisRingMaxLength),
    "*",
    "frame",
    serializedFrame,
  ]);
  multi.expire(ringKey, Math.max(config.redisLatestTtlSeconds, 120));

  try {
    await multi.exec();
  } catch (error) {
    reportOutage(error);
  }
}

export async function readLatestFrames(
  siteCode: string,
): Promise<FramePayload[]> {
  if (!isCacheReady()) return [];

  try {
    const cameraIds = await redis.sMembers(cacheKeys.cameras(siteCode));
    if (cameraIds.length === 0) return [];

    const values = await redis.mGet(
      cameraIds.map((cameraId) => cacheKeys.latest(siteCode, cameraId)),
    );
    const frames: FramePayload[] = [];
    for (const value of values) {
      if (!value) continue;
      try {
        frames.push(JSON.parse(value) as FramePayload);
      } catch {
        // Ignore a corrupted cache entry; it expires automatically.
      }
    }
    return frames;
  } catch (error) {
    reportOutage(error);
    return [];
  }
}

export async function closeCache(): Promise<void> {
  shuttingDown = true;
  if (retryTimer) {
    clearTimeout(retryTimer);
    retryTimer = null;
  }
  if (!redis.isOpen) return;
  try {
    await redis.quit();
  } catch {
    redis.destroy();
  }
}
