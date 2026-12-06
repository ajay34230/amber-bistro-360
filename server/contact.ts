// POST /api/v1/contact (D07). Validates on the server and stores the message. Nothing is sent to email or SMS.
import type { Pool } from 'pg';
import { validateContact, type ContactInput } from '../src/domain/contact';

export async function storeContact(pool: Pool, raw: unknown): Promise<{ ok: true; id: string } | { ok: false; fields: Record<string, string> }> {
  const body = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>;
  const input: ContactInput = {
    name: typeof body.name === 'string' ? body.name : '',
    email: typeof body.email === 'string' ? body.email : '',
    message: typeof body.message === 'string' ? body.message : '',
  };
  const fields = validateContact(input);
  if (Object.keys(fields).length > 0) return { ok: false, fields };
  const { rows } = await pool.query(
    'INSERT INTO contact_messages (name, email, message) VALUES ($1, lower($2), $3) RETURNING id',
    [input.name.trim(), input.email.trim(), input.message.trim()],
  );
  return { ok: true, id: rows[0].id as string };
}
