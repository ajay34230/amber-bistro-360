import { test, expect, type Page } from '@playwright/test';

// Menu API mocked per test; server-side pricing is covered in later phases (D12).
const payload = {
  categories: [{ slug: 'mains', name: 'Mains', items: [
    { slug: 'dosa', name: 'Masala dosa', description: 'Crisp dosa, potato masala, chutney.', pricePaise: 18000, veg: true, soldOut: false, orderable: true,
      imageRef: null, nutritionText: null, allergenText: null,
      variants: [{ name: 'Regular', pricePaise: 0 }, { name: 'Large', pricePaise: 5000 }],
      modifierGroups: [{ name: 'Extra chutney', minSelect: 0, maxSelect: 2, options: [{ name: 'Coconut', pricePaise: 2000 }, { name: 'Mint', pricePaise: 2000 }] }] },
    { slug: 'paneer', name: 'Paneer tikka bowl', description: 'Grilled paneer.', pricePaise: 27900, veg: true, soldOut: true, orderable: false,
      imageRef: null, nutritionText: null, allergenText: null, variants: [], modifierGroups: [] },
  ] }],
};

async function mock(page: Page) {
  await page.route('**/api/v1/menu', route => route.fulfill({ status: 200, json: payload }));
}

test('required variant blocks add and lists the error', async ({ page }) => {
  await mock(page);
  await page.goto('/menu/dosa');
  await page.getByRole('button', { name: 'Add to cart' }).click();
  await expect(page.getByRole('alert')).toContainText('Choose one size or variant.');
  await expect(page.getByText('Cart: 0 items')).toBeVisible();
});

test('valid choices add the line with the computed price and update the cart count', async ({ page }) => {
  await mock(page);
  await page.goto('/menu/dosa');
  await page.getByLabel(/Large/).check();
  await page.getByLabel('Coconut').check();
  await expect(page.getByText('Total for this selection: INR 250.00')).toBeVisible();
  await page.getByRole('button', { name: 'Add to cart' }).click();
  await expect(page.getByRole('status')).toContainText('Added 1 × Masala dosa to your cart.');
  await expect(page.getByText('Cart: 1 items')).toBeVisible();
});

test('sold-out item cannot be added', async ({ page }) => {
  await mock(page);
  await page.goto('/menu/paneer');
  await expect(page.getByText('Sold out right now. You cannot add this item.')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Add to cart' })).toBeDisabled();
});

test('allergen panel makes no guarantee', async ({ page }) => {
  await mock(page);
  await page.goto('/menu/dosa');
  await expect(page.getByText('cannot guarantee that any dish is free from allergens')).toBeVisible();
});

test('unknown item slug shows not-found page', async ({ page }) => {
  await mock(page);
  await page.goto('/menu/does-not-exist');
  await expect(page.getByRole('heading', { name: 'Item not found' })).toBeVisible();
});
