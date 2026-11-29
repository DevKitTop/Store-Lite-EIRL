import { expect, test } from '@playwright/test';

test('storefront theme toggle stays inside the fixed dock and responds to clicks', async ({
  page,
}) => {
  await page.goto('/demo-store');

  const dock = page.locator('[data-customer-floating-actions]').first();
  await expect(dock).toBeVisible();

  const dockStyles = await dock.evaluate((element) => {
    const computed = getComputedStyle(element);
    return {
      position: computed.position,
      zIndex: computed.zIndex,
    };
  });
  expect(dockStyles.position).toBe('fixed');
  expect(dockStyles.zIndex).toBe('150');

  const toggle = dock.getByRole('button', { name: /cambiar a modo (oscuro|claro)/i });
  await expect(toggle).toBeVisible();

  const viewportWidth = await page.evaluate(() => window.innerWidth);
  const dockBox = await dock.boundingBox();
  const toggleBox = await toggle.boundingBox();
  expect(dockBox).not.toBeNull();
  expect(toggleBox).not.toBeNull();
  expect(dockBox!.x).toBeCloseTo(viewportWidth - dockBox!.width - 24, 0);
  expect(dockBox!.y).toBeCloseTo(24, 0);
  expect(toggleBox!.x).toBeGreaterThanOrEqual(dockBox!.x);
  expect(toggleBox!.x + toggleBox!.width).toBeLessThanOrEqual(dockBox!.x + dockBox!.width + 1);

  const shell = page.locator('[data-storefront-theme]').first();
  await expect(shell).toBeAttached();
  await expect(shell.locator('[data-customer-floating-actions]')).toHaveCount(1);

  // The demo store has no saved theme: the shell must inherit platform MD3
  // tokens instead of emitting its own inline CSS variables.
  expect(await shell.getAttribute('style')).toBeNull();

  const initialLabel = await toggle.getAttribute('aria-label');
  const nextLabel =
    initialLabel === 'Cambiar a modo oscuro' ? 'Cambiar a modo claro' : 'Cambiar a modo oscuro';
  await toggle.click();
  await expect(page.getByRole('button', { name: nextLabel })).toBeVisible();
});

test('storefront editor FAB is hidden from anonymous visitors', async ({ page }) => {
  await page.goto('/demo-store');

  const editor = page.getByRole('button', { name: 'Personalizar tienda' });
  await expect(editor).toHaveCount(0);
  await expect(page.getByRole('dialog', { name: 'Personalizar tienda' })).toHaveCount(0);
});

test('storefront editor panel is not exposed to anonymous visitors', async ({ page }) => {
  await page.goto('/demo-store');

  await expect(page.getByRole('button', { name: 'Personalizar tienda' })).toHaveCount(0);
  await expect(page.getByRole('dialog', { name: 'Personalizar tienda' })).toHaveCount(0);
  await expect(page.locator('[data-testid="storefront-editor-panel"]')).toHaveCount(0);
});
