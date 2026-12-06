-- D12 quotes. The server prices every line from the database. Client totals are never trusted.
CREATE TABLE quotes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  branch_id uuid NOT NULL REFERENCES branches(id) ON DELETE RESTRICT,
  mode text NOT NULL CHECK (mode IN ('pickup', 'dine-in', 'delivery')),
  lines jsonb NOT NULL,          -- sanitized choices only (slug, variant, mods, qty)
  priced jsonb NOT NULL,         -- server-priced lines at quote time
  subtotal_paise integer NOT NULL CHECK (subtotal_paise >= 0),
  fee_paise integer NOT NULL DEFAULT 0 CHECK (fee_paise >= 0),
  tax_paise integer NOT NULL CHECK (tax_paise >= 0),
  total_paise integer NOT NULL CHECK (total_paise >= 0),
  pricing_hash text NOT NULL,
  expires_at timestamptz NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
