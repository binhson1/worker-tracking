/** Live AI camera pipeline WebSocket endpoint. */
export const DEFAULT_WS_URL = "ws://localhost:4000/live";

/** Durable Worker Tracking backend REST endpoint. */
export const DEFAULT_API_URL = "http://localhost:4000";

export function getWsUrl(): string {
  return process.env.NEXT_PUBLIC_WS_URL?.trim() || DEFAULT_WS_URL;
}

export function getApiUrl(): string {
  return process.env.NEXT_PUBLIC_API_URL?.trim() || DEFAULT_API_URL;
}

/** Min interval between store updates from WS (ms). Frames arrive much faster. */
export const WS_APPLY_THROTTLE_MS = 200;

/** Backoff for reconnect attempts (ms). */
export const WS_RECONNECT_BASE_MS = 1000;
export const WS_RECONNECT_MAX_MS = 15000;

/** Stop auto-reconnect after this many failures; user must click Connect again. */
export const WS_RECONNECT_MAX_ATTEMPTS = 5;
