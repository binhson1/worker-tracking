CREATE TABLE IF NOT EXISTS schema_migrations (
  version text PRIMARY KEY,
  applied_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS sites (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  code text NOT NULL UNIQUE,
  name text NOT NULL,
  timezone text NOT NULL DEFAULT 'UTC',
  simulation_interval_ms integer NOT NULL DEFAULT 7000
    CHECK (simulation_interval_ms > 0),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS floors (
  id text PRIMARY KEY,
  site_id uuid NOT NULL REFERENCES sites(id) ON DELETE CASCADE,
  name text NOT NULL,
  level integer NOT NULL,
  UNIQUE (site_id, level)
);

CREATE TABLE IF NOT EXISTS zones (
  id text PRIMARY KEY,
  floor_id text NOT NULL REFERENCES floors(id) ON DELETE RESTRICT,
  name text NOT NULL,
  capacity integer NOT NULL CHECK (capacity > 0),
  grid_row integer NOT NULL,
  grid_col integer NOT NULL,
  UNIQUE (floor_id, name),
  UNIQUE (floor_id, grid_row, grid_col)
);

CREATE TABLE IF NOT EXISTS cameras (
  id text PRIMARY KEY,
  site_id uuid NOT NULL REFERENCES sites(id) ON DELETE CASCADE,
  zone_id text REFERENCES zones(id) ON DELETE SET NULL,
  enabled boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS shifts (
  id text PRIMARY KEY,
  site_id uuid NOT NULL REFERENCES sites(id) ON DELETE CASCADE,
  name text NOT NULL,
  starts_at time NOT NULL,
  ends_at time NOT NULL,
  expected_headcount integer NOT NULL CHECK (expected_headcount >= 0)
);

CREATE TABLE IF NOT EXISTS workers (
  id text PRIMARY KEY,
  site_id uuid NOT NULL REFERENCES sites(id) ON DELETE CASCADE,
  name text NOT NULL,
  role text NOT NULL,
  zone_id text NOT NULL REFERENCES zones(id) ON DELETE RESTRICT,
  shift_id text NOT NULL REFERENCES shifts(id) ON DELETE RESTRICT,
  status text NOT NULL
    CHECK (status IN ('present', 'absent', 'on_leave', 'break')),
  hours_today numeric(5,2) NOT NULL DEFAULT 0 CHECK (hours_today >= 0),
  productivity_score numeric(5,2) NOT NULL DEFAULT 0
    CHECK (productivity_score BETWEEN 0 AND 100),
  ppe_compliant boolean NOT NULL DEFAULT false,
  last_seen_at timestamptz,
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS incidents (
  id text PRIMARY KEY,
  site_id uuid NOT NULL REFERENCES sites(id) ON DELETE CASCADE,
  zone_id text NOT NULL REFERENCES zones(id) ON DELETE RESTRICT,
  severity text NOT NULL
    CHECK (severity IN ('low', 'medium', 'high', 'critical')),
  category text NOT NULL,
  description text NOT NULL,
  occurred_at timestamptz NOT NULL,
  resolved boolean NOT NULL DEFAULT false,
  resolved_at timestamptz,
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS incident_audit (
  id bigserial PRIMARY KEY,
  incident_id text NOT NULL REFERENCES incidents(id) ON DELETE CASCADE,
  action text NOT NULL,
  actor text NOT NULL,
  details jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS ppe_alerts (
  id bigserial PRIMARY KEY,
  site_id uuid NOT NULL REFERENCES sites(id) ON DELETE CASCADE,
  camera_id text NOT NULL REFERENCES cameras(id) ON DELETE RESTRICT,
  track_id text NOT NULL,
  worker_id text REFERENCES workers(id) ON DELETE SET NULL,
  violation_type text NOT NULL
    CHECK (violation_type IN ('helmet', 'glove', 'both')),
  started_at timestamptz NOT NULL,
  ended_at timestamptz,
  metadata jsonb NOT NULL DEFAULT '{}'::jsonb
);

CREATE INDEX IF NOT EXISTS idx_workers_site_status
  ON workers(site_id, status);
CREATE INDEX IF NOT EXISTS idx_workers_zone
  ON workers(zone_id);
CREATE INDEX IF NOT EXISTS idx_incidents_site_time
  ON incidents(site_id, occurred_at DESC);
CREATE INDEX IF NOT EXISTS idx_incidents_open
  ON incidents(site_id, severity) WHERE resolved = false;
CREATE UNIQUE INDEX IF NOT EXISTS idx_ppe_alerts_open
  ON ppe_alerts(camera_id, track_id) WHERE ended_at IS NULL;

-- Keeps the existing demo history available while telemetry rollups accumulate.
CREATE TABLE IF NOT EXISTS hourly_metric_baselines (
  site_id uuid NOT NULL REFERENCES sites(id) ON DELETE CASCADE,
  hour_label text NOT NULL,
  present integer NOT NULL,
  productivity numeric(5,2) NOT NULL,
  safety_rate numeric(5,2) NOT NULL,
  incidents integer NOT NULL,
  PRIMARY KEY (site_id, hour_label)
);

CREATE TABLE IF NOT EXISTS daily_trend_baselines (
  site_id uuid NOT NULL REFERENCES sites(id) ON DELETE CASCADE,
  metric_date date NOT NULL,
  present integer NOT NULL,
  absent integer NOT NULL,
  on_leave integer NOT NULL,
  productivity numeric(5,2) NOT NULL,
  safety_rate numeric(5,2) NOT NULL,
  incidents integer NOT NULL,
  avg_hours numeric(5,2) NOT NULL,
  PRIMARY KEY (site_id, metric_date)
);
