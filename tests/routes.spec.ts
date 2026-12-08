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

test('skip link moves focus to main content', async ({ page }) => {
  await page.goto('/');
  await page.waitForLoadState('networkidle');
  await page.keyboard.press('Tab');
  await expect(page.getByRole('link', { name: 'Skip to content' })).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(page).toHaveURL(/#main$/);
});

test('footer landmark and per-route document title', async ({ page }) => {
  await page.goto('/menu');
  await expect(page.locator('footer')).toBeVisible();
  await expect(page).toHaveTitle(/Menu · Amber Bistro/);
  await page.goto('/about');
  await expect(page).toHaveTitle(/About · Amber Bistro/);
});

test('offline/error page P19 offers retry and home link', async ({ page }) => {
  await page.goto('/offline');
  await expect(page.getByRole('heading', { name: /Something went wrong/ })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Try again' })).toBeVisible();
  await expect(page.getByRole('link', { name: 'Home' })).toBeVisible();
});

for (const path of ['/', '/menu']) {
  test(`no horizontal overflow at 320px on ${path}`, async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 640 });
    await page.goto(path);
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    expect(overflow).toBeLessThanOrEqual(0);
  });
}
