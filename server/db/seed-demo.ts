// Demo menu seed (D08). Labeled demo; the owner replaces it through admin later. Prices in paise.
import type { Pool } from 'pg';

const DEMO_CATEGORIES = [
  { slug: 'mains', name: 'Mains', sort: 1 },
  { slug: 'desserts', name: 'Desserts', sort: 2 },
  { slug: 'drinks', name: 'Drinks', sort: 3 },
];
const DEMO_ITEMS: { cat: string; slug: string; name: string; description: string; paise: number; sort: number; status?: 'draft' | 'published'; soldOut?: boolean }[] = [
  { cat: 'mains', slug: 'pizza', name: 'Margherita pizza', description: 'Tomato, mozzarella, basil.', paise: 29900, sort: 1 },
  { cat: 'mains', slug: 'burger', name: 'Veg burger', description: 'Patty, cheese, lettuce.', paise: 24900, sort: 2 },
  { cat: 'mains', slug: 'paneer', name: 'Paneer tikka bowl', description: 'Grilled paneer, onion, capsicum.', paise: 27900, sort: 3, soldOut: true },
  { cat: 'mains', slug: 'biryani', name: 'Veg biryani', description: 'Basmati rice, vegetables, herbs.', paise: 32000, sort: 4 },
  { cat: 'mains', slug: 'dosa', name: 'Masala dosa', description: 'Crisp dosa, potato masala, chutney.', paise: 18000, sort: 5 },
  { cat: 'mains', slug: 'pasta', name: 'Pasta alfredo', description: 'Creamy sauce, basil.', paise: 31000, sort: 6, status: 'draft' },
  { cat: 'desserts', slug: 'cake', name: 'Chocolate cake slice', description: 'Layered cake, icing.', paise: 15000, sort: 1 },
  { cat: 'drinks', slug: 'coffee', name: 'Cold coffee', description: 'Iced coffee.', paise: 14000, sort: 1 },
];

export async function seedDemoMenu(pool: Pool): Promise<void> {
  const branch = (await pool.query('SELECT id FROM branches ORDER BY created_at LIMIT 1')).rows[0];
  if (!branch) throw new Error('seedDemoMenu: no branch');
  const catIds: Record<string, string> = {};
  for (const c of DEMO_CATEGORIES) {
    const r = await pool.query(
      `INSERT INTO menu_categories (branch_id, slug, name, sort_order, status) VALUES ($1, $2, $3, $4, 'published') RETURNING id`,
      [branch.id, c.slug, c.name, c.sort],
    );
    catIds[c.slug] = r.rows[0].id;
  }
  for (const it of DEMO_ITEMS) {
    const r = await pool.query(
      `INSERT INTO menu_items (branch_id, category_id, slug, name, description, price_paise, veg, status, sold_out, sort_order)
       VALUES ($1, $2, $3, $4, $5, $6, true, $7, $8, $9) RETURNING id`,
      [branch.id, catIds[it.cat], it.slug, it.name, it.description, it.paise, it.status ?? 'published', it.soldOut ?? false, it.sort],
    );
    if (it.slug === 'dosa') {
      await pool.query(`INSERT INTO item_variants (item_id, name, price_delta_paise, sort_order) VALUES ($1, 'Regular', 0, 1), ($1, 'Large', 5000, 2)`, [r.rows[0].id]);
      const g = await pool.query(`INSERT INTO modifier_groups (item_id, name, min_select, max_select, sort_order) VALUES ($1, 'Extra chutney', 0, 2, 1) RETURNING id`, [r.rows[0].id]);
      await pool.query(`INSERT INTO modifier_options (group_id, name, price_delta_paise, sort_order) VALUES ($1, 'Coconut', 2000, 1), ($1, 'Mint', 2000, 2)`, [g.rows[0].id]);
    }
  }
}

// Demo floor: six four-seat tables matching the 3D room (T01-T06). Safe to run twice.
export async function seedDemoTables(pool: Pool): Promise<void> {
  const branch = (await pool.query('SELECT id FROM branches ORDER BY created_at LIMIT 1')).rows[0];
  if (!branch) throw new Error('seedDemoTables: no branch');
  for (let i = 1; i <= 6; i++) {
    await pool.query("INSERT INTO dining_tables (branch_id, code, seats) VALUES ($1, $2, 4) ON CONFLICT (branch_id, code) DO NOTHING", [branch.id, `T0${i}`]);
  }
}
