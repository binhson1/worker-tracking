-- Portable telemetry schema. It runs on standard PostgreSQL.
-- 003_timescale.sql optionally converts these tables to hypertables.
CREATE TABLE IF NOT EXISTS occupancy_snapshots (
  observed_at timestamptz NOT NULL,
  site_id uuid NOT NULL REFERENCES sites(id) ON DELETE CASCADE,
  camera_id text NOT NULL REFERENCES cameras(id) ON DELETE CASCADE,
  occupancy integer NOT NULL CHECK (occupancy >= 0),
  track_count integer NOT NULL CHECK (track_count >= 0),
  PRIMARY KEY (observed_at, camera_id)
);

CREATE TABLE IF NOT EXISTS ppe_snapshots (
  observed_at timestamptz NOT NULL,
  site_id uuid NOT NULL REFERENCES sites(id) ON DELETE CASCADE,
  camera_id text NOT NULL REFERENCES cameras(id) ON DELETE CASCADE,
  detected integer NOT NULL CHECK (detected >= 0),
  compliant integer NOT NULL CHECK (compliant >= 0),
  helmet_rate numeric(5,2) NOT NULL CHECK (helmet_rate BETWEEN 0 AND 100),
  glove_rate numeric(5,2) NOT NULL CHECK (glove_rate BETWEEN 0 AND 100),
  compliance_rate numeric(5,2) NOT NULL CHECK (compliance_rate BETWEEN 0 AND 100),
  detect_meta jsonb NOT NULL DEFAULT '{}'::jsonb,
  PRIMARY KEY (observed_at, camera_id)
);

CREATE TABLE IF NOT EXISTS track_samples (
  observed_at timestamptz NOT NULL,
  site_id uuid NOT NULL REFERENCES sites(id) ON DELETE CASCADE,
  camera_id text NOT NULL REFERENCES cameras(id) ON DELETE CASCADE,
  track_id text NOT NULL,
  world_x double precision,
  world_y double precision,
  world_z double precision,
  bbox integer[],
  PRIMARY KEY (observed_at, camera_id, track_id)
);

CREATE TABLE IF NOT EXISTS line_cross_events (
  observed_at timestamptz NOT NULL,
  site_id uuid NOT NULL REFERENCES sites(id) ON DELETE CASCADE,
  camera_id text NOT NULL REFERENCES cameras(id) ON DELETE CASCADE,
  direction text NOT NULL CHECK (direction IN ('in', 'out')),
  event_count integer NOT NULL DEFAULT 1 CHECK (event_count > 0),
  metadata jsonb NOT NULL DEFAULT '{}'::jsonb
);

CREATE INDEX IF NOT EXISTS idx_occupancy_camera_time
  ON occupancy_snapshots(camera_id, observed_at DESC);
CREATE INDEX IF NOT EXISTS idx_occupancy_site_time
  ON occupancy_snapshots(site_id, observed_at DESC);
CREATE INDEX IF NOT EXISTS idx_ppe_camera_time
  ON ppe_snapshots(camera_id, observed_at DESC);
CREATE INDEX IF NOT EXISTS idx_track_camera_time
  ON track_samples(camera_id, observed_at DESC);
CREATE INDEX IF NOT EXISTS idx_line_cross_site_time
  ON line_cross_events(site_id, observed_at DESC);

CREATE OR REPLACE VIEW vision_metrics_hourly AS
SELECT
  date_trunc('hour', observed_at) AS bucket,
  site_id,
  camera_id,
  avg(occupancy)::numeric(10,2) AS avg_occupancy,
  max(occupancy) AS peak_occupancy
FROM occupancy_snapshots
GROUP BY date_trunc('hour', observed_at), site_id, camera_id;

CREATE OR REPLACE VIEW ppe_metrics_hourly AS
SELECT
  date_trunc('hour', observed_at) AS bucket,
  site_id,
  camera_id,
  avg(helmet_rate)::numeric(5,2) AS helmet_rate,
  avg(glove_rate)::numeric(5,2) AS glove_rate,
  avg(compliance_rate)::numeric(5,2) AS compliance_rate
FROM ppe_snapshots
GROUP BY date_trunc('hour', observed_at), site_id, camera_id;

CREATE OR REPLACE VIEW vision_metrics_daily AS
SELECT
  date_trunc('day', observed_at) AS bucket,
  site_id,
  camera_id,
  avg(occupancy)::numeric(10,2) AS avg_occupancy,
  max(occupancy) AS peak_occupancy
FROM occupancy_snapshots
GROUP BY date_trunc('day', observed_at), site_id, camera_id;
