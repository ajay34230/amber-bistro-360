// Auth HTTP surface (D03). Same-origin cookie sessions for staff; bearer guest tokens for order/booking access.
import express, { type NextFunction, type Request, type Response } from 'express';
import type { Pool } from 'pg';
import { hashToken, newToken } from './auth/tokens';
import { hashPassword, verifyPassword } from './auth/password';
import { getPublicBusiness } from './business';
import { storeContact } from './contact';
import { getPublicMenu } from './menu';
import { createQuote, checkQuote } from './quotes';
import { placeOrder, readOrder } from './orders';
import { registerStaffOrders } from './staff-orders';
import { registerReservations } from './reservations';

const SESSION_HOURS = 8;
const GUEST_HOURS = 24;
const MAX_FAILED = 5;
const LOCK_MINUTES = 15;
const ROLES_FOR_PING = ['owner', 'manager'];
// Hashed once at startup; used when the email is unknown so response timing does not reveal account existence.
const dummyHash = hashPassword('timing-only-dummy-value');

function readCookie(req: Request, name: string): string | undefined {
  const raw = req.headers.cookie ?? '';
  for (const part of raw.split(';')) {
    const [k, ...v] = part.trim().split('=');
    if (k === name) return decodeURIComponent(v.join('='));
  }
  return undefined;
}

function unauthorized(res: Response) {
  res.status(401).json({ error: { code: 'UNAUTHORIZED', message: 'Sign in required' } });
}

