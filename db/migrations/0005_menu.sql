-- D08 menu data. Prices are integer paise. Visibility (status) and orderability are separate fields.
CREATE TABLE menu_categories (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  branch_id uuid NOT NULL REFERENCES branches(id) ON DELETE RESTRICT,
  slug text NOT NULL CHECK (slug ~ '^[a-z0-9-]{1,40}$'),
  name text NOT NULL CHECK (length(name) BETWEEN 1 AND 60),
  sort_order integer NOT NULL DEFAULT 0,
  status text NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'published')),
  UNIQUE (branch_id, slug)
);

CREATE TABLE menu_items (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  branch_id uuid NOT NULL REFERENCES branches(id) ON DELETE RESTRICT,
  category_id uuid NOT NULL REFERENCES menu_categories(id) ON DELETE RESTRICT,
  slug text NOT NULL CHECK (slug ~ '^[a-z0-9-]{1,60}$'),
  name text NOT NULL CHECK (length(name) BETWEEN 1 AND 120),
  description text NOT NULL DEFAULT '' CHECK (length(description) <= 500),
  price_paise integer NOT NULL CHECK (price_paise >= 0 AND price_paise <= 10000000),
  veg boolean NOT NULL,
  status text NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'published')),
  orderable boolean NOT NULL DEFAULT true,
  sold_out boolean NOT NULL DEFAULT false,
  nutrition_text text CHECK (nutrition_text IS NULL OR length(nutrition_text) <= 300),
  allergen_text text CHECK (allergen_text IS NULL OR length(allergen_text) <= 300),
  image_ref text CHECK (image_ref IS NULL OR image_ref ~ '^[a-z0-9/_-]{1,120}$'),
  sort_order integer NOT NULL DEFAULT 0,
  UNIQUE (branch_id, slug)
);

CREATE TABLE item_variants (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  item_id uuid NOT NULL REFERENCES menu_items(id) ON DELETE CASCADE,
  name text NOT NULL CHECK (length(name) BETWEEN 1 AND 60),
  price_delta_paise integer NOT NULL DEFAULT 0,
  sort_order integer NOT NULL DEFAULT 0
);

CREATE TABLE modifier_groups (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  item_id uuid NOT NULL REFERENCES menu_items(id) ON DELETE CASCADE,
  name text NOT NULL CHECK (length(name) BETWEEN 1 AND 60),
  min_select integer NOT NULL DEFAULT 0 CHECK (min_select >= 0),
  max_select integer NOT NULL DEFAULT 1 CHECK (max_select >= 1),
  CHECK (min_select <= max_select),
  sort_order integer NOT NULL DEFAULT 0
);

CREATE TABLE modifier_options (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  group_id uuid NOT NULL REFERENCES modifier_groups(id) ON DELETE CASCADE,
  name text NOT NULL CHECK (length(name) BETWEEN 1 AND 60),
  price_delta_paise integer NOT NULL DEFAULT 0,
  sort_order integer NOT NULL DEFAULT 0
);
