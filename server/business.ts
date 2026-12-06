// Public business read (D06). Open/closed is computed from server time in the business timezone.
import type { Pool } from 'pg';
import { businessDate, isWithinHours, localHHMM } from '../src/domain/time';

export interface PublicBusiness {
  name: string;
  timezone: string;
  currency: string;
  isDemo: boolean;
  contentStatus: string;
  hours: { opens: string; closes: string };
  openNow: boolean;
  todayClosure: string | null;
  modes: { dineIn: boolean; pickup: boolean; delivery: boolean };
  contact: { phone: string | null; email: string | null; address: string | null };
}

export async function getPublicBusiness(pool: Pool, now: Date): Promise<PublicBusiness | null> {
  const { rows } = await pool.query(
    `SELECT b.id, b.name, b.timezone, b.currency, s.opens_at, s.closes_at, s.is_demo, s.content_status,
            s.dine_in_enabled, s.pickup_enabled, s.delivery_enabled, s.phone, s.email, s.address
     FROM branches b JOIN business_settings s ON s.branch_id = b.id
     ORDER BY b.created_at LIMIT 1`,
  );
  const r = rows[0];
  if (!r) return null;
  const opens = String(r.opens_at).slice(0, 5);
  const closes = String(r.closes_at).slice(0, 5);
  const today = businessDate(now, r.timezone);
  const closure = await pool.query('SELECT reason FROM special_closures WHERE branch_id = $1 AND on_date = $2', [r.id, today]);
  const todayClosure = closure.rows[0]?.reason ?? null;
  const openNow = todayClosure === null && isWithinHours(localHHMM(now, r.timezone), opens, closes);
  return {
    name: r.name,
    timezone: r.timezone,
    currency: r.currency.trim(),
    isDemo: r.is_demo,
    contentStatus: r.content_status,
    hours: { opens, closes },
    openNow,
    todayClosure,
    modes: { dineIn: r.dine_in_enabled, pickup: r.pickup_enabled, delivery: r.delivery_enabled },
    contact: { phone: r.phone, email: r.email, address: r.address },
  };
}
