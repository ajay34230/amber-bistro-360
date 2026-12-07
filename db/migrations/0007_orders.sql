-- D30-D33 orders. Lines and events are append-only. Payment state is separate from order state; every order starts unpaid.
CREATE TABLE orders (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  public_ref text NOT NULL UNIQUE,
  branch_id uuid NOT NULL REFERENCES branches(id) ON DELETE RESTRICT,
  quote_id uuid NOT NULL UNIQUE REFERENCES quotes(id) ON DELETE RESTRICT,   -- a quote becomes at most one order
  idempotency_key text NOT NULL UNIQUE,
  request_hash text NOT NULL,
  mode text NOT NULL CHECK (mode IN ('pickup', 'dine-in', 'delivery')),
  table_code text CHECK (table_code IS NULL OR table_code ~ '^T[0-9]{2}$'),
  contact_name text NOT NULL CHECK (length(contact_name) BETWEEN 1 AND 80),
  contact_phone text NOT NULL CHECK (contact_phone ~ '^\+91[6-9][0-9]{9}$'),
  note text CHECK (note IS NULL OR length(note) <= 140),
  pickup_at timestamptz,
  status text NOT NULL DEFAULT 'placed' CHECK (status IN ('placed', 'accepted', 'preparing', 'ready', 'completed', 'cancelled')),
  payment_status text NOT NULL DEFAULT 'unpaid' CHECK (payment_status IN ('unpaid', 'pending', 'paid', 'failed', 'refunded')),
  subtotal_paise integer NOT NULL CHECK (subtotal_paise >= 0),
  fee_paise integer NOT NULL CHECK (fee_paise >= 0),
  tax_paise integer NOT NULL CHECK (tax_paise >= 0),
  total_paise integer NOT NULL CHECK (total_paise >= 0),
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX orders_pickup_slot_idx ON orders (pickup_at) WHERE pickup_at IS NOT NULL;

CREATE TABLE order_lines (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id uuid NOT NULL REFERENCES orders(id) ON DELETE RESTRICT,
  position integer NOT NULL,
  slug text NOT NULL,
  name text NOT NULL,
  detail text NOT NULL DEFAULT '',
  qty integer NOT NULL CHECK (qty BETWEEN 1 AND 50),
  unit_paise integer NOT NULL CHECK (unit_paise >= 0),
  line_paise integer NOT NULL CHECK (line_paise >= 0),
  UNIQUE (order_id, position)
);

CREATE TABLE order_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id uuid NOT NULL REFERENCES orders(id) ON DELETE RESTRICT,
  type text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE FUNCTION forbid_change() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  RAISE EXCEPTION '% rows are immutable', TG_TABLE_NAME;
END $$;
CREATE TRIGGER order_lines_immutable BEFORE UPDATE OR DELETE ON order_lines FOR EACH ROW EXECUTE FUNCTION forbid_change();
CREATE TRIGGER order_events_immutable BEFORE UPDATE OR DELETE ON order_events FOR EACH ROW EXECUTE FUNCTION forbid_change();
