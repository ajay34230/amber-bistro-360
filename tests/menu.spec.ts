import { test, expect, type Page } from '@playwright/test';

// The menu API is mocked per test so results are deterministic. Real API behaviour is covered in tests/integration/menu.spec.ts.
const item = (slug: string, name: string, description: string, pricePaise: number, category: string, soldOut = false) => ({
  slug, name, description, pricePaise, veg: true, orderable: !soldOut, soldOut, nutritionText: null, allergenText: null,
  imageRef: null, variants: [], modifierGroups: [], category,
});
const PAYLOAD = {
  categories: [
    { slug: 'mains', name: 'Mains', items: [
      item('dosa', 'Masala dosa', 'Crisp dosa, potato masala, chutney.', 18000, 'Mains'),
      item('paneer', 'Paneer tikka bowl', 'Grilled paneer, onion, capsicum.', 27900, 'Mains', true),
      item('biryani', 'Veg biryani', 'Basmati rice, vegetables, herbs.', 32000, 'Mains'),
    ] },
    { slug: 'desserts', name: 'Desserts', items: [
      item('cake', 'Chocolate cake slice', 'Layered cake, icing.', 15000, 'Desserts'),
    ] },
  ],
};

async function mockMenu(page: Page) {
  await page.route('**/api/v1/menu', route => route.fulfill({ status: 200, json: PAYLOAD }));
}

test.describe('D09 standard menu', () => {
  test('direct URL with search applies the query and shows the count', async ({ page }) => {
    await mockMenu(page);
    await page.goto('/menu?q=dosa');
    await expect(page.getByRole('button', { name: 'Add Masala dosa' })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Add Veg biryani' })).toHaveCount(0);
    await expect(page.getByText('1 dish found')).toBeVisible();
  });

  test('search also matches descriptions and is case-insensitive', async ({ page }) => {
    await mockMenu(page);
    await page.goto('/menu');
    await page.getByLabel('Search dishes').fill('BASMATI');
    await expect(page.getByText('1 dish found')).toBeVisible();
    await expect(page.getByRole('button', { name: 'Add Veg biryani' })).toBeVisible();
  });

  test('category chip filters by category and is keyboard reachable', async ({ page }) => {
    await mockMenu(page);
    await page.goto('/menu');
    await page.getByRole('button', { name: 'Desserts' }).focus();
    await page.keyboard.press('Enter');
    await expect(page).toHaveURL(/cat=Desserts/);
    await expect(page.getByRole('button', { name: 'Add Chocolate cake slice' })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Add Masala dosa' })).toHaveCount(0);
    await expect(page.getByRole('button', { name: 'Desserts' })).toHaveAttribute('aria-pressed', 'true');
  });

  test('sold-out item shows no add button and cannot be added', async ({ page }) => {
    await mockMenu(page);
    await page.goto('/menu');
    await expect(page.getByRole('button', { name: 'Add Paneer tikka bowl' })).toHaveCount(0);
    await expect(page.getByText('Sold out')).toBeVisible();
  });

  test('price sort from URL orders high to low', async ({ page }) => {
    await mockMenu(page);
    await page.goto('/menu?sort=price-desc');
    await expect(page.getByRole('button', { name: 'Add Veg biryani' })).toBeVisible();
    const names = await page.locator('.menu-grid li strong').allTextContents();
    expect(names[0]).toBe('Veg biryani');
    expect(names[names.length - 1]).toBe('Chocolate cake slice');
  });

  test('no matches shows empty state and reset restores the list', async ({ page }) => {
    await mockMenu(page);
    await page.goto('/menu?q=zzzz');
    await expect(page.getByRole('heading', { name: 'No dishes match' })).toBeVisible();
    await page.getByRole('button', { name: 'Show all dishes' }).click();
    await expect(page.getByRole('button', { name: 'Add Masala dosa' })).toBeVisible();
    await expect(page).toHaveURL(/\/menu$/);
  });

  test('offline API falls back to the demo menu with a notice', async ({ page }) => {
    await page.route('**/api/v1/menu', route => route.abort());
    await page.goto('/menu');
    await expect(page.getByText('Live menu unavailable')).toBeVisible();
    await expect(page.getByRole('button', { name: 'Add Veg burger' })).toBeVisible();
  });
});
