/**
 * WebSocket frame payload types — aligned with CLIENT_PAYLOAD.md
 * Production broadcasts one JSON message per frame / camera.
 * Live frames may use `tasks.detect` (+ tiles / negative classes) instead of `tasks.ppe`.
 */

export type CoordinateFrame = "world" | "camera";

export type FeetSource = "pose" | "bbox";

export type PpePart =
  | "head"
  | "left_hand"
  | "right_hand"
  | "person"
  | "tile";

/** Positive PPE classes + negative detections from detect/tiles pipelines. */
export type PpeClassName = "helmet" | "glove" | "no-glove" | "no-helmet";

export type DetectMode = "single" | "pseudo";

/** Crop / tiling modes from detect_meta (includes live `tiles` + frame aliases). */
export type CropMode =
  | "part"
  | "person"
  | "frame"
  | "tiles"
  | "full"
  | "full_frame"
  | "whole";

export interface Vec3 {
  0: number;
  1: number;
  2: number;
}

export type Point3 = [number, number, number];
export type Point2 = [number, number];
export type BBox = [number, number, number, number];

export interface DominantColor {
  hex: string;
  ratio: number;
  rgb: [number, number, number];
}

/** One PPE object (segment or detect box). Live detect may include colors/anchor. */
export interface SegmentEntry {
  detected: true;
  name: PpeClassName;
  part: PpePart;
  conf: number;
  bbox: BBox;
  anchor?: Point2;
  colors?: DominantColor[];
  ignored?: boolean;
  ignore_reason?: string | null;
  track_id?: number | null;
}

/** Detect box entry — same shape as SegmentEntry; track_id often present. */
export type DetectEntry = SegmentEntry;

export interface GlovesPayload {
  left: SegmentEntry | null;
  right: SegmentEntry | null;
  other: SegmentEntry[];
}

export interface PersonPpe {
  helmet: SegmentEntry | null;
  gloves: GlovesPayload;
}

export interface DetectMeta {
  detect_mode: DetectMode;
  crop_mode: CropMode;
  targets: string[];
  source_task?: string;
}

export interface TrackInfo {
  raw_center: Point2;
  center: Point2;
  bbox: BBox;
  ankles: [Point2 | null, Point2 | null];
  feet_source: FeetSource;
  z_cam: number;
  world_point: Point3;
  camera_point: Point3;
}

/** Current production envelope (`type: "frame"`). */
export interface FramePayload {
  type: "frame";
  camera_id: string;
  occupancy: number;
  coordinate_frame: CoordinateFrame;
  pose_position: Record<string, Point3>;
  tracks: Record<string, TrackInfo>;
  tasks: {
    ppe?: Record<string, PersonPpe>;
    detect?: Record<string, PersonPpe>;
    detect_meta?: DetectMeta;
  };
  task_status: string[];
}

/** Legacy pose-only payload. */
export interface PosePayload {
  type: "pose";
  occupancy: number;
  pose_position: Record<string, Point3>;
  coordinate_frame: CoordinateFrame;
  camera_id: string;
}

export type WsMessage = FramePayload | PosePayload;

export type WorkerStatus = "present" | "absent" | "on_leave" | "break";

export interface WorkerProfile {
  id: string;
  name: string;
  role: string;
  zoneId: string;
  floorId: string;
  status: WorkerStatus;
  shiftId: string;
  hoursToday: number;
  productivityScore: number;
  ppeCompliant: boolean;
  lastSeenAt: string;
}
