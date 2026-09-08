import type { WorkerDataFile } from "../src/types/dashboard";
import type { FramePayload, WorkerProfile } from "../src/types/worker";
import { config } from "./config";
import { query, transaction } from "./db";

type SiteRow = {
  id: string;
  code: string;
  name: string;
  timezone: string;
  simulation_interval_ms: number;
};

function number(value: string | number): number {
  return Number(value);
}

export async function getDashboardData(
  sampleFrames: FramePayload[],
): Promise<WorkerDataFile> {
  const siteResult = await query<SiteRow>(
    `SELECT id, code, name, timezone, simulation_interval_ms
     FROM sites WHERE code = $1`,
    [config.siteCode],
  );
  const site = siteResult.rows[0];
  if (!site) throw new Error(`Site ${config.siteCode} not found`);

  const [
    shiftsResult,
    floorsResult,
    zonesResult,
    camerasResult,
    workersResult,
    incidentsResult,
    hourlyResult,
    dailyResult,
  ] = await Promise.all([
    query<{
      id: string;
      name: string;
      start: string;
      end: string;
      expected_headcount: number;
    }>(
      `SELECT id, name, starts_at::text AS start, ends_at::text AS end,
              expected_headcount
       FROM shifts WHERE site_id = $1 ORDER BY starts_at`,
      [site.id],
    ),
    query<{ id: string; name: string; level: number }>(
      `SELECT id, name, level FROM floors
       WHERE site_id = $1 ORDER BY level`,
      [site.id],
    ),
    query<{
      id: string;
      name: string;
      floor_id: string;
      capacity: number;
      grid_row: number;
      grid_col: number;
    }>(
      `SELECT z.id, z.name, z.floor_id, z.capacity, z.grid_row, z.grid_col
       FROM zones z JOIN floors f ON f.id = z.floor_id
       WHERE f.site_id = $1 ORDER BY f.level, z.grid_row, z.grid_col`,
      [site.id],
    ),
    query<{ id: string; zone_id: string | null }>(
      `SELECT id, zone_id FROM cameras
       WHERE site_id = $1 AND enabled = true ORDER BY id`,
      [site.id],
    ),
    query<{
      id: string;
      name: string;
      role: string;
      zone_id: string;
      floor_id: string;
      status: WorkerProfile["status"];
      shift_id: string;
      hours_today: string;
      productivity_score: string;
      ppe_compliant: boolean;
      last_seen_at: Date | null;
    }>(
      `SELECT w.id, w.name, w.role, w.zone_id, z.floor_id, w.status,
              w.shift_id, w.hours_today, w.productivity_score,
              w.ppe_compliant, w.last_seen_at
       FROM workers w JOIN zones z ON z.id = w.zone_id
       WHERE w.site_id = $1 ORDER BY w.id`,
      [site.id],
    ),
    query<{
      id: string;
      severity: "low" | "medium" | "high" | "critical";
      category: string;
      zone_id: string;
      floor_id: string;
      description: string;
      occurred_at: Date;
      resolved: boolean;
    }>(
      `SELECT i.id, i.severity, i.category, i.zone_id, z.floor_id,
              i.description, i.occurred_at, i.resolved
       FROM incidents i JOIN zones z ON z.id = i.zone_id
       WHERE i.site_id = $1 ORDER BY i.occurred_at DESC`,
      [site.id],
    ),
    query<{
      hour_label: string;
      present: number;
      productivity: string;
      safety_rate: string;
      incidents: number;
    }>(
      `SELECT hour_label, present, productivity, safety_rate, incidents
       FROM hourly_metric_baselines WHERE site_id = $1 ORDER BY hour_label`,
      [site.id],
    ),
    query<{
      metric_date: string;
      present: number;
      absent: number;
      on_leave: number;
      productivity: string;
      safety_rate: string;
      incidents: number;
      avg_hours: string;
    }>(
      `SELECT to_char(metric_date, 'YYYY-MM-DD') AS metric_date,
              present, absent, on_leave, productivity, safety_rate,
              incidents, avg_hours
       FROM daily_trend_baselines WHERE site_id = $1 ORDER BY metric_date`,
      [site.id],
    ),
  ]);

  const camerasByZone = new Map<string, string[]>();
  for (const camera of camerasResult.rows) {
    if (!camera.zone_id) continue;
    const ids = camerasByZone.get(camera.zone_id) ?? [];
    ids.push(camera.id);
    camerasByZone.set(camera.zone_id, ids);
  }

  const zonesByFloor = new Map<string, string[]>();
  for (const zone of zonesResult.rows) {
    const ids = zonesByFloor.get(zone.floor_id) ?? [];
    ids.push(zone.id);
    zonesByFloor.set(zone.floor_id, ids);
  }

  return {
    meta: {
      siteName: site.name,
      siteCode: site.code,
      timezone: site.timezone,
      generatedAt: new Date().toISOString(),
      simulationIntervalMs: site.simulation_interval_ms,
    },
    shifts: shiftsResult.rows.map((shift) => ({
      id: shift.id,
      name: shift.name,
      start: shift.start.slice(0, 5),
      end: shift.end.slice(0, 5),
      expectedHeadcount: shift.expected_headcount,
    })),
    floors: floorsResult.rows.map((floor) => ({
      id: floor.id,
      name: floor.name,
      level: floor.level,
      zones: zonesByFloor.get(floor.id) ?? [],
    })),
    zones: zonesResult.rows.map((zone) => ({
      id: zone.id,
      name: zone.name,
      floorId: zone.floor_id,
      capacity: zone.capacity,
      cameraIds: camerasByZone.get(zone.id) ?? [],
      grid: [zone.grid_row, zone.grid_col],
    })),
    workers: workersResult.rows.map((worker) => ({
      id: worker.id,
      name: worker.name,
      role: worker.role,
      zoneId: worker.zone_id,
      floorId: worker.floor_id,
      status: worker.status,
      shiftId: worker.shift_id,
      hoursToday: number(worker.hours_today),
      productivityScore: number(worker.productivity_score),
      ppeCompliant: worker.ppe_compliant,
      lastSeenAt: worker.last_seen_at?.toISOString() ?? new Date(0).toISOString(),
    })),
    incidents: incidentsResult.rows.map((incident) => ({
      id: incident.id,
      severity: incident.severity,
      category: incident.category,
      zoneId: incident.zone_id,
      floorId: incident.floor_id,
      description: incident.description,
      occurredAt: incident.occurred_at.toISOString(),
      resolved: incident.resolved,
    })),
    hourlyMetrics: hourlyResult.rows.map((metric) => ({
      hour: metric.hour_label,
      present: metric.present,
      productivity: number(metric.productivity),
      safetyRate: number(metric.safety_rate),
      incidents: metric.incidents,
    })),
    dailyTrends: dailyResult.rows.map((trend) => ({
      date: trend.metric_date,
      present: trend.present,
      absent: trend.absent,
      onLeave: trend.on_leave,
      productivity: number(trend.productivity),
      safetyRate: number(trend.safety_rate),
      incidents: trend.incidents,
      avgHours: number(trend.avg_hours),
    })),
    sampleFrames,
  };
}

export async function resolveIncident(
  incidentId: string,
  actor: string,
): Promise<boolean> {
  return transaction(async (client) => {
    const updated = await client.query(
      `UPDATE incidents
       SET resolved = true, resolved_at = now(), updated_at = now()
       WHERE id = $1 AND resolved = false
       RETURNING id`,
      [incidentId],
    );
    if (!updated.rowCount) return false;
    await client.query(
      `INSERT INTO incident_audit(incident_id, action, actor)
       VALUES ($1, 'resolved', $2)`,
      [incidentId, actor],
    );
    return true;
  });
}
