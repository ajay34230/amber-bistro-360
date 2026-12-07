// Staff order handling (D42-D44): list, step through the kitchen flow, record cash. Role-gated per branch, CSRF-protected, audited.
import type { Express, Request, RequestHandler, Response } from 'express';
import type { Pool } from 'pg';
import { hashToken } from './auth/tokens';

const STATUSES = ['placed', 'accepted', 'preparing', 'ready', 'completed', 'cancelled'] as const;
const NEXT: Record<string, string[]> = {
  placed: ['accepted', 'cancelled'], accepted: ['preparing', 'cancelled'], preparing: ['ready', 'cancelled'], ready: ['completed', 'cancelled'],
};
const FRONT = ['owner', 'manager', 'cashier'];
const WHO: Record<string, string[]> = {
  accepted: FRONT, preparing: [...FRONT, 'kitchen'], ready: [...FRONT, 'kitchen'], completed: FRONT, cancelled: FRONT,
};
const CASH_ROLES = FRONT;

const err = (res: Response, status: number, code: string, message: string, fields?: Record<string, string>) =>
  res.status(status).json({ error: { code, message, fields } });

function csrfOk(req: Request, res: Response): boolean {
  const t = String(req.headers['x-csrf-token'] ?? '');
  if (t && hashToken(t) === res.locals.csrfHash) return true;
  err(res, 403, 'FORBIDDEN', 'CSRF token missing or invalid');
  return false;
}

export function registerStaffOrders(app: Express, pool: Pool, requireSession: RequestHandler) {
  app.get('/api/v1/staff/orders', requireSession, async (req, res) => {
    const status = req.query.status === undefined ? null : String(req.query.status);
    if (status !== null && !(STATUSES as readonly string[]).includes(status)) return err(res, 400, 'VALIDATION', 'Unknown status', { status: 'Use one of ' + STATUSES.join(', ') });
    const { rows } = await pool.query(
      `SELECT o.*, COALESCE((SELECT json_agg(json_build_object('slug', l.slug, 'name', l.name, 'detail', l.detail, 'qty', l.qty, 'unitPaise', l.unit_paise, 'linePaise', l.line_paise) ORDER BY l.position)
                             FROM order_lines l WHERE l.order_id = o.id), '[]') AS lines
       FROM orders o WHERE o.branch_id IN (SELECT branch_id FROM memberships WHERE user_id = $1) AND ($2::text IS NULL OR o.status = $2)
       ORDER BY o.created_at DESC LIMIT 200`, [res.locals.userId, status]);
    res.json({
      orders: rows.map(o => ({
        publicRef: o.public_ref, status: o.status, paymentStatus: o.payment_status, mode: o.mode, tableCode: o.table_code,
        pickupAt: o.pickup_at ? new Date(o.pickup_at).toISOString() : null, note: o.note,
        subtotalPaise: o.subtotal_paise, taxPaise: o.tax_paise, totalPaise: o.total_paise,
        contact: { name: o.contact_name, phone: o.contact_phone }, createdAt: new Date(o.created_at).toISOString(), lines: o.lines,
      })),
    });
  });

  // Locks the order row, resolves the caller's roles in that order's branch, then runs the change in one transaction.
  async function withOrder(req: Request, res: Response, allowed: string[], change: (c: import('pg').PoolClient, order: Record<string, any>) => Promise<{ status: number; body: unknown }>) {
    const c = await pool.connect();
    try {
      await c.query('BEGIN');
      const order = (await c.query('SELECT * FROM orders WHERE public_ref = $1 FOR UPDATE', [req.params.ref])).rows[0];
      const roles = order ? (await c.query('SELECT role_code FROM memberships WHERE user_id = $1 AND branch_id = $2', [res.locals.userId, order.branch_id])).rows.map(r => r.role_code as string) : [];
      if (!order || roles.length === 0) { await c.query('ROLLBACK'); return err(res, 404, 'NOT_FOUND', 'Order not found'); }
      if (!roles.some(r => allowed.includes(r))) { await c.query('ROLLBACK'); return err(res, 403, 'FORBIDDEN', 'Your role cannot do this'); }
      const out = await change(c, order);
      await c.query(out.status < 300 ? 'COMMIT' : 'ROLLBACK');
      return res.status(out.status).json(out.body);
    } catch (e) {
      await c.query('ROLLBACK').catch(() => undefined);
      throw e;
    } finally { c.release(); }
  }

  app.post('/api/v1/staff/orders/:ref/transition', requireSession, async (req, res) => {
    if (!csrfOk(req, res)) return;
    const to = String(req.body?.to ?? '');
    if (!(STATUSES as readonly string[]).includes(to) || to === 'placed') return err(res, 400, 'VALIDATION', 'Unknown target status', { to: 'Use accepted, preparing, ready, completed or cancelled' });
    const reason = String(req.body?.reason ?? '').trim();
    if (to === 'cancelled' && (!reason || reason.length > 140)) return err(res, 400, 'VALIDATION', 'A reason is needed to reject or cancel', { reason: 'Give a reason of up to 140 characters' });
    await withOrder(req, res, WHO[to], async (c, o) => {
      if (!NEXT[o.status]?.includes(to)) return { status: 409, body: { error: { code: 'INVALID_TRANSITION', message: `Cannot move from ${o.status} to ${to}` } } };
      if (to === 'completed' && o.payment_status !== 'paid') return { status: 409, body: { error: { code: 'PAYMENT_REQUIRED', message: 'Record payment before completing' } } };
      await c.query('UPDATE orders SET status = $2 WHERE id = $1', [o.id, to]);
      await c.query('INSERT INTO order_events (order_id, type, actor_id, detail) VALUES ($1, $2, $3, $4)', [o.id, to, res.locals.userId, to === 'cancelled' ? reason : null]);
      return { status: 200, body: { publicRef: o.public_ref, status: to } };
    });
  });

  app.post('/api/v1/staff/orders/:ref/cash-paid', requireSession, async (req, res) => {
    if (!csrfOk(req, res)) return;
    await withOrder(req, res, CASH_ROLES, async (c, o) => {
      if (o.status === 'cancelled') return { status: 409, body: { error: { code: 'ORDER_CLOSED', message: 'This order was cancelled' } } };
      if (o.payment_status === 'paid') return { status: 409, body: { error: { code: 'ALREADY_PAID', message: 'Payment was already recorded' } } };
      await c.query("UPDATE orders SET payment_status = 'paid' WHERE id = $1", [o.id]);
      await c.query("INSERT INTO order_events (order_id, type, actor_id) VALUES ($1, 'paid_cash', $2)", [o.id, res.locals.userId]);
      return { status: 200, body: { publicRef: o.public_ref, paymentStatus: 'paid' } };
    });
  });
}
