import { test, expect } from '@playwright/test';
import pg from 'pg';
import path from 'node:path';
import type { AddressInfo } from 'node:net';
import type { Server } from 'node:http';
import { migrate } from '../../server/db/migrate';
import { createApp } from '../../server/app';
import { seedDemoMenu } from '../../server/db/seed-demo';

const { Pool } = pg;
const url = process.env.DATABASE_URL;

test.describe('D08 menu data (isolated test DB only)', () => {
  test.skip(!url, 'DATABASE_URL not set');
  let pool: InstanceType<typeof Pool>;
  let server: Server;
  let base: string;

  test.beforeAll(async () => {
    if (!/test/.test(new URL(url as string).pathname)) throw new Error('Refusing to reset a non-test database');
    pool = new Pool({ connectionString: url });
    await pool.query('DROP SCHEMA public CASCADE; CREATE SCHEMA public;');
    await migrate(pool, path.resolve('db/migrations'));
    await pool.query("INSERT INTO branches (code, name) VALUES ('main', 'Amber Bistro (demo)')");
    await seedDemoMenu(pool);
    server = createApp(pool).listen(0);
    await new Promise(r => server.once('listening', r));
    base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
  });

  test.afterAll(async () => {
    server?.close();
    await pool?.end();
  });

  const menu = async () => (await fetch(base + '/api/v1/menu')).json();
  const allItems = (m: Awaited<ReturnType<typeof menu>>) => m.categories.flatMap((c: { items: unknown[] }) => c.items);

  test('draft items are hidden from the public menu', async () => {
    const names = allItems(await menu()).map((i: { slug: string }) => i.slug);
    expect(names).not.toContain('pasta');
    expect(names).toContain('pizza');
  });

  test('sold-out item is visible but not orderable; orderability is a separate field', async () => {
    const paneer = allItems(await menu()).find((i: { slug: string }) => i.slug === 'paneer');
    expect(paneer.soldOut).toBe(true);
    expect(paneer.orderable).toBe(false);
    const pizza = allItems(await menu()).find((i: { slug: string }) => i.slug === 'pizza');
    expect(pizza.soldOut).toBe(false);
    expect(pizza.orderable).toBe(true);
  });

  test('a draft category hides all its items', async () => {
    await pool.query("UPDATE menu_categories SET status = 'draft' WHERE slug = 'drinks'");
    const cats = (await menu()).categories.map((c: { slug: string }) => c.slug);
    expect(cats).not.toContain('drinks');
    await pool.query("UPDATE menu_categories SET status = 'published' WHERE slug = 'drinks'");
  });

  test('prices are integer paise and variant and modifier data is returned', async () => {
    const dosa = allItems(await menu()).find((i: { slug: string }) => i.slug === 'dosa');
    expect(dosa.pricePaise).toBe(18000);
    expect(Number.isInteger(dosa.pricePaise)).toBe(true);
    expect(dosa.variants).toEqual([{ name: 'Regular', pricePaise: 0 }, { name: 'Large', pricePaise: 5000 }]);
    expect(dosa.modifierGroups).toEqual([{ name: 'Extra chutney', minSelect: 0, maxSelect: 2, options: [
      { name: 'Coconut', pricePaise: 2000 }, { name: 'Mint', pricePaise: 2000 },
    ] }]);
  });

  test('response schema keys are stable (schema snapshot)', async () => {
    const item = allItems(await menu())[0];
    expect(Object.keys(item).sort()).toEqual([
      'allergenText', 'description', 'imageRef', 'modifierGroups', 'name', 'nutritionText',
      'orderable', 'pricePaise', 'slug', 'soldOut', 'variants', 'veg',
    ]);
  });

  test('check constraints reject negative prices and bad slugs', async () => {
    const cat = (await pool.query("SELECT id FROM menu_categories LIMIT 1")).rows[0].id;
    await expect(pool.query(
      `INSERT INTO menu_items (branch_id, category_id, slug, name, price_paise, veg)
       SELECT branch_id, $1, 'neg', 'Neg', -1, true FROM menu_categories WHERE id = $1`, [cat])).rejects.toThrow();
    await expect(pool.query(
      `INSERT INTO menu_items (branch_id, category_id, slug, name, price_paise, veg)
       SELECT branch_id, $1, 'Bad Slug', 'Bad', 100, true FROM menu_categories WHERE id = $1`, [cat])).rejects.toThrow();
  });
});
