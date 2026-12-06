import { test, expect } from '@playwright/test';

// The preview server serves only static files, so the API is mocked here with page.route.
// Real API behaviour is covered by tests/integration/contact.spec.ts against Postgres.
test.describe('D07 contact form UI', () => {
  test('empty submit shows field errors and sends no request', async ({ page }) => {
    let requests = 0;
    await page.route('**/api/v1/contact', route => { requests++; route.fulfill({ status: 201, json: { id: 'x' } }); });
    await page.goto('/contact');
    await page.getByRole('button', { name: 'Send message' }).click();
    await expect(page.getByText('Enter your name.')).toBeVisible();
    await expect(page.getByText('Enter your email address.')).toBeVisible();
    await expect(page.getByText('Message must be at least 10 characters.')).toBeVisible();
    await expect(page.getByLabel('Name')).toHaveAttribute('aria-invalid', 'true');
    expect(requests).toBe(0);
  });

  test('successful save shows status only after 201', async ({ page }) => {
    await page.route('**/api/v1/contact', route => route.fulfill({ status: 201, json: { id: 'x' } }));
    await page.goto('/contact');
    await page.getByLabel('Name').fill('Asha');
    await page.getByLabel('Email').fill('asha@example.com');
    await page.getByLabel('Message').fill('Is there a table for four on Friday?');
    await page.getByRole('button', { name: 'Send message' }).click();
    await expect(page.getByRole('status')).toHaveText('Message received. The team will read it.');
    await expect(page.getByLabel('Name')).toHaveValue('');
  });

  test('server field errors are shown and no success text appears', async ({ page }) => {
    await page.route('**/api/v1/contact', route => route.fulfill({
      status: 400,
      json: { error: { code: 'VALIDATION', message: 'x', fields: { email: 'Enter a valid email address, for example name@example.com.' } } },
    }));
    await page.goto('/contact');
    await page.getByLabel('Name').fill('Asha');
    await page.getByLabel('Email').fill('asha@example.com');
    await page.getByLabel('Message').fill('Is there a table for four on Friday?');
    await page.getByRole('button', { name: 'Send message' }).click();
    await expect(page.getByLabel('Email')).toHaveAttribute('aria-invalid', 'true');
    await expect(page.getByRole('status')).toHaveCount(0);
  });

  test('network failure shows an alert and never claims success', async ({ page }) => {
    await page.route('**/api/v1/contact', route => route.abort());
    await page.goto('/contact');
    await page.getByLabel('Name').fill('Asha');
    await page.getByLabel('Email').fill('asha@example.com');
    await page.getByLabel('Message').fill('Is there a table for four on Friday?');
    await page.getByRole('button', { name: 'Send message' }).click();
    await expect(page.getByRole('alert').filter({ hasText: 'not sent' })).toBeVisible();
    await expect(page.getByRole('status')).toHaveCount(0);
  });
});
