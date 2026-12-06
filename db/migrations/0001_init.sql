-- D02 initial schema: branches, settings, users, roles, memberships.
-- Money and time rules: integer paise elsewhere; timestamps are timestamptz (UTC).
CREATE TABLE branches (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  code text NOT NULL UNIQUE CHECK (code ~ '^[a-z0-9-]{2,32}$'),
  name text NOT NULL CHECK (length(name) BETWEEN 1 AND 120),
  timezone text NOT NULL DEFAULT 'Asia/Kolkata',
  currency char(3) NOT NULL DEFAULT 'INR',
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE business_settings (
  branch_id uuid PRIMARY KEY REFERENCES branches(id) ON DELETE RESTRICT,
  tax_basis_points integer NOT NULL DEFAULT 500 CHECK (tax_basis_points BETWEEN 0 AND 10000),
  opens_at time NOT NULL DEFAULT '11:00',
  closes_at time NOT NULL DEFAULT '23:00' CHECK (closes_at > opens_at),
  is_demo boolean NOT NULL DEFAULT true,
  revision integer NOT NULL DEFAULT 1 CHECK (revision >= 1),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE users (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  email text UNIQUE CHECK (email IS NULL OR email = lower(email)),
  password_hash text,
  display_name text CHECK (length(display_name) <= 120),
  created_at timestamptz NOT NULL DEFAULT now(),
  disabled_at timestamptz
);

CREATE TABLE roles (
  code text PRIMARY KEY CHECK (code IN ('owner', 'manager', 'cashier', 'kitchen', 'host', 'waiter'))
);

CREATE TABLE memberships (
  user_id uuid NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
  branch_id uuid NOT NULL REFERENCES branches(id) ON DELETE RESTRICT,
  role_code text NOT NULL REFERENCES roles(code),
  PRIMARY KEY (user_id, branch_id, role_code)
);

INSERT INTO roles (code) VALUES ('owner'), ('manager'), ('cashier'), ('kitchen'), ('host'), ('waiter');
