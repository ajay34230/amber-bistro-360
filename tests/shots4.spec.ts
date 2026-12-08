import { test, expect } from '@playwright/test';

// Review screenshots only: the expanded tour (entrance, lounge, terrace, dish projector).
test('tour screenshots', async ({ page }) => {
  test.setTimeout(300000);
  await page.setViewportSize({ width: 1280, height: 760 });
  await page.goto('/explore?ambient=1');
  const canvas = page.locator('canvas');
  await expect.poll(async () => Number(await canvas.getAttribute('data-triangles') ?? 0), { timeout: 30000 }).toBeGreaterThan(20);
  await page.waitForTimeout(1200);
  await page.screenshot({ type: 'jpeg', quality: 70, path: 'screenshots/23-tour-entrance.jpg' });
  for (const [label, file] of [['Sky lounge', '24-tour-lounge'], ['Garden terrace', '25-tour-terrace'], ['Dish projector', '26-tour-dish']] as const) {
    await page.getByRole('button', { name: `Go to ${label}` }).click();
    await expect.poll(() => canvas.getAttribute('data-moving'), { timeout: 120000 }).toBe('false');
    await page.waitForTimeout(1200);
    await page.screenshot({ type: 'jpeg', quality: 70, path: `screenshots/${file}.jpg` });
  }
});

test('phone screenshots', async ({ page }) => {
  test.setTimeout(240000);
  await page.setViewportSize({ width: 411, height: 880 });
  await page.goto('/explore');
  await expect.poll(async () => Number(await page.locator('canvas').getAttribute('data-triangles') ?? 0), { timeout: 60000 }).toBeGreaterThan(20);
  await page.waitForTimeout(1500);
  await page.screenshot({ type: 'jpeg', quality: 70, path: 'screenshots/27-phone-tour.jpg' });
  await page.screenshot({ type: 'jpeg', quality: 55, path: 'screenshots/28-phone-tour-full.jpg', fullPage: true });
  await page.goto('/menu');
  await expect(page.locator('.menu-grid img.dish-img')).toHaveCount(8, { timeout: 90000 });
  await page.screenshot({ type: 'jpeg', quality: 60, path: 'screenshots/29-phone-menu.jpg', fullPage: true });
});
