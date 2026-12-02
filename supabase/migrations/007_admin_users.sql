-- Module 11: Administration - User Management (PostgreSQL)
CREATE TABLE IF NOT EXISTS admin_users (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  email TEXT NOT NULL UNIQUE,
  phone TEXT NOT NULL DEFAULT '',
  role TEXT NOT NULL,
  department TEXT NOT NULL DEFAULT '',
  manager TEXT NOT NULL DEFAULT '',
  access_scope TEXT NOT NULL DEFAULT 'Assigned Clients Only',
  emergency_contact_name TEXT NOT NULL DEFAULT '',
  emergency_contact_number TEXT NOT NULL DEFAULT '',
  social_links JSONB NOT NULL DEFAULT '[]'::jsonb,
  status TEXT NOT NULL DEFAULT 'Active',
  mfa BOOLEAN NOT NULL DEFAULT true,
  last_active TEXT NOT NULL DEFAULT 'Account created',
  is_protected BOOLEAN NOT NULL DEFAULT false,
  password_hash TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_admin_users_role ON admin_users(role);

ALTER TABLE admin_users ENABLE ROW LEVEL SECURITY;

GRANT ALL ON TABLE admin_users TO anon, authenticated, service_role;

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE tablename = 'admin_users' AND policyname = 'admin_users_all_access') THEN
    CREATE POLICY admin_users_all_access ON admin_users FOR ALL USING (true) WITH CHECK (true);
  END IF;
END $$;
