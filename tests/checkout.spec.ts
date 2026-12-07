import { test, expect, type Page, type Request } from '@playwright/test';

const CART = {
  version: 1, mode: 'pickup',
  lines: [{ slug: 'burger', name: 'Veg burger', unitPaise: 24900, qty: 2, detail: 'v=;m=;n=' }],
};
const quote = (over: Record<string, unknown> = {}) => ({
  id: '11111111-1111-4111-8111-111111111111', mode: 'pickup',
  lines: [{ slug: 'burger', name: 'Veg burger', qty: 2, unitPaise: 24900, linePaise: 49800, detail: 'v=;m=;n=' }],
  subtotalPaise: 49800, feePaise: 0, taxPaise: 2490, totalPaise: 52290, coupon: null,
  expiresAt: '2099-01-01T00:00:00.000Z', pricingHash: 'h', ...over,
});
const order = (over: Record<string, unknown> = {}) => ({
  publicRef: 'AB-TEST2345', status: 'placed', paymentStatus: 'unpaid', mode: 'pickup', tableCode: null, pickupAt: null,
  subtotalPaise: 49800, feePaise: 0, taxPaise: 2490, totalPaise: 52290, contact: { name: 'Asha Rao', phoneLast4: '3210' },
  createdAt: '2026-12-07T06:30:00.000Z', token: 'tok123', ...over,
});

async function seed(page: Page, cart: unknown = CART) {
  await page.addInitScript(([k, v]) => { if (!window.localStorage.getItem(k as string)) window.localStorage.setItem(k as string, v as string); }, ['amber.cart.v1', JSON.stringify(cart)]);
}
async function mockApi(page: Page, opts: { orders?: (req: Request, n: number) => { status: number; json?: unknown } | 'abort' } = {}) {
  const seen = { quotes: [] as unknown[], orders: [] as { body: any; key: string | undefined }[] };
  await page.route('**/api/v1/quotes', route => {
    seen.quotes.push(route.request().postDataJSON());
    route.fulfill({ status: 201, json: quote() });
  });
  await page.route('**/api/v1/orders', route => {
    const req = route.request();
    seen.orders.push({ body: req.postDataJSON(), key: req.headers()['idempotency-key'] });
    const r = opts.orders ? opts.orders(req, seen.orders.length) : { status: 201, json: order() };
    if (r === 'abort') return route.abort('failed');
    return route.fulfill({ status: r.status, json: r.json });
  });
  return seen;
}
async function fillContact(page: Page) {
  await page.getByLabel('Your name').fill('Asha Rao');
  await page.getByLabel('Mobile number').fill('98765 43210');
}

test('cart links to checkout and the link works', async ({ page }) => {
  await seed(page); await mockApi(page);
  await page.goto('/cart');
  await page.getByRole('link', { name: 'Proceed to checkout' }).click();
  await expect(page).toHaveURL(/\/checkout$/);
  await expect(page.getByRole('heading', { name: 'Checkout' })).toBeVisible();
});

test('empty cart shows an empty state and no form', async ({ page }) => {
  await mockApi(page);
  await page.goto('/checkout');
  await expect(page.getByRole('heading', { name: 'Your cart is empty' })).toBeVisible();
  await expect(page.getByRole('button', { name: /Place order/ })).toHaveCount(0);
});

test('quote request carries choices only; totals shown come from the server quote', async ({ page }) => {
  await seed(page); const seen = await mockApi(page);
  await page.goto('/checkout');
  await expect(page.getByText('Total: INR 522.90')).toBeVisible();
  expect(seen.quotes[0]).toEqual({ mode: 'pickup', lines: [{ slug: 'burger', variant: null, mods: {}, qty: 2 }] });
});

test('place order: sends quote id, contact and an idempotency key; shows the reference; clears the cart', async ({ page }) => {
  await seed(page); const seen = await mockApi(page);
  await page.goto('/checkout');
  await fillContact(page);
  await page.getByLabel('Note for the kitchen (optional)').fill('Less spicy');
  await page.getByRole('button', { name: 'Place order' }).click();
  await expect(page.getByRole('heading', { name: 'Order placed' })).toBeVisible();
  await expect(page.getByText('AB-TEST2345')).toBeVisible();
  await expect(page.getByText(/Payment: unpaid/)).toBeVisible();
  expect(seen.orders).toHaveLength(1);
  expect(seen.orders[0].key).toMatch(/^[0-9a-f-]{36}$/);
  expect(seen.orders[0].body).toMatchObject({ quoteId: '11111111-1111-4111-8111-111111111111', contact: { name: 'Asha Rao', phone: '98765 43210' }, note: 'Less spicy', mode: 'pickup' });
  expect(await page.evaluate(() => JSON.parse(window.localStorage.getItem('amber.cart.v1') ?? '{"lines":[1]}').lines.length)).toBe(0);
  await expect(page.getByText('Cart: 0 items')).toBeVisible();
});

