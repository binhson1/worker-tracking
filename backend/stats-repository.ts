import { config } from "./config";
import { query } from "./db";

function number(value: string | number | null | undefined): number {
  return Number(value ?? 0);
}

async function siteId(): Promise<string> {
  const result = await query<{ id: string }>(
    "SELECT id FROM sites WHERE code = $1",
    [config.siteCode],
  );
  if (!result.rows[0]) throw new Error(`Site ${config.siteCode} not found`);
  return result.rows[0].id;
}

function parseRange(from?: string, to?: string): { from: Date; to: Date } {
  const end = to ? new Date(to) : new Date();
  const start = from
    ? new Date(from)
    : new Date(end.getTime() - 24 * 60 * 60 * 1000);
  return { from: start, to: end };
}

export async function getOccupancyStats(from?: string, to?: string, cameraId?: string) {
  const id = await siteId();
  const range = parseRange(from, to);
  const params: unknown[] = [id, range.from, range.to];
  let cameraFilter = "";
  if (cameraId) {
    params.push(cameraId);
    cameraFilter = ` AND camera_id = $${params.length}`;
  }

  const hourly = await query<{
    bucket: Date;
    camera_id: string;
    avg_occupancy: string;
    peak_occupancy: number;
  }>(
    `SELECT bucket, camera_id, avg_occupancy, peak_occupancy
     FROM vision_metrics_hourly
     WHERE site_id = $1 AND bucket >= $2 AND bucket <= $3${cameraFilter}
     ORDER BY bucket`,
    params,
  );

  const snapshots = await query<{
    observed_at: Date;
    camera_id: string;
    occupancy: number;
  }>(
    `SELECT observed_at, camera_id, occupancy
     FROM occupancy_snapshots
     WHERE site_id = $1 AND observed_at >= $2 AND observed_at <= $3${cameraFilter}
     ORDER BY observed_at`,
    params,
  );

  return {
    from: range.from.toISOString(),
    to: range.to.toISOString(),
    hourly: hourly.rows.map((row) => ({
      bucket: row.bucket.toISOString(),
      cameraId: row.camera_id,
      avgOccupancy: number(row.avg_occupancy),
      peakOccupancy: row.peak_occupancy,
    })),
    samples: snapshots.rows.map((row) => ({
      observedAt: row.observed_at.toISOString(),
      cameraId: row.camera_id,
      occupancy: row.occupancy,
    })),
  };
}

export async function getPpeStats(from?: string, to?: string) {
  const id = await siteId();
  const range = parseRange(from, to);
  const hourly = await query<{
    bucket: Date;
    camera_id: string;
    worn: number | null;
    missing: number | null;
    unknown_count: number | null;
    known: number | null;
    helmet_rate: string | null;
    glove_rate: string | null;
    compliance_rate: string | null;
  }>(
    `SELECT bucket, camera_id, worn, missing, unknown_count, known,
            helmet_rate, glove_rate, compliance_rate
     FROM ppe_metrics_hourly
     WHERE site_id = $1 AND bucket >= $2 AND bucket <= $3
     ORDER BY bucket`,
    [id, range.from, range.to],
  );

  return {
    from: range.from.toISOString(),
    to: range.to.toISOString(),
    hourly: hourly.rows.map((row) => ({
      bucket: row.bucket.toISOString(),
      cameraId: row.camera_id,
      worn: row.worn ?? 0,
      missing: row.missing ?? 0,
      unknown: row.unknown_count ?? 0,
      known: row.known ?? 0,
      helmetRate: row.helmet_rate == null ? null : number(row.helmet_rate),
      gloveRate: row.glove_rate == null ? null : number(row.glove_rate),
      complianceRate:
        row.compliance_rate == null ? null : number(row.compliance_rate),
    })),
  };
}

export async function getLineCrossStats(from?: string, to?: string) {
  const id = await siteId();
  const range = parseRange(from, to);
  const rows = await query<{
    bucket: Date;
    camera_id: string;
    direction: "in" | "out";
    event_count: string;
  }>(
    `SELECT date_trunc('hour', observed_at) AS bucket,
            camera_id, direction, sum(event_count)::text AS event_count
     FROM line_cross_events
     WHERE site_id = $1 AND observed_at >= $2 AND observed_at <= $3
     GROUP BY date_trunc('hour', observed_at), camera_id, direction
     ORDER BY bucket`,
    [id, range.from, range.to],
  );

  return {
    from: range.from.toISOString(),
    to: range.to.toISOString(),
    hourly: rows.rows.map((row) => ({
      bucket: row.bucket.toISOString(),
      cameraId: row.camera_id,
      direction: row.direction,
      count: number(row.event_count),
    })),
  };
}

export async function getPpeAlerts(openOnly: boolean) {
  const id = await siteId();
  const result = await query<{
    id: string;
    camera_id: string;
    track_id: string;
    violation_type: string;
    started_at: Date;
    ended_at: Date | null;
  }>(
    `SELECT id::text, camera_id, track_id, violation_type, started_at, ended_at
     FROM ppe_alerts
     WHERE site_id = $1 ${openOnly ? "AND ended_at IS NULL" : ""}
     ORDER BY started_at DESC
     LIMIT 200`,
    [id],
  );

  return result.rows.map((row) => ({
    id: row.id,
    cameraId: row.camera_id,
    trackId: row.track_id,
    violationType: row.violation_type,
    startedAt: row.started_at.toISOString(),
    endedAt: row.ended_at?.toISOString() ?? null,
    open: row.ended_at == null,
  }));
}

export async function getHeatmap(from?: string, to?: string) {
  const id = await siteId();
  const range = parseRange(from, to);
  const rows = await query<{
    gx: number;
    gz: number;
    hits: string;
  }>(
    `SELECT round(world_x::numeric, 1)::float AS gx,
            round(world_z::numeric, 1)::float AS gz,
            count(*)::text AS hits
     FROM track_samples
     WHERE site_id = $1
       AND observed_at >= $2 AND observed_at <= $3
       AND world_x IS NOT NULL AND world_z IS NOT NULL
     GROUP BY 1, 2
     ORDER BY hits DESC
     LIMIT 400`,
    [id, range.from, range.to],
  );

  return {
    from: range.from.toISOString(),
    to: range.to.toISOString(),
    cells: rows.rows.map((row) => ({
      x: row.gx,
      z: row.gz,
      hits: number(row.hits),
    })),
  };
}
