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
