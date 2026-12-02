-- Module 01: CRM & Sales Leads (PostgreSQL)
CREATE TABLE IF NOT EXISTS leads (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  company TEXT NOT NULL,
  service TEXT NOT NULL DEFAULT '',
  source TEXT NOT NULL DEFAULT 'Manual Entry',
  priority TEXT NOT NULL DEFAULT 'Hot',
  stage TEXT NOT NULL DEFAULT 'New',
  value TEXT NOT NULL DEFAULT '₹0',
  value_num NUMERIC NOT NULL DEFAULT 0,
  email TEXT NOT NULL DEFAULT '',
  phone TEXT NOT NULL DEFAULT '',
  job_title TEXT NOT NULL DEFAULT '',
  website TEXT NOT NULL DEFAULT '',
  owner TEXT NOT NULL DEFAULT 'Aarav Sharma',
  follow_up TEXT NOT NULL DEFAULT '',
  tags TEXT[] NOT NULL DEFAULT '{}',
  notes TEXT NOT NULL DEFAULT '',
  score INT NOT NULL DEFAULT 75,
  timeline TEXT NOT NULL DEFAULT '',
  country TEXT NOT NULL DEFAULT 'India',
  city TEXT NOT NULL DEFAULT '',
  industry TEXT NOT NULL DEFAULT '',
  company_size TEXT NOT NULL DEFAULT '',
  services_multi TEXT[] NOT NULL DEFAULT '{}',
  billing_model TEXT NOT NULL DEFAULT '',
  currency TEXT NOT NULL DEFAULT 'INR',
  utm_campaign TEXT NOT NULL DEFAULT '',
  lost_reason TEXT,
  budget_confirmed BOOLEAN NOT NULL DEFAULT true,
  decision_maker BOOLEAN NOT NULL DEFAULT true,
  preferred_channel TEXT NOT NULL DEFAULT 'WhatsApp',
  auto_welcome_msg BOOLEAN NOT NULL DEFAULT true,
  auto_follow_up_2d BOOLEAN NOT NULL DEFAULT true,
  attachments JSONB NOT NULL DEFAULT '[]'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_leads_stage ON leads(stage);
CREATE INDEX IF NOT EXISTS idx_leads_created_at ON leads(created_at DESC);

ALTER TABLE leads ENABLE ROW LEVEL SECURITY;

GRANT ALL ON TABLE leads TO anon, authenticated, service_role;

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE tablename = 'leads' AND policyname = 'leads_all_access') THEN
    CREATE POLICY leads_all_access ON leads FOR ALL USING (true) WITH CHECK (true);
  END IF;
END $$;
