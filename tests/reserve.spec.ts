import { test, expect, type Page } from '@playwright/test';

const REF = 'RS-TEST2345';
const NOW = new Date('2026-12-07T06:30:00Z'); // 12:00 IST
const slot = (iso: string, tablesFree = 6) => ({ startsAt: iso, tablesFree });
const SLOTS = [slot('2026-12-07T07:00:00.000Z'), slot('2026-12-07T07:30:00.000Z', 0), slot('2026-12-07T08:00:00.000Z', 2)]; // 12:30, 1:00 (full), 1:30
const booking = (over: Record<string, unknown> = {}) => ({
  publicRef: REF, status: 'confirmed', partySize: 2, tableCode: 'T03', startsAt: '2026-12-07T07:00:00.000Z', endsAt: '2026-12-07T08:30:00.000Z', note: null,
  contact: { name: 'Asha Rao', phoneLast4: '3210' }, createdAt: '2026-12-07T06:30:00.000Z', ...over,
});

async function setup(page: Page, opts: { create?: (n: number) => { status: number; json?: unknown } | 'abort'; slots?: unknown[] } = {}) {
  await page.clock.setFixedTime(NOW);
  const seen = { avail: [] as string[], creates: [] as { body: any; key: string | undefined }[], actions: [] as { what: string; body: any }[] };
  await page.route('**/api/v1/reservations/availability*', route => {
    seen.avail.push(new URL(route.request().url()).search);
    route.fulfill({ json: { date: '2026-12-07', slots: opts.slots ?? SLOTS } });
  });
  await page.route('**/api/v1/reservations', route => {
    seen.creates.push({ body: route.request().postDataJSON(), key: route.request().headers()['idempotency-key'] });
    const r = opts.create ? opts.create(seen.creates.length) : { status: 201, json: { ...booking(), token: 'tok123' } };
    if (r === 'abort') return route.abort('failed');
    return route.fulfill({ status: r.status, json: r.json });
  });
  return seen;
}
const radio = (page: Page, t: string) => page.getByRole('radio', { name: new RegExp(`^${t}`, 'i') });
async function fill(page: Page) {
  await page.getByLabel('Your name').fill('Asha Rao');
  await page.getByLabel('Mobile number').fill('98765 43210');
}

test('shows times for the chosen date and party; full times are disabled and labelled', async ({ page }) => {
  const seen = await setup(page);
  await page.goto('/reserve');
  await expect(radio(page, '12:30 pm')).toBeEnabled();
  await expect(radio(page, '1:00 pm')).toBeDisabled();
  await expect(page.getByText('1:00 pm (full)')).toBeVisible();
  expect(seen.avail[0]).toContain('date=2026-12-07');
  expect(seen.avail[0]).toContain('party=2');
  await page.getByLabel('Party size').selectOption('4');
  await expect.poll(() => seen.avail.some(a => a.includes('party=4'))).toBe(true);
  await expect(page.getByLabel('Party size').locator('option')).toHaveCount(4);
  await expect(page.getByText(/larger groups/i)).toBeVisible();
});

test('book a table: sends time, party and contact with an idempotency key; shows the reference and a manage link', async ({ page }) => {
  const seen = await setup(page);
  await page.goto('/reserve');
  await radio(page, '12:30 pm').check();
  await fill(page);
  await page.getByRole('button', { name: 'Book table' }).click();
  await expect(page.getByRole('heading', { name: 'Table booked' })).toBeVisible();
  await expect(page.getByText(REF)).toBeVisible();
  expect(seen.creates[0].key).toMatch(/^[0-9a-f-]{36}$/);
  expect(seen.creates[0].body).toMatchObject({ startsAt: '2026-12-07T07:00:00.000Z', partySize: 2, contact: { name: 'Asha Rao', phone: '98765 43210' } });
  expect(await page.evaluate(r => window.localStorage.getItem(`amber.reservation.${r}`), REF)).toContain('tok123');
  await page.getByRole('link', { name: 'Manage this booking' }).click();
  await expect(page).toHaveURL(new RegExp(`/reserve\\?ref=${REF}`));
});

test('missing time or contact details are explained and nothing is sent', async ({ page }) => {
  const seen = await setup(page);
  await page.goto('/reserve');
  await page.getByRole('button', { name: 'Book table' }).click();
  await expect(page.getByText('Pick a time')).toBeVisible();
  await expect(page.getByText('Enter your name')).toBeVisible();
  await expect(page.getByText('Enter a valid 10-digit mobile number')).toBeVisible();
  expect(seen.creates).toHaveLength(0);
});

