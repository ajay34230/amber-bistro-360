import { test, expect } from '@playwright/test';
import { pathToFileURL } from 'node:url';
import path from 'node:path';

const demo = pathToFileURL(path.resolve('demo/index.html')).href;

test('demo loads without uncaught errors', async ({ page }) => {
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  await page.goto(demo);
  await expect(page.locator('#scene')).toBeVisible();
  await expect(page.locator('#cart')).toHaveText('0 items · ₹0');
  expect(errors).toEqual([]);
});

test('reset view button works and keeps order empty', async ({ page }) => {
  await page.goto(demo);
  await page.getByRole('button', { name: 'Reset view' }).click();
  await expect(page.locator('#cart')).toHaveText('0 items · ₹0');
});

test('arrow keys rotate view without error', async ({ page }) => {
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  await page.goto(demo);
  await page.keyboard.press('ArrowLeft');
  await page.keyboard.press('ArrowUp');
  expect(errors).toEqual([]);
});
