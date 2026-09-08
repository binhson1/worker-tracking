import { explicitViolationType, resolvePersonPpeMap, summarizeFrameTasks } from "../src/lib/ppe";
import { crossingDeltas, parseCrossingCounts } from "../src/lib/line-cross";
import type { PoolClient } from "pg";
import type { FramePayload, PersonPpe } from "../src/types/worker";
import { config } from "./config";
import { query, transaction } from "./db";

type ViolationType = "helmet" | "glove" | "both";

export class TelemetryWriter {
  private siteId: string | null = null;
  private readonly lastSnapshotAt = new Map<string, number>();
  private readonly lastCrossing = new Map<string, { in: number; out: number }>();
  private readonly missingViolationFrames = new Map<string, number>();
  private lastCleanupAt = 0;

  private async getSiteId(): Promise<string> {
    if (this.siteId) return this.siteId;
    const result = await query<{ id: string }>(
      "SELECT id FROM sites WHERE code = $1",
      [config.siteCode],
    );
    if (!result.rows[0]) {
      throw new Error(
        `Site ${config.siteCode} is missing. Run npm run db:seed first.`,
      );
    }
    this.siteId = result.rows[0].id;
    return this.siteId;
  }

  private async ensureCamera(cameraId: string, siteId: string): Promise<void> {
    await query(
      `INSERT INTO cameras(id, site_id, zone_id)
       VALUES ($1, $2, NULL)
       ON CONFLICT (id) DO NOTHING`,
      [cameraId, siteId],
    );
  }

  async persist(frame: FramePayload, receivedAt = new Date()): Promise<boolean> {
    const now = receivedAt.getTime();
    const last = this.lastSnapshotAt.get(frame.camera_id) ?? 0;
    if (now - last < config.snapshotIntervalMs) return false;
    this.lastSnapshotAt.set(frame.camera_id, now);

    const siteId = await this.getSiteId();
    await this.ensureCamera(frame.camera_id, siteId);
    const ppe = summarizeFrameTasks(frame);
    const people = resolvePersonPpeMap(frame);

    await transaction(async (client) => {
      await client.query(
        `INSERT INTO occupancy_snapshots(
           observed_at, site_id, camera_id, occupancy, track_count
         ) VALUES ($1,$2,$3,$4,$5)
         ON CONFLICT (observed_at, camera_id) DO NOTHING`,
        [
          receivedAt,
          siteId,
          frame.camera_id,
          Math.max(0, frame.occupancy),
          Object.keys(frame.tracks).length,
        ],
      );

      await client.query(
        `INSERT INTO ppe_snapshots(
           observed_at, site_id, camera_id, detected, compliant,
           helmet_rate, glove_rate, compliance_rate, detect_meta,
           worn, missing, unknown_count, known
         ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13)
         ON CONFLICT (observed_at, camera_id) DO NOTHING`,
        [
          receivedAt,
          siteId,
          frame.camera_id,
          ppe.total,
          ppe.worn,
          ppe.helmetRate ?? 0,
          ppe.gloveRate ?? 0,
          ppe.complianceRate ?? 0,
          frame.tasks.detect_meta ?? {},
          ppe.worn,
          ppe.missing,
          ppe.unknown,
          ppe.known,
        ],
      );

      for (const [trackId, track] of Object.entries(frame.tracks)) {
        await client.query(
          `INSERT INTO track_samples(
             observed_at, site_id, camera_id, track_id,
             world_x, world_y, world_z, bbox
           ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8)
           ON CONFLICT (observed_at, camera_id, track_id) DO NOTHING`,
          [
            receivedAt,
            siteId,
            frame.camera_id,
            trackId,
            track.world_point?.[0] ?? null,
            track.world_point?.[1] ?? null,
            track.world_point?.[2] ?? null,
            track.bbox ?? null,
          ],
        );
      }

      await this.persistPpeTransitions(
        client,
        siteId,
        frame,
        people,
        receivedAt,
      );
      await this.persistLineCrossing(client, siteId, frame, receivedAt);
    });
    await this.cleanupExpiredTelemetry(now);

    return true;
  }

