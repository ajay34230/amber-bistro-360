import { test, expect, type Page } from '@playwright/test';

// 3D dish images (rendered from the procedural dish models) and motion rules.
const noWebGL = () => {
  const orig = HTMLCanvasElement.prototype.getContext;
  HTMLCanvasElement.prototype.getContext = function (this: HTMLCanvasElement, type: string, ...rest: unknown[]) {
    if (type === 'webgl' || type === 'webgl2' || type === 'experimental-webgl') return null;
    return (orig as (...a: unknown[]) => unknown).call(this, type, ...rest);
  } as typeof orig;
};

// Share of drawn pixels (alpha) and the number of distinct colours: a blank render fails both.
const inspect = (page: Page, sel: string) => page.locator(sel).first().evaluate(async (img: HTMLImageElement) => {
  await img.decode();
  const c = document.createElement('canvas'); c.width = 160; c.height = 105;
  const g = c.getContext('2d')!; g.drawImage(img, 0, 0, 160, 105);
  const d = g.getImageData(0, 0, 160, 105).data;
  let solid = 0; const colours = new Set<number>();
  for (let i = 0; i < d.length; i += 4) { if (d[i + 3] > 200) { solid++; colours.add(((d[i] >> 4) << 8) | ((d[i + 1] >> 4) << 4) | (d[i + 2] >> 4)); } }
  return { share: solid / (160 * 105), colours: colours.size, src: img.src.slice(0, 11) };
});

test.describe('3D dish images', () => {
  test('menu cards show a rendered 3D dish, not a blank image', async ({ page }) => {
    await page.goto('/menu');
    await expect(page.locator('.menu-grid img.dish-img')).toHaveCount(8, { timeout: 40000 });
    const r = await inspect(page, '.menu-grid img.dish-img');
    expect(r.src).toBe('data:image/');
    expect(r.share).toBeGreaterThan(0.05);
    expect(r.colours).toBeGreaterThan(8);
  });

  test('home favourites rows carry a 3D thumbnail', async ({ page }) => {
    await page.goto('/');
    await expect(page.locator('.fav img.dish-img')).toHaveCount(6, { timeout: 40000 });
  });

  test('without WebGL the menu keeps plain plates and ordering still works', async ({ page }) => {
    await page.addInitScript(noWebGL);
    await page.goto('/menu');
    await expect(page.locator('.menu-grid .photo-fallback')).toHaveCount(8);
    await expect(page.locator('.menu-grid img.dish-img')).toHaveCount(0);
    await page.getByRole('button', { name: 'Add Veg burger' }).click();
    await expect(page.getByText('Cart: 1 items')).toBeVisible();
  });
});

test.describe('motion', () => {
  test('dish images float, and reduced motion turns animations off', async ({ page }) => {
    await page.goto('/menu');
    const f = page.locator('.menu-grid .dish-float').first();
    await expect(f).toBeVisible({ timeout: 40000 });
    expect(await f.evaluate(e => getComputedStyle(e).animationName)).toContain('float');
    await page.emulateMedia({ reducedMotion: 'reduce' });
    expect(await f.evaluate(e => getComputedStyle(e).animationName)).toBe('none');
    expect(await page.locator('main').evaluate(e => getComputedStyle(e).animationName)).toBe('none');
  });

  test('adding to the cart bumps the cart pill', async ({ page }) => {
    await page.goto('/menu');
    await page.getByRole('button', { name: 'Add Veg burger' }).click();
    await expect(page.locator('.cart-pill')).toHaveClass(/bump/);
    await expect(page.locator('.cart-pill')).not.toHaveClass(/bump/, { timeout: 3000 });
  });

  test('pages ease in on arrival', async ({ page }) => {
    await page.goto('/');
    expect(await page.locator('main').evaluate(e => getComputedStyle(e).animationName)).toContain('pageIn');
  });
});
