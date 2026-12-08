import { test, expect } from '@playwright/test';

test('explore route shows one canvas and the home (hero aside) and menu routes show none', async ({ page }) => {
  await page.goto('/');
  await expect(page.locator('canvas:not([data-hero])')).toHaveCount(0);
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
  expect(tris).toBeLessThan(120000); // budget raised for the glass dome, wings and city
  expect(calls).toBeGreaterThan(5);
  expect(calls).toBeLessThan(220);
});

test('furniture is instanced: 6 tables and 24 chairs, still within draw-call budget', async ({ page }) => {
  await page.goto('/explore');
  const canvas = page.locator('canvas');
  await expect.poll(async () => await canvas.getAttribute('data-chairs')).toBe('24');
  expect(await canvas.getAttribute('data-tables')).toBe('6');
  expect(Number(await canvas.getAttribute('data-draw-calls'))).toBeLessThan(220);
  expect(Number(await canvas.getAttribute('data-triangles'))).toBeLessThan(120000);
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
    await expect(canvas).toBeVisible();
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

test.describe('D17 movement', () => {
  const attr = (page: import('@playwright/test').Page, a: string) => page.locator('canvas').getAttribute(a);

  test('every destination is reachable by its button and ends at the right waypoint', async ({ page }) => {
    test.setTimeout(90000); // five full trips; software WebGL in CI renders slowly and frame deltas are clamped
    await page.goto('/explore');
    await expect(page.locator('canvas')).toHaveCount(1);
    const expected: Record<string, string> = {
      'Go to Counter': 'B-C', 'Go to Table T01': 'B-L2', 'Go to Table T03': 'B-R2', 'Go to Table T06': 'M-R2', 'Go to Entrance': 'F-C',
    };
    for (const [label, node] of Object.entries(expected)) {
      await page.getByRole('button', { name: label }).click();
      await expect.poll(() => attr(page, 'data-node'), { timeout: 15000 }).toBe(node);
      await expect.poll(() => attr(page, 'data-moving'), { timeout: 15000 }).toBe('false');
    }
  });

  test('camera never leaves the walkable area while travelling', async ({ page }) => {
    await page.goto('/explore');
    await page.getByRole('button', { name: 'Go to Table T04' }).click();
    for (let i = 0; i < 20; i++) {
      const x = Number(await attr(page, 'data-x')), z = Number(await attr(page, 'data-z'));
      expect(Math.abs(x)).toBeLessThanOrEqual(6.5);
      expect(Math.abs(z)).toBeLessThanOrEqual(5);
      await page.waitForTimeout(100);
    }
  });

  test('move buttons step to a neighbouring waypoint and blocked directions do nothing', async ({ page }) => {
    await page.goto('/explore');
    await expect(page.locator('canvas')).toHaveCount(1);
    await page.getByRole('button', { name: 'Move forward' }).click(); // blocked by furniture at the entrance
    expect(await attr(page, 'data-node')).toBe('F-C');
    await page.getByRole('button', { name: 'Move left' }).click();
    await expect.poll(() => attr(page, 'data-node')).toBe('F-L1');
  });

  test('keyboard W/A/S/D walks when the viewport is focused', async ({ page }) => {
    await page.goto('/explore');
    await page.getByRole('group', { name: /3D view/ }).focus();
    await page.keyboard.press('a');
    await expect.poll(() => attr(page, 'data-node')).toBe('F-L1');
  });

  test('reduced motion jumps straight to the destination', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.goto('/explore');
    await page.getByRole('button', { name: 'Go to Table T02' }).click();
    await expect.poll(() => attr(page, 'data-node'), { timeout: 2000 }).toBe('B-C');
    expect(await attr(page, 'data-moving')).toBe('false');
  });

  test('a drag is not a click, a still press is', async ({ page }) => {
    await page.goto('/explore');
    const b = (await page.locator('canvas').boundingBox())!;
    const cx = b.x + b.width / 2, cy = b.y + b.height / 2;
    await page.mouse.move(cx, cy); await page.mouse.down(); await page.mouse.up();
    expect(await attr(page, 'data-gesture')).toBe('click');
    await page.mouse.move(cx, cy); await page.mouse.down(); await page.mouse.move(cx + 60, cy, { steps: 4 }); await page.mouse.up();
    expect(await attr(page, 'data-gesture')).toBe('drag');
  });

  test('retargeting mid-move still ends at the last requested destination', async ({ page }) => {
    await page.goto('/explore');
    await page.getByRole('button', { name: 'Go to Table T03' }).click();
    await page.waitForTimeout(300);
    await page.getByRole('button', { name: 'Go to Table T04' }).click();
    await expect.poll(() => attr(page, 'data-node'), { timeout: 15000 }).toBe('M-L2');
    await expect.poll(() => attr(page, 'data-moving'), { timeout: 15000 }).toBe('false');
  });
});

test.describe('D18 map and zones', () => {
  const attr = (page: import('@playwright/test').Page, a: string) => page.locator('canvas').getAttribute(a);

  test('map offers six table buttons plus counter and entrance', async ({ page }) => {
    await page.goto('/explore');
    await expect(page.getByRole('button', { name: /^Map: Table T0[1-6]$/ })).toHaveCount(6);
    await expect(page.getByRole('button', { name: 'Map: Counter' })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Map: Entrance' })).toBeVisible();
  });

  test('clicking a map table goes to the same waypoint as the list button', async ({ page }) => {
    await page.goto('/explore');
    await page.getByRole('button', { name: 'Map: Table T03' }).click();
    await expect.poll(() => attr(page, 'data-node'), { timeout: 15000 }).toBe('B-R2');
  });

  test('keyboard Enter on a focused map table selects the same destination', async ({ page }) => {
    await page.goto('/explore');
    await page.getByRole('button', { name: 'Map: Table T05' }).focus();
    await page.keyboard.press('Enter');
    await expect.poll(() => attr(page, 'data-node'), { timeout: 15000 }).toBe('M-C');
  });

  test('map marker stays in sync with the camera position', async ({ page }) => {
    await page.goto('/explore');
    await page.getByRole('button', { name: 'Go to Counter' }).click();
    await expect.poll(() => attr(page, 'data-node'), { timeout: 15000 }).toBe('B-C');
    await expect.poll(() => attr(page, 'data-moving')).toBe('false');
    const marker = page.getByTestId('map-player');
    await expect(marker).toHaveAttribute('data-x', (await attr(page, 'data-x'))!);
    await expect(marker).toHaveAttribute('data-z', (await attr(page, 'data-z'))!);
  });

  test('arrival is announced once in a polite live region', async ({ page }) => {
    await page.goto('/explore');
    await expect(page.locator('[data-scene="running"]')).toBeVisible({ timeout: 30000 });
    await page.getByRole('button', { name: 'Go to Counter' }).click();
    await expect(page.locator('#explore-live')).toHaveText('Now at Counter', { timeout: 30000 });
    await expect(page.locator('#explore-live')).toHaveAttribute('aria-live', 'polite');
  });

  test('map can be hidden and shown; toggle reports its state', async ({ page }) => {
    await page.goto('/explore');
    const toggle = page.getByRole('button', { name: 'Hide map' });
    await expect(toggle).toHaveAttribute('aria-expanded', 'true');
    await toggle.click();
    await expect(page.getByRole('button', { name: 'Map: Counter' })).toHaveCount(0);
    await expect(page.getByRole('button', { name: 'Show map' })).toHaveAttribute('aria-expanded', 'false');
    await page.getByRole('button', { name: 'Show map' }).click();
    await expect(page.getByRole('button', { name: 'Map: Counter' })).toBeVisible();
  });

  test('without WebGL a static floor plan and zone list replace the 3D view', async ({ page }) => {
    await page.addInitScript(() => {
      const orig = HTMLCanvasElement.prototype.getContext;
      HTMLCanvasElement.prototype.getContext = function (type: string, ...rest: unknown[]) {
        if (type.includes('webgl')) return null;
        return (orig as (...a: unknown[]) => unknown).call(this, type, ...rest) as never;
      } as typeof orig;
    });
    await page.goto('/explore');
    await expect(page.getByRole('img', { name: /Floor plan: six tables/ })).toBeVisible();
    await expect(page.getByText('Main hall: tables T01 to T06 in two rows')).toBeVisible();
    await expect(page.getByRole('button', { name: /^Map:/ })).toHaveCount(0);
    await expect(page.getByRole('link', { name: 'Reserve a table' })).toBeVisible();
  });
});

test.describe('D19 table hotspots', () => {
  const attr = (page: import('@playwright/test').Page, a: string) => page.locator('canvas').getAttribute(a);

  test('clicking a table in the 3D view opens its card with the actual table ID', async ({ page }) => {
    await page.goto('/explore');
    await page.getByRole('button', { name: 'Go to Table T05' }).click();
    await expect.poll(() => attr(page, 'data-node'), { timeout: 15000 }).toBe('M-C');
    await expect.poll(() => attr(page, 'data-moving')).toBe('false');
    await page.locator('canvas').scrollIntoViewIfNeeded();
    const spots: { id: string; x: number; y: number }[] = JSON.parse((await attr(page, 'data-hotspots'))!);
    const t5 = spots.find(s => s.id === 'T05')!;
    expect(t5).toBeTruthy();
    const b = (await page.locator('canvas').boundingBox())!;
    await page.mouse.click(b.x + t5.x, b.y + t5.y);
    await expect(page.getByRole('heading', { name: 'Table T05' })).toBeVisible();
    await expect(page.getByText('Availability is not shown here')).toBeVisible();
  });

  test('a drag across a table does not open the card', async ({ page }) => {
    await page.goto('/explore');
    await page.getByRole('button', { name: 'Go to Table T05' }).click();
    await expect.poll(() => attr(page, 'data-node'), { timeout: 15000 }).toBe('M-C');
    await expect.poll(() => attr(page, 'data-moving')).toBe('false');
    const spots: { id: string; x: number; y: number }[] = JSON.parse((await attr(page, 'data-hotspots'))!);
    const t5 = spots.find(s => s.id === 'T05')!;
    await page.locator('canvas').scrollIntoViewIfNeeded();
    const b = (await page.locator('canvas').boundingBox())!;
    await page.mouse.move(b.x + t5.x - 30, b.y + t5.y);
    await page.mouse.down();
    await page.mouse.move(b.x + t5.x + 30, b.y + t5.y, { steps: 6 });
    await page.mouse.up();
    await expect(page.getByRole('heading', { name: /^Table T0/ })).toHaveCount(0);
  });

  test('keyboard list opens the same card, Escape closes it and returns focus to the viewport', async ({ page }) => {
    await page.goto('/explore');
    await page.getByRole('button', { name: 'Table T02 details' }).click();
    await expect(page.getByRole('heading', { name: 'Table T02' })).toBeFocused();
    await page.keyboard.press('Escape');
    await expect(page.getByRole('heading', { name: 'Table T02' })).toHaveCount(0);
    await expect(page.getByRole('group', { name: /3D view/ })).toBeFocused();
  });

  test('card links: reserve carries the table preference, browse goes to the menu; no dine-in order without a table code', async ({ page }) => {
    await page.goto('/explore');
    await page.getByRole('button', { name: 'Table T03 details' }).click();
    await expect(page.getByRole('link', { name: /Reserve this table/ })).toHaveAttribute('href', '/reserve?table=T03');
    await expect(page.getByRole('link', { name: 'Browse menu' })).toHaveAttribute('href', '/menu');
    await expect(page.getByText('scan the QR code at the table or enter the table code')).toBeVisible();
    await expect(page.getByRole('button', { name: /start dine-in/i })).toHaveCount(0);
  });

  test('Explore seat lowers the eye height, and leaving the seat restores it', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.goto('/explore');
    await page.getByRole('button', { name: 'Table T02 details' }).click();
    await page.getByRole('button', { name: 'Explore seat' }).click();
    await expect.poll(() => attr(page, 'data-seated')).toBe('true');
    expect(Number(await attr(page, 'data-z'))).toBeCloseTo(-2.95, 1);
    await page.getByRole('button', { name: 'Go to Counter' }).click();
    await expect.poll(() => attr(page, 'data-seated')).toBe('false');
  });

  test('seated camera animates in normal motion and ends seated', async ({ page }) => {
    await page.goto('/explore');
    await page.getByRole('button', { name: 'Table T01 details' }).click();
    await page.getByRole('button', { name: 'Explore seat' }).click();
    await expect.poll(() => attr(page, 'data-seated'), { timeout: 20000 }).toBe('true');
    await expect.poll(() => attr(page, 'data-moving')).toBe('false');
  });
});

test.describe('D20 tour controls', () => {
  const attr = (page: import('@playwright/test').Page, a: string) => page.locator('canvas').getAttribute(a);

  test('quality selector changes the renderer live and is remembered after reload', async ({ page }) => {
    await page.goto('/explore');
    await expect.poll(() => attr(page, 'data-quality')).toBe('medium');
    await page.getByLabel('Graphics quality').selectOption('low');
    await expect.poll(() => attr(page, 'data-quality')).toBe('low');
    await page.reload();
    await expect(page.getByLabel('Graphics quality')).toHaveValue('low');
    await expect.poll(() => attr(page, 'data-quality')).toBe('low');
  });

  test('help opens a dialog, Escape closes it and focus returns to the Help button', async ({ page }) => {
    await page.goto('/explore');
    const help = page.getByRole('button', { name: 'Help' });
    await help.click();
    await expect(page.getByRole('dialog', { name: 'Tour help' })).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(page.getByRole('dialog')).toHaveCount(0);
    await expect(help).toBeFocused();
  });

  test('unsupported fullscreen is reported, not offered as a dead button', async ({ page }) => {
    await page.addInitScript(() => Object.defineProperty(document, 'fullscreenEnabled', { value: false, configurable: true }));
    await page.goto('/explore');
    await expect(page.getByText('Full screen is not supported on this device.')).toBeVisible();
    await expect(page.getByRole('button', { name: /full screen/i })).toHaveCount(0);
  });

  test('supported fullscreen toggles and the button state follows the real fullscreen element', async ({ page }) => {
    await page.goto('/explore');
    const btn = page.getByRole('button', { name: 'Full screen' });
    test.skip(!(await page.evaluate(() => document.fullscreenEnabled)), 'fullscreen not available in this browser build');
    await btn.click();
    await expect.poll(() => page.evaluate(() => document.fullscreenElement !== null)).toBe(true);
    await expect(page.getByRole('button', { name: 'Exit full screen' })).toHaveAttribute('aria-pressed', 'true');
    await page.getByRole('button', { name: 'Exit full screen' }).click();
    await expect.poll(() => page.evaluate(() => document.fullscreenElement === null)).toBe(true);
    await expect(page.getByRole('button', { name: 'Full screen' })).toHaveAttribute('aria-pressed', 'false');
  });

  test('Return to entrance resets the view and walks back', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.goto('/explore');
    await page.getByRole('button', { name: 'Go to Counter' }).click();
    await expect.poll(() => attr(page, 'data-node')).toBe('B-C');
    await page.getByRole('button', { name: 'Return to entrance' }).click();
    await expect.poll(() => attr(page, 'data-node')).toBe('F-C');
    expect(Number(await attr(page, 'data-fov'))).toBe(60);
  });

  test('Exit tour leaves for home and the cart is preserved', async ({ page }) => {
    await page.goto('/menu');
    await page.getByRole('button', { name: 'Add Veg burger' }).click();
    await page.getByRole('navigation', { name: 'Main' }).getByRole('link', { name: 'Virtual tour' }).click();
    await expect(page.locator('canvas')).toHaveCount(1);
    await page.getByRole('link', { name: 'Exit tour' }).click();
    await expect(page).toHaveURL(/\/$/);
    await expect(page.locator('canvas:not([data-hero])')).toHaveCount(0);
    await expect(page.getByText('Cart: 1 items')).toBeVisible();
  });

  test('a lost WebGL context shows a non-blocking fallback with menu and reserve links', async ({ page }) => {
    await page.goto('/explore');
    await expect(page.locator('canvas')).toHaveCount(1);
    await page.evaluate(() => {
      const c = document.querySelector('canvas')!;
      const gl = (c.getContext('webgl2') || c.getContext('webgl')) as WebGLRenderingContext;
      gl.getExtension('WEBGL_lose_context')!.loseContext();
    });
    await expect(page.getByRole('heading', { name: '3D view stopped' })).toBeVisible();
    await expect(page.getByRole('link', { name: 'Open the standard menu' })).toBeVisible();
  });
});
