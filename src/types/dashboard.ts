/**
 * Dashboard domain models aggregated from JSON + live WebSocket frames.
 */

import type { FramePayload, WorkerProfile, WorkerStatus } from "./worker";

export type ViewMode = "2d" | "3d";

export type AppRoute = "overview" | "analytics" | "visualization" | "reports";

/** Live pipeline vs offline simulation. */
export type DataSourceMode = "live" | "simulated" | "connecting" | "disconnected";

export interface ShiftInfo {
  id: string;
  name: string;
  start: string;
  end: string;
  expectedHeadcount: number;
}

export interface ZoneInfo {
  id: string;
  name: string;
  floorId: string;
  capacity: number;
  cameraIds: string[];
  /** Grid cell for 2D heatmap [row, col] */
  grid: [number, number];
}

export interface FloorInfo {
  id: string;
  name: string;
  level: number;
  zones: string[];
}

export interface IncidentRecord {
  id: string;
  severity: "low" | "medium" | "high" | "critical";
  category: string;
  zoneId: string;
  floorId: string;
  description: string;
  occurredAt: string;
  resolved: boolean;
}

export interface HourlyMetric {
  hour: string;
  present: number;
  productivity: number;
  safetyRate: number;
  incidents: number;
}

export interface DailyTrend {
  date: string;
  present: number;
  absent: number;
  onLeave: number;
  productivity: number;
  safetyRate: number;
  incidents: number;
  avgHours: number;
}

export interface ZoneDensity {
  zoneId: string;
  zoneName: string;
  floorId: string;
  floorName: string;
  occupancy: number;
  capacity: number;
  density: number;
}

export interface AttendanceBreakdown {
  present: number;
  absent: number;
  onLeave: number;
  onBreak: number;
  total: number;
  presentRate: number;
  absentRate: number;
  leaveRate: number;
}

export interface DashboardMetrics {
  totalWorkers: number;
  expectedHeadcount: number;
  attendance: AttendanceBreakdown;
  productivity: number;
  safetyComplianceRate: number | null;
  incidentsToday: number;
  incidentsMonth: number;
  avgWorkHours: number;
  topZones: ZoneDensity[];
  liveOccupancy: number;
  activeCameras: number;
  ppeHelmetRate: number | null;
  ppeGloveRate: number | null;
  ppeWorn: number;
  ppeMissing: number;
  ppeUnknown: number;
  ppeKnown: number;
  lineIn: number;
  lineOut: number;
  proximityCount: number;
  unmappedCameraCount: number;
  currentShiftName: string | null;
  staleCameraCount: number;
}

export interface FloorPerson {
  id: string;
  cameraId: string;
  trackId: string;
  label: string;
  worldX: number;
  worldZ: number;
  feetSource?: string;
}

export interface WorkerDataFile {
  meta: {
    siteName: string;
    siteCode: string;
    timezone: string;
    generatedAt: string;
    simulationIntervalMs: number;
  };
  shifts: ShiftInfo[];
  floors: FloorInfo[];
  zones: ZoneInfo[];
  workers: WorkerProfile[];
  incidents: IncidentRecord[];
  hourlyMetrics: HourlyMetric[];
  dailyTrends: DailyTrend[];
  /** Sample frames keyed by camera for simulation / fallback. */
  sampleFrames: FramePayload[];
}

export interface LiveCameraState {
  cameraId: string;
  occupancy: number;
  lastUpdated: string;
  trackCount: number;
  ppeDetected: number;
  ppeWorn: number;
  ppeMissing: number;
  ppeUnknown: number;
  ppeKnown: number;
  ppeCompliant: number;
  helmetRate: number | null;
  gloveRate: number | null;
  complianceRate: number | null;
  lineIn: number;
  lineOut: number;
  lineInDelta: number;
  lineOutDelta: number;
  taskStatus: string[];
  detectMode?: string | null;
  cropMode?: string | null;
  unassignedCount?: number;
  mappedZoneId?: string | null;
}
export type StatusCounts = Record<WorkerStatus, number>;
