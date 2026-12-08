import { test, expect } from '@playwright/test';

// Design v3: live WebGL hero with a 2D fallback, plus layout guards for the new home page.
test.describe('home hero v3', () => {
  test('runs a live 3D hero and keeps advancing frames', async ({ page }) => {
    await page.goto('/');
    const canvas = page.locator('canvas[data-hero]');
    await expect(canvas).toHaveAttribute('data-ready', '1', { timeout: 20000 });
    await expect(canvas).toHaveAttribute('data-motion', 'live');
    await expect(canvas).toHaveAttribute('aria-hidden', 'true');
    const frames = async () => Number(await canvas.getAttribute('data-frames'));
    const first = await frames();
    await expect.poll(frames, { timeout: 15000 }).toBeGreaterThan(first);
    await expect(page.getByRole('heading', { level: 1, name: /Amber Bistro/ })).toBeVisible();
  });

  test('reduced motion draws one static frame', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.goto('/');
    const canvas = page.locator('canvas[data-hero]');
    await expect(canvas).toHaveAttribute('data-ready', '1', { timeout: 20000 });
    await expect(canvas).toHaveAttribute('data-motion', 'static');
    const before = await canvas.getAttribute('data-frames');
    await page.waitForTimeout(600);
    expect(await canvas.getAttribute('data-frames')).toBe(before);
  });

  test('without WebGL the fallback shows and every action still works', async ({ page }) => {
    await page.addInitScript(() => {
      const orig = HTMLCanvasElement.prototype.getContext;
      HTMLCanvasElement.prototype.getContext = function (this: HTMLCanvasElement, type: string, ...rest: unknown[]) {
        if (type === 'webgl' || type === 'webgl2' || type === 'experimental-webgl') return null;
        return (orig as (...a: unknown[]) => unknown).call(this, type, ...rest);
      } as typeof orig;
    });
    const errors: string[] = [];
    page.on('pageerror', e => errors.push(e.message));
    await page.goto('/');
    await expect(page.locator('.hero-fallback')).toBeVisible();
    await expect(page.locator('canvas[data-hero]')).toHaveCount(0);
    await expect(page.getByRole('link', { name: 'See the dishes' })).toBeVisible();
    await page.getByRole('link', { name: 'Reserve a table' }).first().click();
    await expect(page).toHaveURL(/\/reserve/);
    expect(errors).toEqual([]);
  });

  test('lists favourites with prices and a 4-step ordering path', async ({ page }) => {
    await page.goto('/');
    const fav = page.getByRole('region', { name: "Tonight's favourites" });
    await expect(fav.getByRole('listitem')).toHaveCount(6);
    await expect(fav.getByText(/INR/).first()).toBeVisible();
    await expect(fav.getByRole('link', { name: 'See the full menu' })).toBeVisible();
    const steps = page.getByRole('list', { name: 'How ordering works' });
    await expect(steps.getByRole('listitem')).toHaveCount(4);
    await expect(page.getByRole('link', { name: 'Order without 3D' })).toHaveAttribute('href', /\/menu$/);
  });

  for (const [name, w, h] of [['desktop', 1440, 900], ['phone', 390, 844]] as const) {
    test(`no sideways scroll on ${name}`, async ({ page }) => {
      await page.setViewportSize({ width: w, height: h });
      await page.goto('/');
      await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
      for (const path of ['/', '/menu', '/cart', '/reserve']) {
        await page.goto(path);
        const over = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
        expect(over, `${path} overflows by ${over}px`).toBeLessThanOrEqual(0);
      }
    });
  }
});
