-- Module 01: Quotations & GST Estimates (PostgreSQL)
CREATE TABLE IF NOT EXISTS quotations (
  id TEXT PRIMARY KEY,
  client TEXT NOT NULL,
  proposal_id TEXT DEFAULT '',
  type TEXT NOT NULL DEFAULT 'One-Time Project',
  currency TEXT NOT NULL DEFAULT 'INR',
  symbol TEXT NOT NULL DEFAULT '₹',
  fx NUMERIC NOT NULL DEFAULT 1,
  items JSONB NOT NULL DEFAULT '[]'::jsonb,
  milestones JSONB NOT NULL DEFAULT '[]'::jsonb,
  tax_pct NUMERIC NOT NULL DEFAULT 18,
  discount_pct NUMERIC NOT NULL DEFAULT 0,
  valid_until TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL DEFAULT 'Draft',
  notes TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_quotations_status ON quotations(status);
CREATE INDEX IF NOT EXISTS idx_quotations_created_at ON quotations(created_at DESC);

ALTER TABLE quotations ENABLE ROW LEVEL SECURITY;

GRANT ALL ON TABLE quotations TO anon, authenticated, service_role;

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE tablename = 'quotations' AND policyname = 'quotations_all_access') THEN
    CREATE POLICY quotations_all_access ON quotations FOR ALL USING (true) WITH CHECK (true);
  END IF;
END $$;
