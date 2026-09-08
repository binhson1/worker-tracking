/**
 * Aggregate site config + live frames into dashboard metrics.
 */

import { pickCurrentShift } from "@/lib/current-shift";
import { crossingDeltas, parseCrossingCounts } from "@/lib/line-cross";
import { findProximityPairs } from "@/lib/proximity";
import { summarizeFrameTasks } from "@/lib/ppe";
import { isSameDay, isSameMonth } from "@/lib/utils";
import type {
  AttendanceBreakdown,
  DashboardMetrics,
  FloorPerson,
  LiveCameraState,
  WorkerDataFile,
  ZoneDensity,
} from "@/types/dashboard";
import type { FramePayload, WorkerProfile } from "@/types/worker";

export const CAMERA_STALE_MS = 15_000;

function countByStatus(workers: WorkerProfile[]): AttendanceBreakdown {
  const present = workers.filter((w) => w.status === "present").length;
  const absent = workers.filter((w) => w.status === "absent").length;
  const onLeave = workers.filter((w) => w.status === "on_leave").length;
  const onBreak = workers.filter((w) => w.status === "break").length;
  const total = workers.length || 1;

  return {
    present,
    absent,
    onLeave,
    onBreak,
    total: workers.length,
    presentRate: (present / total) * 100,
    absentRate: (absent / total) * 100,
    leaveRate: (onLeave / total) * 100,
  };
}

export function buildZoneDensity(
  data: WorkerDataFile,
  liveCameras: LiveCameraState[] = [],
): ZoneDensity[] {
  const occupancyByCamera = new Map(
    liveCameras.map((c) => [c.cameraId, c.occupancy] as const),
  );
  const useCameras = liveCameras.length > 0;

  return data.zones
    .map((zone) => {
      const floor = data.floors.find((f) => f.id === zone.floorId);
      const occupancy = useCameras
        ? zone.cameraIds.reduce(
            (sum, camId) => sum + (occupancyByCamera.get(camId) ?? 0),
            0,
          )
        : 0;
      const density = zone.capacity > 0 ? occupancy / zone.capacity : 0;

      return {
        zoneId: zone.id,
        zoneName: zone.name,
        floorId: zone.floorId,
        floorName: floor?.name ?? zone.floorId,
        occupancy,
        capacity: zone.capacity,
        density,
      };
    })
    .sort((a, b) => b.density - a.density);
}

export function zoneIdForCamera(
  data: WorkerDataFile,
  cameraId: string,
): string | null {
  const zone = data.zones.find((z) => z.cameraIds.includes(cameraId));
  return zone?.id ?? null;
}

export function peopleFromFrames(frames: FramePayload[]): FloorPerson[] {
  const people: FloorPerson[] = [];
  for (const frame of frames) {
    for (const [trackId, track] of Object.entries(frame.tracks)) {
      const point = track.world_point;
      if (!point) continue;
      people.push({
        id: `${frame.camera_id}:${trackId}`,
        cameraId: frame.camera_id,
        trackId,
        label: `${frame.camera_id.replace(/^camera_?/i, "C")}-${trackId}`,
        worldX: point[0],
        worldZ: point[2],
        feetSource: track.feet_source,
      });
    }
  }
  return people;
}

