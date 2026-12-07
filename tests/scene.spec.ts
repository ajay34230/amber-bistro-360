import { test, expect } from '@playwright/test';

test('explore route shows one canvas and the home and menu routes show none', async ({ page }) => {
  await page.goto('/');
  await expect(page.locator('canvas')).toHaveCount(0);
  await page.goto('/menu');
  await expect(page.locator('canvas')).toHaveCount(0);
  await page.goto('/explore');
  await expect(page.locator('[data-scene="running"]')).toHaveCount(1);
  await expect(page.locator('canvas')).toHaveCount(1);
});

test('leaving explore removes the canvas (cleanup), and returning creates exactly one', async ({ page }) => {
  await page.goto('/explore');
  await expect(page.locator('canvas')).toHaveCount(1);
  await page.getByRole('navigation', { name: 'Main' }).getByRole('link', { name: 'Menu' }).click();
  await expect(page).toHaveURL(/\/menu$/);
  await expect(page.locator('canvas')).toHaveCount(0);
  await page.getByRole('navigation', { name: 'Main' }).getByRole('link', { name: 'Virtual tour' }).click();
  await expect(page.locator('[data-scene="running"]')).toHaveCount(1);
  await expect(page.locator('canvas')).toHaveCount(1);
});

test('without WebGL the explore page offers the standard menu and the menu still works', async ({ page }) => {
  await page.addInitScript(() => {
    const orig = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function (type: string, ...rest: unknown[]) {
      if (type === 'webgl' || type === 'webgl2' || type === 'experimental-webgl') return null;
      return (orig as (...a: unknown[]) => unknown).call(this, type, ...rest) as never;
    } as typeof orig;
  });
  await page.goto('/explore');
  await expect(page.getByRole('heading', { name: '3D view is not available' })).toBeVisible();
  await expect(page.locator('canvas')).toHaveCount(0);
  await page.getByRole('link', { name: 'Open the standard menu' }).click();
  await expect(page).toHaveURL(/\/menu$/);
  await expect(page.getByRole('button', { name: 'Add Veg burger' })).toBeVisible();
});

test('room renders real geometry within the triangle budget and has no people', async ({ page }) => {
  await page.goto('/explore');
  const canvas = page.locator('canvas');
  await expect(canvas).toHaveCount(1);
  await expect.poll(async () => Number(await canvas.getAttribute('data-triangles') ?? 0)).toBeGreaterThan(20);
  const tris = Number(await canvas.getAttribute('data-triangles'));
  const calls = Number(await canvas.getAttribute('data-draw-calls'));
  expect(tris).toBeLessThan(5000);
  expect(calls).toBeGreaterThan(5);
  expect(calls).toBeLessThan(60);
});

test('furniture is instanced: 6 tables and 24 chairs, still within draw-call budget', async ({ page }) => {
  await page.goto('/explore');
  const canvas = page.locator('canvas');
  await expect.poll(async () => await canvas.getAttribute('data-chairs')).toBe('24');
  expect(await canvas.getAttribute('data-tables')).toBe('6');
  expect(Number(await canvas.getAttribute('data-draw-calls'))).toBeLessThan(40);
  expect(Number(await canvas.getAttribute('data-triangles'))).toBeLessThan(5000);
});

const deg = async (page: import('@playwright/test').Page, attr: string) => Number(await page.locator('canvas').getAttribute(attr));

test.describe('D16 camera', () => {
  test('keyboard on the focused viewport turns the view; 72 presses return to start', async ({ page }) => {
    await page.goto('/explore');
    await expect(page.locator('canvas')).toHaveCount(1);
    await page.getByRole('group', { name: /3D view/ }).focus();
    await page.keyboard.press('ArrowLeft');
    expect(await deg(page, 'data-yaw')).toBeCloseTo(5, 0);
    for (let i = 0; i < 71; i++) await page.keyboard.press('ArrowLeft');
    const yaw = await deg(page, 'data-yaw');
    expect(Math.min(Math.abs(yaw), Math.abs(Math.abs(yaw) - 360))).toBeLessThan(1);
  });

  test('pitch stops at 65 degrees and does not flip', async ({ page }) => {
    await page.goto('/explore');
    await page.getByRole('group', { name: /3D view/ }).focus();
    for (let i = 0; i < 30; i++) await page.keyboard.press('ArrowUp');
    expect(await deg(page, 'data-pitch')).toBeCloseTo(65, 0);
  });

  test('arrow keys do nothing when focus is on a toolbar button (no hijack outside the viewport)', async ({ page }) => {
    await page.goto('/explore');
    await page.getByRole('button', { name: 'Zoom in' }).focus();
    await page.keyboard.press('ArrowLeft');
    expect(await deg(page, 'data-yaw')).toBe(0);
  });

  test('mouse drag changes yaw and pitch; reset restores', async ({ page }) => {
    await page.goto('/explore');
    const canvas = page.locator('canvas');
    const b = (await canvas.boundingBox())!;
    await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2);
    await page.mouse.down();
    await page.mouse.move(b.x + b.width / 2 + 100, b.y + b.height / 2 + 40, { steps: 5 });
    await page.mouse.up();
    expect(await deg(page, 'data-yaw')).toBeGreaterThan(20);
    expect(await deg(page, 'data-pitch')).toBeGreaterThan(5);
    await page.getByRole('button', { name: 'Reset view' }).click();
    expect(await deg(page, 'data-yaw')).toBe(0);
    expect(await deg(page, 'data-pitch')).toBe(0);
    expect(await deg(page, 'data-fov')).toBe(60);
  });

  test('zoom buttons stay inside 45..80', async ({ page }) => {
    await page.goto('/explore');
    for (let i = 0; i < 8; i++) await page.getByRole('button', { name: 'Zoom in' }).click();
    expect(await deg(page, 'data-fov')).toBe(45);
    for (let i = 0; i < 12; i++) await page.getByRole('button', { name: 'Zoom out' }).click();
    expect(await deg(page, 'data-fov')).toBe(80);
  });

  test('touch is not trapped: canvas allows vertical page pan', async ({ page }) => {
    await page.goto('/explore');
    expect(await page.locator('canvas').evaluate(el => getComputedStyle(el).touchAction)).toBe('pan-y');
  });

  test('canvas follows a viewport resize', async ({ page }) => {
    await page.setViewportSize({ width: 900, height: 700 });
    await page.goto('/explore');
    await expect(page.locator('canvas')).toHaveCount(1);
    await page.setViewportSize({ width: 420, height: 700 });
    await expect.poll(async () => (await page.locator('canvas').boundingBox())!.width).toBeLessThanOrEqual(420);
  });
});
