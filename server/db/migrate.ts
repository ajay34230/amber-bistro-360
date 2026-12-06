// Forward-only SQL migration runner (D02). Each file runs once in a transaction.
// A changed checksum on an applied file is an error, not a silent re-run.
import { createHash } from 'node:crypto';
import { readFile, readdir } from 'node:fs/promises';
import path from 'node:path';
import type { Pool } from 'pg';

const LOCK_KEY = 4242001;

export interface MigrationResult {
  applied: string[];
  skipped: string[];
}

export async function migrate(pool: Pool, dir: string): Promise<MigrationResult> {
  const lockClient = await pool.connect();
  try {
    await lockClient.query('SELECT pg_advisory_lock($1)', [LOCK_KEY]);
    await lockClient.query(`CREATE TABLE IF NOT EXISTS schema_migrations (
      id text PRIMARY KEY,
      checksum text NOT NULL,
      applied_at timestamptz NOT NULL DEFAULT now()
    )`);

    const files = (await readdir(dir)).filter(f => /^\d{4}_.+\.sql$/.test(f)).sort();
    const applied: string[] = [];
    const skipped: string[] = [];

    for (const file of files) {
      const sql = await readFile(path.join(dir, file), 'utf8');
      const checksum = createHash('sha256').update(sql).digest('hex');
      const existing = await lockClient.query('SELECT checksum FROM schema_migrations WHERE id = $1', [file]);
      if (existing.rows.length > 0) {
        if (existing.rows[0].checksum !== checksum) {
          throw new Error(`Migration ${file} changed after it was applied`);
        }
        skipped.push(file);
        continue;
      }
      await lockClient.query('BEGIN');
      try {
        await lockClient.query(sql);
        await lockClient.query('INSERT INTO schema_migrations (id, checksum) VALUES ($1, $2)', [file, checksum]);
        await lockClient.query('COMMIT');
        applied.push(file);
      } catch (err) {
        await lockClient.query('ROLLBACK');
        throw err;
      }
    }
    return { applied, skipped };
  } finally {
    await lockClient.query('SELECT pg_advisory_unlock($1)', [LOCK_KEY]).catch(() => undefined);
    lockClient.release();
  }
}
