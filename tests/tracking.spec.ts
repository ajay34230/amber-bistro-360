import { test, expect, type Page } from '@playwright/test';

const REF = 'AB-TEST2345';
const view = (over: Record<string, unknown> = {}) => ({
  publicRef: REF, status: 'placed', paymentStatus: 'unpaid', mode: 'pickup', tableCode: null, pickupAt: null,
  subtotalPaise: 49800, feePaise: 0, taxPaise: 2490, totalPaise: 52290, contact: { name: 'Asha Rao', phoneLast4: '3210' },
  createdAt: '2026-12-07T06:30:00.000Z',
  lines: [{ slug: 'burger', name: 'Veg burger', detail: 'v=;m=;n=', qty: 2, unitPaise: 24900, linePaise: 49800 }],
  events: [{ type: 'placed', at: '2026-12-07T06:30:00.000Z' }], ...over,
});
const withToken = (page: Page) => page.addInitScript(([k, v]) => window.localStorage.setItem(k as string, v as string), [`amber.order.${REF}`, JSON.stringify({ token: 'tok123' })]);

test('shows status, payment, lines and totals; sends the token header', async ({ page }) => {
  await withToken(page);
  let header: string | undefined;
  await page.route(`**/api/v1/orders/${REF}`, route => { header = route.request().headers()['x-order-token']; route.fulfill({ json: view() }); });
  await page.goto(`/orders/${REF}`);
  await expect(page.getByRole('heading', { name: `Order ${REF}` })).toBeVisible();
  await expect(page.getByText('Status: Order received')).toBeVisible();
  await expect(page.getByText('Payment: unpaid')).toBeVisible();
  await expect(page.getByText('2 × Veg burger')).toBeVisible();
  await expect(page.getByText('Total: INR 522.90')).toBeVisible();
  expect(header).toBe('tok123');
});

test('token in the link fragment is accepted and remembered', async ({ page }) => {
  let header: string | undefined;
  await page.route(`**/api/v1/orders/${REF}`, route => { header = route.request().headers()['x-order-token']; route.fulfill({ json: view() }); });
  await page.goto(`/orders/${REF}#t=frag9`);
  await expect(page.getByText('Status: Order received')).toBeVisible();
  expect(header).toBe('frag9');
  expect(await page.evaluate(r => window.localStorage.getItem(`amber.order.${r}`), REF)).toContain('frag9');
});

test('without a token nothing is requested and the page explains', async ({ page }) => {
  let calls = 0;
  await page.route('**/api/v1/orders/**', route => { calls++; route.fulfill({ json: view() }); });
  await page.goto(`/orders/${REF}`);
  await expect(page.getByText(/cannot open this order on this device/i)).toBeVisible();
  expect(calls).toBe(0);
});

test('unknown order or wrong token shows one not-found message', async ({ page }) => {
  await withToken(page);
  await page.route(`**/api/v1/orders/${REF}`, route => route.fulfill({ status: 404, json: { error: { code: 'NOT_FOUND', message: 'Order not found' } } }));
  await page.goto(`/orders/${REF}`);
  await expect(page.getByText(/order was not found/i)).toBeVisible();
});

test('refresh button loads the newest status', async ({ page }) => {
  await withToken(page);
  let n = 0;
  await page.route(`**/api/v1/orders/${REF}`, route => route.fulfill({ json: n++ === 0 ? view() : view({ status: 'preparing', events: [{ type: 'placed', at: '2026-12-07T06:30:00.000Z' }, { type: 'preparing', at: '2026-12-07T06:35:00.000Z' }] }) }));
  await page.goto(`/orders/${REF}`);
  await expect(page.getByText('Status: Order received')).toBeVisible();
  await page.getByRole('button', { name: 'Refresh status' }).click();
  await expect(page.getByText('Status: Being prepared')).toBeVisible();
});

test('status refreshes by itself while the order is open', async ({ page }) => {
  await withToken(page);
  await page.clock.install();
  let n = 0;
  await page.route(`**/api/v1/orders/${REF}`, route => route.fulfill({ json: n++ === 0 ? view() : view({ status: 'ready' }) }));
  await page.goto(`/orders/${REF}`);
  await expect(page.getByText('Status: Order received')).toBeVisible();
  await page.clock.runFor(16_000);
  await expect(page.getByText('Status: Ready')).toBeVisible();
});

test('completed orders stop refreshing', async ({ page }) => {
  await withToken(page);
  await page.clock.install();
  let n = 0;
  await page.route(`**/api/v1/orders/${REF}`, route => { n++; route.fulfill({ json: view({ status: 'completed' }) }); });
  await page.goto(`/orders/${REF}`);
  await expect(page.getByText('Status: Completed')).toBeVisible();
  await page.clock.runFor(60_000);
  expect(n).toBe(1);
});

test('after checkout the confirmation links to the tracking page', async ({ page }) => {
  await page.addInitScript(() => window.localStorage.setItem('amber.cart.v1', JSON.stringify({ version: 1, mode: 'pickup', lines: [{ slug: 'burger', name: 'Veg burger', unitPaise: 24900, qty: 2, detail: 'v=;m=;n=' }] })));
  await page.route('**/api/v1/quotes', r => r.fulfill({ status: 201, json: { id: '11111111-1111-4111-8111-111111111111', mode: 'pickup', lines: [{ slug: 'burger', name: 'Veg burger', qty: 2, unitPaise: 24900, linePaise: 49800, detail: 'v=;m=;n=' }], subtotalPaise: 49800, feePaise: 0, taxPaise: 2490, totalPaise: 52290, expiresAt: '2099-01-01T00:00:00.000Z' } }));
  await page.route('**/api/v1/orders', r => r.fulfill({ status: 201, json: { ...view(), token: 'tok123' } }));
  await page.route(`**/api/v1/orders/${REF}`, r => r.fulfill({ json: view() }));
  await page.goto('/checkout');
  await page.getByLabel('Your name').fill('Asha Rao');
  await page.getByLabel('Mobile number').fill('9876543210');
  await page.getByRole('button', { name: 'Place order' }).click();
  await page.getByRole('link', { name: 'Track this order' }).click();
  await expect(page).toHaveURL(new RegExp(`/orders/${REF}$`));
  await expect(page.getByText('Status: Order received')).toBeVisible();
});
