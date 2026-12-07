import { test, expect } from '@playwright/test';

// Holographic dish viewer inside the 3D tour: shares menu data and the cart with the 2D menu.
test.describe('holographic menu', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/explore');
    await expect(page.locator('[data-scene="running"]')).toBeVisible({ timeout: 30000 });
  });

  test('inspecting a dish opens a hologram and ordering from it updates the shared cart', async ({ page }) => {
    test.setTimeout(60000);
    await page.getByRole('button', { name: 'Inspect Margherita pizza in 3D' }).click();
    const viewer = page.getByRole('group', { name: 'Hologram: Margherita pizza' });
    await expect(viewer).toBeVisible();
    const dish = viewer.locator('.holo-dish');
    await expect(dish).toHaveAttribute('data-holo', 'running', { timeout: 30000 });
    await expect(dish).toHaveAttribute('data-holo-slug', 'pizza');
    expect(Number(await dish.getAttribute('data-holo-triangles'))).toBeGreaterThan(50);
    await expect(viewer.getByText('INR 299.00')).toBeVisible();
    await viewer.getByRole('button', { name: 'Order Margherita pizza' }).click();
    await expect(page.getByText('Cart: 1 items')).toBeVisible();
    await expect(page.getByText('Margherita pizza added to your order')).toBeVisible();
    await viewer.getByRole('button', { name: 'Close hologram' }).click();
    await expect(viewer).toHaveCount(0);
  });

  test('switching dishes replaces the hologram, and keyboard arrows are accepted', async ({ page }) => {
    test.setTimeout(60000);
    await page.getByRole('button', { name: 'Inspect Veg burger in 3D' }).click();
    const dish = page.locator('.holo-dish');
    await expect(dish).toHaveAttribute('data-holo-slug', 'burger');
    await expect(dish).toHaveAttribute('data-holo', 'running', { timeout: 30000 });
    await page.getByRole('button', { name: 'Inspect Cold coffee in 3D' }).click();
    await expect(page.locator('.holo-dish')).toHaveCount(1);
    await expect(page.locator('.holo-dish')).toHaveAttribute('data-holo-slug', 'coffee');
    await expect(page.locator('.holo-dish')).toHaveAttribute('data-holo', 'running', { timeout: 30000 });
    await page.locator('.holo-dish').focus();
    await page.keyboard.press('ArrowRight');
    await expect(page.locator('.holo-dish')).toBeFocused();
  });

  test('reduced motion is reported by the viewer', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.reload();
    await expect(page.locator('[data-scene="running"]')).toBeVisible({ timeout: 30000 });
    await page.getByRole('button', { name: 'Inspect Cake in 3D' }).or(page.getByRole('button', { name: 'Inspect Chocolate cake slice in 3D' })).click();
    await expect(page.locator('.holo-dish')).toHaveAttribute('data-holo-motion', 'off');
  });
});