test('the time was taken meanwhile: message shown, times reloaded, no confirmation', async ({ page }) => {
  const seen = await setup(page, { create: () => ({ status: 409, json: { error: { code: 'SLOT_UNAVAILABLE', message: 'No table is free at that time. Pick another time.' } } }) });
  await page.goto('/reserve');
  await radio(page, '12:30 pm').check();
  await fill(page);
  await page.getByRole('button', { name: 'Book table' }).click();
  await expect(page.getByRole('alert').filter({ hasText: 'No table is free at that time' })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Table booked' })).toHaveCount(0);
  await expect.poll(() => seen.avail.length).toBeGreaterThan(1);
});

test('network failure then retry reuses the idempotency key', async ({ page }) => {
  const seen = await setup(page, { create: n => (n === 1 ? 'abort' : { status: 201, json: { ...booking(), token: 'tok123' } }) });
  await page.goto('/reserve');
  await radio(page, '12:30 pm').check();
  await fill(page);
  await page.getByRole('button', { name: 'Book table' }).click();
  await expect(page.getByText(/could not reach the server/i)).toBeVisible();
  await page.getByRole('button', { name: 'Book table' }).click();
  await expect(page.getByRole('heading', { name: 'Table booked' })).toBeVisible();
  expect(seen.creates[1].key).toBe(seen.creates[0].key);
});

test('a table preference from the 3D room is carried into the note, with a plain explanation', async ({ page }) => {
  const seen = await setup(page);
  await page.goto('/reserve?table=T03');
  await expect(page.getByText(/asked about T03/i)).toBeVisible();
  await radio(page, '12:30 pm').check();
  await fill(page);
  await page.getByRole('button', { name: 'Book table' }).click();
  await expect(page.getByRole('heading', { name: 'Table booked' })).toBeVisible();
  expect(seen.creates[0].body.note).toContain('T03');
});

async function manage(page: Page, state: { read: () => unknown; onAction?: (what: string, body: any) => { status: number; json: unknown } }) {
  await page.addInitScript(r => window.localStorage.setItem(`amber.reservation.${r}`, JSON.stringify({ token: 'tok123' })), REF);
  const seen = await setup(page);
  await page.route(`**/api/v1/reservations/${REF}`, route => route.fulfill({ json: state.read() }));
  await page.route(`**/api/v1/reservations/${REF}/*`, route => {
    const what = route.request().url().split('/').pop() as string;
    const body = route.request().postDataJSON();
    seen.actions.push({ what, body });
    const r = state.onAction?.(what, body) ?? { status: 200, json: {} };
    route.fulfill({ status: r.status, json: r.json });
  });
  return seen;
}

test('manage: shows the booking; cancelling asks first, then confirms', async ({ page }) => {
  let cur = booking();
  const seen = await manage(page, { read: () => cur, onAction: what => { if (what === 'cancel') cur = booking({ status: 'cancelled' }); return { status: 200, json: { publicRef: REF, status: 'cancelled' } }; } });
  await page.goto(`/reserve?ref=${REF}`);
  await expect(page.getByRole('heading', { name: `Booking ${REF}` })).toBeVisible();
  await expect(page.getByText('Status: Confirmed')).toBeVisible();
  await expect(page.getByText(/Table T03/)).toBeVisible();
  await page.getByRole('button', { name: 'Cancel booking' }).click();
  expect(seen.actions).toHaveLength(0);
  await page.getByRole('button', { name: 'Yes, cancel booking' }).click();
  await expect(page.getByText('Status: Cancelled')).toBeVisible();
  expect(seen.actions[0].what).toBe('cancel');
  await expect(page.getByRole('button', { name: 'Cancel booking' })).toHaveCount(0);
});

test('manage: cancelling too late shows the policy and keeps the booking', async ({ page }) => {
  await manage(page, { read: () => booking(), onAction: () => ({ status: 409, json: { error: { code: 'TOO_LATE', message: 'Cancel at least 60 minutes before the booking, or call us' } } }) });
  await page.goto(`/reserve?ref=${REF}`);
  await page.getByRole('button', { name: 'Cancel booking' }).click();
  await page.getByRole('button', { name: 'Yes, cancel booking' }).click();
  await expect(page.getByRole('alert').filter({ hasText: 'Cancel at least 60 minutes' })).toBeVisible();
  await expect(page.getByText('Status: Confirmed')).toBeVisible();
});

test('manage: change the time; a failed change keeps the original and says so', async ({ page }) => {
  let cur = booking();
  let fail = true;
  const seen = await manage(page, {
    read: () => cur,
    onAction: (what, body) => {
      if (what !== 'modify') return { status: 200, json: {} };
      if (fail) return { status: 409, json: { error: { code: 'SLOT_UNAVAILABLE', message: 'No table is free at that time. Your original booking is unchanged.' } } };
      cur = booking({ startsAt: body.startsAt, endsAt: '2026-12-07T09:30:00.000Z' });
      return { status: 200, json: cur };
    },
  });
  await page.goto(`/reserve?ref=${REF}`);
  await page.getByRole('button', { name: 'Change time or party' }).click();
  await radio(page, '1:30 pm').check();
  await page.getByRole('button', { name: 'Move booking' }).click();
  await expect(page.getByRole('alert').filter({ hasText: 'original booking is unchanged' })).toBeVisible();
  await expect(page.getByText(/12:30 pm/).first()).toBeVisible();
  fail = false;
  await page.getByRole('button', { name: 'Move booking' }).click();
  await expect(page.getByText(/1:30 pm/).first()).toBeVisible();
  expect(seen.actions.filter(a => a.what === 'modify')[1].body).toMatchObject({ startsAt: '2026-12-07T08:00:00.000Z', partySize: 2 });
});

test('manage without a saved token explains and sends nothing', async ({ page }) => {
  const seen = await setup(page);
  let reads = 0;
  await page.route(`**/api/v1/reservations/${REF}`, route => { reads++; route.fulfill({ json: booking() }); });
  await page.goto(`/reserve?ref=${REF}`);
  await expect(page.getByText(/cannot open this booking on this device/i)).toBeVisible();
  expect(reads).toBe(0);
  expect(seen.avail).toHaveLength(0);
});
