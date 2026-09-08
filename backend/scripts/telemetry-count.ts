/**
 * Manual check: prints row counts for the telemetry tables so you can confirm
 * AI frames are being persisted. Run with `npm run probe:db`.
 */
import { closeDatabase, query } from "../db";

const tables = [
  "occupancy_snapshots",
  "ppe_snapshots",
  "track_samples",
  "line_cross_events",
];

async function main(): Promise<void> {
  for (const table of tables) {
    const result = await query<{ count: string; latest: string | null }>(
      `SELECT COUNT(*)::text AS count, MAX(observed_at)::text AS latest FROM ${table}`,
    ).catch((error: unknown) => {
      console.log(
        `${table}: ${error instanceof Error ? error.message : "query failed"}`,
      );
      return null;
    });
    if (!result) continue;
    const { count, latest } = result.rows[0];
    console.log(`${table}: ${count} rows, latest ${latest ?? "n/a"}`);
  }
  await closeDatabase();
}

main().catch(async (error) => {
  console.error(error);
  await closeDatabase();
  process.exitCode = 1;
});
