-- Optional optimization. The migration runner skips this file when the
-- TimescaleDB extension is not installed on the PostgreSQL server.
CREATE EXTENSION IF NOT EXISTS timescaledb;

DROP VIEW IF EXISTS vision_metrics_hourly;
DROP VIEW IF EXISTS ppe_metrics_hourly;
DROP VIEW IF EXISTS vision_metrics_daily;

SELECT create_hypertable(
  'occupancy_snapshots', 'observed_at',
  if_not_exists => TRUE,
  migrate_data => TRUE,
  chunk_time_interval => INTERVAL '1 day'
);
SELECT create_hypertable(
  'ppe_snapshots', 'observed_at',
  if_not_exists => TRUE,
  migrate_data => TRUE,
  chunk_time_interval => INTERVAL '1 day'
);
SELECT create_hypertable(
  'track_samples', 'observed_at',
  if_not_exists => TRUE,
  migrate_data => TRUE,
  chunk_time_interval => INTERVAL '1 day'
);
SELECT create_hypertable(
  'line_cross_events', 'observed_at',
  if_not_exists => TRUE,
  migrate_data => TRUE,
  chunk_time_interval => INTERVAL '7 days'
);

CREATE MATERIALIZED VIEW vision_metrics_hourly
WITH (timescaledb.continuous) AS
SELECT
  time_bucket(INTERVAL '1 hour', observed_at) AS bucket,
  site_id,
  camera_id,
  avg(occupancy)::numeric(10,2) AS avg_occupancy,
  max(occupancy) AS peak_occupancy
FROM occupancy_snapshots
GROUP BY bucket, site_id, camera_id
WITH NO DATA;

CREATE MATERIALIZED VIEW ppe_metrics_hourly
WITH (timescaledb.continuous) AS
SELECT
  time_bucket(INTERVAL '1 hour', observed_at) AS bucket,
  site_id,
  camera_id,
  avg(helmet_rate)::numeric(5,2) AS helmet_rate,
  avg(glove_rate)::numeric(5,2) AS glove_rate,
  avg(compliance_rate)::numeric(5,2) AS compliance_rate
FROM ppe_snapshots
GROUP BY bucket, site_id, camera_id
WITH NO DATA;

CREATE MATERIALIZED VIEW vision_metrics_daily
WITH (timescaledb.continuous) AS
SELECT
  time_bucket(INTERVAL '1 day', observed_at) AS bucket,
  site_id,
  camera_id,
  avg(occupancy)::numeric(10,2) AS avg_occupancy,
  max(occupancy) AS peak_occupancy
FROM occupancy_snapshots
GROUP BY bucket, site_id, camera_id
WITH NO DATA;

SELECT add_continuous_aggregate_policy(
  'vision_metrics_hourly',
  start_offset => INTERVAL '3 days',
  end_offset => INTERVAL '1 minute',
  schedule_interval => INTERVAL '5 minutes',
  if_not_exists => TRUE
);
SELECT add_continuous_aggregate_policy(
  'ppe_metrics_hourly',
  start_offset => INTERVAL '3 days',
  end_offset => INTERVAL '1 minute',
  schedule_interval => INTERVAL '5 minutes',
  if_not_exists => TRUE
);
SELECT add_continuous_aggregate_policy(
  'vision_metrics_daily',
  start_offset => INTERVAL '30 days',
  end_offset => INTERVAL '1 hour',
  schedule_interval => INTERVAL '1 hour',
  if_not_exists => TRUE
);

SELECT add_retention_policy(
  'occupancy_snapshots', INTERVAL '14 days', if_not_exists => TRUE
);
SELECT add_retention_policy(
  'ppe_snapshots', INTERVAL '14 days', if_not_exists => TRUE
);
SELECT add_retention_policy(
  'track_samples', INTERVAL '7 days', if_not_exists => TRUE
);
SELECT add_retention_policy(
  'line_cross_events', INTERVAL '1 year', if_not_exists => TRUE
);
