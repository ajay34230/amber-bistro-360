import { test, expect, type Page } from '@playwright/test';

const payload = {
  categories: [{ slug: 'mains', name: 'Mains', items: [
    { slug: 'dosa', name: 'Masala dosa', description: 'Crisp dosa.', pricePaise: 18000, veg: true, soldOut: false, orderable: true, imageRef: null,
      nutritionText: null, allergenText: null,
      variants: [{ name: 'Regular', pricePaise: 0 }, { name: 'Large', pricePaise: 5000 }],
      modifierGroups: [{ name: 'Extra chutney', minSelect: 0, maxSelect: 2, options: [{ name: 'Coconut', pricePaise: 2000 }] }] },
  ] }],
};
const STORAGE = 'amber.cart.v1';

async function mock(page: Page) {
  await page.route('**/api/v1/menu', route => route.fulfill({ status: 200, json: payload }));
}

test('add twice from the same item merges into one line (duplicate prevention)', async ({ page }) => {
  await page.goto('/menu');
  await page.getByRole('button', { name: 'Add Veg burger' }).click();
  await page.getByRole('button', { name: 'Add Veg burger' }).click();
  await page.goto('/cart');
  await expect(page.getByText('Quantity 2')).toBeVisible();
  await expect(page.getByRole('listitem').filter({ hasText: 'Veg burger' })).toHaveCount(1);
  await expect(page.getByText('Items: 2')).toBeVisible();
});

test('quantity and remove update totals and count', async ({ page }) => {
  await page.goto('/menu');
  await page.getByRole('button', { name: 'Add Veg burger' }).click();
  await page.goto('/cart');
  await page.getByRole('button', { name: 'Increase Veg burger' }).click();
  await expect(page.getByText('Subtotal: INR 498.00')).toBeVisible();
  await page.getByRole('button', { name: 'Remove Veg burger' }).click();
  await expect(page.getByRole('heading', { name: 'Your cart is empty' })).toBeVisible();
  await expect(page.getByText('Cart: 0 items')).toBeVisible();
});

test('cart survives reload and keeps the chosen mode', async ({ page }) => {
  await page.goto('/menu');
  await page.getByRole('button', { name: 'Add Margherita pizza' }).click();
  await page.goto('/cart');
  await page.getByLabel('Dine-in').check();
  await page.reload();
  await expect(page.getByText('Cart: 1 items')).toBeVisible();
  await expect(page.getByLabel('Dine-in')).toBeChecked();
});

test('different configurations of the same dish are independent lines', async ({ page }) => {
  await mock(page);
  await page.goto('/menu/dosa');
  await page.getByRole('button', { name: 'Add to cart' }).click().catch(() => undefined);
  await page.getByLabel(/Regular/).check();
  await page.getByRole('button', { name: 'Add to cart' }).click();
  await page.getByLabel(/Large/).check();
  await page.getByLabel('Coconut').check();
  await page.getByRole('button', { name: 'Add to cart' }).click();
  await page.goto('/cart');
  await expect(page.getByRole('listitem').filter({ hasText: 'Masala dosa' })).toHaveCount(2);
  await expect(page.getByText('Cart: 2 items').first()).toBeVisible();
});

test('kitchen note is never written to storage', async ({ page }) => {
  await mock(page);
  await page.goto('/menu/dosa');
  await page.getByLabel(/Regular/).check();
  await page.getByLabel('Note for the kitchen (optional)').fill('my phone 9876500000 call me');
  await page.getByRole('button', { name: 'Add to cart' }).click();
  await expect(page.getByText('Cart: 1 items')).toBeVisible();
  const stored = await page.evaluate(k => window.localStorage.getItem(k), STORAGE);
  expect(stored).not.toBeNull();
  expect(stored).not.toContain('9876500000');
  expect(stored).not.toContain('call me');
});

test('unreadable stored cart is discarded with a notice', async ({ page }) => {
  await page.addInitScript(() => window.localStorage.setItem('amber.cart.v1', '{bad json'));
  await page.goto('/cart');
  await expect(page.getByRole('status')).toContainText('could not be read and was cleared');
  await expect(page.getByRole('heading', { name: 'Your cart is empty' })).toBeVisible();
});

test('stored cart from another schema version is rejected', async ({ page }) => {
  await page.addInitScript(() => window.localStorage.setItem('amber.cart.v1', JSON.stringify({ version: 99, mode: 'pickup', lines: [] })));
  await page.goto('/cart');
  await expect(page.getByRole('status')).toContainText('could not be read');
});

test('clear cart needs confirmation', async ({ page }) => {
  await page.goto('/menu');
  await page.getByRole('button', { name: 'Add Veg burger' }).click();
  await page.goto('/cart');
  await page.getByRole('button', { name: 'Clear cart' }).click();
  await expect(page.getByRole('dialog', { name: 'Clear cart?' })).toBeVisible();
  await page.getByRole('button', { name: 'Keep items' }).click();
  await expect(page.getByText('Quantity 1')).toBeVisible();
  await page.getByRole('button', { name: 'Clear cart' }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Clear cart' }).click();
  await expect(page.getByRole('heading', { name: 'Your cart is empty' })).toBeVisible();
});
