// Menu data access (D08). Public query returns only published categories and items.
// orderable (can be bought) and soldOut (out right now) are separate fields; drafts never leave the server.
import type { Pool } from 'pg';

export interface PublicMenuItem {
  slug: string;
  name: string;
  description: string;
  pricePaise: number;
  veg: boolean;
  orderable: boolean;
  soldOut: boolean;
  nutritionText: string | null;
  allergenText: string | null;
  imageRef: string | null;
  variants: { name: string; pricePaise: number }[];
  modifierGroups: { name: string; minSelect: number; maxSelect: number; options: { name: string; pricePaise: number }[] }[];
}
export interface PublicMenu {
  categories: { slug: string; name: string; items: PublicMenuItem[] }[];
}

export async function getPublicMenu(pool: Pool): Promise<PublicMenu> {
  const cats = await pool.query(
    `SELECT c.id, c.slug, c.name FROM menu_categories c
     WHERE c.status = 'published' AND c.branch_id = (SELECT id FROM branches ORDER BY created_at LIMIT 1)
     ORDER BY c.sort_order, c.name`,
  );
  const items = await pool.query(
    `SELECT i.id, i.category_id, i.slug, i.name, i.description, i.price_paise, i.veg, i.orderable, i.sold_out,
            i.nutrition_text, i.allergen_text, i.image_ref
     FROM menu_items i JOIN menu_categories c ON c.id = i.category_id
     WHERE i.status = 'published' AND c.status = 'published'
     ORDER BY i.sort_order, i.name`,
  );
  const ids = items.rows.map(r => r.id);
  const variants = ids.length ? (await pool.query('SELECT item_id, name, price_delta_paise FROM item_variants WHERE item_id = ANY($1) ORDER BY sort_order, name', [ids])).rows : [];
  const groups = ids.length ? (await pool.query('SELECT id, item_id, name, min_select, max_select FROM modifier_groups WHERE item_id = ANY($1) ORDER BY sort_order, name', [ids])).rows : [];
  const groupIds = groups.map(g => g.id);
  const options = groupIds.length ? (await pool.query('SELECT group_id, name, price_delta_paise FROM modifier_options WHERE group_id = ANY($1) ORDER BY sort_order, name', [groupIds])).rows : [];

  return {
    categories: cats.rows.map(c => ({
      slug: c.slug,
      name: c.name,
      items: items.rows.filter(i => i.category_id === c.id).map(i => ({
        slug: i.slug,
        name: i.name,
        description: i.description,
        pricePaise: i.price_paise,
        veg: i.veg,
        orderable: i.orderable && !i.sold_out,
        soldOut: i.sold_out,
        nutritionText: i.nutrition_text,
        allergenText: i.allergen_text,
        imageRef: i.image_ref,
        variants: variants.filter(v => v.item_id === i.id).map(v => ({ name: v.name, pricePaise: v.price_delta_paise })),
        modifierGroups: groups.filter(g => g.item_id === i.id).map(g => ({
          name: g.name,
          minSelect: g.min_select,
          maxSelect: g.max_select,
          options: options.filter(o => o.group_id === g.id).map(o => ({ name: o.name, pricePaise: o.price_delta_paise })),
        })),
      })),
    })).filter(c => c.items.length > 0),
  };
}
