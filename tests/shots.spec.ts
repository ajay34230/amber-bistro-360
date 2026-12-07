import { test, expect } from '@playwright/test';

// Not an assertion test: captures what the pages look like so a person can review them. Output goes to screenshots/ (CI artifact).
test.describe('screenshots', () => {
  test.use({ viewport: { width: 1280, height: 800 } });

  test('home, menu, cart', async ({ page }) => {
    await page.goto('/');
    await page.screenshot({ type: 'jpeg', quality: 72, path: 'screenshots/01-home.jpg' });
    await page.goto('/menu');
    await expect(page.getByRole('button', { name: 'Add Veg burger' })).toBeVisible();
    await page.getByRole('button', { name: 'Add Veg burger' }).click();
    await page.screenshot({ type: 'jpeg', quality: 72, path: 'screenshots/02-menu.jpg', fullPage: true });
    await page.goto('/cart');
    await page.screenshot({ type: 'jpeg', quality: 72, path: 'screenshots/03-cart.jpg' });
  });

  test('3D room: entrance, table T05 view, seated view, table card', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.goto('/explore');
    const canvas = page.locator('canvas');
    await expect(canvas).toHaveCount(1);
    await expect.poll(async () => Number(await canvas.getAttribute('data-triangles') ?? 0)).toBeGreaterThan(20);
    await page.waitForTimeout(500);
    await page.screenshot({ type: 'jpeg', quality: 72, path: 'screenshots/04-explore-entrance.jpg', fullPage: true });
    await canvas.screenshot({ type: 'jpeg', quality: 72, path: 'screenshots/05-room-entrance.jpg' });
    await page.getByRole('button', { name: 'Go to Table T05' }).click();
    await page.waitForTimeout(500);
    await canvas.screenshot({ type: 'jpeg', quality: 72, path: 'screenshots/06-room-table-T05.jpg' });
    await page.getByRole('button', { name: 'Go to Counter' }).click();
    await page.waitForTimeout(500);
    await canvas.screenshot({ type: 'jpeg', quality: 72, path: 'screenshots/07-room-counter.jpg' });
    await page.getByRole('button', { name: 'Table T02 details' }).click();
    await page.getByRole('button', { name: 'Explore seat' }).click();
    await page.waitForTimeout(500);
    await canvas.screenshot({ type: 'jpeg', quality: 72, path: 'screenshots/08-room-seated-T02.jpg' });
    await page.screenshot({ type: 'jpeg', quality: 72, path: 'screenshots/09-explore-with-card.jpg', fullPage: true });
    await page.getByRole('button', { name: 'Inspect Margherita pizza in 3D' }).click();
    await expect(page.locator('.holo-dish')).toHaveAttribute('data-holo', 'running', { timeout: 30000 });
    await page.waitForTimeout(900);
    await page.screenshot({ type: 'jpeg', quality: 80, path: 'screenshots/10-hologram-pizza.jpg' });
    await page.getByRole('button', { name: 'Inspect Chocolate cake slice in 3D' }).click();
    await page.waitForTimeout(900);
    await page.screenshot({ type: 'jpeg', quality: 80, path: 'screenshots/11-hologram-cake.jpg' });
  });
});
