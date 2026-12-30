import { expect, test } from '@playwright/test';

test('each overview card has distinct decorative artwork at desktop and mobile widths', async ({
  page,
}) => {
  await page.goto('/');
  const cards = page.getByRole('main').getByRole('article');
  await expect(cards.first()).toBeVisible();
  const artwork = cards.locator('a:has(h2) > [aria-hidden="true"]');
  const count = await cards.count();
  await expect(artwork).toHaveCount(count);

  // A bare fallback icon has no sample content.
  const samples = await artwork.allTextContents();
  expect(samples.every((sample) => sample.trim().length > 0)).toBe(true);
  expect(new Set(samples).size).toBe(count);
  await expect(artwork.locator('a, button, input, [tabindex]')).toHaveCount(0);

  for (const width of [1440, 360]) {
    await page.setViewportSize({ width, height: 850 });
    await page.evaluate(() => document.fonts.ready);

    const clipped = await artwork.evaluateAll((frames) =>
      frames
        .filter((frame) => {
          const bounds = frame.getBoundingClientRect();

          return Array.from(frame.querySelectorAll('div, span, svg')).some(
            (child) => {
              const box = child.getBoundingClientRect();

              return (
                box.left < bounds.left - 1 ||
                box.top < bounds.top - 1 ||
                box.right > bounds.right + 1 ||
                box.bottom > bounds.bottom + 1
              );
            },
          );
        })
        .map((frame) => frame.closest('a')?.hash),
    );

    expect(clipped, 'Clipped artwork at ' + width + 'px').toEqual([]);
  }
});
