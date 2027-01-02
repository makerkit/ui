import { expect, test } from '@playwright/test';

test('the loading indicator stays centered through hydration and clears when ready', async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 820 });
  await page.emulateMedia({ reducedMotion: 'no-preference' });

  // Hold the React island and its lazy screen separately in dev and built previews.
  const island = Promise.withResolvers<void>();
  const screen = Promise.withResolvers<void>();

  await page.route(/\/Widget\.(?:tsx|[\w-]+\.js)\b/, async (route) => {
    await island.promise;
    await route.continue();
  });

  await page.route(/\/pipeline\.(?:tsx|[\w-]+\.js)\b/, async (route) => {
    await screen.promise;
    await route.continue();
  });

  const indicator = page.locator('main [data-preview-spinner]');
  const icon = indicator.locator('svg');

  async function checkCenter() {
    await expect(indicator).toHaveRole('status');
    await expect(indicator).toHaveText('Loading screen…');
    await expect(icon).toBeVisible();
    const box = await icon.boundingBox();
    expect(box!.x + box!.width / 2).toBeCloseTo(195);
    expect(box!.y + box!.height / 2).toBeCloseTo(410);
  }

  try {
    await page.goto('/screens/pipeline?theme=dark', { waitUntil: 'commit' });
    await checkCenter();
    await expect(icon).not.toHaveCSS('animation-name', 'none');
    island.resolve();
    await expect(page.locator('main astro-island:not([ssr])')).toHaveCount(1);
    await checkCenter();
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await expect(icon).toHaveCSS('animation-name', 'none');
  } finally {
    island.resolve();
    screen.resolve();
  }

  await expect(page.locator('main h1')).toBeVisible();
  await expect(indicator).toHaveCount(0);
});