test('invalid fields are explained next to the field and nothing is sent', async ({ page }) => {
  await seed(page); const seen = await mockApi(page);
  await page.goto('/checkout');
  await page.getByLabel('Mobile number').fill('12345');
  await page.getByRole('button', { name: 'Place order' }).click();
  await expect(page.getByText('Enter your name')).toBeVisible();
  await expect(page.getByText('Enter a valid 10-digit mobile number')).toBeVisible();
  await expect(page.getByLabel('Your name')).toHaveAttribute('aria-invalid', 'true');
  expect(seen.orders).toHaveLength(0);
});

test('dine-in asks for a table code; pickup offers a time list that starts with as soon as possible', async ({ page }) => {
  await seed(page); await mockApi(page);
  await page.goto('/checkout');
  await expect(page.getByLabel('Pickup time')).toBeVisible();
  await expect(page.getByLabel('Pickup time').locator('option').first()).toHaveText('As soon as possible');
  await expect(page.getByLabel('Table code')).toHaveCount(0);

  await seed(page, { ...CART, mode: 'dine-in' });
  await page.evaluate(() => window.localStorage.setItem('amber.cart.v1', JSON.stringify({ version: 1, mode: 'dine-in', lines: [{ slug: 'burger', name: 'Veg burger', unitPaise: 24900, qty: 2, detail: 'v=;m=;n=' }] })));
  await page.reload();
  await expect(page.getByLabel('Table code')).toBeVisible();
  await expect(page.getByLabel('Pickup time')).toHaveCount(0);
  await fillContact(page);
  await page.getByRole('button', { name: 'Place order' }).click();
  await expect(page.getByText('Enter a table code such as T02')).toBeVisible();
});

test('price changed: shows what happened, fetches a fresh quote, does not confirm', async ({ page }) => {
  await seed(page);
  const seen = await mockApi(page, { orders: () => ({ status: 409, json: { error: { code: 'QUOTE_CHANGED', message: 'Prices changed' } } }) });
  await page.goto('/checkout');
  await fillContact(page);
  await page.getByRole('button', { name: 'Place order' }).click();
  await expect(page.getByRole('status').filter({ hasText: 'Prices changed' })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Order placed' })).toHaveCount(0);
  await expect.poll(() => seen.quotes.length).toBe(2);
});

test('slot full: error is shown on the pickup time field', async ({ page }) => {
  await seed(page);
  await page.clock.setFixedTime(new Date('2026-12-07T06:30:00Z')); // 12:00 IST: slots exist whatever time CI runs
  await mockApi(page, { orders: () => ({ status: 409, json: { error: { code: 'SLOT_FULL', message: 'That pickup time is full. Pick another time.' } } }) });
  await page.goto('/checkout');
  await fillContact(page);
  await page.getByLabel('Pickup time').selectOption({ index: 1 });
  await page.getByRole('button', { name: 'Place order' }).click();
  await expect(page.getByText('That pickup time is full. Pick another time.')).toBeVisible();
  await expect(page.getByLabel('Pickup time')).toHaveAttribute('aria-invalid', 'true');
});

test('network failure then retry reuses the same idempotency key', async ({ page }) => {
  await seed(page);
  const seen = await mockApi(page, { orders: (_r, n) => (n === 1 ? 'abort' : { status: 201, json: order() }) });
  await page.goto('/checkout');
  await fillContact(page);
  await page.getByRole('button', { name: 'Place order' }).click();
  await expect(page.getByText(/could not reach the server/i)).toBeVisible();
  await page.getByRole('button', { name: 'Place order' }).click();
  await expect(page.getByRole('heading', { name: 'Order placed' })).toBeVisible();
  expect(seen.orders).toHaveLength(2);
  expect(seen.orders[1].key).toBe(seen.orders[0].key);
});

test('double click sends one request while the first is in flight', async ({ page }) => {
  await seed(page);
  const seen = await mockApi(page);
  await page.goto('/checkout');
  await fillContact(page);
  await page.getByRole('button', { name: 'Place order' }).dblclick();
  await expect(page.getByRole('heading', { name: 'Order placed' })).toBeVisible();
  expect(seen.orders).toHaveLength(1);
});