export function createApp(pool: Pool, opts: { now?: () => Date; orderSecret?: string } = {}) {
  // Guest order tokens are HMACs of the public reference. Production must set ORDER_TOKEN_SECRET; the fallback exists for local demos only.
  const orderSecret = opts.orderSecret ?? process.env.ORDER_TOKEN_SECRET ?? (process.env.NODE_ENV === 'production' ? '' : 'demo-only-not-a-secret');
  if (!orderSecret) throw new Error('ORDER_TOKEN_SECRET is required in production');
  const now = opts.now ?? (() => new Date());
  const app = express();
  app.disable('x-powered-by');
  app.use(express.json({ limit: '16kb' }));

  // Loads the active session (not revoked, not expired, user not disabled) or sends 401.
  async function requireSession(req: Request, res: Response, next: NextFunction) {
    const token = readCookie(req, 'amber_session');
    if (!token) return unauthorized(res);
    const { rows } = await pool.query(
      `SELECT s.user_id, s.csrf_hash FROM sessions s JOIN users u ON u.id = s.user_id
       WHERE s.token_hash = $1 AND s.revoked_at IS NULL AND s.expires_at > now() AND u.disabled_at IS NULL`,
      [hashToken(token)],
    );
    if (rows.length === 0) return unauthorized(res);
    res.locals.userId = rows[0].user_id as string;
    res.locals.csrfHash = rows[0].csrf_hash as string;
    next();
  }

  app.post('/api/v1/auth/login', async (req, res) => {
    const email = String(req.body?.email ?? '').trim().toLowerCase();
    const password = String(req.body?.password ?? '');
    const invalid = () =>
      res.status(401).json({ error: { code: 'UNAUTHORIZED', message: 'Invalid email or password' } });

    const { rows } = await pool.query(
      'SELECT id, password_hash, locked_until, disabled_at FROM users WHERE email = $1',
      [email],
    );
    const u = rows[0];
    if (u?.locked_until && new Date(u.locked_until) > new Date()) {
      return res.status(429).json({ error: { code: 'RATE_LIMITED', message: 'Too many attempts. Try again later.' } });
    }
    // Always run one hash verification so timing does not reveal whether the email exists.
    const ok = await verifyPassword(password, u?.password_hash ?? (await dummyHash));
    if (!u || !ok || u.disabled_at || !u.password_hash) {
      if (u) {
        await pool.query(
          `UPDATE users SET failed_attempts = failed_attempts + 1,
             locked_until = CASE WHEN failed_attempts + 1 >= $2 THEN now() + make_interval(mins => $3) ELSE locked_until END
           WHERE id = $1`,
          [u.id, MAX_FAILED, LOCK_MINUTES],
        );
      }
      return invalid();
    }
    await pool.query('UPDATE users SET failed_attempts = 0, locked_until = NULL WHERE id = $1', [u.id]);

    const token = newToken();
    const csrf = newToken();
    await pool.query(
      `INSERT INTO sessions (token_hash, user_id, csrf_hash, expires_at)
       VALUES ($1, $2, $3, now() + make_interval(hours => $4))`,
      [hashToken(token), u.id, hashToken(csrf), SESSION_HOURS],
    );
    res.setHeader(
      'Set-Cookie',
      `amber_session=${token}; HttpOnly; SameSite=Strict; Path=/; Max-Age=${SESSION_HOURS * 3600}`,
    );
    res.json({ csrfToken: csrf });
  });

  app.post('/api/v1/auth/logout', requireSession, async (req, res) => {
    const csrf = String(req.headers['x-csrf-token'] ?? '');
    if (!csrf || hashToken(csrf) !== res.locals.csrfHash) {
      return res.status(403).json({ error: { code: 'FORBIDDEN', message: 'CSRF token missing or invalid' } });
    }
    const token = readCookie(req, 'amber_session') as string;
    await pool.query('UPDATE sessions SET revoked_at = now() WHERE token_hash = $1', [hashToken(token)]);
    res.setHeader('Set-Cookie', 'amber_session=; HttpOnly; SameSite=Strict; Path=/; Max-Age=0');
    res.json({ ok: true });
  });

  app.get('/api/v1/auth/me', requireSession, async (_req, res) => {
    const { rows } = await pool.query(
      `SELECT u.id, u.email, u.display_name,
              COALESCE(json_agg(json_build_object('branchId', m.branch_id, 'role', m.role_code))
                FILTER (WHERE m.branch_id IS NOT NULL), '[]') AS memberships
       FROM users u LEFT JOIN memberships m ON m.user_id = u.id
       WHERE u.id = $1 GROUP BY u.id`,
      [res.locals.userId],
    );
    res.json({ user: rows[0] });
  });

  // Branch-scoped role check: the user must hold an allowed role in this exact branch.
  app.get('/api/v1/staff/branches/:branchId/ping', requireSession, async (req, res) => {
    const { rows } = await pool.query(
      'SELECT role_code FROM memberships WHERE user_id = $1 AND branch_id = $2 AND role_code = ANY($3)',
      [res.locals.userId, req.params.branchId, ROLES_FOR_PING],
    );
    if (rows.length === 0) {
      return res.status(403).json({ error: { code: 'FORBIDDEN', message: 'Not allowed for this branch' } });
    }
    res.json({ ok: true, role: rows[0].role_code });
  });

  registerReservations(app, pool, orderSecret, now);
  registerStaffOrders(app, pool, requireSession);

  app.get('/api/v1/business', async (_req, res) => {
    const business = await getPublicBusiness(pool, now());
    if (!business) return res.status(404).json({ error: { code: 'NOT_FOUND', message: 'Business not configured' } });
    res.json(business);
  });

  app.get('/api/v1/menu', async (_req, res) => {
    res.json(await getPublicMenu(pool));
  });

  app.post('/api/v1/quotes', async (req, res) => {
    const r = await createQuote(pool, req.body, now());
    if (!r.ok) return res.status(r.status).json({ error: { code: r.code, message: r.message, fields: 'fields' in r ? r.fields : undefined } });
    res.status(201).json(r.quote);
  });

  app.get('/api/v1/quotes/:id', async (req, res) => {
    const r = await checkQuote(pool, req.params.id, now());
    if (!r.ok) return res.status(r.status).json({ error: { code: r.code, message: r.message }, latest: 'latest' in r ? r.latest : undefined });
    res.json(r.quote);
  });

  app.post('/api/v1/orders', async (req, res) => {
    const r = await placeOrder(pool, orderSecret, String(req.header('idempotency-key') ?? ''), req.body, now());
    if (!r.ok) return res.status(r.status).json({ error: { code: r.code, message: r.message, fields: r.fields } });
    res.status(r.replay ? 200 : 201).json(r.order);
  });

  app.get('/api/v1/orders/:ref', async (req, res) => {
    const r = await readOrder(pool, orderSecret, req.params.ref, String(req.header('x-order-token') ?? ''));
    if (!r.ok) return res.status(r.status).json({ error: { code: r.code, message: r.message } });
    res.json(r.order);
  });

  app.post('/api/v1/contact', async (req, res) => {
    const result = await storeContact(pool, req.body);
    if (!result.ok) return res.status(400).json({ error: { code: 'VALIDATION', message: 'Check the highlighted fields', fields: result.fields } });
    res.status(201).json({ id: result.id });
  });

  // Guest bearer token (issued server-side for an order or booking reference; not public).
  app.get('/api/v1/guest/me', async (req, res) => {
    const auth = req.headers.authorization ?? '';
    const token = auth.startsWith('Bearer ') ? auth.slice(7) : '';
    if (!token) return unauthorized(res);
    const { rows } = await pool.query(
      `SELECT scope, subject_ref FROM guest_tokens
       WHERE token_hash = $1 AND revoked_at IS NULL AND expires_at > now()`,
      [hashToken(token)],
    );
    if (rows.length === 0) return unauthorized(res);
    res.json({ scope: rows[0].scope, subjectRef: rows[0].subject_ref });
  });

  app.use((err: unknown, _req: Request, res: Response, _next: NextFunction) => {
    const e = err as { type?: string; status?: number };
    if (e?.type === 'entity.parse.failed' || e?.type === 'encoding.unsupported') {
      return res.status(400).json({ error: { code: 'VALIDATION', message: 'Request body must be valid JSON' } });
    }
    if (e?.type === 'entity.too.large') {
      return res.status(413).json({ error: { code: 'TOO_LARGE', message: 'Request body too large' } });
    }
    console.error('request failed', err);
    res.status(500).json({ error: { code: 'INTERNAL', message: 'Something went wrong' } });
  });

  return app;
}

// Server-side helper, not an HTTP route. Callers must check the business record first.
export async function issueGuestToken(pool: Pool, scope: 'order' | 'reservation', subjectRef: string): Promise<string> {
  const token = newToken();
  await pool.query(
    `INSERT INTO guest_tokens (token_hash, scope, subject_ref, expires_at)
     VALUES ($1, $2, $3, now() + make_interval(hours => $4))`,
    [hashToken(token), scope, subjectRef, GUEST_HOURS],
  );
  return token;
}
