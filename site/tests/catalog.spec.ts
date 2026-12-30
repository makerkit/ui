import { expect, test } from '@playwright/test';

test('every listed example mounts in a standalone frame', async ({ page }) => {
  test.setTimeout(180_000);
  const failures: string[] = [];

  page.on('pageerror', (error) =>
    failures.push(page.url() + ' ' + error.message),
  );

  page.on('response', (response) => {
    if (response.status() >= 400)
      failures.push(
        page.url() + ' ' + response.status() + ' ' + response.url(),
      );
  });

  await page.goto('/examples');

  const slugs = await page
    .locator('#variant-tree a[href^="/examples/"]')
    .evaluateAll((links) =>
      links.map((link) => link.getAttribute('href')!.split('/').pop()!),
    );

  expect(slugs).toContain('studio-booking');
  expect(slugs).toContain('shared-inbox');
  expect(slugs).toContain('inbox-customer-chat-widget');
  expect(slugs).not.toContain('inbox-human-in-the-loop');
  expect(slugs).not.toContain('inbox-support-intake');
  expect(slugs).not.toContain('metrics-usage-and-plan');
  expect(slugs).not.toContain('workflow-builder-stack-automations');

  for (const slug of slugs) {
    await test.step(slug, async () => {
      await page.goto('/embed/' + slug);
      await expect(page.locator('[data-ready="' + slug + '"]')).toBeVisible();

      expect(
        await page.evaluate(() => document.body.scrollWidth),
      ).toBeLessThanOrEqual(page.viewportSize()!.width + 1);
    });
  }

  expect(failures).toEqual([]);
});
