import { test, expect } from '@playwright/test';
import { ROUTES } from '../src/routes';

// Replace route params with sample values so every route can be opened.
const sample = (p: string) => p.replace(':slug', 'pizza').replace(':publicRef', 'TEST').replace(':token', 'TEST').replace(':id', '1');

for (const def of ROUTES) {
  test(`${def.id} ${def.path} renders a heading without page errors`, async ({ page }) => {
    const errors: string[] = [];
    page.on('pageerror', e => errors.push(e.message));
    await page.goto(sample(def.path));
    await expect(page.locator('h1').first()).toBeVisible();
    expect(errors).toEqual([]);
  });
}

test('unknown path shows not-found page', async ({ page }) => {
  await page.goto('/no-such-page');
  await expect(page.getByRole('heading', { name: 'Page not found' })).toBeVisible();
});

test('header links navigate to their routes', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('navigation', { name: 'Main' }).getByRole('link', { name: 'Menu' }).click();
  await expect(page).toHaveURL(/\/menu$/);
  await expect(page.getByRole('heading', { name: 'Menu' })).toBeVisible();
});
