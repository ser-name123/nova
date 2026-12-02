-- NOVA ONE · Module 12: Granular RBAC & Audit Logs
-- Run this once in Supabase Dashboard -> SQL Editor
CREATE EXTENSION IF NOT EXISTS "pgcrypto";

CREATE TABLE IF NOT EXISTS public.roles (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT UNIQUE NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  is_system BOOLEAN NOT NULL DEFAULT FALSE,
  data_scope TEXT NOT NULL DEFAULT 'assigned' CHECK (data_scope IN ('all', 'assigned', 'own_portal')),
  can_reveal_secrets BOOLEAN NOT NULL DEFAULT FALSE,
  is_temporary BOOLEAN NOT NULL DEFAULT FALSE,
  expires_at TIMESTAMPTZ NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.role_permissions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  role_id UUID NOT NULL REFERENCES public.roles(id) ON DELETE CASCADE,
  module TEXT NOT NULL,
  can_view BOOLEAN NOT NULL DEFAULT FALSE,
  can_create BOOLEAN NOT NULL DEFAULT FALSE,
  can_edit BOOLEAN NOT NULL DEFAULT FALSE,
  can_approve BOOLEAN NOT NULL DEFAULT FALSE,
  can_delete BOOLEAN NOT NULL DEFAULT FALSE,
  can_export BOOLEAN NOT NULL DEFAULT FALSE,
  UNIQUE (role_id, module)
);

CREATE TABLE IF NOT EXISTS public.rbac_audit_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  action TEXT NOT NULL,
  role_name TEXT NOT NULL,
  actor TEXT NOT NULL DEFAULT 'Super Admin',
  details JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Allow API access (tighten with Auth JWT policies when Auth is enabled)
ALTER TABLE public.roles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.role_permissions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.rbac_audit_logs ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Allow full access roles" ON public.roles;
CREATE POLICY "Allow full access roles" ON public.roles FOR ALL USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS "Allow full access role_permissions" ON public.role_permissions;
CREATE POLICY "Allow full access role_permissions" ON public.role_permissions FOR ALL USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS "Allow full access rbac_audit_logs" ON public.rbac_audit_logs;
CREATE POLICY "Allow full access rbac_audit_logs" ON public.rbac_audit_logs FOR ALL USING (true) WITH CHECK (true);

GRANT USAGE ON SCHEMA public TO anon, authenticated;
GRANT ALL ON TABLE public.roles, public.role_permissions, public.rbac_audit_logs TO anon, authenticated;
