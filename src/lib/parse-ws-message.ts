/**
 * Parse & normalize WebSocket JSON into FramePayload.
 * Accepts production `type: "frame"` and legacy `type: "pose"`.
 */

import type { FramePayload, Point3, PosePayload, TrackInfo, WsMessage } from "@/types/worker";

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function asPoint3(value: unknown): Point3 | null {
  if (!Array.isArray(value) || value.length < 3) return null;
  const x = Number(value[0]);
  const y = Number(value[1]);
  const z = Number(value[2]);
  if (![x, y, z].every(Number.isFinite)) return null;
  return [x, y, z];
}

function poseToFrame(pose: PosePayload): FramePayload {
  const tracks: Record<string, TrackInfo> = {};
  for (const [id, point] of Object.entries(pose.pose_position ?? {})) {
    const world = asPoint3(point) ?? ([0, 0, 0] as Point3);
    tracks[id] = {
      raw_center: [0, 0],
      center: [0, 0],
      bbox: [0, 0, 0, 0],
      ankles: [null, null],
      feet_source: "bbox",
      z_cam: world[2],
      world_point: world,
      camera_point: world,
    };
  }

  return {
    type: "frame",
    camera_id: pose.camera_id,
    occupancy: pose.occupancy,
    coordinate_frame: pose.coordinate_frame,
    pose_position: pose.pose_position ?? {},
    tracks,
    tasks: { ppe: {} },
    task_status: [],
  };
}

/** Returns normalized frame or null if message is not usable. */
export function parseWsMessage(raw: string): FramePayload | null {
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return null;
  }

  if (!isRecord(parsed) || typeof parsed.type !== "string") return null;

  if (parsed.type === "pose") {
    if (typeof parsed.camera_id !== "string") return null;
    return poseToFrame(parsed as unknown as PosePayload);
  }

  if (parsed.type !== "frame") return null;
  if (typeof parsed.camera_id !== "string") return null;

  const frame = parsed as unknown as FramePayload;
  if (!frame.tasks) frame.tasks = {};
  // Preserve ppe / detect / detect_meta; only ensure tasks object exists.
  if (!frame.tracks) frame.tracks = {};
  if (!frame.pose_position) frame.pose_position = {};
  if (!Array.isArray(frame.task_status)) frame.task_status = [];
  if (typeof frame.occupancy !== "number") {
    frame.occupancy = Object.keys(frame.tracks).length;
  }

  return frame;
}

export function isWsMessage(value: unknown): value is WsMessage {
  return isRecord(value) && (value.type === "frame" || value.type === "pose");
}
