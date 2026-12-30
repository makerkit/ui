import { expect, test } from '@playwright/test';

test('change the sales threshold and follow the matching workflow', async ({
  page,
}) => {
  await page.goto('/');

  const select = page.getByRole('combobox', {
    name: 'Minimum budget for sales',
  });

  await expect(select).toHaveValue('5000');
  await select.selectOption('9000');
  await expect(page.getByRole('status')).toHaveText('Lead sent for review');
  await expect(page.locator('.review .check')).toBeVisible();
  await expect(page.locator('.sales .check')).toBeHidden();
  await select.selectOption('7500');
  await expect(page.getByRole('status')).toHaveText('Lead assigned to sales');
  await expect(page.locator('.sales .check')).toBeVisible();
  await page.getByRole('link', { name: 'Open workflow' }).click();
  await expect(page).toHaveURL(/examples\/lead-routing\/?$/);
});

test('browse the entire component gallery by category on a phone', async ({
  page,
}) => {
  await page.setViewportSize({ width: 360, height: 800 });
  await page.goto('/?theme=dark');
  const filters = page.getByRole('group', { name: 'Filter components' });
  const visible = page.locator('#components article:visible h3');
  const all = await visible.allTextContents();
  const seen: string[] = [];

  for (const button of (await filters.getByRole('button').all()).slice(1)) {
    await button.click();
    await expect(button).toHaveAttribute('aria-pressed', 'true');
    const names = await visible.allTextContents();
    expect(names.length).toBeGreaterThan(0);
    await expect(page.locator('#count')).toHaveText(String(names.length));
    seen.push(...names);
  }

  expect(seen.sort()).toEqual(all.sort());
  await filters.getByRole('button', { name: 'All', exact: true }).click();
  await expect(visible).toHaveCount(all.length);
  await page.getByRole('link', { name: /Advanced Data Table/ }).click();
  await expect(page.locator('[data-ready]')).toBeVisible();
});

test('gallery starts light and remembers the selected artwork theme', async ({
  page,
}) => {
  await page.emulateMedia({ colorScheme: 'dark' });
  await page.goto('/');
  const toggle = page.getByRole('button', { name: 'Switch color theme' });

  const frames = page.locator(
    '#components article div[aria-hidden="true"] > div',
  );

  const gradients = () =>
    frames.evaluateAll((items) =>
      items.map((item) => getComputedStyle(item).backgroundImage),
    );

  await expect(page.locator('html')).not.toHaveClass(/dark/);

  await expect(page.locator('meta[name="color-scheme"]')).toHaveAttribute(
    'content',
    'light only',
  );

  await expect(page.locator('html')).toHaveCSS('color-scheme', 'light only');
  const light = await gradients();
  expect(light.length).toBeGreaterThan(0);
  await toggle.click();
  const dark = await gradients();
  expect(dark.every((value, i) => value !== light[i])).toBe(true);
  await page.reload();
  await expect(page.locator('html')).toHaveCSS('color-scheme', 'dark');
  expect(await gradients()).toEqual(dark);
  await toggle.click();
  await expect(page.locator('html')).toHaveCSS('color-scheme', 'light only');
  expect(await gradients()).toEqual(light);
});
