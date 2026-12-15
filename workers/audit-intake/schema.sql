CREATE TABLE IF NOT EXISTS audit_submissions (
  id               TEXT PRIMARY KEY,
  created_at       TEXT NOT NULL,
  utm_source       TEXT NOT NULL,
  utm_medium       TEXT NOT NULL,
  utm_campaign     TEXT NOT NULL,
  utm_content      TEXT NOT NULL,
  utm_term         TEXT NOT NULL,
  landing_ts       TEXT NOT NULL,
  first_name       TEXT NOT NULL,
  email            TEXT NOT NULL,
  website          TEXT NOT NULL,
  company_type     TEXT NOT NULL,
  revenue_band     TEXT NOT NULL,
  team_size        TEXT NOT NULL,
  bottlenecks      TEXT NOT NULL,
  heard_from       TEXT NOT NULL,
  heard_from_other TEXT NOT NULL,
  consent          TEXT NOT NULL CHECK (consent = 'yes'),
  referrer         TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS audit_submissions_created_at ON audit_submissions (created_at);
