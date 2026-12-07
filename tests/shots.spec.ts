import { test, expect } from '@playwright/test';

// Not an assertion test: captures what the pages look like so a person can review them. Output goes to screenshots/ (CI artifact).
test.describe('screenshots', () => {
  test.use({ viewport: { width: 1280, height: 800 } });

  test('home, menu, cart', async ({ page }) => {
    await page.goto('/');
    await page.screenshot({ path: 'screenshots/01-home.png' });
    await page.goto('/menu');
    await expect(page.getByRole('button', { name: 'Add Veg burger' })).toBeVisible();
    await page.getByRole('button', { name: 'Add Veg burger' }).click();
    await page.screenshot({ path: 'screenshots/02-menu.png', fullPage: true });
    await page.goto('/cart');
    await page.screenshot({ path: 'screenshots/03-cart.png' });
  });

  test('3D room: entrance, table T05 view, seated view, table card', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.goto('/explore');
    const canvas = page.locator('canvas');
    await expect(canvas).toHaveCount(1);
    await expect.poll(async () => Number(await canvas.getAttribute('data-triangles') ?? 0)).toBeGreaterThan(20);
    await page.waitForTimeout(500);
    await page.screenshot({ path: 'screenshots/04-explore-entrance.png', fullPage: true });
    await canvas.screenshot({ path: 'screenshots/05-room-entrance.png' });
    await page.getByRole('button', { name: 'Go to Table T05' }).click();
    await page.waitForTimeout(500);
    await canvas.screenshot({ path: 'screenshots/06-room-table-T05.png' });
    await page.getByRole('button', { name: 'Go to Counter' }).click();
    await page.waitForTimeout(500);
    await canvas.screenshot({ path: 'screenshots/07-room-counter.png' });
    await page.getByRole('button', { name: 'Table T02 details' }).click();
    await page.getByRole('button', { name: 'Explore seat' }).click();
    await page.waitForTimeout(500);
    await canvas.screenshot({ path: 'screenshots/08-room-seated-T02.png' });
    await page.screenshot({ path: 'screenshots/09-explore-with-card.png', fullPage: true });
  });
});
