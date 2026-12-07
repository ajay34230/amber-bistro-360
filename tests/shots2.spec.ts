import { test, expect } from '@playwright/test';

// Review screenshots only (no assertions on looks): checkout bill, reserve, and phone-sized home and menu.
test.describe('screenshots 2D redesign', () => {
  test('checkout, reserve', async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.addInitScript(() => window.localStorage.setItem('amber.cart.v1', JSON.stringify({ version: 1, mode: 'pickup', lines: [{ slug: 'burger', name: 'Veg burger', unitPaise: 24900, qty: 2, detail: 'v=;m=;n=' }, { slug: 'coffee', name: 'Filter coffee', unitPaise: 14000, qty: 1, detail: 'v=;m=;n=' }] })));
    await page.route('**/api/v1/quotes', r => r.fulfill({ status: 201, json: { id: '11111111-1111-4111-8111-111111111111', mode: 'pickup', lines: [{ slug: 'burger', name: 'Veg burger', qty: 2, unitPaise: 24900, linePaise: 49800 }, { slug: 'coffee', name: 'Filter coffee', qty: 1, unitPaise: 14000, linePaise: 14000 }], subtotalPaise: 63800, feePaise: 0, taxPaise: 3190, totalPaise: 66990, expiresAt: '2099-01-01T00:00:00.000Z' } }));
    await page.goto('/checkout');
    await expect(page.getByText('Total: INR 669.90')).toBeVisible();
    await page.screenshot({ type: 'jpeg', quality: 72, path: 'screenshots/12-checkout.jpg', fullPage: true });
    await page.route('**/api/v1/reservations/availability*', r => r.fulfill({ json: { date: 'x', slots: [7, 7.5, 8, 8.5, 9, 9.5, 10].map((h, i) => ({ startsAt: new Date(Date.UTC(2099, 0, 1, h, h % 1 ? 30 : 0)).toISOString(), tablesFree: i === 2 ? 0 : 4 })) } }));
    await page.goto('/reserve');
    await expect(page.getByRole('heading', { name: 'Reserve a table' })).toBeVisible();
    await page.waitForTimeout(400);
    await page.screenshot({ type: 'jpeg', quality: 72, path: 'screenshots/13-reserve.jpg', fullPage: true });
  });
  test('phone: home and menu', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto('/');
    await page.screenshot({ type: 'jpeg', quality: 72, path: 'screenshots/14-phone-home.jpg', fullPage: true });
    await page.goto('/menu');
    await expect(page.getByRole('button', { name: 'Add Veg burger' })).toBeVisible();
    await page.screenshot({ type: 'jpeg', quality: 72, path: 'screenshots/15-phone-menu.jpg' });
  });
});
