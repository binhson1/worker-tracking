import { readFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import type { WorkerDataFile } from "../src/types/dashboard";
import { closeDatabase, transaction } from "./db";

const here = path.dirname(fileURLToPath(import.meta.url));
const dataFile = path.resolve(here, "../data/worker-data.json");

export async function seedDatabase(): Promise<void> {
  const data = JSON.parse(await readFile(dataFile, "utf8")) as WorkerDataFile;

  await transaction(async (client) => {
    const siteResult = await client.query<{ id: string }>(
      `INSERT INTO sites(code, name, timezone, simulation_interval_ms, updated_at)
       VALUES ($1, $2, $3, $4, now())
       ON CONFLICT (code) DO UPDATE SET
         name = EXCLUDED.name,
         timezone = EXCLUDED.timezone,
         simulation_interval_ms = EXCLUDED.simulation_interval_ms,
         updated_at = now()
       RETURNING id`,
      [
        data.meta.siteCode,
        data.meta.siteName,
        data.meta.timezone,
        data.meta.simulationIntervalMs,
      ],
    );
    const siteId = siteResult.rows[0].id;

    for (const floor of data.floors) {
      await client.query(
        `INSERT INTO floors(id, site_id, name, level)
         VALUES ($1, $2, $3, $4)
         ON CONFLICT (id) DO UPDATE SET
           site_id = EXCLUDED.site_id, name = EXCLUDED.name, level = EXCLUDED.level`,
        [floor.id, siteId, floor.name, floor.level],
      );
    }

    for (const zone of data.zones) {
      await client.query(
        `INSERT INTO zones(id, floor_id, name, capacity, grid_row, grid_col)
         VALUES ($1, $2, $3, $4, $5, $6)
         ON CONFLICT (id) DO UPDATE SET
           floor_id = EXCLUDED.floor_id,
           name = EXCLUDED.name,
           capacity = EXCLUDED.capacity,
           grid_row = EXCLUDED.grid_row,
           grid_col = EXCLUDED.grid_col`,
        [zone.id, zone.floorId, zone.name, zone.capacity, zone.grid[0], zone.grid[1]],
      );
    }

    for (const shift of data.shifts) {
      await client.query(
        `INSERT INTO shifts(id, site_id, name, starts_at, ends_at, expected_headcount)
         VALUES ($1, $2, $3, $4, $5, $6)
         ON CONFLICT (id) DO UPDATE SET
           site_id = EXCLUDED.site_id,
           name = EXCLUDED.name,
           starts_at = EXCLUDED.starts_at,
           ends_at = EXCLUDED.ends_at,
           expected_headcount = EXCLUDED.expected_headcount`,
        [
          shift.id,
          siteId,
          shift.name,
          shift.start,
          shift.end,
          shift.expectedHeadcount,
        ],
      );
    }

    for (const zone of data.zones) {
      for (const cameraId of zone.cameraIds) {
        await client.query(
          `INSERT INTO cameras(id, site_id, zone_id)
           VALUES ($1, $2, $3)
           ON CONFLICT (id) DO UPDATE SET
             site_id = EXCLUDED.site_id, zone_id = EXCLUDED.zone_id`,
          [cameraId, siteId, zone.id],
        );
      }
    }

    for (const worker of data.workers) {
      await client.query(
        `INSERT INTO workers(
           id, site_id, name, role, zone_id, shift_id, status, hours_today,
           productivity_score, ppe_compliant, last_seen_at, updated_at
         )
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,now())
         ON CONFLICT (id) DO UPDATE SET
           site_id = EXCLUDED.site_id,
           name = EXCLUDED.name,
           role = EXCLUDED.role,
           zone_id = EXCLUDED.zone_id,
           shift_id = EXCLUDED.shift_id,
           status = EXCLUDED.status,
           hours_today = EXCLUDED.hours_today,
           productivity_score = EXCLUDED.productivity_score,
           ppe_compliant = EXCLUDED.ppe_compliant,
           last_seen_at = EXCLUDED.last_seen_at,
           updated_at = now()`,
        [
          worker.id,
          siteId,
          worker.name,
          worker.role,
          worker.zoneId,
          worker.shiftId,
          worker.status,
          worker.hoursToday,
          worker.productivityScore,
          worker.ppeCompliant,
          worker.lastSeenAt,
        ],
      );
    }

    for (const incident of data.incidents) {
      await client.query(
        `INSERT INTO incidents(
           id, site_id, zone_id, severity, category, description,
           occurred_at, resolved, resolved_at, updated_at
         )
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,CASE WHEN $8 THEN $7::timestamptz ELSE NULL END,now())
         ON CONFLICT (id) DO UPDATE SET
           site_id = EXCLUDED.site_id,
           zone_id = EXCLUDED.zone_id,
           severity = EXCLUDED.severity,
           category = EXCLUDED.category,
           description = EXCLUDED.description,
           occurred_at = EXCLUDED.occurred_at,
           resolved = EXCLUDED.resolved,
           resolved_at = EXCLUDED.resolved_at,
           updated_at = now()`,
        [
          incident.id,
          siteId,
          incident.zoneId,
          incident.severity,
          incident.category,
          incident.description,
          incident.occurredAt,
          incident.resolved,
        ],
      );
    }

    for (const metric of data.hourlyMetrics) {
      await client.query(
        `INSERT INTO hourly_metric_baselines(
           site_id, hour_label, present, productivity, safety_rate, incidents
         ) VALUES ($1,$2,$3,$4,$5,$6)
         ON CONFLICT (site_id, hour_label) DO UPDATE SET
           present = EXCLUDED.present,
           productivity = EXCLUDED.productivity,
           safety_rate = EXCLUDED.safety_rate,
           incidents = EXCLUDED.incidents`,
        [
          siteId,
          metric.hour,
          metric.present,
          metric.productivity,
          metric.safetyRate,
          metric.incidents,
        ],
      );
    }

    for (const trend of data.dailyTrends) {
      await client.query(
        `INSERT INTO daily_trend_baselines(
           site_id, metric_date, present, absent, on_leave, productivity,
           safety_rate, incidents, avg_hours
         ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9)
         ON CONFLICT (site_id, metric_date) DO UPDATE SET
           present = EXCLUDED.present,
           absent = EXCLUDED.absent,
           on_leave = EXCLUDED.on_leave,
           productivity = EXCLUDED.productivity,
           safety_rate = EXCLUDED.safety_rate,
           incidents = EXCLUDED.incidents,
           avg_hours = EXCLUDED.avg_hours`,
        [
          siteId,
          trend.date,
          trend.present,
          trend.absent,
          trend.onLeave,
          trend.productivity,
          trend.safetyRate,
          trend.incidents,
          trend.avgHours,
        ],
      );
    }
  });

  console.log(`Seeded ${data.meta.siteCode} from data/worker-data.json`);
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  seedDatabase()
    .then(() => closeDatabase())
    .catch(async (error) => {
      console.error(error);
      await closeDatabase();
      process.exitCode = 1;
    });
}
