import { readdir, readFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { closeDatabase, pool } from "./db";

const here = path.dirname(fileURLToPath(import.meta.url));
const migrationsDirectory = path.join(here, "migrations");

export async function runMigrations(): Promise<void> {
  const client = await pool.connect();
  try {
    await client.query(`
      CREATE TABLE IF NOT EXISTS schema_migrations (
        version text PRIMARY KEY,
        applied_at timestamptz NOT NULL DEFAULT now()
      )
    `);

    const files = (await readdir(migrationsDirectory))
      .filter((file) => file.endsWith(".sql"))
      .sort();
    const timescaleResult = await client.query<{ available: boolean }>(
      `SELECT EXISTS (
         SELECT 1 FROM pg_available_extensions WHERE name = 'timescaledb'
       ) AS available`,
    );
    const timescaleAvailable = timescaleResult.rows[0]?.available ?? false;

    for (const file of files) {
      if (file.includes("timescale") && !timescaleAvailable) {
        console.warn(
          `Skipped ${file}: TimescaleDB is not installed; using PostgreSQL views`,
        );
        continue;
      }
      const applied = await client.query(
        "SELECT 1 FROM schema_migrations WHERE version = $1",
        [file],
      );
      if (applied.rowCount) continue;

      const sql = await readFile(path.join(migrationsDirectory, file), "utf8");
      await client.query("BEGIN");
      try {
        await client.query(sql);
        await client.query(
          "INSERT INTO schema_migrations(version) VALUES ($1)",
          [file],
        );
        await client.query("COMMIT");
        console.log(`Applied migration ${file}`);
      } catch (error) {
        await client.query("ROLLBACK");
        throw error;
      }
    }
  } finally {
    client.release();
  }
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  runMigrations()
    .then(() => closeDatabase())
    .catch(async (error) => {
      console.error(error);
      await closeDatabase();
      process.exitCode = 1;
    });
}
