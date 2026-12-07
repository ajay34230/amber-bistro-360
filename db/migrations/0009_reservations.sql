-- D36 reservations. A table cannot hold two live sittings that overlap (sitting plus buffer): enforced by the database, not only by code.
CREATE EXTENSION IF NOT EXISTS btree_gist;

CREATE TABLE dining_tables (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  branch_id uuid NOT NULL REFERENCES branches(id) ON DELETE RESTRICT,
  code text NOT NULL CHECK (code ~ '^T[0-9]{2}$'),
  seats integer NOT NULL CHECK (seats BETWEEN 1 AND 20),
  active boolean NOT NULL DEFAULT true,
  UNIQUE (branch_id, code)
);

CREATE TABLE reservations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  public_ref text NOT NULL UNIQUE,
  branch_id uuid NOT NULL REFERENCES branches(id) ON DELETE RESTRICT,
  table_id uuid NOT NULL REFERENCES dining_tables(id) ON DELETE RESTRICT,
  party_size integer NOT NULL CHECK (party_size BETWEEN 1 AND 20),
  starts_at timestamptz NOT NULL,
  ends_at timestamptz NOT NULL,
  block_until timestamptz NOT NULL,
  status text NOT NULL DEFAULT 'confirmed' CHECK (status IN ('confirmed', 'seated', 'completed', 'cancelled', 'no_show')),
  contact_name text NOT NULL CHECK (length(contact_name) BETWEEN 1 AND 80),
  contact_phone text NOT NULL CHECK (contact_phone ~ '^\+91[6-9][0-9]{9}$'),
  note text CHECK (note IS NULL OR length(note) <= 140),
  idempotency_key text NOT NULL UNIQUE,
  request_hash text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  CHECK (ends_at > starts_at AND block_until >= ends_at),
  CONSTRAINT reservations_no_overlap EXCLUDE USING gist (table_id WITH =, tstzrange(starts_at, block_until) WITH &&) WHERE (status IN ('confirmed', 'seated'))
);
CREATE INDEX reservations_branch_time_idx ON reservations (branch_id, starts_at);
