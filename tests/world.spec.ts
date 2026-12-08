import { test, expect } from '@playwright/test';

const attr = (page: import('@playwright/test').Page, n: string) => page.locator('canvas').getAttribute(n);

test.describe('expanded restaurant (wings, machines, world)', () => {
  for (const [label, node] of [['Sky lounge', 'M-L3'], ['Garden terrace', 'M-R3'], ['Dish projector', 'B-L3'], ['Menu projector', 'B-R3']] as const) {
    test(`can travel to ${label}`, async ({ page }) => {
      await page.goto('/explore');
      await page.getByRole('button', { name: `Go to ${label}` }).click();
      await expect.poll(() => attr(page, 'data-node'), { timeout: 30000 }).toBe(node);
      await expect.poll(() => attr(page, 'data-moving'), { timeout: 30000 }).toBe('false');
    });
  }

  test('map has wing and projector buttons', async ({ page }) => {
    await page.goto('/explore');
    for (const n of ['Lounge', 'Terrace', 'Dish projector', 'Menu projector']) await expect(page.getByRole('button', { name: `Map: ${n}` })).toBeVisible();
  });

  test('ambient animation runs only when requested', async ({ page }) => {
    await page.goto('/explore');
    await expect(page.locator('canvas')).toHaveCount(1);
    await page.waitForTimeout(800);
    expect(Number(await attr(page, 'data-ambient-frames') ?? 0)).toBe(0);
    await page.goto('/explore?ambient=1');
    await expect.poll(async () => Number(await attr(page, 'data-ambient-frames') ?? 0), { timeout: 20000 }).toBeGreaterThan(3);
  });

  test('reduced motion keeps the world still', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.goto('/explore?ambient=1');
    await expect(page.locator('canvas')).toHaveCount(1);
    await page.waitForTimeout(800);
    expect(Number(await attr(page, 'data-ambient-frames') ?? 0)).toBe(0);
  });
});
