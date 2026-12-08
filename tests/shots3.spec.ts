import { test, expect } from '@playwright/test';

// Review screenshots only (no assertions on looks): design v3 home, menu and cart, desktop and phone.
test.describe('screenshots design v3', () => {
  test('desktop', async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.addInitScript(() => window.localStorage.setItem('amber.cart.v1', JSON.stringify({ version: 1, mode: 'pickup', lines: [{ slug: 'burger', name: 'Veg burger', unitPaise: 24900, qty: 2, detail: 'v=;m=;n=' }] })));
    await page.goto('/');
    await expect(page.locator('canvas[data-hero][data-ready="1"]')).toBeVisible({ timeout: 20000 });
    await expect(page.locator('.fav img.dish-img')).toHaveCount(6, { timeout: 40000 });
    await page.waitForTimeout(1500);
    await page.screenshot({ type: 'jpeg', quality: 72, path: 'screenshots/16-v3-home.jpg' });
    await page.locator('.fav').scrollIntoViewIfNeeded();
    await page.waitForTimeout(900);
    await page.screenshot({ type: 'jpeg', quality: 72, path: 'screenshots/22-v3-fav.jpg' });
    await page.screenshot({ type: 'jpeg', quality: 60, path: 'screenshots/17-v3-home-full.jpg', fullPage: true });
    await page.goto('/menu');
    await expect(page.locator('.menu-grid img.dish-img')).toHaveCount(8, { timeout: 40000 });
    await page.waitForTimeout(1200);
    await page.screenshot({ type: 'jpeg', quality: 72, path: 'screenshots/18-v3-menu.jpg' });
    await page.goto('/cart');
    await page.screenshot({ type: 'jpeg', quality: 66, path: 'screenshots/19-v3-cart.jpg' });
  });
  test('phone', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto('/');
    await expect(page.locator('canvas[data-hero][data-ready="1"]')).toBeVisible({ timeout: 20000 });
    await page.waitForTimeout(1200);
    await page.screenshot({ type: 'jpeg', quality: 70, path: 'screenshots/20-v3-phone-home.jpg' });
    await page.screenshot({ type: 'jpeg', quality: 55, path: 'screenshots/21-v3-phone-full.jpg', fullPage: true });
  });
});
