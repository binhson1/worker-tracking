-- PPE snapshot states: worn / missing / unknown (null is not a violation).
ALTER TABLE ppe_snapshots
  ADD COLUMN IF NOT EXISTS worn integer NOT NULL DEFAULT 0 CHECK (worn >= 0),
  ADD COLUMN IF NOT EXISTS missing integer NOT NULL DEFAULT 0 CHECK (missing >= 0),
  ADD COLUMN IF NOT EXISTS unknown_count integer NOT NULL DEFAULT 0 CHECK (unknown_count >= 0),
  ADD COLUMN IF NOT EXISTS known integer NOT NULL DEFAULT 0 CHECK (known >= 0);

-- CREATE OR REPLACE VIEW cannot rename columns (old view starts with helmet_rate).
-- DROP MATERIALIZED VIEW IF EXISTS still errors if a regular view has that name.
DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM pg_matviews
    WHERE schemaname = 'public' AND matviewname = 'ppe_metrics_hourly'
  ) THEN
    EXECUTE 'DROP MATERIALIZED VIEW ppe_metrics_hourly CASCADE';
  ELSIF EXISTS (
    SELECT 1 FROM pg_views
    WHERE schemaname = 'public' AND viewname = 'ppe_metrics_hourly'
  ) THEN
    EXECUTE 'DROP VIEW ppe_metrics_hourly CASCADE';
  END IF;
END $$;

CREATE VIEW ppe_metrics_hourly AS
SELECT
  date_trunc('hour', observed_at) AS bucket,
  site_id,
  camera_id,
  sum(worn)::integer AS worn,
  sum(missing)::integer AS missing,
  sum(unknown_count)::integer AS unknown_count,
  sum(known)::integer AS known,
  avg(helmet_rate) FILTER (WHERE known > 0)::numeric(5,2) AS helmet_rate,
  avg(glove_rate) FILTER (WHERE known > 0)::numeric(5,2) AS glove_rate,
  avg(compliance_rate) FILTER (WHERE known > 0)::numeric(5,2) AS compliance_rate
FROM ppe_snapshots
GROUP BY date_trunc('hour', observed_at), site_id, camera_id;