  private async cleanupExpiredTelemetry(now: number): Promise<void> {
    if (now - this.lastCleanupAt < 24 * 60 * 60 * 1000) return;
    this.lastCleanupAt = now;
    await transaction(async (client) => {
      await client.query(
        "DELETE FROM occupancy_snapshots WHERE observed_at < now() - INTERVAL '14 days'",
      );
      await client.query(
        "DELETE FROM ppe_snapshots WHERE observed_at < now() - INTERVAL '14 days'",
      );
      await client.query(
        "DELETE FROM track_samples WHERE observed_at < now() - INTERVAL '7 days'",
      );
      await client.query(
        "DELETE FROM line_cross_events WHERE observed_at < now() - INTERVAL '1 year'",
      );
    });
  }

  private async persistPpeTransitions(
    client: PoolClient,
    siteId: string,
    frame: FramePayload,
    people: Record<string, PersonPpe>,
    receivedAt: Date,
  ): Promise<void> {
    const seenKeys = new Set<string>();

    for (const [trackId, person] of Object.entries(people)) {
      const key = `${frame.camera_id}:${trackId}`;
      seenKeys.add(key);
      this.missingViolationFrames.delete(key);
      const type: ViolationType | null = explicitViolationType(person);

      if (type) {
        await client.query(
          `INSERT INTO ppe_alerts(
             site_id, camera_id, track_id, violation_type, started_at, metadata
           )
           SELECT $1,$2,$3,$4,$5,$6
           WHERE NOT EXISTS (
             SELECT 1 FROM ppe_alerts
             WHERE camera_id = $2 AND track_id = $3 AND ended_at IS NULL
           )`,
          [
            siteId,
            frame.camera_id,
            trackId,
            type,
            receivedAt,
            { detectMeta: frame.tasks.detect_meta ?? null },
          ],
        );
      } else {
        await client.query(
          `UPDATE ppe_alerts SET ended_at = $1
           WHERE camera_id = $2 AND track_id = $3 AND ended_at IS NULL`,
          [receivedAt, frame.camera_id, trackId],
        );
      }
    }

    const active = await client.query<{ track_id: string }>(
      `SELECT track_id FROM ppe_alerts
       WHERE camera_id = $1 AND ended_at IS NULL`,
      [frame.camera_id],
    );
    for (const row of active.rows) {
      const key = `${frame.camera_id}:${row.track_id}`;
      if (seenKeys.has(key)) continue;
      const missing = (this.missingViolationFrames.get(key) ?? 0) + 1;
      this.missingViolationFrames.set(key, missing);
      if (missing < 3) continue;
      await client.query(
        `UPDATE ppe_alerts SET ended_at = $1
         WHERE camera_id = $2 AND track_id = $3 AND ended_at IS NULL`,
        [receivedAt, frame.camera_id, row.track_id],
      );
      this.missingViolationFrames.delete(key);
    }
  }

  private async persistLineCrossing(
    client: PoolClient,
    siteId: string,
    frame: FramePayload,
    receivedAt: Date,
  ): Promise<void> {
    const current = parseCrossingCounts(frame.task_status);
    if (!current) return;
    const previous = this.lastCrossing.get(frame.camera_id) ?? null;
    this.lastCrossing.set(frame.camera_id, current);
    const delta = crossingDeltas(current, previous);

    for (const direction of ["in", "out"] as const) {
      const eventCount = delta[direction];
      if (eventCount <= 0) continue;
      await client.query(
        `INSERT INTO line_cross_events(
           observed_at, site_id, camera_id, direction, event_count, metadata
         ) VALUES ($1,$2,$3,$4,$5,$6)`,
        [
          receivedAt,
          siteId,
          frame.camera_id,
          direction,
          eventCount,
          { cumulative: current[direction] },
        ],
      );
    }
  }
}
