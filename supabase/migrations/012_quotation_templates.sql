-- Quotation PDF Template Settings (Option 1: Compact GST vs Option 2: Corporate 14-Page Branded Proposal/Quotation)
CREATE TABLE IF NOT EXISTS app_settings (
  key text PRIMARY KEY,
  value jsonb NOT NULL DEFAULT '{}'::jsonb,
  updated_at timestamptz NOT NULL DEFAULT now()
);

INSERT INTO app_settings (key, value)
VALUES (
  'quotation_template_config',
  '{
    "defaultTemplate": "option1",
    "allowPerQuoteOverride": true,
    "companyProfile": {
      "companyName": "NOVA TECH DIGITAL SOLUTIONS",
      "tagline": "Innovating your Digital Future",
      "website": "www.novatecho.com",
      "email": "hello@novatecho.com",
      "phone": "+971 58 537 0560",
      "address": "Sharjah - Dubai, United Arab Emirates",
      "signatoryName": "Shoaib Shaikh Mohammed",
      "signatoryTitle": "Sn. Accounts Manager",
      "signatoryPhone": "+971 50 317 6040",
      "signatoryEmail": "hello@novatecho.com"
    }
  }'::jsonb
)
ON CONFLICT (key) DO NOTHING;

ALTER TABLE app_settings ENABLE ROW LEVEL SECURITY;

GRANT ALL ON TABLE app_settings TO anon, authenticated, service_role;

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE tablename = 'app_settings' AND policyname = 'app_settings_all_access') THEN
    CREATE POLICY app_settings_all_access ON app_settings FOR ALL USING (true) WITH CHECK (true);
  END IF;
END $$;

ALTER TABLE quotations
  ADD COLUMN IF NOT EXISTS template_option text NOT NULL DEFAULT 'inherit';

ALTER TABLE quotations
  ADD COLUMN IF NOT EXISTS corporate_meta jsonb NOT NULL DEFAULT '{}'::jsonb;
