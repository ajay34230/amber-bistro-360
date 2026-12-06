-- D06 business config. Contact fields stay NULL until the owner supplies real details (never invented).
ALTER TABLE business_settings
  ADD COLUMN content_status text NOT NULL DEFAULT 'demo' CHECK (content_status IN ('demo', 'owner_reviewed')),
  ADD COLUMN dine_in_enabled boolean NOT NULL DEFAULT true,
  ADD COLUMN pickup_enabled boolean NOT NULL DEFAULT true,
  ADD COLUMN delivery_enabled boolean NOT NULL DEFAULT false,
  ADD COLUMN phone text CHECK (phone IS NULL OR length(phone) <= 20),
  ADD COLUMN email text CHECK (email IS NULL OR email = lower(email)),
  ADD COLUMN address text CHECK (address IS NULL OR length(address) <= 300);

CREATE TABLE special_closures (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  branch_id uuid NOT NULL REFERENCES branches(id) ON DELETE RESTRICT,
  on_date date NOT NULL,
  reason text NOT NULL CHECK (length(reason) BETWEEN 1 AND 120),
  UNIQUE (branch_id, on_date)
);
