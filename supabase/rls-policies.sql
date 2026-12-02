-- ============================================================================
-- NOVA ONE — Row Level Security (RLS) lockdown
-- ============================================================================
-- WHY: NEXT_PUBLIC_SUPABASE_ANON_KEY is shipped to the browser, so it is PUBLIC.
-- If RLS is off, anyone with that key can read/write every table DIRECTLY,
-- bypassing the app entirely. This migration enables RLS and (by creating no
-- permissive anon policies) denies all direct anon access.
--
-- PREREQUISITE: set SUPABASE_SERVICE_ROLE_KEY in .env.local FIRST.
-- The app's server API routes use that key (see getSupabaseAdminClient), which
-- bypasses RLS — so the app keeps working while the public anon key is locked
-- out. Run this in the Supabase SQL editor.
-- ============================================================================

alter table if exists public.admin_users       enable row level security;
alter table if exists public.roles             enable row level security;
alter table if exists public.role_permissions  enable row level security;
alter table if exists public.leads             enable row level security;
alter table if exists public.clients           enable row level security;
alter table if exists public.projects          enable row level security;
alter table if exists public.services          enable row level security;
alter table if exists public.sub_services      enable row level security;
alter table if exists public.custom_options    enable row level security;
alter table if exists public.rbac_audit_logs   enable row level security;

-- Force RLS even for the table owner (defense in depth).
alter table if exists public.admin_users       force row level security;
alter table if exists public.roles             force row level security;
alter table if exists public.role_permissions  force row level security;
alter table if exists public.leads             force row level security;
alter table if exists public.clients           force row level security;
alter table if exists public.projects          force row level security;
alter table if exists public.services          force row level security;
alter table if exists public.sub_services      force row level security;
alter table if exists public.custom_options    force row level security;
alter table if exists public.rbac_audit_logs   force row level security;

-- Explicitly revoke the blanket grants Supabase gives the anon/authenticated
-- roles on the public schema, so the public key truly cannot touch these tables.
revoke all on all tables    in schema public from anon;
revoke all on all sequences in schema public from anon;

-- No policies are created for the `anon` role on purpose => default-deny.
-- The `service_role` key bypasses RLS, which is how the app's server routes
-- continue to read/write. If you later add client-side Supabase auth, add
-- scoped policies here (e.g. clients can only see their own rows).