export function computeMetrics(
  data: WorkerDataFile,
  liveCameras: LiveCameraState[] = [],
  latestFrames: FramePayload[] = [],
  now = new Date(),
): DashboardMetrics {
  const attendance = countByStatus(data.workers);
  const activeWorkers = data.workers.filter(
    (w) => w.status === "present" || w.status === "break",
  );

  const productivity =
    activeWorkers.length === 0
      ? 0
      : activeWorkers.reduce((sum, w) => sum + w.productivityScore, 0) /
        activeWorkers.length;

  const avgWorkHours =
    activeWorkers.length === 0
      ? 0
      : activeWorkers.reduce((sum, w) => sum + w.hoursToday, 0) /
        activeWorkers.length;

  const ppeTotals = liveCameras.reduce(
    (acc, cam) => {
      acc.worn += cam.ppeWorn;
      acc.missing += cam.ppeMissing;
      acc.unknown += cam.ppeUnknown;
      acc.known += cam.ppeKnown;
      acc.helmet += cam.helmetRate != null && cam.ppeKnown > 0 ? cam.helmetRate : 0;
      acc.helmetN += cam.helmetRate != null ? 1 : 0;
      acc.glove += cam.gloveRate != null && cam.ppeKnown > 0 ? cam.gloveRate : 0;
      acc.gloveN += cam.gloveRate != null ? 1 : 0;
      acc.lineIn += cam.lineIn;
      acc.lineOut += cam.lineOut;
      return acc;
    },
    {
      worn: 0,
      missing: 0,
      unknown: 0,
      known: 0,
      helmet: 0,
      helmetN: 0,
      glove: 0,
      gloveN: 0,
      lineIn: 0,
      lineOut: 0,
    },
  );

  const safetyComplianceRate =
    ppeTotals.known > 0 ? (ppeTotals.worn / ppeTotals.known) * 100 : null;

  const incidentsToday = data.incidents.filter((i) =>
    isSameDay(i.occurredAt, now),
  ).length;
  const incidentsMonth = data.incidents.filter((i) =>
    isSameMonth(i.occurredAt, now),
  ).length;

  const liveOccupancy = liveCameras.reduce((sum, c) => sum + c.occupancy, 0);

  const currentShift = pickCurrentShift(
    data.shifts,
    now,
    data.meta.timezone || "UTC",
  );

  const mappedIds = new Set(data.zones.flatMap((z) => z.cameraIds));
  const unmappedCameraCount = liveCameras.filter(
    (c) => !mappedIds.has(c.cameraId),
  ).length;

  const staleCameraCount = liveCameras.filter((c) => {
    const age = now.getTime() - new Date(c.lastUpdated).getTime();
    return age > CAMERA_STALE_MS;
  }).length;

  const proximityCount = findProximityPairs(latestFrames).length;

  return {
    totalWorkers: data.workers.length,
    expectedHeadcount: currentShift?.expectedHeadcount ?? 0,
    attendance,
    productivity,
    safetyComplianceRate,
    incidentsToday,
    incidentsMonth,
    avgWorkHours,
    topZones: buildZoneDensity(data, liveCameras).slice(0, 5),
    liveOccupancy,
    activeCameras: liveCameras.length,
    ppeHelmetRate:
      ppeTotals.helmetN > 0 ? ppeTotals.helmet / ppeTotals.helmetN : null,
    ppeGloveRate:
      ppeTotals.gloveN > 0 ? ppeTotals.glove / ppeTotals.gloveN : null,
    ppeWorn: ppeTotals.worn,
    ppeMissing: ppeTotals.missing,
    ppeUnknown: ppeTotals.unknown,
    ppeKnown: ppeTotals.known,
    lineIn: ppeTotals.lineIn,
    lineOut: ppeTotals.lineOut,
    proximityCount,
    unmappedCameraCount,
    currentShiftName: currentShift?.name ?? null,
    staleCameraCount,
  };
}

export function frameToCameraState(
  frame: FramePayload,
  previous?: LiveCameraState,
  mappedZoneId?: string | null,
): LiveCameraState {
  const ppe = summarizeFrameTasks(frame);
  const counts = parseCrossingCounts(frame.task_status);
  const previousCounts = previous
    ? { in: previous.lineIn, out: previous.lineOut }
    : null;
  const deltas = crossingDeltas(counts, previousCounts);

  return {
    cameraId: frame.camera_id,
    occupancy: Math.max(0, frame.occupancy),
    lastUpdated: new Date().toISOString(),
    trackCount: Object.keys(frame.tracks).length,
    ppeDetected: ppe.total,
    ppeWorn: ppe.worn,
    ppeMissing: ppe.missing,
    ppeUnknown: ppe.unknown,
    ppeKnown: ppe.known,
    ppeCompliant: ppe.worn,
    helmetRate: ppe.helmetRate,
    gloveRate: ppe.gloveRate,
    complianceRate: ppe.complianceRate,
    lineIn: counts?.in ?? previous?.lineIn ?? 0,
    lineOut: counts?.out ?? previous?.lineOut ?? 0,
    lineInDelta: deltas.in,
    lineOutDelta: deltas.out,
    taskStatus: frame.task_status ?? [],
    detectMode: ppe.detectMode,
    cropMode: ppe.cropMode,
    unassignedCount: ppe.unassignedCount,
    mappedZoneId: mappedZoneId ?? previous?.mappedZoneId ?? null,
  };
}
