import { test, expect } from '@playwright/test';

test('home shows restaurant name and demo notice', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByRole('heading', { name: 'Amber Bistro' })).toBeVisible();
  await expect(page.getByText('Payments are simulated')).toBeVisible();
});

test('menu: add item updates cart and summary', async ({ page }) => {
  await page.goto('/menu');
  await page.getByRole('button', { name: 'Add Margherita pizza' }).click();
  await expect(page.getByText('Cart: 1 items')).toBeVisible();
  await expect(page.getByText('Subtotal: INR 299.00')).toBeVisible();
  await expect(page.getByText('Total: INR 314.00')).toBeVisible();
});

test('simulated order clears cart and says no payment taken', async ({ page }) => {
  await page.goto('/menu');
  await page.getByRole('button', { name: 'Add Veg burger' }).click();
  await page.getByRole('button', { name: 'Place simulated order' }).click();
  await expect(page.getByRole('status')).toContainText('Demo order placed (simulated)');
  await expect(page.getByText('Cart: 0 items')).toBeVisible();
});
