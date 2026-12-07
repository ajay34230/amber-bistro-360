import { test, expect } from '@playwright/test';

test('explore route shows one canvas and the home and menu routes show none', async ({ page }) => {
  await page.goto('/');
  await expect(page.locator('canvas')).toHaveCount(0);
  await page.goto('/menu');
  await expect(page.locator('canvas')).toHaveCount(0);
  await page.goto('/explore');
  await expect(page.locator('[data-scene="running"]')).toHaveCount(1);
  await expect(page.locator('canvas')).toHaveCount(1);
});

test('leaving explore removes the canvas (cleanup), and returning creates exactly one', async ({ page }) => {
  await page.goto('/explore');
  await expect(page.locator('canvas')).toHaveCount(1);
  await page.getByRole('navigation', { name: 'Main' }).getByRole('link', { name: 'Menu' }).click();
  await expect(page).toHaveURL(/\/menu$/);
  await expect(page.locator('canvas')).toHaveCount(0);
  await page.getByRole('navigation', { name: 'Main' }).getByRole('link', { name: 'Virtual tour' }).click();
  await expect(page.locator('[data-scene="running"]')).toHaveCount(1);
  await expect(page.locator('canvas')).toHaveCount(1);
});

test('without WebGL the explore page offers the standard menu and the menu still works', async ({ page }) => {
  await page.addInitScript(() => {
    const orig = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function (type: string, ...rest: unknown[]) {
      if (type === 'webgl' || type === 'webgl2' || type === 'experimental-webgl') return null;
      return (orig as (...a: unknown[]) => unknown).call(this, type, ...rest) as never;
    } as typeof orig;
  });
  await page.goto('/explore');
  await expect(page.getByRole('heading', { name: '3D view is not available' })).toBeVisible();
  await expect(page.locator('canvas')).toHaveCount(0);
  await page.getByRole('link', { name: 'Open the standard menu' }).click();
  await expect(page).toHaveURL(/\/menu$/);
  await expect(page.getByRole('button', { name: 'Add Veg burger' })).toBeVisible();
});
