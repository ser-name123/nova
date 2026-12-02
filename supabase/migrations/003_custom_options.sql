-- Shared Custom Field Options (CRM, Clients, etc.)
CREATE TABLE IF NOT EXISTS custom_options (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  field_key TEXT NOT NULL,
  value TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE(field_key, value)
);

CREATE INDEX IF NOT EXISTS idx_custom_options_field_key ON custom_options(field_key);

ALTER TABLE custom_options ENABLE ROW LEVEL SECURITY;

GRANT ALL ON TABLE custom_options TO anon, authenticated, service_role;

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE tablename = 'custom_options' AND policyname = 'custom_options_all_access') THEN
    CREATE POLICY custom_options_all_access ON custom_options FOR ALL USING (true) WITH CHECK (true);
  END IF;
END $$;
