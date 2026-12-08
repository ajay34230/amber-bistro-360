import { test, expect } from '@playwright/test';

test('clear cart opens a dialog; Escape closes and returns focus to the trigger', async ({ page }) => {
  await page.goto('/menu');
  await page.getByRole('button', { name: 'Add Veg burger' }).click();
  const trigger = page.getByRole('button', { name: 'Clear cart' });
  await trigger.click();
  const dialog = page.getByRole('dialog', { name: 'Clear cart?' });
  await expect(dialog).toBeVisible();
  await expect(page.getByRole('button', { name: 'Keep items' })).toBeFocused();
  await page.keyboard.press('Escape');
  await expect(dialog).toBeHidden();
  await expect(trigger).toBeFocused();
  await expect(page.getByText('Cart: 1 items')).toBeVisible();
});

test('focus stays inside the dialog while tabbing', async ({ page }) => {
  await page.goto('/menu');
  await page.getByRole('button', { name: 'Add Veg burger' }).click();
  await page.getByRole('button', { name: 'Clear cart' }).click();
  for (let i = 0; i < 5; i++) {
    await page.keyboard.press('Tab');
    const inside = await page.evaluate(() => !!document.activeElement?.closest('[role="dialog"]'));
    expect(inside).toBe(true);
  }
});

test('confirm clears the cart and shows a polite status', async ({ page }) => {
  await page.goto('/menu');
  await page.getByRole('button', { name: 'Add Veg burger' }).click();
  await page.getByRole('button', { name: 'Clear cart' }).click();
  await page.getByRole('button', { name: 'Clear cart' }).last().click();
  await expect(page.getByText('Cart: 0 items')).toBeVisible();
  await expect(page.getByRole('status')).toHaveText('Cart cleared.');
});

test('kitchen note over 140 characters shows linked error and blocks order', async ({ page }) => {
  await page.goto('/menu');
  await page.getByRole('button', { name: 'Add Veg burger' }).click();
  const note = page.getByLabel('Note for kitchen (optional)');
  await note.fill('x'.repeat(141));
  await expect(note).toHaveAttribute('aria-invalid', 'true');
  await expect(page.getByRole('alert')).toContainText('140 characters or fewer');
  await expect(page.getByRole('button', { name: 'Place simulated order' })).toBeDisabled();
  await expect(note).toHaveAttribute('aria-describedby', /kitchen-note-error/);
});

test('buttons meet 44px touch target', async ({ page }) => {
  await page.goto('/menu');
  const box = await page.getByRole('button', { name: 'Add Veg burger' }).boundingBox();
  expect(box && box.height).toBeGreaterThanOrEqual(43.9);
});
