-- Module 02: Clients Directory & Portal (PostgreSQL)
CREATE TABLE IF NOT EXISTS clients (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  industry TEXT NOT NULL DEFAULT '',
  website TEXT NOT NULL DEFAULT '',
  gstin TEXT NOT NULL DEFAULT '',
  company_size TEXT NOT NULL DEFAULT '',
  contact_name TEXT NOT NULL DEFAULT '',
  contact_role TEXT NOT NULL DEFAULT '',
  email TEXT NOT NULL DEFAULT '',
  phone TEXT NOT NULL DEFAULT '',
  alt_phone TEXT NOT NULL DEFAULT '',
  address TEXT NOT NULL DEFAULT '',
  manager TEXT NOT NULL DEFAULT 'Aarav Sharma',
  services_list TEXT[] NOT NULL DEFAULT '{}',
  sub_services_list TEXT[] NOT NULL DEFAULT '{}',
  services TEXT NOT NULL DEFAULT '',
  mrr_num NUMERIC NOT NULL DEFAULT 0,
  billing_cycle TEXT NOT NULL DEFAULT 'Monthly',
  contract_start TEXT NOT NULL DEFAULT '',
  renewal_date TEXT NOT NULL DEFAULT '',
  portal TEXT NOT NULL DEFAULT 'Active',
  margin NUMERIC NOT NULL DEFAULT 45,
  projects INT NOT NULL DEFAULT 0,
  completed_projects INT NOT NULL DEFAULT 0,
  open_invoices INT NOT NULL DEFAULT 0,
  credentials INT NOT NULL DEFAULT 0,
  health TEXT NOT NULL DEFAULT 'Healthy',
  notes TEXT NOT NULL DEFAULT '',
  staff_contacts JSONB NOT NULL DEFAULT '[]'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_clients_created_at ON clients(created_at DESC);

ALTER TABLE clients ENABLE ROW LEVEL SECURITY;

GRANT ALL ON TABLE clients TO anon, authenticated, service_role;

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE tablename = 'clients' AND policyname = 'clients_all_access') THEN
    CREATE POLICY clients_all_access ON clients FOR ALL USING (true) WITH CHECK (true);
  END IF;
END $$;
