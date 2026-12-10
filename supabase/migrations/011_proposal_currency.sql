-- Module 01b: store the proposal's currency so the correct symbol and
-- country-wise tax label (GST / VAT / Sales Tax / GST/HST) persist.
ALTER TABLE proposals
  ADD COLUMN IF NOT EXISTS currency TEXT NOT NULL DEFAULT 'INR';
