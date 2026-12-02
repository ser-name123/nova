-- Module 01: Branded Service Proposals (PostgreSQL)
CREATE TABLE IF NOT EXISTS proposals (
  id TEXT PRIMARY KEY,
  client TEXT NOT NULL,
  lead_id TEXT DEFAULT '',
  title TEXT NOT NULL,
  version TEXT NOT NULL DEFAULT 'v1.0',
  value_num NUMERIC NOT NULL DEFAULT 0,
  opens INT NOT NULL DEFAULT 0,
  status TEXT NOT NULL DEFAULT 'Draft',
  template TEXT NOT NULL DEFAULT 'Custom',
  items JSONB NOT NULL DEFAULT '[]'::jsonb,
  tax_pct NUMERIC NOT NULL DEFAULT 18,
  discount_pct NUMERIC NOT NULL DEFAULT 0,
  validity INT NOT NULL DEFAULT 30,
  prepared_by TEXT NOT NULL DEFAULT 'Super Admin',
  executive_summary TEXT NOT NULL DEFAULT '',
  deliverables TEXT[] NOT NULL DEFAULT '{}',
  timeline_weeks INT NOT NULL DEFAULT 4,
  terms TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_proposals_status ON proposals(status);
CREATE INDEX IF NOT EXISTS idx_proposals_created_at ON proposals(created_at DESC);

ALTER TABLE proposals ENABLE ROW LEVEL SECURITY;

GRANT ALL ON TABLE proposals TO anon, authenticated, service_role;

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE tablename = 'proposals' AND policyname = 'proposals_all_access') THEN
    CREATE POLICY proposals_all_access ON proposals FOR ALL USING (true) WITH CHECK (true);
  END IF;
END $$;
