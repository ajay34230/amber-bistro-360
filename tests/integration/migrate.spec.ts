import { test, expect } from '@playwright/test';
import pg from 'pg';

const { Pool } = pg;
import path from 'node:path';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { migrate } from '../../server/db/migrate';

const url = process.env.DATABASE_URL;
const dir = path.resolve('db/migrations');

test.describe('D02 migrations (isolated test DB only)', () => {
  test.skip(!url, 'DATABASE_URL not set');
  let pool: InstanceType<typeof Pool>;

  test.beforeAll(async () => {
    // Destructive reset is allowed only on a database whose name contains "test".
    if (!/test/.test(new URL(url as string).pathname)) throw new Error('Refusing to reset a non-test database');
    pool = new Pool({ connectionString: url });
    await pool.query('DROP SCHEMA public CASCADE; CREATE SCHEMA public;');
  });

  test.afterAll(async () => {
    await pool?.end();
  });

  test('empty database migrates and creates tables', async () => {
    const result = await migrate(pool, dir);
    expect(result.applied).toContain('0001_init.sql');
    const { rows } = await pool.query(
      "SELECT table_name FROM information_schema.tables WHERE table_schema='public' ORDER BY table_name",
    );
    const names = rows.map(r => r.table_name);
    for (const t of ['branches', 'business_settings', 'users', 'roles', 'memberships', 'schema_migrations']) {
      expect(names).toContain(t);
    }
  });

  test('second run is a no-op', async () => {
    const result = await migrate(pool, dir);
    expect(result.applied).toEqual([]);
    expect(result.skipped).toContain('0001_init.sql');
  });

  test('tampered applied migration is refused', async () => {
    await pool.query("UPDATE schema_migrations SET checksum='bad' WHERE id='0001_init.sql'");
    await expect(migrate(pool, dir)).rejects.toThrow('changed after it was applied');
    const sum = (await pool.query("SELECT checksum FROM schema_migrations WHERE id='0001_init.sql'")).rows[0].checksum;
    expect(sum).toBe('bad'); // not silently repaired
    const real = createHash('sha256').update(readFileSync(path.join(dir, '0001_init.sql'), 'utf8')).digest('hex');
    await pool.query("UPDATE schema_migrations SET checksum=$1 WHERE id='0001_init.sql'", [real]); // restore for later tests
  });

  test('constraints reject bad branch code, closing before opening, out-of-range tax', async () => {
    const b = await pool.query("INSERT INTO branches (code, name) VALUES ('main', 'Amber Bistro (demo)') RETURNING id");
    await expect(pool.query("INSERT INTO branches (code, name) VALUES ('Bad Code', 'x')")).rejects.toThrow();
    await expect(
      pool.query("INSERT INTO business_settings (branch_id, opens_at, closes_at) VALUES ($1, '23:00', '11:00')", [b.rows[0].id]),
    ).rejects.toThrow();
    await expect(
      pool.query('INSERT INTO business_settings (branch_id, tax_basis_points) VALUES ($1, 10001)', [b.rows[0].id]),
    ).rejects.toThrow();
  });
});
