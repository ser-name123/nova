-- Module 02b: Per-client portal permissions.
-- Which portal sections each client may access inside their own login.
-- Suspend/activate is handled on the linked admin_users account (status column),
-- so no schema change is needed for suspension.
ALTER TABLE clients
  ADD COLUMN IF NOT EXISTS portal_permissions JSONB NOT NULL
  DEFAULT '["projects","invoices","documents","seo_reports","support"]'::jsonb;
