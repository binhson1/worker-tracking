/**
 * Aggregate worker-data.json + live frames into dashboard metrics.
 */

import { isSameDay, isSameMonth } from "@/lib/utils";
import { summarizeFramePpe } from "@/lib/ppe";
import type {
  AttendanceBreakdown,
  DashboardMetrics,
  LiveCameraState,
  WorkerDataFile,
  ZoneDensity,
} from "@/types/dashboard";
import type { FramePayload, WorkerProfile } from "@/types/worker";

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

function buildZoneDensity(
  data: WorkerDataFile,
  liveCameras: LiveCameraState[] = [],
): ZoneDensity[] {
  const occupancyByCamera = new Map(
    liveCameras.map((c) => [c.cameraId, c.occupancy] as const),
  );
  const useLive = liveCameras.length > 0;

  return data.zones
    .map((zone) => {
      const floor = data.floors.find((f) => f.id === zone.floorId);
      const occupancy = useLive
        ? zone.cameraIds.reduce(
            (sum, camId) => sum + (occupancyByCamera.get(camId) ?? 0),
            0,
          )
        : data.workers.filter(
            (w) =>
              w.zoneId === zone.id &&
              (w.status === "present" || w.status === "break"),
          ).length;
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

export function computeMetrics(
  data: WorkerDataFile,
  liveCameras: LiveCameraState[] = [],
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
      : activeWorkers.reduce((sum, w) => sum + w.hoursToday, 0) / activeWorkers.length;

  const rosterCompliance =
    activeWorkers.length === 0
      ? 100
      : (activeWorkers.filter((w) => w.ppeCompliant).length / activeWorkers.length) * 100;

  const livePpe = liveCameras.reduce(
    (acc, cam) => {
      acc.detected += cam.ppeDetected;
      acc.compliant += cam.ppeCompliant;
      return acc;
    },
    { detected: 0, compliant: 0 },
  );

  const liveCompliance =
    livePpe.detected > 0 ? (livePpe.compliant / livePpe.detected) * 100 : null;

  const safetyComplianceRate = liveCompliance ?? rosterCompliance;

  const now = new Date();
  const incidentsToday = data.incidents.filter((i) => isSameDay(i.occurredAt, now)).length;
  const incidentsMonth = data.incidents.filter((i) => isSameMonth(i.occurredAt, now)).length;

  const liveOccupancy =
    liveCameras.length > 0
      ? liveCameras.reduce((sum, c) => sum + c.occupancy, 0)
      : attendance.present + attendance.onBreak;

  const currentShift =
    data.shifts.find((s) => s.id === "shift-morning") ?? data.shifts[0];

  // Prefer live camera PPE rates; fall back to sample frames / roster
  let ppeHelmetRate = rosterCompliance;
  let ppeGloveRate = rosterCompliance;

  const liveWithPpe = liveCameras.filter((c) => c.ppeDetected > 0);
  if (liveWithPpe.length > 0) {
    ppeHelmetRate =
      liveWithPpe.reduce((s, c) => s + c.helmetRate, 0) / liveWithPpe.length;
    ppeGloveRate =
      liveWithPpe.reduce((s, c) => s + c.gloveRate, 0) / liveWithPpe.length;
  } else if (data.sampleFrames.length > 0) {
    const blended = data.sampleFrames
      .map((f) => summarizeFramePpe(f.tasks.ppe))
      .filter((s) => s.total > 0);

    if (blended.length > 0) {
      ppeHelmetRate =
        blended.reduce((s, b) => s + b.helmetRate, 0) / blended.length;
      ppeGloveRate =
        blended.reduce((s, b) => s + b.gloveRate, 0) / blended.length;
    }
  }

  return {
    totalWorkers: data.workers.length,
    expectedHeadcount: currentShift?.expectedHeadcount ?? data.workers.length,
    attendance,
    productivity,
    safetyComplianceRate,
    incidentsToday,
    incidentsMonth,
    avgWorkHours,
    topZones: buildZoneDensity(data, liveCameras).slice(0, 5),
    liveOccupancy,
    activeCameras: liveCameras.length || data.zones.flatMap((z) => z.cameraIds).length,
    ppeHelmetRate,
    ppeGloveRate,
  };
}

export function frameToCameraState(frame: FramePayload): LiveCameraState {
  const ppe = summarizeFramePpe(frame.tasks.ppe);
  return {
    cameraId: frame.camera_id,
    occupancy: frame.occupancy,
    lastUpdated: new Date().toISOString(),
    trackCount: Object.keys(frame.tracks).length,
    ppeDetected: ppe.total,
    ppeCompliant: Math.round((ppe.complianceRate / 100) * ppe.total),
    helmetRate: ppe.helmetRate,
    gloveRate: ppe.gloveRate,
    taskStatus: frame.task_status ?? [],
  };
}

/** Soft mutation of metrics for offline realtime simulation. */
export function simulateTick(data: WorkerDataFile): WorkerDataFile {
  const nextWorkers = data.workers.map((w) => {
    if (w.status !== "present") return w;

    const jitter = (Math.random() - 0.5) * 4;
    const productivityScore = Math.min(
      100,
      Math.max(55, Math.round(w.productivityScore + jitter)),
    );
    const hoursToday = Math.min(12, Number((w.hoursToday + 0.02).toFixed(2)));
    const ppeFlip = Math.random() < 0.04 ? !w.ppeCompliant : w.ppeCompliant;

    return {
      ...w,
      productivityScore,
      hoursToday,
      ppeCompliant: ppeFlip,
      lastSeenAt: new Date().toISOString(),
    };
  });

  const nextHourly = data.hourlyMetrics.map((row, idx, arr) => {
    if (idx !== arr.length - 1) return row;
    return {
      ...row,
      present: Math.max(60, row.present + Math.round((Math.random() - 0.5) * 4)),
      productivity: Math.min(
        100,
        Math.max(60, row.productivity + Math.round((Math.random() - 0.5) * 3)),
      ),
      safetyRate: Math.min(
        100,
        Math.max(85, row.safetyRate + Math.round((Math.random() - 0.5) * 2)),
      ),
    };
  });

  // Rotate / jitter sample frame occupancy slightly
  const nextFrames = data.sampleFrames.map((frame) => {
    const delta = Math.random() < 0.5 ? 0 : Math.random() < 0.5 ? 1 : -1;
    const occupancy = Math.max(1, frame.occupancy + delta);
    return { ...frame, occupancy };
  });

  return {
    ...data,
    workers: nextWorkers,
    hourlyMetrics: nextHourly,
    sampleFrames: nextFrames,
    meta: {
      ...data.meta,
      generatedAt: new Date().toISOString(),
    },
  };
}
