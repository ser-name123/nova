-- Module 03: Projects & Tasks (PostgreSQL)
CREATE TABLE IF NOT EXISTS projects (
  id TEXT PRIMARY KEY,
  title TEXT NOT NULL,
  client TEXT NOT NULL,
  due TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL DEFAULT 'Planning',
  priority TEXT NOT NULL DEFAULT 'Medium',
  budget NUMERIC NOT NULL DEFAULT 0,
  team TEXT[] NOT NULL DEFAULT '{}',
  category TEXT NOT NULL DEFAULT 'Website Development',
  tasks JSONB NOT NULL DEFAULT '[]'::jsonb,
  start_date TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_projects_client ON projects(client);
CREATE INDEX IF NOT EXISTS idx_projects_status ON projects(status);

ALTER TABLE projects ENABLE ROW LEVEL SECURITY;

GRANT ALL ON TABLE projects TO anon, authenticated, service_role;

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE tablename = 'projects' AND policyname = 'projects_all_access') THEN
    CREATE POLICY projects_all_access ON projects FOR ALL USING (true) WITH CHECK (true);
  END IF;
END $$;
